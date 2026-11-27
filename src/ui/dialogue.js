// 对话：黑底、带手绘纹理、有一点透明的气泡，在所有人头顶之上，不压住人和石头上的字；字一个个显出来，轻点继续。
// 没有线，没有夹子，没有头像和名字框：谁在说话，看气泡在谁头上。
// 对话默认开着（地址加 ?talk=0 关掉）。
//
//   open(anchor, topY)  说话的人（世界里的一个点，头顶）；topY 可以给一个函数，返回屏幕上最高那颗头的 y，气泡落在它之上；换人说话时，调用方把这个点慢慢移过去，气泡就跟着滑过去
//   say(text)        一句话：气泡弹出，字一个个显出来；轻点继续（不点，过一会儿自己往下）
//   close()          这一段说完
//   skip()           右上角的小按键（或 Esc）：这一段对话直接跳过，剩下的句子不再出（skipping 为 true，say() 立刻返回；下一段开始前由调用方清掉）
import * as art from './art.js';
import { solidCanvas } from '../render/procedural.js';
import { clamp, lerp, smooth, ease } from '../core/math.js';

const GAP = 26;            // 气泡底边离头顶多少像素
const SAFE_TOP = 78;       // 气泡顶边不超过屏幕上方这么多（留给提示）

export class Dialogue {
  constructor(layer, world, { clock, sfx }) {
    Object.assign(this, { layer, world, clock, sfx });
    this.th = { has: false, pop: 0, exit: 0, tapped: false, typing: false };
    this.anchor = null;
    this.bubble = layer.sprite(solidCanvas('#00000000'), 10, 10, 31, { a: 0 });
    this.tail = layer.sprite(art.tailCanvas(layer.dpr), 22, 14, 31, { a: 0 });
    this.skipping = false; this.skipOk = true;                  // skipOk：这一句要不要给"跳过"（前两句不给，见 talk.js）
    this.skipBtn = layer.sprite(art.chipCanvas('跳过 ›', { s: layer.dpr, w: 60, h: 24, size: 12 }), 60, 24, 32, { a: 0 });      // 贴在气泡下面（update 里摆）
  }

  get active() { return this.th.has; }
  get blocking() { return this.active && !this.passive; }
  tap() { this.th.tapped = true; }
  skip() { this.skipping = true; this.th.tapped = true; this.sfx.paper(0.05); }
  skipHit(x, y) { return this.skipBtn.a > 0.3 && this.skipBtn.hit(x, y, 10); }
  open(anchor, topY = null, presentation = null) {
    this.anchor = anchor; this.topY = topY; this.presentation = presentation;
  }
  close() { this.anchor = this.topY = this.presentation = null; }
  dismiss() {
    this.th.has = false;
    this.bubble.a = this.tail.a = this.skipBtn.a = 0;
  }

  raster(shown, done) {
    const b = this.cur;
    const c = art.bubbleCanvas(b.lines, shown, { w: b.w, s: this.layer.dpr, done, seed: b.seed });
    this.bubble.setCanvas(c.canvas, c.w, c.h); this.m = c.m;
  }

  setText(text) {
    const maxW = Math.min(this.layer.vp.ui.w - 110, 300);
    const wr = art.wrapText(text, maxW);
    const n = [...text].length;
    this.cur = { lines: wr.lines, w: Math.max(96, wr.width + art.BUBBLE.pad * 2), seed: n + text.charCodeAt(0) };
    return n;
  }

  // 按过场已有的节拍显示完整对白，由调用方收起气泡。
  show(text, { passive = true } = {}) {
    this.raster(this.setText(text), false);
    this.passive = passive;
    Object.assign(this.th, { has: true, pop: 1, exit: 0, tapped: false, typing: false });
  }

