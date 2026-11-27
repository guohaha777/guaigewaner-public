// 加载页：织一块锦。
//
// 暖白的纸上，一块竖幅的锦从下往上织出来，每织完一格，一张小纸卡就从躺着变成立起来——
// 这和进游戏之后"整个村子的纸卡一张张立起来"是同一个动作。织的进度就是资源加载的进度。
// 织的时候页面上没有任何文字：只有这块锦，和一枚珊瑚色的小菱形（织到哪了）。
// 织完后，锦上浮出一块竖版的白色牌子，竖排着系列名、章名和英文章标（序章是 PROLOGUE，之后是 CHAPTER 1…）；轻点一下，整块锦的纸卡从花心向外一圈圈躺下，露出村子。
//
// 锦本身是一张内嵌的色块图（loom-pattern.js，由壮锦基础形的照片做成，tools/make_loom_pattern.py），
// 织的"格子"只有 72×97 个，每织一格就亮出它那一小块——纹样的细节在图里，格子再多也不会更清楚，只会更慢。
import { THREE } from '../render/gl.js';
import { cv, solidCanvas } from '../render/procedural.js';
import * as art from './art.js';
import { clamp, smooth, ease } from '../core/math.js';
import { FONT, FONT_SANS } from '../core/palette.js';
import { BG, COLS, ROWS, PATTERN_PNG } from './loom-pattern.js';

// ---- 章名牌上的字：每张地图自己写（maps/xxx/index.js 的 plate），这里是没写时的默认 ----
//   series 系列名 · 篇名（中间一个小圆点）· title 章名 · chapter 英文章标（序章 PROLOGUE，之后 CHAPTER 1…）
export const DEFAULT_PLATE = { series: ['拐个弯儿', '壮锦'], title: '美女泉', chapter: 'PROLOGUE' };
const INK = '#3a1829', ACCENT = '#c4513f';

// 竖排三列，顶对齐：右 = 系列名（小字，细黑体）· 中 = 章名（大字，宋体）· 左 = 英文章标（更小，顺时针转 90°）。
// 简约：只有字和一个小圆点，没有边框和花边。整张牌子的字一张贴图画完。
export function titleCanvas(w, h, d, plate = DEFAULT_PLATE) {
  const { series: SERIES = DEFAULT_PLATE.series, title: TITLE, chapter: CHAPTER } = plate;
  const [c, g] = cv(w * d, h * d); g.scale(d, d);
  const H1 = h * 0.5, S1 = H1 / (3 + 2 * 0.3), g1 = S1 * 0.3;                          // 章名：字大，竖排字距略松才透气；字号按三个字定，两个字的章名不会更大
  const S2 = Math.min(S1 * 0.3, w * 0.085), g2 = S2 * 0.34;                            // 系列名：字小，字距紧
  const S3 = S2 * 0.78;                                                                // CHAPTER 1
  const gapA = S1 * 0.62, gapB = S1 * 0.55;
  const tw = S3 + gapB + S1 + gapA + S2, x0 = (w - tw) / 2, top = (h - H1) / 2 - h * 0.035;
  const xChap = x0 + S3 / 2, xTitle = x0 + S3 + gapB + S1 / 2, xSeries = x0 + tw - S2 / 2;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = INK;
  // 章名
  g.font = `600 ${S1}px ${FONT}`;
  [...TITLE].forEach((ch, i) => g.fillText(ch, xTitle, top + S1 / 2 + i * (S1 + g1)));
  // 系列名：拐个弯儿 · 壮锦
  g.font = `500 ${S2}px ${FONT}`; g.globalAlpha = 0.82;                              // 中文统一用章名的宋体
  let y = top;
  SERIES.forEach((word, wi) => {
    [...word].forEach((ch) => { g.fillText(ch, xSeries, y + S2 / 2); y += S2 + g2; });
    if (wi < SERIES.length - 1) { g.globalAlpha = 1; g.fillStyle = ACCENT; g.beginPath(); g.arc(xSeries, y + S2 * 0.18, Math.max(1.3, S2 * 0.14), 0, 7); g.fill(); y += S2 * 0.36 + g2; g.fillStyle = INK; g.globalAlpha = 0.82; }
  });
  // 英文章标：转 90°，字母之间拉开
  g.globalAlpha = 0.72; g.font = `500 ${S3}px ${FONT_SANS}`; g.textAlign = 'left';
  g.save(); g.translate(xChap, top); g.rotate(Math.PI / 2);
  let x = 0; const track = S3 * 0.42;
  for (const ch of CHAPTER) { g.fillText(ch, x, 0); x += g.measureText(ch).width + track; }
  g.restore(); g.globalAlpha = 1;
  return { canvas: c, w, h };
}

