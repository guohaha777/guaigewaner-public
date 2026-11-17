// 第一章 · 老屋 的流程（PRD 故事一｜老屋：看见）。从上往下读就是玩家经历的顺序：
//
//   从序章穿过晾着的布拐进来（或者直接从这一章开始：开屏织锦 → 纸卡立起来）
//   → 小狗先跑进院子，停在楼梯旁边的地面上等你
//   → 举相机对着箱子：平常对焦框在箱子上晃，锁不住；放到最大才"滴"一声锁定 → 拍下（剧情照片）
//   → 屏幕留在那一年：定格、显影；红姐（镜头外）的话一句句出
//   → 对焦框自己慢慢飘向门边的锄头，锁定，锄头出声（线头，第一次教）
//   → 放下相机：那块旧布已经挂在门口，亮回了颜色；小狗走到布下面蹭一蹭，坐下 → "壹｜老屋 · 完"，自由走动
//
// 内容（当年的照片、录音、红姐的话）在 content.js，摆放在 layout.js。
import { THREE } from '../../render/gl.js';
import { lerp, ease } from '../../core/math.js';
import { fold, unfold } from '../../world/unfold.js';
import { PastScreen } from '../../features/past-screen.js';
import { capture, regionAround } from '../../features/photo.js';
import { STATIONS, PAINTING } from './layout.js';
import { PAST, LINES, THREAD } from './content.js';

const LOCK_ZOOM = 3.7;          // 变焦拉到这么大（最大 4.2），箱子才对得上焦

