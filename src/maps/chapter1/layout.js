// 第一章·老屋的布局数据。只放数据：想挪一件东西，只改这个文件。
//
// 这一章按"平面图"摆，不再从总图的像素反推远近（11-20 重搭：建筑都是正面立面，按斜透视的旧总图反推会把院墙算到 34 米外）：
//
//   pos: [x, z]      脚落在哪（米）。x 向右为正；z 向远处为负；开场的机位在原点
//   wm               宽（米）。高按图的比例来
//   on: '卡的 id'     配件：贴在那张卡的面上（挂在栏杆上的布、靠在门柱上的锄头），跟着它一起立起来、躺下
//   behind           和 on 一起写：在那张卡后面几米（门洞后面的屋内：后墙、杂物、箱子）。透过门洞才看得见，走动时和门框前后错开
//   lift             抬高几米。只有配件用（廊上、屋里的东西）；场景卡都脚踩地，不写 lift
//   flip · tint · shade · fog · sway · shadow:false · shadowK · core · mistK · anchor · crop · h（见 render/card.js、world/world.js）
//
// 构图参考（只当气氛，不对像素）：剧本/01故事场景素材all/场景1_第一户旧屋_剪纸/补图/31_总图_竖幅_现在的老屋_v2_六级台阶.png
// 对位时可以叠上它看：assets/ref/chapter1.jpg（竖屏窗口打开 ?map=chapter1&ref=1，说明.md 里有叠图的控制台代码）。
//
// ---- 这个景是怎么想的 ----
// 站得近：人站在巷子边上，离老屋不到 10 米，身子向左转过 15°，斜着看门口。老屋占大半屏，近大远小看得出是斜着的；
// 右边贴着屋角是一条往里走的窄巷，巷子直直地退到线轴楼和远山。引擎里的卡都是正面的，没有侧立的墙，
// 所以巷子的纵深靠"侧幕"：左右两边的排屋和矮墙，一档一档往里错开，越远越淡、越冷；地上的巷道是一张正俯视的石板，真的铺在地上。
// 明暗交替着往里走：院子里有树影，巷口一段亮，巷子中段在屋影里，尽头又亮起来。
// 这个村子有一点点奇幻：巷子边立着比人高的垂花当路灯，巷子上空横着一座梭形的天桥，尽头是线轴一样的楼。
// 右后方远一些、雾里，是榕树下的一小片（下一处）：朦朦胧胧看得见树、树杈上的木亭、石桌和晾着的布。

// 参考相机：只给对位模式（?ref=1）和世界里按像素摆的老接口用。这一章的东西都按 pos 摆，不靠它
export const PAINTING = { w: 945, h: 1680, hfov: 40, eye: 1.6, pitchDown: -4.6 };

// ---- 老屋：别的东西都按它定位 ----
// 图是 01_建筑/32（门洞镂空的矮屋）。下面几个比例是在图上量的（裁掉透明边以后，横向 0..1，左为 0）：
// 挪房子只改 x / z / w，门、楼梯、屋里的东西跟着走。
export const HOUSE = {
  x: -5.5, z: -11, w: 10.4,       // 中线、所在的那一层、宽（米）。右屋角在 x = -0.3，正好让出巷子
  floor: 1.32,                    // 廊和屋里的地板离地多高（米）
  doorTop: 3.19,                  // 门洞上沿离地多高
  door: [0.579, 0.756],           // 门洞左右
  stairs: 0.676,                  // 楼梯中线
  post: 0.779,                    // 门右边那根柱子
  rail: 0.43,                     // 门扇左边那一段栏杆
};
const hx = (f) => +(HOUSE.x + (f - 0.5) * HOUSE.w).toFixed(2);      // 老屋图上的横向比例 → 世界 x
// 门洞 [左, 下, 右, 上]：屋里的东西只从这里看得见（world.addPortal）。比图上的洞大一圈，多出来的被门框盖住
export const DOOR = { on: 'house_old', rect: [hx(HOUSE.door[0]) - 0.06, HOUSE.floor - 0.12, hx(HOUSE.door[1]) + 0.06, HOUSE.doorTop + 0.06] };
const DOOR_X = hx((HOUSE.door[0] + HOUSE.door[1]) / 2);             // 门的中线：-3.76
const WALL_FLOOR = 0.25;                                            // 后墙那张图最下面带着一条地板，高这么多（米）：墙要往下放这么多，墙根才正好在屋里的地面上
const HOUSE_AT = [HOUSE.x, HOUSE.z];                                // 配件的 pos 只用到 x，z 由宿主定；写上是为了读起来顺
// 竹棚：接在老屋左山墙外，右端压进老屋的左山墙约 1 米，比老屋靠前一丁点（用户在布局编辑器里摆的，2026-11-20）
const LEAN = { x: -11.34, z: -10.92, w: 4.4 };

// ---- 巷子：从你身后一直通到村后的矮墙 ----
const LANE = { x0: 0.1, x1: 2.9 };          // 巷道左右的路沿（米）。老屋的右屋角贴着左路沿
const LANE_L = LANE.x0 - 0.2;               // 左边侧幕的右端
const ROW_W = 15;                           // 一排排屋的宽（三间，墙高约 2.6 米）
const rowR = (left) => +(left + ROW_W / 2).toFixed(2);      // 右边的排屋：左端（山墙）落在哪 → 卡的中线
const HEDGE_W = 22;                         // 一条矮墙树丛的宽（墙高约 1.2 米）
const COURT_W = 9;                          // 夯土院落的宽
const BANYAN = { x: 14.5, z: -21 };         // 榕树的树脚：榕树下那一小片都按它摆，挪树只改这里

// 门里那扇木格窗在世界里的位置（照后墙 room_wall 的摆法从图上换算的：x 左右、y 下上，米）；它后面那片暗上的洞比窗大一圈
//（暗比后墙靠里 0.3 米，斜着看时洞和窗会错开一点，留出余量），多出来的被墙挡住
const WINDOW = { x: [-5.25, -4.27], y: [2.34, 3.24] };
const HOLE = { x0: WINDOW.x[0] - 0.3, x1: WINDOW.x[1] + 0.3, y0: WINDOW.y[0] - 0.12, y1: WINDOW.y[1] + 0.12 };
const DARK = { x0: DOOR_X - 13, x1: DOOR_X + 13, y0: 0.8, y1: 5.1 };
const dark = (id, x0, x1, y0, y1) => ({ id, tex: 'room_wall', on: 'house_old', behind: 2.8, pos: [(x0 + x1) / 2, HOUSE.z], wm: x1 - x0, h: y1 - y0, lift: y0,
  crop: [0.03, 0.4, 0.19, 0.85], tint: '#5b4b60' });
