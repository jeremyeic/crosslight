// ===== AI: the computer player. It knows only what a player knows, and the same table always gets the same move. =====
// How it thinks: plan() says what a player could make of a set of lamps and boats tonight (what to take, build, swap, sell, and what the island and the store are worth
// afterwards). Three lamps are only a few hundred different sets, so in the lamp phase every set is judged once for both players, and then the placing is played out to the
// end with those numbers. Work is counted in positions, never in time: step(ms) only cuts it into pieces.
const AI = (() => {
const {RULE,HOUSES,DRIFT,NEXT,FACING,STORMS,GOALS,KEEPERS,BASIC} = E, opp = E.opp, GI = {w:0,g:1,c:2,p:3,s:4,'?':5}, LET = 'wgcp';
// What things are worth, in points. Set by hand, and corrected where owners of a building won more or less often than expected (notes/ai.md).
const pow = (x,n) => { let v=1; while(n-->0) v*=x; return v; };                          // not Math.pow: its last digit differs from browser to browser
const T = {
  good:.62, pearl:1.25, late:[0,.45,.75,.92,1], more:[1,1,.96,.9,.8,.65,.5,.4,.32,.25,.2,.15],   // a good; its share of that with 0, 1, 2.. nights left; the 1st, 2nd.. of one sort
  rate:.8, alike:.62, mixed:.84, open:.55,                                                         // buildings a night; chance that each missing plot of a street still fits; an empty street
  first:.35, bag:.8, dock:.5, lamp:.5, swap:.12, place:{bell:.55,glass:.33,wood:.3,coral:.33,pearl:.42,trade:.22,look:.33,sell:.38}, cheap:.65, built:.55, save:.55, lastStorm:.5, plain:.4, night:.9, fog:.06, face:.25, ferry:.6, docks:.05, room:.3, goal:.55, mirror:1.2, deny:1};
// The three opponents. noise: how far its judgement may be off, in points. blind: sees neither storms coming nor what a power is worth later. deep: plays the placing out to the end.
const LEVELS = [{noise:1.1,blind:1,deep:0,deny:0},{noise:.8,blind:0,deep:1,deny:1},{noise:0,blind:0,deep:1,deny:1}];

// ---------- dice of its own, seeded only from what lies open ----------
function dice(seed){ let a=seed|0; return n=>{ a=(a+0x6D2B79F5)|0; let t=Math.imul(a^(a>>>15),a|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296*n; }; }
const seen = S => { const q=p=>[p.w,p.g,p.c,p.p,p.s,p.isle,p.dock,p.bag,p.mirrors,p.keeper,p.deal,p.lamps,p.boats,p.goal]; return JSON.stringify([S.x,S.night,S.first,S.cur,S.ph,S.fog,S.lay,S.water,S.storms,S.goals,S.ask,S.bell,q(S.P.A),q(S.P.B)]); };
// The same table with everything a player can't know taken away: both piles in an order of its own, other dice, only tonight's and tomorrow's moon
function hide(S){ const X=E.copy(S,true), d=dice(E.seedOf(seen(S))), mix=l=>{ l.sort((a,b)=>a<b?-1:a>b?1:0); for(let i=l.length-1;i>0;i--){ const j=Math.floor(d(i+1)); [l[i],l[j]]=[l[j],l[i]]; } return l; };
  mix(X.deckG); mix(X.deckH); X.rnd=Math.floor(d(1e9)); X.moon=S.moon.map((m,i)=>i===S.night-1||i===S.night?m:null); return X; }

// ---------- lamps as geometry: a variant is a place, perhaps with a mirror ----------
const VARS=[...Array(16).keys()].map(p=>({p})), VAT=[...Array(16)].map(()=>[]), PAIR=new Map();
for(let p=0;p<16;p++) for(const m of E.beam({p})) for(const d of ['l','r']) if(E.beam({p,m,d}).length>E.beam({p}).indexOf(m)+1){ VAT[p].push(VARS.length); VARS.push({p,m,d}); }
const varOf = l => l.m==null?l.p:VARS.findIndex(v=>v.p===l.p&&v.m===l.m&&v.d===l.d);
const pair = (a,b) => { const k=a<b?a*128+b:b*128+a; let m=PAIR.get(k); if(m==null){ m=0; for(const q of E.crossings([VARS[a],VARS[b]])) m|=1<<q; PAIR.set(k,m); } return m; };
const cross = l => { let m=0; for(let i=0;i<l.length;i++) for(let j=0;j<i;j++) m|=pair(l[i],l[j]); return m; };
const bits = m => { const o=[]; for(let i=0;m;i++,m>>=1) if(m&1) o.push(i); return o; };

// ---------- one table, looked at from both sides ----------
const COST={}; for(const h of E.HIDS){ const t=[0,0,0,0]; for(const x of HOUSES[h].cost) t[GI[x]]++; COST[h]=t; }
function make(S,L){
  const C={S,L,n:0,t:T,inf:{A:new Map(),B:new Map()},K:{A:E.kinds(S.P.A),B:E.kinds(S.P.B)},lookM:{A:new Map(),B:new Map()},gainM:{A:new Map(),B:new Map()}}, size=E.plots(S).reduce((a,b)=>a+b,0);
  C.size=size; C.plots=E.plots(S); const gone=w=>size-E.built(S.P[w]).length; C.all=E.nights(S);
  // nights left after tonight; a nearly full island ends the game sooner
  C.left=Math.max(0,Math.min(C.all-S.night,Math.min(gone('A'),gone('B'))/1.15)); const lf=C.left, f=lf>=4?1:T.late[Math.floor(lf)]+(T.late[Math.min(4,Math.floor(lf)+1)]-T.late[Math.floor(lf)])*(lf-Math.floor(lf)); C.f=f;
  const table=u=>{ const o=[0]; for(let i=0;i<40;i++) o.push(o[i]+u*(T.more[i]||.1)); return o; }; C.gv=[table(T.good*f),table(T.good*f),table(T.good*f),table(T.pearl*f)]; C.last=lf<=0;
  C.storm=E.stormAt(S,S.night)>=0?STORMS[S.storms[E.stormAt(S,S.night)]][1]:null; if(L.blind) C.storm=null;
  // storms after tonight: what each would cost, roughly
  C.later=S.storms.map((id,i)=>[(i+1)*3,STORMS[id][1]]).filter(x=>x[0]>S.night&&x[0]<=S.night+C.left+.99);
  const st=C.later.map(([n,q])=>Math.min(q.pts,q.n*T.good*1.1)*(n>=C.all?T.lastStorm:1)); C.bagV=L.blind?.3:st.length?T.bag*Math.max(...st.slice(0,2)):0;
  C.saveV=k=>T.save*st.reduce((a,v,i)=>a+Math.min(v,k*T.good*1.1),0);
  // what may still come out of the piles
  const open=new Set([...S.water.filter(q=>q&&q.h).map(q=>q.h),...(S.ask&&S.ask.h||[]),...S.outH]); for(const w of 'AB'){ for(const h of E.built(S.P[w])) open.add(h); for(const h of S.P[w].dock) open.add(h); }
  C.unseenH=E.HIDS.filter(h=>(E.on(S,'far')||!HOUSES[h].far)&&!open.has(h)); if(C.unseenH.length<2) C.unseenH=C.unseenH.concat(S.outH);
  const og=new Set([...S.outG,...S.water.filter(q=>q&&q.g!=null).map(q=>q.g),...(S.ask&&S.ask.g!=null?[S.ask.g]:[])]); C.unseenG=DRIFT.map((_,i)=>i).filter(i=>!og.has(i)); if(!C.unseenG.length) C.unseenG=S.outG.slice();
  C.moon=S.moon[S.night-1]||null;
  // the end comes at once when somebody fills their island: then the other's store is worth nothing any more
  C.endB={A:0,B:0}; for(const w of 'AB'){ const p=S.P[w], g=[p.w,p.g,p.c,p.p]; let v=0; for(let i=0;i<4;i++) v+=C.gv[i][Math.min(40,g[i])]; C.endB[opp(w)]=v; }
  C.base={}; for(const w of 'AB') C.base[w]=info(C,w,S.P[w].isle); C.drift={}; for(const w of 'AB') C.drift[w]=driftV(C,w);
  return C; }

// ---------- what an island is worth: points, streets, powers, with what may still come ----------
function streetV(C,l,r,B,left){ const size=C.plots[r], m=size-l.length; if(!m){ const n=new Set(l.map(x=>x[0])).size; return n===1?RULE.same[r]:n===size?RULE.mixed[r]:0; } if(C.last||B<=0) return 0;
  const n=new Set(l.map(x=>x[0])).size, soon=Math.max(0,Math.min(1,(B-m+1.2)/2)), t=C.t; if(!l.length) return soon*t.open*RULE.mixed[r]*pow(t.mixed,m); let v=0; if(n===1) v=RULE.same[r]*pow(t.alike,m); if(n===l.length) v=Math.max(v,RULE.mixed[r]*pow(t.mixed,m))+(n===1&&l.length===1?.15:0); return soon*v; }
function info(C,w,isle){ const key=isle.map(r=>r.join('')).join('|'); let I=C.inf[w].get(key); if(!I) C.inf[w].set(key,I=judge(C,w,isle)); return I; }
function judge(C,w,isle){
  const S=C.S, p=S.P[w], t=C.t, l=isle.flat(), n=l.length, left=C.size-n, full=!left, last=C.last||full, B=last?0:Math.min(left,t.rate*C.left), Lf=last?0:C.left, u=t.good*C.f, K={h:0,b:0,w:0,g:0,t:0}; for(const id of l) K[id[0]]++;
  const I={isle,n,full,cheap:[],built:[],row:[],catch:[],more:{},room:RULE.store,docks:RULE.dock,saves:0,leftP:0,leftA:0,fog:0,face:0,ferry:0,dive:0,kids:new Map(),look:'',v:0}; let v=0;
  const pw=[]; for(const id of l){ v+=HOUSES[id].pts; if(HOUSES[id].pw) pw.push(HOUSES[id].pw); } if(p.keeper!=null) pw.push(KEEPERS.find(k=>k.id===p.keeper).pw);
  for(let r=0;r<isle.length;r++) v+=streetV(C,isle[r],r,B,left);
  // how many more of each kind: a player builds more of what already pays
  const like={h:1,b:1,w:1,g:1,t:.8}; for(const x of pw){ if(x.per) like[x.per[0]]+=.8; if(x.cheap) like[x.cheap[0]]+=.4; if(x.pair){ like[x.pair[0]]+=.3; like[x.pair[1]]+=.3; } if(x.most) like[x.most[0]]+=.3; if(x.built) like[x.built[0]]+=.3; } for(const r of isle) if(r.length&&new Set(r.map(x=>x[0])).size===1) like[r[0][0]]+=.3*r.length;
  const all=like.h+like.b+like.w+like.g+like.t, more=k=>B*like[k]/all, g$=s=>{ let a=0; for(const x of s) a+=x==='s'?1:x==='p'?t.pearl*C.f:u; return a; };
  for(const x of pw){
    if(x.cheap) I.cheap.push(x.cheap); if(x.built) I.built.push(x.built); const row=x.row&&[Math.min(x.row[0],C.plots.length-1),x.row[1]]; if(row) I.row.push(row); if(x.catch) I.catch.push(x.catch); if(x.more) (I.more[x.more[0]]=I.more[x.more[0]]||[]).push(x.more[1]);
    if(x.store) I.room+=x.store; if(x.dock) I.docks+=x.dock; if(x.shelter) I.saves+=x.shelter; if(x.fog) I.fog=1; if(x.face) I.face=1; if(x.ferry) I.ferry+=x.ferry; if(x.dive) I.dive=1;
    if(C.L.blind&&!last){ v+=.4; continue; }
    if(x.night) v+=x.night.length*u*t.night*Lf; if(x.cheap) v+=more(x.cheap[0])*u*t.cheap; if(x.built) v+=more(x.built[0])*g$(x.built[1])*t.built; if(row) v+=Math.max(0,Math.min(C.plots[row[0]]-isle[row[0]].length,B*.45))*g$(row[1]);
    if(x.catch) v+=Lf*(x.catch[0]==='p'?.12:x.catch[0]==='s'?.15:.3)*g$(x.catch[1]); if(x.more) v+=Lf*(t.place[x.more[0]]||.3)*g$(x.more[1]); if(x.store) v+=Math.min(1,Lf/4)*t.room; if(x.dock) v+=Lf*t.docks; if(x.shelter) v+=last?0:C.saveV(x.shelter);
    if(x.fog) v+=Lf*t.fog; if(x.face) v+=Lf*t.face; if(x.ferry) v+=Lf*t.ferry;
    if(x.per) v+=(K[x.per[0]]+more(x.per[0]))*x.per[1]; if(x.full){ let f=0; for(let r=0;r<isle.length;r++){ const m=C.plots[r]-isle[r].length; f+=m?Math.max(0,Math.min(1,(B-m+1)/2.5))*.8:1; } v+=f*x.full; }
    if(x.plain){ const q=l.reduce((a,h)=>a+(HOUSES[h].pw?0:1),0)+B*t.plain; v+=last?Math.floor(x.plain*q):x.plain*q-(x.plain<1?.2:0); }
    if(x.all){ let miss=0; for(const k in K) if(!K[k]) miss++; v+=miss?(B>=miss?pow(.78,miss)*Math.min(1,(B-miss+1)/2)*x.all:0):x.all; }
    if(x.most){ const d=K[x.most[0]]-C.K[opp(w)][x.most[0]]; v+=x.most[1]*(last?(d>0?1:0):Math.max(.05,Math.min(.95,.42+.22*d))); }
    if(x.pair) v+=x.pair[2]*Math.min(K[x.pair[0]]+more(x.pair[0])*.8,K[x.pair[1]]+more(x.pair[1])*.8);
    if(x.left){ if(x.left[0]==='p'){ I.leftP+=x.left[1]; if(!last) v+=.5; } else { I.leftA+=x.left[1]; if(!last) v+=1.3; } } }
  I.look=full?'full':I.cheap.map(c=>c.join('')).sort().join('');                            // what the worth of new buildings depends on, for lookV's memory
  I.v=v+(full&&!C.last?C.endB[w]:0); I.last=last; return I; }
const kid = (C,w,I,id,r) => { const k=id+r; let x=I.kids.get(k); if(!x){ const isle=I.isle.slice(); isle[r]=isle[r].concat(id); I.kids.set(k,x=info(C,w,isle)); } return x; };
function costOf(I,id){ const c=COST[id]; if(!I.cheap.length) return c; let o=c; for(const [k,g] of I.cheap) if(k===id[0]&&o[GI[g]]>0){ if(o===c) o=c.slice(); o[GI[g]]--; } return o; }

// ---------- goods: g is [wood, glass, coral, pearls, points, goods of any sort] ----------
const put = (g,s) => { for(const x of s) g[GI[x]]++; };
const last1 = (C,g,i) => C.gv[i][g[i]]-C.gv[i][g[i]-1];                                  // what the last one of a sort is worth
function least(C,g,k){ let b=-1, v=1e9; for(let i=0;i<k;i++) if(g[i]>0){ const x=last1(C,g,i); if(x<v-1e-9){ v=x; b=i; } } return b; }
function settle(C,g){ while(g[5]>0){ g[5]--; let b=0, v=-1; for(let i=0;i<3;i++){ const x=C.gv[i][g[i]+1]-C.gv[i][g[i]]; if(x>v+1e-9){ v=x; b=i; } } g[b]++; } }
function goodsV(C,I,g){ if(I.last) return (g[0]+g[1]+g[2]+g[3])*.02+I.leftP*g[3]+I.leftA*Math.floor((g[0]+g[1]+g[2]+g[3])/3); return C.gv[0][g[0]]+C.gv[1][g[1]]+C.gv[2][g[2]]+C.gv[3][g[3]]; }
// the end of the turn: too many goods go back, tonight's storm is paid in the cheapest way
function finish(C,w,I,g,dock,bag,noStorm){
  settle(C,g); let n=g[0]+g[1]+g[2]+g[3]; while(n>I.room){ const i=I.last?(g[0]?0:g[1]?1:g[2]?2:3):least(C,g,4); g[i]--; n--; }
  let v=I.v+goodsV(C,I,g)+g[4]; if(bag&&!I.last) v+=C.bagV*(I.saves>8?0:I.saves?.6:1); for(const id of dock) v+=dockV(C,w,id);
  if(C.storm&&!noStorm){ const n=Math.max(0,C.storm.n-I.saves), pts=Math.max(0,C.storm.pts-I.saves); if(n&&pts){ let c=Math.min(g[4],pts); if(bag) c=Math.min(c,I.last?0:C.bagV); const q=payGoods(C,I,g,n,C.storm.same&&n>1,C.storm.mix&&n>1); if(q<c) c=q; v-=c; } }
  if(C.S.goals.length) v+=goalsV(C,w,I,g); return v; }
function payGoods(C,I,g,n,same,mix){ const c=(i,k)=>I.last?.02*k+(i===3?I.leftP*k:0):C.gv[i][g[i]]-C.gv[i][g[i]-k]; let best=1e9;
  // a pearl stands in for any good
  if(same){ for(let i=0;i<3;i++){ const k=Math.min(g[i],n); if(g[3]>=n-k) best=Math.min(best,c(i,k)+c(3,n-k)); } return best; } if(mix){ const l=[]; for(let i=0;i<3;i++) if(g[i]) l.push(c(i,1)); l.sort((a,b)=>a-b); const k=Math.min(n,l.length); if(g[3]<n-k) return 1e9; let s=c(3,n-k); for(let i=0;i<k;i++) s+=l[i]; return s; }
  if(g[0]+g[1]+g[2]+g[3]<n) return 1e9; const h=g.slice(); let s=0; for(let k=0;k<n;k++){ let i; if(I.last) i=h[0]?0:h[1]?1:h[2]?2:3; else i=least(C,h,4); s+=I.last?.02+(i===3?I.leftP:0):last1(C,h,i); h[i]--; } return s; }
function goalsV(C,w,I,g){ let v=0; const S=C.S, p={isle:I.isle,w:g[0],g:g[1],c:g[2],p:g[3]}; for(const q of S.goals){ if(q.by.includes(w)) continue; const n=RULE.goal[q.by.length]; if(n==null) continue; const [a,b]=GOALS[q.k].now(p,S); v+=a>=b?n:I.last?0:n*C.t.goal*pow(a/b,3)*Math.min(1,C.left/3); } return v; }
// the most a building could bring this player, before its price
function gainOf(C,w,id){ const m=C.gainM[w]; let v=m.get(id); if(v==null){ const I=C.base[w]; v=-9; for(let r=0;r<I.isle.length;r++) if(I.isle[r].length<C.plots[r]){ let x=kid(C,w,I,id,r).v-I.v; for(const [q,s] of I.row) if(q===r) for(const y of s) x+=y==='s'?1:C.t.good*C.f; if(x>v) v=x; } const pw=HOUSES[id].pw; let e=0; if(pw&&pw.now) e+=pw.now.length; for(const [k,s] of I.built) if(k===id[0]) for(const y of s) v+=y==='s'?1:C.t.good*C.f; v+=e*C.t.good*C.f; m.set(id,v); } return v; }
const priceOf = (C,w,id) => { const c=costOf(C.base[w],id); return ((c[0]+c[1]+c[2])*C.t.good+c[3]*C.t.pearl)*C.f; };
const dockV = (C,w,id) => C.last||C.left<.8?0:Math.max(0,C.t.dock*(gainOf(C,w,id)-priceOf(C,w,id)*.85-C.t.lamp)*Math.min(1,C.left/2)+.1);
// the Post Office: the better of two buildings nobody has seen yet
function lookV(C,w,I,g,dock){ const k=g[0]+','+g[1]+','+g[2]+','+g[3]+','+g[5]+(dock.length<I.docks?'d':'')+I.look, m=C.lookM[w]; let v=m.get(k); if(v!=null) return v; const l=[], room=dock.length<I.docks, free=I.n<C.size;
  for(const id of C.unseenH){ let x=room?dockV(C,w,id):0; if(free){ const c=costOf(I,id); let miss=0, s=0; for(let i=0;i<3;i++){ if(c[i]>g[i]) miss+=c[i]-g[i]; s+=C.gv[i][g[i]]-C.gv[i][Math.max(0,g[i]-c[i])]; } if(miss<=g[5]&&c[3]<=g[3]){ s+=miss*C.t.good*C.f+C.gv[3][g[3]]-C.gv[3][g[3]-c[3]]; x=Math.max(x,gainOf(C,w,id)-s); } } l.push(Math.max(0,x)); }
  l.sort((a,b)=>b-a); const n=l.length; v=0; if(n<2) v=l[0]||0; else for(let i=0;i<n-1;i++) v+=l[i]*(n-1-i)*2/(n*(n-1)); m.set(k,v); return v; }
function driftV(C,w){ const I=C.base[w], p=C.S.P[w], g0=[p.w,p.g,p.c,p.p]; let v=0; for(const i of C.unseenG){ const g=[g0[0],g0[1],g0[2],g0[3],0,0]; let c=DRIFT[i]; for(const [x,s] of I.catch) if(c.includes(x)) c+=s; put(g,c); settle(C,g); v+=g[4]; if(!I.last) for(let k=0;k<4;k++) v+=C.gv[k][Math.min(40,g[k])]-C.gv[k][Math.min(40,g0[k])]; } return C.unseenG.length?v/C.unseenG.length:0; }

// ---------- a plan for tonight: the best use of these lamps (keys of places) and boats (squares) ----------
function plan(C,w,I,g0,dock,bag,lamps,boats){
  C.n++; const g=g0.slice(), S=C.S, t=C.t; let add=0, trade=0, pearl=0, sell=0, yard=0, look=0; const H=[], more=(k,g)=>{ const l=I.more[k]; if(l) for(const s of l) put(g,s); };
  for(const k of lamps) switch(k){ case 'wood': g[0]++; more(k,g); break; case 'glass': g[1]++; more(k,g); break; case 'coral': g[2]++; more(k,g); break; case 'drift': add+=C.drift[w]; more(k,g); break;
    case 'bell': g[5]++; if(!C.last) add+=w===S.first?t.first:.05; more(k,g); break; case 'shelter': if(!bag){ bag=1; more(k,g); } break; case 'trade': trade=1; break; case 'pearl': if(I.dive){ g[3]++; more(k,g); } else pearl=1; break; case 'sell': sell=1; break; case 'build': yard=1; break; case 'look': look=1; break; }
  for(const q of boats){ const x=S.water[q]; if(!x) continue; if(C.moon&&C.moon.q===q) put(g,C.moon.g); if(x.g!=null){ let c=DRIFT[x.g]; for(const [y,s] of I.catch) if(c.includes(y)||c.includes('?')&&BASIC.includes(y)) c+=s; put(g,c); } else H.push(x.h); }
  let best=-1e9;
  const end=(I,g,dock,trade,pearl)=>{ let v=add; g=g.slice(); if(trade&&g[0]+g[1]+g[2]+g[5]>0){ if(!I.last) v+=t.swap; more('trade',g); }
    if(pearl){ settle(C,g); const i=least(C,g,3); if(i>=0){ const l=I.more.pearl, x=C.gv[3][g[3]+1]-C.gv[3][g[3]]-last1(C,g,i); if(l||x>0||I.last&&I.leftP){ g[i]--; g[3]++; more('pearl',g); } } }
    if(look) v+=lookV(C,w,I,g,dock), more('look',g);
    if(!sell){ v+=finish(C,w,I,g,dock,bag); if(v>best) best=v; return; }
    settle(C,g); let x=finish(C,w,I,g.slice(),dock,bag), a=g; for(const n of [2,4]){ a=a.slice(); let k=0, bad=0; while(k<2){ let i=-1, y=1e9; for(let j=0;j<4;j++) if(a[j]>0&&(j<3||k===0)){ const z=I.last?(j===3?.03+I.leftP:.02):last1(C,a,j)/(j===3?1.999:1); if(z<y){ y=z; i=j; } } if(i<0){ bad=1; break; } a[i]--; k+=i===3?2:1; } if(bad) break; const b=a.slice(); b[4]+=RULE.sell[n]; more('sell',b); x=Math.max(x,finish(C,w,I,b,dock,bag)); }
    v+=x; if(v>best) best=v; };
  const rec=(I,g,dock,done,trade,pearl,yard)=>{ end(I,g,dock,trade,pearl);
    for(let i=0;i<H.length;i++) if(!(done&(1<<i))){ tryBuild(I,g,dock,done|(1<<i),trade,pearl,yard,H[i],dock); if(dock.length<I.docks&&!C.last) rec(I,g,dock.concat(H[i]),done|(1<<i),trade,pearl,0); }
    if(yard) for(const id of dock){ const d=dock.filter(x=>x!==id); tryBuild(I,g,d,done,trade,pearl,0,id); if(!done){ const h=g.slice(); h[5]++; rec(I,h,d,done,trade,pearl,0); } } };
  const tryBuild=(I,g,dock,done,trade,pearl,yard,id)=>{ if(I.n>=C.size) return; const c=costOf(I,id), h=g.slice(); if(c[3]>h[3]){ if(!pearl||c[3]>h[3]+1) return; let b=-1, y=0; for(let i=0;i<3;i++) if(h[i]-c[i]>y){ y=h[i]-c[i]; b=i; } if(b<0){ if(h[5]>0) h[5]--; else return; } else h[b]--; h[3]++; more('pearl',h); pearl=0; }
    let miss=0, spare=0; for(let i=0;i<3;i++){ if(h[i]<c[i]) miss+=c[i]-h[i]; else spare+=h[i]-c[i]; } const k=Math.min(miss,h[5]); miss-=k; if(miss){ if(!trade||miss>RULE.swaps||miss>spare) return; trade=0; }
    h[5]-=k; h[3]-=c[3]; for(let i=0;i<3;i++) h[i]=Math.max(0,h[i]-c[i]); if(miss){ let m=miss; while(m--){ const i=least(C,h,3); h[i]--; } more('trade',h); }
    let br=-1, bv=-1e9; for(let r=0;r<I.isle.length;r++) if(I.isle[r].length<C.plots[r]){ let v=kid(C,w,I,id,r).v; for(const [q,s] of I.row) if(q===r) v+=s==='s'?1:t.good*C.f; if(v>bv){ bv=v; br=r; } }
    const pw=HOUSES[id].pw; if(pw&&pw.now) put(h,pw.now); for(const [q,s] of I.built) if(q===id[0]) put(h,s); for(const [q,s] of I.row) if(q===br) put(h,s); rec(kid(C,w,I,id,br),h,dock,done,trade,pearl,yard); };
  rec(I,g,dock,0,trade,pearl,yard&&dock.length?1:0); return best; }
// The same with the Ferry (the place, and powers): that many times a boat may first move to a square next to it
function sail(C,w,I,g,dock,bag,lamps,boats,power,taken){ let v=plan(C,w,I,g,dock,bag,lamps,boats), n=power+(lamps.includes('ferry')?1:0), at=boats; while(n-->0){ const l=[]; let to=null; for(let i=0;i<at.length;i++) for(const q of NEXT[at[i]]) if(!at.includes(q)&&!taken.includes(q)&&C.S.water[q]) l.push([roughly(C,w,q)-roughly(C,w,at[i]),i,q]); l.sort((a,b)=>b[0]-a[0]||a[2]-b[2]);
    for(const [,i,q] of l.slice(0,3)){ const b=at.slice(); b[i]=q; const x=plan(C,w,I,g,dock,bag,lamps,b); if(x>v){ v=x; to=b; } } if(!to) break; at=to; } return v; }
// a quick first idea of what a square is worth to a player
function roughly(C,w,q){ const x=C.S.water[q]; if(!x) return 0; let v=C.moon&&C.moon.q===q?.8:0; if(x.g!=null){ for(const y of DRIFT[x.g]) v+=y==='s'?1:y==='p'?C.t.pearl*C.f:C.t.good*C.f; return v; } return v+Math.max(.05,.7*(gainOf(C,w,x.h)-priceOf(C,w,x.h))); }
const bagOf = p => [p.w,p.g,p.c,p.p,p.s,0];
// what the table is worth to w from here to the end of their turn, with the lamps and boats that are still unused
function rest(C,X,w){ const p=X.P[w], D=X===C.S?C:{...C,S:X}; return sail(D,w,info(C,w,p.isle),bagOf(p),p.dock,p.bag,p.lamps.filter(l=>!l.u&&l.p<12).map(l=>X.lay[l.p]),p.boats.filter(b=>!b.u).map(b=>b.q),E.ferryLeft(p),[...X.P.A.boats,...X.P.B.boats].map(b=>b.q)); }

// ---------- placing lamps ----------
const count=m=>{ let n=0; for(;m;m&=m-1) n++; return n; }, FACE=RULE.faceFrom||0;     // FACE: how many lamps must stand before one may face the other player's (with the power)
// What each set of lamps is worth, counted once. Kept for the rest of the night: the numbers don't depend on where lamps stand
let kept={key:'',C:null};
function nightly(S,L){ const q=p=>[p.w,p.g,p.c,p.p,p.s,p.isle,p.dock,p.bag,p.keeper], key=JSON.stringify([LEVELS.indexOf(L),T,S.x,S.night,S.first,S.lay,S.water,S.storms,S.goals,S.outG,S.outH,S.moon[S.night-1],q(S.P.A),q(S.P.B)]); if(kept.key!==key){ const C=make(S,L); C.sets={A:new Map(),B:new Map()}; kept={key,C}; } return kept.C; }
// a set of places with these crossings: {v, b}: its worth, and the squares its boats go to
function setV(C,w,places,x){ const k=places*512+x; let e=C.sets[w].get(k); if(e) return e; const S=C.S, p=S.P[w], I=C.base[w], lamps=bits(places).filter(q=>q<12).map(q=>S.lay[q]), sq=bits(x), g=bagOf(p); let v=-1e9, b=0;
  const go=l=>{ const y=sail(C,w,I,g,p.dock,p.bag,lamps,l,I.ferry,[]); if(y>v+1e-9){ v=y; b=0; for(const q of l) b|=1<<q; } };
  if(sq.length<=RULE.boats) go(sq); else { const o=sq.map(q=>[roughly(C,w,q),q]).sort((a,b)=>b[0]-a[0]||a[1]-b[1]).slice(0,4).map(x=>x[1]); for(let i=0;i<o.length;i++) for(let j=0;j<i;j++) go([o[j],o[i]]); }
  C.sets[w].set(k,e={v,b,x}); return e; }
// w has these variants and will add these places: the best they come to, with at most one more mirror
function withMirrors(C,w,fixed,add,mirrors){ let pl=0; for(const v of fixed) pl|=1<<VARS[v].p; for(const p of add) pl|=1<<p; const x0=cross(fixed.concat(add)); let e=setV(C,w,pl,x0); if(!mirrors||!add.length) return e; const seen=new Map(), val=x=>bits(x).map(q=>roughly(C,w,q)).sort((a,b)=>b-a).slice(0,RULE.boats).reduce((a,b)=>a+b,0), v0=val(x0);
  for(let i=0;i<add.length;i++) for(const v of VAT[add[i]]){ const x=cross(fixed.concat(add.map((p,j)=>j===i?v:p))); if(x!==x0&&!seen.has(x)){ const y=val(x); if(y>v0+.4) seen.set(x,y); } }
  for(const [x] of [...seen].sort((a,b)=>b[1]-a[1]||a[0]-b[0]).slice(0,2)){ const f=setV(C,w,pl,x); if(f.v-C.t.mirror>e.v) e={v:f.v-C.t.mirror,b:f.b,x}; } return e; }

// Every lamp there could be with its worth, best first: [{a, v}]. A generator: it hands back control after every small piece of work
function* lamps(S,L){
  const C=nightly(S,L), w=S.cur, o=opp(w), first=S.first, fixed={A:S.P.A.lamps.map(varOf),B:S.P.B.lamps.map(varOf)}, mask={A:0,B:0}, have={A:S.P.A.mirrors,B:S.P.B.mirrors}; for(const s of 'AB') for(const v of fixed[s]) mask[s]|=1<<VARS[v].p;
  const N=E.on(S,'corners')?16:12, fogOk={A:C.base.A.fog,B:C.base.B.fog}, faceOk={A:C.base.A.face,B:C.base.B.face}, can=(s,p,me,ot)=>!((me|ot)>>p&1)&&(p!==S.fog||fogOk[s])&&(!(ot>>FACING[p]&1)||faceOk[s]&&count(me)>=FACE);
  // every set each player can still end up with
  const tab={A:new Map(),B:new Map()}, names={A:fixed.A,B:fixed.B};
  function* fill(s,fix,base,t){ const n=RULE.lamps-fix.length, l=[]; for(let p=0;p<N;p++) if(can(s,p,mask[s]|base,mask[opp(s)])) l.push(p); const out=[]; const go=(i,a)=>{ out.push(a); if(a.length<n) for(let j=i;j<l.length;j++) go(j+1,a.concat(l[j])); }; go(0,[]);
    for(const a of out){ if(a.length<n&&a.length<n-1) continue; let m=mask[s]|base; for(const p of a) m|=1<<p; t.set(m,withMirrors(C,s,fix,a,have[s])); yield; } }
  yield* fill('A',fixed.A,0,tab.A); yield* fill('B',fixed.B,0,tab.B);
  const get=(s,m)=>{ let e=tab[s].get(m); if(!e){ const add=bits(m&~mask[s]); tab[s].set(m,e=withMirrors(C,s,fixed[s],add,have[s])); } return e; };
  // both sets are full: who gets what. Where both want a boat on one square, the player who goes first has it
  const clash=new Map();
  const both=(ma,mb,my)=>{ const a=first==='A'?ma:mb, b=first==='A'?mb:ma, ea=first===w&&my?my.get(a)||get(first,a):get(first,a), sec=opp(first); let eb=sec===w&&my?my.get(b)||get(sec,b):get(sec,b);
    if(ea.b&eb.b){ const k=(b*512+eb.x)*512+ea.b; let f=clash.get(k); if(!f){ f=setV(C,sec,b,eb.x&~ea.b); clash.set(k,f); } eb=f; } return first==='A'?[ea,eb]:[eb,ea]; };
  // how promising a place is for each, to look at good ones first
  const hope={A:Array(16).fill(-99),B:Array(16).fill(-99)}; for(const s of 'AB') for(const [m,e] of tab[s]) for(const p of bits(m&~mask[s])) if(e.v>hope[s][p]) hope[s][p]=e.v;
  const order={}; for(const s of 'AB') order[s]=[...Array(N).keys()].filter(p=>hope[s][p]>-99).sort((a,b)=>hope[s][b]-hope[s][a]||a-b);
  // first moves: every place; with a mirror only where it makes a crossing worth having
  let roots=order[w].filter(p=>can(w,p,mask[w],mask[o])&&!E.lampWhy(S,w,{p})).map(p=>({a:{t:'lamp',p},v:0,p,var:p})); if(!roots.length) roots=E.lampSpots(S,w).map(p=>({a:{t:'lamp',p},v:0,p,var:p}));
  if(have[w]&&fixed[w].length){ const l=[]; for(const {p} of roots) for(const v of VAT[p]){ const x=cross(fixed[w].concat(v))&~cross(fixed[w].concat(p)); if(!x) continue; const y=bits(x).reduce((a,q)=>Math.max(a,roughly(C,w,q)),0); l.push([y,v]); } l.sort((a,b)=>b[0]-a[0]||a[1]-b[1]);
    for(const [,v] of l.slice(0,L.deep?8:4)) roots.push({a:{t:'lamp',p:VARS[v].p,m:VARS[v].m,d:VARS[v].d},v:0,p:VARS[v].p,var:v,my:new Map()}); }
  for(const r of roots) if(r.my) yield* fill(w,fixed[w].concat(r.var),1<<r.p,r.my);
  const TT=new Map(); let my=null;
  const next=(ma,mb,s)=>{ const oo=opp(s), me=s==='A'?ma:mb, ot=s==='A'?mb:ma; const free=(x,a,b)=>{ if(count(a)>=RULE.lamps) return false; for(let p=0;p<N;p++) if(can(x,p,a,b)) return true; return false; }; return free(oo,ot,me)?oo:free(s,me,ot)?s:null; };
  const wide=L.deep?(N>12?9:12):0;
  // alpha-beta, always as A minus B
  const ab=(ma,mb,s,lo,hi)=>{ if(!s){ const [a,b]=both(ma,mb,my); return a.v-b.v; } const key=ma*65536+mb, k=TT.get(key); if(k){ if(k.f===0) return k.v; if(k.f===1){ if(k.v>=hi) return k.v; } else if(k.v<=lo) return k.v; }
    const me=s==='A'?ma:mb, ot=s==='A'?mb:ma, l=order[s]; let v=s==='A'?-1e9:1e9, n=0, a=lo, b=hi; C.n++;
    for(let i=0;i<l.length&&n<wide;i++){ const p=l[i]; if(!can(s,p,me,ot)) continue; n++; const na=s==='A'?ma|1<<p:ma, nb=s==='A'?mb:mb|1<<p, x=ab(na,nb,next(na,nb,s),a,b); if(s==='A'){ if(x>v) v=x; if(v>a) a=v; } else { if(x<v) v=x; if(v<b) b=v; } if(a>=b) break; }
    if(!n){ const [x,y]=both(ma,mb,my); v=x.v-y.v; } TT.set(key,{v,f:v<=lo?-1:v>=hi?1:0}); return v; };
  const sign=w==='A'?1:-1;
  // a look at one half-finished set: the best and the next best it can still become, while the other's lines are closed
  const half=(s,me,ot,t)=>{ const top=[-1e9,-1e9,-1e9]; const T=t||tab[s]; for(const [m,e] of T){ if((m&me)!==me||count(m)<Math.min(RULE.lamps,3)) continue; let ok=1; for(let x=m&~me;x;x&=x-1){ const p=31-Math.clz32(x&-x); if(!can(s,p,me,ot)){ ok=0; break; } } if(!ok) continue; const v=e.v; if(v>top[0]){ top[2]=top[1]; top[1]=top[0]; top[0]=v; } else if(v>top[1]){ top[2]=top[1]; top[1]=v; } else if(v>top[2]) top[2]=v; } if(top[0]<-1e8) return get(s,me).v; for(let i=1;i<3;i++) if(top[i]<-1e8) top[i]=top[i-1]-1; const left=RULE.lamps-count(me); return left<=0?top[0]:left===1?top[0]*.7+top[1]*.3:top[0]*.45+top[1]*.3+top[2]*.25; };
  if(!L.deep){ for(const r of roots){ const me=mask[w]|1<<r.p; r.v=half(w,me,mask[o],r.my)-(r.my?C.t.mirror:0)-L.deny*half(o,mask[o],me); yield; } }
  else { let best=-1e9;                                                                  // best: from w's side
    for(const r of roots){ my=r.my||null; if(my) TT.clear(); const ma=mask.A|(w==='A'?1<<r.p:0), mb=mask.B|(w==='B'?1<<r.p:0), cost=r.my?C.t.mirror:0, s=next(ma,mb,w), lim=best+cost-(L.gap||.6); let v;
      if(!s||s===w) v=sign*ab(ma,mb,s,-1e9,1e9);
      else { v=1e9; const me=w==='A'?ma:mb, ot=w==='A'?mb:ma; for(const p of order[o]){ if(!can(o,p,ot,me)) continue; const na=o==='A'?ma|1<<p:ma, nb=o==='A'?mb:mb|1<<p, lo=w==='A'?lim:-v, hi=w==='A'?v:-lim; const x=sign*ab(na,nb,next(na,nb,o),lo,hi); if(x<v) v=x; yield; if(v<=lim) break; } if(v>1e8) v=sign*ab(ma,mb,null,-1e9,1e9); }
      r.v=v-cost; if(r.v>best) best=r.v; if(my) TT.clear(); yield; } }
  // for the ideas: how each good first move goes on when both place well (line), and what it takes away from the other player's best set (shut)
  if(L.line){ const top=Math.max(...roots.map(r=>r.v)), open=(s,me,ot)=>{ let b=null; for(const [m,e] of tab[s]){ if((m&me)!==me||b&&e.v<=b.v) continue; let ok=1; for(const p of bits(m&~me)) if(!can(s,p,me,ot)) ok=0; if(ok) b={m,v:e.v,b:e.b}; } return b||{m:me,v:get(s,me).v,b:0}; }, was=open(o,mask[o],mask[w]);
    for(const r of roots) if(r.v>=top-L.gap){ my=r.my||null; if(my) TT.clear(); let ma=mask.A|(w==='A'?1<<r.p:0), mb=mask.B|(w==='B'?1<<r.p:0), s=next(ma,mb,w); const me=w==='A'?ma:mb;
      while(s){ let to=null, v=0, n=0; for(const p of order[s]){ if(n>=wide) break; if(!can(s,p,s==='A'?ma:mb,s==='A'?mb:ma)) continue; n++; const na=s==='A'?ma|1<<p:ma, nb=s==='A'?mb:mb|1<<p, x=(s==='A'?1:-1)*ab(na,nb,next(na,nb,s),-1e9,1e9); if(!to||x>v+1e-9){ v=x; to=[na,nb]; } yield; } if(!to) break; s=next(to[0],to[1],s); [ma,mb]=to; }
      const [a,b]=both(ma,mb,my), now=open(o,mask[o],me); r.line={A:{m:ma,b:a.b,x:a.x,v:a.v},B:{m:mb,b:b.b,x:b.x,v:b.v}}; r.shut={v:was.v-now.v,m:was.m,b:was.b}; if(my) TT.clear(); yield; } }
  return roots.map(r=>r.line?{a:r.a,v:r.v,line:r.line,shut:r.shut}:{a:r.a,v:r.v}); }

// ---------- everything else ----------
const SWAP=(()=>{ const one=['wg','wc','gw','gc','cw','cg'], out=[], go=(i,s)=>{ if(s) out.push(s); if(s.length<2*RULE.swaps) for(let j=i;j<6;j++) go(j,s+one[j]); }; go(0,''); return out.filter(s=>{ const a=[...s].filter((_,i)=>i%2===0), b=[...s].filter((_,i)=>i%2); return !a.some(x=>b.includes(x)); }); })();
const SELL=(()=>{ const o=[]; for(let p=0;p<3;p++) for(let w=0;w<5;w++) for(let g=0;g<5;g++) for(let c=0;c<5;c++) if(RULE.sell[2*p+w+g+c]) o.push('w'.repeat(w)+'g'.repeat(g)+'c'.repeat(c)+'p'.repeat(p)); return o; })();
// what could be done now, sure gains first: on a tie the first one is taken
function uses(S){ const w=S.cur, p=S.P[w], I=E.free(S,p), out=[], ok=a=>{ if(!E.why(S,a)) out.push(a); }, late=[];
  if(S.ask) return E.legal(S); for(const l of p.lamps) if(!l.u&&l.p<12&&S.lay[l.p]==='drift') return [{t:'place',p:l.p}];
  for(const l of p.lamps) if(!l.u&&l.p<12&&['wood','glass','coral','shelter'].includes(S.lay[l.p])) ok({t:'place',p:l.p});
  for(const b of p.boats) if(!b.u){ const x=S.water[b.q]; if(x&&x.g!=null) for(const s of E.picks(E.asks(DRIFT[x.g]))) ok({t:'take',q:b.q,s}); }
  for(const l of p.lamps){ if(l.u||l.p>11) continue; const a={t:'place',p:l.p}; switch(S.lay[l.p]){ case 'look': ok(a); break; case 'pearl': if(E.has(p,'dive').length){ ok(a); break; } // falls through
    case 'bell': for(const s of BASIC) late.push({...a,s}); break; case 'trade': for(const s of SWAP) late.push({...a,s}); break; case 'sell': for(const s of SELL) late.push({...a,s}); break;
    case 'build': p.dock.forEach((_,i)=>{ for(const r of I) ok({...a,i,r}); for(const s of BASIC) late.push({...a,i,r:'x',s}); }); break; case 'ferry': for(const b of p.boats) if(!b.u) for(const q of NEXT[b.q]) ok({...a,a:b.q,b:q}); } }
  if(E.ferryLeft(p)>0) for(const b of p.boats) if(!b.u) for(const q of NEXT[b.q]) ok({t:'ferry',a:b.q,b:q});
  for(const b of p.boats) if(!b.u){ const x=S.water[b.q]; if(x&&x.h){ for(const r of I) ok({t:'take',q:b.q,r}); ok({t:'take',q:b.q,r:'s'}); late.push({t:'take',q:b.q,r:'x'}); } }
  for(const a of late) ok(a); out.push({t:'end'}); return out; }
function* turn(S,L){ const w=S.cur, C=make(S,L), out=[], p=S.P[w];
  if(S.ph==='boat'){ // which crossings: what the boats bring me, and what stays for the other
    const x=E.boatSpots(S,w), mine=p.boats.map(b=>b.q), lk=s=>S.P[s].lamps.filter(l=>l.p<12).map(l=>S.lay[l.p]), o=opp(w), q=S.P[o], val=(s,l)=>sail(C,s,C.base[s],bagOf(S.P[s]),S.P[s].dock,S.P[s].bag,lk(s),l,C.base[s].ferry,[]), n=RULE.boats-mine.length, theirs=w===S.first?E.crossings(q.lamps):[];
    const against=l=>{ if(!theirs.length||!L.deny) return 0; const f=theirs.filter(q=>!l.includes(q)); if(f.length===theirs.length) return 0; const top=f.map(q=>[roughly(C,o,q),q]).sort((a,b)=>b[0]-a[0]||a[1]-b[1]).slice(0,RULE.boats).map(x=>x[1]); return val(o,top); }, all=theirs.length?val(o,theirs.map(q=>[roughly(C,o,q),q]).sort((a,b)=>b[0]-a[0]||a[1]-b[1]).slice(0,RULE.boats).map(x=>x[1])):0;
    for(const a of x){ let v=-1e9; const more=n>1?x.filter(b=>b!==a):[null]; for(const b of more){ const l=mine.concat(a,b==null?[]:b), y=against(l), z=val(w,l)+(y?L.deny*(all-y):0); if(z>v) v=z; yield; } out.push({a:{t:'boat',q:a},v}); } return out; }
  if(S.ph==='drop'){ for(const a of E.legal(S)){ const g=bagOf(p); for(const x of a.s) g[GI[x]]--; out.push({a,v:finish(C,w,C.base[w],g,p.dock,p.bag)}); if(out.length%8===0) yield; } return out; }
  if(S.ph==='storm'){ for(const a of E.legal(S)){ const g=bagOf(p); let bag=p.bag; if(a.s==='b') bag=0; else if(a.s==='s') g[4]-=Math.min(g[4],E.stormAsk(S,w).pts); else for(const x of a.s) g[GI[x]]--; out.push({a,v:finish(C,w,C.base[w],g,p.dock,bag,true)}); if(out.length%8===0) yield; } return out; }
  for(const a of uses(S)){ let v;
    if(a.t==='end') v=finish(C,w,C.base[w],bagOf(p),p.dock,p.bag);
    else if(a.t==='place'&&S.lay[a.p]==='drift') v=0; else if(a.t==='place'&&S.lay[a.p]==='look') v=rest(C,S,w)+1e-6;     // turned-over cards come first: nothing else has to wait for them
    else { const X=E.apply(S,a,true); v=rest(C,X,w)+X.P[w].goal-p.goal; }                                              // a goal reached by this very move is paid already: the rest no longer counts it
    out.push({a,v}); yield; }
  return out; }
// The keepers, by how often they won with the proposed numbers (notes/ai.md). Measure again when their gifts or powers change
const KEEP={a:58,1:55,9:55,4:52,3:52,5:51,b:51,6:50,2:49,7:48,8:46,0:46};

// ---------- the player ----------
function* think(S0,L){ const S=hide(S0), l=[];
  if(S.ph==='keeper'){ S.P[S.cur].deal.forEach((k,i)=>l.push({a:{t:'keeper',i},v:KEEP[k]})); return l; }
  if(S.ph==='take'&&!S.ask&&!E.open(S.P[S.cur])) return [{a:{t:'end'},v:0}];
  return S.ph==='lamp'?yield* lamps(S,L):yield* turn(S,L); }
// job: {step(ms) -> done, list: every sensible move with its worth, best first}
// level: 0 to 2, or settings of one's own (the ideas ask for more than a move)
function job(S,level){ const L=typeof level==='object'?level:LEVELS[Math.max(0,Math.min(2,level|0))], it=think(S,L), o={list:null,pieces:0,step(ms){ if(o.list) return true; const end=ms==null?Infinity:Date.now()+ms; for(;;){ const r=it.next(); o.pieces++; if(r.done){ r.value.forEach((x,i)=>{ x.i=i; }); o.list=r.value.sort((a,b)=>b.v-a.v||a.i-b.i); return true; } if(Date.now()>=end) return false; } }}; return o; }
// A weaker player sees every move's worth a little wrong, the same way every time it sees the same table
function pick(S,l,L){ if(!L.noise||l.length<2||S.ph==='drop') return l[0].a; const d=dice(E.seedOf(seen(S)+'~')), n=S.ph==='lamp'?L.noise:L.noise*.35; let b=null, v=-1e9; for(const x of l){ const y=x.v+(d(1)+d(1)-1)*n; if(y>v){ v=y; b=x; } } return b.a; }
function start(S,level){ const L=LEVELS[Math.max(0,Math.min(2,level|0))], j=job(S,level), o={best:null,step(ms){ if(o.best) return true; if(!j.step(ms)) return false; o.best=pick(S,j.list,L); return true; }}; return o; }
function choose(S,level){ const o=start(S,level); o.step(); return o.best; }
return {T,LEVELS,KEEP,start,choose,job,make,hide,plan,rest,info,gainOf,priceOf,roughly,seen};
})();
