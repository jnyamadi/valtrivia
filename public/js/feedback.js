// The feedback boxes.
import { $, today } from './util.js';
import { save, store } from './store.js';
import { run } from './state.js';
import { S } from './audio.js';
import { DB, SITE, UID, api, capsReady } from './api.js';

/* feedback: a button on the main page and a box on the result screen. Only the game's owner can read what is sent; both stay hidden when there is nowhere to send it */
function fbShow(fresh){$('fbSec').hidden=$('bFb').hidden=!(SITE||DB&&UID);if(fresh)$('fbMsg').textContent=''}
fbShow();capsReady.then(()=>fbShow());
let fbBusy=false;
async function fbSend(note,mode,day){
  if(SITE)return api('feedback',{note,mode,day});
  const me=DB.collection('feedback').doc(UID),snap=await me.get(),notes={[Date.now()]:{note,mode,day}};
  if(snap.exists&&Object.keys(snap.data().notes||{}).length>=100)throw Object.assign(new Error("You've sent 100 notes, which is the most one player can."),{told:true});
  await(snap.exists?me.update({notes}):me.set({notes}))}
// id 'fb' is the box on the result screen, 'fh' the one behind the main page's button
function fbWire(id){const T=$(id+'Text'),say=t=>$(id+'Msg').textContent=t;
  T.oninput=()=>{const n=800-T.value.length;say(n<=100?n+(n===1?' character left':' characters left'):'')};
  $(id+'Form').onsubmit=async e=>{e.preventDefault();const note=T.value.trim();
    if(!note){say('Write something first.');T.focus();return}
    if(fbBusy)return;fbBusy=true;say('Sending…');const home=id==='fh',mode=home?'home':run?run.mode:'',day=home?today():run&&run.date||'';
    try{await fbSend(note,mode,day);if(T.value.trim()===note)T.value='';say('Sent. Thank you!');S.pop()}
    catch(x){const box=store.outbox||[];
      if(x.told)say(x.message);
      // the website's server can't take it right now: keep the note here and send it on a later visit
      else if(SITE&&!x.none&&box.length<10){store.outbox=[...box,{note,mode,day}];save();if(T.value.trim()===note)T.value='';say("Our server can't take notes right now. Yours is saved in this browser and will be sent when you come back.")}
      else say("Couldn't send it right now. Your note is still here, so try again in a bit.")}
    fbBusy=false}}
fbWire('fb');fbWire('fh');
if(SITE&&(store.outbox||[]).length)setTimeout(async()=>{while((store.outbox||[]).length){const n=store.outbox[0];
  try{await api('feedback',n)}catch(e){if(!e.told||/tomorrow|minute/.test(e.message))return}   // still down, or full for today: try again next visit
  store.outbox.shift();if(!store.outbox.length)delete store.outbox;save()}},2500);


/* ================= RESULTS ================= */

export { fbShow };
