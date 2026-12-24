// Starts the game and wires up the buttons.
import { $, today } from './util.js';
import { LAUNCH, REDEAL, isSet, swapIn } from './schedule.js';
import { applySettings, save, store } from './store.js';
import { run, setRun, snap } from './state.js';
import { S, setSfx } from './audio.js';
import { G, colEdge, frame, sizeWorld } from './globe.js';
import { rail, railBuild, setRoute } from './rail.js';
import { fitUI, show } from './ui.js';
import { renderHome } from './home.js';
import { ptsOf, round, start, stop, submit, timeout, total } from './game.js';
import { finish } from './results.js';
import { openPick } from './settings.js';
import { makeGrid } from './grid-puzzle.js';
import { gTotal, gridOpen, setGR } from './grid.js';
import { closeAc } from './suggest.js';
import './skins.js';
import './route.js';
import './matching.js';
import './api.js';
import './feedback.js';
import './streaks.js';

$('form').addEventListener('submit',e=>{e.preventDefault();submit($('guess').value)});
$('bSkip').onclick=()=>{if(run&&!$('guess').disabled&&run.mode!=='dm')timeout(true)};
$('bDaily').onclick=()=>start('daily');
$('bInf').onclick=openPick;
$('bGrid').onclick=()=>gridOpen('daily');
$('bPast').onclick=()=>{const v=$('pastDate').value;if(v&&v>=LAUNCH&&v<=today())start(v===today()?'daily':'past',v)};
$('bQuit').onclick=()=>{if(run&&!run.done&&(run.mode==='inf'&&run.picks.length||run.mode==='dm'&&run.found.length)){stop();closeAc();$('guess').disabled=true;run.early=true;S.pop();return finish()}stop();setRun(null);snap();renderHome();show('home');S.pop()};
$('bLogo').onclick=()=>{if(!$('play').hidden)return $('bQuit').click();renderHome();show('home')};
addEventListener('keydown',e=>{if(e.key==='Enter'&&!$('play').hidden&&$('bNext')&&!$('bNext').hidden&&document.activeElement!==$('guess')&&document.activeElement?.tagName!=='BUTTON')$('bNext').click()});
function newPoints(){if(store.ptsV===2)return;for(const h of Object.values(store.hist))if(h&&h.picks)h.tot=h.picks.reduce((s,p)=>s+ptsOf(p),0);
  for(const[d,h]of Object.entries(store.grid.hist))try{setGR({grid:makeGrid(d),picks:h.picks,left:h.left});h.tot=gTotal()}catch(e){}setGR(null);store.ptsV=2;save()}
function boot(d){newPoints();applySettings();setSfx((store.set.sfx||'on')==='on');fitUI();sizeWorld();railBuild();renderHome();fitUI();if(document.fonts)document.fonts.ready.then(()=>{fitUI();colEdge()});requestAnimationFrame(frame);
  let r=d&&d.run;if(r&&r.mode==='daily'&&REDEAL[r.date]){if(isSet(r.date,r.qids))swapIn(r.date,r.qids,r.picks.length);else r=null}
  if(r&&r.qids){setRun(r);run.tried=[];setRoute(r.mode);show('play');if(r.mode==='dm')run.found=[];else if(r.picks.length>r.i){run.i=r.picks.length;if(run.mode==='inf'?run.hearts<=0:run.i>=7)return finish()}G.alt=total();G.disp=G.alt;G.tw.to=NaN;rail();round()}
  else show('home')}
window.claude?.hot?.ready?window.claude.hot.ready(boot):boot(window.claude?.hot?.data??{});
