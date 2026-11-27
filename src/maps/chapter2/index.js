// 第二章 · 田边：把数据摆进世界，再把角色和流程交出去。形状和前面两章一样（见 maps/prologue/index.js 开头的说明）。
//
// 这个文件只做"摆"：远山、空气、草甸和水车旁的小水塘、甘蔗地和香蕉、田棚的前后两层、水车、晾架和布、
// 白天回忆里才有的东西（锄地的她、棚下的她和阿婆——先摆好藏着，流程里再让它们出来）、
// 晚上那一套布景（照夜景总图拆出来的二十来件：她家临巷的墙和窗里的她、线卷楼、梭形屋、右屋、小径和横街——摆在转盘的背面，转过来才看得见）、
// 转盘（features/turntable.js）、进场时挡在面前的那排甘蔗、会翻面的天（features/daynight.js）、相机里才看得见的纹样（lens.js）。
// 摆在哪、多大都在 layout.js；先后发生什么在 flow.js。
import { THREE, SHARED, UNIT, ORDER, makeTexture, orderOf, shader } from '../../render/gl.js';
import { cardMaterial } from '../../render/card.js';
import { MIST_FS } from '../../render/shaders.js';
import { glowTexture, mistTexture } from '../../render/procedural.js';
import { buildAtmosphere } from '../../render/atmosphere.js';
import { WalkMap } from '../../world/walkmap.js';
import { Dog } from '../../world/dog.js';
import { DayNight } from '../../features/daynight.js';
import { Turntable } from '../../features/turntable.js';
import { Greyout } from '../../features/greyout.js';
import { buildMeadow, buildPond, buildStreet, yardEdgeTexture, soilTexture } from './ground.js';
import { buildLens } from './lens.js';
import { PAINTING, SKY, DISC, BAY, STANDING, GATE, PATCHES, TURN_PATCHES, MEADOW, POND, YARD_EDGE, PLOT_EDGE, PAVE, TURN, HILLS, ATMOS, STATIONS, ENTRY, LOOK, WALK, NIGHT_WALK,
  DOG, MEMORY, NIGHT, NIGHT_STANDING, NIGHT_VIEW, TURN_FOG, LENS, YARD, PLOT } from './layout.js';
import { STORY_SLOTS } from './story.js';
import { runChapter2 } from './flow.js';
import { enterChapter2 } from './enter.js';

// 素材：第二章自己的包；小狗、手、云和几样草木用序章包的；远山、锄头、小凳、梭形屋、墙根草用第一章包的
const ASSETS = [
  { pack: 'chapter2' },
  { pack: 'paper', names: ['dog_*', 'hands', 'banana', 'taro', 'fern', 'reeds', 'mixed_bank', 'grass_low', 'wide_leaf'] },
  { pack: 'chapter1', names: ['karst', 'hoe', 'plaza_stool', 'shuttle_bridge', 'wall_grass'] },
];

const STRIPS = ['ridge', 'cane_wall'];          // 横着重复的长条：一张卡画一整排
const v3 = (p) => new THREE.Vector3(...p);

function addHills(world) {
  HILLS.forEach((row, r) => {
    for (let i = -row.count; i <= row.count; i++) {
      world.addCard(`karst_${r}_${i}`, 'karst', { x: row.x0 + i * row.w, y: row.y, z: row.z, w: row.w, flip: i % 2 !== 0, shadow: false, ao: 1, fogMax: row.fogMax, mistK: 0 });
    }
  });
}

// 水车的轮：贴在支架上（跟着它立起来），绕自己的圆心转。圆心在支架图上：中线偏右 0.16 米、离地 1.2 米
function addWheel(world) {
  const stand = world.cards.wheel_stand, R = 0.9;
  const c = world.addStanding({ id: 'wheel', tex: 'wheel', on: 'wheel_stand', pos: [stand.o.x + 0.16, stand.o.z], wm: R * 2, lift: 1.2 - R, shadow: false, sink: 0 });
  c.mesh.geometry = new THREE.PlaneGeometry(1, 1);          // 换成以圆心为原点的片：转的是圆心
  c.mesh.position.y = R;
  return c;
}

// 一张吊着的布露出多少（frac：从上沿往下 0..1）。上沿不动，一行行往下长
function hang(card, top, frac) {
  const f = Math.max(0.001, frac);
  card.uvRect.set(0, 1 - f, 1, f);
  card.mesh.scale.set(card.w * card.flip, card.fullH * f, 1);
  card.group.position.y = top - card.fullH * f;
  card.shadowDirty = true;
}

