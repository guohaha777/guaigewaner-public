// 第二章·田边的布局数据。只放数据：想挪一件东西，只改这个文件。写法和第一章一样（见 maps/chapter1/layout.js 开头）：
//
//   pos: [x, z]      脚落在哪（米）。x 向右为正；z 向远处为负；开场的机位在原点附近
//   wm               宽（米）。高按图的比例来
//   on: '卡的 id'     配件：贴在那张卡的面上，跟着它一起立起来、躺下
//   lift             抬高几米。只有配件用；场景卡都脚踩地
//
// 构图参考（只当气氛，不对像素）：剧本/01故事场景素材all/场景2_农田对话/01.png
//
// ---- 这个景是怎么想的 ----
// 这一章讲她白天下地、晚上织布。白天和晚上是两套布景，背靠背摆在一个转盘上（TURN）：
//
// 白天（转盘正面）：人从甘蔗地里走出来，站在田边的土路上。土路直直通到一块泥坪，坪上是那间红瓦的田棚；四面是绿油油的草甸，天很大。
//   广西龙州不种水稻：这里没有稻田，田野是草甸，作物是一块块甘蔗地和一丛丛香蕉，越远越淡。水只有水车旁那一小片水塘。
//   田棚拆成前后两层：前面是整片屋顶和三根前檐柱（hut_front），后面是木板墙、楼梯和葫芦架（hut_back），中间隔着一米多——
//   柱子和木板墙之间就是"棚下"：现在只剩一只矮凳、几捆草药；回忆里黑衣阿婆坐在这里整理草药，她歇晌时坐过来请教怎么织。
//   泥坪左边一小块菜畦（PLOT）：回忆里她在这里锄地。
// 晚上（转盘背面）：她家在村巷里。整个景照一张总图搭（剧本/01故事场景素材all/场景2_农田对话/00_夜景总图_拆件基准_选定版.png）：
//   每件留着总图里的角度。人站在巷口的横街上（NIGHT_VIEW.at），每件按远近立在不同的深度上、大小跟着放大，
//   从这个站位看过去就是总图；往左右走几步，远近不同的层错开，巷子就有了纵深。巷子进不去。
//   最前面的两栋房子各是整栋的一张（不拆前后层），连同屋顶上的梭形屋、线卷楼是一整层；巷子后面、两头画外垫了房子、树和夜雾（见 NIGHT_STANDING 上面的说明）。
//   这些图自带夜色和灯光，游戏不再给它们压夜色（keep）。
// 一点点奇幻：会纺线的水车、顶着一朵大花的看田台、当电线杆用的绕线架、远处的梭形屋。花灯这一章不亮。

export const PAINTING = { w: 945, h: 1680, hfov: 40, eye: 1.6, pitchDown: -4.6 };

// ---- 田边屋：别的东西都按它定位 ----
// 前层（田棚_正立面前景层）裁边以后屋顶宽 7 米：檐下横梁离地 2.4 米，屋脊离地 4.2 米。三根柱子的中线在图上的横向比例见 posts。
// 后层（11_田边屋_屋身）裁边以后宽 6.15 米：木板墙宽 4.2 米（图上最左 0.11 米起），墙顶离地 2.6 米，楼梯和葫芦架在墙的右边。
export const HUT = {
  x: 2.6, z: -9, w: 7.0,            // 前层的中线、所在的那一层、宽（米）
  deep: 1.6,                        // 前檐柱到木板墙隔多远：织机就摆在这中间
  eave: 2.4,                        // 檐下横梁离地多高（灯吊在这里）
  ridge: 4.2,                       // 屋脊离地多高（公鸡站在这里）
  posts: [0.094, 0.493, 0.904],     // 三根前檐柱的中线
  back: { dx: -0.085, w: 6.15 },    // 后层的中线比前层偏多少、宽：木板墙的左端正好收在左柱后面
};
const hx = (f) => +(HUT.x + (f - 0.5) * HUT.w).toFixed(2);          // 前层图上的横向比例 → 世界 x
const WALL_Z = HUT.z - HUT.deep;                                    // 木板墙那一层
// 棚下（左柱和中柱之间）：阿婆和她坐在这里
export const BAY = { x: (hx(HUT.posts[0]) + hx(HUT.posts[1])) / 2, z: HUT.z - 0.85 };      // 约 (1.15, -9.85)

// ---- 泥坪：屋子、晾架、水车都在这块垫高的泥地上（一张正俯视的泥地，四边是不齐的土沿）----
export const YARD = { x0: -4.6, x1: 7.0, z0: -12.0, z1: -5.0 };
export const PATH = { x0: -0.78, x1: 0.78 };                               // 土路：从你身后一直通到泥坪
export const PLOT = { x0: -9.6, x1: -5.7, z0: -9.0, z1: -6.3 };            // 泥坪左边的一小块菜畦：回忆里她在这里锄地

// ---- 转盘：整台布景绕这根竖轴转半圈——白天的田边转到背后，晚上的村巷转到面前（features/turntable.js）----
// at 轴在哪 · r 转盘多大（米）：泥坪、田棚、晾架、水车、菜畦都在盘上；甘蔗地、远处的村子和山在盘外，不跟着转
// watch：转的时候镜头退到这里看（要在盘外）· dur 转半圈几秒
export const TURN = { at: [1.0, -12.0], r: 11, dur: 3.0, watch: { pos: [-0.2, 1.6, 1.6], yaw: -0.02, pitch: 0.03 }, backYaw: 0.06 };      // backYaw：转回白天时镜头朝哪（晾架和棚下都在画面里）
// 转的时候漫上来的一阵雾：盘转到一半、两面的纸卡都侧成线的那一下最浓，盖住换景；转停就散。夜里是月光下的灰蓝，天亮是晨雾的米白
// ahead：几层雾各在镜头（TURN.watch）前面几米 · w, h 多大（米）· y 下沿离地多高 · peak 最浓多少
export const TURN_FOG = { ahead: [2.2, 3.6, 5.2], w: 34, h: 7.5, y: -2.4, peak: 0.9, night: '#8795dc', day: '#f4f1e6' };
const PATH_CUT = TURN.at[1] + TURN.r - 0.04;                               // 土路在盘沿断成两段：盘里的一段跟着转

