// The seven ranks, their points, colours and icons.
const TIERS=[
 {n:'Iron',p:200,c:'#a7a1bd',q:['Hardstuck Iron. Everyone said this.','The first answer most people type.']},
 {n:'Silver',p:350,c:'#cfd8e6',q:['Common pick, but it counts.','A lot of players went this way.']},
 {n:'Gold',p:500,c:'#f2c14e',q:['Solid. Plenty found it too.','Respectable. Not exactly a secret.']},
 {n:'Diamond',p:650,c:'#c49bff',q:['Now we\'re digging.','A good share of players missed that.']},
 {n:'Ascendant',p:800,c:'#3ddc97',q:['Most players never thought of that.','Climbing fast.']},
 {n:'Immortal',p:950,c:'#ff5d78',q:['Top of the lobby.','Almost nobody went there.']},
 {n:'Radiant',p:1100,c:'#fff3a8',q:['Nobody saw that coming. Radiant pick.','Top of the leaderboard energy.']}];
const CB=['#a0a0b4','#8fb8ff','#ffd166','#c7a3ff','#4fc3f7','#ff9f43','#ffffff'];
const EXPL=['answers most players give.','common answers.','solid answers plenty of people find.','answers a good share of players miss.','answers most players never think of.','rare answers only a small slice of players find.','the rarest answers. Almost nobody finds them.'];
const TICON=[
 '<path d="M12 3 19.8 7.5v9L12 21l-7.8-4.5v-9Z"/>',
 '<path d="M12 3 19.8 7.5v9L12 21l-7.8-4.5v-9Z"/><path d="M8.5 13 12 10.5l3.5 2.5"/>',
 '<path d="M12 3 19.8 7.5v9L12 21l-7.8-4.5v-9Z"/><path d="M8.5 11 12 8.5l3.5 2.5M8.5 15 12 12.5l3.5 2.5"/>',
 '<path d="M12 2.5 20 10l-8 11.5L4 10Z"/><path d="M4 10h16M9 10l3 11.5L15 10"/>',
 '<path d="M12 2.5c4 4 6 8 6 12a6 6 0 0 1-12 0c0-4 2-8 6-12Z"/><path d="M12 9v9M9 13l3-3 3 3"/>',
 '<path d="M4 18h16M5 18 4 7l5 4 3-6 3 6 5-4-1 11"/>',
 '<circle cx="12" cy="12" r="3.5"/><path d="M12 1.5v4.5M12 18v4.5M1.5 12H6M18 12h4.5M4.6 4.6l3 3M16.4 16.4l3 3M4.6 19.4l3-3M16.4 7.6l3-3"/>'];
const ticon=(t,c)=>`<svg viewBox="0 0 24 24" fill="none" stroke="${c||TIERS[t].c}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TICON[t]}</svg>`;
const U='RP';
TIERS.forEach(t=>t.c0=t.c);

export { CB, EXPL, TIERS, U, ticon };
