// Playing a round: the clock, answers and points.
import { EXPL, TIERS, U, ticon } from './data/tiers.js';
import { Q, QD } from './data/prompts.js';
import { $, clamp, esc, fmt, norm, today } from './util.js';
import { CATC, ED, EDRX, edDot, edOf, edTag } from './skins.js';
import { ALL, BIG, FOCUS, dayNum, dmDay, infSecs, isSet, pickDay, shuffled, spaced } from './schedule.js';
import { RM, save, store } from './store.js';
import { run, setRun, snap } from './state.js';
import { S, audio } from './audio.js';
import { G, TH } from './globe.js';
import { climbTo, rail, setRailShown, setRoute } from './rail.js';
import { banner, heart, openM, show, stripHTML } from './ui.js';
import { find } from './matching.js';
import { count } from './api.js';
import { finish } from './results.js';
import { closeAc } from './suggest.js';

function start(mode,date,focus){
  audio();const d=date||today();
  if(mode==='daily'&&store.hist[d]){setRun({mode,date:d,qids:store.hist[d].qids,picks:store.hist[d].picks,i:7,done:true});return finish(true)}
  if(!store.tiersSeen){store.tiersSeen=1;save();tierIntro(()=>start(mode,date,focus));return}
  let qids,ranked=false;
  if(mode==='dm'){ranked=store.dmDay[d]==null;if(ranked){qids=[dmDay(d)];store.dmDay[d]=0;save()}else{const t=dmDay(d),c=BIG.filter(i=>i!==t);qids=[c[Math.floor(Math.random()*c.length)]]}}
  else if(mode==='inf'){const F=FOCUS[focus||'mixed'];qids=spaced(shuffled(Math.random,F.c?ALL.filter(i=>F.c.includes(Q[i].c)):ALL))}
  else qids=pickDay(d);
  setRun({mode,date:d,qids,i:0,picks:[],found:[],hearts:3,focus:focus||'mixed',ranked});
  if(mode!=='dm')count(mode+'_start');
  if(mode==='daily'){const c=store.cur;if(c&&c.date===d&&isSet(d,c.qids)){run.qids=c.qids.slice();run.picks=c.picks.slice();run.i=run.picks.length}else{store.cur={date:d,qids,picks:[],i:-1,qs:0};save()}
    if(run.i>=7)return finish()}
  setRoute(mode);G.alt=total();G.disp=G.alt;G.tw.to=NaN;setRailShown(G.alt);rail();show('play');S.pop();round();
}
function tierIntro(go){$('tLad').innerHTML=TIERS.map((t,i)=>`<li style="--c:${t.c}">${ticon(i)}<b>${esc(t.n)}</b><span>${esc(EXPL[i].replace(/\.$/,'').replace(/^./,c=>c.toUpperCase()))}.</span><i>${t.p.toLocaleString()} ${U}</i></li>`).join('');$('tGo').onclick=()=>{$('mTiers').hidden=true;go()};openM('mTiers')}
// where a daily score lands: combine each prompt's odds across the day's seven
function pctEst(qids,score){let d=new Map([[0,1]]);
  for(const id of qids){const p=QD[id];if(!p)continue;const nd=new Map();for(const[s,pr]of d){nd.set(s,(nd.get(s)||0)+pr*p[0]);for(let t=0;t<7;t++){const k=s+TIERS[t].p;nd.set(k,(nd.get(k)||0)+pr*p[t+1])}}d=nd}
  let lo=0,eq=0;for(const[s,p]of d){if(s<score)lo+=p;else if(s===score)eq+=p}return Math.max(0,Math.min(99,Math.round(100*(lo+eq/2))))}
function showPct(n,kind,cnt){if(!run)return;run.pct=n;$('ePct').hidden=false;$('ePctN').textContent=n+'%';$('ePctWho').textContent=kind==='real'?"today's players":'players';
  $('ePctNote').textContent=kind==='real'?`${cnt} players have finished today.`:kind==='past'?"Estimated for this day's prompts.":'';$('ePctNote').hidden=kind==='est';
  const f=$('ePctFill'),m=$('ePctMk');f.style.width='0';m.style.left='0';requestAnimationFrame(()=>requestAnimationFrame(()=>{f.style.width=n+'%';m.style.left=n+'%'}))}
