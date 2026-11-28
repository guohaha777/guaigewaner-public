// 当前的简版转场：一拍白光切到空院，纸景逐张立起来。
import { mountChapter } from '../../app/chapters.js';
import { fold, unfold } from '../../world/unfold.js';
import { showChapterPlate } from '../../ui/chapter-plate.js';
import { Veil } from '../../ui/veil.js';

export async function enterDoorway(ctx, chapter) {
  const { clock, hud, config } = ctx, { map, world } = chapter;
  const flash = new Veil(hud.layer, '#fffaf1');
  hud.camera.handsShow = 0;
  await flash.close(clock, 0.12);
  fold(world);
  world.rig.pos.set(...map.entry.pos);
  world.rig.yaw = map.entry.yaw;
  world.rig.pitch = map.entry.pitch;
  mountChapter(ctx, chapter);
  await Promise.all([flash.open(clock, 0.32), unfold(ctx, world, { fast: config.skip > 0 })]);
  flash.dispose();
  await showChapterPlate(ctx, map.plate, { hold: config.skip ? 0.3 : 1.4 });
}
