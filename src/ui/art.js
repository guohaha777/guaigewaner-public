// 界面小件的画法：文字、字条、取景框、对焦框、快门、相纸、织机的梭和横梁。
// 全部画在 2D 画布上、栅格化一次当贴图用（s = 像素比）。
import { cv, grain } from '../render/procedural.js';
import { rng } from '../core/math.js';
import { PAL, FONT } from '../core/palette.js';

// 撕边多边形：沿矩形边缘抖动
function tornRect(g, x, y, w, h, r, amp = 1.6, step = 9) {
  g.beginPath();
  const pts = [];
  for (let i = 0; i <= w; i += step) pts.push([x + i, y + (r() - 0.5) * amp]);
  for (let i = 0; i <= h; i += step) pts.push([x + w + (r() - 0.5) * amp, y + i]);
  for (let i = w; i >= 0; i -= step) pts.push([x + i, y + h + (r() - 0.5) * amp]);
  for (let i = h; i >= 0; i -= step) pts.push([x + (r() - 0.5) * amp, y + i]);
  pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
  g.closePath();
}

export function textCanvas(str, { size = 16, color = PAL.ivory, weight = 400, spacing = 0, s = 2, shadow = null } = {}) {
  const [, mg] = cv(4, 4);
  mg.font = `${weight} ${size}px ${FONT}`;
  const chars = [...str];
  const widths = chars.map((ch) => mg.measureText(ch).width + spacing);
  const w = widths.reduce((a, b) => a + b, 0) - spacing + 12, h = size * 1.5 + 8;
  const [c, g] = cv(w * s, h * s);
  g.scale(s, s);
  g.font = `${weight} ${size}px ${FONT}`; g.textBaseline = 'middle'; g.fillStyle = color;
  if (shadow) { g.shadowColor = shadow; g.shadowBlur = 6; }
  let x = 6;
  chars.forEach((ch, i) => { g.fillText(ch, x, h / 2 + 1); x += widths[i]; });
  return { canvas: c, w, h };
}

// 竖排标题
export function verticalTextCanvas(str, { size = 30, color = PAL.ink, weight = 600, gap = 1.28, s = 2 } = {}) {
  const chars = [...str];
  const w = size * 1.5, h = size * gap * chars.length + 10;
  const [c, g] = cv(w * s, h * s);
  g.scale(s, s);
  g.font = `${weight} ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color;
  chars.forEach((ch, i) => g.fillText(ch, w / 2, 5 + size * gap * (i + 0.5)));
  return { canvas: c, w, h };
}

// 朱砂印章：一个字
export function sealCanvas(ch, size = 64) {
  const [c, g] = cv(size, size);
  g.fillStyle = PAL.cinnabar; g.fillRect(size * 0.06, size * 0.06, size * 0.88, size * 0.88);
  g.fillStyle = PAL.ivory; g.font = `600 ${size * 0.6}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, size / 2, size * 0.53);
  return c;
}

