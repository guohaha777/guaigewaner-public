// 第二章点红锦后，这层临时画布负责织物和手的镜头，门洞后面是正式的院落。
import { mountChapter } from '../../app/chapters.js';
import { ease } from '../../core/math.js';
import { glide } from '../../features/camera-moves.js';
import { showChapterPlate } from '../../ui/chapter-plate.js';
import { playBrocades, playDoorway, prepareDoorway } from './doorway-shots.js';

export async function loadDoorwayArt(platform) {
  const read = async (name, pack = 'field-door') => {
    const image = await platform.loadImage(new URL('../../../assets/' + pack + '/' + name + '.webp', import.meta.url));
    await image.decode();
    return image;
  };
  const [panels, curtain, hand, wide, tall] = await Promise.all([
    Promise.all([1, 2, 3, 4, 5].map(i => read('woven-' + i))),
    read('C06', 'chapter3'), read('hand'), read('jamb-wide'), read('jamb-tall'),
  ]);
  return { panels, doorway: prepareDoorway({ curtain, hand, wide, tall }) };
}

async function approachCloth(ctx) {
  const { rack } = ctx.scene, cloth = rack.colour;
  const { x, y, z } = cloth.group.position;
  const rad = Math.PI / 360;
  const distance = .8 * Math.min(
    cloth.w / (2 * Math.tan(ctx.vp.hfov * rad)),
    cloth.h / (2 * Math.tan(ctx.vp.vfov * rad)),
  );
  await glide(ctx.clock, ctx.world.rig, {
    to: [x, y + cloth.sink + cloth.h / 2, z + distance], yaw: 0, pitch: 0, dur: .32,
  });
  await ctx.clock.wait(.12);
}

export async function enterDoorway(ctx, chapter, art) {
  const { clock, hud, state } = ctx, { map, world } = chapter;
  const holdView = state.holdView;
  state.holdView = true;
  hud.camera.handsShow = 0;
  const film = ctx.platform.createCanvas(1, 1);
  const phase = name => { film.dataset.shot = name; };
  try {
    if (art) {
      await approachCloth(ctx);
      Object.assign(film.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none' });
      ctx.platform.canvas.after(film);
      await playBrocades(ctx, film, art.panels, phase);
    }

    world.rig.pos.set(...map.entry.pos);
    world.rig.yaw = map.entry.yaw;
    world.rig.pitch = map.entry.pitch;
    chapter.scene.dog.show(false);
    mountChapter(ctx, chapter);

    if (art) {
      // 地面和远景从第一帧就位。活动纸卡在掀帘时翻回各自的原始姿态。
      const cards = world.list.filter(c => !c.o.actor && !c.host && !c.id.startsWith('ridge') && c.id !== 'C02');
      const poses = cards.map(card => ({ card, upright: card.rise }));
      const setRise = k => {
        for (const { card, upright } of poses) card.rise = upright * (.64 + .36 * k);
      };
      setRise(0);
      await playDoorway(ctx, film, art.doorway, phase, () => {
        ctx.sfx.paper(.13, 0);
        return clock.tween(.30, setRise, ease.out);
      });
    }
  } finally {
    film.remove();
    state.holdView = holdView;
  }
  await showChapterPlate(ctx, map.plate, { hold: ctx.config.skip ? .3 : 1.25 });
}
