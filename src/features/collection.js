// 记忆里的物件：收集的数据。只管"发现了哪些"，不管怎么画（画在 ui/album/）。
// 物件的清单在 content/memory-objects.js；v2 开放，现在清单是空的，入口和接口都留好了。
//
// 怎么发现：拍照时，地图（flow.js 的 ctx.onShutter）告诉这张照片里拍到了哪些物件——
//   return { story: null, objects: ['shuttle', 'loom_beam'] }
// features/photo.js 会把它们交给这里的 discover()。
export class Collection {
  constructor(objects = [], open = false) {
    this.objects = objects;
    this.open = open;                 // v2 开放前，相册夹里只显示入口和"v2 开放"
    this.found = new Set();
    this.listeners = [];
  }

  // 发现一件物件。返回 true = 这是第一次发现（可以弹提示）
  discover(id) {
    if (!this.objects.some((o) => o.id === id) || this.found.has(id)) return false;
    this.found.add(id);
    for (const f of this.listeners) f(id);
    return true;
  }

  get list() { return this.objects.map((o) => ({ ...o, found: this.found.has(o.id) })); }
  get progress() { return { got: this.found.size, total: this.objects.length }; }
  onChange(fn) { this.listeners.push(fn); }
}
