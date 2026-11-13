// 门口伸出来招手的那只手：从木楼的门里伸出来，袖子被门框裁掉（clipX）。
// 序章里场景没有人，只有这一只手。
import { THREE, UNIT } from '../render/gl.js';
import { cardMaterial } from '../render/card.js';

export class DoorHand {
  // house: 那栋楼的 Card；door: { fx, fy } 门框右沿占楼图宽、高的比例
  constructor(world, manifest, house, door) {
    const jambX = house.o.x + (door.fx - 0.5) * house.w, doorY = (house.o.y || 0) + (1 - door.fy) * house.h;
    this.anchor = new THREE.Vector3(jambX - 0.25, doorY + 0.35, house.o.z + 0.1);   // 说话的线从这里拉出来
    const ww = 1.3, wh = (ww * manifest.wave.h) / manifest.wave.w;
    this.mat = cardMaterial(world.tex.wave, { lit: 0.4, ao: 1, fogMax: 0.1 });
    this.mat.uniforms.clipX.value = jambX;
    const mesh = new THREE.Mesh(UNIT, this.mat);
    mesh.scale.set(ww, wh, 1); mesh.position.set(-0.42 * ww, -0.3 * wh, 0);
    mesh.renderOrder = house.mesh.renderOrder + 1; mesh.frustumCulled = false;
    this.group = new THREE.Group(); this.group.add(mesh);
    this.home = new THREE.Vector3(jambX, doorY - 0.25, house.o.z + 0.1);
    this.group.position.copy(this.home);
    this.out = 0; this.swing = 0; this.reach = 1.3;
    world.scene.add(this.group);
    this.update();
  }

  update() {
    this.group.position.x = this.home.x + (1 - this.out) * this.reach * 1.1 - this.out * 0.05;
    this.group.rotation.z = -0.32 * this.out + this.swing;
    this.group.visible = this.out > 0.001;
  }
}
