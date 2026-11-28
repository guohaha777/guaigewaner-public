// 竹竿上的红锦是《田边》的出口。等玩家点布时，走动、逗狗、拍照照常。
import { HINTS, THREAD } from './content.js';
import { enterDoorway, loadDoorwayArt } from '../chapter3/enter.js';

export async function leaveField(ctx, scene) {
  const art = loadDoorwayArt(ctx.platform).catch(error => {
    console.warn('门帘素材加载失败，将直接进入门口', error);
    return null;
  });
  await waitForCloth(ctx, scene);
  return { via: async (ctx, chapter) => enterDoorway(ctx, chapter, await art) };
}

export async function waitForCloth(ctx, scene) {
  const { world, hud, clock, state } = ctx;
  const cloth = scene.rack.colour, anchor = cloth.group.position.clone();
  anchor.y += cloth.sink + cloth.h / 2;
  const hint = hud.tips.show(HINTS.door, 0, 0, 1e6);
  hint.sp.s = 0;
  const showAfter = clock.t + (ctx.config.skip ? 0.1 : THREAD.hold);
  let chosen = false;
  ctx.onTapGround = (x, y) => {
    if (!world.pick(x, y, [cloth.id])) return false;
    chosen = true;
    Object.assign(state, { mode: 'cut', cut: true, free: false, canCamera: false });
    return true;
  };
  await clock.until(() => {
    const p = world.toScreen(anchor), { W, H, ui } = ctx.vp;
    const visible = clock.t >= showAfter && state.mode === 'walk' && !hud.album.blocking
      && p.front && p.x >= 0 && p.x <= W && p.y >= 0 && p.y <= H;
    Object.assign(hint.sp, { x: ui.cx, y: H * 0.12 + 32, s: visible ? Math.min(1, (ui.w - 24) / hint.sp.w) : 0 });
    return chosen;
  });
  ctx.onTapGround = null;
  hud.tips.clearAll(true);
  hud.camera.lcdHint = 0;
  scene.focusTargets = null;
  hud.camera.targets = [];
}