// 让锦中心对称：取左上四分之一，左右、上下各翻一次拼成整幅（四角一样，花心在正中）。
// 格子数是奇数时，中间那一列/行只出现一次，不会叠两遍
function mirrorSymmetric(img) {
  const W = img.width, H = img.height, hw = Math.ceil(W / 2), hh = Math.ceil(H / 2);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  g.drawImage(img, 0, 0, hw, hh, 0, 0, hw, hh);                                          // 左上
  g.save(); g.translate(W, 0); g.scale(-1, 1); g.drawImage(img, 0, 0, hw, hh, 0, 0, hw, hh); g.restore();                  // 右上
  g.save(); g.translate(0, H); g.scale(1, -1); g.drawImage(c, 0, 0, W, hh, 0, 0, W, hh); g.restore();                      // 下半 = 上半上下翻
  return c;
}

// 每个格子是一张小纸卡：躺着时是薄薄一条，立起来就亮出色块图里它那一小块
const TILE_VS = `
attribute vec2 aCell; attribute float aRise;
uniform vec2 uOrigin; uniform float uCell; uniform float uH; uniform float uWave; uniform vec2 uGrid;
varying vec2 vTex; varying vec2 vUv; varying float vRise; varying float vWave;
void main(){
  vUv = uv; vRise = aRise;
  vec2 q = position.xy + 0.5;                                  // q.y = 0 底边 · 1 顶边
  vTex = vec2((aCell.x + q.x) / uGrid.x, 1.0 - (aCell.y + 1.0 - q.y) / uGrid.y);     // 这一格在色块图里的那一小块
  vWave = 1.0 - smoothstep(0.0, 3.5, abs(aCell.y - uWave));    // 织完后一道光从下往上扫过
  float xl = aCell.x * uCell, xr = (aCell.x + 1.0) * uCell;
  float yb = (aCell.y + 1.0) * uCell, yt = aCell.y * uCell;
  float s = clamp(aRise, 0.0, 1.12);
  float cx = (xl + xr) * 0.5;
  float x = mix(xl, xr, q.x);
  x = mix(x, cx, q.y * (1.0 - min(s, 1.0)) * 0.22);            // 躺着时远的一边（顶）收窄：纸卡的透视
  float y = yb - (yb - yt) * s * q.y;
  vec2 p = uOrigin + vec2(x, y);
  gl_Position = projectionMatrix * vec4(p.x, uH - p.y, 0.0, 1.0);
}`;

// 干净的色块：只在躺着时压暗、织完后有一道光扫过
const TILE_FS = `
uniform sampler2D uMap;
varying vec2 vTex; varying vec2 vUv; varying float vRise; varying float vWave;
void main(){
  float r = clamp(vRise, 0.0, 1.0);
  vec3 c = texture2D(uMap, vTex).rgb * mix(0.62, 1.0, r);
  c += vec3(0.16, 0.12, 0.08) * vWave * smoothstep(0.35, 1.0, vUv.y);
  gl_FragColor = vec4(c, 1.0);
}`;

const blank = () => cv(4, 4)[0];

export class Loading {
  constructor(layer, { clock }) {
    this.layer = layer; this.clock = clock;
    this.progress = 0; this.w = 0; this.speed = 12; this.done = false; this.t = 0;
    this.revealT0 = -1; this.hidden = false; this.doneAt = -1; this.ready = false;
    this.plateText = DEFAULT_PLATE;
    this.build();
  }

  build() {
    const L = this.layer;
    this.backdrop = L.solid(BG, 80, 1);
    this.warp = L.sprite(blank(), 10, 10, 81, { a: 1 });                // 还没织到的地方：经线，细细的几道
    this.marker = L.sprite(art.shuttleCanvas(L.dpr), 10, 10, 84, { a: 0 });   // 织到哪了：一枚很小的小梭子
    // 织完之后浮出来的白色牌子、竖排章名和小菱形
    this.plate = L.sprite(solidCanvas('#ffffff'), 10, 10, 86, { a: 0 });
    this.title = L.sprite(blank(), 10, 10, 87, { a: 0 });
    this.cue = L.sprite(blank(), 10, 10, 87, { a: 0 });
    this.enterHint = L.sprite(blank(), 10, 10, 87, { a: 0 });

    // 色块图：内嵌的 PNG，解码好之前不开始织
    const tex = new THREE.Texture();
    tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.generateMipmaps = false;
    const img = new Image();
    img.onload = () => { tex.image = mirrorSymmetric(img); tex.needsUpdate = true; this.ready = true; };
    img.src = PATTERN_PNG;

    // 一格格的纸卡：按"织的先后"排好，织到哪就立起哪几个
    const n = COLS * ROWS, cells = new Float32Array(n * 2), key = new Float32Array(n), order = new Uint32Array(n);
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const i = r * COLS + c, k = ROWS - 1 - r;                          // 从最下面一行开始织
      key[i] = k * COLS + (k % 2 === 0 ? c : COLS - 1 - c);            // 单数行从左到右、双数行从右到左
      order[i] = i;
    }
    order.sort((a, b) => key[a] - key[b]);
    this.n = n; this.key = new Float32Array(n);
    this.lieDelay = new Float32Array(n);
    let maxD = 0; const dist = new Float32Array(n);
    order.forEach((src, j) => {
      const r = Math.floor(src / COLS), c = src % COLS;
      cells[j * 2] = c; cells[j * 2 + 1] = r; this.key[j] = key[src];
      dist[j] = Math.hypot(c - (COLS - 1) / 2, (r - (ROWS - 1) / 2) * 0.75); maxD = Math.max(maxD, dist[j]);   // 离花心（锦的中央）多远
    });
    for (let j = 0; j < n; j++) this.lieDelay[j] = (dist[j] / maxD) * 0.55 + (((j * 7919) % 100) / 100) * 0.06;   // 躺下：离花心越近越早
    this.t0 = new Float32Array(n).fill(-1);
    this.rise = new Float32Array(n);
    this.next = 0; this.settled = 0;

