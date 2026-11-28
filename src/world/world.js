// 纸卡世界：容器 + 通用的摆放方法。不认识任何一张具体的地图——地图的数据和角色在 maps/ 里。
//
// 一张地图要做的事：
//   world.addStanding(...) 摆立着的卡（按原图像素） / world.addPatch(...) 摊地面片 / world.addCard(...) 按世界坐标摆
// 两种卡：场景卡脚踩在地上（y = 0）；配件贴在某张场景卡上（addStanding 的 on），和它同一层、跟着它一起立起来和躺下。
// 配件还可以放在那张卡的后面（behind：往里几米）：门洞后面的屋内——后墙、箱子、人。走动时和门框前后错开，门里就有了深度。
// 每张地图一个 World（自己的场景、相机、参考相机）；换章时新建一个，旧的 dispose() 掉。
import { THREE, LAYER, SHARED, ORDER, UNIT, makeTexture, orderOf } from '../render/gl.js';
import { Card, cardMaterial } from '../render/card.js';
import { buildGround, groundPatch } from '../render/ground.js';
import { Painting } from './painting.js';
import { Rig } from './rig.js';
import { platform } from '../platform/index.js';

const _v = new THREE.Vector3();
const focusRay = new THREE.Raycaster();

// 每张贴图缩成 40×40 的透明度表：判断一条视线是不是真的打在东西上（不是打在透明的空处）
const masks = new WeakMap();
function maskOf(img) {
  let m = masks.get(img);
  if (!m) {
    const c = platform.createCanvas(40, 40), g = c.getContext('2d');
    g.drawImage(img, 0, 0, 40, 40);
    const d = g.getImageData(0, 0, 40, 40).data; m = new Uint8Array(1600);
    for (let i = 0; i < 1600; i++) m[i] = d[i * 4 + 3];
    masks.set(img, m);
  }
  return m;
}

function opaqueAt(card, u, v) {
  const mask = maskOf(card.mat.uniforms.map.value.image);
  return mask[Math.min(39, Math.floor((1 - v) * 40)) * 40 + Math.min(39, Math.floor(u * 40))] > 50;
}

export class World {
  // painting：这张地图的参考相机（world/painting.js），按原图像素摆东西都靠它
  // sky：天用哪张图、绕一圈重复几次（{ tex, repeat }，不写就是序章的晨空）
  constructor(assets, manifest, painting = new Painting(), sky = {}) {
    this.manifest = manifest; this.painting = painting; this.skySpec = { tex: 'sky', repeat: 2, ...sky };
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(60, 0.5, 0.1, 9000);
    this.camera.rotation.order = 'YXZ';
    this.camera.layers.enable(LAYER.EYE);                  // 眼睛看见的
    this.lensCam = this.camera.clone();                    // 相机屏幕里看见的：同一个世界换一层
    this.lensCam.layers.set(LAYER.BASE); this.lensCam.layers.enable(LAYER.LENS);
    this.rig = new Rig();
    this.cards = {}; this.list = []; this.patches = {}; this.clouds = []; this.follow = [];
    this.attached = [];                                    // 贴在别的卡上的配件：{ card, host, off, rise }
    this.tex = {};
    this.t = 0;
    this.vp = null;
    for (const k in assets) this.tex[k] = makeTexture(assets[k]);
    this.addBackdrop();
  }

  // ---------- 摆放 ----------
  // 按世界坐标摆一张卡
  addCard(id, texName, o) {
    const c = new Card(this, id, this.tex[texName], o);
    this.cards[id] = c; this.list.push(c);
    return c;
  }

