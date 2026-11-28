import { THREE, orderOf } from '../../render/gl.js';
import { benchSurface } from './benches.js';

// 原图是平视的，光心在 (1152, 982)。用地平线上下对称的参考画幅，
// 保留拆件表的原始像素坐标。脚所在的行决定它离村道多远。
const horizon = 982;
const focal = 1460;
export const PAINTING = {
  w: 2304, h: horizon * 2, eye: 1.55, pitchDown: 0,
  hfov: 2 * Math.atan(1152 / focal) * 180 / Math.PI,
};

export const ENTRY = { pos: [0, PAINTING.eye, 0], yaw: 0, pitch: 0.045 };
export const STATIONS = [
  ENTRY,
  { pos: [-1.95, PAINTING.eye, 0], yaw: -0.15, pitch: 0.02 },
  { pos: [1.95, PAINTING.eye, 0], yaw: 0.15, pitch: 0.02 },
];
export const ROAD = [-2.85, -0.65, 2.85, 0.95];

// 门帘和内景跟着木屋立起，凳面物件跟着各自的凳子。
// C15、C16 共用一张织机画布；运行包裁除了透明边，但保留了各自的基线。
const SWAY = {
  C07: 0.012, C09: 0.010, C33L: 0.009, C33R: 0.011,
  C06: 0.009, yard_tree: 0.005, banyan: 0.002, leaf_fg: 0.010, mixed_bank: 0.010, wall_grass: 0.012,
};
const HOST = {
  C05: 'C04', C06: 'C04', C28: 'C10', C29: 'C14',
  C18a: 'C18', C19a: 'C19', C20a: 'C20', C21a: 'C21',
  C22a: 'C22', C24a: 'C24', C25a: 'C25', C26a: 'C26',
};
// 第三章布局编辑器导出的院落排布。pos、wm 和 lift 都以米为单位。
const YARD_PLACEMENT = {
  C06: { pos: [-0.02, -13.67], wm: 2.68, lift: 1.91 },
  C10: { pos: [-4.91, -9.14], wm: 4.00, lift: -0.47 },
  C11: { pos: [-3.12, -13.55], wm: 13.44, lift: -0.97 },
  C13: { pos: [5.21, -9.67], wm: 2.85, lift: -0.13 },
  C16: { pos: [-6.10, -6.88], wm: 0.47, lift: -0.14 },
  C21: { pos: [-3.15, -5.71], wm: 2.57, lift: -0.12 },
  C21a: { pos: [-2.26, -5.66], wm: 0.44, lift: 0.39 },
  C25: { pos: [3.38, -6.43], wm: 2.20, lift: -0.11 },
  C25a: { pos: [2.87, -6.38], wm: 1.07, lift: -0.05 },
  C28: { pos: [-4.25, -9.09], wm: 0.98, lift: 0.64 },
  C29: { pos: [3.98, -13.03], wm: 0.48, lift: 0.85 },
};
const YARD_ADDITIONS = [
  { id: 'leaf_fg_e1', tex: 'leaf_fg', pos: [-0.64, -3.13], wm: 0.83, shadow: false },
  { id: 'wall_grass_e2', tex: 'wall_grass', pos: [1.01, -3.06], wm: 0.88, shadow: false },
  { id: 'wall_grass_e6', tex: 'wall_grass', pos: [6.54, -8.62], wm: 0.37, shadow: false },
  { id: 'yarn_basket_e7', tex: 'yarn_basket', pos: [-5.13, -7.49], wm: 0.47, lift: -0.12 },
  { id: 'mixed_bank_e8', tex: 'mixed_bank', pos: [10.44, -31.32], wm: 2.07, lift: -0.24, shadow: false },
  { id: 'banana_e1', tex: 'banana', pos: [12.07, -27.73], wm: 2.24, lift: -0.20 },
  // 从村道左端斜看，格窗屋侧墙和右排屋之间会露出远处的平地；树和灌丛栽在屋后。
  { id: 'lane_back_tree', tex: 'banyan', pos: [13.2, -30.0], wm: 6.15, fog: 0.11, shadow: false },
  { id: 'lane_back_shrub', tex: 'mixed_bank', pos: [12.65, -29.2], wm: 2.8, flip: true, fog: 0.09, shadow: false },
];
const CARDS = [
  'C04', 'C05', 'C06', 'C07', 'C09', 'C11', 'C10', 'C13',
  'C14', 'C15', 'C16', 'C17', 'C18', 'C18a', 'C19', 'C19a', 'C20', 'C20a',
  'C21', 'C21a', 'C22', 'C22a', 'C23', 'C24', 'C24a', 'C25', 'C25a',
  'C26', 'C26a', 'C27', 'C28', 'C29', 'C30', 'C31', 'C32', 'C33L', 'C33R',
];

