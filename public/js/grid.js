// The Agent Grid screen.
import { TIERS } from './data/tiers.js';
import { $, esc, fmt, norm, today } from './util.js';
import { dayNum } from './schedule.js';
import { RM, save, store } from './store.js';
import { S, audio } from './audio.js';
import { G, TH, colEdge } from './globe.js';
import { climbTo, rail, setRailShown, setRoute } from './rail.js';
import { banner, show } from './ui.js';
import { renderHome } from './home.js';
import { find } from './matching.js';
import { count } from './api.js';
import { LINK } from './results.js';
import { AGN, AGQ, AROLE, GLINE, GLN, GSPARE, gBest, gRoom, gTight, makeGrid } from './grid-puzzle.js';

// would putting agent a on square k leave some other square with nobody? (only matters while there are guesses left to fill it)
function gStrands(k,a){const P=GR.picks.slice(),C=GR.grid.cells,was=Math.min(GR.left,gRoom(C,P));P[k]=a;return 1+Math.min(GR.left-1,gRoom(C,P))<was}
let GR=null,gAcI=-1;
const gCell=k=>{const c=GR.grid.cells[k],a=GR.picks[k];return a?TIERS[c.T[a]].p+gTight(c):0};
const gLines=()=>GLN.filter(l=>l.every(k=>GR.picks[k])).length;
function gParts(){const P=GR.picks,C=GR.grid.cells;return{rank:P.reduce((s,a,k)=>s+(a?TIERS[C[k].T[a]].p:0),0),tight:P.reduce((s,a,k)=>s+(a?gTight(C[k]):0),0),lines:gLines()*GLINE,spare:P.every(Boolean)?GR.left*GSPARE:0}}
const gTotal=()=>{const p=gParts();return p.rank+p.tight+p.lines+p.spare};
function gridOpen(mode){audio();const d=today();let seed=d;
  if(mode==='practice')seed='p'+Math.floor(Math.random()*1e9);else if(store.grid.hist[d])mode='done';
  GR={mode:mode==='practice'?'practice':'daily',seed,grid:makeGrid(seed),picks:Array(9).fill(null),left:12,over:false,sel:0,fresh:-1};
  if(mode==='done'){const h=store.grid.hist[d];GR.picks=h.picks.slice();GR.left=h.left;GR.over=true}
  else if(mode!=='practice'&&store.grid.cur&&store.grid.cur.date===d){GR.picks=store.grid.cur.picks.slice();GR.left=store.grid.cur.left}
  if(!GR.over)count(mode==='practice'?'practice_start':'grid_start');
  setRoute('grid');const tot=gTotal();G.alt=tot;G.disp=tot;G.tw.to=NaN;setRailShown(tot);rail();
  $('gMsg').textContent='';$('gRes').hidden=true;show('grid');gSelNext();gRender();
  if(GR.over)gResult(false);else setTimeout(()=>$('gGuess').focus({preventScroll:true}),60);S.pop()}
function gSelNext(){if(!GR.picks.includes(null))return;for(let i=0;i<9;i++){const k=(GR.sel+i)%9;if(!GR.picks[k]){GR.sel=k;return}}}
function gSave(){if(GR.mode!=='daily')return;
  if(GR.over){store.grid.hist[GR.seed]={picks:GR.picks,left:GR.left,tot:gTotal(),filled:GR.picks.filter(Boolean).length};delete store.grid.cur}
  else store.grid.cur={date:GR.seed,picks:GR.picks,left:GR.left};save()}