// 榕树下的石桌：三个闲聊的人按它摆
const TABLE = [BANYAN.x + 2.3, BANYAN.z + 2.4];

export const STANDING = [
  // ================= 远处：巷子尽头 =================
  { id: 'spool_tower', tex: 'spool_tower', pos: [0.4, -80], wm: 4.6, shadow: false, tint: '#e4deee', fogMax: 0.4 },      // 线轴楼：正对着巷子，从巷子尽头的树丛上面冒出来
  // 村后的矮墙和树丛：横在巷子尽头，一条接一条（左右翻着接）。挡住地平线，石板不会一直铺到山脚
  { id: 'hedge_end_l2', tex: 'hedge_wall', pos: [-41.7, -64], wm: HEDGE_W, tint: '#e6ecea', shadow: false },
  { id: 'hedge_end_l1', tex: 'hedge_wall', pos: [-20.1, -64], wm: HEDGE_W, flip: true, tint: '#e6ecea', shadow: false },
  { id: 'hedge_end_0', tex: 'hedge_wall', pos: [1.5, -64], wm: HEDGE_W, tint: '#e6ecea', shadow: false },
  { id: 'hedge_end_r1', tex: 'hedge_wall', pos: [23.1, -64], wm: HEDGE_W, flip: true, tint: '#e6ecea', shadow: false },
  { id: 'hedge_end_r2', tex: 'hedge_wall', pos: [44.7, -64], wm: HEDGE_W, tint: '#e6ecea', shadow: false },

  // ================= 巷子两边的侧幕：从远到近 =================
  // 右边：最近的一档是带红门的夯土院落（院子右边先空出一片，通到榕树下），再往里三档排屋（同一张图，山墙对着巷子），
  // 一档比一档往里收一点、淡一点
  { id: 'row_r4', tex: 'row_house', pos: [rowR(3.1), -55], wm: ROW_W, tint: '#ece6f0', fog: 0.1, shadowK: 0.3 },
  { id: 'row_r3', tex: 'row_house', pos: [rowR(3.15), -43], wm: ROW_W, tint: '#f4ecea', fog: 0.04, shadowK: 0.4 },
  { id: 'row_r2', tex: 'row_house', pos: [rowR(3.2), -33], wm: ROW_W, tint: '#d9d2e2', shade: 0.3, shadowK: 0.5 },
  { id: 'court_r1', tex: 'village_court', pos: [3.4 + COURT_W / 2, -24], wm: COURT_W, tint: '#f1e9e6', fog: 0.04, shadowK: 0.5 },   // 离院子稍远，屋前干干净净
  // 左边三档（老屋后面）：矮墙树丛、一排屋（翻过来，山墙对着巷子）、再一条矮墙。主视角里只从屋角后面探出一点，往右走两步就看全
  { id: 'hedge_l3', tex: 'hedge_wall', pos: [LANE_L - HEDGE_W / 2, -47], wm: HEDGE_W, flip: true, tint: '#e9eee8', fog: 0.06, shadow: false },
  { id: 'row_l2', tex: 'row_house', pos: [LANE_L - ROW_W / 2, -33], wm: ROW_W, flip: true, tint: '#ded7e6', shade: 0.22, shadowK: 0.4 },
  { id: 'hedge_l1', tex: 'hedge_wall', pos: [LANE_L - HEDGE_W / 2, -19.5], wm: HEDGE_W, tint: '#f1f3e6', shadow: false },   // 透过吊脚、越过右边的屋檐看得到它

  // ================= 巷子里那一点奇幻：天桥和花路灯 =================
  // 梭形天桥：横在巷子尽头的上空（桥面离地约 2.6 米），两头的腿落在两边的屋后，从巷子里只看得见桥身
  { id: 'shuttle_bridge', tex: 'shuttle_bridge', pos: [1.65, -57.6], wm: 9.9, tint: '#efe6ee', fog: 0.05, shadow: false },
  // 花路灯：弯茎垂花，比人高得多，花垂在巷子上空。三盏，一盏比一盏远（位置是用户在布局编辑器里摆的，2026-11-20）
  { id: 'lamp_far', tex: 'droop_flower', pos: [LANE.x0 - 0.15, -45], wm: 3.0, anchor: 0.02, flip: true, shadow: false, sway: 0.004, fog: 0.04, opacity: 0.75 },
  { id: 'lamp_near', tex: 'droop_flower', pos: [2.95, -20.5], wm: 3.4, anchor: 0.98, shadow: false, sway: 0.004 },
  { id: 'lamp_mid', tex: 'droop_flower', pos: [-0.76, -34], wm: 3.5, anchor: 0.02, flip: true, shadow: false, sway: 0.004 },      // 第二盏：茎从左边那排屋的后面升起来（茎脚被屋子挡住），花垂到巷子上空、天桥前面（照用户给的截图摆的）

  // ================= 院子左边（往左转头才看到）：树、院墙 =================
  { id: 'tree_left', tex: 'tree_c', pos: [-18.5, -14.5], wm: 8, sway: 0.006, tint: '#eef2dc', ao: 1, shadowK: 0.4 },
  { id: 'banana_left', tex: 'banana', pos: [-15.8, -12.6], wm: 2.6, sway: 0.012, tint: '#f2f4dc', ao: 1, shadowK: 0.5 },
  { id: 'yard_wall', tex: 'yard_wall', pos: [-19.1, -12.35], wm: 8.6, ao: 0.9 },           // 院墙在竹棚外侧靠后

  // ================= 老屋的加建：左山墙外搭出来的竹棚 =================
  // 竹棚紧挨着老屋：高的一头收在老屋的屋檐底下，棚下堆着竹材和竹筐
  { id: 'lean_to', tex: 'lean_to', pos: [LEAN.x, LEAN.z], wm: LEAN.w, ao: 0.85, shade: 0.06, shadowK: 0.7 },
  { id: 'bamboo_shed', tex: 'bamboo_shed', on: 'lean_to', pos: [-12.3, LEAN.z], wm: 1.6, shadow: false },

  // ================= 老屋 =================
  { id: 'house_old', tex: 'house_old', pos: HOUSE_AT, wm: HOUSE.w, ao: 0.9, shade: 0.04, shadowK: 0.7 },
  // ---- 门里（behind：在门洞后面几米，越大越靠里）。这屋子现在只是堆东西的地方：暗，落灰，只有窗里一束光落在箱子旁 ----
  // 垫在最里面的一大片暗：后墙够不到的地方也是屋里的暗，不会透出屋后的天。对着木格窗的那一块挖空（四块拼成"回"字）：
  // 窗格是镂空的，从格子里看出去就是屋后真的景——矮墙、树丛和天，跟着你走动错开，褪灰、回色也跟着整个村子
  dark('room_dark', DARK.x0, DARK.x1, DARK.y0, HOLE.y0), dark('room_dark_top', DARK.x0, DARK.x1, HOLE.y1, DARK.y1),
  dark('room_dark_l', DARK.x0, HOLE.x0, HOLE.y0, HOLE.y1), dark('room_dark_r', HOLE.x1, DARK.x1, HOLE.y0, HOLE.y1),
  { id: 'room_wall', tex: 'room_wall', on: 'house_old', behind: 2.5, pos: [DOOR_X + 0.33, HOUSE.z], wm: 11.84, anchor: 0.6446, lift: HOUSE.floor - WALL_FLOOR, tint: '#a99db4', shade: 0.3 },
  // ↑ 后墙：木格窗正对着门洞的左半。图左右接长过（打包脚本的 WIDEN，原来那面 5.2 米的墙在图上 0.42–0.86 处，anchor 就是它的中线），
  //   站在院子最左、最右往门里看，也看不到墙的边。墙根（墙和它脚下那条地板的交线）正好落在屋里的地面高度上：
  //   屋里的东西都按真实的位置和高度放（脚在 HOUSE.floor），透视自己就对，不用另外叠地板
  { id: 'room_clutter', tex: 'room_clutter', on: 'house_old', behind: 2.3, pos: [DOOR_X + 0.3, HOUSE.z], wm: 1.2, lift: HOUSE.floor, tint: '#a89db0', shade: 0.25 },   // 右后方的杂物堆
  { id: 'chest_shadow', tex: 'soft_shadow', on: 'house_old', behind: 2.22, pos: [DOOR_X - 1.04, HOUSE.z], wm: 1.05, h: 0.14, lift: HOUSE.floor - 0.07, opacity: 0.75 },   // 箱子脚下一小团接触影（程序画的）：只比箱子宽一点、薄薄一层，贴着箱脚
  { id: 'chest', tex: 'chest', on: 'house_old', behind: 2.2, pos: [DOOR_X - 1.06, HOUSE.z], wm: 0.85, lift: HOUSE.floor, tint: '#c4bcc8' },             // 墙角那只落灰的木箱（这一章的故事）：靠着后墙放在地上
  // ---- 贴在老屋正面的 ----
  { id: 'cloth_pink', tex: 'cloth_pink', on: 'house_old', pos: [hx(HOUSE.rail), HOUSE.z], wm: 0.9, lift: 1.22, shadow: false, sway: 0.006 },   // 搭在栏杆上的旧布
  { id: 'hoe', tex: 'hoe', on: 'house_old', pos: [hx(HOUSE.post) + 0.36, HOUSE.z], wm: 0.72, shadow: false },      // 锄头立在地上，靠着楼梯右边的扶手（线头：颜色回来以后它会倒下）
  { id: 'bamboo_house', tex: 'bamboo_house', on: 'house_old', pos: [-5.25, HOUSE.z], wm: 1.05, shadow: false },                           // 楼梯左边的藤筐
  // 巨叶雨棚：带一根插在地上的竹竿，自己站在廊前，叶子撑在屋檐下
  { id: 'leaf_canopy', tex: 'leaf_canopy', pos: [-6.74, HOUSE.z + 0.1], wm: 4.6, anchor: 0.486, sway: 0.004, shadowK: 0.6 },
  { id: 'grass_corner', tex: 'wall_grass', pos: [-0.53, HOUSE.z + 0.27], wm: 1.3, sway: 0.01, tint: '#f6f2d4', shadow: false },                // 右屋角的墙根草：屋角和巷子的路沿接上

  // ================= 右后方远处：榕树下（过渡章的拆分素材搭的一小片，下一处）=================
  // 离得远、罩着一层雾（每张卡的 fog），朦朦胧胧：树、树脚的陶坛和提篮、巨叶伞下的石桌石凳、晾着的靛蓝布（树杈上的木亭用户删掉了），
  // 后面一间带巷门的村屋。人走不过去（WALK），只能远远看；往右转头才看全
  { id: 'banyan_house', tex: 'village_gate', pos: [BANYAN.x + 9.5, BANYAN.z - 6], wm: 12, tint: '#efe8ea', fog: 0.46, shadowK: 0.3 },
  // 榕树和它脚下的几样东西往下放了一些（用户 2026-11-21 在布局编辑器里调的，原样照搬）：图的底边下面有一截透明，不往下放树根是浮着的。
  // 树是扎在土里的：它脚下铺着一片土，不是地砖（SOIL 的 soil_banyan）
  { id: 'banyan', tex: 'banyan', pos: [BANYAN.x, BANYAN.z], wm: 16, lift: -0.53, sway: 0.002, fog: 0.3, mistK: 0.6, shadowK: 0.3 },
  { id: 'banyan_jar', tex: 'clay_jar', pos: [10.9, -17.62], wm: 0.6, lift: -0.14, fog: 0.26, shadowK: 0.5 },
  { id: 'banyan_basket', tex: 'tree_basket', pos: [BANYAN.x - 1.5, BANYAN.z + 1.3], wm: 0.55, lift: -0.43, fog: 0.26, shadowK: 0.5 },
  { id: 'banyan_rack', tex: 'cloth_rack', pos: [20.03, -19.16], wm: 2.3, sway: 0.004, fog: 0.34, shadowK: 0.4 },
  { id: 'banyan_umbrella', tex: 'leaf_umbrella', pos: [18.44, -19], wm: 4.0, anchor: 0.72, sway: 0.003, fog: 0.24, shadowK: 0.4 },      // 位置是用户在布局编辑器里摆的（2026-11-20：伞杆挪到阿婆身后偏右）
  // 石桌边闲聊的三个人：尾声里"榕树那边，几个人在说闲话"的声音就是她们发出来的。先藏着，出了回忆、镜头跟着小狗转到榕树这边以后才显出来（GOSSIP.reveal）。
  // 每人一张 4 帧的图集（frames: true），照 GOSSIP 的时间表循环换帧。
  // wm 是一帧的宽（米）：站着的两位身高约 1.58 米，坐着的阿婆约 1.2 米。围腰阿姐站在桌子后面，另外两位在桌子前面一点
  { id: 'talk_apron', tex: 'talk_apron', frames: true, pos: [TABLE[0] + 0.1, TABLE[1] - 0.5], wm: 1.12, fog: 0.24, shadowK: 0.4 },
  { id: 'banyan_table', tex: 'stone_table', pos: TABLE, wm: 1.8, fog: 0.22, shadowK: 0.5 },      // 桌面高约 0.75 米，和人对得上
  // 壮服阿婆坐在桌子右边的小板凳上（石凳比她的坐姿高一截，对不上）。板凳照她摆：她的落地点是脚，臀部在脚的右边 0.34 米、离地 0.32 米，
  // 所以板凳的中线在她右边 0.34 米、比她靠后一点点，宽 0.45 米时凳面正好托住她。挪她的时候板凳要跟着挪
  { id: 'banyan_stool', tex: 'plaza_stool', pos: [TABLE[0] + 0.95 + 0.34, TABLE[1] + 0.12], wm: 0.45, fog: 0.2, shadowK: 0.5 },
  { id: 'talk_granny', tex: 'talk_granny', frames: true, pos: [TABLE[0] + 0.95, TABLE[1] + 0.15], wm: 0.82, fog: 0.22, shadowK: 0.4 },
  { id: 'talk_plaid', tex: 'talk_plaid', frames: true, pos: [TABLE[0] - 1.0, TABLE[1] + 0.12], wm: 1.12, fog: 0.22, shadowK: 0.4 },      // 格衫阿姐站在桌子左边，边说边比划
  // 用户在布局编辑器里添的（2026-11-20）：树脚的草叶、院落门前的提篮和草、空地上的草（原来屋前还有一条长凳，用户后来让删了）
  // 树脚的草叶用户 2026-11-21 又调了一次：两丛缩小、挪到树根边上，树的左边再添两丛（原样照搬）
  { id: 'banyan_taro', tex: 'taro', pos: [14.84, -20.76], wm: 0.46, lift: -0.42, sway: 0.012, fog: 0.26, shadow: false },
  { id: 'banyan_fern', tex: 'fern', pos: [15.97, -20.21], wm: 0.76, lift: -0.15, sway: 0.014, fog: 0.26, shadow: false },
  { id: 'banyan_fern_l', tex: 'fern', pos: [10.1, -20.59], wm: 0.76, lift: -0.15, sway: 0.014, fog: 0.26, shadow: false },
  { id: 'banyan_taro_l', tex: 'taro', pos: [9.19, -20.74], wm: 0.75, lift: -0.12, sway: 0.012, fog: 0.26, shadow: false },
  { id: 'court_basket', tex: 'basket', pos: [6.56, -22.18], wm: 0.67, shadowK: 0.5 },
  { id: 'court_grass', tex: 'mixed_bank', pos: [5.62, -21.87], wm: 1.2, sway: 0.012, shadow: false },
  { id: 'court_leaf', tex: 'wide_leaf', pos: [3.97, -26.5], wm: 1.0, flip: true, sway: 0.012, shadow: false },
  { id: 'plaza_grass_1', tex: 'wall_grass', pos: [3.75, -10.03], wm: 0.32, sway: 0.01, shadow: false },
  { id: 'plaza_grass_2', tex: 'wall_grass', pos: [6.46, -14.43], wm: 0.32, sway: 0.01, shadow: false },
  { id: 'row_grass', tex: 'wall_grass', pos: [3.95, -42.8], wm: 0.64, sway: 0.01, shadow: false },            // 右边排屋墙脚的几丛草叶（用户 11-20 第二次存的）
  { id: 'row_leaf_1', tex: 'wide_leaf', pos: [3.51, -33.06], wm: 0.82, flip: true, sway: 0.012, shadow: false },
  { id: 'row_leaf_2', tex: 'wide_leaf', pos: [3.44, -53.54], wm: 0.82, flip: true, sway: 0.012, fog: 0.06, shadow: false },
  { id: 'lane_end_leaf', tex: 'leaf_fg', pos: [0.38, -49.2], wm: 1.15, sway: 0.012, fog: 0.06, shadow: false },

  // ================= 院子和前景 =================
  { id: 'yard_tree', tex: 'yard_tree', pos: [-4.36, -5.74], wm: 10.5, anchor: 0.26, sway: 0.004, mistK: 0, shadowK: 0.5 },   // 院子里的一整棵树：透光的黄绿叶子从上方探进画面
  // 树池里的四丛草叶：用户 2026-11-21 在布局编辑器里添的（原样照搬），长在树脚那片土上
  { id: 'yard_tree_fern', tex: 'fern', pos: [-6.31, -5.7], wm: 1.5, lift: -0.11, sway: 0.014, shadow: false },
  { id: 'yard_tree_taro', tex: 'taro', pos: [-5.75, -5.8], wm: 0.94, lift: 0.02, sway: 0.012, shadow: false },
  { id: 'yard_tree_leaf', tex: 'wide_leaf', pos: [-4.32, -5.71], wm: 0.82, sway: 0.012, shadow: false },
  { id: 'yard_tree_grass', tex: 'mixed_bank', pos: [-3.03, -5.92], wm: 0.85, lift: -0.1, sway: 0.012, shadow: false },
  { id: 'jar', tex: 'jar', pos: [-7.1, -9.5], wm: 1.15, core: true, lit: 0.3, shadowK: 0.8 },                            // 石水缸：老屋左前方，廊下
  { id: 'lamp_leaves', tex: 'leaves_r', pos: [2.78, -17.6], wm: 1.1, shadow: false, sway: 0.01 },                        // 近处那盏花路灯脚下的一丛叶子
  { id: 'lamp_fern', tex: 'fern', pos: [2.67, -18.29], wm: 0.76, sway: 0.014, shadow: false },
];

