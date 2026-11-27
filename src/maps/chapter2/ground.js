// 这一章的地面：草甸、水车旁的一小片水、泥坪四周的土沿。
//
// 龙州不种水稻：田野是绿油油的草甸，作物是甘蔗和香蕉（立着的卡，在 layout.js）。
// 草甸是一张正俯视的草地按世界坐标一格格铺开，叠两层不同大小的看不出重复；上面有云影慢慢走过去——天很大。
// 草甸当中有一块圆盘（转盘，features/turntable.js）：盘里的地跟着盘一起转，盘沿在转的时候显出一道纸缝；
// 转到夜里那一面，盘里换成村巷的石板。
// 水只有水车旁那一小片：一块边缘不齐的水塘，近处看得见水底，远一点映着天的颜色（天翻面时跟着换：features/daynight.js 的 onWater）。
import { THREE, ORDER, SHARED, shader, fogUniforms, makeTexture } from '../../render/gl.js';
import { NOISE, FOG } from '../../render/shaders.js';
import { floorRectGeometry } from '../../world/painting.js';
import { cv } from '../../render/procedural.js';
import { rng } from '../../core/math.js';

const MEADOW_FS = `
uniform sampler2D map; uniform float opacity; uniform float uTime; uniform float tile;
uniform vec4 disc; uniform float seam; uniform sampler2D pave; uniform float paveK; uniform vec2 paveTile;
varying vec2 vUv; varying vec3 vW; ${NOISE} ${FOG}
void main(){
  vec2 p = vW.xz;
  // 转盘：盘里的地按盘转过的角度取图（disc：圆心 x、z，半径，转过的角度）。盘沿被噪声啃得不齐，跟着盘转
  vec2 dq = p - disc.xy; float ca = cos(disc.w), sa = sin(disc.w);
  vec2 ql = vec2(dq.x * ca - dq.y * sa, dq.x * sa + dq.y * ca);
  float rim = disc.z + (vnoise(normalize(ql + 1e-4) * 5.0 + 9.0) - 0.5) * 0.3, dr = length(dq);
  float inDisc = 1.0 - smoothstep(rim - 0.05, rim + 0.05, dr);
  if (inDisc > 0.5) p = disc.xy + ql;
  float f = fogAmount(vW);
  vec3 c = texture2D(map, p / tile, f * 2.0 + dofBias(vW)).rgb;
  c = mix(c, texture2D(map, p / (tile * 3.3) + 0.37).rgb, 0.45);               // 再叠一层放大、错开的：看不出一格一格地重复
  c *= 0.88 + 0.24 * vnoise(p * 0.21);                                         // 一片深一片浅
  float near = 1.0 - smoothstep(6.0, 26.0, distance(vW, cameraPosition));
  c *= 1.0 + near * (vnoise(p * vec2(7.0, 2.6)) - 0.5) * 0.3;                  // 近处看得出一撮一撮的草
  c = mix(c, vec3(dot(c, vec3(0.299, 0.587, 0.114))), 0.14);                   // 哑一点：矿物色，不是塑料绿
  c = greyOut(c, vW);                                                          // 回忆里褪色、入夜压蓝：只管草甸；下面的石板自带夜色
  if (paveK > 0.0) {                                                           // 夜里那一面：盘里是村巷的石板（从总图的横街上取的）
    vec3 st = texture2D(pave, (p - disc.xy) / paveTile, dofBias(vW)).rgb;
    st *= 0.9 + 0.2 * vnoise(p * 0.45);
    c = mix(c, st, paveK * inDisc);
  }
  float edge = 1.0 - smoothstep(0.0, 0.11, abs(dr - rim));                     // 盘沿的纸缝：一道暗线，里侧压一线亮（转的时候才有）
  c *= 1.0 - seam * 0.42 * edge;
  c += seam * 0.10 * (1.0 - smoothstep(0.0, 0.07, abs(dr - rim + 0.16)));
  float cloud = vnoise(p * 0.035 + vec2(uTime * 0.012, uTime * 0.005));       // 云影慢慢走过草甸
  c *= mix(1.0, 0.86, smoothstep(0.52, 0.72, cloud));
  c = mix(c, fogCol, f * (1.0 - paveK * inDisc));
  gl_FragColor = vec4(c * opacity, opacity);
}`;

