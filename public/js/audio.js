// Sound effects and music, made in the browser with Web Audio.
import { store } from './store.js';

/* audio */
let ac=null,sfx=true,music=false,mTimer=null,mStep=0,mNext=0,busS=null,busM=null;
// two volume buses: sound effects and music, each with its own slider in Settings
const volOf=k=>{const v=store.set[k];return v==null?25:+v},volGain=v=>Math.pow(v/80,1.6);
function applyVol(){if(!ac||!busS)return;const t=ac.currentTime;busS.gain.setTargetAtTime(volGain(volOf('sfxVol')),t,.03);busM.gain.setTargetAtTime(volGain(volOf('musicVol')),t,.06)}
function audio(){if(!ac){try{ac=new(window.AudioContext||window.webkitAudioContext)();busS=ac.createGain();busM=ac.createGain();busS.connect(ac.destination);busM.connect(ac.destination);busS.gain.value=volGain(volOf('sfxVol'));busM.gain.value=volGain(volOf('musicVol'))}catch(e){}}if(ac&&ac.state==='suspended')ac.resume();return ac}
function tone(f,d=.1,type='triangle',v=.08,when=0,bus){const a=audio();if(!a)return;const t=a.currentTime+when,o=a.createOscillator(),g=a.createGain();o.type=type;o.frequency.setValueAtTime(f,t);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g).connect(bus||busS||a.destination);o.start(t);o.stop(t+d+.02)}
const S={
  pop:()=>sfx&&tone(740,.07,'sine',.07),
  tick:hi=>sfx&&tone(hi?1320:990,.04,'sine',.05),
  wrong:()=>{if(!sfx)return;tone(220,.14,'sawtooth',.04);tone(165,.2,'sawtooth',.04,.1)},
  win:t=>{if(!sfx)return;[659,784,988,1319].slice(0,2+Math.min(2,Math.floor(t/2))).forEach((f,i)=>tone(f*(1+t*.02),.25,'sine',.08,i*.07));if(t>=5)tone(1976,.6,'sine',.05,.3)},
  boom:()=>{if(!sfx)return;tone(110,.45,'sawtooth',.05);tone(70,.5,'sine',.09,.05)},
  fanfare:()=>{if(!sfx)return;[523,659,784,988,1047,1319].forEach((f,i)=>tone(f,.3,'sine',.07,i*.1))}
};
// original track in a tactical-shooter mood (not Riot's music): D minor, 140 BPM half-time,
// 808 bass, clap, hats, dark pad, a plucked motif and a lead that comes in on the second pass
const SP=60/140/4;                                   // one 16th note
const mid=n=>440*2**((n-69)/12);
const ROOT=[38,34,31,33];                            // Dm Bb Gm A
const PADV=[[57,62,65],[58,62,65],[55,58,62],[57,61,64]];
const MOTIF=[];[[0,74],[3,77],[6,76],[8,74],[11,69],[14,72],[16,74],[19,77],[22,74],[24,72],[27,70],[30,69],[32,67],[35,70],[38,74],[40,72],[43,70],[46,69],[48,69],[51,73],[54,76],[56,73],[59,69],[62,64]].forEach(([i,n])=>MOTIF[i]=n);
const LEADM=[[[0,81,8],[8,79,8]],[[0,77,12],[12,79,4]],[[0,79,8],[8,77,8]],[[0,76,8],[8,73,8]]];
let NZ=null,MX=null;
function noiseBuf(a){if(NZ&&NZ.sampleRate===a.sampleRate)return NZ;const n=a.sampleRate,b=a.createBuffer(1,n,a.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.random()*2-1;return NZ=b}
function mixFor(a,out){if(MX&&MX.a===a&&MX.out===out)return MX;
  const comp=a.createDynamicsCompressor();comp.threshold.value=-16;comp.knee.value=8;comp.ratio.value=4;comp.attack.value=.004;comp.release.value=.18;
  const master=a.createGain();master.gain.value=.11;comp.connect(master).connect(out);
  const dly=a.createDelay(1),fb=a.createGain(),wet=a.createGain(),lp=a.createBiquadFilter();dly.delayTime.value=SP*3;fb.gain.value=.3;wet.gain.value=.3;lp.type='lowpass';lp.frequency.value=2400;
  dly.connect(lp);lp.connect(fb);fb.connect(dly);lp.connect(wet);wet.connect(comp);
  const sat=a.createWaveShaper(),cv=new Float32Array(1024);for(let i=0;i<1024;i++){const x=i/511.5-1;cv[i]=Math.tanh(x*3.2)}sat.curve=cv;sat.connect(comp);
  return MX={a,out,comp,dly,sat}}
const env=(g,t,peak,att,dec)=>{g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(peak,t+att);g.gain.exponentialRampToValueAtTime(.0001,t+att+dec)};
function nz(a,t,dur){const s=a.createBufferSource();s.buffer=noiseBuf(a);s.start(t,Math.random()*.5);s.stop(t+dur);return s}
function mKick(a,mx,t,v=1){const o=a.createOscillator(),g=a.createGain();o.frequency.setValueAtTime(165,t);o.frequency.exponentialRampToValueAtTime(48,t+.11);env(g,t,.7*v,.002,.34);o.connect(g).connect(mx.comp);o.start(t);o.stop(t+.42);
  const c=nz(a,t,.02),h=a.createBiquadFilter(),cg=a.createGain();h.type='highpass';h.frequency.value=3000;env(cg,t,.12*v,.001,.015);c.connect(h).connect(cg).connect(mx.comp)}
function mClap(a,mx,t,v=1){const n=nz(a,t,.3),b=a.createBiquadFilter(),h=a.createBiquadFilter(),g=a.createGain();b.type='bandpass';b.frequency.value=2100;b.Q.value=.8;h.type='highpass';h.frequency.value=700;
  g.gain.setValueAtTime(0,t);[0,.011,.022].forEach(d=>{g.gain.setValueAtTime(.75*v,t+d);g.gain.exponentialRampToValueAtTime(.1*v,t+d+.009)});g.gain.setValueAtTime(.6*v,t+.03);g.gain.exponentialRampToValueAtTime(.0001,t+.22);
  n.connect(b).connect(h).connect(g).connect(mx.comp);
  const o=a.createOscillator(),og=a.createGain();o.type='triangle';o.frequency.setValueAtTime(210,t);o.frequency.exponentialRampToValueAtTime(150,t+.07);env(og,t,.18*v,.001,.08);o.connect(og).connect(mx.comp);o.start(t);o.stop(t+.12)}
function mHat(a,mx,t,v=1,open=false){const n=nz(a,t,open?.3:.06),h=a.createBiquadFilter(),g=a.createGain();h.type='highpass';h.frequency.value=7800;env(g,t,.5*v,.001,open?.22:.04);n.connect(h).connect(g).connect(mx.comp)}
function m808(a,mx,t,note,dur){const f=mid(note),o=a.createOscillator(),g=a.createGain();o.frequency.setValueAtTime(f*1.6,t);o.frequency.exponentialRampToValueAtTime(f,t+.045);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.36,t+.004);g.gain.setValueAtTime(.36,t+Math.max(.01,dur*.55));g.gain.exponentialRampToValueAtTime(.0001,t+dur+.05);o.connect(g).connect(mx.sat);o.start(t);o.stop(t+dur+.08)}
function mPad(a,mx,t,notes,dur){const lp=a.createBiquadFilter(),g=a.createGain();lp.type='lowpass';lp.frequency.setValueAtTime(700,t);lp.frequency.linearRampToValueAtTime(1300,t+dur*.6);lp.Q.value=.6;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.1,t+.35);g.gain.setValueAtTime(.1,t+dur-.1);g.gain.exponentialRampToValueAtTime(.0001,t+dur+.5);lp.connect(g).connect(mx.comp);
  notes.forEach(n=>[-7,7].forEach(dt=>{const o=a.createOscillator();o.type='sawtooth';o.frequency.value=mid(n);o.detune.value=dt;o.connect(lp);o.start(t);o.stop(t+dur+.55)}))}
