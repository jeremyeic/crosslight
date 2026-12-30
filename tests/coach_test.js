// The ideas: every one is a legal move, every sentence is true. Each kind of sentence has its own check here, worked out from the table with the engine alone; a sentence nobody checks is a fault too.
// tests/run.sh coach_test.js "const GAMES=40;" words.js ai.js coach.js        "const GAMES=40, SHOW=60, SEED=2;" also prints 60 ideas
const N_=typeof GAMES==='undefined'?40:GAMES; let rnd=typeof SEED==='undefined'?1234:SEED*7919; const R=n=>{ rnd=(Math.imul(rnd,1103515245)+12345)|0; return (rnd>>>8)%n; };
const J=JSON.stringify, faults={}, need=(c,m)=>{ if(c) return; if(typeof LIST==='undefined') throw new Error(m); const k=m.replace(/\d+/g,'#').slice(0,110); (faults[k]=faults[k]||[0,m+(at_||'')])[0]++; }, {HOUSES,PLACES,KINDS,RULE,DRIFT,GOODS,GOALS,STORMS}=E, opp=E.opp, L4=['w','g','c','p'];
let at_=''; const phases={}, lens={}, forms={}, ex=[], slow={}; let checked=0, told=0, piece=0, positions=0;

// ---------- reading a sentence back ----------
const idOf=n=>E.HIDS.find(h=>HOUSES[h].name===n), keyOf=n=>Object.keys(PLACES).find(k=>PLACES[k].name===n), posOf=(S,n)=>S.lay.indexOf(keyOf(n)), split=t=>t.split(/, | and | or /);
const letters=t=>{ if(t==='nothing') return ''; let o=''; for(const x of split(t)){ const m=/^(\d+) (wood|glass|coral|pearls?|points?)$/.exec(x); if(!m) return null; o+={w:'w',g:'g',c:'c'}[m[2][0]]===undefined?(m[2][1]==='e'?'p':'s').repeat(+m[1]):m[2][0].repeat(+m[1]); } return o; };
const same=(a,b)=>a!=null&&b!=null&&[...a].sort().join('')===[...b].sort().join('');
const count=t=>{ const m=/^(\d+) (goods|piece of goods)$/.exec(t); return m?+m[1]:null; };
const card=g=>{ const s=DRIFT[g], n=E.asks(s), r=s.replace(/\?/g,''); return [r?E.words(r):'',n?n>1?n+' goods of your choice':'1 wood, glass or coral':''].filter(Boolean).join(' and '); };
const what=(S,q)=>{ const x=S.water[q]; return !x?'':x.h?'the '+HOUSES[x.h].name:card(x.g); }, squares=(S,t)=>[...Array(9).keys()].filter(q=>what(S,q)===t);
const has=(p,s)=>L4.every(g=>p[g]>=[...s].filter(x=>x===g).length), plus=(p,s,give)=>{ const o={...p}; for(const x of s) o[x]++; for(const x of give||'') o[x]--; return o; };
// where a boat can still get to: one square for the Ferry, one for a boat power
const far=(c,q)=>{ let l=[q]; const n=c.me.lamps.filter(x=>!x.u&&c.S.lay[x.p]==='ferry').length+Math.max(0,E.ferryLeft(c.me)); for(let i=0;i<n;i++) l=[...new Set([...l,...l.flatMap(x=>E.NEXT[x])])]; return l; };
const missing=(p,id)=>{ const c=E.costOf(p,id); return L4.map(g=>g.repeat(Math.max(0,[...c].filter(x=>x===g).length-p[g]))).join(''); };
const next=S=>{ for(let n=S.night;n<=E.nights(S);n++) if(E.stormAt(S,n)>=0) return n; return 0; }, whenIs=(S,n)=>n===S.night?'at the end of tonight':n===S.night+1?'at the end of tomorrow night':'at the end of night '+n;
const costs=(S,w,n)=>{ const q=STORMS[S.storms[E.stormAt(S,n)]][1]; let k=0; for(const [,p] of E.powers(S.P[w])) k+=p.shelter||0; const g=q.n-k, s=q.pts-k; if(g<1||s<1) return null; return `${g===1?'1 piece of goods':g+' goods'}${g>1&&q.same?' of the same kind':g>1&&q.mix?', all different kinds':''}, or ${s===1?'1 point':s+' points'}`; };
const ends=S=>S.night>=E.nights(S)||['A','B'].some(w=>S.P[w].isle.every((r,i)=>r.length>=E.plots(S)[i]));
// can w still get two beams across q, trying every pair of lamps the engine allows?
function gets(S,w,q){ const T=E.copy(S,true); T.cur=w; T.ph='lamp'; const p=T.P[w], left=RULE.lamps-p.lamps.length, on=E.on(S,'corners')?16:12; const all=()=>{ const o=[]; for(let n=0;n<on;n++){ if(!E.lampWhy(T,w,{p:n})) o.push({p:n}); if(p.mirrors) for(const m of E.beam({p:n})) for(const d of ['l','r']) if(!E.lampWhy(T,w,{p:n,m,d})) o.push({p:n,m,d}); } return o; };
  const yes=l=>E.crossings(l).includes(q); if(yes(p.lamps)) return true; const base=p.lamps.slice(); const go=(k)=>{ if(!k) return false; for(const v of all()){ if(k>1&&!E.beam(v).includes(q)&&!base.some(l=>E.beam(l).includes(q))&&k<3) continue; p.lamps.push(v); if(v.m!=null) p.mirrors--; const y=yes(p.lamps)||k>1&&E.beam(v).includes(q)&&go(k-1); p.lamps.pop(); if(v.m!=null) p.mirrors++; if(y) return true; } return false; };
  // with a power that lets only the last lamp stand straight across, a lamp that does nothing here may have to come first
  if(go(left)) return true; if(E.has(p,'face').length&&left>1) for(const v of all()){ p.lamps.push(v); const y=go(left-1); p.lamps.pop(); if(y) return true; } return false; }

