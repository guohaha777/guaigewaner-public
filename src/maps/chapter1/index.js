// 第一章 · 老屋：把数据摆进世界，再把角色和流程交出去。形状和序章一样（见 maps/prologue/index.js 开头的说明）。
//
// 这个文件只做"摆"：远山、空气、立着的卡、地面、门里的光、小狗、回忆里的她（先摆好藏着，流程里再让她出来）、
// 还有跟着她进门以后的那一间屋（addRoom：单独搭在身后看不到的地方，镜头在门里的暗处换过去）。
// 摆在哪、多大都在 layout.js；先后发生什么在 flow.js。
import { THREE, makeTexture } from '../../render/gl.js';
import { clamp, lerp, smooth, rng } from '../../core/math.js';
import { glowTexture, solidCanvas, cv } from '../../render/procedural.js';
import { buildAtmosphere } from '../../render/atmosphere.js';
import { WalkMap } from '../../world/walkmap.js';
import { Dog } from '../../world/dog.js';
import { loopFrames } from '../../features/loop-frames.js';
import { PAINTING, SKY, HOUSE, DOOR, STANDING, GOSSIP, PATCHES, SOIL, HILLS, ATMOS, ROOM_LIGHT, ROOM_DUST, STATIONS, ENTRY, LOOK, WALK, DOG, MEMORY, ROOM } from './layout.js';
import { STORY_SLOTS } from './story.js';
import { runChapter1 } from './flow.js';
import { runExit } from './exit.js';

// 素材：第一章自己的包，加上从序章包里借的（小狗、手、云、几样草木）
const ASSETS = [
  { pack: 'chapter1' },
  { pack: 'paper', names: ['dog_*', 'hands', 'clouds', 'tree_c', 'banana', 'taro', 'fern', 'leaf_fg', 'mixed_bank', 'wide_leaf', 'basket'] },
];

const HOST = 'house_old';                                   // 门里、廊上的东西都贴在老屋这张卡上
const v3 = (p) => new THREE.Vector3(...p);

// 远山：一排排接起来，左右翻着接，山不受"画外的雾"影响，只有山脚浸在贴地的雾里
function addHills(world) {
  HILLS.forEach((row, r) => {
    for (let i = -row.count; i <= row.count; i++) {
      world.addCard(`karst_${r}_${i}`, 'karst', { x: row.x0 + i * row.w, y: row.y, z: row.z, w: row.w, flip: i % 2 !== 0, shadow: false, ao: 1, fogMax: row.fogMax, mistK: 0 });
    }
  });
}

// 门里的光：和屋里的卡排在同一套层次里（world.innerOrder），也只从门洞里透出来，不会盖到老屋的正面上
function addRoomLight(world) {
  const rays = buildAtmosphere(world.scene, { haze: false, rays: ROOM_LIGHT.map((r) => ({ ...r, z: HOUSE.z - r.behind, order: world.innerOrder(HOST, r.behind) + 0.05 })) }).rays;
  for (const m of rays) world.throughPortal(m.material);
  // 箱子旁闪着光的灰尘：和屋里的卡同一套层次，只从门洞里看得见
  const dust = buildAtmosphere(world.scene, { haze: false, motes: ROOM_DUST });
  dust.motePoints.renderOrder = world.innerOrder(HOST, ROOM_DUST.behind); world.throughPortal(dust.motes);
  return rays;
}

// 回忆里的她在屋外的那一段：先摆好、藏着。都写了 keep：四周褪灰的时候，她和这几样东西留着颜色
function addMemory(world) {
  const M = MEMORY, hidden = (c) => { c.setVisible(false); return c; };
  const front = (id, tex, x, wm, lift) => hidden(world.addStanding({ id, tex, on: HOST, pos: [x, HOUSE.z], wm, lift, keep: true, shadow: false }));
  const brocadeH = M.brocade.wm * world.manifest[M.brocade.tex].h / world.manifest[M.brocade.tex].w;
  const walkAnim = world.manifest[M.walk.tex].anim;
  return {
    // 背影上楼的那张自己在院子里走（不贴在老屋上）；actor：开屏"纸卡立起来"时不跟着立
    walk: hidden(world.addCard('her_walk', M.walk.tex, { x: M.walk.from[0], y: 0, z: M.walk.from[2], anim: walkAnim, animM: M.walk.hm / walkAnim.fh, actor: true, keep: true, shadowK: 0.7 })),
    suitcase: front('her_suitcase', M.suitcase.tex, M.suitcase.x, M.suitcase.wm, HOUSE.floor),
    brocade: front('brocade', M.brocade.tex, M.brocade.x, M.brocade.wm, M.brocade.top - brocadeH),
    // 回忆过后门里那只开着的空箱：和合着的那只（STANDING 的 chest）同一个位置，现在的东西，不留颜色
    chestAfter: hidden(world.addStanding({ id: 'chest_after', tex: M.chestAfter.tex, on: HOST, behind: M.chestAfter.behind, pos: [M.chestAfter.x, HOUSE.z], wm: M.chestAfter.wm, lift: HOUSE.floor, tint: M.chestAfter.tint })),
  };
}

