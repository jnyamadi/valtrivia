// The suggestion list under the answer box.
import { Q } from './data/prompts.js';
import { $, esc, norm } from './util.js';
import { run } from './state.js';
import { ABIL, AGENTS, AGK, AGKEYS, agentSplit } from './matching.js';
import { submit } from './game.js';

/* suggestion dropdown: searches the whole game (right and wrong answers), never just this prompt's answers */
let acItems=[],acSel=-1;
function closeAc(){acItems=[];acSel=-1;$('ac').hidden=true;$('ac').innerHTML='';$('guess').setAttribute('aria-expanded','false');$('guess').removeAttribute('aria-activedescendant')}
function suggest(){
  const q=run&&!run.done&&Q[run.qids[run.i]],inp=$('guess');
  if(!q||!q.dict||inp.disabled)return closeAc();
  const k=norm(inp.value);if(k.length<2)return closeAc();
  let items=[];
  if(q.dict==='agents'){items=AGENTS.filter(n=>norm(n).startsWith(k)||AGKEYS.some(a=>AGK[a]===n&&a.length>2&&a.startsWith(k))||(k.length>=3&&norm(n).includes(k))).map(n=>({v:n,l:n,s:'',p:norm(n).startsWith(k)?0:1}))}
  else{const sp=agentSplit(k);
    items=ABIL.filter(x=>norm(x.n).startsWith(k)||(k.length>=3&&norm(x.n).includes(k))||(sp&&x.ag===sp.ag&&(!sp.rest||x.kw.some(w=>norm(w).startsWith(sp.rest))||norm(x.n).startsWith(sp.rest)))||(!sp&&norm(x.ag).startsWith(k)))
      .map(x=>({v:x.n,l:x.n,s:x.ag+(x.kw[0]&&x.kw[0]!==x.n.toLowerCase()?' · '+x.kw[0]:''),p:norm(x.n).startsWith(k)?0:1}))}
  items.sort((a,b)=>a.p-b.p);acItems=items.slice(0,7);acSel=-1;
  if(!acItems.length)return closeAc();
  $('ac').innerHTML=acItems.map((it,i)=>`<li role="option" id="ac${i}" aria-selected="false" data-i="${i}"><span>${esc(it.l)}</span>${it.s?`<small>${esc(it.s)}</small>`:''}</li>`).join('');
  $('ac').hidden=false;inp.setAttribute('aria-expanded','true');
}
function acMove(d){if(!acItems.length)return;acSel=(acSel+d+acItems.length)%acItems.length;[...$('ac').children].forEach((li,i)=>li.setAttribute('aria-selected',i===acSel));$('guess').setAttribute('aria-activedescendant','ac'+acSel);$('ac').children[acSel].scrollIntoView({block:'nearest'})}
function acPick(i){const it=acItems[i];if(!it)return;$('guess').value=it.v;closeAc();submit(it.v)}
$('guess').addEventListener('input',suggest);
$('guess').addEventListener('keydown',e=>{if($('ac').hidden)return;
  if(e.key==='ArrowDown'){e.preventDefault();acMove(1)}else if(e.key==='ArrowUp'){e.preventDefault();acMove(-1)}
  else if(e.key==='Enter'&&acSel>=0){e.preventDefault();acPick(acSel)}else if(e.key==='Escape'){closeAc()}});
$('guess').addEventListener('blur',()=>setTimeout(closeAc,120));
$('ac').addEventListener('mousedown',e=>{const li=e.target.closest('li');if(li){e.preventDefault();acPick(+li.dataset.i)}});

export { closeAc };
