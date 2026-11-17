// 第一章 · 老屋：把数据摆进世界，再把角色和流程交出去。形状和序章一样（见 maps/prologue/index.js 开头的说明）。
import { THREE } from '../../render/gl.js';
import { buildAtmosphere } from '../../render/atmosphere.js';
import { WalkMap } from '../../world/walkmap.js';
import { Dog } from '../../world/dog.js';
import { PAINTING, SKY, STANDING, PATCHES, HILLS, ATMOS, STATIONS, ENTRY, LOOK, WALK, DOG } from './layout.js';
import { STORY_SLOTS } from './story.js';
import { CLOTH } from './content.js';
import { runChapter1 } from './flow.js';

// 素材：第一章自己的包，加上从序章包里借的（小狗、手、云、草木、补地面的石板）
const ASSETS = [
  { pack: 'chapter1' },
  { pack: 'paper', names: ['dog_*', 'hands', 'clouds', 'paving', 'house_l', 'bucket_l', 'tree_c', 'tree_r', 'banana', 'taro', 'fern', 'mixed_bank', 'grass_low'] },
];

// 远山：一排排接起来，左右翻着接，山不受"画外的雾"影响，只有山脚浸在贴地的雾里
function addHills(world) {
  HILLS.forEach((row, r) => {
    for (let i = -row.count; i <= row.count; i++) {
      world.addCard(`karst_${r}_${i}`, 'karst', { x: row.x0 + i * row.w, y: row.y, z: row.z, w: row.w, flip: i % 2 !== 0, shadow: false, ao: 1, fogMax: row.fogMax, mistK: 0 });
    }
  });
}

// 每帧：小狗、对焦框要锁的东西（见 flow.js 里 S.focus 的几种状态）
function updateScene(dt, t, ctx) {
  const S = ctx.scene, cam = ctx.hud.camera;
  S.dog.update(dt, t);
  if (!cam) return;
  cam.targets = S.focusTargets ? S.focusTargets(ctx) : [];
}

function build(world, manifest) {
  addHills(world);
  const atmos = buildAtmosphere(world.scene, ATMOS);
  world.addFollow(atmos.haze, atmos.hazeOff);
  for (const s of STANDING) world.addStanding(s);
  world.tex.floor_stone.wrapS = world.tex.floor_stone.wrapT = THREE.MirroredRepeatWrapping;       // 铺底的石板镜像着重复，没有接缝
  for (const p of PATCHES) world.addPatch(p);

  const pt = world.painting;
  const P = (uv, elev = 0) => pt.groundPoint(uv[0], uv[1], elev);
  // 小狗停的地方跟着房子和旧布走（在编辑器里挪了它们，不用改路线）：楼梯旁边的地面上；拍完以后走到扶手上那块布的正下方
  const house = world.cards.house_old, cloth = world.cards.cloth_pink;
  const hp = house.group.position, yardZ = hp.z + DOG.yardZ;
  const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const path = {
    run: DOG.run.map((p) => P(p)).concat([v3(hp.x + DOG.waitAt, 0, yardZ)]),
    wait: v3(hp.x + DOG.waitAt, 0, yardZ),
    cloth: v3(cloth.group.position.x, 0, yardZ),
  };

  // 扶手上的旧布：默认就是布局里摆的粉色；打开 CLOTH.regainColor：先换成落灰褪色的那张（cloth_dusty），原色的叠在同一位置、先透明，拍完木箱在上面淡入（流程里）
  if (CLOTH.regainColor) {
    const old = world.cards.cloth_pink;
    old.setTexture(world.tex.cloth_dusty, old.w);
    world.addCard('cloth_color', 'cloth_pink', { ...old.o, opacity: 0, order: old.mesh.renderOrder + 0.1 });
  }

  const dog = new Dog(world, manifest);
  return {
    P,
    dog,
    path,
    tapIds: ['dog'],
    walk: new WalkMap(WALK.bounds, WALK.blocks.map((r) => pt.rectOnGround(...r)), WALK.right),
    focusTargets: null,          // 流程按阶段换：找箱子 / 定格时找锄头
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
};
