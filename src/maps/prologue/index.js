// 序 · 村口：把数据摆进世界，再把角色和流程交出去。
// 新开一张地图：照这个文件的形状写一个 maps/xxx/index.js，在 maps/index.js 里登记就行。
//
//   export const map = {
//     id, title,
//     painting                → 场景原图的参考相机（layout.js 的 PAINTING，见 world/painting.js）
//     assets                  → 要哪些素材（见 app/assets.js）
//     atmos                   → 空气：雾的颜色、画外的雾（layout.js 的 ATMOS）
//     plate                   → 章名牌上的字（开屏织锦上、换章到这里时）
//     build(world, manifest)  → 摆卡、摊地面、放角色，返回 scene（流程要用的东西）
//     stations: [...]         → 走动的站位
//     run(ctx, scene, { entered })  → 流程脚本（async）。entered：是从上一章拐过来的（不是开屏进来的）
//     exit(ctx, scene)        → 出口：怎么去下一章（可选，见 features/turn-corner.js）
//     entry                   → 入口：从上一章拐过来时站在哪（可选）
//   }
import { THREE, UNIT } from '../../render/gl.js';
import { cardMaterial } from '../../render/card.js';
import { buildAtmosphere } from '../../render/atmosphere.js';
import { WalkMap } from '../../world/walkmap.js';
import { Dog } from '../../world/dog.js';
import { Actor } from '../../world/actor.js';
import { DoorHand } from '../../world/doorhand.js';
import { PAINTING, STANDING, PATCHES, ATMOS, STATIONS, SPOTS, WALK } from './layout.js';
import { runPrologue } from './flow.js';
import { runExit, skipToEnd } from './exit.js';
import { STORY_SLOTS } from './story.js';

// 远山：同一条山脉左右翻着接起来，接缝处山形对得上，不会露端头。
// 山不受"画外的雾"影响（mistK: 0），只有山脚浸在贴地的雾里，山从雾上冒出来
function addHills(world) {
  const near = (id, x, flip) => world.addCard(id, 'hills', { x, y: -1.2, z: -95, w: 72, flip, shadow: false, ao: 1, fogMax: 0.5, mistK: 0 });
  // 一个一个接下去，左右各到 ±600 米（人最多转到 70° 多一点，到不了头）
  for (let i = -8; i <= 8; i++) near(`hills_${i}`, -8 + i * 72, i % 2 !== 0);
  const far = (id, x, flip) => world.addCard(id, 'hills', { x, y: -1.5, z: -140, w: 104, flip, shadow: false, ao: 1, fogMax: 0.74, mistK: 0 });
  for (let i = -8; i <= 8; i++) far(`hillsF_${i}`, 30 + i * 104, i % 2 !== 0);
}

// 名字刻在石头上，跟着石头一起（石头是稳的）。素材是三个字，各一张（07_名石题字），从上到下竖排
const NAME_GLYPHS = ['name_1', 'name_2', 'name_3'];
function addNameOnStone(world, manifest) {
  const st = world.cards.stone;
  const gw = st.w * 0.3, gap = 0.05, mats = [];              // 字宽（米）、字与字的间距
  const hs = NAME_GLYPHS.map((n) => gw * manifest[n].h / manifest[n].w);
  let y = st.h * 0.245 + hs.reduce((a, b) => a + b, 0) + gap * (NAME_GLYPHS.length - 1);       // 从最上面一个字的顶往下排
  NAME_GLYPHS.forEach((n, i) => {
    const mat = cardMaterial(world.tex[n], { opacity: 0, ao: 1, fogMax: 0.1, tint: '#c4a2a2' });      // tint 把红压深一点，像刻进石头里的
    const m = new THREE.Mesh(UNIT, mat);
    y -= hs[i];
    m.scale.set(gw, hs[i], 1); m.position.set(st.w * 0.07, y, 0.01);      // 字比石头的中线靠右一点
    m.renderOrder = st.mesh.renderOrder + 0.2; st.group.add(m); mats.push(mat);
    y -= gap;
  });
  // 流程里只管 nameMat.uniforms.opacity.value（淡入），三个字一起动
  return { uniforms: { opacity: { get value() { return mats[0].uniforms.opacity.value; }, set value(v) { for (const m of mats) m.uniforms.opacity.value = v; } } } };
}

