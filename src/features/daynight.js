// 天翻面：第二章的"褪色"不是变灰，是天黑了。
//
// 天像一张张纸卡翻过去——天分成一条条横着的纸条，一条接一条绕着自己的横轴翻个面，翻过去就是另一个时辰的同一片云
//（三张天是同一片云，只换了颜色）。地上的一切跟着换时辰：傍晚压暗一点、带旧玫瑰色；夜里沉进带梅紫的靛黑，几乎没有颜色，
// 只有那盏灯照到的地方颜色回来（render/shaders.js 的 timeOfDay，写了 keep 的卡不受影响）。
// 太阳那张纸片也翻过去，背面是月亮。
//
//   const sky = new DayNight(world, { day: 'sky_day', dusk: 'sky_dusk', night: 'sky_night', disc: { sun: 'sun_disc', moon: 'moon_disc', ... } });
//   await sky.turn(clock, 'dusk');      // 白天 → 傍晚（从天边往上翻）
//   await sky.turn(clock, 'night');     // 傍晚 → 深夜（从天顶往下翻）
//   await sky.turn(clock, 'day');       // 翻回白天
//   sky.lamp(clock, [x, y, z], 1);      // 灯亮（0 = 灭）
import { THREE, SHARED, ORDER, UNIT, makeTexture, shader } from '../render/gl.js';
import { cardMaterial } from '../render/card.js';
import { platform } from '../platform/index.js';
import { lerp, ease } from '../core/math.js';

// 一条条纸条翻面。k：整体进度 0..1；dir：1 从下往上一条条翻，-1 从上往下；每条翻的时候绕自己的中线压扁再展开，背面是另一张天
const TURN_FS = `
uniform sampler2D mapA; uniform sampler2D mapB; uniform float rep; uniform float k; uniform float dir; uniform float bands; uniform float amount;
varying vec2 vUv;
void main(){
  float bi = floor(min(vUv.y, 0.9999) * bands), t = fract(min(vUv.y, 0.9999) * bands);
  float first = dir > 0.0 ? bi / bands : 1.0 - (bi + 1.0) / bands;       // 这一条排第几个翻（0 最先）
  float span = 0.42;                                                     // 每一条自己翻一次占整个过程的多少
  float p = clamp((k - first * (1.0 - span)) / span, 0.0, 1.0);
  p = p * p * (3.0 - 2.0 * p);
  float c = cos(p * 3.14159265), sc = max(abs(c), 0.002);
  float tl = 0.5 + (t - 0.5) / sc;                                       // 纸条压扁以后，这个像素落在纸条的哪里
  vec2 uv = vec2(vUv.x * rep, (bi + clamp(tl, 0.0, 1.0)) / bands);
  vec3 a = texture2D(mapA, uv).rgb, b = texture2D(mapB, uv).rgb;
  vec3 col = c > 0.0 ? a : b;
  col *= mix(0.74, 1.0, sc);                                             // 侧过去的时候暗一点
  col += vec3(0.10, 0.08, 0.07) * smoothstep(0.08, 0.0, abs(abs(tl - 0.5) - 0.5)) * (1.0 - sc);   // 纸条的边上一道亮
  float inside = step(0.0, tl) * step(tl, 1.0);
  vec3 behind = mix(texture2D(mapA, vec2(vUv.x * rep, vUv.y)).rgb, texture2D(mapB, vec2(vUv.x * rep, vUv.y)).rgb, p) * 0.82;   // 纸条之间露出的缝：后面暗一点（太暗的话天顶会横着几道黑圈）
  col = mix(behind, col, inside);
  gl_FragColor = vec4(col * amount, amount);
}`;

// 三个时辰：地上的"时辰"量（SHARED.tod 的 x 傍晚、y 夜）、空气的颜色、水面映出的天
const TIMES = {
  day: { x: 0, y: 0, fog: '#e9ece3', water: '#dfe6e2' },
  dusk: { x: 1, y: 0, fog: '#c7a9ab', water: '#c9a09e' },
  night: { x: 0, y: 1, fog: '#283072', water: '#344290' },      // 蓝夜（原来是梅紫黑 '#1f1725' / '#2a2136'）
};

// 深夜的天染成什么蓝：[最暗处, 中间, 云的亮边]
const NIGHT_SKY = ['#1a2266', '#2f3f9e', '#97a2e2'];