// 屋里的那一间（layout.js 的 ROOM）。整间屋是一张图，立在你正前方 dist 米处；视平线对着眼睛，后墙墙根就落在地板（y = 0）上，
// 屋里的东西按 [x, 离后墙多远] 立在地板上。这些卡不跟着开屏立起来（actor），不受屋外的雾影响，也不往院子的地上投影子。
function addRoom(world) {
  const R = ROOM, M = world.manifest, back = R.z - R.dist;
  const roomH = R.w * M.room_in.h / M.room_in.w;
  world.tex.room_shade = makeTexture(solidCanvas('#2b1d22'));           // 屋子图以外的暗
  const put = ({ id, tex, x = 0, d = 0, wm, y = 0, room, ...style }) => world.addCard(id, tex, room
    ? { x: R.x, y: R.eye - (1 - R.horizon) * roomH, z: back, w: R.w, sink: 0, ao: 1, actor: true, shadow: false, fogMax: 0, mistK: 0, ...style }
    : { x: R.x + x, y, z: back + d, w: wm, actor: true, shadow: false, fogMax: 0, mistK: 0, ...style });
  const cards = {};
  for (const c of R.cards) cards[c.id] = put(c);
  const cast = {};
  for (const id in R.cast) { cast[id] = put({ id: 'in_' + id, keep: true, ...R.cast[id] }); cast[id].setVisible(false); }
  // 光和灰：和屋里的卡按远近排在一起
  const light = buildAtmosphere(world.scene, { haze: false, rays: R.light.map((r) => ({ ...r, x: R.x + r.x, z: back + r.d })),
    motes: { count: R.dust.count, size: R.dust.size, box: [R.x + R.dust.x[0], R.dust.y[0], back + R.dust.d[0], R.x + R.dust.x[1], R.dust.y[1], back + R.dust.d[1]] } });
  light.motePoints.visible = false;                                     // 灰尘画在最上层：人在屋外时关掉，进屋才开
  const half = (px, f) => Math.atan(px / f);
  // 那只木箱（R.box）：照着取布的画布上画的箱子，摆小狗跃出的图集和一只单独的箱子（图集最后一帧的左半边：那一帧里它已经跑到右边去了）
  const B = R.box, T = R.cast[B.on], A = M[B.tex].anim, m = B.k * T.wm, canvasH = T.wm * M[T.tex].h / M[T.tex].w;
  const foot = new THREE.Vector3(R.x + T.x + (B.foot[0] - 0.5) * T.wm, (T.y || 0) + B.foot[1] * canvasH, back + T.d);      // 箱子近处那只脚的脚底
  const still = { sink: 0, keep: true, actor: true, shadow: false, fogMax: 0, mistK: 0 };
  const [ax, ay] = A.anchor[0], last = A.frames[A.frames.length - 1];
  const box = world.addCard('in_box', B.tex, { ...still, x: foot.x + (A.fw / 4 - ax) * m, y: foot.y - (A.fh - ay) * m, z: foot.z - 0.002, w: (A.fw / 2) * m,
    crop: [last[0], last[1], last[0] + last[2] / 2, last[1] + last[3]] });                                                // 垫在画布后面：画布淡掉，它就露出来，箱子纹丝不动
  const jumpCard = world.addCard('in_dog_jump', B.tex, { ...still, x: foot.x, y: foot.y, z: foot.z + 0.002, anim: A, animM: m });
  box.setVisible(false); jumpCard.setVisible(false);
  return {
    cards, cast, dust: light.motePoints, box, take: R.take,
    jump: {
      card: jumpCard, at: foot, peek: R.jump.peek, dur: A.durationMs.map((ms) => ms / 1000),
      land: new THREE.Vector3(foot.x + (R.jump.land[0] - ax) * m, 0, foot.z + 0.01),
      out: R.jump.out.map(([x, d]) => new THREE.Vector3(R.x + x, 0, back + d)),
    },
    // 进屋时站在哪、朝哪看：按当时的横向视野算。竖屏站在中线偏左（R.stand），正对着箱子和她；
    // 屏幕越宽，一眼看到的越多，就往中线靠——正着看时画面左边刚好到屋子图的左边为止，她还在画面当中
    view(vp) {
      const h = (vp.hfov * Math.PI) / 360;
      const stand = clamp(Math.tan(h) * R.dist - R.w / 2 + 0.05, R.stand, 0);
      const x = R.x + stand, r = R.step + 0.32;                           // 脚下只能挪一小步（0.32 是人的半径）
      const yaw = clamp(Math.atan((R.w / 2 + stand) / R.dist) - h - R.look.margin, 0, R.yaw);
      return { pos: [x, R.eye, R.z], yaw, pitch: R.pitch, walk: new WalkMap([x - r, R.z - r, x + r, R.z + r]) };
    },
    // 现在能转多远（给 rig.limit）：画面的边不超出屋子这张图。放下相机时"画面"是整个屏幕，举起相机时是取景框
    //（cam.region：取景框在主画面里看的那一块）——框比屏幕小，放大了更小，所以举着相机能转得更远，转到框边快要露出图外就停住。
    // 按你现在站的位置算（挪了一小步也对）；举起、放下相机的那半秒里两种算法平滑地换
    limits(rig, vp, cam) {
      const L = R.look, f = vp.W / 2 / Math.tan((vp.hfov * Math.PI) / 360), cx = vp.W / 2, cy = vp.H / 2;
      const dist = rig.pos.z - back, ex = rig.pos.x - R.x, eye = rig.pos.y;
      const k = cam && cam.region ? smooth(0.3, 0.95, cam.camT) : 0, rg = k ? cam.region : null;
      const edge = (screen, frame) => half(rg ? lerp(screen, frame, k) : screen, f);      // 画面的这条边偏离正前方多少（弧度）
      const l = edge(cx, rg && cx - rg.x), r = edge(cx, rg && rg.x + rg.w - cx), t = edge(cy, rg && cy - rg.y), b = edge(cy, rg && rg.y + rg.h - cy);
      const room = (v, max) => clamp(v - L.margin, 0, max);
      // 屋子图是一张平的卡：转得越偏，画面那一侧的边打在卡上越远，同样的仰角就看得越高。所以上下能转多少跟着现在的左右朝向收紧
      const turn = rig.yaw + rig.lookYaw, far = dist / Math.cos(Math.min(1.3, Math.max(Math.abs(turn + l), Math.abs(turn - r))));
      return {
        yaw: room(Math.atan((R.w / 2 + ex) / dist) - l, L.max.yaw), yawMin: -room(Math.atan((R.w / 2 - ex) / dist) - r, L.max.yaw),
        up: room(Math.atan((L.top - eye) / far) - t, L.max.up), down: room(Math.atan((eye - L.bottom) / far) - b, L.max.down), soft: 0.05,
      };
    },
  };
}

