// 声音全部现场合成，不带音频文件：纸声、拨弦一样的"说话声"、快门、对焦、远处的织机、泉水。
import { platform } from '../platform/index.js';
import { config } from '../app/config.js';

export class Sfx {
  constructor() { this.ctx = null; this.on = false; }

  // 默认不出声（config.sound 为假时所有方法都是空操作），地址加 ?sound=1 打开
  start() {
    if (this.ctx || !config.sound) return;
    const ctx = platform.audio(); if (!ctx) return;
    this.ctx = ctx; this.on = true;
    this.master = ctx.createGain(); this.master.gain.value = 0.9; this.master.connect(ctx.destination);
    const n = ctx.sampleRate * 2, buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    this.noise = buf;
    this.note = 2;
  }

  _out(pan = 0) {
    const ctx = this.ctx;
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; p.connect(this.master); return p; }
    return this.master;
  }

  _burst({ dur = 0.1, vol = 0.2, f0 = 2000, f1 = 800, q = 1, type = 'bandpass', pan = 0, delay = 0 }) {
    if (!this.on) return;
    const ctx = this.ctx, t = ctx.currentTime + delay;
    const s = ctx.createBufferSource(); s.buffer = this.noise; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this._out(pan));
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }

  _tone({ f = 440, f1 = null, dur = 0.2, vol = 0.1, type = 'sine', pan = 0, delay = 0, attack = 0.005 }) {
    if (!this.on) return;
    const ctx = this.ctx, t = ctx.currentTime + delay;
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this._out(pan)); o.start(t); o.stop(t + dur + 0.05);
  }

  paper(vol = 0.12, pan = 0) { this._burst({ dur: 0.16 + Math.random() * 0.1, vol, f0: 2400 + Math.random() * 1800, f1: 700, q: 0.8, pan }); }
  thump(vol = 0.3) { this._tone({ f: 120, f1: 50, dur: 0.22, vol }); this._burst({ dur: 0.08, vol: vol * 0.3, f0: 600, f1: 200 }); }
  tick(vol = 0.05) { this._burst({ dur: 0.03, vol, f0: 3500, f1: 2500, q: 3 }); }

  // 红姐说话：每个字一声轻轻的拨弦，五声音阶里上下走
  pluck(pan = 0.35) {
    if (!this.on) return;
    const scale = [196, 220, 261.6, 293.7, 329.6, 392, 440];
    this.note = Math.max(0, Math.min(scale.length - 1, this.note + Math.floor(Math.random() * 3) - 1));
    const f = scale[this.note];
    this._tone({ f, dur: 0.22, vol: 0.055, type: 'triangle', pan });
    this._tone({ f: f * 2.005, dur: 0.12, vol: 0.015, type: 'sine', pan });
  }

  beep() { this._tone({ f: 1960, dur: 0.07, vol: 0.06, type: 'sine' }); this._tone({ f: 1960, dur: 0.07, vol: 0.06, type: 'sine', delay: 0.11 }); }
  shutter() {
    this._burst({ dur: 0.035, vol: 0.4, f0: 5000, f1: 1500, q: 0.7 });
    this._burst({ dur: 0.06, vol: 0.3, f0: 2600, f1: 600, q: 0.7, delay: 0.075 });
    this._tone({ f: 150, f1: 70, dur: 0.09, vol: 0.2 });
  }
  lap() { this._tone({ f: 500 + Math.random() * 250, f1: 950, dur: 0.06, vol: 0.035, pan: 0.2 }); }
  patter(pan = 0) { this._burst({ dur: 0.035, vol: 0.05, f0: 900, f1: 400, q: 1.5, pan }); }
  chirp(pan) {
    const f = 2600 + Math.random() * 1500, n = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) this._tone({ f, f1: f * (1.2 + Math.random() * 0.3), dur: 0.07, vol: 0.016, delay: i * 0.11, pan });
  }

  // 环境：一点风、泉水、偶尔的鸟
  ambience() {
    if (!this.on || this.amb) return;
    const ctx = this.ctx; this.amb = true;
    const mk = (type, freq, q, vol) => {
      const s = ctx.createBufferSource(); s.buffer = this.noise; s.loop = true;
      const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = ctx.createGain(); g.gain.value = 0; g.gain.linearRampToValueAtTime(vol, ctx.currentTime + 3);
      s.connect(f); f.connect(g); g.connect(this.master); s.start(); return g;
    };
    mk('lowpass', 420, 0.3, 0.02);
    this.waterGain = mk('bandpass', 2400, 1.4, 0.006);
    const bird = () => { if (!this.on) return; this.chirp(Math.random() * 1.6 - 0.8); this._bird = setTimeout(bird, 2500 + Math.random() * 6000); };
    this._bird = setTimeout(bird, 1500);
  }
  setWater(v) { if (this.waterGain) this.waterGain.gain.setTargetAtTime(v, this.ctx.currentTime, 0.4); }

  // 咔哒：织机打一下纬（过渡时每穿过一排甘蔗一声；夜里快放时每织一行一声）
  clack(vol = 0.5, pan = 0) {
    this._burst({ dur: 0.045, vol: 0.09 * vol, f0: 1700, f1: 800, q: 2.2, pan });
    this._tone({ f: 118, f1: 74, dur: 0.14, vol: 0.11 * vol, pan, delay: 0.05 });
  }
  // 鸡叫：三声往上挑的短音
  crow(pan = 0.2) { [[620, 880, 0.14, 0], [760, 1040, 0.16, 0.16], [900, 620, 0.42, 0.34]].forEach(([f, f1, dur, delay]) => this._tone({ f, f1, dur, vol: 0.05, type: 'sawtooth', pan, delay })); }
  loomStop() { if (this._loom) { clearTimeout(this._loom); this._loom = null; } }

  // 远处的织机：她回去织布了。声音从她那户人家的方向来
  loom(pan = 0.5) {
    if (!this.on || this._loom) return;
    const beat = () => {
      if (!this.on) return;
      const p = this.loomPan ?? pan, v = this.loomVol ?? 1;
      this._burst({ dur: 0.05, vol: 0.05 * v, f0: 1500, f1: 700, q: 2, pan: p });
      this._burst({ dur: 0.05, vol: 0.04 * v, f0: 1300, f1: 600, q: 2, pan: p, delay: 0.32 });
      this._tone({ f: 105, f1: 70, dur: 0.16, vol: 0.06 * v, pan: p, delay: 0.95 });
      this._burst({ dur: 0.3, vol: 0.012 * v, f0: 3000, f1: 1200, q: 0.6, pan: p, delay: 1.25 });
      this._loom = setTimeout(beat, 2300);
    };
    beat();
  }
}
