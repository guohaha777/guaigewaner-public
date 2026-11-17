// 外壳（浏览器实现）：所有和平台有关的东西都收在这里。
// 搬进小程序时，只照着同样的接口再写一个 wx.js，其余代码不碰 window / document。
//
// 接口一览：
//   canvas, size{w,h,dpr}, hasTouch, safeInsets()
//   on('resize' | 'pointer' | 'tilt' | 'shake' | 'key' | 'wheel', fn)
//   createCanvas / loadImage / loadJSON / saveImage
//   startMotion()（必须在一次点击里调用）/ motionActive / audio() / vibrate()
//   raf / now / restart / query / goto(参数) / storage.get / storage.set

const canvas = document.getElementById('stage');
const listeners = { resize: [], pointer: [], tilt: [], shake: [], key: [], wheel: [] };
const emit = (k, ...a) => listeners[k].forEach((f) => f(...a));

const size = { w: 0, h: 0, dpr: 1 };

// 刘海和底部横条：用一个看不见的元素读 CSS 的 env(safe-area-inset-*)
const probe = document.createElement('div');
probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
document.body.appendChild(probe);
function readInsets() {
  const s = getComputedStyle(probe);
  return { top: parseFloat(s.paddingTop) || 0, right: parseFloat(s.paddingRight) || 0, bottom: parseFloat(s.paddingBottom) || 0, left: parseFloat(s.paddingLeft) || 0 };
}

// 画布铺满整个窗口。怎么在各种尺寸里取景、摆界面，由 app/viewport.js 决定。
function fit() {
  const vv = window.visualViewport;
  const w = Math.round(vv ? vv.width : window.innerWidth), h = Math.round(vv ? vv.height : window.innerHeight);
  size.w = w; size.h = h;
  size.dpr = Math.min(window.devicePixelRatio || 1, 2); // 安卓上画布过大容易崩，像素比设上限
  canvas.style.width = w + 'px';
  canvas.style.height = h + 'px';
  emit('resize', size);
}
window.addEventListener('resize', fit);
window.addEventListener('orientationchange', () => setTimeout(fit, 120));
if (window.visualViewport) window.visualViewport.addEventListener('resize', fit);
fit();

// 触摸：统一成 down / move / up / hover，坐标以画布左上角为原点
function ptr(type) {
  return (e) => {
    const r = canvas.getBoundingClientRect();
    emit('pointer', { type, x: e.clientX - r.left, y: e.clientY - r.top, id: e.pointerId, mouse: e.pointerType === 'mouse', buttons: e.buttons });
    if (type !== 'hover') e.preventDefault();
  };
}
canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); ptr('down')(e); });
canvas.addEventListener('pointermove', (e) => ptr(e.buttons ? 'move' : 'hover')(e));
canvas.addEventListener('pointerup', ptr('up'));
canvas.addEventListener('pointercancel', ptr('up'));
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// 键盘和滚轮（电脑上：方向键/WASD 走、Q/E 转、滚轮变焦）
const GAME_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter', 'Equal', 'Minus']);
window.addEventListener('keydown', (e) => { if (e.repeat) return; emit('key', { type: 'down', code: e.code }); if (GAME_KEYS.has(e.code)) e.preventDefault(); });
window.addEventListener('keyup', (e) => emit('key', { type: 'up', code: e.code }));
window.addEventListener('blur', () => emit('key', { type: 'reset' }));
canvas.addEventListener('wheel', (e) => { const r = canvas.getBoundingClientRect(); emit('wheel', { dy: e.deltaY, x: e.clientX - r.left, y: e.clientY - r.top }); e.preventDefault(); }, { passive: false });

