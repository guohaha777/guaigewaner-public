// 暗场：跟着人走进门里的那一下，屋里的暗盖满画面；盖满时把镜头换到屋里，再亮起来。
// 不是黑屏：颜色是老屋里的暗（带一点茄紫的深棕），手和相机还在画面里，字也照常出。
//
//   const veil = new Veil(hud.layer);
//   await veil.close(clock); 换地方; await veil.open(clock); veil.dispose();
import { ease, lerp } from '../core/math.js';

export class Veil {
  constructor(layer, color = '#2b1d22') {
    this.layer = layer;
    this.sp = layer.solid(color, 19, 0);              // 压在世界上面、手和相机下面
  }

  to(clock, a, dur) {
    const a0 = this.sp.a;
    return clock.tween(dur, (k) => { this.sp.a = lerp(a0, a, k); this.layer.fill(this.sp); }, ease.inOut);
  }
  close(clock, dur = 0.7) { return this.to(clock, 1, dur); }
  open(clock, dur = 0.8) { return this.to(clock, 0, dur); }

  dispose() {
    const s = this.sp;
    s.a = 0; s.mesh.visible = false; this.layer.scene.remove(s.mesh);
    s.mat.uniforms.map.value.dispose(); s.mat.dispose();
    this.layer.sprites = this.layer.sprites.filter((x) => x !== s);
  }
}
