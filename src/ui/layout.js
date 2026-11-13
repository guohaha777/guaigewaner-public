// 界面的响应式布局：控件放在哪、取景框能用多大的地方，全在这一处算（纯计算，不画东西）。
//
// 两种排法：
//   竖屏（手机竖着拿、平板竖着）：控件在底部，取景框在上面——排在"设计框"（9:16 的居中一列）里
//   横屏（手机横过来、电脑、宽屏）：控件排到右边一条竖栏里（快门在中间），取景框撑满左边剩下的地方
//                                 ——不再把取景框塞进一条窄列里
// 加新的界面（相册、物件收集……）需要位置，也从这里拿，这样两种屏幕不会各写一套。
//
// 用法：const lay = uiLayout(vp);  lay.controls.shutter / lay.stage / lay.albumBtn ...
import { clamp } from '../core/math.js';

export function uiLayout(vp) {
  const { W, H, ui } = vp;
  const inset = { top: ui.top || 0, bottom: ui.bottom || 0, left: ui.left || 0, right: ui.right || 0 };
  return W >= H ? landscape(W, H, inset) : portrait(vp, inset);
}

// 竖屏：控件在底部。上面一行是横竖/比例，下面一行是 左：缩略图  中：快门  右：放下相机
function portrait({ W, H, ui }, inset) {
  const sy = H - 62 - inset.bottom * 0.5, sp = Math.min(108, ui.w * 0.28), toolY = sy - 70;
  const top = Math.max(H * 0.07, inset.top + 16);
  return {
    mode: 'portrait', W, H, inset,
    // 内容（相册、字条）的版心：设计框
    page: { x: ui.x, w: ui.w, cx: ui.cx },
    stage: { x: ui.x + ui.w * 0.05, y: top, w: ui.w * 0.9, h: toolY - 34 - top },
    controls: {
      shutter: { x: ui.cx, y: sy }, thumb: { x: ui.cx - sp, y: sy }, lower: { x: ui.cx + sp, y: sy },
      orient: { x: ui.cx - 40, y: toolY }, ratio: { x: ui.cx + 40, y: toolY },
    },
    albumBtn: { x: ui.x + ui.w - 34, y: inset.top + 34 },                 // 竖屏：右上角（右下角会压在手上）
    handsW: Math.min(ui.w * 1.06, 450),
    zoomBadge: { dx: 38, dy: 24 },
  };
}

// 横屏 / 电脑：右边一条竖栏。从上到下：比例 · 缩略图 · 快门 · 横竖 · 放下相机。矮屏幕上间距收紧
function landscape(W, H, inset) {
  const railW = clamp(H * 0.3, 84, 130), rx = W - inset.right - railW / 2 - 8, cy = H / 2;
  const u = Math.min(1, (H - inset.top - inset.bottom - 40) / 430);
  const left = inset.left + 20, top = Math.max(16, inset.top + 12), bottom = Math.max(16, inset.bottom + 12);
  const stageW = rx - railW / 2 - 12 - left;
  const pageW = Math.min(W - inset.left - inset.right - 48, 1000);
  return {
    mode: 'landscape', W, H, inset,
    page: { x: W / 2 - pageW / 2, w: pageW, cx: W / 2 },
    stage: { x: left, y: top, w: stageW, h: H - top - bottom },
    controls: {
      shutter: { x: rx, y: cy }, thumb: { x: rx, y: cy - 118 * u }, ratio: { x: rx, y: cy - 190 * u },
      orient: { x: rx, y: cy + 112 * u }, lower: { x: rx, y: cy + 184 * u },
    },
    albumBtn: { x: W - inset.right - 34, y: H - inset.bottom - 40 },      // 横屏：右下角（手在中间，不重叠）
    handsW: clamp(Math.min(H * 0.62, W * 0.4), 200, 450),
    zoomBadge: { dx: 38, dy: 24 },
  };
}