// ---- 田野 ----
const FIELD = { x0: -52, x1: 52, far: -80 };                        // 草甸铺到哪
// 一条土埂（一张卡横着重复：5 米一段）
const ridge = (id, z, x0 = FIELD.x0, x1 = FIELD.x1, more = {}) => ({ id, tex: 'ridge', pos: [(x0 + x1) / 2, z], wm: x1 - x0, crop: [0, 0, (x1 - x0) / 5, 1], shadow: false, ...more });
// 一块甘蔗地：几排甘蔗一排比一排靠后（一排是一张卡，6 米一段横着重复），每排错开一点，看过去是一整块
// 风：摆幅是按卡的宽度算的，一排几十上百米宽的甘蔗照普通草木的写法梢头会晃出一米。这里倒过来算：不管一排多宽，梢头只动 CANE_TIP 米
const CANE_TIP = 0.035;
const caneSway = (wm) => CANE_TIP / 3.24 / wm;
function cane(id, x0, x1, z, rows, more = {}) {
  const out = [];
  for (let i = rows - 1; i >= 0; i--) {
    const off = (i * 0.37) % 1;
    out.push({ id: `${id}_${i}`, tex: 'cane_wall', pos: [(x0 + x1) / 2, z - i * 2.2], wm: x1 - x0, crop: [off, 0, off + (x1 - x0) / 6, 1], sway: caneSway(x1 - x0), shadowK: i ? 0 : 0.3, shadow: i === 0, ...more });
  }
  return out;
}
// 草甸上零零散散的矮草：照一份写死的随机数撒（每次打开都一样）。离你越近越密、越小心避开泥坪和土路
function tufts() {
  let seed = 20261121;
  const r = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const out = [], kinds = ['grass_low', 'grass_low', 'grass_low', 'wall_grass', 'fern'];
  const bands = [[3, -5, 26, 22], [-5, -13, 22, 28], [-13, -24, 18, 38], [-24, -40, 12, 46], [-40, -62, 8, 50]];      // [近, 远, 几丛, 左右撒多宽]
  for (const [z0, z1, n, half] of bands) {
    for (let i = 0; i < n; i++) {
      const x = (r() * 2 - 1) * half, z = z0 + (z1 - z0) * r(), tex = kinds[Math.floor(r() * kinds.length)];
      if (x > YARD.x0 - 1.2 && x < YARD.x1 + 1.2 && z > YARD.z0 - 0.6 && z < YARD.z1 + 0.6) continue;      // 不长在泥坪上
      if (Math.abs(x) < 1.5 && z > YARD.z1) continue;                                                      // 不长在土路上
      const wm = tex === 'grass_low' ? 2.2 + r() * 2.2 : tex === 'fern' ? 0.8 + r() * 0.5 : 0.5 + r() * 0.5;
      out.push({ id: `tuft_${out.length}`, tex, pos: [+x.toFixed(2), +z.toFixed(2)], wm: +wm.toFixed(2), flip: r() < 0.5, sway: 0.008, shadow: false, ao: 1, fog: z < -40 ? 0.05 : 0 });
    }
  }
  return out.filter((t) => !(t.pos[0] > PLOT.x0 - 0.5 && t.pos[0] < PLOT.x1 + 0.5 && t.pos[1] > PLOT.z0 - 0.4 && t.pos[1] < PLOT.z1 + 0.4));      // 菜畦上不长（撒完再拿掉，别的不动）
}