// 白天回忆里才有的东西：先摆好、藏着。写了 keep 的在四周褪色以后还留着自己的颜色（她、阿婆、锄头）
function addMemory(world, manifest) {
  const M = MEMORY, hidden = (c) => { c.setVisible(false); return c; };
  const still = { actor: true, keep: true, sink: 0 };
  const ratio = (tex) => manifest[tex].h / manifest[tex].w;
  const figure = (id, tex, at, hm, more = {}) => { const A = manifest[tex].anim; return hidden(world.addCard(id, tex, { ...still, x: at[0], y: 0, z: at[2], anim: A, animM: hm / A.fh, shadowK: 0.6, ...more })); };
  // 她：在菜畦里锄地的 2 帧、扛着锄头走过来的 4 帧、把锄头靠下的一张、坐在棚下的 3 帧
  const hoeing = figure('her_hoe', 'hong_hoe', M.hoeing.at, M.hoeing.hm);
  const walk = figure('her_walk', 'hong_field', M.hoeing.at, M.walk.hm);
  const lean = hidden(world.addCard('her_lean', 'hong_lean', { ...still, x: M.walk.to[0], y: 0, z: M.walk.to[2], w: M.lean.wm, shadowK: 0.6 }));
  const hoe = hidden(world.addStanding({ id: 'mem_hoe', tex: 'hoe', on: 'hut_front', pos: [M.hoe.x, 0], wm: M.hoe.wm, flip: !!M.hoe.flip, keep: true, actor: true, shadow: false }));
  const sit = figure('her_sit', 'hong_sit', [M.sit.x, 0, M.sit.z], M.sit.hm, { shadowK: 0.4 });
  // 黑衣阿婆：坐在棚下整理草药
  const granny = figure('granny', 'granny', [M.granny.x, 0, M.granny.z], M.granny.hm, { shadowK: 0.4 });
  // 她把布搭上竹竿的那一张：站在晾架跟前（包里有这张图才摆）
  const rackZ = world.cards.dry_rack.o.z;
  const herHang = manifest.hong_hang ? hidden(world.addCard('her_hang', 'hong_hang', { ...still, x: M.rack.x + M.hang.dx, y: 0, z: rackZ + 0.03, w: M.hang.hm / ratio('hong_hang'), shadowK: 0.6 })) : null;
  // 天亮时站在田棚屋脊上打鸣的那只鸡：贴在屋顶那张卡上
  const RA = manifest.rooster.anim, hut = world.cards.hut_front.o;
  const cock = hidden(world.addAttached('day_rooster', 'rooster', { ...still, x: M.rooster.at[0], y: M.rooster.at[1], z: hut.z, anim: RA, animM: M.rooster.wm / RA.fw, shadow: false }, 'hut_front', { direct: true }));
  return { hoeing, walk, lean, hoe, sit, granny, cock, hang: herHang, stool: world.cards.bay_stool, herbs: world.cards.bay_herbs };
}

// 夜景是照一张总图搭的：总图画布上的一点 (u, v)，立在离总图站位 d 米远的那一层上，在世界的哪里。
// 每一层都和总图平行，大小跟着 d 放大——从站位看过去，不管放多远都落回总图上原来的地方；远近不同，走动时才错得开。
function nightView(V) {
  const at = (u, v, d) => [V.at[0] + (u - V.center) * d / V.f, V.eye - (v - V.horizon) * d / V.f, V.at[1] - d];
  return {
    at,
    depthOf: (foot) => V.f * V.eye / (foot - V.horizon),                          // 脚落在总图第 foot 行的东西有多远（那一行的地面在这么远）
    // 画布上的一个矩形 [左, 上, 右, 下] 立在 d 米远：卡的脚（下沿中点）在哪、多宽
    place: ([x0, y0, x1, y1], d) => { const [x, y, z] = at((x0 + x1) / 2, y1, d); return { x, y, z, w: (x1 - x0) * d / V.f }; },
  };
}

// 夜里的图都自带夜色和光：不压夜色、不褪色（keep），不投太阳的影子，不进雾。写 actor：开屏时不跟着白天的卡一起立起来
const NIGHT_STYLE = { actor: true, keep: true, shadow: false, ao: 1, fogMax: 0, mistK: 0 };

