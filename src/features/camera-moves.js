// 过场里的镜头：走到一个地方（glide）、跟着一个会动的东西转头（follow）。
// 世界里的卡是稳的，过场的"戏"有一半靠镜头：跟着她进门，跟着小狗看它跑进雾里。
//
//   await glide(clock, rig, { to: [x, y, z], yaw, pitch, dur });      走过去，边走边转
//   const f = follow(clock, rig, () => dog.position, { min, max });   每帧朝它转一点；f.stop() 结束
//
// yaw 向左为正（和站位的写法一样）。过场结束后镜头停在哪就是哪，玩家接着从那里转头、走动。
import { lerp, ease, clamp } from '../core/math.js';

// 过场接手镜头：把玩家拖出来的偏移收进朝向里，之后只改 rig.yaw / rig.pitch
export function takeOver(rig) {
  rig.yaw += rig.lookYaw; rig.pitch += rig.lookPitch;
  rig.lookYaw = 0; rig.lookPitch = 0;
}

// 走一段：位置、朝向一起慢慢变，带一点走路的起伏。to / yaw / pitch 不写就是不变
export function glide(clock, rig, { to = null, yaw = null, pitch = null, dur = 1.4, e = ease.inOut } = {}) {
  takeOver(rig);
  const p0 = rig.pos.clone(), y0 = rig.yaw, t0 = rig.pitch;
  return clock.tween(dur, (k, p) => {
    if (to) rig.pos.set(lerp(p0.x, to[0], k), lerp(p0.y, to[1], k), lerp(p0.z, to[2], k));
    if (yaw != null) rig.yaw = lerp(y0, yaw, k);
    if (pitch != null) rig.pitch = lerp(t0, pitch, k);
    const env = to ? Math.sin(p * Math.PI) : 0;
    rig.bob = Math.sin(p * Math.PI * 4) * 0.03 * env; rig.sway = Math.sin(p * Math.PI * 2) * 0.012 * env;
  }, e);
}

// 跟着看：每帧把朝向往"它在的方向"靠一点。lag 越大跟得越慢（秒）；
// 只在 [min, max] 以内跟——它跑出这个范围，镜头就停在边上，看着它自己跑进画面深处。
// lead：不正对着它，偏开一点（弧度，向左为正）：给它前面要去的地方留出画面
export function follow(clock, rig, target, { min = -Infinity, max = Infinity, lag = 0.45, lead = 0 } = {}) {
  takeOver(rig);
  const h = { on: true, lead, stop() { this.on = false; } };
  let last = clock.t;
  clock.until(() => {
    if (!h.on) return true;
    const dt = Math.min(0.05, clock.t - last); last = clock.t;
    const p = target(), want = clamp(Math.atan2(-(p.x - rig.pos.x), -(p.z - rig.pos.z)) + h.lead, min, max);
    rig.yaw += (want - rig.yaw) * (1 - Math.exp(-dt / lag));
    return false;
  });
  return h;
}
