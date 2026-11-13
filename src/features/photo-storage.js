// 照片存储：相册夹里的照片存在哪。这里只定接口和现在的实现；上线前接通后端，只需要照着接口再写一个实现、换进去。
//
// 现在（v1）：MemoryStorage——只在内存里，刷新就没了；玩家想留下，可以在大图里"下载到电脑 / 存到手机相册"（ui/album）。
// 上线：写一个 RemoteStorage，三个方法对着后端接口：
//   save(record)    上传一张（record.blob 是 PNG 图片，其余是小字段）
//   list()          取回这个用户所有的照片，返回 record 数组（相册夹启动时用它恢复）
//   remove(id)      删除一张
// 然后在 app/app.js 里把 `new MemoryStorage()` 换成 `new RemoteStorage(用户身份)`，别处都不用动。
//
// record：{ id, kind: 'keepsake' | 'story', slot: 剧情位置的 id | null, t: 拍的时间(毫秒), blob: PNG 图片 }
export class MemoryStorage {
  constructor() { this.records = new Map(); }
  async save(record) { this.records.set(record.id, record); }
  async list() { return [...this.records.values()]; }
  async remove(id) { this.records.delete(id); }
}
