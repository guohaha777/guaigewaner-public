// 按场景原图摆东西。
//
// 每张地图有一幅场景原图（序章是 00_序章村口_3比2宽幅.png，第一章是 03_第一户旧屋_3比2上下扩展.png）。
// 我们把它当成一台参考相机拍的照片：知道相机多高、视野多大、地平线在哪，原图上任何一个落在地上的点，
// 都能反推出它在 3D 空间里的真实位置。
//
// 这样每件东西只需要写：它的脚落在原图的哪个像素 (u, v)、它在原图里多宽。
// 远近、大小、前后遮挡都由地面几何自己算出来，不用手调 z；
// 从参考机位看过去，和原图对得上；走近、转头时，脚始终踩在同一块地上。
//
// 每张地图在自己的 layout.js 里写一份 PAINTING（参考相机的参数），世界按它建一台 Painting（world.painting）。
import { THREE } from '../render/gl.js';

const RAD = Math.PI / 180;

// 参考相机的默认参数（序章那幅图的值）。新地图只写和它不同的几项
export const DEFAULT_REF = {
  w: 1536, h: 1024,
  hfov: 62,          // 原图的横向视野（度）
  eye: 1.6,          // 相机离地（米）
  pitchDown: 5,      // 相机低头多少度（负数是抬头）。决定地平线在原图的哪一行：序章 v = 400
  far: 420,          // 地平线附近一律当成这么远，避免除以零
};

export class Painting {
  constructor(ref = {}) {
    const R = this.ref = { ...DEFAULT_REF, ...ref };
    this.F = R.w / 2 / Math.tan((R.hfov / 2) * RAD);              // 以像素计的焦距
    this.CP = Math.cos(R.pitchDown * RAD); this.SP = Math.sin(R.pitchDown * RAD);
    this.horizonV = R.h / 2 - this.F * Math.tan(R.pitchDown * RAD);
  }

  // 原图 (u, v) 这个像素，落在离地 elev 米的水平面上的哪一点。相机站在原点。
  groundPoint(u, v, elev = 0) {
    const { ref: R, F, CP, SP } = this;
    const dx = (u - R.w / 2) / F, dy = -(v - R.h / 2) / F;        // 相机坐标系里的射线（z = -1）
    const ry = dy * CP - SP, rz = -dy * SP - CP;                    // 绕 x 轴转回水平
    const drop = elev - R.eye;                                      // 目标平面比相机低多少
    let t = ry < -1e-4 ? drop / ry : R.far;                         // 在地平线之上（ry ≥ 0）就当无穷远
    t = Math.min(t, R.far / Math.max(1e-3, -rz));
    return new THREE.Vector3(dx * t, elev, rz * t);
  }

  // 一张立着的卡：脚在 (u, v)，在原图里宽 pw 像素。
  // 返回世界位置、宽度，和"原图里一个像素在这个远近是多少米"（px，抬高用）；anchor 是接地点在图上的横向比例（0 左 / 0.5 中 / 1 右）。
  standing(u, v, pw, { anchor = 0.5, elev = 0 } = {}) {
    const p = this.groundPoint(u, v, elev);
    const depth = this.ref.eye * this.SP - p.z * this.CP;          // 沿相机光轴的距离
    const px = depth / this.F, w = pw * px;
    p.x += (0.5 - anchor) * w;                                      // 让接地点（不一定是底边中点）落在 u 上
    return { x: p.x, y: elev, z: p.z, w, px };
  }

  // 把一张摆好的卡（o：x, y, z, w）挪到 z 这一层，从参考机位看过去位置和大小都不变（沿着视线推过去）。
  // 贴在别的卡上的配件用：挂在墙上的布、廊上的箱子，深度要和它贴着的那张卡一样，走近了才不会分开
  onPlane(o, z) {
    const k = z / o.z, eye = this.ref.eye;
    return { ...o, x: o.x * k, y: eye + (o.y - eye) * k, z, w: o.w * k };
  }

  // 原图上的 v 不能比地平线更高（那里的地在无穷远）
  clampV(v) { return Math.max(this.horizonV + 4, v); }

  // 把原图上的一个矩形（左上 u0,v0 / 右下 u1,v1）摊到地上：返回一块细分网格。
  // 每个顶点的 UV 是它在原图矩形里的相对位置，从参考机位看正好和原图重合，走近或转头时它就是一块真正的地。
  patchGeometry(rect, { nx = 16, nz = 12, elev = 0 } = {}) {
    const [u0, v0, u1, v1] = rect;
    const pos = [], uv = [], idx = [];
    for (let j = 0; j <= nz; j++) {
      for (let i = 0; i <= nx; i++) {
        const a = i / nx, b = j / nz;
        const p = this.groundPoint(u0 + (u1 - u0) * a, this.clampV(v0 + (v1 - v0) * b), elev);
        pos.push(p.x, p.y, p.z); uv.push(a, 1 - b);
      }
    }
    const row = nx + 1;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const a = j * row + i, b = a + 1, c = a + row, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  }

  // 地面片上一点（在片自己的 UV 里，u 向右 0..1，v 自上而下 0..1）对应的世界位置
  patchPoint(rect, a, b, elev = 0) {
    const [u0, v0, u1, v1] = rect;
    return this.groundPoint(u0 + (u1 - u0) * a, this.clampV(v0 + (v1 - v0) * b), elev);
  }

  // 水面遮罩要的 uniform：着色器（WATER_MASK）拿它把"屏幕上这一点看到的水平面上的点"反推回原图像素，
  // 再去泉池那张图的透明度里查"这里是不是水"。倒影因此只留在水上，不会越过池沿落到石岸上。
  waterMaskUniforms(tex, rect) {
    const R = this.ref;
    return {
      waterMap: { value: tex }, waterRect: { value: new THREE.Vector4(...rect) },
      refCam: { value: new THREE.Vector4(this.F, this.CP, this.SP, R.eye) }, refSize: { value: new THREE.Vector2(R.w, R.h) },
    };
  }

  // 原图上的一个矩形落在地上，占的世界范围（取外包矩形）：给走路的碰撞用
  rectOnGround(u0, v0, u1, v1) {
    const pts = [[u0, v0], [u1, v0], [u0, v1], [u1, v1]].map(([u, v]) => this.groundPoint(u, this.clampV(v)));
    const xs = pts.map((p) => p.x), zs = pts.map((p) => p.z);
    return { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
  }
}

// 世界坐标里的一块平地（x0,z0 → x1,z1，米）：原图够不到的地方（镜头身后、脚下）用它铺。
// x0 > x1 或 z0 > z1 表示翻转。和参考相机无关
export function floorRectGeometry([x0, z0, x1, z1]) {
  const pos = [x0, 0, z0, x1, 0, z0, x1, 0, z1, x0, 0, z1];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2));
  g.setIndex([0, 2, 1, 0, 3, 2]);
  return g;
}