export const STANDING = [
  // ================= 最远：田野那头的村子和树、梭形屋 =================
  ridge('ridge_6', -79, FIELD.x0, FIELD.x1, { tint: '#e4e8e2', fog: 0.08 }),
  { id: 'village_l', tex: 'far_village', pos: [-24, -86], wm: 50, shadow: false, tint: '#e9eee6', fog: 0.1 },
  { id: 'village_r', tex: 'far_village', pos: [30, -90], wm: 50, flip: true, shadow: false, tint: '#e9eee6', fog: 0.14 },
  { id: 'shuttle_house', tex: 'shuttle_bridge', pos: [17, -68], wm: 9.5, shadow: false, tint: '#e6e2ec', fog: 0.1 },

  // ================= 远处的田：一块块甘蔗地、一丛丛香蕉，越远越淡 =================
  ...cane('cane_far', FIELD.x0, FIELD.x1, -72, 2, { tint: '#e2e8dc', fog: 0.1 }),
  ...cane('cane_far_r', 14, FIELD.x1, -52, 3, { tint: '#e9ecdd', fog: 0.05 }),
  { id: 'banana_far_1', tex: 'banana', pos: [-20, -50], wm: 3.2, sway: 0.008, shadow: false, fog: 0.06 },
  { id: 'banana_far_2', tex: 'banana', pos: [-16.5, -51], wm: 2.8, flip: true, sway: 0.008, shadow: false, fog: 0.06 },
  { id: 'banana_far_3', tex: 'banana', pos: [-23.5, -51.5], wm: 3.0, sway: 0.008, shadow: false, fog: 0.07 },
  // 当电线杆用的绕线架：从屋子右后方一根根排到远处（杆和杆之间的线、挂在线上的字是后面的彩蛋，还没做）
  { id: 'reel_3', tex: 'reel_pole', pos: [19, -47.2], wm: 2.2, shadowK: 0.3, fog: 0.05 },
  ...cane('cane_mid_l', FIELD.x0, -15, -37, 3, { tint: '#eef0e0' }),
  ridge('ridge_3', -34.6, FIELD.x0, -14),
  // 顶着一朵大花的看田台（这一章花不亮）：立在左边那块甘蔗地跟前
  { id: 'flower_tower', tex: 'flower_tower', pos: [-11.5, -34.1], wm: 2.3, shadowK: 0.4 },
  { id: 'reel_2', tex: 'reel_pole', pos: [13.5, -31], wm: 2.2, shadowK: 0.4 },
  ...cane('cane_mid_r', 16, FIELD.x1, -26, 3),
  // 一丛香蕉：左边中景，土埂后面
  { id: 'banana_l1', tex: 'banana', pos: [-13.2, -21.5], wm: 3.0, sway: 0.01, tint: '#f0f3dc', shadowK: 0.4 },
  { id: 'banana_l2', tex: 'banana', pos: [-10.6, -22.4], wm: 2.6, flip: true, sway: 0.01, tint: '#eef2da', shadowK: 0.4 },
  { id: 'banana_l3', tex: 'banana', pos: [-15.6, -23.2], wm: 2.8, sway: 0.01, tint: '#eaf0d8', shadowK: 0.4 },
  // 横在左半屏中景里的那条土埂（只到转盘外沿为止：盘上的东西要跟着转，一条几十米长的不上台）
  ridge('ridge_1', -14, -32, -10.4),
  { id: 'reel_1', tex: 'reel_pole', pos: [9.4, -14.3], wm: 2.2, shadowK: 0.5 },
  // 草甸上的矮草
  ...tufts(),
  // 水塘左后方的一小丛（用户 2026-11-22 在编辑器里加的）：芋叶、宽叶、池岸混生、一片低草
  { id: 'pond_low_grass', tex: 'grass_low', pos: [-10.24, -14.58], wm: 2.57, sway: 0.008, shadow: false, ao: 1 },
  { id: 'pond_bank', tex: 'mixed_bank', pos: [-12.94, -14.25], wm: 1.27, elev: -0.11, sway: 0.01, shadow: false },
  { id: 'pond_wide_leaf', tex: 'wide_leaf', pos: [-10.18, -13.91], wm: 0.6, sway: 0.012, shadow: false },
  { id: 'pond_taro', tex: 'taro', pos: [-10.33, -13.81], wm: 0.56, sway: 0.012, shadow: false },

  // ================= 泥坪后沿、屋子右后方 =================
  { id: 'banana_hut', tex: 'banana', pos: [7.3, -11.6], wm: 2.7, sway: 0.01, tint: '#f0f3dc', ao: 1, shadowK: 0.5 },
  { id: 'reeds_back', tex: 'reeds', pos: [-3.2, -11.9], wm: 2.0, sway: 0.012, shadow: false },

  // ================= 水车：泥坪左后角，立在一小片水塘边（轮子在 index.js 里另摆，自己转）=================
  { id: 'wheel_stand', tex: 'wheel_stand', pos: [-3.3, -10.9], wm: 2.2, shadowK: 0.6 },
  { id: 'taro_wheel', tex: 'taro', pos: [-4.5, -10.4], wm: 1.2, sway: 0.012, shadow: false },

  // ================= 田边屋 · 后层：木板墙、屋下短柱、楼梯、葫芦架 =================
  { id: 'hut_back', tex: 'hut_back', pos: [HUT.x + HUT.back.dx, WALL_Z], wm: HUT.back.w, ao: 0.92, shade: 0.05, shadowK: 0.5 },
  { id: 'coop', tex: 'coop', on: 'hut_back', pos: [0.15, WALL_Z], wm: 0.72, shadow: false, tint: '#d8cdd0' },          // 屋下的竹鸡笼
  { id: 'boots', tex: 'boots', on: 'hut_back', pos: [4.05, WALL_Z], wm: 0.3, shadow: false },                        // 楼梯脚的水靴
  { id: 'herb_basket', tex: 'herb_basket', on: 'hut_back', pos: [3.3, WALL_Z], wm: 0.46, shadow: false },            // 墙根的草药背篓

  // ================= 棚下：阿婆整理草药的地方。现在只剩一只矮凳、几捆草药（回忆里换成她们两个）=================
  { id: 'bay_stool', tex: 'plaza_stool', pos: [0.5, BAY.z], wm: 0.42, shadowK: 0.4 },
  { id: 'bay_herbs', tex: 'herb_bundles', pos: [1.55, BAY.z + 0.02], wm: 0.5, shadow: false },

  // ================= 田边屋 · 前层：整片屋顶和三根前檐柱 =================
  { id: 'hut_front', tex: 'hut_front', pos: [HUT.x, HUT.z], wm: HUT.w, ao: 0.92, shadowK: 0.6 },
  // 檐下倒挂着晾的几束草药（挂在右半边的横梁上）
  { id: 'herb_hang_1', tex: 'herb_hang', on: 'hut_front', pos: [3.15, HUT.z], wm: 0.26, lift: HUT.eave - 0.52, sway: 0.004, shadow: false },
  { id: 'herb_hang_2', tex: 'herb_hang', on: 'hut_front', pos: [3.7, HUT.z], wm: 0.3, lift: HUT.eave - 0.6, flip: true, sway: 0.004, shadow: false },
  { id: 'herb_hang_3', tex: 'herb_hang', on: 'hut_front', pos: [4.5, HUT.z], wm: 0.24, lift: HUT.eave - 0.48, sway: 0.004, shadow: false },

  // ================= 屋左前方：竹竿晾架（上面搭的布在 index.js 里摆：灰的、彩的各一张，叠在一起）=================
  { id: 'dry_rack', tex: 'dry_rack', pos: [-2.7, -7.3], wm: 1.75, shadowK: 0.6 },

  // ================= 泥坪边上的草、路口 =================
  { id: 'pond_reeds', tex: 'reeds', pos: [-7.6, -10.6], wm: 1.6, flip: true, sway: 0.012, shadow: false },
  { id: 'yard_grass_l', tex: 'wall_grass', pos: [-4.4, -6.4], wm: 0.9, sway: 0.01, shadow: false },
  { id: 'yard_bank_l', tex: 'mixed_bank', pos: [-2.9, -5.05], wm: 1.9, sway: 0.01, shadow: false },
  { id: 'yard_bank_r', tex: 'mixed_bank', pos: [4.2, -5.0], wm: 2.2, flip: true, sway: 0.01, shadow: false },
  { id: 'yard_grass_r', tex: 'wall_grass', pos: [6.8, -6.9], wm: 1.0, flip: true, sway: 0.01, shadow: false },
  { id: 'yard_fern', tex: 'fern', pos: [1.6, -5.02], wm: 0.9, sway: 0.014, shadow: false },
  { id: 'path_grass_1', tex: 'wall_grass', pos: [-0.95, -1.9], wm: 0.45, sway: 0.01, shadow: false },
  { id: 'path_grass_2', tex: 'wall_grass', pos: [1.0, -3.4], wm: 0.4, flip: true, sway: 0.01, shadow: false },

  // 近处原来左右各立着单独的一排甘蔗当侧幕，用户 2026-11-21 让去掉：甘蔗只留远处一大片一大片的
];

