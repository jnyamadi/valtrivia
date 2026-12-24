// Every map on the route, streak rewards and Team Deathmatch maps.
// checkpoints: every standard Valorant map in release order, at its real-world location
const CP=[
 {n:'Bind',a:0,city:'Rabat, Morocco',lat:34.02,lon:-6.84,ti:'Teleporter Tourist',d:'Two teleporters and no mid. Every route starts here.'},
 {n:'Haven',a:400,city:'Thimphu, Bhutan',lat:27.47,lon:89.64,ti:'Third-Site Guard',d:'Three sites high in the mountains.'},
 {n:'Split',a:850,city:'Tokyo, Japan',lat:35.68,lon:139.69,ti:'Rope Climber',d:'Ropes up, ropes down, fight for mid.'},
 {n:'Ascent',a:1250,city:'Venice, Italy',lat:45.44,lon:12.32,ti:'Mid Controller',d:'Big open mid and doors you can shut.'},
 {n:'Icebox',a:1700,city:'Bennett Island, Russia',lat:76.7,lon:149.5,ti:'Zipline Rider',d:'Ziplines and containers in the Arctic.'},
 {n:'Breeze',a:2100,city:'Bermuda Triangle, Atlantic',lat:26.5,lon:-70.5,ti:'Island Hopper',d:'Tropical ruins in the middle of the ocean.'},
 {n:'Fracture',a:2550,city:'Santa Fe, New Mexico, USA',lat:35.69,lon:-105.94,ti:'Two-Sided Threat',d:'Attackers spawn on both sides.'},
 {n:'Pearl',a:2950,city:'Lisbon, Portugal · Omega Earth',lat:38.72,lon:-9.14,ti:'Deep Diver',d:'A city under the sea on the mirror world.'},
 {n:'Lotus',a:3400,city:'Western Ghats, India · Omega Earth',lat:14.2,lon:74.8,ti:'Door Spinner',d:'Three sites and rotating stone doors. A daily counts as cleared from here.'},
 {n:'Sunset',a:3800,city:'Los Angeles, California, USA',lat:34.03,lon:-118.21,ti:'Sunset Strider',d:'Boyle Heights, around a Kingdom sinkhole.'},
 {n:'Abyss',a:4250,city:'Jan Mayen, Norway',lat:70.98,lon:-8.5,ti:'Edge Walker',d:'No walls at the edge. Watch your step.'},
 {n:'Corrode',a:4650,city:'Mont-Saint-Michel, France · Omega Earth',lat:48.64,lon:-1.51,ti:'Salt Miner',d:'A radianite salt mine inside a castle.'},
 {n:'Summit',a:5100,city:'Zhangjiajie, Hunan, China',lat:29.32,lon:110.43,ti:'Radiant Cadet',d:'A Radiant training academy with walls that drop and reshape the round.'},
 {n:'Protocol HQ',a:5500,city:'Classified volcanic island',lat:-9.4,lon:-140.1,ti:'Protocol Recruit',d:'The VALORANT Protocol’s hidden base. The end of the route.',hq:1}];
const PAL={Bind:['#ffab5e','#ff6a4d'],Haven:['#7ee0a0','#e6c56b'],Split:['#ff5fae','#a58bff'],Ascent:['#ffd166','#ff9254'],Icebox:['#86ecff','#d7f8ff'],Breeze:['#46e6cf','#ffe39a'],Fracture:['#ff7448','#b4ec62'],Pearl:['#5cc8ff','#ffa3b9'],Lotus:['#d07bff','#ff79b8'],Sunset:['#ff8250','#ffb6c8'],Abyss:['#a78bff','#ff5d8f'],Corrode:['#64e6a8','#f0d2a8'],Summit:['#ff5468','#8ff0d2'],'Protocol HQ':['#ff4655','#ffe3d6']};
CP.forEach(c=>{[c.c1,c.c2]=PAL[c.n]});
// streak milestones: each unlocks a colour for the route you fly around the globe
const STREAKS=[{d:3,n:'Spark',t:'ember',c:'#ffb35c',m:'Piazza'},{d:7,n:'Ignite',t:'gold',c:'#ffe08a',m:'District'},{d:14,n:'Blaze',t:'toxin',c:'#7dff9a',m:'Kasbah'},{d:30,n:'Inferno',t:'surge',c:'#4fd8ff',m:'Drift'},{d:100,n:'Supernova',t:'prism',c:'#ff8cf0',m:'Glitch'}];
// Team Deathmatch maps aren't real places, so each pin sits beside the map it was built from, tied to it by a thin line
const TDM=[{n:'Piazza',d:3,c:'#ffb35c',near:'Ascent',lat:43.2,lon:9.6,why:'Built from Ascent',ti:'Piazza Brawler'},{n:'District',d:7,c:'#ffe08a',near:'Split',lat:32.4,lon:135.2,why:'Built from Split',ti:'District Runner'},
  {n:'Kasbah',d:14,c:'#7dff9a',near:'Bind',lat:30.6,lon:-9.4,why:'Built from Bind',ti:'Kasbah Raider'},{n:'Drift',d:30,c:'#4fd8ff',near:'Haven',lat:13.75,lon:100.5,why:'Thailand-themed',ti:'Drift Racer'},{n:'Glitch',d:100,c:'#ff8cf0',orbit:1,why:'Orbits the globe',ti:'Glitch in the System'}];
// your route: a TDM map you've unlocked can take a stop's place (same RP height, same points); Glitch can take over any one stop
const SWAPS=[{slot:'Bind',m:'Kasbah'},{slot:'Split',m:'District'},{slot:'Ascent',m:'Piazza'},{slot:'Haven',m:'Drift',note:'nearest map to Thailand'}];
const CP0=CP.map(Z=>({...Z}));

export { CP, CP0, STREAKS, SWAPS, TDM };
