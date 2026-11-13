// 相册夹的画法：把"现在该显示什么"画到一张 2D 画布上，同时记下哪里能点（hits）。
// 纯绘制：不持有状态、不处理输入（状态和输入在 album-ui.js）。改相册夹的样子，只动这个文件。
//
// 一共三页（TABS）：
//   留念       自己随手拍的照片，一格一张
//   剧情       解锁剧情的照片。每个剧情一个位置，没解锁的是空位——一眼看出一共要解锁几张
//   记忆物件   从照片里发现、收集的老物件。v2 开放，现在只画入口和"v2 开放"（见 content/memory-objects.js）
// 点一张照片进入大图（viewer）。
import { cv } from '../../render/procedural.js';
import * as art from '../art.js';
import { FONT, FONT_SANS } from '../../core/palette.js';

export const TABS = [{ id: 'keepsake', name: '留念' }, { id: 'story', name: '剧情' }, { id: 'memory', name: '记忆物件' }];

const INK = '#f5efe1';                         // 字：骨白
const ACCENT = '#e0735c';                      // 点缀：珊瑚（暗底上提亮一点）
const dim = (a) => `rgba(245,239,225,${a})`;

// ---------- 小工具 ----------
const prints = new WeakMap();                  // 照片 → 裱好的相纸（只裱一次）
export const printOf = (photo) => { let p = prints.get(photo); if (!p) { p = art.printCanvas(photo.canvas); prints.set(photo, p); } return p; };

