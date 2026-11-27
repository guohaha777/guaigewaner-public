// 序章·村口的布局数据。纯数据，没有逻辑：想挪一棵树、加一件东西，只改这个文件。
//
// 场景原图（00_序章村口_3比2宽幅.png）的参考相机：横向视野 62°、离地 1.6 米、低头 5°（地平线在 v = 400）。见 world/painting.js
export const PAINTING = { w: 1536, h: 1024, hfov: 62, eye: 1.6, pitchDown: 5 };
//
// 坐标是"场景原图"（1536×1024）上的像素，见 world/painting.js：
//   at: [u, v, pw]   脚落在原图 (u, v)，在原图里宽 pw 像素。远近和大小由地面几何自己算。
//   anchor           接地点在图上的横向位置，默认 0.5（底边中点）
//   flip             左右翻
//   lift             上下轴（米，正=抬高，负=沉下去）：只在屏幕上升降，离你多远、大小、前后遮挡都不变
//   opacity          整张卡的透明度 0–1（默认 1，影子跟着淡）：拿来拉开前后层次
// 明暗参数：tint 色调 · shade 背光 · lit 受光 · ao 贴地压暗 · fog 额外的空气 · sway 草木梢头摆幅
//   shadow:false 不投影 · core:true 纸的厚度 · sink 脚埋进地里多少（米）
// 数组顺序不影响前后遮挡（按离相机的远近自动排）。

// ---- 立着的卡 ----
// 建筑和名石：at: [u, v, pw] 按原图的位置和宽。
// 植物：按真实大小摆——tex、(u, v) 是这一丛的落脚点，wm 是宽（米），dx / dz 是在落脚点上再挪几米。
// 真实的比例：芭蕉 3–4 米高，树 6–9 米，芋叶一丛 1.5 米，蕨草 0.8 米，低草只到脚踝。
let seq = 0;
const SWAY = { banana: 0.012, tree_c: 0.006, tree_r: 0.008, tree_fl: 0.006, taro: 0.012, fern: 0.014, wide_leaf: 0.012, reeds: 0.016, grass_low: 0.016, mixed_bank: 0.012, leaf_fg: 0.01 };
const TALL = new Set(['banana', 'tree_c', 'tree_r']);                  // 高的才投影、才有厚的纸芯
const TINTS = ['#ffffff', '#f4f6d8', '#eaf2e0', '#f6f2d4'];             // 同一件素材反复用，色调略有差别，不会像复制的
const plant = (tex, u, v, wm, o = {}) => {
  const n = ++seq;
  return { id: `${tex}_${n}`, tex, at: [u, v], wm, sway: SWAY[tex], tint: TINTS[n % TINTS.length], ...(TALL.has(tex) ? { ao: 1, shadowK: 0.6 } : { shadow: false }), ...o };
};
// 一丛：items 是 [tex, dx, dz, wm, 额外参数]
const clump = (u, v, items) => items.map(([tex, dx, dz, wm, o]) => plant(tex, u, v, wm, { dx, dz, ...o }));