// ---------- what is possible as the game stands, without building anything first ----------
const room=c=>c.me.dock.length<E.dockOf(c.me), stands=(c,k)=>c.me.lamps.concat(c.S.ph==='lamp'?c.a:[]).some(l=>!l.u&&l.p<12&&c.S.lay[l.p]===k);
// moves of a boat that are still free after this action: lamps at the Ferry and powers; the squares a boat can stand on with none of them, and with all of them
const moves=c=>{ const p=c.Z.P[c.w]; return p.lamps.filter(l=>!l.u&&l.p<12&&c.S.lay[l.p]==='ferry').length+Math.max(0,E.ferryLeft(p)); }, spread=(l,n)=>{ for(let i=0;i<n;i++) l=[...new Set([...l,...l.flatMap(q=>E.NEXT[q])])]; return l; };
const boatsAt=c=>c.S.ph==='take'?c.Z.P[c.w].boats.filter(b=>!b.u).map(b=>b.q):E.crossings(c.Z.P[c.w].lamps), boatsTo=c=>spread(boatsAt(c),moves(c));
// can the goods for a building still come in tonight? Every lamp and boat that is there now may bring one of its choices, and the Trading Post turns spare goods
function tonightFor(c,id){ const p=c.Z.P[c.w], act=c.sets.length&&c.a.t!=='boat'?c.sets:[['','']], lamps=(c.S.ph==='take'?p.lamps.filter(l=>!l.u):c.me.lamps).filter(l=>l.p<12).map(l=>c.S.lay[l.p]), l=[];
  for(const k of lamps){ const x=extra(c,k); if(['wood','glass','coral'].includes(k)) l.push([k[0]+x]); if(k==='bell') l.push(BAS.map(g=>g+x)); if(k==='build'&&c.me.dock.length) l.push(BAS.map(g=>g+x)); if(k==='pearl') l.push(E.has(c.me,'dive').length?['p'+x]:BAS.map(g=>'p'+x+g.toUpperCase())); if(x&&['trade','sell','look','ferry','shelter'].includes(k)) l.push([x]); }
  const n=c.S.ph==='take'?boatsAt(c).length:RULE.boats, sq=boatsTo(c).filter(q=>c.S.water[q]&&c.S.water[q].g!=null), one=[...new Set(sq.flatMap(q=>from(c,q).map(([,all])=>all)))], moon=c.S.moon[c.S.night-1]; if(moon&&c.S.water[moon.q]&&c.S.water[moon.q].h&&boatsTo(c).includes(moon.q)) one.push(moon.g);      // the moon also gives to a boat that leaves the building
  for(let i=0;i<n;i++) l.push(one);
  l.sort((a,b)=>/[A-Z]/.test(a.join(''))-/[A-Z]/.test(b.join('')));      // the player chooses the order: first what brings goods, then what takes one for a pearl
  const start=c.S.ph==='take'?{...p}:{...c.me}, need=E.costOf(c.me,id), go=(i,o)=>{ const m=missing(o,id); if(!m) return true; if(lamps.includes('trade')&&!m.includes('p')&&m.length<=RULE.swaps&&BAS.reduce((a,g)=>a+Math.max(0,o[g]-[...need].filter(x=>x===g).length),0)>=m.length) return true; if(i>=l.length) return false; if(go(i+1,o)) return true; for(const t of l[i]){ const q={...o}; let ok=true; for(const x of t){ if(x>='A'&&x<='Z'){ const g=x.toLowerCase(); if(q[g]<1) ok=false; q[g]--; } else q[x]++; } if(ok&&go(i+1,q)) return true; } return false; };
  return go(0,start); }
const BAS=['w','g','c'];
// moonlight on the building's own square comes too late to pay for it, so it doesn't count.
// whoever says "you can get that tonight" must say below where each piece comes from: the player adds the sentences up
function addsUp(c,need,id){ const to='the '+HOUSES[id].name; let l=letters(need).split(''), any=0; const got=t=>{ t=t.replace(/(\d) goods of your choice/g,(x,n)=>{ any+=+n; return ''; }).replace(/1 wood, glass or coral/g,()=>{ any++; return ''; }); for(const x of t.matchAll(/(\d) (wood|glass|coral|pearl)/g)) for(let i=0;i<+x[1];i++){ const n=l.indexOf(x[2][0]); if(n>=0) l.splice(n,1); } };
  for(const t of c.more){ const m=/^(?:Your|A) lamp at the .+? gives (.+?)(?: if you throw away .+)?\.$/.exec(t)||/^Your boat can (?:take|move to) (.+?)(?: and take (?:it|them))? tonight\.$/.exec(t)||/ and get (.+) from the moonlight there\.$/.exec(t)||(q=>q&&q[1]!==to&&[0,q[2]])(/^There is moonlight on the square with (.+), and a boat you use there also gets (.+)\.$/.exec(t))||/^With .+ lamp at the Trading Post you can swap other goods for (.+)\.$/.exec(t)||/^With .+ lamp at the Pearl Diver you can swap 1 wood, glass or coral for (1 pearl)\.$/.exec(t); if(m) got(m[1]); }
  return !l.includes('p')&&l.length<=any; }

// ---------- one check for every kind of sentence ----------
// c: {S, w, me, o (the other), a, Z (after a, or null), N (their name), got: all the letter sets this move can bring, give, it: the building "it" stands for}
const where=(c,id,t)=>t===' on your dock'?c.me.dock.includes(id):t===' in the bay'?c.S.water.some(x=>x&&x.h===id):true;
// the words behind 'and': what goods are good for. s: named goods, all: with gifts
const uses=[
  [/^(with (?:it|them|.+?)|after that) you can pay for the (.+?)( on your dock)?$/,(m,c,s,all)=>{ const id=idOf(m[2]); return id&&where(c,id,m[3])&&missing(c.me,id)&&!missing(plus(c.me,m[1]==='after that'?all:s,c.give),id); }],
  [/^(with (?:it|them|.+?)|after that) you have the goods for the (.+?)( on your dock| in the bay)$/,(m,c,s,all)=>{ const id=idOf(m[2]); return id&&where(c,id,m[3])&&missing(c.me,id)&&!missing(plus(c.me,m[1]==='after that'?all:s,c.give),id); }],
  [/^after that you still need (.+?) for the (.+?)( on your dock| in the bay)?$/,(m,c,s,all)=>{ const id=idOf(m[2]), l=letters(m[1]), n=id&&missing(plus(c.me,all,c.give),id); return id&&l&&where(c,id,m[3])&&same(n,l)&&n.length<missing(c.me,id).length; }],
  [/^after that you can sell (.+?) for (\d) points?( with a lamp at the Market)?$/,(m,c,s,all)=>{ const g=letters(m[1]), p=plus(c.me,all,c.give), k=c.S.lay.indexOf('sell'), y=c.me.lamps.some(l=>l.p===k&&!l.u); return g&&y===!m[3]&&(y||c.S.ph==='lamp')&&has(p,g)&&!has(c.me,g)&&RULE.sell[E.worth(g)]===+m[2]; }],
  [/^you have (only 1|no) (wood|glass|coral) now$/,(m,c)=>c.me[m[2][0]]===(m[1]==='no'?0:1)],
  [/^the storm (.+?) costs (.+)$/,(m,c)=>{ const n=next(c.S); return n&&whenIs(c.S,n)===m[1]&&costs(c.S,c.w,n)===m[2]&&!c.me.bag; }],
  [/^if you both have the same number of points, more goods win$/,(m,c)=>ends(c.S)],
  [/^every Tower costs at least 1 pearl$/,()=>E.HIDS.filter(h=>h[0]==='t').every(h=>HOUSES[h].cost.includes('p'))],
  [/^you can use (it|them) for a building on a later night$/,c=>true]];