// ---- 石桌边的闲聊：一步一步循环 [停多久（秒）, [格衫阿姐, 壮服阿婆, 围腰阿姐] 这一步各放第几帧（0–3）] ----
// 格衫阿姐：0 站着 · 1 摊手 · 2 扬手 · 3 收手；阿婆：0 听着 · 1 伸一只手接话 · 2 两手比划 · 3 收回；围腰阿姐：0 笑着听 · 1 低头 · 2 眯眼笑 · 3 抬头
export const GOSSIP = {
  cards: ['talk_plaid', 'talk_granny', 'talk_apron'],
  steps: [
    [0.45, [1, 0, 0]], [0.3, [2, 0, 0]], [0.4, [1, 0, 1]], [0.3, [3, 0, 1]],      // 格衫阿姐说
    [0.45, [0, 1, 0]], [0.35, [0, 2, 2]], [0.45, [0, 1, 2]], [0.3, [3, 3, 3]],    // 阿婆接话，围腰阿姐笑
    [0.9, [0, 0, 0]],                                                              // 都停一下
  ],
  // 再次出屋时，榕树下的人已经在。fog 是这些卡剩余的雾量比例，band 是贴地雾带的编号和剩余比例。
  reveal: {
    fog: 0.4, band: [0, 0.35],
    cards: ['talk_plaid', 'talk_granny', 'talk_apron', 'banyan_table', 'banyan_umbrella', 'banyan_stool', 'banyan_rack', 'banyan_jar', 'banyan_basket', 'banyan_taro', 'banyan_fern', 'banyan_fern_l', 'banyan_taro_l', 'banyan'],
  },
};

