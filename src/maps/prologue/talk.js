// 序章里"说话"的两种出法。台词在 dialogue.js，这里只管怎么出来。
//
//   talk.scene('noticed', 'talk')   对话：黑底气泡浮在说话人头顶，每句一个气泡，点一下往下读；换人说话时气泡慢慢滑过去
//   talk.bark('A1', life)           边走边说的小字幕（按台词编号）：跟着说话的人，不用点
//
// enabled 为 false（地址 ?talk=0）：不出字，只留动作和停顿，方便只看画面和交互。
import { clamp, ease } from '../../core/math.js';
import { PAL } from '../../core/palette.js';
import { DIALOGUE } from './dialogue.js';

// headOf: { a: () => 世界里的一个点（红姐的头顶）, b, c }；小字幕和对话气泡都挂头顶（气泡在最高的那颗头之上） · cues: { 名字: () => 动作 }
export function createTalk(ctx, S, { enabled, headOf, cues = {} }) {
  const { hud, world, clock } = ctx, dlg = hud.dialogue, at = S.talkAt;

  const focus = async (who) => {
    const to = headOf[who](), from = at.clone();
    if (from.distanceTo(to) < 0.01) return;
    await clock.tween(0.3, (k) => at.lerpVectors(from, to, k), ease.out);
  };

  return {
    async scene(...keys) {
      const lines = keys.flatMap((k) => DIALOGUE[k]);
      if (!enabled) { await clock.wait(0.8); for (const n of lines) if (n.cue && cues[n.cue]) cues[n.cue](); return; }
      dlg.skipping = false;
      at.copy(headOf[lines[0].who]());
      hud.tips.clearAll();                                       // 气泡出现时，屏幕上不留别的字
      dlg.open(at, () => Math.min(...['a', 'b', 'c'].map((k) => world.toScreen(headOf[k]()).y)));      // 气泡落在三个人最高的头顶之上，不压人
      for (const [i, n] of lines.entries()) {
        if (dlg.skipping) break;
        dlg.skipOk = i >= 2;                                     // 前两句不出"跳过"，从第三句起才有                                 // 右上角"跳过"：剩下的句子不再出
        await focus(n.who);
        if (n.cue && cues[n.cue]) cues[n.cue]();
        await dlg.say(n.text);
      }
      dlg.close(); dlg.skipping = false; dlg.skipOk = true;
    },

    bark(id, life = 2.8) {
      if (!enabled || dlg.active) return;                       // 有气泡的时候不出小字幕，字和字不重叠
      const { who, text } = Object.values(DIALOGUE).flat().find((n) => n.id === id);
      const { W, H } = ctx.vp, place = (tip) => {
        const p = world.toScreen(headOf[who]()), top = Math.min(...['a', 'b', 'c'].map((k) => world.toScreen(headOf[k]()).y));      // 小字幕在最高那颗头之上，不压人、不压石头上的字
        if (p.front) { tip.sp.x = clamp(p.x, 80, W - 80); tip.sp.y = clamp(top - 34, 110, H * 0.7); }
      };
      const tip = hud.tips.show(text, W / 2, H * 0.3, life, { size: 13, spacing: 3, color: PAL.ink, shadow: 'rgba(255,250,240,0.9)' });
      place(tip);
      clock.tween(life, () => place(tip), ease.lin);
    },
  };
}
