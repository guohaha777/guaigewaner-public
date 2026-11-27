// 褪色：拍开一段回忆，四周失去颜色，只有和这段回忆有关的东西还亮着；回忆结束，颜色从一个地方漫回来。
// 正篇每一章都用它（V5 的五步里的"褪色"和"颜色回来"），每章只是留颜色的东西不一样。
//
//   const grey = new Greyout(world);        第二个参数可以换褪成的颜色、留颜色的地方：
//                                            { tone: [r, g, b] 旧纸的颜色, hue: 还留几成原色, boxes: [[中心 x, 中心 z, 半宽, 半深], …最多两块] 一直留着颜色的地方, edge: 软边多宽 }
//   grey.keep([老屋, 屋里的东西…]);        这几张卡不褪（卡的参数里写 keep: true 也一样）
//   await grey.fade(clock);                褪下去
//   await grey.bloom(clock, x, z);         颜色从地上的 (x, z) 漫回来，漫满以后一切复原
//
// 怎么褪的：所有带雾的材质共用 SHARED.grey / greyZone（render/shaders.js 的 greyOut）；天不在那套材质里，这里另给它蒙一层灰。
import { THREE, SHARED, ORDER, shader } from '../render/gl.js';
import { GREY_SKY_FS } from '../render/shaders.js';
import { ease, smooth } from '../core/math.js';

const REACH = 420;            // 颜色漫到多远算漫满（米）：比最远的山还远

export class Greyout {
  constructor(world, { tone = [1.0, 0.975, 0.95], hue = 0, boxes = [], edge = 1.2 } = {}) {
    this.world = world; this.kept = []; this.veil = null; this.look = { tone, hue, boxes, edge };
  }

  // 这一章褪成什么样：旧纸的颜色、留颜色的那两块地方（每次褪之前摆一遍：上一章用过别的也不要紧）
  applyLook() {
    const L = this.look, off = [0, 0, -1e4, -1e4];
    SHARED.greyTone.value.set(...L.tone); SHARED.greyHue.value = L.hue; SHARED.greyEdge.value = L.edge;
    SHARED.greyBoxA.value.set(...(L.boxes[0] || off)); SHARED.greyBoxB.value.set(...(L.boxes[1] || off));
  }

  // 这几张卡留着颜色（回忆结束时自动还原）
  keep(cards) { for (const c of cards) { c.setKeep(true); this.kept.push(c); } }

  // 天上蒙的那层灰：照着天的两块网格各做一块，跟着人走。第一次褪色时才建
  skyVeil() {
    if (this.veil) return this.veil;
    const w = this.world, mat = shader(GREY_SKY_FS, { map: { value: w.tex.sky }, rep: { value: w.skySpec.repeat }, amount: { value: 0 }, greyTone: SHARED.greyTone });
    for (const sky of w.skyMeshes) {
      const m = new THREE.Mesh(sky.geometry, mat);
      m.renderOrder = ORDER.sky + 0.5; m.frustumCulled = false; w.scene.add(m);
      w.addFollow(m, w.follow.find((f) => f.obj === sky).off);
    }
    return (this.veil = mat);
  }

  async fade(clock, dur = 1.8) {
    const veil = this.skyVeil();
    this.applyLook();
    SHARED.greyZone.value.set(0, 0, 0, 1);
    await clock.tween(dur, (k) => { SHARED.grey.value = k; veil.uniforms.amount.value = k; }, ease.inOut);
  }

  // 颜色只漫回一小片就停住：以 (x, z) 为中心、半径 r 米以内（比如先漫满屋里，屋外还灰着）。
  // 之后再 bloom 一次，从别的地方漫满整个世界
  async spread(clock, x, z, r, dur = 2.2) {
    const zone = SHARED.greyZone.value;
    await clock.tween(dur, (k) => { zone.set(x, z, r * k, 0.5 + 2.5 * k); }, ease.inOut);
  }

  // 颜色从 (x, z) 漫回来：先慢后快，边缘越漫越宽；天在后半段跟着回来
  async bloom(clock, x, z, dur = 3.6) {
    const veil = this.skyVeil(), zone = SHARED.greyZone.value;
    await clock.tween(dur, (k) => {
      zone.set(x, z, REACH * k * k * k, 2 + 60 * k);
      veil.uniforms.amount.value = 1 - smooth(0.35, 1, k);
    }, ease.lin);
    this.reset();
  }

  reset() {
    SHARED.grey.value = 0; SHARED.greyZone.value.set(0, 0, 0, 1);
    if (this.veil) this.veil.uniforms.amount.value = 0;
    for (const c of this.kept) c.setKeep(false);
    this.kept = [];
  }
}