// 晚上那一套：照总图拆出来的构件（layout.js 的 NIGHT_STANDING），加上窗里、窗台上的东西。都按"转过来以后在哪"摆；平时在转盘的背面，看不见。
// 窗洞是一个门洞（world.addPortal）：窗里的后墙、织机、她、灯只从窗洞里看得见。
function addNight(world, manifest) {
  const N = NIGHT, V = NIGHT_VIEW, M = nightView(V), hidden = (c) => { c.setVisible(false); return c; };
  const ratio = (tex) => manifest[tex].h / manifest[tex].w;
  // 每一件在总图画布上占哪一块 [左, 上, 右, 下]：从总图上拆的记在素材包里（rect）；整栋的房子、补的配景写在 layout.js（put：[左, 下沿, 宽]）
  const rectOf = ({ tex, put, shift = [0, 0] }) => {
    const m = manifest[tex];
    if (put) return [put[0], put[1] - put[2] * m.h / m.w, put[0] + put[2], put[1]];
    return [m.rect[0] + shift[0], m.rect[1] + shift[1], m.rect[2] + shift[0], m.rect[3] + shift[1]];
  };
  // 先定每一件有多远：贴在别的上面的和它同一层
  const depth = {};
  for (const s of NIGHT_STANDING) depth[s.id] = s.on ? depth[s.on] : s.far ?? M.depthOf(s.foot ?? rectOf(s)[3]);
  const scenery = [], far = [], late = [];
  for (const spec of NIGHT_STANDING) {
    const { id, tex, foot, on, cut, put, shift, late: isLate, far: away, tile = 0, ...style } = spec;
    let rect = rectOf(spec);
    const o = { ...NIGHT_STYLE, ...style };
    if (cut) { o.crop = [0, 0, 1, (cut - rect[1]) / (rect[3] - rect[1])]; rect = [rect[0], rect[1], rect[2], cut]; }
    const p = M.place(rect, depth[id]);
    if (on || p.y > 0.02) o.sink = 0;                                            // 架在别的东西上的（梭形屋、绳子）：下沿不往地里埋
    const card = on ? world.addAttached(id, tex, { ...o, ...p }, on, { direct: true }) : world.addCard(id, tex, { ...o, ...p });
    if (isLate) late.push(card);                                                 // 转盘转的时候先收着的
    if (!away) { scenery.push(card); continue; }
    far.push(card);                                                              // 远山：不上转盘，左右镜像着再接几张
    for (let i = 1; i <= tile; i++) for (const side of [-1, 1]) far.push(world.addCard(`${id}_${side * i}`, tex, { ...o, ...p, x: p.x + side * i * p.w, flip: i % 2 === 1 }));
  }
  for (const c of far) { c.setOpacity(0); c.setVisible(false); }

  // ---- 她家那面墙上的窗洞（素材包里记着它占那张图的哪一块）→ 总图画布上的矩形 → 世界里的矩形 ----
  const home = world.cards[N.home], dHome = depth[N.home], zHome = home.o.z;
  const hr = rectOf(NIGHT_STANDING.find((s) => s.id === N.home)), hf = manifest[N.home].hole;
  const hole = [hr[0] + (hr[2] - hr[0]) * hf[0], hr[1] + (hr[3] - hr[1]) * hf[1], hr[0] + (hr[2] - hr[0]) * hf[2], hr[1] + (hr[3] - hr[1]) * hf[3]];
  const [x0, y1] = M.at(hole[0], hole[1], dHome), [x1, y0] = M.at(hole[2], hole[3], dHome);
  const win = { x0, x1, y0, y1, cx: (x0 + x1) / 2, w: x1 - x0, h: y1 - y0 };
  // 窗里的一件：在墙后面 behind 米，从总图的站位看落在画布的 rect 上。贴在墙的外面的一件：和墙同一层
  const inner = (id, tex, behind, rect, o = {}) => world.addAttached(id, tex, { ...NIGHT_STYLE, sink: 0, ...o, ...M.place(rect, dHome + behind) }, N.home, { direct: true, behind });
  const outer = (id, tex, rect, o = {}) => world.addAttached(id, tex, { ...NIGHT_STYLE, sink: 0, ...o, ...M.place(rect, dHome) }, N.home, { direct: true });
  // 屋里的后墙（灯光画在墙上）
  const room = inner('lane_room', 'lane_room', N.room.behind, N.room.rect, { crop: N.room.crop });
  // 那块旧壮锦：别在窗框里边右侧
  const oc = N.oldCloth, ocH = oc.wm * ratio('old_brocade') * (oc.crop[3] - oc.crop[1]);
  const oldCloth = world.addAttached('win_old_cloth', 'old_brocade', { ...NIGHT_STYLE, sink: 0, x: win.x1 - oc.right, y: win.y1 + 0.04 - ocH, z: zHome, w: oc.wm, crop: oc.crop }, N.home, { direct: true, behind: oc.behind });
  // 窗里织布：整块织布画布（1080 × 1740）放在总图的 W.rect 上；每一层在这块画布上各有各的矩形。
  // 从里到外：织机 → 她（四张换着显）→ 梭子 → 最前面的横梁和垂下来的布（压在她的腿上）
  const W = N.weaver, wk = (W.rect[2] - W.rect[0]) / 1080;
  const onLoom = ([a, b, c, d]) => [W.rect[0] + a * wk, W.rect[1] + b * wk, W.rect[0] + c * wk, W.rect[1] + d * wk];
  const loom = inner('win_loom', 'win_loom', W.behind + 0.06, onLoom(manifest.win_loom.rect));
  const weaver = {};
  for (const tex of W.frames) weaver[tex] = hidden(inner(tex, tex, W.behind + 0.04, onLoom(manifest[tex].rect)));
  // 梭子是两张叠着的卡：一张在她前面（托在掌心、递在半空），一张在她后面（攥在手里、被手按着——手盖住它一截）。同一时刻只显一张
  const sh = W.shuttle, shH = sh.w * ratio('win_shuttle'), shRect = ([x, y]) => onLoom([x - sh.w / 2, y - shH / 2, x + sh.w / 2, y + shH / 2]);
  const shLayer = (id, behind, at) => { const c = inner(id, 'win_shuttle', behind, shRect(at)); c.mesh.rotation.z = at[2] || 0; return { c, d: dHome + behind }; };
  const shFront = shLayer('win_shuttle', W.behind + 0.02, sh.palm.l), shHeld = shLayer('win_shuttle_held', W.behind + 0.05, sh.rest[W.frames[0]]);
  shFront.c.setVisible(false);
  const shuttle = {
    cards: [shFront.c, shHeld.c],
    // 摆到织布画布的 [横, 纵, 斜]。held：攥在手里 / 被手按着
    put(at, held = false) {
      const on = held ? shHeld : shFront, off = held ? shFront : shHeld, p = M.place(shRect(at), on.d);
      on.c.place(p.x, p.y, on.c.group.position.z); on.c.mesh.rotation.z = at[2] || 0;
      on.c.setVisible(true); off.c.setVisible(false);
    },
  };
  const loomFront = inner('win_loom_front', 'win_loom_front', W.behind, onLoom(manifest.win_loom_front.rect));
  // 吊着的灯：只有灯罩露在窗洞里；外面一团暖光（加色，转过来以后才亮——墙上的光已经画在图里，这一团只是让它轻轻呼吸）
  const L = N.lamp, lamp = inner('win_lamp', 'lamp_on', L.behind, L.rect);
  const [bx, by] = M.at((L.rect[0] + L.rect[2]) / 2, L.rect[3] - 30, dHome + L.behind), bulb = [bx, by, zHome - 0.1];      // 光从这里照出去
  const G = L.glow, glow = buildAtmosphere(world.scene, { haze: false, rays: [
    { tex: 'glow', x: win.cx, y: (win.y0 + win.y1) / 2 - G.h / 2, z: zHome + 0.12, w: G.w, h: G.h, opacity: 0, color: '#ffb46a', speed: 2.2 },
    { tex: 'glow', lie: true, x: win.cx, z: zHome + 1.3, w: 4.4, h: 3.0, opacity: 0, color: '#ffa858', speed: 2.2 },      // 落在窗前石板上的一团
  ] }).rays;
  world.addPortal(N.home, [win.x0 - 0.05, win.y0 - 0.05, win.x1 + 0.05, win.y1 + 0.05]);
  // 窗台上：线团篮、那碗凉了的饭；窗右边的墙角靠着锄头（锄头不是总图里的，照夜色压暗、被灯照到的地方暖回来）
  const basket = outer('sill_basket', 'yarn_basket', N.basket.rect);
  const bowl = outer('sill_bowl', 'rice_bowl', N.bowl.rect);
  const hoe = world.addAttached('lane_hoe', 'hoe', { actor: true, shadow: false, x: M.at(N.hoe.u, 0, dHome)[0], y: 0, z: zHome, w: N.hoe.wm }, N.home, { direct: true });
  // 她织的第一块布：从窗台垂到窗外，一行行往下长
  const nc = N.newCloth, [ncx, clothTop] = M.at(nc.at[0], nc.at[1], dHome);
  const newCloth = hidden(world.addCard('new_cloth', 'first_cloth', { ...NIGHT_STYLE, sink: 0, x: ncx, y: clothTop, z: zHome + 0.09, w: nc.wm }));
  newCloth.fullH = nc.wm * ratio('first_cloth');
  // 屋檐上的公鸡
  const RA = manifest.rooster.anim, [rx, ry] = M.at(N.rooster.at[0], N.rooster.at[1], dHome);
  const rooster = hidden(world.addCard('rooster', 'rooster', { ...NIGHT_STYLE, sink: 0, x: rx, y: ry, z: zHome + 0.16, anim: RA, animM: N.rooster.wm / RA.fw, rise: 0 }));      // 比贴在墙上的那些（大叶、梭形屋）再靠前一点：站在它们前面
  // 小狗坐在窗下
  const dogAt = new THREE.Vector3(M.at(N.dog.u, 0, dHome)[0], 0, zHome + N.dog.out);
  // 窗前、巷口的几点萤火：加色的小光点，慢慢游（平时藏着，夜里才显）
  const FF = N.fireflies, fireflies = buildAtmosphere(world.scene, { haze: false, motes: { count: FF.count, size: FF.size,
    box: [win.x0 - FF.box[0], FF.box[2], zHome + FF.box[4], win.x1 + FF.box[1], FF.box[3], zHome + FF.box[5]] } }).motePoints;
  fireflies.visible = false;
  const props = [room, oldCloth, loom, loomFront, lamp, basket, bowl, hoe];
  return { scenery, far, late, fireflies, props, house: home, win, weaver, shuttle, lamp, bulb, glow, oldCloth, newCloth, bowl, hoe, rooster,
    dogAt,
    aim: new THREE.Vector3(win.x0 + win.w * N.aim[0], win.y0 + win.h * N.aim[1], zHome),
    head: new THREE.Vector3(win.x0 + win.w * N.head[0], win.y0 + win.h * N.head[1], zHome),
    growCloth: (frac) => hang(newCloth, clothTop, frac) };
}

