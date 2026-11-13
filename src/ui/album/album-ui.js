// 相册夹：打开/关闭、分页、滚动、大图、屏幕角上的入口按钮、解锁的小提示。
// 怎么画在 album-draw.js，数据在 features/gallery.js 和 features/collection.js，位置在 ui/layout.js。这里只管"现在是什么状态"和"点了哪里"。
//
// 对外：
//   show(tab?) / hide()          打开 / 关闭
//   blocking                     打开着（输入归相册夹，不转头、不走路）
//   tap(x, y) / drag(dy) / wheel(dy) / key(code)    输入层把事件转过来
//   notify(text)                 屏幕上方弹一条小提示（比如"剧情照片 +1"）
//   btn                          屏幕角上的入口按钮（输入层用它判断有没有点中）
import { cv } from '../../render/procedural.js';
import { platform } from '../../platform/index.js';
import * as art from '../art.js';
import { clamp, smooth, ease } from '../../core/math.js';
import { FONT } from '../../core/palette.js';
import { drawAlbum, drawViewer, albumButtonCanvas, TABS } from './album-draw.js';

const blank = () => cv(4, 4)[0];

export class AlbumUI {
  constructor(layer, { clock, sfx }, { gallery, collection }) {
    Object.assign(this, { layer, clock, sfx, gallery, collection });
    this.open = 0; this.want = false;             // 开合的程度（0–1）和想要的状态
    this.tab = 'keepsake'; this.scroll = 0; this.viewer = null;
    this.hits = []; this.contentH = 0; this.viewH = 0;
    this.dirty = true; this.toastT = 0; this.btnA = 0; this.btnKey = '';
    const L = layer;
    this.page = L.sprite(blank(), 1, 1, 60, { a: 0 });
    this.btn = L.sprite(blank(), 46, 46, 47, { a: 0 });
    this.toast = L.sprite(blank(), 10, 10, 63, { a: 0 });
    gallery.onChange(() => { this.dirty = true; });
    collection.onChange(() => { this.dirty = true; });
  }

  get blocking() { return this.open > 0.05 || this.want; }
  get isOpen() { return this.open > 0.5; }

  // ---------- 开合 ----------
  show(tab = this.tab) {
    this.tab = tab; this.scroll = 0; this.viewer = null; this.want = true; this.dirty = true; this.sfx.paper(0.08);
    this.clock.tween(0.25, (k) => { this.open = Math.max(this.open, k); }, ease.out);
  }
  hide() {
    if (!this.want) return;
    this.want = false; this.sfx.paper(0.06);
    const from = this.open; this.clock.tween(0.2, (k) => { this.open = from * (1 - k); }, ease.out);
  }

  layout(vp, lay) {
    this.vp = vp; this.lay = lay; this.layer.fill(this.page); this.dirty = true;
    this.btn.x = lay.albumBtn.x; this.btn.y = lay.albumBtn.y;
  }

  // ---------- 每帧 ----------
  // showBtn：屏幕角上的入口按钮现在该不该出现（输入层每帧给）
  update(dt, showBtn) {
    if (!this.vp) return;
    if (this.dirty && this.open > 0.001) this.redraw();
    this.page.a = this.open; this.page.y = this.vp.H / 2 + (1 - this.open) * 14;
    // 入口按钮：数字变了才重画
    const { got, total } = this.gallery.progress, key = `${this.gallery.photos.length}|${got}|${total}`;
    if (key !== this.btnKey) { this.btnKey = key; this.btn.setCanvas(albumButtonCanvas({ count: this.gallery.photos.length, got, total }, this.layer.dpr), 46, 46); }
    this.btnA += ((showBtn && !this.blocking ? 1 : 0) - this.btnA) * Math.min(1, dt * 8);
    this.btn.a = this.btnA;
    // 小提示
    if (this.toastT > 0) { this.toastT -= dt; this.toast.a = smooth(0, 0.3, 2.8 - this.toastT) * smooth(0, 0.4, this.toastT); } else this.toast.a = 0;
  }

  redraw() {
    this.dirty = false;
    const { W, H } = this.vp, d = this.layer.dpr, [c, g] = cv(W * d, H * d); g.scale(d, d);
    const v = { W, H, lay: this.lay, touch: platform.hasTouch, tab: this.tab, scroll: this.scroll, gallery: this.gallery, collection: this.collection, viewer: this.viewer };
    if (this.viewer) { this.hits = drawViewer(g, v).hits; }
    else { const r = drawAlbum(g, v); this.hits = r.hits; this.contentH = r.contentH; this.viewH = r.viewH; this.scroll = clamp(this.scroll, 0, Math.max(0, this.contentH - this.viewH)); }
    this.page.setCanvas(c, W, H); this.page.x = W / 2;
  }

