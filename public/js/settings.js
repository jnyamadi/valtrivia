// Settings, and the buttons on the main page that open pop-ups.
import { $, esc } from './util.js';
import { FOCUS } from './schedule.js';
import { applySettings, save, store } from './store.js';
import { S, ac, applyVol, audio, music, setMusic, setSfx, volOf } from './audio.js';
import { openM } from './ui.js';
import { renderHome } from './home.js';
import { SITE, count } from './api.js';
import { start } from './game.js';
import { LINK } from './results.js';

function openPick(){$('pickOpts').innerHTML=Object.entries(FOCUS).map(([k,f])=>`<button class="opt" data-f="${k}">${esc(f.n)}<small>${esc(f.d)}</small></button>`).join('');
  $('pickOpts').querySelectorAll('.opt').forEach(b=>b.onclick=()=>{$('mPick').hidden=true;start('inf',null,b.dataset.f)});openM('mPick')}
const SETDEF={sfx:'on',music:'on',colors:'std',motion:'full'};
function segBtns(key,opts){return`<div class="seg">${opts.map(([v,l])=>`<button type="button" data-k="${key}" data-v="${v}" aria-pressed="${(store.set[key]||SETDEF[key])===v}">${l}</button>`).join('')}</div>`}
const volRow=(key,label,vk)=>{const on=(store.set[key]||SETDEF[key])==='on',v=volOf(vk);return`<div class="set"><b>${label}</b><div class="vrow${on?'':' off'}">${segBtns(key,[['on','On'],['off','Off']])}<input type="range" min="0" max="100" step="1" value="${v}" data-vol="${vk}" aria-label="${label} volume"><output>${v}%</output></div></div>`};
function openSet(){$('setOpts').innerHTML=`${volRow('sfx','Sound effects','sfxVol')}${volRow('music','Music','musicVol')}<div class="set"><b>Rank colours</b>${segBtns('colors',[['std','Standard'],['cb','Colour-blind safe']])}</div><div class="set"><b>Motion</b>${segBtns('motion',[['full','Full'],['reduced','Reduced']])}</div>`;
  $('setOpts').querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{store.set[b.dataset.k]=b.dataset.v;save();syncSet();openSet();S.pop()});
  let pv=0;$('setOpts').querySelectorAll('[data-vol]').forEach(r=>{const paint=()=>r.style.setProperty('--v',r.value+'%');paint();r.oninput=()=>{store.set[r.dataset.vol]=+r.value;r.nextElementSibling.textContent=r.value+'%';paint();audio();applyVol();if(r.dataset.vol==='sfxVol'&&performance.now()-pv>140){pv=performance.now();S.pop()}};r.onchange=save});openM('mSet')}
const musicOn=()=>(store.set.music||SETDEF.music)==='on';
function syncSet(){setSfx((store.set.sfx||'on')==='on');if(musicOn()!==music)setMusic(!music);applySettings();if(!$('home').hidden)renderHome()}
const WAKE=['pointerup','touchend','click','keydown'];
function wake(){if(musicOn()){const a=audio();if(a&&!music)setMusic(true);if(a&&a.state!=='running')return}WAKE.forEach(e=>removeEventListener(e,wake,true))}
WAKE.forEach(e=>addEventListener(e,wake,true));
document.addEventListener('visibilitychange',()=>{if(ac&&music)document.hidden?ac.suspend():ac.resume()});   // quiet while the tab is in the background
// where the Contact button on the main page leads (a mailto: or https: address); it stays hidden while this is empty
const CONTACT='mailto:valtrivia.net@gmail.com';
if(CONTACT){const b=$('bContact');b.href=CONTACT;b.hidden=false;
  // not every computer has a mail app set up, so show the address too
  if(CONTACT.startsWith('mailto:')){b.removeAttribute('target');b.onclick=()=>{$('shLink').textContent=CONTACT.slice(7);$('shLink').hidden=false}}}
// the terms and the privacy policy are pages of the website, and describe the website only
if(SITE)document.querySelectorAll('.lglinks').forEach(e=>e.hidden=false);
$('bFb').onclick=()=>{$('fhMsg').textContent='';openM('mFb');$('fhText').focus();S.pop()};
$('bShare').onclick=async()=>{const b=$('bShare');S.pop();count('share');
  if(navigator.share&&matchMedia('(pointer:coarse)').matches)try{await navigator.share({title:'Valtrivia',text:'Valtrivia: a daily Valorant trivia game. The rarer your answer, the more it scores.',url:LINK});return}catch(e){if(e.name==='AbortError')return}
  try{await navigator.clipboard.writeText(LINK);b.textContent='Link copied';clearTimeout(b.t);b.t=setTimeout(()=>b.textContent='Share',2500)}
  catch(e){$('shLink').textContent=LINK;$('shLink').hidden=false}};
$('bSet').onclick=openSet;$('bHelp').onclick=()=>openM('mHelp');

export { openPick };