// ---- 进场时挡在你面前的那一排甘蔗（过渡"梭子过经线"的第三排）：像两扇纸门朝两边折开，草甸才铺开。平时藏着 ----
// 每扇 6 米宽、3 米高；x 是两扇合拢的那条缝，z 是它们立在哪
export const GATE = { x: 0.0, z: -1.3, w: 6, open: 1.42, dur: 1.15 };      // open：折开多少（弧度，接近侧过去）

// ---- 摊在地上的 ----
export const PATCHES = [
  // 泥坪：一张泥地铺开（镜像着接），压在草甸上
  { id: 'yard', tex: 'mud', floor: [YARD.x0, YARD.z0, YARD.x1, YARD.z1], repeat: [5, 3], order: 11.2, tint: '#f1e6e0' },
  // 土路：1.56 米宽，一段 5.3 米，首尾接着铺。在转盘的盘沿断成两段（图接得上）：盘外的一段不动，盘里的一段跟着转
  { id: 'path', tex: 'dirt_path', floor: [PATH.x0, PATH_CUT, PATH.x1, 16], repeat: [1, 3.2], order: 11.3 },
  { id: 'path_in', tex: 'dirt_path', floor: [PATH.x0, YARD.z1 - 0.3, PATH.x1, PATH_CUT], repeat: [1, 0.8], vOffset: 3.2, order: 11.3 },
  // 菜畦：一小块翻过的泥地
  { id: 'plot', tex: 'mud', floor: [PLOT.x0, PLOT.z0, PLOT.x1, PLOT.z1], repeat: [2, 1.4], order: 11.2, tint: '#dccbc4' },
];
// 跟着转盘转的地面片（白天那一面）
export const TURN_PATCHES = ['yard', 'yard_edge', 'path_in', 'plot', 'plot_edge'];
// 草甸（自己的着色器，index.js 里建）：正俯视的草地，按 tile 米一格重复
export const MEADOW = { rect: [FIELD.x0 - 60, FIELD.far - 60, FIELD.x1 + 60, 24], tile: 9 };
// 水车旁的一小片水塘：中心 [x, z]、两个半径（米）
export const POND = { at: [-5.6, -11.3], r: [3.6, 1.5], tile: 5 };
// 泥坪的土沿：泥地四边不是直线，压一圈深一点的湿泥（程序画的一张，摊在泥坪四周）
export const YARD_EDGE = { rect: [YARD.x0 - 0.5, YARD.z0 - 0.4, YARD.x1 + 0.5, YARD.z1 + 0.45], inner: [YARD.x0, YARD.z0, YARD.x1, YARD.z1] };
export const PLOT_EDGE = { rect: [PLOT.x0 - 0.5, PLOT.z0 - 0.4, PLOT.x1 + 0.5, PLOT.z1 + 0.45], inner: [PLOT.x0, PLOT.z0, PLOT.x1, PLOT.z1] };
// 夜里转盘上铺的石板：从总图的横街上取的一块（素材包里摊平了的 n_cobble），自带夜色。一块多大由 index.js 照素材包里记的算
export const PAVE = { tex: 'n_cobble' };

// ---- 天：白天、傍晚、深夜是同一片云的三个时候，翻面着换（features/daynight.js）。绕一圈重复 3 次（一张图 2:1，不变形）----
export const SKY = { tex: 'sky_day', repeat: 3, clouds: 'sky_cloud' };      // clouds：天上慢慢飘的那几朵用这一章自己的云（同一朵，翻面时跟着换颜色）
// 太阳 / 月亮那张圆纸片：方位（弧度，向左为正）、仰角。月亮照总图挂在线卷楼和右屋屋顶之间；夜里快放时从 moon[0] 一格一格挪到 moon[1]（往右屋的屋顶后面落）
// size 太阳多大、moonSize 月亮多大（米，在 340 米远处；月亮那张图四周带一圈光晕）
export const DISC = { sun: [0.5, 0.42], moon: [[-0.2, 0.55], [-0.31, 0.5]], size: 24, moonSize: 41 };

// ---- 远山：和第一章同一片喀斯特山，隔着草甸更开阔 ----
export const HILLS = [
  { z: -125, y: -2.5, w: 130, x0: 20, count: 7, fogMax: 0.45 },
  { z: -185, y: -4, w: 190, x0: 70, count: 7, fogMax: 0.7 },
];