// 夜里的天：星空是一整张（features/daynight.js 翻过去的那一面），上面 15 朵云各飘各的。
// 云贴在正前方很远的一层上（和总图平行，位置照总图），跟着人走；飘出一头就从另一头回来。入夜时淡出来，白天那几朵同时淡掉
function addNightSky(world, manifest) {
  const C = NIGHT.clouds, V = NIGHT_VIEW, k = (C.dist / V.f) * 1.25, wrap = 2048 * k;      // 天那张图（2048 × 1024）的一个像素 = 总图画布的 1.25 个
  const names = Object.keys(manifest).filter((n) => /^n_cloud_\d+$/.test(n)).sort(), mats = [], items = [];
  names.forEach((name, i) => {
    const [sx, sy, sw, sh] = manifest[name].at;
    const mat = cardMaterial(world.tex[name], { fogMax: 0, mistK: 0, ao: 1, keep: true, opacity: 0 });
    const x0 = (sx + sw / 2) * k - V.center * C.dist / V.f, y = V.eye + V.horizon * C.dist / V.f - (sy + sh) * k;
    const speed = (C.speed[0] + (C.speed[1] - C.speed[0]) * (((i * 7) % names.length) / (names.length - 1))) * k;
    mats.push(mat);
    for (const lap of [-1, 0, 1]) {
      const m = new THREE.Mesh(UNIT, mat), off = [0, y, -C.dist];
      m.scale.set(sw * k, sh * k, 1); m.renderOrder = ORDER.cloud + 0.2 + i * 0.01; m.frustumCulled = false;
      world.scene.add(m); world.addFollow(m, off);
      items.push({ off, x0, lap, speed });
    }
  });
  return {
    // k：0 白天（看不见）· 1 夜里
    set(v) { for (const m of mats) m.uniforms.opacity.value = v; for (const c of world.clouds) c.m.material.uniforms.opacity.value = 0.96 * (1 - v); },
    update(t) { for (const c of items) c.off[0] = ((((c.x0 + t * c.speed + wrap / 2) % wrap) + wrap) % wrap) - wrap / 2 + c.lap * wrap; },
  };
}

