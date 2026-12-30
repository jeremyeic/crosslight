// ===== ENGINE: the rules of Crosslight. Pure: apply(state, action) returns a new state and never changes the old one. =====
// Two lighthouse keepers (A and B) share a bay. Every night each puts 3 lamps on the shore. A lamp gives what its place says and
// shines a beam straight across the water. Where two of your beams cross, your boat takes what floats there: goods or a building.
const E = (() => {
const LOGMAX = 260, opp = s => s==='A'?'B':'A', clone = o => JSON.parse(JSON.stringify(o));
// The numbers of the game, in one place. Frozen once released: every device replays a game from its moves.
const RULE = {lamps:3, boats:2, store:10, start:'wwggccsss', second:'', nights:12, plots:[3,4,5], shortNights:8, shortPlots:[3,4],
  same:[4,6,9], mixed:[2,3,5], swaps:3, sell:{2:1,4:3}, look:2, dock:1, mirrors:3, mirrorLeft:1, faceFrom:2, goal:[4,2]};
// Options, one bit each
const OPT = {short:1, shore:2, mirrors:4, corners:8, keepers:16, moon:32, goals:64, far:128}, OPTMAX = 255;
const GOODS = {w:'wood', g:'glass', c:'coral', p:'pearl', s:'point'}, BASIC = ['w','g','c'];
const KINDS = {h:'Home', b:'Ship', w:'Workshop', g:'Garden', t:'Tower'}, KIND = Object.keys(KINDS);

// ---------- the bay. Water squares are 0..8, row by row. Shore places are 0..11, clockwise from the top left; corners are 12..15 (top left, top right, bottom right, bottom left) ----------
const START = [[0,0,1,0],[0,1,1,0],[0,2,1,0],[0,2,0,-1],[1,2,0,-1],[2,2,0,-1],[2,2,-1,0],[2,1,-1,0],[2,0,-1,0],[2,0,0,1],[1,0,0,1],[0,0,0,1],[0,0,1,1],[0,2,1,-1],[2,2,-1,-1],[2,0,-1,1]];
const FACING = [8,7,6,11,10,9,2,1,0,5,4,3,14,15,12,13];
const inBay = (r,c) => r>=0&&r<3&&c>=0&&c<3;
// The squares a lamp lights, in order. m: the square its mirror stands on, d: the way the mirror turns the beam ('l' or 'r', seen along the beam)
function trace(l,f){ let [r,c,dr,dc]=START[l.p]; while(inBay(r,c)){ const q=r*3+c, a=way(dr,dc); if(l.m===q){ [dr,dc]=l.d==='l'?[-dc,dr]:[dc,-dr]; f(q,a,way(dr,dc)); } else f(q,a,a); r+=dr; c+=dc; } }
const way = (dr,dc) => !dr?'h':!dc?'v':dr===dc?'x':'y';                               // the line a beam runs along: across, up and down, or one of the two diagonals
function beam(l){ const out=[]; trace(l,q=>out.push(q)); return out; }
const NEXT = [...Array(9)].map((_,q)=>{ const r=Math.floor(q/3), c=q%3; return [[r-1,c],[r,c+1],[r+1,c],[r,c-1]].filter(x=>inBay(...x)).map(([a,b])=>a*3+b); });
// Two beams cross in a square when they run different ways there: two lamps that face each other share a line, and that isn't a crossing. On a mirror's square a beam runs both ways
function crossings(lamps){ const at=[...Array(9)].map(()=>[]); lamps.forEach((l,i)=>trace(l,(q,a,b)=>at[q].push([i,a],[i,b]))); return at.map((v,q)=>v.some(([i,a])=>v.some(([j,b])=>i<j&&a!==b))?q:-1).filter(q=>q>=0); }

// ---------- the twelve places on the shore ----------
const PLACES = {
  wood:   {name:'Wood Pier',      say:'Take 1 wood.'},
  glass:  {name:'Glass Beach',    say:'Take 1 glass.'},
  coral:  {name:'Coral Steps',    say:'Take 1 coral.'},
  drift:  {name:'Driftwood Bank', say:'Turn over the top goods card. You get the goods on it.'},
  trade:  {name:'Trading Post',   say:'Swap up to 3 pieces of wood, glass or coral, one for one. No pearls.'},
  sell:   {name:'Market',         say:'Sell 2 goods for 1 point, or 4 goods for 3 points. A pearl counts as 2 goods.'},
  ferry:  {name:'Ferry',          say:'Move a boat you haven’t used yet 1 square up, down, left or right.'},
  build:  {name:'Builder',        say:'Build the building on your dock and pay for it. Or throw it away and take 1 wood, glass or coral.'},
  look:   {name:'Post Office',    say:'Look at 2 new buildings. Build one, put one on your dock, or take none.'},
  bell:   {name:'Harbour Bell',   say:'Take 1 wood, glass or coral. You go first tomorrow night.'},
  shelter:{name:'Storm Wall',     say:'Take a shelter. With it you pay nothing in one storm. You can have only 1.'},
  pearl:  {name:'Pearl Diver',    say:'Give 1 wood, glass or coral and take 1 pearl.'},
};
const SHORE = ['wood','drift','glass','trade','look','build','sell','bell','pearl','coral','ferry','shelter'];

// ---------- goods cards. w wood, g glass, c coral, p pearl, s a point, ? any one good but a pearl ----------
const DRIFT = ['ww','ww','gg','gg','cc','cc','wg','wg','gc','gc','cw','cw','wgc','??','??','p','p','p?','ws','gs','cs','ss','ss','www'];

// ---------- buildings: id: [name, cost, points, power]. The first letter of an id is its kind ----------
// Powers. now: goods at once. night: goods at the start of every night. cheap [kind, good]: that kind costs one of that good less. more [place, goods]: when your lamp there is used.
// catch [good, goods]: when a goods card (from a boat or the Driftwood Bank) gives you that good, once for each card. dive: nothing to pay at the Pearl Diver. built [kind, goods]: when you build that kind (later ones). row [street, goods]: when you build in that street (in a short game, which has no third street, the third means the second). store: room for more goods.
// shelter: storms ask that much less (9: nothing). fog: lamps may stand in the fog. face: the last lamp of a night (RULE.faceFrom lamps lie already) may face the other player's. ferry: once a night a boat may move one square. dock: room for more on the dock.
// At the end: per [kind, points], full: points for each full street, plain: for each building without a power, all: for having all five kinds, most [kind, points]: for having more of them than the other player,
// left [good, points]: for each one left ('*': for every 3 goods left), pair [kind, kind, points]: for each pair of the two.
const HOUSES = {
  h0:['Fisher’s Cottage','ww',1,{now:'g'}],            h1:['Family House','wwg',2],
  h2:['Boarding House','wwc',1,{built:['h','ww']}],      h3:['Captain’s House','wwwgc',3],
  h4:['Carpenter’s House','wwg',1,{cheap:['h','w']}],   h5:['Stone House','ww',1,{shelter:1}],
  h6:['Long House','wwwgc',1,{per:['h',1]}],            h7:['Village Hall','wwgp',1,{full:1}],
  h8:['Guest House','www',1,{now:'cc'}],                h9:['Manor House','wwwp',3],
  b0:['Dinghy','wc',1,{now:'w'}],                  b1:['Sailing Ship','wwc',2],
  b2:['Fishing Ship','wcc',1,{catch:['c','c']}],        b3:['Ferry Ship','wwccg',0,{ferry:1}],
  b4:['Cargo Ship','wc',1,{store:5}],                   b5:['Pilot Ship','wc',1,{fog:1}],
  b6:['Pearl Ship','ccp',1,{more:['pearl','s']}],       b7:['Fishing Fleet','wwccg',1,{per:['b',1]}],
  b8:['Tall Ship','wwcp',3],                            b9:['Houseboat','wccc',2,{now:'g'}],
  w0:['Net Maker','gc',1,{now:'c'}],                    w1:['Blacksmith','ggw',2],
  w2:['Sawmill','gww',1,{more:['wood','w']}],           w3:['Glassworks','ggc',1,{more:['glass','g']}],
  w4:['Ship Builder','gwc',1,{cheap:['b','w']}],        w5:['Tool Maker','ggw',1,{built:['w','gg']}],
  w6:['Lens Maker','ggc',1,{cheap:['t','g']}],          w7:['Row of Workshops','gggwc',1,{per:['w',1]}],
  w8:['Clockmaker','ggcp',3],                           w9:['Rope Maker','gwcc',2,{now:'w'}],
  g0:['Herb Garden','cg',1,{now:'g'}],                  g1:['Rose Garden','ccg',2],
  g2:['Greenhouse','cgg',1,{cheap:['g','c']}],          g3:['Orchard','ccw',1,{built:['g','cc']}],
  g4:['Kitchen Garden','ccgp',0,{night:'c'}],           g5:['Tea Garden','cccg',2,{now:'w'}],
  g6:['Botanical Garden','cccgw',1,{per:['g',1]}],      g7:['Quiet Garden','ccgwp',1,{plain:1}],
  g8:['Walled Garden','cccp',3],                        g9:['Fountain Garden','cccgg',1,{all:3}],
  t0:['Watchtower','pg',2],                             t1:['Bell Tower','pgw',1,{more:['bell','g']}],
  t2:['Signal Tower','pgg',2,{now:'c'}],                t3:['Weather Tower','pgg',2,{shelter:9}],
  t4:['Clock Tower','pgc',1,{most:['t',3]}],            t5:['Water Tower','pgg',1,{catch:['g','g']}],
  t6:['Twin Towers','ppg',3],                           t7:['Great Lighthouse','ppgw',4],
  t8:['Observatory','pggc',1,{per:['t',1]}],            t9:['Pearl Tower','pgc',2,{left:['p',1]}],
  // The second set
  ha:['Stilt House','wwc',1,{dock:1,now:'g'}],          hb:['Tree House','wwg',1,{row:[0,'s']}],
  hc:['Harbour Master’s House','wwgc',1,{more:['trade','s']}], hd:['Painter’s House','wwcg',1,{plain:1}],
  he:['House on the Hill','wwp',1,{most:['h',3]}],
  ba:['Raft','ww',1,{now:'c'}],                         bb:['Mail Ship','wwc',1,{more:['look','s']}],
  bc:['Lifeboat','wcg',1,{shelter:1,now:'w'}],          bd:['Racing Yacht','wwcc',1,{most:['b',3]}],
  be:['Old Steamer','wwcg',2,{catch:['w','w']}],
  wa:['Bakery','gwc',1,{row:[2,'g']}],                  wb:['Lantern Maker','ggwc',1,{face:1}],
  wc:['Shell Carver','ggc',1,{catch:['p','s']}],        wd:['Warehouse','gwwc',1,{left:['*',1],store:5}],
  we:['Printing House','ggwc',1,{most:['w',3]}],
  ga:['Moss Garden','cc',1,{now:'w'}],                  gb:['Harbour Garden','ccgw',1,{pair:['g','b',2]}],
  gc:['Bee Garden','ccg',1,{row:[1,'c']}],              gd:['Sculpture Garden','ccgg',1,{most:['g',3]}],
  ge:['Glass Garden','ccgg',2,{catch:['s','g']}],
  ta:['Radio Tower','pg',1,{dock:1,now:'g'}],                   tb:['Mirror Tower','pgg',0,{ferry:1}],
  tc:['Market Tower','pwgg',1,{more:['sell','s']}],      td:['Home Tower','pgw',1,{pair:['h','t',2]}],
  te:['Stone Tower','ppw',2,{full:1}],
};
for(const k of Object.keys(HOUSES)){ const [name,cost,pts,pw]=HOUSES[k]; HOUSES[k]={id:k,k:k[0],name,cost,pts,pw:pw||null,far:k[1]>'9'}; }
const HIDS = Object.keys(HOUSES);

// ---------- keepers: start: goods at the beginning, and a power of the same kind the buildings have ----------
const KEEPERS = [
  {id:'0', name:'Ada',   job:'Diver',       start:'ppc', pw:{dive:1}},
  {id:'1', name:'Bruno', job:'Carpenter',   start:'',    pw:{cheap:['h','w'],built:['h','s']}},
  {id:'2', name:'Celia', job:'Gardener',    start:'c',   pw:{cheap:['g','c'],built:['g','s']}},
  {id:'3', name:'Dov',   job:'Captain',     start:'',    pw:{ferry:1}},
  {id:'4', name:'Edda',  job:'Fog Walker',  start:'wgcp',pw:{fog:1,store:5}},
  {id:'5', name:'Finn',  job:'Sailor',start:'cw',  pw:{cheap:['b','w'],built:['b','s']}},
  {id:'6', name:'Greta', job:'Glassblower', start:'g',   pw:{cheap:['w','g'],built:['w','s']}},
  {id:'7', name:'Hugo',  job:'Trader',      start:'wgc', pw:{more:['trade','s']}},
  {id:'8', name:'Ines',  job:'Storm Watcher',start:'wgcp',pw:{shelter:9}},
  {id:'9', name:'Jonas', job:'Collector',   start:'p',   pw:{all:6}},
  {id:'a', name:'Kaya',  job:'Lamp Maker',  start:'',    pw:{face:1}},
  {id:'b', name:'Leo',   job:'Postman',     start:'c',   pw:{dock:1,more:['look','s']}},
];
// ---------- storms: n goods (same: all of one kind, mix: all different) or pts points. The first figure is how strong it is ----------
const STORMS = {
  a:[1,{n:1,pts:1}], b:[1,{n:1,pts:2}], c:[1,{n:2,pts:2}],
  d:[2,{n:2,pts:2}], e:[2,{n:2,pts:3,same:1}], f:[2,{n:2,pts:2,mix:1}],
  g:[3,{n:3,pts:3}], h:[3,{n:3,pts:3,mix:1}], i:[3,{n:2,pts:4}],
  j:[4,{n:4,pts:4}], k:[4,{n:3,pts:5}], l:[4,{n:3,pts:4,same:1}],
};
// ---------- shared goals ----------
const count = (l,f) => { let n=0; for(const x of l) if(f(x)) n++; return n; };
const built = p => p.isle.flat(), kinds = p => { const o={h:0,b:0,w:0,g:0,t:0}; for(const r of p.isle) for(const id of r) o[id[0]]++; return o; };
const GOALS = {
  a:{name:'All five kinds', say:'Have a building of every kind.', now:p=>[count(Object.values(kinds(p)),x=>x>0),5]},
  b:{name:'Three the same',    say:'Have 3 buildings of the same kind.', now:p=>[Math.max(...Object.values(kinds(p))),3]},
  c:{name:'Full street',    say:'Fill any street.', now:(p,S)=>[Math.max(...p.isle.map((r,i)=>r.length>=plots(S)[i]?1:0)),1]},
  d:{name:'Pearl owner',    say:'Have 3 pearls in your store.', now:p=>[p.p,3]},
  e:{name:'Nine goods',     say:'Have 9 goods in your store.', now:p=>[stock(p),9]},
  f:{name:'Six buildings',  say:'Have 6 buildings.', now:p=>[built(p).length,6], long:1},
  g:{name:'Collector of powers', say:'Have 4 buildings with a power.', now:p=>[count(built(p),h=>HOUSES[h].pw),4]},
  h:{name:'Pairs',          say:'Have 3 pairs. A pair is 2 buildings of the same kind.', now:p=>[count(Object.values(kinds(p)),x=>x>1),3], long:1},
  i:{name:'Grand buildings',say:'Have 2 buildings that are each worth 3 points or more.', now:p=>[count(built(p),h=>HOUSES[h].pts>2),2]},
  j:{name:'Two in each street', say:'Have 2 buildings in every street.', now:p=>[count(p.isle,r=>r.length>1),p.isle.length]},
  k:{name:'Six the same',  say:'Have 6 wood, 6 glass or 6 coral.', now:p=>[Math.max(p.w,p.g,p.c),6]},
  l:{name:'Two towers',     say:'Have 2 Towers.', now:p=>[kinds(p).t,2]},
};

// ---------- luck ----------
function seedOf(s){ let h=0x811c9dc5; s=String(s); for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,0x01000193); } return h|0; }
// one number in 0..n-1, and the dice moves on. The dice is part of the state, so shuffling the used cards again comes out the same everywhere
function roll(S,n){ let t=(S.rnd=(S.rnd+0x6D2B79F5)|0); t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61); return Math.floor(((t^(t>>>14))>>>0)/4294967296*n); }
function shuffle(S,l){ l=l.slice(); for(let i=l.length-1;i>0;i--){ const j=roll(S,i+1); [l[i],l[j]]=[l[j],l[i]]; } return l; }