  // ---------- 输入 ----------
  tap(x, y) {
    for (let i = this.hits.length - 1; i >= 0; i--) {
      const h = this.hits[i];
      if (x < h.x || x > h.x + h.w || y < h.y || y > h.y + h.h) continue;
      // 内容区里的格子要在可见范围内才算点中（滚出去的不算）
      if (h.scrolls && (y < this.contentTop || y > this.contentTop + this.viewH)) continue;
      return this.act(h);
    }
    if (this.viewer) { this.viewer = null; this.dirty = true; }    // 大图里点空白处：回到列表
  }

  get contentTop() { const { inset } = this.lay; return inset.top + 30 + 46 + 36; }

  act(h) {
    switch (h.act) {
      case 'close': return this.hide();
      case 'tab': if (this.tab !== h.arg) { this.tab = h.arg; this.scroll = 0; this.dirty = true; this.sfx.paper(0.05); } return;
      case 'open': return this.openViewer(h.arg);
      case 'viewerClose': this.viewer = null; this.dirty = true; return;
      case 'prev': return this.flip(-1);
      case 'next': return this.flip(1);
      case 'save': { const p = this.viewer.list[this.viewer.i]; platform.saveImage(art.printCanvas(p.canvas), `美女泉_${p.id}.png`); this.notify(platform.hasTouch ? '已打开保存，选择"存储图像"' : '已下载'); return; }
      default: return;                                             // 'object' 等：v2 再做详情页
    }
  }

  openViewer(photo) {
    const story = photo.kind === 'story', list = story ? this.gallery.story.filter((s) => s.photo).map((s) => s.photo) : this.gallery.keepsake;
    const labelOf = story
      ? (p) => { const s = this.gallery.story.find((x) => x.photo === p); return `${String(s.index).padStart(2, '0')}  ${s.title}`; }
      : (p, i) => `留念  ${i + 1}`;
    this.viewer = { list, i: Math.max(0, list.indexOf(photo)), labelOf }; this.dirty = true; this.sfx.paper(0.06);
  }
  flip(d) { const v = this.viewer, n = v.list.length; v.i = (v.i + d + n) % n; this.dirty = true; this.sfx.paper(0.05); }

  drag(dy) { if (this.viewer) return; this.scroll = clamp(this.scroll - dy, 0, Math.max(0, this.contentH - this.viewH)); this.dirty = true; }
  wheel(dy) { this.drag(-dy); }
  key(code) {
    if (code === 'Escape') { if (this.viewer) { this.viewer = null; this.dirty = true; } else this.hide(); return; }
    if (this.viewer && this.viewer.list.length > 1) { if (code === 'ArrowLeft') this.flip(-1); if (code === 'ArrowRight') this.flip(1); return; }
    if (!this.viewer) { const i = TABS.findIndex((t) => t.id === this.tab); if (code === 'ArrowLeft' && i > 0) this.act({ act: 'tab', arg: TABS[i - 1].id }); if (code === 'ArrowRight' && i < TABS.length - 1) this.act({ act: 'tab', arg: TABS[i + 1].id }); }
  }

  // ---------- 小提示 ----------
  notify(str) {
    const d = this.layer.dpr, size = 14, [, mg] = cv(4, 4); mg.font = `400 ${size}px ${FONT}`;
    const w = Math.ceil(mg.measureText(str).width) + 44, h = 34, [c, g] = cv(w * d, h * d); g.scale(d, d);
    g.fillStyle = 'rgba(42,26,46,0.82)'; g.beginPath(); g.arc(h / 2, h / 2, h / 2, Math.PI / 2, Math.PI * 1.5); g.arc(w - h / 2, h / 2, h / 2, -Math.PI / 2, Math.PI / 2); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(245,239,225,0.5)'; g.lineWidth = 1; g.stroke();
    g.fillStyle = '#f5efe1'; g.font = `400 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, w / 2, h / 2 + 1);
    this.toast.setCanvas(c, w, h); this.toast.x = this.lay.page.cx; this.toast.y = this.lay.inset.top + 56; this.toastT = 2.8;
  }
}
