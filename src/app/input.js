// 输入：把平台给的触摸 / 鼠标 / 键盘 / 滚轮翻译成游戏里的动作。
//
//   手机：左下摇杆走路 · 其余地方拖动转头 · 轻点按状态分发 · 取景时双指捏合变焦、点框里对焦
//   电脑：方向键 / WASD 走 · Q/E 转头 · 鼠标拖动转头 · 滚轮或 +/- 变焦 · C 举起/放下相机 · 空格/回车快门
//         · R 横竖转换 · T 换比例 · Esc 放下相机
//   鼠标在没有重力感应的设备上，移动鼠标代替倾斜手机（只带一点视差）
import { platform } from '../platform/index.js';
import { clamp } from '../core/math.js';
import { raise, lower, shoot } from '../features/photo.js';
import { walkTo } from '../features/walk.js';
import { keyAxis } from '../features/move.js';

const RAD = Math.PI / 180;
const STILL = { gx: 0, gy: 0 };

export class Input {
  constructor(ctx) {
    this.ctx = ctx;
    this.ptrs = new Map();            // 按下的手指：id -> { x, y, sx, sy, t, drag, role }
    this.keys = new Set();
    this.mouse = { gx: 0, gy: 0 };
    this.pinch = null;                // 双指捏合中：{ d0, zoom0 }
    platform.on('pointer', (e) => this.onPointer(e));
    platform.on('key', (e) => this.onKey(e));
    platform.on('wheel', (e) => this.onWheel(e));
  }

  get mode() { return this.ctx.state.mode; }
  canLook() {
    const { state: G, hud } = this.ctx;
    return (G.mode === 'cut' || G.mode === 'walk' || G.mode === 'cam') && !(hud.album && hud.album.blocking) && !G.moving && !G.holdView;   // holdView：流程要镜头别动（相机屏幕定格在那一年时）
  }

  // ---------- 指针 ----------
  onPointer(e) {
    const { ctx } = this, { state: G, hud, clock, world } = ctx, vp = world && world.vp;
    if (e.type === 'hover') {
      if (!platform.motionActive && vp) { this.mouse.gx = clamp((e.x / vp.W - 0.5) * 1.6, -1, 1); this.mouse.gy = clamp((e.y / vp.H - 0.5) * -1.2, -1, 1); }
      return;
    }
    if (e.type === 'down') {
      const p = { x: e.x, y: e.y, sx: e.x, sy: e.y, t: clock.t, drag: false, role: 'look' };
      if (G.mode === 'walk' && platform.hasTouch && hud.stick.id == null && hud.stick.hit(e.x, e.y)) { p.role = 'stick'; hud.stick.begin(e.id, e.x, e.y); }
      this.ptrs.set(e.id, p);
      if (G.mode === 'cam' && !(hud.album && hud.album.blocking) && hud.camera.shutterSp.hit(e.x, e.y, 10)) hud.camera.shutterDown = true;
      const looks = [...this.ptrs.values()].filter((q) => q.role === 'look');
      if (G.mode === 'cam' && looks.length === 2) {                      // 第二根手指落下：开始捏合
        const [a, b] = looks; a.drag = b.drag = true;
        this.pinch = { d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, zoom0: hud.camera.zoom };
      }
      return;
    }
    const p = this.ptrs.get(e.id); if (!p) return;
    if (e.type === 'move') {
      const dx = e.x - p.x, dy = e.y - p.y; p.x = e.x; p.y = e.y;
      if (p.role === 'stick') return hud.stick.move(e.id, e.x, e.y);
      if (hud.album && hud.album.blocking) {                              // 相册夹打开着：拖动 = 滚动
        if (Math.hypot(e.x - p.sx, e.y - p.sy) > 9) p.drag = true;
        if (p.drag) hud.album.drag(dy);
        return;
      }
      if (this.pinch) {
        const looks = [...this.ptrs.values()].filter((q) => q.role === 'look');
        if (looks.length >= 2) { const [a, b] = looks; hud.camera.setZoom(this.pinch.zoom0 * (Math.hypot(a.x - b.x, a.y - b.y) / this.pinch.d0)); }
        return;
      }
      if (Math.hypot(e.x - p.sx, e.y - p.sy) > 9) p.drag = true;
      if (p.drag && this.canLook() && vp) {
        // 拖过半个屏幕宽，镜头转过大约一屏的视野：手指"抓着世界"的感觉。放大时转得慢一点
        const z = G.mode === 'cam' ? hud.camera.zoomCur : 1;
        const k = ((vp.hfov * RAD) / vp.W) * (G.mode === 'cam' ? 0.9 : 1.2) / z;
        world.rig.look(dx * k, dy * k * 0.8);
        if (Math.abs(e.x - p.sx) > 40) G.looked = true;
      }
      return;
    }
    // up / cancel
    this.ptrs.delete(e.id);
    if (hud.camera) hud.camera.shutterDown = false;
    if (p.role === 'stick') return hud.stick.end(e.id);
    if (this.pinch) { if (this.ptrs.size === 0 || [...this.ptrs.values()].filter((q) => q.role === 'look').length < 2) this.pinch = null; return; }
    const dx = e.x - p.sx, dy = e.y - p.sy, dur = clock.t - p.t;
    if (hud.album && hud.album.blocking && !p.drag) return this.tap(e.x, e.y);   // 相册夹里不限按多久，没拖动就是点
    if (!p.drag && dur < 0.5) return this.tap(e.x, e.y);
    if (G.mode === 'cam' && dy > 90 && Math.abs(dy) > Math.abs(dx) * 1.6 && dur < 0.5) lower(ctx);
  }