const STANDING_ALL = [
  // ---- 建筑：六栋各不相同，近处清楚、远处淡而小 ----
  { id: 'house_l', tex: 'house_l', at: [300, 652, 660], ao: 0.8, shade: 0.06, shadowK: 0.75 },                       // 左前两层木楼
  { id: 'house_r', tex: 'house_r', at: [1180, 556, 335], lit: 0.5 },                                               // 后池对岸，梯子落在岸上
  { id: 'house_c1', tex: 'house_c1', at: [520, 524, 150], flip: true, tint: '#ece4f2', fog: 0.1 },                 // 左中，树后
  { id: 'house_far', tex: 'house_far', at: [905, 500, 150], tint: '#e6e0f0', fog: 0.12, opacity: 0.75 },                          // 中远，敞开的谷仓（轮廓和前面几栋不同）
  { id: 'house_c2', tex: 'house_c2', at: [1432, 508, 140], flip: true, tint: '#ece4f2', fog: 0.12 },               // 右远
  { id: 'spool', tex: 'spool', at: [1000, 440, 52], shadow: false, tint: '#e4dcf0' },                              // 线轴塔：没有线牵出来
  // ---- 名石、晾架（新的正面晾架，立在左木楼前的院子里）----
  { id: 'rack', tex: 'rack', at: [364, 665], wm: 4.2 },
  { id: 'stone', tex: 'stone', at: [668, 758, 255], core: true, lit: 0.7 },
  // 左上探进画面的那棵树
  { id: 'tree_fl', tex: 'tree_fl', at: [-150, 748, 640], anchor: 0.04, sway: 0.006, ao: 0.9, shadowK: 0.7 },

  // ---- 院子和脚下：低的东西少、小、成簇，中间留出路。尺寸统一：芋叶 1.1 米、蕨草 0.6 米、宽叶 1.0 米、混生 1.6 米 ----
  plant('fern', 522, 763, 0.55),                                                                       // 名石左脚边只留一小丛蕨草
  plant('fern', 595, 778, 0.55), plant('taro', 766, 766, 0.8, { flip: true }),                          // 石头脚下再贴近一点，右脚边一株
  ...clump(668, 758, [['taro', -0.55, -0.9, 1.06], ['fern', 0.7, -0.7, 0.8]]),                         // 左边的大芋叶挪到石头后面，只从左沿露出叶尖；右边后面一丛蕨草
  ...clump(342, 681, [['fern', 0, 0, 0.6, { flip: true }]]),                                           // 左木楼脚边
  plant('wide_leaf', 548, 664, 1.0),                                                                    // 门口右侧
  // 名石背后、通向村里的路旁
  plant('taro', 612, 642, 1.0),
  // 两池之间的右岸（脚都踩在岸上，不进水）
  ...clump(1410, 706, [['banana', 0, 0, 2.2, { at: [1393, 531], lift: -0.4, opacity: 0.6 }], ['mixed_bank', -1.3, 0.5, 1.8], ['fern', 1.2, 0.3, 0.9]]),
  plant('reeds', 1306, 718, 1.6),
  // 右边铺石的院子

  // ---- 芭蕉和房子：芭蕉长在房子后面（dz 为负），贴着柱脚、被房子盖住一点 ----
  ...clump(1180, 556, [['banana', -0.95, -1.0, 1.74], ['banana', 0, 0, 1.99, { at: [1262, 545], opacity: 0.95 }], ['tree_c', 3.4, -4, 7]]),   // 右木楼：左右各一株
  ...clump(520, 524, [['banana', 0.5, -1.0, 2.4], ['tree_c', -3, -3, 7]]),                                    // 左中的屋子
  ...clump(905, 500, [['banana', 0.6, -1.0, 1.39, { opacity: 0.65 }], ['tree_c', -3.6, -1, 3.15]]),                                  // 中远的谷仓
  ...clump(1432, 508, [['banana', 0, 0, 1.44, { at: [1382, 502], opacity: 0.7 }]]),                                                          // 右远的屋子
  plant('tree_c', 1190, 452, 7),
  // 最近处虚焦的叶子，压住画面两个下角
  { id: 'leaf_l', tex: 'leaf_fg', at: [100, 1046, 250], sway: 0.01, shade: 0.12, shadow: false, ao: 1, mistK: 0 },
  { id: 'leaf_r', tex: 'leaf_fg', at: [1480, 1052, 220], flip: true, sway: 0.01, shade: 0.12, shadow: false, ao: 1, mistK: 0 },

  // ---- 画外两侧：只留几棵大小不一的树，越往外越化进雾里 ----
  plant('tree_r', -420, 612, 5.5, { flip: true }), plant('tree_c', -980, 566, 9), plant('tree_r', -1500, 548, 6),
  plant('tree_c', 1760, 604, 8, { flip: true }), plant('banana', 1900, 668, 2.8, { flip: true }), plant('tree_c', 2400, 548, 9),

  // ---- 房子底下和门口的生活痕迹 ----
  { id: 'logs', tex: 'logs', at: [121, 655], wm: 0.44, sink: 0.01, shadowK: 0.6 },
  { id: 'basket', tex: 'basket', at: [269, 692], wm: 0.41, sink: 0.01, shadowK: 0.6 },
  { id: 'bench', tex: 'bench', at: [38, 759], wm: 0.67, sink: 0.01, shadowK: 0.6 },
  { id: 'sandals', tex: 'sandals', at: [508, 676, 56], sink: 0.005, shadow: false },
  // 泉边石阶上的桶和斗笠
  { id: 'bucket_l', tex: 'bucket_l', at: [892, 656, 44], core: true, sink: 0.01, shadowK: 0.7 },
  { id: 'bucket_s', tex: 'bucket_s', at: [932, 690, 38], core: true, sink: 0.01, shadowK: 0.7 },
  { id: 'hat', tex: 'hat', at: [852, 654, 80], core: true, sink: 0.01, shadowK: 0.7 },
  // ---- 布局编辑器里新加的（2026-11-12）：中远处补的树、晾架和屋子 ----
  { id: 'tree_c_e1', tex: 'tree_c', at: [766, 489], wm: 2.62, opacity: 0.65, sway: 0.006, tint: '#f6f2d4', ao: 1, shadowK: 0.6 },
  { id: 'rack_e2', tex: 'rack', at: [633, 505], wm: 4.2, lift: -0.03, tint: '#e6e0f0', fog: 0.25 },       // 后方的晒布架：远，带点雾气
  { id: 'rack_e3', tex: 'rack', at: [720, 500], wm: 4.2, lift: -0.03, tint: '#e6e0f0', fog: 0.25 },
  { id: 'rack_e6', tex: 'rack', at: [914, 490], wm: 4.2, lift: -0.03, tint: '#e6e0f0', fog: 0.25 },
  { id: 'house_c2_e4', tex: 'house_c2', at: [798, 482], wm: 2.09, tint: '#ece4f2', fog: 0.12 },                    // 远处屋子：和后排木楼一样的远处色调
  // 左木楼脚边补的两丛
  { id: 'wide_leaf_e1', tex: 'wide_leaf', at: [27, 655], wm: 0.6, flip: true, sway: 0.012, shadow: false },
  { id: 'fern_e2', tex: 'fern', at: [35, 673], wm: 0.42, sway: 0.014, shadow: false },
  { id: 'tree_r_e5', tex: 'tree_r', at: [1491, 520], wm: 2.62, sway: 0.008, tint: '#eaf2e0', ao: 1, shadowK: 0.6 },
  // 右岸后面补的几丛芋叶
  { id: 'taro_e1', tex: 'taro', at: [1336, 548], wm: 0.8, flip: true, opacity: 0.8, sway: 0.012, tint: '#f6f2d4', shadow: false },
  { id: 'taro_e2', tex: 'taro', at: [1381, 517], wm: 0.8, flip: true, opacity: 0.8, sway: 0.012, tint: '#f6f2d4', shadow: false },
  { id: 'taro_e3', tex: 'taro', at: [1483, 542], wm: 0.8, flip: true, opacity: 0.8, sway: 0.012, tint: '#f6f2d4', shadow: false },
  { id: 'taro_e4', tex: 'taro', at: [1329, 559], wm: 0.61, flip: true, opacity: 0.8, sway: 0.012, tint: '#f6f2d4', shadow: false },
];

