// 第一章的出口：点引导看向榕树，走近时收起聊天气泡，然后可以散步拍照或点蓝布去田边。
// 点布后接原来的换章过场：经过石桌，穿过甘蔗地，最后一排甘蔗在第二章里折开。
import { THREE } from '../../render/gl.js';
import { clamp } from '../../core/math.js';
import { lower } from '../../features/photo.js';
import { glide } from '../../features/camera-moves.js';
import { walkTo } from '../../features/walk.js';
import { Cutscene } from '../../features/cutscene.js';
import { mountChapter } from '../../app/chapters.js';
import { CaneWipe } from '../../ui/cane-wipe.js';
import { showChapterPlate } from '../../ui/chapter-plate.js';
import { chipCanvas } from '../../ui/art.js';
import { END_TEXT, EXIT, NEARER, STATIONS } from './layout.js';
import { GOSSIP_LINES, HINTS } from './content.js';

const CANE = 'cane_wall';                      // 下一章的包里那条甘蔗墙
const CLOTH = 'banyan_rack';
const v3 = (p) => new THREE.Vector3(...p);
const yawTo = (from, to) => Math.atan2(-(to[0] - from[0]), -(to[2] - from[2]));      // 从 from 看向 to 要朝哪（向左为正）

export async function runExit(ctx, S) {
  const { clock, hud, state: G, config } = ctx, dog = S.dog;
  const stroll = ctx.onTapGround;
  G.next = null;
  ctx.onTapGround = () => true;
  hud.tips.clearAll();
  await clock.wait(config.skip ? 0.6 : 2.6);                          // "壹｜老屋 · 完"先停一会儿
  G.dogBusy = true;
  // 小狗在榕树右边的巷口探出头，回头看你
  const mouth = v3(EXIT.mouth);
  dog.at(mouth); dog.setOpacity(0); dog.show(true); dog.setShadow(true);
  dog.play('sit', { clip: 'sit', loop: true, flip: -1 });
  clock.tween(0.7, (k) => dog.setOpacity(k));

  await waitForBanyanCue(ctx);
  const gossip = S.gossip;
  await approachBanyan(ctx, S);
  await waitAtCloth(ctx, stroll);
  return { via: (c, ch) => throughCane(c, S, ch, gossip) };
}

async function waitForBanyanCue(ctx) {
  const { clock, hud, state: G, world } = ctx, layer = hud.layer;
  const w = 78, h = 24;
  const anchor = v3(EXIT.banyanCue);
  const cue = layer.sprite(chipCanvas(HINTS.banyan, { s: layer.dpr, w, h, size: 12 }), w, h, 53, { a: 0 });
  let chosen = false;
  ctx.onTapGround = (x, y) => {
    if (cue.a > 0.3 && cue.hit(x, y, 12)) chosen = true;
    return true;
  };
  await clock.until(() => {
    if (chosen) return true;
    const { W, H } = ctx.vp, point = world.toScreen(anchor);
    let x = point.x;
    if (!point.front) {
      const { pos, totalYaw } = world.rig;
      x = yawTo([pos.x, pos.y, pos.z], EXIT.banyanCue) < totalYaw ? W : 0;
    }
    // 榕树在画外时把入口留在同侧边缘，仍然可以点它转过去。
    cue.x = clamp(x, w / 2 + 16, W - w / 2 - 16);
    cue.y = clamp(point.front ? point.y + 18 : H * 0.42, H * 0.24, H * 0.7);
    cue.a = G.mode === 'walk' && !G.moving && !hud.album.blocking ? 1 : 0;
    return false;
  });
  ctx.onTapGround = null;
  layer.scene.remove(cue.mesh);
  layer.sprites = layer.sprites.filter((sprite) => sprite !== cue);
  cue.mat.uniforms.map.value.dispose();
  cue.mat.dispose();
}

async function approachBanyan(ctx, S) {
  const { clock, state: G, config, hud, world } = ctx;
  const { dialogue: dlg, tips } = hud, { rig } = world;
  const table = EXIT.hush, near = STATIONS[NEARER];
  const listeningDistance = Math.hypot(near.pos[0] - table[0], near.pos[2] - table[2]);
  const isNear = () => Math.hypot(rig.pos.x - table[0], rig.pos.z - table[2]) <= listeningDistance + 0.05;

  tips.clearAll();
  G.moving = true;
  G.canCamera = false;
  const from = [rig.pos.x, rig.pos.y, rig.pos.z];
  await glide(clock, rig, { yaw: yawTo(from, table), pitch: near.pitch, dur: config.skip ? 0.1 : 0.8 });
  G.moving = false;

  const alreadyNear = isNear();
  let listening = true;
  const talk = async () => {
    if (!config.talk || config.skip) return;
    dlg.skipping = false;
    dlg.skipOk = false;
    for (const [i, line] of GOSSIP_LINES.entries()) {
      if (!listening) break;
      const card = world.cards[line.speaker];
      const head = card.group.position.clone().add(v3([0, card.sink + card.h * 0.92, 0]));
      dlg.open(head);
      const last = i === GOSSIP_LINES.length - 1;
      await dlg.say(line.text, { auto: last && !alreadyNear ? Infinity : 2.4, silent: true, passive: true });
    }
  };
  const speaking = talk();
  if (alreadyNear) {
    await speaking;
  } else {
    const hint = tips.show(HINTS.nearer, ctx.vp.ui.cx, ctx.vp.H * END_TEXT.titleY + END_TEXT.hintOffset, 600);
    ctx.onTapGround = () => {
      const far = Math.hypot(near.pos[0] - rig.pos.x, near.pos[2] - rig.pos.z);
      walkTo(ctx, NEARER, config.skip ? 0.15 : clamp(far / 3.4, 1.25, 4));
      return true;
    };
    await clock.until(() => {
      const { ui, H } = ctx.vp;
      hint.sp.x = ui.cx;
      hint.sp.y = H * END_TEXT.titleY + END_TEXT.hintOffset;
      return isNear();
    });
    tips.clear(hint);
  }
  listening = false;
  ctx.onTapGround = () => true;
  dlg.dismiss();
  dlg.close();
  S.gossip = () => {};
  for (const card of S.gossipers) card.setFrame(0);
  await Promise.all([speaking, clock.wait(0.3)]);
  dlg.skipOk = true;
  dlg.skipping = false;
  await clock.until(() => !G.moving);
  G.canCamera = true;
}

