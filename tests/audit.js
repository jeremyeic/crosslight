// The engine and tests/second.js play the same games side by side. After every move everything that matters is compared, and so is the whole list of allowed moves.
// tests/run.sh audit.js "const GAMES=2000;"      (second.js is loaded from here. MAXDIFF: how many kinds of difference to print, SEED: other games, QUIET: no coverage list)
load('tests/second.js');
const N = typeof GAMES==='undefined'?400:GAMES, SHOW = typeof MAXDIFF==='undefined'?25:MAXDIFF, FROM = typeof SEED==='undefined'?0:SEED;
let rnd = 20260101+FROM*7919; const R = n => { rnd = (Math.imul(rnd,1103515245)+12345)|0; return ((rnd>>>8)%n); };
const L = {w:'wood', g:'glass', c:'coral', p:'pearl', s:'point'};
const kinds_ = {}, seen = {}; const saw = (group, name, n=1) => { const g = seen[group] = seen[group]||{}; g[name] = (g[name]||0)+n; };
let checks = 0, movesPlayed = 0, whyAsked = 0, wrongAsked = 0;
class Differs extends Error {}
const diff = (what, a, b, S, move) => { const k = what.split(':').slice(0,what.startsWith('engine')||what.startsWith('second')?2:1).join(); (kinds_[k] = kinds_[k]||{n:0,first:null}).n++; if(!kinds_[k].first) kinds_[k].first = `${what}\n    engine ${JSON.stringify(a)}\n    second ${JSON.stringify(b)}\n    after ${JSON.stringify(move)} night ${S.night} ph ${S.ph} cur ${S.cur} x ${S.x} fx ${JSON.stringify(S.fx).slice(0,300)}`; throw new Differs(what); };
const same = (what, a, b, S, move) => { checks++; if(JSON.stringify(a)!==JSON.stringify(b)) diff(what,a,b,S,move); };
const PH = {'choose keeper':'keeper', lamps:'lamp', boats:'boat', take:'take', tidy:'drop', storm:'storm', over:'over'};