function rr(g, x, y, w, h, r) {                // 圆角矩形路径（老浏览器没有 roundRect）
  g.beginPath();
  g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
}
function text(g, str, x, y, { size = 14, weight = 400, color = INK, align = 'center', spacing = 0, sans = false } = {}) {
  g.font = `${weight} ${size}px ${sans ? FONT_SANS : FONT}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle';
  if (!spacing) return g.fillText(str, x, y);
  const chars = [...str], ws = chars.map((c) => g.measureText(c).width + spacing), tw = ws.reduce((a, b) => a + b, 0) - spacing;
  let cx = align === 'center' ? x - tw / 2 : align === 'right' ? x - tw : x;
  g.textAlign = 'left'; chars.forEach((c, i) => { g.fillText(c, cx, y); cx += ws[i]; });
}
function wrap(g, str, maxW, size) {            // 中文按字折行
  g.font = `400 ${size}px ${FONT}`;
  const lines = []; let cur = '';
  for (const ch of str) { if (g.measureText(cur + ch).width > maxW && cur) { lines.push(cur); cur = ch; } else cur += ch; }
  if (cur) lines.push(cur);
  return lines;
}
function lock(g, cx, cy, s, color) {           // 一把小锁
  g.strokeStyle = color; g.fillStyle = color; g.lineWidth = Math.max(1.4, s * 0.1); g.lineJoin = 'round';
  g.beginPath(); g.arc(cx, cy - s * 0.12, s * 0.28, Math.PI, 0); g.stroke();
  rr(g, cx - s * 0.4, cy - s * 0.12, s * 0.8, s * 0.6, s * 0.1); g.fill();
}
function diamond(g, cx, cy, r, fill, stroke) {
  g.beginPath(); g.moveTo(cx, cy - r); g.lineTo(cx + r, cy); g.lineTo(cx, cy + r); g.lineTo(cx - r, cy); g.closePath();
  if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = 1.2; g.stroke(); }
}
function containRect(w, h, bw, bh) { const k = Math.min(bw / w, bh / h); return { w: w * k, h: h * k }; }

// ---------- 页 ----------
// v = { W, H, lay, tab, scroll, gallery, collection, viewer }
// 返回 { hits, contentH, viewH }：hits 是能点的地方，contentH 是内容总高（滚动用），viewH 是内容区的可见高
export function drawAlbum(g, v) {
  const { W, H, lay } = v, P = lay.page, inset = lay.inset, hits = [];
  g.fillStyle = 'rgba(32,19,36,0.985)'; g.fillRect(0, 0, W, H);

  // 页头：关闭 · 标题
  const y0 = inset.top + 30;
  g.strokeStyle = dim(0.8); g.lineWidth = 1.6; g.lineCap = 'round';
  g.beginPath(); g.moveTo(P.x + 20, y0 - 8); g.lineTo(P.x + 36, y0 + 8); g.moveTo(P.x + 36, y0 - 8); g.lineTo(P.x + 20, y0 + 8); g.stroke();
  hits.push({ x: P.x, y: y0 - 26, w: 56, h: 52, act: 'close' });
  text(g, '相册夹', P.cx, y0, { size: 19, weight: 600, spacing: 8 });

  // 三个分页
  const ty = y0 + 46, tw = P.w / TABS.length, counts = tabCounts(v);
  TABS.forEach((t, i) => {
    const cx = P.x + tw * (i + 0.5), on = v.tab === t.id;
    text(g, t.name, cx - (counts[t.id] ? 8 : 0), ty, { size: 15, weight: on ? 600 : 400, color: on ? INK : dim(0.5), spacing: 3 });
    if (counts[t.id]) text(g, counts[t.id], cx + g.measureText(t.name).width / 2 + 10, ty + 1, { size: 12, color: on ? ACCENT : dim(0.4), sans: true, align: 'left' });
    if (on) { g.fillStyle = ACCENT; g.fillRect(cx - 14, ty + 18, 28, 2); }
    hits.push({ x: P.x + tw * i, y: ty - 22, w: tw, h: 46, act: 'tab', arg: t.id });
  });
  g.fillStyle = dim(0.1); g.fillRect(P.x, ty + 24, P.w, 1);

  // 内容区（可滚动，上下裁掉）
  const top = ty + 36, bottom = H - Math.max(16, inset.bottom + 10), viewH = bottom - top;
  g.save(); g.beginPath(); g.rect(0, top, W, viewH); g.clip(); g.translate(0, top - v.scroll);
  const page = v.tab === 'story' ? storyPage : v.tab === 'memory' ? memoryPage : keepsakePage;
  const contentH = page(g, v, P, viewH, hits, top - v.scroll);
  g.restore();
  // 内容比可见区高时，右边一条细的滚动条
  if (contentH > viewH + 2) {
    const bh = Math.max(28, viewH * viewH / contentH), by = top + (v.scroll / (contentH - viewH)) * (viewH - bh);
    g.fillStyle = dim(0.25); rr(g, W - 6, by, 3, bh, 1.5); g.fill();
  }
  return { hits, contentH, viewH };
}

function tabCounts(v) {
  const k = v.gallery.keepsake.length, { got, total } = v.gallery.progress;
  return { keepsake: k ? String(k) : '', story: total ? `${got}/${total}` : '', memory: v.collection.open ? `${v.collection.progress.got}` : '' };
}

// 一格的网格：列数跟着版心宽度走（手机 3 列，宽屏 4–5 列）
function gridOf(P) {
  const pad = 16, gap = 12, cols = P.w < 520 ? 3 : P.w < 760 ? 4 : 5;
  const cw = (P.w - pad * 2 - gap * (cols - 1)) / cols;
  return { cols, gap, pad, cw, ch: cw * 1.3 };
}
const cellXY = (P, G, i) => ({ x: P.x + G.pad + (i % G.cols) * (G.cw + G.gap), y: Math.floor(i / G.cols) * (G.ch + G.gap) });

// ---------- 留念 ----------
function keepsakePage(g, v, P, viewH, hits, ox) {
  const list = v.gallery.keepsake, G = gridOf(P);
  if (!list.length) {
    text(g, '还没有留念的照片', P.cx, viewH * 0.36, { size: 16, color: dim(0.7), spacing: 4 });
    text(g, '举起相机，想拍什么拍什么', P.cx, viewH * 0.36 + 30, { size: 13, color: dim(0.4), spacing: 3 });
    return 0;
  }
  list.forEach((ph, i) => {
    const { x, y } = cellXY(P, G, i);
    photoCell(g, x, y + 8, G.cw, G.ch, ph, `${i + 1}`);
    hits.push({ x, y: y + 8 + ox, w: G.cw, h: G.ch, act: 'open', arg: ph, scrolls: true });
  });
  return Math.ceil(list.length / G.cols) * (G.ch + G.gap) + 16;
}

function photoCell(g, x, y, w, h, photo, label) {
  g.fillStyle = dim(0.06); rr(g, x, y, w, h, 6); g.fill();
  const pr = printOf(photo), capH = 22, box = containRect(pr.width, pr.height, w - 12, h - 12 - capH);
  g.save(); g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 8; g.shadowOffsetY = 2;
  g.drawImage(pr, x + (w - box.w) / 2, y + 6 + (h - 12 - capH - box.h) / 2, box.w, box.h);
  g.restore();
  text(g, label, x + w / 2, y + h - capH / 2 - 2, { size: 12, color: dim(0.65), spacing: 2, sans: true });
}

// ---------- 剧情 ----------
function storyPage(g, v, P, viewH, hits, ox) {
  const slots = v.gallery.story, { got, total } = v.gallery.progress, G = gridOf(P);
  // 进度：一行小菱形，每个剧情一枚，解锁的填上颜色
  text(g, `已解锁 ${got} / ${total}`, P.cx, 22, { size: 15, weight: 600, spacing: 3 });
  const pip = 9, pg = 18, px = P.cx - ((total - 1) * pg) / 2;
  slots.forEach((s, i) => diamond(g, px + i * pg, 52, pip * 0.55, s.photo ? ACCENT : null, s.photo ? null : dim(0.4)));
  const top = 78;
  slots.forEach((s, i) => {
    const { x, y } = cellXY(P, G, i), yy = y + top;
    if (s.photo) {
      photoCell(g, x, yy, G.cw, G.ch, s.photo, `${String(s.index).padStart(2, '0')}  ${s.title}`);
      hits.push({ x, y: yy + ox, w: G.cw, h: G.ch, act: 'open', arg: s.photo, scrolls: true });
    } else lockedCell(g, x, yy, G.cw, G.ch, s);
  });
  return top + Math.ceil(slots.length / G.cols) * (G.ch + G.gap) + 16;
}

function lockedCell(g, x, y, w, h, slot) {
  g.setLineDash([5, 5]); g.strokeStyle = dim(0.26); g.lineWidth = 1.2; rr(g, x + 0.5, y + 0.5, w - 1, h - 1, 6); g.stroke(); g.setLineDash([]);
  text(g, String(slot.index).padStart(2, '0'), x + 10, y + 16, { size: 12, color: dim(0.4), align: 'left', spacing: 2, sans: true });
  lock(g, x + w / 2, y + h * 0.4, Math.min(w * 0.3, 30), dim(0.28));
  const lines = wrap(g, slot.hint || (slot.planned ? '敬请期待' : '？'), w - 20, 11);
  lines.slice(0, 3).forEach((l, i) => text(g, l, x + w / 2, y + h * 0.64 + i * 16, { size: 11, color: dim(0.4) }));
}

// ---------- 记忆物件 ----------
function memoryPage(g, v, P, viewH, hits) {
  const col = v.collection, G = gridOf(P);
  if (col.open && col.objects.length) {
    col.list.forEach((o, i) => {
      const { x, y } = cellXY(P, G, i);
      if (o.found) {
        g.fillStyle = dim(0.06); rr(g, x, y + 8, G.cw, G.ch, 6); g.fill();
        diamond(g, x + G.cw / 2, y + G.ch * 0.4, 12, ACCENT);
        text(g, o.name, x + G.cw / 2, y + G.ch - 20, { size: 13, spacing: 2 });
        hits.push({ x, y: y + 8, w: G.cw, h: G.ch, act: 'object', arg: o.id });
      } else lockedCell(g, x, y + 8, G.cw, G.ch, { index: i + 1, hint: '还没发现' });
    });
    return Math.ceil(col.objects.length / G.cols) * (G.ch + G.gap) + 16;
  }
  // v2 开放前：入口 + 说明 + 一排空位
  let y = viewH * 0.2;
  diamond(g, P.cx, y, 14, null, dim(0.55)); diamond(g, P.cx, y, 5, ACCENT);
  y += 44; text(g, '记忆里的物件', P.cx, y, { size: 20, weight: 600, spacing: 6 });
  y += 36;
  const chip = 'v2 开放', cw = 74;
  g.strokeStyle = dim(0.5); g.lineWidth = 1; rr(g, P.cx - cw / 2, y - 12, cw, 24, 12); g.stroke();
  text(g, chip, P.cx, y + 1, { size: 12, color: dim(0.8), spacing: 2, sans: true });
  y += 40;
  for (const l of wrap(g, '在照片里留意身边的老物件，它们藏着这里的人、手艺和壮锦的故事。', Math.min(P.w - 56, 360), 13)) { text(g, l, P.cx, y, { size: 13, color: dim(0.6), spacing: 1 }); y += 22; }
  y += 6; text(g, '物件会随时间不断增加', P.cx, y, { size: 12, color: dim(0.4), spacing: 3 });
  y += 36;
  const n = G.cols * 2, rowW = G.cols * G.cw + (G.cols - 1) * G.gap, sx = P.cx - rowW / 2, sh = G.cw;
  for (let i = 0; i < n; i++) {
    const x = sx + (i % G.cols) * (G.cw + G.gap), yy = y + Math.floor(i / G.cols) * (sh + G.gap);
    g.setLineDash([4, 5]); g.strokeStyle = dim(0.18); g.lineWidth = 1; rr(g, x + 0.5, yy + 0.5, G.cw - 1, sh - 1, 6); g.stroke(); g.setLineDash([]);
    text(g, '?', x + G.cw / 2, yy + sh / 2, { size: 18, color: dim(0.2), sans: true });
  }
  return y + 2 * (sh + G.gap) + 12;
}

// ---------- 大图 ----------
// v.viewer = { list: [照片], i, labelOf(photo, i) }
export function drawViewer(g, v) {
  const { W, H, lay } = v, P = lay.page, hits = [], vw = v.viewer, ph = vw.list[vw.i], inset = lay.inset;
  g.fillStyle = 'rgba(20,12,24,0.97)'; g.fillRect(0, 0, W, H);
  const pr = printOf(ph), top = inset.top + 64, bottom = H - Math.max(18, inset.bottom + 14) - 104;       // 底下留两行：说明文字 + 存图按钮
  const box = containRect(pr.width, pr.height, Math.min(P.w - 56, W - 56), bottom - top);
  const x = P.cx - box.w / 2, y = top + (bottom - top - box.h) / 2;
  g.save(); g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 24; g.shadowOffsetY = 6; g.drawImage(pr, x, y, box.w, box.h); g.restore();
  text(g, vw.labelOf(ph, vw.i), P.cx, y + box.h + 28, { size: 14, color: dim(0.75), spacing: 3 });
  // 关闭 · 翻页 · 存图
  const cy = inset.top + 34;
  g.strokeStyle = dim(0.8); g.lineWidth = 1.6; g.lineCap = 'round';
  g.beginPath(); g.moveTo(P.x + P.w - 36, cy - 8); g.lineTo(P.x + P.w - 20, cy + 8); g.moveTo(P.x + P.w - 20, cy - 8); g.lineTo(P.x + P.w - 36, cy + 8); g.stroke();
  hits.push({ x: P.x + P.w - 56, y: cy - 26, w: 56, h: 52, act: 'viewerClose' });
  if (vw.list.length > 1) {
    text(g, `${vw.i + 1} / ${vw.list.length}`, P.cx, cy, { size: 13, color: dim(0.6), spacing: 3, sans: true });
    const ay = H * 0.45;
    text(g, '‹', P.x + 26, ay, { size: 38, color: dim(0.7), sans: true }); text(g, '›', P.x + P.w - 26, ay, { size: 38, color: dim(0.7), sans: true });
    hits.push({ x: P.x, y: ay - 60, w: 64, h: 120, act: 'prev' }, { x: P.x + P.w - 64, y: ay - 60, w: 64, h: 120, act: 'next' });
  }
  const by = H - Math.max(18, inset.bottom + 14) - 18, bw = 150;
  g.strokeStyle = dim(0.5); g.lineWidth = 1; rr(g, P.cx - bw / 2, by - 18, bw, 36, 18); g.stroke();
  text(g, v.touch ? '存到手机相册' : '下载到电脑', P.cx, by + 1, { size: 14, spacing: 3 });
  hits.push({ x: P.cx - bw / 2, y: by - 18, w: bw, h: 36, act: 'save' });
  return { hits };
}

// ---------- 入口按钮（不举相机时，屏幕角上的小按钮）----------
// 一圈小圆牌，里面一叠相纸；右上一个小点标出照片总数（一张也没有就不显示）
export function albumButtonCanvas({ count }, s = 2) {
  const W = 46, [c, g] = cv(W * s, W * s); g.scale(s, s);
  g.fillStyle = 'rgba(42,26,46,0.55)'; g.beginPath(); g.arc(W / 2, W / 2, 20, 0, 7); g.fill();
  g.strokeStyle = 'rgba(245,239,225,0.8)'; g.lineWidth = 1.2; g.stroke();
  g.save(); g.translate(W / 2, W / 2 + 1); g.rotate(-0.16); g.strokeStyle = dim(0.6); g.lineWidth = 1.2; g.strokeRect(-8, -9, 15, 18); g.restore();
  g.save(); g.translate(W / 2, W / 2 + 1); g.rotate(0.1); g.fillStyle = '#f7f2e6'; g.fillRect(-8, -9, 15, 18); g.fillStyle = 'rgba(90,60,80,0.35)'; g.fillRect(-6, -7, 11, 10); g.restore();
  if (count) {
    const t = count > 99 ? '99+' : String(count), r = t.length > 2 ? 9 : 7;
    g.fillStyle = 'rgba(224,115,92,0.95)'; g.beginPath(); g.arc(W - 8, 9, r, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.font = `600 ${t.length > 2 ? 8 : 9}px ${FONT_SANS}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, W - 8, 9.5);
  }
  return c;
}
