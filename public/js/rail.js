// The map ladder at the side, and the flight up the route.
import { U } from './data/tiers.js';
import { CP, CP0 } from './data/maps.js';
import { $, clamp, esc, lerp } from './util.js';
import { RM, save } from './store.js';
import { run } from './state.js';
import { S } from './audio.js';
import { posAt, routeData, zoneAt } from './route.js';
import { G, TH } from './globe.js';

// Infinity and Agent Grid score higher than a daily, so their routes are longer: the same stops, further apart
const ROUTE_K={daily:1,past:1,inf:3,dm:1.5,grid:1.5},LOTUS=8;let RK=1;
function setRoute(mode){const k=ROUTE_K[mode]||1;if(k===RK)return;const r=k/RK;RK=k;CP.forEach((Z,i)=>Z.a=CP0[i].a*k);G.disp*=r;G.alt*=r;G.tw={from:G.disp,to:G.alt,t0:0,d:1};railShown=Math.round(railShown*r);railBuild()}
function applyRoute(){routeData();railBuild();rail();TH.zi=-1;save()}
function climbTo(alt,fx){
  const before=G.alt;G.alt=alt;if(!fx){rail();return}
  const z0=zoneAt(before),z1=zoneAt(alt);if(alt>before)S.whoosh();
  const land=clamp(900+Math.abs(alt-G.disp)/RK*1.2,1100,2600);
  setTimeout(()=>{const p=posAt(alt);G.ripples.push({la:p.la,lo:p.lo,t:performance.now()});
    if(z1>z0){const Z=CP[z1];G.bursts.push({la:Z.la,lo:Z.lo,t:performance.now()});zoneCard(Z);S.chime()}},RM()?0:land);
  rail();
}
let zTO;function zoneCard(Z){if(innerWidth<=900&&(G.view==='end'||run&&run.mode==='dm'))return;$('zAlt').textContent=Z.a.toLocaleString()+' '+U+' · checkpoint '+(CP.indexOf(Z)+1)+' of '+CP.length;$('zName').textContent=Z.n;$('zCity').textContent=Z.city;$('zText').textContent=Z.d;$('zone').classList.add('show');const ms=innerWidth<=900?2600:4200;G.zr=$('zone').getBoundingClientRect();G.zUntil=performance.now()+ms+600;clearTimeout(zTO);zTO=setTimeout(()=>$('zone').classList.remove('show'),ms)}
const railPos=a=>{let i=0;while(i<CP.length-2&&a>=CP[i+1].a)i++;const f=clamp((a-CP[i].a)/(CP[i+1].a-CP[i].a),0,1);return(i+f)/(CP.length-1)*100};
function railBuild(){$('railZones').innerHTML=CP.map((Z,i)=>`<div class="zt" data-i="${i}" style="bottom:${railPos(Z.a)}%;--mc:${Z.c1}"><i></i>${esc(Z.n)}<b>${Z.a.toLocaleString()}</b></div>`).join('');
  $('railFill').style.backgroundImage=`linear-gradient(to top,${CP.map(Z=>`${Z.c1} ${railPos(Z.a)}%`).join(',')})`}
function railSize(){railPlace(G.alt)}
let railShown=0,railRaf;
function railPlace(a){const p=railPos(a),H=$('rail').clientHeight;$('railBadge').style.transform=`translateY(calc(50% - ${p/100*H}px))`;$('railFill').style.clipPath=`inset(${100-p}% -10px 0 -10px)`}
function rail(){const a=G.alt;railPlace(a);$('railZone').textContent=CP[zoneAt(a)].n;
  const zi=zoneAt(a);document.querySelectorAll('#railZones .zt').forEach(el=>{el.classList.toggle('got',a>=CP[+el.dataset.i].a);el.classList.toggle('here',+el.dataset.i===zi)});
  cancelAnimationFrame(railRaf);const from=railShown,t0=performance.now();const step=n=>{const k=Math.min(1,(n-t0)/1500);railShown=Math.round(lerp(from,a,1-(1-k)**3));$('railAlt').textContent=railShown>=10000?(railShown/1000).toFixed(1).replace(/\.0$/,'')+'k':railShown.toLocaleString();if(k<1)railRaf=requestAnimationFrame(step)};railRaf=requestAnimationFrame(step)}

// other files can read railShown but only change it through this
const setRailShown = (v) => { railShown = v; };

export { LOTUS, RK, applyRoute, climbTo, rail, railBuild, railSize, setRailShown, setRoute };
