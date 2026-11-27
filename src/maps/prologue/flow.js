// 序 · 村口 的流程：一个 async 函数，从上往下读就是玩家经历的顺序。
//
//   织完的加载页 → 轻点 → 纸卡从远到近立起来 → 左右看看 → 手和相机升起来
//   → 举相机拍名石上的字（剧情照片①）→ 三位阿姐从远处说笑着走来，红姐在池边蹲下取水
//   → 拍下取水的一幕（剧情照片②）→ 红姐蹲着抬头发现你，交谈：石上写的是"美女泉"，传说，托付 → 她们提着水原路回去
//   → 小狗跑到泉边喝水，拍到水里的狗纹（剧情照片③）→ 小狗过来蹭手，跑向第一户人家 → 往左拐跟上，序章结束，之后自由走动和拍照
//
// 台词在 dialogue.js，怎么出字在 talk.js。对话默认开（?talk=0 关掉，只看画面和交互）。
import { THREE } from '../../render/gl.js';
import { lerp, clamp, ease } from '../../core/math.js';
import { lower } from '../../features/photo.js';
import { pawTrail } from '../../world/pawtrail.js';
// 绕岸流程和路线表要一起更新，避免浏览器继续用缺少岸边坐标的旧缓存。
import { SPOTS, PATHS, SISTERS } from './layout.js?dogRoute=2';
import { PAL } from '../../core/palette.js';
import { createTalk } from './talk.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