// ---------- the players ----------
const on = (S,o) => !!(S.x&OPT[o]);
const plots = S => on(S,'short')?RULE.shortPlots:RULE.plots, nights = S => on(S,'short')?RULE.shortNights:RULE.nights;
const stock = p => p.w+p.g+p.c+p.p;
function powers(p){ const l=[]; for(const r of p.isle) for(const id of r) if(HOUSES[id].pw) l.push([id,HOUSES[id].pw]); if(p.keeper!=null) l.push(['k'+p.keeper,KEEPERS.find(k=>k.id===p.keeper).pw]); return l; }
const has = (p,k) => powers(p).filter(x=>x[1][k]!=null).map(x=>x[1][k]), sum = l => l.reduce((a,b)=>a+b,0);
const storeOf = p => RULE.store+sum(has(p,'store')), dockOf = p => RULE.dock+sum(has(p,'dock')), saves = p => sum(has(p,'shelter')), ferryLeft = p => has(p,'ferry').length-p.ferried;
// What a building costs this player now, as letters
function costOf(p,id){ let c=HOUSES[id].cost; for(const [k,g] of has(p,'cheap')) if(k===id[0]&&c.includes(g)) c=c.replace(g,''); return c; }
const tally = s => { const o={w:0,g:0,c:0,p:0,s:0}; for(const x of s) o[x]=(o[x]||0)+1; return o; };
const covers = (p,s) => { const t=tally(s); return p.w>=t.w&&p.g>=t.g&&p.c>=t.c&&p.p>=t.p; };
const free = (S,p) => plots(S).map((n,i)=>p.isle[i].length<n?i:-1).filter(i=>i>=0);
const canBuild = (S,p,id) => free(S,p).length>0&&covers(p,costOf(p,id));

