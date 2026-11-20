// 纸卡演戏：淡入淡出、走动、换姿势、倒下。带步态图集的角色随路程换帧。
// 正篇每一章的回忆都用这几个动作；演什么、在哪演，写在各章的 layout.js 和 flow.js 里。
import { lerp, ease } from '../core/math.js';

// 淡入 / 淡出一张卡（to：0 淡出并藏起来，1 淡入）
export async function fadeCard(clock, card, to, dur = 0.5) {
  const from = card.group.visible ? card.mat.uniforms.opacity.value : 0;
  if (to > 0) { card.setOpacity(from); card.setVisible(true); }
  await clock.tween(dur, (k) => card.setOpacity(lerp(from, to, k)), ease.inOut);
  if (to <= 0) card.setVisible(false);
}

// 换一张姿势：旧的淡出，新的在原处淡入
export const swapCard = (clock, from, to, dur = 0.35) => Promise.all([fadeCard(clock, from, 0, dur), fadeCard(clock, to, 1, dur)]);

// 推着一张卡从 a 走到 b（[x, y, z]，米）。steps：路上轻轻颠几下，像被手推着走的纸人
export function slideCard(clock, card, a, b, dur, { steps = 0, hop = 0.035 } = {}) {
  return clock.tween(dur, (k, p) => {
    const phase = card.animData ? k : p;
    const up = steps ? Math.abs(Math.sin(phase * Math.PI * steps)) * hop : 0;
    if (steps && card.animData) {
      const count = card.animData.frames.length;
      const frame = Math.floor(phase * steps * count / 2) % count;
      if (card.frame !== frame) card.setFrame(frame);
    }
    card.place(lerp(a[0], b[0], k), lerp(a[1], b[1], k) + up, lerp(a[2], b[2], k));
  }, card.animData ? ease.lin : ease.inOut);
}

// 一张立着的东西绕着脚倒下去（angle：弧度，负数向右倒），着地时弹一下。onLand：着地的那一刻（出声）
export async function tipOver(clock, card, angle, { dur = 0.5, onLand = null } = {}) {
  const rot = card.group.rotation;
  await clock.tween(dur, (k) => { rot.z = angle * k; }, ease.in);
  if (onLand) onLand();
  await clock.tween(0.12, (k) => { rot.z = angle * (1 - 0.07 * Math.sin(k * Math.PI)); }, ease.lin);
  rot.z = angle;
}
