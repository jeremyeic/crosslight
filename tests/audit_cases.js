// Special cases built by hand. OK: the engine does what DESIGN.md says. DIFFERS: it doesn't. OPEN: only shown, for reading.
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
is('an unused boat still stands there: the other player can\'t move a boat to its square', E.why(T,{...at('ferry'),a:3,b:0})!=='', true);
is('...and at dawn it is emptied all the same', go(T,{t:'end'}).fx.find(f=>f.k==='dawn').q, [0,3]);
S = table({x:E.OPT.far, A:{lamps:[lamp('ferry')], boats:[{q:0}], isle:isle('b3 tb')}, water:{1:{h:'h1'},2:{g:0}}});
T = go(S, {t:'ferry',a:0,b:1}); is('two powers that move a boat: one boat twice', E.why(T,{t:'ferry',a:1,b:2}), ''); T = go(T,{t:'ferry',a:1,b:2}); is('...but not a third time', E.why(T,{t:'ferry',a:2,b:1})!=='', true); is('...the Ferry (the place) still works after both', E.why(T,{...at('ferry'),a:2,b:1}), '');
S = table({x:E.OPT.far|16, A:{keeper:'3', boats:[{q:0},{q:6}], isle:isle('b3')}, water:{0:{g:0},1:{h:'h1'},6:{g:0},7:{h:'h2'}}}); T = go(S,{t:'ferry',a:0,b:1}); is('two powers: two different boats', E.why(T,{t:'ferry',a:6,b:7}), ''); is('...and a boat that has taken can\'t be moved', E.why(go(T,{t:'take',q:1,r:'x'}),{t:'ferry',a:1,b:0})!=='', true);

// --- goods cards left on the water, and the moon
S = table({x:E.OPT.moon, A:{boats:[{q:0}]}, water:{0:{g:0}}}); S.moon = [{q:0,g:'p'}];
is('a boat can\'t leave goods: it is simply not used', E.why(S,{t:'take',q:0,r:'x'})!=='', true); is('...nor with the letters added', [E.why(S,{t:'take',q:0,r:'x',s:''})!==''], [true]);
S.water[0] = {h:'h1'}; T = go(S,{t:'take',q:0,r:'x'}); is('moon on a building that is left: the gift comes all the same', T.fx.filter(f=>f.k==='gain').map(f=>f.s).join(), 'p');
T = go(S,{t:'end'}); is('moon on a boat that isn\'t used: no gift', T.P.A.p, 0);
S = table({x:E.OPT.moon, A:{boats:[{q:0}], isle:isle('b6 b2')}, water:{0:{g:0}}}); S.moon = [{q:0,g:'c'}]; T = go(S,{t:'take',q:0,s:''}); is('the moon\'s coral doesn\'t count for the Fishing Boat', have(T.P.A), '2 0 1 0 0');

// --- powers
S = table({A:{lamps:[lamp('drift')], isle:isle('b2')}}); S.deckG.push(4); T = go(S,at('drift')); is('Fishing Boat: a card with 2 coral from the Driftwood Bank gives 1 more', T.P.A.c, 3);
S = table({A:{boats:[{q:0}], isle:isle('b2')}, water:{0:{g:4}}}); is('...and the same card from a boat, once for the card', go(S,{t:'take',q:0,s:''}).P.A.c, 3);
S = table({A:{lamps:[lamp('coral'),lamp('drift'),lamp('bell')], isle:isle('b2')}}); S.deckG.push(13); is('Fishing Boat: Coral Steps and Bell are no goods cards; a card with free choice counts when coral is chosen', [have(go(S,at('coral')).P.A), have(go(S,{...at('bell'),s:'c'}).P.A), have(go(S,at('drift'),{t:'pick',s:'wc'}).P.A), have(go(S,at('drift'),{t:'pick',s:'wg'}).P.A)], ['0 0 1 0 0','0 0 1 0 0','1 0 2 0 0','1 1 0 0 0']);
S = table({x:16, A:{lamps:[lamp('pearl')], w:2, g:2, c:2, keeper:'0', isle:isle('b6')}}); is('Ada gives nothing at the Pearl Diver (and the Pearl Boat still pays)', have(go(S,at('pearl')).P.A), '2 2 2 1 1'); is('...a good offered all the same is refused', E.why(S,{...at('pearl'),s:'c'})!=='', true); is('...with an empty store too she gets her pearl', E.why(table({x:16, A:{lamps:[lamp('pearl')], keeper:'0'}}),at('pearl')), ''); is('...anybody else must give one', E.why(table({A:{lamps:[lamp('pearl')], w:1}}),at('pearl'))!=='', true);
S = table({x:E.OPT.far, A:{boats:[{q:1}], w:2, g:1, isle:isle('')}, water:{1:{h:'hb'}}}); is('Tree House in its own street doesn\'t pay for itself', go(S,{t:'take',q:1,r:0}).P.A.s, 0);
S = table({x:E.OPT.far|1, A:{boats:[{q:1}], w:2, g:1, isle:isle('','wa')}, water:{1:{h:'h1'}}}); S.P.A.isle = isle('','wa').slice(0,2); S.P.B.isle = isle().slice(0,2); is('short game: the Bakery means the last street (4 plots)', go(S,{t:'take',q:1,r:1}).P.A.g, 1);
S = table({x:E.OPT.far, A:{lamps:[lamp('trade')], w:1, g:1, isle:isle('hc')}}); is('a swap that changes nothing (wood for glass and glass for wood) with the Harbour Master’s House', E.why(S,{...at('trade'),s:'wggw'})===''?'allowed':'refused', 'refused'); S.P.A.c = 1; is('...also in a longer row (wood for glass, coral for wood)', E.why(S,{...at('trade'),s:'wgcw'})!=='', true); is('...giving two kinds for the third is fine', E.why(S,{...at('trade'),s:'wcgc'}), '');
S = table({A:{lamps:[lamp('trade')], w:1, isle:isle('')}}); is('Trading Post without swapping anything is refused', E.why(S,at('trade'))!=='', true);
S = table({A:{boats:[{q:1}], lamps:[lamp('build')], c:4, w:3, g:1, dock:['b2'], isle:isle('')}, water:{1:{h:'g3'}}}); T = go(S,{t:'take',q:1,r:0}); is('a power bought in this turn works at once in the same turn: Orchard, then nothing from itself', have(T.P.A), '2 1 2 0 0');

