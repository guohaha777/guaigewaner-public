// 循环小动作：几张带图集的纸卡，照一张时间表一步一步换帧，放完从头再来（远处石桌边闲聊的人）。
// 不是角色（world/actor.js）：不走路、不换动作，只是站在原地有来有往地动。
//
//   const tick = loopFrames([卡甲, 卡乙, 卡丙], [[0.4, [1, 0, 0]], [0.3, [2, 0, 1]], …]);   每一步：[停多久（秒）, 每张卡这一步放第几帧]
//   每帧调 tick(t)（t：游戏时间，秒）
export function loopFrames(cards, steps) {
  const total = steps.reduce((a, [d]) => a + d, 0);
  return (t) => {
    let u = t % total;
    for (const [d, frames] of steps) {
      if (u < d) { frames.forEach((f, i) => { if (cards[i].frame !== f) cards[i].setFrame(f); }); return; }
      u -= d;
    }
  };
}
