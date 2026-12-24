// Where a score sits on the route between maps.
import { CP, CP0, SWAPS, TDM } from './data/maps.js';
import { clamp } from './util.js';
import { store } from './store.js';

const tdmOn=T=>(store.bestStreak||0)>=T.d;
const TRAILS={maps:{n:'Map colours',d:0,col:i=>CP[i+1].c1},ember:{n:'Ember',d:3,col:i=>i%2?'#ff7a3d':'#ffb35c'},gold:{n:'Radiant Gold',d:7,col:i=>i%2?'#ffd166':'#fff1b8'},
  toxin:{n:'Toxin',d:14,col:i=>i%2?'#2fe0b0':'#7dff9a'},surge:{n:'Neon Surge',d:30,col:(i,now)=>`hsl(${195+Math.sin(now/400+i)*12} 100% ${62+Math.sin(now/260+i*.7)*8}%)`},
  prism:{n:'Prismatic',d:100,col:(i,now)=>`hsl(${(i*34+now*.06)%360} 95% 67%)`}};
const trailOn=k=>TRAILS[k]&&(store.bestStreak||0)>=TRAILS[k].d;
const routeCol=(i,now)=>(trailOn(store.trail)?TRAILS[store.trail]:TRAILS.maps).col(i,now||0);
const altMax=()=>CP[CP.length-1].a;
const zoneAt=a=>{let z=0;CP.forEach((Z,i)=>{if(a>=Z.a)z=i});return z};
const RAD=Math.PI/180;
CP.forEach(c=>{c.la=c.lat*RAD;c.lo=c.lon*RAD;c.v=[Math.cos(c.la)*Math.cos(c.lo),Math.cos(c.la)*Math.sin(c.lo),Math.sin(c.la)]});
TDM.forEach(T=>{if(T.orbit)return;T.la=T.lat*RAD;T.lo=T.lon*RAD;T.v=[Math.cos(T.la)*Math.cos(T.lo),Math.cos(T.la)*Math.sin(T.lo),Math.sin(T.la)]});
function routeData(){store.swaps=store.swaps||{};
  CP.forEach((Z,i)=>{const O=CP0[i];Object.assign(Z,{n:O.n,city:O.city,lat:O.lat,lon:O.lon,ti:O.ti,d:O.d,c1:O.c1,c2:O.c2,tdm:0,glitch:0,slot:O.n});
    const T=TDM.find(t=>t.n===store.swaps[O.n]);
    if(T&&tdmOn(T)&&SWAPS.some(w=>w.slot===O.n&&w.m===T.n))Object.assign(Z,{n:T.n,city:'Team Deathmatch · '+T.why.toLowerCase(),lat:T.lat,lon:T.lon,ti:T.ti,d:`A Team Deathmatch map in ${O.n}’s place on your route.`,c1:T.c,tdm:1});
    if(store.glitchAt===O.n&&tdmOn(TDM[4])&&!O.hq)Object.assign(Z,{n:'Glitch',city:'Glitching over '+(Z.tdm?Z.n:O.n),ti:'Glitch in the System',d:'Something is wrong with this stop. That’s the point.',c1:'#ff8cf0',c2:'#4fd8ff',glitch:1});
    Z.la=Z.lat*RAD;Z.lo=Z.lon*RAD;Z.v=[Math.cos(Z.la)*Math.cos(Z.lo),Math.cos(Z.la)*Math.sin(Z.lo),Math.sin(Z.la)]})}
routeData();
const angLerp=(a,b,k)=>{let d=((b-a+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;return a+d*k};
function slerp(a,b,t){const dot=clamp(a[0]*b[0]+a[1]*b[1]+a[2]*b[2],-1,1),om=Math.acos(dot);if(om<1e-4)return a;const s=Math.sin(om),k1=Math.sin((1-t)*om)/s,k2=Math.sin(t*om)/s;return[a[0]*k1+b[0]*k2,a[1]*k1+b[1]*k2,a[2]*k1+b[2]*k2]}
const toLL=v=>[Math.asin(clamp(v[2],-1,1)),Math.atan2(v[1],v[0])];
function posAt(alt){alt=clamp(alt,0,altMax());let i=0;while(i<CP.length-2&&alt>=CP[i+1].a)i++;const A=CP[i],B=CP[i+1],f=clamp((alt-A.a)/(B.a-A.a),0,1);const v=slerp(A.v,B.v,f);const[la,lo]=toLL(v);return{la,lo,lift:Math.sin(Math.PI*f)*.14,i,f}}

export { RAD, TRAILS, altMax, angLerp, posAt, routeCol, routeData, slerp, tdmOn, toLL, trailOn, zoneAt };