function gRender(){const g=GR.grid;
  $('gMode').textContent=GR.mode==='daily'?'Agent Grid #'+(dayNum(GR.seed)+1):'Practice grid';
  $('gLeft').innerHTML=GR.over?'':`<b>${GR.left}</b> ${GR.left===1?'guess':'guesses'} left`;
  $('gRP').textContent=fmt(gTotal());$('gQuit').textContent=GR.over?'Main menu':'Leave';
  let h='<div></div>'+g.cols.map(c=>`<div class="ghd">${esc(c.label)}</div>`).join('');
  g.rows.forEach((r,i)=>{h+=`<div class="ghd row">${esc(r.label)}</div>`;
    for(let j=0;j<3;j++){const k=i*3+j,c=g.cells[k],a=GR.picks[k],lab=esc(r.label+' and '+g.cols[j].label);
      if(a){const t=c.T[a];h+=`<div class="gc done${k===GR.fresh?' new':''}" style="--c:${TIERS[t].c}" role="gridcell" aria-label="${lab}: ${esc(a)}, ${TIERS[t].n}"><b>${esc(a)}</b><small>${TIERS[t].n} · ${gCell(k).toLocaleString()}</small></div>`}
      else if(GR.over)h+=`<div class="gc miss" role="gridcell" aria-label="${lab}: empty"><small>${c.v.slice(0,4).map(esc).join(' · ')}${c.v.length>4?' …':''}</small></div>`;
      else h+=`<button type="button" class="gc${k===GR.sel?' sel':''}" data-k="${k}" aria-label="${lab}" aria-pressed="${k===GR.sel}"><i>+</i></button>`}});
  $('board').innerHTML=h;GR.fresh=-1;
  $('board').querySelectorAll('button.gc').forEach(b=>b.onclick=()=>{GR.sel=+b.dataset.k;gRender();$('gGuess').focus({preventScroll:true});S.tick()});
  $('gAsk').hidden=GR.over;
  if(!GR.over){const i=Math.floor(GR.sel/3),j=GR.sel%3;$('gWhich').innerHTML=`<b>${esc(g.rows[i].label)}</b> × <b>${esc(g.cols[j].label)}</b>`}
  colEdge()}
function gAc(){const ul=$('gAc'),k=norm($('gGuess').value);gAcI=-1;
  if(!k||!GR||GR.over){ul.hidden=true;$('gGuess').setAttribute('aria-expanded','false');return}
  const list=AGN.filter(a=>norm(a).includes(k)||AGQ.ans.find(x=>x.n===a).al.some(x=>norm(x).startsWith(k))).sort((a,b)=>(norm(b).startsWith(k)-norm(a).startsWith(k))||a.localeCompare(b)).slice(0,7);
  if(!list.length){ul.hidden=true;return}
  ul.innerHTML=list.map((a,i)=>`<li role="option" id="gAc${i}" data-a="${esc(a)}" class="${GR.picks.includes(a)?'used':''}" aria-selected="false">${esc(a)}<small>${GR.picks.includes(a)?'on the board':esc(AROLE[a]||'')}</small></li>`).join('');
  ul.hidden=false;$('gGuess').setAttribute('aria-expanded','true');
  ul.querySelectorAll('li').forEach(li=>li.onpointerdown=e=>{e.preventDefault();gGuess(li.dataset.a)})}
function gAcMove(d){const lis=[...$('gAc').querySelectorAll('li')];if($('gAc').hidden||!lis.length)return;gAcI=(gAcI+d+lis.length)%lis.length;lis.forEach((li,i)=>li.setAttribute('aria-selected',i===gAcI));$('gGuess').setAttribute('aria-activedescendant','gAc'+gAcI)}
function gCloseAc(){$('gAc').hidden=true;gAcI=-1;$('gGuess').setAttribute('aria-expanded','false')}
function gGuess(raw){if(!GR||GR.over)return;raw=String(raw).trim();if(!raw)return;gCloseAc();
  const r=find(AGQ,raw),a=r.hit?r.hit.n:r.near?r.near.n:null,m=$('gMsg');
  if(!a){m.className='msg';m.textContent=`“${raw}” isn't an agent.`;S.wrong();return}
  if(GR.picks.includes(a)){m.className='msg';m.textContent=`${a} is already on the board. Each agent can be used once.`;S.wrong();return}
  const k=GR.sel,c=GR.grid.cells[k],ro=GR.grid.rows[Math.floor(k/3)].label,co=GR.grid.cols[k%3].label;
  if(c.v.includes(a)&&gStrands(k,a)){m.className='msg';m.textContent=`${a} fits, but another square would have nobody left. Try someone else here. No guess used.`;$('gGuess').value='';S.wrong();return}
  GR.left--;$('gGuess').value='';
  if(c.v.includes(a)){const l0=gLines();GR.picks[k]=a;GR.fresh=k;const t=c.T[a];m.className='msg ok';m.innerHTML=`<b style="color:${TIERS[t].c}">${esc(a)} · ${TIERS[t].n}</b> +${fmt(TIERS[t].p)}${gTight(c)?` · only ${c.v.length} agents fit, +${gTight(c)}`:''}${gLines()>l0?` · ${gLines()-l0>1?gLines()-l0+' lines':'line'} done, +${(gLines()-l0)*GLINE}`:''}`;S.win(t);climbTo(gTotal(),true);gSelNext()}
  else{m.className='msg';m.textContent=`${a} doesn't fit ${ro} × ${co}.`;S.wrong()}
  if(GR.picks.every(Boolean)||GR.left<=0)GR.over=true;
  gSave();gRender();
  if(!c.v.includes(a)){const b=$('board').querySelector(`[data-k="${k}"]`);if(b){b.classList.remove('bad');void b.offsetWidth;b.classList.add('bad')}}
  if(GR.over)gResult(true);else $('gGuess').focus({preventScroll:true})}