function mPluck(a,mx,t,note,v=1){const o=a.createOscillator(),o2=a.createOscillator(),lp=a.createBiquadFilter(),g=a.createGain();o.type='square';o2.type='triangle';o.frequency.value=o2.frequency.value=mid(note);o2.detune.value=1200;
  lp.type='lowpass';lp.Q.value=4;lp.frequency.setValueAtTime(3200,t);lp.frequency.exponentialRampToValueAtTime(500,t+.22);env(g,t,.15*v,.003,.3);
  o.connect(lp);o2.connect(lp);lp.connect(g);g.connect(mx.comp);g.connect(mx.dly);o.start(t);o2.start(t);o.stop(t+.36);o2.stop(t+.36)}
function mLead(a,mx,t,note,dur){const f=mid(note),lp=a.createBiquadFilter(),g=a.createGain(),lfo=a.createOscillator(),lg=a.createGain();lp.type='lowpass';lp.frequency.value=2600;lp.Q.value=1.2;
  lfo.frequency.value=5.2;lg.gain.setValueAtTime(0,t);lg.gain.linearRampToValueAtTime(9,t+Math.min(.5,dur*.6));lfo.connect(lg);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.085,t+.07);g.gain.setValueAtTime(.085,t+dur*.8);g.gain.exponentialRampToValueAtTime(.0001,t+dur+.25);lp.connect(g);g.connect(mx.comp);g.connect(mx.dly);
  [-6,6].forEach(dt=>{const o=a.createOscillator();o.type='sawtooth';o.frequency.value=f;o.detune.value=dt;lg.connect(o.detune);o.connect(lp);o.start(t);o.stop(t+dur+.3)});lfo.start(t);lfo.stop(t+dur+.3)}
