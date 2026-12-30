// Both players use their lamps and boats at the same time. Whatever the order in time, the night must end exactly as if the first player had done everything first, then the second.
// In every night of random games the second player's moves are made ahead, mixed at random with the first player's, taken back now and then, and put in their place when the first player has finished.
// Checked for each move made ahead: it still fits, it gives the second player the very same things, and it shows the same events as it did when it was made.
const N = typeof GAMES==='undefined'?600:GAMES; let rnd=typeof SEED==='undefined'?4711:SEED; const R=n=>{ rnd=(Math.imul(rnd,1103515245)+12345)|0; return ((rnd>>>8)%n); };
const need=(c,m)=>{ if(!c) throw new Error(m); }, J=JSON.stringify, o=E.opp;
const things=(S,w)=>{ const p=S.P[w]; return J([p.w,p.g,p.c,p.p,p.s,p.isle,p.dock,p.bag,p.mirrors,p.keeper,p.ferried,p.lamps.map(l=>[l.p,l.m,l.d,!!l.u]),p.boats.map(b=>[b.q,!!b.u])]); };
const events=fx=>J(fx.filter(f=>!['turn','done','goal','dawn','storm','spared','night','over'].includes(f.k)).map(f=>({...f})));
const pick=(S,ok)=>{ let l=E.legal(S); if(ok) l=l.filter(ok); need(l.length,'nothing to do in '+S.ph+(S.ask?'/'+S.ask.k:'')); const k=l.length>1?l.filter(a=>a.t!=='end'||R(10)===0):l, z=k.length?k:l; return z[R(z.length)]; };
const c={together:0,boats:0,pile:0,ahead:0,back:0,doneFirst:0,late:0,held:0,blocked:0,bonusKept:0,bonusLost:0};
for(let i=0;i<N;i++){ const x=i%4===0?0:R(E.OPTMAX+1), gid='b'+i; let S=E.newGame({gid,x}), n=0, seen='';
  try{ while(!S.over){ need(n++<900,'too long');
    if(S.ph==='take'&&S.key!==seen){ seen=S.key; if(S.apart) c[S.apart]++; }
    if(!E.both(S)){ S=E.apply(S,pick(S)); continue; }
    c.together++; const w=S.first, z=o(w), night=S.night; let X=E.early(S); need(X.cur===z||X.done,'whose turn is played ahead');
    const Q=[];                                                                            // {a, before: goal points, after: the things, fx}
    const again=T=>{ let r; for(let j=0;j<=Q.length;j++){ r=E.ahead(T,Q.slice(0,j).map(m=>m.a)); need(r.n===j,'a move made ahead stopped fitting: '+J(Q[j-1])); if(j) need(things(r.X,z)===Q[j-1].after,'the first player changed what the second has'); } return r.X; };
    for(let k=0;E.both(S);k++){ need(k<400,'the night never ends'); const v=R(5);
      if(!X.done&&v<2){ if(E.mover(S,w)&&E.mover(X,z)) c.held++; const a=pick(X), Y=E.apply(X,a); Q.push({a,after:things(Y,z),fx:events(Y.fx),goal:Y.fx.filter(f=>f.k==='goal'),add:Y.P[z].goal-X.P[z].goal}); X=Y; c.ahead++; }
      else if(v===2&&Q.length&&R(3)===0){ Q.pop(); X=again(S); c.back++; }
      else { const F=E.fuse(S,X); need(things(F,w)===things(S,w)&&things(F,z)===things(X,z),'the table both see'); const a=pick(S,a=>{ const no=E.crossed(S,X,a); if(no){ need(a.t==='ferry'||a.t==='place'&&S.lay[a.p]==='ferry','only a boat may be in the way: '+J(a)+' '+no); c.blocked++; } return !no; }); S=E.apply(S,a); if(E.both(S)) X=again(S); } }
    if(X.done) c.doneFirst++; else c.late++;
    // the first player has finished: now the second player's moves take their place
    if(!Q.length) continue; need(S.night===night&&S.ph==='take'&&S.cur===z,'it should be the second player’s turn');
    const was=S.P[z].goal; let sure=0, more=0;
    Q.forEach((m,j)=>{ const no=E.why(S,m.a); need(!no,'no longer fits: '+J(m.a)+' '+no); const T=E.apply(S,m.a), last=j===Q.length-1&&X.done;
      need(events(T.fx)===m.fx||last&&events(T.fx).startsWith(m.fx.slice(0,-1)),'other events: '+m.fx+' '+events(T.fx)); if(!last) need(things(T,z)===m.after,'other things'); sure+=m.add; for(const f of m.goal) more+=f.more;
      if(last) need(T.ph!=='take'||T.night>night||T.over,'the night should be over'); S=T; });
    const got=S.P[z].goal-was; if(!X.done||S.night===night||S.over){ need(got>=sure&&got<=sure+more,`goal points ${got}, said ${sure} to ${sure+more}`); } if(more) c[got>sure?'bonusKept':'bonusLost']++;
  } }catch(e){ print('game',gid,'x',x,'move',n,'night',S.night,S.ph,'apart',S.apart,e.message,e.stack&&e.stack.split('\n').slice(0,4).join(' | ')); quit(1); } }
print('games',N,J(c)); for(const k of ['together','boats','pile','ahead','back','doneFirst','late','held','bonusKept']) need(c[k]>0||N<300,'never happened: '+k); print('both: fine');