// ---- 空气、光 ----
export const ATMOS = {
  fogCol: '#e9ece3',
  mist: [0, -30, 30, 66],                        // 画外的雾：草甸很开阔，左右 30 米以内都清楚
  air: [34, 200, 0.62],
  lowFog: [44, 150, 0.5],
  bands: [
    { z: -84, y: -0.6, w: 300, h: 7, opacity: 0.42, speed: 0.004 },      // 远处村子前面一层薄雾
    { z: -108, y: -1, w: 460, h: 18, opacity: 0.7, speed: 0.003 },
    { z: -155, y: -1, w: 680, h: 30, opacity: 0.8, speed: 0.002 },
  ],
  rays: [
    { tex: 'glow', lie: true, x: BAY.x, z: BAY.z + 0.5, w: 4.6, h: 2.6, opacity: 0.16 },      // 棚下那块地上一点亮：眼睛会往那里看
  ],
  motes: { count: 26, box: [BAY.x - 1.3, 0.2, BAY.z - 0.5, BAY.x + 1.3, 1.9, BAY.z + 0.6], size: 22 },   // 空地上方慢慢飘的浮尘
};

// ---- 站位（yaw 向左为正）----
export const STATIONS = [
  { id: 'arrive', pos: [-0.2, 1.6, 1.6], yaw: -0.13, pitch: -0.01 },     // 刚从甘蔗地里出来：土路上，屋在中间偏右，左边是草甸和那条土埂
  { id: 'path', pos: [0.1, 1.6, -2.0], yaw: -0.1, pitch: -0.03 },        // 沿土路往前走一段
  { id: 'eave', pos: [0.9, 1.6, -5.0], yaw: -0.03, pitch: -0.1 },        // 泥坪口，正对着棚下
];
// 夜里（转盘转过去以后）换成这三个：都在巷口的横街上。正中那个是总图的站位（正对着她的窗），左右各走两步看画面外的配景
// 总图是横幅、手机是竖屏：一眼只装得下总图的三成宽，左右走动和转头就是用来看全它的
export const NIGHT_VIEW = {
  at: [0.8, -3.4],                 // 总图是站在哪看的 [x, z]：巷口横街正中。夜里的每一件都按这一点摆
  f: 1400,                         // 总图的焦距（画布像素）：越小，景越浅、走动时错开得越厉害
  horizon: 1175, center: 1280,     // 地平线在总图画布（2560 × 2048）的哪一行、正前方在哪一列
  eye: 1.6,
};
const NV = NIGHT_VIEW;
export const NIGHT_STATIONS = [
  { id: 'street', pos: [NV.at[0], 1.6, NV.at[1]], yaw: 0.13, pitch: 0.1 },
  { id: 'street_l', pos: [NV.at[0] - 1.7, 1.6, NV.at[1]], yaw: 0.2, pitch: 0.08 },       // 往左两步：门、挂线的竹竿、芋叶、芭蕉
  { id: 'street_r', pos: [NV.at[0] + 1.7, 1.6, NV.at[1]], yaw: -0.2, pitch: 0.1 },       // 往右两步：巷口、右屋的外楼梯
];
export const ENTRY = STATIONS[0];
export const LOOK = { yaw: 0.56, yawMin: -0.6, up: 0.5 };
// 夜里转头的范围收一点：总图以外没有画（右邻屋再往右、云的上沿再往上都到头了）
export const NIGHT_LOOK = { yaw: 0.6, yawMin: -0.42, up: 0.24 };

// ---- 能走的地方：白天是土路和泥坪（不钻到棚下）；夜里是巷口的那段横街 ----
export const WALK = {
  bounds: [YARD.x0 + 0.3, 4.5, YARD.x1 - 0.3, HUT.z + 0.75],
  blocks: [
    [YARD.x0, 4.6, PATH.x0 + 0.1, YARD.z1 + 0.1], [PATH.x1 - 0.1, 4.6, YARD.x1, YARD.z1 + 0.1],      // 土路两边不让走（草甸上没有站位）
    [-3.7, -7.6, -1.7, -7.0],                                                                        // 晾架
  ],
};
export const NIGHT_WALK = { bounds: [NV.at[0] - 2.3, NV.at[1] + 0.7, NV.at[0] + 2.3, NV.at[1] - 0.6], blocks: [] };      // 夜里只在横街上左右走几步，巷子进不去

// ---- 小狗 ----
export const DOG = {
  sniff: [BAY.x + 0.25, 0, HUT.z + 0.35],         // 开场：蹲在棚子前面，低头闻那几捆草药
  aside: [3.0, 0, -7.6],                          // 拍开回忆以后它让到一边（棚子右前方），看着
  watch: [-1.4, 0, 0.2],                          // 要转了：跑下转盘，蹲在你脚边看
  // 夜里：它跑到她窗下坐着，仰头看她织（位置跟着窗洞走：NIGHT.dog）
  leave: [[-0.5, 0, 2.2], [-0.6, 0, 4.4]],        // 章末：沿土路朝你身后（榕树那边）跑去
};