// 夜雾：一条条横着飘的雾带（NIGHT.mist），隔在夜里一层层布景之间。不上转盘：入夜时淡出来，天亮淡掉
// 和通用的雾带（render/shaders.js 的 MIST_FS）一样，多一个 soft：下沿往下化开多少。离得近的雾带下沿落在石板上，不化开就是一条横线
const NIGHT_MIST_FS = `
uniform sampler2D map; uniform float opacity; uniform float uTime; uniform float speed; uniform float rep; uniform vec3 fogCol; uniform float soft;
varying vec2 vUv;
void main(){
  float a = texture2D(map, vec2(vUv.x * rep + uTime * speed, vUv.y)).a;
  a *= opacity * smoothstep(0.0, 0.1, vUv.x) * smoothstep(1.0, 0.9, vUv.x) * smoothstep(0.0, max(soft, 0.0001), vUv.y);
  gl_FragColor = vec4(fogCol * a, a);
}`;
function addNightMist(world) {
  const V = NIGHT_VIEW, col = { value: new THREE.Color(NIGHT.mistCol) };
  const bands = NIGHT.mist.map((b, i) => {
    const tex = makeTexture(mistTexture(53 + i * 11)); tex.wrapS = THREE.RepeatWrapping;
    const m = new THREE.Mesh(UNIT, shader(NIGHT_MIST_FS, { map: { value: tex }, opacity: { value: 0 }, uTime: SHARED.uTime, speed: { value: b.speed ?? 0.004 }, rep: { value: Math.max(1, b.w / (b.h * 5)) }, fogCol: col,
      soft: { value: b.soft ?? (b.d < 20 ? 0.3 : 0) } }));                       // 20 米以内的下沿都化开三成
    const z = V.at[1] - b.d;
    m.scale.set(b.w, b.h, 1); m.position.set(V.at[0] + (b.u - V.center) * b.d / V.f, b.y || 0, z);
    m.renderOrder = b.order ?? orderOf(z) + 1.5; m.frustumCulled = false; m.visible = false;
    world.scene.add(m);
    return { m, opacity: b.opacity ?? 0.5 };
  });
  // k：0 白天（没有）· 1 夜里
  return { set(k) { for (const b of bands) { b.m.visible = k > 0.001; b.m.material.uniforms.opacity.value = b.opacity * k; } } };
}

