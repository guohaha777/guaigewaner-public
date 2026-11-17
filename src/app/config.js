// 全局配置和调试开关。别的地方不要直接读 URL，统一从这里拿。
import { platform } from '../platform/index.js';

const q = (k) => platform.query(k);
const flag = (k) => { const v = q(k); return v !== null && v !== '0' && v !== 'false'; };

export const config = {
  // ---- 调试开关（地址后加 ?xxx=1）----
  skip: Number(q('skip') || 0),    // 1 跳过开场的引导，2 直接到小狗喝水（跳过名石和阿姐），3 直接到序章的结尾（小狗在第一户人家门口）
  sound: flag('sound'),            // 默认不出声：现在只评画面和交互
  talk: q('talk') !== '0',         // 默认开：红姐和阿姐的字条对话（序章的故事靠它）。?talk=0 关掉，只看画面和交互
  ref: flag('ref'),                // 对位模式：机位和视野与场景原图一致，方便叠图比较
  still: flag('still'),            // 连草木的微风也关掉
  loadMin: Number(q('loadmin') || 2.6), // 加载页至少织多久（秒），本地太快会看不到
  set: q('set') || 'paper',        // 序章素材包用哪一套（assets/<set>/，见 app/assets.js）

  // ---- 移动 ----
  walk: { speed: 2.1, radius: 0.32 },   // 走路速度（米/秒）、人的半径（碰到建筑和水的距离）

  // ---- 镜头与适配 ----
  design: { aspect: 9 / 16 },      // 设计框：手机竖屏。界面永远排在这个框里
  fov: { max: 66, min: 30, hCap: 66 }, // 竖直视野上限/下限；横向视野上限（度），宽屏靠它收紧，不露出画外
  look: { yaw: 0.62, up: 0.2, down: 0.4, soft: 0.2 }, // 视角的最远范围（弧度，正对村子为 0）：左右各约 35°，向上 11°，向下 23°。越靠近边界越拖不动（橡皮筋），不会转到画面变形的角度
};

if (config.ref) config.fov.hCap = 62;   // 对位模式：横向视野和原图一致

