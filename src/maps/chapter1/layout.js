// 第一章·老屋的布局数据。纯数据，没有逻辑：想挪一件东西，只改这个文件。写法和序章的 layout.js 一样：
//
//   at: [u, v, pw]   脚落在原图 (u, v)，在原图里宽 pw 像素。远近和大小由地面几何自己算
//   on: '某张卡的 id' 配件：贴在那张卡上（挂在墙上的布、廊上的箱子、靠在柱脚的锄头）。和它同一层，跟着它一起立起来、躺下
//   lift             抬高几米。只有配件（写了 on 的）才用：脚落在地面线上，再抬到它在墙上、廊上的高度
//   pos: [x, z]      原图够不到的地方用世界坐标（米），配 wm（宽，米）
//   flip · opacity · tint · shade · lit · ao · fog · sway · shadow:false · core:true · mistK · dz（往前后挪几米）
//
// 场景原图：剧本/01故事场景素材all/场景1_第一户旧屋_剪纸/03_第一户旧屋_3比2上下扩展.png（1536×1024）。
// 那幅画的机位比序章的略抬头：巷子尽头的消失点（地平线）在 v ≈ 600。离地 1.6 米、横向视野 62° 时，
// 楼梯脚离机位约 15.6 米，房子宽约 9.5 米、门高约 2.4 米、廊比地面高约 2.7 米——比例对得上，所以就按这个反推。
// 对位：窗口调成 3:2，打开 ?map=chapter1&ref=1，叠上原图（说明.md 里有一段控制台代码）。
export const PAINTING = { w: 1536, h: 1024, hfov: 62, eye: 1.6, pitchDown: -3.94 };

