// Streak rewards and route colours.
import { CP, CP0, STREAKS, SWAPS, TDM } from './data/maps.js';
import { $, esc, today, ymd } from './util.js';
import { save, store } from './store.js';
import { S } from './audio.js';
import { TRAILS, tdmOn, trailOn } from './route.js';
import { G } from './globe.js';
import { applyRoute } from './rail.js';
import { banner, openM } from './ui.js';
import { renderHome } from './home.js';

/* ================= STREAK REWARDS ================= */
const FLAME='<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-3-1-6 1-9Z"/></svg>';
const curStreak=()=>{const d=today(),y=new Date();y.setDate(y.getDate()-1);return(store.last===d||store.last===ymd(y))?store.streak||0:0};
function trailSvg(k,h=22){const T=TRAILS[k];return`<svg viewBox="0 0 120 ${h}" preserveAspectRatio="none" aria-hidden="true">${[0,1,2,3].map(i=>`<path d="M${i*30} ${h-4} Q${i*30+15} 2 ${i*30+30} ${h-4}" fill="none" stroke="${T.col(i,i*900)}" stroke-width="3" stroke-linecap="round"/>`).join('')}</svg>`}
function openStreak(){const s=curStreak(),best=store.bestStreak||0,nx=STREAKS.find(m=>m.d>best);
  $('skNow').textContent=s;$('skSub').textContent=`day streak${best>s?' · best '+best:''}`;
  $('skLadder').innerHTML=STREAKS.map(m=>{const on=best>=m.d,prev=STREAKS[STREAKS.indexOf(m)-1],from=prev?prev.d:0,pc=on?100:Math.max(0,Math.min(100,(s-from)/(m.d-from)*100));
    return`<li class="${on?'on':'off'}" style="--c:${m.c}"><span class="flame">${FLAME}</span><span><b>${m.d}-day streak · ${esc(m.n)}</b><small>${esc(TRAILS[m.t].n)} route + ${esc(m.m)} on your globe</small>${!on&&m===nx?`<div class="skbar"><i style="width:${pc}%"></i></div>`:''}</span><em>${on?'Unlocked':m===nx?(m.d-s)+' to go':'Locked'}</em></li>`}).join('');
  $('skTdm').innerHTML=TDM.map(T=>{const on=tdmOn(T);return`<div class="tdm${on?' on':''}" style="--c:${T.c}"><i aria-hidden="true"></i><b>${esc(T.n)}</b><small>${on?esc(T.why):T.d+'-day streak'}</small></div>`}).join('');
  $('skRoute').onclick=()=>{$('mStreak').hidden=true;openRoute()};
  if($('mStreak').hidden)openM('mStreak')}
function trailPick(el,again){el.innerHTML=Object.entries(TRAILS).map(([k,T])=>{const on=trailOn(k)||k==='maps',sel=(trailOn(store.trail)?store.trail:'maps')===k;
    return`<button type="button" class="trail${sel?' sel':''}" data-t="${k}" ${on?'':'disabled'} aria-pressed="${sel}">${trailSvg(k)}${esc(T.n)}<small>${k==='maps'?'Default':on?'Unlocked':T.d+'-day streak'}</small></button>`}).join('');
  el.querySelectorAll('.trail:not([disabled])').forEach(b=>b.onclick=()=>{store.trail=b.dataset.t;save();again();S.pop()})}
function openRoute(){store.swaps=store.swaps||{};const stopA=n=>CP0.find(Z=>Z.n===n).a.toLocaleString();
  $('rtStops').innerHTML=SWAPS.map(w=>{const T=TDM.find(t=>t.n===w.m),on=tdmOn(T),cur=on&&store.swaps[w.slot]===w.m;
    return`<div class="rts" style="--c:${T.c}"><span><b>${esc(w.slot)} stop</b><small>${stopA(w.slot)} RP${w.note?' · '+esc(w.note):''}</small></span><div class="seg"><button type="button" data-s="${w.slot}" data-v="" aria-pressed="${!cur}">${esc(w.slot)}</button><button type="button" data-s="${w.slot}" data-v="${w.m}" aria-pressed="${cur}" ${on?'':'disabled'}>${on?'':'🔒 '}${esc(w.m)}</button></div>${on?'':`<small class="lk">${T.d}-day streak</small>`}</div>`}).join('')+
    (()=>{const G4=TDM[4],on=tdmOn(G4);return`<div class="rts" style="--c:${G4.c}"><span><b>Glitch takeover</b><small>${on?'Glitch takes over one stop of your choice':G4.d+'-day streak'}</small></span><select id="rtGlitch" ${on?'':'disabled'} aria-label="Stop for Glitch to take over"><option value="">Off</option>${CP0.filter(Z=>!Z.hq).map(Z=>`<option value="${esc(Z.n)}" ${store.glitchAt===Z.n?'selected':''}>${esc(Z.n)}</option>`).join('')}</select></div>`})();
  $('rtStops').querySelectorAll('.seg button:not([disabled])').forEach(b=>b.onclick=()=>{if(b.dataset.v)store.swaps[b.dataset.s]=b.dataset.v;else delete store.swaps[b.dataset.s];applyRoute();openRoute();S.pop();const Z=CP.find(z=>z.slot===b.dataset.s);if(Z)G.peek={lo:Z.lo,la:Z.la,until:performance.now()+4000}});
  const gs=$('rtGlitch');if(gs)gs.onchange=()=>{store.glitchAt=gs.value;applyRoute();S.pop();const Z=CP.find(z=>z.slot===gs.value);if(Z)G.peek={lo:Z.lo,la:Z.la,until:performance.now()+4000}};
  trailPick($('rtTrails'),openRoute);
  $('rtReset').onclick=()=>{store.swaps={};store.glitchAt='';store.trail='maps';applyRoute();openRoute();S.pop()};
  if($('mRoute').hidden)openM('mRoute')}
function celebrate(m){$('rwFlame').innerHTML=FLAME;$('rwFlame').style.setProperty('--c',m.c);$('rwKick').textContent='Streak reward';$('rwT').textContent=`${m.d}-day streak`;
  const T=TDM.find(x=>x.n===m.m);$('rwTxt').innerHTML=`You earned the <b style="color:${m.c}">${esc(m.n)}</b> badge, the <b>${esc(TRAILS[m.t].n)}</b> route and a new Team Deathmatch map on your globe.`;
  $('rwPrev').innerHTML=trailSvg(m.t,40)+`<span class="rwm" style="--c:${T.c}"><i></i>${esc(T.n)} · ${esc(T.why)}</span>`;G.peekNext=T;$('rwUse').onclick=()=>{store.trail=m.t;save();$('mReward').hidden=true;S.pop();if(!$('home').hidden)renderHome()};
  openM('mReward');banner(m.d+'-day streak',m.c);S.fanfare()}
$('bStreak').onclick=()=>{openStreak();S.pop()};

new MutationObserver(()=>{const T=G.peekNext;if(!$('mReward').hidden||!T)return;G.peekNext=null;if(!T.orbit)G.peek={lo:T.lo,la:T.la,until:performance.now()+4500};else G.peek={orbit:1,la:.35,until:performance.now()+5000}}).observe($('mReward'),{attributes:true,attributeFilter:['hidden']});

export { FLAME, celebrate };