  // 一句话：字一个个显出来；路过听见的对话用 passive，保留走动和点击。
  async say(text, { auto = 0, silent = false, passive = false } = {}) {
    if (this.skipping) return;
    const th = this.th, n = this.setText(text);
    this.raster(0, false);
    this.passive = passive;
    th.has = true; th.pop = 0; th.exit = 0; th.tapped = false;
    if (!silent) this.sfx.paper(0.06, 0.3);
    await this.clock.tween(0.3, (k) => { th.pop = k; }, ease.back);
    if (!th.has) return;
    let shown = 0; th.typing = true;
    await this.clock.tween(n / 20, (k) => {
      if (!th.has) return;
      const want = th.tapped || this.skipping ? n : Math.floor(k * n + 0.001);
      if (want !== shown) { shown = want; this.raster(shown, false); if (!silent && shown % 2 === 1) this.sfx.pluck(); }
    }, ease.lin);
    th.typing = false; th.tapped = false;
    if (!th.has) return;
    if (shown !== n) this.raster(n, false);
    this.raster(n, true);
    await this.clock.untilOr(() => !th.has || th.tapped || this.skipping, auto || 2.4 + n * 0.16);
    th.tapped = false;
    if (!th.has) return;
    await this.clock.tween(this.skipping ? 0.1 : 0.2, (k) => { th.exit = k; }, ease.in);
    this.dismiss();
  }

  // 每帧：气泡浮在最高那颗头的上方（贴着屏幕边缘时往里收），小尖角指向说话人
  update() {
    const th = this.th, { centered = false, scale = 1, visibleWhen } = this.presentation || {};
    if (!th.has || (visibleWhen && !visibleWhen())) { this.bubble.a = 0; this.tail.a = 0; this.skipBtn.a = 0; return; }
    const { W, H } = this.layer.vp, ui = this.layer.vp.ui, bs = this.bubble, m = this.m;
    let p = { x: ui.cx, y: H * 0.4, front: true };
    if (this.anchor) p = this.world.toScreen(this.anchor);
    const hx = clamp(p.front ? p.x : ui.cx, 0, W), hy = clamp(p.front ? p.y : H * 0.4, SAFE_TOP, H * 0.7);
    const sc = lerp(0.86, 1, th.pop) * scale, bw = bs.w - m * 2, bh = bs.h - m * 2;
    const left = ui.cx - ui.w / 2 + 12, right = ui.cx + ui.w / 2 - 12;
    const cx = centered ? ui.cx : clamp(hx, left + bw / 2, right - bw / 2);
    const high = this.topY ? Math.min(hy, this.topY()) : hy;                  // 所有人里最高的头
    const sk = this.skipBtn;
    const skipHeight = sk.h * sc;
    let bottom = high - GAP;
    if (bottom - bh < SAFE_TOP) bottom = SAFE_TOP + bh;                      // 头顶太靠上：气泡往下压，不顶出屏幕
    if (centered) bottom = Math.min(H / 2 + bh * sc / 2, p.y - GAP - (this.skipOk ? skipHeight + 3 : 0));
    const a = smooth(0, 0.35, th.pop) * (1 - smooth(0.3, 1, th.exit));
    bs.s = sc; bs.x = cx; bs.y = bottom - (bh * sc) / 2; bs.a = a;
    const tl = this.tail;
    const tailWidth = centered ? bw * sc : bw;
    tl.s = sc; tl.r = 0; tl.x = clamp(hx, cx - tailWidth / 2 + 24, cx + tailWidth / 2 - 24 - (this.skipOk ? this.skipBtn.w : 0));
    tl.y = bottom + 6 * sc; tl.a = bottom <= hy - 8 ? a : 0;                  // （有"跳过"时，上面的尖角让开右下角）
    // "跳过"：紧贴气泡下沿的右侧（尖角让开它）；高度小于气泡和头顶之间的空隙（GAP），不压人
    sk.s = sc; sk.x = centered ? cx + (bw - sk.w) * sc / 2 : cx + bw / 2 - sk.w / 2;
    sk.y = bottom + 3 + (centered ? skipHeight : sk.h) / 2;
    sk.a = this.skipOk ? a * 0.95 : 0;                                      // 永远在气泡右下角
  }
}