// 树下的土（layout.js 的 SOIL）：树是扎在土里的，不立在地砖上。把那张正俯视的土裁成一片边缘不齐的，压在石板上：
// 外面一圈淡、往里实，边上长进来几笔草；越靠树根颜色越深（潮）。r：两个半径（米）
function soilTexture(img, [rx, rz], seed) {
  const S = 80, W = Math.round(rx * 2 * S), H = Math.round(rz * 2 * S), r = rng(seed), [c, g] = cv(W, H);
  // 一圈抖着的边：N 个点，离中心的远近各不一样
  const N = 46, edge = Array.from({ length: N }, () => 0.8 + 0.18 * r());
  const blob = (k) => {
    g.beginPath();
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2, e = edge[i % N] * k, x = W / 2 + Math.cos(a) * (W / 2) * e, y = H / 2 + Math.sin(a) * (H / 2) * e;
      i ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.closePath();
  };
  // 土：一块 2 米见方，镜像着铺满（没有接缝）
  const T = 2 * S, tile = () => {
    for (let ty = 0; ty * T < H; ty++) for (let tx = 0; tx * T < W; tx++) {
      g.save(); g.translate(tx * T + (tx % 2 ? T : 0), ty * T + (ty % 2 ? T : 0)); g.scale(tx % 2 ? -1 : 1, ty % 2 ? -1 : 1);
      g.drawImage(img, 0, 0, T, T); g.restore();
    }
  };
  for (const [k, a] of [[1, 0.42], [0.94, 0.7], [0.87, 1]]) { g.save(); blob(k); g.clip(); g.globalAlpha = a; tile(); g.restore(); }      // 往里一圈比一圈实
  // 靠树根的地方潮一些：当中压一团暗
  g.save(); blob(0.87); g.clip();
  const d = g.createRadialGradient(W / 2, H * 0.42, 0, W / 2, H * 0.42, W * 0.42);
  d.addColorStop(0, 'rgba(70,44,40,0.34)'); d.addColorStop(1, 'rgba(70,44,40,0)');
  g.fillStyle = d; g.fillRect(0, 0, W, H); g.restore();
  // 边上零星长进来的草
  g.lineCap = 'round'; g.globalAlpha = 0.85;
  for (let i = 0; i < Math.round((W + H) / 9); i++) {
    const a = r() * Math.PI * 2, e = edge[Math.floor((a / (Math.PI * 2)) * N) % N] * (0.9 + r() * 0.1);
    const x = W / 2 + Math.cos(a) * (W / 2) * e, y = H / 2 + Math.sin(a) * (H / 2) * e;
    g.strokeStyle = ['#6f9a48', '#8fb052', '#a9c060'][Math.floor(r() * 3)]; g.lineWidth = 1.6 + r() * 1.8;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 9, y - 5 - r() * 9); g.stroke();
  }
  return makeTexture(c);
}
function addSoil(world) {
  for (const s of SOIL) {
    world.tex[s.id] = soilTexture(world.tex.soil.image, s.r, s.seed);
    world.addPatch({ id: s.id, tex: s.id, floor: [s.at[0] - s.r[0], s.at[1] - s.r[1], s.at[0] + s.r[0], s.at[1] + s.r[1]], order: 11.15, tint: s.tint || '#e9d8cc' });
  }
}

