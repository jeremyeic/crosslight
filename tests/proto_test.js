// Every move of random games goes through its code and back and does the same; messages parse; take-backs replay.
const N=typeof GAMES==='undefined'?150:GAMES; let rnd=99; const R=n=>{ rnd=(Math.imul(rnd,1103515245)+12345)|0; return ((rnd>>>8)%n); }; const need=(c,m)=>{ if(!c) throw new Error(m); };
let n=0, long=0, most=0; const strip=S=>JSON.stringify({...S,log:0,fx:0,v:0,by:0});
for(let i=0;i<N;i++){ const G={gid:'p'+String(i).padStart(4,'0'),x:R(256),names:{A:'Ana Long',B:'Ben-9_x.'},hostSeat:'AB'[i%2],moves:[]}; let st=P.fresh(G);
  while(!P.top(st).over){ const S=P.top(st), l=E.legal(S); for(const a of l.length>60?[l[R(l.length)],l[R(l.length)]]:l){ const c=P.encode(a); need(P.MOVE.test(c),'code '+c+' '+JSON.stringify(a)); long=Math.max(long,c.length); const b=P.decode(c); need(!E.why(S,b),`${c}: ${E.why(S,b)} ${JSON.stringify(a)}`); need(strip(E.apply(S,a))===strip(E.apply(S,b)),'differs '+c+JSON.stringify(a)+JSON.stringify(b)); n++;
      const q={...G,moves:[c]}, m=P.parse(P.msgM(q,0,'z')); need(m&&m.code===c&&m.i===0&&P.msgM(q,0,'z').length<=18,'message '+c); }
    const c=P.encode(l[R(l.length)]); st=P.step(st,c); G.moves.push(c); if(R(9)===0&&st.length>1){ const was=strip(st[st.length-2]); st=P.step(st,'u'); G.moves.push('u'); need(strip(P.top(st))===was,'undo'); } }
  most=Math.max(most,G.moves.length); need(strip(P.top(P.replay(G)))===strip(P.top(st)),'replay'); const m=P.parse(P.msgN(G)); need(m&&m.x===G.x&&m.hostSeat===G.hostSeat&&!m.newer&&P.msgN(G).length<=18,'invite'); need(P.parse(P.msgJ(G)).type==='J','join'); }
need(P.parse('Nabcdeb00AAna').newer,'a later set'); need(P.parse('Nabcdea73AAna').newer===false&&P.parse('Nabcdeazz'+'AAna').newer,'later options');
print('codes',n,'longest',long,'most moves',most); print('proto_test: fine');
