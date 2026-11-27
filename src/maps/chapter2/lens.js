// 相机里才看得见的东西（这一章的情景彩蛋）：那块旧布上的纹样，原来都是村里的东西。
//
// 序章教过：相机看得见眼睛看不见的（水里的倒影是狗纹）。这一章接着用，而且是整片的——取景框里的景物是"织出来的"：
//
//   福田纹（白天）  举相机对着草甸，把取景缩到最小：整片草甸在相机屏幕里是一块织锦——黑底上一个套一个的菱形，
//                   顺着田的透视一直铺到天边；它是一行行纬线从你脚下往远处"织"出去的，每织一段"咔哒"一声。
//                   矮草还一丛丛立在上面。屏幕外还是普通的草甸。
//   八角星（深夜）  肉眼看夜空，是零零散散的星。举相机对着天放大：星星一颗颗归了队，排成整整齐齐的一行行，
//                   每一颗都是布上的八角星，一道光顺着一行走过去（梭子带着纬线）；这一夜的黑，就是那块布的底色。
//
// 都画在 LAYER.LENS 上：只有取景相机（相机屏幕、拍出来的照片）看得见。
import { THREE, LAYER, ORDER, SHARED, shader, fogUniforms } from '../../render/gl.js';
import { FOG } from '../../render/shaders.js';
import { floorRectGeometry } from '../../world/painting.js';
import { clamp, smooth } from '../../core/math.js';

// ---------- 福田纹：织出来的草甸 ----------
const WEAVE_FS = `
uniform sampler2D map; uniform float uTime; uniform float reveal; uniform vec2 cell; uniform float motifW; uniform float reach;
varying vec2 vUv; varying vec3 vW; ${FOG}
vec3 threadOf(float r){                                   // 一排菱形一个颜色：骨白、玉绿、稻草金、胭脂红轮着来
  r = mod(r, 4.0);
  return r < 0.5 ? vec3(0.93, 0.90, 0.82) : r < 1.5 ? vec3(0.50, 0.63, 0.38) : r < 2.5 ? vec3(0.86, 0.66, 0.28) : vec3(0.79, 0.23, 0.33);
}
void main(){
  vec2 p = vW.xz;
  float d = distance(vW, cameraPosition), dz = cameraPosition.z - p.y;
  // 一行行织出去：纬线每 0.4 米一行，织到 edge 米远
  float rowD = floor(dz / 0.4) * 0.4, edge = reveal * reach;
  if (rowD > edge || dz < 0.0) discard;
  float front = 1.0 - smoothstep(0.0, 2.4, edge - rowD);                       // 最前沿刚织上的那几行
  // 菱形一个套一个：两套格子错开半格，尖对着尖
  vec2 c1 = p / cell, c2 = c1 + 0.5, f1 = fract(c1), f2 = fract(c2);
  float a1 = texture2D(map, vec2(0.5 + (f1.x - 0.5) * motifW, f1.y)).a;
  float a2 = texture2D(map, vec2(0.5 + (f2.x - 0.5) * motifW, f2.y)).a;
  float m = smoothstep(0.1, 0.6, max(a1, a2));
  float row = a2 > a1 ? floor(c2.y) * 2.0 + 1.0 : floor(c1.y) * 2.0;
  // 布纹：一行行纬线（圆的，中间亮两边暗），花纬是一小段一小段错位的浮线，段与段之间露出黑底
  float detail = 1.0 - smoothstep(7.0, 30.0, d);
  float wy = p.y / 0.11, wr = floor(wy), wf = fract(wy);
  float round_ = mix(1.0, 0.66 + 0.34 * sin(wf * 3.14159), detail);
  float sx = fract(p.x / 0.42 + 0.5 * mod(wr, 2.0));
  float gap = mix(1.0, smoothstep(0.0, 0.07, sx) * smoothstep(1.0, 0.93, sx), detail);
  vec3 ground = vec3(0.13, 0.105, 0.125) * (0.9 + 0.1 * round_);
  ground += vec3(0.05, 0.04, 0.05) * detail * step(0.8, fract(p.x / 0.11)) * step(0.5, wf);      // 黑底里露出的细点（经线）
  vec3 thread = threadOf(row) * round_;
  thread *= 0.86 + 0.14 * sin(p.x * 0.7 - uTime * 1.1 + wr * 0.6);            // 丝光顺着纬线慢慢走
  vec3 c = mix(ground, thread, m * gap);
  // 梭子：最前沿那一行有一道亮横着扫过去
  float sh = fract(p.x / 46.0 - uTime * 0.9 + rowD * 0.13);
  c += vec3(1.0, 0.92, 0.74) * front * (0.10 + 0.5 * smoothstep(0.9, 1.0, sh));
  c = mix(c, fogCol, fogAmount(vW) * 0.85);
  float a = 0.95 * (1.0 - 0.35 * front);
  gl_FragColor = vec4(c * a, a);
}`;