// 重力感应：输出 gx / gy，范围约 -1..1（手机向右歪为正，向后仰为正）
const motion = { active: false, base: null };
function onOrient(e) {
  if (e.gamma == null || e.beta == null) return;
  motion.active = true;
  if (motion.base == null) motion.base = e.beta;
  motion.base += (e.beta - motion.base) * 0.01; // 慢慢把当前握持角度当作"平"
  const gx = Math.max(-1, Math.min(1, e.gamma / 28));
  const gy = Math.max(-1, Math.min(1, (e.beta - motion.base) / 24));
  emit('tilt', gx, gy);
}
let lastAcc = null;
function onMotion(e) {
  const a = e.accelerationIncludingGravity;
  if (!a || a.x == null) return;
  if (lastAcc) {
    const d = Math.abs(a.x - lastAcc.x) + Math.abs(a.y - lastAcc.y) + Math.abs(a.z - lastAcc.z);
    if (d > 22) emit('shake', Math.min(1, d / 50));
  }
  lastAcc = { x: a.x, y: a.y, z: a.z };
}

let audioCtx = null;

// 调试开关：见 raf()
const PUMP = new URLSearchParams(location.search).has('pump');
if (PUMP) globalThis.__rafQueue = [];

export const platform = {
  canvas,
  size,
  hasTouch: 'ontouchstart' in window || navigator.maxTouchPoints > 0,
  safeInsets: readInsets,
  on(kind, fn) { listeners[kind].push(fn); },
  createCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; },
  loadImage(url) {
    return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('图片加载失败 ' + url)); im.src = url; });
  },
  async loadJSON(url) { return (await fetch(url)).json(); },
  // 内嵌字体：画布里的字只画一次，字体必须先加载好（手机上没有宋体，不内嵌就会变成黑体）。失败了就退回系统字体，不挡游戏
  async loadFont(family, url, weight = '400 700') {
    try { const f = new FontFace(family, `url(${url})`, { weight }); document.fonts.add(await f.load()); } catch (e) { console.warn('字体没加载上，用系统字体', e); }
  },
  // 必须在一次点击里调用（iOS 要求用户手势后才给陀螺仪权限）
  async startMotion() {
    try {
      const D = window.DeviceOrientationEvent;
      if (D && typeof D.requestPermission === 'function') {
        const r = await D.requestPermission();
        if (r !== 'granted') return false;
      }
      const M = window.DeviceMotionEvent;
      if (M && typeof M.requestPermission === 'function') { try { await M.requestPermission(); } catch (e) { /* 只影响"摇一摇" */ } }
      window.addEventListener('deviceorientation', onOrient);
      window.addEventListener('devicemotion', onMotion);
      return true;
    } catch (e) { return false; }
  },
  get motionActive() { return motion.active; },
  audio() {
    if (!audioCtx) { const A = window.AudioContext || window.webkitAudioContext; if (A) audioCtx = new A(); }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  },
  vibrate(ms) { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { /* 忽略 */ } },
  saveImage(cv, name) {
    cv.toBlob((blob) => {
      const file = new File([blob], name, { type: 'image/png' });
      // 手机：打开系统的分享单，里面有"存储图像"（iPhone）/ 保存到相册（安卓）；电脑：直接下载到本地
      if (platform.hasTouch && navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file] }).catch(() => {}); return; }
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    }, 'image/png');
  },
  // ?pump=1：本地调试，帧不交给浏览器，排进 __rafQueue，由 tools/frame-pump.js 手动推（浏览器窗格在后台时用）
  raf(fn) { return PUMP ? globalThis.__rafQueue.push(fn) : requestAnimationFrame(fn); },
  now() { return performance.now() / 1000; },
  restart() { location.reload(); },
  query(k) { return new URLSearchParams(location.search).get(k); },
  // 换个地址参数重新进来（值给 null 就是去掉这个参数）：其余的调试开关原样带着
  goto(params) {
    const q = new URLSearchParams(location.search);
    for (const k in params) { if (params[k] == null) q.delete(k); else q.set(k, params[k]); }
    location.search = q.toString();
  },
  // 本地存储：读不了、写不了（隐私模式等）都静悄悄地过去
  storage: {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* 忽略 */ } },
  },
};
