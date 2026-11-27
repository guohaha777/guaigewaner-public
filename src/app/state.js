// 游戏状态：流程脚本和输入共用的一份小黑板。只放"现在处在什么情况"，不放逻辑。
export function createState() {
  return {
    mode: 'load',        // load 加载页 · title 织完等轻点 · cut 过场（只能看）· walk 自由走 · cam 举着相机
    station: 0, next: null, free: false, moving: false,
    cut: false, canCamera: false, raised: false,
    startTap: false,     // 加载页织完后玩家轻点了一下
    looked: false,       // 拖动看过了
    photos: 0, shooting: false,
    holdView: false,     // 流程让镜头别动（拖动不转头）
    // 序章用到的
    shotStone: false, sisWaiting: false, shotSis: false,        // 拍到石上的字 · 红姐蹲着等你拍 · 拍到她取水
    dogDrinking: false, dogBusy: false, shotRefl: false, again: null,
    // 第一章用到的
    shotChest: false,    // 放到最大、拍下了门里的木箱
    shotMemory: false,   // 拍下了回忆里她举着布的那一下
    // 第二章用到的
    shotEave: false,     // 拍下了屋檐下那块空地（拍开回忆）
    shotAsk: false,      // 拍下了棚下请教的她们
    shotNight: false,    // 拍下了灯下数线的她
  };
}