    const geo = new THREE.InstancedBufferGeometry();
    const base = new THREE.PlaneGeometry(1, 1);
    geo.index = base.index; geo.setAttribute('position', base.attributes.position); geo.setAttribute('uv', base.attributes.uv);
    geo.setAttribute('aCell', new THREE.InstancedBufferAttribute(cells, 2));
    this.riseAttr = new THREE.InstancedBufferAttribute(this.rise, 1); this.riseAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aRise', this.riseAttr);
    geo.instanceCount = n;
    this.uni = { uOrigin: { value: new THREE.Vector2() }, uCell: { value: 10 }, uH: { value: 1 }, uWave: { value: -99 }, uGrid: { value: new THREE.Vector2(COLS, ROWS) }, uMap: { value: tex } };
    const mat = new THREE.ShaderMaterial({ vertexShader: TILE_VS, fragmentShader: TILE_FS, uniforms: this.uni, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
    this.tiles = new THREE.Mesh(geo, mat); this.tiles.renderOrder = 82; this.tiles.frustumCulled = false;
    L.scene.add(this.tiles);
  }

  layout(vp) {
    const { H, ui } = vp, L = this.layer, d = L.dpr;
    this.vp = vp;
    // 锦：设计框宽的六成多、屏高的五成多，周围留白；格子取半像素的整数倍，边缘才利落
    const cell = Math.max(1.5, Math.floor(Math.min((ui.w * 0.66) / COLS, (H * 0.56) / ROWS) * 2) / 2);
    const cw = cell * COLS, ch = cell * ROWS;
    const ox = Math.round(ui.cx - cw / 2), oy = Math.round(H * 0.5 - ch / 2);
    this.cell = cell; this.cloth = { x: ox, y: oy, w: cw, h: ch };
    this.uni.uOrigin.value.set(ox, oy); this.uni.uCell.value = cell; this.uni.uH.value = H;
    L.fill(this.backdrop);

    // 经线：细细的几道，只在锦的范围里；织好的纬线盖在上面
    const [c, g] = cv(cw * d, ch * d); g.scale(d, d);
    g.strokeStyle = 'rgba(58,24,41,0.14)'; g.lineWidth = 0.6;
    const step = cell * 2;
    for (let x = 0; x <= cw; x += step) { g.beginPath(); g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, ch); g.stroke(); }
    this.warp.setCanvas(c, cw, ch); this.warp.x = ox + cw / 2; this.warp.y = oy + ch / 2;
    const ms = Math.max(10, Math.round(cell * 3.4));                       // 梭子的长；高按比例
    this.marker.setCanvas(art.shuttleCanvas(d), ms, ms * 22 / 60);

    // 章名牌：竖版，高随锦走，宽是高的 0.66
    const ph = Math.round(Math.min(ch * 0.6, cw * 1.2)), pw = Math.round(ph * 0.66);
    this.plate.w = pw; this.plate.h = ph; this.plate.x = ui.cx; this.plate.y = H * 0.5;
    const t = titleCanvas(pw, ph, d, this.plateText);
    this.title.setCanvas(t.canvas, pw, ph); this.title.x = ui.cx; this.title.y = H * 0.5;
    const ds = Math.max(5, Math.round(pw * 0.05));
    this.cue.setCanvas(art.diamondCanvas(ds, ACCENT, d), ds, ds); this.cue.x = ui.cx; this.cue.y = H * 0.5 + ph / 2 - ph * 0.085;    // 牌子下沿里一枚小菱形

    if (this.plateText.chapter === DEFAULT_PLATE.chapter) {
      const hint = art.textCanvas('点击进入村庄', { size: 11, spacing: 2, color: INK, s: d });
      this.enterHint.setCanvas(hint.canvas, hint.w, hint.h);
      this.enterHint.x = ui.cx; this.enterHint.y = H - ui.bottom - 26;
    }
  }