// pts 按贴图从左至右排列。整段只有一张纸卡，墙和投影共用同一条落地线。
function addStrip(world, id, tex, pts, height, style = {}) {
  const center = pts.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(pts.length);
  let width = 0;
  for (let i = 1; i < pts.length; i++) width += pts[i].distanceTo(pts[i - 1]);
  return world.addCard(id, tex, {
    x: center.x, y: 0, z: center.z, w: width, h: height, sink: 0.025, shadowK: 0.4,
    footprint: pts.map(p => [p.x - center.x, p.z - center.z]), ...style,
  });
}

function buildCourtyardRails(world) {
  // 左池的前沿收在线轴台阶之后，右端向屋后回折，侧看也有收口。
  const rails = [
    ['spool_rail', [[-9.85, -12.05], [-10.08, -10.95], [-9.75, -9.83], [-8.94, -9.48], [-7.85, -9.38], [-6.96, -9.58], [-6.62, -10.16], [-6.70, -11.45]], -9.38, 0.40],
    ['yarn_rail', [[9.73, -12.9], [10.04, -10.53], [9.57, -9.30], [8.47, -8.65], [7.25, -8.64], [6.10, -9.07]], -8.66, 0.56],
  ];
  for (const [id, corners, front, height] of rails) {
    const curve = new THREE.CatmullRomCurve3(corners.map(([x, z]) => new THREE.Vector3(x, 0, z)));
    const points = curve.getSpacedPoints(32);
    if (id === 'spool_rail') {
      const outline = new THREE.Shape(points.map(p => new THREE.Vector2(p.x, -p.z)));
      const soil = new THREE.ShapeGeometry(outline).rotateX(-Math.PI / 2);
      world.addPatch({ id: 'spool_soil', tex: 'X01', geometry: soil, tint: '#82654e', order: 11.3 });
    }
    const wall = addStrip(world, id, 'X07', points, height, { order: orderOf(front), ao: 0.88 });
    // 回折段在草丛后面，临院一段在草丛前面。两段共用顶点和折起动画。
    const face = wall.mesh.geometry, back = new THREE.BufferGeometry();
    for (const [name, attr] of Object.entries(face.attributes)) back.setAttribute(name, attr);
    back.setIndex(face.index);
    const split = 13 * 6;
    back.setDrawRange(0, split);
    face.setDrawRange(split, face.index.count - split);
    back.boundingSphere = face.boundingSphere;
    const returnWall = new THREE.Mesh(back, wall.mat);
    returnWall.renderOrder = orderOf(points[6].z);
    returnWall.frustumCulled = false;
    wall.mesh.add(returnWall);
  }
}

