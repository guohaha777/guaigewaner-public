// 氛围：雾带、光束、浮尘、天边的亮雾。都是"场景级"的东西，不属于任何一张卡。
// 每张地图在自己的 layout.js 里写一份 ATMOS 数据，交给 buildAtmosphere。
//
//   mist:  [中心x, 中心z, 清楚的半径, 全雾的半径]   画外慢慢化进雾里（着色器里算，见 shaders.js 的 FOG）
//   lowFog: [从几米开始, 到几米最浓, 最浓多少]       贴地的雾（不写是 [15, 64, 0.9]）
//   bands: [{ z, y, w, h, opacity, speed }]          一条条横着飘的雾，隔在村子和远山之间
//   rays:  [{ x, y, z, w, h, opacity, flip }]         斜射的光束（加色）
//   motes: { count, box: [x0, y0, z0, x1, y1, z1] }   光里的浮尘
import { THREE, UNIT, SHARED, ORDER, makeTexture, shader, orderOf } from './gl.js';
import { MIST_FS, RAY_FS, MOTE_VS, MOTE_FS } from './shaders.js';
import { mistTexture, rayTexture, hazeTexture } from './procedural.js';
import { rng } from '../core/math.js';

// 空气的颜色和"画外的雾"是全局的（所有材质共用 SHARED），所以单独一步：这张地图真正开始显示时才换上（app/chapters.js 的 mount）。
// 换章时新地图是先在后台建好的，建的时候不能动正在显示的那张
export function applyAtmosphere(A) {
  if (A.mist) SHARED.mist.value.set(...A.mist);
  if (A.fogCol) SHARED.fogCol.value.set(A.fogCol);
  SHARED.lowFog.value.set(...(A.lowFog || [15, 64, 0.9]));       // 没写就是序章的贴地雾
}

export function buildAtmosphere(scene, A) {

  // 天边的亮雾：把天和地的交界化开，远山的脚浸在里面
  const haze = new THREE.Mesh(new THREE.CylinderGeometry(390, 390, 90, 48, 1, true), shader(MIST_FS, {
    map: { value: makeTexture(hazeTexture(), false) }, opacity: { value: 0.95 }, uTime: SHARED.uTime, speed: { value: 0 }, rep: { value: 1 }, fogCol: SHARED.fogCol,
  }));
  haze.renderOrder = ORDER.haze; haze.frustumCulled = false; scene.add(haze);
  const out = { haze, hazeOff: [0, 32, 0] };

  // 雾带
  (A.bands || []).forEach((b, i) => {
    const tex = makeTexture(mistTexture(31 + i * 7)); tex.wrapS = THREE.RepeatWrapping;
    const m = new THREE.Mesh(UNIT, shader(MIST_FS, {
      map: { value: tex }, opacity: { value: b.opacity ?? 0.6 }, uTime: SHARED.uTime, speed: { value: b.speed ?? 0.004 }, rep: { value: b.rep ?? Math.max(1, b.w / (b.h * 5)) }, fogCol: SHARED.fogCol,
    }));
    m.scale.set(b.w, b.h, 1); m.position.set(b.x || 0, b.y || 0, b.z);
    m.renderOrder = orderOf(b.z) + 1.5; m.frustumCulled = false; scene.add(m);
  });

  // 光束
  const rayTex = makeTexture(rayTexture());
  (A.rays || []).forEach((r, i) => {
    const m = new THREE.Mesh(UNIT, shader(RAY_FS, {
      map: { value: rayTex }, opacity: { value: r.opacity ?? 0.3 }, uTime: SHARED.uTime, phase: { value: i * 1.9 }, color: { value: new THREE.Color(r.color || '#fff0c8') },
    }));
    m.scale.set(r.w * (r.flip ? -1 : 1), r.h, 1); m.position.set(r.x, r.y || 0, r.z);
    m.renderOrder = orderOf(r.z) + 2.5; m.frustumCulled = false; scene.add(m);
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
    out.motes = mat;
  }
  return out;
}
