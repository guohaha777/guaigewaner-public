// 纸卡：一张立着的平面，放在真正的 3D 空间里。
// 透视、遮挡、视差由空间自己产生。
//
// 稳：卡的脚钉死在地上，整张卡不倒、不晃（只有小狗这种活物 live:true 才有弹簧）。
// 唯一会动的是草木的梢头（sway），位移乘 uv.y²，贴地那一排顶点永远不动。
import { THREE, UNIT, SHARED, ORDER, shader, fogUniforms, orderOf } from './gl.js';
import { CARD_VS, CARD_FS, SHADOW_FS } from './shaders.js';
import { Spring } from '../core/clock.js';
import { config } from '../app/config.js';

// 清早的低太阳，从村子后面的左侧照过来，影子朝你这边拉长
export const SUN = new THREE.Vector3(0.46, -0.72, 0.5).normalize();
const _v = new THREE.Vector3();

export function cardMaterial(tex, o = {}) {
  return shader(CARD_FS, {
    ...fogUniforms({ fogMax: o.fogMax, mistK: o.mistK, keep: o.keep }),
    uTime: SHARED.uTime, uSway: { value: config.still ? 0 : (o.sway || 0) * 2.4 }, uPhase: { value: o.phase || 0 },
    map: { value: tex }, tint: { value: new THREE.Color(o.tint || '#ffffff') },
    shadeCol: { value: new THREE.Color(o.shadeCol || '#5e3f6b') },
    shade: { value: o.shade || 0 }, fog: { value: o.fog || 0 }, opacity: { value: o.opacity ?? 1 },
    core: { value: 0 }, lit: { value: o.lit || 0 }, ao: { value: o.ao ?? 0.8 }, clipX: { value: 1e6 },
    uvRect: { value: o.uvRect || new THREE.Vector4(0, 0, 1, 1) },     // 在贴图里取哪一块：普通卡是整张，图集动画是其中一帧
  }, { vs: CARD_VS });
}

export class Card {
  /**
   * o: x,y,z 脚的位置 · w 宽（米）· flip 左右翻 · tint/shade/lit/ao/fog 明暗 · sway 草木摆幅
   *    shadow 是否投影 · core 纸芯厚度 · order 手动层次 · live 活物（有弹簧）· sink 脚下沉多少
   *    crop [左, 上, 右, 下]（0..1）只用图的一部分（比如一长排房子只要近的那一段）
   *    footprint：沿纹理从左到右采样的墙脚 [x, z]，相对卡中心的米数；各列绕自己的脚同步翻起。
   */
  constructor(world, id, tex, o) {
    this.world = world; this.id = id; this.o = o;
    const [c0, r0, c1, r1] = o.crop || [0, 0, 1, 1];
    this.uvRect = new THREE.Vector4(c0, 1 - r1, c1 - c0, r1 - r0); o = { ...o, uvRect: this.uvRect };     // 材质们共用这一个矩形，换帧只改它
    this.animData = o.anim || null; this.animM = o.animM || 1; this.frame = 0;
    if (this.animData) { this.w = this.animData.fw * this.animM; this.h = this.animData.fh * this.animM; }
    else { this.w = o.w; this.h = o.h || (o.w * tex.image.height * (r1 - r0)) / (tex.image.width * (c1 - c0)); }
    this.group = new THREE.Group();
    this.sink = o.sink ?? 0.03;                         // 脚略微埋进地里，盖住接缝
    this.group.position.set(o.x, (o.y || 0) - this.sink, o.z);
    this.mat = cardMaterial(tex, { phase: (o.x * 1.7 + o.z * 0.9) % 6.28, ...o });
    const geo = o.surface || (o.footprint
      ? new THREE.PlaneGeometry(1, 1, o.footprint.length - 1, 1).translate(0, 0.5, 0)
      : UNIT);
    if (o.surface) this.surfaceRest = geo.attributes.position.array.slice();
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.flip = o.flip ? -1 : 1;
    this.mesh.scale.set(this.w * this.flip, this.h + this.sink, 1);
    this.mesh.renderOrder = o.order ?? orderOf(o.z);
    this.o = o;
    this.mesh.frustumCulled = false;
    this.group.add(this.mesh);
    if (o.core) {                                       // 纸的厚度：后面垫一张错开一点的纸芯
      const m = cardMaterial(tex, o); m.uniforms.core.value = 1;
      this.core = new THREE.Mesh(UNIT, m);
      this.core.scale.copy(this.mesh.scale);
      this.core.position.set(0.012 + this.w * 0.004, -0.008, -0.02);
      this.core.renderOrder = this.mesh.renderOrder - 0.5;
      this.core.frustumCulled = false;
      this.group.add(this.core);
    }
    this.rise = o.rise ?? 1;                            // 0 躺着，1 立着
    this._rise = -1;
    if (o.live) { this.lean = new Spring(40, 4.4); this.live = true; }
    if (o.shadow !== false && !o.ground) this.makeShadow(tex);
    world.scene.add(this.group);
    if (this.animData) this.setFrame(0);
    this.update(0);
  }