  // 按原图像素摆一张立着的卡：at = [u, v, pw]（脚的位置，和在原图里的宽）。
  // 想按真实大小摆，写 wm（宽，米）代替 pw；dx / dz 是在脚的位置上再挪几米（x 向右，z 向远处为负）。
  // lift 抬高几米；liftPx 抬高"原图里的几个像素"（挂在墙上、放在廊上的东西：脚落在房子的地面线上，再抬到原图里它在的高度）。
  // 原图够不到的地方（镜头身后、画外），写 pos = [x, z]（世界坐标，米）代替 at，配 wm。
  // on：贴在哪张卡上（那张卡的 id，要先摆）。挂在墙上、放在廊上、靠在柱脚的配件用它：at / lift 还是写"从参考机位看它在哪"，
  // 深度改成和那张卡同一层（看上去的位置和大小不变），并且跟着那张卡一起立起来、躺下。不写 on 的卡都应该脚踩地（lift 为 0）。
  // behind：和 on 一起写，配件不贴在那张卡的面上，而是在它后面几米（屋里的后墙、箱子）。只画在它的后面：透过门洞、窗洞才看得见。
  addStanding(spec) {
    const { id, tex, at, pos, wm, dx = 0, dz = 0, anchor = 0.5, elev = 0, lift = 0, liftPx = 0, on, behind = 0, ...style } = spec;
    if (pos) {                                       // 按世界坐标：on 的配件直接放到宿主那一层（z 换成宿主的），x / 高度照写的来
      const o = { ...style, x: pos[0] + dx + (0.5 - anchor) * wm, y: elev + lift, z: pos[1] + dz, w: wm };   // anchor：接地点在图上的横向比例（树干不在图中间时）
      return on ? this.addAttached(id, tex, o, on, { onGround: !lift, direct: true, behind }) : this.addCard(id, tex, o);
    }
    const [u, v, pw] = at, p = this.painting.standing(u, v, pw || 100, { anchor, elev });
    const o = { ...style, x: p.x + dx, y: p.y + lift + liftPx * p.px, z: p.z + dz, w: wm ?? p.w };
    // 素材记了 foot（底边线比整张图的底边高多少，占图高的比例）：下沉这么多，让底边线（柱脚、墙脚）落在地上
    const foot = this.manifest[tex]?.foot;
    if (foot && !on) { o.footDrop = foot * o.w * this.manifest[tex].h / this.manifest[tex].w; o.y -= o.footDrop; }
    return on ? this.addAttached(id, tex, o, on, { onGround: !lift && !liftPx, behind }) : this.addCard(id, tex, o);
  }

  // 贴在 hostId 那张卡上的配件：比它靠前一点点（后摆的压在先摆的上面），跟着它立起来、躺下
  // onGround：配件是脚踩地的（没写 lift）：挪到宿主那一层以后脚还是在地面上，不跟着视线缩放高度
  // direct：o 已经是世界坐标（addStanding 的 pos），只把深度换成宿主那一层
  // behind：在宿主后面几米（屋里）。画在宿主之前、越靠里越先画；不投影子
  addAttached(id, tex, o, hostId, { onGround = false, direct = false, behind = 0 } = {}) {
    const host = this.cards[hostId];
    if (!host) throw new Error(`${id}：要贴的 ${hostId} 还没摆（on 指的卡要写在它前面）`);
    const n = this.attached.filter((a) => a.host === host).length, inner = behind > 0;
    const z = inner ? host.o.z - behind : host.o.z + 0.05 + 0.004 * n;
    const placed = direct ? { ...o, z } : this.painting.onPlane(o, z);
    if (onGround || direct) placed.y = o.y;
    else placed.y -= host.o.footDrop || 0;          // 宿主为了柱脚落地下沉了多少，挂在它上面的东西（布、木箱）跟着下沉
    if (inner) { placed.order = o.order ?? this.innerOrder(hostId, behind) + 0.001 * n; placed.shadow = o.shadow ?? false; }
    const card = this.addCard(id, tex, placed);
    card.host = host;
    if (inner && host.portal) this.throughPortal(card.mat);
    this.attached.push({ card, host, off: card.group.position.clone().sub(host.group.position), rise: 1, inner });
    return card;
  }

