// 应用：把平台、渲染器、加载页、世界、界面、输入和流程接在一起，并跑主循环；一章玩完，接着下一章。
// 这里不认识任何一张具体的地图——地图是 maps/ 里的一份定义（见 maps/index.js），章节怎么载、怎么换在 chapters.js。
import { platform } from '../platform/index.js';
import { THREE } from '../render/gl.js';
import { Hud } from '../ui/hud.js';
import { Sfx } from '../audio/sfx.js';
import { Clock } from '../core/clock.js';
import { config } from './config.js';
import { AssetStore } from './assets.js';
import { loadChapter, mountChapter } from './chapters.js';
import { computeViewport } from './viewport.js';
import { createState } from './state.js';
import { Input } from './input.js';
import { getMap, nextMapId, SEQUENCE } from '../maps/index.js';
import { Progress } from '../features/progress.js';
import { turnCorner } from '../features/turn-corner.js';
import { updateMove } from '../features/move.js';
import { Gallery } from '../features/gallery.js';
import { Collection } from '../features/collection.js';
import { MemoryStorage } from '../features/photo-storage.js';
import { MEMORY_OBJECTS, COLLECTION_OPEN } from '../content/memory-objects.js';

export async function boot(wantMap = null) {
  const clock = new Clock(), sfx = new Sfx(), state = createState();
  const progress = new Progress(platform.storage);
  if (platform.query('reset')) progress.clear();
  const mapId = wantMap || progress.startMap(SEQUENCE);          // 没指定就去第一个没玩完的章：序章玩完了，刷新直接进第一章
  const map = getMap(mapId);
  const sensor = { gx: 0, gy: 0 };
  let last = 0;

  const renderer = new THREE.WebGLRenderer({ canvas: platform.canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.autoClear = false; renderer.setClearColor(0x1d141f, 1);

  await platform.loadFont('Noto Serif SC Embedded', './assets/fonts/NotoSerifSC-subset.woff2');      // 内嵌宋体，要在任何文字画出来之前加载好
  const hud = new Hud({ clock, sfx });
  hud.chapterMenu.setChapters(SEQUENCE.map((id) => ({ id, title: getMap(id).title })), mapId, (id) => platform.goto({ map: id, skip: null }));      // 左上角"章节"：点哪章就从哪章重新开始
  hud.loading.setLoadMin(config.loadMin);
  hud.loading.setPlate(map.plate || {});                                  // 开屏的章名牌：从哪一章开始，就写哪一章
  const gallery = new Gallery([], new MemoryStorage());                  // 相册夹：留念 + 剧情照片（剧情的位置每进一章接上那一章的，见 chapters.js）
  const collection = new Collection(MEMORY_OBJECTS, COLLECTION_OPEN);   // 记忆里的物件（v2 开放）
  const ctx = { platform, config, clock, sfx, hud, renderer, state, map, gallery, collection, progress, store: new AssetStore(), chapter: null, world: null, scene: null };
  const input = new Input(ctx);
  ctx.input = input;

  // ---- 尺寸：画布铺满窗口，取景和界面各按自己的规则适配 ----
  const resize = () => {
    const s = platform.size, vp = computeViewport(s.w, s.h, platform.safeInsets());
    ctx.vp = vp;
    renderer.setPixelRatio(s.dpr); renderer.setSize(vp.W, vp.H, false);
    if (ctx.world) ctx.world.setViewport(vp);
    hud.resize(vp, s.dpr);
  };
  resize(); platform.on('resize', resize);
  platform.on('tilt', (gx, gy) => { sensor.gx = gx; sensor.gy = gy; });
  platform.on('shake', () => { sfx.paper(0.2); });

  // ---- 主循环：先跑起来，加载页要动 ----
  const frame = () => {
    platform.raf(frame);
    const now = platform.now(), dt = Math.min(0.05, now - last); last = now;
    clock.update(dt);
    const t = clock.t, tilt = input.tilt(sensor), { world, vp } = ctx;
    if (world) {
      input.update(dt);                                                    // 键盘、摇杆：转头、变焦、走动
      updateMove(ctx, dt, input.moveVec());
      if (ctx.scene.update) ctx.scene.update(dt, t, ctx);
      world.update(dt, t, tilt);
      if (ctx.afterUpdate) ctx.afterUpdate(world);                         // 钩子：布局编辑器（tools/layout-editor.html）嵌着游戏用，接管相机；游戏本身不设
    }
    hud.update(dt, t, tilt);

    renderer.setScissorTest(false); renderer.setViewport(0, 0, vp.W, vp.H);
    renderer.clear();
    const cam = hud.camera;
    if (cam) cam.focusFX(false);                                          // 眼睛看：不虚化
    if (world) renderer.render(world.scene, world.camera);
    if (world && cam && cam.vfVisible) {
      // 相机屏幕里的画面：同一个世界再画一遍，只是换成"相机看得见的那一层"
      const rc = cam.rect, rg = cam.region, pad = cam.camT < 0.02 ? 2 : 0, kx = rg.w / rc.w, ky = rg.h / rc.h;
      const x = Math.floor(rc.x - pad), y = Math.floor(rc.y - pad), w = Math.ceil(rc.w + pad * 2), h = Math.ceil(rc.h + pad * 2);
      const lens = world.frameCamera({ x: rg.x - pad * kx, y: rg.y - pad * ky, w: w * kx, h: h * ky });
      renderer.setScissorTest(true); renderer.setScissor(x, vp.H - y - h, w, h); renderer.setViewport(x, vp.H - y - h, w, h);
      cam.focusFX(true);                                                  // 相机屏幕：对焦以外的东西按远近变虚
      renderer.render(world.scene, lens);
      cam.focusFX(false);
    }
    renderer.setScissorTest(false); renderer.setViewport(0, 0, vp.W, vp.H);
    renderer.render(hud.layer.scene, hud.layer.cam);
  };
  last = platform.now(); platform.raf(frame);

  // ---- 加载：图片一张张进来，织机上的纬线一行行织 ----
  mountChapter(ctx, await loadChapter(ctx, map, (p) => hud.loading.setProgress(p * 0.92)));
  await gallery.restore();                                           // 把存过的照片取回来（现在是内存，是空的；接了后端就是用户以前拍的）
  hud.loading.setProgress(1);
  state.mode = 'title';
  globalThis.__game = ctx;   // 调试用：在控制台里直接看和改

  // ---- 一章接一章：这一章在玩的时候，下一章的素材就在后台载着 ----
  let id = mapId, entered = false;
  for (;;) {
    const cur = getMap(id), nextId = nextMapId(id);
    const next = nextId ? loadChapter(ctx, getMap(nextId)) : null;
    if (next) next.catch((e) => console.error('下一章没载上', e));
    await cur.run(ctx, ctx.scene, { entered });
    progress.markDone(id);                                      // 这一章玩完了：下次打开直接去下一章
    if (!next) break;
    await turnCorner(ctx, next);
    id = nextId; entered = true;
  }
}
