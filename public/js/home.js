// The main page.
import { STREAKS } from './data/maps.js';
import { $, esc, fmt, today, ymd } from './util.js';
import { LAUNCH, dayNum } from './schedule.js';
import { store } from './store.js';
import { G } from './globe.js';
import { rail, setRailShown, setRoute } from './rail.js';
import { stripHTML } from './ui.js';
import { FLAME } from './streaks.js';

/* ================= HOME ================= */
function renderHome(){
  $('homeStrip').innerHTML=stripHTML(false);
  const d=today(),done=store.hist[d];
  const cur=!done&&store.cur&&store.cur.date===d&&(store.cur.picks.length||store.cur.qs)?store.cur:null;
  $('dailyTxt').textContent=done?"See today's result":cur?"Continue today's ascent":"Start today's ascent";$('dailyNo').textContent=cur?cur.picks.length+' / 7':'#'+(dayNum(d)+1);
  const gd=store.grid.hist[d],gc=store.grid.cur&&store.grid.cur.date===d;$('gridTip').textContent=gd?`You've played today's grid (${gd.filled} / 9, ${fmt(gd.tot)}). Practice grids are unlimited.`:gc?'Your grid is saved. Pick up where you left off.':'A 3×3 board of agent pairs. Name an agent who fits each square. 12 guesses, each agent once. One daily grid, then unlimited practice.';
  $('dayLbl').textContent=new Date().toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'});
  const y=new Date();y.setDate(y.getDate()-1);
  $('streak').textContent=(store.last===d||store.last===ymd(y))&&store.streak?store.streak+'-day streak':'No streak yet';
  {const top=[...STREAKS].reverse().find(m=>(store.bestStreak||0)>=m.d);$('skBadge').innerHTML=top?`${FLAME}${esc(top.n)}`:'';$('skBadge').style.setProperty('--c',top?top.c:'')}
  $('best').textContent=store.best?fmt(store.best):'none yet';
  const pd=$('pastDate');pd.max=d;pd.min=LAUNCH;if(!pd.value||pd.value<LAUNCH||pd.value>d){const p=new Date();p.setDate(p.getDate()-1);pd.value=ymd(p)<LAUNCH?LAUNCH:ymd(p)}pd.parentNode.hidden=d<=LAUNCH;
  setRoute('daily');const alt=done?done.tot:0;G.alt=alt;G.disp=alt;G.tw.to=NaN;setRailShown(alt);rail();
}
setInterval(()=>{const n=new Date(),m=new Date(n);m.setHours(24,0,0,0);let s=Math.floor((m-n)/1000);const h=Math.floor(s/3600);s%=3600;$('nextIn').textContent=[h,Math.floor(s/60),s%60].map(x=>String(x).padStart(2,'0')).join(':')},1000);

export { renderHome };
