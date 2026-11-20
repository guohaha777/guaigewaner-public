// 角色：一张"活的"卡，用图集动画（小狗、阿姐都是）。每个动作一张图集，图集里的每一帧有自己的落地锚点。
//
//   play(name, opts)      放一个动作：循环，或者放完停在最后一帧（playOnce 可以 await）
//   run(points, opts)     沿路走/跑：帧数跟着走过的距离推进（步幅和地面对得上，不滑步）；opts.flip 固定朝向，不写就朝着走的方向
//   chat(opts)            站着说笑：停着、隔一会儿说笑一小段，一直到 stop()
//   pointAt(fx, fy)       当前这一帧里图上的一个点（帧内像素），在世界里的哪里——字条的锚点、拍照判断用
//
// 素材在 manifest 里叫 prefix + 动作名（如 dog_run、sis_a_walk）。图集里的剪辑（clips）由素材自带，按名字放。
// 方向：flip = 1 是素材本来的朝向，-1 是左右翻过来。素材本来朝哪边，看每个动作 manifest 里的 anim.facing（没写就是小狗那套，朝右）。
import { orderOf } from '../render/gl.js';
import { lerp, clamp, ease } from '../core/math.js';

export class Actor {
  // opts: prefix 素材名前缀 · first 先摆哪个动作 · m 图上一个像素对应多少米 · scales { 动作名: m }（个别动作的比例不同，如蹲姿）
  //       stride { 动作名: 走完一个完整步态要几米 } · card 传给卡的参数
  constructor(world, id, { prefix, first, m, scales = {}, stride = {}, card = {} }) {
    this.world = world; this.manifest = world.manifest;
    this.prefix = prefix; this.m = m; this.scales = scales; this.strides = stride;
    const A = this.manifest[prefix + first].anim;
    this.card = world.addCard(id, prefix + first, { x: 0, y: 0, z: 0, anim: A, animM: scales[first] ?? m, actor: true, sink: 0.01, ...card });
    this.card.setVisible(false);
    this.state = null; this.cur = ''; this.frameIdx = 0;
    this.play(first);
  }

  get position() { return this.card.group.position; }
  get flip() { return this.card.flip; }
  show(v = true) { this.card.setVisible(v); }
  at(p) { this.card.place(p.x, p.y, p.z); }
  setShadow(on) { this.card.shadowOn = on; }
  kick(v) { this.card.kick(v); }
  setFlip(f) { this.card.setFlip(f); }
  // 整个人（连影子）的透明度：离开时慢慢淡掉
  setOpacity(v) { this.card.mat.uniforms.opacity.value = v; if (this.card.core) this.card.core.material.uniforms.opacity.value = v; this.card.shadowDirty = true; }

  // 进屋 / 出屋：进了 hostId 那张卡的门洞以后，只从门洞里看得见（world.addPortal），层次排在屋里（behind：在门后面几米的那一层）。
  // 所以它往旁边一拐，就被门框挡住了——是走到门框后面不见的，不是凭空消失。host 不给就是回到屋外
  setIndoors(hostId = null, behind = 1) {
    const w = this.world, on = !!hostId;
    this.fixedOrder = on ? w.innerOrder(hostId, behind) : null;
    w.throughPortal(this.card.mat, on); if (this.card.core) w.throughPortal(this.card.core.material, on);
  }

  // ---------- 动作 ----------
  // opts: flip（左右）· loop · fps · clip（图集 JSON 里定义的剪辑，如 reaction / noticed）· dist（帧数跟着走的距离推进）
  //       frames（自己点几帧来放，从 0 数：比如喝水那套里不伸舌头的几帧，就是低头嗅）
  play(name, { flip, loop, fps, clip, frames: pick = null, dist = false } = {}) {
    const key = this.prefix + name, A = this.manifest[key].anim;
    this.card.setAtlas(this.world.tex[key], A, this.scales[name] ?? this.m);
    if (flip != null) this.card.setFlip(flip);
    let frames = A.frames.map((_, i) => i), durs = null, lp = loop ?? A.loop;
    const c = clip && A.clips[clip];
    if (clip && !c) throw new Error(`${key} 里没有剪辑 ${clip}`);
    if (c) { frames = c.frames.map((n) => n - 1); durs = c.durationMs.map((ms) => ms / 1000); lp = loop ?? c.loop; }
    if (pick) frames = pick;
    this.state = { name, A, clip, frames, durs, fps: fps ?? A.fps, loop: lp, i: 0, t: 0, done: false, dist, acc: 0, resolve: null };
    this.cur = name; this.setFrame(frames[0]);
  }

