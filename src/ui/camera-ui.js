// 相机界面：你手里的相机（实时小屏幕）、举起后的取景框、对焦框、快门、工具条。
// 相册夹在 ui/album/，位置在 ui/layout.js（竖屏控件在底部，横屏和电脑在右边一条竖栏）。
//
// 取景的几样本事：
//   横竖转换、构图比例（2:3 / 3:4 / 1:1 / 9:16，横着就是倒过来）——取景框大小是动画过渡的
//   点一下框里任何地方对焦：焦点位置的东西清楚，远近不同的东西按离焦点的距离慢慢变虚（景深）
//   双指捏合（电脑上滚轮、+/-）放大缩小 1–4 倍
import { SHARED } from '../render/gl.js';
import { solidCanvas, glowTexture } from '../render/procedural.js';
import * as art from './art.js';
import { PAL } from '../core/palette.js';
import { Spring } from '../core/clock.js';
import { clamp, lerp, smooth, ease } from '../core/math.js';
import { platform } from '../platform/index.js';
import { uiLayout } from './layout.js';

export const VF_ZOOM = 1.3;   // 举起相机时的默认放大倍数
const ZOOM = { min: 1, max: 4.2 };
const FAR_FOCUS = 40;          // 自动对焦只认这么近的东西（米）；更远的（天空、远山）保持上一次的焦距
// 构图比例：宽 / 高（竖着）。横着时取倒数
const RATIOS = [{ n: '2:3', r: 2 / 3 }, { n: '3:4', r: 3 / 4 }, { n: '1:1', r: 1 }, { n: '9:16', r: 9 / 16 }];

export class CameraUI {
  constructor(layer, world, manifest, { clock, sfx }) {
    Object.assign(this, { layer, world, manifest, clock, sfx });
    this.camT = 0;               // 0 手里的小屏幕 · 1 举起、取景框展开
    this.handsShow = 0;          // 手和相机从屏幕底部升起的程度
    this.nudge = new Spring(90, 9); this.nudgeY = new Spring(90, 9);
    this.focus = { x: 0, y: 0, s: 1, a: 1, locked: false, lockT: 0, huntT: 0, kind: null, pop: 0 };
    this.targets = [];           // 这一帧可以对焦的东西，由地图设置
    this.thumbOn = false; this.lcdHint = 0; this.shutterDown = false;      // 缩略图 = 刚拍的那张（点它进相册夹）
    // 构图
    this.landscape = false; this.ratioIdx = 0;
    this.zoom = VF_ZOOM; this.zoomCur = VF_ZOOM; this.zoomLabelT = 0; this.zoomShown = -1;
    this.fp = null;              // 玩家点的焦点（屏幕位置）；null = 框的中心
    this.focusDist = 8; this.focusTarget = 8; this.afT = 0;
    this.build();
  }

  get ratioLabel() { const n = RATIOS[this.ratioIdx].n; return this.landscape ? n.split(':').reverse().join(':') : n; }
  get settled() { const a = this.fcur, b = this.frame; return !b || Math.abs(a.w - b.w) + Math.abs(a.h - b.h) + Math.abs(a.y - b.y) < 1.5; }

  build() {
    const L = this.layer, d = L.dpr;
    this.veil = [0, 1, 2, 3].map(() => L.solid(PAL.plum, 20, 0));
    this.flash = L.solid('#fffdf6', 22, 0);
    this.frameSp = L.sprite(art.frameCanvas(100, 150, d), 100, 150, 24, { a: 0 });
    this.focusSp = L.sprite(art.focusCanvas(d), 72, 72, 25, { a: 0 });
    this.zoomSp = L.sprite(art.chipCanvas('×1.3', { s: d, w: 54 }), 54, 28, 26, { a: 0 });
    this.hands = L.sprite(this.world.tex.hands, this.manifest.hands.w, this.manifest.hands.h, 40, { a: 0 });
    this.lcdGlow = L.sprite(glowTexture('255,190,110'), 1, 1, 41, { add: true, a: 0 });
    this.shutterSp = L.sprite(art.shutterCanvas(d), 76, 76, 45, { a: 0 });
    this.chev = L.sprite(art.chevronCanvas(d), 44, 44, 45, { a: 0 });
    this.orientBtn = L.sprite(art.orientCanvas(false, d), 44, 44, 45, { a: 0 });
    this.ratioBtn = L.sprite(art.chipCanvas(this.ratioLabel, { s: d }), 54, 28, 45, { a: 0 });
    this.thumb = L.sprite(solidCanvas('#00000000'), 40, 60, 45, { a: 0 });
    this.fly = L.sprite(solidCanvas('#00000000'), 40, 60, 55, { a: 0 });
  }

