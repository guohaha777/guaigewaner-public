// 换章：拐个弯儿。
//
// 一章结束，小狗往下一个地方跑，钻进一排晾着的布后面；玩家跟上去（点一下，或者自己走到布跟前），
// 镜头走向布、往左转；布从镜头前扫过，盖满屏幕的那一下把世界换成下一章；
// 布扫开时，新地方的纸卡正从远到近一张张立起来（和开屏同一个动作），镜头把这个弯转完。
// 最后浮出新一章的章名牌。没有黑屏，也没有"下一章"按钮。
//
// 上一章要给一个出口：map.exit(ctx, scene) —— 小狗怎么带路、玩家跟上以后镜头往哪走；返回 { to: 走到哪（世界坐标）, turn: 走到时再往左转多少（弧度） }。
// 出口也可以返回 { via: async (ctx, 下一章) => … }：这一次不穿布，整段过场由它自己演（每次换章扫过镜头的东西可以不一样）。
// 下一章要给一个入口：map.entry —— 到了以后站在哪、朝哪（{ pos, yaw, pitch }），通常就是它场景原图的机位。
import { THREE } from '../render/gl.js';
import { lerp, ease } from '../core/math.js';
import { lower } from './photo.js';
import { mountChapter, prewarm } from '../app/chapters.js';
import { fold, unfold } from '../world/unfold.js';
import { ClothWipe } from '../ui/cloth-wipe.js';
import { showChapterPlate } from '../ui/chapter-plate.js';

// 布用哪张图：下一章的包里有一块落了灰的布（tools/build_chapter1_assets.py 的 cloth_dusty）
const CLOTH = 'cloth_dusty';

// 镜头走一段：位置、朝向一起慢慢变，带一点走路的起伏
function walkCam(clock, rig, { from, to, yaw0, yaw1, pitch0, pitch1, dur }) {
  return clock.tween(dur, (k, p) => {
    rig.pos.lerpVectors(from, to, k); rig.yaw = lerp(yaw0, yaw1, k); rig.pitch = lerp(pitch0, pitch1, k);
    rig.lookYaw = 0; rig.lookPitch = 0;
    const env = Math.sin(p * Math.PI);
    rig.bob = Math.sin(p * Math.PI * 4) * 0.03 * env; rig.sway = Math.sin(p * Math.PI * 2) * 0.012 * env;
  }, ease.inOut);
}

// nextChapter：下一章（loadChapter 的结果，可以是还没载完的 Promise）
export async function turnCorner(ctx, nextChapter) {
  const { clock, hud, state: G, sfx, config } = ctx, from = ctx.chapter;

  // 1. 上一章的出口（小狗带路、等你跟上）；同时把下一章的贴图悄悄传上显卡
  const ready = Promise.resolve(nextChapter).then(async (ch) => { await prewarm(ctx, ch); return ch; });
  const pass = await from.map.exit(ctx, ctx.scene);
  const ch = await ready;
  // 上一章自己定了怎么过去（比如第一章 → 第二章：穿过甘蔗地，见 maps/chapter1/exit.js）：整段交给它，它负责把世界换成 ch
  if (pass.via) { await pass.via(ctx, ch); G.cut = false; return ch; }

  // 2. 镜头走向布、往左转；快碰到布时，布从左边扫进来盖满
  G.mode = 'cut'; G.cut = true; G.canCamera = false;
  if (hud.camera.camT > 0) await lower(ctx);
  G.mode = 'cut';
  const r = from.world.rig, start = r.pos.clone(), yaw0 = r.yaw + r.lookYaw, pitch0 = r.pitch + r.lookPitch;
  const dir = pass.to.clone().sub(start), face = Math.atan2(-dir.x, -dir.z);
  const to = new THREE.Vector3(pass.to.x, start.y, pass.to.z);
  const wipe = new ClothWipe(hud.layer, ch.world.tex[CLOTH], ch.world.manifest[CLOTH].w / ch.world.manifest[CLOTH].h);
  const walk = walkCam(clock, r, { from: start, to, yaw0, yaw1: face + pass.turn, pitch0, pitch1: -0.02, dur: 1.7 });
  await clock.wait(0.95);
  sfx.paper(0.16, -0.4);
  await wipe.cover(clock);
  await walk;

  // 3. 布盖满屏幕：换成下一章。新地方的纸卡先全躺着
  fold(ch.world);
  mountChapter(ctx, ch);
  const e = ch.map.entry, r2 = ch.world.rig, at = new THREE.Vector3(...e.pos);
  const back = new THREE.Vector3(Math.sin(e.yaw - 0.35), 0, Math.cos(e.yaw - 0.35)).multiplyScalar(1.4).add(at);   // 从入口身后一点点走进来
  r2.pos.copy(back); r2.yaw = e.yaw - 0.35; r2.pitch = e.pitch;
  ch.world.update(0, clock.t, { gx: 0, gy: 0 });

  // 4. 布扫开：纸卡从远到近立起来，镜头接着把弯转完
  sfx.paper(0.12, 0.4);
  const rising = unfold(ctx, ch.world, { fast: config.skip > 0 });
  const settle = walkCam(clock, r2, { from: back, to: at, yaw0: e.yaw - 0.35, yaw1: e.yaw, pitch0: e.pitch, pitch1: e.pitch, dur: 1.6 });
  await wipe.uncover(clock);
  wipe.dispose();
  await settle; r2.bob = 0; r2.sway = 0;
  await rising;

  // 5. 章名牌
  if (ch.map.plate) await showChapterPlate(ctx, ch.map.plate, { hold: config.skip ? 0.3 : 2.2 });
  G.cut = false;
  return ch;
}