// ---- 摊在地上的 ----
// 石板和巷道是同一张正俯视的图（floor：世界坐标的矩形 [x0, z0, x1, z1]，repeat：铺几遍，镜像着接）。
// 巷道 2.8 米宽、一遍长 7.6 米；分三段是为了明暗：近处亮（每段是偶数遍，镜像接缝才对得上）、中段在屋影里、尽头又亮
export const PATCHES = [
  { id: 'stone_base', tex: 'floor_stone', floor: [-60, -64, 60, 14], repeat: [45.8, 9], order: 10.5, tint: '#f6f1ee' },     // 院子和村子底下的石板：铺到村后的矮墙为止
  { id: 'lane_near', tex: 'lane', floor: [LANE.x0, -16.4, LANE.x1, 14], repeat: [1, 4] },
  { id: 'lane_shade', tex: 'lane', floor: [LANE.x0, -31.6, LANE.x1, -16.4], repeat: [1, 2], tint: '#c6bfd3' },
  { id: 'lane_far', tex: 'lane', floor: [LANE.x0, -62, LANE.x1, -31.6], repeat: [1, 4], tint: '#fff5e4' },
];

// ---- 树下的土：树是扎在土里的，不立在地砖上。每棵树脚下一片边缘不齐的土，压在石板上（index.js 的 addSoil）----
// at 中心 [x, z] · r 左右、前后两个半径（米）· seed 边缘抖成什么样
export const SOIL = [
  { id: 'soil_banyan', at: [BANYAN.x - 0.3, BANYAN.z + 1.1], r: [7.2, 3.6], seed: 11 },      // 大榕树：树根、陶坛、提篮、石桌都在这片土上
  { id: 'soil_yard_tree', at: [-4.7, -5.6], r: [2.5, 1.25], seed: 29 },                       // 院子里那棵树：石板中间留出来的一个树池
];