// 对话气泡：黑底（带一点紫），底上有自然的纹理（细纤维、微微的明暗），没有线、没有夹子。
// lines 是已经断好行的文字，shown 是已经显出的字数。下面的小尖角是单独一张图（tailCanvas），跟着说话的人移动。
export const BUBBLE = { fill: 'rgba(27,21,32,0.84)', pad: 17, size: 16.5, r: 17, M: 12 };      // 有一定透明度，能隐约看见后面
// 手绘的圆角矩形：沿边每隔几像素抖一点，不是尺子画出来的
function handRect(g, x, y, w, h, r, rnd, amp = 1.1) {
  const pts = [], step = 7, arc = (cx, cy, a0) => { for (let i = 0; i <= 5; i++) { const a = a0 + (i / 5) * Math.PI / 2; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } };
  arc(x + w - r, y + r, -Math.PI / 2); arc(x + w - r, y + h - r, 0); arc(x + r, y + h - r, Math.PI / 2); arc(x + r, y + r, Math.PI);
  const out = []; pts.forEach((p, i) => { out.push(p); const q = pts[(i + 1) % pts.length], n = Math.floor(Math.hypot(q[0] - p[0], q[1] - p[1]) / step); for (let k = 1; k < n; k++) out.push([p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n]); });
  g.beginPath(); out.forEach((p, i) => { const px = p[0] + (rnd() - 0.5) * amp * 2, py = p[1] + (rnd() - 0.5) * amp * 2; i ? g.lineTo(px, py) : g.moveTo(px, py); }); g.closePath();
}
export function bubbleCanvas(lines, shown, { w, s = 2, seed = 1, done = false } = {}) {
  const { pad, size, r: rad, M } = BUBBLE, lh = size * 1.6, h = pad * 2 - 2 + lines.length * lh;
  const [c, g] = cv((w + M * 2) * s, (h + M * 2) * s), rnd = rng(seed * 97 + 5);
  g.scale(s, s); g.translate(M, M);
  const seedBody = seed * 31 + 7, body = () => handRect(g, 0, 0, w, h, rad, rng(seedBody));
  g.save(); g.shadowColor = 'rgba(20,10,26,0.3)'; g.shadowBlur = 10; g.shadowOffsetY = 3; body(); g.fillStyle = BUBBLE.fill; g.fill(); g.restore();
  g.save(); body(); g.clip();
  const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, 'rgba(255,240,230,0.075)'); gr.addColorStop(0.55, 'rgba(255,240,230,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.25)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  grain(g, w, h, Math.round(w * h / 26), rnd, 0.055);                            // 细纤维
  for (let i = 0; i < Math.round(w * h / 900); i++) {                            // 几处略深浅的斑，像纸或布的不均匀
    const x = rnd() * w, y = rnd() * h, rr = 6 + rnd() * 18, q = g.createRadialGradient(x, y, 0, x, y, rr);
    q.addColorStop(0, rnd() > 0.5 ? 'rgba(255,240,230,0.035)' : 'rgba(0,0,0,0.09)'); q.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = q; g.fillRect(x - rr, y - rr, rr * 2, rr * 2);
  }
  g.restore();
  g.save(); handRect(g, 3.5, 3.5, w - 7, h - 7, rad - 3, rng(seed * 17 + 3), 0.9); g.strokeStyle = 'rgba(245,239,225,0.2)'; g.lineWidth = 0.9; g.stroke(); g.restore();   // 里面一圈淡淡的手绘线
  g.font = `500 ${size}px ${FONT}`; g.textBaseline = 'middle'; g.fillStyle = PAL.ivory;
  let left = shown;
  lines.forEach((ln, i) => {
    const chars = [...ln];
    const part = chars.slice(0, Math.max(0, left)).join(''); left -= chars.length;
    g.fillText(part, pad, pad - 1 + lh * (i + 0.5));
  });
  if (done) { g.fillStyle = 'rgba(245,239,225,0.55)'; g.beginPath(); g.arc(w - 11, h - 10, 2, 0, 7); g.fill(); }
  return { canvas: c, w: w + M * 2, h: h + M * 2, m: M };
}

// 气泡边上指向说话人的小尖角（和气泡同一个黑；画成朝下，朝上用时转 180°）
export function tailCanvas(s = 2) {
  const [c, g] = cv(22 * s, 14 * s); g.scale(s, s);
  g.fillStyle = BUBBLE.fill; g.beginPath(); g.moveTo(1, 0); g.lineTo(21, 0); g.lineTo(11, 11.5); g.closePath(); g.fill();
  return c;
}

// 按宽度断行（中文逐字断；标点不放行首）
export function wrapText(str, maxW, size = BUBBLE.size) {
  const [, g] = cv(4, 4);
  g.font = `500 ${size}px ${FONT}`;
  const lines = []; let cur = '';
  for (const ch of [...str]) {
    if (g.measureText(cur + ch).width > maxW && cur && !'，。！？、…”'.includes(ch)) { lines.push(cur); cur = ch; } else cur += ch;
  }
  if (cur) lines.push(cur);
  const width = Math.max(...lines.map((l) => g.measureText(l).width));
  return { lines, width };
}

export function frameCanvas(w, h, s = 2) {
  const [c, g] = cv(w * s, h * s);
  g.scale(s, s);
  g.strokeStyle = 'rgba(245,239,225,0.9)'; g.lineWidth = 1; g.strokeRect(0.5, 0.5, w - 1, h - 1);
  g.lineWidth = 2.4; g.lineCap = 'square';
  const L = 16, o = 7;
  for (const [x, y, dx, dy] of [[o, o, 1, 1], [w - o, o, -1, 1], [o, h - o, 1, -1], [w - o, h - o, -1, -1]]) {
    g.beginPath(); g.moveTo(x + dx * L, y); g.lineTo(x, y); g.lineTo(x, y + dy * L); g.stroke();
  }
  return c;
}

export function focusCanvas(s = 2) {
  const W = 72; const [c, g] = cv(W * s, W * s);
  g.scale(s, s); g.strokeStyle = '#fff'; g.lineWidth = 1.6;
  const L = 13, o = 4;
  for (const [x, y, dx, dy] of [[o, o, 1, 1], [W - o, o, -1, 1], [o, W - o, 1, -1], [W - o, W - o, -1, -1]]) {
    g.beginPath(); g.moveTo(x + dx * L, y); g.lineTo(x, y); g.lineTo(x, y + dy * L); g.stroke();
  }
  g.beginPath(); g.arc(W / 2, W / 2, 1.4, 0, 7); g.fillStyle = '#fff'; g.fill();
  return c;
}

