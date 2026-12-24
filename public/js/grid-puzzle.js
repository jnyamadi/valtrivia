// Agent Grid rules: builds boards that can always be finished.
import { TIERS } from './data/tiers.js';
import { Q } from './data/prompts.js';
import { norm, rng } from './util.js';

/* ================= AGENT GRID ================= */
const AGQ=Q[0],AGN=AGQ.ans.map(a=>a.n),APOP=Object.fromEntries(AGQ.ans.map(a=>[a.n,a.t]));
const qByT=t=>Q.find(q=>norm(q.t)===norm(t));
const GCATS=[
 ['Duelist','role','Name a Duelist'],['Initiator','role','Name an Initiator'],['Controller','role','Name a Controller'],['Sentinel','role','Name a Sentinel'],
 ['Launch roster (2020)','era','Name an agent from the 2020 launch roster'],['Released 2021–22','era','Name an agent released in 2021 or 2022'],['Released 2023 or later','era','Name an agent released in 2023 or later'],
 ['From Europe or Asia','origin','Name an agent from Europe or Asia'],['From the Americas or Africa','origin','Name an agent from the Americas or Africa'],
 ['Is a Radiant','rad','Name an agent who is a Radiant'],['Not a Radiant','rad',"Name an agent who isn't a Radiant"],
 ['Can blind','','Name an agent who can blind enemies'],['Can block vision','','Name an agent who can block vision'],['Can heal or revive','','Name an agent who can heal or revive'],
 ['Can slow, stun or trap','','Name an agent who can slow, stun or trap enemies'],['Has a damaging ability','','Name an agent with a damaging ability'],['Can put up a wall','','Name an agent who can put up a wall'],
 ['Can dash or teleport','','Name an agent with a dash, teleport or movement ability'],['Uses a drone, bot or creature','','Name an agent who uses a drone, bot or creature'],
 ['Worked for Kingdom','','Name an agent who has worked for Kingdom Corporation'],['Wears a mask','','Name an agent who wears a mask']
].map(([label,g,t])=>{const q=qByT(t);return{label,g,s:new Set(q?q.ans.map(a=>a.n):[])}}).filter(c=>c.s.size);
const AROLE={};GCATS.filter(c=>c.g==='role').forEach(c=>c.s.forEach(a=>AROLE[a]=c.label));
const gShuf=(r,a)=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const GW={'Is a Radiant':.3,'Has a damaging ability':.35,'Not a Radiant':.8};   // these fit almost any board, so they'd show up every day
const gWShuf=(r,a)=>a.map(c=>[Math.pow(r(),1/(GW[c.label]||1)),c]).sort((x,y)=>y[0]-x[0]).map(x=>x[1]);
function gSolvable(cells){const used=new Set(),ord=cells.map((v,i)=>i).sort((a,b)=>cells[a].length-cells[b].length);
  const go=k=>{if(k===ord.length)return true;for(const a of cells[ord[k]]){if(used.has(a))continue;used.add(a);if(go(k+1))return true;used.delete(a)}return false};return go(0)}
// the most empty squares that can still be filled with agents not on the board yet
function gRoom(cells,picks){const on=new Set(picks.filter(Boolean)),at={};
  const go=(k,seen)=>cells[k].v.some(a=>{if(on.has(a)||seen.has(a))return false;seen.add(a);if(at[a]===undefined||go(at[a],seen)){at[a]=k;return true}return false});
  return picks.reduce((n,p,k)=>n+(!p&&go(k,new Set())?1:0),0)}
// rarity inside a square: the square's most popular agents are Iron, its least popular the top tier it allows
function gTiers(v){const lv=[...new Set(v.map(a=>APOP[a]))].sort((a,b)=>a-b),mx=Math.min(6,v.length+1),T={};
  v.forEach(a=>T[a]=lv.length>1?Math.round(lv.indexOf(APOP[a])/(lv.length-1)*mx):Math.min(2,mx));return T}
function makeGrid(seed){const r=rng('grid'+seed),era=r()<.3,top=GCATS.filter(c=>c.g===(era?'era':'role')),side=GCATS.filter(c=>c.g!==(era?'era':'role'));
  for(let k=0;k<4000;k++){const cols=gShuf(r,top).slice(0,3),rows=[],g=new Set();
    for(const c of gWShuf(r,side)){if(rows.length===3)break;if(c.g&&g.has(c.g))continue;rows.push(c);if(c.g)g.add(c.g)}
    const cells=[];let ok=true;
    for(const ro of rows){for(const co of cols){const v=AGN.filter(a=>ro.s.has(a)&&co.s.has(a));if(v.length<2||v.length===co.s.size){ok=false;break}cells.push(v)}if(!ok)break}
    if(!ok||!gSolvable(cells))continue;
    return{rows,cols,cells:cells.map(v=>({v:v.sort((a,b)=>APOP[a]-APOP[b]||a.localeCompare(b)),T:gTiers(v)}))}}}
// on top of the rank: squares hardly anyone fits, finished rows and columns, and guesses left over on a full board
const GLINE=200,GSPARE=100,gTight=c=>c.v.length<=2?300:c.v.length===3?150:0,GLN=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8]];
// the true best score for a grid: every way to hand out nine different agents, a full board and nine guesses
function gBest(g){let D=new Map([[0,0]]);for(const a of AGN){const N=new Map(D);for(const[m,v]of D)g.cells.forEach((c,k)=>{if(m>>k&1||!(a in c.T))return;const n=m|1<<k,x=v+TIERS[c.T[a]].p+gTight(c);if(x>(N.get(n)??-1))N.set(n,x)});D=N}return D.get(511)+GLN.length*GLINE+3*GSPARE}

export { AGN, AGQ, AROLE, GLINE, GLN, GSPARE, gBest, gRoom, gSolvable, gTight, makeGrid };
