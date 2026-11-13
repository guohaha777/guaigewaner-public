// 摇杆：手机上用拇指走路。固定在左下，拖动旋钮，往上是向前、往下是后退、左右是平移。
// 只在能走的时候出现；电脑上不画（用方向键）。
import { cv } from '../render/procedural.js';
import { PAL } from '../core/palette.js';
import { smooth } from '../core/math.js';

const R = 46;   // 底盘半径

function baseCanvas(s) {
  const [c, g] = cv(R * 2 * s + 8, R * 2 * s + 8); g.scale(s, s); g.translate(4 / s, 4 / s);
  g.strokeStyle = 'rgba(245,239,225,0.55)'; g.lineWidth = 1.6; g.beginPath(); g.arc(R, R, R - 1, 0, 7); g.stroke();
  g.fillStyle = 'rgba(42,26,46,0.28)'; g.beginPath(); g.arc(R, R, R - 2, 0, 7); g.fill();
  g.strokeStyle = 'rgba(245,239,225,0.5)'; g.lineWidth = 1.6; g.lineCap = 'round'; g.lineJoin = 'round';
  for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {            // 四个方向的小箭头
    const x = R + dx * (R - 12), y = R + dy * (R - 12);
    g.beginPath(); g.moveTo(x - dy * 4 - dx * 3, y + dx * 4 - dy * 3); g.lineTo(x + dx * 3, y + dy * 3); g.lineTo(x + dy * 4 - dx * 3, y - dx * 4 - dy * 3); g.stroke();
  }
  return c;
}
function knobCanvas(s) {
  const r = 19, [c, g] = cv(r * 2 * s + 8, r * 2 * s + 8); g.scale(s, s); g.translate(4 / s, 4 / s);
  g.shadowColor = 'rgba(30,15,35,0.5)'; g.shadowBlur = 6; g.fillStyle = PAL.ivory; g.beginPath(); g.arc(r, r, r - 1, 0, 7); g.fill();
  g.shadowBlur = 0; g.fillStyle = 'rgba(184,69,47,0.85)'; g.beginPath(); g.arc(r, r, 6, 0, 7); g.fill();
  return c;
}

export class Stick {
  constructor(layer) {
    this.layer = layer; this.id = null; this.vec = { x: 0, y: 0 }; this.show = 0;
    const d = layer.dpr;
    this.base = layer.sprite(baseCanvas(d), R * 2 + 8 / d, R * 2 + 8 / d, 44, { a: 0 });
    this.knob = layer.sprite(knobCanvas(d), 38 + 8 / d, 38 + 8 / d, 45, { a: 0 });
    this.c = { x: 0, y: 0 };
  }

  layout(vp) {
    const { ui, H } = vp;
    this.c = { x: ui.x + Math.min(74, ui.w * 0.19), y: H - Math.max(228, vp.ui.bottom + 220) };
  }

  hit(x, y) { return Math.hypot(x - this.c.x, y - this.c.y) < R + 26; }
  begin(id, x, y) { this.id = id; this.move(id, x, y); }
  move(id, x, y) {
    if (id !== this.id) return;
    let dx = x - this.c.x, dy = y - this.c.y; const l = Math.hypot(dx, dy);
    if (l > R) { dx = (dx / l) * R; dy = (dy / l) * R; }
    this.vec.x = dx / R; this.vec.y = -dy / R;
  }
  end(id) { if (id === this.id) { this.id = null; this.vec.x = 0; this.vec.y = 0; } }

  // want：现在是不是该出现
  update(dt, want) {
    this.show += ((want ? 1 : 0) - this.show) * Math.min(1, dt * 8);
    const a = this.show < 0.02 ? 0 : this.show;
    this.base.x = this.c.x; this.base.y = this.c.y; this.base.a = a * (this.id != null ? 0.95 : 0.7);
    this.knob.x = this.c.x + this.vec.x * R; this.knob.y = this.c.y - this.vec.y * R; this.knob.a = a;
    void smooth;
  }
}
