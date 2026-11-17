// 玩到哪了：记下玩完了哪几章，下次打开直接去下一章（不用每次从序章玩起）。
// 存在平台的本地存储里（platform.storage，浏览器是 localStorage）；存不了（隐私模式等）就只在这一次页面里有效。
// 地址带 ?map=xxx 时按地址来；?reset=1 清掉进度。要回哪一章，用屏幕左上角的"章节"。
const KEY = 'guaigewaner:progress';

export class Progress {
  constructor(storage) {
    this.storage = storage;
    this.doneIds = new Set();
    try { this.doneIds = new Set(JSON.parse(storage.get(KEY) || '[]')); } catch { /* 读不出来就当没玩过 */ }
  }

  isDone(id) { return this.doneIds.has(id); }
  markDone(id) { this.doneIds.add(id); this.save(); }
  clear() { this.doneIds.clear(); this.save(); }
  save() { this.storage.set(KEY, JSON.stringify([...this.doneIds])); }

  // 打开游戏先去哪一章：顺序里第一个没玩完的；都玩完了就是最后一章
  startMap(sequence) { return sequence.find((id) => !this.isDone(id)) || sequence[sequence.length - 1]; }
}
