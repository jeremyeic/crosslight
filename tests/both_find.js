// Finds games for tests/both.py: move lists that stop right after the last lamp or boat, on nights of each kind. Prints JSON.
let rnd=31; const R=n=>{ rnd=(Math.imul(rnd,1103515245)+12345)|0; return ((rnd>>>8)%n); }; const out={free:[],boats:[],pile:[],power:[]}, full=()=>Object.values(out).every(l=>l.length>=3);
for(let i=0;i<9000&&!full();i++){ const gid='t'+(1000+i).toString(36).padStart(4,'0'), x=i%2?0:E.OPTMAX&R(E.OPTMAX+1), G={gid,x}; let st=P.fresh(G); const mv=[]; let n=0; while(!P.top(st).over&&n++<400){ const S=P.top(st); if(S.ph==='take'&&S.cur===S.first&&S.by&&mv.length&&S.key&&!S.P[S.first].lamps.some(l=>l.u)&&!S.P[S.first].boats.some(b=>b.u)&&!S.P[E.opp(S.first)].lamps.some(l=>l.u)){
      const z=E.opp(S.first), k=S.apart||'free', two=w=>S.P[w].boats.length===2&&S.P[w].lamps.length===3; if(two('A')&&two('B')&&S.night>1&&(S.night<9||k==='pile')){ if(out[k].length<3&&!out[k].some(g=>g.gid===gid)) out[k].push({gid,x,first:S.first,night:S.night,moves:mv.slice()});
        // power: the first player could win the power to move boats tonight, and the second can move a boat already
        if(!S.apart&&out.power.length<3&&E.mover(S,z)&&!E.mover(S,S.first)&&S.P[S.first].boats.some(b=>S.water[b.q]&&S.water[b.q].h==='b3'&&E.canBuild(S,S.P[S.first],'b3'))) out.power.push({gid,x,first:S.first,night:S.night,moves:mv.slice()}); } }
    const l=E.legal(S).filter((a,_,q)=>q.length<2||a.t!=='end'||R(9)===0), a=l[R(l.length)]||E.legal(S)[0], c=P.encode(a); st=P.step(st,c); mv.push(c); } }
print(JSON.stringify(out));
