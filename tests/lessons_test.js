// Plays every lesson with every choice a step allows: each step can be done, and Robin's answers always fit
let bad=0, paths=0; const say=(...a)=>{ bad++; print('FAIL',...a); }, dec=m=>typeof m==='string'?P.decode(m):m;
const fits=(w,a)=>{ for(const k in w) if(w[k]!==undefined&&(Array.isArray(w[k])?!w[k].includes(a[k]):w[k]!==a[k])) return false; return true; };
LESSONS.forEach((L,n)=>{ let S=E.newGame({gid:L.gid,x:L.x||0}); for(const m of L.start) S=E.apply(S,dec(m));
  const names=new Set(); L.steps.forEach((s,i)=>{ if(s.say.length>215) print('long:',n+1,i+1,s.say.length); if(/[—;]/.test(s.say)) say('dash or semicolon',n+1,i+1); if(i===L.steps.length-1&&s.want) say('the last step asks for a move',n+1); if(s.glow) s.glow.forEach(g=>{ if(g.k==='water'&&S.water&&g.q>8) say('glow'); }); });
  let level=[S]; L.steps.forEach((s,i)=>{ const next=[]; for(const S of level){ if(!s.want){ next.push(S); continue; } const w=typeof s.want==='function'?s.want(S):s.want; if(S.cur!==L.seat) say('not the player’s turn',n+1,i+1,S.cur,S.ph); const l=E.legal(S).filter(a=>fits(w,a)); if(!l.length) say('nothing fits',n+1,i+1,JSON.stringify(w),S.ph);
      for(const a of l){ if(P.decode(P.encode(a)).t!==a.t) say('code'); let T=E.apply(S,a); try{ for(const m of s.reply||[]){ if(T.cur===L.seat) say('Robin moves out of turn',n+1,i+1,JSON.stringify(m)); T=E.apply(T,dec(m)); } }catch(e){ say('reply',n+1,i+1,e.message); } next.push(T); } }
    level=next.length>400?next.filter((_,k)=>k%Math.ceil(next.length/400)===0):next; });
  paths+=level.length; for(const S of level) if(S.ph!=='lamp') say('ends in the middle of something',n+1,S.ph); });
print(bad?'LESSONS: '+bad+' FAULTS':'lessons: fine ('+paths+' ways through)');
