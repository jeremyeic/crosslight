// Games between computer players, one JSON line per game (tools/match.py starts this and adds the lines up).
// Head: const FROM, GAMES, LV=[level, level], XO=options (-1: another mix every game), PATCH=function run before the first game, TA/TB=other weights for either side.
// Every deal is played twice with the seats swapped.
const from_=typeof FROM==='undefined'?0:FROM, games_=typeof GAMES==='undefined'?10:GAMES, lv_=typeof LV==='undefined'?[2,2]:LV, xo_=typeof XO==='undefined'?0:XO;
if(typeof PATCH!=='undefined') PATCH(); const base_={...AI.T}, weigh=t=>{ Object.assign(AI.T,base_,t||{}); };
// (two equal players would play the same game twice, so they get two different tables instead)
const same_=lv_[0]===lv_[1]&&typeof TA==='undefined'&&typeof TB==='undefined';
for(let i=from_;i<from_+games_;i++) for(let swap=0;swap<2;swap++){
  const x=xo_<0?(i*37+11)%256:xo_, who=w=>(w==='A')===!swap?0:1; let S=E.newGame({gid:'m'+i+(same_&&swap?'b':''),x}); const f=S.first, r={i,x,swap,first:who(f),nights:0,use:[{},{}],lamps:[{},{}],gain:[{},{}],drop:[0,0],stormG:[0,0],stormS:[0,0],stormB:[0,0],few:[0,0],seenH:{},cross:[0,0],boatH:[0,0],boatG:[0,0],built:[[],[]],swing:[]};
  const val=(w,s)=>{ let v=0; for(const c of s) v+=c==='s'?1:c==='p'?2:1; return v; };
  while(!S.over){ const w=S.cur, k=who(w); if(typeof TA!=='undefined'||typeof TB!=='undefined') weigh(k?(typeof TB==='undefined'?null:TB):(typeof TA==='undefined'?null:TA));
    const a=AI.choose(S,lv_[k]), was=S.ph, n0=S.night; if(!a||E.why(S,a)) throw new Error('game '+i+' x '+x+': '+JSON.stringify(a)+' '+E.why(S,a));
    if(was==='lamp'&&a.p<12){ const n=S.lay[a.p]; r.lamps[k][n]=(r.lamps[k][n]||0)+1; if(S.P.A.lamps.length+S.P.B.lamps.length===0){ (r.lead=r.lead||{})[n]=(r.lead[n]||0)+1; } }
    const T=E.apply(S,a,true);
    for(const e of T.fx){ const q=e.w?who(e.w):0; if(e.k==='place') r.use[q][e.n]=(r.use[q][e.n]||0)+1; if(e.k==='gain'){ const s=e.src==null?'?':String(e.src), t=s.endsWith('@')?'place':s[0]==='k'?'keeper':s==='moon'?'moon':/^\d/.test(s)?'boat':'house'; r.gain[q][t]=(r.gain[q][t]||0)+val(e.w,e.s); }
      if(e.k==='lose'){ if(e.src==='drop') r.drop[q]+=e.s.length; if(e.src==='storm'){ if(e.s[0]==='s') r.stormS[q]+=e.s.length; else r.stormG[q]+=e.s.length; } } if(e.k==='sheltered') r.stormB[q]++; if(e.k==='take'){ if(e.x.h) r.boatH[q]++; else r.boatG[q]++; } if(e.k==='build') r.built[q].push([e.id,T.night,e.r]); }
    if(was==='lamp'&&T.ph!=='lamp') for(const z of ['A','B']){ const n=E.crossings(T.P[z].lamps).length; r.cross[who(z)]+=Math.min(2,n); if(n<2) r.few[who(z)]++; }
    if(was==='lamp'&&S.P.A.lamps.length+S.P.B.lamps.length===0) for(const q of S.water) if(q&&q.h) r.seenH[q.h]=(r.seenH[q.h]||0)+1;
    S=T; if(S.night!==n0||S.over){ r.nights=n0; } }
  const o=S.over; r.win=o.win?who(o.win):-1; r.score=[0,1].map(k=>{ const z=who('A')===k?'A':'B', c=o[z]; return {...c,powers:c.powers.reduce((t,p)=>t+p[1],0),pw:c.powers}; }); r.keeper=[0,1].map(k=>S.P[who('A')===k?'A':'B'].keeper); r.deal=[0,1].map(k=>S.P[who('A')===k?'A':'B'].deal); print(JSON.stringify(r)); }