// ---- 白天的回忆：她在地里锄地，歇晌时坐到棚下，向整理草药的黑衣阿婆请教怎么织 ----
export const MEMORY = {
  // 回忆的色调：四周褪成做旧的土黄（不是第一章的灰——田园的景配灰不协调）。tone 旧纸的颜色 · hue 还留几成原来的颜色
  // 泥坪（田棚那块地和上面的东西）和她锄的那块菜畦一直是彩色的：pad 往外多留多少米 · edge 彩色和土黄之间的软边多宽
  tone: { tone: [1.04, 0.9, 0.6], hue: 0.14, pad: 0.3, edge: 1.3 },
  aim: [1.1, 0.75, BAY.z],                        // 对焦框锁哪里：棚下两个人中间
  // 她在菜畦里锄地（2 帧，朝右）：hm 一格的高（米，举起的锄头也在格子里）· strokes 锄几下
  // 大小要和下面走过来的那一套对上：按头的大小比，这一套的一格是走路那一套的 0.82 倍（原来 1.93，人比走起来时大三成）
  // 2026-11-22 换成"举锄修订"版：锄头举过头顶，一格更高了（人还是一样大）
  hoeing: { at: [-7.5, 0, -7.6], hm: 1.68, strokes: 3 },
  // 她扛着锄头走过来（4 帧，朝右）：从菜畦绕过晾架后面，走到棚子左前方
  walk: { hm: 1.8, via: [-4.2, 0, -8.6], to: [-1.15, 0, -8.9], speed: 3.2, stride: 1.25 },
  lean: { wm: 0.9 },                              // 把锄头靠下的那一张
  hoe: { x: -0.49, wm: 0.6, flip: true },         // 锄头靠在左檐柱边（和第一章老屋门边倒下的是同一把）。用户 2026-11-22 在编辑器里挪的
  // 她坐在棚下的小凳上（3 帧：喝水、探身问、照着比划）：x 是小凳的中线；head 头顶在哪 [x, y]
  sit: { x: 0.45, z: BAY.z, hm: 1.15, head: [0.55, 1.2] },
  // 黑衣阿婆（4 帧：举起草药、摔在簸箕上、抬头、拿草茎比划）：x 是一格的中线（簸箕在她左边）
  granny: { x: 1.75, z: BAY.z + 0.01, hm: 1.28, head: [1.85, 1.08] },
  beat: 1.5,                                      // 棚下那段戏一拍几秒（喝水 → 问 → 阿婆抬头 → 阿婆比划 → 她照着比划 → 再来）
  // 第一块布搭上竹竿：挂在晾架的横竿上（竿离地 1.6 米）
  rack: { x: -2.7, top: 1.6, wm: 0.5 },
  // 她踮着脚把布搭上去的那一张（朝左，站在布的右边）：dx 离布的中线多远，hm 从脚尖到指尖多高（米）
  hang: { dx: 0.62, hm: 1.86 },
  // 天亮转回来的那一刻：田棚的屋脊上站着打鸣的那只鸡（只有她和鸡，阿婆不在）。at 脚落在哪 [x, 离地多高] · wm 多大
  rooster: { at: [0.8, 4.1], wm: 0.55 },
  look: { pitch: -0.03 },                         // 过场里镜头的俯仰
};

