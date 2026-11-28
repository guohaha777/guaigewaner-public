// 展开的五幅锦停拍快切。门帘特写、拉远、拨帘共用一个屋内机位和一套坐标。
import { smooth, lerp, clamp } from '../../core/math.js';

function surface(canvas) {
  const w=innerWidth, h=innerHeight, dpr=Math.min(devicePixelRatio,1.5);
  const pw=Math.round(w*dpr), ph=Math.round(h*dpr);
  if (canvas.width!==pw || canvas.height!==ph) { canvas.width=pw; canvas.height=ph; }
  const g=canvas.getContext('2d');
  g.setTransform(pw/w,0,0,ph/h,0,0);
  return {g,w,h};
}
async function hold(clock,seconds,draw) {
  draw();
  window.addEventListener('resize',draw);
  try { await clock.wait(seconds); } finally { window.removeEventListener('resize',draw); }
}
export async function playBrocades({clock},canvas,panels,phase) {
  const holds=[.28,.27,.30,.34,.44];
  for (const [i,img] of panels.entries()) {
    phase('cloth-'+(i+2));
    await hold(clock,holds[i],()=>{
      const {g,w,h}=surface(canvas);
      // 裁进织物边缘，使横竖屏每一拍的四角都落在布上。
      const scale=Math.max(w/img.width,h/img.height)*1.13;
      g.drawImage(img,(w-img.width*scale)/2,(h-img.height*scale)/2,img.width*scale,img.height*scale);
    });
  }
}
function shadowSide(img, left, fraction, darkness) {
  const cv=document.createElement('canvas');
  cv.width=Math.round(img.width*fraction);cv.height=img.height;
  const g=cv.getContext('2d');
  g.drawImage(img,img.width*left,0,cv.width,cv.height,0,0,cv.width,cv.height);
  g.globalCompositeOperation='source-atop';g.fillStyle='rgba(32,18,26,'+darkness+')';
  g.fillRect(0,0,cv.width,cv.height);
  return cv;
}

// 将每条布带的上端与下端分别移动。上端沿梁少量滑动，下端随手收拢。
function pleats(g,img,x,y,w,h,pull) {
  if (!pull) {g.drawImage(img,x,y,w,h);return;}
  const strips=48, parts=10;
  const at=(u,v)=>{
    const slide=(.39+.26*v)*pull;
    const wave=Math.sin(12*Math.PI*u);
    return [x+w*(slide+(1-slide)*u+.0035*pull*wave), y+h*v*(1-pull*(.16*(1-u)+.045*wave))];
  };
  // 逐小块做仿射映射；边界连续，纹样跟着每道褶子转向。
  for(let col=0;col<strips;col++){
    const u=col/strips, sw=img.width/strips, sh=img.height/parts;
    for(let row=0;row<parts;row++){
      const v=row/parts, a=at(u,v), b=at((col+1)/strips,v), c=at(u,(row+1)/parts);
      g.save();
      g.transform((b[0]-a[0])/sw,(b[1]-a[1])/sw,(c[0]-a[0])/sh,(c[1]-a[1])/sh,a[0],a[1]);
      g.drawImage(img,col*sw,row*sh,sw,sh,0,0,sw+.8,sh+.8);
      g.restore();
    }
  }
}
export function prepareDoorway({curtain,hand,wide,tall}) {
  const fabric=shadowSide(curtain,.095,.806,.28);
  const palm=shadowSide(hand,0,1,.38);
  // 拨到底后褶形固定，穿门时只需缩放这张透明前景。
  const gathered = document.createElement('canvas');
  gathered.width = fabric.width;
  gathered.height = fabric.height;
  pleats(gathered.getContext('2d'),fabric,0,0,gathered.width,gathered.height,1);
  return { fabric, gathered, palm, wide, tall };
}

export async function playDoorway({clock},canvas,{fabric,gathered,palm,wide,tall},phase,unfoldYard) {
  function paint(retreat,reach=0,pull=0,pass=0) {
    const {g,w,h}=surface(canvas), portrait=w<h;
    const room=portrait?tall:wide;
    // 两张背景内侧门柱和梁下沿按原画量取。
    const left=w*(portrait?.147:.197), cw=w*(portrait?.704:.603);
    const top=h*(portrait?.156:.128), ch=cw*fabric.height/fabric.width;
    const cx=left+cw*.50, cy=top+ch*.49;
    const wideShot=portrait?1.21:1.19;
    const detail=1.40*Math.max(w/cw,h/ch,wideShot);
    const zoom=Math.exp(lerp(Math.log(detail),Math.log(wideShot),retreat));
    const endX=clamp(cx,w/(2*wideShot),w-w/(2*wideShot));
    const endY=clamp(cy+h*.065,h/(2*wideShot),h-h/(2*wideShot));
    // 擦除上一格，门洞的 alpha 直接露出下层实时 WebGL 画布。
    g.clearRect(0,0,w,h);
    // 顺着左边刚拨出的开口向前。门框、手与布退出视野，后景机位保持不动。
    const throughX=left+cw*.23, throughY=top+ch*.44;
    const travelZoom=zoom*Math.exp(pass*Math.log(5.8));
    g.save();g.translate(w/2,h/2);g.scale(travelZoom,travelZoom);
    g.translate(-lerp(lerp(cx,endX,retreat),throughX,pass),-lerp(lerp(cy,endY,retreat),throughY,pass));
    g.drawImage(room,0,0,w,h);
    if (pull === 1) g.drawImage(gathered,left,top,cw,ch);
    else pleats(g,fabric,left,top,cw,ch,pull);
    if(reach>0){
      const v=.82, edge=left+cw*(.39+.26*v)*pull;
      const gripY=top+ch*v*(1-pull*.16);
      const armH=Math.max(h*(portrait?.40:.53),cw*.36), armW=armH*palm.width/palm.height;
      const fingerX=edge+armW*.02-(1-reach)*armW*.28;
      const fingerY=gripY+(1-reach)*armH*.80;
      g.translate(fingerX,fingerY);g.rotate(portrait?-.58:-.17);
      g.drawImage(palm,-armW*.94,-armH*.09,armW,armH);
    }
    g.restore();
  }
  phase('cloth-7');
  await hold(clock,.28,()=>paint(0));
  phase('room-reveal');
  await clock.tween(.64,(_,t)=>paint(smooth(0,.94,t),smooth(.56,1,t)));
  phase('pull');
  const rising = unfoldYard();
  for(const [pull,seconds] of [[.16,.08],[.42,.09],[.73,.09],[1,.04]]){
    await hold(clock,seconds,()=>paint(1,1,pull));
  }
  phase('through-opening');
  await clock.tween(.68,(_,progress)=>{
    const pass = smooth(0,1,progress);
    paint(1,1,1,pass);
    canvas.style.opacity = String(1 - smooth(.42,1,pass));
  });
  canvas.hidden = true;
  canvas.style.display = 'none';
  canvas.style.opacity = '';
  phase('unfold');
  await rising;
}