// ---- 天：第一章自己的蓝天纸云。绕一圈镜像重复 6 次 ----
export const SKY = { tex: 'sky_blue', repeat: 6 };

// ---- 远山：喀斯特山一排排接起来（左右翻着接，没有端头），山脚浸在贴地的雾里 ----
export const HILLS = [
  { z: -120, y: -2.5, w: 130, x0: 30, count: 7, fogMax: 0.5 },
  { z: -180, y: -4, w: 190, x0: 90, count: 7, fogMax: 0.72 },
];

// ---- 空气、光 ----
export const ATMOS = {
  fogCol: '#e9ece3',                             // 和序章同一个早晨
  mist: [0, -20, 15, 34],                        // 画外的雾：左右 15 米以内清楚（老屋、巷子、榕树都在里面），再往外化掉
  air: [16, 120, 0.72],                          // 远处的空气提前、加浓：巷子一档一档分得出远近
  lowFog: [26, 90, 0.55],                        // 贴地的雾：巷子深处的地面和墙脚浸在里面
  bands: [
    { x: BANYAN.x + 2.5, z: BANYAN.z + 4.2, y: -0.4, w: 28, h: 4.2, opacity: 0.5, speed: 0.006 },      // 榕树下那一片前面贴地的一带雾
    { z: -66, y: -0.6, w: 260, h: 7, opacity: 0.4, speed: 0.005 },      // 矮墙后面一层薄雾，把村子和山隔开
    { z: -100, y: -1, w: 420, h: 16, opacity: 0.7, speed: 0.003 },
    { z: -150, y: -1, w: 640, h: 28, opacity: 0.8, speed: 0.002 },
  ],
  rays: [
    { x: -4.4, z: -10.6, w: 13, h: 9.5, opacity: 0.2 },                                           // 院子上空的斜光，落在老屋正面
    { tex: 'dapple', lie: true, x: -3.2, z: -6.0, w: 8, h: 7, opacity: 0.3, seed: 17 },           // 院子地上：树影里漏下的光斑
    { tex: 'glow', lie: true, x: 1.5, z: -12.5, w: 5, h: 9, opacity: 0.3 },                       // 巷口一段亮
    { tex: 'glow', lie: true, x: 1.5, z: -47, w: 6, h: 28, opacity: 0.26 },                       // 巷子尽头又亮起来
    { tex: 'dapple', lie: true, x: BANYAN.x + 1, z: BANYAN.z + 2.6, w: 10, h: 6, opacity: 0.24, seed: 5 },   // 榕树下的光斑
  ],
  // 花路灯：垂着的花上各有一团柔光
  lamps: [
    { tex: 'glow', x: 0.0, y: 3.2, z: -20.45, w: 1.5, h: 1.3, opacity: 0.34, color: '#ffe6ee', speed: 0.6 },
    { tex: 'glow', x: LANE.x0 + 2.45, y: 2.8, z: -44.95, w: 1.4, h: 1.2, opacity: 0.22, color: '#ffe6ee', speed: 0.6 },
    { tex: 'glow', x: 2.2, y: 3.3, z: -33.95, w: 1.4, h: 1.2, opacity: 0.3, color: '#ffe6ee', speed: 0.6 },
  ],
  motes: { count: 46, box: [DOOR_X - 1.5, 1.5, HOUSE.z - 2.2, DOOR_X + 0.4, 3.0, HOUSE.z - 0.4], size: 24 },   // 门里光里的灰
};

