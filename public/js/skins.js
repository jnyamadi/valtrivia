// Skin edition colours and labels.
import { Q } from './data/prompts.js';
import { esc, norm } from './util.js';

const CATC={Agents:'#ff5a68',Lore:'#c98bff',Abilities:'#3ee0c8',Maps:'#ffb347',Arsenal:'#9fb2ff',Modes:'#e8dcc4',Trivia:'#f6a0ff',Cosmetics:'#ff79b8',Esports:'#ffd166',Comms:'#86e08f'};
// skin tiers in the colours the game's store uses; each line's tier comes from the "... edition" prompts
const ED={Select:'#5a9fe2',Deluxe:'#009587',Premium:'#d1548d',Exclusive:'#f5955b',Ultra:'#fad663'},EDRX=/\b(Select|Deluxe|Premium|Exclusive|Ultra) edition\b/,EDM={};
Object.keys(ED).forEach(e=>{const q=Q.find(q=>(q.t.match(EDRX)||[])[1]===e);if(q)q.ans.forEach(a=>EDM[norm(a.n)]=e)});
const edOf=(q,a)=>!a||q.c!=='Cosmetics'||!/skin|melee/.test(q.t)||EDRX.test(q.t)?null:EDM[norm(a.n)]||EDM[norm(a.no||'')]||EDM[norm(a.n.replace(/ 2\.0$/,''))]||null;
const edTag=e=>e?`<em class="edt" style="--e:${ED[e]}">${e} edition</em>`:'',edDot=e=>e?`<i class="edd" style="--e:${ED[e]}" title="${e} edition"></i>`:'';
const qH=t=>esc(t).replace(EDRX,(m,e)=>`<em class="edq" style="--e:${ED[e]}">${m}</em>`);

export { CATC, ED, EDRX, edDot, edOf, edTag, qH };
