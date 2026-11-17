// 提示：每处只出现一次，几个字，几秒钟自己消失。还有两个纯图形的示意：脉冲圈（点这里）和滑动的点（左右拖）。
import * as art from './art.js';
import { smooth } from '../core/math.js';

export class Tips {
  constructor(layer) {
    this.layer = layer; this.list = [];
    this.ring = layer.sprite(art.ringCanvas(layer.dpr), 64, 64, 51, { a: 0 });
    this.dot = layer.sprite(art.dotCanvas(layer.dpr), 40, 40, 51, { a: 0 });
    this.pulse = { on: 0, x: 0, y: 0 };
    this.swipe = { on: 0, y: 0 };
  }

  show(str, x, y, life = 3, o = {}) {
    const sp = this.layer.text(str, { size: 14, spacing: 4, shadow: 'rgba(30,15,35,0.7)', ...o });
    sp.x = x; sp.y = y;
    const tip = { sp, t: 0, life };
    this.list.push(tip);
    return tip;
  }
  clear(tip) { if (tip) tip.life = Math.min(tip.life, tip.t + 0.3); }
  clearAll(all = false) { for (const tp of this.list) if (all || tp.life < 1000) this.clear(tp); }   // all：连常驻的（章末的"完"）也收掉

  update(dt, t) {
    const { ui } = this.layer.vp;
    this.list = this.list.filter((tp) => {
      tp.t += dt; tp.sp.a = smooth(0, 0.35, tp.t) * (1 - smooth(tp.life - 0.35, tp.life, tp.t));
      if (tp.t > tp.life) { tp.sp.a = 0; tp.sp.mesh.visible = false; return false; } return true;
    });
    const ph = (t * 0.9) % 1, pu = this.pulse;
    this.ring.x = pu.x; this.ring.y = pu.y; this.ring.s = 0.5 + ph * 0.9; this.ring.a = pu.on * (1 - ph) * 0.9;
    this.dot.a = this.swipe.on; this.dot.x = ui.cx + Math.sin(t * 2.4) * Math.min(62, ui.w * 0.16); this.dot.y = this.swipe.y;
  }
}