// ---------- 八角星：夜空 ----------
// order 0：零散的星（眼睛看到的）；order 1：一行行排整齐的八角星（相机里放大了才是）
const STAR_FS = `
uniform sampler2D map; uniform float uTime; uniform float amount; uniform float order; uniform vec2 grid;
varying vec2 vUv;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main(){
  vec2 g = vUv * grid;
  float row = floor(g.y);
  g.x += 0.5 * mod(row, 2.0);                                                  // 隔一行错开半格
  vec2 id = vec2(floor(g.x), row), q = fract(g);
  float h = hash(id), h2 = hash(id + 7.3), h3 = hash(id + 19.1);
  vec2 dq = q - 0.5 - (vec2(h2, h3) - 0.5) * 0.64 * (1.0 - order);             // 没排整齐时各在各的位置
  float size = mix(0.045 + 0.05 * h3, 0.34, order);
  float dotA = smoothstep(size, size * 0.25, length(dq));
  vec2 uv = dq / (size * 2.0) + 0.5;
  float motif = (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) ? smoothstep(0.12, 0.6, texture2D(map, uv).a) : 0.0;      // 压掉图边上那一点点杂色，不留方框
  float shape = mix(dotA, motif, smoothstep(0.3, 0.75, order));
  float twinkle = (0.35 + 0.65 * h2) * (0.7 + 0.3 * sin(uTime * (0.8 + h * 1.7) + h2 * 40.0)) * step(0.4, h);
  float wave = 0.6 + 0.4 * smoothstep(0.75, 1.0, sin(id.x * 0.5 - uTime * 1.5 + row * 1.3));   // 一道光顺着这一行走过去
  float bright = mix(twinkle, wave, order);
  float rc = mod(row, 3.0);
  vec3 rowCol = rc < 0.5 ? vec3(0.93, 0.90, 0.82) : rc < 1.5 ? vec3(0.86, 0.66, 0.28) : vec3(0.79, 0.23, 0.33);
  vec3 col = mix(vec3(0.94, 0.91, 0.84), rowCol, order);
  float sky = smoothstep(0.27, 0.36, vUv.y);                                   // 天边没有星
  float a = shape * bright * sky;
  // 排整齐以后，夜空就是那块布的黑底：云淡下去，露出一行行细细的纬线
  float cloth = order * sky * 0.62;
  vec3 ground = vec3(0.13, 0.105, 0.125) * (0.84 + 0.16 * sin(fract(g.y * 9.0) * 3.14159));
  vec3 c = mix(ground, col, a);
  float al = max(a, cloth) * amount;
  gl_FragColor = vec4(c * al, al);
}`;

export function buildLens(world, { futian, stars }) {
  const M = world.manifest;
  // 福田纹：一张和草甸一样大的片，贴着地面，只有取景相机看得见。压在草甸上、泥坪和土路下面
  const wt = world.tex.motif_futian; wt.wrapS = wt.wrapT = THREE.RepeatWrapping; wt.needsUpdate = true;
  const weave = shader(WEAVE_FS, { ...fogUniforms(), map: { value: wt }, uTime: SHARED.uTime, reveal: { value: 0 },
    cell: { value: new THREE.Vector2(...futian.cell) }, motifW: { value: M.motif_futian.aspect }, reach: { value: 100 } });
  const field = new THREE.Mesh(floorRectGeometry(futian.rect), weave);
  field.layers.set(LAYER.LENS); field.renderOrder = ORDER.ground + 0.1; field.frustumCulled = false; field.visible = false;
  world.scene.add(field);

  // 星：照着天的圆筒各做一层——眼睛看的（零散）和相机看的（会归队）
  const sky = world.skyMeshes[0], off = world.follow.find((f) => f.obj === sky).off;
  const starMat = (order) => shader(STAR_FS, { map: { value: world.tex.motif_star }, uTime: SHARED.uTime, amount: { value: 0 }, order: { value: order }, grid: { value: new THREE.Vector2(168, 28) } });
  const eye = new THREE.Mesh(sky.geometry, starMat(0)), lens = new THREE.Mesh(sky.geometry, starMat(0));
  for (const [m, layer] of [[eye, LAYER.EYE], [lens, LAYER.LENS]]) {
    m.layers.set(layer); m.renderOrder = ORDER.sky + 0.6; m.frustumCulled = false; m.visible = false;
    world.scene.add(m); world.addFollow(m, off);
  }

  const st = { reveal: 0, weaveOn: false, lastRow: 0, order: 0 };
  return {
    state: st,
    // 每帧。night：夜深了多少（0..1）；wantField：现在该不该织出福田纹（流程按"举着相机、缩到最小、对着草甸"判断）；
    // tease：不该织满的时候先露出多少（0..1）——举着相机对着草甸、还没缩小时，只有脚边几行是织出来的
    update(dt, { cam, night, wantField, tease = 0, onRow }) {
      // 福田纹：织出去比收回来慢（看得见它一行行织），每织一段"咔哒"一声
      const goal = wantField ? 1 : tease;
      st.reveal = st.reveal < goal ? Math.min(goal, st.reveal + dt / 2.2) : Math.max(goal, st.reveal - dt * 2.5);
      weave.uniforms.reveal.value = st.reveal * st.reveal * (3 - 2 * st.reveal);
      field.visible = st.reveal > 0.001;
      const row = Math.floor(weave.uniforms.reveal.value * 12);
      if (wantField && row > st.lastRow && onRow) onRow(row);
      st.lastRow = row;
      // 星：夜里才有；相机放大了归队
      eye.visible = lens.visible = night > 0.01;
      eye.material.uniforms.amount.value = lens.material.uniforms.amount.value = night;
      st.order = cam ? smooth(stars.zoom[0], stars.zoom[1], cam.zoomCur) * smooth(0.5, 1, cam.camT) : 0;
      lens.material.uniforms.order.value = st.order;
    },
  };
}
