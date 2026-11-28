// 光落在空凳和织机之间，门里留暗。远山沿用扩景图自带的空气透视。
import { buildAtmosphere } from '../../render/atmosphere.js';
import { THREE, UNIT, ORDER, shader, orderOf } from '../../render/gl.js';
import { config } from '../../app/config.js';
import { smooth } from '../../core/math.js';
import { platform } from '../../platform/index.js';

const slope = -0.34;

export const ATMOS = {
  mist: [0, -10, 45, 135], lowFog: [24, 85, 0.12], air: [24, 130, 0.24], fogCol: '#e3c8b4',
  haze: false,
  bands: [
    // 草坡、瓦屋和山脚在左右转头时会错开。雾压在两边，院落正中留给木屋和织机。
    { x: -22, z: -24, y: -1.3, w: 24, h: 5.8, opacity: 0.53, speed: 0.004 },
    { x: 24, z: -24, y: -1.3, w: 24, h: 5.8, opacity: 0.63, speed: 0.004 },
    { x: -15.5, z: -12.1, y: -1.0, w: 16, h: 3.15, opacity: 0.48, speed: 0.007 },
    { x: 16.8, z: -12.8, y: -1.0, w: 16.5, h: 3.3, opacity: 0.58, speed: 0.006 },
    // 狭巷尽头的地面和墙脚化进一小团雾，近处水缸仍然清楚。
    { x: 11.8, z: -29, y: -0.9, w: 7.2, h: 3.6, opacity: 0.62, speed: 0.004 },
  ].map(band => ({ ...band, color: '#e6e4d6', softBase: true })),
  rays: [
    { tex: 'glow', lie: true, w: 1.55, h: 1.95, color: '#ffbb73',
      opacity: 0.23, order: ORDER.shadow - 0.4, breathe: 0.22 },
    { tex: 'dapple', lie: true, w: 1.95, h: 2.1, color: '#ffcb85',
      opacity: 0.66, order: ORDER.shadow - 0.3, breathe: 0.35, speed: 0.65 },
  ],
  // 粒子位置相对落点，随高度向光束来处偏移。
  motes: { count: 20, box: [-0.36, 0.16, -0.18, 0.36, 1.95, 0.18], size: 24 },
};

// 两道宽窄不同的漏光，边缘和上下端都化开。用暖色轻混合，保留木墙和纸纹。
const SUN_FS = `
  uniform float opacity;
  varying vec2 vUv;
  void main() {
    float x = vUv.x - 0.5;
    float broad = 1.0 - smoothstep(0.02, 0.43, abs(x + 0.08));
    float narrow = 1.0 - smoothstep(0.015, 0.14, abs(x - 0.20));
    float ends = smoothstep(0.0, 0.24, vUv.y) * (1.0 - smoothstep(0.67, 1.0, vUv.y));
    float a = (0.75 * broad + 0.5 * narrow) * ends * opacity;
    gl_FragColor = vec4(vec3(1.0, 0.84, 0.61) * a, a);
  }`;

function sunShaft(scene, x, z, width, height) {
  const geometry = UNIT.clone();
  geometry.scale(width, height, 1);
  geometry.applyMatrix4(new THREE.Matrix4().makeShear(0, 0, slope, 0, 0, 0));
  const beam = new THREE.Mesh(geometry, shader(SUN_FS, { opacity: { value: 0 } }));
  beam.position.set(x, 0, z);
  beam.renderOrder = orderOf(z);
  scene.add(beam);
  return beam;
}

const DUST_VS = `
  uniform float uTime, uSize, reveal;
  attribute float aSeed;
  varying float vA;
  void main() {
    float phase = aSeed * 37.0;
    float drift = uTime * (0.30 + 0.26 * fract(aSeed * 13.7));
    vec3 p = position;
    p.y += 0.13 * sin(drift + phase) + 0.04 * sin(drift * 1.6 - phase);
    p.x += 0.22 * sin(drift * 1.15 + phase) + ${slope} * p.y;
    p.z += 0.13 * cos(drift * 0.8 - phase);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * (0.50 + 0.98 * pow(aSeed, 1.7)) / max(0.5, -mv.z);
    vA = reveal * (0.28 + 0.65 * smoothstep(-0.55, 0.9, sin(drift * 1.45 + phase)));
  }`;

export function courtyardBreeze(world) {
  // 落点定在织机前横梁脚下，斜光向上擦过左侧木架。
  const loom = world.cards.C15;
  const sunPatch = { x: loom.group.position.x, z: loom.group.position.z + 0.36 };
  const atmosphere = buildAtmosphere(world.scene, {
    ...ATMOS, rays: ATMOS.rays.map(ray => ({ ...ray, ...sunPatch })),
  });
  const shaft = sunShaft(world.scene, sunPatch.x, sunPatch.z, 1.35, 2.65);
  const lane = sunShaft(world.scene, 6.3, -16.4, 2.9, 4.8);
  const dust = atmosphere.motePoints;
  dust.position.set(sunPatch.x, 0, sunPatch.z);
  dust.renderOrder = shaft.renderOrder + 0.1;
  dust.material.vertexShader = DUST_VS;
  dust.material.uniforms.reveal = { value: 0 };
  const flower = world.cards.C11;
  if (config.still) {
    for (const ray of atmosphere.rays) ray.material.uniforms.uTime = { value: 0 };
    atmosphere.motes.uniforms.uTime = { value: 0 };
    for (const band of atmosphere.bands) band.material.uniforms.speed.value = 0;
  }
  return (time) => {
    const t = config.still ? 0 : time;
    const wind = Math.sin(t * 0.86) * (0.65 + 0.35 * Math.sin(t * 0.31)) + 0.22 * Math.sin(t * 1.73);
    const upright = Math.min(1, flower.rise);
    const angle = 0.019 * wind * upright;
    // 茎脚在图宽约 19% 处，拿它作转轴。
    const stemX = (0.19 - 0.5) * flower.w;
    flower.mesh.rotation.z = angle;
    flower.mesh.position.set(stemX * (1 - Math.cos(angle)), -stemX * Math.sin(angle), 0);

    // 先让远巷透亮，等织机翻起才让近处的光与尘显出来。
    lane.material.uniforms.opacity.value = 0.13 * upright;
    lane.position.x = 6.3 - 0.10 * wind;
    const reveal = smooth(0.1, 1, loom.rise);
    // 叶隙缓缓横移，风转时落点也前后游走，偶尔在木架旁停留。
    const turn = Math.sin(t * 0.29);
    const x = sunPatch.x - 0.28 * wind + 0.27 * turn;
    const z = sunPatch.z + 0.24 * Math.sin(t * 0.48 + 0.65 * turn);
    shaft.position.x = dust.position.x = x;
    shaft.position.z = dust.position.z = z;
    shaft.material.uniforms.opacity.value = reveal * (0.29 + 0.025 * wind);
    dust.material.uniforms.reveal.value = reveal;
    dust.material.uniforms.uSize.value = ATMOS.motes.size * platform.size.dpr;
    for (const ray of atmosphere.rays) {
      ray.position.x = x;
      ray.position.z = z;
      ray.material.uniforms.opacity.value = ray.userData.base * reveal;
    }
    const dapple = atmosphere.rays[1];
    dapple.rotation.z = 0.16 * wind + 0.08 * turn;
    dapple.scale.x = ATMOS.rays[1].w * (1 + 0.09 * wind);
  };
}
