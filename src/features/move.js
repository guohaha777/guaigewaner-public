// 自由走动：摇杆（手机）或方向键 / WASD（电脑）。
// 往前走是朝着镜头正对的方向；碰到建筑、水、石头就贴着边滑。
// 走路时镜头有轻微的起伏和左右轻晃——世界里的卡是稳的，沉浸感靠这个。
import { clamp } from '../core/math.js';

const NEAR = 1.35;   // 走到站位多近算"到了"（米）

export function updateMove(ctx, dt, vec) {
  const { world, state: G, hud, config, sfx, map, scene } = ctx, r = world.rig;
  const can = G.mode === 'walk' && !G.moving && !(hud.album && hud.album.blocking);
  const mag = can ? Math.min(1, Math.hypot(vec.x, vec.y)) : 0;
  // 脚步的起伏：速度平滑地来去，停下时慢慢收回
  r.walkK += (mag - r.walkK) * Math.min(1, dt * 7);
  if (!G.moving) {
    r.walkPhase += dt * 7.2 * r.walkK;
    r.bob = Math.sin(r.walkPhase) * 0.032 * r.walkK;
    r.sway = Math.sin(r.walkPhase * 0.5) * 0.009 * r.walkK;
    if (mag > 0.05 && Math.floor(r.walkPhase / Math.PI) !== Math.floor((r.walkPhase - dt * 7.2 * r.walkK) / Math.PI)) sfx.patter();
  }
  if (mag < 0.05) return;

  const yaw = r.totalYaw, fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
  let mx = fx * vec.y + rx * vec.x, mz = fz * vec.y + rz * vec.x;
  const l = Math.hypot(mx, mz) || 1, k = (config.walk.speed * mag * dt) / l;
  mx *= k; mz *= k;
  const wm = scene.walk, p = r.pos;
  if (wm) { const [nx, nz] = wm.step(p.x, p.z, mx, mz, config.walk.radius); p.x = nx; p.z = nz; }
  else { p.x += mx; p.z += mz; }

  // 走到某个站位附近，就算到了那里（故事要靠它往下走）
  let best = -1, bd = NEAR;
  map.stations.forEach((s, i) => { const d = Math.hypot(p.x - s.pos[0], p.z - s.pos[2]); if (d < bd) { bd = d; best = i; } });
  if (best >= 0 && best !== G.station) { G.station = best; if (ctx.onArrive) ctx.onArrive(best); }
}

// 键盘：把按下的键合成一个方向 { x: 向右, y: 向前 } 和转头
export function keyAxis(keys) {
  const k = (c) => (keys.has(c) ? 1 : 0);
  return {
    x: clamp(k('ArrowRight') + k('KeyD') - k('ArrowLeft') - k('KeyA'), -1, 1),
    y: clamp(k('ArrowUp') + k('KeyW') - k('ArrowDown') - k('KeyS'), -1, 1),
    turn: k('KeyQ') - k('KeyE'),
  };
}
