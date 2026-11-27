// 第一章 · 老屋 的流程（V5 回忆解锁版｜老屋：看见）。从上往下读就是玩家经历的顺序：
//
//   0 进来      从序章穿过晾着的布拐进来（或者直接从这一章开始：开屏织锦 → 纸卡立起来）
//   1 小狗引路  它从你身后的巷子跑进院子，跑上楼梯，进门凑到墙角的木箱旁嗅一嗅，再往左跑到门框后面不见了
//   2 拍开回忆  举相机看门里：木箱一开始锁不住，把取景放大一下（多少都算）就"滴"地锁定 → 拍下。
//               没放大就拍到了箱子：这张相纸上写着"箱子里好像有什么。放大后拍照看看"
//   3 褪色      四周灰下来，只有老屋和屋里还有颜色
//   4 她走进来  相机放下来；彩色的她从你身边（拿相机的手的右边）走出来，拖着箱子穿过院子上楼，旅行箱放在门口，迈进门
//               ——镜头跟着她进屋（门里的暗盖满画面，再亮起来就在屋里）
//   5 屋里      屋里是落灰的现在，只有她和那只还没落灰的木箱有颜色：她掀开箱盖，看见布说了一句，再捏住布边、提过箱沿、举到窗前
//               ——停住，对焦框锁住她，等你拍（剧情照片）。
//               可以转头、举着相机转着取景：转到画面快要露出屋子图以外的地方就停住（index.js 的 room.limits）
//               拍下 → 她说话 → 颜色从她站的地方漫满屋里，她淡去，空了的箱子留在原地
//   6 小狗带路  它原来一直躲在木箱里：从箱口探出头，蹬着箱沿跃出来（8 帧图集），落地跑出门，镜头跟着它回到屋外：颜色从门口漫回整个村子，那块布挂在门口，门里的木箱开着；
//               它跑到巷口，锄头倒下，它回头看你一眼；榕树那边有人聊天，它朝那边跑去，化在榕树下的雾里。
//               镜头一直跟着它，最后停在雾里的榕树上 → "壹｜老屋 · 完"，自由走动
//
// 摆在哪在 layout.js（MEMORY 是屋外的她，ROOM 是屋里那一间，SENDOFF 是看小狗跑远的机位），说什么在 content.js；
// 通用的动作在 features/（褪色 greyout、纸卡演戏 stage、过场镜头 camera-moves）和 ui/veil.js（暗场）。
import { THREE, orderOf } from '../../render/gl.js';
import { lerp, ease, clamp } from '../../core/math.js';
import { fold, unfold } from '../../world/unfold.js';
import { lower } from '../../features/photo.js';
import { walkTo } from '../../features/walk.js';
import { Greyout } from '../../features/greyout.js';
import { fadeCard, swapCard, slideCard, tipOver } from '../../features/stage.js';
import { glide, follow } from '../../features/camera-moves.js';
import { Veil } from '../../ui/veil.js';
import { STATIONS, NEARER, MEMORY, HOUSE, DOOR, DOG, SENDOFF, END_TEXT } from './layout.js';
import { ZOOM_LOCK, HINTS, CHEST_LINE, LINES, THREAD } from './content.js';

const SNIFF = [0, 1, 5, 6, 7, 6, 5, 1];        // 小狗嗅的那几帧（dog_drink 图集，从 0 数）

