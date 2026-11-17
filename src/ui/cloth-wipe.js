// 穿过晾着的布：几块落了灰的布从镜头前扫过去。
//
// 换章的那一下就藏在布后面——布盖满屏幕时把世界换掉，布扫开时新地方的纸卡正在立起来。
// 不是黑屏、不是淡入淡出：玩家只觉得自己拨开一块布、拐了个弯。
//
// 布是一排（屏幕再宽也盖得住），从左边进、往右边出：玩家这时正往左转头，近处的东西本来就往右边滑。
// 用法：const wipe = new ClothWipe(hud.layer, tex, 宽/高); await wipe.cover(clock); 换世界; await wipe.uncover(clock); wipe.dispose();
import { ease, lerp } from '../core/math.js';

export class ClothWipe {
  constructor(layer, tex, aspect) {
    this.layer = layer; this.aspect = aspect;
    this.shade = layer.solid('#2a1b24', 60, 0);              // 布投在镜头上的一点暗
    this.panels = [0, 1, 2, 3].map(() => layer.sprite(tex, 1, 1, 61, { a: 0 }));
    this.x = -1; this.t = 0;
  }

  // 布的大小：比屏幕高一截（上沿的竹竿和下沿的流苏都在屏幕外），左右排开到盖满
  measure() {
    const { W, H } = this.layer, h = H * 1.24, w = h * this.aspect, step = w * 0.9;
    const n = Math.min(this.panels.length, Math.max(1, Math.ceil((W + w * 0.1) / step)));
    return { W, H, h, w, step, n, span: step * (n - 1) + w };
  }

  // x：0 = 整排布刚好在屏幕左边外，1 = 刚好盖满，2 = 刚好出了右边
  place(x, t) {
    const { W, H, h, w, step, n, span } = this.measure();
    const mid = (W - span) / 2, left = x <= 1 ? lerp(-span, mid, x) : lerp(mid, W, x - 1);     // 盖满时整排布居中
    this.panels.forEach((p, i) => {
      const on = i < n;
      p.w = w; p.h = h; p.a = on ? 1 : 0;
      p.x = left + w / 2 + i * step; p.y = H * 0.56 + Math.sin(t * 3.1 + i) * H * 0.006;
      p.r = Math.sin(t * 2.3 + i * 1.7) * 0.012 + (x - 1) * 0.02;   // 被拨开时微微一荡
    });
    this.shade.a = 0.22 * Math.max(0, 1 - Math.abs(x - 1));
    this.layer.fill(this.shade);
  }

  // 布进来，盖满屏幕
  cover(clock, dur = 0.75) { return clock.tween(dur, (k) => { this.t += 1 / 60; this.place(k, this.t); }, ease.inOut); }
  // 布出去
  uncover(clock, dur = 1.0) { return clock.tween(dur, (k) => { this.t += 1 / 60; this.place(1 + k, this.t); }, ease.inOut); }

  dispose() {
    this.shade.mat.uniforms.map.value.dispose();                  // 布的贴图是世界的，不在这里放
    for (const p of [...this.panels, this.shade]) { p.a = 0; p.mesh.visible = false; this.layer.scene.remove(p.mesh); p.mat.dispose(); }
    this.layer.sprites = this.layer.sprites.filter((s) => !this.panels.includes(s) && s !== this.shade);
  }
}