  // ---- 图集动画（小狗）：整张图集一张贴图，用 UV 矩形切出一帧；每帧有自己的落地点（anchor）----
  setAtlas(tex, anim, m = this.animM) {
    this.animData = anim; this.animM = m;
    this.mat.uniforms.map.value = tex;
    if (this.core) this.core.material.uniforms.map.value = tex;
    if (this.shadowMat) this.shadowMat.uniforms.map.value = tex;
    this.setFrame(0);
  }
  setFrame(i) {
    const A = this.animData, f = A.frames[i], M = this.animM;
    this.frame = i;
    this.uvRect.set(f[0], 1 - (f[1] + f[3]), f[2], f[3]);                  // 图集坐标左上为原点，贴图 v 向上
    const [ax, ay] = A.anchor[i];
    this.w = A.fw * M; this.h = A.fh * M;
    this.mesh.scale.set(this.w * this.flip, this.h, 1);
    this.mesh.position.set(this.flip * (A.fw / 2 - ax) * M, this.sink - (A.fh - ay) * M, 0);   // 落地点对准脚下，不是对准图的底边
    if (this.core) { this.core.scale.copy(this.mesh.scale); this.core.position.set(this.mesh.position.x + 0.012, this.mesh.position.y - 0.008, -0.02); }
    this.shadowDirty = true;
  }

