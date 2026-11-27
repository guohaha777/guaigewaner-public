// 转盘：整台布景绕一根竖轴转半圈——朝着你的那一套转到背后去，背后的那一套转到面前来（旋转舞台）。
//
// 纸卡是平的：转到 90 度时每一张都侧成一条线，正好在这一下换成另一面的那一套，不用淡入淡出。
// 两套布景都按"朝着你时在哪"摆好；背面的那一套平时藏着。地上摊着的片（泥坪、土路）也可以上台跟着转，淡入淡出由流程管。
//
//   const tt = new Turntable(world, [x, z]);       轴在哪
//   tt.add(0, card);                               正面的一张卡（转盘在 0 时朝着你）
//   tt.add(1, card, false);                        背面的一张卡；第三个参数：转过来以后要不要显出来
//   tt.addPatch(mesh);                             地上的片跟着转（正面的）；tt.addPatch(mesh, 1) 是背面的：按"转过来以后在哪"铺
//   tt.set(0);                                     全部摆好以后调一次
//
//   tt.begin();                                    要转之前：记下正面这一套现在各在哪、哪些显着
//   tt.prepare(card, true);                        背面的卡，转过来以后要不要显出来（转之前改）
//   await clock.tween(3, (k) => tt.set(Math.PI * k));
//
// 卡在转的时候谁盖住谁跟着远近变（renderOrder 按现在的 z 算）；贴在别的卡上的配件、门洞里的东西跟着宿主一起算。

export class Turntable {
  constructor(world, [px, pz]) {
    this.world = world; this.px = px; this.pz = pz;
    this.sides = [[], []]; this.patches = []; this.byCard = new Map(); this.angle = 0;
  }

  add(side, card, visible = card.group.visible) {
    const g = card.group, m = { card, side, dx: g.position.x - this.px, dz: g.position.z - this.pz, vis: visible, orders: null, shift: 0 };
    this.sides[side].push(m); this.byCard.set(card, m);
    return card;
  }

  addPatch(mesh, side = 0) { this.patches.push({ mesh, side }); }

  // 现在哪一面朝着你
  get front() { return Math.cos(this.angle) >= 0 ? 0 : 1; }

  // 要转之前：正面这一套现在各在哪、哪些显着（流程在它朝着你的时候挪过、藏过的都算数）
  begin() {
    for (const m of this.sides[this.front]) {
      const g = m.card.group;
      m.dx = g.position.x - this.px; m.dz = g.position.z - this.pz; m.vis = g.visible;
    }
  }

  // 背面的一张卡：转过来以后显不显
  prepare(card, visible) { const m = this.byCard.get(card); if (m) m.vis = visible; }

  // 转到 angle（弧度）。0：正面朝着你；π：背面朝着你
  set(angle) {
    this.angle = angle;
    for (let s = 0; s < 2; s++) {
      const a = angle - s * Math.PI, c = Math.cos(a), sn = Math.sin(a), facing = c > 1e-4;
      for (const m of this.sides[s]) {
        const g = m.card.group, z0 = this.pz + m.dz;
        if (!m.orders) m.orders = g.children.map((o) => o.renderOrder);      // 第一次：记下摆好时的层次（卡面、纸芯、门洞的章）
        g.position.x = this.px + m.dx * c + m.dz * sn;
        g.position.z = this.pz - m.dx * sn + m.dz * c;
        g.rotation.y = facing ? a : 0;
        m.shift = g.position.z - z0;
        m.card.setVisible(facing && m.vis);
        m.card.shadowDirty = true;
      }
      for (const m of this.sides[s]) {
        const host = m.card.host && this.byCard.get(m.card.host), d = 4 * (host || m).shift;      // 和 orderOf 一样：远 1 米，早画 4 层
        m.card.group.children.forEach((o, i) => { o.renderOrder = m.orders[i] + d; });
      }
    }
    for (const { mesh, side } of this.patches) {
      const a = angle - side * Math.PI, c = Math.cos(a), sn = Math.sin(a);
      mesh.rotation.y = a;
      mesh.position.set(this.px - (this.px * c + this.pz * sn), 0, this.pz - (-this.px * sn + this.pz * c));
    }
  }
}
