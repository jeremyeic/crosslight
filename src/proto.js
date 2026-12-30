// ===== PROTOCOL: compact moves + messages, shared by internet, nearby and sound =====
const P = (() => {
const b36 = (n,w) => n.toString(36).padStart(w,'0'), UNDO_DEPTH = 80, SETS = 'a';      // which cards and numbers: a, the first ones. A copy that doesn't know the letter must wait for an update
// Moves, at most 8 characters:
//   k<0|1> keeper   l<place>[<square><l|r>] lamp, with a mirror   b<square> boat   a<place><what> use a lamp's place   f<from><to> the once-a-night boat power
//   t<square><what> a boat takes   q<goods> the goods chosen   n<which><street|s|x> a new building   e end of turn   d<wood><glass><coral><pearls> put back, how many of each (0 to z)   g<goods|s|b> pay in a storm   u take back
const MOVE = /^(u|e|k[01]|l[0-9a-f]([0-8][lr])?|b[0-8]|a[0-9a-b][0-9a-z]{0,6}|f[0-8][0-8]|t[0-8]([0-2sx]|[wgc]{1,2})?|q[wgc]{1,2}|n[01][0-2sx]|d[0-9a-z]{4}|g([wgcp]{1,4}|s|b))$/;
// FNV-1a over everything that matters for play (not names, the log or what's on screen)
const canonP = p => [p.w,p.g,p.c,p.p,p.s,p.isle,p.dock,p.bag,p.mirrors,p.keeper,p.goal,p.ferried,p.lamps.map(l=>[l.p,l.m,l.d,l.u?1:0]),p.boats.map(b=>[b.q,b.u?1:0])];
function canon(S){ return JSON.stringify([S.x,S.rnd,S.night,S.first,S.cur,S.ph,S.fog,S.lay,S.water,S.deckG,S.deckH,S.outG,S.outH,S.storms,S.goals,S.ask,S.bell,canonP(S.P.A),canonP(S.P.B),S.over&&S.over.win]); }
function fnv(s){ let h=0x811c9dc5; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,0x01000193)>>>0; } return h>>>0; }
const check = S => (fnv(canon(S))%36).toString(36), shortHash = s => b36(fnv('cl:'+s)%1679616,4), stateHash = S => b36(fnv(canon(S))%1679616,4).toUpperCase();
function rand(n){ let g=''; const a=new Uint8Array(n); crypto.getRandomValues(a); for(const x of a) g+=(x%36).toString(36); return g; }
const newGid = () => rand(5), cleanName = s => String(s||'').replace(/[^A-Za-z0-9 ._-]/g,'').trim().slice(0,8);
const row = r => r==='s'||r==='x'?r:String(r), unrow = c => c==='s'||c==='x'?c:+c;
function encode(a){
  switch(a.t){
    case 'keeper': return 'k'+a.i; case 'lamp': return 'l'+b36(a.p,1)+(a.m!=null?a.m+a.d:''); case 'boat': return 'b'+a.q; case 'end': return 'e'; case 'pick': return 'q'+a.s; case 'drop': return 'd'+[...'wgcp'].map(g=>b36([...a.s].filter(x=>x===g).length,1)).join(''); case 'storm': return 'g'+a.s;
    case 'ferry': return 'f'+a.a+a.b; case 'new': return 'n'+a.i+row(a.r); case 'take': return 't'+a.q+(a.r!=null?row(a.r):a.s||'');
    case 'place': return 'a'+b36(a.p,1)+(a.a!=null?''+a.a+a.b:a.r!=null?(a.i||0)+row(a.r)+(a.r==='x'?a.s:''):a.s||''); }
  throw new Error('Unencodable move'); }
// 'a' moves carry goods letters, a boat's way (two digits), or a dock place and a street: which one it is shows in the letters themselves, except boat and dock, which the engine tells apart by the place
function decode(c){
  if(!MOVE.test(c)||c==='u') throw new Error('Unknown move code '+c); const s=c.slice(1);
  switch(c[0]){
    case 'k': return {t:'keeper',i:+s}; case 'l': return s.length>1?{t:'lamp',p:parseInt(s[0],36),m:+s[1],d:s[2]}:{t:'lamp',p:parseInt(s,36)}; case 'b': return {t:'boat',q:+s}; case 'e': return {t:'end'}; case 'q': return {t:'pick',s}; case 'd': return {t:'drop',s:[...'wgcp'].map((g,i)=>g.repeat(parseInt(s[i],36))).join('')}; case 'g': return {t:'storm',s};
    case 'f': return {t:'ferry',a:+s[0],b:+s[1]}; case 'n': return {t:'new',i:+s[0],r:unrow(s[1])};
    case 't': return s.length===1?{t:'take',q:+s}:/^[0-2sx]$/.test(s.slice(1))?{t:'take',q:+s[0],r:unrow(s[1])}:{t:'take',q:+s[0],s:s.slice(1)};
    case 'a': { const p=parseInt(s[0],36), z=s.slice(1); if(!z) return {t:'place',p}; if(/^[wgcp]+$/.test(z)) return {t:'place',p,s:z}; const m=/^([0-8])([0-8sx])([wgc]?)$/.exec(z); if(!m) throw new Error('Unknown move code '+c);
      return m[2]==='x'?{t:'place',p,i:+m[1],r:'x',s:m[3]}:{t:'place',p,a:+m[1],b:+m[2],i:+m[1],r:+m[2]}; } }
  throw new Error('Unknown move code '+c); }
