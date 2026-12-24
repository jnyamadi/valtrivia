// The dotted globe, drawn on a canvas.
import { CP, TDM } from './data/maps.js';
import { DOTS } from './data/land.js';
import { $, clamp, lerp } from './util.js';
import { RM } from './store.js';
import { RAD, angLerp, posAt, routeCol, slerp, tdmOn, toLL, zoneAt } from './route.js';
import { RK, railSize } from './rail.js';
import { fitUI } from './ui.js';

const hexRgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const rgbHex=c=>'#'+c.map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');
const TH={a:hexRgb('#ffab5e'),b:hexRgb('#ff6a4d'),h1:'#ffab5e',h2:'#ff6a4d',zi:0};
const col=(c,a)=>`rgba(${c[0]|0},${c[1]|0},${c[2]|0},${a})`,mix=(c,d,k)=>c.map((v,i)=>v+(d[i]-v)*k);
/* ================= WORLD: a dotted Earth with the map route ================= */
const G={cv:$('world'),w:0,h:0,dpr:1,cx:0,cy:0,R:200,zoom:1,lon0:-10*RAD,lat0:22*RAD,alt:0,disp:0,view:'home',ripples:[],bursts:[],stars:[],motes:[],spark:[],mx:0,my:0,pmx:0,pmy:0,drag:null,hold:0,bg:null,low:false,last:0,spin:0,q:1,ft:16,slow:0,tw:{from:0,to:0,t0:0,d:1},sky:null,skyT:0,sp:null,spK:''};
G.ctx=G.cv.getContext('2d');
const D=[];for(let i=0;i<DOTS.length;i+=2){const la=DOTS[i]*RAD,lo=DOTS[i+1]*RAD;D.push([Math.sin(la),Math.cos(la),lo])}
function proj(la,lo,lift=0){const sl=Math.sin(la),cl=Math.cos(la),dl=lo-G.lon0,cd=Math.cos(dl),s0=Math.sin(G.lat0),c0=Math.cos(G.lat0);
  const z=s0*sl+c0*cl*cd,x=cl*Math.sin(dl),y=c0*sl-s0*cl*cd,r=G.R*G.zoom*(1+lift);return{x:G.cx+x*r,y:G.cy-y*r,z,nx:x*(1+lift),ny:y*(1+lift)}}
