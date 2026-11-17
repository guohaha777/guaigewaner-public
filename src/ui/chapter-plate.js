// 章名牌：到了一个新地方，浮出一块竖版的白牌子（和开屏织锦上那块是同一个样子、同一种排版），停一会儿就淡掉。
// 不挡路：牌子浮在天上（画面上部），不压房子和门；出现时玩家正在看纸卡立起来，淡掉以后才开始走。
import { titleCanvas } from './loading.js';
import { solidCanvas } from '../render/procedural.js';
import { ease, smooth } from '../core/math.js';

export async function showChapterPlate({ hud, clock }, plate, { hold = 2.4 } = {}) {
  const L = hud.layer, { H, ui } = L.vp, d = L.dpr;
  const ph = Math.round(Math.min(H * 0.24, ui.w * 0.52)), pw = Math.round(ph * 0.66);
  const board = L.sprite(solidCanvas('#ffffff'), pw, ph, 70, { a: 0 });
  const t = titleCanvas(pw, ph, d, plate), text = L.sprite(t.canvas, pw, ph, 71, { a: 0 });
  for (const s of [board, text]) { s.x = ui.cx; s.y = Math.max(ui.top + 20 + ph / 2, H * 0.19); }
  const total = 0.7 + hold + 0.8;
  await clock.tween(total, (_, p) => {
    const tt = p * total, k = ease.out(smooth(0, 0.7, tt)) * (1 - smooth(total - 0.8, total, tt));
    board.a = 0.93 * k; board.s = 0.94 + 0.06 * k;
    text.a = smooth(0.25, 0.9, tt) * (1 - smooth(total - 0.8, total, tt)); text.s = board.s;
  }, ease.lin);
  for (const s of [board, text]) { s.a = 0; s.mesh.visible = false; L.scene.remove(s.mesh); s.mat.uniforms.map.value.dispose(); s.mat.dispose(); }
  L.sprites = L.sprites.filter((s) => s !== board && s !== text);
}
