// 从上一章过来时，第二章怎么亮相（过渡"梭子过经线"的最后一下，接在 maps/chapter1/exit.js 后面）：
//
//   prepare  屏幕还被扫过去的甘蔗盖着：这一章的纸卡先全躺着，面前立着最后一排甘蔗，人站在入口后面一步
//   open     "咔哒"——这一排不是扫开，是像两扇纸门朝两边折开；草甸从远到近铺开（纸卡立起来），天很大；
//            织机声就在这一下停住，田边很静。镜头走完最后一步，站到入口
import { ease, lerp } from '../../core/math.js';
import { fold, unfold } from '../../world/unfold.js';
import { GATE, DOG } from './layout.js';

const BACK = 1.1, TURN = 0.22;                 // 入口后面多远、镜头还偏着多少（甘蔗折开的同时走完这一步、转正）

export const enterChapter2 = {
  prepare(ctx, ch) {
    const { world, scene: S, map } = ch, e = map.entry, rig = world.rig;
    fold(world);
    S.gate.show(true);
    rig.pos.set(e.pos[0], e.pos[1], e.pos[2] + BACK); rig.yaw = e.yaw + TURN; rig.pitch = e.pitch;
    rig.lookYaw = rig.lookPitch = rig.bob = rig.sway = 0;
    // 小狗已经在檐下那块空地边上了
    S.dog.at({ x: DOG.sniff[0], y: 0, z: DOG.sniff[2] }); S.dog.setOpacity(1); S.dog.show(true);
    S.dog.play('drink', { frames: [0, 1, 5, 6, 7, 6, 5, 1], fps: 5, loop: true, flip: 1 });
  },

  async open(ctx, ch, clock) {
    const { sfx } = ctx, { world, scene: S, map } = ch, e = map.entry, rig = world.rig;
    sfx.clack(1, 0);                                                   // 咔哒：第三排
    sfx.loomStop();                                                    // 织机声就在这一下停住
    const rising = unfold({ clock, sfx }, world, { chunk: 16, chunkGap: 0.085, inGap: 0.006 });
    const z0 = rig.pos.z, yaw0 = rig.yaw;
    await clock.tween(GATE.dur, (k, p) => {
      S.gate.set(k);
      rig.pos.z = lerp(z0, e.pos[2], k); rig.yaw = lerp(yaw0, e.yaw, k);
      const env = Math.sin(p * Math.PI);
      rig.bob = Math.sin(p * Math.PI * 3) * 0.03 * env;
    }, ease.inOut);
    rig.bob = 0; S.gate.show(false);
    await rising;
  },
};