// 门里的光（在老屋后面，按 behind 排层次；跟着老屋立起来才亮）：窗外的亮，窗里斜下来的一束，落在箱子旁边的一团
export const ROOM_LIGHT = [
  { id: 'window', tex: 'glow', x: DOOR_X - 0.99, y: HOUSE.floor + 0.57, behind: 2.45, w: 1.5, h: 1.3, opacity: 0.42, color: '#fff3d6' },      // 木格窗外面是亮的
  { id: 'beam', x: DOOR_X - 0.25, y: HOUSE.floor - 0.1, behind: 2.2, w: 1.9, h: 2.0, opacity: 0.26, flip: true },      // 从窗口往右下斜：和后墙图上画的那道光同一个方向（屋里只能有一个方向的光）
  { id: 'pool', tex: 'glow', x: DOOR_X - 0.75, y: HOUSE.floor - 0.12, behind: 1.9, w: 1.7, h: 0.8, opacity: 0.24 },
];

// 箱子旁边闪着光的灰尘：只在门洞里看得见（box：[x0, y0, z0, x1, y1, z1]；behind：排在屋里哪一层）
export const ROOM_DUST = { count: 44, size: 48, behind: 1.5,
  box: [DOOR_X - 1.75, HOUSE.floor, HOUSE.z - 2.25, DOOR_X - 0.45, HOUSE.floor + 1.05, HOUSE.z - 1.7] };

// ---- 站位 ----
// yaw 向左为正。三站都朝着门：越走越近、越正
export const STATIONS = [
  { id: 'arrive', pos: [0.5, 1.6, -1.5], yaw: 0.27, pitch: -0.02 },      // 拐进来：站在巷子边上，斜看门口，右边是往里走的巷子
  { id: 'yard', pos: [-1.6, 1.6, -5.6], yaw: 0.38, pitch: 0.07 },        // 院子当中：这一章的拍法是放大，就站在这里用变焦看门里
  { id: 'stairs', pos: [-3.4, 1.6, -7.0], yaw: 0.09, pitch: 0.14 },      // 楼梯前
  // 故事演完以后才去得了：空地上，正对着榕树下说闲话的人，离她们还有十米出头——走近了些，还是远远看着
  { id: 'plaza', pos: [10.6, 1.6, -9.5], yaw: -0.6, pitch: -0.01 },
];
export const NEARER = 3;                    // 上面"空地上"那一站是第几个
// 从序章拐过来时站在这里（features/turn-corner.js）
export const ENTRY = STATIONS[0];

// 视角范围（弧度，正前方 -z 为 0）：左右各约 29°。开场已经向左转了 15°，所以往右能转得多——榕树和巷子都在右边
export const LOOK = { yaw: 0.5, yawMin: -0.66, up: 0.5 };      // yawMin：往右能多转一些（约 38°），榕树下石桌边的人才看得全

// ---- 能走的地方（世界坐标，米）----
export const WALK = {
  bounds: [-6.6, 2, 2.6, -7.6],                   // 院子里和巷口；不上楼（楼梯脚在 z ≈ -9.5）
  blocks: [[-5.0, -6.1, -3.8, -5.4]],             // 院子里那棵树的树干
  // 故事演完以后能走的地方：多出巷口和右边那片空地（朝榕树走近一些），离石桌最近也有七八米。老屋那一块挖掉（不上楼、不钻到屋底下）
  after: { bounds: [-6.6, 2, 12.6, -12.4], blocks: [[-5.0, -6.1, -3.8, -5.4], [-12, -13, 0.0, -7.6]] },
};

// ---- 小狗：开场从你身后的巷子跑进院子，跑上楼梯，进门在木箱旁嗅一嗅，再往左跑到门框后面不见了；故事尾声才从门里出来，跑到巷口回头看你一眼，再跑进榕树下的雾里 ----
// 路上的点 [x, y, z]。楼梯是画在老屋那张卡上的，所以"上楼"是贴着卡面往上走
const STAIR_X = hx(HOUSE.stairs);
export const DOG = {
  enter: [[2.0, 0, 2.6], [0.4, 0, -4.2], [STAIR_X + 0.4, 0, -9.4], [STAIR_X, 0, HOUSE.z + 0.22]],      // 跑到楼梯脚
  climb: [STAIR_X, HOUSE.floor, HOUSE.z + 0.1],                                                       // 楼梯顶（门槛）
  inside: [STAIR_X, HOUSE.floor, HOUSE.z - 0.9],                                                      // 进了门
  sniff: [DOOR_X - 0.2, HOUSE.floor, HOUSE.z - 2.0],                                                  // 先凑到墙角那只木箱旁边（箱子在它左手边），低头嗅一嗅
  sniffFor: 2.4,                                                                                      // 嗅多久（秒）
  hide: [hx(HOUSE.door[0]) - 1.6, HOUSE.floor, HOUSE.z - 1.1],                                        // 再往左跑，从箱子跟前跑过，跑到左边门框后面：从外面看不见了
  wait: [1.4, 0, -10.2],                                                                              // 尾声：屋角外的巷口（去榕树的方向），回头看你一眼
  mist: [[6.0, 0, -13.6], [10.4, 0, -17.2], [13.1, 0, -20.3]],                                        // 然后穿过空地跑到榕树脚下：越跑越淡，化在雾里
  fade: { fog: 10, gone: 4.5, fogMax: 0.5 },                                                          // 离榕树脚还有 fog 米开始蒙上雾，最后 gone 米慢慢淡掉
};

