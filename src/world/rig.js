// 机位：站位 + 拖动看 + 走路时的起伏 + 倾斜手机带来的一点位移。
// 世界里的卡全是稳的，沉浸感来自这里：镜头走动和微微偏转时，远近不同的层错开，这就是视差。
import { THREE } from '../render/gl.js';
import { clamp } from '../core/math.js';
import { config } from '../app/config.js';

function limited(v, d, lo, hi, soft) {
  const room = d > 0 ? hi - v : v - lo;
  const k = d === 0 ? 1 : clamp(room / soft, 0, 1);
  return clamp(v + d * k, lo, hi);
}

export class Rig {
  constructor() {
    this.pos = new THREE.Vector3(0, 1.6, 0);
    this.yaw = 0; this.pitch = 0;          // 站位给的朝向
    this.lookYaw = 0; this.lookPitch = 0;  // 玩家拖出来的偏移
    this.bob = 0; this.sway = 0;           // 走路时的起伏和左右轻晃
    this.walkK = 0; this.walkPhase = 0;    // 自由走动：速度的平滑值、脚步的相位
    this.gx = 0; this.gy = 0;              // 平滑后的手机倾斜
    this.limit = { ...config.look };
  }

  get totalYaw() { return this.yaw + this.lookYaw; }

  // 转头：dYaw、dPitch 已经换算成弧度。
  // 限的是"总朝向"（站位朝向 + 拖出来的偏移）离正前方不超过 limit：转得太偏，纸卡斜着看会严重变形，所以划一个最远范围；
  // 靠近边界时同样的拖动转得越来越少（橡皮筋），顶到头就是顶到头。
  // limit.yawMin：往右最远到哪（负数）。不写就是左右一样远（-limit.yaw）
  look(dYaw, dPitch) {
    const L = this.limit;
    this.lookYaw = limited(this.yaw + this.lookYaw, dYaw, L.yawMin ?? -L.yaw, L.yaw, L.soft) - this.yaw;
    this.lookPitch = limited(this.pitch + this.lookPitch, dPitch, -L.down, L.up, L.soft) - this.pitch;
  }

  update(dt, tiltX, tiltY, camera) {
    const k = Math.min(1, dt * 5);
    this.gx += (tiltX - this.gx) * k; this.gy += (tiltY - this.gy) * k;
    const yaw = this.yaw + this.lookYaw + this.sway, pitch = this.pitch + this.lookPitch;
    camera.position.set(
      this.pos.x + Math.cos(yaw) * this.gx * 0.28,
      this.pos.y + this.bob - this.gy * 0.07,
      this.pos.z - Math.sin(yaw) * this.gx * 0.28,
    );
    camera.rotation.set(pitch + this.gy * 0.012, yaw - this.gx * 0.02, -this.gx * 0.008);
    camera.updateMatrixWorld();
  }
}
