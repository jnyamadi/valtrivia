// What is saved in the browser: streak, results and settings.
import { CB, TIERS } from './data/tiers.js';
import { today } from './util.js';
import { REDEAL, isSet, swapIn } from './schedule.js';

let store={streak:0,last:'',hist:{},best:0,dmBest:0,runs:{inf:[],dm:[]},seen:{},set:{}};
try{store=Object.assign(store,JSON.parse(localStorage.getItem('radiantascent-v1')||'{}'))}catch(e){}
store.seen=store.seen||{};store.set=store.set||{};
if(store.tierV!==2){store.seen={};store.tierV=2}
if(Object.keys(store.seen).length)store.tiersSeen=1;store.dmDay=store.dmDay||{};
if(store.cur&&store.cur.date!==today())delete store.cur;
// a re-dealt day opens again for anyone who played an earlier set; the streak already counts today, so it stays
if(REDEAL[today()]){const d=today(),h=store.hist[d],c=store.cur;if(h&&!isSet(d,h.qids))delete store.hist[d];if(c&&!isSet(d,c.qids))delete store.cur;else if(c&&swapIn(d,c.qids,c.picks.length))c.qs=0}
store.bestStreak=Math.max(store.bestStreak||0,store.streak||0);
store.grid=store.grid||{hist:{}};if(store.grid.cur&&store.grid.cur.date!==today())delete store.grid.cur;
const save=()=>{try{localStorage.setItem('radiantascent-v1',JSON.stringify(store))}catch(e){}};
const RM=()=>store.set.motion==='reduced'||matchMedia('(prefers-reduced-motion: reduce)').matches;
function applySettings(){const cb=store.set.colors==='cb';TIERS.forEach((t,i)=>t.c=cb?CB[i]:t.c0);document.body.classList.toggle('rm',store.set.motion==='reduced')}

export { RM, applySettings, save, store };
