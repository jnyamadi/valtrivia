// The end screen: recap, answer pools and sharing.
import { TIERS, ticon } from './data/tiers.js';
import { CP, STREAKS } from './data/maps.js';
import { Q } from './data/prompts.js';
import { $, esc, fmt, norm, rng, ymd } from './util.js';
import { CATC, ED, edDot, edOf, edTag, qH } from './skins.js';
import { FOCUS, dayNum } from './schedule.js';
import { save, store } from './store.js';
import { run, setRun, snap } from './state.js';
import { S } from './audio.js';
import { altMax, zoneAt } from './route.js';
import { G, TH } from './globe.js';
import { LOTUS, rail, setRailShown, setRoute } from './rail.js';
import { banner, show } from './ui.js';
import { renderHome } from './home.js';
import { find } from './matching.js';
import { board, count, dailyPct, localRuns } from './api.js';
import { fbShow } from './feedback.js';
import { pctEst, ptsOf, showPct, start, stop, total } from './game.js';
import { openPick } from './settings.js';
import { celebrate } from './streaks.js';

function finish(viewOnly){
  stop();const m=run.mode,dm=m==='dm',inf=m==='inf',tot=total();setRoute(m);if(!viewOnly&&!dm)count(m+'_done');
  if(m==='daily'&&!viewOnly){const y=new Date();y.setDate(y.getDate()-1);
    store.streak=store.last===ymd(y)?store.streak+1:store.last===run.date?store.streak:1;store.last=run.date;
    {const was=store.bestStreak||0;store.bestStreak=Math.max(was,store.streak);run.skHit=STREAKS.find(m=>m.d===store.streak&&m.d>was)||null;run.skDay=STREAKS.find(m=>m.d===store.streak)||null}
    store.hist[run.date]={qids:run.qids.slice(0,7),picks:run.picks,tot};if(store.cur&&store.cur.date===run.date)delete store.cur;save()}
  let rec=false;if(inf&&tot>store.best){store.best=tot;save();rec=true}if(dm&&run.ranked){store.dmDay[run.date]=tot;save()}
  const zi=zoneAt(tot),Z=CP[zi],nx=CP[zi+1];
  const steps=dm?run.found.map(a=>({n:a.n,t:a.t})):run.picks.map(p=>({n:p.n,t:p.t,raw:p.raw,qid:p.qid,...(p.sk?{sk:1}:{})}));
  const good=steps.filter(s=>s.t>=0),best=good.reduce((b,s)=>!b||s.t>b.t?s:b,null);
  $('eKick').textContent=dm?`${run.ranked?"Today's Deathmatch":'Deathmatch practice'} ${run.early?'ended':'complete'}`:inf?`Infinity run ${run.early?'ended':'over'}${rec?' · new best':''}`:m==='past'?`Replay of ${run.date} complete`:`Daily #${dayNum(run.date)+1} complete`;
  $('eTitle').textContent=Z.ti;
  $('ePct').hidden=true;if(m==='daily'||m==='past'){showPct(pctEst(run.qids.slice(0,7),tot),m==='daily'?'est':'past');if(m==='daily')dailyPct(tot,run.date)}
  $('eLine').innerHTML=`Reached <b>${esc(Z.n)}</b> (${esc(Z.city.split(' · ')[0])}) at ${fmt(tot)}.`+(nx?` ${(nx.a-tot).toLocaleString()} short of ${esc(nx.n)}.`:' Every map visited.');
  const code='VT-'+(m==='daily'||m==='past'?'D'+(dayNum(run.date)+1):m==='inf'?'I':'X')+'-'+String(Math.floor(rng(JSON.stringify(steps))()*9000)+1000);
  $('eCode').textContent=code;$('eName').textContent=`The ${Z.n} ${best?TIERS[best.t].n:'Static'}`;
  const pts=steps.slice(0,dm?40:inf?80:7),n=pts.length||1,X=i=>40+i*(620/Math.max(1,n-1)),Y=s=>s.t<0?104:96-s.t*13,dense=n>30,lab=i=>n<=14||i===0||(i+1)%(n>40?10:5)===0;
  $('eMap').innerHTML=pts.map((s,i)=>i?`<line x1="${X(i-1)}" y1="${Y(pts[i-1])}" x2="${X(i)}" y2="${Y(s)}" stroke="#ddd6e2" stroke-opacity=".4" stroke-width="1.5"/>`:'').join('')+
    pts.map((s,i)=>{const isB=best&&s===best;const rr=dense?(isB?7:3.2):(isB?9:5);return s.t<0?`<circle cx="${X(i)}" cy="${Y(s)}" r="${dense?3:4}" fill="none" stroke="#968fa0"/>`:`<circle cx="${X(i)}" cy="${Y(s)}" r="${rr}" fill="${isB?'#fff':TIERS[s.t].c}" style="filter:drop-shadow(0 0 6px ${TIERS[s.t].c})"><animate attributeName="r" values="0;${rr}" dur=".5s" begin="${.2+Math.min(i,40)*(dense?.04:.12)}s" fill="freeze"/></circle>`}).join('')+
    pts.map((s,i)=>lab(i)?`<text x="${X(i)}" y="117" fill="#968fa0" font-size="11" text-anchor="middle" font-family="Inter">${i+1}</text>`:'').join('');
  $('eStats').innerHTML=[[fmt(tot),'Distance'],[(dm?run.found.length:good.length)+(dm?'':' / '+steps.length),dm?'Answers found':'Footholds'],[String(steps.filter(s=>s.t===6).length),'Radiant picks'],[best?best.n:'None','Rarest pick']].map(([v,l])=>`<div><b class="${String(v).length>13?'long':''}" title="${esc(v)}">${esc(v)}</b><small>${l}</small></div>`).join('');
  recap(m,steps,good,tot);
  const qs=dm?[{qid:run.qids[0],picks:good}]:[];$('poolSec').hidden=!dm;
  $('pools').innerHTML=qs.map(({qid,picks})=>{const q=Q[qid],p=picks[0],rows=poolRows(q,new Set(picks.filter(x=>x.t>=0).map(x=>x.n)));
    const you=dm?`You found ${picks.length} of ${q.ans.length}`:p.t>=0?`You said ${esc(p.n)}${p.raw?` (typed "${esc(p.raw)}")`:''}`:'No answer in time';
    const sc=dm?fmt(tot):p.t>=0?`<span style="color:${TIERS[p.t].c}">${TIERS[p.t].n}<br>+${ptsOf(p)}</span>`:'<span style="color:#a39cad">Lost signal<br>+0</span>';
    return`<details class="pq"><summary><span><span class="q">${qH(q.t)}</span><br><span class="you">${you}</span></span><span class="sc">${sc}</span></summary><div class="tiers">${rows}</div></details>`}).join('');
  $('check').value='';$('checkOut').innerHTML='';
  const ranked=dm&&run.ranked||inf;$('lbSec').hidden=!ranked;
  if(ranked){const nn=dm?run.found.length:run.picks.length;localRuns(m,{score:tot,n:nn,date:new Date().toLocaleDateString(undefined,{month:'short',day:'numeric'})});board(m,tot,nn,run.date,run.qids[0])}
  $('bAgain').textContent=dm?'Practice round':'Infinity';fbShow(true);
  show('end');G.disp=0;G.alt=tot;G.tw.to=NaN;setRailShown(0);rail();run.done=true;snap();
  if(run.skHit){const m=run.skHit;run.skHit=null;setTimeout(()=>celebrate(m),2800)}else if(run.skDay&&!viewOnly){const m=run.skDay;run.skDay=null;setTimeout(()=>banner(m.d+'-day streak',m.c),2600)}
  setTimeout(()=>{const hq=tot>=altMax();if(tot>=CP[LOTUS].a){if(innerWidth>900&&(hq||m==='daily'||m==='past')){$('banner').classList.add('side');banner(hq?'Protocol HQ reached':'Daily cleared',TH.h1);setTimeout(()=>$('banner').classList.remove('side'),1500)}S.fanfare()}else S.chime()},900);
}
// a rank with a huge pool shows its first 60 answers (yours always), the rest sit behind a button
function poolRows(q,mine){const eds=Object.keys(ED).filter(e=>q.ans.some(a=>edOf(q,a)===e));return(eds.length?`<div class="edleg">${eds.map(edTag).join('')}</div>`:'')+[6,5,4,3,2,1,0].map(t=>{const as=q.ans.filter(a=>a.t===t),cap=as.length>75?60:1e9;return as.length?`<div style="--c:${TIERS[t].c}"><b>${ticon(t)}${esc(TIERS[t].n)}</b><span>${as.map((a,i)=>`<span${i>=cap&&!mine.has(a.n)?' hidden':''} class="${mine.has(a.n)?'me':''}" style="--c:${TIERS[t].c}">${edDot(edOf(q,a))}${esc(a.n)}${a.no?' · '+esc(a.no):''}</span>`).join('')}${as.length>cap?`<button type="button" class="more">+${as.filter((a,i)=>i>=cap&&!mine.has(a.n)).length} more</button>`:''}</span></div>`:''}).join('')}
document.addEventListener('click',e=>{const b=e.target.closest?.('.tiers .more');if(b){[...b.parentNode.children].forEach(x=>x.hidden=false);b.remove()}});
const CHEV='<svg class="v" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
function recap(m,steps,good,tot){
  const dm=m==='dm',inf=m==='inf',miss=steps.length-good.length,cnt=TIERS.map((_,i)=>good.filter(s=>s.t===i).length);
  let longest=0,cur=0;steps.forEach(s=>{cur=s.t>=0?cur+1:0;longest=Math.max(longest,cur)});
  const q0=dm?Q[run.qids[0]]:null,secs=dm?(run.early&&run.t0?Math.min(60,Math.round((performance.now()-run.t0)/1000)):60):0;
  $('recapTitle').textContent=dm?'Deathmatch recap':inf?`Infinity recap · ${FOCUS[run.focus].n}`:'Round by round';
  const sum=dm?[[`${good.length} / ${q0.ans.length}`,'Answers found'],[Math.round(good.length/q0.ans.length*100)+'%','Of the pool'],[secs+'s','Time used'],[good.length?'+'+Math.round(tot/good.length):'+0','Average per answer'],[cnt.slice(4).reduce((a,b)=>a+b,0),'Ascendant or rarer']]
    :[[steps.length,inf?'Rounds played':'Rounds'],[good.length,'Answered'],[miss,inf?'Lives lost':steps.some(s=>s.sk)?'Missed':'Timed out'],[steps.length?'+'+Math.round(tot/steps.length):'+0','Average per round'],[longest,'Best streak']];
  $('rSum').innerHTML=sum.map(([v,l],i)=>`<div style="animation-delay:${i*.05}s"><b>${esc(String(v))}</b><small>${l}</small></div>`).join('');
  const parts=[...cnt.map((c,i)=>({c,col:TIERS[i].c,n:TIERS[i].n,i})),{c:miss,col:'#5d5666',n:'Lost signal',i:-1}].filter(x=>x.c);
  $('rBar').innerHTML=parts.map((x,k)=>`<i style="flex:${x.c};--c:${x.col};animation-delay:${.15+k*.06}s"></i>`).join('');
  $('rLeg').innerHTML=parts.map(x=>`<span style="--c:${x.col}">${x.i>=0?ticon(x.i):''}<b>${x.c}×</b> ${esc(x.n)}</span>`).join('');
  const dl=i=>`animation-delay:${Math.min(i,24)*.035+.2}s`;
  const rq=$('rQ');rq.hidden=!dm;if(dm){rq.style.setProperty('--cc',CATC[q0.c]||'');rq.innerHTML=`<small>${esc(q0.c)}</small>${qH(q0.t)}`}
  $('rList').innerHTML=dm?run.found.map((f,i)=>{const t=TIERS[f.t];return`<li style="--c:${t.c};${dl(i)}"><span class="n">${i+1}</span><span class="q">${f.s!=null?`Found at ${f.s}s`:'Found'}</span><span class="a">${esc(f.n)}${f.no?`<small>${esc(f.no)}</small>`:''}${edTag(edOf(q0,f))}</span><span class="t">${ticon(f.t)}${esc(t.n)} <small>+${t.p}</small></span></li>`}).join('')
    :run.picks.map((p,i)=>{const q=Q[p.qid],t=p.t>=0?TIERS[p.t]:null;return`<li class="rx ${t?'':'miss'}" style="${t?`--c:${t.c};`:''}--cc:${CATC[q.c]||'var(--dim)'};${dl(i)}"><details><summary aria-label="Round ${i+1}: show every accepted answer"><span class="n">${i+1}</span><span class="q"><small>${esc(q.c)}</small>${qH(q.t)}</span><span class="a">${t?esc(p.n):p.sk?'Skipped':'No answer'}${t&&p.raw?`<small>typed "${esc(p.raw)}"</small>`:''}${t?edTag(edOf(q,q.ans.find(a=>a.n===p.n))):''}</span><span class="t">${t?`${ticon(p.t)}${esc(t.n)} <small>+${ptsOf(p).toLocaleString()}</small>`:'Lost signal <small>+0</small>'}</span>${CHEV}</summary><div class="tiers">${poolRows(q,new Set(t?[p.n]:[]))}</div></details></li>`}).join('');
  $('rNote').textContent=dm?(q0.ans.length-good.length?`${q0.ans.length-good.length} answers got away. They're in the answer pool below.`:'You found every answer.'):'Tap any round to see every answer that would have worked.';
}
function shareText(){const m=run.mode,tot=total(),steps=m==='dm'?run.found:run.picks,sq=['⬛','⬜','🟨','🟪','🟩','🟥','🌟'];
  let s=`Valtrivia ${m==='daily'||m==='past'?'#'+(dayNum(run.date)+1):m==='inf'?'Infinity':run.ranked?'Deathmatch #'+(dayNum(run.date)+1):'Deathmatch practice'} · ${$('eTitle').textContent}\n${fmt(tot)} · reached ${CP[zoneAt(tot)].n}${(m==='daily'||m==='past')&&run.pct!=null?` · better than ${run.pct}% of players`:''}\n${steps.map(p=>p.t<0?'▫️':sq[p.t]).join('')}`;
  if($('incRow').checked)s+='\n'+steps.map(p=>p.t<0?'—':p.n).join(' · ');return s+'\n'+LINK}
