// 记忆里的物件：玩家随时可以从照片里发现、收集的老物件（不一定和壮锦相关）。
// 每件物件讲一段当地的人文历史、壮锦工具的功能、手艺的来历……文字、图片都行，也可以连到视频。
//
// 现在（v1）这个功能还没开放，但入口、数据结构、发现的接口都留好了：
//   · 相册夹里有"记忆物件"一页（COLLECTION_OPEN = false 时显示"v2 开放"）
//   · 拍照时地图可以告诉收集系统"这张照片里拍到了哪些物件"（见 features/photo.js 的 shot.objects）
//   · 以后每加一件物件，只在下面 MEMORY_OBJECTS 里加一项；想让它出现在相册里，把 COLLECTION_OPEN 改成 true
//
// 一件物件的写法：
//   {
//     id: 'shuttle',                    // 唯一的名字（英文小写），地图里用它来"发现"
//     name: '梭子',                     // 显示的名字
//     chapter: 1,                       // 在哪一章里能发现（只是归类，不限制）
//     image: 'objects/shuttle.webp',    // 图（可以没有）
//     text: '织布时带着纬线来回穿过经线……', // 科普的文字
//     video: 'https://…',               // 视频链接（可以没有）
//     product: 'SKU-001',               // 对应的实体文创产品（可以没有）：让游戏和实物联动，一直有新鲜感
//   }
export const COLLECTION_OPEN = false;

export const MEMORY_OBJECTS = [];
