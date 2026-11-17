// 界面层：一块正交相机的小场景，所有界面小件都是 Sprite（一张贴图 + 位置、大小、透明度）。
// 每个小件只栅格化一次，之后只改位置、大小、透明度，不逐帧重画。
// 界面画在同一块 WebGL 画布里（不用 HTML 元素），搬进小程序时不用重写。
import { THREE, makeTexture } from '../render/gl.js';
import { solidCanvas } from '../render/procedural.js';
import { textCanvas } from './art.js';

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const FS = 'uniform sampler2D map; uniform vec3 tint; uniform float opacity; uniform vec2 rep; uniform vec2 off; varying vec2 vUv; void main(){ vec4 t = texture2D(map, vUv * rep + off); gl_FragColor = vec4(t.rgb * tint, t.a) * opacity; }';
const QUAD = new THREE.PlaneGeometry(1, 1);

export class Sprite {
  constructor(layer, src, w, h, order = 10, o = {}) {
    const tex = src.isTexture ? src : makeTexture(src, false);
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VS, fragmentShader: FS, transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false,
      blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { map: { value: tex }, tint: { value: new THREE.Color(o.tint || '#ffffff') }, opacity: { value: 1 }, rep: { value: new THREE.Vector2(1, 1) }, off: { value: new THREE.Vector2(0, 0) } },   // rep / off：只显示图的一块（定格的照片放大缩小）
    });
    this.mesh = new THREE.Mesh(QUAD, this.mat); this.mesh.renderOrder = order; this.mesh.frustumCulled = false;
    Object.assign(this, { w, h, x: 0, y: 0, s: 1, sx: 1, sy: 1, r: 0, a: o.a ?? 1 });
    layer.scene.add(this.mesh); layer.sprites.push(this);
  }
  setCanvas(c, w, h) { const old = this.mat.uniforms.map.value; this.mat.uniforms.map.value = makeTexture(c, false); if (old && old.dispose) old.dispose(); this.w = w; this.h = h; }
  put(H) {
    this.mesh.visible = this.a > 0.004; if (!this.mesh.visible) return;
    this.mesh.position.set(this.x, H - this.y, 0); this.mesh.scale.set(this.w * this.s * this.sx, this.h * this.s * this.sy, 1);
    this.mesh.rotation.z = -this.r; this.mat.uniforms.opacity.value = this.a;
  }
  hit(px, py, pad = 0) { return Math.abs(px - this.x) < (this.w * this.s) / 2 + pad && Math.abs(py - this.y) < (this.h * this.s) / 2 + pad; }
}

export class HudLayer {
  constructor() {
    this.scene = new THREE.Scene();
    this.cam = new THREE.OrthographicCamera(0, 1, 1, 0, -10, 10);
    this.sprites = []; this.W = 1; this.H = 1; this.dpr = 2;
    this.vp = null;            // 当前视口（见 app/viewport.js），ui = 设计框
  }
  resize(vp, dpr) {
    this.vp = vp; this.W = vp.W; this.H = vp.H; this.dpr = dpr;
    this.cam.right = vp.W; this.cam.top = vp.H; this.cam.updateProjectionMatrix();
  }
  get ui() { return this.vp.ui; }
  sprite(src, w, h, order, o) { return new Sprite(this, src, w, h, order, o); }
  solid(color, order, a = 1) { return new Sprite(this, solidCanvas(color), 1, 1, order, { a }); }
  text(str, o, order = 50) { const t = textCanvas(str, { s: this.dpr, ...o }); return new Sprite(this, t.canvas, t.w, t.h, order, { a: 0 }); }
  // 把整块铺满窗口
  fill(sp) { sp.x = this.W / 2; sp.y = this.H / 2; sp.w = this.W; sp.h = this.H; }
  put() { for (const sp of this.sprites) sp.put(this.H); }
}
