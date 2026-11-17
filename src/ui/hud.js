// 界面层的外壳：把加载页、相机界面、提示、对话和全屏的光影（暗角、纸纹、暖光）攒在一起。
// 加载页不需要世界，所以先建；世界好了再 attachWorld() 把需要世界的那几块接上。
import { HudLayer } from './sprite.js';
import { Loading } from './loading.js';
import { Tips } from './tips.js';
import { CameraUI } from './camera-ui.js';
import { Dialogue } from './dialogue.js';
import { AlbumUI } from './album/album-ui.js';
import { uiLayout } from './layout.js';
import { Stick } from './stick.js';
import { ChapterMenu } from './chapter-menu.js';
import { glowTexture, vignetteTexture, grainTexture } from '../render/procedural.js';
import { THREE, makeTexture } from '../render/gl.js';

export class Hud {
  constructor({ clock, sfx }) {
    this.clock = clock; this.sfx = sfx;
    this.showStick = false;   // 摇杆现在该不该出现（输入层每帧设置）
    this.layer = new HudLayer();
    this.loading = new Loading(this.layer, { clock });
    this.tips = new Tips(this.layer);
    this.camera = null; this.dialogue = null; this.album = null;
    this.showAlbumBtn = false;   // 屏幕角上的相册夹入口现在该不该出现（输入层每帧设置）
    this.stick = new Stick(this.layer);
    this.chapterMenu = new ChapterMenu(this.layer, { sfx });
    this.showChapterBtn = false;   // 左上角的"章节"现在该不该出现（输入层每帧设置）
    // 全屏的光影
    const L = this.layer;
    this.glow = L.sprite(glowTexture(), 1, 1, 1, { add: true, a: 0.2 });
    this.vig = L.sprite(vignetteTexture(), 1, 1, 2, { a: 0.9 });
    const gt = makeTexture(grainTexture(), false); gt.wrapS = gt.wrapT = THREE.RepeatWrapping;
    this.grain = L.sprite(gt, 1, 1, 3, { a: 0.09 });
  }

  // data = { gallery, collection }：相册夹的数据（features/）
  attachWorld(world, manifest, data) {
    this.camera = new CameraUI(this.layer, world, manifest, this);
    this.album = new AlbumUI(this.layer, this, data);
    this.dialogue = new Dialogue(this.layer, world, this);
    if (this.layer.vp) this.layoutAll(this.layer.vp);
  }

  // 换章：界面改看新的世界（相机的对焦测距、字条的锚点），手和相机的贴图换成新世界里的那张
  setWorld(world, manifest, data) {
    if (!this.camera) return this.attachWorld(world, manifest, data);
    this.camera.world = world; this.dialogue.world = world;
    this.camera.hands.mat.uniforms.map.value = world.tex.hands;
  }

  // 相机和相册夹共用一份布局（ui/layout.js）
  layoutAll(vp) {
    const lay = uiLayout(vp);
    this.camera.layout(vp, lay); this.album.layout(vp, lay);
  }

  resize(vp, dpr) {
    const L = this.layer;
    L.resize(vp, dpr);
    L.fill(this.vig); L.fill(this.grain);
    this.grain.mat.uniforms.rep.value.set(vp.W / 200, vp.H / 200);
    this.glow.w = this.glow.h = vp.H * 1.1; this.glow.x = vp.W * 0.5 - vp.ui.w * 0.48; this.glow.y = vp.H * 0.12;
    this.loading.layout(vp); this.stick.layout(vp); this.chapterMenu.layout(vp);
    if (this.camera) this.layoutAll(vp);
  }

  update(dt, t, tilt) {
    this.loading.update(dt);
    this.tips.update(dt, t);
    if (this.camera) this.camera.update(dt, t, tilt);
    if (this.album) this.album.update(dt, this.showAlbumBtn);
    if (this.dialogue) this.dialogue.update(dt, tilt);
    this.stick.update(dt, this.showStick);
    this.chapterMenu.update(dt, this.showChapterBtn);
    this.layer.put();
  }
}