  // 放一遍，放完停在最后一帧。await 到放完
  playOnce(name, opts = {}) {
    this.play(name, { ...opts, loop: false });
    return new Promise((res) => { this.state.resolve = res; });
  }

  setFrame(i) { this.frameIdx = i; this.card.setFrame(i); }

  // 当前这一帧里，图上 (fx, fy)（帧内像素）这一点在世界里的位置
  pointAt(fx, fy, out) {
    const A = this.state.A, p = this.position, M = this.scales[this.cur] ?? this.m, [ax, ay] = A.anchor[this.frameIdx];
    return (out || p.clone()).set(p.x + this.flip * (fx - ax) * M, p.y + this.card.sink + (ay - fy) * M, p.z);
  }

  // 站着说笑：停着（idle），隔一会儿说笑一小段（reaction），一直到 stop()。返回 { stop() }
  chat(clock, { name = 'stand', gap = [1.6, 3.4] } = {}) {
    const h = { on: true, stop() { this.on = false; } };
    (async () => {
      while (h.on) {
        this.play(name, { clip: 'idle', loop: true, flip: this.flip });
        await clock.wait(gap[0] + Math.random() * (gap[1] - gap[0]));
        if (!h.on) break;
        await this.playOnce(name, { clip: 'reaction', flip: this.flip });
      }
    })();
    return h;
  }

  // 沿一串点走过去：帧数按走过的距离推进，脚步和地面对得上
  async run(pts, { speed = 6, anim = 'run', flip: fixed } = {}, { clock, onStep } = {}) {
    this.show(true);
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], len = a.distanceTo(b);
      const flip = fixed ?? (Math.abs(b.x - a.x) < 0.2 ? this.flip : (b.x < a.x ? -1 : 1));      // 不指定方向就朝着走的方向
      if (!this.state || this.state.name !== anim || !this.state.dist) this.play(anim, { flip, loop: true, dist: true });
      else this.card.setFlip(flip);
      const stride = this.strides[anim] || 1.2, s = this.state;
      let last = 0;
      await clock.tween(len / speed, (k) => {
        if (this.state !== s) return;                                   // 路上被别的动作接手了：不再推进
        this.card.place(lerp(a.x, b.x, k), lerp(a.y, b.y, k), lerp(a.z, b.z, k));
        const d = k * len - last; last = k * len;
        const n = s.frames.length, before = Math.floor(s.acc / stride * n);
        s.acc += d; const idx = Math.floor(s.acc / stride * n);
        this.setFrame(s.frames[((idx % n) + n) % n]);
        if (idx !== before && idx % (n / 2) === 0 && onStep) onStep(clamp(this.position.x * 0.2, -0.8, 0.8));   // 每个步态落两次脚
      }, ease.lin);
    }
  }

  // 每帧：推进动作，并按远近排好前后
  tick(dt) {
    const s = this.state, c = this.card, p = c.group.position;
    if (s && !s.dist && !s.done) {
      s.t += dt;
      let dur = s.durs ? s.durs[s.i] : 1 / s.fps;
      while (s.t >= dur) {
        s.t -= dur;
        if (s.i < s.frames.length - 1) s.i++;
        else if (s.loop) s.i = 0;
        else { s.done = true; if (s.resolve) { const r = s.resolve; s.resolve = null; r(); } break; }
        dur = s.durs ? s.durs[s.i] : 1 / s.fps;
      }
      if (s.frames[s.i] !== this.frameIdx) this.setFrame(s.frames[s.i]);
    }
    c.mesh.renderOrder = this.fixedOrder ?? orderOf(p.z) + 2; if (c.core) c.core.renderOrder = c.mesh.renderOrder - 0.5;
  }

  update(dt) { this.tick(dt); }
}