// ---------- a new game ----------
function newGame({gid,x}){
  const S={x:x||0,rnd:seedOf('crosslight:'+gid),night:0,first:null,cur:null,ph:'lamp',fog:-1,from:0,lay:SHORE.slice(),water:Array(9).fill(null),deckG:[],deckH:[],outG:[],outH:[],storms:[],moon:[],goals:[],P:{A:null,B:null},ask:null,bell:null,shown:0,over:null,by:null,v:0,fx:[],log:[]};
  S.first=roll(S,2)?'A':'B'; S.from=roll(S,4)*3; if(on(S,'shore')) S.lay=shuffle(S,S.lay);
  S.deckG=shuffle(S,DRIFT.map((_,i)=>i)); S.deckH=shuffle(S,HIDS.filter(h=>on(S,'far')||!HOUSES[h].far));
  const lv=on(S,'short')?[1,3]:[1,2,3,4]; S.storms=lv.map(n=>{ const l=Object.keys(STORMS).filter(k=>STORMS[k][0]===n); return l[roll(S,l.length)]; });
  if(on(S,'moon')){ let bag=[]; for(let i=0;i<nights(S);i++){ if(!bag.length) bag=shuffle(S,[0,1,2,3,4,5,6,7,8]); S.moon.push({q:bag.pop(),g:'wgcsspss'[roll(S,8)]}); } }
  if(on(S,'goals')) S.goals=shuffle(S,Object.keys(GOALS).filter(k=>!on(S,'short')||!GOALS[k].long)).slice(0,3).map(k=>({k,by:[]}));
  const P=()=>({w:0,g:0,c:0,p:0,s:0,isle:plots(S).map(()=>[]),dock:[],bag:0,mirrors:on(S,'mirrors')?RULE.mirrors:0,keeper:null,deal:null,lamps:[],boats:[],ferried:0,goal:0});
  S.P={A:P(),B:P()}; for(const w of ['A','B']) for(const x of RULE.start) S.P[w][x]++; for(const x of RULE.second) S.P[opp(S.first)][x]++;
  for(let q=0;q<9;q++) S.water[q]=q%2?{h:S.deckH.pop()}:{g:S.deckG.pop()};
  if(on(S,'keepers')){ const l=shuffle(S,KEEPERS.map(k=>k.id)); S.P.A.deal=l.slice(0,2); S.P.B.deal=l.slice(2,4); S.ph='keeper'; S.cur=opp(S.first); }
  else dusk(S);
  S.fx=[]; return S;
}
const copyP = p => ({...p,isle:p.isle.map(r=>r.slice()),dock:p.dock.slice(),lamps:p.lamps.map(l=>({...l})),boats:p.boats.map(b=>({...b}))});
const copy = (S,quiet) => ({...S,water:S.water.slice(),deckG:S.deckG.slice(),deckH:S.deckH.slice(),outG:S.outG.slice(),outH:S.outH.slice(),goals:S.goals.map(g=>({k:g.k,by:g.by.slice()})),P:{A:copyP(S.P.A),B:copyP(S.P.B)},ask:S.ask?{...S.ask}:null,log:quiet||!S.log?null:S.log.slice(),fx:[]});
const pl = (n,s,m) => n+' '+(n===1?s==='good'?'piece of goods':s:m||s+'s');
const words = s => { const t=tally(s), l=[]; for(const k of ['w','g','c','p','s']) if(t[k]) l.push(k==='p'||k==='s'?pl(t[k],GOODS[k]):t[k]+' '+GOODS[k]); return l.length>1?l.slice(0,-1).join(', ')+' and '+l[l.length-1]:l[0]||'nothing'; };
function log(S,w,t){ if(!S.log) return; S.log.push({w,t,v:S.v,n:S.night}); if(S.log.length>LOGMAX) S.log.shift(); }