function buildLaneBeds(world) {
  // 花池沿两侧屋脚放，前后错开；石圈平铺在土上，枝叶从圈内长出。
  const beds = [
    { id: 'lane_door', x: 7.95, z: -17.6, w: 2.55, d: 1.32, flower: 'C33L', leaf: 'wall_grass', side: 1 },
    { id: 'lane_porch_bed', x: 5.45, z: -19.8, w: 2.05, d: 1.05, flower: 'C33R', leaf: 'mixed_bank', side: -1 },
    { id: 'lane_window_bed', x: 9.65, z: -22.4, w: 2.85, d: 1.45, flower: 'C33R', leaf: 'mixed_bank', side: 1 },
  ];
  for (const { id, x, z, w, d, flower, leaf, side } of beds) {
    world.addPatch({ id: id + '_stones', tex: 'X03', floor: [x - w / 2, z - d / 2, x + w / 2, z + d / 2], order: 11.35 });
    world.addStanding({ id: id + '_leaves', tex: leaf, pos: [x + side * w * 0.19, z - d * 0.18],
      wm: w * 0.55, sway: SWAY[leaf], sink: 0.035, flip: side < 0, shadowK: 0.36 });
    world.addStanding({ id: id + '_blooms', tex: flower, pos: [x - side * w * 0.12, z + d * 0.14],
      wm: w * 0.69, sway: SWAY[flower], sink: 0.025, flip: side > 0, shadowK: 0.36 });
  }
}