function mRiser(a,mx,t,dur){const n=nz(a,t,dur),b=a.createBiquadFilter(),g=a.createGain();b.type='bandpass';b.Q.value=1.4;b.frequency.setValueAtTime(300,t);b.frequency.exponentialRampToValueAtTime(7000,t+dur);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.16,t+dur);g.gain.linearRampToValueAtTime(0,t+dur+.02);n.connect(b).connect(g).connect(mx.comp)}
function mImpact(a,mx,t){const o=a.createOscillator(),g=a.createGain();o.frequency.setValueAtTime(70,t);o.frequency.exponentialRampToValueAtTime(32,t+.9);env(g,t,.6,.005,1.1);o.connect(g).connect(mx.comp);o.start(t);o.stop(t+1.2);
  const n=nz(a,t,1.4),lp=a.createBiquadFilter(),ng=a.createGain();lp.type='lowpass';lp.frequency.setValueAtTime(5000,t);lp.frequency.exponentialRampToValueAtTime(400,t+1.2);env(ng,t,.22,.002,1.3);n.connect(lp).connect(ng).connect(mx.comp)}
// 24 bars: intro 0-3, groove 4-11, groove + lead 12-19, breakdown 20-23 ending in a drum roll that lands back on bar 4,
// so the track loops on itself every 20 bars (the intro plays once)
const songBar=b=>b<24?b:4+(b-4)%20;
function mStepAt(a,out,t,step){const mx=mixFor(a,out),b=songBar(Math.floor(step/16)),s=step%16,c=b%4,sec=b<4?'in':b<12?'A':b<20?'B':'br';
  if(s===0){mPad(a,mx,t,PADV[c],SP*16);if(b===4)mImpact(a,mx,t)}
  if((b===3||b===23)&&s===0)mRiser(a,mx,t,SP*16);
  const mo=MOTIF[c*16+s];if(mo&&sec!=='br')mPluck(a,mx,t,mo,sec==='in'?.6:1);
  if(sec==='B'||sec==='br'){const L=LEADM[c].find(x=>x[0]===s);if(L)mLead(a,mx,t,L[1],SP*L[2])}
  if(sec==='A'||sec==='B'){const K=b%2?[0,7,10]:[0,10];
    if(K.includes(s)){mKick(a,mx,t);const nx=K.find(k=>k>s)??16;m808(a,mx,t,ROOT[c]+(c===3&&s===10?12:0),SP*(nx-s))}
    if(s===8)mClap(a,mx,t);if(c===3&&s===15)mClap(a,mx,t,.45);
    if(s%2===0)mHat(a,mx,t,s%4===0?1:.6);
    if(sec==='B'&&c===3&&s>=12)mHat(a,mx,t+SP/2,.55);
    if(s===14&&c%2===1)mHat(a,mx,t,.7,true)}
  else{if(sec==='br'&&s===8&&b!==23)mClap(a,mx,t,.55);if((sec==='br'||b>=2)&&s%4===2&&!(b===3||b===23))mHat(a,mx,t,.5);
    // turnaround: the last bar before the groove (first time and every loop) builds with a kick and clap roll
    if(b===3||b===23){if([0,8,12,14].includes(s))mKick(a,mx,t,.75);if(s>=8&&(s%2===0||s>=12))mClap(a,mx,t,.25+.06*(s-8));if(s>=12)mClap(a,mx,t+SP/2,.3+.05*(s-12));mHat(a,mx,t,s%2?.35:.55)}}}
function schedule(){const a=audio();if(!a)return;while(mNext<a.currentTime+.15){mStepAt(a,busM||a.destination,Math.max(mNext,a.currentTime),mStep);mStep++;mNext+=SP}}
function setMusic(on){music=on;clearInterval(mTimer);if(on){const a=audio();if(!a){music=false;return}mStep=0;mNext=a.currentTime+.06;mTimer=setInterval(schedule,40)}}

S.whoosh=()=>{if(!sfx)return;const a=audio();if(!a)return;const n=a.sampleRate*.8,b=a.createBuffer(1,n,a.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*(1-i/n);const s=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain();s.buffer=b;f.type='bandpass';f.frequency.setValueAtTime(300,a.currentTime);f.frequency.exponentialRampToValueAtTime(2600,a.currentTime+.7);g.gain.value=.05;s.connect(f).connect(g).connect(busS||a.destination);s.start()};
S.chime=()=>{if(!sfx)return;[1047,1319,1568,2093].forEach((f,i)=>tone(f,.9,'sine',.045,i*.09))};
S.slot=i=>sfx&&tone(520+i*70,.05,'triangle',.035);
S.type=()=>sfx&&tone(1800+Math.random()*400,.015,'square',.008);

// other files can read sfx but only change it through this
const setSfx = (v) => { sfx = v; };

export { S, ac, applyVol, audio, music, setMusic, setSfx, volOf };