// --- the full island
const full = isle('h1 b1 w1','g1 h3 b8 w8','g8 h9 t0 t6'), near = {isle:full.map(r=>r.slice()), w:9, g:9, c:9, p:3};
S = table({A:{...near, boats:[{q:1},{q:3}]}, water:{1:{h:'h8'},3:{h:'b0'}}}); T = go(S,{t:'take',q:1,r:2}); is('island full: another building can only be docked or left', E.legal(T).filter(a=>a.t==='take').map(a=>a.r), ['s','x']); open('...and why() says, when they try to build it', E.why(T,{t:'take',q:3,r:2}));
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
is('storm "2 of one kind", paid with 2 pearls', pays(storm('e',{A:{p:2}}),'pp'), 'pays');
is('storm "3 of one kind", paid with wood, glass and a pearl', pays(storm('l',{A:{w:1,g:1,p:1}}),'wgp')==='pays', false);
is('storm "3 all different", paid with 2 wood and a pearl', pays(storm('h',{A:{w:2,p:1}}),'wwp')==='pays', false);
is('storm "3 all different", paid with 3 pearls', pays(storm('h',{A:{p:3}}),'ppp'), 'pays');
is('...and legal() lists the ones with pearls', E.legal(storm('h',{A:{w:1,g:1,p:2}})).map(a=>a.s).sort(), ['gpp','s','wgp','wpp']);
S = storm('i',{A:{w:9,s:0}}); T = go(S,{t:'storm',s:'s'}); open('0 points and 9 wood, the storm asks 2 goods or 4 points, the player says "points": pays', JSON.stringify(T.fx)+' log: '+T.log.filter(l=>l.w).map(l=>l.t).join(' '));
S = storm('b',{A:{w:0,s:3,isle:isle('h5')}, B:{s:5}}); S.ph = 'take'; S.cur = 'B'; S.P.B.lamps = [lamp('wood')]; T = go(S,{t:'end'}); is('Stone House (storms ask 1 less) and a storm of 1 good or 2 points: nothing to pay', T.fx.filter(f=>f.k==='spared'&&f.w==='A').length, 1);
is('storm "3 of one kind" for the Stone House: 2, still of one kind', [pays(storm('l',{A:{w:1,g:1,isle:isle('h5')}}),'wg')==='pays', pays(storm('l',{A:{w:1,p:1,isle:isle('h5')}}),'wp')], [false,'pays']);

// --- turns, bell, end
S = table({A:{lamps:[lamp('bell')]}, B:{}}); S.P.A.lamps = [lamp('bell')]; T = go(S,{...at('bell'),s:'w'},{t:'end'}); is('the bell rung by the one who was first anyway: first again', [T.night,T.first], [2,'A']);
T.P.A.lamps = []; T.P.B.lamps = [lamp('wood')]; T.ph = 'take'; T.cur = 'A'; T.P.A.boats = [{q:0}]; T = go(T,{t:'end'},{t:'end'}); is('...and the night after that the other one', T.first, 'B');
S = table({x:4, night:12, A:{lamps:[lamp('wood')], s:10, mirrors:3}, B:{s:10, mirrors:3, w:1}}); S.storms[3] = 'j'; T = go(S,{t:'end'}); T = go(T,{t:'storm',s:'s'},{t:'storm',s:'s'}); is('the same number of points: more goods left wins', [T.over.win,T.over.A.sum,T.over.B.sum], ['B',9,9]); open('...the log says', T.log[T.log.length-1].w+' '+T.log[T.log.length-1].t);