export async function runChapter1(ctx, S, { entered = false } = {}) {
  const { world, hud, clock, sfx, platform, state: G, config: cfg } = ctx;
  const rig = world.rig, cam = hud.camera, tips = hud.tips, dog = S.dog;
  const ui = () => ctx.vp.ui, H = () => ctx.vp.H;
  const step = (pan) => sfx.patter(pan);
  const card = (id) => world.cards[id];
  const centerOf = (c, fy = 0.5) => new THREE.Vector3(c.group.position.x, c.group.position.y + (c.h + c.sink) * fy, c.group.position.z);
  const chest = card('chest'), hoe = card('hoe'), cloth = card('cloth_color');      // cloth_color：只有 CLOTH.regainColor 打开时才有（原色版，叠在落灰那张上面）
  const past = new PastScreen(hud);
  const sceneUpdate = S.update;
  S.update = (dt, t, c) => { sceneUpdate(dt, t, c); past.update(dt); };

  // ---------- 对位模式：机位和视野与场景原图一致 ----------
  if (cfg.ref) {
    for (const c of world.list) c.rise = 1;
    rig.pos.set(0, PAINTING.eye, 0); rig.yaw = 0; rig.pitch = -PAINTING.pitchDown * Math.PI / 180;
    rig.limit = { yaw: 0.9, up: 0.4, down: 0.4, soft: 0.1 };
    G.mode = 'walk'; hud.loading.hide(); hud.loading.hidden = true;
    return;
  }

  // ---------- 直接从这一章开始：开屏织锦，轻点后纸卡立起来（从序章拐过来时，这一步已经在布后面做完了）----------
  const st0 = STATIONS[0];
  if (!entered) {
    fold(world);
    rig.pos.set(0, 3.6, 4.6); rig.pitch = -0.36;
    if (cfg.skip) G.startTap = true;
    await clock.until(() => G.startTap);
    G.mode = 'intro';
    const lie = hud.loading.reveal();
    sfx.ambience();
    const rising = unfold(ctx, world, { fast: cfg.skip > 0 });
    clock.tween(2.4, (k) => { rig.pos.set(0, lerp(3.6, st0.pos[1], k), lerp(4.6, st0.pos[2], k)); rig.pitch = lerp(-0.36, st0.pitch, k); }, ease.inOut);
    await rising; await lie;
    clock.tween(0.7, (k) => { cam.handsShow = k; }, ease.back);
  }

  // ---------- 小狗先进院子：跑到楼梯旁边的地面上，回头看你一眼，蹲下等你 ----------
  Object.assign(G, { mode: 'walk', cut: false, canCamera: true, dogBusy: true });
  dog.at(S.path.run[0]); dog.show(true); dog.setShadow(true);
  const dogIn = (async () => {
    await dog.run(S.path.run, { speed: cfg.skip ? 30 : 4.6 }, { clock, onStep: step });
    await dog.playOnce('lookback', { flip: -1, clip: 'lookback' });          // 回头看你一眼
    dog.play('sit', { clip: 'sit', loop: true, flip: 1 });                    // 蹲下
    G.dogBusy = false;
  })();
  ctx.onTapCard = (c) => { sfx.paper(0.14); if (c.id === 'dog' && !G.dogBusy) dog.react(); };

  // 点一下往前走：院子当中 → 楼梯脚下
  G.next = 1;
  ctx.onArrive = (i) => { if (!G.free) G.next = i === 1 ? 2 : i === 2 ? null : G.next; };      // 走到哪一站，下一下点哪就往前一站
  clock.wait(4.5).then(() => { if (G.station === 0 && !G.moving && G.mode === 'walk') tips.show(platform.hasTouch ? '点一下，走近些' : '点一下，走近些 · 方向键也能走', ui().cx, H() * 0.5, 4); });
  await dogIn;

  // ---------- 门里的木箱：对焦框平常锁不住，放到最大才锁 ----------
  const chestIn = () => { const p = world.toScreen(centerOf(chest)); return p.front && cam.inFrame(p, 10); };
  S.focusTargets = () => (cam.camT > 0.9 && !G.shotChest ? [{ p: world.toScreen(centerOf(chest)), kind: cam.zoomCur >= LOCK_ZOOM ? 'lock' : 'hunt', rx: 0.16, ry: 0.16 }] : []);
  let wide = null, wideRegion = null;                                          // 拍下箱子的同时存一张广一点的：包住箱子和门边的锄头，定格以后缩小、挪着看，锄头才在画面里
  ctx.onShutter = () => {
    if (!G.shotChest && cam.focus.locked && cam.zoomCur >= LOCK_ZOOM && chestIn()) {
      G.shotChest = true;
      const pts = [world.toScreen(centerOf(chest)), world.toScreen(centerOf(hoe, 0)), world.toScreen(centerOf(hoe, 1))];
      wideRegion = regionAround(cam, pts, 0.25);
      wide = capture(ctx, { region: wideRegion, long: 2400 });
      return { story: 'old_cloth' };
    }
    return {};
  };
  // 提示：先指一下箱子；举着相机、箱子在框里却一直锁不上，再告诉怎么放大
  if (G.mode === 'walk') tips.show('门里有只木箱 · 举起相机看看', ui().cx, H() * 0.64, 4.5);      // 在地面那一截，不压房子和箱子
  (async () => {
    let hunting = 0, said = -99;
    while (!G.shotChest) {
      await clock.wait(0.25);
      hunting = G.mode === 'cam' && chestIn() && cam.zoomCur < LOCK_ZOOM ? hunting + 0.25 : 0;
      if (hunting > 2.5 && clock.t - said > 12) {
        said = clock.t;
        tips.show(platform.hasTouch ? '太远了，看不清 · 两根手指拉开放大' : '太远了，看不清 · 滚轮放大', ui().cx, cam.rect.y + cam.rect.h - 28, 3.5);
      }
    }
  })();
  await clock.until(() => G.shotChest);

  // ---------- 屏幕留在那一年：定格、显影，红姐的话一句句出 ----------
  G.holdView = true; tips.clearAll(); S.focusTargets = null;
  await clock.until(() => !G.shooting);                                        // 拍下的那张飞进缩略图
  await past.show(wide, { region: wideRegion, image: PAST.image ? world.tex[PAST.image].image : null, note: PAST.image ? '' : PAST.pendingNote });
  for (const l of LINES) await past.say(l.text, l.hold);

  // ---------- 线头：对焦框自己慢慢飘向门边的锄头，锁定，锄头出声 ----------
  const hoeScreen = () => world.toScreen(centerOf(hoe, 0.45));                  // 锄头在主画面里的位置（镜头定格，不会变）
  const hoeP = hoeScreen();
  cam.setZoom(1);                                                              // 先把画面放到最宽，再把视线慢慢移到箱子和锄头中间，门边进到画面里
  const mid = { x: (cam.region.x + cam.region.w / 2 + hoeP.x) / 2, y: (cam.region.y + cam.region.h / 2 + hoeP.y) / 2 };
  await past.slideTo(mid, 1.8);
  S.focusTargets = () => [{ p: past.toLive(hoeP), kind: 'lock', rx: 0.06, ry: 0.08 }];
  const c0 = { x: cam.rect.x + cam.rect.w / 2, y: cam.rect.y + cam.rect.h / 2 };
  await clock.tween(2.4, (k) => { const q = cam.mapToFrame(past.toLive(hoeP)); cam.fp = { x: lerp(c0.x, q.x, k), y: lerp(c0.y, q.y, k) }; }, ease.inOut);
  await clock.until(() => cam.focus.locked);
  sfx.loom(0.6);
  await past.say(THREAD.sound, 3.6);

  // ---------- 放下相机，回到现在 ----------
  G.holdView = false;
  const askLower = () => tips.show(platform.hasTouch ? '往下一滑，放下相机' : '按 Esc 放下相机', ui().cx, cam.rect.y + cam.rect.h - 28, 600);
  const t1 = askLower();
  await clock.until(() => G.mode !== 'cam');
  tips.clear(t1); cam.fp = null; S.focusTargets = null;
  await past.hide();

  // 那块旧布已经挂在门口，亮回了原来的颜色；小狗走到布下面蹭一蹭，坐下
  sfx.paper(0.12);
  if (cloth) clock.tween(1.6, (k) => { cloth.mat.uniforms.opacity.value = k; if (cloth.core) cloth.core.material.uniforms.opacity.value = k; }, ease.inOut);
  G.dogBusy = true;
  await dog.run([dog.position.clone(), S.path.cloth], { speed: 1.1, anim: 'walk' }, { clock, onStep: step });
  await dog.playOnce('nuzzle', { flip: -1, fps: 9 });
  dog.play('sit', { clip: 'sit', loop: true, flip: -1 });
  G.dogBusy = false;
  tips.show(THREAD.after, ui().cx, H() * 0.5, 4.2);
  await clock.wait(4.4);
  tips.show('壹｜老屋 · 完', ui().cx, H() * 0.12, 1e6, { size: 19, spacing: 8 });
  G.next = null; G.free = true;
}