const POND_FS = `
uniform sampler2D map; uniform float opacity; uniform float uTime; uniform float tile; uniform vec3 skyCol; uniform float glint; uniform vec4 pond;
varying vec2 vUv; varying vec3 vW; ${NOISE} ${FOG}
void main(){
  vec2 p = vW.xz;
  // 水塘的形状：一个椭圆，边缘被噪声啃得不齐；最外面一圈是湿泥
  float r = length((p - pond.xy) / pond.zw) + (vnoise(p * 1.3) - 0.5) * 0.34;
  float a = 1.0 - smoothstep(0.92, 1.0, r);
  if (a < 0.004) discard;
  vec2 uv = p / tile + vec2(sin(p.y * 0.9 + uTime * 0.5), sin(p.x * 0.7 - uTime * 0.4)) * 0.006;
  float f = fogAmount(vW);
  vec3 c = texture2D(map, uv, f * 2.0 + dofBias(vW)).rgb;
  c = mix(c, vec3(0.36, 0.28, 0.25), smoothstep(0.7, 0.95, r) * 0.75);         // 水边的湿泥
  c = greyOut(c, vW);
  c = mix(c, skyCol, 0.34 * (1.0 - smoothstep(0.6, 0.95, r)));                 // 水面映着天
  float l = sin(p.y * 13.0 + sin(p.x * 1.5 + uTime * 0.6) * 2.2 - uTime * 0.9);
  c += skyCol * smoothstep(0.93, 1.0, l) * 0.12 * glint * (1.0 - smoothstep(0.5, 0.9, r));   // 细细的亮纹
  c = mix(c, fogCol, f);
  gl_FragColor = vec4(c * a * opacity, a * opacity);
}`;

function patch(world, id, rect, mat, order) {
  const mesh = new THREE.Mesh(floorRectGeometry(rect), mat);
  mesh.renderOrder = order; mesh.frustumCulled = false;
  world.scene.add(mesh); world.patches[id] = { mesh, rect, water: false };
  return mat;
}