// The daily is flat, so everyone's score compares fairly. In Infinity every answer in a row adds 10% (up to double) and a fast one adds up to 100
const ptsOf=p=>p.t<0?0:p.p??TIERS[p.t].p;
const total=()=>run.mode==='dm'?run.found.reduce((s,f)=>s+TIERS[f.t].p,0):run.picks.reduce((s,p)=>s+ptsOf(p),0);
const comboOf=()=>{let c=0;for(let i=run.picks.length-1;i>=0&&run.picks[i].t>=0;i--)c++;return Math.min(10,c)};
const xTxt=c=>'×'+(1+c/10).toFixed(1);
function infPts(t,left){const c=comboOf(),b=TIERS[t].p,sp=Math.round(clamp(left/run.dur,0,1)*10)*10;return{p:Math.round(b*(10+c)/100)*10+sp,c,sp}}
function hud(){
  const m=run.mode;
  $('hMode').textContent={daily:'Daily #'+(dayNum(run.date)+1),past:'Replay · '+run.date,inf:'Infinity · '+FOCUS[run.focus].n,dm:run.ranked?"Today's Deathmatch":'Deathmatch practice'}[m];
  $('hearts').innerHTML=m==='inf'?[0,1,2].map(i=>heart(i<run.hearts)).join(''):'';
  {const c=m==='inf'?comboOf():0,el=$('combo'),tx=xTxt(c);el.hidden=!c;el.title='Combo: every answer in a row adds 10%';if(c&&el.textContent!==tx){el.textContent=tx;el.classList.remove('up');void el.offsetWidth;el.classList.add('up')}}
  $('hRP').textContent=fmt(total());$('bQuit').textContent=m==='inf'||m==='dm'?'End run':'Leave';$('bQuit').title=m==='daily'?'Your answers are saved. The clock keeps running on the current prompt.':'';
  if(m==='daily'||m==='past')$('dots').innerHTML=Array.from({length:7},(_,i)=>{const p=run.picks[i];return`<li class="${i===run.i&&!p?'cur':''}${p?(p.t>=0?' done':' miss'):''}" style="--c:${p&&p.t>=0?TIERS[p.t].c:'#fff'}"></li>`}).join('');
}
function round(){
  if(run.mode==='inf'&&run.i>=run.qids.length)run.qids=run.qids.concat(spaced(shuffled(Math.random,[...new Set(run.qids)]),run.qids));
  const q=Q[run.qids[run.i]],dm=run.mode==='dm',secs=dm?60:run.mode==='inf'?infSecs(run.i):30;
  run.tried=[];hud();G.low=false;
  $('qCat').textContent=q.c;$('qCat').style.color=CATC[q.c]||'';
  $('qNum').textContent=dm?'60 seconds':run.mode==='inf'?`Round ${run.i+1} · ${secs}s clock`:(run.i+1)+' / 7';
  const ek=(q.t.match(EDRX)||[])[1];$('qText').innerHTML=q.t.split(' ').map((w,i)=>`<span style="animation-delay:${i*.06}s${ek&&(w===ek||w==='edition')?';color:'+ED[ek]:''}">${esc(w)}</span>`).join(' ');
  $('qHint').textContent=q.h||'';$('qHint').hidden=!q.h;
  $('ask').hidden=false;$('res').hidden=true;$('res').innerHTML='';$('msg').textContent='';$('tried').innerHTML='';$('dmfeed').innerHTML='';
  $('subLbl').textContent=run.mode==='daily'?'Counts toward your streak':run.mode==='past'?'Replay, not saved':run.mode==='inf'?'Infinity, not saved to your streak':run.ranked?'Ranked: the same prompt for everyone today, one try':'Practice: not ranked';
  $('guess').value='';$('guess').disabled=true;$('bLock').disabled=true;closeAc();
  {const b=$('bSkip');b.hidden=dm;b.disabled=true;b.textContent=run.mode==='inf'?'Skip (costs a life)':'Skip';b.title=run.mode==='inf'?'Same as running out of time':'Move on for 0 '+U}
  $('guess').placeholder=q.dict==='abilities'?'Ability, or agent + what it does':q.dict==='agents'?'Type an agent':'Type an answer';
  $('fill').style.transform='scaleX(1)';$('tDot').style.transform=`translateX(${$('fill').parentNode.clientWidth}px)`;$('timer').classList.remove('low');$('tLeft').textContent=secs+'s';
  if(dm)banner('Deathmatch',TH.h1);
  let left=null;
  if(run.mode==='daily'&&store.cur){const c=store.cur;if(c.i===run.i&&c.qs)left=Math.max(0,30-(Date.now()-c.qs)/1000);else{c.i=run.i;c.qs=0;save()}}
  setTimeout(()=>{if(!run||run.done)return;if(run.mode==='daily'&&store.cur&&!store.cur.qs){store.cur.qs=Date.now();save()}$('guess').disabled=false;$('bLock').disabled=$('bSkip').disabled=false;$('guess').focus();go(secs,left)},dm?900:500);
  snap();
}
let timer=null;function go(dur,left0){
  if(left0==null)left0=dur;run.dur=dur;run.t0=performance.now()-(dur-left0)*1000;let last=-1;cancelAnimationFrame(timer);const TW=$('fill').parentNode.clientWidth;
  const tick=()=>{const left=Math.max(0,run.dur-(performance.now()-run.t0)/1000),s=Math.ceil(left);
    $('fill').style.transform=`scaleX(${left/run.dur})`;$('tDot').style.transform=`translateX(${left/run.dur*TW}px)`;
    if(s!==last){last=s;$('tLeft').textContent=s+'s';if(s<=10){if(!$('timer').classList.contains('low')){$('timer').classList.add('low');G.low=true}if(s>0)S.tick(s<=5)}}
    if(left<=0)return timeout(false);timer=requestAnimationFrame(tick)};
  timer=requestAnimationFrame(tick);
}
const stop=()=>cancelAnimationFrame(timer);
function submit(raw){
  if(!run||$('guess').disabled)return;
  const q=Q[run.qids[run.i]],r=find(q,raw);closeAc();
  if(r.hit)return hit(r.hit,r.via?{via:r.via}:null,raw);
  if(r.near)return hit(r.near,{corr:raw},raw);
  if(r.ask){$('msg').className='msg ok';$('msg').textContent=`Which ${r.ask} ability? Add what it does, like "${r.ask} smoke" or "${r.ask} ult".`;S.pop();$('guess').select();return}
  if(!norm(raw))return;
  $('msg').className='msg';$('msg').textContent=run.mode==='inf'?`"${raw}" isn't on the list. That cost 3 seconds.`:`"${raw}" isn't on the list. Try another.`;
  if(run.mode==='inf'&&run.t0){run.t0-=3000;const b=$('tLeft');b.classList.remove('pen');void b.offsetWidth;b.classList.add('pen')}
  if(!run.tried.includes(raw)){run.tried.push(raw);$('tried').innerHTML=run.tried.map(t=>`<span>${esc(t)}</span>`).join('')}
  const c=$('card');c.classList.remove('shake');void c.offsetWidth;c.classList.add('shake');S.wrong();$('guess').select();
}
function typeOut(el,txt,cb){if(RM()){el.textContent=txt;return cb&&cb()}el.textContent='';let i=0;const iv=setInterval(()=>{el.textContent=txt.slice(0,++i);S.type();if(i>=txt.length){clearInterval(iv);cb&&cb()}},Math.max(22,320/txt.length))}
function sweep(stripEl,t,cb){const cells=[...stripEl.querySelectorAll('.c')],mk=stripEl.querySelector('.mk');
  const place=i=>{const r=cells[i].getBoundingClientRect(),pr=stripEl.getBoundingClientRect();mk.style.transform=`translateX(${r.left-pr.left+r.width/2-5}px) rotate(45deg)`};
  if(RM()||t<0){cells.forEach((c,i)=>c.classList.toggle('lit',i<=t));if(t>=0){cells[t].classList.add('on');place(t)}else mk.hidden=true;return cb&&cb()}
  let i=0;place(0);const iv=setInterval(()=>{cells[i].classList.add('lit');place(i);S.slot(i);if(i>=t){clearInterval(iv);cells[t].classList.add('on');cb&&cb()}i++},110)}