// 转盘转的时候漫上来的一阵雾（TURN_FOG）：几层雾带立在镜头前面，平时看不见
function addTurnFog(world) {
  const F = TURN_FOG, col = { value: new THREE.Color(F.day) }, a = new THREE.Color(F.day), b = new THREE.Color(F.night);
  const bands = F.ahead.map((d, i) => {
    const tex = makeTexture(mistTexture(97 + i * 13)); tex.wrapS = THREE.RepeatWrapping;
    const m = new THREE.Mesh(UNIT, shader(MIST_FS, { map: { value: tex }, opacity: { value: 0 }, uTime: SHARED.uTime, speed: { value: 0.012 * (i % 2 ? -1 : 1) }, rep: { value: 1.2 + i * 0.3 }, fogCol: col }));
    m.scale.set(F.w, F.h, 1); m.position.set(TURN.watch.pos[0], F.y, TURN.watch.pos[2] - d);
    m.renderOrder = 1900 + i; m.frustumCulled = false; m.visible = false;      // 压在所有纸卡前面（转的时候纸卡会甩到很近）
    world.scene.add(m);
    return m;
  });
  // v：多浓（0 没有 · 1 最浓）；n：0 白天的颜色 · 1 夜里的颜色
  return { set(v, n) { col.value.copy(a).lerp(b, n); for (const m of bands) { m.visible = v > 0.001; m.material.uniforms.opacity.value = F.peak * v; } } };
}

// 竹竿上的布：刚来的时候竿子是空的；她织好的第一块布在章末才搭上去（先摆好藏着）
function addRackCloth(world, manifest) {
  const R = MEMORY.rack, h = R.wm * manifest.first_cloth.h / manifest.first_cloth.w;
  const colour = world.addStanding({ id: 'rack_cloth', tex: 'first_cloth', on: 'dry_rack', pos: [R.x, 0], wm: R.wm, lift: R.top - h, shadow: false, sway: 0.004, keep: true, actor: true });
  colour.setVisible(false);
  return { colour };
}

// 进场时挡在面前的那排甘蔗：两扇，各绕外侧的边朝里折开（像两扇纸门）。平时藏着
function addGate(world) {
  const mk = (id, side) => {
    const c = world.addCard(id, 'cane_wall', { x: GATE.x + side * GATE.w / 2, y: 0, z: GATE.z, w: GATE.w, crop: side < 0 ? [0, 0, 1, 1] : [0.5, 0, 1.5, 1], actor: true, shadow: false, mistK: 0, fogMax: 0, sway: 0.003 });
    c.setVisible(false);
    return c;
  };
  const doors = [[mk('gate_l', -1), -1], [mk('gate_r', 1), 1]];
  // k：0 合着，1 折开
  const set = (k) => {
    const a = k * GATE.open, half = GATE.w / 2;
    for (const [c, side] of doors) {
      const pivot = GATE.x + side * GATE.w;
      c.group.rotation.y = -side * a;
      c.group.position.set(pivot - side * half * Math.cos(a), -c.sink, GATE.z - half * Math.sin(a));
      c.setOpacity(1 - Math.max(0, (k - 0.82) / 0.18));
    }
  };
  return { set, show(v) { for (const [c] of doors) c.setVisible(v); if (v) set(0); } };
}