  // 开屏是哪一章，牌子上就写哪一章（直接从某一章开始玩时）
  setPlate(plate) { this.plateText = { ...DEFAULT_PLATE, ...plate }; if (this.vp) this.layout(this.vp); }
  setProgress(p) { this.progress = clamp(p, 0, 1); }
  setLoadMin(sec) { this.speed = ROWS / Math.max(0.2, sec); }
  // 织完了，牌子也浮出来了，才算可以点
  get woven() { return this.done && this.t - this.doneAt > 0.9; }

  // 轻点之后：整块锦的纸卡从花心向外一圈圈躺下，露出村子
  reveal() {
    this.revealT0 = this.t;
    return this.clock.wait(1.25);
  }

  update(dt) {
    if (this.hidden) return;
    this.tiles.visible = this.ready;
    if (!this.ready && this.revealT0 < 0) return;                       // 色块图还在解码，先不织
    const t = this.t += dt, vp = this.vp;
    // ---- 织 ----
    if (this.revealT0 < 0) {
      this.w = Math.min(ROWS * clamp(this.progress, 0, 1), this.w + this.speed * dt);
      const pos = this.w * COLS;
      while (this.next < this.n && this.key[this.next] < pos) { this.t0[this.next] = t; this.next++; }
      if (!this.done && this.w >= ROWS - 1e-3 && this.progress >= 1) { this.done = true; this.doneAt = t; }
    }
    // 每个格子"立起来"：从躺着（薄薄一条）弹到站直
    for (let i = this.settled; i < this.next; i++) {
      const p = clamp((t - this.t0[i]) / 0.42, 0, 1);
      this.rise[i] = ease.back(p);
      if (p >= 1 && i === this.settled) this.settled++;
    }
    // ---- 躺下 ----
    let tt = 0;
    if (this.revealT0 >= 0) {
      tt = t - this.revealT0;
      for (let i = 0; i < this.n; i++) this.rise[i] = this.t0[i] < 0 ? 0 : 1 - ease.in(clamp((tt - this.lieDelay[i]) / 0.42, 0, 1));
      if (tt > 1.3) { this.hide(); return; }
    }
    this.riseAttr.needsUpdate = true;
    const sweep = this.done ? clamp((t - this.doneAt) / 1.1, 0, 1) : 0;
    this.uni.uWave.value = this.done && sweep < 1 ? ROWS + 3 - sweep * (ROWS + 6) : -99;

    // ---- 织到哪了：小菱形沿着正在织的这一行走，织完收掉 ----
    const k = Math.min(ROWS - 1, Math.floor(this.w - 1e-4)), f = clamp(this.w - k, 0, 1), dir = k % 2 === 0 ? 1 : -1;
    const sx = (dir > 0 ? f : 1 - f) * COLS, row = ROWS - 1 - k, cl = this.cloth;
    this.marker.x = cl.x + sx * this.cell; this.marker.y = cl.y + (row + 0.5) * this.cell;
    this.marker.a = this.done || this.w < 0.01 ? 0 : 1 - smooth(0, 0.3, tt);
    // ---- 经线、背景 ----
    this.warp.a = 1 - smooth(0, 0.5, tt);
    this.backdrop.a = 1 - smooth(0.3, 1.1, tt);
    // ---- 章名牌：织完、光扫过一半时浮出来，轻轻呼吸；躺下时先淡出 ----
    const out = 1 - smooth(0, 0.3, tt);
    const pa = this.done ? ease.out(clamp((t - this.doneAt - 0.45) / 0.7, 0, 1)) : 0;
    const breathe = 1 + 0.02 * Math.sin(t * 2.2);
    this.plate.a = 0.93 * pa * breathe * out; this.plate.s = 0.94 + 0.06 * pa;
    this.title.a = clamp((pa - 0.35) / 0.65, 0, 1) * out; this.title.s = this.plate.s;
    this.cue.a = (pa >= 1 ? 0.45 + 0.55 * Math.sin(t * 3.2) ** 2 : 0) * out;
    this.enterHint.a = this.plateText.chapter === DEFAULT_PLATE.chapter && this.woven ? 0.62 * out : 0;
  }

  hide() {
    this.hidden = true; this.tiles.visible = false;
    for (const sp of [this.backdrop, this.warp, this.marker, this.plate, this.title, this.cue, this.enterHint]) sp.a = 0;
  }
}