// 布局编辑器里删掉的（不从上面拿掉，免得 plant() 的编号错位）
const REMOVED = new Set(['banana_9']);
export const STANDING = STANDING_ALL.filter((s) => !REMOVED.has(s.id));

// ---- 摊在地上的出图（按原图的透视贴到地面上） ----
// rect: [左u, 上v, 右u, 下v]；u0 > u1 表示左右翻
export const PATCHES = [
  { id: 'paving_a', tex: 'paving', rect: [-260, 596, 1010, 1070] },
  { id: 'paving_b', tex: 'paving', rect: [1940, 880, 760, 1130] },
  { id: 'paving_c', tex: 'paving', rect: [1250, 536, 1880, 1010] },
  { id: 'paving_d', tex: 'paving', rect: [160, 596, -1180, 1070] },
  { id: 'paving_e', tex: 'paving', rect: [-1100, 560, -2400, 1100] },
  { id: 'paving_i', tex: 'paving', rect: [1800, 540, 3000, 1100] },
  { id: 'paving_m', tex: 'paving', rect: [1040, 492, 360, 650] },       // 名石背后通进村里的那一段
  // 脚下一直铺到镜头跟前（走近时不露底）
  { id: 'paving_f', tex: 'paving', rect: [-600, 900, 760, 1760] },
  { id: 'paving_g', tex: 'paving', rect: [1500, 940, 120, 1760] },
  { id: 'paving_h', tex: 'paving', rect: [640, 880, 2000, 1760] },
  // 镜头身后和脚下（原图够不到的地方），用世界坐标铺 [x0, z0, x1, z1]
  { id: 'floor_a', tex: 'paving', floor: [-16, -2.2, -3.5, 6] },
  { id: 'floor_b', tex: 'paving', floor: [9, -2.2, -3.5, 6] },
  { id: 'floor_c', tex: 'paving', floor: [9, -2.2, 22, 6] },
  { id: 'floor_d', tex: 'paving', floor: [-16, 12, -3.5, 5] },
  { id: 'floor_e', tex: 'paving', floor: [9, 12, -3.5, 5] },
  { id: 'floor_f', tex: 'paving', floor: [9, 12, 22, 5] },
  // 后池：先垫一圈石岸（用池子的轮廓涂平色，比水面大一圈），再放水
  { id: 'pool_back_bank', tex: 'pool_back', rect: [842, 570, 1500, 720], flat: '#a5948d', order: 11.2 },
  { id: 'pool_back', tex: 'pool_back', rect: [866, 578, 1476, 704], water: true, sparkle: 0.8, order: 11.3 },
  { id: 'pool_front', tex: 'pool_front', rect: [610, 726, 1320, 936], water: true, order: 11.4 },
  { id: 'steps', tex: 'steps', rect: [585, 640, 1332, 950], order: 11.7 },
];

