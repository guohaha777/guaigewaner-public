// 序章的出口：序章结束以后，小狗带你去下一个地方。
//
//   "序｜美女泉 · 完"停一会儿 → 小狗起身，回头看你一眼，沿着晾架走过去，钻到晾着的布后面 → 等你跟上（点一下，或者自己走到布跟前）
//   → 返回穿过去的路线，剩下的（穿过布、拐弯、换到第一章）在 features/turn-corner.js
//
// 序章本身的流程（flow.js）不动：它结束在小狗坐在门口、"序｜美女泉 · 完"。
import { EXIT, STATIONS } from './layout.js';
import { fold, unfold } from '../../world/unfold.js';

export async function runExit(ctx, S) {
  const { clock, hud, state: G, world, sfx, config } = ctx, tips = hud.tips, dog = S.dog, P = S.P;
  const step = (pan) => sfx.patter(pan);
  await clock.wait(config.skip ? 0.8 : 2.6);                        // "序｜美女泉 · 完"先停一会儿
  tips.clearAll(true); G.again = null; G.free = false; G.dogBusy = true;

  // 小狗起身，回头看你一眼，沿着晾架走过去，钻到布后面
  const path = EXIT.dog.map((p) => P(p));
  await dog.playOnce('lookback', { flip: -1, clip: 'lookback' });
  await dog.run([dog.position.clone(), path[0], path[1]], { speed: 2.0, anim: 'walk' }, { clock, onStep: step });
  await dog.run(path.slice(1), { speed: 3.4 }, { clock, onStep: step });
  dog.show(false);                                                  // 走远了（下一章它已经在前面了）

  // 等你跟上：点一下，或者自己走到布跟前
  const through = P(EXIT.through), rig = world.rig;
  let go = false, tip = null;
  ctx.onTapGround = () => (go = true);
  clock.wait(1.2).then(() => { if (!go) tip = tips.show('它钻到布后面去了 · 点一下跟上', ctx.vp.ui.cx, ctx.vp.H * 0.5, 600); });
  await clock.until(() => go || Math.hypot(rig.pos.x - through.x, rig.pos.z - through.z) < 1.6);
  tips.clear(tip); ctx.onTapGround = null;
  return { to: through, turn: EXIT.turn };
}

// 调试（?skip=3）：跳过序章，直接摆成序章结尾的样子——小狗坐在第一户人家门口，你站在门前
export async function skipToEnd(ctx, S) {
  const { clock, hud, state: G, world } = ctx, dog = S.dog, st = STATIONS[2];
  G.startTap = true;
  await clock.until(() => G.mode === 'title');
  hud.loading.reveal();
  fold(world); unfold(ctx, world, { fast: true });
  S.nameMat.uniforms.opacity.value = 1;
  world.rig.pos.set(...st.pos); world.rig.yaw = st.yaw; world.rig.pitch = st.pitch;
  hud.camera.handsShow = 1;
  dog.at(S.spots.door); dog.show(true); dog.play('rest', { flip: -1, loop: false });
  Object.assign(G, { mode: 'walk', cut: false, canCamera: true, station: 2, free: true, dogBusy: false });
  hud.tips.show('序｜美女泉 · 完', ctx.vp.ui.cx, ctx.vp.H * 0.12, 1e6, { size: 19, spacing: 8 });
}