const useOK=(t,c,sets)=>{ for(const [r,f] of uses){ const m=r.exec(t); if(m){ mark(r); return sets.some(([s,all])=>f(m,c,s,all==null?s:all)); } } return false; };
const mark=r=>{ const k=String(r).slice(0,90); forms[k]=(forms[k]||0)+1; };
const fills=s=>E.picks(E.asks(s)).map(x=>E.fill(s,x));
// goods from a square: with what the moon and the player's powers add
const from=(c,q)=>{ const x=c.S.water[q]; if(!x||x.g==null) return []; const m=c.S.moon[c.S.night-1]; return fills(DRIFT[x.g]).map(s=>{ let all=s; for(const [,p] of E.powers(c.me)) if(p.catch&&s.includes(p.catch[0])) all+=p.catch[1]; if(m&&m.q===q) all+=m.g; return [s,all]; }); };
const extra=(c,k)=>E.powers(c.me).filter(([,p])=>p.more&&p.more[0]===k).map(([,p])=>p.more[1]).join('');
const fresh=c=>{ const l={p:c.a.p}; if(c.a.m!=null) l.m=c.a.m,l.d=c.a.d; const old=E.crossings(c.me.lamps); return E.crossings(c.me.lamps.concat(l)).filter(q=>!old.includes(q)); };
const placeGives=(S,p)=>({wood:['w'],glass:['g'],coral:['c'],bell:['w','g','c'],pearl:['p'],build:['w','g','c']})[S.lay[p]]||[];
// while lamps and boats are placed: the street as it would be with this building
const rowNow=(c,id,P)=>id&&c.S.ph!=='take'?c.me.isle[E.plots(c.S).indexOf(+P)].concat(id):null;
const row=(c,P)=>c.after?c.after.isle[E.plots(c.S).indexOf(+P)]:null;
const powerSays=(c,id,when,t)=>WORDS.powerOf(id,c.S.x).some(([k,s])=>k===when&&s===t);
const building=(c,t)=>t==='It'||t==='The building itself'||t==='it'?c.it:idOf(t.replace(/^[Tt]he /,''));
// the building goes into some street: c.after is the player after a move that builds, else null; in the lamp phase the street is free to choose
// all places are named, or three of them when there are more
const namedRight=(all,said)=>all.length<4?J(all.slice().sort())===J(said.slice().sort()):said.length===3&&new Set(said).size===3&&said.every(x=>all.includes(x));
const says=[
  // lamps
  [/^Your beams then (?:also )?cross at (.+?), so your boat can take (it|them)\.$/,(m,c,s,all)=>squares(c.S,m[1]).some(q=>fresh(c).includes(q)&&(c.S.water[q].g!=null||m[2]==='it'&&all!=='@'))],
  [/^Your beams then (?:also )?cross at (the .+?), and you can pay for it\.$/,(m,c)=>squares(c.S,m[1]).some(q=>fresh(c).includes(q))&&!missing(c.me,idOf(m[1].slice(4)))],
  [/^Your beams then (?:also )?cross at (the .+?), and with the (.+?) from this lamp you can pay for it\.$/,(m,c)=>{ const id=idOf(m[1].slice(4)), s=letters(m[2]); return squares(c.S,m[1]).some(q=>fresh(c).includes(q))&&s&&(placeGives(c.S,c.a.p).includes(s)||c.S.lay[c.a.p]==='trade')&&missing(c.me,id)&&!missing(plus(c.me,s),id); }],
  [/^Your beams then (?:also )?cross at (the .+?), and you still need (.+?) for it\.$/,(m,c)=>squares(c.S,m[1]).some(q=>fresh(c).includes(q))&&same(missing(c.me,idOf(m[1].slice(4))),letters(m[2]))],
  [/^Your beams then (?:also )?cross at (the .+?), so you can put it on your dock\.$/,(m,c)=>squares(c.S,m[1]).some(q=>fresh(c).includes(q))&&room(c)],
  [/^Your beams then (?:also )?cross at (.+?), and ((?:with|after that) .+)\.$/,(m,c)=>squares(c.S,m[1]).some(q=>fresh(c).includes(q)&&useOK(m[2],c,from(c,q)))],
  [/^With another lamp at (.+?), your beams cross at (.+)\.$/,(m,c)=>squares(c.S,m[2]).some(q=>{ const l=[...Array(12).keys()].filter(p=>!E.lampWhy(c.Z,c.w,{p})&&E.crossings(c.Z.P[c.w].lamps.concat({p})).includes(q)); return !E.crossings(c.Z.P[c.w].lamps).includes(q)&&c.Z.P[c.w].lamps.length<RULE.lamps&&l.length&&namedRight(l.map(p=>'the '+PLACES[c.S.lay[p]].name),split(m[1])); })],
  [/^(.+) can’t make two beams cross at (.+?) any more tonight\.$/,(m,c)=>m[1]===c.N&&squares(c.S,m[2]).some(q=>gets(c.S,c.o,q)&&!gets(c.Z,c.o,q))],
  [/^(.+) can’t put a lamp where yours is, or straight across from it\.$/,(m,c)=>m[1]===c.N&&!!E.lampWhy(c.Z,c.o,{p:c.a.p})&&!!E.lampWhy(c.Z,c.o,{p:E.FACING[c.a.p]})],
  [/^(.+) has the goods to pay for the (.+)\.$/,(m,c)=>m[1]===c.N&&!missing(c.S.P[c.o],idOf(m[2]))],
  [/^You get (.+?) here, and (.+)\.$/,(m,c)=>c.S.ph==='lamp'&&!/^you (go first|choose)/.test(m[2])&&placeGives(c.S,c.a.p).includes(letters(m[1]))&&(c.S.lay[c.a.p]!=='pearl'||E.has(c.me,'dive').length)&&useOK(m[2],c,[[letters(m[1]),letters(m[1])+extra(c,c.S.lay[c.a.p])]])],
  [/^You can get (1 wood|1 glass|1 coral) here, and (.+)\.$/,(m,c)=>c.S.lay[c.a.p]==='bell'&&useOK(m[2],c,[[letters(m[1]),letters(m[1])+extra(c,'bell')]])],
  [/^You get 1 wood, glass or coral here, and you (go first tomorrow|choose which)\.$/,(m,c)=>c.S.lay[c.a.p]==='bell'&&(m[1][0]==='g')===(c.S.first===c.w)],
  [/^Without the bell, (.+) would go first tomorrow\.$/,(m,c)=>m[1]===c.N&&c.S.first===c.w&&c.S.lay[c.a.p]==='bell'],
  [/^You turn over the top goods card here and get what is on it\.$/,(m,c)=>c.S.lay[c.a.p]==='drift'],
  [/^(?:All (\d+)|(\d+) of the (\d+)) cards in the pile gives? 2 goods or more\.$/,(m,c)=>{ const n=c.S.deckG.filter(i=>[...DRIFT[i]].filter(x=>x!=='s').length>1).length; return m[1]?+m[1]===n&&n===c.S.deckG.length:+m[2]===n&&+m[3]===c.S.deckG.length; }],
  [/^You look at 2 new buildings here, and you can build one (or put one on your dock|if you can pay for it)\.$/,(m,c)=>RULE.look===2&&c.S.lay[c.a.p]==='look'&&(m[1][0]==='o')===(c.me.dock.length<E.dockOf(c.me))],
  [/^A storm comes (.+?), and with a shelter you pay nothing\.$/,(m,c)=>{ const n=next(c.S); return c.S.lay[c.a.p]==='shelter'&&n&&whenIs(c.S,n)===m[1]&&costs(c.S,c.w,n); }],
  [/^That storm costs (.+)\.$/,(m,c)=>costs(c.S,c.w,next(c.S))===m[1]],
  [/^You get a shelter here\.$/,(m,c)=>c.S.lay[c.a.p]==='shelter'],
  [/^You can swap goods here, and that way you can pay for the (.+)\.$/,(m,c)=>{ const id=idOf(m[1]), l=missing(c.me,id), t=E.costOf(c.me,id); let s=0; for(const g of 'wgc') s+=Math.max(0,c.me[g]-[...t].filter(x=>x===g).length); return c.S.lay[c.a.p]==='trade'&&l&&!l.includes('p')&&l.length<=RULE.swaps&&s>=l.length; }],
  [/^You can swap up to 3 goods here for other goods\.$/,(m,c)=>RULE.swaps===3&&c.S.lay[c.a.p]==='trade'],
  [/^You can swap (.+?) for (.+?) here, and (.+)\.$/,(m,c)=>{ const g=letters(m[1]), n=letters(m[2]), k=c.S.lay[c.a.p]; c.give=g; const y=has(c.me,g)&&g.length===n.length&&(k==='pearl'?n==='p'&&g.length===1:k==='trade'&&![...g].some(x=>n.includes(x)))&&useOK(m[3],c,[[n,n+extra(c,k)]]); c.give=''; return y; }],
  [/^You can swap 1 piece of goods for 1 pearl here\.$/,(m,c)=>c.S.lay[c.a.p]==='pearl'],
  [/^You can sell (.+?) here for (\d) points?\.$/,(m,c)=>{ const g=letters(m[1]); return c.S.lay[c.a.p]==='sell'&&has(c.me,g)&&RULE.sell[E.worth(g)]===+m[2]; }],
  [/^You can sell goods here: (\d) of them give (\d) points?\.$/,(m,c)=>c.S.lay[c.a.p]==='sell'&&RULE.sell[m[1]]===+m[2]],
  [/^Here you can build the (.+?) from your dock, and (?:you can pay for it|you still need (.+?) for it)\.$/,(m,c)=>{ const id=idOf(m[1]); return c.S.lay[c.a.p]==='build'&&c.me.dock.includes(id)&&same(missing(c.me,id),m[2]?letters(m[2]):''); }],
  [/^You can throw away the (.+?) from your dock here and get 1 wood, glass or coral\.$/,(m,c)=>c.S.lay[c.a.p]==='build'&&c.me.dock.includes(idOf(m[1]))],
  [/^You can build the building from your dock here\.$/,(m,c)=>c.S.lay[c.a.p]==='build'&&!c.me.dock.length],
  [/^You can move a boat from (.+?) to (.+?) with this lamp\.$/,(m,c)=>c.S.lay[c.a.p]==='ferry'&&squares(c.S,m[1]).filter(a=>E.crossings(c.Z.P[c.w].lamps).includes(a)).some(a=>squares(c.S,m[2]).some(b=>E.NEXT[a].includes(b)))],
  [/^You can move one of your boats to a square next to it with this lamp\.$/,(m,c)=>c.S.lay[c.a.p]==='ferry'],
  [/^Its beam runs diagonally from here\.$/,(m,c)=>c.a.p>11],
  [/^The mirror stands on the square with (.+?) and turns the beam to the (left|right)\.$/,(m,c)=>c.a.m!=null&&what(c.S,c.a.m)===m[1]&&c.a.d===m[2][0]],
  // buildings
  [/^(It|The building itself|The .+?) is worth (\d) points? at the end\.$/,(m,c)=>{ const id=building(c,m[1]); return id&&HOUSES[id].pts===+m[2]; }],
  [/^(It|The .+?) fills your street with (\d) spaces, and that gives (\d) points at the end\.$/,(m,c)=>{ const id=building(c,m[1]), r=E.plots(c.S).indexOf(+m[2]), l=c.after?c.after.isle[r]:null; if(!l&&c.S.ph!=='lamp'&&c.S.ph!=='boat') return false; const z=l||c.me.isle[r].concat(id); return z.length===+m[2]&&z[z.length-1]===id&&(uniqKinds(z)===1?RULE.same[r]:uniqKinds(z)===z.length?RULE.mixed[r]:0)===+m[3]; }],
  [/^Your street with (\d) spaces then has (\d) (Home|Ship|Workshop|Garden|Tower)s and nothing else\.$/,(m,c)=>{ const l=row(c,m[1]); return l&&l.length===+m[2]&&l.every(h=>KINDS[h[0]]===m[3]); }],
  [/^Your street with (\d) spaces then has (\d) different kinds and no kind twice\.$/,(m,c)=>{ const l=row(c,m[1]); return l&&l.length===+m[2]&&uniqKinds(l)===l.length; }],
  [/^With the (.+?), your street with (\d) spaces has (\d) (?:(Home|Ship|Workshop|Garden|Tower)s and nothing else|different kinds and no kind twice)\.$/,(m,c)=>{ const l=rowNow(c,idOf(m[1]),m[2]); return l&&l.length===+m[3]&&l.length<+m[2]&&(m[4]?l.every(h=>KINDS[h[0]]===m[4]):uniqKinds(l)===l.length); }],
  [/^It fits best in your street with (\d) spaces\.$/,(m,c)=>{ const l=row(c,m[1]); return l&&l[l.length-1]===c.it; }],
  [/^From now on, (.+)$/,(m,c)=>powerSays(c,c.it,'always',m[1])],
  [/^With the ([A-Z].+?), (.+)$/,(m,c)=>idOf(m[1])&&powerSays(c,idOf(m[1]),'always',m[2])],
  [/^At the end (it|the .+?) gives (.+)$/,(m,c)=>{ const id=building(c,m[1]); return id&&powerSays(c,id,'end',m[2]); }],
  [/^You get (.+?) at once\.$/,(m,c)=>{ const l=letters(m[1]); return c.it?HOUSES[c.it].pw&&same(HOUSES[c.it].pw.now||'',l):c.sets.some(([s])=>same(s,l)); }],
  [/^The (.+?) gives you (.+?) at once\.$/,(m,c)=>{ const h=HOUSES[idOf(m[1])]; return h&&h.pw&&same(h.pw.now||'',letters(m[2])); }],
  [/^You can pay for the (.+?) (?:now|there)\.$/,(m,c)=>!missing(c.me,idOf(m[1]))],
  [/^You can pay for it now\.$/,(m,c)=>c.it&&!missing(c.me,c.it)],
  [/^You still need (.+?) (?:for|to build) (it|the .+?)(, and you can get that tonight)?\.$/,(m,c)=>{ const id=building(c,m[2])||c.on; return id&&same(missing(c.me,id),letters(m[1]))&&(!m[3]||tonightFor(c,id)&&addsUp(c,m[1],id)); }],
  [/^With (your|a) lamp at the Pearl Diver you can swap 1 wood, glass or coral for 1 pearl\.$/,(m,c)=>{ const p=c.S.lay.indexOf('pearl'), o=c.S.ph==='take'?c.Z.P[c.w]:c.me; return !E.has(c.me,'dive').length&&o.w+o.g+o.c>0&&(m[1]==='your')===c.me.lamps.some(z=>z.p===p&&!z.u)&&(m[1]==='your'||c.S.ph==='lamp'); }],
  [/^Your boat can move to (.+?) and get (.+) from the moonlight there\.$/,(m,c)=>{ const o=c.S.moon[c.S.night-1]; return o&&c.S.water[o.q]&&what(c.S,o.q)===m[1]&&same(o.g,letters(m[2]))&&boatsTo(c).includes(o.q)&&!boatsAt(c).includes(o.q); }],
  [/^With the (.+?) from this lamp you can pay for the (.+)\.$/,(m,c)=>{ const s=letters(m[1]), id=idOf(m[2]); return s&&missing(c.me,id)&&!missing(plus(c.me,s,c.S.lay[c.a.p]==='pearl'?L4.find(g=>g!=='p'&&!missing(plus(c.me,s,g),id)&&c.me[g]):''),id)&&placeGives(c.S,c.a.p).concat(c.S.lay[c.a.p]==='trade'?s:[]).includes(s); }],
  // who brings the rest
  [/^(Your|A) lamp at the (.+?) gives (.+?)( if you throw away the (.+?))?\.$/,(m,c)=>{ const p=posOf(c.S,m[2]); return p>=0&&(m[1]==='Your')===c.me.lamps.some(l=>l.p===p&&!l.u)&&placeGives(c.S,p).includes(letters(m[3]))&&(c.S.lay[p]==='build')===!!m[4]&&(!m[4]||c.me.dock.includes(idOf(m[5])))&&(c.S.lay[p]!=='pearl'||E.has(c.me,'dive').length||(c.S.ph==='take'?c.Z.P[c.w]:c.me,BAS.some(g=>(c.S.ph==='take'?c.Z.P[c.w]:c.me)[g]))); }],
  [/^Your boat can take (.+?) tonight\.$/,(m,c)=>squares(c.S,m[1]).some(q=>boatsAt(c).includes(q))],
  [/^Your boat can move to (.+?) and take (it|them) tonight\.$/,(m,c)=>squares(c.S,m[1]).some(q=>boatsTo(c).includes(q)&&!boatsAt(c).includes(q)&&(DRIFT[c.S.water[q].g].length>1)===(m[2]==='them'))],
  [/^With (your|a) lamp at the Trading Post you can swap other goods for (.+)\.$/,(m,c)=>{ const l=letters(m[2]), p=c.S.lay.indexOf('trade'), o=c.S.ph==='take'?c.Z.P[c.w]:c.me; return l&&!l.includes('p')&&l.length<=RULE.swaps&&(m[1]==='your')===c.me.lamps.some(z=>z.p===p&&!z.u)&&(m[1]==='your'||c.S.ph==='lamp')&&BAS.filter(g=>!l.includes(g)).reduce((a,g)=>a+o[g],0)>=l.length; }],
  // the player's own turn
  [/^You can still pay for the (.+?) after that\.$/,(m,c)=>['drift','look'].includes(c.S.lay[c.a.p])&&!missing(c.me,idOf(m[1]))&&(c.me.dock.includes(idOf(m[1]))||c.me.boats.some(b=>!b.u&&(c.S.water[b.q]||{}).h===idOf(m[1])||!b.u&&far(c,b.q).some(q=>(c.S.water[q]||{}).h===idOf(m[1]))))],
  [/^You have used all your lamps and boats\.$/,(m,c)=>!c.me.lamps.some(l=>!l.u&&l.p<12)&&!c.me.boats.some(b=>!b.u)],
  [/^Nothing you have left helps you tonight\.$/,(m,c)=>E.open(c.me)>0],
  [/^Your store holds (\d+) goods and you have (\d+), so you put (\d+) back\.$/,(m,c)=>E.storeOf(c.me)===+m[1]&&E.stock(c.me)===+m[2]&&m[2]-m[1]===+m[3]&&m[3]>0],
  [/^It helps to start with this, because you only know what you get after you turn the card over\.$/,(m,c)=>c.S.lay[c.a.p]==='drift'],
  [/^It helps to start with this, because then you know the new buildings before you use your goods\.$/,(m,c)=>c.S.lay[c.a.p]==='look'],
  [/^You can build one of them or put one on your dock\.$/,(m,c)=>c.me.dock.length<E.dockOf(c.me)],
  [/^Your dock is full, so you can only build one of them\.$/,(m,c)=>c.me.dock.length>=E.dockOf(c.me)],
  [/^(?:It|This) reaches the goal “(.+?)”, and that gives (\d) points?\.$/,(m,c)=>c.Z.fx.some(e=>e.k==='goal'&&e.w===c.w&&GOALS[e.g].name===m[1]&&e.n===+m[2])],
  [/^Building the (.+?) reaches the goal “(.+?)”, and that gives (\d) points?\.$/,(m,c)=>{ const id=idOf(m[1]), g=c.S.goals.find(g=>GOALS[g.k].name===m[2]); return g&&!g.by.includes(c.w)&&RULE.goal[g.by.length]===+m[3]&&E.free(c.S,c.me).some(r=>{ const [a,b]=GOALS[g.k].now({...c.me,isle:c.me.isle.map((l,i)=>i===r?l.concat(id):l)},c.S); return a>=b; }); }],
  [/^There is moonlight on the square with (.+?), and a boat you use there also gets (.+?)\.$/,(m,c)=>{ const o=c.S.moon[c.S.night-1]; return o&&what(c.S,o.q)===m[1]&&same(o.g,letters(m[2]))&&(c.a.t==='lamp'?fresh(c).includes(o.q)||E.beam(c.a).includes(o.q):c.a.b===o.q)||o&&what(c.S,o.q)===m[1]&&same(o.g,letters(m[2]))&&boatsTo(c).includes(o.q); }],
  [/^You get it even when you leave the (.+)\.$/,(m,c)=>{ const o=c.S.moon[c.S.night-1], q=c.a.b; return o&&o.q===q&&what(c.S,q)==='the '+m[1]&&/moonlight/.test(c.why); }],
  [/^From there it can move on to (.+)\.$/,(m,c)=>E.NEXT[c.a.b].some(q=>what(c.S,q)===m[1])&&(E.ferryLeft(c.Z.P[c.w])>0||c.Z.P[c.w].lamps.some(l=>!l.u&&c.S.lay[l.p]==='ferry'))],
  [/^The moonlight there also gives you (.+)\.$/,(m,c)=>{ const o=c.S.moon[c.S.night-1]; return o&&o.q===c.a.q&&same(o.g,letters(m[1])); }],
  [/^(?:Your )?([^,]+?) also gives you (.+)\.$/,(m,c)=>E.powers(c.me).some(([id,p])=>(WORDS.src(id)===m[1])&&(c.S.ph==='lamp'?p.more&&p.more[0]===c.S.lay[c.a.p]&&same(p.more[1],letters(m[2])):c.Z.fx.some(e=>e.k==='gain'&&e.w===c.w&&e.src===id&&same(e.s,letters(m[2])))))],
  [/^Your boat is at the (.+)\.$/,(m,c)=>c.me.boats.some(b=>!b.u&&c.S.water[b.q]&&c.S.water[b.q].h===idOf(m[1]))],
  [/^You can build the (.+?) with your lamp at the Builder\.$/,(m,c)=>c.me.dock.includes(idOf(m[1]))&&c.me.lamps.some(l=>!l.u&&c.S.lay[l.p]==='build')],
  [/^After this you can’t pay for the (.+?) any more\.$/,(m,c)=>!missing(c.me,idOf(m[1]))&&!!missing(c.Z.P[c.w],idOf(m[1]))],
  [/^You can’t pay for it now, and on your dock it waits until you can\.$/,(m,c)=>!!missing(c.me,c.it)&&c.Z.P[c.w].dock.includes(c.it)],
  [/^You keep your goods tonight and can still build it on another night\.$/,(m,c)=>!missing(c.me,c.it)&&c.Z.P[c.w].dock.includes(c.it)],
  [/^You can build it later with a lamp at the Builder\.$/,(m,c)=>c.Z.P[c.w].dock.includes(c.it)],
  [/^You can put the (.+?) on your dock there\.$/,(m,c)=>room(c)&&c.S.water.some(x=>x&&x.h===idOf(m[1]))],
  [/^One of your powers moves the boat, so you need no lamp for it\.$/,(m,c)=>c.a.t==='ferry'&&E.ferryLeft(c.me)>0],
  [/^There it can take (.+?)(?: instead of (.+))?\.$/,(m,c)=>{ const h=c.S.water[c.a.b].h; return what(c.S,c.a.b)===m[1]&&(!m[2]||what(c.S,c.a.a)===m[2])&&(!h||room(c)||!missing(c.me,h)||tonightFor(c,h)); }],
  [/^You can put the (.+?) on your dock once you have (built|thrown away) the (.+)\.$/,(m,c)=>{ const d=idOf(m[3]), p=c.Z.P[c.w], dock=c.me.dock.includes(d)&&stands(c,'build'), sea=boatsTo(c).some(q=>c.S.water[q]&&c.S.water[q].h===d)&&(HOUSES[d].pw||{}).dock; return !room(c)&&c.S.water.some(x=>x&&x.h===idOf(m[1]))&&(m[2]==='built'?(dock||sea)&&E.free(c.S,p).length>0&&(!missing(c.me,d)||tonightFor(c,d)):dock); }],
  [/^It can take (.+?) there, and (.+)\.$/,(m,c)=>what(c.S,c.a.b)===m[1]&&useOK(m[2],c,from(c,c.a.b))],
  [/^You also go first tomorrow\.$/,(m,c)=>c.S.lay[c.a.p]==='bell'&&c.S.first===c.w&&!ends(c.S)],
  [/^You go first tomorrow, and without the bell (.+) would\.$/,(m,c)=>m[1]===c.N&&c.S.lay[c.a.p]==='bell'&&c.S.first===c.w&&!ends(c.S)],
  [/^You give (.+?) and get (.+)\.$/,(m,c)=>same(letters(m[1]),[...c.a.s].filter((_,i)=>i%2===0).join(''))&&same(letters(m[2]),[...c.a.s].filter((_,i)=>i%2).join(''))],
  [/^(?:After that you|You then) have (.+)\.$/,(m,c)=>same(letters(m[1]),L4.map(g=>g.repeat((c.left||c.Z.P[c.w])[g])).join(''))],
  [/^Goods you have at the end of the game give no points(, so you lose no points)?\.$/,(m,c)=>ends(c.S)],
  [/^You still have (.+?) after that\.$/,(m,c)=>E.stock(c.Z.P[c.w])===count(m[1])],
  [/^You get (\d) points? for (it|them)\.$/,(m,c)=>c.Z.P[c.w].s-c.me.s>=+m[1]&&RULE.sell[E.worth(c.a.s)]===+m[1]],
  [/^You get (.+?) for it, and (?:your dock is free again|(.+))\.$/,(m,c)=>c.a.r==='x'&&same(letters(m[1]),c.a.s)&&(!m[2]||useOK(m[2],c,[[c.a.s,c.a.s+extra(c,'build')]]))],
  [/^You can use it in a storm\.$/,()=>true], [/^It is of no use to you tonight\.$/,(m,c)=>c.a.r==='x'],
  [/^At the Market a pearl counts as 2 goods\.$/,()=>E.worth('p')===2],
  // when the turn is over
  [/^You can’t pay for the (.+?), and your dock is full\.$/,(m,c)=>!!missing(c.me,idOf(m[1]))&&c.me.dock.length>=E.dockOf(c.me)&&c.me.boats.some(b=>!b.u&&c.S.water[b.q].h===idOf(m[1]))],
  [/^You can’t pay for the (.+?), and this is the last night\.$/,(m,c)=>!!missing(c.me,idOf(m[1]))&&ends(c.S)],
  [/^Your island is full\.$/,(m,c)=>!E.free(c.S,c.me).length],
  [/^Your dock is empty, so the Builder gives nothing\.$/,(m,c)=>!c.me.dock.length], [/^You can’t pay for the (.+?) on your dock yet\.$/,(m,c)=>c.me.dock.includes(idOf(m[1]))&&!!missing(c.me,idOf(m[1]))],
  [/^You already have a shelter, and a second one isn’t possible\.$/,(m,c)=>c.me.bag===1], [/^You have no boat left that the Ferry could move\.$/,(m,c)=>!c.me.boats.some(b=>!b.u)],
  [/^You have too few goods to sell at the Market\.$/,(m,c)=>c.me.w+c.me.g+c.me.c+2*c.me.p<2], [/^Your goods are worth more to you if you keep them for buildings\.$/,(m,c)=>E.stock(c.me)>0&&!ends(c.S)],
  [/^You have no goods to swap at the (.+)\.$/,(m,c)=>c.me.w+c.me.g+c.me.c===0], [/^You need no swap at the (.+)\.$/,()=>true],
  [/^You can pay for tonight’s storm with your goods\. It costs (.+)\.$/,(m,c)=>E.stormAt(c.S,c.S.night)>=0&&costs(c.S,c.w,c.S.night)===m[1]&&!c.me.bag&&E.stock(c.me)>=+m[1][0]],
  // questions, storms, boats, keepers
  [/^You can’t pay for any of them now, and (your dock is full|this way your dock stays free)\.$/,(m,c)=>c.S.ask.h.every(h=>missing(c.me,h)||!E.free(c.S,c.me).length)&&(m[1]==='your dock is full')===(c.me.dock.length>=E.dockOf(c.me))],
  [/^You keep your goods for something better\.$/,()=>true],
  [/^You have (\d+) (wood|glass|coral|pearls?), more than of anything else\.$/,(m,c)=>{ const g=m[2][0]; return m[1]>0&&c.me[g]===+m[1]&&L4.every(x=>x===g||c.me[x]<c.me[g])&&[...c.a.s].every(x=>x===g); }],
  [/^You keep the goods to pay for the (.+?) on your dock\.$/,(m,c)=>c.me.dock.includes(idOf(m[1]))&&!missing(c.left,idOf(m[1]))],
  [/^You pay nothing for this storm\.$/,(m,c)=>c.a.s==='b'], [/^No more storms come after this one\.$/,(m,c)=>S_later(c.S)===0],
  [/^After that you have no shelter for the next storm\. It costs (.+)\.$/,(m,c)=>S_later(c.S)&&costs(c.S,c.w,S_later(c.S))===m[1]],
  [/^You have no points, so you lose nothing\.$/,(m,c)=>c.me.s===0], [/^You have only (\d) points?, so you lose no more than that\.$/,(m,c)=>c.me.s===+m[1]&&E.stormAsk(c.S,c.w).pts>c.me.s],
  [/^You keep all your goods for the next buildings\.$/,(m,c)=>c.a.s==='s'], [/^You keep your shelter for another storm\.$/,(m,c)=>c.me.bag&&S_later(c.S)>0], [/^You can collect goods again, but points are gone\.$/,(m,c)=>!ends(c.S)],
  [/^You keep your (\d+) points?\.$/,(m,c)=>c.me.s===+m[1]&&c.a.s!=='s'],
  [/^Your boat can take (it|them) there\.$/,(m,c)=>c.a.t==='boat'&&c.S.water[c.a.q].g!=null], [/^(.+) can’t send a boat there after that\.$/,(m,c)=>m[1]===c.N&&c.S.first===c.w&&E.crossings(c.S.P[c.o].lamps).includes(c.a.q)],
  [/^You (put back|pay) (.+)\.$/,(m,c)=>c.a.t===(m[1]==='pay'?'storm':'drop')&&same(letters(m[2]),c.a.s)], [/^Without this power, a pearl costs 1 wood, glass or coral there\.$/,(m,c)=>!!WORDS.keeperK(c.me.deal[c.a.i]).pw.dive],
  [/^At the start you also get (.+)\.$/,(m,c)=>same(letters(m[1]),WORDS.keeperK(c.me.deal[c.a.i]).start)]];