  // 门洞：hostId 这张卡上的一个矩形洞（[左, 下, 右, 上]，世界坐标的米，在卡的面上）。给了门洞，这张卡后面的东西（behind 的配件、屋里的光）
  // 就只从洞里看得见：站得再偏，屋里的墙也不会从屋角外面露出来。做法是模板缓冲：画屋里之前先在洞的位置盖个章，画完再擦掉。
  addPortal(hostId, [x0, y0, x1, y1]) {
    const host = this.cards[hostId], hp = host.group.position, base = host.mesh.renderOrder;
    const geo = new THREE.PlaneGeometry(x1 - x0, y1 - y0).translate((x0 + x1) / 2 - hp.x, (y0 + y1) / 2 - hp.y, 0);
    const stamp = (ref, order) => {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
        colorWrite: false, depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide,
        stencilWrite: true, stencilRef: ref, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp,
      }));
      m.renderOrder = order; m.frustumCulled = false; host.group.add(m);            // 挂在宿主身上：跟着它一起立起来、躺下
    };
    stamp(1, base - 1); stamp(0, base - 0.02);                                      // 屋里的层次都在这两层之间（innerOrder）
    host.portal = true;
    for (const a of this.attached) if (a.host === host && a.inner) this.throughPortal(a.card.mat);
  }

  // 让一个材质只从门洞里画出来（屋里的卡自动会；屋里的光由地图自己调一下）
  // on = false：恢复成哪里都画得出来（角色从屋里走出来以后）
  throughPortal(mat, on = true) { mat.stencilWrite = on; mat.stencilRef = 1; mat.stencilFunc = on ? THREE.EqualStencilFunc : THREE.AlwaysStencilFunc; mat.needsUpdate = true; }

  // 屋里的东西画在第几层：夹在"宿主的前一层"和宿主之间（别的卡插不进来），越靠里越先画。屋里的光也按它排（见地图的 index.js）
  innerOrder(hostId, behind) { return this.cards[hostId].mesh.renderOrder - 1 + 0.9 / (1 + behind); }

  // 配件跟着它贴的那张卡转：那张卡绕自己的脚躺下 / 立起来，配件在它的面上，位置跟着转过去。
  // 屋里的配件（inner）：宿主躺着时收进它的面里，立起来才退到后面——躺着的那一刻不会有东西沉到地面以下
  followHosts() {
    for (const a of this.attached) {
      if (a.rise === a.host.rise) continue;
      const k = a.rise = a.host.rise, ang = (k - 1) * Math.PI * 0.5, c = Math.cos(ang), s = Math.sin(ang), f = a.host.group.position, o = a.off;
      const oz = a.inner ? o.z * k : o.z;
      a.card.group.position.set(f.x + o.x, f.y + o.y * c - oz * s, f.z + o.y * s + oz * c);
      a.card.rise = k;
    }
  }

  // 把一张出图摊在地上
  addPatch(spec) {
    const { id, tex, rect, ...opts } = spec;      // rect：原图像素；或者 floor：世界坐标的矩形 [x0, z0, x1, z1]（米）
    if (opts.repeat) this.tex[tex].wrapS = this.tex[tex].wrapT = THREE.MirroredRepeatWrapping;      // 要重复铺的图：镜像着接，没有接缝
    const m = groundPatch(this.painting, this.tex[tex], rect, opts);
    this.scene.add(m); this.patches[id] = { mesh: m, rect, water: !!opts.water };
    return m;
  }

  // ---------- 天、云、垫底的地 ----------
  addBackdrop() {
    const S = this.scene;
    // 天：一圈围着人的圆筒，贴着晨空（左右镜像着接起来，没有缝）；上面再套一圈只取最上一行颜色的"天顶"，
    // 抬头也不会到头。天和地都跟着人走（addFollow），所以人永远走不到、转不到它们的边。
    // 天的最上面渐渐化成一个纯色，天顶就用这个纯色：接缝处没有任何分界
    const img = this.tex[this.skySpec.tex].image, cv = platform.createCanvas(img.width, img.height), g = cv.getContext('2d');
    g.drawImage(img, 0, 0);
    const top = g.getImageData(0, 0, img.width, 6).data; let r = 0, gg = 0, b = 0;
    for (let i = 0; i < top.length; i += 4) { r += top[i]; gg += top[i + 1]; b += top[i + 2]; }
    const n = top.length / 4, topCol = `rgb(${Math.round(r / n)},${Math.round(gg / n)},${Math.round(b / n)})`;
    const gr = g.createLinearGradient(0, 0, 0, img.height * 0.4);
    gr.addColorStop(0, topCol); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, img.width, img.height * 0.4);
    this.tex.sky = makeTexture(cv, false);
    this.tex.sky.wrapS = THREE.MirroredRepeatWrapping; this.tex.sky.repeat.set(this.skySpec.repeat, 1);   // 镜像着接，没有缝
    const skyMat = new THREE.MeshBasicMaterial({ map: this.tex.sky, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
    const sky = new THREE.Mesh(new THREE.CylinderGeometry(400, 400, 420, 64, 1, true), skyMat);
    sky.renderOrder = ORDER.sky; sky.frustumCulled = false; S.add(sky); this.addFollow(sky, [0, 120, 0]);
    this.skyMeshes = [sky];                                // 天的两块网格（圆筒、天顶）：回忆褪色时照着它们给天蒙一层灰（features/greyout.js）
    const capGeo = new THREE.CylinderGeometry(400, 400, 4000, 48, 1, false);     // 带顶盖，抬头到头也是天的颜色
    const uv = capGeo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5, 0.9995);   // 整块都取天最上面那一行（已经是纯色）
    const cap = new THREE.Mesh(capGeo, skyMat); cap.renderOrder = ORDER.sky; cap.frustumCulled = false; S.add(cap); this.addFollow(cap, [0, 326 + 2000, 0]);   // 比天的上沿低 4 米，压住接缝
    this.skyMeshes.push(cap);
    // 云：自己慢慢飘
    const cl = [[-90, 62, -330, 150, 0.0], [50, 95, -340, 190, 0.1], [210, 70, -320, 130, 0.07], [-230, 100, -345, 170, 0.12], [20, 48, -300, 110, 0.05],
      [420, 84, -335, 160, 0.09], [-480, 72, -330, 140, 0.04], [640, 110, -345, 180, 0.11], [-700, 96, -340, 160, 0.06], [880, 66, -325, 130, 0.08], [-920, 104, -345, 170, 0.1]];
    const cloud = this.skySpec.clouds || 'clouds';         // 飘着的云用哪张图（不写就是序章包里那张）
    for (const [x, y, z, w, speed] of cl) {
      const m = new THREE.Mesh(UNIT, cardMaterial(this.tex[cloud], { fogMax: 0, mistK: 0, opacity: 0.96, ao: 1 }));
      const h = (w * this.manifest[cloud].h) / this.manifest[cloud].w;
      m.scale.set(w, h, 1); m.position.set(x, y, z); m.renderOrder = ORDER.cloud; m.frustumCulled = false; S.add(m);
      this.clouds.push({ m, x, speed: 0.5 + speed * 5 });
    }
    const ground = buildGround(); S.add(ground); this.addFollow(ground, [0, 0, -1200]);
  }

  // 让一件东西跟着人走（保持相对位置不变）：天、地、天边的雾——这样人永远走不到、转不到它们的边
  addFollow(obj, off) { this.follow.push({ obj, off }); obj.position.set(...off); }

  // ---------- 每帧 ----------
  update(dt, t, tilt) {
    this.t = t; SHARED.uTime.value = t;
    if (this.attached.length) this.followHosts();
    for (const c of this.list) c.update(dt);
    for (const c of this.clouds) c.m.position.x = ((c.x + t * c.speed + 1200) % 2400) - 1200;
    for (const k in this.patches) {
      const p = this.patches[k]; if (!p.water) continue;
      p.mesh.material.uniforms.tilt.value.set(tilt.gx, tilt.gy);
    }
    this.rig.update(dt, tilt.gx, tilt.gy, this.camera);
    const cp = this.camera.position;
    for (const f of this.follow) f.obj.position.set(cp.x + f.off[0], f.off[1], cp.z + f.off[2]);
  }

  setViewport(vp) {
    this.vp = vp;
    this.camera.aspect = vp.aspect; this.camera.fov = vp.vfov; this.camera.updateProjectionMatrix();
  }

  // 取景相机：看的是主画面里的一块区域（放大）
  frameCamera(region) {
    const c = this.lensCam, m = this.camera, { W, H } = this.vp;
    c.position.copy(m.position); c.quaternion.copy(m.quaternion); c.fov = m.fov; c.aspect = m.aspect; c.near = m.near; c.far = m.far;
    c.setViewOffset(W, H, region.x, region.y, region.w, region.h);
    c.updateMatrixWorld();
    return c;
  }

  // 世界里的一个点落在屏幕哪里（左上为原点）
  toScreen(p) {
    const { W, H } = this.vp;
    _v.copy(p).project(this.camera);
    return { x: (_v.x * 0.5 + 0.5) * W, y: (-_v.y * 0.5 + 0.5) * H, front: _v.z < 1 };
  }

  // 屏幕上 (x, y) 这一点看过去，最近的东西离相机多远（米）。对焦用：打到卡就是卡的距离，打到地面就是地面的距离；
  // 什么都没打到（天空）返回 null——对着天空对焦没有意义，调用的人保持上一次的对焦距离
  depthAt(px, py) {
    const { W, H } = this.vp, o = this.camera.position;
    const dir = _v.set((px / W) * 2 - 1, -(py / H) * 2 + 1, 0.5).unproject(this.camera).sub(o).normalize();
    let best = 150;
    if (dir.y < -1e-4) best = Math.min(best, -o.y / dir.y);
    if (Math.abs(dir.z) > 1e-4) {
      focusRay.set(o, dir);
      for (const c of this.list) {
        if (!c.group.visible || c.rise < 0.9) continue;
        if (c.o.footprint || c.o.surface) {
          c.mesh.updateWorldMatrix(true, false);
          focusRay.far = best;
          for (const hit of focusRay.intersectObject(c.mesh, true)) {
            if (hit.distance > 0.3 && opaqueAt(c, hit.uv.x, hit.uv.y)) { best = hit.distance; break; }
          }
          continue;
        }
        const g = c.group.position, t = (g.z - o.z) / dir.z;
        if (t <= 0.3 || t >= best) continue;
        let lx = (o.x + dir.x * t - g.x) / c.w, ly = (o.y + dir.y * t - (g.y + c.sink)) / c.h;
        if (lx < -0.5 || lx > 0.5 || ly < 0 || ly > 1) continue;
        if (c.flip < 0) lx = -lx;
        if (c.animData) { best = t; continue; }                         // 图集动画（小狗）：按外框算
        if (opaqueAt(c, lx + 0.5, ly)) best = t;
      }
    }
    return best >= 149 ? null : Math.max(0.8, best);
  }

  // 用完了（换章）：放掉显存里的贴图、几何和材质。keep 里的贴图名不放（界面还在用的，比如手和相机）
  dispose(keep = []) {
    const shared = new Set([UNIT]), kept = new Set(keep.map((k) => this.tex[k]));
    this.scene.traverse((o) => {
      if (o.geometry && !shared.has(o.geometry)) o.geometry.dispose();
      const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      for (const m of mats) {
        for (const u of Object.values(m.uniforms || {})) if (u && u.value && u.value.isTexture && !kept.has(u.value)) u.value.dispose();   // 雾带、光束这些程序画的贴图也放掉
        if (m.map && !kept.has(m.map)) m.map.dispose();
        m.dispose();
      }
    });
    for (const k in this.tex) if (!keep.includes(k)) this.tex[k].dispose();
    this.scene.clear(); this.list = []; this.cards = {}; this.patches = {}; this.attached = [];
  }

  // 点到了哪张卡（只算指定的几张）
  pick(x, y, ids) {
    for (const id of ids) {
      const c = this.cards[id]; if (!c || !c.group.visible) continue;
      const g = c.group.position;
      const a = this.toScreen(new THREE.Vector3(g.x - c.w * 0.36, g.y + c.h * 0.9, g.z)), b = this.toScreen(new THREE.Vector3(g.x + c.w * 0.36, g.y + c.h * 0.08, g.z));
      if (a.front && x > a.x && x < b.x && y > a.y && y < b.y) return c;
    }
    return null;
  }
}

export { THREE, orderOf };
