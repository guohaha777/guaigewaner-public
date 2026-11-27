// 穿过甘蔗地：一排排比人高的甘蔗从镜头前横着扫过去（第一章 → 第二章的过场）。
//
// 甘蔗一根根竖着，是经线；你横着穿过去，是那只梭子。和序章 → 第一章"晾着的布扫过镜头"是同一个办法、换了一样东西：
// 近的一排扫进来盖满屏幕的那一下把世界换掉；它扫出去，后面还有一排（远一点、淡一点）；后一排再扫开，
// 露出来的是新地方里真的立在你面前的最后一排——那一排由新地图自己折开（maps/chapter2/enter.js）。
//
//   const wipe = new CaneWipe(hud.layer, tex, 宽 / 高);      tex：甘蔗墙的长条（左右接得上）
//   await wipe.cover(clock);      近的一排从左边扫进来，盖满
//   换世界
//   await wipe.first(clock);      近的一排往右扫出去，露出后一排
//   await wipe.second(clock);     后一排往左扫出去，露出世界
//   wipe.dispose();
import { ease, lerp, smooth } from '../core/math.js';

export class CaneWipe {
  constructor(layer, tex, aspect) {
    this.layer = layer; this.aspect = aspect; this.t = 0;
    this.back = layer.solid('#333d2a', 60, 0);                          // 甘蔗地深处的暗：秆子之间的缝里透出来的是它，不是正在换的世界
    this.far = layer.sprite(tex, 1, 1, 61, { a: 0, tint: '#aab59c' });
    this.near = layer.sprite(tex, 1, 1, 62, { a: 0 });
    this.set(0, 0, 0);
  }

  // a：近的一排（0 在左边屏幕外 · 1 盖满 · 2 出了右边）；b：后一排（0 盖满 · 1 出了左边）；back：缝里那层暗有多少
  set(a, b, back) {
    const { W, H } = this.layer, sway = Math.sin(this.t * 2.1) * H * 0.004;
    const fit = (sp, h, y, off) => {
      sp.h = h; sp.w = Math.max(W * 1.8, h * this.aspect); sp.y = y + sway;
      sp.mat.uniforms.rep.value.set(sp.w / (h * this.aspect), 1); sp.mat.uniforms.off.value.set(off, 0);
    };
    fit(this.near, H * 1.5, H * 0.37, 0); fit(this.far, H * 1.14, H * 0.47, 0.37);
    const n = this.near, f = this.far;
    n.x = a <= 1 ? lerp(-n.w / 2, W / 2, a) : lerp(W / 2, W + n.w / 2, a - 1); n.a = a > 0.001 && a < 1.999 ? 1 : 0;
    f.x = lerp(W / 2, -f.w / 2, b); f.a = back > 0 && b < 0.999 ? 1 : 0;
    n.r = (a - 1) * 0.015; f.r = -b * 0.012;
    this.back.a = back; this.layer.fill(this.back);
  }

  step() { this.t += 1 / 60; }
  cover(clock, dur = 0.6) { return clock.tween(dur, (k) => { this.step(); this.set(k, 0, smooth(0.75, 1, k)); }, ease.inOut); }
  first(clock, dur = 0.9) { return clock.tween(dur, (k) => { this.step(); this.set(1 + k, 0, 1); }, ease.inOut); }
  second(clock, dur = 0.9) { return clock.tween(dur, (k) => { this.step(); this.set(2, k, 1 - smooth(0.15, 0.7, k)); }, ease.inOut); }

  dispose() {
    this.back.mat.uniforms.map.value.dispose();                         // 甘蔗的贴图是世界的，不在这里放
    for (const p of [this.near, this.far, this.back]) { p.a = 0; p.mesh.visible = false; this.layer.scene.remove(p.mesh); p.mat.dispose(); }
    this.layer.sprites = this.layer.sprites.filter((s) => s !== this.near && s !== this.far && s !== this.back);
  }
}
