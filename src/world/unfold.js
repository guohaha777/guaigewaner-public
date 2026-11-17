// 纸卡立起来 / 躺下去：这个世界"翻开"的样子。
//
// 序章开屏是"村子的纸卡从远到近一张张立起来"；以后每到一个新地方都用同一个动作，玩家一眼认出这是同一本立体书。
// 角色（小狗、阿姐）不跟着立，地面片（石板、水）跟着慢慢显出来。
import { clamp, ease } from '../core/math.js';

// 贴在别的卡上的配件（c.host）不单独立：它跟着贴的那张卡一起转（world.followHosts）
const standingCards = (world) => world.list.filter((c) => !c.o.actor && !c.host);

// 全部躺平，地面片透明：翻开之前的样子
export function fold(world) {
  for (const c of standingCards(world)) c.rise = 0;
  for (const id in world.patches) {
    const p = world.patches[id], u = p.mesh.material.uniforms.opacity;
    if (p.baseOpacity == null) p.baseOpacity = u.value;
    u.value = 0;
  }
}

// 从远到近一张张立起来。每 chunk 张一批，批与批之间隔一会儿，批里一张接一张——看得见"一张张立起来"，又不拖。
// 返回的 Promise 在最后一张立好时完成。fast：调试时一下子立完
export function unfold({ clock, sfx }, world, { chunk = 5, chunkGap = 0.26, inGap = 0.045, fast = false } = {}) {
  if (fast) { chunkGap = 0.01; inGap = 0.002; }
  for (const id in world.patches) {
    const p = world.patches[id], u = p.mesh.material.uniforms.opacity, to = p.baseOpacity ?? 1;
    clock.tween(1.5, (k) => { u.value = to * k; }, ease.out);
  }
  const order = standingCards(world).sort((a, b) => a.o.z - b.o.z);
  const delayOf = (i) => Math.floor(i / chunk) * chunkGap + (i % chunk) * inGap;
  return Promise.all(order.map((c, i) => clock.wait(delayOf(i)).then(() => {
    sfx.paper(0.05 + Math.min(0.1, c.w * 0.01), clamp(c.o.x * 0.05, -0.8, 0.8));
    return clock.tween(c.w > 3 ? 0.85 : 0.65, (k) => { c.rise = k; }, ease.back);
  })));
}