  // ---------- 布局 ----------
  layout(vp, lay = uiLayout(vp)) {
    this.lay = lay;
    const m = this.manifest.hands;
    this.handsW = this.lay.handsW; this.handsH = (this.handsW * m.h) / m.w;
    this.computeFrame(true);
  }

  // 取景框：在取景区（lay.stage）里，按比例和横竖放到最大
  computeFrame(immediate = false) {
    const st = this.lay.stage, L = this.layer;
    const asp = this.landscape ? 1 / RATIOS[this.ratioIdx].r : RATIOS[this.ratioIdx].r;
    let w = st.w, h = w / asp;
    if (h > st.h) { h = st.h; w = h * asp; }
    w = Math.round(w); h = Math.round(h);
    this.frame = { x: Math.round(st.x + (st.w - w) / 2), y: Math.round(st.y + (st.h - h) / 2), w, h };
    this.frameSp.setCanvas(art.frameCanvas(w, h, L.dpr), w, h);
    if (immediate || !this.fcur) this.fcur = { ...this.frame };
    this.fp = null;                                    // 构图变了，焦点回到中心
  }

  toggleOrient() {
    this.landscape = !this.landscape; this.computeFrame(); this.sfx.paper(0.06);
    this.orientBtn.setCanvas(art.orientCanvas(this.landscape, this.layer.dpr), 44, 44);       // 图标跟着构图换（按钮本身不转）
    this.ratioBtn.setCanvas(art.chipCanvas(this.ratioLabel, { s: this.layer.dpr }), 54, 28);
  }
  cycleRatio() {
    this.ratioIdx = (this.ratioIdx + 1) % RATIOS.length; this.computeFrame(); this.sfx.paper(0.06);
    this.ratioBtn.setCanvas(art.chipCanvas(this.ratioLabel, { s: this.layer.dpr }), 54, 28);
  }

  // ---------- 变焦 ----------
  zoomBy(r) { this.setZoom(this.zoom * r); }
  setZoom(z) { this.zoom = clamp(z, ZOOM.min, ZOOM.max); this.zoomLabelT = 1.6; }

  // ---------- 对焦 ----------
  // 点框里的某个位置：焦点移过去，那里的东西清楚，别的按远近变虚
  setFocus(x, y) {
    const f = this.rect; if (!f || x < f.x || x > f.x + f.w || y < f.y || y > f.y + f.h) return false;
    this.fp = { x, y }; this.focus.pop = 1; this.measureFocus(false); this.sfx.tick(0.06);
    return true;
  }
  frameToMain(q) {
    const rg = this.region, rc = this.rect;
    return { x: rg.x + ((q.x - rc.x) / rc.w) * rg.w, y: rg.y + ((q.y - rc.y) / rc.h) * rg.h };
  }
  // 对焦点那里的东西离多远。自动对焦（auto）只认近处的：对准天空、远山就保持上一次的焦距，不会一下子对到无穷远、
  // 把眼前的石头和池子全虚掉；玩家自己点的位置（auto = false）照点的来。
  measureFocus(auto = true) {
    const rc = this.rect, q = this.fp || { x: rc.x + rc.w / 2, y: rc.y + rc.h / 2 };
    const p = this.frameToMain(q), d = this.world.depthAt(p.x, p.y);
    if (d == null || (auto && d > FAR_FOCUS)) return;
    this.focusTarget = d;
  }