export class DayNight {
  // tex：三张天的贴图名；disc：{ sun, moon, at: [方位（弧度，向左为正）, 仰角], size（米，在 dist 米远处）, moonSize（月亮多大，不写和太阳一样）}；onWater(color)：水面映的天换颜色时回调
  // nightRamp：深夜那张天照什么颜色重新上色（[暗, 中, 亮]）；给 null 就用图上原来的颜色（图本身就是画好的夜空）
  constructor(world, { day, dusk, night, disc = null, onWater = null, bands = 9, nightRamp = NIGHT_SKY }) {
    this.world = world; this.now = 'day'; this.onWater = onWater;
    this.tex = { day: world.tex.sky, dusk: this.skyTexture(world.tex[dusk].image), night: this.skyTexture(world.tex[night].image, nightRamp) };
    this.mat = shader(TURN_FS, { mapA: { value: this.tex.day }, mapB: { value: this.tex.dusk }, rep: { value: world.skySpec.repeat },
      k: { value: 0 }, dir: { value: 1 }, bands: { value: bands }, amount: { value: 0 } });
    for (const sky of world.skyMeshes) {
      const m = new THREE.Mesh(sky.geometry, this.mat);
      m.renderOrder = ORDER.sky + 0.4; m.frustumCulled = false; world.scene.add(m);
      world.addFollow(m, world.follow.find((f) => f.obj === sky).off);
    }
    this.fog = new THREE.Color(TIMES.day.fog); this.waterCol = new THREE.Color(TIMES.day.water);
    if (disc) this.addDisc(disc);
  }