const visible=p=>p.z>0||p.nx*p.nx+p.ny*p.ny>1.0;
function sizeWorld(){
  const w=innerWidth,h=innerHeight,dpr=Math.min(G.q?1.5:1,devicePixelRatio||1);Object.assign(G,{dpr,w,h});G.cv.width=Math.round(w*dpr);G.cv.height=Math.round(h*dpr);
  if(w>1100){G.cx=w*.77;G.cy=h*.54;G.R=Math.min(h*.38,w*.23)}else if(w>700){G.cx=w*.78;G.cy=h*.62;G.R=Math.min(h*.36,w*.34)}else{G.cx=w*.7;G.cy=h*.86;G.R=w*.62}G.cx0=G.cx;colEdge();
  const n=Math.round(w*h/(G.q?5200:8000));G.stars=[[],[],[],[],[],[]];for(let i=0;i<n;i++)G.stars[i%6].push({x:Math.random(),y:Math.random(),r:Math.random()*1.4+.6,z:.3+Math.random()*.9});
  G.motes=Array.from({length:Math.round(w/(G.q?30:55))},()=>({x:Math.random()*w,y:Math.random()*h,v:.1+Math.random()*.35,r:.8+Math.random()*1.8,z:.4+Math.random()*1.1}));
  G.sky=document.createElement('canvas');G.sky.width=Math.ceil(w/4);G.sky.height=Math.ceil(h/4);G.skyT=-1e9;
}
// the backdrop is soft, so it is painted at quarter size a dozen times a second and scaled up
function drawSky(now){const s=G.sky,c=s.getContext('2d'),w=s.width,h=s.height,A=TH.a,B=TH.b,t=RM()?0:now/1000;
  const g=c.createLinearGradient(0,0,w*.3,h);g.addColorStop(0,'#0d0a12');g.addColorStop(.6,'#150f1b');g.addColorStop(1,'#1d1320');c.globalCompositeOperation='source-over';c.fillStyle=g;c.fillRect(0,0,w,h);
  const neb=(x,y,r,cc,al)=>{const rg=c.createRadialGradient(x,y,0,x,y,r);rg.addColorStop(0,col(cc,al));rg.addColorStop(1,col(cc,0));c.fillStyle=rg;c.fillRect(0,0,w,h)};
  c.globalCompositeOperation='lighter';
  neb(w*(.82+.05*Math.sin(t*.11)),h*(.18+.06*Math.cos(t*.09)),w*.42,A,.2);neb(w*(.3+.07*Math.cos(t*.07)),h*(.98+.04*Math.sin(t*.13)),w*.5,B,.17);neb(w*(.6+.06*Math.sin(t*.05+2)),h*(.6+.08*Math.sin(t*.08)),w*.36,mix(A,B,.5),.1);
  c.globalCompositeOperation='source-over';
  for(let i=0;i<5;i++){c.save();c.translate(w*(.2+i*.2),-h*.1);c.rotate(.5);const lg=c.createLinearGradient(-15,0,15,0);lg.addColorStop(0,'rgba(255,255,255,0)');lg.addColorStop(.5,'rgba(255,255,255,.02)');lg.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=lg;c.fillRect(-15,0,30,h*1.6);c.restore()}
}
function glowSprite(){const key=TH.h1;if(G.spK===key)return G.sp;const s=G.sp||document.createElement('canvas');s.width=s.height=48;const c=s.getContext('2d'),MC=mix(TH.a,[255,255,255],.5),g=c.createRadialGradient(24,24,0,24,24,24);
  g.addColorStop(0,col([255,255,255],1));g.addColorStop(.18,col(MC,.9));g.addColorStop(.45,col(TH.a,.28));g.addColorStop(1,col(TH.a,0));c.clearRect(0,0,48,48);c.fillStyle=g;c.fillRect(0,0,48,48);G.sp=s;G.spK=key;return s}
const ease=k=>k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2,damp=(rate,dt)=>1-Math.pow(rate,dt/1000);
// where the text column ends, so the scrim and the globe can keep clear of it
function colEdge(){if(!G.w)return;const v=$(G.view)||$('home'),p=v&&v.querySelector('.panel');let r=0;
  if(p&&innerWidth>900){const els=G.view==='home'?[...p.querySelectorAll('.modes,.sub,#homeStrip,h1 span')]:[p];for(const e of els){const b=e.getBoundingClientRect();if(b.width&&b.right>r)r=b.right}
    if(G.view==='home'){const h=p.querySelector('h1 span');if(h){const rg=document.createRange();rg.selectNodeContents(h);r=Math.max(r,rg.getBoundingClientRect().right)}r=Math.min(r,p.getBoundingClientRect().right)}}
  G.colR=r;document.documentElement.style.setProperty('--colR',r?Math.round(r)+'px':'54vw')}
function viewTarget(dt){
  const Rz=G.R*G.zoom,tcx=G.w>900&&G.view!=='home'&&G.colR?clamp(Math.max(G.cx0,G.colR+Rz*.45),0,G.w-Rz*.32):G.cx0;G.cx=lerp(G.cx,tcx,damp(.1,dt));
  const user=performance.now()<G.hold;
  if(G.view==='play'||G.view==='grid'){const p=posAt(G.disp);if(!user){const k=damp(.12,dt);G.lon0=angLerp(G.lon0,p.lo,k);G.lat0=lerp(G.lat0,clamp(p.la*.7,-.1,.75),k)}G.zoom=lerp(G.zoom,1.22,damp(.09,dt))}
  else if(G.peek&&performance.now()<G.peek.until&&!user){const k=damp(.06,dt),tlo=G.peek.orbit?(RM()?1.2:performance.now()/7000)-.25:G.peek.lo;G.lon0=angLerp(G.lon0,tlo,k);G.lat0=lerp(G.lat0,clamp(G.peek.la,-.1,.75),k);G.zoom=lerp(G.zoom,1.18,damp(.09,dt))}
  else{if(!user&&!RM()){G.lon0+=dt/1000*(G.view==='end'?.06:.1);G.lat0=lerp(G.lat0,.38,damp(.3,dt))}G.zoom=lerp(G.zoom,G.view==='end'?1.02:1,damp(.09,dt))}
}
// palette: the canvas blends every frame; the page's accent changes once per map and CSS eases it
function theme(now,dt){const zi=G.view==='home'?Math.floor(now/9000)%CP.length:zoneAt(G.disp),Z=CP[zi],k=damp(.35,dt);
  TH.a=mix(TH.a,hexRgb(Z.c1),k);TH.b=mix(TH.b,hexRgb(Z.c2),k);TH.h1=Z.c1;TH.h2=Z.c2;
  if(TH.zi!==zi){TH.zi=zi;const r=document.documentElement.style;r.setProperty('--glow',Z.c1);r.setProperty('--glow2',Z.c2)}}
