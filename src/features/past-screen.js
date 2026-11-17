// 屏幕留在那一年（PRD 三.4）：拍到有故事的地方，相机屏幕上的画面定格，慢慢显影成当年；只要相机还举着，屏幕里就一直是那一年。
// 镜头外的村子不动。每个故事都用它。
//
//   const past = new PastScreen(hud);
//   past.show(拍下的一张广角, { region: 它拍的是主画面里哪一块, image: 当年的照片或 null, note: '待接入' })   → 定格、显影（约 3 秒）
//   定格以后变焦、平移照样管用（PRD：在那一年里也能缩放着四处看）：屏幕里显示这张广角里"现在取景框看的那一块"，
//   看哪一块由 past.view（中心，主画面坐标）和相机的倍数定；past.slideTo(点) 慢慢把视线移过去
//   past.toLive(主画面里的点) → 这个点在"定格的那一年"里现在落在取景框的哪里，换成 cam.targets 要的坐标（对焦框锁定用）
//   past.say('一句话', 秒)                                              → 屏幕下沿出一行字（当年的人在说话）
//   past.hide()                                                         → 放下相机，回到现在
//   每帧 past.update(dt)（地图的 scene.update 里调）：跟着取景框的位置和大小
//
// 当年的照片还没有时（image = null），屏幕上就是玩家自己拍的这一张，显影成旧照片的颜色，角上标一行 note —— 不编造当年的内容。
import { platform } from '../platform/index.js';
import { ease, smooth } from '../core/math.js';

