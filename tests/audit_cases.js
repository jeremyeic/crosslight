// Special cases built by hand. OK: the engine does what DESIGN.md says. DIFFERS: it doesn't. OPEN: DESIGN.md doesn't say; what the engine does is printed.
// tests/run.sh audit_cases.js "" proto.js
let ok_ = 0, bad_ = 0;
const is = (what, got, want) => { if(JSON.stringify(got)===JSON.stringify(want)) ok_++; else { bad_++; print('DIFFERS  '+what+'\n         engine '+JSON.stringify(got)+'   DESIGN.md '+JSON.stringify(want)); } };
const open = (what, got) => print('OPEN     '+what+': '+(typeof got==='string'?got:JSON.stringify(got)));
// a table: options, night, phase; then what each player has
function table(o){ const S = E.newGame({gid:o.gid||'case', x:(o.x||0)&~16}); S.x = o.x||0; S.night = o.night||1; S.ph = o.ph||'take'; S.first = o.first||'A'; S.cur = o.cur||S.first; S.fog = o.fog===undefined?11:o.fog; S.log = [];
  for(const w of 'AB'){ const p = S.P[w]; for(const g of 'wgcps') p[g] = 0; Object.assign(p, o[w]||{}); if(S.x&1) p.isle = p.isle.slice(0,2); } if(o.water) for(const q of Object.keys(o.water)) S.water[q] = o.water[q]; return S; }
const lamp = name => ({p:E.SHORE.indexOf(name)}), at = name => ({t:'place', p:E.SHORE.indexOf(name)}), have = p => ['w','g','c','p','s'].map(k=>p[k]).join(' ');
const go = (S, ...l) => l.reduce((s,a)=>E.apply(s,a), S);
const isle = (...r) => [0,1,2].map(i=>r[i]?r[i].split(' '):[]);
let S, T;

// --- boats and ferry
S = table({A:{lamps:[lamp('ferry')], boats:[{q:0}]}, water:{0:{g:0},1:{h:'h1'}}});
T = go(S, {...at('ferry'),a:0,b:1}, {t:'take',q:1,r:'x'}, {t:'end'});
is('the square a boat was moved away from keeps what it has', T.water[0], {g:0});
S = table({A:{lamps:[lamp('wood')], boats:[{q:0}]}, B:{lamps:[lamp('ferry')], boats:[{q:3}]}, water:{0:{g:0},3:{h:'h1'}}});
T = go(S, {t:'end'});
open('A ends the turn with an unused boat on square 0. It still has its goods while B plays, B may move a boat there', E.why(T,{...at('ferry'),a:3,b:0})||'yes');
is('...and at dawn it is emptied all the same', go(T,{t:'end'}).fx.find(f=>f.k==='dawn').q, [0,3]);
S = table({x:E.OPT.far, A:{lamps:[lamp('ferry')], boats:[{q:0}], isle:isle('b3 tb')}, water:{1:{h:'h1'},2:{g:0}}});
T = go(S, {t:'ferry',a:0,b:1}); open('two buildings that each move a boat "once a night": a second move', E.why(T,{t:'ferry',a:1,b:2})||'yes'); is('the Ferry (the place) after the building', E.why(T,{...at('ferry'),a:1,b:2}), '');

// --- goods cards left on the water, and the moon
S = table({x:E.OPT.moon, A:{boats:[{q:0}]}, water:{0:{g:0}}}); S.moon = [{q:0,g:'p'}];
is('a boat leaves the goods in its square', E.why(S,{t:'take',q:0,r:'x'})===''?'allowed':'refused', 'refused'); if(!E.why(S,{t:'take',q:0,r:'x'})) print('         and the moon pays for it: '+JSON.stringify(E.apply(S,{t:'take',q:0,r:'x'}).fx));
S.water[0] = {h:'h1'}; T = go(S,{t:'take',q:0,r:'x'}); open('moon on a building, the player leaves the building: gets', T.fx.filter(f=>f.k==='gain').map(f=>f.s).join()||'nothing');
S = table({x:E.OPT.moon, A:{boats:[{q:0}], isle:isle('b6 b2')}, water:{0:{g:0}}}); S.moon = [{q:0,g:'c'}]; T = go(S,{t:'take',q:0,s:''}); open('Fishing Boat (catch coral), wood in the square, the moon gives coral: goods now (w g c p points)', have(T.P.A));

