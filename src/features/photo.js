// 拍照：举起相机、放下、截图、快门。
// 没有故事的地方：拍到的就是取景的那一块。取景相机比肉眼多看一层（LAYER.LENS），
// 所以相机里的东西（比如水里的狗纹）会留在照片上。
import { THREE } from '../render/gl.js';
import { ease } from '../core/math.js';
import { platform } from '../platform/index.js';

export async function raise(ctx) {
  const { clock, sfx, hud, state: G } = ctx;
  if (G.mode !== 'walk' || G.moving) return;
  G.mode = 'cam'; sfx.paper(0.08); G.raised = true;
  hud.tips.clearAll();                                   // 举起相机时，屏幕上不留提示
  hud.camera.fp = null; hud.camera.measureFocus();       // 自动对焦在框的中心
  await clock.tween(0.5, (k) => { hud.camera.camT = k; }, ease.lin);
}

export async function lower(ctx) {
  const { clock, sfx, hud, state: G } = ctx;
  if (G.mode !== 'cam') return;
  sfx.paper(0.06);
  await clock.tween(0.42, (k) => { hud.camera.camT = 1 - k; }, ease.lin);
  hud.camera.camT = 0; G.mode = G.cut ? 'cut' : 'walk';
}

// 把取景框里的画面渲染成一张图
export function capture(ctx) {
  const { renderer, world, hud } = ctx, f = hud.camera.rect, sc = Math.min(2.5, 1400 / Math.max(f.w, f.h)), pw = Math.round(f.w * sc), ph = Math.round(f.h * sc);
  const rt = new THREE.WebGLRenderTarget(pw, ph);
  const cam = world.frameCamera(hud.camera.region);
  renderer.setRenderTarget(rt); renderer.clear();
  hud.camera.focusFX(true); renderer.render(world.scene, cam); hud.camera.focusFX(false);     // 照片带着对焦和景深
  const buf = new Uint8Array(pw * ph * 4);
  renderer.readRenderTargetPixels(rt, 0, 0, pw, ph, buf);
  renderer.setRenderTarget(null); rt.dispose();
  const cv = platform.createCanvas(pw, ph), g = cv.getContext('2d'), img = g.createImageData(pw, ph);
  for (let y = 0; y < ph; y++) { const src = (ph - 1 - y) * pw * 4; img.data.set(buf.subarray(src, src + pw * 4), y * pw * 4); }
  for (let i = 3; i < img.data.length; i += 4) img.data[i] = 255;
  g.putImageData(img, 0, 0);
  return cv;
}

// 按快门。地图可以挂 ctx.onShutter()，在截图前看看取景里有什么，返回这张照片拍到了什么：
//   { story: '剧情位置的 id' | null, objects: ['物件 id', ...] }
// story 有值 → 这张进相册夹的"剧情"、解锁对应位置；objects → 交给"记忆里的物件"去发现；什么都没拍到 → 进"留念"
export async function shoot(ctx) {
  const { sfx, hud, gallery, collection, state: G } = ctx;
  if (G.shooting || hud.camera.camT < 0.98 || !hud.camera.settled) return;   // 框还在变大变小时不拍
  G.shooting = true;
  const shot = (ctx.onShutter && ctx.onShutter()) || {};
  const cv = capture(ctx);
  sfx.shutter(); platform.vibrate(20);
  G.photos++;
  const photo = gallery.add(cv, { slot: shot.story });
  for (const id of shot.objects || []) collection.discover(id);
  await hud.camera.addPhoto(cv);
  if (photo.kind === 'story') { const { got, total } = gallery.progress; hud.album.notify(`解锁剧情照片  ${got} / ${total}`); }
  G.shooting = false;
}