  // 轻点：按现在的状态决定是什么意思
  tap(x, y) {
    const { ctx } = this, { state: G, hud, world, sfx, map } = ctx, cam = hud.camera;
    if (G.mode === 'load') return;
    if (G.mode === 'title') {
      if (!G.startTap && hud.loading.woven) { G.startTap = true; sfx.start(); platform.startMotion(); }   // 声音和陀螺仪必须在点击里申请
      return;
    }
    if (hud.album.blocking) return hud.album.tap(x, y);
    if (ctx.onTap && ctx.onTap(x, y)) return;                            // 过场的"跳过 ›"（features/cutscene.js）
    if (hud.dialogue.blocking) return hud.dialogue.skipHit(x, y) ? hud.dialogue.skip() : hud.dialogue.tap();
    if (G.again && G.again.sp.hit(x, y, 16)) return platform.restart();
    if (G.mode === 'cam') {
      if (cam.shutterSp.hit(x, y, 12)) return shoot(ctx);
      if (cam.chev.hit(x, y, 14)) return lower(ctx);
      if (cam.orientBtn.hit(x, y, 6)) return cam.toggleOrient();
      if (cam.ratioBtn.hit(x, y, 6)) return cam.cycleRatio();
      if (cam.thumbOn && cam.thumb.hit(x, y, 14)) return hud.album.show(ctx.gallery.latest && ctx.gallery.latest.kind === 'story' ? 'story' : 'keepsake');
      return cam.setFocus(x, y);                                        // 点框里：对焦
    }
    if (G.mode === 'walk' && hud.chapterMenu.tap(x, y)) return;
    if (G.mode === 'walk' && hud.album.btn.a > 0.5 && hud.album.btn.hit(x, y, 12)) return hud.album.show();      // 屏幕角上的相册夹入口
    if (G.mode === 'walk' && G.canCamera && y > world.vp.H - cam.handsH * 0.62) return raise(ctx);
    const c = world.pick(x, y, ctx.scene.tapIds);
    if (c) { if (ctx.onTapCard) ctx.onTapCard(c); return; }
    if (G.mode === 'walk' && !G.moving && ctx.onTapGround && ctx.onTapGround(x, y)) return;   // 流程要接这一下（比如跟着小狗穿过晾着的布）
    if (G.mode === 'walk' && !G.moving && G.next != null) walkTo(ctx, G.next);   // 故事在等你去的地方：点一下自动走过去
    else if (G.mode === 'walk' && !G.moving && G.free) walkTo(ctx, (G.station + 1) % map.stations.length);
  }