// 每帧：小狗、门里的光、对焦框要锁的东西（流程按阶段换 S.focusTargets）
function updateScene(dt, t, ctx) {
  const S = ctx.scene, cam = ctx.hud.camera;
  S.dog.update(dt, t);
  S.gossip(t);                                                          // 石桌边的人接着聊
  for (const m of S.roomLight) m.material.uniforms.opacity.value = m.userData.base * S.house.rise;      // 光跟着老屋立起来才亮（开屏时房子还躺着，光不能先挂在半空）
  if (cam) cam.targets = S.focusTargets ? S.focusTargets(ctx) : [];
}

function build(world, manifest) {
  addHills(world);
  const atmos = buildAtmosphere(world.scene, { ...ATMOS, rays: [...ATMOS.rays, ...ATMOS.lamps] });      // 花路灯的柔光和别的光一起建
  world.addFollow(atmos.haze, atmos.hazeOff);
  world.tex.soft_shadow = makeTexture(glowTexture('34,20,40'));          // 接触影：一团程序画的暗（布局里 tex: 'soft_shadow'）
  world.tex.room_daylight = makeTexture(solidCanvas('#fff1cf'));         // 屋外的亮：垫在镂空的木格窗、墙缝后面（门里那扇窗、屋里那一间都用）
  // frames: true 的是带图集的卡（石桌边闲聊的人）：图集的帧表在素材清单里，一帧多宽照布局里的 wm
  for (const s of STANDING) world.addStanding(s.frames ? { ...s, anim: manifest[s.tex].anim, animM: s.wm / manifest[s.tex].anim.fw } : s);
  const gossipers = GOSSIP.cards.map((id) => world.cards[id]);
  for (const c of gossipers) c.setVisible(false);
  world.addPortal(DOOR.on, DOOR.rect);
  for (const p of PATCHES) world.addPatch(p);
  addSoil(world);

  return {
    dog: new Dog(world, manifest),
    house: world.cards.house_old,
    gossip: loopFrames(gossipers, GOSSIP.steps),
    gossipers,                                                            // 说闲话的三个人：先藏着，出了回忆才显出来
    // 她们显出来时雾散开一些：哪些卡的雾要散、榕树跟前那条雾带、各剩几成
    reveal: { ...GOSSIP.reveal, cards: GOSSIP.reveal.cards.map((id) => world.cards[id]), band: atmos.bands[GOSSIP.reveal.band[0]], bandK: GOSSIP.reveal.band[1] },
    walkAfter: new WalkMap(WALK.after.bounds, WALK.after.blocks.map(([x0, z0, x1, z1]) => ({ x0, z0, x1, z1 }))),      // 故事演完以后能走的地方
    chest: world.cards.chest,
    hoe: world.cards.hoe,
    roomLight: addRoomLight(world),
    cast: addMemory(world),
    room: addRoom(world),
    yardDust: atmos.motePoints,                                           // 门口光里的灰（画在最上层）：进屋时关掉
    // 小狗的路（世界坐标）
    path: { enter: DOG.enter.map(v3), climb: v3(DOG.climb), inside: v3(DOG.inside), sniff: v3(DOG.sniff), hide: v3(DOG.hide), wait: v3(DOG.wait), mist: DOG.mist.map(v3) },
    tapIds: ['dog'],
    walk: new WalkMap(WALK.bounds, WALK.blocks.map(([x0, z0, x1, z1]) => ({ x0, z0, x1, z1 }))),
    focusTargets: null,
    update: updateScene,
  };
}

export const map = {
  id: 'chapter1',
  title: '壹 · 老屋',
  painting: PAINTING,
  sky: SKY,
  assets: ASSETS,
  atmos: ATMOS,
  look: LOOK,
  plate: { title: '老屋', chapter: 'CHAPTER 1' },
  stations: STATIONS,
  entry: ENTRY,
  story: STORY_SLOTS,
  build,
  run: runChapter1,
  exit: runExit,
};
