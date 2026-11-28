// 地：一大张垫底的纸，上面摊着石板、石阶、泉水这些地面片（出图里贴地的东西，按原图的透视摊在地上）。
// 画外不摆东西：地面和上面的一切往两侧、往远处慢慢化进雾里。
import { THREE, ORDER, SHARED, shader, fogUniforms } from './gl.js';
import { ISLAND_FS, PATCH_FS, WATER_FS } from './shaders.js';
import { floorRectGeometry } from '../world/painting.js';

// ---------- 地面片 ----------
// rect 是原图像素矩形（按 painting 这台参考相机摊到地上）；floor 是世界坐标的矩形（米）。两者给一个就行。
// flat：不用图上的颜色，只用它的轮廓涂一个平色（比如泉池底下垫一圈石岸）
export function groundPatch(painting, tex, rect, { order = ORDER.ground, tint = '#ffffff', water = false, opacity = 1, nx = 18, nz = 12, floor = null, geometry = null, flat = null, sparkle = 1, repeat = null } = {}) {
  const base = { ...fogUniforms(), map: { value: tex }, opacity: { value: opacity }, tint: { value: new THREE.Color(tint) } };
  const mat = water
    ? shader(WATER_FS, { ...base, uTime: SHARED.uTime, rip: { value: new THREE.Vector3(0.5, 0.5, 0) }, tilt: { value: new THREE.Vector2() }, sparkle: { value: sparkle } })
    : shader(PATCH_FS, { ...base, flatCol: { value: new THREE.Vector4(...(flat ? [...new THREE.Color(flat).toArray(), 1] : [0, 0, 0, 0])) } });
  const mesh = new THREE.Mesh(geometry ?? (floor ? floorRectGeometry(floor) : painting.patchGeometry(rect, { nx, nz })), mat);
  if (repeat) {                                                  // 世界坐标的大块地：图在上面重复铺 repeat = [横几次, 纵几次]（图要设成重复的 wrap）
    const uv = mesh.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * repeat[0], uv.getY(i) * repeat[1]);
  }
  mesh.renderOrder = order; mesh.frustumCulled = false;
  return mesh;
}

// ---------- 底 ----------
// 所有地面片下面垫的一大张纸：暖灰的石板底色，往远处、往两侧都化进雾里（见 shaders.js 的 FOG）。
// 以前这里是一块有撕纸边的"纸岛"；现在画外由雾来收，边缘看不见，就不再做了。
export function buildGround() {
  const g = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2), shader(ISLAND_FS, fogUniforms(), { opts: { transparent: false } }));
  g.renderOrder = ORDER.island; g.frustumCulled = false;
  return g;
}