function compare(S, G, move){
  same('step', S.ph, PH[G.step], S, move); same('night', S.night, G.night, S, move);
  if(S.ph!=='over') same('whose turn', S.cur, G.whoseTurn, S, move);
  if(S.night){ same('who goes first', S.first, G.first, S, move); same('fog', S.fog, G.fog, S, move); same('bell', S.bell, G.rang, S, move); }
  for(const w of ['A','B']){ const p = S.P[w], q = G.players[w];
    for(const g of 'wgcps') same('goods '+L[g]+': '+w, p[g], q[L[g]], S, move);
    same('island: '+w, p.isle, q.streets, S, move); same('dock: '+w, p.dock, q.dock, S, move); same('shelter: '+w, !!p.bag, q.shelter, S, move);
    same('mirrors: '+w, p.mirrors, q.mirrors, S, move); same('keeper: '+w, p.keeper, q.keeper, S, move);
    same('lamps: '+w, p.lamps.map(l=>[l.p,l.m===undefined?null:l.m,l.d||null,!!l.u]), q.lamps.map(l=>[l.place,l.mirrorSquare===undefined?null:l.mirrorSquare,l.mirrorTurn||null,l.used]), S, move);
    if(S.ph==='take'||S.ph==='boat') same('boats: '+w, p.boats.map(b=>[b.q,!!b.u]).sort(), q.boats.map(b=>[b.square,!!b.used]).sort(), S, move);
    same('goal points: '+w, p.goal, q.goalPoints, S, move);
    same('boat moves used: '+w, p.ferried, q.ferryPowerUsed, S, move);
    same('store limit: '+w, E.storeOf(p), SECOND.storeLimit(q), S, move); same('dock limit: '+w, E.dockOf(p), SECOND.dockLimit(q), S, move);
    if(p.lamps.length) same('crossings: '+w, E.crossings(p.lamps), SECOND.crossingsOf(q.lamps), S, move);
  }
  same('water', S.water.map(x=>!x||(x.g===undefined&&x.h===undefined)?null:x.g!==undefined?x.g:x.h), G.water.map(x=>!x?null:x.goods!==undefined?x.goods:x.house), S, move);
  same('goods pile', S.deckG, G.goodsPile, S, move); same('building pile', S.deckH, G.housePile, S, move);
  const asked = S.ask&&S.ask.g!=null&&!S.outG.includes(S.ask.g)?[S.ask.g]:[];
  same('used goods', SECOND.sorted(S.outG.concat(asked)), SECOND.sorted(G.usedGoods), S, move); same('used buildings', SECOND.sorted(S.outH), SECOND.sorted(G.usedHouses), S, move);
  same('goals', (S.goals||[]).map(g=>[g.k,g.by]), G.goals.map(g=>[g.name,g.reachedBy]), S, move);
  same('question', S.ask?(S.ask.k==='new'?S.ask.h:'any'):null, G.question?(G.question.kind==='two cards'?G.question.cards:'any'):null, S, move);
  for(const w of ['A','B']){ const s = E.score(S,w), t = SECOND.scoreOf(G,w), sum = l => l.reduce((a,b)=>a+(Array.isArray(b)?b[1]:b),0);
    same('score: '+w, [s.pts,s.houses,sum(s.streets),sum(s.powers),s.goals,s.mirrors,s.left,s.sum], [t.pointsKept,t.buildings,t.streets,t.powers,t.goals,t.mirrors,t.goodsLeft,t.total], S, move); }
  if(S.over) same('winner', [S.over.win==='A'||S.over.win==='B'?S.over.win:'draw', S.over.A.sum, S.over.B.sum], [G.result.winner, G.result.A.total, G.result.B.total], S, move);
}
// A move written so that the order of letters doesn't matter
const pairs = s => { const l = []; for(let i=0;i<s.length;i+=2) l.push(s.slice(i,i+2)); return l.sort().join(''); };
function key(a, S){ const o = {...a}; if((o.t==='take'||o.t==='place')&&!o.s) delete o.s; if(o.t==='take'&&o.r!=='x'&&S.water[o.q]&&S.water[o.q].g!==undefined) delete o.r; if(typeof o.s==='string') o.s = o.t==='place'&&S.lay[o.p]==='trade' ? pairs(o.s) : o.s.split('').sort().join(''); if(o.t==='new'&&o.r==='x') delete o.i; return Object.keys(o).sort().map(k=>k+o[k]).join(' '); }
function compareMoves(S, G){
  const mine = SECOND.moves(G), theirs = E.legal(S), mk = new Map(mine.map(a=>[key(a,S),a])), tk = new Map(theirs.map(a=>[key(a,S),a])), name = a => a.t+' '+(a.t==='place'?S.lay[a.p]+' ':'')+(typeof a.r==='string'?a.r:'');
  if(tk.size!==theirs.length) diff('legal() lists a move twice', theirs.map(a=>key(a,S)).filter((k,i,l)=>l.indexOf(k)!==i).slice(0,3), null, S, null);
  for(const [k,a] of tk){ checks++; if(!mk.has(k)) diff('engine allows, second does not: '+name(a), a, null, S, null); }
  for(const [k,a] of mk){ whyAsked++; const w = E.why(S,a); if(w!=='') diff('second allows, engine refuses: '+name(a), w, a, S, null); if(!tk.has(k)) diff('second allows and why() too, but legal() leaves it out: '+name(a), null, a, S, null); }
  return theirs;
}
// Slightly wrong moves: what the second telling does not allow, why() must refuse with words, and it must never crash.
const WRONG_S = ['','w','g','c','p','s','b','ww','wg','gw','wp','pw','ss','?','x','wgc','wgwc','wgw','wwgg','gcp','wwww','ccccc','wgcw','wggw','wgwgwgwg','wgcwgc','pppp','wgp','wpgp','wsgs',5,null], WRONG_R = [0,1,2,3,-1,'s','x','0','y',1.5,null], WRONG_N = [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,-1,'3',2.5,null];
function wrongMove(S, l){
  const pick = x => x[R(x.length)], a = R(3) ? {...pick(l)} : {t:pick(['lamp','boat','place','take','ferry','new','pick','end','drop','storm','keeper'])};
  for(let i=0;i<=R(3);i++){ const f = pick(['p','s','r','i','q','a','b','m','d','t']);
    if(R(6)===0) delete a[f]; else a[f] = f==='s'?pick(WRONG_S):f==='r'?pick(WRONG_R):f==='d'?pick(['l','r','x',null]):f==='t'?pick(['lamp','boat','place','take','ferry','new','pick','end','drop','storm','keeper','zzz']):pick(WRONG_N); }
  return a;
}
// Only the fields that mean something for this very move: more than that is harmless and ignored on both sides
function fieldsOf(S, a){
  if(a.t==='lamp') return a.m===undefined||a.m===null ? ['p'] : ['p','m','d'];
  if(a.t==='take'){ const x = S.water[a.q]; return x&&x.h!==undefined ? ['q','r'] : ['q','s','r']; }
  if(a.t==='place'){ const n = S.lay[a.p]; return ['bell','pearl','trade','sell'].includes(n)?['p','s']:n==='ferry'?['p','a','b']:n==='build'?(a.r==='x'?['p','i','r','s']:['p','i','r']):['p']; }
  return {boat:['q'], ferry:['a','b'], 'new':['i','r'], pick:['s'], end:[], drop:['s'], storm:['s'], keeper:['i']}[a.t]||[];
}
// A field that has to be there is missing, or isn't a whole number / a word: only a broken or tampered message can look like this
function malformed(S, b){ return fieldsOf(S,b).some(f=>b[f]===undefined||b[f]===null||(typeof b[f]==='number'&&!Number.isInteger(b[f]))||(typeof b[f]==='string'&&/\d/.test(b[f]))); }
function compareWrong(S, G, l){
  const mk = new Set(SECOND.moves(G).map(a=>key(a,S)));
  for(let i=0;i<3;i++){ const a = wrongMove(S,l); let w; wrongAsked++;
    try{ w = E.why(S,a); }catch(e){ saw('why() CRASHES', a.t+' '+Object.keys(a).filter(k=>a[k]===null||a[k]===5||a[k]===2.5||a[k]==='3').map(k=>k+'='+a[k]).join()+' '+String(e).slice(0,60)); continue; }
    if(w===''||w===null||w===undefined){ const b = {}; for(const f of ['t',...fieldsOf(S,a)]) if(a[f]!==undefined) b[f] = a[f]; if(mk.has(key(b,S))) saw('odd but really allowed', a.t); else if(malformed(S,b)) saw('MALFORMED but accepted by why()', JSON.stringify(b).replace(/"(p|q)":\d+/,'"$1":N')); else diff('engine accepts, second does not: '+a.t+' '+(a.t==='place'?S.lay[a.p]+' ':''), a, null, S, a); }
    else { let threw = false; const was = JSON.stringify(S); let T; try{ T = E.apply(S,a); }catch(e){ threw = true; } if(JSON.stringify(S)!==was) diff('a refused move changed the state: '+a.t, a, null, S, a); saw('refused', w.replace(/\d+/g,'N')); if(!threw&&T&&T.v!==S.v) diff('apply() plays a move why() refuses: '+a.t, a, w, S, a); }
  }
}
// ---------- players: a random one, and two that like to build and to save; the last one also likes mirrors, corners and streets of different kinds ----------
function choose(S, l, style){
  if(style===0){ const m = l.filter(a=>a.t!=='end'||R(12)===0); return (m.length?m:l)[R((m.length?m:l).length)]; }
  let best = null, top = -1e9; const p = S.P[S.cur];
  for(const a of l){ let v = R(100)/40;
    if(a.t==='end') v -= 6;
    if(a.t==='lamp'){ const lamps = p.lamps.concat([a]); v += 3*E.crossings(lamps).length; for(const q of E.crossings(lamps)) if(S.water[q].h) v += 1.5; if(a.m!==undefined) v += style===2?1:-1.5; if(a.p>11) v += style===2?.5:-1; else if(['build','look','pearl'].includes(S.lay[a.p])) v += 1.5; }
    if(a.t==='boat'&&S.water[a.q].h) v += 1;
    if(typeof a.r==='number'){ v += 12; const id = a.t==='take'?S.water[a.q].h:a.t==='new'?S.ask.h[a.i]:p.dock[a.i], street = p.isle[a.r]; if(street.length&&street.every(h=>h[0]===id[0])) v += 3; else if(style===2&&street.length&&street.every(h=>h[0]!==id[0])) v += 2; if(E.HOUSES[id].pw) v += 2; }
    if(a.r==='s') v += 5; if(a.t==='ferry') v -= 1;
    if(a.t==='storm') v += a.s==='s'?(p.s>6?2:0):1;
    if(a.t==='place'&&S.lay[a.p]==='sell') v -= E.stock(p)>8?0:4;
    if(v>top){ top = v; best = a; } }
  return best;
}
function note(S, T, a){
  for(const f of T.fx){ if(f.k==='place') saw('places used', f.n); if(f.k==='build') saw('buildings built', f.id); if(f.k==='storm') saw('storms', f.id); if(f.k==='sheltered'||f.k==='spared') saw('storms', f.k); if(f.k==='goal') saw('goals', f.g+(f.n===4?' first':' second')); if(f.k==='keeper') saw('keepers', f.id); if(f.k==='street') saw('streets', 'size '+E.plots(T)[f.r]+' '+f.n+' points');
    if(f.k==='gain'&&typeof f.src==='string'&&E.HOUSES[f.src]) saw('building gave goods', f.src); if(f.k==='gain'&&/^k/.test(String(f.src))) saw('keeper gave goods', f.src); if(f.k==='gain'&&f.src==='moon') saw('moon', f.s); if(f.k==='bell') saw('bell', f.w===S.first?'by the first player':'by the second player'); }
  if(T.over){ saw('endings', T.night>=(T.x&1?8:12)?'last night':'island full'); saw('endings', 'win '+(T.over.win==='A'||T.over.win==='B'?'by '+(T.over.A.sum===T.over.B.sum?'goods left':'points'):'draw')); for(const w of ['A','B']) for(const [id,n] of T.over[w].powers) saw('power scored', id); if(T.x&4&&T.P.A.mirrors) saw('endings','mirrors left'); }
  if(a.m!==undefined){ const i = [0,1,2].find(i=>E.beam({p:a.p})[i]===a.m); saw('mirrors', ['first','middle','last'][i]+' square, '+(a.p>11?'corner':'place')); }
  if(a.t==='lamp'){ const o = S.P[E.opp(S.cur)]; if(a.p===S.fog) saw('fog and facing','lamp in the fog'); if(o.lamps.some(l=>l.p===E.FACING[a.p])) saw('fog and facing','lamp facing the other'); if(S.P[S.cur].lamps.some(l=>l.p===E.FACING[a.p])) saw('fog and facing','own lamps face each other'); if(T.ph==='lamp'&&T.cur===S.cur&&T.P[S.cur].lamps.length>1&&T.P[E.opp(S.cur)].lamps.length<3) saw('fog and facing','no place left, the other goes on'); }
  if(a.t==='ferry') saw('ferry','by a power'); if(a.t==='place'&&a.b!==undefined) saw('ferry','by the place'); if(a.t==='boat') saw('boats','chosen, mirrors/corners '+(S.x&12)); if(a.t==='drop') saw('boats','goods put back'); if(S.ph==='take'&&a.t==='end'){ const p = S.P[S.cur]; if(p.boats.some(b=>!b.u)) saw('boats','left unused'); }
  if(a.t==='ferry'&&T.P[S.cur].ferried>1) saw('ferry','a second or third move by powers');
  if(a.t==='storm'&&a.s.includes('p')&&a.s!=='p'){ const q = E.stormAsk(S,S.cur); if(q.same||q.mix) saw('storms', q.same?'pearl in one kind':'pearl in all different'); }
  if(T.ph==='take'&&S.ph!=='take') for(const w of ['A','B']) saw('boats','player with '+T.P[w].boats.length);
}
// One game side by side from any state on, for so many moves
function sideBySide(S, G, style, most=1e9){
  let a = null, n = 0; compare(S,G,null);
  while(!S.over && n++<most){ const l = compareMoves(S,G); compareWrong(S,G,l); a = choose(S,l,style); const T = E.apply(S,a); note(S,T,a); movesPlayed++;
    try{ SECOND.play(G,a,T); }catch(e){ if(e instanceof Differs) throw e; diff('second stumbled: '+String(e.message||e)+' '+(e.stack||'').split('\n')[0], null, null, S, a); }
    S = T; compare(S,G,a); }
  for(const [k,v] of Object.entries(G.notes)) saw('piles', k, v); return S;
}
// A made-up late game: two towns with any buildings, any keepers, any goods, short piles, at the start of the lamps of some night
function madeUp(i){
  const x = R(256)|(R(3)?128:0), S = E.newGame({gid:'made'+FROM+'.'+i, x:x&~16}); S.x = x; const shuffle = l => { for(let k=l.length-1;k>0;k--){ const j = R(k+1); [l[k],l[j]] = [l[j],l[k]]; } return l; };
  const plots = E.plots(S), deck = S.deckH, wanted = R(3)?null:'hbwgt'[R(5)];
  if(wanted) deck.sort((a,b)=>(a[0]===wanted)-(b[0]===wanted));   // sometimes a town of mostly one kind
  const nights = E.nights(S), storm = R(2); S.night = storm?[3,6,9,12][R(x&1?2:4)]:1+R(nights); S.first = 'AB'[R(2)]; S.cur = S.first; S.fog = R(12); S.fx = [];
  S.from = ((S.fog-S.night+1)%12+12)%12;
  for(const w of ['A','B']){ const p = S.P[w]; for(const g of 'wgc') p[g] = R(6); p.p = R(4); p.s = R(3)?R(20):R(3); p.bag = R(3)?0:1; p.mirrors = x&4?R(4):0; if(x&16) p.keeper = E.KEEPERS[(R(12))].id;
    let full = R(4)===0; for(let r=0;r<plots.length;r++){ const n = full?plots[r]-(r===plots.length-1?1:0):R(plots[r]+1); while(p.isle[r].length<n) p.isle[r].push(deck.pop()); }
    if(p.isle.every((r,k)=>r.length===plots[k])) deck.unshift(p.isle[0].pop());
    for(let k=R(E.dockOf(p)+1);k>0;k--) p.dock.push(deck.pop()); }
  if(x&16&&S.P.A.keeper===S.P.B.keeper) S.P.B.keeper = S.P.A.keeper==='0'?'1':'0';
  shuffle(deck); if(R(2)){ const keep = R(4); while(deck.length>keep) S.outH.push(deck.pop()); }
  if(R(2)){ const keep = R(4); while(S.deckG.length>keep) S.outG.push(S.deckG.pop()); }
  // goals already reached by these towns are written down as reached, so that the game goes on from a true table
  for(const g of S.goals||[]) for(const w of R(2)?['A','B']:['B','A']){ const [have,need] = E.GOALS[g.k].now(S.P[w],S); if(have>=need){ S.P[w].goal += g.by.length?2:4; g.by.push(w); } }
  return S;
}
if(typeof ONLYLOAD==='undefined'){
  const done = {ok:0, bad:0}, MADE = typeof MADEUP==='undefined'?N:MADEUP;
  for(let i=0;i<N+MADE;i++){
    const x = i%5===0?0:i%5===1?255:i%5===2?R(256):i%5===3?(R(256)|128)&~1:R(256)&~4;
    const S = i<N ? E.newGame({gid:'audit'+FROM+'.'+i, x}) : madeUp(i), G = i<N ? SECOND.start(S) : SECOND.readTable(S);
    for(const b of ['short','shore','mirrors','corners','keepers','moon','goals','far']) saw('options', b+(S.x&E.OPT[b]?' on':' off')); saw('option mixes', String(S.x));
    try{ sideBySide(S,G,i%3,i<N?1e9:60+R(80)); done.ok++; }catch(e){ if(!(e instanceof Differs)) throw e; done.bad++; }
  }
  seen['option mixes'] = {'different mixes':Object.keys(seen['option mixes']).length};
  print(`${N} whole games and ${MADE} made-up late games: ${done.ok} the same, ${done.bad} differ; ${movesPlayed} moves, ${checks} comparisons, ${whyAsked} moves asked, ${wrongAsked} wrong ones tried`);
  for(const [k,v] of Object.entries(kinds_).sort((a,b)=>b[1].n-a[1].n).slice(0,SHOW)) print(`${v.n} x ${v.first}`);
  if(typeof QUIET==='undefined') for(const [g,o] of Object.entries(seen)) print(g+': '+Object.entries(o).sort().map(([k,v])=>k+' '+v).join(', '));
}