// ---------- the start of a night ----------
function dusk(S){
  S.night++; S.fog=(S.from+S.night-1)%12; S.ph='lamp'; S.cur=S.first; S.bell=null; S.fx.push({k:'night',n:S.night,fog:S.fog,first:S.first});
  log(S,null,`Night ${S.night} begins. The fog covers the ${PLACES[S.lay[S.fog]].name}.`);
  for(const w of ['A','B']){ const p=S.P[w]; p.lamps=[]; p.boats=[]; p.ferried=0; if(S.night>1) for(const [id,pw] of powers(p)) if(pw.night) gain(S,w,pw.night,id); }
}
function gain(S,w,s,src){ const p=S.P[w]; if(!s) return; for(const x of s) p[x]++; S.fx.push({k:'gain',w,s,src}); if(S.night>0) log(S,w,`gets ${words(s)}${src&&HOUSES[src]?` from the ${HOUSES[src].name}`:src==='moon'?' from the moonlight':''}.`); }
function lose(S,w,s,src){ const p=S.P[w]; if(!s) return; for(const x of s) p[x]--; S.fx.push({k:'lose',w,s,src}); }
function draw(S,d){ const o=d==='deckG'?'outG':'outH'; if(!S[d].length){ if(!S[o].length) return null; S[d]=shuffle(S,S[o]); S[o]=[]; } S.shown++; return S[d].pop(); }

// ---------- lamps ----------
function lampWhy(S,w,a){
  const p=S.P[w], o=S.P[opp(w)], n=a.p; if(!Number.isInteger(n)||n<0||n>15) return 'That isn’t a place for a lamp'; if(n>11&&!on(S,'corners')) return 'Lamps can’t stand on the corners in this game';
  if(p.lamps.length>=RULE.lamps) return 'All your lamps are lit'; if(p.lamps.some(l=>l.p===n)) return 'Your own lamp is there already'; if(o.lamps.some(l=>l.p===n)) return 'The other player’s lamp is there';
  if(n===S.fog&&!has(p,'fog').length) return 'The fog covers this place tonight';
  if(o.lamps.some(l=>l.p===FACING[n])&&!(has(p,'face').length&&p.lamps.length>=RULE.faceFrom)) return has(p,'face').length?'Only your last lamp of the night may go straight across from the other player’s lamp':'It is straight across from the other player’s lamp';
  if(a.m!=null){ if(!on(S,'mirrors')) return 'There are no mirrors in this game'; if(!p.mirrors) return 'You have no mirror left'; const b=beam({p:n}); if(!b.includes(a.m)||a.d!=='l'&&a.d!=='r') return 'The mirror must stand in the beam'; if(beam({p:n,m:a.m,d:a.d}).length<=b.indexOf(a.m)+1) return 'The mirror would turn the beam out of the bay'; }
  return '';
}
const lampSpots = (S,w) => [...Array(16).keys()].filter(p=>!lampWhy(S,w,{p}));
const boatSpots = (S,w) => crossings(S.P[w].lamps).filter(q=>!S.P.A.boats.some(b=>b.q===q)&&!S.P.B.boats.some(b=>b.q===q));
// After the last lamp: boats go to the crossings by themselves, unless there are more crossings than boats
function launch(S){
  for(const w of [S.first,opp(S.first)]){ const p=S.P[w]; if(p.sent) continue; const l=boatSpots(S,w), n=RULE.boats-p.boats.length;
    if(l.length>n&&n>0){ S.ph='boat'; S.cur=w; return; } for(const q of l.slice(0,n)){ p.boats.push({q}); S.fx.push({k:'boat',w,q}); } p.sent=1; }
  delete S.P.A.sent; delete S.P.B.sent; S.ph='take'; S.cur=S.first; S.apart=apartWhy(S); S.key=[S.night,...['A','B'].map(w=>JSON.stringify([S.P[w].lamps,S.P[w].boats]))].join(); S.fx.push({k:'turn',w:S.cur,ph:'take'}); settle(S);
}

