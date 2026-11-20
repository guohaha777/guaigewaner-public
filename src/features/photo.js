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
  if (G.mode !== 'cam' || G.holdView) return;              // 相机屏幕定格在那一年、话还没说完时，先不放下
  sfx.paper(0.06);
  await clock.tween(0.42, (k) => { hud.camera.camT = 1 - k; }, ease.lin);
  hud.camera.camT = 0; G.mode = G.cut ? 'cut' : 'walk';
}

// 把取景框里的画面渲染成一张图。region：主画面里取哪一块（默认就是取景框现在看的那块）；long：图的长边最多多少像素
export function capture(ctx, { region = ctx.hud.camera.region, long = 1400 } = {}) {
  const { renderer, world, hud } = ctx, f = hud.camera.rect, sc = Math.min(2.5, long / Math.max(f.w, f.h)), pw = Math.round(f.w * sc), ph = Math.round(f.h * sc);
  const rt = new THREE.WebGLRenderTarget(pw, ph, { stencilBuffer: true });     // 带模板缓冲：门洞（world.addPortal）在照片里也管用
  const cam = world.frameCamera(region);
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

// 主画面里包住这几个点的一块（和取景框同样的长宽比，留一圈边，至少有取景框在 1 倍时那么大）：拍下"那一年"时多存一张广一点的，
// 定格以后再缩小、挪着看，旁边的东西（比如门边的锄头）才还在画面里
export function regionAround(cam, points, margin = 0.2) {
  const rc = cam.rect, asp = rc.w / rc.h;
  const xs = points.map((p) => p.x), ys = points.map((p) => p.y);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  let w = (Math.max(...xs) - Math.min(...xs)) * (1 + margin * 2), h = (Math.max(...ys) - Math.min(...ys)) * (1 + margin * 2);
  w = Math.max(w, h * asp, rc.w); h = w / asp;
  return { x: cx - w / 2, y: cy - h / 2, w, h };
}

// 按快门。地图可以挂 ctx.onShutter()，在截图前看看取景里有什么，返回这张照片拍到了什么：
//   { story: '剧情位置的 id' | null, objects: ['物件 id', ...], note: '写在这张相纸上的一句话' }
// story 有值 → 这张进相册夹的"剧情"、解锁对应位置；objects → 交给"记忆里的物件"去发现；什么都没拍到 → 进"留念"
export async function shoot(ctx) {
  const { sfx, hud, gallery, collection, state: G } = ctx;
  if (G.shooting || G.holdView || hud.camera.camT < 0.98 || !hud.camera.settled) return;   // 框还在变大变小时不拍；屏幕定格在那一年时也不拍
  G.shooting = true;
  const shot = (ctx.onShutter && ctx.onShutter()) || {};
  const cv = capture(ctx);
  sfx.shutter(); platform.vibrate(20);
  G.photos++;
  const photo = gallery.add(cv, { slot: shot.story });
  for (const id of shot.objects || []) collection.discover(id);
  await hud.camera.addPhoto(cv, shot.note);
  if (photo.kind === 'story') { const { got, total } = gallery.progress; hud.album.notify(`解锁剧情照片  ${got} / ${total}`); }
  G.shooting = false;
}