// 摆放来自布局编辑器的存档（tools/layout-edits/layout-chapter1.json，2026-11-13），之后按两条规矩整理过：
//
//   1. 场景卡（房子、墙、树、草、缸、凳）都脚踩地：不写 lift。编辑器里用"上下"轴挪过的，换算成落地的位置——
//      房子、巷里那排屋、垂花去掉了上下挪的那一点；矮凳、天桥改成落在它看上去所在的那块地上；院墙后的村屋放大到屋脚落地、屋顶位置不变。
//   2. 配件写 on，贴在它所属的那张卡上：at / lift 仍然是"从参考机位看它在哪"，深度由引擎放到那张卡的面上（world.addStanding）。
//      所以走近、转头时它不会和墙分开；开屏时跟着那张卡一起躺着、一起立起来，不会单独浮在半空。
//
// 以后再摆还是用编辑器：编辑器里的"上下"轴只留给配件用；配件的 on 要保留（它在导出的 style 里）。
export const STANDING = [
  // ---- 远处：院墙后的村屋、巷子里的一排屋、线轴楼和梭形天桥（远，淡，带雾） ----
  { id: 'house_back', tex: 'house_back', at: [120, 643, 397.7], tint: '#ece4f2', fog: 0.12 },                      // 院墙后面只露屋顶：屋脚在墙后落地
  { id: 'lane_row', tex: 'lane_row', at: [925, 679, 660], tint: '#f4eef2' },                                    // 巷子左边的一排屋：接近正面的一张，屋脚是平的，整排贴地
  { id: 'spool_tower', tex: 'spool_tower', at: [1180, 627, 79.3], shadow: false, tint: '#e4dcf0', fog: 0.1 },
  { id: 'bridge', tex: 'bridge', on: 'spool_tower', at: [1245, 628, 155.4], lift: 0.56, shadow: false, tint: '#e4dcf0', fog: 0.1 },       // 梭形天桥：环着线轴楼的腰，贴在楼上（和楼同一层，不会单独浮在天上）
  // ---- 房后、透过吊脚看过去的树和芭蕉 ----
  { id: 'tree_c_1', tex: 'tree_c', at: [200, 652, 259.2], opacity: 0.9, sway: 0.006, tint: '#f4f6d8', ao: 1, shadowK: 0.55 },
  { id: 'tree_r_2', tex: 'tree_r', at: [1130, 664, 94.5], flip: true, opacity: 0.85, sway: 0.008, tint: '#eaf2e0', ao: 1, shadowK: 0.55 },
  { id: 'banana_3', tex: 'banana', at: [422, 670, 139.7], opacity: 0.7, sway: 0.012, tint: '#f6f2d4', ao: 1, shadowK: 0.55 },
  { id: 'banana_4', tex: 'banana', at: [754, 680, 129.6], opacity: 0.9, sway: 0.012, tint: '#ffffff', ao: 1, shadowK: 0.55 },
  { id: 'banana_5', tex: 'banana', at: [1026, 686, 122.7], flip: true, sway: 0.012, tint: '#f4f6d8', ao: 1, shadowK: 0.55 },
  { id: 'banana_6', tex: 'banana', at: [918, 682, 140.2], flip: true, sway: 0.012, tint: '#eaf2e0', ao: 1, shadowK: 0.55 },
  // ---- 院子左边：院墙、竹棚和棚下的竹材 ----
  { id: 'yard_wall', tex: 'yard_wall', at: [140, 660, 301.8], ao: 0.9 },
  { id: 'lean_to', tex: 'lean_to', at: [34, 758, 537.1], ao: 0.85, shade: 0.04 },
  // ---- 老屋：房子落地；廊上、门里、柱脚的东西都贴在房子上（木箱是这一章的故事；锄头是线头；扶手上的旧布保持原来的粉色） ----
  { id: 'house_old', tex: 'house_old', at: [581, 754, 960.5], ao: 0.9, shade: 0.03, shadowK: 0.7 },    // 柱脚对齐版：柱脚线比整张图的底边（楼梯脚）高，引擎按 manifest 的 foot 自动下沉，让柱脚落地
  { id: 'leaf_canopy', tex: 'leaf_canopy', on: 'house_old', at: [497, 755, 468.7], lift: 1.73, shadow: false, sway: 0.004 },
  { id: 'tray', tex: 'tray', on: 'house_old', at: [606, 755, 51.3], lift: 3.89, shadow: false },
  { id: 'broom', tex: 'broom', on: 'house_old', at: [693, 755, 44.6], shadow: false },
  { id: 'chest', tex: 'chest', on: 'house_old', at: [769, 759, 111.5], lift: 2.84, shadow: false, lit: 0.25 },
  { id: 'hoe', tex: 'hoe', on: 'house_old', at: [644, 755, 73.3], flip: true, shadow: false },
  { id: 'cloth_pink', tex: 'cloth_pink', on: 'house_old', at: [610, 755, 132.9], lift: 2.47, shadow: false, sway: 0.006 },         // 搭在扶手上的旧布（content.js 的 CLOTH.regainColor 打开时，一开始换成落灰的那张，拍完再亮回这个颜色）
  { id: 'bamboo_house', tex: 'bamboo_house', on: 'house_old', at: [1042, 756, 84.6], flip: true, shadow: false },     // 楼梯右边柱脚的藤筐
  { id: 'bamboo_shed', tex: 'bamboo_shed', on: 'house_old', at: [388, 761, 145.6], shadow: false },                   // 吊脚底下的竹材架
  { id: 'stool', tex: 'stool', at: [664, 822, 87.7], shadowK: 0.7 },                                                             // 矮凳在院子里，楼梯前
  // ---- 右边的巷子 ----
  { id: 'lane_house', tex: 'lane_house', at: [1460, 718, 460], lift: -0.13, ao: 0.9 },
  { id: 'cloth_blue', tex: 'cloth_blue', on: 'lane_house', at: [1320, 848, 45], lift: 1.0, shadow: false, sway: 0.006 },      // 挂在巷屋墙上
  // 垂花（路灯）：只留这三枝，都是在编辑器里摆定的
  { id: 'droop_flower', tex: 'droop_flower', at: [1460, 719, 271.2], anchor: 0.97, shadow: false, sway: 0.004, mistK: 0.4 },        // 编辑器里挪到右边近处（路灯的起点）
  { id: 'droop_flower_5', tex: 'droop_flower', at: [1279, 694, 168.8], anchor: 0.97, opacity: 0.8, shadow: false, sway: 0.004, mistK: 0.4 },
  { id: 'droop_flower_e1', tex: 'droop_flower', at: [1259, 683, 124.5], anchor: 0.97, flip: true, opacity: 0.6, shadow: false, sway: 0.004, mistK: 0.4 },
  { id: 'wall_grass_7', tex: 'wall_grass', at: [1120, 668, 93.2], sway: 0.01, tint: '#f6f2d4', shadow: false },
  { id: 'mixed_bank_8', tex: 'mixed_bank', at: [1420, 700, 149.6], sway: 0.012, tint: '#ffffff', shadow: false },
  { id: 'wall_grass_9', tex: 'wall_grass', at: [1530, 737, 93.1], flip: true, sway: 0.01, tint: '#f4f6d8', shadow: false },
  { id: 'grass_low_10', tex: 'grass_low', at: [1330, 690, 89.8], sway: 0.016, tint: '#eaf2e0', shadow: false },
  // ---- 院子前景：水缸、墙根的草、院子左边的树 ----
  { id: 'jar', tex: 'jar', at: [243, 772, 122.3], core: true, lit: 0.3, shadowK: 0.8 },
  { id: 'wall_grass_11', tex: 'wall_grass', at: [37, 760, 69.1], sway: 0.01, tint: '#f6f2d4', shadow: false },
  { id: 'taro_12', tex: 'taro', at: [299, 781, 113], flip: true, sway: 0.012, tint: '#ffffff', shadow: false },
  { id: 'fern_13', tex: 'fern', at: [1466, 728, 103.2], sway: 0.014, tint: '#f4f6d8', shadow: false },
  { id: 'grass_low_14', tex: 'grass_low', at: [1040, 700, 74.8], sway: 0.016, tint: '#eaf2e0', shadow: false },
  { id: 'yard_tree', tex: 'yard_tree', at: [-396, 873, 1684], anchor: 0.26, sway: 0.004, mistK: 0, shadowK: 0.5 },   // 院子左边的一整棵树：树干站在画面左外的地上（往左转头看得到），枝叶从左上探进来
  // ---- 到这里时最近的两丛叶子，压住画面两个下角 ----
  { id: 'leaves_l', tex: 'leaves_l', at: [110, 1060, 330], shadow: false, sway: 0.01, shade: 0.1, mistK: 0 },
  { id: 'leaves_r', tex: 'leaves_r', at: [1420, 1050, 330], shadow: false, sway: 0.01, shade: 0.1, mistK: 0 },
  // ---- 在布局编辑器里新加的（2026-11-13）----
  { id: 'house_l_e1', tex: 'house_l', at: [754, 671, 270.1] },
  { id: 'taro_e2', tex: 'taro', on: 'lane_house', at: [1305, 904, 43.6], lift: 1.11, shadow: false },                 // 巷屋墙根的草（贴着墙）
  { id: 'taro_e3', tex: 'taro', at: [477, 761, 72.5] },
  { id: 'fern_e4', tex: 'fern', on: 'house_old', at: [526, 795, 58.2], shadow: false },                   // 房子柱脚的草
  { id: 'bucket_l_e6', tex: 'bucket_l', at: [349, 772, 51.5] },
  { id: 'fern_e7', tex: 'fern', at: [1490, 736, 109.7], sway: 0.014, tint: '#f4f6d8', shadow: false },
  { id: 'fern_e8', tex: 'fern', on: 'lane_house', at: [1331, 776, 77.3], lift: 0.69, sway: 0.014, tint: '#f4f6d8', shadow: false },
  { id: 'leaves_l_e9', tex: 'leaves_l', on: 'lane_house', at: [1259, 731, 54.4], lift: 0.48, shadow: false, sway: 0.01, shade: 0.1, mistK: 0 },
  { id: 'taro_e12', tex: 'taro', at: [1094, 686, 32.9], flip: true, sway: 0.012, tint: '#ffffff', shadow: false },
  { id: 'tree_c_e2', tex: 'tree_c', at: [1684, 695, 308.3] },
  { id: 'tree_c_e1', tex: 'tree_c', at: [1303, 678, 102.5] },        // 编辑器里下沉了 2.59 米；换算成脚踩地的等价位置，看上去一样
  // ---- 把两边补满（视角和走动范围收紧以后，画面边上也要有东西，不露光秃秃的空地）----
  // 右边：院子右侧的香蕉和草，再往右接一间巷屋、一棵树
  { id: 'lane_house_b', tex: 'lane_house_lv', pos: [15.8, -17.2], wm: 6.4, flip: true, ao: 0.9 },
  { id: 'banana_r1', tex: 'banana', pos: [7.2, -11.5], wm: 2.7, sway: 0.012, ao: 1, shadowK: 0.55 },
  { id: 'banana_r2', tex: 'banana', pos: [8.6, -9.2], wm: 2.4, flip: true, sway: 0.012, ao: 1, shadowK: 0.55 },
  { id: 'banana_r3', tex: 'banana', pos: [11.8, -13.5], wm: 2.9, sway: 0.012, ao: 1, shadowK: 0.55 },
  { id: 'tree_r_b', tex: 'tree_r', pos: [13.5, -9.5], wm: 4.2, flip: true, sway: 0.008, ao: 1, shadowK: 0.55 },
  { id: 'fern_r1', tex: 'fern', pos: [6.1, -8.4], wm: 1.2, sway: 0.014, shadow: false },
  { id: 'fern_r2', tex: 'fern', pos: [9.8, -11.2], wm: 1.4, flip: true, sway: 0.014, shadow: false },
  { id: 'grass_r1', tex: 'grass_low', pos: [7.9, -7.0], wm: 1.6, sway: 0.016, shadow: false },
  { id: 'grass_r2', tex: 'grass_low', pos: [11.0, -8.0], wm: 1.8, sway: 0.016, shadow: false },
  { id: 'mixed_r', tex: 'mixed_bank', pos: [12.6, -6.2], wm: 2.6, sway: 0.012, shadow: false },
  // 左边：树的后面再接一间屋、一排芭蕉
  { id: 'house_l_b', tex: 'house_l', pos: [-12.5, -12.5], wm: 6.1 },
  { id: 'tree_c_b', tex: 'tree_c', pos: [-15.5, -8.5], wm: 6.5, sway: 0.006, ao: 1, shadowK: 0.55 },
  { id: 'banana_l1', tex: 'banana', pos: [-9.0, -9.8], wm: 2.6, sway: 0.012, ao: 1, shadowK: 0.55 },
  { id: 'banana_l2', tex: 'banana', pos: [-10.6, -7.6], wm: 2.3, flip: true, sway: 0.012, ao: 1, shadowK: 0.55 },
  { id: 'banana_l3', tex: 'banana', pos: [-13.0, -10.5], wm: 2.8, sway: 0.012, ao: 1, shadowK: 0.55 },
  { id: 'fern_l1', tex: 'fern', pos: [-8.0, -6.4], wm: 1.3, flip: true, sway: 0.014, shadow: false },
  { id: 'taro_l1', tex: 'taro', pos: [-7.0, -4.4], wm: 1.1, sway: 0.012, shadow: false },
  { id: 'grass_l1', tex: 'grass_low', pos: [-9.5, -5.6], wm: 1.8, sway: 0.016, shadow: false },
  { id: 'bucket_l2', tex: 'bucket_l', pos: [-6.2, -9.0], wm: 0.48 },
  // 近处的地面：几丛草，地不光秃（站位和木箱的视线上不放）
  { id: 'taro_n1', tex: 'taro', pos: [-2.6, -3.6], wm: 0.9, sway: 0.012, shadow: false },
  { id: 'fern_n1', tex: 'fern', pos: [2.8, -4.4], wm: 1.0, sway: 0.014, shadow: false },
  { id: 'grass_n1', tex: 'grass_low', pos: [3.8, -6.6], wm: 1.5, sway: 0.016, shadow: false },
  { id: 'grass_n2', tex: 'grass_low', pos: [-3.0, -7.4], wm: 1.4, flip: true, sway: 0.016, shadow: false },
  { id: 'grass_n3', tex: 'grass_low', pos: [5.6, -3.4], wm: 1.5, sway: 0.016, shadow: false },
  { id: 'fern_n3', tex: 'fern', pos: [6.8, -5.4], wm: 1.1, flip: true, sway: 0.014, shadow: false },
  { id: 'taro_n2', tex: 'taro', pos: [-5.2, -2.6], wm: 1.0, flip: true, sway: 0.012, shadow: false },
  { id: 'grass_n4', tex: 'grass_low', pos: [-4.6, -5.6], wm: 1.5, sway: 0.016, shadow: false },
  { id: 'fern_n2', tex: 'fern', pos: [-1.9, -9.8], wm: 1.1, flip: true, sway: 0.014, shadow: false },
];