// ---------- using lamps and boats ----------
const open_ = p => p.lamps.filter(l=>!l.u&&l.p<12).length+p.boats.filter(b=>!b.u).length;
// n letters of the player's choice, one for each ? in s
const fill = (s,ch) => { let i=0; return [...s].map(x=>x==='?'?(ch||'')[i++]:x).join(''); }, asks = s => [...s].filter(x=>x==='?').length;
const isPick = (s,n) => typeof s==='string'&&s.length===n&&[...s].every(x=>BASIC.includes(x));
const worth = s => sum([...s].map(x=>x==='p'?2:1));
const okRow = (S,p,i) => Number.isInteger(i)&&free(S,p).includes(i);
function placeWhy(S,w,a){                                 // a lamp's place; a.p is where the lamp stands
  const p=S.P[w], l=p.lamps.find(l=>l.p===a.p&&!l.u); if(!l||a.p>11) return 'You have no lamp to use there'; const k=S.lay[a.p];
  switch(k){
    case 'trade': { const s=a.s||''; if(s.length<2||s.length%2||s.length>2*RULE.swaps||![...s].every(x=>BASIC.includes(x))) return 'Choose 1 to 3 goods to swap'; const give=[...s].filter((_,i)=>i%2===0).join(''), get=[...s].filter((_,i)=>i%2); if(get.some(x=>give.includes(x))) return 'Swap for goods you are not giving'; return covers(p,give)?'':'You don’t have those goods'; }
    case 'sell': { const s=a.s||''; if(![...s].every(x=>'wgcp'.includes(x))||!RULE.sell[worth(s)]) return 'Choose goods worth 2 or 4'; return covers(p,s)?'':'You don’t have those goods'; }
    case 'pearl': return has(p,'dive').length?a.s?'You give nothing here':'':!isPick(a.s,1)?'Choose the good you give':p[a.s]?'':`You have no ${GOODS[a.s]}`;
    case 'bell': return isPick(a.s,1)?'':'Choose wood, glass or coral';
    case 'build': { const id=p.dock[a.i||0]; if(!id) return 'Your dock is empty'; if(a.r==='x') return isPick(a.s,1)?'':'Choose wood, glass or coral'; if(!okRow(S,p,a.r)) return free(S,p).length?'Choose a street with a free space':'Your island is full'; return covers(p,costOf(p,id))?'':'You can’t pay for it'; }
    case 'ferry': return heldBoats(S)||ferryWhy(S,w,a);
    case 'shelter': return p.bag?'You already have a shelter':'';
    default: return ''; }
}
function ferryWhy(S,w,a){ const p=S.P[w]; if(!p.boats.some(b=>b.q===a.a&&!b.u)) return 'Choose one of your boats'; if(!NEXT[a.a]||!NEXT[a.a].includes(a.b)) return 'Choose a square next to the boat'; if([...S.P.A.boats,...S.P.B.boats].some(b=>b.q===a.b)) return 'There is a boat already'; return S.water[a.b]?'':'There is nothing left in that square'; }
function houseWhy(S,p,id,r){ if(r==='x') return ''; if(r==='s') return p.dock.length<dockOf(p)?'':'Your dock is full'; if(!okRow(S,p,r)) return free(S,p).length?'Choose a street with a free space':'Your island is full'; return covers(p,costOf(p,id))?'':'You can’t pay for it'; }

function build(S,w,id,r){ const p=S.P[w], c=costOf(p,id), H=HOUSES[id]; lose(S,w,c,id); const old=powers(p); p.isle[r].push(id); S.fx.push({k:'build',w,id,r,i:p.isle[r].length-1}); log(S,w,`builds the ${H.name} for ${words(c)}.`);
  if(H.pw&&H.pw.now) gain(S,w,H.pw.now,id); for(const [src,pw] of old){ if(pw.built&&pw.built[0]===id[0]) gain(S,w,pw.built[1],src); if(pw.row&&Math.min(pw.row[0],plots(S).length-1)===r) gain(S,w,pw.row[1],src); }
  if(p.isle[r].length===plots(S)[r]){ const b=street(S,p,r); S.fx.push({k:'street',w,r,n:b}); if(b) log(S,w,`fills a street: ${pl(b,'point')} at the end.`); } }
function putHouse(S,w,id,r){ const p=S.P[w]; if(r==='s'){ p.dock.push(id); S.fx.push({k:'dock',w,id}); log(S,w,`puts the ${HOUSES[id].name} on the dock.`); } else if(r==='x'){ S.outH.push(id); S.fx.push({k:'away',w,id}); log(S,w,`leaves the ${HOUSES[id].name}.`); } else build(S,w,id,r); }
function takeGoods(S,w,i,ch,src){ const s=fill(DRIFT[i],ch), p=S.P[w]; S.outG.push(i); gain(S,w,s,src); for(const [id,pw] of powers(p)) if(pw.catch&&s.includes(pw.catch[0])) gain(S,w,pw.catch[1],id); }