function frame(now){const dt=Math.min(50,now-(G.last||now));G.last=now;const rm=RM();theme(now,dt);
  // smooth flight: each climb is an eased tween instead of a snap
  if(G.alt!==G.tw.to)G.tw={from:G.disp,to:G.alt,t0:now,d:clamp(900+Math.abs(G.alt-G.disp)/RK*1.2,1100,2600)};
  G.disp=rm?G.alt:G.tw.from+(G.tw.to-G.tw.from)*ease(clamp((now-G.tw.t0)/G.tw.d,0,1));
  viewTarget(dt);const pk=damp(.05,dt);G.pmx=lerp(G.pmx,G.mx,pk);G.pmy=lerp(G.pmy,G.my,pk);
  // if the device can't keep up, drop to a lighter canvas once
  if(!document.hidden&&dt>0){G.ft=G.ft*.95+dt*.05;if(G.q&&now>4000&&G.ft>27&&++G.slow>90){G.q=0;sizeWorld()}else if(G.ft<=27)G.slow=0}
  draw(now,rm,dt);requestAnimationFrame(frame)}
function draw(now,rm,dt){
  const {ctx:c,w,h,dpr}=G,R=G.R*G.zoom,ox=-G.pmx*10,oy=-G.pmy*8,A=TH.a,B=TH.b,f=(dt||16.7)/16.7;
  if(now-G.skyT>80){G.skyT=now;drawSky(now)}
  c.setTransform(dpr,0,0,dpr,0,0);c.imageSmoothingEnabled=true;c.drawImage(G.sky,0,0,w,h);
  c.fillStyle='#fff';G.stars.forEach((grp,b)=>{c.globalAlpha=.2+.55*Math.abs(Math.sin(now/1300+b*1.1));c.beginPath();for(const s of grp)c.rect(s.x*w-G.pmx*6*s.z,s.y*h-G.pmy*5*s.z,s.r*s.z,s.r*s.z);c.fill()});c.globalAlpha=1;
  c.save();c.translate(ox,oy);const cx=G.cx,cy=G.cy;
  // atmosphere + ocean
  const ag=c.createRadialGradient(cx,cy,R*.9,cx,cy,R*1.32);ag.addColorStop(0,col(A,.42));ag.addColorStop(.35,col(B,.14));ag.addColorStop(1,col(A,0));c.fillStyle=ag;c.beginPath();c.arc(cx,cy,R*1.32,0,7);c.fill();
  const og=c.createRadialGradient(cx-R*.35,cy-R*.4,R*.1,cx,cy,R);og.addColorStop(0,col(mix([46,58,66],A,.22),1));og.addColorStop(.55,col(mix([22,30,36],A,.1),1));og.addColorStop(1,'#0b0f13');c.fillStyle=og;c.beginPath();c.arc(cx,cy,R,0,7);c.fill();
  // graticule
  c.strokeStyle='rgba(255,255,255,.07)';c.lineWidth=1;c.beginPath();
  for(let lo=-180;lo<180;lo+=30){let on=false;for(let la=-80;la<=80;la+=5){const p=proj(la*RAD,lo*RAD);if(p.z>0){on?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y);on=true}else on=false}}
  for(let la=-60;la<=60;la+=30){let on=false;for(let lo=-180;lo<=180;lo+=5){const p=proj(la*RAD,lo*RAD);if(p.z>0){on?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y);on=true}else on=false}}
  c.stroke();
  // land dots: one pass, four depth shades
  const s0=Math.sin(G.lat0),c0=Math.cos(G.lat0),ds=Math.max(1.2,R/170),P=[new Path2D(),new Path2D(),new Path2D(),new Path2D()];
  for(let i=0;i<D.length;i++){const d=D[i],dl=d[2]-G.lon0,cd=Math.cos(dl),z=s0*d[0]+c0*d[1]*cd;if(z<=0)continue;const x=cx+d[1]*Math.sin(dl)*R,y=cy-(c0*d[0]-s0*d[1]*cd)*R,r=ds*(.55+.45*z);P[z<.25?0:z<.5?1:z<.75?2:3].rect(x-r/2,y-r/2,r,r)}
  const LC=mix([246,236,220],A,.5);for(let k=0;k<4;k++){c.fillStyle=col(k<2?LC:mix(LC,[255,255,255],(k-1)*.3),[.26,.48,.74,.95][k]);c.fill(P[k])}
  const rg=c.createRadialGradient(cx,cy,R*.82,cx,cy,R);rg.addColorStop(0,col(A,0));rg.addColorStop(1,col(A,.38));c.fillStyle=rg;c.beginPath();c.arc(cx,cy,R,0,7);c.fill();
  // route: a soft wide stroke under a crisp one (no shadow blur)
  const legPath=(L,M,t1)=>{const p2=new Path2D();let on=false;const n=40;for(let i=0;i<=n;i++){const t=i/n*t1,[la,lo]=toLL(slerp(L.v,M.v,t)),p=proj(la,lo,Math.sin(Math.PI*t)*.14);if(visible(p)){on?p2.lineTo(p.x,p.y):p2.moveTo(p.x,p.y);on=true}else on=false}return p2};
  const glowLine=(p2,cc)=>{c.strokeStyle=cc;c.globalAlpha=.22;c.lineWidth=8;c.stroke(p2);c.globalAlpha=1;c.lineWidth=2.4;c.stroke(p2)};
  const cur=posAt(G.disp);c.lineCap='round';
  for(let i=0;i<CP.length-1;i++){if(i<cur.i)glowLine(legPath(CP[i],CP[i+1],1),routeCol(i,now));else if(i===cur.i){if(cur.f>0)glowLine(legPath(CP[i],CP[i+1],cur.f),routeCol(i,now));c.setLineDash([3,7]);c.strokeStyle='rgba(255,255,255,.35)';c.lineWidth=1.2;c.stroke(legPath(CP[i],CP[i+1],1));c.setLineDash([])}}
  // pins + labels
  c.font='600 12px "Chakra Petch",sans-serif';c.textBaseline='middle';const boxes=[],small=G.w<700;
  CP.forEach((Z,i)=>{const p=proj(Z.la,Z.lo);if(p.z<=0)return;const got=G.disp>=Z.a-.5,next=i===cur.i+1,a=clamp(p.z*1.6,0,1);c.globalAlpha=a;
    if(got){c.fillStyle=Z.c1;c.globalAlpha=a*.25;c.beginPath();c.arc(p.x,p.y,9,0,7);c.fill();c.globalAlpha=a;c.beginPath();c.arc(p.x,p.y,4.5,0,7);c.fill();c.strokeStyle=Z.c1;c.globalAlpha=a*.55;c.lineWidth=1;c.beginPath();c.arc(p.x,p.y,10+2*Math.sin(now/500+i),0,7);c.stroke();c.globalAlpha=a}
    else{c.strokeStyle=next?Z.c1:'rgba(255,255,255,.55)';c.lineWidth=1.5;c.beginPath();c.arc(p.x,p.y,4,0,7);c.stroke();if(next){c.globalAlpha=a*(.5+.5*Math.sin(now/300));c.beginPath();c.arc(p.x,p.y,10,0,7);c.stroke();c.globalAlpha=a}}
    if(Z.glitch&&!rm){const j=Math.sin(now/90)>.8?3:1.5;c.globalAlpha=a*.75;c.fillStyle='#4fd8ff';c.beginPath();c.arc(p.x-j,p.y,4.5,0,7);c.fill();c.fillStyle='#ff4f8a';c.beginPath();c.arc(p.x+j,p.y,4.5,0,7);c.fill();c.globalAlpha=a}
    if(Z.hq){const r=10+1.5*Math.sin(now/420);c.strokeStyle=Z.c1;c.lineWidth=1.5;c.globalAlpha=a*(got?1:.8);c.beginPath();c.arc(p.x,p.y,r,0,7);for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){c.moveTo(p.x+dx*(r-4),p.y+dy*(r-4));c.lineTo(p.x+dx*(r+5),p.y+dy*(r+5))}c.stroke();c.globalAlpha=a}
    const lbl=Z.n.toUpperCase(),tw=c.measureText(lbl).width,bx={x:p.x+12,y:p.y-8,w:tw,h:16};
    const sx=bx.x+ox,sy=bx.y+oy;if(p.z>.2&&(!small||next)&&!(G.colR&&sx<G.colR+14)&&!(G.zr&&now<G.zUntil&&sx+bx.w>G.zr.left-24&&sy<G.zr.bottom+12)&&!boxes.some(b=>bx.x<b.x+b.w+6&&bx.x+bx.w+6>b.x&&bx.y<b.y+b.h&&bx.y+bx.h>b.y)){boxes.push(bx);c.fillStyle=got?'#ffffff':next?Z.c1:'rgba(255,255,255,.6)';c.fillText(lbl,bx.x,p.y)}c.globalAlpha=1});
  // Team Deathmatch maps from streak rewards
  const dia=(x,y,r)=>{c.beginPath();c.moveTo(x,y-r);c.lineTo(x+r*.8,y);c.lineTo(x,y+r);c.lineTo(x-r*.8,y);c.closePath()};
  c.font='600 10.5px "Chakra Petch",sans-serif';
  TDM.forEach((T,k)=>{if(!tdmOn(T)||CP.some(Z=>Z.n===T.n))return;let p,a;
    if(T.orbit){const t=rm?1.2:now/7000,v=[Math.cos(.35)*Math.cos(t),Math.cos(.35)*Math.sin(t),Math.sin(.35)],[la,lo]=toLL(v);p=proj(la,lo,.3);if(!visible(p))return;a=p.z>0?1:.35}
    else{p=proj(T.la,T.lo);if(p.z<=0)return;a=clamp(p.z*1.6,0,1);const P0=CP.find(m=>m.n===T.near);
      if(P0){const q2=new Path2D();for(let i=0;i<=10;i++){const[la,lo]=toLL(slerp(T.v,P0.v,i/10)),pp=proj(la,lo);i?q2.lineTo(pp.x,pp.y):q2.moveTo(pp.x,pp.y)}c.globalAlpha=a*.55;c.setLineDash([2,4]);c.strokeStyle=T.c;c.lineWidth=1;c.stroke(q2);c.setLineDash([])}}
    const pul=1+.15*Math.sin(now/420+k*1.7);
    if(T.orbit&&!rm){const j=(Math.sin(now/90)>.86)?3:0;c.globalAlpha=a*.7;c.fillStyle='#4fd8ff';dia(p.x-1.5-j,p.y,6.5);c.fill();c.fillStyle='#ff4f8a';dia(p.x+1.5+j,p.y,6.5);c.fill()}
    c.globalAlpha=a*.22;c.fillStyle=T.c;dia(p.x,p.y,12*pul);c.fill();c.globalAlpha=a;dia(p.x,p.y,6);c.fill();c.strokeStyle='#fff';c.lineWidth=1;c.globalAlpha=a*.8;c.stroke();
    const lbl=T.n.toUpperCase(),tw=c.measureText(lbl).width,bx={x:p.x+11,y:p.y-7,w:tw,h:14},sx=bx.x+ox;
    if(!small&&(T.orbit||p.z>.25)&&!(G.colR&&sx<G.colR+14)&&!boxes.some(b=>bx.x<b.x+b.w+6&&bx.x+bx.w+6>b.x&&bx.y<b.y+b.h&&bx.y+bx.h>b.y)){boxes.push(bx);c.globalAlpha=a*.95;c.fillStyle=T.c;c.fillText(lbl,bx.x,p.y)}
    c.globalAlpha=1});
  // orb
  const op=proj(cur.la,cur.lo,cur.lift);if(visible(op)){const pul=1+.1*Math.sin(now/280),orr=26*pul;const g2=c.createRadialGradient(op.x,op.y,0,op.x,op.y,orr);g2.addColorStop(0,'#ffffff');g2.addColorStop(.25,'rgba(255,255,255,.95)');g2.addColorStop(.5,G.low?'rgba(255,122,138,.55)':col(A,.65));g2.addColorStop(1,col(A,0));c.fillStyle=g2;c.beginPath();c.arc(op.x,op.y,orr,0,7);c.fill()}
  // arrival ripples and checkpoint bursts
  G.ripples=G.ripples.filter(r=>{const a=(now-r.t)/1400;if(a>1)return false;const p=proj(r.la,r.lo);if(p.z>0){const e=1-Math.pow(1-a,3);c.strokeStyle=`rgba(255,255,255,${(1-a)*.8})`;c.lineWidth=1.6;c.beginPath();c.arc(p.x,p.y,8+e*70,0,7);c.stroke();c.beginPath();c.arc(p.x,p.y,5+e*40,0,7);c.stroke()}return true});
  c.save();c.beginPath();c.arc(cx,cy,R*1.08,0,7);c.clip();
  G.bursts=G.bursts.filter(r=>{const a=(now-r.t)/2200;if(a>1)return false;const p=proj(r.la,r.lo);if(p.z<=0)return true;c.save();c.translate(p.x,p.y);c.rotate(now/3000);const al=Math.sin(a*Math.PI)*.5,L=R*.75,lg=c.createLinearGradient(0,0,0,-L);lg.addColorStop(0,col(A,al*.8));lg.addColorStop(1,col(A,0));c.fillStyle=lg;c.beginPath();for(let i=0;i<14;i++){c.rotate(Math.PI*2/14);c.moveTo(-2,0);c.lineTo(-20,-L);c.lineTo(20,-L);c.lineTo(2,0)}c.fill();c.restore();return true});
  c.restore();c.restore();
  // drifting motes + pointer sparks, drawn as one cached glow sprite each
  const sp=glowSprite();
  for(const m of G.motes){if(!rm){m.y-=m.v*m.z*f;if(m.y<-10){m.y=h+10;m.x=Math.random()*w}}const r=m.r*m.z*4;c.globalAlpha=.32*m.z;c.drawImage(sp,m.x-G.pmx*20*m.z-r/2,m.y-G.pmy*12*m.z-r/2,r,r)}
  G.spark=G.spark.filter(p=>{p.l-=.025*f;if(p.l<=0)return false;p.x+=p.vx*f;p.y+=p.vy*f;p.vy+=.02*f;const r=9*p.l;c.globalAlpha=p.l;c.drawImage(sp,p.x-r/2,p.y-r/2,r,r);return true});
  c.globalAlpha=1;
}
G.cv.addEventListener('pointerdown',e=>{G.drag={x:e.clientX,y:e.clientY,lon:G.lon0,lat:G.lat0};G.cv.classList.add('dragging');G.cv.setPointerCapture(e.pointerId);if(!RM())for(let i=0;i<8;i++)G.spark.push({x:e.clientX,y:e.clientY,vx:(Math.random()-.5)*4,vy:(Math.random()-.8)*4,l:1})});
G.cv.addEventListener('pointermove',e=>{if(!G.drag)return;const k=1/(G.R*G.zoom);G.lon0=G.drag.lon-(e.clientX-G.drag.x)*k;G.lat0=clamp(G.drag.lat+(e.clientY-G.drag.y)*k,-1.2,1.2);G.hold=performance.now()+2500});
const endDrag=()=>{G.drag=null;G.cv.classList.remove('dragging')};G.cv.addEventListener('pointerup',endDrag);G.cv.addEventListener('pointercancel',endDrag);
addEventListener('pointermove',e=>{G.mx=e.clientX/G.w-.5;G.my=e.clientY/G.h-.5;if(!RM()&&e.pointerType==='mouse'&&!G.drag&&Math.random()<.4)G.spark.push({x:e.clientX,y:e.clientY,vx:(Math.random()-.5)*1.2,vy:-Math.random()*1.2,l:1})});
let rz;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{fitUI();sizeWorld();railSize()},150)});

export { G, TH, colEdge, frame, sizeWorld };