// 夜里的小径和横街：总图上的地面那一件，照总图的透视投在地上——从总图的站位看和总图一模一样，往旁边走它就是一块真的地。
// 贴图里取哪一点是按"这一点在片自己的坐标里在哪"算的（不是世界坐标），所以片跟着转盘转的时候图不会滑。
const STREET_VS = `
varying vec3 vL; varying vec3 vW;
void main(){ vL = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const STREET_FS = `
uniform sampler2D map; uniform float opacity; uniform vec4 view; uniform vec4 rect; uniform vec2 at;
varying vec3 vL; varying vec3 vW; ${FOG}
void main(){
  float depth = at.y - vL.z;                                                   // 离总图的站位多远（沿正前方）
  if (depth < 0.3) discard;
  vec2 px = vec2(view.z + view.x * (vL.x - at.x) / depth, view.y + view.x * view.w / depth);   // 落在总图画布的哪个像素（view：焦距、地平线、中线、眼高）
  vec2 q = (px - rect.xy) / (rect.zw - rect.xy);
  if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) discard;
  vec4 t = texture2D(map, vec2(q.x, 1.0 - q.y), dofBias(vW));
  float k = opacity * smoothstep(0.0, 0.04, q.x) * smoothstep(0.0, 0.04, 1.0 - q.x) * smoothstep(0.0, 0.1, 1.0 - q.y);   // 总图的左、右、下三条边化开，接到四周铺的石板上
  gl_FragColor = t * k;
}`;
// rect：这张图在总图画布上的位置 [左, 上, 右, 下]；view：layout.js 的 NIGHT_VIEW。返回这一片（材质的 opacity 由流程管）
export function buildStreet(world, id, texName, rect, view) {
  const g = (v) => view.f * view.eye / (v - view.horizon), near = g(rect[3]), far = g(rect[1]);
  const x = (u, d) => view.at[0] + (u - view.center) * d / view.f;
  const floor = [x(rect[0], far), view.at[1] - far, x(rect[2], far), view.at[1] - near];
  const mat = shader(STREET_FS, { ...fogUniforms(), map: { value: world.tex[texName] }, opacity: { value: 0 },
    view: { value: new THREE.Vector4(view.f, view.horizon, view.center, view.eye) }, rect: { value: new THREE.Vector4(...rect) }, at: { value: new THREE.Vector2(...view.at) } }, { vs: STREET_VS });
  patch(world, id, floor, mat, ORDER.ground + 0.3);
  return world.patches[id].mesh;
}

// 草甸：返回它的材质。disc：转盘 { at: [x, z], r }；pave：夜里盘里铺的石板 { tex, tile: [横, 纵]（米）}
// 材质上流程会动的量：disc.w 盘转过的角度 · seam 盘沿的纸缝显不显 · paveK 盘里换成石板多少
export function buildMeadow(world, texName, { rect, tile }, disc, pave) {
  const tex = world.tex[texName], stone = world.tex[pave.tex];
  tex.wrapS = tex.wrapT = THREE.MirroredRepeatWrapping; tex.needsUpdate = true;
  stone.wrapS = stone.wrapT = THREE.RepeatWrapping; stone.needsUpdate = true;      // 石板那张四边接得上，照原样重复（镜像着铺会一对一对地对称）
  return patch(world, 'meadow', rect, shader(MEADOW_FS, { ...fogUniforms(), map: { value: tex }, opacity: { value: 1 }, uTime: SHARED.uTime, tile: { value: tile },
    disc: { value: new THREE.Vector4(disc.at[0], disc.at[1], disc.r, 0) }, seam: { value: 0 },
    pave: { value: stone }, paveK: { value: 0 }, paveTile: { value: new THREE.Vector2(...pave.tile) } }), ORDER.ground);
}

// 水塘：at 中心 [x, z]，r 两个半径（米）。返回它的材质（skyCol：映的天；glint：亮纹多少）
export function buildPond(world, texName, { at, r, tile }) {
  const tex = world.tex[texName];
  tex.wrapS = tex.wrapT = THREE.MirroredRepeatWrapping; tex.needsUpdate = true;
  const rect = [at[0] - r[0] * 1.25, at[1] - r[1] * 1.25, at[0] + r[0] * 1.25, at[1] + r[1] * 1.25];
  return patch(world, 'pond', rect, shader(POND_FS, { ...fogUniforms(), map: { value: tex }, opacity: { value: 1 }, uTime: SHARED.uTime, tile: { value: tile },
    skyCol: { value: new THREE.Color('#dfe6e2') }, glint: { value: 1 }, pond: { value: new THREE.Vector4(at[0], at[1], r[0], r[1]) } }), ORDER.ground + 0.15);
}

// 一小片边缘不齐的泥土（压在石板上）：草木脚下要有土，不是直接立在地砖上。img：一张泥地的图。返回一张贴图
export function soilTexture(img, seed = 5) {
  const S = 256, [c, g] = cv(S, S), r = rng(seed), n = 28;
  g.drawImage(img, 0, 0, S, S);
  g.globalCompositeOperation = 'destination-in';                                 // 只留一块不齐的圆
  g.beginPath();
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, rad = S * (0.38 + 0.1 * r()); g.lineTo(S / 2 + Math.cos(a) * rad, S / 2 + Math.sin(a) * rad); }
  g.closePath(); g.fill();
  const fade = g.createRadialGradient(S / 2, S / 2, S * 0.3, S / 2, S / 2, S * 0.5);                // 边上薄下去
  fade.addColorStop(0, 'rgba(0,0,0,1)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = fade; g.fillRect(0, 0, S, S);
  return makeTexture(c);
}

// 泥坪的土沿：一圈不齐的湿泥压在泥地的四条直边上（外沿、内沿都是抖的），边上零星几笔草。
// rect：整张贴图铺在哪 [x0, z0, x1, z1]；inner：泥地的矩形。返回一张贴图
export function yardEdgeTexture(rect, inner, seed = 23) {
  const S = 84, W = Math.round((rect[2] - rect[0]) * S), H = Math.round((rect[3] - rect[1]) * S), r = rng(seed);
  const [c, g] = cv(W, H);
  const px = (x) => (x - rect[0]) * S, pz = (z) => (z - rect[1]) * S;
  // 沿泥地的四边走一圈，每隔一小段往外 / 往里抖一点
  const ring = (out) => {
    const pts = [], step = 0.34, [x0, z0, x1, z1] = inner;
    const jig = () => (out > 0 ? 0.12 + r() * 0.3 : -(0.1 + r() * 0.42));
    for (let x = x0; x < x1; x += step) pts.push([x, z0 - jig()]);
    for (let z = z0; z < z1; z += step) pts.push([x1 + jig(), z]);
    for (let x = x1; x > x0; x -= step) pts.push([x, z1 + jig()]);
    for (let z = z1; z > z0; z -= step) pts.push([x0 - jig(), z]);
    return pts;
  };
  const trace = (pts, rev) => { (rev ? [...pts].reverse() : pts).forEach(([x, z], i) => (i ? g.lineTo(px(x), pz(z)) : g.moveTo(px(x), pz(z)))); g.closePath(); };
  const outer = ring(1);
  for (const [col, a] of [['#6b5a44', 0.95], ['#7d6850', 0.7], ['#8f745e', 0.45]]) {      // 往里一圈比一圈浅、一圈比一圈窄：和泥地接上
    g.beginPath(); trace(outer, false); trace(ring(-1), true);
    g.globalAlpha = a; g.fillStyle = col; g.fill('evenodd');
  }
  // 草从外面长进来：沿着外沿一圈草叶
  g.globalAlpha = 0.9; g.lineCap = 'round';
  for (let i = 0; i < 420; i++) {
    const [x, z] = outer[Math.floor(r() * outer.length)], gx = px(x) + (r() - 0.5) * 22, gz = pz(z) + (r() - 0.5) * 18;
    g.strokeStyle = ['#6f9a48', '#8fb052', '#a9c060'][Math.floor(r() * 3)]; g.lineWidth = 1.8 + r() * 2;
    g.beginPath(); g.moveTo(gx, gz); g.lineTo(gx + (r() - 0.5) * 10, gz - 6 - r() * 10); g.stroke();
  }
  return makeTexture(c);
}