// Why this can't be done now, in words for the player; '' when it can
function why(S,a){
  if(S.over) return 'The game is over'; const w=S.cur, p=S.P[w];
  if(S.ph==='keeper') return a.t==='keeper'&&(a.i===0||a.i===1)?'':'Choose your keeper first';
  if(S.ph==='lamp') return a.t==='lamp'?lampWhy(S,w,a):'Put a lamp on the shore first';
  if(S.ph==='boat') return a.t!=='boat'?'Send your boats first':boatSpots(S,w).includes(a.q)?'':'Two of your beams must cross there, and no boat may be there';
  if(S.ph==='drop'){ const s=a.s||''; return a.t!=='drop'?'Your store is too full: put something back':s.length===stock(p)-storeOf(p)&&[...s].every(x=>'wgcp'.includes(x))&&covers(p,s)?'':`Put back ${pl(stock(p)-storeOf(p),'good')}`; }
  if(S.ph==='storm') return a.t!=='storm'?'The storm comes first':stormWhy(S,w,a);
  if(S.ask){ if(S.ask.k==='any') return a.t!=='pick'?'Choose your goods first':isPick(a.s,asks(DRIFT[S.ask.g]))?'':'Choose your goods';
    if(a.t!=='new') return 'Decide about the new buildings first'; if(a.r==='x') return ''; const id=S.ask.h[a.i]; return id?houseWhy(S,p,id,a.r):'Choose one of the buildings'; }
  if(a.t==='end') return ''; if(a.t==='place') return placeWhy(S,w,a);
  if(a.t==='ferry') return !has(p,'ferry').length?'You have no boat power':ferryLeft(p)<1?'You have moved a boat tonight':heldBoats(S)||ferryWhy(S,w,a);
  if(a.t==='take'){ if(!p.boats.some(b=>b.q===a.q&&!b.u)) return 'You have no boat there'; const x=S.water[a.q]; if(x.g!=null) return a.r==null&&isPick(a.s||'',asks(DRIFT[x.g]))?'':'Choose your goods'; return houseWhy(S,p,x.h,a.r); }
  return 'That isn’t a move';
}
function apply(S0,a,quiet){
  const no=why(S0,a); if(no) throw new Error(no); const S=copy(S0,quiet), w=S.cur, p=S.P[w]; S.v++; S.by=w;
  switch(a.t){
    case 'keeper': { p.keeper=p.deal[a.i]; const K=KEEPERS.find(k=>k.id===p.keeper); S.fx.push({k:'keeper',w,id:p.keeper}); log(S,w,`plays as ${K.name}, the ${K.job}.`); for(const x of K.start) p[x]++; if(w===S.first) dusk(S); else { S.cur=S.first; S.fx.push({k:'turn',w:S.cur,ph:S.ph}); } break; }
    case 'lamp': { const l={p:a.p}; if(a.m!=null){ l.m=a.m; l.d=a.d; p.mirrors--; } p.lamps.push(l); S.fx.push({k:'lamp',w,...l}); log(S,w,`lights a lamp ${a.p>11?'on a corner':'at the '+PLACES[S.lay[a.p]].name}${a.m!=null?', with a mirror':''}.`);
      nextLamp(S); break; }
    case 'boat': p.boats.push({q:a.q}); S.fx.push({k:'boat',w,q:a.q}); launch(S); break;
    case 'pick': { const g=S.ask.g, src=S.ask.src; S.ask=null; takeGoods(S,w,g,a.s,src); break; }
    case 'new': { const l=S.ask.h, i=a.r==='x'?-1:a.i; S.ask=null; l.forEach((id,j)=>{ if(j!==i) S.deckH.unshift(id); }); if(i>=0) putHouse(S,w,l[i],a.r); else { S.fx.push({k:'none',w}); log(S,w,'takes none of the buildings.'); } break; }
    case 'place': usePlace(S,w,a); break;
    case 'ferry': ferry(S,w,a); p.ferried++; break;
    case 'take': { const b=p.boats.find(b=>b.q===a.q), x=S.water[a.q]; b.u=1; b.was=x.g!=null?'g':'h'; S.water[a.q]=null; S.fx.push({k:'take',w,q:a.q,x}); const m=S.moon[S.night-1]; if(m&&m.q===a.q) gain(S,w,m.g,'moon');
      if(x.g!=null) takeGoods(S,w,x.g,a.s,a.q); else putHouse(S,w,x.h,a.r); break; }
    case 'end': p.lamps.forEach(l=>{ l.u=1; }); p.boats.forEach(b=>{ if(!b.u){ b.u=1; b.off=1; } }); settle(S); break;
    case 'drop': lose(S,w,a.s,'drop'); log(S,w,`puts back ${words(a.s)}.`); pass(S); break;
    case 'storm': payStorm(S,w,a); nextStorm(S,w); break;
  }
  if(S.early){ for(const g of S.goals) if(!g.by.includes(w)){ const [x,y]=GOALS[g.k].now(S.P[w],S); if(x>=y){ const n=RULE.goal[1], more=g.by.length?0:RULE.goal[0]-n; g.by.push(w); S.P[w].goal+=n; S.fx.push({k:'goal',w,g:g.k,n,more}); log(S,w,`reaches the goal “${GOALS[g.k].name}”: ${pl(n,'point')}${more?`, or ${n+more} if the other player doesn’t reach it tonight`:''}.`); } } return S; }
  if(!S.over) for(const g of S.goals) for(const v of [w,opp(w)]) if(!g.by.includes(v)){ const [x,y]=GOALS[g.k].now(S.P[v],S); if(x>=y){ const n=RULE.goal[g.by.length]; g.by.push(v); S.P[v].goal+=n; S.fx.push({k:'goal',w:v,g:g.k,n}); log(S,v,`reaches the goal “${GOALS[g.k].name}”: ${pl(n,'point')}.`); } }
  return S;
}
function nextLamp(S){ const A=S.P.A.lamps.length, B=S.P.B.lamps.length, o=opp(S.cur), can=w=>S.P[w].lamps.length<RULE.lamps&&lampSpots(S,w).length>0;
  if(A+B>=2*RULE.lamps||!can(o)&&!can(S.cur)){ launch(S); return; } if(can(o)) S.cur=o; S.fx.push({k:'turn',w:S.cur,ph:'lamp'}); }
function usePlace(S,w,a){ const p=S.P[w], l=p.lamps.find(l=>l.p===a.p&&!l.u), k=S.lay[a.p]; l.u=1; S.fx.push({k:'place',w,p:a.p,n:k});
  switch(k){
    case 'wood': gain(S,w,'w',a.p+'@'); break; case 'glass': gain(S,w,'g',a.p+'@'); break; case 'coral': gain(S,w,'c',a.p+'@'); break;
    case 'drift': { const g=draw(S,'deckG'); if(g==null) break; S.fx.push({k:'flip',w,g}); if(asks(DRIFT[g])) S.ask={k:'any',g,src:a.p+'@'}; else takeGoods(S,w,g,'',a.p+'@'); break; }
    case 'trade': { const give=[...a.s].filter((_,i)=>i%2===0).join(''), get=[...a.s].filter((_,i)=>i%2).join(''); lose(S,w,give,a.p+'@'); log(S,w,`swaps ${words(give)} for ${words(get)}.`); for(const x of get) p[x]++; S.fx.push({k:'gain',w,s:get,src:a.p+'@'}); break; }
    case 'sell': lose(S,w,a.s,a.p+'@'); log(S,w,`sells ${words(a.s)}.`); gain(S,w,'s'.repeat(RULE.sell[worth(a.s)]),a.p+'@'); break;
    case 'pearl': if(a.s){ lose(S,w,a.s,a.p+'@'); log(S,w,`gives ${words(a.s)} to the diver.`); } gain(S,w,'p',a.p+'@'); break;
    case 'bell': gain(S,w,a.s,a.p+'@'); S.bell=w; S.fx.push({k:'bell',w}); break;
    case 'shelter': p.bag=1; S.fx.push({k:'bag',w}); log(S,w,'takes a shelter.'); break;
    case 'build': { const id=p.dock.splice(a.i||0,1)[0]; if(a.r==='x'){ S.outH.push(id); S.fx.push({k:'away',w,id}); log(S,w,`throws away the ${HOUSES[id].name}.`); gain(S,w,a.s,a.p+'@'); } else build(S,w,id,a.r); break; }
    case 'ferry': ferry(S,w,a); break;
    case 'look': { const h=[]; for(let i=0;i<RULE.look;i++){ const id=draw(S,'deckH'); if(id) h.push(id); } if(h.length){ S.ask={k:'new',h}; S.fx.push({k:'look',w,h}); } break; } }
  for(const [id,pw] of powers(p)) if(pw.more&&pw.more[0]===k) gain(S,w,pw.more[1],id);
}
function ferry(S,w,a){ S.P[w].boats.find(b=>b.q===a.a).q=a.b; S.fx.push({k:'ferry',w,a:a.a,b:a.b}); log(S,w,'moves a boat one square.'); }
// A turn ends when the player says so (so the last thing done can still be taken back before new cards are turned over); a store that is too full comes first.
// Somebody who has nothing to use when their turn comes is passed over.
function settle(S){ if(S.over||S.ask||S.ph!=='take') return; const p=S.P[S.cur]; if(open_(p)) return; if(stock(p)>storeOf(p)){ S.ph='drop'; S.fx.push({k:'full',w:S.cur}); return; } pass(S); }
function pass(S){ S.ph='take'; const w=S.cur; if(S.early){ S.done=1; S.cur=S.first; S.fx.push({k:'done',w}); return; } if(w===S.first){ S.cur=opp(w); S.fx.push({k:'turn',w:S.cur,ph:'take'}); settle(S); } else dawn(S); }

