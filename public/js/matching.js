// Works out which answer a player meant, typos included.
import { Q } from './data/prompts.js';
import { KEYS, KW } from './data/abilities.js';
import { lev, norm } from './util.js';

const GEN=['ult','ultimate','ulti','ability','abil','signature','sig'];
const AGENTS=Q[0].ans.map(a=>a.n),AGK={};Q[0].ans.forEach(a=>{AGK[norm(a.n)]=a.n;a.al.forEach(x=>AGK[norm(x)]=a.n)});
const AGKEYS=Object.keys(AGK).sort((a,b)=>b.length-a.length);
const ABIL=Q.find(q=>q.t==='Name any agent ability').ans.map(a=>({n:a.n,ag:a.no,kw:(KW[a.n]||'').split('|').filter(Boolean)}));
const KWOF={};ABIL.forEach(x=>KWOF[x.n]=x.kw.map(norm).concat(x.kw.includes('ult')?['ultimate','ulti']:[],KEYS[x.n]?[KEYS[x.n].toLowerCase()]:[]));
Q.forEach(q=>{q.dict=q.c==='Abilities'?'abilities':q.ans.every(a=>AGK[norm(a.n)])?'agents':null});
function agentSplit(k){for(const key of AGKEYS){if(key.length<3){if(k.startsWith(key))return{ag:AGK[key],rest:k.slice(key.length)};continue}
  if(k.startsWith(key))return{ag:AGK[key],rest:k.slice(key.length)};
  if(k.endsWith(key))return{ag:AGK[key],rest:k.slice(0,k.length-key.length)}}return null}
const kwOne=(name,rest)=>(KWOF[name]||[]).some(w=>w===rest||(rest.length>3&&lev(w,rest)<=1))||(rest.length>=3&&norm(name).startsWith(rest));
const kwHit=(name,rest)=>kwOne(name,rest)||(rest.length>2&&rest[0]==='s'&&kwOne(name,rest.slice(1)));
const KNOWN={};Q.forEach(q=>q.ans.forEach(a=>[a.n,...a.al].forEach(x=>{const m=KNOWN[q.c]=KNOWN[q.c]||Object.create(null),k=norm(x);(m[k]=m[k]||new Set()).add(a.n)})));
function find(q,raw){const k=norm(raw);if(!k)return{};
  for(const a of q.ans)if(norm(a.n)===k||a.al.some(x=>norm(x)===k))return{hit:a};
  if(q.dict==='abilities'){const sp=agentSplit(k);
    if(sp){const mine=q.ans.filter(a=>a.no===sp.ag);
      if(!mine.length)return{};
      if(!sp.rest||GEN.includes(sp.rest)&&!mine.some(a=>kwHit(a.n,sp.rest)))return mine.length===1?{hit:mine[0],via:raw}:{ask:sp.ag};
      const m=mine.filter(a=>kwHit(a.n,sp.rest));if(m.length)return{hit:m[0],via:raw};
      const other=ABIL.some(x=>x.ag===sp.ag&&!mine.some(a=>a.n===x.n)&&kwHit(x.n,sp.rest));
      return!other&&mine.length===1?{hit:mine[0],via:raw}:{}}}
  const kn=(KNOWN[q.c]||{})[k];if(kn&&!q.ans.some(a=>kn.has(a.n)))return{};   // a real answer to another prompt isn't a typo of this one's
  if(k==='valorant')return{};   // the game's own name isn't a typo of "VALORANT GO!"
  let best=null,bd=9;const near=a=>q.ans.length<=300||a.t<5||norm(a.n).length>7;   // in a very long list of short handles, the rare ones must be spelled right
  for(const a of q.ans)if(near(a))for(const key of[a.n,...a.al]){const d=lev(k,norm(key));if(d<bd){bd=d;best=a}}
  return k.length>=4&&bd<=(k.length>=8?2:1)?{near:best}:{}}

export { ABIL, AGENTS, AGK, AGKEYS, agentSplit, find };
