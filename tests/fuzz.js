// Random games with every mix of options: nothing crashes, nothing gets stuck, no card is lost, legal() and why() agree.
const N = typeof GAMES==='undefined'?600:GAMES; let rnd=12345; const R=n=>{ rnd=(Math.imul(rnd,1103515245)+12345)|0; return ((rnd>>>8)%n); };
const need=(c,m)=>{ if(!c) throw new Error(m); };
let moves=0, nights={}, ends={}, phases={}, longest=0, fxk={};
for(let i=0;i<N;i++){
  const x=i%3===0?0:R(E.OPTMAX+1), gid='f'+i; let S=E.newGame({gid,x}), n=0; const cards=S.deckH.length+S.water.filter(q=>q.h).length, list=[];
  try{ while(!S.over){
    const l=E.legal(S); need(l.length,'no legal move in '+S.ph); phases[S.ph+(S.ask?'/'+S.ask.k:'')]=(phases[S.ph+(S.ask?'/'+S.ask.k:'')]||0)+1;
    let l2=l.length>1?l.filter(a=>a.t!=='end'||R(12)===0):l; if(!l2.length) l2=l; const a=l2[R(l2.length)]; need(!E.why(S,a),'legal but refused: '+JSON.stringify(a)); const was=JSON.stringify(S);
    const T=E.apply(S,a); need(JSON.stringify(S)===was,'apply changed its input'); list.push(a); S=T; n++; moves++; for(const f of S.fx) fxk[f.k]=(fxk[f.k]||0)+1; need(n<900,'too long');
    for(const w of 'AB'){ const p=S.P[w]; for(const g of 'wgcps') need(p[g]>=0&&Number.isInteger(p[g]),'bad '+g); need(p.boats.length<=2&&p.lamps.length<=3,'too many'); need(p.dock.length<=E.dockOf(p),'dock'); }
    const h=S.deckH.length+S.outH.length+S.water.filter(q=>q&&q.h).length+(S.ask&&S.ask.h?S.ask.h.length:0)+['A','B'].reduce((t,w)=>t+E.built(S.P[w]).length+S.P[w].dock.length,0); need(h===cards,`cards ${h} of ${cards}`);
    const all=[...S.deckH,...S.outH,...S.water.filter(q=>q&&q.h).map(q=>q.h),...(S.ask&&S.ask.h||[]),...E.built(S.P.A),...E.built(S.P.B),...S.P.A.dock,...S.P.B.dock]; need(new Set(all).size===all.length,'a card twice');
    if(S.ph==='lamp') for(const w of 'AB') need(S.P[w].boats.length===0,'boats at dusk');
  } }catch(e){ print('game',gid,'x',x,'move',n,'night',S.night,S.ph,e.message,e.stack&&e.stack.split('\n').slice(0,4).join(' | ')); quit(1); }
  // the same moves give the same game
  let T=E.newGame({gid,x}); for(const a of list) T=E.apply(T,a,true); need(JSON.stringify({...T,log:0,fx:0})===JSON.stringify({...S,log:0,fx:0}),'replay differs');
  nights[S.night]=(nights[S.night]||0)+1; const by=E.built(S.P.A).length+'/'+E.built(S.P.B).length; longest=Math.max(longest,n);
  need(S.over.A.sum===E.score(S,'A').sum,'score'); }
print('games',N,'moves',moves,'nights',JSON.stringify(nights),'longest',longest); print(JSON.stringify(phases)); print(JSON.stringify(fxk)); print('fuzz: fine');
