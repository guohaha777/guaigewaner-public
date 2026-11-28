// 着色器：卡片、影子、地面片、泉水、倒影、雾带、光束。
// 光的原则：物件自己的明暗已经画在图上；这里只补"场景级"的东西——
// 一块暖光、空气和雾、靠地的暗一点、水面上会动的光。

export const NOISE = `
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }`;

// 村口那一块被太阳照到的地方：中心偏向名石和泉水
export const LIGHT = `
float lightPool(vec2 xz){ return 1.0 - smoothstep(0.0, 1.0, length((xz - vec2(1.0, -6.0)) / vec2(10.0, 12.0))); }`;

// 雾，三种叠在一起取最浓的：
//   远：越远越淡（空气）
//   侧：离开主场景（mist 给的中心和半径）就慢慢化进雾里——画外不用再摆东西，高处的树梢会从雾里露出来
//   低：贴着地面的雾，越远越厚——远处的地面、房脚、山脚都浸在雾里，山从雾上冒出来
export const FOG = `
uniform vec3 fogCol; uniform float fogNear; uniform float fogFar; uniform float fogMax; uniform vec4 mist; uniform float mistK; uniform vec2 focus; uniform vec3 lowFog;
uniform float grey; uniform vec4 greyZone; uniform float keep;
uniform vec3 greyTone; uniform float greyHue; uniform vec4 greyBoxA; uniform vec4 greyBoxB; uniform float greyEdge;
uniform vec4 tod; uniform vec3 lampPos;
// 时辰（第二章的褪色不是变灰，是天黑了）：傍晚压暗一点、带一点旧玫瑰色；夜里沉进带梅紫的靛黑，几乎没有颜色；
// 那盏灯照到的地方，原来的颜色带着暖意回来。keep 的东西不受影响
vec3 timeOfDay(vec3 c, vec3 w){
  float on = (tod.x + tod.y) * (1.0 - keep);
  if (on <= 0.0) return c;
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  vec3 dusk = mix(vec3(l), c, 0.72) * vec3(0.96, 0.76, 0.78) + vec3(0.035, 0.0, 0.02);
  // 夜（蓝夜橘灯，2026-11-21 试的一版；原来是 mix(vec3(l), c, 0.22) * vec3(0.25, 0.21, 0.35) + vec3(0.035, 0.024, 0.055) 的梅紫黑）：
  // 明暗照一条蓝色的阶梯走——暗处是带紫的群青，中间是钴蓝，亮处是泛白的长春花蓝；原来的颜色留三成，绿的偏青、红的偏紫
  vec3 ramp = l < 0.5 ? mix(vec3(0.07, 0.055, 0.24), vec3(0.13, 0.19, 0.56), l * 2.0) : mix(vec3(0.13, 0.19, 0.56), vec3(0.4, 0.47, 0.86), l * 2.0 - 1.0);
  vec3 night = mix(ramp, c * vec3(0.42, 0.5, 0.98), 0.3);
  vec3 n = mix(mix(c, dusk, tod.x), night, tod.y);
  vec3 dl = w - lampPos; dl.y *= dl.y > 0.0 ? 1.9 : 0.7;                     // 灯吊在檐下：往上照得少，往下铺开
  float d2 = dot(dl, dl), lit = tod.z * exp(-d2 / (tod.w * tod.w));
  n = mix(n, c * vec3(1.14, 0.88, 0.54) + vec3(0.05, 0.02, 0.0), clamp(lit, 0.0, 1.0));
  n += vec3(0.36, 0.14, 0.02) * tod.z * tod.y * exp(-d2 / (tod.w * tod.w * 3.0)) * (1.0 - clamp(lit, 0.0, 1.0)) * (0.35 + l);   // 灯光往外泛开的一圈橘色：蓝里透出一点暖，离得越远越淡
  return mix(c, n, 1.0 - keep);
}
// 褪色（回忆）：褪成旧纸的颜色（greyTone：默认带一点暖的灰），亮部略压、暗部略提；greyZone 圆里的颜色先回来；
// greyBoxA / greyBoxB 两块方地里一直留着颜色（地和立在上面的东西）；keep 的东西不褪
float outBox(vec2 p, vec4 b){ return smoothstep(0.0, greyEdge, length(max(abs(p - b.xy) - b.zw, 0.0))); }
vec3 greyOut(vec3 c, vec3 w){
  c = timeOfDay(c, w);
  float g = grey * (1.0 - keep);
  if (g <= 0.0) return c;
  g *= smoothstep(greyZone.z - greyZone.w, greyZone.z, distance(w.xz, greyZone.xy));
  g *= outBox(w.xz, greyBoxA) * outBox(w.xz, greyBoxB);
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  vec3 paper = mix(vec3(l) * greyTone * 0.86 + 0.06, c, greyHue);
  return mix(c, paper, g);
}
// 景深：离对焦的距离差得越多（按倍数算），贴图取越糊的一层。
// 要自然：差一倍以内都算清楚（景深够宽），再远才慢慢虚，最多虚 2.4 级——再多就成了一块块的色块
float dofBias(vec3 w){
  if (focus.y <= 0.0) return 0.0;
  float d = distance(w, cameraPosition);
  return min(2.4, focus.y * max(0.0, abs(log2(max(d, 0.6) / max(focus.x, 0.6))) * 1.5 - 0.8));
}
float fogAmount(vec3 w){
  float dist = distance(w, cameraPosition);
  float far = smoothstep(fogNear, fogFar, dist) * fogMax;
  float side = smoothstep(mist.z, mist.w, length((w.xz - mist.xy) / vec2(1.0, 3.4))) * mistK;   // 往村子深处放得很长：进深留给贴地的雾
  side *= 1.0 - 0.45 * smoothstep(1.5, 9.0, w.y);
  float low = smoothstep(lowFog.x, lowFog.y, dist) * (1.0 - smoothstep(0.0, 3.5 + dist * 0.1, w.y)) * lowFog.z;
  return clamp(max(max(far, side), low), 0.0, 1.0);
}`;

