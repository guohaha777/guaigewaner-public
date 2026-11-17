// 地图注册表，和玩家一章接一章走的顺序。
// 加一张新地图：写好 maps/xxx/index.js（形状见 prologue/index.js），在 MAPS 里登记；要接在故事里，再放进 SEQUENCE。
import { map as prologue } from './prologue/index.js';
import { map as chapter1 } from './chapter1/index.js';

const MAPS = { prologue, chapter1 };

// 故事的顺序：上一章的出口（map.exit）接下一章的入口（map.entry），中间穿过晾着的布（features/turn-corner.js）
export const SEQUENCE = ['prologue', 'chapter1'];

export function getMap(id) {
  const m = MAPS[id];
  if (!m) throw new Error(`没有这张地图：${id}`);
  return m;
}
export const mapIds = () => Object.keys(MAPS);

// 下一章是哪张（没有了就是 null）。只有给了出口的地图才接得下去
export function nextMapId(id) {
  const i = SEQUENCE.indexOf(id), next = i >= 0 ? SEQUENCE[i + 1] : null;
  return next && MAPS[id].exit ? next : null;
}
