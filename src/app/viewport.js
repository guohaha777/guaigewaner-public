// 多尺寸适配：手机优先，平板、电脑、手机横屏都走同一套规则。
//
// 规则：
//  1. 画布永远铺满整个窗口（满铺）。
//  2. 界面（相机、字条、提示、标题）排在"设计框"里：全高、宽度不超过 9:16，居中。
//     手机上设计框就是整个屏幕；平板、电脑、手机横屏时两侧是纸岛外的留白，界面不会拉宽。
//  3. 镜头：竖直视野取手机的值；窗口越宽，视野反过来收窄，让横向视野不超过 hCap，
//     这样宽屏看到的是"拉近的一段"而不是"拉开的一片"，不会露出画外。
import { config } from './config.js';
import { clamp } from '../core/math.js';

const RAD = Math.PI / 180;

export function computeViewport(W, H, insets = {}) {
  const aspect = W / H;
  const uw = Math.min(W, H * config.design.aspect);
  const ui = {
    x: (W - uw) / 2, w: uw, cx: W / 2, h: H,
    top: insets.top || 0, bottom: insets.bottom || 0,
  };
  const hCap = config.fov.hCap * RAD;
  const vByWidth = (2 * Math.atan(Math.tan(hCap / 2) / aspect)) / RAD;
  const vfov = clamp(Math.min(config.fov.max, vByWidth), config.fov.min, config.fov.max);
  const hfov = (2 * Math.atan(Math.tan((vfov * RAD) / 2) * aspect)) / RAD;
  const kind = aspect < 0.62 ? 'phone' : aspect < 1.05 ? 'tablet' : 'wide';
  return { W, H, aspect, ui, vfov, hfov, kind };
}