export function shutterCanvas(s = 2) {
  const W = 76; const [c, g] = cv(W * s, W * s);
  g.scale(s, s);
  g.strokeStyle = PAL.ivory; g.lineWidth = 2.2; g.beginPath(); g.arc(W / 2, W / 2, 34, 0, 7); g.stroke();
  g.fillStyle = PAL.ivory; g.beginPath(); g.arc(W / 2, W / 2, 28, 0, 7); g.fill();
  return c;
}

export function ringCanvas(s = 2) {
  const W = 64; const [c, g] = cv(W * s, W * s);
  g.scale(s, s); g.strokeStyle = PAL.ivory; g.lineWidth = 2; g.beginPath(); g.arc(W / 2, W / 2, 28, 0, 7); g.stroke();
  return c;
}

export function dotCanvas(s = 2) {
  const W = 40; const [c, g] = cv(W * s, W * s);
  g.scale(s, s);
  g.fillStyle = 'rgba(245,239,225,0.9)'; g.beginPath(); g.arc(W / 2, W / 2, 11, 0, 7); g.fill();
  g.strokeStyle = 'rgba(245,239,225,0.55)'; g.lineWidth = 1.5; g.beginPath(); g.arc(W / 2, W / 2, 17, 0, 7); g.stroke();
  return c;
}

// 一枚小菱形（加载页"轻点"的提示，不用字）
export function diamondCanvas(size = 10, color = '#ece1cb', s = 2) {
  const [c, g] = cv(size * s, size * s); g.scale(s, s);
  g.fillStyle = color; g.beginPath(); g.moveTo(size / 2, 0.5); g.lineTo(size - 0.5, size / 2); g.lineTo(size / 2, size - 0.5); g.lineTo(0.5, size / 2); g.closePath(); g.fill();
  return c;
}

export function chevronCanvas(s = 2) {
  const W = 44; const [c, g] = cv(W * s, W * s);
  g.scale(s, s); g.strokeStyle = PAL.ivory; g.lineWidth = 2; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(12, 17); g.lineTo(22, 27); g.lineTo(32, 17); g.stroke();
  return c;
}

// 把拍到的画面裱成一张带白边的相纸
export function printCanvas(photo) {
  const b = Math.round(photo.width * 0.045);
  const [c, g] = cv(photo.width + b * 2, photo.height + b * 2 + b * 1.6);
  g.fillStyle = '#f7f2e6'; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(photo, b, b);
  g.strokeStyle = 'rgba(60,40,60,0.12)'; g.lineWidth = 2; g.strokeRect(1, 1, c.width - 2, c.height - 2);
  return c;
}