// A game is replayed as a stack of states, so 'u' (take back) can go to the one before. A take-back is never refused here:
// lists of moves are replayed by other devices and saved games. Whether it is offered is up to the page. step never changes the stack it is given.
const fresh = G => [E.newGame({gid:G.gid,x:G.x||0})], top = st => st[st.length-1];
function step(st,code){
  if(!MOVE.test(code)) throw new Error('Unknown move code '+code); const S=top(st);
  if(code==='u'){ if(st.length<2) return st; const back=Object.assign({},st[st.length-2],{v:S.v+1,fx:[{k:'undo',w:S.by}]}); return [...st.slice(0,-2),back]; }
  return [...st.slice(-UNDO_DEPTH),E.apply(S,decode(code))];
}
function replay(G,upto){ let st=fresh(G); const n=upto==null?G.moves.length:upto; for(let i=0;i<n;i++) st=step(st,G.moves[i]); return st; }
// ---- messages, one line each, at most 18 characters. The invite: which set, options (two characters), whose seat the host has, and their name
const msgN = G => 'N'+G.gid+(G.set||'a')+b36(G.x||0,2)+G.hostSeat+cleanName(G.names[G.hostSeat]);
const msgJ = G => 'J'+G.gid+cleanName(G.names[E.opp(G.hostSeat)]);
const msgM = (G,i,chk) => 'M'+G.gid+b36(i,2)+G.moves[i]+chk;
const msgX = (G,seat) => 'X'+G.gid+seat, msgY = (G,seat) => 'Y'+G.gid+seat, msgA = (G,seat,id) => 'A'+G.gid+seat+(id||'-');      // A: my turn-alert id (8 characters), or - for off
const msgR = G => 'R'+G.gid+b36(Math.min(G.moves.length,1295),2)+rand(3);                      // "I have this many moves"
// The moves the second player has made ahead tonight (engine: both at once), always the whole list. It is no part of the log's order: only a picture of what they are doing, and
// what takes its place in the log when the first player has finished. key: which night it belongs to. rev counts up with every change, a move taken back too. Older copies ignore this line
const aheadKey = S => shortHash(S.key||''), msgQ = G => 'Q'+G.gid+G.q.k+b36(Math.min(G.q.r,46655),3)+G.q.m.map(c=>'.'+c).join('');
function parse(t){
  t=String(t||'').trim(); if(t[0]==='Q'){ const m=/^Q([0-9a-z]{5})([0-9a-z]{4})([0-9a-z]{3})((?:\.[0-9a-z]{1,8}){0,24})$/.exec(t); if(!m) return null; const l=m[4].split('.').slice(1); return l.every(c=>c!=='u'&&MOVE.test(c))?{type:'Q',gid:m[1],q:{k:m[2],r:parseInt(m[3],36),m:l}}:null; }
  if(t.length<7||t.length>18) return null; const type=t[0], gid=t.slice(1,6), rest=t.slice(6); let m; if(!/^[0-9a-z]{5}$/.test(gid)) return null;
  if(type==='N'){ if(!(m=/^([a-z])([0-9a-z]{2})([AB])(.*)$/.exec(rest))) return null; const x=parseInt(m[2],36), newer=!SETS.includes(m[1])||x>E.OPTMAX; return {type,gid,set:m[1],x,hostSeat:m[3],name:cleanName(m[4])||'Host',newer}; }
  if(type==='J') return {type,gid,name:cleanName(rest)||'Guest'};
  if(type==='M'){ const code=rest.slice(2,-1); return /^[0-9a-z]{2}/.test(rest)&&MOVE.test(code)?{type,gid,i:parseInt(rest.slice(0,2),36),code,chk:rest.slice(-1)}:null; }
  if(type==='X'||type==='Y') return /^[AB]$/.test(rest)?{type,gid,seat:rest}:null;
  if(type==='A') return /^[AB]([0-9a-z]{8}|-)$/.test(rest)?{type,gid,seat:rest[0],id:rest[1]==='-'?null:rest.slice(1)}:null;
  if(type==='R') return /^[0-9a-z]{5}$/.test(rest)?{type,gid,n:parseInt(rest.slice(0,2),36),nonce:rest.slice(2)}:null;
  return null;
}
return {SETS,MOVE,UNDO_DEPTH,encode,decode,step,top,replay,fresh,check,shortHash,stateHash,newGid,cleanName,msgN,msgJ,msgM,msgX,msgY,msgA,msgR,msgQ,aheadKey,parse,fnv};
})();