// ---- 摊在地上的出图 ----
// 院子和巷子是一张（yard_paving，第一章自己的图）；四周补的石板借序章的 paving
export const PATCHES = [
  // 整个村子底下的一大张石板（院子那张图的远端有不规则的边，边外没有地，远处的房子会飘起来）。镜像重复，比其余的地都低一层
  { id: 'stone_base', tex: 'floor_stone', floor: [-150, -150, 150, 14], repeat: [60, 60], order: 10.5 },
  { id: 'yard', tex: 'yard_paving', rect: [-150, 602, 1700, 1100] },
  { id: 'fill_l', tex: 'paving', rect: [-60, 606, -1500, 1120] },
  { id: 'fill_r', tex: 'paving', rect: [1600, 606, 3000, 1120] },
  { id: 'fill_n', tex: 'paving', rect: [-500, 1000, 2000, 2200] },
  // 镜头身后（原图够不到）
  { id: 'floor_a', tex: 'paving', floor: [-16, -2, 0, 9] },
  { id: 'floor_b', tex: 'paving', floor: [16, -2, 0, 9] },
];

// ---- 天：第一章自己的蓝天纸云（原图的天）。绕一圈镜像重复 6 次，每一份约 60°，和原图的视野差不多，云不会被拉宽 ----
export const SKY = { tex: 'sky_blue', repeat: 6 };