  // 和世界里那张天同一个做法：最上面渐渐化成一个纯色（天顶用这个纯色，接缝处没有分界），左右镜像着接
  // ramp：给了就照明暗重新上色（[暗, 中, 亮] 三个颜色）——深夜那张天原图是梅紫的黑，照这条阶梯染成蓝夜，云的形状不变
  skyTexture(img, ramp = null) {
    const cv = platform.createCanvas(img.width, img.height), g = cv.getContext('2d');
    g.drawImage(img, 0, 0);
    if (ramp) {
      const im = g.getImageData(0, 0, img.width, img.height), d = im.data, lum = (i) => d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
      let lo = 255, hi = 0;
      for (let i = 0; i < d.length; i += 4 * 97) { const l = lum(i); if (l < lo) lo = l; if (l > hi) hi = l; }
      const [A, B, C] = ramp.map((h) => [1, 3, 5].map((j) => parseInt(h.slice(j, j + 2), 16)));
      for (let i = 0; i < d.length; i += 4) {
        const t = Math.min(1, Math.max(0, (lum(i) - lo) / Math.max(1, hi - lo))), a = t < 0.5 ? A : B, b = t < 0.5 ? B : C, k = t < 0.5 ? t * 2 : t * 2 - 1;
        d[i] = a[0] + (b[0] - a[0]) * k; d[i + 1] = a[1] + (b[1] - a[1]) * k; d[i + 2] = a[2] + (b[2] - a[2]) * k;
      }
      g.putImageData(im, 0, 0);
    }
    const top = g.getImageData(0, 0, img.width, 6).data; let r = 0, gg = 0, b = 0;
    for (let i = 0; i < top.length; i += 4) { r += top[i]; gg += top[i + 1]; b += top[i + 2]; }
    const n = top.length / 4, gr = g.createLinearGradient(0, 0, 0, img.height * 0.4);
    gr.addColorStop(0, `rgb(${Math.round(r / n)},${Math.round(gg / n)},${Math.round(b / n)})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, img.width, img.height * 0.4);
    const t = makeTexture(cv, false);
    t.wrapS = THREE.MirroredRepeatWrapping;
    return t;
  }

  // 太阳 / 月亮：一张挂在天上的圆纸片，跟着人走（永远走不到它跟前）。不受时辰影响（keep）
  addDisc({ sun, moon, at, size = 26, moonSize = size, dist = 340 }) {
    const w = this.world;
    this.discTex = { sun: w.tex[sun], moon: w.tex[moon] };
    const m = new THREE.Mesh(UNIT, cardMaterial(this.discTex.sun, { fogMax: 0, mistK: 0, ao: 1, keep: true, opacity: 0.92 }));
    m.scale.set(size, size, 1); m.renderOrder = ORDER.cloud + 0.5; m.frustumCulled = false; w.scene.add(m);      // 贴在云的上面：云飘过来不会把它遮掉一块
    m.rotation.order = 'YXZ';                              // 纸片永远正对着你（moveDisc 里转）：挂在哪都是正圆，不会被看扁
    this.disc = { m, size, dist, off: [0, 0, 0], sizes: { sun: size, moon: moonSize } };
    w.addFollow(m, this.disc.off);
    this.moveDisc(at[0], at[1]);
  }
  // 方位（弧度，正前方为 0，向左为正）和仰角
  moveDisc(az, el) {
    const d = this.disc; if (!d) return;
    d.az = az; d.el = el;
    d.off[0] = -Math.sin(az) * d.dist; d.off[2] = -Math.cos(az) * d.dist; d.off[1] = Math.tan(el) * d.dist - d.size / 2;
    d.m.rotation.set(el, az, 0);
  }
  // 纸片换成太阳或月亮那张图（各有各的大小）
  showDisc(which) {
    const d = this.disc; if (!d) return;
    d.m.material.uniforms.map.value = this.discTex[which];
    d.size = d.sizes[which]; d.m.scale.set(d.size, d.size, 1);
    this.moveDisc(d.az, d.el);
  }
  // 太阳换成月亮（或换回来）：淡下去、换图、再淡出来。纸片一直是正圆，不压扁
  async flipDisc(clock, to, dur = 0.9) {
    const d = this.disc; if (!d) return;
    const u = d.m.material.uniforms, full = 0.92;
    let swapped = false;
    await clock.tween(dur, (k) => {
      if (k >= 0.5 && !swapped) { swapped = true; this.showDisc(to); }
      u.opacity.value = full * Math.abs(1 - 2 * k);
    }, ease.lin);
    if (!swapped) this.showDisc(to);
    u.opacity.value = full;
  }

  // 翻到另一个时辰。dir：1 从天边往上翻，-1 从天顶往下翻（不写：入夜往下，其余往上）
  async turn(clock, to, { dur = 2.6, dir = null } = {}) {
    if (to === this.now) return;
    const from = this.now, A = TIMES[from], B = TIMES[to], u = this.mat.uniforms, tod = SHARED.tod.value;
    u.mapA.value = this.tex[from]; u.mapB.value = this.tex[to]; u.dir.value = dir ?? (to === 'night' ? -1 : 1); u.k.value = 0; u.amount.value = 1;
    const fogA = new THREE.Color(A.fog), fogB = new THREE.Color(B.fog), wA = new THREE.Color(A.water), wB = new THREE.Color(B.water);
    // 入夜：傍晚的量留着，夜的量盖上去；天亮：先把傍晚的量拿掉，夜的量退回去
    if (to === 'day') tod.x = from === 'dusk' ? tod.x : 0;
    const x0 = tod.x, y0 = tod.y, x1 = to === 'night' ? x0 : B.x, y1 = B.y;
    await clock.tween(dur, (k, p) => {
      u.k.value = p;
      tod.x = lerp(x0, x1, k); tod.y = lerp(y0, y1, k);
      SHARED.fogCol.value.copy(this.fog.copy(fogA).lerp(fogB, k));
      if (this.onWater) this.onWater(this.waterCol.copy(wA).lerp(wB, k));
    }, ease.inOut);
    this.now = to;
    if (to === 'day') { u.amount.value = 0; tod.x = tod.y = 0; }
  }

  // 一下子换到另一个时辰（不演翻面）：布局编辑器看夜里那一面时用
  jump(to) {
    const B = TIMES[to], u = this.mat.uniforms, tod = SHARED.tod.value;
    u.mapA.value = this.tex[this.now]; u.mapB.value = this.tex[to]; u.k.value = 1; u.amount.value = to === 'day' ? 0 : 1;
    tod.x = B.x; tod.y = B.y;
    SHARED.fogCol.value.copy(this.fog.set(B.fog));
    if (this.onWater) this.onWater(this.waterCol.set(B.water));
    this.showDisc(to === 'night' ? 'moon' : 'sun');
    this.now = to;
  }

  // 那盏灯：亮在哪、照多远（米）。on：亮多少（0..1）
  lamp(clock, pos, on, { reach = 2.8, dur = 0.5 } = {}) {
    const tod = SHARED.tod.value, z0 = tod.z;
    if (pos) SHARED.lampPos.value.set(...pos);
    tod.w = reach;
    return clock.tween(dur, (k) => { tod.z = lerp(z0, on, k); }, ease.out);
  }
}