  makeShadow(tex) {
    const shaped = this.o.footprint || this.o.surface;
    const g = shaped ? this.mesh.geometry.clone() : new THREE.BufferGeometry();
    if (!shaped) {
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
      const u0 = this.flip < 0 ? 1 : 0, u1 = 1 - u0;
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([u0, 0, u1, 0, u1, 1, u0, 1]), 2));
      g.setIndex([0, 1, 2, 0, 2, 3]);
    }
    this.shadowMat = shader(SHADOW_FS, { ...fogUniforms(), map: { value: tex }, opacity: { value: 1 }, uvRect: { value: this.uvRect } });
    this.shadow = new THREE.Mesh(g, this.shadowMat);
    this.shadow.frustumCulled = false; this.shadow.renderOrder = ORDER.shadow;
    this.world.scene.add(this.shadow);
    this.shadowDirty = true;
  }

  setTexture(tex, w) {
    this.mat.uniforms.map.value = tex;
    if (this.core) this.core.material.uniforms.map.value = tex;
    if (this.shadowMat) this.shadowMat.uniforms.map.value = tex;
    this.w = w; this.h = (w * tex.image.height) / tex.image.width;
    this.setFlip(this.flip);
  }

  setFlip(f) {
    this.flip = f;
    if (this.animData) { this.setFrame(this.frame); return; }
    this.mesh.scale.set(this.w * f, this.h + this.sink, 1);
    if (this.core) this.core.scale.copy(this.mesh.scale);
    if (this.o.footprint) this.foldFootprint(this.group.rotation.x);
    else if (this.o.surface) this.foldSurface(this.group.rotation.x);
    else if (this.shadow) { const uv = this.shadow.geometry.attributes.uv; const u0 = f < 0 ? 1 : 0; uv.setX(0, u0); uv.setX(1, 1 - u0); uv.setX(2, 1 - u0); uv.setX(3, u0); uv.needsUpdate = true; }
    this.shadowDirty = true;
  }

  // 褪色（回忆）时这张卡留不留颜色
  setKeep(on) { this.mat.uniforms.keep.value = on ? 1 : 0; if (this.core) this.core.material.uniforms.keep.value = on ? 1 : 0; }

  // 整张卡（连纸芯和影子）的透明度：淡入淡出用
  setOpacity(v) { this.mat.uniforms.opacity.value = v; if (this.core) this.core.material.uniforms.opacity.value = v; this.shadowDirty = true; }

  kick(v) { if (this.live) this.lean.v += v; }
  place(x, y, z) { this.group.position.set(x, y - this.sink, z); this.shadowDirty = true; }
  setVisible(v) { this.group.visible = v; if (this.shadow) this.shadow.visible = v; }

  // 每帧：只有开场立起来的时候、和活物，才会有变化
  update(dt) {
    if (this.live) { this.lean.step(dt); this.shadowDirty = true; }
    const lean = this.live ? this.lean.x : 0;
    if (this.rise !== this._rise || this.live) {
      const angle = (this.rise - 1) * Math.PI * 0.5;
      this.group.rotation.set(angle, 0, lean);
      if (this.o.footprint) this.foldFootprint(angle);
      else if (this.o.surface) this.foldSurface(angle);
      this._rise = this.rise; this.shadowDirty = true;
    }
    if (this.shadow && this.shadowDirty) { this.updateShadow(); this.shadowDirty = false; }
  }

  foldFootprint(angle) {
    const feet = this.o.footprint, pos = this.mesh.geometry.attributes.position;
    const dy = Math.sin(angle) / this.mesh.scale.y, dz = Math.cos(angle);
    for (let i = 0; i < feet.length; i++) {
      const [x, depth] = feet[this.flip < 0 ? feet.length - 1 - i : i];
      // 在组旋转前逆转深度偏移，转完后每列的底点始终落在同一个世界坐标。
      pos.setXYZ(i, x / this.mesh.scale.x, 1 + depth * dy, depth * dz);
      pos.setXYZ(i + feet.length, x / this.mesh.scale.x, depth * dy, depth * dz);
    }
    pos.needsUpdate = true;
    this.mesh.geometry.computeBoundingSphere();
  }

  // 自定义纸面用宽度归一化进深。让纸面各处绕各自的深度翻起，脚和投影一起动。
  foldSurface(angle) {
    const pos = this.mesh.geometry.attributes.position, rest = this.surfaceRest;
    const dy = Math.sin(angle) / this.mesh.scale.y, dz = Math.cos(angle);
    for (let i = 0; i < pos.count; i++) {
      const j = i * 3, depth = rest[j + 2] * this.w;
      pos.setXYZ(i, rest[j], rest[j + 1] + depth * dy, depth * dz);
    }
    pos.needsUpdate = true;
    this.mesh.geometry.computeBoundingSphere();
  }

  updateShadow() {
    this.group.updateMatrixWorld(true);
    const pos = this.shadow.geometry.attributes.position, hw = this.w / 2;
    const mp = this.mesh.position, y0 = this.animData ? mp.y : this.sink, y1 = this.animData ? mp.y + this.h : this.h + this.sink;
    const pts = [[mp.x - hw, y0], [mp.x + hw, y0], [mp.x + hw, y1], [mp.x - hw, y1]];
    for (let i = 0; i < pos.count; i++) {
      if (this.o.footprint || this.o.surface) {
        _v.fromBufferAttribute(this.mesh.geometry.attributes.position, i).applyMatrix4(this.mesh.matrixWorld);
      } else {
        _v.set(pts[i][0], pts[i][1], 0).applyMatrix4(this.group.matrixWorld);
      }
      const k = Math.max(0, _v.y) / -SUN.y;
      pos.setXYZ(i, _v.x + SUN.x * k, 0.02, _v.z + SUN.z * k);
    }
    pos.needsUpdate = true;
    this.shadowMat.uniforms.opacity.value = (this.mat.uniforms.opacity.value) * (this.shadowOn === false ? 0 : 1) * (this.o.shadowK ?? 1);
    this.shadow.visible = this.group.visible && this.rise > 0.02;
  }
}