// 三位阿姐：站姿 256×512 的帧里人高约 450 像素 ≈ 1.55 米；蹲姿的图是另一个比例（整个人蹲着约 1 米高，560 像素）
const SIS_M = 1.55 / 450, CROUCH_M = 1.0 / 560;
const SIS_STRIDE = { walk: 1.25 };                           // 走完一个完整步态（8 帧，两步）约 1.25 米
const BACK_K = { a: 445 / 388, b: 462 / 387, c: 426 / 381 };   // 背影素材里人画得比正面小，按头顶到脚的像素高度比放大，三个人各自量过
function addSisters(world) {
  const make = (k) => new Actor(world, `sis_${k}`, { prefix: `sis_${k}_`, first: 'walk', m: SIS_M, scales: { crouch: CROUCH_M, back: SIS_M * BACK_K[k] }, stride: { ...SIS_STRIDE, back: 1.25 }, card: { shadowK: 0.75 } });
  return { a: make('a'), b: make('b'), c: make('c') };      // a 红姐 · b 乙 · c 丙
}

// 每帧：小狗的小动作、对焦框要锁的东西、"点这里"的圈跟着相机屏幕
function updateScene(dt, t, ctx) {
  const { state: G, hud, world, sfx } = ctx, S = ctx.scene, dog = S.dog, cam = hud.camera;
  dog.update(dt, t);
  for (const k in S.sis) S.sis[k].update(dt);
  S.wagT -= dt;                                       // 喝水时，每一口配一声轻响
  if (S.wagT < 0) { if (G.dogDrinking) { sfx.lap(); S.wagT = 0.42; } else S.wagT = 0.3; }
  if (!cam) return;
  // 对焦：水里的倒影能锁住；名字石锁不上（留给结尾）
  cam.targets = [];
  if (G.dogDrinking && dog.reflPoint) cam.targets.push({ p: world.toScreen(dog.reflPoint), kind: 'lock', rx: 0.5, ry: 0.5 });
  if (G.sisWaiting) cam.targets.push({ p: world.toScreen(S.sis.a.pointAt(280, 230)), kind: 'lock', rx: 0.5, ry: 0.5 });     // 红姐蹲着取水时，对焦框能锁住她
  const st = world.cards.stone;
  cam.targets.push({ p: world.toScreen(new THREE.Vector3(st.o.x, st.h * 0.52, st.o.z)), kind: 'hunt', rx: 0.2, ry: 0.2 });
  const pu = hud.tips.pulse;
  if (pu.on && cam.rect) { pu.x = cam.rect.x + cam.rect.w / 2; pu.y = cam.rect.y + cam.rect.h / 2; }
}

function build(world, manifest) {
  addHills(world);
  const atmos = buildAtmosphere(world.scene, ATMOS);
  world.addFollow(atmos.haze, atmos.hazeOff);
  for (const s of STANDING) world.addStanding(s);
  for (const p of PATCHES) world.addPatch(p);

  const P = (uv, elev = 0) => world.painting.groundPoint(uv[0], uv[1], elev);
  const spots = { drink: P(SPOTS.drink), door: P(SPOTS.door), runFrom: P(SPOTS.runFrom) };
  const scene = {
    spots,
    P,
    nameMat: addNameOnStone(world, manifest),
    hand: new DoorHand(world, manifest, world.cards.house_r, SPOTS.houseRDoor),
    dog: new Dog(world, manifest, { pool: 'pool_front' }),
    sis: addSisters(world),
    talkAt: new THREE.Vector3(),                     // 说话的线拉向哪里：换人说话时它慢慢移过去
    pool: world.patches.pool_front,
    tapIds: ['dog'],
    walk: new WalkMap(WALK.bounds, WALK.blocks.map((r) => world.painting.rectOnGround(...r))),
    wagT: 0,
    update: updateScene,
  };
  return scene;
}

export const map = {
  id: 'prologue',
  title: '序 · 美女泉',
  painting: PAINTING,
  assets: [{ pack: 'paper' }],                                    // 整个序章包
  atmos: ATMOS,
  plate: { title: '美女泉', chapter: 'PROLOGUE' },
  stations: STATIONS,
  story: STORY_SLOTS,          // 剧情照片的位置（相册夹的"剧情"一页按它排）
  build,
  // ?skip=3 直接到序章结尾（调试换章用），平时就是序章的流程
  run: (ctx, scene) => (ctx.config.skip >= 3 ? skipToEnd(ctx, scene) : runPrologue(ctx, scene)),
  exit: runExit,               // 序章结束后：小狗钻进晾着的布后面，跟上去就到了第一章
};