async function waitAtCloth(ctx, stroll) {
  const { clock, hud, state: G, world } = ctx, { tips } = hud;
  const rack = world.cards[CLOTH], anchor = rack.group.position.clone();
  anchor.y += rack.sink + rack.h * 0.7;
  const toField = tips.show(HINTS.field, 0, 0, 1e6);
  const toStroll = tips.show(HINTS.stroll, 0, 0, 1e6, { size: 13 });
  const width = Math.max(toField.sp.w, toStroll.sp.w);
  let go = false, visible = false;
  clock.until(() => {
    if (go) return true;
    const { W, H, ui } = ctx.vp, cloth = world.toScreen(anchor);
    const clothInView = cloth.front && cloth.x >= 0 && cloth.x <= W && cloth.y >= 0 && cloth.y <= H;
    visible = G.mode === 'walk' && !hud.album.blocking && clothInView;
    const scale = Math.min(1, (ui.w - 24) / width), y = H * END_TEXT.titleY + END_TEXT.hintOffset;
    Object.assign(toField.sp, { x: ui.cx, y, s: visible ? scale : 0 });
    Object.assign(toStroll.sp, { x: ui.cx, y: y + END_TEXT.lineGap * scale, s: visible ? scale : 0 });
    return false;
  });
  ctx.onTapGround = (x, y) => {
    if (visible && (toField.sp.hit(x, y, 10) || world.pick(x, y, [CLOTH]))) {
      Object.assign(G, { mode: 'cut', cut: true, canCamera: false });
      return (go = true);
    }
    return stroll?.(x, y);
  };
  await clock.until(() => go);
  tips.clear(toField);
  tips.clear(toStroll);
  ctx.onTapGround = null;
}

// 点布后：路过石桌 → 穿过甘蔗 → 换到第二章 → 它自己亮相。
async function throughCane(ctx, S, ch, gossip) {
  const { clock, hud, state: G, sfx, config, world } = ctx, tips = hud.tips, dog = S.dog, rig = world.rig;
  G.mode = 'cut'; G.cut = true; G.canCamera = false; G.free = false;
  if (hud.camera.camT > 0) await lower(ctx);
  G.mode = 'cut';
  tips.clearAll(true);
  const cut = new Cutscene(ctx), cc = cut.clock;
  if (config.skip) cut.skip();
  const step = (pan) => sfx.patter(pan);

  // 它先钻进巷子里去了
  dog.run([v3(EXIT.mouth), v3(EXIT.into)], { speed: cut.speed(4.6) }, { clock: cc, onStep: step }).then(() => dog.show(false));

  const far = Math.hypot(EXIT.pass[0] - rig.pos.x, EXIT.pass[2] - rig.pos.z);
  await glide(cc, rig, { to: EXIT.pass, yaw: yawTo(EXIT.pass, EXIT.hush), pitch: -0.02, dur: clamp(far / 7.5, 0.9, 2.0) });
  S.gossip = gossip;
  // 朝巷口走：快到的时候第一排甘蔗从左边扫进来
  const wipe = new CaneWipe(hud.layer, ch.world.tex[CANE], ch.world.manifest[CANE].w / ch.world.manifest[CANE].h);
  const toLane = glide(cc, rig, { to: EXIT.toward, yaw: yawTo(EXIT.toward, EXIT.mouth) + 0.3, pitch: -0.02, dur: 1.5 });
  await cc.wait(0.85);
  sfx.paper(0.16, -0.4);
  await wipe.cover(cc, 0.65);
  await toLane;
  sfx.clack(0.8, -0.3);                                               // 咔哒：第一排

  // 甘蔗盖满屏幕：换成第二章（纸卡先躺着，面前立着最后一排甘蔗）
  ch.map.enter.prepare(ctx, ch);
  mountChapter(ctx, ch);
  ch.world.update(0, clock.t, { gx: 0, gy: 0 });

  // 第一排往右扫出去，后面还有一排；第二排往左扫出去，露出田边立着的最后一排
  await wipe.first(cc, 0.85);
  sfx.clack(0.9, 0.2);                                                // 咔哒：第二排
  await wipe.second(cc, 0.85);
  wipe.dispose();
  // 第三排由第二章自己折开：草甸铺开，织机声停
  await ch.map.enter.open(ctx, ch, cc);
  cut.end();
  if (ch.map.plate) showChapterPlate(ctx, ch.map.plate, { hold: config.skip ? 0.3 : 2.0 });      // 章名牌浮在天上，不等它
}
