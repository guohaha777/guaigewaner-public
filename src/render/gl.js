// 渲染底座：Three.js 的出入口、贴图和材质的小工厂。
// 别的文件只从这里拿 THREE，换 Three.js 版本或小程序适配包时只动这一处。
import * as THREE from '../../lib/three.module.min.js';

THREE.ColorManagement.enabled = false; // 贴图颜色原样输出，画成什么样就是什么样

export { THREE };

// 相机能看到哪一层：EYE 只有眼睛看得见，LENS 只有相机屏幕里看得见（比如水里的狗纹）
export const LAYER = { BASE: 0, EYE: 1, LENS: 2 };

// 底边在原点、朝上长的单位片：卡绕着"脚"站起来
export const UNIT = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);

// 所有材质共用的东西：时间（每帧改一次）和空气（雾）的颜色、远近
export const SHARED = {
  uTime: { value: 0 },
  fogCol: { value: new THREE.Color('#e9ece3') },
  fogNear: { value: 16 }, fogFar: { value: 150 }, fogMax: { value: 0.7 },
  // 贴地的雾：从 x 米开始、到 y 米最浓，最浓是 z。地图可以改（layout.js 的 ATMOS.lowFog）
  lowFog: { value: new THREE.Vector3(15, 64, 0.9) },
  // 画外的雾：以 (x, z) 为中心，半径 r0 以内清楚，到 r1 完全化进雾里。地图可以改（world.setMist）
  mist: { value: new THREE.Vector4(1, -9, 13, 30) },
  // 对焦：x 是对焦的距离（米），y 是虚化强度。y = 0 就是眼睛看（不虚化）；只有相机屏幕和拍出来的照片才打开
  focus: { value: new THREE.Vector2(10, 0) },
  // 褪色（回忆）：grey 是褪掉多少（0 原色 · 1 全灰）；greyZone = (x, z, 半径, 边宽)：这个圆以内的颜色先回来（半径从 0 长大 = 颜色从那一点漫开）。
  // 写了 keep 的材质（小狗、有故事的东西、光）不褪
  grey: { value: 0 },
  greyZone: { value: new THREE.Vector4(0, 0, 0, 1) },
  // 褪成什么颜色：greyTone 是那张"旧纸"的颜色（默认带一点暖的灰；第二章是做旧的土黄）；greyHue 褪了以后还留几成原来的颜色（0 全褪）
  greyTone: { value: new THREE.Vector3(1.0, 0.975, 0.95) }, greyHue: { value: 0 },
  // 褪色时一直留着颜色的两块地方（方的，边是软的）：(中心 x, 中心 z, 半宽, 半深)，米；greyEdge 软边多宽。半宽是负的 = 没有这块
  greyBoxA: { value: new THREE.Vector4(0, 0, -1e4, -1e4) }, greyBoxB: { value: new THREE.Vector4(0, 0, -1e4, -1e4) }, greyEdge: { value: 1.2 },
  // 时辰（第二章：天翻面）：x 傍晚了多少 · y 夜深了多少 · z 那盏灯亮了多少 · w 灯照多远（米）。都是 0 就是白天，什么都不改。
  // 夜里整个场景沉进带梅紫的靛黑、几乎没有颜色；灯照到的地方颜色回来（features/daynight.js）。写了 keep 的材质不受影响
  tod: { value: new THREE.Vector4(0, 0, 0, 3) },
  lampPos: { value: new THREE.Vector3(0, -99, 0) },
};
// 要用雾的材质把这个摊进 uniforms。fogMax：这张卡最多被远处的空气盖掉多少；mistK：受不受"画外的雾"影响（远山填 0）；keep：褪色时它不褪
export const fogUniforms = ({ fogMax, mistK = 1, keep = 0 } = {}) => ({
  fogCol: SHARED.fogCol, fogNear: SHARED.fogNear, fogFar: SHARED.fogFar, mist: SHARED.mist, focus: SHARED.focus, lowFog: SHARED.lowFog,
  fogMax: fogMax != null ? { value: fogMax } : SHARED.fogMax, mistK: { value: mistK },
  grey: SHARED.grey, greyZone: SHARED.greyZone, keep: { value: keep ? 1 : 0 },
  greyTone: SHARED.greyTone, greyHue: SHARED.greyHue, greyBoxA: SHARED.greyBoxA, greyBoxB: SHARED.greyBoxB, greyEdge: SHARED.greyEdge,
  tod: SHARED.tod, lampPos: SHARED.lampPos,
});

export function makeTexture(src, mip = true) {
  const t = new THREE.Texture(src);
  t.premultiplyAlpha = true;
  t.generateMipmaps = mip;
  t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

export const VS_PLAIN = `
varying vec2 vUv; varying vec3 vW;
void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

// 世界里的东西都不开深度测试，靠 renderOrder 从远到近一层层盖上去（和剪纸一层层叠起来一样）
export function shader(fs, uniforms, extra = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: extra.vs || VS_PLAIN, fragmentShader: fs, uniforms,
    transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, ...extra.opts,
  });
}

// 越远的东西 renderOrder 越小
export const orderOf = (z) => 100 + (200 + z) * 4;

// 固定的层次：天 < 云 < 天边的雾 < 垫底的地 < 地面片 < 影子 < 脚印 < 各张卡（按远近）
export const ORDER = { sky: 0, cloud: 1, haze: 2, island: 10, ground: 11, water: 11.4, steps: 11.7, shadow: 12, paws: 13 };
