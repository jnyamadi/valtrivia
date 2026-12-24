// Shared pieces of the interface: screens, banners and pop-ups.
import { TIERS, ticon } from './data/tiers.js';
import { $, clamp, esc } from './util.js';
import { run } from './state.js';
import { G, colEdge } from './globe.js';

const heart=on=>`<svg viewBox="0 0 20 22"><path d="M10 1 16 8 13 21H7L4 8Z" style="fill:${on?'var(--glow)':'#ffffff26'}"/></svg>`;
function fitUI(){const r=document.documentElement.style,wide=innerWidth>900,z=wide?Math.max(1,Math.min(innerHeight/880,innerWidth/1500,1.2)):1;r.setProperty('--z',z.toFixed(3));
  const p=$('home').querySelector('.panel');if(!wide){r.setProperty('--hp','0px');return}if($('home').hidden||!p)return;
  r.setProperty('--hp','0px');const g=clamp((innerHeight/z-610)/6.6,0,46)*z,h=p.getBoundingClientRect().height+g*2.5;if(h<100)return;const T=(innerHeight-h)/2,top=84*z;r.setProperty('--hp',Math.round(Math.max(0,(T-top)*.7)/z)+'px')}
/* ================= FX ================= */
function banner(txt,col){const b=$('banner');$('bannerTxt').textContent=txt;$('bannerTxt').style.setProperty('--c',col||'#fff');b.classList.remove('on');void b.offsetWidth;b.classList.add('on')}
function stripHTML(sel){return TIERS.map((t,i)=>`<div class="c" data-i="${i}" style="--c:${t.c}">${ticon(i)}<i></i>${esc(t.n)}</div>`).join('')+(sel?'<span class="mk" style="left:0"></span>':'')}
function show(id){for(const s of['home','play','end','grid'])$(s).hidden=s!==id;G.view=id;if(id==='home')fitUI();colEdge();if(id!=='play'&&innerWidth<=900)$('zone').classList.remove('show');$('dots').hidden=id!=='play'||!run||run.mode==='dm'||run.mode==='inf';scrollTo(0,0)}
/* ================= MODALS ================= */
function openM(id){$(id).hidden=false;$(id).querySelector('button').focus()}
document.querySelectorAll('.modal').forEach(m=>{m.addEventListener('click',e=>{if(e.target===m||e.target.closest('[data-close]'))m.hidden=true});m.addEventListener('keydown',e=>{if(e.key==='Escape')m.hidden=true})});

export { banner, fitUI, heart, openM, show, stripHTML };