// --- powers
S = table({A:{lamps:[lamp('drift')], isle:isle('b2')}}); S.deckG.push(4); T = go(S,at('drift')); is('Fishing Boat "when a boat brings coral", 2 coral from the Driftwood Bank', T.P.A.c, 2);
S = table({A:{boats:[{q:0}], isle:isle('b2')}, water:{0:{g:4}}}); open('Fishing Boat and a boat that brings 2 coral: coral now', go(S,{t:'take',q:0,s:''}).P.A.c);
S = table({x:E.OPT.keepers, A:{lamps:[lamp('pearl')], w:2, g:2, c:2, keeper:'0'}}); open('Ada gives 1 coral to the diver with 2 2 2: she gets a pearl and, without being asked (w g c p points)', have(go(S,{...at('pearl'),s:'c'}).P.A));
S = table({x:E.OPT.far, A:{boats:[{q:1}], w:2, g:1, isle:isle('')}, water:{1:{h:'hb'}}}); open('Tree House (street of 3: 1 point) built in the street of 3 itself: points', go(S,{t:'take',q:1,r:0}).P.A.s);
S = table({x:E.OPT.far|1, A:{boats:[{q:1}], w:2, g:1, isle:isle('','wa')}, water:{1:{h:'h1'}}}); S.P.A.isle = isle('','wa').slice(0,2); S.P.B.isle = isle().slice(0,2); open('short game, Bakery (street of 5: glass), building in the street of 4: glass left', go(S,{t:'take',q:1,r:1}).P.A.g);
S = table({x:E.OPT.far, A:{lamps:[lamp('trade')], w:1, g:1, isle:isle('hc')}}); is('a swap that changes nothing (wood for glass and glass for wood) with the Harbour Master’s House', E.why(S,{...at('trade'),s:'wggw'})===''?'allowed, points '+go(S,{...at('trade'),s:'wggw'}).P.A.s:'refused', 'refused');
S = table({A:{lamps:[lamp('trade')], w:1, isle:isle('')}}); open('Trading Post without swapping anything', E.why(S,at('trade'))||'allowed');
S = table({A:{boats:[{q:1}], lamps:[lamp('build')], c:4, w:3, g:1, dock:['b2'], isle:isle('')}, water:{1:{h:'g3'}}}); T = go(S,{t:'take',q:1,r:0}); is('a power bought in this turn works at once in the same turn: Orchard, then nothing from itself', have(T.P.A), '2 1 2 0 0');

// --- the full island
const full = isle('h1 b1 w1','g1 h3 b8 w8','g8 h9 t0 t6'), near = {isle:full.map(r=>r.slice()), w:9, g:9, c:9, p:3};
S = table({A:{...near, boats:[{q:1},{q:3}]}, water:{1:{h:'h8'},3:{h:'b0'}}}); T = go(S,{t:'take',q:1,r:2}); is('island full: another building can only be docked or left', E.legal(T).filter(a=>a.t==='take').map(a=>a.r), ['s','x']); open('...and why() says when they try to build it', E.why(T,{t:'take',q:3,r:2}));
S.P.B.lamps = [lamp('wood')]; S.P.A.w = 3; S.P.A.g = S.P.A.c = 1; T = go(S,{t:'take',q:1,r:2},{t:'end'}); is('the other player still has the rest of the night', [T.cur,T.ph], ['B','take']);
S = table({night:3, A:{...near, w:12, g:2, c:2, s:5, boats:[{q:1}]}, B:{lamps:[lamp('wood')], s:5}, water:{1:{h:'h8'}}}); T = go(S,{t:'take',q:1,r:2}); T = go(T,{t:'end'}); if(T.ph==='drop') T = go(T,E.legal(T)[0]); T = go(T,{t:'end'}); is('island full in night 3: its storm still comes', T.ph, 'storm'); T = go(T,{t:'storm',s:'s'},{t:'storm',s:'s'}); is('...and then it is over', T.ph, 'over');

// --- the store
S = table({A:{w:10, lamps:[lamp('wood'),lamp('sell')]}}); T = go(S,at('wood')); is('11 goods in the middle of a turn is fine', T.ph, 'take'); is('...they may be sold first', go(T,{...at('sell'),s:'ww'},{t:'end'}).ph!=='drop', true); is('...or must be put back at the end', go(T,{t:'end'}).ph, 'drop');
S = table({A:{w:12, s:1}, night:2}); S.ph = 'take'; S.cur = 'B'; S.first = 'B'; S.P.B.lamps = [lamp('wood')]; T = go(S,{t:'end'}); is('somebody passed over with too much in the store still puts goods back', [T.ph,T.cur], ['drop','A']);

// --- storms
const storm = (id,o) => { const S = table({night:3, ph:'storm', x:E.OPT.keepers, ...o}); S.storms[0] = id; return S; }, pays = (S,s) => E.why(S,{t:'storm',s})===''?'pays':'refused: '+E.why(S,{t:'storm',s});
is('storm "3 all different", paid with wood and 2 pearls (a pearl counts as any one good)', pays(storm('h',{A:{w:1,p:2}}),'wpp'), 'pays');
is('storm "2 of one kind", paid with wood and a pearl', pays(storm('e',{A:{w:1,p:1}}),'wp'), 'pays');
is('storm "3 all different", paid with wood, glass and a pearl', pays(storm('h',{A:{w:1,g:1,p:1}}),'wgp'), 'pays');
S = storm('i',{A:{w:9,s:0}}); T = go(S,{t:'storm',s:'s'}); open('0 points and 9 wood, the storm asks 2 goods or 4 points, the player says "points": pays', JSON.stringify(T.fx)+' log: '+T.log.filter(l=>l.w).map(l=>l.t).join(' '));
S = storm('b',{A:{w:0,s:3,isle:isle('h5')}, B:{s:5}}); S.ph = 'take'; S.cur = 'B'; S.P.B.lamps = [lamp('wood')]; T = go(S,{t:'end'}); open('Stone House (storms ask 1 less) and a storm of 1 good or 2 points', T.fx.filter(f=>'spared'===f.k).length?'nothing to pay':'pays');
open('storm "3 of one kind" for the Stone House: 2, and still of one kind?', E.stormAsk(storm('l',{A:{isle:isle('h5')}}),'A').same);