$('bCopy').onclick=()=>{const t=shareText();count('share');navigator.clipboard.writeText(t).then(()=>$('copied').textContent='Copied. Paste it anywhere.',()=>$('copied').textContent=t)};
$('bHome').onclick=()=>{setRun(null);snap();renderHome();show('home');S.pop()};
$('bAgain').onclick=()=>run&&run.mode==='dm'?start('dm'):openPick();
$('spoil').onchange=e=>{['pools','rList'].forEach(id=>$(id).classList.toggle('spoil',e.target.checked));document.querySelectorAll('#pools details,#rList details').forEach(d=>d.open=false);$('openAll').textContent='Open all'};
$('openAll').onclick=()=>{const ds=[...document.querySelectorAll('#pools details,#rList details')],open=!ds.every(d=>d.open);ds.forEach(d=>d.open=open);$('openAll').textContent=open?'Close all':'Open all'};
$('check').oninput=e=>{const v=e.target.value;if(norm(v).length<2){$('checkOut').innerHTML='';return}
  const ids=run.mode==='dm'?[run.qids[0]]:run.picks.map(p=>p.qid);
  const out=ids.map(id=>{const r=find(Q[id],v),a=r.hit||r.near;return a?`<div>${esc(Q[id].t)}: <b style="color:${TIERS[a.t].c}">${esc(a.n)} · ${TIERS[a.t].n} +${TIERS[a.t].p}</b></div>`:''}).join('');
  $('checkOut').innerHTML=out||`<div>"${esc(v)}" isn't on any of these lists.</div>`};
// Share: a phone's own share sheet, otherwise the link is copied. Always the website's address, also from the Claude version
const LINK='https://valtrivia.net/';

export { LINK, finish };