// ---- 远山：喀斯特山一排排接起来（左右翻着接，没有端头），山脚浸在贴地的雾里 ----
export const HILLS = [
  { z: -110, y: -2.5, w: 130, x0: 0, count: 7, fogMax: 0.45 },
  { z: -170, y: -4, w: 190, x0: 60, count: 7, fogMax: 0.7 },
];

// ---- 空气、光 ----
export const ATMOS = {
  fogCol: '#e9ece3',                             // 和序章同一个早晨
  mist: [2, -20, 38, 90],                        // 雾推得远：远看时房子脚下和身后都还是地，不会像立在云边、浮在天上
  lowFog: [50, 170, 0.45],                       // 贴地的雾又淡又远：地面一直铺到山脚
  bands: [
    { z: -45, y: -0.5, w: 220, h: 6, opacity: 0.35, speed: 0.005 },
    { z: -80, y: -1, w: 400, h: 14, opacity: 0.7, speed: 0.003 },
    { z: -130, y: -1, w: 640, h: 26, opacity: 0.8, speed: 0.002 },
  ],
  rays: [
    { x: 0.8, y: 2.9, z: -13.6, w: 2.6, h: 3.2, opacity: 0.32 },     // 门里那一束：从屋顶的缝斜照下来，落在箱子上
    { x: -4, z: -14, w: 16, h: 12, opacity: 0.22 },                   // 院子上空的斜光
  ],
  motes: { count: 70, box: [-1.4, 2.7, -14.0, 2.2, 5.2, -13.0], size: 30 },   // 门里光里的灰
};

