// Picks the prompts: the shared daily seven, and the order in Infinity.
import { TIERS } from './data/tiers.js';
import { CP0 } from './data/maps.js';
import { Q } from './data/prompts.js';
import { rng, ymd } from './util.js';

const ALL=Q.filter(q=>!q.off).map(q=>q.id);
function shuffled(r,ids=ALL){ids=ids.slice();for(let i=ids.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[ids[i],ids[j]]=[ids[j],ids[i]]}return ids}
const LAUNCH='2026-12-21';
const dayNum=d=>Math.round((new Date(d+'T12:00:00')-new Date(LAUNCH+'T12:00:00'))/864e5);
// Every prompt has a level (l: 1 easy, 2 medium, 3 hard) and topics (g). Prompts with a topic in common are too alike for one day: "block vision" and "put up a wall", say
const LV=Q.map(q=>+q.l||2),TOPICS=Q.map(q=>(q.g||'').split(' ').filter(Boolean)),alike=(i,j)=>TOPICS[i].some(g=>TOPICS[j].includes(g));
// what a prompt asks for. Several categories want an agent's name, so those count as one kind
const KIND=(names=>Q.map(q=>q.ans.every(a=>names.has(a.n))?'Agents':q.c))(new Set(Q[0].ans.map(a=>a.n)));
// days already played stay fixed when prompts are added or retired: 21 to 24 Dec 2026. 23 Dec was picked by hand, and 24 Dec only had its order changed
const PIN=[[89,26,6,50,55,61,27],[10,107,38,73,124,17,83],[9,106,81,19,6,127,23],[80,114,8,97,90,121,76]];
// 22 and 23 Dec 2026 were dealt three times each. REDEAL counts the deals: anyone who played an earlier set can play again, and DEALT1, the earlier sets, stays out of the next few days
const REDEAL={'2026-12-22':3,'2026-12-23':3},DEALT1=[85,11,7,94,19,37,120,117,113,82,5,21,78,35,57,9,31,39,104,20,47,0,22,36,33,42,35];
// later on 22 Dec prompt 48 (home city) was removed: 17 took its place. Results that already have 48 stay as they are
const SWAP={'2026-12-22':[48,17]};
const SCH=[],WINDOW=8,PLAYED=Q.map(()=>-16),topRP=i=>TIERS[Math.max(...Q[i].ans.map(a=>a.t))].p;
// one to three hard prompts with about as many easy ones, and a perfect day must be able to reach HQ
function fairDay(d){const n=l=>d.filter(i=>LV[i]===l).length,hard=n(3);return hard>=1&&hard<=3&&Math.abs(hard-n(1))<=1&&d.reduce((s,i)=>s+topRP(i),0)>=CP0[CP0.length-1].a}
// neighbours are never both hard and never the same kind
const goodOrder=d=>d.every((i,k)=>!k||!(LV[i]===3&&LV[d[k-1]]===3)&&KIND[i]!==KIND[d[k-1]]);
// daily schedule: seven random prompts, no two alike and none from the last WINDOW days. The longer a prompt hasn't come up, the likelier it is.
// Each day also rolls how many of each kind it takes (0 to 2), so no kind turns up on a fixed pattern. Draws again until the day is fair
function deal(n){
  const r=rng('deal'+n),wait=i=>n-PLAYED[i]-WINDOW,pool=ALL.filter(i=>wait(i)>0&&!(n<6&&DEALT1.includes(i)));
  for(let tries=0;tries<5000;tries++){
    let day=[];const room={};
    for(const [,i] of pool.map(i=>[r()**(1/wait(i)),i]).sort((a,b)=>b[0]-a[0])){
      const k=KIND[i];if(!(k in room))room[k]=Math.floor(r()*3);
      if(day.length<7&&room[k]&&!day.some(j=>alike(i,j))){day.push(i);room[k]--}}
    if(day.length===7&&fairDay(day))for(let k=0;k<200;k++){if(goodOrder(day))return day;day=shuffled(r,day)}}
  return shuffled(r,pool).slice(0,7)}
function sched(n){while(SCH.length<=n){const k=SCH.length,day=PIN[k]?PIN[k].slice():deal(k);day.forEach(i=>PLAYED[i]=k);SCH.push(day)}return SCH[n]}
function pickDay(d){const n=dayNum(d);return n>=0?sched(n):shuffled(rng('day'+d)).slice(0,7)}
// is q this day's set in any order, or the same set from before its swap?
function isSet(d,q){const key=x=>x.slice(0,7).sort((a,b)=>a-b).join(),a=key(q||[]),now=pickDay(d),s=SWAP[d];return a===key(now)||!!s&&a===key(now.map(i=>i===s[1]?s[0]:i))}
// a started set gets the new prompt too, unless the old one is already answered. True if the prompt on screen changed
function swapIn(d,q,done){const s=SWAP[d],k=s?q.indexOf(s[0]):-1;if(k<done)return false;q[k]=s[1];return k===done}
// Deathmatch: one shared prompt a day, never one of that day's seven
const BIG=ALL.filter(i=>Q[i].ans.length>=12&&Q[i].dm!=='0');
function dmRaw(d){const day=new Set(pickDay(d)),c=BIG.filter(i=>!day.has(i));return{c,i:c[Math.floor(rng('dm'+d)()*c.length)]}}
const DMPIN={'2026-12-21':74,'2026-12-22':39,'2026-12-23':54,'2026-12-24':36};   // Deathmatch prompts already played stay fixed
function dmDay(d){if(DMPIN[d]!=null)return DMPIN[d];const y=new Date(d+'T12:00:00');y.setDate(y.getDate()-1);const a=dmRaw(d),yi=DMPIN[ymd(y)]??dmRaw(ymd(y)).i;if(a.i!==yi)return a.i;const c=a.c.filter(i=>i!==a.i);return c[Math.floor(rng('dm2'+d)()*c.length)]}
/* ================= GAME ================= */
const FOCUS={mixed:{n:'Mixed',d:'Everything, shuffled.',c:null},agents:{n:'Agents, abilities and guns',d:'Roles, kits, origins and the arsenal.',c:['Agents','Abilities','Arsenal']},lore:{n:'Lore, maps and trivia',d:'Radiants, Kingdom, maps, modes and fun facts.',c:['Lore','Maps','Modes','Trivia']},scene:{n:'Esports and culture',d:'Teams, pros, skins and comms.',c:['Esports','Cosmetics','Comms']}};
const infSecs=i=>Math.max(12,30-2*Math.floor(i/2));
// a new lap keeps the last third of the old one out of its first third, so nothing comes straight back
function spaced(ids,prev=[]){const out=[],left=ids.slice(),gap=Math.floor(ids.length/3),old=new Set(prev.slice(-gap));
  while(left.length){const tail=prev.concat(out),last=tail[tail.length-1],near=tail.slice(-5),ok=i=>out.length>=gap||!old.has(i);
    let k=left.findIndex(i=>ok(i)&&(last==null||Q[i].c!==Q[last].c)&&!near.some(j=>alike(i,j)));
    if(k<0)k=left.findIndex(i=>ok(i)&&(last==null||Q[i].c!==Q[last].c));if(k<0)k=left.findIndex(ok);if(k<0)k=0;out.push(left.splice(k,1)[0])}
  return out}

export { ALL, BIG, FOCUS, LAUNCH, LV, REDEAL, WINDOW, alike, dayNum, dmDay, infSecs, isSet, pickDay, shuffled, spaced, swapIn };
