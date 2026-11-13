// 入口：只做一件事——启动。
import { boot } from './app/app.js';
import { platform } from './platform/index.js';

boot(platform.query('map') || 'prologue').catch((e) => {
  console.error(e);
  const t = document.createElement('pre');
  t.style.cssText = 'position:fixed;left:8px;top:8px;right:8px;color:#fff;font:12px/1.4 monospace;white-space:pre-wrap;z-index:9;background:#400;padding:8px';
  t.textContent = String(e && e.stack || e);
  document.body.appendChild(t);
});