// ---- 站位 ----
export const STATIONS = [
  { id: 'arrive', pos: [0, 1.6, 0], yaw: 0, pitch: 0.03 },             // 拐进来：原图的机位，房子和巷子都在眼前
  { id: 'yard', pos: [0.5, 1.6, -6.2], yaw: 0.0, pitch: 0.12 },       // 院子当中，正对着门：抬头就是门里的箱子
  { id: 'stairs', pos: [0.6, 1.6, -9.6], yaw: 0.03, pitch: 0.28 },     // 楼梯脚下：门里的箱子就在头顶
];
// 从序章拐过来时站在这里（features/turn-corner.js）
export const ENTRY = STATIONS[0];

// 视角范围（比序章多抬一点头：门在二楼）
export const LOOK = { yaw: 0.3, up: 0.5 };      // 左右各约 17°：只看到设计过的这一块，再往两边是没摆东西的空地

// ---- 能走的地方 ----
// bounds：[x0, z0, x1, z1]（世界坐标，米）；blocks：原图上的矩形 [左u, 上v, 右u, 下v]
export const WALK = {
  bounds: [-3, 2, 3.6, -10.6],                    // 不上楼：走到楼梯脚下为止（房子在 z ≈ -13.5）
  // 向右能走多远跟着远近变：离得远（z 大）视野里会露出右边横着排的巷屋，只让往右一点；走近了（z 小）再多让一些
  right: [[2, 1.0], [-3, 1.8], [-10.6, 3.6]],
  blocks: [
    [182, 735, 305, 795],                          // 水缸
  ],
};

// ---- 小狗：从巷口跑进院子，停在楼梯旁边的地面上等你（不上楼）----
// run 是原图像素（地面上的点）；停的位置跟着房子走（见 index.js），这里只写相对房子中线的米数
export const DOG = {
  run: [[1180, 1010], [1060, 860], [960, 800]],                       // 从你右前方跑进院子
  waitAt: 2.0,                                                        // 停在楼梯旁边：房子中线往右几米（楼梯脚在 2.9 米）
  yardZ: 0.8,                                                         // 比房子那一层往前几米（站在院子的地上，不被吊脚柱挡住）
};