// 把一张照片冲成"当年"的颜色：暖、褪色、四角压暗、一点颗粒。只用在没有当年照片时，告诉玩家"这是那一年"
function developed(src) {
  const w = src.width, h = src.height, c = platform.createCanvas(w, h), g = c.getContext('2d');
  g.drawImage(src, 0, 0);
  const img = g.getImageData(0, 0, w, h), d = img.data;
  for (let y = 0; y < h; y++) {
    const vy = (y / h - 0.5) * 2;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, vx = (x / w - 0.5) * 2, vig = 1 - 0.32 * Math.min(1, (vx * vx + vy * vy) * 0.6);
      const l = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11, n = (((x * 73856093) ^ (y * 19349663)) & 255) / 255 - 0.5;
      d[i] = (l * 0.9 + 40 + n * 10) * vig; d[i + 1] = (l * 0.78 + 30 + n * 10) * vig; d[i + 2] = (l * 0.58 + 18 + n * 10) * vig;
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

export class PastScreen {
  constructor(hud) {
    this.hud = hud; this.layer = hud.layer; this.on = 0; this.dev = 0; this.sprites = [];
    this.lines = [];
    this.region = null; this.view = { x: 0, y: 0 };
  }

  // 定格并显影。src：拍下的那张（canvas）；image：当年的照片（canvas / 图），有的话显影成它
  async show(src, { region, image = null, note = '' } = {}) {
    const L = this.layer, clock = this.hud.clock, rg = this.hud.camera.region;
    this.clear();
    this.region = region || { ...rg };                                      // 这张图拍的是主画面里的哪一块（x, y, w, h）
    this.view = { x: rg.x + rg.w / 2, y: rg.y + rg.h / 2 };                 // 一开始看的是拍下来的那一块的中心
    this.raw = L.sprite(src, 1, 1, 23, { a: 0 });
    this.past = L.sprite(image || developed(src), 1, 1, 23.5, { a: 0 });
    this.note = note ? L.text(note, { size: 11, spacing: 2, shadow: 'rgba(30,15,35,0.6)' }, 26) : null;
    this.sprites = [this.raw, this.past, this.note].filter(Boolean);
    this.on = 1; this.dev = 0;
    await clock.tween(3.0, (k) => { this.dev = k; }, ease.inOut);
  }

  // 现在取景框里看的是定格那张图的哪一块（主画面坐标）：大小跟着变焦，中心是 this.view，不会超出那张图
  viewRect() {
    const rg = this.hud.camera.region, R = this.region;
    const w = Math.min(R.w, rg.w), h = Math.min(R.h, rg.h);
    const x = Math.max(R.x, Math.min(R.x + R.w - w, this.view.x - w / 2)), y = Math.max(R.y, Math.min(R.y + R.h - h, this.view.y - h / 2));
    return { x, y, w, h };
  }

  // 主画面里的一点，在定格的那一年里现在落在取景框的哪里；换回 camera.targets 要的"主画面坐标"（它再按实时画面映射回取景框）
  toLive(p) {
    const cam = this.hud.camera, v = this.viewRect(), rc = cam.rect;
    return { ...cam.frameToMain({ x: rc.x + ((p.x - v.x) / v.w) * rc.w, y: rc.y + ((p.y - v.y) / v.h) * rc.h }), front: true };
  }

  // 慢慢把视线移到主画面里的某一点
  slideTo(p, dur = 1.6) {
    const a = { ...this.view };
    return this.hud.clock.tween(dur, (k) => { this.view.x = a.x + (p.x - a.x) * k; this.view.y = a.y + (p.y - a.y) * k; }, ease.inOut);
  }

  // 屏幕下沿的一行字（不压在对焦框和别的字上：一次只有一行）
  async say(text, hold = 2.8) {
    const L = this.layer, clock = this.hud.clock;
    for (const l of this.lines) l.out = true;
    const rows = text.split('\n');                                          // \n 换行：从下往上排，最后一行贴着屏幕下沿
    const line = { t: 0, hold, out: false, rows: rows.map((r) => L.text(r, { size: 15, spacing: 3, shadow: 'rgba(20,10,25,0.85)' }, 27)) };
    line.sp = line.rows[0];
    this.lines.push(line);
    await clock.wait(hold + 0.4);
    line.out = true;
  }

  async hide() {
    const clock = this.hud.clock, a0 = this.on;
    for (const l of this.lines) l.out = true;
    await clock.tween(0.5, (k) => { this.on = a0 * (1 - k); }, ease.out);
    this.clear();
  }

  // 把几张界面小件从界面层拿掉、放掉贴图
  drop(list) {
    const L = this.layer, gone = new Set(list);
    for (const s of list) { L.scene.remove(s.mesh); s.mat.uniforms.map.value.dispose(); s.mat.dispose(); }
    L.sprites = L.sprites.filter((s) => !gone.has(s));
  }

  clear() {
    this.drop([...this.sprites, ...this.lines.flatMap((l) => l.rows)]);
    this.sprites = []; this.lines = []; this.on = 0;
  }

  update(dt) {
    const cam = this.hud.camera, rc = cam && cam.rect;
    if (!rc || !this.raw) return;
    const vis = this.on * smooth(0.85, 1, cam.camT);              // 放下相机时跟着收
    const R = this.region, v = this.viewRect();                                // 现在看的那一块，在整张图里的位置和大小
    for (const s of [this.raw, this.past]) {
      s.x = rc.x + rc.w / 2; s.y = rc.y + rc.h / 2; s.w = rc.w; s.h = rc.h;
      s.mat.uniforms.rep.value.set(v.w / R.w, v.h / R.h); s.mat.uniforms.off.value.set((v.x - R.x) / R.w, 1 - (v.y - R.y) / R.h - v.h / R.h);   // 贴图的 v 向上
    }
    this.raw.a = vis; this.past.a = vis * this.dev;
    if (this.note) { this.note.x = rc.x + 12 + this.note.w / 2; this.note.y = rc.y + 16; this.note.a = vis * 0.85 * smooth(0.6, 1, this.dev); }
    this.lines = this.lines.filter((l) => {
      l.t += dt;
      const a = smooth(0, 0.35, l.t) * (l.out ? Math.max(0, 1 - (l.outT = (l.outT || 0) + dt) / 0.35) : 1);
      l.rows.forEach((sp, i) => { sp.x = rc.x + rc.w / 2; sp.y = rc.y + rc.h - 30 - (l.rows.length - 1 - i) * 24; sp.a = vis * a; });
      if (l.out && l.outT >= 0.35) { this.drop(l.rows); return false; }
      return true;
    });
  }
}