// --- turns, bell, end
S = table({A:{lamps:[lamp('bell')]}, B:{}}); S.P.A.lamps = [lamp('bell')]; T = go(S,{...at('bell'),s:'w'},{t:'end'}); is('the bell rung by the one who was first anyway: first again', [T.night,T.first], [2,'A']);
T.P.A.lamps = []; T.P.B.lamps = [lamp('wood')]; T.ph = 'take'; T.cur = 'A'; T.P.A.boats = [{q:0}]; T = go(T,{t:'end'},{t:'end'}); open('...and the night after that the other one is first (the turns go on from whoever was first, not by odd and even nights)', T.first);
S = table({x:4, night:12, A:{lamps:[lamp('wood')], s:10, mirrors:3}, B:{s:10, mirrors:3, w:1}}); S.storms[3] = 'j'; T = go(S,{t:'end'}); T = go(T,{t:'storm',s:'s'},{t:'storm',s:'s'}); is('the same number of points: more goods left wins', [T.over.win,T.over.A.sum,T.over.B.sum], ['B',9,9]); open('...the log says', T.log[T.log.length-1].w+' '+T.log[T.log.length-1].t);

// --- lamps and mirrors
S = table({x:4, ph:'lamp', fog:5, A:{mirrors:3}}); is('a mirror on the first square of the beam', E.why(S,{t:'lamp',p:0,m:0,d:'l'}), ''); open('a mirror that sends the beam straight out of the bay', E.why(S,{t:'lamp',p:0,m:0,d:'r'})||'allowed'); is('a mirror on the last square', E.why(S,{t:'lamp',p:0,m:6,d:'l'}), ''); open('its beam', E.beam({p:0,m:6,d:'l'}));
S = table({x:12, ph:'lamp', fog:5, A:{mirrors:3}}); open('a corner lamp with a mirror in the middle: its beam', E.beam({p:12,m:4,d:'l'})); open('a corner lamp with a mirror on its first or last square (either way it would leave the bay)', [0,8].map(m=>E.why(S,{t:'lamp',p:12,m,d:'l'})||'allowed').join(' / '));
S = table({x:0, ph:'lamp', fog:5}); open('a mirror in a game without mirrors: why() says', E.why(S,{t:'lamp',p:0,m:0,d:'l'}));

// --- the log
S = table({night:1, A:{lamps:[lamp('wood')], isle:isle('g4')}, B:{}}); T = go(S,{t:'end'}); open('order of the log at the start of a night with the Kitchen Garden', T.log.map(l=>l.t));
S = table({A:{boats:[{q:1}], lamps:[lamp('build')], dock:['b0']}, water:{1:{h:'h1'}}}); T = go(S,{t:'take',q:1,r:'x'}); open('the log after leaving a building', T.log.map(l=>l.t)); T = go(S,{...at('build'),i:0,r:'x',s:'w'}); open('the log after throwing a building away at the Boatyard', T.log.map(l=>l.t));

// --- the move code (src/proto.js)
if(typeof P!=='undefined'){ for(const n of [7,8,10]){ S = table({A:{w:10+n}}); S.ph = 'drop'; const a = {t:'drop', s:'w'.repeat(n)}; let r = 'fits'; try{ E.apply(S,P.decode(P.encode(a))); }catch(e){ r = String(e.message); } is('put back '+n+' goods at once, sent as '+P.encode(a), r, 'fits'); } }
// every allowed move of some games, sent as a code and read again, must give the same table
if(typeof P!=='undefined'){ let rnd = 4711, moves = 0; const R = n => { rnd = (Math.imul(rnd,1103515245)+12345)|0; return ((rnd>>>8)%n); }, broken = {};
  for(let g=0;g<40;g++){ let S = E.newGame({gid:'code'+g, x:g%2?255:R(256)}); while(!S.over){ const l = E.legal(S), sample = l.length>12?[...Array(12)].map(()=>l[R(l.length)]):l;
    for(const a of sample){ moves++; let r = ''; try{ const T = E.apply(S,a,true), U = E.apply(S,P.decode(P.encode(a)),true); T.log = U.log = null; if(JSON.stringify(T)!==JSON.stringify(U)) r = 'another table'; }catch(e){ r = String(e.message).replace(/ [a-z0-9]+$/,''); } if(r){ const k = a.t+': '+r; (broken[k] = broken[k]||[0,a])[0]++; } }
    const m = l.filter(a=>a.t!=='end'||R(9)===0); S = E.apply(S,(m.length?m:l)[R((m.length?m:l).length)],true); } }
  is(moves+' allowed moves of 40 games sent as codes', broken, {}); }
print(ok_+' OK, '+bad_+' DIFFER');