// 在相纸上写一句话（note：一行或用 \n 分成几行）：压在照片下半截的一条暗带上。拍到了却差一步时，照片自己告诉你差什么
export function printWithNote(print, note) {
  const [c, g] = cv(print.width, print.height);
  g.drawImage(print, 0, 0);
  const lines = note.split('\n'), b = Math.round((print.width / 1.09) * 0.045), pw = print.width - b * 2, ph = print.height - b * 3.6;
  const size = Math.min(pw / (Math.max(...lines.map((l) => [...l].length)) + 3), ph * 0.07), lh = size * 1.55, bh = lh * lines.length + size * 1.1;
  const y0 = b + ph * 0.7 - bh / 2;
  g.fillStyle = 'rgba(38,22,40,0.62)'; g.fillRect(b, y0, pw, bh);
  g.font = `500 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = PAL.ivory;
  lines.forEach((l, i) => g.fillText(l, print.width / 2, y0 + size * 0.55 + lh * (i + 0.5)));
  return c;
}

// ---------- 织机（加载页） ----------

// 梭：两头尖的纸片，朱砂色，带一小截线头
export function shuttleCanvas(s = 2) {
  const W = 60, H = 22; const [c, g] = cv(W * s, H * s);
  g.scale(s, s);
  g.save(); g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 4; g.shadowOffsetY = 2;
  g.fillStyle = PAL.cinnabar;
  g.beginPath(); g.moveTo(2, H / 2); g.quadraticCurveTo(W * 0.5, -3, W - 2, H / 2); g.quadraticCurveTo(W * 0.5, H + 3, 2, H / 2); g.fill();
  g.restore();
  g.fillStyle = 'rgba(255,238,210,0.55)'; g.beginPath(); g.moveTo(10, H / 2); g.quadraticCurveTo(W * 0.5, 2, W - 10, H / 2); g.quadraticCurveTo(W * 0.5, H / 2 - 1, 10, H / 2); g.fill();
  g.fillStyle = PAL.ivory; g.beginPath(); g.ellipse(W * 0.5, H / 2, 6, 2.4, 0, 0, 7); g.fill();
  return c;
}

// 横梁：一根圆木，两头有榫，纸纹
export function beamCanvas(w, h, s = 2, color = '#8a4b33', { top = '#c48a5e', bot = '#4a2a22', tenon = '#6b3a2c' } = {}) {
  const [c, g] = cv(w * s, h * s);
  g.scale(s, s);
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, top); gr.addColorStop(0.45, color); gr.addColorStop(1, bot);
  g.fillStyle = gr; g.fillRect(h * 0.4, 0, w - h * 0.8, h);
  g.fillStyle = tenon; g.fillRect(0, h * 0.18, h * 0.5, h * 0.64); g.fillRect(w - h * 0.5, h * 0.18, h * 0.5, h * 0.64);
  grain(g, w, h, Math.round(w * h / 18), rng(41), 0.12);
  return c;
}

// 取景工具条：一个圆角小牌，里面是字（比例、倍数）
export function chipCanvas(text, { s = 2, size = 12, w = 54, h = 28, dot, dotRight = false, muted = false, selected = false } = {}) {
  const [c, g] = cv(w * s, h * s); g.scale(s, s);
  g.fillStyle = muted ? 'rgba(53,52,56,0.72)' : selected ? 'rgba(92,57,49,0.78)' : 'rgba(42,26,46,0.45)';
  g.beginPath(); g.roundRect ? g.roundRect(0.5, 0.5, w - 1, h - 1, h / 2) : g.rect(0.5, 0.5, w - 1, h - 1); g.fill();
  g.strokeStyle = muted ? 'rgba(226,221,220,0.45)' : 'rgba(245,239,225,0.8)'; g.lineWidth = 1.2; g.stroke();
  g.font = `600 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const dotInset = 10, dotRadius = 3;
  if (dot) {
    const x = dotRight ? w - dotInset : (w - g.measureText(text).width - 12) / 2 + dotRadius;
    g.fillStyle = dot; g.beginPath(); g.arc(x, h / 2, dotRadius, 0, Math.PI * 2); g.fill();
  }
  g.fillStyle = muted ? '#dedad7' : PAL.ivory;
  if (dot && dotRight) {
    const labelInset = dotInset + dotRadius + 6;
    g.fillText(text, w / 2, h / 2 + 1, w - 2 * labelInset);
  } else {
    g.fillText(text, w / 2 + (dot ? 6 : 0), h / 2 + 1);
  }
  return c;
}

// 横竖转换的图标：圆牌里一个取景框（现在是竖着还是横着，就画成竖的还是横的）+ 两道对称的旋转箭头。
// 按钮本身不转，换构图时只换这张图——转着的话，弧和箭头会跟着转成看不懂的形状。
export function orientCanvas(landscape = false, s = 2) {
  const W = 44, [c, g] = cv(W * s, W * s); g.scale(s, s);
  g.fillStyle = 'rgba(42,26,46,0.45)'; g.beginPath(); g.arc(W / 2, W / 2, 20, 0, 7); g.fill();
  g.strokeStyle = 'rgba(245,239,225,0.8)'; g.lineWidth = 1.2; g.stroke();
  g.strokeStyle = PAL.ivory; g.lineWidth = 1.8; g.lineJoin = 'round'; g.lineCap = 'round';
  const fw = landscape ? 17 : 11, fh = landscape ? 11 : 17;
  g.strokeRect(W / 2 - fw / 2, W / 2 - fh / 2, fw, fh);
  // 两道弧，各带一个箭头（顺时针）：一道在右上，一道在左下
  const R = 15.5, arrow = (a0, a1) => {
    g.beginPath(); g.arc(W / 2, W / 2, R, a0, a1); g.stroke();
    const ex = W / 2 + R * Math.cos(a1), ey = W / 2 + R * Math.sin(a1), tx = -Math.sin(a1), ty = Math.cos(a1);   // 终点，和顺时针的切线方向
    for (const k of [-1, 1]) {
      const ang = Math.atan2(ty, tx) + Math.PI + k * 0.55;
      g.beginPath(); g.moveTo(ex, ey); g.lineTo(ex + 4.2 * Math.cos(ang), ey + 4.2 * Math.sin(ang)); g.stroke();
    }
  };
  arrow(-1.75, -0.45); arrow(-1.75 + Math.PI, -0.45 + Math.PI);
  return c;
}
