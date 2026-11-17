// 章节菜单：屏幕左上角一个小按钮"章节"，点开是一列章名，点哪章就从哪章重新开始。
// 测试用，也给玩过的人回头：玩完序章刷新会直接进第一章，想回序章从这里回；第一章里同样回得去序章。
// 只在自由走动的时候出现（取景、对话、过场时收起来）。
//
//   menu.setChapters([{ id, title }], currentId, onPick(id))
//   menu.setCurrent(id)
//   menu.tap(x, y)  → true：这一下被菜单接了（按钮、章名，或者点在外面把菜单收起）
import * as art from './art.js';
import { uiLayout } from './layout.js';

const BTN = { w: 62, h: 30 }, ITEM = { w: 132, h: 34, gap: 6 };

export class ChapterMenu {
  constructor(layer, { sfx }) {
    this.layer = layer; this.sfx = sfx;
    this.list = []; this.current = null; this.onPick = null;
    this.open = false; this.a = 0; this.itemsA = 0;
    this.btn = layer.sprite(art.chipCanvas('章节', { s: layer.dpr, w: BTN.w, h: BTN.h, size: 13 }), BTN.w, BTN.h, 47, { a: 0 });
    this.items = [];
  }

  setChapters(list, current, onPick) { this.list = list; this.onPick = onPick; this.setCurrent(current); }

  setCurrent(id) {
    this.current = id;
    for (const s of this.items) { this.layer.scene.remove(s.mesh); s.mat.uniforms.map.value.dispose(); s.mat.dispose(); }
    this.layer.sprites = this.layer.sprites.filter((s) => !this.items.includes(s));
    this.items = this.list.map((c) => {
      const label = c.id === id ? `${c.title} · 当前` : c.title;
      return Object.assign(this.layer.sprite(art.chipCanvas(label, { s: this.layer.dpr, w: ITEM.w, h: ITEM.h, size: 13 }), ITEM.w, ITEM.h, 47, { a: 0 }), { cid: c.id });
    });
    this.layout(this.layer.vp);
  }

  layout(vp) {
    if (!vp) return;
    const lay = uiLayout(vp), left = lay.stage.x + 6;
    this.btn.x = left + BTN.w / 2; this.btn.y = lay.mode === 'portrait' ? lay.inset.top + 34 : lay.stage.y + 22;
    this.items.forEach((s, i) => { s.x = left + ITEM.w / 2; s.y = this.btn.y + BTN.h / 2 + 10 + ITEM.h / 2 + i * (ITEM.h + ITEM.gap); });
  }

  update(dt, show) {
    if (!show) this.open = false;
    this.a += ((show ? 1 : 0) - this.a) * Math.min(1, dt * 8);
    this.itemsA += ((this.open ? 1 : 0) - this.itemsA) * Math.min(1, dt * 12);
    this.btn.a = this.a * 0.9;
    for (const s of this.items) s.a = this.a * this.itemsA * (s.cid === this.current ? 0.55 : 1);
  }

  tap(x, y) {
    if (this.a < 0.3) return false;
    if (this.btn.hit(x, y, 8)) { this.open = !this.open; this.sfx.paper(0.06); return true; }
    if (!this.open) return false;
    for (const s of this.items) {
      if (s.hit(x, y, 4)) {
        this.open = false; this.sfx.paper(0.08);
        if (s.cid !== this.current && this.onPick) this.onPick(s.cid);
        return true;
      }
    }
    this.open = false; return true;                                    // 点在外面：收起来
  }
}
