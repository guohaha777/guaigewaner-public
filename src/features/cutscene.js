// 过场：只能看的一小段演出，右上角带一个"跳过 ›"。
//
// 过场不能拖慢游戏：每一段都能跳过。跳过不是另写一套"结尾状态"，而是把同一段脚本一下子放完——
// 过场里所有"等一会儿""慢慢变过去"都走 cut.clock（和游戏时钟同样的接口），点了跳过以后它们立刻走到头，
// 脚本照常往下跑，停在该停的地方。所以过场里的动作要用 cut.clock，不要直接用 ctx.clock。
//
//   const cut = new Cutscene(ctx);          // 右上角浮出"跳过 ›"（点它或按 Esc）
//   await fadeCard(cut.clock, card, 1, 0.5);
//   await cut.clock.wait(1.2);
//   cut.end();                              // 这一段演完：收掉按钮
import * as art from '../ui/art.js';
import { clamp, ease } from '../core/math.js';

export class Cutscene {
  constructor(ctx, { label = '跳过 ›', skippable = true } = {}) {
    const { hud, clock } = ctx, L = hud.layer;
    this.ctx = ctx; this.skipped = false; this.done = false;
    this.btn = L.sprite(art.chipCanvas(label, { s: L.dpr, w: 64, h: 28, size: 12.5 }), 64, 28, 75, { a: 0 });      // 压在扫过镜头的布、甘蔗上面
    this.show = skippable ? 1 : 0;
    const base = clock, self = this;
    // 过场用的时钟：点了跳过，等待立刻结束，渐变直接走到头
    this.clock = {
      get t() { return base.t; },
      wait: (s) => (self.skipped ? Promise.resolve() : base.untilOr(() => self.skipped, s)),
      tween(dur, fn, e = ease.inOut) {
        if (self.skipped || dur <= 0) { fn(e(1), 1); return Promise.resolve(); }
        let el = 0, last = base.t;
        return base.until(() => {
          el += base.t - last; last = base.t;
          const p = self.skipped ? 1 : clamp(el / dur, 0, 1);
          fn(e(p), p);
          return p >= 1;
        });
      },
      until: (pred) => base.until(pred),
      untilOr: (pred, s) => base.untilOr(() => self.skipped || pred(), s),
    };
    // 按钮跟着每帧摆位置、淡入；点到它就跳过
    this.prevTap = ctx.onTap || null; this.prevKey = ctx.onEsc || null;
    ctx.onTap = (x, y) => { if (!this.done && !this.skipped && this.btn.a > 0.3 && this.btn.hit(x, y, 12)) { this.skip(); return true; } return this.prevTap ? this.prevTap(x, y) : false; };
    ctx.onEsc = () => { if (!this.done && !this.skipped && this.show) { this.skip(); return true; } return false; };
    let born = clock.t;
    clock.until(() => {
      const { ui } = L.vp, t = clock.t - born;
      this.btn.x = ui.x + ui.w - 46; this.btn.y = (ui.top || 0) + 34;
      const want = this.done || this.skipped ? 0 : this.show * clamp((t - 0.5) / 0.4, 0, 1) * 0.92;
      this.btn.a += (want - this.btn.a) * 0.25;
      if (this.done && this.btn.a < 0.01) { this.dispose(); return true; }
      return false;
    });
  }

  // 走多快：跳过以后一下子到（给按速度走的动作用，比如小狗跑）
  speed(v) { return this.skipped ? 80 : v; }

  skip() { this.skipped = true; this.ctx.sfx.paper(0.05); }

  end() {
    this.done = true;
    this.ctx.onTap = this.prevTap; this.ctx.onEsc = this.prevKey;
  }

  dispose() {
    const L = this.ctx.hud.layer, s = this.btn;
    s.a = 0; s.mesh.visible = false; L.scene.remove(s.mesh);
    s.mat.uniforms.map.value.dispose(); s.mat.dispose();
    L.sprites = L.sprites.filter((x) => x !== s);
  }
}
