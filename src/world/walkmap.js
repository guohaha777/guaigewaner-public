// 能走的地方：一个大矩形边界，里面挖掉几块不能进的（建筑、水、石头）。
// 人是一个圆；碰到时贴着边滑过去，不会卡住。
export class WalkMap {
  // bounds: [x0, z0, x1, z1]（世界坐标，米）；blocks: [{ x0, z0, x1, z1 }]
  // rightEdge：右边界随远近变（可选）：[[z, 最右能走到的 x], ...]，按 z 从大（离镜头身后近）到小（深处）写，中间线性过渡
  constructor(bounds, blocks = [], rightEdge = null) {
    this.rightEdge = rightEdge;
    const [a, b, c, d] = bounds;
    this.b = { x0: Math.min(a, c), x1: Math.max(a, c), z0: Math.min(b, d), z1: Math.max(b, d) };
    this.blocks = blocks.map((k) => ({ x0: Math.min(k.x0, k.x1), x1: Math.max(k.x0, k.x1), z0: Math.min(k.z0, k.z1), z1: Math.max(k.z0, k.z1) }));
  }

  blocked(x, z, r) {
    const b = this.b;
    if (x < b.x0 + r || x > b.x1 - r || z < b.z0 + r || z > b.z1 - r) return true;
    if (this.rightEdge && x > this.rightAt(z) - r) return true;
    for (const k of this.blocks) if (x > k.x0 - r && x < k.x1 + r && z > k.z0 - r && z < k.z1 + r) return true;
    return false;
  }

  rightAt(z) {
    const e = this.rightEdge;
    if (z >= e[0][0]) return e[0][1];
    for (let i = 1; i < e.length; i++) if (z >= e[i][0]) { const k = (z - e[i][0]) / (e[i - 1][0] - e[i][0]); return e[i][1] + (e[i - 1][1] - e[i][1]) * k; }
    return e[e.length - 1][1];
  }

  // 从 (x, z) 往 (dx, dz) 走一步，返回走到的位置（先整步走，不行就分别试 x 和 z，贴着障碍滑）
  step(x, z, dx, dz, r) {
    if (!this.blocked(x + dx, z + dz, r)) return [x + dx, z + dz];
    if (!this.blocked(x + dx, z, r)) return [x + dx, z];
    if (!this.blocked(x, z + dz, r)) return [x, z + dz];
    return [x, z];
  }
}
