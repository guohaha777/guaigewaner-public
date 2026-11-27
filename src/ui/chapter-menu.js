// 章节菜单：点开是一列章名，可以回到已开放并解锁的章节。
// 测试用，也给玩过的人回头：玩完序章刷新会直接进第一章，想回序章从这里回；第一章里同样回得去序章。
// 只在自由走动的时候出现（取景、对话、过场时收起来）。
//
//   menu.setChapters([{ id, title, status }], currentId, onPick(id))
//   menu.tap(x, y)  → true：这一下被菜单接了（按钮、章名，或者点在外面把菜单收起）
import * as art from './art.js';
import { uiLayout } from './layout.js';

const BTN = { w: 62, h: 30 }, ITEM = { h: 30, gap: 4, size: 13 };
const KEY = { w: 69, h: 23, gap: 5, top: 8 };
const DOTS = { 待解锁: '#ebbd83', 未开放: '#a6b9de' };

export class ChapterMenu {
  constructor(layer, { sfx }) {
    this.layer = layer; this.sfx = sfx;
    this.current = null; this.onPick = null;
    this.open = false; this.a = 0; this.itemsA = 0;
    this.btn = layer.sprite(art.chipCanvas('章节', { s: layer.dpr, w: BTN.w, h: BTN.h, size: 13 }), BTN.w, BTN.h, 47, { a: 0 });
    this.items = [];
    this.keys = Object.entries(DOTS).map(([label, dot]) =>
      layer.sprite(art.chipCanvas(label, { s: layer.dpr, w: KEY.w, h: KEY.h, size: 11, dot, muted: true }), KEY.w, KEY.h, 47, { a: 0 }));
  }

  setChapters(list, current, onPick) {
    this.current = current; this.onPick = onPick;
    for (const s of this.items) { this.layer.scene.remove(s.mesh); s.mat.uniforms.map.value.dispose(); s.mat.dispose(); }
    this.layer.sprites = this.layer.sprites.filter((s) => !this.items.includes(s));
    const w = this.keys.length * (KEY.w + KEY.gap) - KEY.gap;
    this.items = list.map(({ id, title, status }) => {
      const selected = id === current, dot = selected ? null : DOTS[status];
      const image = art.chipCanvas(title, { s: this.layer.dpr, w, h: ITEM.h, size: ITEM.size, dot, dotRight: true, muted: !!dot, selected });
      return Object.assign(this.layer.sprite(image, w, ITEM.h, 47, { a: 0 }), { cid: id, locked: !!dot });
    });
    this.layout(this.layer.vp);
  }

  layout(vp) {
    if (!vp) return;
    const lay = uiLayout(vp), left = lay.stage.x + 6;
    this.btn.x = left + BTN.w / 2; this.btn.y = lay.mode === 'portrait' ? lay.inset.top + 34 : lay.stage.y + 22;
    if (!this.items.length) return;
    const top = this.btn.y + BTN.h / 2 + 10;
    const height = this.items.length * (ITEM.h + ITEM.gap) - ITEM.gap;
    const width = this.items[0].w;
    const scale = Math.min(1, Math.max(1, lay.stage.w - 12) / width, Math.max(1, vp.H - lay.inset.bottom - 12 - top) / (height + KEY.top + KEY.h));
    this.items.forEach((s, i) => {
      s.s = scale; s.x = left + s.w * scale / 2;
      s.y = top + (ITEM.h / 2 + i * (ITEM.h + ITEM.gap)) * scale;
    });
    this.keys.forEach((s, i) => {
      s.s = scale; s.x = left + (KEY.w / 2 + i * (KEY.w + KEY.gap)) * scale;
      s.y = top + (height + KEY.top + KEY.h / 2) * scale;
    });
  }

  update(dt, show) {
    if (!show) this.open = false;
    this.a += ((show ? 1 : 0) - this.a) * Math.min(1, dt * 8);
    this.itemsA += ((this.open ? 1 : 0) - this.itemsA) * Math.min(1, dt * 12);
    this.btn.a = this.a * 0.9;
    const itemsA = this.a * this.itemsA;
    for (const s of this.items) s.a = itemsA;
    for (const s of this.keys) s.a = itemsA;
  }

  tap(x, y) {
    if (this.a < 0.3) return false;
    if (this.btn.hit(x, y, 8)) { this.open = !this.open; this.sfx.paper(0.06); return true; }
    if (!this.open) return false;
    for (const s of this.items) {
      if (s.hit(x, y, ITEM.gap * s.s / 2)) {
        if (s.locked) return true;
        this.open = false; this.sfx.paper(0.08);
        if (s.cid !== this.current && this.onPick) this.onPick(s.cid);
        return true;
      }
    }
    if (this.keys.some((s) => s.hit(x, y))) return true;
    this.open = false; return true;                                    // 点在外面：收起来
  }
}
