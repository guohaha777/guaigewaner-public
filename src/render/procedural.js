// 程序画的纸片：出图里没有的东西（远处的树线、脚印、石头上的字、泉水遮罩、全屏的暗角和纸纹）。
// 只用 2D 画布接口，画完当贴图用。
import { platform } from '../platform/index.js';
import { rng } from '../core/math.js';
import { FONT_HAND } from '../core/palette.js';

export function cv(w, h) { const c = platform.createCanvas(Math.ceil(w), Math.ceil(h)); return [c, c.getContext('2d')]; }

export function grain(g, w, h, n, r, alpha = 0.06) {
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = r() * h, l = 2 + r() * 9, a = r() * Math.PI;
    g.strokeStyle = r() > 0.5 ? `rgba(255,250,240,${alpha})` : `rgba(40,20,45,${alpha})`;
    g.lineWidth = 0.6 + r() * 0.8;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
}

// 一长条撕纸灌木 / 树线
export function bushTexture(seed, top, bottom, bump = 1) {
  const r = rng(seed), W = 1024, H = 192;
  const [c, g] = cv(W, H);
  g.beginPath(); g.moveTo(0, H);
  let x = 0;
  const pts = [];
  while (x < W) {
    const rad = (18 + r() * 46) * bump;
    pts.push([x + rad, H * 0.62 - r() * H * 0.3 * bump, rad]);
    x += rad * (0.9 + r() * 0.7);
  }
  for (const [px, py, rad] of pts) { g.moveTo(px + rad, py); g.arc(px, py, rad, 0, Math.PI * 2); }
  g.rect(0, H * 0.62, W, H);
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, top); gr.addColorStop(1, bottom);
  g.fillStyle = gr; g.fill();
  g.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 26; i++) {            // 几片更暗的叶团，像叠了第二层纸
    g.fillStyle = `rgba(30,20,40,${0.05 + r() * 0.1})`;
    g.beginPath(); g.arc(r() * W, H * 0.45 + r() * H * 0.5, 14 + r() * 40, 0, Math.PI * 2); g.fill();
  }
  for (let i = 0; i < 16; i++) {
    g.fillStyle = `rgba(230,235,190,${0.05 + r() * 0.08})`;
    g.beginPath(); g.arc(r() * W, H * 0.2 + r() * H * 0.3, 8 + r() * 22, 0, Math.PI * 2); g.fill();
  }
  grain(g, W, H, 700, r, 0.07);
  return c;
}

export function pawTexture(wet) {
  const [c, g] = cv(64, 64);
  g.fillStyle = wet ? 'rgba(40,58,70,0.62)' : 'rgba(58,36,60,0.5)';
  g.beginPath(); g.ellipse(32, 40, 13, 11, 0, 0, Math.PI * 2); g.fill();
  for (const [x, y] of [[14, 24], [26, 15], [39, 15], [51, 24]]) { g.beginPath(); g.ellipse(x, y, 5.5, 6.5, 0, 0, Math.PI * 2); g.fill(); }
  return c;
}

// 名字石上的字：程序叠，不让图像模型写
export function nameTexture(text = '美女村') {
  const W = 220, H = 640;
  const [c, g] = cv(W, H);
  const r = rng(7);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `600 150px ${FONT_HAND}`;
  const step = H / text.length;
  [...text].forEach((ch, i) => {
    const x = W / 2 + (r() - 0.5) * 6, y = step * (i + 0.5);
    g.fillStyle = 'rgba(255,246,225,0.55)'; g.fillText(ch, x + 2.5, y + 3);   // 刻痕下沿的亮边
    g.fillStyle = 'rgba(60,22,24,0.55)'; g.fillText(ch, x - 2, y - 2.5);      // 刻痕上沿的暗边
    g.fillStyle = '#a53f2c'; g.fillText(ch, x, y);
  });
  g.globalCompositeOperation = 'destination-out';                              // 风化：擦掉一些碎点
  for (let i = 0; i < 520; i++) { g.fillStyle = `rgba(0,0,0,${0.25 + r() * 0.5})`; g.beginPath(); g.arc(r() * W, r() * H, 0.6 + r() * 2.4, 0, 7); g.fill(); }
  return c;
}

export function grainTexture() {
  const [c, g] = cv(256, 256);
  grain(g, 256, 256, 900, rng(3), 0.5);
  return c;
}

export function vignetteTexture() {
  const W = 256, H = 512;
  const [c, g] = cv(W, H);
  let gr = g.createRadialGradient(W * 0.5, H * 0.45, H * 0.26, W * 0.5, H * 0.46, H * 0.82);
  gr.addColorStop(0, 'rgba(42,26,46,0)'); gr.addColorStop(0.72, 'rgba(42,26,46,0.22)'); gr.addColorStop(1, 'rgba(34,20,38,0.6)');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  gr = g.createLinearGradient(0, H * 0.74, 0, H);
  gr.addColorStop(0, 'rgba(34,20,38,0)'); gr.addColorStop(1, 'rgba(34,20,38,0.42)');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  return c;
}

