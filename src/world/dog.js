// 小狗：全游戏的向导。动作播放、沿路走（Actor）和阿姐是同一套；这里只多了它自己的事：
//
//   react()           被点到：眯起眼，用脸颊蹭一下你的手（nuzzle），再回到刚才的动作
//   placeReflection() 水里的两个倒影
//
// 水里有两个倒影：眼睛看见的是小狗当前这一帧倒过来（LAYER.EYE），
// 相机屏幕里看见的是壮锦织出来的狗纹（LAYER.LENS，独立的 8 帧图集，和喝水的帧一一对应）。
import { THREE, UNIT, LAYER, SHARED, ORDER, shader, fogUniforms } from '../render/gl.js';
import { REFLECT_FS, MOTIF_FS } from '../render/shaders.js';
import { Actor } from './actor.js';

const DOG_M = 0.7 / 376;    // 图集里一个原始像素对应多少米（小跑那一帧里小狗身长约 376 像素 ≈ 0.7 米：村里的小土狗，别比名石还大）
const STRIDE = { run: 1.45, walk: 0.82 };   // 走一个完整步态（8 帧）要几米

export class Dog extends Actor {
  // opts.pool：它喝水的那块水面（地面片的 id）。有水的地图才给，倒影只在那块水上；没有就不做倒影
  constructor(world, manifest, { pool = null } = {}) {
    super(world, 'dog', { prefix: 'dog_', first: 'run', m: DOG_M, stride: STRIDE, card: { core: true, live: true, shadowK: 0.8 } });
    this.reflAmt = 0; this.reflPoint = null; this.water = null; this.reflReal = null;
    if (pool) this.makeReflections(world, manifest, pool);
  }

  // 水里的两个倒影
  makeReflections(world, manifest, poolId) {
    this.drinkRect = new THREE.Vector4(0, 0, 1, 1);
    // 两个倒影都只留在水上：按泉池图的轮廓裁（着色器 waterMask），不会越过池沿落到石岸上
    const pool = world.patches[poolId], mask = world.painting.waterMaskUniforms(world.tex[poolId], pool.rect);
    this.reflReal = new THREE.Mesh(UNIT, shader(REFLECT_FS, { ...mask, map: { value: world.tex.dog_drink }, uTime: SHARED.uTime, opacity: { value: 0 }, uvRect: { value: this.drinkRect } }));
    this.motifRect = new THREE.Vector4(0, 0, 1, 1);
    const cover = world.patches.steps;                       // 盖在水上的石阶/池沿：狗纹只留在它没盖住的水面上（没有这张就不裁）
    this.reflMotif = new THREE.Mesh(UNIT, shader(MOTIF_FS, { ...mask, ...fogUniforms(), map: { value: world.tex.dog_refl }, opacity: { value: 0 }, uvRect: { value: this.motifRect }, uTime: SHARED.uTime,
      coverMap: { value: cover ? world.tex.steps : world.tex[poolId] }, coverRect: { value: new THREE.Vector4(...(cover ? cover.rect : [-10, -10, -9, -9])) } }));   // 狗纹是要找的线索，拍照时不虚化（不读 focus）
    this.reflMotifRect = this.motifRect;
    for (const [m, layer] of [[this.reflReal, LAYER.EYE], [this.reflMotif, LAYER.LENS]]) {
      // 夹在水（ORDER.water）和石阶/池沿（ORDER.steps）之间：池沿自己盖住倒影，不用只靠遮罩切
      m.layers.set(layer); m.renderOrder = (ORDER.water + ORDER.steps) / 2; m.frustumCulled = false; world.scene.add(m);
    }
    this.reflMotif.renderOrder = ORDER.steps + 0.05;            // 狗纹画在石阶上面（自己按石阶的透明度裁），贴岸的线头才不会被整片盖掉
    this.drinkAnim = manifest.dog_drink.anim; this.reflAnim = manifest.dog_refl.anim;
  }

  // 被点到：眯起眼，用脸颊蹭一下你的手，停一小会儿，再回到刚才的动作（走路、喝水的时候不接）
  async react() {
    const s = this.state; if (!s || s.dist || this.reacting) return false;
    this.reacting = true;
    const prev = { name: s.name, opts: { flip: this.flip, loop: s.loop, fps: s.fps, clip: s.clip } };
    await this.playOnce('nuzzle', { flip: -1, fps: 9 });
    const mine = this.state;
    await new Promise((res) => setTimeout(res, 450));
    if (this.state === mine) this.play(prev.name, prev.opts);              // 这期间流程没有接手，才回到原来的动作
    this.reacting = false;
    return true;
  }

  // 水里的倒影：dz 是水边比小狗的脚往镜头方向多出几米
  placeReflection(dz = 0.55) {
    const p = this.position;
    this.water = { x: p.x, z: p.z + dz };
    const A = this.reflAnim, M = DOG_M;
    // 狗纹倒影：图里已经是倒着的、带透视的，锚点（腿端）对准岸边
    const [ax, ay] = A.anchor[0];
    this.reflMotif.scale.set(A.fw * M * this.flip, A.fh * M, 1);
    this.reflMotif.position.set(this.water.x + this.flip * (A.fw / 2 - ax) * M, -(A.fh - ay) * M - 0.04, this.water.z);
    this.reflPoint = new THREE.Vector3(this.water.x, -0.04 - (A.fh - ay) * M * 0.55, this.water.z);
  }

  update(dt) {
    this.tick(dt);
    if (!this.reflReal) return;
    // 倒影的帧跟着小狗喝水的帧；不在喝水时停在最后那一帧淡掉
    if (this.water) {
      const i = this.cur === 'drink' ? this.frameIdx : (this.lastDrink ?? 0);
      if (this.cur === 'drink') this.lastDrink = i;
      const f = this.drinkAnim.frames[i], A = this.drinkAnim, M = DOG_M;
      this.drinkRect.set(f[0], 1 - (f[1] + f[3]), f[2], f[3]);
      const [ax, ay] = A.anchor[i], fl = this.flip;
      this.reflReal.scale.set(A.fw * M * fl, -A.fh * M, 1);                                    // 倒挂：脚在上，头在下
      this.reflReal.position.set(this.water.x + fl * (A.fw / 2 - ax) * M, (A.fh - ay) * M - 0.03, this.water.z);
      const g = this.reflAnim.frames[i % 8]; this.reflMotifRect.set(g[0], 1 - (g[1] + g[3]), g[2], g[3]);
    }
    this.reflReal.material.uniforms.opacity.value = this.reflAmt;
    this.reflMotif.material.uniforms.opacity.value = this.reflAmt;
  }
}