// ---- 晚上：她家在村巷里（转盘的背面）。照总图搭：每件在总图画布上的位置记在素材包里（manifest 的 rect），这里只写每件有多远 ----
// foot 是"它的脚落在总图的哪一行"（越靠下越近；不写就是这张图的下沿）。深度 = f × 1.6 /（foot − 地平线）。
//   put     不是从总图上拆下来的图（整栋的房子、补的配景）：摆在画布的哪里 [左, 下沿, 宽]（画布像素）
//   on      贴在哪一件上（和它同一层，跟着它走，后写的压在先写的上面）
//   cut     这张图只用到总图的哪一行为止（下面的是补画的，会盖住地面）
//   far     不按 foot，直接写多远（米）；tile 左右镜像着再接几张；这种不上转盘，入夜时淡出来
//   fog     浸在夜雾里几成（越远越多）· sway 草木的梢头轻轻晃 · flip 左右翻
//   late    转盘转的时候先收着，转停了、镜头走进巷口时才淡出来（天亮转回去之前先淡掉）：巷子里一层层的纵深、墙后的芭蕉和芋叶、画外的茅屋、墙根的那丛大叶——
//           它们离转轴远，跟着盘转时会甩到最前面来，单独立在一片石板上，穿帮
//
// 怎么防穿帮（2026-11-21 精调）：
//   最前面一排是一整层——她家整栋、屋顶上的大叶、梭形屋、流苏布、线卷楼、右屋整栋、右屋跟前的植物都贴在她家那张卡上（on: 'n_home'），
//   人怎么走它们之间都不错位（梭头一直插在线卷楼里，楼脚一直在右屋的楼梯后面）。横在巷口的长布和晾衣绳紧贴在这一排后面。
//   错得开的只有两处：左边墙后的芭蕉和芋叶、两栋房子之间那道巷子里的东西（原来立在你跟前的那丛大叶，用户挪到了她家墙根）。
//   巷子里从近到远：暗叶 → 巷底小屋 → 蕉叶掩着的矮瓦房 → 树后亮着窗的小楼 → 深色树丛 → 夜山，一层比一层宽：
//   走到哪头，从巷口看进去都是房子和树，不是天。它们之间隔着夜雾（NIGHT.mist）。
//   左边画外是石坡上的茅屋，右边画外右屋自己够宽。
export const NIGHT_STANDING = [
  { id: 'n_hills', tex: 'n_hills', far: 90, tile: 1 },                 // 一层层的夜山
  { id: 'n_trees', tex: 'n_trees', foot: 1300, fog: 0.12 },            // 左边最后面的深蓝树丛
  { id: 'n_far_house', late: true, tex: 'n_far_house', on: 'n_trees', fog: 0.12 },      // 树丛里的瓦顶小屋（前面的芭蕉收着的时候它也收着：不然像悬在树丛上）
  { id: 'n_trees_r', late: true, tex: 'n_trees', put: [1500, 1421, 1245], foot: 1300, flip: true, fog: 0.2 },      // 同一丛树翻个面垫在巷子和右屋后面：从哪头看过去巷子后面都有树
  // ---- 两头的画外（横屏、走到头再转头才看得到）：现成的几张再用一遍，垫在最后一栋房子外面，再外面是雾 ----
  { id: 'n_trees_ll', late: true, tex: 'n_trees', put: [-1500, 1421, 1245], foot: 1300, flip: true, fog: 0.2 },    // 左头：树丛接着往左
  { id: 'n_end_l', late: true, tex: 'n_back_low', put: [-2560, 1474, 1500], flip: true, fog: 0.22 },               // 左头：茅屋后面再一栋矮瓦房
  { id: 'n_trees_rr', late: true, tex: 'n_trees', put: [2800, 1421, 1245], foot: 1300, fog: 0.2 },                 // 右头：树丛
  { id: 'n_end_r', late: true, tex: 'n_back_tall', put: [2909, 1598, 1119], flip: true, fog: 0.12 },               // 右头：右屋外面再一栋小楼
  // ---- 巷子里（两栋房子之间那道缝里看得见的）----
  // 小径尽头是一段往上的石阶（2026-11-22 新出的地面图：石阶从总图第 1352 行爬到第 1297 行）。巷底小屋站在石阶顶上：
  // 脚落在石阶起步的那一行（12.7 米），整张图往上抬 55 行、只用到第 1297 行为止；后面的两栋房子跟着往后挪到它后面
  { id: 'n_back_tall', late: true, tex: 'n_back_tall', put: [1026, 1347, 493], foot: 1318, fog: 0.26 },      // 树后亮着一扇窗的小楼（15.7 米）
  { id: 'n_back_low', late: true, tex: 'n_back_low', put: [890, 1395, 1120], foot: 1332, fog: 0.16 },        // 蕉叶掩着的矮瓦房（14.3 米）：横在巷子尽头
  { id: 'n_lane_hut', late: true, tex: 'n_lane_hut', shift: [0, -55], foot: 1352, cut: 1297 },      // 巷底小屋：站在石阶顶上
  { id: 'n_lane_leaves', late: true, tex: 'n_lane_leaves', foot: 1475 },           // 巷子里的暗叶
  // ---- 左边墙后、画外 ----
  { id: 'n_banana', late: true, tex: 'n_banana', put: [-221, 1490, 772], foot: 1520, sway: 0.004 },      // 最左边那棵高芭蕉
  { id: 'n_taro', late: true, tex: 'n_taro', put: [-226, 1690, 721], foot: 1604, sway: 0.003 },          // 芋叶丛
  // 茅屋那张图的石坡在左下角是斜着切掉的（悬着、边很硬）：后面垫一棵芭蕉，前面两丛大叶把切口盖住，脚下再漫一层低雾（NIGHT.mist 最后一条）
  { id: 'n_hut_banana', late: true, tex: 'n_banana', put: [-2150, 1612, 700], flip: true, sway: 0.004 },      // 茅屋左后的芭蕉
  { id: 'n_left_hut', late: true, tex: 'n_left_hut', put: [-1690, 1630, 1960] },   // 石坡上的茅屋：接在她家的左边，画外
  { id: 'n_hut_leaves', late: true, tex: 'n_roof_leaves', put: [-2050, 1700, 700], flip: true, sway: 0.004 },  // 石坡左脚的一丛大叶
  { id: 'n_hut_leaf', late: true, tex: 'n_front_leaf', put: [-1700, 1720, 480], flip: true, sway: 0.005 },     // 再靠前的一丛
  // ---- 最前面一排：一整层 ----
  { id: 'n_rope', tex: 'n_rope', foot: 1606 },                         // 晾衣绳：从她家的墙角拉到右屋的楼梯柱
  { id: 'n_lane_cloth', tex: 'n_lane_cloth', foot: 1608 },             // 横挂在巷口的长布
  { id: 'n_home', tex: 'n_home', put: [217, 1616, 1197] },             // 她家整栋。窗洞是透的，窗里的东西在 index.js 的 addNight 里摆
  { id: 'n_roof_leaves', tex: 'n_roof_leaves', on: 'n_home', sway: 0.004 },          // 屋顶上方伸出来的大叶
  // 连桥和线卷楼怎么接：梭头的下沿正好落在楼中间那一圈平台上（楼的平台在它图上第 205 行左右），像一块跳板搭上去——
  // 所以楼的上下位置是照梭头定的：挪了连桥，楼的 put 下沿要跟着改（梭头下沿在画布第 885 行 → 楼的下沿 = 885 + 楼高 730 − 208）
  { id: 'n_tower', tex: 'n_tower', on: 'n_home', put: [1582, 1407, 223] },           // 线卷楼：楼脚藏在右屋的楼梯后面
  { id: 'n_shuttle', tex: 'n_shuttle', on: 'n_home', put: [985, 899, 733] },         // 梭形连桥：一头搭在她家的屋顶上，一头搭在线卷楼的平台上（写在楼的后面 = 画在楼的前面）
  { id: 'n_tassel', tex: 'n_tassel', on: 'n_home', put: [1415, 899, 121] },          // 搭在梭形连桥上的流苏布
  { id: 'n_right', tex: 'n_right', on: 'n_home', put: [1513, 1616, 1643] },          // 右屋整栋：外楼梯、柴垛、竹筐、檐下的长凳
  { id: 'n_right_plants', tex: 'n_right_plants', on: 'n_home', shift: [100, 0] },    // 右屋跟前的三丛植物（跟着右屋往右挪了一点）
  { id: 'n_grass_a', tex: 'n_grass_a', on: 'n_home' },                 // 挂线的竹竿两边的墙脚草
  { id: 'n_grass_b', tex: 'n_grass_b', on: 'n_home' },
  { id: 'n_front_leaf', late: true, tex: 'n_front_leaf', put: [531, 1632, 497], sway: 0.005 },      // 那丛大叶：用户 2026-11-22 从你跟前挪到了她家墙根（门和窗之间）
];
// 窗里、窗台上的东西。写位置的地方都是"在总图画布上的哪里"（rect：[左, 上, 右, 下]；at：[横, 纵]），和拆件是同一套坐标
export const NIGHT = {
  home: 'n_home',
  // 屋里的后墙（灯光画在墙上）：behind 在墙后面几米 · crop 用图的哪一块 · rect 从总图的站位看它盖住哪里（比窗洞大一圈：走到两边也不露底）
  room: { behind: 0.7, crop: [0.18, 0, 0.82, 1], rect: [760, 760, 1440, 1480] },
  // 窗里织布（分层，同一块 1080 × 1740 的画布）：织机一层不动，人一层换图，最前面的横梁和垂布压在人的腿上
  // rect：整块画布放在总图的哪里（她的头在窗洞左侧偏上，织机占满右边）· frames：数线（停住等你拍）→ 投梭 / 打纬轮着换 → 抬头揉眼
  weaver: { behind: 0.18, rect: [885, 812, 1317, 1508], frames: ['win_count', 'win_throw', 'win_beat', 'win_rub'],
    // 梭子一直在她手上（织布画布上的位置 [横, 纵, 斜多少弧度]，w 多长）：
    //   rest 数线、揉眼时搁在布面上她的左手边 · palm 投梭那一下从左手的掌心递到右手的掌心（左手在窗台的线团篮后面，看得见的是它飞出来、落进右手）
    //   fist 打纬时横攥在接住它的右手里
    shuttle: { w: 170, rest: { win_count: [565, 1068, 0.04], win_rub: [545, 1074, 0.03] },
      palm: { l: [338, 1070, 0.12], r: [622, 1008, 0.22] }, fist: [620, 936, -0.55] } },
  // 窗里吊着的灯：rect 整盏灯在总图的哪里（灯绳在窗洞上沿以上，被墙挡住）。reach 光照多远（米）
  lamp: { behind: 0.1, rect: [984, 604, 1116, 1017], reach: 3.6, glow: { w: 4.2, h: 3.2, opacity: 0.14, floor: 0.1 } },
  // 那块旧壮锦：别在窗框里边右侧，她照着它数（只露出上面一段）
  oldCloth: { behind: 0.08, right: 0.14, wm: 0.24, crop: [0, 0, 1, 0.45] },
  // 窗台上（贴在墙的外面）
  basket: { rect: [952, 1213, 1121, 1340] },                      // 线团篮
  bowl: { rect: [985, 1288, 1064, 1352] },                        // 那碗凉了的饭（总图里是一只搪瓷杯）
  dog: { u: 1255, out: 0.75 },                                    // 小狗坐在窗下看她织：在总图的哪一列、离墙几米（总图里它坐在窗台上；游戏里的小狗个头大，坐不上去）
  // 她织的第一块布：从窗台垂到窗外，一行一行往下长。at 布的上沿中点 · rows：夜里快放时一共长几行（一声咔哒一行）
  newCloth: { at: [1095, 1350], wm: 0.3, rows: 9 },
  hoe: { u: 830, wm: 0.6 },                                       // 锄头靠在门和窗之间的墙上
  rooster: { at: [885, 568], wm: 0.44 },                          // 天快亮时叫的那只：脚落在这一点（屋顶上梭形屋翘起来的那截木头梢上——快放那段镜头对着窗，它要在画面里）
  aim: [0.5, 0.5],                                                // 对焦框锁窗洞的哪里 [从左往右, 从下往上]
  head: [0.24, 0.9],                                              // 她说话的气泡浮在窗洞的哪里
  // 草木脚下的一片土（压在石板上；夜里才有）：of 哪一件的脚下 · r [横, 纵] 半径（米）
  soil: [{ of: 'n_front_leaf', r: [0.85, 0.5] }, { of: 'n_hut_leaves', r: [1.3, 0.5] }, { of: 'n_hut_leaf', r: [0.9, 0.45] }],
  // 天上的 15 朵云：各飘各的。dist 贴在多远的天上（米）· speed 一秒飘多少（天那张图的像素）[最慢, 最快]
  clouds: { dist: 330, speed: [1.2, 5.5] },
  // 夜雾：一条条横着慢慢飘的雾，隔在一层层布景之间，把脚、交界和画外化掉。
  // u 中线在总图的哪一列 · d 多远（米）· w, h 多宽多高（米）· y 下沿离地多高 · opacity 多浓 · speed 飘多快
  // soft 下沿往下化开多少（占雾带的高；不写：20 米以内的 0.3，更远的不化）
  mistCol: '#8795dc',                                               // 月光下的雾：比夜色亮一截的灰蓝
  mist: [
    { u: 1280, d: 60, w: 420, h: 26, y: -3, opacity: 0.85, speed: 0.002 },       // 山脚：地平线化在雾里
    { u: 1280, d: 34, w: 240, h: 13, y: -2, opacity: 0.8, speed: 0.0025 },       // 再近一层：两头画外的地和天的交界
    { u: 1280, d: 22, w: 150, h: 9, y: -1, opacity: 0.5, speed: 0.003 },         // 树丛前
    { u: 1470, d: 13.6, w: 30, h: 4.6, y: -0.3, opacity: 0.7, speed: 0.005 },    // 巷子尽头的矮瓦房前
    { u: 1470, d: 12.3, w: 14, h: 2.6, y: -0.2, opacity: 0.6, speed: 0.007 },    // 巷子里：石阶和小屋的脚
    { u: -700, d: 7.2, w: 22, h: 3.0, y: -0.2, opacity: 0.6, speed: 0.005 },     // 左边茅屋后面
    { u: -2350, d: 4.3, w: 9, h: 2.0, y: -0.25, opacity: 0.7, speed: 0.006, soft: 0.45 },    // 茅屋左脚前面：石坡、草木的脚化在雾里
  ],
  // 窗前、巷口飘着的几点萤火（只有夜里有）：box 是从她家的墙往外、从窗洞往两边各多远 [左, 右, 低, 高, 离墙最近, 离墙最远]（米）
  fireflies: { count: 18, size: 20, box: [2.6, 3.4, 0.3, 2.6, 0.4, 1.9] },
};

// ---- 相机里的彩蛋（只在相机屏幕里看得见，index.js 的 addLens）----
export const LENS = {
  // 白天田野里的福田纹：整片草甸在取景框里是织出来的。cell：一个菱形多大（米，[横, 纵]）；zoom：取景缩到多小才显出来
  futian: { rect: [FIELD.x0 - 20, FIELD.far - 6, FIELD.x1 + 20, 12], cell: [3.2, 4.2], zoom: 1.12, tease: 0.2 },      // tease：还没缩小时先露出多少（脚边那几行）
  // 夜空里的八角星：放大了才排整齐。zoom：[开始归队, 排整齐]
  stars: { zoom: [1.5, 2.3], minPitch: 0.16 },
};