export function glowTexture(rgb = '255,214,150') {
  const [c, g] = cv(256, 256);
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, `rgba(${rgb},1)`); gr.addColorStop(0.5, `rgba(${rgb},0.35)`); gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  return c;
}

export function solidCanvas(color) { const [c, g] = cv(4, 4); g.fillStyle = color; g.fillRect(0, 0, 4, 4); return c; }

// 一长条絮状的雾：很多团软边的白，上沿散开、下沿厚实。横向首尾相接，可以循环着飘
export function mistTexture(seed = 1) {
  const W = 1024, H = 256, r = rng(seed);
  const [c, g] = cv(W, H);
  for (let i = 0; i < 90; i++) {
    const x = r() * W, y = H * (0.35 + r() * 0.6), rx = 60 + r() * 150, ry = 14 + r() * 38, a = 0.05 + r() * 0.1;
    for (const dx of [-W, 0, W]) {                       // 画三遍，左右边缘接得上
      const gr = g.createRadialGradient(x + dx, y, 0, x + dx, y, rx);
      gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.save(); g.translate(0, y); g.scale(1, ry / rx); g.translate(0, -y);
      g.fillStyle = gr; g.fillRect(x + dx - rx, y - rx, rx * 2, rx * 2); g.restore();
    }
  }
  const gr = g.createLinearGradient(0, 0, 0, H);         // 下半截垫实，贴地的地方更浓
  gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.18)'); gr.addColorStop(1, 'rgba(255,255,255,0.5)');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  return c;
}

// 几道斜射下来的光束：从左上角散开，越往下越淡
export function rayTexture(seed = 2) {
  const S = 512, r = rng(seed);
  const [c, g] = cv(S, S);
  g.translate(S * 0.02, -S * 0.06); g.rotate(0.62);       // 光从左上往右下斜
  for (let i = 0; i < 9; i++) {
    const x = -S * 0.1 + i * S * 0.13 + r() * 30, w = 18 + r() * 52, a = 0.2 + r() * 0.26;
    const gr = g.createLinearGradient(x, 0, x + w, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, `rgba(255,255,255,${a})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(x, -S, w, S * 3);
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'destination-in';           // 四周收掉，底部淡出
  let m = g.createLinearGradient(0, 0, 0, S);
  m.addColorStop(0, 'rgba(0,0,0,0.9)'); m.addColorStop(0.55, 'rgba(0,0,0,0.6)'); m.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = m; g.fillRect(0, 0, S, S);
  m = g.createLinearGradient(0, 0, S, 0);
  m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(0.15, 'rgba(0,0,0,1)'); m.addColorStop(0.8, 'rgba(0,0,0,1)'); m.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = m; g.fillRect(0, 0, S, S);
  return c;
}

// 天边的一带亮雾：下浓上淡
export function hazeTexture() {
  const [c, g] = cv(8, 256);
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.35)'); gr.addColorStop(0.8, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,1)');
  g.fillStyle = gr; g.fillRect(0, 0, 8, 256);
  return c;
}

// 叶影里漏下来的一片光斑：大小不一的软圆点，中间密、四周稀，整片边缘收掉（平躺在地上、贴在墙上都行）
export function dappleTexture(seed = 3) {
  const S = 512, r = rng(seed);
  const [c, g] = cv(S, S);
  for (let i = 0; i < 46; i++) {
    const a = r() * Math.PI * 2, d = Math.pow(r(), 0.7) * S * 0.42;
    const x = S / 2 + Math.cos(a) * d, y = S / 2 + Math.sin(a) * d * 0.8, rad = (10 + r() * 38) * (1 - d / (S * 0.6));
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    const k = 0.35 + r() * 0.5;
    gr.addColorStop(0, `rgba(255,255,255,${k})`); gr.addColorStop(0.55, `rgba(255,255,255,${k * 0.7})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, rad, rad * (0.7 + r() * 0.3), r() * 3, 0, Math.PI * 2); g.fill();
  }
  g.globalCompositeOperation = 'destination-in';
  const m = g.createRadialGradient(S / 2, S / 2, S * 0.18, S / 2, S / 2, S * 0.5);
  m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = m; g.fillRect(0, 0, S, S);
  return c;
}

// 一点闪光：亮芯 + 细细的十字星芒（灰里透出来的一下）
export function sparkTexture() {
  const S = 256, [c, g] = cv(S, S), h = S / 2;
  let gr = g.createRadialGradient(h, h, 0, h, h, h * 0.42);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  for (const [w, l] of [[3, h], [2, h * 0.55]]) {
    for (const rot of (l === h ? [0, Math.PI / 2] : [Math.PI / 4, -Math.PI / 4])) {
      g.save(); g.translate(h, h); g.rotate(rot);
      gr = g.createLinearGradient(-l, 0, l, 0);
      gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(-l, -w / 2, l * 2, w);
      g.restore();
    }
  }
  return c;
}