// 转盘：盘上的卡分两面。白天那一面：盘里所有立着的卡（一长条的甘蔗、土埂不上台）和白天的回忆；晚上那一面：addNight 摆的那一套（远山不上台）。
// 地上的泥坪、菜畦、盘里那段土路跟着转；夜里的小径和横街是背面的地
function addTurntable(world, mem, rack, night, nightFloor) {
  const tt = new Turntable(world, TURN.at), [px, pz] = TURN.at;
  const off = /^(karst|gate|ridge|cane|dog)/, nightCards = new Set([...night.scenery, ...night.far, ...night.props, ...Object.values(night.weaver), ...night.shuttle.cards, night.newCloth, night.rooster]);
  for (const c of world.list) {
    if (nightCards.has(c) || off.test(c.id)) continue;
    const base = c.host || c;
    if (Math.hypot(base.o.x - px, base.o.z - pz) < TURN.r) tt.add(0, c);
  }
  for (const c of [...night.scenery, ...night.props]) tt.add(1, c, true);
  for (const [tex, c] of Object.entries(night.weaver)) tt.add(1, c, tex === NIGHT.weaver.frames[0]);      // 转过来时她在数线
  tt.add(1, night.shuttle.cards[0], false); tt.add(1, night.shuttle.cards[1], true);                       // 转过来时梭子搁在布面上，她的左手按着
  tt.add(1, night.newCloth, false); tt.add(1, night.rooster, false);
  for (const id of TURN_PATCHES) tt.addPatch(world.patches[id].mesh);
  for (const m of nightFloor) tt.addPatch(m, 1);
  tt.set(0);
  return tt;
}

// 每帧：小狗、水车、灯光的呼吸、相机里的纹样、对焦框要锁的东西
function updateScene(dt, t, ctx) {
  const S = ctx.scene, cam = ctx.hud.camera;
  S.dog.update(dt, t);
  S.wheel.mesh.rotation.z -= dt * S.wheelSpeed;
  S.nightSky.update(t);
  if (S.tick) S.tick(dt, t, ctx);                                       // 流程挂的每帧活儿（棚下那段戏换帧、灯光、相机里的纹样）
  if (cam) cam.targets = S.focusTargets ? S.focusTargets(ctx) : [];
}