function gShare(){const sq=['⬛','⬜','🟨','🟪','🟩','🟥','🌟'],g=GR.grid,f=GR.picks.filter(Boolean).length;
  return[`Valtrivia ${GR.mode==='daily'?'Agent Grid #'+(dayNum(GR.seed)+1):'practice grid'}`,...[0,1,2].map(i=>GR.picks.slice(i*3,i*3+3).map((a,j)=>a?sq[g.cells[i*3+j].T[a]]:'❌').join('')),`${f}/9 · ${fmt(gTotal())} · ${12-GR.left} guesses`,LINK].join('\n')}
function gResult(fresh){if(fresh)count(GR.mode==='practice'?'practice_done':'grid_done');
  const g=GR.grid,f=GR.picks.filter(Boolean).length,tot=gTotal(),best=gBest(g),pt=gParts();
  $('gRes').innerHTML=`<div class="kicker">${GR.mode==='daily'?'Agent Grid #'+(dayNum(GR.seed)+1):'Practice grid'} · ${f===9?'full board':f+' of 9 squares'}</div>
  <div class="stats"><div><b>${f} / 9</b><small>Squares filled</small></div><div><b>${fmt(tot)}</b><small>Scored</small></div><div><b>${12-GR.left}</b><small>Guesses used</small></div><div><b>${fmt(best)}</b><small>Best possible</small></div></div>
  <p class="bd gbd">${[['Ranks',pt.rank],['Tight squares',pt.tight],['Lines',pt.lines],['Spare guesses',pt.spare]].filter(x=>x[1]).map(([n,v])=>`${n} <b>${v.toLocaleString()}</b>`).join(' · ')||'No squares filled this time.'}</p>
  <div class="erow"><button class="btn cut" id="gShareB">Share result</button><button class="btn ghost" id="gPrac">Practice grid</button><button class="btn ghost" id="gHome">Main menu</button></div>
  <div class="copied" id="gCopied" aria-live="polite"></div>
  <div class="sec"><h3>Every agent that fit</h3><p class="gnote">Most obvious first. Yours is filled in.</p><ol class="glist">${g.cells.map((c,k)=>`<li><span class="gq">${esc(g.rows[Math.floor(k/3)].label)} × ${esc(g.cols[k%3].label)}</span><span>${c.v.map(a=>`<span class="gchip${GR.picks[k]===a?' me':''}" style="--c:${TIERS[c.T[a]].c}" title="${TIERS[c.T[a]].n}">${esc(a)}</span>`).join('')}</span></li>`).join('')}</ol></div>`;
  $('gRes').hidden=false;
  $('gShareB').onclick=()=>{const t=gShare();count('share');navigator.clipboard.writeText(t).then(()=>$('gCopied').textContent='Copied. Paste it anywhere.',()=>$('gCopied').textContent=t)};
  $('gPrac').onclick=()=>gridOpen('practice');$('gHome').onclick=()=>{renderHome();show('home');S.pop()};
  if(fresh){if(f===9){banner('Full board',TH.h1);S.fanfare()}else S.boom();setTimeout(()=>$('gRes').scrollIntoView({behavior:RM()?'auto':'smooth',block:'start'}),700)}}
$('gForm').addEventListener('submit',e=>{e.preventDefault();const lis=$('gAc').querySelectorAll('li');gGuess(gAcI>=0&&lis[gAcI]?lis[gAcI].dataset.a:$('gGuess').value)});
$('gGuess').addEventListener('input',gAc);
$('gGuess').addEventListener('keydown',e=>{if(e.key==='ArrowDown'){e.preventDefault();gAcMove(1)}else if(e.key==='ArrowUp'){e.preventDefault();gAcMove(-1)}else if(e.key==='Escape')gCloseAc()});
$('gGuess').addEventListener('blur',()=>setTimeout(()=>{if(document.activeElement!==$('gGuess'))gCloseAc()},120));
$('gGive').onclick=()=>{if(!GR||GR.over)return;GR.over=true;gSave();gRender();gResult(true)};
$('gQuit').onclick=()=>{gCloseAc();renderHome();show('home');S.pop()};

// other files can read GR but only change it through this
const setGR = (v) => { GR = v; };

export { gTotal, gridOpen, setGR };
