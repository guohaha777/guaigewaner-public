// 第二章 · 田边 的流程（白天下地、晚上织布；白天和晚上用转盘换）。从上往下读就是玩家经历的顺序：
//
//   0 进来      从第一章穿过甘蔗地过来（maps/chapter1/exit.js → enter.js），或者直接从这一章开始：开屏织锦 → 纸卡立起来
//   1 循声      田里没有人，晾架的竹竿上是空的。田棚下只剩一只矮凳、几捆草药，小狗蹲在棚子前面闻
//   2 拍开回忆  举相机对准棚下，对焦框锁定，拍下（这一张进"留念"）
//   3 褪色      【过场，可跳过】小狗朝菜畦跑去，边跑边淡去。四周褪色，黑衣阿婆在棚下摔打草药，红姐在菜畦里锄了几下，扛着锄头走过来，
//               把锄头靠在柱子上，坐到阿婆对面喝水
//   4 棚下请教  她们在棚下一问一答地演着（喝水 → 探身问 → 阿婆抬头 → 阿婆拿草茎比划 → 她照着比划）：等你拍（剧情照片）
//   5 转盘      她问，阿婆答。【过场，可跳过】镜头退到路口，整台布景绕着竖轴转半圈：白天的田边转到背后，晚上的村巷转到面前，
//               天翻成夜，镜头走到巷口的横街上。她家的窗里亮着灯，小狗趴在窗台上睡觉
//   6 窗前      她在窗里匀速织布：等你拍（剧情照片）。巷子进不去，可以在横街上左右走几步
//   7 一夜      【过场，可跳过】拍照后显示她的对白。每次打纬时月亮挪一格，末了她抬头揉眼，停一下再转回白天。
//               转盘再转半圈，回到白天，颜色也回来了：清早的田边只有她和鸡——她把织好的第一块布搭上棚边的竹竿，鸡在屋脊上来回走
//   8 颜色回来  她淡去，鸡留在屋脊上。小狗跑到第一块布前，相机提示这块布。榕树左边传来快门声 → "贰｜田边 · 完"，自由走动
//
// 相机里的彩蛋（lens.js）随时都在：白天对着草甸把取景缩到最小是福田纹；夜里对着天放大是八角星。
// 摆在哪在 layout.js（MEMORY 白天的回忆、NIGHT 晚上那一套、TURN 转盘），说什么在 content.js；
// 通用的动作在 features/（转盘 turntable、天翻面 daynight、褪色 greyout、过场 cutscene、纸卡演戏 stage、过场镜头 camera-moves）。
import { THREE, SHARED } from '../../render/gl.js';
import { lerp, ease, smooth } from '../../core/math.js';
import { fold, unfold } from '../../world/unfold.js';
import { lower } from '../../features/photo.js';
import { fadeCard, slideCard } from '../../features/stage.js';
import { glide, follow } from '../../features/camera-moves.js';
import { Cutscene } from '../../features/cutscene.js';
import { STATIONS, NIGHT_STATIONS, LOOK, NIGHT_LOOK, MEMORY, NIGHT, TURN, TURN_PATCHES, DISC, YARD, PATH, LENS, BAY } from './layout.js';
import { HINTS, DAY_LINES, NIGHT_LINES, THREAD, MOTIFS, NIGHT_NOTES } from './content.js';

const SNIFF = [0, 1, 5, 6, 7, 6, 5, 1];        // 小狗嗅的那几帧（dog_drink 图集，从 0 数）
// 棚下那段戏：一拍一个样子 [她坐着的第几帧, 阿婆的第几帧]。她：0 喝水 · 1 探身问 · 2 照着比划；阿婆：-1 摔打（两帧来回）· 2 抬头 · 3 拿草茎比划
const PLAY = [[0, -1], [1, -1], [1, 2], [1, 3], [2, 3], [2, 2]];

