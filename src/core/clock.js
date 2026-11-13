// 游戏时钟：所有"等一会儿""慢慢变过去"都走这里，不用 setTimeout，换平台时不用改。
// 流程脚本全是 async 函数：await clock.wait(1) / await clock.tween(...) / await clock.until(...)
import { clamp, ease } from './math.js';

export class Clock {
  constructor() { this.t = 0; this.tasks = []; }

  update(dt) {
    this.t += dt;
    const list = this.tasks; this.tasks = [];
    for (const k of list) {
      k.el += dt;
      let done = false;
      if (k.pred) done = k.pred();
      else { const p = k.dur <= 0 ? 1 : clamp(k.el / k.dur, 0, 1); k.fn && k.fn(k.e(p), p); done = p >= 1; }
      if (done) k.res(); else this.tasks.push(k);
    }
  }

  wait(s) { return new Promise((res) => this.tasks.push({ el: 0, dur: s, e: ease.lin, res })); }
  // fn(缓动后的进度, 原始进度)，dur 秒走完
  tween(dur, fn, e = ease.inOut) { return new Promise((res) => this.tasks.push({ el: 0, dur, fn, e, res })); }
  until(pred) { return new Promise((res) => this.tasks.push({ el: 0, pred, res })); }
  // 等到条件成立，或者超时
  untilOr(pred, s) { const t0 = this.t; return this.until(() => pred() || this.t - t0 > s); }
}

// 弹簧：手的晃动、字条的摆动、小狗的抖动
export class Spring {
  constructor(k = 60, c = 6) { this.x = 0; this.v = 0; this.k = k; this.c = c; this.target = 0; }
  step(dt) {
    const a = -this.k * (this.x - this.target) - this.c * this.v;
    this.v += a * dt; this.x += this.v * dt; return this.x;
  }
}