export function buildYard(world, manifest) {
  for (const { m } of world.clouds) m.scale.multiplyScalar(0.48);
  world.addPatch({ id: 'earth', tex: 'X01', floor: [-48, -80, 48, 12], repeat: [24, 23], order: 10.8 });
  world.addPatch({ id: 'yard', tex: 'C03', rect: manifest.C03.rect, nx: 40, nz: 72 });
  world.addPatch({ id: 'lane_path', tex: 'X06', rect: [1515, 1016, 1850, 1212], nx: 8, nz: 64, order: 11.2 });

  // 给两侧转头留出山脊；巷底屋群单独立在木屋后方。
  const [left, top, right, bottom] = manifest.C01.rect;
  const ridge = world.painting.standing(1152, 1012, right - left);
  for (const side of [-1, 0, 1]) {
    world.addCard('ridge' + side, 'C01', {
      x: side * ridge.w, y: (1012 - bottom) * ridge.px, z: ridge.z,
      w: ridge.w, h: (bottom - top) * ridge.px, flip: side !== 0, shadow: false, sink: 0, order: 10.7,
    });
  }
  const lane = manifest.C02.rect;
  world.addStanding({ id: 'C02', tex: 'C02', at: [(lane[0] + lane[2]) / 2, 1020, lane[2] - lane[0]],
    order: 16, shadow: false, sink: 0 });
  // 草坡盖住屋群剪影的下缘，两侧之间留出土巷通向屋脚的开口。
  for (const [side, u, width] of [['left', 1540, 292], ['right', 1861, 320]]) {
    world.addStanding({ id: 'lane_bank_' + side, tex: 'X04', at: [u, 1025, width],
      flip: side === 'right', shadow: false, sink: 0.035, order: 16.1 });
    world.addStanding({ id: 'lane_grass_' + side, tex: 'X05', at: [u, 1030, width - 14],
      flip: side === 'left', shadow: false, sink: 0.025, order: 16.2 });
  }
  // 按地面上的两个端点把矮草顺着路沿排进纵深，留出中间的路面。
  for (const [side, nearU, farU] of [['left', 1602, 1683], ['right', 1775, 1717]]) {
    const near = world.painting.groundPoint(nearU, 1115);
    const far = world.painting.groundPoint(farU, 1028);
    addStrip(world, 'lane_verge_' + side, 'X05', [near, far], 0.48, { shadow: false, order: 16.3 });
  }
  // 从画稿两侧的墙基反投到地面；每栋门窗伸向巷深，近端和远端各自落地。
  const frontages = [
    ['lane_porch', 'X08', [1518, 1092], [1652, 1054], 2.75],
    ['lane_window', 'X09', [1721, 1049], [1753, 1084], 3.0],
    ['lane_far_left', 'X09', [1588, 1049], [1674, 1033], 2.65],
    ['lane_far_right', 'X08', [1716, 1033], [1748, 1048], 2.9],
    ['C08', 'C08', [1566, 1150], [1669, 1108], 0.6],
  ];
  for (const [id, tex, a, b, height] of frontages) {
    addStrip(world, id, tex, [world.painting.groundPoint(...a), world.painting.groundPoint(...b)], height);
  }
  buildCourtyardRails(world);
  buildLaneBeds(world);

  // 扩景图两侧之外仍能从村道看见的村屋、矮墙和树。中央留给原图里的院落。
  const edges = [
    ['row_house', -18.2, -22.5, 13], ['yard_tree', -12.1, -16.2, 5.7],
    ['house_back', -7.9, -19.6, 6.2], ['hedge_wall', -11.3, -12.2, 10.4],
    ['mixed_bank', -8.63, -10.64, 2.67], ['wall_grass', -7.48, -10.31, 1.35],
    ['banyan', 17.1, -21.7, 9.8], ['row_house', 15.8, -25.2, 9.6],
    ['hedge_wall', 13.1, -12.9, 11.5], ['wall_grass', 8.6, -10.4, 2.6],
    ['mixed_bank', 7.35, -9.54, 3.4],
  ];
  for (const [tex, x, z, w] of edges) {
    world.addStanding({ id: tex + (x < 0 ? '_left' : '_right'), tex, pos: [x, z], wm: w,
      sway: SWAY[tex], flip: x > 0, sink: 0.025, shadowK: 0.38 });
  }
  for (const [side, x, z] of [['left', -16.5, -12], ['right', 18.7, -12.5]]) {
    world.addStanding({ id: 'outer_bank_' + side, tex: 'X04', pos: [x * 1.6, -24], wm: 27,
      flip: x < 0, shadow: false, sink: 0.12 });
    world.addStanding({ id: 'wall_end_' + side, tex: 'mixed_bank', pos: [x, z], wm: 4.7,
      flip: x > 0, sink: 0.04, shadowK: 0.35 });
  }

  for (const id of CARDS) {
    const { rect, baseline } = manifest[id], [x0, , x1, y1] = rect, on = HOST[id];
    const row = on ? manifest[on].baseline : baseline;
    const placement = YARD_PLACEMENT[id] ?? { at: [(x0 + x1) / 2, row, x1 - x0], liftPx: row - y1 };
    const flowerBed = id === 'C33L' || id === 'C33R';
    const surface = benchSurface(id, YARD_PLACEMENT, manifest, PAINTING.eye);
    const card = world.addStanding({
      id, tex: id, ...placement, surface,
      dz: flowerBed ? -0.85 : 0,
      sway: SWAY[id], on, behind: id === 'C05' ? 0.35 : 0, sink: flowerBed ? 0.025 : 0, ao: 0.98,
      shadow: (!on && id !== 'C11') || id === 'C25a', shadowK: surface ? 0.72 : 0.42,
    });
    if (flowerBed) {
      const { x, z } = card.group.position;
      const width = card.w + 0.26;
      const depth = width * manifest.X03.h / manifest.X03.w;
      // 叶片稍稍盖住石圈内沿，石圈随地面透视，被花丛和投影遮挡。
      const frontZ = z + 0.15;
      world.addPatch({ id: id + '_stones', tex: 'X03', order: 11.7,
        floor: [x - width / 2, frontZ - depth, x + width / 2, frontZ] });
    }
  }
  world.cards.C06.mat.defines.PIN_SWAY_TOP = 1; // 门帘挂在梁上，只有下摆吃风。
  world.addStanding({ id: 'jar', tex: 'X02', pos: [5.90, -8.97], wm: 0.69, sink: 0, shadowK: 0.42 });
  for (const card of YARD_ADDITIONS) {
    world.addStanding({ sink: 0, sway: SWAY[card.tex], shadowK: 0.42, ...card });
  }
}
