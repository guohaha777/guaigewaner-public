// 一串脚印，躺在地上。返回这串脚印，用来逐个显出来。
import { THREE, ORDER, makeTexture } from '../render/gl.js';
import { cardMaterial } from '../render/card.js';
import { pawTexture } from '../render/procedural.js';

let dry = null, wet = null;

export function pawTrail(world, points, isWet = false, step = 0.8) {
  const tex = isWet ? (wet ||= makeTexture(pawTexture(true))) : (dry ||= makeTexture(pawTexture(false)));
  const out = [];
  let side = 1;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i], b = points[i + 1], len = a.distanceTo(b), n = Math.max(1, Math.round(len / step));
    const ang = Math.atan2(b.x - a.x, b.z - a.z);
    for (let k = 0; k < n; k++) {
      const p = a.clone().lerp(b, (k + 0.5) / n);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.54).rotateX(-Math.PI / 2), cardMaterial(tex, { ao: 1, fogMax: 0.2 }));
      m.material.uniforms.opacity.value = 0;
      m.position.set(p.x + Math.cos(ang) * 0.16 * side, 0.03, p.z - Math.sin(ang) * 0.16 * side);
      m.rotation.y = ang + Math.PI; m.renderOrder = ORDER.paws; side = -side;
      m.frustumCulled = false;
      world.scene.add(m); out.push(m);
    }
  }
  return out;
}
