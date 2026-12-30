// The computer player: every move it makes is allowed, in every phase and any mix of options; it can't see hidden things; the work can be cut anywhere.
// tests/run.sh ai_test.js "const GAMES=60;" ai.js
const N=typeof GAMES==='undefined'?60:GAMES; let rnd=777; const R=n=>{ rnd=(Math.imul(rnd,1103515245)+12345)|0; return (rnd>>>8)%n; };
const need=(c,m)=>{ if(!c) throw new Error(m); }, J=JSON.stringify, phases={}, slow={}, most={}; let moves=0, checked=0, piece=0;
// the same table with everything hidden changed: other piles, other dice, another moon later on, another history
function other(S){ const X=E.clone(S), mix=l=>{ for(let i=l.length-1;i>0;i--){ const j=R(i+1); [l[i],l[j]]=[l[j],l[i]]; } }; mix(X.deckG); mix(X.deckH); X.rnd=R(1e6); X.moon.forEach((m,i)=>{ if(i>S.night){ m.q=R(9); m.g='wgcsp'[R(5)]; } }); X.log=[]; X.fx=[]; X.v=0; return X; }
for(let i=0;i<N;i++){
  const x=i<8?1<<i:i===8?0:i===9?255:R(256), lv=[i%3,(i+1+(i>>2))%3]; let S=E.newGame({gid:'t'+i,x}), n=0;
  try{ while(!S.over){
    const l=lv[S.cur==='A'?0:1], was=J(S), k=S.ph+(S.ask?'/'+S.ask.k:''); phases[k]=(phases[k]||0)+1;
    const j=AI.start(S,l); let t=Date.now(); need(j.step()===true,'one step isn\'t enough'); t=Date.now()-t; const a=j.best; need(a,'no move'); need(!E.why(S,a),'not allowed: '+J(a)+' '+E.why(S,a)); need(J(S)===was,'the table was changed');
    if(!(slow[k]>=t)) slow[k]=t;
    if(R(6)===0){ checked++;
      AI.choose(E.newGame({gid:'z',x:0}),2);                                             // forget what was kept
      need(J(AI.choose(other(S),l))===J(a),'it saw something hidden');
      AI.choose(E.newGame({gid:'z',x:0}),2); const q=AI.start(S,l); let c=0, p=Date.now(), w=0; for(;;){ const d=q.step(0); const z=Date.now(); w=Math.max(w,z-p); p=z; c++; if(d) break; need(c<1e5,'never done'); } need(J(q.best)===J(a),'cutting the work changed the move'); piece=Math.max(piece,w); if(!(most[k]>=c)) most[k]=c; }
    S=E.apply(S,a,true); n++; moves++; need(n<700,'too long'); } }
  catch(e){ print('game',i,'x',x,'levels',J(lv),'move',n,'night',S.night,S.ph,e.message,e.stack&&e.stack.split('\n').slice(0,5).join(' | ')); quit(1); } }
for(const k of ['keeper','lamp','boat','take','take/any','take/new','drop','storm']) need(phases[k],'never saw '+k);
print('moves',moves,'phases',J(phases)); print('checked twice',checked,'most pieces',J(most)); print('slowest decision, ms',J(slow),'longest piece',piece); print('ai: fine');