// ---------- 卡片 ----------
// 立着的纸。草木可以摆动梢头，但脚是钉死的：位移乘 uv.y² ，贴地的那一排顶点永远不动。
export const CARD_VS = `
uniform float uTime; uniform float uSway; uniform float uPhase; uniform vec4 uvRect;
varying vec2 vUv; varying vec2 vTex; varying vec3 vW;
void main(){
  vUv = uv; vTex = uvRect.xy + uv * uvRect.zw;                       // vUv 是这张卡自己的 0..1；vTex 是在贴图里取哪一块（图集里的一帧）
  vec3 p = position;
  #ifdef PIN_SWAY_TOP
    float k = (1.0 - uv.y) * (1.0 - uv.y);
  #else
    float k = uv.y * uv.y;
  #endif
  p.x += (sin(uTime * 1.25 + uPhase + uv.y * 2.0) + 0.35 * sin(uTime * 2.7 + uPhase * 1.7)) * uSway * k;
  vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export const CARD_FS = `
uniform sampler2D map; uniform vec3 tint; uniform vec3 shadeCol;
uniform float shade; uniform float fog; uniform float opacity; uniform float core; uniform float lit; uniform float ao; uniform float clipX;
${FOG}
varying vec2 vUv; varying vec2 vTex; varying vec3 vW;
void main(){
  if (vW.x > clipX) discard;
  float f = clamp(fog + fogAmount(vW), 0.0, 1.0);
  vec4 t = texture2D(map, vTex, f * 3.2 + dofBias(vW));                   // 在雾里的、对焦以外的东西变虚
  float a = t.a * opacity;
  if (a < 0.004) discard;
  vec3 c = t.rgb / max(t.a, 0.0001);
  c *= tint;
  c *= mix(ao, 1.0, smoothstep(0.0, 0.2, vUv.y));                      // 靠近地面的一段压暗，卡才站得住
  c = mix(c, c * shadeCol, shade);                                       // 背光：往茄紫里压
  c += lit * vec3(0.08, 0.06, 0.025) * smoothstep(0.15, 1.0, vUv.y);    // 受光面提一点暖
  c = greyOut(c, vW);                                                    // 回忆里褪色
  c = mix(c, fogCol, f);                                                 // 空气和雾
  c = mix(c, vec3(0.96, 0.93, 0.86), core);                              // 纸芯
  a *= 1.0 - smoothstep(0.86, 1.0, f) * 0.85;                            // 雾最浓处连轮廓也淡掉
  gl_FragColor = vec4(c * a, a);
}`;

// 影子：卡的轮廓顺着太阳方向投到地上。贴着脚的地方深，越远越淡
export const SHADOW_FS = `
uniform sampler2D map; uniform float opacity; uniform vec4 uvRect; varying vec2 vUv; varying vec3 vW; ${FOG}
void main(){
  vec2 q = uvRect.xy + vUv * uvRect.zw, e = (0.006 + 0.03 * vUv.y) * uvRect.zw;
  float a = texture2D(map, q).a * 2.0 + texture2D(map, q + vec2(e.x, 0.)).a + texture2D(map, q - vec2(e.x, 0.)).a
          + texture2D(map, q + vec2(0., e.y)).a + texture2D(map, q - vec2(0., e.y)).a;
  a = a / 6.0 * opacity * mix(0.55, 0.16, vUv.y) * (1.0 - fogAmount(vW));   // 雾里的影子跟着淡
  a *= 1.0 - 0.45 * tod.x - 0.45 * tod.y;                                    // 傍晚影子淡一半，夜里没有太阳的影子
  gl_FragColor = vec4(vec3(0.16, 0.08, 0.2) * a, a);
}`;

// ---------- 地面 ----------
// 垫底的那张纸：暖灰的石板底色，村口中心被太阳照亮，往远处、往两侧浸进雾里
export const ISLAND_FS = `
varying vec3 vW; ${NOISE} ${LIGHT} ${FOG}
void main(){
  float p = lightPool(vW.xz);
  vec3 c = mix(vec3(0.60, 0.54, 0.54), vec3(0.72, 0.66, 0.62), p);          // 和石板的平均色接近，片与片之间不露底
  c = mix(c, vec3(0.56, 0.63, 0.50), smoothstep(-12.0, -30.0, vW.z));      // 村里往后是草地
  c *= 0.94 + 0.08 * vnoise(vW.xz * 1.7) + 0.05 * vnoise(vW.xz * 9.0);     // 纸的浓淡
  c = greyOut(c, vW);
  c = mix(c, fogCol, fogAmount(vW));
  gl_FragColor = vec4(c, 1.0);
}`;

// 摊在地上的出图（石板、石阶）。图本身带光，这里只加村口那块暖光和雾
export const PATCH_FS = `
uniform sampler2D map; uniform float opacity; uniform vec3 tint; uniform vec4 flatCol;
varying vec2 vUv; varying vec3 vW; ${LIGHT} ${FOG}
void main(){
  float f = fogAmount(vW);
  vec4 t = texture2D(map, vUv, f * 2.0 + dofBias(vW));
  float a = t.a * opacity; if (a < 0.004) discard;
  vec3 c = mix(t.rgb / max(t.a, 0.0001) * tint, flatCol.rgb, flatCol.a);
  float p = lightPool(vW.xz);
  c = mix(c * vec3(0.92, 0.88, 0.92), c * vec3(1.07, 1.03, 0.95), smoothstep(0.0, 0.6, p));
  c = greyOut(c, vW);
  c = mix(c, fogCol, f);
  a *= 1.0 - smoothstep(0.8, 1.0, f);
  gl_FragColor = vec4(c * a, a);
}`;

// 泉水：图上的水，加上会动的东西——
//   水纹微微晃 · 成片的碎光（太阳照到的那一带才有，一闪一闪，大的带十字星芒）
//   沿岸一圈浅色的水线 · 小狗喝水处的涟漪
export const WATER_FS = `
uniform sampler2D map; uniform float opacity; uniform float uTime; uniform vec3 rip; uniform vec2 tilt; uniform float sparkle;
varying vec2 vUv; varying vec3 vW; ${NOISE} ${LIGHT} ${FOG}
float glints(vec2 uv, vec2 scale, float t){
  vec2 g = uv * scale, id = floor(g), q = fract(g);
  float h = hash(id);
  vec2 o = vec2(hash(id + 3.1), hash(id + 7.7)) * 0.6 + 0.2;              // 每格里的位置都不一样，不排成格子
  vec2 d = q - o;
  float tw = pow(max(0.0, sin(t * (0.9 + h * 2.6) + h * 31.0)), 5.0);     // 短短地闪一下
  float core = smoothstep(0.17, 0.0, length(d * vec2(1.0, 1.5)));
  float flare = smoothstep(0.46, 0.0, abs(d.x)) * smoothstep(0.045, 0.0, abs(d.y))
              + smoothstep(0.34, 0.0, abs(d.y)) * smoothstep(0.035, 0.0, abs(d.x));
  return step(0.5, h) * tw * (core + flare * 0.7 * step(0.78, h));
}
void main(){
  vec2 uv = vUv;
  uv.x += sin(uv.y * 46.0 + uTime * 1.1) * 0.0018 + sin(uv.y * 17.0 - uTime * 0.7) * 0.0014;
  uv.y += sin(uv.x * 34.0 - uTime * 0.9) * 0.0016;
  float f = fogAmount(vW);
  vec4 t = texture2D(map, uv, f * 2.0 + dofBias(vW));
  float a = t.a * opacity; if (a < 0.004) discard;
  vec3 c = t.rgb / max(t.a, 0.0001);
  // 岸线：往四个方向各探一点，探到岸就说明自己靠边
  float e = 0.014, e2 = 0.036;
  float inner = min(min(texture2D(map, uv + vec2(e, 0.)).a, texture2D(map, uv - vec2(e, 0.)).a),
                    min(texture2D(map, uv + vec2(0., e2)).a, texture2D(map, uv - vec2(0., e2)).a));
  float shore = 1.0 - smoothstep(0.15, 0.95, inner);
  c = mix(c, c * 0.72 + vec3(0.20, 0.24, 0.20), shore * 0.55);                         // 靠岸水浅，颜色淡
  c += vec3(0.85, 0.92, 0.86) * shore * 0.22 * (0.55 + 0.45 * sin(uv.x * 80.0 + uTime * 1.4));  // 水线
  // 水面上细细的亮纹
  float l = sin(uv.y * 150.0 + sin(uv.x * 16.0 + uTime * 0.7) * 2.6 - uTime * 1.2);
  c += vec3(0.9, 1.0, 0.95) * smoothstep(0.93, 1.0, l) * 0.10;
  // 碎光：只落在一带一带的地方
  vec2 gu = vUv + tilt * 0.012;
  float band = smoothstep(0.42, 0.78, vnoise(gu * vec2(5.0, 3.0) + vec2(uTime * 0.03, 0.0)));
  float gl = glints(gu, vec2(64.0, 24.0), uTime) * 1.5 + glints(gu + 0.37, vec2(140.0, 52.0), uTime * 1.3) * 0.9;
  c += vec3(1.0, 0.97, 0.86) * gl * (0.35 + 0.65 * band) * sparkle * (1.0 - shore);
  // 涟漪
  float d = distance(vUv * vec2(1.0, 2.6), rip.xy * vec2(1.0, 2.6));
  c += sin(d * 90.0 - uTime * 7.0) * exp(-d * 11.0) * rip.z * 0.17;
  float p = lightPool(vW.xz);
  c *= mix(0.9, 1.05, smoothstep(0.0, 0.6, p));
  c = mix(c, fogCol, f);
  a *= 1.0 - smoothstep(0.8, 1.0, f);
  gl_FragColor = vec4(c * a, a);
}`;

// 水面遮罩：这个像素看过去，视线落在水平面的哪一点；那一点在泉池图里是不是水（离岸线再收一点，倒影不贴着石岸）。
// 倒影是挂在水面之下的竖片，所以必须按"视线落点"判断，不能按片自己的位置。
export const WATER_MASK = `
uniform sampler2D waterMap; uniform vec4 waterRect; uniform vec4 refCam; uniform vec2 refSize;
float waterMask(vec3 w){
  vec3 rd = w - cameraPosition;
  if (rd.y > -1e-4) return 0.0;
  vec3 g = cameraPosition + rd * (-cameraPosition.y / rd.y);                  // 视线和水平面的交点（世界 x, z 就是原图参考机位下的 x, z）
  float wy = -refCam.w;
  float dyp = refCam.y * wy - refCam.z * g.z, czp = refCam.z * wy + refCam.y * g.z;
  if (czp > -1e-4) return 0.0;
  float u = refSize.x * 0.5 + g.x / -czp * refCam.x, v = refSize.y * 0.5 - dyp / -czp * refCam.x;
  vec2 q = vec2((u - waterRect.x) / (waterRect.z - waterRect.x), 1.0 - (v - waterRect.y) / (waterRect.w - waterRect.y));
  if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) return 0.0;
  vec2 e = vec2(0.018, 0.045);
  float m = min(min(texture2D(waterMap, q).a, texture2D(waterMap, q + vec2(e.x, 0.)).a), texture2D(waterMap, q - vec2(e.x, 0.)).a);
  m = min(m, min(texture2D(waterMap, q + vec2(0., e.y)).a, texture2D(waterMap, q - vec2(0., e.y)).a));
  return smoothstep(0.35, 0.95, m);
}`;

// 相机屏幕里的狗纹倒影：织纹本来的样子，只留在看得见的水面上。
//   织纹本体（不透明的部分）不动；细细的松散线头（半透明的部分）跟着水纹漂，并加深一点，免得被浅色的水冲没。
//   遮罩：泉池图的水（不缩边，线头贴着岸也留得住）× 不被石阶/池沿那张图盖住的地方（coverMap）。所以它画在石阶上面，不会被石阶整片盖掉
export const MOTIF_FS = `
uniform sampler2D map; uniform float opacity; uniform vec4 uvRect; uniform float uTime; uniform sampler2D coverMap; uniform vec4 coverRect;
varying vec2 vUv; varying vec3 vW; ${WATER_MASK} ${FOG}
vec2 refPx(vec3 w){
  vec3 rd = w - cameraPosition;
  if (rd.y > -1e-4) return vec2(-1e4);
  vec3 g = cameraPosition + rd * (-cameraPosition.y / rd.y);
  float wy = -refCam.w, dyp = refCam.y * wy - refCam.z * g.z, czp = refCam.z * wy + refCam.y * g.z;
  if (czp > -1e-4) return vec2(-1e4);
  return vec2(refSize.x * 0.5 + g.x / -czp * refCam.x, refSize.y * 0.5 - dyp / -czp * refCam.x);
}
float alphaIn(sampler2D m, vec4 r, vec2 px){
  vec2 q = vec2((px.x - r.x) / (r.z - r.x), 1.0 - (px.y - r.y) / (r.w - r.y));
  if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) return 0.0;
  return texture2D(m, q).a;
}
void main(){
  vec2 off = vec2(sin(vUv.y * 26.0 - uTime * 2.1), sin(vUv.x * 21.0 + uTime * 1.6)) * 0.014;
  vec4 t0 = texture2D(map, uvRect.xy + vUv * uvRect.zw);
  vec4 t1 = texture2D(map, uvRect.xy + clamp(vUv + off, 0.0, 1.0) * uvRect.zw);
  float body = smoothstep(0.5, 0.9, t0.a);
  vec4 t = mix(t1, t0, body);
  float thin = 1.0 - smoothstep(0.5, 0.9, t.a);
  vec3 col = t.rgb / max(t.a, 0.0001);
  col = mix(col, col * 0.5, thin);                                            // 线头颜色压深一点
  float ta = mix(t.a, min(1.0, t.a * 3.0), thin);
  vec2 px = refPx(vW);
  float m = smoothstep(0.3, 0.8, alphaIn(waterMap, waterRect, px)) * (1.0 - smoothstep(0.35, 0.75, alphaIn(coverMap, coverRect, px)));
  float a = ta * opacity * m;
  if (a < 0.004) discard;
  vec3 c = mix(col, fogCol, 0.08);
  gl_FragColor = vec4(c * a, a);
}`;

// 水里的普通倒影（眼睛看到的）：把小狗当前这一帧倒过来，沿水纹晃。相机屏幕里的狗纹倒影是另一张图集（见 dog.js）
export const REFLECT_FS = `
uniform sampler2D map; uniform float uTime; uniform float opacity; uniform vec4 uvRect; varying vec2 vUv; varying vec3 vW; ${WATER_MASK}
void main(){
  vec2 uv = vUv;
  float depth = vUv.y;                                        // 这张片是倒着放的：脚在上，头在下
  uv.x += sin(vUv.y * 24.0 - uTime * 3.2) * 0.016 * (0.3 + depth);
  vec4 s = texture2D(map, uvRect.xy + uv * uvRect.zw);
  float a = s.a * opacity * mix(0.7, 0.25, depth) * waterMask(vW);
  vec3 c = mix(s.rgb / max(s.a, 0.0001), vec3(0.08, 0.27, 0.28), 0.55);
  gl_FragColor = vec4(c * a, a);
}`;

// ---------- 氛围 ----------
// 雾带：一长条絮状的雾，横着慢慢飘
export const MIST_FS = `
uniform sampler2D map; uniform float opacity; uniform float uTime; uniform float speed; uniform float rep; uniform vec3 fogCol;
varying vec2 vUv;
void main(){
  float a = texture2D(map, vec2(vUv.x * rep + uTime * speed, vUv.y)).a;
  a *= opacity * smoothstep(0.0, 0.1, vUv.x) * smoothstep(1.0, 0.9, vUv.x);
  #ifdef SOFT_MIST_BASE
    a *= smoothstep(0.0, 0.35, vUv.y);
  #endif
  gl_FragColor = vec4(fogCol * a, a);
}`;

// 光束：加色叠上去（预乘之后 alpha 填 0 就是纯加色），亮度缓慢起伏
export const RAY_FS = `
uniform sampler2D map; uniform float opacity; uniform float uTime; uniform float phase; uniform vec3 color; uniform float speed; uniform float depthK;
varying vec2 vUv;
void main(){
  float a = texture2D(map, vUv).a;
  float breathe = 1.0 - depthK + depthK * (0.78 + 0.22 * sin(uTime * 0.45 * speed + phase) + 0.08 * sin(uTime * 1.3 * speed + phase * 2.1 + vUv.x * 6.0));
  gl_FragColor = vec4(color * a * opacity * breathe, 0.0);
}`;

// 浮尘：光里慢慢飘的小亮点
export const MOTE_VS = `
uniform float uTime; uniform float uSize; attribute float aSeed; varying float vA;
void main(){
  vec3 p = position;
  p.x += sin(uTime * 0.21 + aSeed * 40.0) * 0.5; p.y += sin(uTime * 0.17 + aSeed * 23.0) * 0.35 + uTime * 0.0; p.z += cos(uTime * 0.19 + aSeed * 31.0) * 0.4;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * (0.5 + aSeed) / max(0.5, -mv.z);
  vA = 0.35 + 0.65 * pow(max(0.0, sin(uTime * (0.5 + aSeed) + aSeed * 60.0)), 2.0);
}`;
export const MOTE_FS = `
varying float vA;
void main(){
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d) * vA;
  gl_FragColor = vec4(vec3(1.0, 0.95, 0.8) * a * 0.55, 0.0);
}`;

// 回忆褪色时蒙在天上的一层：同一张天，褪成和别处一样的旧纸灰（features/greyout.js）。amount 0 = 看不见
export const GREY_SKY_FS = `
uniform sampler2D map; uniform float rep; uniform float amount; uniform vec3 greyTone; varying vec2 vUv;
void main(){
  vec3 c = texture2D(map, vec2(vUv.x * rep, vUv.y)).rgb;
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  vec3 paper = vec3(l) * greyTone * 0.8 + 0.24;                         // 天比地上的东西再提亮一点：像晒褪了色的纸，不是阴天
  gl_FragColor = vec4(paper * amount, amount);
}`;
