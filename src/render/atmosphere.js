// 氛围：雾带、光束、浮尘、天边的亮雾。都是"场景级"的东西，不属于任何一张卡。
// 每张地图在自己的 layout.js 里写一份 ATMOS 数据，交给 buildAtmosphere。
//
//   mist:  [中心x, 中心z, 清楚的半径, 全雾的半径]   画外慢慢化进雾里（着色器里算，见 shaders.js 的 FOG）
//   lowFog: [从几米开始, 到几米最浓, 最浓多少]       贴地的雾（不写是 [15, 64, 0.9]）
//   air:   [从几米开始, 到几米最浓, 最浓多少]        远处的空气：越远越淡、越虚（不写是 [16, 150, 0.7]）。窄而深的巷子把它提前，纵深才分得出层
//   bands: [{ x, z, y, w, h, opacity, speed, color, softBase }]   横着飘的雾，softBase 让下沿也化开
//   rays:  [{ x, y, z, w, h, opacity, flip }]         斜射的光束（加色）
//          tex: 'ray'（默认，斜的光束）| 'dapple'（一片叶影里漏下的光斑）| 'spark'（一点闪光）| 'glow'（一团柔光）
//          lie: true 平躺在地上（地上的光斑）· ry 绕竖轴转（弧度，贴在侧墙上的光）· speed 起伏快慢 · color
//   motes: { count, box: [x0, y0, z0, x1, y1, z1] }   光里的浮尘
//   haze: false                                      不要天边的亮雾（屋里）
import { THREE, UNIT, SHARED, ORDER, makeTexture, shader, orderOf } from './gl.js';
import { MIST_FS, RAY_FS, MOTE_VS, MOTE_FS } from './shaders.js';
import { mistTexture, rayTexture, hazeTexture, dappleTexture, sparkTexture, glowTexture } from './procedural.js';
import { rng } from '../core/math.js';

// 空气的颜色和"画外的雾"是全局的（所有材质共用 SHARED），所以单独一步：这张地图真正开始显示时才换上（app/chapters.js 的 mount）。
// 换章时新地图是先在后台建好的，建的时候不能动正在显示的那张
export function applyAtmosphere(A) {
  if (A.mist) SHARED.mist.value.set(...A.mist);
  if (A.fogCol) SHARED.fogCol.value.set(A.fogCol);
  SHARED.lowFog.value.set(...(A.lowFog || [15, 64, 0.9]));       // 没写就是序章的贴地雾
  const [near, far, max] = A.air || [16, 150, 0.7];               // 没写就是序章的空气
  SHARED.fogNear.value = near; SHARED.fogFar.value = far; SHARED.fogMax.value = max;
  SHARED.grey.value = 0; SHARED.greyZone.value.set(0, 0, 0, 1);    // 每到一张新地图都从原色开始（上一章的回忆褪色不带过来）
  SHARED.tod.value.set(0, 0, 0, 3); SHARED.lampPos.value.set(0, -99, 0);      // 时辰也回到白天
}

export function buildAtmosphere(scene, A) {
  const out = { haze: null, rays: [], motes: null, bands: [] };      // bands：一条条雾带（和配置里的顺序一样），流程可以让某一条散开

  // 天边的亮雾：把天和地的交界化开，远山的脚浸在里面
  if (A.haze !== false) {
  const haze = new THREE.Mesh(new THREE.CylinderGeometry(390, 390, 90, 48, 1, true), shader(MIST_FS, {
    map: { value: makeTexture(hazeTexture(), false) }, opacity: { value: 0.95 }, uTime: SHARED.uTime, speed: { value: 0 }, rep: { value: 1 }, fogCol: SHARED.fogCol,
  }));
  haze.renderOrder = ORDER.haze; haze.frustumCulled = false; scene.add(haze);
  out.haze = haze; out.hazeOff = [0, 32, 0];
  }

  // 雾带
  (A.bands || []).forEach((b, i) => {
    const tex = makeTexture(mistTexture(31 + i * 7)); tex.wrapS = THREE.RepeatWrapping;
    const m = new THREE.Mesh(UNIT, shader(MIST_FS, {
      map: { value: tex }, opacity: { value: b.opacity ?? 0.6 }, uTime: SHARED.uTime, speed: { value: b.speed ?? 0.004 },
      rep: { value: b.rep ?? Math.max(1, b.w / (b.h * 5)) },
      fogCol: b.color ? { value: new THREE.Color(b.color) } : SHARED.fogCol,
    }));
    if (b.softBase) m.material.defines.SOFT_MIST_BASE = 1;
    m.scale.set(b.w, b.h, 1); m.position.set(b.x || 0, b.y || 0, b.z);
    m.renderOrder = orderOf(b.z) + 1.5; m.frustumCulled = false; scene.add(m);
    out.bands.push(m);
  });

  // 光束、光斑
  const texs = {};
  const texOf = (k, seed) => (texs[k + seed] ||= makeTexture(k === 'dapple' ? dappleTexture(seed) : k === 'spark' ? sparkTexture() : k === 'glow' ? glowTexture('255,236,200') : rayTexture()));
  (A.rays || []).forEach((r, i) => {
    const m = new THREE.Mesh(UNIT, shader(RAY_FS, {
      map: { value: texOf(r.tex || 'ray', r.seed || 3) }, opacity: { value: r.opacity ?? 0.3 }, uTime: SHARED.uTime, phase: { value: r.phase ?? i * 1.9 },
      color: { value: new THREE.Color(r.color || '#fff0c8') }, speed: { value: r.speed ?? 1 }, depthK: { value: r.breathe ?? 1 },
    }));
    m.scale.set(r.w * (r.flip ? -1 : 1), r.h, 1); m.position.set(r.x, r.y || 0, r.z);
    if (r.lie) { m.geometry = new THREE.PlaneGeometry(1, 1); m.rotation.x = -Math.PI / 2; m.position.y = (r.y || 0) + 0.015; }    // 平躺：以中心为准铺在地上
    if (r.ry) m.rotation.y = r.ry;
    m.renderOrder = r.order ?? (r.lie ? orderOf(r.z - (r.h || 1) / 2) + 0.2 : orderOf(r.z) + 2.5); m.frustumCulled = false; scene.add(m);
    m.userData = { id: r.id, base: r.opacity ?? 0.3 };
    out.rays.push(m);
  });

  // 浮尘
  if (A.motes) {
    const { count = 60, box, size = 26 } = A.motes, r = rng(77);
    const pos = new Float32Array(count * 3), seed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = box[0] + r() * (box[3] - box[0]); pos[i * 3 + 1] = box[1] + r() * (box[4] - box[1]); pos[i * 3 + 2] = box[2] + r() * (box[5] - box[2]);
      seed[i] = r();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    const mat = new THREE.ShaderMaterial({
      vertexShader: MOTE_VS, fragmentShader: MOTE_FS, uniforms: { uTime: SHARED.uTime, uSize: { value: size } },
      transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false,
    });
    const pts = new THREE.Points(g, mat); pts.renderOrder = 2000; pts.frustumCulled = false; scene.add(pts);
    out.motes = mat; out.motePoints = pts;
  }
  return out;
}