export async function runChapter1(ctx, S, { entered = false } = {}) {
  const { world, hud, clock, sfx, platform, state: G, config: cfg } = ctx;
  const rig = world.rig, cam = hud.camera, tips = hud.tips, dog = S.dog, cast = S.cast, P = S.path, room = S.room;
  const fast = cfg.skip > 0;                                                   // 调试：过场一下子过完
  const sec = (s) => (fast ? Math.min(s, 0.15) : s);
  const step = (pan) => sfx.patter(pan);
  const hint = (h) => (typeof h === 'string' ? h : platform.hasTouch ? h.touch : h.key);
  // 提示出在哪：举着相机时贴着取景框的下沿，放下时在地面那一截（不压房子）
  const tip = (h, life = 4) => tips.show(hint(h), ctx.vp.ui.cx, G.mode === 'cam' ? cam.rect.y + cam.rect.h - 28 : ctx.vp.H * 0.64, life);
  const endingText = (text, offset, life, style) => {
    const item = tips.show(text, ctx.vp.ui.cx, ctx.vp.H * END_TEXT.titleY + offset, life, style);
    clock.until(() => {
      if (item.t >= item.life) return true;
      item.sp.x = ctx.vp.ui.cx;
      item.sp.y = ctx.vp.H * END_TEXT.titleY + offset;
      return false;
    });
  };
  // 一张卡上的一点（fy：从脚到头 0..1）在世界里、在屏幕上的位置；在不在取景框里
  const pointOf = (c, fy = 0.5, fx = 0.5) => new THREE.Vector3(c.group.position.x + (fx - 0.5) * c.w, c.group.position.y + c.sink + c.h * fy, c.group.position.z);   // fx：从左往右 0..1，不写就是中线
  const onScreen = (c, fy) => world.toScreen(pointOf(c, fy));
  const inFrame = (c, fy) => { const p = onScreen(c, fy); return p.front && cam.inFrame(p, 10); };

  // ---------- 对位模式（?ref=1）：站在开场的机位，卡全立着，什么都不演 ----------
  const st0 = STATIONS[0];
  if (cfg.ref) {
    for (const c of world.list) c.rise = 1;
    for (const c of S.gossipers) c.setVisible(true);                           // 对位、布局编辑器里要看得见
    rig.pos.set(...st0.pos); rig.yaw = st0.yaw; rig.pitch = st0.pitch;
    G.mode = 'walk'; hud.loading.hide(); hud.loading.hidden = true;
    return;
  }

  // ---------- 0 直接从这一章开始：开屏织锦，轻点后纸卡立起来（从序章拐过来时，这一步已经在布后面做完了）----------
  if (!entered) {
    const up = 3.6, back = st0.pos[2] + 4.6;                                   // 先在身后高处俯看，纸卡立起来的同时落到站位
    fold(world);
    rig.pos.set(st0.pos[0], up, back); rig.yaw = st0.yaw; rig.pitch = -0.36;
    if (cfg.skip) G.startTap = true;
    await clock.until(() => G.startTap);
    G.mode = 'intro';
    const lie = hud.loading.reveal();
    sfx.ambience();
    const rising = unfold(ctx, world, { fast });
    clock.tween(2.4, (k) => { rig.pos.set(st0.pos[0], lerp(up, st0.pos[1], k), lerp(back, st0.pos[2], k)); rig.pitch = lerp(-0.36, st0.pitch, k); }, ease.inOut);
    await rising; await lie;
    clock.tween(0.7, (k) => { cam.handsShow = k; }, ease.back);
  }

  // ---------- 1 小狗引路：跑进院子，在楼梯脚回头看你一眼，上楼，进门在木箱旁嗅一嗅，往左跑到门框后面不见了 ----------
  Object.assign(G, { mode: 'walk', cut: false, canCamera: true, dogBusy: true });
  ctx.onTapCard = (c) => { sfx.paper(0.14); if (c.id === 'dog' && !G.dogBusy) dog.react(); };
  const stairFoot = P.enter[P.enter.length - 1];
  dog.at(P.enter[0]); dog.setOpacity(1); dog.show(true); dog.setShadow(true);
  const dogLeads = (async () => {
    await dog.run(P.enter, { speed: fast ? 30 : 4.8 }, { clock, onStep: step });
    if (!fast) await dog.playOnce('lookback', { flip: -1, clip: 'lookback' });
    dog.setShadow(false);                                                      // 上了楼梯，影子不再落在院子的地上
    await dog.run([stairFoot, P.climb], { speed: fast ? 30 : 2.6 }, { clock, onStep: step });
    dog.setIndoors('house_old');                                               // 进了门：先凑到墙角的木箱旁，低头嗅一嗅（告诉你该看哪）
    await dog.run([P.climb, P.inside, P.sniff], { speed: fast ? 30 : 2.2 }, { clock, onStep: step });
    if (!fast) {
      dog.play('drink', { frames: SNIFF, fps: 5, loop: true, flip: -1 });      // 喝水那套里不伸舌头的几帧：低着头一点一点地嗅
      await clock.wait(DOG.sniffFor);
    }
    await dog.run([P.sniff, P.hide], { speed: fast ? 30 : 2.6 }, { clock, onStep: step });      // 再往左跑，从箱子跟前跑过，跑到门框后面看不见了
    dog.show(false);
  })();

  // 点一下往前走：院子当中 → 楼梯前
  G.next = 1;
  ctx.onArrive = (i) => { if (!G.free && !G.shotChest) G.next = i === 1 ? 2 : i === 2 ? null : G.next; };
  await dogLeads;
  // 两条提示一前一后，不同时出：先说它去哪了；过一会儿你还站在原地，再说可以走近
  if (G.mode === 'walk') tip(HINTS.door, 4);
  clock.wait(6).then(() => { if (G.station === 0 && !G.moving && G.mode === 'walk' && !G.shotChest) tip(HINTS.closer); });

  // ---------- 2 拍开回忆：木箱平常只是灰扑扑的一团，对焦框晃来晃去锁不住；把取景放大一下就锁得上 ----------
  const chest = S.chest;
  let zoomed = false;                                                          // 放大过一次就算数（多少都算，之后缩回去也算）
  const sawZoom = () => { if (cam.zoom >= ZOOM_LOCK) zoomed = true; return zoomed; };      // 看的是你要的倍数（cam.zoom），不等镜头慢慢推到位
  S.focusTargets = () => (cam.camT < 0.9 ? [] : [{ p: onScreen(chest), kind: sawZoom() ? 'lock' : 'hunt', rx: 0.3, ry: 0.3 }]);
  // 箱子在取景框里按下快门：放大过 → 拍开回忆，记入剧情；没放大 → 相纸上写着差哪一步
  ctx.onShutter = () => {
    if (!inFrame(chest)) return {};
    if (sawZoom()) { G.shotChest = true; return { story: 'old_chest' }; }
    return { note: HINTS.peek };
  };
  cam.lcdHint = 1;
  // 对着箱子晃了一会儿还没放大：提醒一次，隔一阵再提醒
  (async () => {
    for (let hunting = 0; !G.shotChest; await clock.wait(0.25)) {
      hunting = G.mode === 'cam' && cam.focus.kind === 'hunt' ? hunting + 0.25 : 0;
      if (hunting >= 2.5) { tip(HINTS.zoom, 3.2); hunting = -6; }
    }
  })();
  await clock.until(() => G.shotChest);
  cam.lcdHint = 0;

  // ---------- 3 褪色：四周都灰了，只有老屋和屋里的东西还有颜色 ----------
  tips.clearAll(); S.focusTargets = null; ctx.onShutter = null; G.next = null;
  await clock.until(() => !G.shooting);                                        // 等拍下的那张飞进缩略图
  const grey = new Greyout(world);
  grey.keep([S.house, ...world.list.filter((c) => c.host === S.house), ...MEMORY.keep.map((id) => world.cards[id])]);
  // 从这里起你只是看着：相机自己放下来（灰下来的同时），她才是从你手边走出去的
  G.cut = true; G.canCamera = false;
  await clock.until(() => !G.moving);                                          // 你正在走的那一步先走完
  const lowered = G.mode === 'cam' ? lower(ctx) : null;
  await grey.fade(clock, sec(1.8));
  await lowered; G.mode = 'cut';

  // ---------- 4 她走进来：从你身边（手的右边）走出来，拖着箱子穿过院子上楼，旅行箱放在门口，迈进门——镜头跟着她进屋 ----------
  const W = MEMORY.walk, B = MEMORY.beside, her = cast.walk;
  // 起点按你现在站的位置和朝向算：正前方 B.ahead 米、偏右 B.right 米（画面右下角，手的右边）
  const face = rig.yaw + rig.lookYaw;
  const from = [rig.pos.x - Math.sin(face) * B.ahead + Math.cos(face) * B.right, 0, rig.pos.z - Math.cos(face) * B.ahead - Math.sin(face) * B.right];
  const far = Math.hypot(W.foot[0] - from[0], W.foot[2] - from[2]);
  let walking = true;
  clock.until(() => { her.mesh.renderOrder = orderOf(her.group.position.z) + 2; return !walking; });      // 她从近处走到远处：和院子里东西的前后遮挡跟着她走
  her.place(...from);
  fadeCard(clock, her, 1, sec(0.5));
  await slideCard(clock, her, from, W.foot, sec(far / B.speed), { steps: Math.max(2, Math.round(far / B.stride)) });
  await slideCard(clock, her, W.foot, W.top, sec(1.9), { steps: 6 });          // 贴着楼梯往上：一级一颠
  walking = false;
  fadeCard(clock, cast.suitcase, 1, sec(0.4));                                 // 旅行箱留在门槛边
  // 跟进去：镜头走到楼梯前，门里的暗盖满画面
  tips.clearAll();
  const veil = new Veil(hud.layer), yard = { limit: rig.limit, walk: S.walk };
  fadeCard(clock, her, 0, sec(0.7));                                           // 她迈进门里的暗处
  await Promise.all([glide(clock, rig, { ...MEMORY.follow, dur: sec(1.5) }), clock.wait(sec(0.45)).then(() => veil.close(clock, sec(1.0)))]);
  // 暗里把镜头换到屋里：只能转头和挪一小步；门口光里的灰关掉，屋里的灰打开
  const here = room.view(ctx.vp);
  rig.pos.set(...here.pos); rig.yaw = here.yaw; rig.pitch = here.pitch; rig.lookYaw = rig.lookPitch = rig.bob = rig.sway = 0;
  S.walk = here.walk;
  // 屋里能转多远每帧都重算：放下相机按整个屏幕、举起相机按取景框（放大了框里看到的更少，就能转得更远）。
  // 放下相机、缩小取景以后范围变小了，镜头自己慢慢转回范围里
  let inRoom = true, lookT = clock.t;
  rig.limit = room.limits(rig, ctx.vp, cam);
  clock.until(() => {
    if (!inRoom) return true;
    const dt = Math.min(0.05, clock.t - lookT), k = 1 - Math.exp(-dt * 9); lookT = clock.t;
    if (G.cut) return false;                                                   // 过场里镜头归流程管
    const L = (rig.limit = room.limits(rig, ctx.vp, cam)), yaw = rig.yaw + rig.lookYaw, pitch = rig.pitch + rig.lookPitch;
    rig.lookYaw += (clamp(yaw, L.yawMin, L.yaw) - yaw) * k; rig.lookPitch += (clamp(pitch, -L.down, L.up) - pitch) * k;
    return false;
  });
  S.yardDust.visible = false; room.dust.visible = true;
  dog.show(false); dog.setIndoors(null); dog.setShadow(false);
  cam.setZoom(1.3);
  room.cast.her_open.setVisible(true);                                        // 同一张画布上的双手和闭箱，转头也保持接触
  await veil.open(clock, sec(1.1));

  // ---------- 5 屋里：落灰的现在，只有她和她的木箱有颜色。掀开箱盖，捏住布边，提过箱沿，举到窗前 ----------
  Object.assign(G, { cut: false, mode: 'walk', canCamera: true });
  const mem = room.cast, T = room.take;
  await clock.wait(sec(T.lid[0]));
  sfx.paper(0.1, -0.2);
  mem.her_open.setVisible(false); mem.her_lid.setVisible(true);               // 手指扣住前沿，随盖抬起
  const next = async (a, b, wait) => { await clock.wait(sec(wait)); a.setVisible(false); b.setVisible(true); };
  await next(mem.her_lid, mem.her_grasp, T.lid[1]);                            // 掀开后捏住布边
  const dlg = hud.dialogue;
  if (cfg.talk && !fast) {
    dlg.skipping = false;
    dlg.open(pointOf(mem.her_grasp, T.head[1], T.head[0]));
    await dlg.say(CHEST_LINE, { auto: 1.1 });
    dlg.close();
    dlg.skipping = false;
  }
  await next(mem.her_grasp, mem.her_draw, T.pace[0]);                          // 布越过箱沿，纹样展开
  await next(mem.her_draw, mem.her_raise, T.pace[1]);                          // 举到窗前，等你拍

  // 等你拍：对焦框锁住她举着的那块布
  const lift = mem.her_raise, AIM = T.aim;
  S.focusTargets = () => (cam.camT > 0.9 && !G.shotMemory ? [{ p: onScreen(lift, AIM), kind: 'lock', rx: 0.3, ry: 0.3 }] : []);
  ctx.onShutter = () => {
    if (G.shotMemory || !inFrame(lift, AIM)) return {};
    G.shotMemory = true;
    return { story: 'old_cloth' };                                             // 这一张进"剧情"：是你自己的构图
  };
  cam.lcdHint = 1;
  clock.wait(3.5).then(() => { if (!G.shotMemory) tip(HINTS.memory, 5); });
  await clock.until(() => G.shotMemory);
  cam.lcdHint = 0;

  // 拍完举布，红姐接着说。
  tips.clearAll(); S.focusTargets = null; ctx.onShutter = null;
  await clock.until(() => !G.shooting);
  G.cut = true; G.canCamera = false;
  if (G.mode === 'cam') await lower(ctx);
  G.mode = 'cut';
  let who = lift;                                                              // 现在是哪一张姿势在场
  // 第 4 张画布上连着箱子：她换姿势、淡去之前，先把单独的那只箱子垫在画布后面（一模一样的位置），画布淡了箱子还在
  const keepBox = () => { room.box.setOpacity(1); room.box.setVisible(true); };
  if (cfg.talk) {
    const head = pointOf(who, T.head[1], T.head[0]);
    dlg.skipping = false; dlg.open(head);
    for (const l of LINES) {
      if (dlg.skipping) break;
      if (l.pause) await clock.wait(l.pause);
      if (l.pose) { keepBox(); await swapCard(clock, who, mem[l.pose], 0.4); who = mem[l.pose]; head.copy(pointOf(who, 1)); }
      await dlg.say(l.text);
    }
    dlg.close(); dlg.skipping = false;
  } else await clock.wait(0.8);

  // 颜色从她站的地方漫满屋里（屋外还灰着）；她淡去，空了的箱子留在原地
  const stood = pointOf(who, 0, who === lift ? T.head[0] : 0.5);
  const warm = grey.spread(clock, stood.x, stood.z, 12, sec(2.6));
  keepBox();
  fadeCard(clock, who, 0, sec(1.6));
  await warm;
  await clock.wait(sec(0.4));

  // ---------- 6 小狗原来一直躲在木箱里：这时从箱口探出头，蹬着箱沿跃出来，贴着你身边跑出门；镜头跟着它回到屋外 ----------
  G.dogBusy = true;
  const run = (pts, speed) => dog.run(pts, { speed: fast ? 30 : speed }, { clock, onStep: step });
  const span = room.limits(rig, ctx.vp, null), J = room.jump;                  // 放下相机时能转到哪；它跃出来的那套图集
  const midX = (J.at.x + J.land.x) / 2;                                        // 镜头对着木箱和它落地处的当中：探头、跃出、落地都在画面里
  await glide(clock, rig, { yaw: clamp(Math.atan2(rig.pos.x - midX, rig.pos.z - J.at.z), span.yawMin, span.yaw), pitch: here.pitch, dur: sec(0.8) });
  // 图集每一帧里都画着箱子（和原地那只一模一样）：换上图集，箱口就探出个头；一帧一帧放完，它已经落地、朝右小跑
  room.box.setVisible(false); J.card.setFrame(0); J.card.setOpacity(1); J.card.setVisible(true);
  sfx.paper(0.08, -0.3);
  await clock.wait(sec(J.peek));
  for (let i = 0; i < J.dur.length; i++) {
    J.card.setFrame(i);
    if (i === J.dur.length - 2) step(-0.2);                                    // 落地的那一下
    await clock.wait(sec(J.dur[i]));
  }
  // 换回原地的箱子和平常的它：从图集最后一帧它在的地方接着跑
  J.card.setVisible(false); room.box.setVisible(true);
  dog.fixedOrder = null; dog.play('run', { loop: true, flip: 1 });
  dog.at(J.land); dog.setOpacity(1); dog.show(true);
  let eye = follow(clock, rig, () => dog.position, { min: span.yawMin, max: span.yaw, lag: 0.4 });
  const leaves = run([J.land, ...J.out], 3.2);                                 // 朝你跑过来，从你右边出门
  await clock.wait(sec(0.8));
  await Promise.all([leaves, veil.close(clock, sec(0.55))]);
  eye.stop();
  // 暗里回到屋外：站在巷子边（开场的位置），看着门口。屋外还灰着，颜色从门口漫开
  rig.pos.set(...SENDOFF.pos); rig.yaw = SENDOFF.yaw; rig.pitch = SENDOFF.pitch; rig.lookYaw = rig.lookPitch = rig.bob = rig.sway = 0;
  inRoom = false; rig.limit = yard.limit; S.walk = yard.walk; G.station = 0;
  S.chest.setVisible(false); cast.chestAfter.setVisible(true);                 // 门里那只木箱：现在是开着的、空了
  S.yardDust.visible = true; room.dust.visible = false;
  dog.at(P.inside); dog.setIndoors('house_old');                               // 它正从门里出来
  const door = [(DOOR.rect[0] + DOOR.rect[2]) / 2, HOUSE.z];
  grey.spread(clock, door[0], door[1], 0, 0);                                  // 屋外从头漫起（屋里那一片已经看不到了）
  // 暗场打开前，榕树下的人已经在，雾也已散开一些。
  const RV = S.reveal;
  for (const c of S.gossipers) c.setVisible(true);
  for (const c of RV.cards) {
    c.mat.uniforms.fog.value *= RV.fog;
    c.mat.uniforms.mistK.value *= RV.fog;
  }
  RV.band.material.uniforms.opacity.value *= RV.bandK;
  veil.open(clock, sec(0.8)).then(() => veil.dispose());
  const colour = grey.bloom(clock, door[0], door[1], sec(3.6));                // 颜色从门口漫回整个村子
  fadeCard(clock, cast.suitcase, 0, sec(1.2));                                 // 她的旅行箱淡出
  fadeCard(clock, cast.brocade, 1, sec(1.6));                                  // 那块布留了下来：挂在门口，亮着原来的颜色
  const toLane = clock.wait(sec(0.6)).then(() => glide(clock, rig, { yaw: SENDOFF.yawLane, dur: sec(2.6) }));   // 镜头慢慢从门口转向巷口：锄头和小狗都在画面里
  await run([P.inside, P.climb], 2.4);
  dog.setIndoors(null);
  await run([P.climb, stairFoot], 3);
  dog.setShadow(true);
  await run([stairFoot, P.wait], 4.6);
  dog.play('sit', { clip: 'sit', loop: true, flip: 1 });
  await Promise.all([colour, toLane]);
  await clock.wait(sec(0.3));
  await tipOver(clock, S.hoe, MEMORY.hoeFall, { dur: sec(0.5), onLand: () => sfx.thump(0.3) });      // 门边的锄头"哐"地倒下
  await dog.playOnce('lookback', { flip: 1, clip: 'lookback' });               // 它回头看你一眼
  await clock.wait(sec(0.4));
  sfx.loom(0.6);
  endingText(THREAD.sound, END_TEXT.hintOffset, THREAD.hold, { size: 13, spacing: 3 });
  await clock.wait(sec(1.8));

  // 它朝声音跑去：穿过空地，越跑越淡，化在榕树下的雾里。镜头跟着它转，转到头就停住，看着它跑进深处
  const end = P.mist[P.mist.length - 1], F = DOG.fade, fogU = dog.card.mat.uniforms.fog;
  let gone = false;
  clock.until(() => {
    const d = Math.hypot(dog.position.x - end.x, dog.position.z - end.z);
    fogU.value = F.fogMax * (1 - clamp(d / F.fog, 0, 1));
    dog.setOpacity(clamp(d / F.gone, 0, 1));
    return gone;
  });
  eye = follow(clock, rig, () => dog.position, { min: SENDOFF.yawEnd, max: 0.4, lag: 0.55 });
  await run([P.wait, ...P.mist], 4.4);
  gone = true; dog.show(false); fogU.value = 0;
  eye.stop();
  await glide(clock, rig, { yaw: SENDOFF.yawEnd, pitch: SENDOFF.pitchEnd, dur: sec(1.4) });       // 镜头停在雾里的榕树上
  G.dogBusy = false;
  Object.assign(G, { cut: false, mode: 'walk', canCamera: true });
  await clock.wait(sec(0.8));
  endingText(HINTS.end, 0, 1e6, { size: 19, spacing: 8 });
  // 自由走动：能走的地方多出右边那片空地。点一下先朝她们走近些（NEARER 那一站），之后再点就在几站之间转着走；
  // 这几站隔得远，走多久按路有多长算（引擎默认的那一步是按几米远配的）
  S.walk = S.walkAfter;
  const stroll = (i) => {
    const st = STATIONS[i].pos, far = Math.hypot(st[0] - rig.pos.x, st[2] - rig.pos.z);
    walkTo(ctx, i, clamp(far / 3.4, 1.25, 4));
  };
  ctx.onArrive = null;
  ctx.onTapGround = () => { stroll(G.next ?? (G.station + 1) % STATIONS.length); return true; };
  G.next = NEARER; G.free = true;
}