function countUp(el,to){if(RM()){el.textContent='+'+to.toLocaleString();return}const t0=performance.now();const st=n=>{const k=Math.min(1,(n-t0)/650);el.textContent='+'+Math.round(to*(1-(1-k)**3)).toLocaleString();if(k<1)requestAnimationFrame(st)};requestAnimationFrame(st)}
function hit(a,how,raw){
  const t=TIERS[a.t];
  if(run.mode==='dm'){
    if(run.found.some(f=>f.n===a.n)){$('msg').className='msg ok';$('msg').textContent=a.n+' is already on your list.';$('guess').select();return}
    run.found.push({n:a.n,t:a.t,no:a.no,s:run.t0?Math.round((performance.now()-run.t0)/1000):null});$('dmfeed').insertAdjacentHTML('afterbegin',`<li>${ticon(a.t)}${edDot(edOf(Q[run.qids[0]],a))}${esc(a.n)} <b style="color:${t.c}">+${t.p}</b></li>`);
    $('msg').className='msg ok';$('msg').textContent=(how&&how.corr?`Autocorrected to ${a.n}. `:'')+t.n+'!';$('guess').value='';S.win(a.t);climbTo(total(),true);hud();snap();return}
  const left=run.t0?run.dur-(performance.now()-run.t0)/1000:0;stop();$('guess').disabled=true;$('bLock').disabled=$('bSkip').disabled=true;$('timer').classList.remove('low');G.low=false;
  run.picks.push({qid:run.qids[run.i],n:a.n,t:a.t,raw:raw&&norm(raw)!==norm(a.n)?raw:'',...(run.mode==='inf'?infPts(a.t,left):{})});
  if(run.mode==='daily'&&store.cur){store.cur.picks=run.picks;save()}
  reveal(a,how);
}
function reveal(a,how){
  const miss=!a,t=miss?null:TIERS[a.t],q=Q[run.qids[run.i]],pk=run.picks[run.picks.length-1],lost=miss&&run.mode==='inf'&&run.picks.length>1&&run.picks[run.picks.length-2].t>=0;
  $('ask').hidden=true;const R=$('res');R.hidden=false;
  R.innerHTML=`${how&&how.corr?`<div class="corr">Autocorrected from <s>${esc(how.corr)}</s></div>`:''}${how&&how.via?`<div class="corr">Counted "${esc(how.via)}" as ${esc(a.n)}</div>`:''}
  <div class="said${miss?' miss':''}" id="said"></div><div class="strip" id="rStrip">${stripHTML(true)}</div>
  <div class="tierrow" id="trow" hidden></div><p class="edl" id="edl" hidden>${edTag(edOf(q,a))}</p><p class="bd" id="bd" hidden></p><p class="quip" id="quip" hidden></p><div id="expl"></div>
  <div class="pool">${miss?`${q.ans.length} answers would have worked. Tap this round in the recap to see them.`:`1 of ${q.ans.length} accepted answers. See them all in the recap.`}</div>
  <div class="nextrow"><button class="btn cut" id="bNext" hidden></button></div>`;
  if(miss)R.querySelector('.strip').style.opacity=.4;
  typeOut($('said'),miss?pk.sk?'Skipped':'Out of time':a.n,()=>sweep($('rStrip'),miss?-1:a.t,()=>{
    const tr=$('trow');tr.hidden=false;
    tr.innerHTML=miss?`<span class="tn" style="color:#a39cad">${ticon(0,'#a39cad')}Lost signal</span><span class="pts" style="color:#a39cad">+0 <small>${U}</small></span>`:`<span class="tn" style="color:${t.c}">${ticon(a.t)}${esc(t.n)}</span><span class="pts" style="color:${t.c}"><span id="cu"></span> <small>${U}</small></span>`;
    if(lost){$('bd').hidden=false;$('bd').textContent='Combo lost. The next answer starts a new one.'}
    if(edOf(q,a))$('edl').hidden=false;
    if(!miss&&(pk.c||pk.sp)){$('bd').hidden=false;$('bd').innerHTML=`${t.p}${pk.c?` <b>${xTxt(pk.c)}</b> combo`:''}${pk.sp?` + <b>${pk.sp}</b> speed`:''}`}
    if(!miss){countUp($('cu'),ptsOf(pk));const qp=$('quip');qp.hidden=false;qp.textContent=t.q[Math.floor(Math.random()*t.q.length)]+(a.no?` (${a.no})`:'');S.win(a.t);
      if(a.t>=5)banner(t.n,t.c);}
    climbTo(total(),true);hud();nextBtn()}));
}
// a skip is a time-out without the wait: 0 RP in the daily, a life in Infinity
function timeout(sk){
  stop();$('guess').disabled=true;$('bLock').disabled=$('bSkip').disabled=true;closeAc();$('timer').classList.remove('low');G.low=false;
  if(run.mode==='dm')return finish();
  sk?S.pop():S.boom();run.picks.push({qid:run.qids[run.i],n:null,t:-1,...(sk?{sk:1}:{})});if(run.mode==='daily'&&store.cur){store.cur.picks=run.picks;save()}
  if(run.mode==='inf')run.hearts--;
  reveal(null,null);
}
function nextBtn(){const b=$('bNext'),endNow=run.mode==='inf'?run.hearts<=0:run.i>=6;b.hidden=false;b.innerHTML=(endNow?'Finish':'Next')+' →';b.onclick=()=>{S.pop();if(endNow)return finish();run.i++;round()};b.focus();snap()}

export { pctEst, ptsOf, round, showPct, start, stop, submit, timeout, total };