// ---------- both at once ----------
// Both players use their lamps and boats at the same time. The order of the moves still counts as: first the whole turn of the player who goes first tonight, then the other's.
// So the second player's moves are worked out ahead, on a state of their own (early), and take their place in the order when the first player has finished.
// That gives the same result, because by then every place and square belongs to one of the two. Where it might not, the night is played in turns (apart):
//   boats   both can move a boat, so both might want the same square
//   pile    the second player turns over cards from a pile that has too few: the used cards are shuffled first, and the first player may still add to them
const mover = (S,w) => { const p=S.P[w]; return p.boats.length>0&&(has(p,'ferry').length>0||p.lamps.some(l=>l.p<12&&S.lay[l.p]==='ferry')); };
function apartWhy(S){ const w=opp(S.first), at=k=>S.P[w].lamps.some(l=>l.p<12&&S.lay[l.p]===k); return mover(S,'A')&&mover(S,'B')?'boats':at('drift')&&!S.deckG.length||at('look')&&S.deckH.length<RULE.look?'pile':''; }
const heldBoats = S => S.early===1&&mover(S,opp(S.cur))?'The other player can move a boat too. Wait until they have finished':'';
// May the second player start already? And their state, with everything the first player has done so far
const both = S => !S.over&&!S.early&&(S.ph==='take'||S.ph==='drop')&&S.cur===S.first&&S.apart==='';
function early(S0){ const S=copy(S0); S.early=1; S.done=0; S.cur=opp(S.first); S.ph='take'; S.ask=null; settle(S); S.fx=[]; return S; }
// The same with the moves made ahead so far. n: how many of them still fit (all of them, unless something odd arrived). A boat moved before the other player won a boat power stays moved (early 2: these are choices already made)
function ahead(S,list){ let X=early(S), n=0; X.early=2; for(const a of list){ if(X.done||why(X,a)) break; X=apply(X,a); n++; } X.early=1; return {X,n}; }
// Why the first player can't do this although the order of the moves would allow it: a boat the second player has moved ahead is in the way
const crossed = (S,X,a) => X&&(a.t==='ferry'||a.t==='place'&&S.lay[a.p]==='ferry')?why(fuse(S,X),a):'';
// The table as the first player (or somebody watching) sees it: their own turn, with what the second player has done ahead
const fuse = (S,X) => ({...X,early:0,done:X.done,cur:S.cur,ph:S.ph,ask:S.ask,goals:S.goals,soon:X.goals,deckG:S.deckG,deckH:S.deckH,outG:S.outG,outH:S.outH,rnd:S.rnd,bell:S.bell||X.bell,v:S.v,by:S.by,shown:S.shown,fx:S.fx});

// ---------- the end of a night ----------
function dawn(S){
  const came=[]; for(const w of ['A','B']) for(const b of S.P[w].boats){ const x=S.water[b.q]; if(x){ if(x.g!=null) S.outG.push(x.g); else S.outH.push(x.h); b.was=x.g!=null?'g':'h'; } S.water[b.q]=null; came.push(b); }
  came.sort((a,b)=>a.q-b.q); for(const b of came){ const g=b.was==='h', c=draw(S,g?'deckG':'deckH'); S.water[b.q]=c==null?{g:0}:g?{g:c}:{h:c}; }
  S.fx.push({k:'dawn',q:came.map(b=>b.q)}); const n=stormAt(S,S.night); if(n>=0){ S.ph='storm'; S.fx.push({k:'storm',id:S.storms[n]}); log(S,null,`A storm: pay ${stormWords(S.storms[n])}.`); S.cur=S.first; if(spared(S,S.cur)) nextStorm(S,S.cur); } else morrow(S);
}
const stormAt = (S,n) => n>0&&n%3===0&&n/3<=S.storms.length?n/3-1:-1;                 // which storm comes at the end of night n, or -1
const stormWords = id => { const s=STORMS[id][1]; return `${pl(s.n,'good')}${s.same?' of the same kind':s.mix?', all different':''}, or ${pl(s.pts,'point')}`; };
function stormAsk(S,w){ const s=STORMS[S.storms[stormAt(S,S.night)]][1], k=saves(S.P[w]); return {n:Math.max(0,s.n-k),pts:Math.max(0,s.pts-k),same:s.same&&s.n-k>1,mix:s.mix&&s.n-k>1}; }
const spared = (S,w) => { const s=stormAsk(S,w); if(s.n&&s.pts) return false; S.fx.push({k:'spared',w}); log(S,w,'has nothing to pay.'); return true; };
function stormWhy(S,w,a){ const p=S.P[w], q=stormAsk(S,w), s=a.s||''; if(s==='s') return ''; if(s==='b') return p.bag?'':'You have no shelter'; if(s.length!==q.n||![...s].every(x=>'wgcp'.includes(x))) return `Pay ${pl(q.n,'good')}`; const b=[...s].filter(x=>x!=='p'), u=new Set(b).size; if(q.same&&u>1) return 'They must all be of the same kind'; if(q.mix&&u<b.length) return 'They must all be different'; return covers(p,s)?'':'You don’t have those goods'; }
function payStorm(S,w,a){ const p=S.P[w]; if(a.s==='b'){ p.bag=0; S.fx.push({k:'sheltered',w}); log(S,w,'uses the shelter.'); return; } if(a.s==='s'){ const n=Math.min(p.s,stormAsk(S,w).pts); lose(S,w,'s'.repeat(n),'storm'); log(S,w,n?`loses ${pl(n,'point')} in the storm.`:'has no points to lose in the storm.'); return; } lose(S,w,a.s,'storm'); log(S,w,`pays ${words(a.s)} in the storm.`); }
function nextStorm(S,w){ if(w===S.first){ S.cur=opp(w); if(spared(S,S.cur)) morrow(S); else S.fx.push({k:'turn',w:S.cur,ph:'storm'}); } else morrow(S); }
function morrow(S){ if(S.night>=nights(S)||['A','B'].some(w=>!free(S,S.P[w]).length)){ finish(S); return; } S.first=S.bell||opp(S.first); dusk(S); }