  // 世界渲染前调用：true = 给相机屏幕和照片用（带景深），false = 眼睛看（不虚化）
  // 虚化的力度：默认轻轻的，放大得越多虚化略多（和真相机一样），但有上限（shaders.js 的 dofBias）
  focusFX(on) { SHARED.focus.value.set(this.focusDist, on ? 0.8 + 0.12 * (this.zoomCur - 1) : 0); }

  update(dt, t, tilt) {
    const { W, H, ui } = this.layer.vp, e = ease.inOut(this.camT), m = this.manifest.hands, hole = m.hole;
    // 取景框大小的过渡
    const kf = 1 - Math.exp(-dt * 15), fc = this.fcur, fr = this.frame;
    for (const k of ['x', 'y', 'w', 'h']) fc[k] += (fr[k] - fc[k]) * kf;
    this.zoomCur += (this.zoom - this.zoomCur) * (1 - Math.exp(-dt * 12));

    // 手和相机：放下时在屏幕底部，跟着手机的倾斜慢半拍
    this.nudge.target = -tilt.gx * 10; this.nudgeY.target = tilt.gy * 6; this.nudge.step(dt); this.nudgeY.step(dt);
    const hw = this.handsW, hh = this.handsH;
    const hcx = ui.cx + this.nudge.x, top = H - hh * 0.78 * this.handsShow + Math.sin(t * 1.3) * 2.5 + this.nudgeY.x;
    const lcd = { x: hcx - hw / 2 + hole[0] * hw, y: top + hole[1] * hh, w: (hole[2] - hole[0]) * hw, h: (hole[3] - hole[1]) * hh };
    const rc = { x: lerp(lcd.x, fc.x, e), y: lerp(lcd.y, fc.y, e), w: lerp(lcd.w, fc.w, e), h: lerp(lcd.h, fc.h, e) };
    this.rect = rc; this.lcd = lcd;
    // 取景区域：主画面里的一块（放大）。手里的小屏幕是缩小的全景，举起后逐渐收成取景
    const zoom = lerp(0.36, this.zoomCur, e);
    const rcx = W / 2, rcy = lerp(H * 0.44, fc.y + fc.h / 2, e);
    this.region = { x: rcx - rc.w / zoom / 2, y: rcy - rc.h / zoom / 2, w: rc.w / zoom, h: rc.h / zoom };
    this.vfVisible = this.handsShow > 0.05 || this.camT > 0;
    const s = rc.w / lcd.w;
    const offx = ((hole[0] + hole[2]) / 2 - 0.5) * hw, offy = ((hole[1] + hole[3]) / 2 - 0.5) * hh;
    const hs = this.hands; hs.w = hw; hs.h = hh; hs.s = s;
    hs.x = rc.x + rc.w / 2 - offx * s; hs.y = rc.y + rc.h / 2 - offy * s;
    hs.a = (this.handsShow > 0.02 ? 1 : 0) * (1 - smooth(0.1, 0.5, this.camT));
    // 相机"发现了什么"的时候，屏幕边上亮一圈暖光
    this.lcdGlow.x = lcd.x + lcd.w / 2; this.lcdGlow.y = lcd.y + lcd.h / 2; this.lcdGlow.w = this.lcdGlow.h = lcd.w * 2.6;
    this.lcdGlow.a = this.lcdHint * (0.35 + 0.3 * Math.sin(t * 5)) * (1 - e) * hs.a;

    // 取景框外压暗（整个窗口宽）
    const va = e * 0.52, [vt, vb, vl, vr] = this.veil;
    vt.x = W / 2; vt.w = W; vt.h = Math.max(0, rc.y); vt.y = vt.h / 2;
    vb.x = W / 2; vb.w = W; vb.h = Math.max(0, H - rc.y - rc.h); vb.y = H - vb.h / 2;
    vl.w = Math.max(0, rc.x); vl.x = vl.w / 2; vl.h = rc.h; vl.y = rc.y + rc.h / 2;
    vr.w = Math.max(0, W - rc.x - rc.w); vr.x = W - vr.w / 2; vr.h = rc.h; vr.y = rc.y + rc.h / 2;
    for (const v of this.veil) v.a = va;
    const ui_a = smooth(0.75, 1, this.camT);
    this.frameSp.x = rc.x + rc.w / 2; this.frameSp.y = rc.y + rc.h / 2; this.frameSp.sx = rc.w / fr.w; this.frameSp.sy = rc.h / fr.h; this.frameSp.a = smooth(0.6, 1, this.camT);
    this.flash.x = this.frameSp.x; this.flash.y = this.frameSp.y; this.flash.w = rc.w; this.flash.h = rc.h;

    // 对焦：自动对焦跟着焦点走，焦距平滑地拉过去（拉焦的效果）
    if (this.camT > 0.9) {
      this.afT -= dt; if (this.afT <= 0) { this.afT = 0.18; this.measureFocus(); }
      this.focusDist = Math.exp(lerp(Math.log(this.focusDist), Math.log(this.focusTarget), 1 - Math.exp(-dt * 7)));
      this.updateFocus(dt, t);
    } else { this.focus.locked = false; this.focus.lockT = 0; this.focusDist = this.focusTarget; }
    this.focus.pop = Math.max(0, this.focus.pop - dt * 4);
    this.focusSp.x = this.focus.x; this.focusSp.y = this.focus.y; this.focusSp.s = this.focus.s * (1 + this.focus.pop * 0.5); this.focusSp.a = ui_a * this.focus.a;

    // 快门、工具条：位置来自 ui/layout.js（竖屏在底部，横屏和电脑在右边一条竖栏）
    const cc = this.lay.controls, slide = (1 - ui_a) * 16;
    this.shutterSp.x = cc.shutter.x; this.shutterSp.y = cc.shutter.y + slide; this.shutterSp.a = ui_a;
    this.shutterSp.s += ((this.shutterDown ? 0.9 : 1) - this.shutterSp.s) * Math.min(1, dt * 20);
    this.chev.x = cc.lower.x; this.chev.y = cc.lower.y + slide; this.chev.a = ui_a * 0.85;
    this.thumb.x = cc.thumb.x; this.thumb.y = cc.thumb.y + slide; this.thumb.a = this.thumbOn ? ui_a : 0;
    this.thumbSlot = cc.thumb;
    this.orientBtn.x = cc.orient.x; this.orientBtn.y = cc.orient.y + slide;
    this.ratioBtn.x = cc.ratio.x; this.ratioBtn.y = cc.ratio.y + slide;
    this.orientBtn.a = this.ratioBtn.a = ui_a;
    // 倍数：变了就在框的左上角亮一会儿
    this.zoomLabelT = Math.max(0, this.zoomLabelT - dt);
    const zr = Math.round(this.zoomCur * 10) / 10;
    if (zr !== this.zoomShown) { this.zoomShown = zr; this.zoomSp.setCanvas(art.chipCanvas(`×${zr.toFixed(1)}`, { s: this.layer.dpr }), 54, 28); }
    this.zoomSp.x = rc.x + 38; this.zoomSp.y = rc.y + 24; this.zoomSp.a = ui_a * smooth(0, 0.4, this.zoomLabelT);

  }

