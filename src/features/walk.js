// 走动：在地图给出的站位之间切换。镜头走过去的时候有轻微的起伏和左右的偏转——
// 世界里的卡全是稳的，"环境在变"的感觉就靠这段镜头里远近不同的层错开来。
import { THREE } from '../render/gl.js';
import { lerp, ease } from '../core/math.js';

export async function walkTo(ctx, i, dur = 1.25) {
  const { world, clock, sfx, state: G, map } = ctx;
  if (G.moving) return;
  G.moving = true; G.next = null;
  const r = world.rig, st = map.stations[i];
  const a = { p: r.pos.clone(), yaw: r.yaw, pitch: r.pitch, ly: r.lookYaw, lp: r.lookPitch };
  const b = new THREE.Vector3(...st.pos);
  let step = 0;
  await clock.tween(dur, (k, p) => {
    r.pos.lerpVectors(a.p, b, k); r.yaw = lerp(a.yaw, st.yaw, k); r.pitch = lerp(a.pitch, st.pitch, k);
    r.lookYaw = lerp(a.ly, 0, k); r.lookPitch = lerp(a.lp, 0, k);
    const env = Math.sin(p * Math.PI);
    r.bob = Math.sin(p * Math.PI * 5) * 0.035 * env;
    r.sway = Math.sin(p * Math.PI * 2.2) * 0.014 * env;
    if (Math.floor(p * 5) !== step) { step = Math.floor(p * 5); sfx.patter(); }
  }, ease.inOut);
  r.bob = 0; r.sway = 0; G.station = i; G.moving = false;
  if (ctx.onArrive) ctx.onArrive(i);
}