// ---- 氛围（见 render/atmosphere.js） ----
export const ATMOS = {
  fogCol: '#e9ece3',
  mist: [0.5, -14, 6.5, 17],                   // 主场景以外（左右两侧）慢慢化进雾里：6.5 米内清楚，17 米外全是雾
  bands: [                                     // 隔在村子和远山之间的几层雾
    { z: -30, y: -0.4, w: 170, h: 4.5, opacity: 0.32, speed: 0.006 },
    { z: -58, y: -0.6, w: 300, h: 10, opacity: 0.6, speed: 0.004 },
    { z: -84, y: -1, w: 460, h: 19, opacity: 0.85, speed: 0.003 },
    { z: -122, y: -1, w: 640, h: 28, opacity: 0.8, speed: 0.002 },
  ],
  rays: [                                      // 太阳在村子左后方，光斜着落到名石和泉水上
    { x: -2.5, z: -9.6, w: 18, h: 11.5, opacity: 0.38 },
    { x: 1.2, z: -3.9, w: 9.5, h: 6.5, opacity: 0.22 },
  ],
  motes: { count: 60, box: [-5, 0.3, -12, 6, 2.7, -2.5], size: 40 },
};

// ---- 能走的地方（见 world/walkmap.js） ----
// bounds：[x0, z0, x1, z1]（世界坐标，米）；blocks：原图上的矩形 [左u, 上v, 右u, 下v]，落到地上就是不能进的地方
export const WALK = {
  bounds: [-9, 4.5, 10.5, -11],
  blocks: [
    [610, 715, 1335, 950],     // 前池 + 石阶
    [845, 545, 1505, 705],     // 后池
    [622, 735, 712, 770],      // 名石
    [-60, 600, 440, 656],      // 左木楼
    [-90, 700, 700, 716],      // 晾架（可以绕过去）
  ],
};

