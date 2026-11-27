// 章节：一张地图从"素材"到"正在玩"的几步，以及换章。
//
//   loadChapter(ctx, map)   载素材 → 建它自己的世界（World + 参考相机）→ map.build 摆好。这时还没显示
//   prewarm(ctx, ch)        把贴图一帧几张地先传到显卡，换过去的那一刻不卡
//   mountChapter(ctx, ch)   换上：空气、界面、相册夹的剧情位置、输入的钩子都指向这一章；上一章的世界放掉
//
// 一章接一章的顺序在 maps/index.js 的 SEQUENCE；两章之间怎么过去（穿过晾着的布）在 features/turn-corner.js。
import { World } from '../world/world.js';
import { Painting } from '../world/painting.js';
import { SHARED } from '../render/gl.js';
import { applyAtmosphere } from '../render/atmosphere.js';
import { chapterEntries } from '../maps/index.js';

// 界面一直在用的贴图：换章时不放（手和相机）
const UI_TEXTURES = ['hands'];

export async function loadChapter(ctx, map, onProgress) {
  const { assets, manifest } = await ctx.store.load(map.assets, onProgress);
  const world = new World(assets, manifest, new Painting(map.painting), map.sky);
  if (ctx.vp) world.setViewport(ctx.vp);
  if (map.look) world.rig.limit = { ...world.rig.limit, ...map.look };
  const scene = map.build(world, manifest);
  return { map, world, scene, names: Object.keys(assets) };
}

// 一帧传几张贴图、编译一遍着色器。换章前在后台做，玩家看不出来
export async function prewarm(ctx, ch, perFrame = 2) {
  const { renderer, clock } = ctx, list = Object.values(ch.world.tex);
  for (let i = 0; i < list.length; i++) {
    renderer.initTexture(list[i]);
    if (i % perFrame === perFrame - 1) await clock.wait(0);
  }
  renderer.compile(ch.world.scene, ch.world.camera);
}

export function refreshChapterMenu(ctx) {
  ctx.hud.chapterMenu.setChapters(chapterEntries(ctx.progress), ctx.map.id, (id) => ctx.platform.goto({ map: id, skip: null }));
}

export function mountChapter(ctx, ch) {
  const { hud, state: G, renderer, gallery } = ctx, old = ctx.chapter;
  ctx.chapter = ch; ctx.map = ch.map; ctx.world = ch.world; ctx.scene = ch.scene;
  refreshChapterMenu(ctx);
  if (ctx.vp) ch.world.setViewport(ctx.vp);
  applyAtmosphere(ch.map.atmos || {});
  renderer.setClearColor(SHARED.fogCol.value, 1);              // 任何没画到的地方都是雾的颜色，绝不露黑底
  hud.setWorld(ch.world, ch.world.manifest, { gallery, collection: ctx.collection });
  gallery.addSlots(ch.map.story || []);
  // 上一章挂的钩子和站位不带过来
  ctx.onShutter = ctx.onTapCard = ctx.onArrive = ctx.onTapGround = null;
  Object.assign(G, { station: 0, next: null, free: false, moving: false });
  if (old) {
    old.world.dispose(UI_TEXTURES);
    ctx.store.release([...ch.names, ...UI_TEXTURES]);
  }
}