// --- lamps and mirrors
S = table({x:4, ph:'lamp', fog:5, A:{mirrors:3}}); is('a mirror on the first square of the beam', E.why(S,{t:'lamp',p:0,m:0,d:'l'}), ''); is('a mirror can\'t send the beam straight out of the bay', E.why(S,{t:'lamp',p:0,m:0,d:'r'})!=='', true); is('a mirror on the last square', E.why(S,{t:'lamp',p:0,m:6,d:'l'}), ''); open('its beam', E.beam({p:0,m:6,d:'l'}));
S = table({x:12, ph:'lamp', fog:5, A:{mirrors:3}}); open('a corner lamp with a mirror in the middle: its beam', E.beam({p:12,m:4,d:'l'})); open('a corner lamp with a mirror on its first or last square (either way it would leave the bay)', [0,8].map(m=>E.why(S,{t:'lamp',p:12,m,d:'l'})||'allowed').join(' / '));
S = table({x:0, ph:'lamp', fog:5}); open('a mirror in a game without mirrors: why() says', E.why(S,{t:'lamp',p:0,m:0,d:'l'}));

// --- the log: read these lines
const said = T => T.log.filter(l=>l.v===T.v).map(l=>(l.w?l.w+' ':'')+l.t);
S = table({night:1, A:{lamps:[lamp('wood')], isle:isle('g4')}, B:{}}); T = go(S,{t:'end'}); is('"Night 2 begins" comes before what the night brings', /^Night 2 begins/.test(said(T)[0]||''), true); open('  a new night', said(T));
S = table({x:E.OPT.moon, A:{boats:[{q:1}], lamps:[lamp('build'),lamp('look')], dock:['b0']}, water:{1:{h:'h1'}}}); S.moon = [{q:1,g:'g'}]; for(const [what,l] of [['a building is left, moon on it',[{t:'take',q:1,r:'x'}]],['thrown away at the Boatyard',[{...at('build'),i:0,r:'x',s:'w'}]],['neither card of the Post Office',[at('look'),{t:'new',i:0,r:'x'}]]]) open('  '+what, said(go(S,...l)));
for(const [a,b,what] of [[0,1,'more goods left'],[1,1,'everything the same']]){ S = table({night:12, A:{lamps:[lamp('wood')], s:12, w:a}, B:{s:12, w:b}}); S.storms[3] = 'j'; T = go(S,{t:'end'}); T = go(T,{t:'storm',s:'s'},{t:'storm',s:'s'}); open('  the end, '+what, said(T).slice(-1)[0]); if(a===b) is('the same points and goods: a draw', T.over.win, null); }
S = storm('i',{A:{w:9,s:0}}); open('  a storm, no points, "points" chosen', said(go(S,{t:'storm',s:'s'})));

// --- the move code (src/proto.js)
if(typeof P!=='undefined'){ for(const n of [1,7,8,10,16]){ S = table({A:{w:10+n}}); S.ph = 'drop'; const a = {t:'drop', s:'w'.repeat(n)}; let r = 'fits'; try{ E.apply(S,P.decode(P.encode(a))); }catch(e){ r = String(e.message); } is('put back '+n+' goods at once, sent as '+P.encode(a), r, 'fits'); }
  { S = table({A:{w:9,g:3,c:2,p:4}}); S.ph = 'drop'; const T1 = E.apply(S,{t:'drop',s:'wwwwgcpp'}), T2 = E.apply(S,P.decode(P.encode({t:'drop',s:'wwwwgcpp'}))); is('put back mixed goods, sent as '+P.encode({t:'drop',s:'wwwwgcpp'}), [have(T1.P.A),have(T2.P.A)], ['5 2 1 2 0','5 2 1 2 0']); is('...and the letters in another order are the same code', P.encode({t:'drop',s:'pwgwcwpw'}), P.encode({t:'drop',s:'wwwwgcpp'})); } }
// every allowed move of some games, sent as a code and read again, must give the same table
if(typeof P!=='undefined'){ let rnd = 4711, moves = 0; const R = n => { rnd = (Math.imul(rnd,1103515245)+12345)|0; return ((rnd>>>8)%n); }, broken = {};
  for(let g=0;g<40;g++){ let S = E.newGame({gid:'code'+g, x:g%2?255:R(256)}); while(!S.over){ const l = E.legal(S), sample = l.length>12?[...Array(12)].map(()=>l[R(l.length)]):l;
    for(const a of sample){ moves++; let r = ''; try{ const T = E.apply(S,a,true), U = E.apply(S,P.decode(P.encode(a)),true); T.log = U.log = null; if(JSON.stringify(T)!==JSON.stringify(U)) r = 'another table'; }catch(e){ r = String(e.message).replace(/ [a-z0-9]+$/,''); } if(r){ const k = a.t+': '+r; (broken[k] = broken[k]||[0,a])[0]++; } }
    const m = l.filter(a=>a.t!=='end'||R(9)===0); S = E.apply(S,(m.length?m:l)[R((m.length?m:l).length)],true); } }
  is(moves+' allowed moves of 40 games sent as codes', broken, {}); }
print(ok_+' OK, '+bad_+' DIFFER');