function build(world, manifest) {
  for (const k of STRIPS) { world.tex[k].wrapS = THREE.RepeatWrapping; world.tex[k].needsUpdate = true; }
  addHills(world);
  const atmos = buildAtmosphere(world.scene, ATMOS);
  world.addFollow(atmos.haze, atmos.hazeOff);
  world.tex.soft_shadow = makeTexture(glowTexture('34,20,40'));
  const cobble = manifest[PAVE.tex].span;                               // 夜里盘上的石板一块多大：素材包里记着横向几米、纵向跨多少（乘上总图的焦距就是米）
  const meadow = buildMeadow(world, 'meadow', MEADOW, TURN, { tex: PAVE.tex, tile: [cobble[0], cobble[1] * NIGHT_VIEW.f] });
  const pond = buildPond(world, 'pond_water', POND);
  for (const s of STANDING) world.addStanding(s);
  const wheel = addWheel(world);
  for (const p of PATCHES) {
    const m = world.addPatch(p);
    if (p.vOffset) { const uv = m.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) + p.vOffset); }      // 断成两段的土路：这一段的图从上一段断开的地方接着铺
  }
  world.tex.yard_edge = yardEdgeTexture(YARD_EDGE.rect, YARD_EDGE.inner);
  world.addPatch({ id: 'yard_edge', tex: 'yard_edge', floor: YARD_EDGE.rect, order: 11.25 });
  world.tex.plot_edge = yardEdgeTexture(PLOT_EDGE.rect, PLOT_EDGE.inner, 31);
  world.addPatch({ id: 'plot_edge', tex: 'plot_edge', floor: PLOT_EDGE.rect, order: 11.25 });

  // 会翻面的天：水塘映的天跟着换颜色
  const sky = new DayNight(world, { day: 'sky_day', dusk: 'sky_dusk', night: 'sky_night',
    nightRamp: null,                                                    // 深夜那张是画好的星空，不重新上色
    disc: { sun: 'sun_disc', moon: 'moon_disc', at: DISC.sun, size: DISC.size, moonSize: DISC.moonSize }, onWater: (c) => pond.uniforms.skyCol.value.copy(c) });

  const mem = addMemory(world, manifest), rack = addRackCloth(world, manifest), night = addNight(world, manifest);
  const nightSky = addNightSky(world, manifest), nightMist = addNightMist(world);
  const street = buildStreet(world, 'street', 'n_ground', manifest.n_ground.rect, NIGHT_VIEW);      // 夜里的小径和横街：照总图的透视投在地上
  // 夜里草木脚下的土：压在石板上，跟着夜里那一面转
  world.tex.n_soil = soilTexture(world.tex.mud.image);
  const nightFloor = [street, ...NIGHT.soil.map((s, i) => { const c = world.cards[s.of].o; return world.addPatch({ id: `n_soil_${i}`, tex: 'n_soil', floor: [c.x - s.r[0], c.z - s.r[1], c.x + s.r[0], c.z + s.r[1]], order: 11.6, opacity: 0, tint: '#b9a6b4' }); })];
  const tt = addTurntable(world, mem, rack, night, nightFloor);         // 小狗、进场的那排甘蔗在它后面摆：不上转盘
  const walkOf = (W) => new WalkMap(W.bounds, W.blocks.map(([x0, z0, x1, z1]) => ({ x0, z0, x1, z1 })));
  // 一下子转到夜里那一面（不演）：布局编辑器摆夜里的布景时用。游戏里的转场在 flow.js 的 turn
  const showNight = () => {
    tt.begin(); tt.set(Math.PI);
    meadow.uniforms.disc.value.w = Math.PI; meadow.uniforms.paveK.value = 1;
    for (const id of [...TURN_PATCHES, 'pond']) world.patches[id].mesh.material.uniforms.opacity.value = 0;
    for (const m of nightFloor) m.material.uniforms.opacity.value = 1;
    nightSky.set(1); nightMist.set(1); night.fireflies.visible = true;
    for (const c of night.far) { c.setVisible(true); c.setOpacity(1); }
    sky.jump('night'); sky.moveDisc(...DISC.moon[0]);
    SHARED.lampPos.value.set(...night.bulb); SHARED.tod.value.z = 1; SHARED.tod.value.w = NIGHT.lamp.reach;
    night.glow[0].material.uniforms.opacity.value = NIGHT.lamp.glow.opacity; night.glow[1].material.uniforms.opacity.value = NIGHT.lamp.glow.floor;
    for (const m of atmos.rays) m.material.uniforms.opacity.value = 0;
  };
  return {
    dog: new Dog(world, manifest),
    sky, pond, meadow, wheel, wheelSpeed: 0.5,
    hut: world.cards.hut_front,
    mem, rack, night, nightSky, nightMist, nightFloor, turnFog: addTurnFog(world), tt, showNight,
    grey: new Greyout(world, { tone: MEMORY.tone.tone, hue: MEMORY.tone.hue, edge: MEMORY.tone.edge, boxes: [YARD, PLOT].map((r) => [(r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2, (r.x1 - r.x0) / 2 + MEMORY.tone.pad, (r.z1 - r.z0) / 2 + MEMORY.tone.pad]) }),
    gate: addGate(world),
    lens: buildLens(world, LENS),
    rays: atmos.rays, motes: atmos.motePoints,
    bay: v3([BAY.x, 0.05, BAY.z]),                                      // 棚下（拍开回忆要对准的地方）
    path: { sniff: v3(DOG.sniff), aside: v3(DOG.aside), watch: v3(DOG.watch), window: night.dogAt, leave: DOG.leave.map(v3) },
    tapIds: ['dog'],
    walk: walkOf(WALK), walks: { day: walkOf(WALK), night: walkOf(NIGHT_WALK) },
    focusTargets: null, tick: null,
    update: updateScene,
  };
}

export const map = {
  id: 'chapter2',
  title: '贰 · 田边',
  painting: PAINTING,
  sky: SKY,
  assets: ASSETS,
  atmos: ATMOS,
  look: LOOK,
  plate: { title: '田边', chapter: 'CHAPTER 2' },
  stations: STATIONS,
  entry: ENTRY,
  enter: enterChapter2,          // 从上一章过来时，换上这一章以后怎么亮相（甘蔗朝两边折开，草甸铺开）
  story: STORY_SLOTS,
  build,
  run: runChapter2,
};
