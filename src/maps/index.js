// 地图注册表。加一张新地图：写好 maps/xxx/index.js（形状见 prologue/index.js），在这里登记。
import { map as prologue } from './prologue/index.js';

const MAPS = { prologue };

export function getMap(id) {
  const m = MAPS[id];
  if (!m) throw new Error(`没有这张地图：${id}`);
  return m;
}
export const mapIds = () => Object.keys(MAPS);