export async function runPrologue(ctx, S) {
  const { world, hud, clock, sfx, platform, state: G, config: cfg } = ctx;
  const rig = world.rig, cam = hud.camera, tips = hud.tips, dog = S.dog, P = S.P;
  const st = ctx.map.stations, st0 = st[0];
  const ui = () => ctx.vp.ui, H = () => ctx.vp.H;
  const skip = cfg.skip, chat = cfg.talk;
  const step = (pan) => sfx.patter(pan);
  const { a: A, b: B, c: C } = S.sis;                       // 三位阿姐：红姐、乙、丙

  // 玩法钩子：输入和玩法模块在这些时刻回来问地图
  // 按快门：看取景里有什么——水里的狗纹 / 蹲着取水的红姐 / 名石上的字，各是一张剧情照片
  const stone = world.cards.stone;
  const stoneIn = () => {                                            // 石上的字：石头在取景里，而且拍得够大
    const top = world.toScreen(v3(stone.o.x, stone.h, stone.o.z)), mid = world.toScreen(v3(stone.o.x, stone.h * 0.52, stone.o.z)), foot = world.toScreen(v3(stone.o.x, 0, stone.o.z));
    return mid.front && cam.inFrame(mid, 12) && Math.abs(cam.mapToFrame(foot).y - cam.mapToFrame(top).y) > cam.rect.h * 0.22;
  };
  const sisIn = () => G.sisWaiting && cam.inFrame(world.toScreen(A.pointAt(290, 110)), 8) && cam.inFrame(world.toScreen(A.pointAt(130, 520)), 8);   // 红姐的脸和桶口都在取景里
  ctx.onShutter = () => {
    const dogHit = G.dogDrinking && dog.reflPoint && cam.inFrame(world.toScreen(dog.reflPoint), 8);
    let story = null;
    if (dogHit) { G.shotRefl = true; story = 'dog_motif'; }
    else if (sisIn()) { G.shotSis = true; story = 'sisters_water'; }
    else if (stoneIn()) { G.shotStone = true; story = 'stone_glyph'; }
    return { story, objects: [] };
  };
  ctx.onTapCard = (c) => { sfx.paper(0.14); if (c.id === 'dog' && !G.dogBusy && !G.dogDrinking) dog.react(); };      // 点小狗：它眯眼蹭一下你的手
  ctx.onArrive = (i) => sfx.setWater(i === 1 ? 0.035 : 0.008);
  // 小狗喝水处的涟漪：点在泉池片自己的 UV 里
  const pr = world.patches.pool_front.rect;
  const rip = (pt, k) => S.pool.mesh.material.uniforms.rip.value.set((pt[0] - pr[0]) / (pr[2] - pr[0]), 1 - (pt[1] - pr[1]) / (pr[3] - pr[1]), k);
  // 镜头自己慢慢朝一个点转过去（玩家自己拖过就不再动）：阿姐在画面右边，竖屏手机的视野窄，不转就看不见
  const lookToward = (p, dur = 1.8, pitch = null) => {
    const L = rig.limit, want = clamp(-Math.atan2(p.x - rig.pos.x, -(p.z - rig.pos.z)) - rig.yaw, -L.yaw + rig.yaw, L.yaw - rig.yaw);
    const y0 = rig.lookYaw, p0 = rig.lookPitch, p1 = pitch == null ? p0 : Math.min(p0, pitch);
    let ly = y0, lp = p0;
    return clock.tween(dur, (k) => {
      if (G.moving || Math.abs(rig.lookYaw - ly) > 1e-4 || Math.abs(rig.lookPitch - lp) > 1e-4) return;
      ly = lerp(y0, want, k); lp = lerp(p0, p1, k); rig.lookYaw = ly; rig.lookPitch = lp;
    });
  };
  // 红姐、乙、丙头顶的点：字条和小字幕挂在这里（红姐蹲着和站着，头的位置不一样）
  const headOf = { a: () => (A.cur === 'crouch' ? A.pointAt(300, 60) : A.pointAt(128, 20)), b: () => B.pointAt(128, 20), c: () => C.pointAt(128, 20) };
  const reply = (x) => x.playOnce('stand', { clip: 'reaction', flip: x.flip }).then(() => { if (!x.busy) x.play('stand', { clip: 'idle', loop: true, flip: x.flip }); });
  const talkTo = createTalk(ctx, S, {
    enabled: chat, headOf,
    cues: {
      c_laugh: () => reply(C),
      a_c_laugh: () => { A.play('crouch', { clip: 'noticed', flip: A.flip }); reply(C); },
      b_smile: () => reply(B),
    },
  });

  // ---------- 对位模式：机位和视野与场景原图一致，方便叠图比较 ----------
  if (cfg.ref) {
    for (const c of world.list) c.rise = 1;
    S.nameMat.uniforms.opacity.value = 1;
    rig.pos.set(0, 1.6, 0); rig.yaw = 0; rig.pitch = -5 * Math.PI / 180;
    rig.limit = { yaw: 0.9, up: 0.4, down: 0.4, soft: 0.1 };
    G.mode = 'walk'; hud.loading.hide(); hud.loading.hidden = true;
    return;
  }

  // ---------- 开场：纸卡全躺着，高机位俯看；加载页织完，等玩家轻点 ----------
  const standing = world.list.filter((c) => !c.o.actor);          // 角色（小狗、阿姐）不跟着立起来
  for (const c of standing) c.rise = 0;
  const patchOpacity = (k) => { for (const id in world.patches) world.patches[id].mesh.material.uniforms.opacity.value = k; };
  patchOpacity(0);
  rig.pos.set(0, 3.6, 4.6); rig.pitch = -0.36;
  if (skip) G.startTap = true;
  await clock.until(() => G.startTap);
  G.mode = 'intro';

  // 轻点之后：锦的纸卡躺下去，地面铺开，村子的纸卡从远到近一张张立起来，镜头落到人的高度
  const lie = hud.loading.reveal();
  sfx.ambience();
  clock.tween(1.5, (k) => patchOpacity(k), ease.out);
  await clock.wait(skip ? 0.05 : 0.55);
  // 从远到近：每 CHUNK 张一批，批与批之间隔一会儿，批里一张接一张——能看见"一张张立起来"，又不会拖太久
  const order = standing.sort((a, b) => a.o.z - b.o.z);
  const CHUNK = 5, chunkGap = skip ? 0.01 : 0.26, inGap = skip ? 0.002 : 0.045;
  const delayOf = (i) => Math.floor(i / CHUNK) * chunkGap + (i % CHUNK) * inGap;
  const total = delayOf(order.length - 1);
  clock.tween(total + 1.0, (k) => { rig.pos.set(0, lerp(3.6, st0.pos[1], k), lerp(4.6, st0.pos[2], k)); rig.pitch = lerp(-0.36, st0.pitch, k); }, ease.inOut);
  order.forEach((c, i) => {
    clock.wait(delayOf(i)).then(() => {
      sfx.paper(0.05 + Math.min(0.1, c.w * 0.01), clamp(c.o.x * 0.05, -0.8, 0.8));
      if (c.id === 'stone') clock.wait(0.34).then(() => sfx.thump(0.25));
      clock.tween(c.w > 3 ? 0.85 : 0.65, (k) => { c.rise = k; }, ease.back);
    });
  });
  await clock.wait(total + 0.9);
  await lie;
  clock.tween(1.2, (k) => { S.nameMat.uniforms.opacity.value = k; });
  G.mode = 'cut'; G.cut = true;

  // ---------- 引导：左右看看，手和相机升起来 ----------
  if (skip < 1) {
    await clock.wait(0.5);
    const t1 = tips.show(platform.motionActive ? '歪一歪手机，或者左右拖一拖' : '左右拖一拖', ui().cx, H() * 0.6 + 34, 3.6);
    tips.swipe.y = H() * 0.6; clock.tween(0.4, (k) => { tips.swipe.on = k; });
    await clock.untilOr(() => G.looked, 3.4);
    tips.clear(t1); clock.tween(0.4, (k) => { tips.swipe.on = 1 - k; });
    await clock.wait(0.5);
  }
  // 这时你才低头看见自己的手：手和相机从屏幕底部升起来
  sfx.paper(0.1);
  clock.tween(0.7, (k) => { cam.handsShow = k; }, ease.back);
  await clock.wait(skip ? 0.05 : 0.8);

  // ---------- 第一张：名石上的字（剧情照片①）。对焦框落在字上晃一晃，锁不上；拍下来，心里冒出一个问题 ----------
  G.cut = false; G.mode = 'walk'; G.canCamera = true;
  if (skip < 1) tips.show(platform.hasTouch ? '左下角拖一拖，可以走动' : '方向键 / WASD 走动，拖动鼠标转头', ui().cx, H() * 0.42, 4.5);
  await clock.wait(0.4);
  if (skip < 2) {
    tips.pulse.on = 1;
    const t3 = tips.show('点一下相机，举起来', ui().cx, H() - cam.handsH * 0.78 - 26, 600);
    await clock.until(() => G.mode === 'cam');
    tips.pulse.on = 0; tips.clear(t3);
    // 举着相机还没拍到字：隔一会儿提一句
    const askStone = () => tips.show('石头上刻着字，拍下来', ui().cx, H() * 0.17, 5);
    await clock.wait(0.6); askStone();
    let seen = G.photos;
    while (!G.shotStone) {
      await clock.untilOr(() => G.shotStone || G.photos > seen, 14);
      if (G.shotStone) break;
      seen = G.photos; askStone();
    }
    tips.clearAll();
    await clock.wait(0.7);
    tips.show('这几个字，念什么？', ui().cx, H() * 0.3, 3.6, { size: 16, spacing: 4 });      // 玩家心里的疑问：对焦框锁不上，字也不认得

    // ---------- 阿姐们来了：拍下石头之后立即开始，从后池对岸走来，红姐在前池右岸蹲下取水 ----------
    const route = SISTERS.route.map((p) => P(p)), spot = { a: P(SISTERS.spot.a), b: P(SISTERS.spot.b), c: P(SISTERS.spot.c) };
    const hold = { b: null, c: null };                              // 乙、丙站着说笑的循环（stop() 停掉）
    const walkIn = async (who, key, delay) => {
      await clock.wait(delay);
      const pts = [...route.map((p) => p.clone().add(v3(SISTERS.lane[key], 0, 0))), spot[key]];      // 各走各的道，三角形
      who.at(pts[0]);
      await who.run(pts, { speed: 1.15, anim: 'walk', flip: SISTERS.walk[key] }, { clock, onStep: key === 'a' ? step : undefined });
    };
    const arrivals = ['a', 'b', 'c'].map((k, i) => walkIn(S.sis[k], k, SISTERS.gap[i]));
    sfx.loom(0.8);                                                  // 远处传来说笑和木桶声
    const beat = clock.wait(1.0);
    clock.wait(2.2).then(() => lookToward(spot.a, 3.2, -0.05));      // 镜头自己慢慢转向石阶那边（竖屏手机视野窄），她们走进画面时刚好看得见
    clock.wait(3.2).then(() => talkTo.bark('A1', 3));
    clock.wait(6.2).then(() => talkTo.bark('A2', 2.6));
    await beat; await arrivals[0];

    // 红姐在池边站住，蹲下，桶探进泉里；乙、丙站在她身后右边说笑
    A.play('stand', { clip: 'idle', loop: true, flip: 1 });
    await clock.wait(0.5);
    sfx.paper(0.1);
    A.at(spot.a); A.play('crouch', { clip: 'fetch', loop: true, flip: SISTERS.face.a });
    clock.tween(0.8, (k) => rip(SISTERS.bucket, k * 1.1));          // 桶一进水，水面起涟漪
    await Promise.all(arrivals);
    for (const k of ['b', 'c']) { S.sis[k].at(spot[k]); S.sis[k].setFlip(SISTERS.face[k]); hold[k] = S.sis[k].chat(clock, { gap: k === 'b' ? [1.4, 2.8] : [2.2, 4.0] }); }   // 乙看红姐、丙看着她们俩
    await clock.wait(1.0);

    // 等你拍下她们：相机"滴"一声，屏幕边亮起来；取水时她们一直在轻声说笑
    G.sisWaiting = true; cam.lcdHint = 1; sfx.beep();
    const askSis = () => { if (G.sisWaiting) tips.show('拍下她们', ui().cx, G.mode === 'cam' ? H() * 0.17 : H() * 0.45, 4); };
    askSis();
    (async () => {                                                  // 环境说笑，轮着重复，不卡玩家
      await clock.wait(1.5);
      while (G.sisWaiting) {
        talkTo.bark('A4', 2.6); await clock.wait(2.9);
        if (!G.sisWaiting) break;
        talkTo.bark('A5', 2.6); await clock.wait(6.5);
        if (G.sisWaiting) askSis();
      }
    })();
    await clock.until(() => G.shotSis);

    // ---------- 被发现：红姐仍蹲着，听见快门，笑着抬头；乙、丙也转过来 ----------
    G.sisWaiting = false; G.cut = true; G.canCamera = false; cam.lcdHint = 0;
    hold.b.stop(); hold.c.stop();
    A.playOnce('crouch', { clip: 'noticed', flip: SISTERS.face.a });
    reply(B); reply(C);
    await clock.wait(1.0);
    if (G.mode === 'cam') await lower(ctx);
    G.mode = 'cut';
    await clock.until(() => !G.moving);
    await talkTo.scene('noticed', 'talk');                           // 对话：接住石头的疑问 → "美女泉" → 传说和拆台 → 托付

    // ---------- 她们提着水原路回去 ----------
    await talkTo.scene('leave');
    clock.tween(2.6, (k) => rip(SISTERS.bucket, 1.1 * (1 - k)), ease.lin);           // 涟漪慢慢散
    A.play('stand', { clip: 'idle', loop: true, flip: -1 });                         // 起身：桶已满，提起来
    await clock.wait(0.5);
    const walkOut = async (who, key, delay) => {
      await clock.wait(delay);
      const gone = clock.wait(0.8).then(() => clock.tween(3.2, (k) => who.setOpacity(1 - k), ease.inOut));      // 走远的时候渐渐淡掉，不是突然不见
      who.run([spot[key], ...[...route].reverse().map((p) => p.clone().add(v3(SISTERS.lane[key], 0, 0)))], { speed: 1.0, anim: 'back', flip: 1 }, { clock, onStep: key === 'a' ? step : undefined });      // 离开时换成背影走路
      await gone;                                                   // 淡完就算离开，不等她在看不见的地方走完全程（小狗马上就来）
      who.show(false); who.setOpacity(1); who.play('stand');        // 换个动作，路上的动画自己停掉
    };
    await Promise.all([walkOut(B, 'b', 0), walkOut(C, 'c', 0.2), walkOut(A, 'a', 0.5)]);      // 也是并排着走，不排成一列
    sfx.setWater(0.035);
    await clock.wait(0.3);
    G.cut = false; G.mode = 'walk'; G.canCamera = true;
  }

  // ---------- 第二张：怪事。一只小狗跑到泉边喝水 ----------
  G.dogBusy = true;
  const drink = P(SPOTS.drink), dogIn = PATHS.dogIn.map((p) => P(p));
  dog.at(dogIn[0]);
  lookToward(dogIn[2], 1.6);                                  // 镜头先转向名石后面的路，狗从那边跑来
  await dog.run([...dogIn, drink], { speed: skip > 1 ? 40 : 6.5 }, { clock, onStep: step });
  const trail = pawTrail(world, PATHS.paws1.map((p) => P(p)));
  dog.setShadow(true);
  dog.play('drink', { flip: 1, loop: true }); dog.placeReflection(0.36);   // 脚退到石阶上，倒影仍落在原来的水面
  clock.tween(0.8, (k) => { dog.reflAmt = k; rip(SPOTS.sip, k); });
  G.dogDrinking = true; G.dogBusy = false; G.next = 1;
  // 镜头自己转回来、微微朝小狗低下去一点，水里的倒影才进得了取景（玩家自己拖过就不再动）
  lookToward(drink, 1.6, -0.07);
  const showPaws = async (list, gapT = 0.09) => { for (const m of list) { clock.tween(0.3, (k) => { m.material.uniforms.opacity.value = k; }); await clock.wait(gapT); } };
  showPaws(trail);
  // 相机"滴"了一声，屏幕边上亮起来：它看见了眼睛看不见的
  clock.wait(1.2).then(() => { if (G.dogDrinking) { cam.lcdHint = 1; if (G.mode === 'walk') sfx.beep(); } });
  let t4 = null;
  clock.wait(4.5).then(() => { if (G.station === 0 && G.dogDrinking && G.mode === 'walk') { const s = world.toScreen(P(PATHS.paws1[1])); t4 = tips.show('跟着脚印走近些', clamp(s.x, 90, ctx.vp.W - 90), s.y - 30, 4); } });
  await clock.until(() => G.shotRefl);
  tips.clear(t4);

  // ---------- 它抬头看了看你，过来蹭一下你的手 ----------
  G.dogDrinking = false; G.dogBusy = true; G.next = null; cam.lcdHint = 0; G.cut = true; G.canCamera = false;
  await clock.wait(0.5);
  clock.tween(0.5, (k) => { dog.reflAmt = 1 - k; rip(SPOTS.sip, 1 - k); });
  await dog.playOnce('lookup', { flip: -1 });                // 抬头，眼神转向玩家，停在最后一帧
  await clock.wait(0.8);
  if (G.mode === 'cam') await lower(ctx);
  G.mode = 'cut';
  await clock.until(() => !G.moving);
  const door = S.spots.door;
  const [leftBank, rightBank] = PATHS.frontBank.map((p) => P(p));
  const yaw = rig.totalYaw, near = v3(rig.pos.x - Math.sin(yaw) * 2.15 + Math.cos(yaw) * 0.5, 0, rig.pos.z - Math.cos(yaw) * 2.15 - Math.sin(yaw) * 0.5);
  // 镜头前的落点可能在池里。池前停在岸上，两侧则从池前转入岸边。
  const onSide = near.x <= leftBank.x || near.x >= rightBank.x;
  near.z = Math.max(near.z, onSide ? door.z : leftBank.z);
  const bankTurn = near.z < leftBank.z ? [v3(near.x, 0, leftBank.z)] : [];
  await dog.run([drink, ...PATHS.around.map((p) => P(p)), ...bankTurn, near], { speed: 5.2 }, { clock, onStep: step });
  const nuzzle = dog.playOnce('nuzzle', { flip: -1, fps: 9 });   // 眯眼，用脸颊蹭一下你的手
  clock.wait(0.4).then(() => { cam.nudge.v -= 14; cam.nudgeY.v -= 6; });
  clock.wait(0.75).then(() => { cam.nudge.v += 10; });
  await nuzzle;
  sfx.paper(0.07);
  await clock.wait(0.35);

  // ---------- 它跑向第一户人家，在门口回头等你。留下一串湿脚印，往左拐 ----------
  const doorApproach = P(PATHS.doorApproach);
  const toDoor = near.x <= leftBank.x ? [near, doorApproach] : [near, ...bankTurn, leftBank, doorApproach];
  const wet = pawTrail(world, [...toDoor, door], true);
  showPaws(wet, 0.12);
  clock.tween(1.4, (k) => { rig.lookYaw = lerp(rig.lookYaw, 0.2, k); rig.lookPitch = lerp(rig.lookPitch, -0.04, k); });
  await dog.run(toDoor, { speed: 5.6 }, { clock, onStep: step });
  await dog.run([doorApproach, door], { speed: 2.1, anim: 'walk' }, { clock, onStep: step });   // 最后几步放慢成走
  dog.setShadow(false);
  dog.playOnce('lookback', { flip: -1, clip: 'lookback' }).then(() => dog.play('wag', { flip: -1, loop: true }));   // 停步回头看你有没有跟上，然后原地摇尾巴等
  G.cut = false; G.mode = 'walk'; G.canCamera = true; G.next = 2; G.dogBusy = false;
  let t5 = null;
  clock.wait(3).then(() => { if (G.station !== 2 && !G.moving) t5 = tips.show('它在等你 · 点一下跟上', ui().cx, H() * 0.5, 5); });
  await clock.until(() => G.station === 2);
  tips.clear(t5);
  await clock.wait(0.5);
  await dog.playOnce('rest', { flip: -1 });                // 你到了：它在门口坐下，尾巴贴地，最后抬眼看你
  await clock.wait(0.8);
  tips.show('序｜美女泉 · 完', ui().cx, H() * 0.12, 1e6, { size: 19, spacing: 8 });
  G.again = tips.show('再走一遍', ui().cx, H() * 0.12 + 40, 1e6, { size: 13, spacing: 5 });
  G.free = true;
}