const uniqKinds=l=>new Set(l.map(h=>h[0])).size, S_later=S=>{ for(let n=S.night+1;n<=E.nights(S);n++) if(E.stormAt(S,n)>=0) return n; return 0; };
function truth(c,t){ if(c.S.ph==='keeper'){ const k=WORDS.keeperK(c.me.deal[c.a.i]); if(WORDS.parts(k.pw,c.S.x,true).some(([w,s])=>t===(w==='end'?'At the end you get '+s:s[0].toUpperCase()+s.slice(1)))) return 'yes'; }
  for(const [r,f] of says){ const m=r.exec(t); if(!m) continue; if(f(m,c)){ mark(r); return 'yes'; } c.no=String(r).slice(0,60); }
  // the bare use of goods, as a sentence of its own
  if(c.sets.length){ const u=t[0].toLowerCase()+t.slice(1,-1); if(useOK(u,c,c.sets)) return 'yes'; } return c.no?'false: '+c.no:'unknown'; }
const BAD=/undefined|NaN|null|\[object|[—–;]| - | {2}|\b(do|must|should|don’t|opposite|facing|mixed|deny|denies|tempo|value|setup|set-up|economy|resource|1 good|goods? to go|crossings?|tile|slot|plot|token|optimal|engine|synergy)\b/i;

// ---------- checking one list ----------
const src=(S,a)=>a.t==='lamp'||a.t==='place'?'p'+a.p:a.t==='take'||a.t==='boat'?'q'+a.q:a.t==='new'?a.r==='x'?'none':'n'+a.i:a.t==='storm'?a.s==='s'||a.s==='b'?a.s:'goods':J(a);
function labelOK(c,t){ const {S,a}=c, k=a.t==='place'?S.lay[a.p]:null, h=n=>HOUSES[n].name; let m;
  if((m=/^Lamp on the corner by the (.+)$|^Corner lamp by the (.+)$/.exec(t))) return a.t==='lamp'&&a.p>11&&E.beam({p:posOf(S,m[1]||m[2])})[0]===E.beam({p:a.p})[0]; if((m=/^Lamp on the (.+)$/.exec(t))) return a.t==='lamp'&&a.m==null&&posOf(S,m[1])===a.p; if((m=/^Lamp and mirror: (.+)$/.exec(t))) return a.m!=null&&posOf(S,m[1])===a.p;
  if((m=/^(Take|Choose|Pay|Put back|Sell) (.+)$/.exec(t))&&t!=='Take none of them'){ const l=letters(m[2]), n=count(m[2]); if(m[1]==='Take') return a.t==='take'&&c.sets.some(([s])=>same(s,l)); if(m[1]==='Pay'&&a.s==='s') return l&&l.length===Math.min(c.me.s,E.stormAsk(S,c.w).pts)&&/^s+$/.test(l); return n!=null?a.s.length===n:same(l,a.s); }
  if((m=/^Build the (.+)$/.exec(t))) return c.it===idOf(m[1])&&c.after!=null; if((m=/^(?:Put the (.+) on your dock|Dock: (.+))$/.exec(t))) return a.r==='s'&&c.it===idOf(m[1]||m[2]); if((m=/^Leave the (.+)$/.exec(t))) return a.r==='x'&&c.it===idOf(m[1]); if(t==='Take none of them') return a.t==='new'&&a.r==='x';
  if((m=/^(?:Move a boat to|Move boat:|Boat to) (.+)$/.exec(t))){ const q=a.t==='boat'?a.q:a.b; return [m[1],'the '+m[1]].includes(what(S,q))||count(m[1])===DRIFT[(S.water[q]||{}).g||0].length; }
  if((m=/^Swap (.+?)(?: for (.+))?$/.exec(t))){ const n=count(m[1]), g=k==='pearl'?a.s:[...a.s].filter((_,i)=>i%2===0).join(''), y=k==='pearl'?'p':[...a.s].filter((_,i)=>i%2).join(''), kinds=(s,z)=>J([...new Set([...z])].map(x=>GOODS[x]).sort())===J(split(s).sort()); return n!=null&&!m[2]?g.length===n:same(letters(m[1]),g)&&same(letters(m[2]),y)||kinds(m[1],g)&&kinds(m[2],y); }
  if((m=/^Throw away (?:the (.+)|the building)$/.exec(t))) return a.r==='x'&&k==='build'&&(!m[1]||t==='Throw away the building'||c.me.dock[a.i||0]===idOf(m[1]));
  if((m=/^(.+?): (?:take (.+)|turn over a card|look at 2 buildings)$/.exec(t))) return PLACES[k]&&PLACES[k].name===m[1]&&(!m[2]||(m[2]==='a shelter'?k==='shelter':placeGives(S,a.p).includes(letters(m[2]))));
  if(t==='End your turn') return a.t==='end'; if(t==='Use your shelter') return a.s==='b'; if(t==='Pay with points') return a.s==='s'&&c.me.s===0; if(a.t==='keeper'){ const x=WORDS.keeperK(c.me.deal[a.i]); return t===`${x.name}, the ${x.job}`; } return false; }
function check(S,list,N){ const p_=S.P[S.cur]; at_=`   [x${S.x} n${S.night} ${S.ph} ${S.cur}/${S.first}] has ${J([p_.w,p_.g,p_.c,p_.p,p_.s])} dock ${p_.dock} lamps ${p_.lamps.map(l=>(l.p<12?S.lay[l.p]:l.p)+(l.u?'*':'')+(l.m==null?'':'m'+l.m+l.d))} boats ${p_.boats.map(b=>b.q+(b.u?'*':''))}`; need(list.length>0&&list.length<=3,'number of ideas '+list.length); need(new Set(list.map(y=>src(S,y.a))).size===list.length,'two ideas are the same: '+list.map(y=>y.label).join(' / ')); need(new Set(list.map(y=>y.label)).size===list.length,'two labels are the same: '+list[0].label);
  list.forEach((y,i)=>{ const w=S.cur, a=y.a, no=E.why(S,a); need(!no,'not allowed: '+J(a)+' '+no); need(y.gap<=(S.ph==='keeper'?8:1.5)+1e-9&&y.gap>-1e-5,'too far behind '+y.gap); need(!i||y.gap>=list[i-1].gap-1e-5,'not in order');
    need(y.label.length<=34&&!/[{}<]/.test(y.label),'label: '+y.label); need(typeof y.why==='string'&&y.why.length>12,'no reason: '+y.label); need(Array.isArray(y.more)&&y.more.length<=3,'more: '+J(y.more)); need(new Set([y.why,...y.more]).size===y.more.length+1,'said twice: '+y.label);
    const Z=E.apply(S,a,true), me=S.P[w], n=E.built(Z.P[w]).length>E.built(me).length; let it=null; if(a.t==='take'&&S.water[a.q].h) it=S.water[a.q].h; if(a.t==='new'&&a.r!=='x') it=S.ask.h[a.i]; if(a.t==='place'&&S.lay[a.p]==='build') it=me.dock[a.i||0]; if(a.t==='boat'&&S.water[a.q].h) it=S.water[a.q].h;
    if(!it){ const m=/^Your beams then (?:also )?cross at the (.+?), /.exec(y.why)||y.more.map(t=>/^Your beams then (?:also )?cross at the (.+?), /.exec(t)).find(Boolean); if(m) it=idOf(m[1]); }
    const c={S,w,me,o:opp(w),a,Z,N,it,why:y.why,more:y.more,after:n?Z.P[w]:null,give:'',sets:[],left:Z.P[w]}; if(a.t==='storm'||a.t==='drop') c.left=a.s==='s'||a.s==='b'?{...me}:plus(me,'',a.s);
    if(a.t==='take'&&S.water[a.q].g!=null) c.sets=from(c,a.q).filter(([s])=>same(s,E.fill(DRIFT[S.water[a.q].g],a.s))); if(a.t==='pick'){ const s=E.fill(DRIFT[S.ask.g],a.s); let all=s; for(const [,p] of E.powers(me)) if(p.catch&&s.includes(p.catch[0])) all+=p.catch[1]; c.sets=[[s,all]]; }
    if(a.t==='boat') c.sets=from(c,a.q); if(a.t==='place'){ const k=S.lay[a.p]; if(k==='trade'){ c.give=[...a.s].filter((_,i)=>i%2===0).join(''); const s=[...a.s].filter((_,i)=>i%2).join(''); c.sets=[[s,s+extra(c,k)]]; } else if(k==='pearl'){ c.give=a.s||''; c.sets=[['p','p'+extra(c,k)]]; } else if(k==='bell'||a.r==='x') c.sets=[[a.s,a.s+extra(c,k)]]; else if(['wood','glass','coral'].includes(k)) c.sets=[[k[0],k[0]+extra(c,k)]]; }
    need(labelOK(c,y.label),'label says something else: '+y.label+' '+J(a));
    for(const t of [y.why,...y.more]){ told++; need(!BAD.test(t),'words: '+t); need(/^[A-Z{\d].*\.$/.test(t),'no whole sentence: '+t); need(t.length<150,'long: '+t); c.no=''; const r=truth(c,t); need(r==='yes',r+' <'+t+'> at '+y.label); }
    // nothing named that isn't on the table
    const seen=new Set([...S.water.filter(x=>x&&x.h).map(x=>x.h),...['A','B'].flatMap(z=>[...E.built(S.P[z]),...S.P[z].dock]),...(S.ask&&S.ask.h||[])]); if(S.ph!=='keeper') for(const h of E.HIDS) if([y.label,y.why,...y.more].some(t=>t.includes('the '+HOUSES[h].name)||t.includes('The '+HOUSES[h].name))) need(seen.has(h),'names a building nobody has seen: '+HOUSES[h].name); }); }

// ---------- games ----------
// a failure ends with an error: quit(1) gives exit code 0 in this jsc, and nobody would notice
function other(S){ const Y=E.clone(S), mix=l=>{ for(let i=l.length-1;i>0;i--){ const j=R(i+1); [l[i],l[j]]=[l[j],l[i]]; } }; mix(Y.deckG); mix(Y.deckH); Y.rnd=R(1e6); Y.moon.forEach((m,i)=>{ if(i>S.night){ m.q=R(9); m.g='wgcsp'[R(5)]; } }); Y.log=[]; Y.fx=[]; Y.v=0; return Y; }
const plain=l=>J(l.map(y=>[y.a,y.label,y.why,y.more])), forget=()=>AI.choose(E.newGame({gid:'z',x:0}),2);
for(let i=0;i<N_;i++){ const x=typeof XO!=='undefined'?XO:i<8?1<<i:i===8?0:i===9?255:R(256), style=i%3; let S=E.newGame({gid:'c'+i+(typeof SEED==='undefined'?'':SEED),x}), n=0;
  try{ while(!S.over){ const was=J(S), k=S.ph+(S.ask?'/'+S.ask.k:''), N=R(2)?{A:'Ana',B:'Ben'}:null, ctx=N?{me:S.cur,name:N,both:false}:undefined; phases[k]=(phases[k]||0)+1; positions++;
    const c=COACH.start(S,ctx); let t=Date.now(); need(c.step()===true,'one step isn\'t enough'); t=Date.now()-t; if(!(slow[k]>=t)) slow[k]=t; need(J(S)===was,'the table was changed'); check(S,c.list,N?N[opp(S.cur)]:'{them}'); lens[k]=lens[k]||[0,0,0,0]; lens[k][c.list.length]++;
    if(typeof SHOW!=='undefined') ex.push([k,S,c.list]);
    if(R(9)===0){ checked++; forget(); const q=COACH.start(other(S),ctx); q.step(); need(plain(q.list)===plain(c.list),'it saw something hidden'); forget(); const u=COACH.start(S,ctx); let p=Date.now(), w=0, g=0; for(;;){ const d=u.step(0), z=Date.now(); w=Math.max(w,z-p); p=z; if(d) break; need(++g<1e5,'never done'); } need(plain(u.list)===plain(c.list),'cutting the work changed the ideas'); piece=Math.max(piece,w); }
    // go on with an idea, with a strong move, or with anything at all
    const l=E.legal(S), a=style===0?c.list[R(3)===0?R(c.list.length):0].a:style===1?AI.choose(S,R(3)):R(8)?c.list[R(c.list.length)].a:l[R(l.length)]; S=E.apply(S,a,true); need(++n<900,'too long'); } }
  catch(e){ print('FAIL game',i,'x',x,'move',n,'night',S.night,S.ph,S.cur,e.message,e.stack&&!/isn|words|false|unknown/.test(e.message)?e.stack.split('\n').slice(0,4).join(' | '):''); const p=S.P[S.cur]; print(E.words('w'.repeat(p.w)+'g'.repeat(p.g)+'c'.repeat(p.c)+'p'.repeat(p.p)),'dock',p.dock.map(h=>HOUSES[h].name),'lamps',J(p.lamps.map(l=>[l.p<12?S.lay[l.p]:l.p,l.u||0,l.m])),'boats',J(p.boats)); throw new Error('coach_test failed'); } }
for(const k of ['keeper','lamp','boat','take','take/any','take/new','drop','storm']) need(phases[k]||N_<10||typeof XO!=='undefined','never saw '+k);      // XO: the same options in every game, so some phases can't come up
if(typeof SHOW!=='undefined'){ const by={}; for(const e of ex) (by[e[0]]=by[e[0]]||[]).push(e); const keys=Object.keys(by); let shown=0; while(shown<SHOW){ const k=keys[shown%3===2?R(keys.length):R(2)?Math.max(0,keys.indexOf('lamp')):Math.max(0,keys.indexOf('take'))], [,S,l]=by[k][R(by[k].length)], p=S.P[S.cur];
  print(`\n[${WORDS.chosen(S.x).join(', ')||'base game'}, night ${S.night}, ${k}] You have ${E.words('w'.repeat(p.w)+'g'.repeat(p.g)+'c'.repeat(p.c)+'p'.repeat(p.p))}, ${p.s} points${p.dock.length?', on your dock: '+p.dock.map(h=>HOUSES[h].name).join(', '):''}${p.bag?', a shelter':''}.`); for(const y of l){ if(shown++>=SHOW) break; print(`  ${y.label}\n    ${y.why}${y.more.map(t=>'\n      . '+t).join('')}`); } } }
print('positions',positions,'sentences',told,'kinds of sentence seen',Object.keys(forms).length,'of',says.length+uses.length,'checked twice',checked); if(typeof ALL!=='undefined') for(const [r] of [...says,...uses]) if(!forms[String(r).slice(0,90)]) print('not seen:',String(r).slice(0,90));
if(typeof LIST!=='undefined'){ const l=Object.values(faults).sort((a,b)=>b[0]-a[0]); for(const [n,m] of l.slice(0,LIST)) print(n,m); if(l.length){ print('coach: '+l.length+' KINDS OF FAULT'); throw new Error('coach_test failed'); } }
print('ideas in a list',J(lens)); print('slowest, ms',J(slow),'longest piece',piece); print('coach: fine');