export const STATIONS = [
  { id: 'gate', pos: [0, 1.6, 0.4], yaw: 0, pitch: -0.1 },          // 村口：远远看见名石和泉
  { id: 'spring', pos: [0.5, 1.6, -2.4], yaw: -0.12, pitch: -0.18 },  // 泉边
  { id: 'turn', pos: [-0.2, 1.6, -3.0], yaw: 0.4, pitch: -0.08 },    // 拐个弯：第一户人家门口
];

// 小狗泉边喝水的地方、第一户人家的门口、右边木楼的门（都用原图像素）
export const SPOTS = {
  drink: [900, 765],        // 池沿的石阶上，给小狗的前后脚留出余量
  sip: [968, 791],          // 它嘴够到的水面：涟漪的中心（面朝右，头伸出去一点）
  door: [528, 724],
  runFrom: [-330, 1010],
  // 右木楼的门框：占那张图宽、高的比例
  houseRDoor: { fx: 0.585, fy: 0.5 },
};

// 三位阿姐（原图像素）：从名石背后通进村里的那条路走来，顺着泉边的石阶走下去，在石阶底下的池边取水。
//   a 红姐：蹲在石阶底下，脸朝右，桶探进泉里；b 乙：站在石阶上她的左后方；c 丙（胖婶）：站在她右边。乙和丙面对面。乙的朝向按用户看画面的结果定（face.b），不要凭素材 JSON 里的 facing 推。
//   三个人尽量脸对着脸。纸卡可以镜像，所以朝向都是左右翻出来的，每个人单独调（face / walk）。
//   route 是入画的路线（从远处的路到石阶顶），最后一段各走向自己的位置。离开时原路倒着走。
//   走来时呈三角形：红姐在前，乙、丙在她身后左右分开（lane 是各人沿路往左右偏多少米），不排成一列。
export const SISTERS = {
  route: [[838, 506], [818, 550], [815, 600], [838, 650], [872, 690]],
  spot: { a: [930, 781], b: [872, 730], c: [1000, 748] },
  face: { a: -1, b: -1, c: 1 },    // 乙、丙站姿原图朝左。落位后乙朝右、丙朝左，相向说笑
  walk: { a: 1, b: -1, c: 1 },      // 走来时的朝向（站姿、走路素材都是朝右为本来的朝向）
  bucket: [1040, 790],               // 桶入水的地方：涟漪的中心
  lane: { a: -0.3, b: -1.0, c: 0.3 },   // 整体靠左一点：路右边是后池，偏右超过 0.4 米就走到水上了（丙原来 +0.8 会踩水）  // 走路时各人偏离路中线的距离（米，正 = 右）
  gap: [0, 0.9, 0.9],               // 红姐先走，乙、丙晚一点点一起跟上：前一后二，三角形
};

// 小狗和脚印走的路（原图像素）
export const PATHS = {
  dogIn: [[640, 515], [705, 585], [745, 640], [790, 690], [850, 735]],  // 从远处的路跑来，穿过名石后面，从石阶走下去，到泉边（接 SPOTS.drink）；全程在石头路上，不过水
  paws1: [[600, 1010], [690, 905], [585, 853], [520, 793]],             // 引路的脚印沿左岸走
  around: [[960, 742], [1060, 722], [1180, 712], [1290, 716], [1380, 735], [1470, 800], [1450, 885], [1260, 975]],   // 喝完水，从石阶经右岸绕到池前
  frontBank: [[380, 928], [1690, 928]],                                 // 池前干地两端，左右岸之间从这条线绕行
  doorApproach: [500, 783],                                            // 沿左岸到这里减速，最后几步走到门口
};

// 序章的出口（maps/prologue/exit.js）：小狗从第一户人家门口沿着晾架走，钻到布后面；玩家跟上，穿过布到第一章。原图像素
export const EXIT = {
  dog: [[393, 701], [378, 685], [358, 644], [179, 643]],      // 门口 → 晾架前 → 钻到布后面（布和木楼之间，前后层次夹在两张卡中间）→ 往左走远
  through: [378, 685],                                         // 玩家穿过布的地方（布前面一点）
  turn: 0.55,                                                  // 走到布跟前再往左转多少（弧度）：拐个弯儿
};
