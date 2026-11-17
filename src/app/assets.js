// 素材：按"包"加载。每个包是 assets/<包名>/ 下的一组 WebP 和一份 manifest.json（由 tools/ 里的打包脚本生成）。
//
// 每张地图写一份它要哪些素材（maps/xxx/index.js 的 assets）：
//   [{ pack: 'paper' }]                                  序章：整个序章包
//   [{ pack: 'chapter1' }, { pack: 'paper', names: ['dog_*', 'hands', 'sky'] }]   第一章：自己的包 + 从序章包里借小狗、手、天
// names 可以写 'dog_*' 这种前缀通配。所有包的贴图共用一张名字表，所以不同包里不能有同名的图（重名直接报错）。
//
// 载过的图会留着（同一张图第二次要不再下载）；换章后用不上的用 release() 放掉。
import { platform } from '../platform/index.js';
import { config } from './config.js';

// 包名 → 文件夹。序章的包名是 'paper'，跟着素材套走（config.set，老的 ?set= 开关）
const packDir = (pack) => `./assets/${pack === 'paper' ? config.set : pack}/`;

export class AssetStore {
  constructor() {
    this.manifests = {};      // 包名 → manifest
    this.images = {};         // 贴图名 → 图
    this.owner = {};          // 贴图名 → 哪个包
  }

  async manifestOf(pack) {
    if (!this.manifests[pack]) this.manifests[pack] = await platform.loadJSON(packDir(pack) + 'manifest.json');
    return this.manifests[pack];
  }

  // 按清单列出要的贴图：[{ name, pack }]
  async resolve(spec) {
    const out = [];
    for (const { pack, names } of spec) {
      const man = await this.manifestOf(pack), all = Object.keys(man);
      const pick = !names ? all : all.filter((n) => names.some((w) => (w.endsWith('*') ? n.startsWith(w.slice(0, -1)) : n === w)));
      for (const name of pick) {
        if (this.owner[name] && this.owner[name] !== pack) throw new Error(`素材重名：${name} 同时在 ${this.owner[name]} 和 ${pack} 包里`);
        this.owner[name] = pack; out.push({ name, pack });
      }
    }
    return out;
  }

  // 载一张地图要的素材。onProgress(0..1)。返回 { assets: 名字 → 图, manifest: 名字 → 尺寸等 }
  async load(spec, onProgress = () => {}) {
    const list = await this.resolve(spec), assets = {}, manifest = {};
    let done = 0;
    await Promise.all(list.map(async ({ name, pack }) => {
      if (!this.images[name]) this.images[name] = await platform.loadImage(`${packDir(pack)}${name}.webp`);
      assets[name] = this.images[name]; manifest[name] = this.manifests[pack][name];
      onProgress(++done / list.length);
    }));
    return { assets, manifest };
  }

  // 换章以后，这些图不再要了（下一张地图没有用到的）
  release(keepNames) {
    const keep = new Set(keepNames);
    for (const n of Object.keys(this.images)) if (!keep.has(n)) delete this.images[n];
  }
}