  // ---------- 取景与对焦框 ----------
  // 主画面上的一个点，落在取景框里的哪里
  mapToFrame(p) {
    const rg = this.region, rc = this.rect;
    return { x: rc.x + ((p.x - rg.x) / rg.w) * rc.w, y: rc.y + ((p.y - rg.y) / rg.h) * rc.h };
  }
  inFrame(p, pad = 0) {
    const q = this.mapToFrame(p), f = this.rect;
    return q.x > f.x + pad && q.x < f.x + f.w - pad && q.y > f.y + pad && q.y < f.y + f.h - pad;
  }

  // targets: [{ p: 屏幕位置, kind: 'lock' | 'hunt', rx, ry }]。lock 会锁住变暖色，hunt 晃来晃去锁不上。
  // 判断的是"焦点附近有没有这个东西"，焦点默认在框中心，玩家点过就在点的位置
  updateFocus(dt, t) {
    const F = this.focus, f = this.rect, cx = this.fp ? this.fp.x : f.x + f.w / 2, cy = this.fp ? this.fp.y : f.y + f.h / 2;
    let tg = null;
    for (const c of this.targets) {
      if (!c.p.front) continue;
      const q = this.mapToFrame(c.p);
      if (Math.abs(q.x - cx) < f.w * c.rx && Math.abs(q.y - cy) < f.h * c.ry) { tg = { ...c, q }; break; }
    }
    let gx = cx, gy = cy, gs = 1, ga = 1;
    if (tg && tg.kind === 'lock') {
      gx = tg.q.x; gy = tg.q.y; gs = 0.82; F.lockT += dt;
      if (!F.locked && F.lockT > 0.4) { F.locked = true; this.sfx.beep(); platform.vibrate(12); }
    } else if (tg && tg.kind === 'hunt') {
      F.locked = false; F.lockT = 0; F.huntT += dt;
      const ph = F.huntT % 2.8;
      if (ph < 1.5) {
        gx = lerp(cx, tg.q.x, 0.7) + Math.sin(t * 17) * 5; gy = lerp(cy, tg.q.y, 0.7) + Math.cos(t * 13) * 4; gs = 0.92 + Math.sin(t * 15) * 0.14;
        if (Math.floor(ph * 7) !== Math.floor((ph - dt) * 7)) this.sfx.tick(0.03);
      } else { gs = 1.08; ga = 0.55; }
    } else { F.locked = false; F.lockT = 0; F.huntT = 0; }
    F.kind = tg ? tg.kind : null;
    const k = Math.min(1, dt * 9);
    F.x += (gx - F.x) * k; F.y += (gy - F.y) * k; F.s += (gs - F.s) * k; F.a += (ga - F.a) * k;
    this.focusSp.mat.uniforms.tint.value.set(F.locked ? PAL.amber : '#ffffff');
  }

