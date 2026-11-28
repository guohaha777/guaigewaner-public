// 地图注册表，和玩家一章接一章走的顺序。
// 加一张新地图：写好 maps/xxx/index.js（形状见 prologue/index.js），在 MAPS 里登记，CHAPTERS 定顺序。
import { map as prologue } from './prologue/index.js';
import { map as chapter1 } from './chapter1/index.js';
import { map as chapter2 } from './chapter2/index.js';
import { map as chapter3 } from './chapter3/index.js';

const MAPS = { prologue, chapter1, chapter2, chapter3 };
const CHAPTERS = [
  prologue,
  chapter1,
  chapter2,
  chapter3,
  { id: 'chapter4', title: '肆 · 最远的那一家' },
  { id: 'chapter5', title: '伍 · 合作社' },
  { id: 'epilogue', title: '尾声 · 村口' },
];

// 故事的顺序：上一章的出口（map.exit）接下一章的入口（map.entry），中间穿过晾着的布（features/turn-corner.js）
export const SEQUENCE = CHAPTERS.filter(({ id }) => MAPS[id]).map(({ id }) => id);

export function chapterEntries(progress) {
  return CHAPTERS.map(({ id, title }, i) => {
    const released = MAPS[id];
    const playable = released && (i === 0 || progress.isDone(id) || progress.isDone(CHAPTERS[i - 1].id));
    const status = playable ? '' : (released ? '待解锁' : '未开放');
    return { id, title, status };
  });
}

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