  // ---------- 键盘 / 滚轮 ----------
  onKey(e) {
    const { ctx } = this, { state: G, hud } = ctx, cam = hud.camera;
    if (e.type === 'reset') return this.keys.clear();
    if (e.type === 'up') return this.keys.delete(e.code);
    this.keys.add(e.code);
    if (G.mode === 'title' && (e.code === 'Space' || e.code === 'Enter')) return this.tap(0, 0);
    if (!cam) return;
    if (hud.album.blocking) return hud.album.key(e.code);                // 相册夹打开着：Esc 关、左右键翻页
    if (e.code === 'Escape' && hud.dialogue?.blocking) return hud.dialogue.skip();                    // Esc：跳过这一段对话
    if (e.code === 'Escape' && ctx.onEsc && ctx.onEsc()) return;                                     // Esc：跳过这一段过场
    if (e.code === 'KeyP' && G.canCamera && (G.mode === 'walk' || G.mode === 'cam')) return hud.album.show();    // P：相册夹
    if (e.code === 'KeyC') return G.mode === 'cam' ? lower(ctx) : (G.canCamera ? raise(ctx) : undefined);
    if (G.mode !== 'cam') return;
    if (e.code === 'Escape') return lower(ctx);
    if (e.code === 'Space' || e.code === 'Enter') return shoot(ctx);
    if (e.code === 'KeyR') return cam.toggleOrient();
    if (e.code === 'KeyT') return cam.cycleRatio();
    if (e.code === 'Equal' || e.code === 'NumpadAdd') return cam.zoomBy(1.2);
    if (e.code === 'Minus' || e.code === 'NumpadSubtract') return cam.zoomBy(1 / 1.2);
  }

  onWheel(e) {
    const { state: G, hud } = this.ctx;
    if (hud.album && hud.album.blocking) return hud.album.wheel(e.dy);
    if (G.mode === 'cam' && hud.camera) hud.camera.zoomBy(Math.exp(-e.dy * 0.0016));
  }

  // 每帧：键盘转头、取景时方向键微调视角；摇杆是否出现
  update(dt) {
    const { state: G, hud, world } = this.ctx;
    const albumOpen = !!(hud.album && hud.album.blocking);
    hud.showStick = platform.hasTouch && G.mode === 'walk' && !albumOpen;
    hud.showChapterBtn = G.mode === 'walk' && !albumOpen && !hud.dialogue?.blocking;     // 左上角的章节菜单
    hud.showAlbumBtn = G.canCamera && G.mode === 'walk' && !hud.dialogue?.blocking;      // 屏幕角上的相册夹入口
    if (!world || !this.canLook()) return;
    const a = keyAxis(this.keys), r = world.rig;
    if (a.turn) r.look(a.turn * 1.4 * dt, 0);
    if (G.mode === 'cam') {                                              // 取景时方向键不走路，微调视角
      const z = hud.camera.zoomCur;
      r.look(-a.x * 0.5 * dt / z, a.y * 0.4 * dt / z);
    }
  }

  // 这一帧想往哪走：摇杆 + 键盘合起来，{ x: 向右, y: 向前 }
  moveVec() {
    const { state: G, hud } = this.ctx;
    if (G.mode !== 'walk' || (hud.album && hud.album.blocking)) return { x: 0, y: 0 };
    const k = keyAxis(this.keys), s = hud.stick.vec;
    return { x: clamp(k.x + s.x, -1, 1), y: clamp(k.y + s.y, -1, 1) };
  }

  // 这一帧的倾斜：优先用真的重力感应，没有就用鼠标。
  // 举着相机时不用鼠标代替：鼠标要去点快门、点对焦，画面跟着它漂就没法构图了（镜头慢慢回正，放下相机再恢复）
  tilt(sensor) {
    if (platform.motionActive) return sensor;
    return this.mode === 'cam' ? STILL : this.mouse;
  }
}