  // ---------- 拍照 ----------
  // 拍到的照片裱成相纸，从取景框飞到缩略图的位置（相册夹里的数据由 features/photo.js 记到 Gallery）
  // note：写在这张相纸上的一句话（差一步时的提醒）。有它的时候相纸多停一会儿让人读完；缩略图和相册夹里的照片上没有这句话
  addPhoto(canvas, note = null) {
    const pr = art.printCanvas(canvas);
    const f = this.rect, asp = pr.height / pr.width, fw = Math.min(f.w, f.h / asp) * 0.84;
    this.fly.setCanvas(note ? art.printWithNote(pr, note) : pr, fw, fw * asp);
    const from = { x: f.x + f.w / 2, y: f.y + f.h / 2 }, to = this.thumbSlot;
    this.flash.a = 0.95;
    this.clock.tween(0.3, (k) => { this.flash.a = 0.95 * (1 - k); }, ease.out);
    this.fly.a = 0; this.fly.s = 1; this.fly.r = 0;
    return (async () => {
      await this.clock.wait(0.12);
      await this.clock.tween(0.35, (k) => { this.fly.a = k; this.fly.x = from.x; this.fly.y = from.y + (1 - k) * 14; this.fly.r = -0.02; }, ease.out);
      await this.clock.wait(note ? 2.2 : 0.55);
      const s1 = 44 / Math.max(fw, fw * asp);
      await this.clock.tween(0.5, (k) => { this.fly.x = lerp(from.x, to.x, k); this.fly.y = lerp(from.y, to.y, k) - Math.sin(k * Math.PI) * 30; this.fly.s = lerp(1, s1, k); this.fly.r = lerp(-0.02, -0.12, k); }, ease.inOut);
      const tw = 44 / Math.max(1, asp);
      this.thumb.setCanvas(pr, tw, tw * asp); this.thumb.r = -0.12; this.thumbOn = true;
      this.fly.a = 0;
    })();
  }
}
