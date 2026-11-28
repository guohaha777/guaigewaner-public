// 第三章《走出去》的现在时场景。游客、红姐在玩家拍开回忆后才出现。
import { ATMOS, courtyardBreeze } from './atmosphere.js';
import { Dog } from '../../world/dog.js';
import { WalkMap } from '../../world/walkmap.js';
import { fold, unfold } from '../../world/unfold.js';
import { PAINTING, ENTRY, STATIONS, ROAD, buildYard } from './layout.js';

function build(world, manifest) {
  buildYard(world, manifest);
  const breeze = courtyardBreeze(world);
  const dog = new Dog(world, manifest);
  dog.m *= 0.85;
  dog.at(world.painting.groundPoint(1108, 1292));
  dog.play('sit');
  return {
    dog, walk: new WalkMap(ROAD), tapIds: ['dog'],
    update(dt, t, { vp }) {
      dog.update(dt);
      breeze(t);
      if (this.notice) {
        this.notice.sp.x = vp.W / 2;
        this.notice.sp.y = vp.H / 2;
      }
    },
  };
}

async function run(ctx, scene, { entered }) {
  const { world, state, hud, clock, config } = ctx;
  const { dog } = scene;
  world.rig.pos.set(...ENTRY.pos);
  world.rig.pitch = ENTRY.pitch;
  if (config.ref) {
    hud.loading.hide();
  } else if (!entered) {
    fold(world);
    if (config.skip) state.startTap = true;
    await clock.until(() => state.startTap);
    state.mode = 'intro';
    await Promise.all([hud.loading.reveal(), unfold(ctx, world, { fast: config.skip > 0 })]);
  }
  dog.show(true);
  Object.assign(state, { mode: 'walk', free: true, canCamera: true });
  hud.camera.handsShow = 1;
  ctx.onTapCard = (card) => { if (card.id === 'dog') dog.react(); };
  if (!config.ref) {
    const { W, H } = ctx.vp;
    scene.notice = hud.tips.show('开发中，暂未开放试玩', W / 2, H / 2, 1e6);
  }
  if (!config.ref && config.talk) {
    hud.tips.show('（空凳那边传来人声，夹着几声快门）', ctx.vp.ui.cx, ctx.vp.H * 0.21, 4.6,
      { size: 13, spacing: 2, color: '#513b46', shadow: 'rgba(255,250,240,0.9)', weight: 600 });
  }
  return false; // 空院已开放，拍开回忆的剧情完成后才记录本章完章。
}

export const map = {
  id: 'chapter3', title: '叁 · 走出去',
  plate: { title: '走出去', chapter: 'CHAPTER 3' },
  assets: [
    { pack: 'chapter3' },
    { pack: 'paper', names: ['hands', 'dog_run', 'dog_sit', 'dog_nuzzle', 'mixed_bank', 'leaf_fg', 'banana'] },
    { pack: 'chapter1', names: ['hedge_wall', 'house_back', 'row_house', 'yard_tree', 'banyan', 'wall_grass'] },
    { pack: 'chapter2', names: ['yarn_basket'] },
  ],
  painting: PAINTING, sky: { tex: 'C00a', clouds: 'C00b', repeat: 4 },
  look: { yaw: 0.32, up: 0.30, down: 0.24 },
  atmos: ATMOS,
  entry: ENTRY, stations: STATIONS, build, run,
};
