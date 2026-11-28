import { THREE } from '../../render/gl.js';

// 原画的近脚和远脚落在不同的像素行。UV 从左下起算，每对数是一个脚底中心。
const profiles = {
  C21: {
    viewX: -1.5, ends: [-0.025, 0.67], seat: [0.36, 0.86],
    feet: [[0.04, 0.071], [0.082, 0.003], [0.15, 0.162], [0.186, 0.102],
      [0.265, 0.227], [0.302, 0.176], [0.396, 0.31], [0.431, 0.264],
      [0.514, 0.375], [0.55, 0.335], [0.623, 0.443], [0.655, 0.403],
      [0.718, 0.50], [0.76, 0.457], [0.827, 0.58], [0.861, 0.537],
      [0.923, 0.639], [0.955, 0.605]],
  },
  C25: {
    viewX: 1.5, ends: [0.58, -0.025], seat: [0.84, 0.48],
    feet: [[0.057, 0.493], [0.135, 0.552], [0.302, 0.36], [0.375, 0.433],
      [0.60, 0.198], [0.675, 0.267], [0.862, 0.003], [0.956, 0.089]],
  },
};
const lerp = THREE.MathUtils.lerp;

// 沿原机位的视线还原进深：凳脚落在地面，凳面保持连贯，道具沿用宿主凳面的透视。
export function benchSurface(id, placements, manifest, eye) {
  const hostId = id.endsWith('a') ? id.slice(0, -1) : id;
  const profile = profiles[hostId];
  if (!profile) return undefined;
  const item = placements[id], host = placements[hostId];
  const height = item.wm * manifest[id].h / manifest[id].w;
  const hostHeight = host.wm * manifest[hostId].h / manifest[hostId].w;
  const [x, z] = item.pos;
  // 靠着右凳的雨伞和挎包也有各自落地的尖端。
  const feet = id === hostId ? profile.feet : id === 'C25a' ? [[0.018, 0.168], [0.93, 0.003]] : [];
  const columns = [[0, feet[0]?.[1] ?? 0]];
  for (const [u, v] of feet) columns.push([u - 0.012, v], [u + 0.012, v]);
  columns.push([1, feet.at(-1)?.[1] ?? 0]);
  const pos = [], uv = [], indices = [];
  for (const [i, [u, foot]] of columns.entries()) {
    const px = x + (u - 0.5) * item.wm;
    const rayX = px - profile.viewX;
    const hostU = (profile.viewX + rayX * host.pos[1] / z - host.pos[0]) / host.wm + 0.5;
    const axisY = host.lift + lerp(...profile.ends, hostU) * hostHeight;
    const seatDepth = eye / (eye - axisY);
    const footDepth = feet.length ? eye / (eye - item.lift - foot * height) : seatDepth;
    const seat = id === hostId ? lerp(...profile.seat, u) : 0.42;
    for (const [v, depth] of [[0, footDepth], [foot, footDepth], [seat, seatDepth], [1, seatDepth]]) {
      // 伞和包斜靠在长凳上，沿整件保持平直，在脚尖处与地面相交。
      const k = id === 'C25a' ? 1 / (1 / footDepth - 0.07 * (v - foot)) : depth;
      const py = item.lift + v * height;
      pos.push((profile.viewX + rayX * k - x) / item.wm, (eye + (py - eye) * k - item.lift) / height, z * (k - 1) / item.wm);
      uv.push(u, v);
    }
    if (i > 0) for (let j = 0; j < 3; j++) {
      const a = (i - 1) * 4 + j;
      indices.push(a, a + 4, a + 1, a + 1, a + 4, a + 5);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  return geometry;
}