// ---------- points ----------
// A full street: all of one kind, or all different
function street(S,p,r){ const l=p.isle[r]; if(l.length<plots(S)[r]) return 0; const n=new Set(l.map(x=>x[0])).size; return n===1?RULE.same[r]:n===l.length?RULE.mixed[r]:0; }
function power(S,w,id,pw){ const p=S.P[w], o=S.P[opp(w)], K=kinds(p); let n=0; if(pw.per) n+=K[pw.per[0]]*pw.per[1]; if(pw.full) n+=pw.full*count(p.isle,(r)=>r.length>=plots(S)[p.isle.indexOf(r)]); if(pw.plain) n+=Math.floor(pw.plain*count(built(p),h=>!HOUSES[h].pw));
  if(pw.all&&Object.values(K).every(x=>x)) n+=pw.all; if(pw.most&&K[pw.most[0]]>kinds(o)[pw.most[0]]) n+=pw.most[1]; if(pw.left) n+=pw.left[1]*(pw.left[0]==='*'?Math.floor(stock(p)/3):p[pw.left[0]]); if(pw.pair) n+=pw.pair[2]*Math.min(K[pw.pair[0]],K[pw.pair[1]]); return n; }
function score(S,w){ const p=S.P[w], pts=p.s, houses=sum(built(p).map(h=>HOUSES[h].pts)), streets=p.isle.map((_,r)=>street(S,p,r)), pw=powers(p).map(([id,x])=>[id,power(S,w,id,x)]).filter(x=>x[1]), mirrors=p.mirrors*RULE.mirrorLeft; return {pts,houses,streets,powers:pw,goals:p.goal,mirrors,n:built(p).length,left:stock(p),sum:pts+houses+sum(streets)+sum(pw.map(x=>x[1]))+p.goal+mirrors}; }
function finish(S){ const A=score(S,'A'), B=score(S,'B'); let win=A.sum>B.sum?'A':B.sum>A.sum?'B':null, tie=''; if(!win&&A.left!==B.left){ win=A.left>B.left?'A':'B'; tie='left'; } S.over={win,tie,A,B}; S.ph='over'; S.fx.push({k:'over',win}); log(S,win,win?tie?`wins. You both have ${A.sum} points, and the winner has more goods left.`:`wins, ${S.over[win].sum} to ${S.over[opp(win)].sum}.`:`It’s a draw, ${A.sum} each.`); }

// ---------- every move there is ----------
const bags = (p,n,ls) => { const out=[], go=(i,s,t)=>{ if(s.length===n){ out.push(s); return; } if(i>=ls.length) return; const g=ls[i]; let u=s; for(let k=0;k<=Math.min(p[g],n-s.length);k++){ go(i+1,u,t); u+=g; } }; go(0,'',0); return [...new Set(out)]; };
const picks = n => n===0?['']:n===1?BASIC.slice():BASIC.flatMap((a,i)=>BASIC.slice(i).map(b=>a+b));
const SWAPS = (()=>{ const one=['wg','wc','gw','gc','cw','cg'], out=[]; const go=(i,s)=>{ if(s) out.push(s); if(s.length>=6) return; for(let j=i;j<6;j++) go(j,s+one[j]); }; go(0,''); return out.filter(s=>{ const a=new Set([...s].filter((_,i)=>i%2===0)), b=new Set([...s].filter((_,i)=>i%2)); return ![...a].some(x=>b.has(x)); }); })();
function legal(S){
  if(S.over) return []; const w=S.cur, p=S.P[w], out=[], ok=a=>{ if(!why(S,a)) out.push(a); }, houses=(f,id)=>{ for(const r of free(S,p)) ok(f(r)); ok(f('s')); ok(f('x')); };
  if(S.ph==='keeper') return [{t:'keeper',i:0},{t:'keeper',i:1}];
  if(S.ph==='lamp'){ for(const n of lampSpots(S,w)){ out.push({t:'lamp',p:n}); if(p.mirrors) for(const m of beam({p:n})) for(const d of ['l','r']) ok({t:'lamp',p:n,m,d}); } return out; }
  if(S.ph==='boat') return boatSpots(S,w).map(q=>({t:'boat',q}));
  if(S.ph==='drop') return bags(p,stock(p)-storeOf(p),['w','g','c','p']).map(s=>({t:'drop',s}));
  if(S.ph==='storm'){ out.push({t:'storm',s:'s'}); ok({t:'storm',s:'b'}); for(const s of bags(p,stormAsk(S,w).n,['w','g','c','p'])) ok({t:'storm',s}); return out; }
  if(S.ask){ if(S.ask.k==='any') return picks(asks(DRIFT[S.ask.g])).map(s=>({t:'pick',s})); S.ask.h.forEach((id,i)=>{ for(const r of [...free(S,p),'s']) ok({t:'new',i,r}); }); out.push({t:'new',i:0,r:'x'}); return out; }
  for(const l of p.lamps){ if(l.u||l.p>11) continue; const a={t:'place',p:l.p}; switch(S.lay[l.p]){
    case 'trade': SWAPS.forEach(s=>ok({...a,s})); break; case 'sell': for(const n of [1,2,3,4]) for(const s of bags(p,n,['w','g','c','p'])) ok({...a,s}); break;
    case 'pearl': if(has(p,'dive').length){ ok(a); break; } // falls through
    case 'bell': BASIC.forEach(s=>ok({...a,s})); break; case 'build': p.dock.forEach((_,i)=>{ for(const r of free(S,p)) ok({...a,i,r}); BASIC.forEach(s=>ok({...a,i,r:'x',s})); }); break;
    case 'ferry': for(const b of p.boats) if(!b.u) for(const q of NEXT[b.q]) ok({...a,a:b.q,b:q}); break; default: ok(a); } }
  if(ferryLeft(p)>0) for(const b of p.boats) if(!b.u) for(const q of NEXT[b.q]) ok({t:'ferry',a:b.q,b:q});
  for(const b of p.boats){ if(b.u) continue; const x=S.water[b.q]; if(x.g!=null){ for(const s of picks(asks(DRIFT[x.g]))) ok({t:'take',q:b.q,s}); } else houses(r=>({t:'take',q:b.q,r}),x.h); }
  out.push({t:'end'}); return out;
}
return {both,early,ahead,crossed,fuse,mover,RULE,OPT,OPTMAX,GOODS,BASIC,KINDS,KIND,START,FACING,NEXT,PLACES,SHORE,DRIFT,HOUSES,HIDS,KEEPERS,STORMS,GOALS,opp,clone,beam,crossings,newGame,copy,apply,why,legal,lampWhy,lampSpots,boatSpots,
  plots,nights,on,stock,storeOf,dockOf,costOf,covers,free,canBuild,powers,has,ferryLeft,kinds,built,tally,worth,asks,fill,picks,open:open_,stormAt,stormAsk,stormWords,street,power,score,seedOf,pl,words};
})();