export async function runChapter2(ctx, S, { entered = false } = {}) {
  const { world, hud, clock, sfx, state: G, config: cfg } = ctx;
  const rig = world.rig, cam = hud.camera, tips = hud.tips, dog = S.dog, mem = S.mem, night = S.night, sky = S.sky, tt = S.tt, P = S.path;
  const M = MEMORY, N = NIGHT, T = TURN, tod = SHARED.tod.value, meadow = S.meadow.uniforms;
  const fast = cfg.skip > 0;                                                   // 调试：过场一下子过完
  const step = (pan) => sfx.patter(pan);
  // 压在天上的小字：白天的天是骨白的，字用茄紫、垫一圈浅晕；天黑了换回浅色的字
  const onSky = (o = {}) => (tod.y > 0.5 ? { size: 13, spacing: 3, ...o } : { size: 13, spacing: 3, color: '#3a2440', shadow: 'rgba(255,250,240,0.9)', weight: 600, ...o });
  const tip = (text, life = 4) => tips.show(text, ctx.vp.ui.cx, G.mode === 'cam' ? cam.rect.y + cam.rect.h - 28 : ctx.vp.H * 0.64, life);
  const inFrame = (p, pad = 8) => { const q = world.toScreen(p); return q.front && cam.inFrame(q, pad); };
  const yawTo = (x, z) => Math.atan2(-(x - rig.pos.x), -(z - rig.pos.z));      // 从你站的地方看向 (x, z) 要朝哪（向左为正）
  const showCameraHint = (point, rx, ry = rx) => {
    cam.lcdHint = 1;
    if (G.mode === 'walk') sfx.beep();
    S.focusTargets = () => (cam.camT > 0.9 ? [{ p: world.toScreen(point), kind: 'lock', rx, ry }] : []);
  };
  const clearCameraHint = () => { cam.lcdHint = 0; S.focusTargets = null; };
  // 取景框的中心看过去是哪个方向（世界里的单位向量）
  const aimDir = () => {
    const rg = cam.region, { W, H } = ctx.vp, o = world.camera.position;
    return new THREE.Vector3(((rg.x + rg.w / 2) / W) * 2 - 1, -((rg.y + rg.h / 2) / H) * 2 + 1, 0.5).unproject(world.camera).sub(o).normalize();
  };

  // ---------- 相机里的纹样（彩蛋）：每帧看一眼该不该显出来；按快门时看拍到了哪一个 ----------
  const found = new Set();
  // 取景框的中心落在草甸里（不是泥坪、土路，也不是天）
  const aimsAtField = () => {
    const d = aimDir(), o = world.camera.position;
    if (d.y > -0.03) return false;
    const t = -o.y / d.y, x = o.x + d.x * t, z = o.z + d.z * t;
    if (t < 2.5 || t > 90) return false;
    const onYard = x > YARD.x0 - 0.4 && x < YARD.x1 + 0.4 && z > YARD.z0 - 0.4 && z < YARD.z1 + 0.4;
    const onPath = x > PATH.x0 - 0.3 && x < PATH.x1 + 0.3 && z > YARD.z1;
    return !onYard && !onPath;
  };
  let act = null;                                                              // 棚下那段戏：{ t0 从哪一刻开始算拍子, sit 她坐下了没有, hold 停在哪一拍（说话时）}
  let lampK = 0;                                                               // 窗外那团光有多亮（0 灭 · 1 夜里）
  let roosterStart = null;                                                     // 天亮后沿屋脊往返，到头停一拍
  const weaving = ['win_count', 'win_throw', 'win_beat'];
  let weaveStart = null, weavePose = night.weaver.win_count;
  let moonBeats = null;                                                         // 拍完夜窗后，月亮随打纬前进
  const setWeavePose = (name) => {
    const next = night.weaver[name];
    if (next === weavePose) return;
    tt.prepare(weavePose, false);
    weavePose.setVisible(false);
    tt.prepare(next, true);
    next.setVisible(night.house.group.visible);
    weavePose = next;
  };
  const grannyFrame = (i) => { if (mem.granny.frame !== i) mem.granny.setFrame(i); };
  S.tick = (dt, t) => {
    const day = sky.now === 'day' && tod.x + tod.y < 0.01 && SHARED.grey.value < 0.01, up = G.mode === 'cam' && cam.camT > 0.9;
    // 福田纹：举着相机对着草甸。平常的倍数下只有脚边几行是织出来的（让人起疑）；把取景缩到最小，一行行织到天边
    const F = LENS.futian, atField = day && up && aimsAtField();
    S.lens.update(dt, { cam, night: tod.y, wantField: atField && cam.zoom <= F.zoom + 1e-3, tease: atField ? F.tease : 0, onRow: () => sfx.clack(0.5, 0) });
    // 棚下那段戏：阿婆一下一下摔草药；她坐下以后，两个人按拍子换样子
    if (act) {
      const el = clock.t - act.t0, [her, gran] = act.hold || (act.sit ? PLAY[Math.floor(el / M.beat) % PLAY.length] : [0, -1]);
      grannyFrame(gran < 0 ? Math.floor(el / 0.34) % 2 : gran);
      if (act.sit && mem.sit.frame !== her) mem.sit.setFrame(her);
    }
    if (weaveStart !== null && night.house.group.visible) {
      const beat = Math.floor((clock.t - weaveStart) / N.weaver.beat);
      const name = weaving[beat % weaving.length];
      if (weavePose !== night.weaver[name]) {
        setWeavePose(name);
        if (name === 'win_beat') {
          sfx.clack(0.9, -0.15);
          if (moonBeats !== null && moonBeats < N.weaver.cycles) {
            const k = ++moonBeats / N.weaver.cycles, [from, to] = DISC.moon;
            sky.moveDisc(lerp(from[0], to[0], k), lerp(from[1], to[1], k));
          }
        }
      }
    }
    if (roosterStart !== null) {
      const r = M.rooster, leg = r.distance / r.speed + r.pause;
      const elapsed = clock.t - roosterStart, facing = Math.floor(elapsed / leg) % 2 ? -1 : 1;
      const walked = Math.min(r.distance, (elapsed % leg) * r.speed);
      const x = r.at[0] + (facing > 0 ? walked : r.distance - walked);
      const frame = walked < r.distance ? Math.floor(walked / r.stride * mem.cock.animData.frames.length) % mem.cock.animData.frames.length : 0;
      if (mem.cock.flip !== facing) mem.cock.setFlip(facing);
      if (mem.cock.frame !== frame) mem.cock.setFrame(frame);
      mem.cock.place(x, r.at[1], mem.cock.o.z);
    }
    // 灯亮着的时候光轻轻呼吸
    night.glow[0].material.uniforms.opacity.value = N.lamp.glow.opacity * lampK * (0.92 + 0.08 * Math.sin(t * 2.3));
    night.glow[1].material.uniforms.opacity.value = N.lamp.glow.floor * lampK;
  };
  // 按快门时：拍到了哪个纹样（写在这张相纸上；第一次拍到弹一条提示）
  const motifShot = () => {
    let id = null;
    if (S.lens.state.reveal > 0.55) id = 'futian';
    else if (tod.y > 0.9 && S.lens.state.order > 0.8 && aimDir().y > Math.sin(LENS.stars.minPitch)) id = 'star';
    if (!id) return {};
    if (!found.has(id)) { found.add(id); clock.wait(1.2).then(() => hud.album.notify(`找到纹样 · ${MOTIFS[id].name}`)); }
    return { note: MOTIFS[id].note };
  };
  // 流程每一步挂自己的快门判断（main），纹样的判断一直都在
  const onShutter = (main = null) => { ctx.onShutter = () => ({ ...motifShot(), ...((main && main()) || {}) }); };
  onShutter();

  // ---------- 转盘：整台布景转半圈。to：'night' 白天的田边转走、晚上的村巷转来；'day' 转回来 ----------
  // 同一下里：天翻面，盘沿显出一道纸缝，盘里的地从泥坪换成石板（或换回来），窗里的灯亮起来（或灭掉）
  const DAY_STATIONS = STATIONS.map((s) => ({ ...s }));
  const patches = TURN_PATCHES.map((id) => world.patches[id].mesh.material.uniforms.opacity), patch0 = patches.map((u) => u.value || 1);
  const pond = world.patches.pond.mesh.material.uniforms.opacity;
  const rays0 = S.rays.map((m) => m.material.uniforms.opacity.value);
  const veil = S.grey.skyVeil(), grey0 = () => SHARED.grey.value;
  const nightFloor = S.nightFloor.map((m) => m.material.uniforms.opacity);     // 夜里的地：小径和横街（照总图投在地上的那一片）、草木脚下的土
  // 夜里那些"转的时候先收着"的（巷子里的纵深、画外的茅屋、你跟前的大叶和它脚下的土）：k 0 收着 · 1 显出来
  let lateK = 1;
  const setLate = (k) => { lateK = k; for (const c of night.late) c.setOpacity(k); nightFloor.slice(1).forEach((u) => { u.value = k * (tt.front === 1 ? 1 : 0); }); };
  const turn = async (cc, to) => {
    const toNight = to === 'night', a0 = toNight ? 0 : Math.PI, g0 = grey0(), [m0, m1] = DISC.moon;
    tt.begin();
    sfx.paper(0.16, 0);
    cc.tween(0.35, (k) => { meadow.seam.value = k; }, ease.out);
    SHARED.lampPos.value.set(...night.bulb); tod.w = N.lamp.reach;
    const flip = sky.turn(cc, to, { dur: T.dur });
    cc.wait(T.dur * 0.35).then(() => sky.flipDisc(cc, toNight ? 'moon' : 'sun', 0.8));
    const from = toNight ? DISC.sun : m1, dest = toNight ? m0 : DISC.sun;
    cc.tween(T.dur, (k) => sky.moveDisc(lerp(from[0], dest[0], k), lerp(from[1], dest[1], k)));
    S.motes.visible = false; night.fireflies.visible = false;
    if (toNight) for (const c of night.far) c.setVisible(true);                // 远山不上转盘：入夜时淡出来
    if (toNight) setLate(0);                                                   // 入夜：纵深那几层先收着，镜头走进巷口时再淡出来（第 5 步）
    const late0 = lateK;
    await cc.tween(T.dur, (k) => {
      const a = a0 + Math.PI * k, n = toNight ? k : 1 - k, stone = smooth(0.3, 0.7, n);      // n：0 白天 · 1 夜里
      tt.set(a); meadow.disc.value.w = a;
      patches.forEach((u, i) => { u.value = patch0[i] * (1 - stone); }); pond.value = 1 - stone;
      meadow.paveK.value = stone; nightFloor[0].value = stone;
      if (!toNight) setLate(late0 * (1 - smooth(0, 0.25, k)));                 // 天亮：刚一转就先淡掉
      S.turnFog.set(Math.sin(Math.PI * k) ** 0.6, n);                          // 雾漫上来，转到一半最浓，转停就散
      S.nightSky.set(smooth(0.35, 0.9, n)); for (const c of night.far) c.setOpacity(smooth(0.3, 0.8, n));
      S.nightMist.set(smooth(0.45, 1, n));
      S.rays.forEach((m, i) => { m.material.uniforms.opacity.value = rays0[i] * (1 - n); });
      if (toNight) { SHARED.grey.value = g0 * (1 - k); veil.uniforms.amount.value = g0 * (1 - k); }      // 灰跟着白天一起转走
      tod.z = smooth(0.55, 1, n); lampK = smooth(0.65, 1, n);
    }, ease.inOut);
    await flip;
    S.turnFog.set(0, toNight ? 1 : 0);
    night.fireflies.visible = toNight;
    if (toNight) S.grey.reset();
    else { tt.set(0); meadow.disc.value.w = 0; S.motes.visible = true; for (const c of night.far) c.setVisible(false); }
    sfx.clack(0.8, 0);
    cc.tween(0.5, (k) => { meadow.seam.value = 1 - k; }, ease.in);
    // 站位和能走的地方换成那一面的
    (toNight ? NIGHT_STATIONS : DAY_STATIONS).forEach((s, i) => Object.assign(STATIONS[i], s));
    S.walk = toNight ? S.walks.night : S.walks.day;
    Object.assign(rig.limit, toNight ? NIGHT_LOOK : LOOK);
    G.station = 0;
  };

  // ---------- 对位模式（?ref=1）：站在开场的机位，卡全立着，什么都不演 ----------
  const st0 = STATIONS[0];
  if (cfg.ref) {
    for (const c of world.list) if (!c.o.actor) c.rise = 1;
    rig.pos.set(...st0.pos); rig.yaw = st0.yaw; rig.pitch = st0.pitch;
    G.mode = 'walk'; hud.loading.hide(); hud.loading.hidden = true;
    return;
  }

  // ---------- 0 直接从这一章开始：开屏织锦，轻点后纸卡立起来（从第一章过来时，这一步已经在甘蔗后面做完了）----------
  if (!entered) {
    const up = 3.4, back = st0.pos[2] + 4.2;
    fold(world);
    rig.pos.set(st0.pos[0], up, back); rig.yaw = st0.yaw; rig.pitch = -0.34;
    if (cfg.skip) G.startTap = true;
    await clock.until(() => G.startTap);
    G.mode = 'intro';
    const lie = hud.loading.reveal();
    sfx.ambience();
    const rising = unfold(ctx, world, { fast, chunk: 12, chunkGap: 0.14, inGap: 0.012 });
    clock.tween(2.4, (k) => { rig.pos.set(st0.pos[0], lerp(up, st0.pos[1], k), lerp(back, st0.pos[2], k)); rig.pitch = lerp(-0.34, st0.pitch, k); }, ease.inOut);
    await rising; await lie;
  }
  if (cam.handsShow < 1) clock.tween(0.7, (k) => { cam.handsShow = Math.max(cam.handsShow, k); }, ease.back);

  // ---------- 1 循声：田里没有人。小狗蹲在棚子前面闻那几捆草药；摔打声从棚下来 ----------
  Object.assign(G, { mode: 'walk', cut: false, canCamera: true, dogBusy: true });
  ctx.onTapCard = (c) => { sfx.paper(0.14); if (c.id === 'dog' && !G.dogBusy) dog.react(); };
  dog.at(P.sniff); dog.setOpacity(1); dog.show(true); dog.setShadow(true);
  dog.play('drink', { frames: SNIFF, fps: 5, loop: true, flip: 1 });
  G.next = 1;
  ctx.onArrive = (i) => { if (!G.free && !G.shotEave) G.next = i === 1 ? 2 : i === 2 ? null : G.next; };
  clock.wait(7).then(() => { if (!G.shotEave && G.mode === 'walk' && G.station === 0 && !G.moving) tip(HINTS.closer); });
  clock.wait(16).then(() => { if (!G.shotEave && G.mode === 'walk') tip(HINTS.listen, 5); });

  // ---------- 2 拍开回忆：对准棚下 ----------
  // 棚下的几个点：地面、半人高的地方、两个座位——有一个在取景框里就算对准了（不让你白拍）
  const bay = [S.bay, new THREE.Vector3(BAY.x, 0.9, BAY.z), new THREE.Vector3(M.sit.x, 0.5, BAY.z), new THREE.Vector3(M.granny.x, 0.5, BAY.z)];
  showCameraHint(bay[1], 0.34);
  onShutter(() => { if (bay.some((p) => inFrame(p))) G.shotEave = true; return {}; });
  // 举着相机一阵子还没拍到：提醒一次，隔一阵再提醒
  (async () => {
    for (let waiting = 0; !G.shotEave; await clock.wait(0.5)) {
      waiting = G.mode === 'cam' ? waiting + 0.5 : 0;
      if (waiting >= 6) { tip(HINTS.eave, 4); waiting = -8; }
    }
  })();
  await clock.until(() => G.shotEave);

  // ---------- 3 褪色：四周褪成灰，棚下的阿婆和地里的她是彩色的。【过场】----------
  tips.clearAll(); clearCameraHint(); onShutter(); G.next = null;
  await clock.until(() => !G.shooting);                                        // 等拍下的那张飞进缩略图
  G.cut = true; G.canCamera = false;
  await clock.until(() => !G.moving);
  if (G.mode === 'cam') await lower(ctx);
  G.mode = 'cut';
  let cut = new Cutscene(ctx), cc = cut.clock;
  if (fast) cut.skip();
  const greying = S.grey.fade(cc, 1.4);
  sfx.paper(0.14, 0);
  // 棚下：空凳子和那几捆草药换成阿婆——她在摔打草药
  for (const c of [mem.stool, mem.herbs]) fadeCard(cc, c, 0, 0.6);
  mem.granny.setFrame(0); fadeCard(cc, mem.granny, 1, 0.8);
  act = { t0: clock.t, sit: false, hold: null };
  // 镜头跟着小狗往菜畦走，它边跑边淡去，镜头接到正在锄地的红姐
  const H = M.hoeing, her = mem.hoeing;
  const field = new THREE.Vector3(...H.at), start = dog.position.clone();
  const dogSpeed = cut.speed(4.4), runTime = (start.distanceTo(P.fieldVia) + P.fieldVia.distanceTo(field)) / dogSpeed;
  const eyeOnDog = follow(cc, rig, () => dog.position, { lag: 0.22, lead: 0.06 });
  const startPitch = rig.pitch;
  cc.tween(0.5, (k) => { rig.pitch = lerp(startPitch, -0.19, k); });
  await Promise.all([
    dog.run([start, P.fieldVia, field], { speed: dogSpeed }, { clock: cc, onStep: step }),
    cc.tween(runTime, (k) => dog.setOpacity(1 - smooth(0.12, 0.98, k)), ease.lin),
  ]);
  eyeOnDog.stop();
  dog.show(false);
  glide(cc, rig, { yaw: yawTo(H.at[0], H.at[2]) - 0.06, pitch: M.look.pitch, dur: 1.0 });
  her.setFrame(0); fadeCard(cc, her, 1, 0.6);
  await cc.wait(0.7);
  for (let i = 0; i < H.strokes; i++) {
    her.setFrame(0); await cc.wait(0.36);
    her.setFrame(1); sfx.thump(0.07); await cc.wait(0.3);
  }
  // 歇晌了：她扛起锄头走过来，镜头跟着她；走到棚子跟前，把锄头靠在柱子上
  const W = M.walk, walker = mem.walk;
  her.setVisible(false);
  walker.place(...H.at); walker.setFlip(1); walker.setOpacity(1); walker.setVisible(true);
  const eye = follow(cc, rig, () => walker.group.position, { lag: 0.5, lead: -0.08 });
  const leg = (a, b) => slideCard(cc, walker, a, b, Math.hypot(b[0] - a[0], b[2] - a[2]) / W.speed, { steps: Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / W.stride)), hop: 0.02 });
  await leg(H.at, W.via);
  await leg(W.via, W.to);
  eye.stop();
  walker.setVisible(false); mem.lean.setOpacity(1); mem.lean.setVisible(true);
  glide(cc, rig, { yaw: yawTo(BAY.x, BAY.z), pitch: M.look.pitch, dur: 0.9 });
  await cc.wait(0.55);
  sfx.thump(0.1);
  mem.hoe.setOpacity(1); mem.hoe.setVisible(true);                             // 锄头留在柱子边
  await fadeCard(cc, mem.lean, 0, 0.25);
  // 坐到阿婆对面，先喝一口水
  mem.sit.setFrame(0); fadeCard(cc, mem.sit, 1, 0.3);
  act.sit = true; act.t0 = clock.t;
  await greying;
  cut.end();

  // ---------- 4 棚下请教：她们一问一答地演着，等你拍（剧情照片）----------
  Object.assign(G, { cut: false, mode: 'walk', canCamera: true });
  const duo = new THREE.Vector3(...M.aim);
  showCameraHint(duo, 0.34, 0.3);
  onShutter(() => {
    if (G.shotAsk || !bay.some((p) => inFrame(p))) return {};
    G.shotAsk = true;
    return { story: 'ask_granny' };                                            // 这一张进"剧情"：是你自己的构图
  });
  clock.wait(4).then(() => { if (!G.shotAsk) tip(HINTS.ask, 5); });
  await clock.until(() => G.shotAsk);

  // ---------- 5 她问，阿婆答；然后转盘转起来：白天转走，晚上转来。【过场】----------
  tips.clearAll(); clearCameraHint(); onShutter();
  await clock.until(() => !G.shooting);
  G.cut = true; G.canCamera = false;
  await clock.until(() => !G.moving);
  if (G.mode === 'cam') await lower(ctx);
  G.mode = 'cut';
  await glide(clock, rig, { yaw: yawTo(BAY.x, BAY.z), pitch: M.look.pitch, dur: fast ? 0.1 : 0.7 });
  const dlg = hud.dialogue, headOf = ([x, y]) => new THREE.Vector3(x, y, BAY.z);
  if (cfg.talk && !fast) {
    dlg.skipping = false; dlg.skipOk = true;
    const dayHeads = { hong: headOf(M.sit.head), granny: headOf(M.granny.head) };
    act.hold = [1, 2];                                                       // 红姐探身问，阿婆抬头
    for (const { who, text } of DAY_LINES) {
      if (dlg.skipping) break;
      if (who === 'granny') act.hold = [2, 3];                                // 阿婆拿草茎比划，红姐跟着做
      dlg.open(dayHeads[who]);
      await dlg.say(text);
    }
    dlg.close(); dlg.skipping = false;
  }
  act.hold = [2, 3];
  cut = new Cutscene(ctx); cc = cut.clock;
  if (fast) cut.skip();
  // 镜头退到路口
  await glide(cc, rig, { to: T.watch.pos, yaw: T.watch.yaw, pitch: T.watch.pitch, dur: 1.3 });
  act = null;                                                                  // 她们停在比划的那一下，跟着转走
  weaveStart = clock.t;
  await turn(cc, 'night');
  // 镜头走到巷口时，小狗已经趴在窗边睡着了
  dog.at(P.window); dog.setOpacity(1); dog.setShadow(false); dog.show(true);
  dog.play('lie', { flip: -1, frames: [6, 7], fps: 2, loop: true });
  const street0 = NIGHT_STATIONS[0];
  const arrive = glide(cc, rig, { to: street0.pos, yaw: street0.yaw, pitch: street0.pitch, dur: 1.6 });
  cc.tween(1.2, setLate, ease.out);                                            // 走进去的时候，巷子里一层层的纵深、跟前的大叶才显出来
  await arrive;
  cut.end();

  // ---------- 6 窗前：她在窗里匀速织布，等你拍（剧情照片）----------
  Object.assign(G, { cut: false, mode: 'walk', canCamera: true, next: null });
  ctx.onArrive = null;                                                         // 夜里没有要走过去的地方：就在横街上左右走几步
  const win = night.win, winPts = [night.aim, new THREE.Vector3(win.x0 + 0.2, win.y0 + 0.4, night.aim.z), new THREE.Vector3(win.x1 - 0.2, win.y0 + 0.4, night.aim.z)];
  showCameraHint(night.aim, 0.32);
  onShutter(() => {
    if (G.shotNight || !winPts.some((p) => inFrame(p))) return {};
    G.shotNight = true;
    return { story: 'night_loom' };
  });
  clock.wait(9).then(() => { if (!G.shotNight) tip(HINTS.memory, 5); });
  // 夜里顺手的两处：对准窗台上那碗饭、墙边的锄头，各出一句小字（各一次）
  const pointOf = (c, fy = 0.5) => new THREE.Vector3(c.group.position.x, c.group.position.y + c.sink + c.h * fy, c.group.position.z);
  const noted = new Set(), near = (p) => { const q = world.toScreen(p); if (!q.front) return false; const f = cam.mapToFrame(q), r = cam.rect; return Math.abs(f.x - (r.x + r.w / 2)) < r.w * 0.2 && Math.abs(f.y - (r.y + r.h / 2)) < r.h * 0.2; };
  (async () => {
    for (; !G.shotNight; await clock.wait(0.3)) {
      if (G.mode !== 'cam' || cam.camT < 0.9 || cam.zoomCur < 1.6) continue;
      for (const [id, card] of [['bowl', night.bowl], ['hoe', night.hoe]]) if (!noted.has(id) && near(pointOf(card, 0.5))) { noted.add(id); tips.show(NIGHT_NOTES[id], ctx.vp.ui.cx, cam.rect.y + cam.rect.h - 28, 3.2); }
    }
  })();
  await clock.until(() => G.shotNight);

  // ---------- 7 夜尽，转回清晨。【过场，可跳过】----------
  tips.clearAll(); clearCameraHint(); onShutter(); G.next = null;
  await clock.until(() => !G.shooting);
  G.cut = true; G.canCamera = false;
  await clock.until(() => !G.moving);
  if (G.mode === 'cam') await lower(ctx);
  G.mode = 'cut';
  await glide(clock, rig, { yaw: yawTo(night.aim.x, night.aim.z), pitch: NIGHT_STATIONS[0].pitch, dur: fast ? 0.1 : 0.7 });
  cut = new Cutscene(ctx); cc = cut.clock;
  if (fast) cut.skip();
  moonBeats = 0;
  if (cfg.talk && !cut.skipped) {
    const pose = night.weaver.win_count;
    const head = new THREE.Vector3(pose.o.x, pose.o.y + pose.h, pose.o.z);
    const gaze = new THREE.Vector3();
    const lookingAtWindow = () => {
      if (G.mode === 'cam') return false;
      world.camera.getWorldDirection(gaze);
      if (gaze.z >= -0.001) return false;
      const eye = world.camera.position, depth = (night.aim.z - eye.z) / gaze.z;
      const x = eye.x + gaze.x * depth, y = eye.y + gaze.y * depth;
      return depth > 0 && x >= win.x0 && x <= win.x1 && y >= win.y0 && y <= win.y1;
    };
    const previousSkip = dlg.skipOk;
    cut.show = 0;                                                             // 有对白时，由气泡右下角提供跳过入口
    dlg.skipping = false; dlg.skipOk = true;
    dlg.open(head, null, { centered: true, scale: 0.85, visibleWhen: lookingAtWindow });
    for (const { text, hold } of NIGHT_LINES) {
      if (cut.skipped || dlg.skipping) break;
      dlg.show(text, { passive: false });
      await cc.untilOr(() => dlg.skipping, hold);
    }
    dlg.dismiss();
    dlg.close();
    dlg.skipping = false; dlg.skipOk = previousSkip;
    cut.show = 1;
  }
  await cc.until(() => cut.skipped || moonBeats >= N.weaver.cycles);
  sky.moveDisc(...DISC.moon[1]);
  moonBeats = null;
  weaveStart = null;
  setWeavePose('win_rub');
  await cc.wait(N.weaver.rubHold);
  await cc.wait(N.weaver.crowLead);

  const back = (async () => {
    dog.play('lie', { frames: [6, 5, 4, 3, 2, 1, 0], fps: 12, loop: false });
    await cc.wait(0.6);
    const speed = cut.speed(4.2);
    await dog.run([dog.position.clone(), P.windowStep], { speed }, { clock: cc });
    dog.setShadow(true);
    await dog.run([P.windowStep, P.watch], { speed }, { clock: cc, onStep: step });
    dog.play('sit', { clip: 'sit', loop: true, flip: 1 });
  })();
  cc.tween(0.9, (k) => setLate(1 - k), ease.in);                                // 镜头往后退的时候，巷子里的纵深、跟前的大叶先收掉（退远了它们是孤零零的几片）
  await glide(cc, rig, { to: T.watch.pos, yaw: T.backYaw, pitch: T.watch.pitch, dur: 1.2 });
  await back;

  // 转盘再转半圈，回到白天：颜色也回来了。清早的田边只有她和鸡——她把织好的第一块布搭上棚边的竹竿，屋脊上的鸡来回走；
  // 阿婆不在（用户 2026-11-22），棚下是空凳子和那几捆草药
  tt.prepare(mem.sit, false); tt.prepare(mem.hoe, false); tt.prepare(mem.granny, false);
  for (const c of [mem.stool, mem.herbs]) { c.setOpacity(1); tt.prepare(c, true); }
  const fabric = S.rack.colour;
  mem.hang.setFrame(0);
  mem.hang.setOpacity(1); tt.prepare(mem.hang, true);
  tt.prepare(fabric, false);
  tt.prepare(mem.cock, true);
  await turn(cc, 'day');
  roosterStart = clock.t;
  // 前五帧是拿布、提手、抖开、展布、搭竿。松手时从同一帧切出布，之后只淡出人。
  const holds = [0.38, 0.28, 0.30, 0.35, 0.48];
  for (const [frame, hold] of holds.entries()) {
    mem.hang.setFrame(frame);
    await cc.wait(hold);
  }
  mem.hang.setFrame(5);
  fabric.setOpacity(1); fabric.setVisible(true);

  // ---------- 8 颜色回来：她松开手淡去；同一块布留在竹竿上 ----------
  fadeCard(cc, mem.hang, 0, 1.6);
  await cc.wait(1.7);
  tod.z = 0; lampK = 0;
  S.rack.colour.mat.uniforms.uSway.value = 0.03;                               // 那块布被风掀起一个角
  const cloth = pointOf(S.rack.colour);
  await Promise.all([
    dog.run([dog.position.clone(), P.cloth], { speed: cut.speed(4.6) }, { clock: cc, onStep: step }),
    glide(cc, rig, { yaw: yawTo(cloth.x, cloth.z), pitch: -0.06, dur: 1.15 }),
  ]);
  dog.play('lookback', { flip: 1, clip: 'lookback', loop: false });
  cut.end();
  // 镜头还给玩家，第一块布接住下一处传来的快门声
  Object.assign(G, { cut: false, mode: 'walk', canCamera: true, dogBusy: false });
  showCameraHint(cloth, 0.3);
  onShutter(() => {
    if (inFrame(cloth)) { clearCameraHint(); onShutter(); }
    return {};
  });
  await clock.wait(fast ? 0.1 : 0.5);
  const threadStyle = onSky({ color: '#785f77' });
  THREAD.sound.split('\n').forEach((line, i) => tips.show(line, ctx.vp.ui.cx, ctx.vp.H * 0.2 + i * 26, THREAD.hold, threadStyle));
  await clock.wait(fast ? 0.1 : 0.9);
  tips.show(HINTS.end, ctx.vp.ui.cx, ctx.vp.H * 0.12, 1e6, onSky({ size: 19, spacing: 8 }));
  // 自由走动：点一下在几个站位之间轮着走
  ctx.onArrive = null; G.next = null; G.free = true;
}