// 尾声看小狗跑远时你站在哪：就是开场的那个位置（巷子边）。镜头先看着门口（yaw），等它跑到巷口时转到 yawLane（锄头和它都在画面里），
// 再跟着它往右转，转到 yawEnd 停住——它自己跑进画面深处的雾里
export const SENDOFF = { pos: STATIONS[0].pos, yaw: 0.27, pitch: -0.02, yawLane: 0.09, yawEnd: -0.6, pitchEnd: 0.0 };

// 章末文字共用居中的位置。titleY 是屏高比例，其他距离用像素。
export const END_TEXT = { titleY: 0.12, hintOffset: 26, lineGap: 23 };

// 第一章结束后，跟着小狗经过石桌，往榕树右边的巷口走。
export const EXIT = {
  mouth: [BANYAN.x + 8.0, 0, BANYAN.z + 0.5],
  into: [BANYAN.x + 10, 0, BANYAN.z - 6.2],
  pass: [TABLE[0] - 3.4, 1.6, TABLE[1] + 5.0],
  toward: [TABLE[0] + 2.8, 1.6, TABLE[1] + 1.2],
  hush: [TABLE[0], 2.1, TABLE[1]],
  banyanCue: [TABLE[0] - 1.8, 0, TABLE[1] + 1.2],
};

// ---- 回忆里的她（年轻红姐）在屋外的那一段：背影穿过院子上楼，旅行箱放在门槛边，迈进门。进门以后的在 ROOM ----
export const MEMORY = {
  walk: { tex: 'hong_walk', hm: 1.70, from: [STAIR_X + 1.3, 0, -8.0], foot: [STAIR_X + 0.1, 0, HOUSE.z + 0.3], top: [STAIR_X + 0.1, HOUSE.floor, HOUSE.z + 0.12] },
  // 她从哪走出来：你身边——正前方 ahead 米、偏右 right 米，就是画面右下角、拿相机的手的右边（按你当时站的位置和朝向算）。
  // 从那里拖着箱子走向楼梯脚：speed 走多快（米/秒），stride 一步多长（米，换帧用）
  beside: { ahead: 1.8, right: 0.62, speed: 1.9, stride: 0.7 },
  suitcase: { tex: 'suitcase', x: hx(HOUSE.door[1]) + 0.02, wm: 0.36 },           // 鼓鼓的旅行箱：立在门槛右边，靠着门框，不挡她
  brocade: { tex: 'brocade', x: hx(HOUSE.door[0]) - 0.52, wm: 0.6, top: HOUSE.doorTop - 0.15 },   // 颜色回来以后，那块旧壮锦挂在门口（门扇上）
  chestAfter: { tex: 'chest_empty', x: DOOR_X - 1.06, behind: 2.2, wm: 0.85, tint: '#c4bcc8' },   // 回忆过后，门里那只落灰的箱子是开着的、空了（和合着的那只同一个位置，流程里原位换）
  keep: ['leaf_canopy', 'grass_corner'],                                          // 褪灰时除了老屋和贴在它上面的东西，这几张也留着颜色（长在老屋跟前的）
  hoeFall: -1.85,                                                                 // 锄头倒下：绕着脚向右倒多少（弧度）
  follow: { to: [STAIR_X, 1.95, -8.4], yaw: 0, pitch: 0.12 },                     // 她迈进门时，镜头跟到楼梯前、对着门洞：门里的暗盖满画面，再亮起来就在屋里了
};

