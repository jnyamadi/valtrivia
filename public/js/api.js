// Talks to the server: scores, percentile and visit counts.
import { $, esc, fmt, today } from './util.js';
import { REDEAL } from './schedule.js';
import { save, store } from './store.js';
import { run } from './state.js';
import { showPct } from './game.js';

/* scores. Inside Claude they go to Claude's database; on the game's own website to /api (see src/worker.js). Players only ever see their own runs and how their daily compares */
let DB=null,USR=null,UID=null;
const SITE=!window.claude&&/^https?:$/.test(location.protocol)&&!/(claude|anthropic)/.test(location.hostname);
const cap=n=>{try{return window.claude?.use?window.claude.use(n):Promise.resolve(null)}catch(e){return Promise.resolve(null)}};
const capsReady=(async()=>{try{DB=await cap('db');USR=await cap('user');UID=USR?await USR.id():null}catch(e){}})();
// website players get a random ID and a random label, so the owner can tell runs apart; there are no accounts
const NAMEA=['Swift','Quiet','Lucky','Rapid','Frosty','Golden','Silent','Brave','Cosmic','Midnight','Clever','Mellow','Stormy','Scarlet','Hidden','Electric'],NAMEB=['Falcon','Otter','Comet','Wolf','Lynx','Raven','Tiger','Heron','Panda','Badger','Orca','Bison','Gecko','Moose','Hawk','Koala'];
const anyOf=a=>a[Math.floor(Math.random()*a.length)];
function player(){let p=store.player;if(!p||!/^[0-9a-f]{32}$/.test(p.t||'')){const b=crypto.getRandomValues(new Uint8Array(16));p=store.player={t:[...b].map(x=>x.toString(16).padStart(2,'0')).join(''),name:`${anyOf(NAMEA)} ${anyOf(NAMEB)} ${10+Math.floor(Math.random()*90)}`};save()}return p}
async function api(route,body){const c=new AbortController(),t=setTimeout(()=>c.abort(),10000);
  try{const r=await fetch('/api/'+route,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({t:player().t,...body}),signal:c.signal}),d=await r.json().catch(()=>null);if(!r.ok||!d)throw Object.assign(new Error(d&&d.error||'failed'),{told:!!d&&r.status<500,none:!d});return d}finally{clearTimeout(t)}}
// website only: adds one to a daily total such as "daily_start", at most once a day per browser. No player ID is sent
function count(what){if(!SITE||navigator.webdriver)return;const d=today();
  if(!store.ct||store.ct.d!==d)store.ct={d,k:[]};if(store.ct.k.includes(what))return;store.ct.k.push(what);save();
  fetch('/api/count',{method:'POST',keepalive:true,headers:{'content-type':'application/json'},body:JSON.stringify({what,day:d})}).catch(()=>{})}
// a visit is a page someone kept open for three seconds; anyone with something saved here has been before
{const back=!!(store.ct||store.tiersSeen||store.last),seen=()=>{if(!document.hidden)return count(back?'visit_back':'visit_new');document.addEventListener('visibilitychange',seen,{once:true})};
  if(!(store.ct&&store.ct.d===today()&&store.ct.k.some(k=>k.startsWith('visit'))))setTimeout(seen,3000)}
function localRuns(mode,entry){
  store.runs=store.runs||{inf:[],dm:[]};const L=store.runs[mode]=store.runs[mode]||[];
  if(entry){L.push(entry);L.sort((a,b)=>b.score-a.score);L.splice(5);save()}
  $('myList').innerHTML=L.length?L.map((r,i)=>`<li class="${r===entry?'me':''}"><span class="r">${i+1}</span><span class="nm">${esc(r.date)}<small>${esc(r.n)} ${mode==='dm'?'answers':'rounds'}</small></span><span class="sc">${esc(fmt(r.score))}</span></li>`).join(''):'<li><span class="r">–</span><span class="nm">No runs yet</span><span class="sc"></span></li>';
}
// keeps the best run on the server. Nothing comes back: only the game's owner can look at the list
async function board(mode,score,n,day,qid){
  if(SITE)return void api('score',{name:player().name,mode,day,score,n}).catch(()=>{});
  await Promise.race([capsReady,new Promise(r=>setTimeout(r,8000))]);
  if(!DB||!UID)return;
  // Deathmatch is per day: everyone plays the same prompt, and a new day replaces yesterday's row
  const me=DB.collection('lb_'+mode).doc(UID),dm=mode==='dm';
  try{const snap=await me.get(),v=snap.exists?snap.data():null,old=v&&(!dm||v.day===day)?Number(v.score)||0:-1;
    if(score>old)await me.set(dm?{score,n,at:Date.now(),day,q:qid}:{score,n,at:Date.now()})}catch(e){}
}

/* today's daily scores: the end screen compares against real players once 10 others have finished */
const realPct=(day,others,lo,eq)=>{if(others<10||!run||run.mode!=='daily'||run.date!==day)return;showPct(Math.max(0,Math.min(99,Math.round(100*(lo+eq/2)/others))),'real',others+1)};
async function dailyPct(score,day){
  if(SITE){try{const d=await api('daily',{name:player().name,day,score,deal:REDEAL[day]||1});realPct(day,d.others,d.below,d.equal)}catch(e){}return}
  await Promise.race([capsReady,new Promise(r=>setTimeout(r,8000))]);
  if(!DB)return;
  const col=DB.collection('lb_daily'),key=day+(REDEAL[day]?'#'+REDEAL[day]:'');   // scores from a re-dealt day's earlier sets don't mix with the latest
  try{if(UID){const me=col.doc(UID),snap=await me.get(),v=snap.exists?snap.data():null;if(!v||v.day!==key||v.v!==2)await me.set({score,day:key,at:Date.now(),v:2})}}catch(e){}
  try{let docs;
    try{docs=(await col.where('day','==',key).limit(1000).get()).docs}
    catch(e){docs=(await col.limit(1000).get()).docs.filter(d=>(d.data()||{}).day===key)}
    const others=docs.filter(d=>d.id!==UID&&(d.data()||{}).day===key&&(d.data()||{}).v===2).map(d=>Number((d.data()||{}).score)||0);
    realPct(day,others.length,others.filter(x=>x<score).length,others.filter(x=>x===score).length)}catch(e){}
}

export { DB, SITE, UID, api, board, capsReady, count, dailyPct, localRuns };
