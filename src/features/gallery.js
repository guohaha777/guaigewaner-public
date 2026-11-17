// 相册夹的数据：拍过的照片，和"剧情照片"的位置。只管数据，不管怎么画（画在 ui/album/）。
//
// 两类照片：
//   留念（keepsake） 自己随手拍的，想拍什么拍什么
//   剧情（story）    拍到了固定的内容，解锁了一段剧情；每个剧情有自己的位置（slot），位置的清单由地图给（maps/xxx/story.js）
// 一张照片只属于一类：拍到剧情内容的那张进"剧情"，其余进"留念"。
import { platform } from '../platform/index.js';

export class Gallery {
  // storage：照片存哪（features/photo-storage.js）。不给就不存，只在内存里
  constructor(storySlots = [], storage = null) {
    this.storage = storage;
    this.slots = [...storySlots];          // [{ id, title, hint?, planned? }]
    this.photos = [];                 // [{ id, canvas, kind, slot, t }]
    this.listeners = [];
    this.seq = 0;
  }

  // 进了新的一章：把这一章的剧情位置接在后面（已经有的不重复）
  addSlots(slots) {
    for (const s of slots) if (!this.slots.some((x) => x.id === s.id)) this.slots.push(s);
    this.emit(null);
  }

  // 记一张照片。slot：拍到的剧情位置的 id（没有就是留念）。已经解锁过的位置再拍到，按留念处理，不覆盖
  add(canvas, { slot = null } = {}) {
    const known = slot && this.slots.some((s) => s.id === slot) && !this.storyPhoto(slot);
    const photo = { id: ++this.seq, canvas, kind: known ? 'story' : 'keepsake', slot: known ? slot : null, t: Date.now() };
    this.photos.push(photo);
    this.persist(photo);
    this.emit(photo);
    return photo;
  }

  // 存一张（不等它存完；存失败了也不影响玩）
  persist(photo) {
    if (!this.storage) return;
    photo.canvas.toBlob((blob) => {
      this.storage.save({ id: photo.id, kind: photo.kind, slot: photo.slot, t: photo.t, blob }).catch((e) => console.warn('照片没存上', e));
    }, 'image/png');
  }

  // 启动时把存过的照片取回来（没有存储或者存储是空的就什么也不做）
  async restore() {
    if (!this.storage) return;
    for (const r of await this.storage.list()) {
      const img = await platform.loadImage(URL.createObjectURL(r.blob)), cv = platform.createCanvas(img.width, img.height);
      cv.getContext('2d').drawImage(img, 0, 0);
      this.photos.push({ id: r.id, canvas: cv, kind: r.kind, slot: r.slot, t: r.t }); this.seq = Math.max(this.seq, r.id);
    }
    this.photos.sort((a, b) => a.t - b.t); this.emit(null);
  }

  get keepsake() { return this.photos.filter((p) => p.kind === 'keepsake'); }
  storyPhoto(slotId) { return this.photos.find((p) => p.slot === slotId) || null; }
  // 剧情一页要画的：每个位置一项，没解锁的 photo 是 null
  get story() { return this.slots.map((s, i) => ({ ...s, index: i + 1, photo: this.storyPhoto(s.id) })); }
  get progress() { return { got: this.story.filter((s) => s.photo).length, total: this.slots.length }; }
  get latest() { return this.photos[this.photos.length - 1] || null; }

  // 有变化（拍了新照片）就通知界面
  onChange(fn) { this.listeners.push(fn); }
  emit(photo) { for (const f of this.listeners) f(photo); }
}