// ---- 屋里：跟着她进门以后的那一间（回忆在这里演）----
// 这一间不在老屋那张卡的后面：门洞后面只有两米多深，站不进人。它单独搭在你身后看不到的地方，镜头在门里的暗处换过去。
// 整间屋是一张图（room_in：三面墙、木地板、梁架，透视已经画在图上；窗格和墙缝是透的，后面垫着屋外的亮），
// 所以在屋里只站在门口这一个位置，转头看、举相机拍，脚下只能挪一小步。
// 屋里的东西是真的立在地板上的卡：x 向右（米，屋子中线为 0）· d 离后墙多远（越大越靠近你）· y 脚离地板多高（不写就是踩在地板上）· wm 宽。
// 在图上量的（裁掉透明边以后，从上往下 0..1）：视平线 0.39、后墙墙根 0.651——眼睛高 eye 时，后墙墙根正好落在地板上。
// 窗在左墙上（图上的位置换成这里的坐标：x ≈ -3.0 … -2.1，高 0.63 … 1.86）；木箱靠后墙的左角，就在窗下的光里。
// 想挪屋里的东西：开布局编辑器，章节选"壹 · 老屋｜屋里"（tools/layout-editor.html?chapter=chapter1_room）。
export const ROOM = {
  x: 0, z: 24,                      // 屋子的中线、你站的那条线（世界坐标，米）：开场机位的正后方，转头转不到
  stand: -0.9,                      // 你站在中线偏左多少（竖屏）：正对着箱子和她，窗在左手边。靠挪位置而不是靠转头，屋里的横梁才是平的。屏幕宽时自动往中线靠（index.js 的 view）
  eye: 1.1,                         // 眼睛离地板多高：屋子矮，比在院子里低
  dist: 4.4,                        // 你离后墙多远
  w: 7.2,                           // 整张屋子图的宽：后墙约 4 米宽、2.2 米高
  horizon: 0.39,                    // 图上的视平线
  yaw: 0.06, pitch: -0.02,          // 进来时朝哪看：箱子和她在画面当中，窗露出一半，往左转一点就看全
  // 能转多远：不是写死的角度，是"画面的边不超出屋子这张图"。放下相机时按整个屏幕算，举起相机时按取景框算
  //（框比屏幕小，所以举着相机能转得更远，放大了还能再远）——转到快要露出图外的地方就停住。
  // top / bottom：上下最远能看到哪（米，离地板）；max：再怎么也不超过这么多（弧度）
  look: { top: 4.1, bottom: -2.9, max: { yaw: 0.6, up: 0.3, down: 0.5 }, margin: 0.03 },
  step: 0.3,                        // 脚下能挪多远（米）：挪一点，人和箱子就和后墙错开
  // 从里到外：屋外的亮（透过窗格和墙缝）、窗外的叶子、屋顶、整间屋、屋里的东西
  cards: [
    { id: 'in_shade', tex: 'room_shade', d: -1.2, wm: 80, h: 40, y: -18 },                                      // 垫底的暗：屋子图以外都是它（门框里的暗）
    { id: 'in_daylight', tex: 'room_daylight', d: -0.8, wm: 7.0, h: 3.4, y: -0.3, keep: true },                 // 屋外的亮：从窗格、墙缝里透进来。光不褪色。比屋子图窄一点，不从图的两边露出来
    { id: 'in_leaves', tex: 'leaves_r', x: -2.5, d: -0.5, wm: 2.2, y: 0.2, tint: '#f3ffc4', sway: 0.01 },       // 窗外的一丛叶子
    { id: 'in_roof', tex: 'room_roof', d: -0.3, wm: 8.2, h: 2.4, y: 1.85, tint: '#9c7f78' },                    // 屋顶的椽子和瓦：垫在梁架后面，抬头不会看穿
    { id: 'in_floor', tex: 'room_in', crop: [0.03, 0.86, 0.97, 0.955], d: -0.01, wm: 7.0, h: 1.6, y: -3.0, tint: '#dccbc3' },   // 脚跟前的地板：屋子图下沿再往下接一截（从图上的地板裁的），低头不会看到图的边
    { id: 'in_room', tex: 'room_in', room: true },                                                              // 整间屋：位置、大小由上面的 eye / dist / w 定
    // 靠墙的两样东西：脚下各有一小团接触影（soft_shadow，贴着地、比东西宽一点），东西才是"放在地板上"的
    { id: 'in_bamboo_shadow', tex: 'soft_shadow', x: 1.68, d: 0.22, wm: 1.19, h: 0.154, y: -0.347, opacity: 0.75 },   // 跟着竹筐：同样往右、往下、缩小，贴在筐脚下
    { id: 'in_bamboo', tex: 'bamboo_house', x: 1.68, d: 0.24, wm: 0.96, y: -0.27 },                             // 后墙右角：竹材和藤筐（用户 2026-11-20 在布局编辑器里摆的：往右、缩小，用上下轴往下放了 0.27，原样照搬）
    { id: 'in_stool_shadow', tex: 'soft_shadow', x: 0.2, d: 0.48, wm: 0.66, h: 0.11, y: -0.055, opacity: 0.75 },
    { id: 'in_stool', tex: 'stool', x: 0.2, d: 0.5, wm: 0.5 },                                                  // 箱子右边的矮凳
    { id: 'in_chest_shadow', tex: 'soft_shadow', x: -1.58, d: 0.53, wm: 1.12, h: 0.15, y: -0.075, opacity: 0.75 },   // 木箱的接触影（三张箱子共用）
  ],
  // 会换着出的，先都藏着，流程里让它们出来。回忆里的东西留着颜色（屋里褪灰时只有她和她的东西有颜色）。
  // 开盖和取布共用画布尺寸、箱脚位置和摆放深度，布局编辑器中一起移动。
  cast: {
    her_open: { tex: 'hong_open', x: -1.06, d: 0.55, y: -0.118, wm: 1.96, sink: 0 },      // 双手搭在合拢的箱盖上
    her_lid: { tex: 'hong_lid', x: -1.06, d: 0.55, y: -0.118, wm: 1.96, sink: 0 },        // 手指托起箱盖前沿
    her_grasp: { tex: 'hong_grasp', x: -1.06, d: 0.55, y: -0.118, wm: 1.96, sink: 0 },    // 2 捏住布边
    her_draw: { tex: 'hong_draw', x: -1.06, d: 0.55, y: -0.118, wm: 1.96, sink: 0 },      // 3 提布过箱沿
    her_raise: { tex: 'hong_raise', x: -1.06, d: 0.55, y: -0.118, wm: 1.96, sink: 0 },    // 4 举布对窗：箱子空了。停在这一张等你拍
    her_hold: { tex: 'hong_hold', x: -0.6, d: 1.15, wm: 0.56 },                           // 站起来抱着布，转过身望着门外（你这边）
  },
  // lid 为双手搭盖、掀盖两帧各自停留的秒数；pace 为捏布、提布的停留时间。aim 对准举起的布。
  // head 她的头顶在第 4 张画布上的哪里 [从左往右, 从下往上]（0..1）：字条浮在这里
  take: { lid: [1.1, 0.3], pace: [0.5, 0.6], aim: 0.52, head: [0.86, 0.9] },
  // 那只木箱：取布的画布上画着它，小狗跃出的图集（box_dog_jump，8 帧，每帧 640 × 340）里画的也是它。
  // 图集和"单独的一只箱子"（从图集最后一帧左半边裁的，她站起来、淡去以后留在原地）都照着画布上的箱子摆，画布挪了、放大了它们跟着：
  //   foot  箱子近处那只脚的脚底（图集的落地点）在画布上的哪里 [从左往右, 从下往上]（0..1）——在原图上量的：(389, 1523) / 1764 × 1629
  //   k     图集上一个像素合多少米 = k × 画布的宽（两套图里同一只箱子，画布上是图集的 3.25 倍大）
  box: { on: 'her_raise', tex: 'box_dog_jump', foot: [389 / 1764, 106 / 1629], k: 3.25 / 1764 },
  // 光：只有一个方向——从左墙的窗斜着落向右下，落在箱子和她身上
  light: [
    { id: 'in_window', tex: 'glow', x: -2.55, y: 1.25, d: 0.05, w: 1.7, h: 1.9, opacity: 0.4, color: '#fff3d6' },
    { id: 'in_beam', x: -1.55, y: 0.05, d: 0.95, w: 2.7, h: 2.2, opacity: 0.3 },
  ],
  dust: { count: 40, size: 34, x: [-2.3, -0.4], y: [0.3, 1.7], d: [0.5, 1.5] },     // 窗光里的灰
  // 小狗：它原来一直躲在这只木箱里。回忆结束、颜色回来以后，从箱口探出头，蹬着箱沿跃出来，落地往右小跑（都在那 8 帧图集里，每帧多久在素材的 json 里），
  // 再换成平常的它，贴着你的右边跑出门去（门在你身后）
  jump: {
    peek: 0.55,                       // 第 1 帧（探头）多停一会儿（秒）
    land: [527, 314],                 // 最后一帧里它的脚在帧内的哪个像素：平常的它从这里接着跑
    out: [[0.15, 2.3], [0.5, 4.8]],   // 往外跑的点 [x, d]：朝你跑过来，从右下角出画
  },
};
