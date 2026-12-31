// ===== UI 1: state on this device, who may do what, playing moves out one by one, taking back =====
const $ = s => document.querySelector(s), esc = s => String(s==null?'':s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const {opp,HOUSES,PLACES,RULE,DRIFT} = E, RM = matchMedia('(prefers-reduced-motion: reduce)').matches, QS = new URLSearchParams(location.search);
const INAPP = !!(window.webkit&&window.webkit.messageHandlers&&window.webkit.messageHandlers.app), APPDEL = INAPP?QS.get('appdelete'):null;
const LISTONLY = QS.get('applist')==='1'||!!APPDEL;      // the app only wants to know which games are in progress (and first delete one of them): read, tell, do nothing else
const LS = {get(k,d){ try{ const v=localStorage.getItem('crosslight.'+k); return v==null?d:JSON.parse(v); }catch(e){ return d; } }, set(k,v){ if(LISTONLY) return true; try{ localStorage.setItem('crosslight.'+k,JSON.stringify(v)); return true; }catch(e){ return false; } }};
const prefs = Object.assign({coach:true,explain:true,alerts:false,seen:{},fx:true,music:true,haptic:true,gfx:'auto',view:'bay',fast:false,names:true,lvl:0,x:0,glow:true},LS.get('prefs',{})||{});
if(!(prefs.x>=0&&prefs.x<=E.OPTMAX)) prefs.x=0;
const savePrefs = () => LS.set('prefs',prefs);
function alertId(){ let id=LS.get('alertId',null); if(!/^[0-9a-z]{8}$/.test(id||'')){ id=[...crypto.getRandomValues(new Uint8Array(8))].map(x=>(x%36).toString(36)).join(''); LS.set('alertId',id); } return id; }
const myAlert = () => prefs.alerts?alertId():null;
if(!LISTONLY&&NEAR.alertsDefault()){ prefs.alerts=true; savePrefs(); }
NEAR.alertTopic = () => prefs.alerts?ALERT.topic(alertId()):'';

const SX = typeof SFX!=='undefined'?SFX:{init(){},unlock(){},play(){},music(){},on(){},musicOn(){},hold(){},pause(){}};
// Pocket Table has sound switches of its own: window.__appAudio = {fx, music}, and 'appaudio' when they change. A sound plays only when both are on
const appOff = k => (window.__appAudio||{})[k]===false, sxSet = () => { SX.on(prefs.fx&&!appOff('fx')); SX.musicOn(prefs.music&&!appOff('music')); };
const snd = (n,o) => { try{ SX.play(n,o); }catch(_){} };
function hap(kind){ if(!prefs.haptic) return;
  try{ if(NEAR.on){ window.webkit.messageHandlers.app.postMessage({op:'haptic',kind}); return; } }catch(_){}
  try{ if(navigator.userActivation&&navigator.userActivation.hasBeenActive&&navigator.vibrate) navigator.vibrate({light:8,medium:18,ok:[12,40,18],bad:[40,40,40]}[kind]||10); }catch(_){} }

// The view: the 3D bay, or the same bay drawn flat. Either one can be swapped for the other at any moment, and the game goes on without both.
const NOVIEW = {init(){},gfx(){},resize(){},pause(){},frame(){},look(){},seat(){},sync(){},play:()=>Promise.resolve(),rush(){},ghost(){},mark(){},hit:()=>null,at:()=>null,thumb:()=>null,home(){}};
let WD = NOVIEW, viewKind = '';

// stack holds the states so far, in the order of the moves. S is the table as this device sees it now: the last state, and while both use their lamps and boats also what the second player has done ahead (tableOf).
// V is what the screen shows: it follows S as each move is played out.
const okGame = (g,k) => !!(g&&typeof g==='object'&&g.gid===k&&Array.isArray(g.moves)&&g.names&&g.names.A&&g.names.B&&g.net);
let games = LS.get('games',{})||{}, book = LS.get('book',{})||{}; for(const k of Object.keys(games)) if(!okGame(games[k],k)) delete games[k];      // a damaged entry mustn't take the whole list with it
if(LISTONLY){ if(APPDEL&&games[APPDEL]){ delete games[APPDEL]; try{ localStorage.setItem('crosslight.games',JSON.stringify(games)); }catch(_){} if(NEAR.on) NEAR.keep(x=>x!==APPDEL); } tellOngoing(); return; }
let G=null, stack=null, S=null, V=null, applied=0, myName=LS.get('name','');
// Pocket Table has one name for every game: window.__appPlayer = {name}, and 'appplayer' when it changes. "" (or a name with no letters this game knows) leaves the name here as it is
const appName = () => P.cleanName((window.__appPlayer||{}).name);
if(appName()&&appName()!==myName){ myName=appName(); LS.set('name',myName); }
let toldName=myName, nameT=0;      // the last name both sides know, and the wait until typing is over
const postName = () => { try{ window.webkit.messageHandlers.app.postMessage({op:'name',name:myName}); }catch(_){} };
const tellName = () => { clearTimeout(nameT); if(!INAPP||!window.__appPlayer||!myName||myName===toldName) return; toldName=myName; postName(); };
// sel: the move being put together. info: something only looked at. act: whose move is being shown. go: the island being looked at ('A' or 'B')
const ui = {home:true,sheet:null,sel:null,toastQ:[],joining:null,invite:null,joinBox:false,nearBox:false,asTable:false,over:false,overSeen:null,quietUntil:0,quietCap:0,isle:null,info:null,tips:false,tip:null,cap:'',hint:null,more:false};
const quiet = () => Date.now()<ui.quietUntil;

// ---------- who is who ----------
const isNet = () => !!(G&&G.role!=='local');
const isTable = () => !!(G&&G.table);
const watching = () => !!(isNet()&&!G.table&&G.oneSeat&&G.oneSeat!==G.mySeat);
const solo = () => !!(G&&(G.ai||G.lesson));
const shared = () => !!(G&&(G.role==='local'&&!solo()||G.oneSeat&&G.oneSeat===G.mySeat));       // both players on this device
const seated = () => !!(G&&(G.role==='local'||G.mySeat));
// whose side this screen takes: the player it belongs to, or whoever's turn it is when it's shared or the table
function mine(st){ st=st||V; return G.ai?opp(G.ai.seat):G.lesson?G.lesson.seat:shared()||G.table||!G.mySeat?st.cur||'A':G.mySeat; }
function canAct(){ if(!S||!G||S.over||S.wait||watching()||!G.known) return false; if(G.table) return !!G.hostSeat; return seated()&&(shared()||S.cur===mine(S)); }
const live = () => !playing&&V===S&&canAct();
// Nothing is secret here but the order of the piles, so the table device may play every move.
const tableMay = () => true;
const nm = w => esc((G&&G.names[w])||'Player');
const isMe = w => !!(G&&(G.ai||G.lesson||isNet()&&!G.table&&!shared()&&!watching())&&w===mine(S));     // may this screen say "you" about w?
const who = (w,cap) => isMe(w)?cap?'You':'you':nm(w);
const does = (w,verb) => isMe(w)?verb:verb+(/(ch|sh|s|x|o)$/.test(verb)?'es':'s');      // you take, Robo takes
const theirS = w => isMe(w)?'your':nm(w)+'’s';

// ---------- both at once ----------
// Both players use their lamps and boats at the same time (engine: both, early, ahead). The order of the moves in the log stays as it always was: the first player's, then the second's.
// The second player's moves are kept in G.q {k: which night, r: counts up, m: codes}, shown on every device at once, and put in the log when the first player has finished.
// In turns, as before: on one shared device, by sound (there is no log), in lessons, and on nights when the engine says so (S.apart).
// (Function declarations, because the app's list of games needs them before anything else has run.)
const C = () => P.top(stack);
function usual(g){ return !!g&&!g.lesson&&!!(g.ai||g.role!=='local'&&g.net.internet&&!g.net.sound&&!g.oneSeat); }
function seatIn(g){ return g.ai?opp(g.ai.seat):g.role!=='local'&&!g.table&&!g.oneSeat?g.mySeat:null; }
// The first player has finished, and nothing of the second's is in the log yet. last: the move before this state
function ended(c,last){ return !c.over&&c.ph==='take'&&c.cur===opp(c.first)&&c.by===c.first&&c.apart===''&&last!=='u'; }
// How far the moves made ahead are in the log: {c: the table before the first of them, k: how many are in}, or null when there are none for this night
function aheadAt(g,st,n){ const q=g.q; if(!q||!q.m.length) return null; for(let k=0;k<=q.m.length&&k<st.length;k++){ const c=st[st.length-1-k]; if(c.key&&P.aheadKey(c)===q.k&&(!k&&E.both(c)||ended(c,g.moves[n-k-1]))&&q.m.slice(0,k).every((x,i)=>g.moves[n-k+i]===x)) return {c,k}; } return null; }
function madeAhead(g,c){ return E.ahead(c,g.q.m.map(P.decode)); }
// The table as this device sees it after n moves. wait: the first player has finished, and the second's moves are about to take their place
function tableOf(g,st,n){ const c=P.top(st), a=aheadAt(g,st,n), second=opp(c.first), me=usual(g)&&seatIn(g)===second;
  if(a&&a.k<g.q.m.length){ const X=madeAhead(g,a.c).X; return E.both(a.c)?me?X:E.fuse(a.c,X):{...E.fuse(a.c,X),wait:1}; }
  if(usual(g)&&E.both(c)){ const X=E.early(c); return me?X:E.fuse(c,X); } return c; }
const tableNow = () => tableOf(G,stack,G.moves.length);
// Are both busy now, and does this player still have something to do?
function bothNow(st,g=G){ return usual(g)&&!st.over&&!st.wait&&st.apart===''&&(st.early===1||E.both(st)); }
function acts(st,w,g=G){ return !st.over&&(bothNow(st,g)?w===st.first||!st.done:st.wait?w===opp(st.first)&&!st.done:st.cur===w); }
function waitsFor(g,st,w){ return acts(tableOf(g,st,g.moves.length),w,g); }
// What a player has and may do. While this stays the same, a choice, a plan or an idea of theirs still holds, whatever the other one does
const myKey = st => { const w=mine(st), p=st.P[w]; return JSON.stringify([st.night,st.ph,st.cur,!!st.over,st.ask,p.w,p.g,p.c,p.p,p.s,p.bag,p.mirrors,p.isle,p.dock,p.lamps,p.boats,p.ferried,st.ph==='lamp'?st.P[opp(w)].lamps:0]); };
// A finished table for the computer and the ideas: as if the first player had nothing more to do
const plain = st => st.early?{...st,early:0,done:0}:st;
// Why not: the rules, and a boat of the other player that was moved ahead
const whyNot = a => E.why(V,a)||(!V.early&&bothNow(V)?E.why(C(),a):'');

// ---------- the view ----------
function model(st){ const m=st.moon||[], ph=st.over?'over':st.ph==='lamp'||st.ph==='keeper'?'lamp':st.ph==='boat'?'boat':st.ph==='storm'?'storm':'take';
  return {night:st.night,nights:E.nights(st),fog:st.fog,lay:st.lay,water:st.water,P:st.P,plots:E.plots(st),cur:st.cur,first:st.first,ph,moon:m[st.night-1]||null,next:m[st.night]||null,storm:ph==='storm',corners:E.on(st,'corners'),over:st.over}; }
const wide = () => innerWidth>=560&&innerWidth>innerHeight||innerWidth>=1000;
const pair = () => wide()&&innerHeight>500;                      // both islands beside the bay. A phone held sideways is too low for that
const lookAt = () => ui.isle&&ui.isle.w?ui.isle.w:'bay';
let lookK=''; function aimView(jump){ if(!V||ui.home) return; const k=lookAt(); if(k===lookK&&!jump) return; lookK=k; WD.look(k,jump||RM); }
// the island in front: the player this screen belongs to; on a shared device whoever's turn it is
let seatK=''; function seatView(){ const w=G&&V?shared()||isTable()?'A':mine(V):'A'; if(w===seatK) return; seatK=w; try{ WD.seat(w); }catch(_){} }

// ---------- playing moves out ----------
const Q=[]; let playing=false, tok=0;
// Skip: everything still to be played out goes by at once, the computer's next moves too, until this device is asked again
let hurry=false, naps=[];
const wait = ms => hurry?Promise.resolve():new Promise(r=>{ const f=()=>{ clearTimeout(t); naps=naps.filter(x=>x!==f); r(); }, t=setTimeout(f,ms*(prefs.fast?.5:1)); naps.push(f); });
const theirs = () => !!(G&&V&&!G.lesson&&!isTable()&&!shared()&&(playing?ui.act&&!isMe(ui.act):!V.over&&G.ai&&V.cur===G.ai.seat));      // the other one's turn is being shown
function skip(){ if(!theirs()) return; hurry=true; try{ WD.rush(); }catch(_){} naps.slice().forEach(f=>f()); }
// While your own move is acted out and it's your turn again after it, a tap isn't lost: the rest goes by at once, then the tap counts
const mineShown = () => playing&&!theirs()&&!Q.length&&!!ui.act&&!!S&&!S.over&&S.cur===ui.act&&canAct();
function hasten(then){ if(!mineShown()) return false; const g=G, k=myKey(S); hurry=true; try{ WD.rush(); }catch(_){} naps.slice().forEach(f=>f()); let n=0; const f=()=>{ if(G!==g||myKey(S)!==k||ui.home) return; if(playing){ if(n++<60) setTimeout(f,0); } else then(); }; setTimeout(f,0); return true; }
// Moves that arrive while nobody looks at the page wait until somebody does, so none is missed
const seen = () => document.hidden?new Promise(r=>{ const f=()=>{ if(document.hidden) return; document.removeEventListener('visibilitychange',f); r(); }; document.addEventListener('visibilitychange',f); }):Promise.resolve();
const GSND={w:'wood',g:'glass',c:'coral',p:'pearl'};
const gainSnd = (f,k) => { const s=f.s, t=E.tally(s); if(t.s===s.length) return ['point',{n:t.s}]; const l=['p','c','g','w'].filter(x=>t[x]); return [GSND[l[0]]||'wood',{n:s.length}]; };
const CUE = {night:()=>['fog'],lamp:f=>['lamp',{w:f.w}],boat:()=>['boat'],place:f=>f.n==='trade'?['trade']:f.n==='sell'?['sell']:null,gain:f=>f.src==='moon'?['moon']:gainSnd(f),lose:f=>f.src==='storm'||f.src==='drop'?['pay',{n:f.s.length}]:HOUSES[f.src]?['pay',{n:f.s.length}]:null,
  flip:()=>['flip'],look:()=>['flip'],take:()=>['boat'],build:()=>['build'],street:()=>['street'],dock:()=>['dock'],away:()=>['away'],ferry:()=>['ferry'],bell:()=>['bell'],bag:()=>['shelter'],dawn:()=>['dawn'],storm:()=>['storm'],sheltered:()=>['shelter'],goal:()=>['goal'],keeper:()=>['join'],undo:()=>['undo']};
const fromWhom = src => { const n=WORDS.src(src); return n?` from ${src[0]==='k'?'':'the '}${esc(n)}`:''; };      // the building or keeper whose power it was
const placeName = (st,p) => p>11?'a corner':'the '+PLACES[st.lay[p]].name;
// what the line above the panel says while something happens
const CAP = {night:f=>`Night ${f.n}. The fog covers the ${PLACES[V.lay[f.fog]].name}.`,lamp:f=>theirs()?`${nm(f.w)} lights a lamp at ${placeName(V,f.p)}`:'',place:f=>theirs()?`${nm(f.w)} uses the ${PLACES[f.n].name}`:'',
  gain:f=>f.src==='moon'?`The moon’s gift: ${WORDS.goods(f.s,1)}`:theirs()||WORDS.src(f.src)?`${who(f.w,1)} ${does(f.w,'get')} ${WORDS.goods(f.s,1)}${fromWhom(f.src)}`:'',
  build:f=>`${who(f.w,1)} ${does(f.w,'build')} the ${esc(HOUSES[f.id].name)}`,street:f=>`${who(f.w,1)} ${does(f.w,'fill')} a street${f.n?`: ${E.pl(f.n,'point')} at the end`:''}`,dock:f=>`The ${esc(HOUSES[f.id].name)} waits on ${theirS(f.w)} dock`,
  away:f=>theirs()?`${nm(f.w)} throws the ${esc(HOUSES[f.id].name)} away`:'',ferry:f=>theirs()?`${nm(f.w)} moves a boat`:'',bell:f=>`${who(f.w,1)} ${does(f.w,'go')} first tomorrow`,bag:f=>theirs()?`${nm(f.w)} takes a shelter`:'',look:f=>theirs()?`${nm(f.w)} looks at ${E.pl(f.h.length,'new building')}`:'',
  storm:f=>`Storm! Pay ${E.stormWords(f.id)}`,sheltered:f=>`${who(f.w,1)} ${does(f.w,'use')} the shelter and ${does(f.w,'pay')} nothing`,spared:f=>`${who(f.w,1)} ${isMe(f.w)?'have':'has'} nothing to pay`,lose:f=>f.src==='storm'&&theirs()?`${nm(f.w)} pays ${WORDS.goods(f.s,1)}`:'',
  goal:f=>f.rest?`${who(f.w,1)} reached the goal ${esc(E.GOALS[f.g].name)} first: ${E.pl(f.n,'more point')}`:`${who(f.w,1)} ${does(f.w,'reach')} the goal ${esc(E.GOALS[f.g].name)}: ${E.pl(f.n,'point')}${f.more?`. ${f.more} more if ${who(opp(f.w))} ${does(opp(f.w),'do')}n’t reach it tonight`:''}`,keeper:f=>`${who(f.w,1)} ${does(f.w,'play')} as ${esc(WORDS.keeperK(f.id).name)}, the ${esc(WORDS.keeperK(f.id).job)}`,dawn:()=>'Morning: new things float in',undo:f=>theirs()&&f.w?`${nm(f.w)}’s last move is taken back`:'Taken back'};
const TIME = {night:1700,storm:3200,over:3400,build:1700,dawn:1700}, ISLE={build:1,street:1};
async function pump(){
  if(playing) return; playing=true; const t=tok;
  while(Q.length&&t===tok){
    if(document.hidden){ await seen(); if(t!==tok) return; if(Q.length>4){ V=Q[Q.length-5]; Q.splice(0,Q.length-4); WD.sync(model(V),{quiet:true}); } }
    const was=V; V=Q.shift(); ui.sel=null; const f0=V.fx[0]; ui.act=f0&&f0.w&&f0.k!=='turn'?f0.w:null; ui.shows=pocketsOf(was); if(f0&&f0.k==='undo'){ WD.sync(model(V),{quiet:true}); ui.shows=null; } render(); aimView();
    for(const f of V.fx){ if(t!==tok) return; if(f.w&&f.k!=='turn') ui.act=f.w; if(f.k==='night'){ ui.act=null; seatView(); }
      const isle=ISLE[f.k]&&!pair()&&!hurry; if(isle&&(!ui.isle||ui.isle.w!==f.w)){ ui.isle={w:f.w,auto:true}; render(); aimView(); await wait(RM?0:620); if(t!==tok) return; }
      const c=!hurry&&CUE[f.k]&&CUE[f.k](f); if(c) snd(c[0],Object.assign({w:f.w},c[1])); const cap=CAP[f.k]&&CAP[f.k](f); if(cap){ ui.cap=cap; drawSay(); }
      if(f.k==='lamp'&&!hurry){ const n=E.crossings(V.P[f.w].lamps).length-E.crossings(V.P[f.w].lamps.slice(0,-1)).length; if(f.m!=null) setTimeout(()=>snd('mirror'),240); if(n>0) setTimeout(()=>snd('cross',{n,w:f.w}),480); }
      if(f.k==='turn'||f.k==='none'||f.k==='full') continue; if(f.k==='gain'||f.k==='lose') fly(f);
      if(f.k==='goal'||f.k==='street') hap('ok'); if(f.k==='over'){ ui.act=null; ui.isle=null; aimView(); snd(!V.over.win?'draw':solo()||isNet()&&!isTable()&&!shared()?V.over.win===mine(S)?'win':'lose':'win'); }
      await Promise.race([WD.play(f,model(V)).catch(()=>{}),wait(TIME[f.k]||1500)]); if(f.k==='gain'||f.k==='lose'||f.k==='bag'||f.k==='sheltered') stepPocket(f); if(cap) await wait(RM?500:theirs()?430:240); }
    ui.shows=null; if(ui.isle&&ui.isle.auto){ await wait(RM?0:350); if(t!==tok) return; ui.isle=null; aimView(); } }
  if(t!==tok) return; const wasAct=ui.act; if(hurry) try{ WD.rush(); }catch(_){} playing=false; V=S; ui.cap=''; ui.act=null; ui.shows=null; keepSel(); seatView(); WD.sync(model(V)); render(); aimView(); showGhost();
  if(!V.over&&wasAct&&!isMe(wasAct)&&!shared()&&!isTable()&&live()){ snd('turn'); hap('medium'); yourTurn(); } if(live()||V.over) hurry=false; after();
}
// The numbers at the top change when the goods arrive, not before: while a move is shown they start from the state before it
const POCKET=['w','g','c','p','s','bag'], pocketsOf=st=>{ const o={}; for(const w of ['A','B']){ o[w]={}; for(const k of POCKET) o[w][k]=st.P[w][k]; } return o; };
function stepPocket(f){ const p=ui.shows&&ui.shows[f.w]; if(!p) return; if(f.k==='bag') p.bag=1; else if(f.k==='sheltered') p.bag=0; else for(const x of f.s) p[x]+=f.k==='gain'?1:-1; put('top',topHTML()); }
const pocket = (w,k) => ui.shows?ui.shows[w][k]:V.P[w][k];
// Your turn: the edge of the screen glows twice in your colour
let glowT=0; function yourTurn(){ if(!prefs.glow||G.lesson) return; const e=$('#edge'); if(!e) return; clearTimeout(glowT); e.className=''; void e.offsetWidth; e.className=mine(V)+' on'; glowT=setTimeout(()=>{ e.className=''; },1900); }
function jump(){ tok++; Q.length=0; playing=false; hurry=false; ui.cap=''; ui.act=null; ui.shows=null; ui.isle=null; S=V=tableNow(); keepSel(); WD.rush(); seatView(); WD.sync(model(V),{quiet:true}); saveStore(); render(); aimView(); showGhost(); after(); }
// Play out what has just happened: a list of states, each with the events (fx) to be shown
function show(l){ S=tableNow(); if(l&&l.length) Q.push(...l); else { S.fx=[]; Q.push(S); } saveStore(); pump(); }
// Something the other player did while this one is still busy: the table changes, but nothing is held up, no choice is lost and the view stays where it is. l: the states, w: whose
let noteT=0; function aside(l,w){ S=tableNow(); saveStore(); const t=l.map(st=>(st.log||[]).filter(x=>x.w===w&&x.v===st.v).map(x=>x.t.replace(/\.$/,'').replace(/^(builds the .+?) for .*$/,'$1')).join(', ')).filter(Boolean), fx=l.flatMap(st=>st.fx); if(fx.some(f=>f.k==='turn'||f.k==='done')) t.push('is done');
  if(t.length){ ui.note={w,t:t.slice(-2).join(', ')}; clearTimeout(noteT); noteT=setTimeout(()=>{ ui.note=null; if(V&&!ui.home) put('sky',skyHTML()); },prefs.fast?2200:3600); }
  if(playing){ put('sky',skyHTML()); return; } V=S; keepSel(); WD.sync(model(V),{quiet:true}); render(); showGhost(); const f=fx.find(f=>(f.k==='gain'||f.k==='build')&&f.w===w); if(f) snd('tap'); fx.filter(f=>(f.k==='gain'||f.k==='lose')&&f.w===w).forEach(fly); after(); }
// The events of a move that was made ahead have been seen already. What is new when it takes its place: the morning, and the rest of a goal's points if this player was the first
const seenFx = fx => fx.flatMap(f=>f.k==='goal'?f.n>RULE.goal[1]?[{...f,n:f.n-RULE.goal[1],rest:1}]:[]:['turn','dawn','storm','night','spared','over'].includes(f.k)?[f]:[]);
// The state to show for the last move in the log
function shown(){ const c=C(), n=G.moves.length, a=aheadAt(G,stack,n), D=tableOf(G,stack,n); return D===c?a&&a.k?{...c,fx:seenFx(c.fx)}:c:{...D,fx:a&&a.k?seenFx(c.fx):c.fx,log:D.log}; }
let aiT=0, overT=0;
const mood = st => st.over?'over':{keeper:'dusk',lamp:'dusk',boat:'night',storm:'storm'}[st.ph]||'dawn';
function after(){                                         // things that wait until everything has settled
  if(!S||ui.home||playing||V!==S) return; SX.music(mood(S));
  if(S.over){ if(G.lesson){ lessonTick(); return; } if(!G.booked){ G.booked=true; note2book(); saveStore(); } if(ui.overSeen!==G.gid){ const g=G; clearTimeout(overT); overT=setTimeout(()=>{ if(G===g&&S&&S.over&&V===S&&!ui.home&&ui.overSeen!==g.gid){ ui.over=true; renderLayer(); } },RM?0:prefs.fast?700:1700); } return; }      // a moment for the sunrise before the points cover it
  if(G.lesson){ lessonTick(); return; }
  clearTimeout(aiT); if(G.ai&&acts(S,G.ai.seat)) aiTurn(); if(live()) thinkHint();
}
// The computer thinks in slices of a few milliseconds, so nothing on the screen stutters. How far it looks is counted in positions, not in time: the same table, the same move.
function slices(job,ok,later,done){ const go=()=>{ if(!ok()) return; let fin; try{ fin=job.step(7); }catch(e){ console.warn(e); return; } if(fin) done(job); else later(go); }; later(go); }
// While you use your lamps and boats, so does the computer. It then takes a little longer over each move, so you can see what it does
function aiTurn(){ if(typeof AI==='undefined') return; const g=G, w=g.ai.seat, c=C(), n=g.moves.length, qr=g.q?g.q.r:0, t0=performance.now(), side=canAct(), ahead=E.both(c)&&w===opp(c.first), s=ahead?plain((aheadAt(g,stack,n)?madeAhead(g,c):{X:E.early(c)}).X):c, least=hurry?0:(RM?500:side?1500:650)*(prefs.fast?.5:1);
  const ok=()=>G===g&&g.moves.length===n&&(g.q?g.q.r:0)===qr&&!ui.home, later=f=>{ aiT=setTimeout(f,0); };
  slices(AI.start(s,g.ai.level),ok,later,job=>{ const go=()=>{ if(!ok()) return; if(ui.sheet&&ui.sheet.k==='intro'||playing){ aiT=setTimeout(go,250); return; } if(ahead&&E.why((aheadAt(g,stack,n)?madeAhead(g,c):{X:E.early(c)}).X,job.best)) return; commit(P.encode(job.best),w); }; aiT=setTimeout(go,Math.max(0,least-(performance.now()-t0))); }); }
// what the coach says about the position on the table, worked out once
let hintT=0; const hintNow = () => ui.hint&&ui.hint.k===myKey(S)?ui.hint.list:null;
function thinkHint(asked){ if(!prefs.coach&&!asked&&!ui.tips||typeof COACH==='undefined'||isTable()||!live()||ui.hint&&ui.hint.k===myKey(S)) return; const g=G, k=myKey(S); ui.hint=null; clearTimeout(hintT); slices(COACH.start(plain(S)),()=>G===g&&!ui.home&&myKey(S)===k,f=>{ hintT=setTimeout(f,0); },job=>{ ui.hint={k,list:job.list}; drawSay(); drawDeck(); }); }

function clearPick(){ ui.sel=null; ui.hint=null; ui.info=null; ui.tips=false; ui.tip=null; ui.more=false; ui.isle=null; WD.ghost(null); setMarks([]); }
// One move into the log, made on this device
function enlog(code){ stack=P.step(stack,code); G.moves.push(code); applied=G.moves.length; if(isNet()) G.mineAt=applied-1; }
const sendFrom = n => { if(isNet()&&G.moves.length>n) sendMoves(n); };
function setAhead(c,m){ G.q={k:P.aheadKey(c),r:(G.q?G.q.r:0)+1,m}; sendAhead(); }
// The first player has finished: the moves made ahead take their place in the log. The second player's device does it (or this one, when it plays both). all: do it anyway, because that device doesn't answer
let placeT=0; function placeAhead(all){ clearTimeout(placeT); const n=G.moves.length, c=C(), a=aheadAt(G,stack,n), out=[]; if(!a||a.k||E.both(c)) return out;
  if(!(G.ai||shared()||seated()&&!isTable()&&G.mySeat===c.cur||all)){ if(seated()||isTable()){ const g=G; placeT=setTimeout(()=>{ if(G!==g||ui.home||G.moves.length!==n||quiet()) return; if(!isTable()&&!madeAhead(G,C()).X.done) return; const was=S, l=placeAhead(true); if(l.length){ show(l); turnAlert(was,S); } },2600); } return out; }
  for(const code of G.q.m){ try{ enlog(code); }catch(_){ break; } out.push(shown()); } sendFrom(n); return out.filter((x,i)=>x.fx.length||i===out.length-1); }
// w: the computer's seat when it's the computer's move
function commit(code,w){ const was=S, c=C(), side=w!=null&&canAct(), n=G.moves.length; let l;
  if(!side) clearPick();
  if(usual(G)&&E.both(c)&&(w||seatIn(G))===opp(c.first)){ const a=aheadAt(G,stack,n); setAhead(c,[...(a?G.q.m:[]),code]); const X=madeAhead(G,c).X; if(side){ aside([X],w); return; } l=[{...tableNow(),fx:X.fx}]; }
  else { enlog(code); const st=C(); l=[shown()]; sendFrom(n); l.push(...placeAhead()); if(side){ aside([st],w); return; } }
  show(l); if(isNet()) turnAlert(was,S); }
function act(a){
  if(!live()) return false; const no=whyNot(a); if(no){ snd('no'); toast(no); return false; } if(G.lesson&&!lessonAllows(a)) return false;
  hap('light'); hurry=false; G.mineU=false; commit(P.encode(a)); return true; }

// ---------- taking back ----------
// The order of the piles is the one secret, so taking back stops where a new card was turned over (S.shown counts them). Otherwise a move can be taken back until the other player has moved.
// Against the computer: back to your own last move, its answers included.
const UNDOS=200;                                         // between devices moves are numbered up to 1295
function undoCount(){                                     // how many moves the button takes back now, or a reason why none
  if(!G||!S||watching()) return 'There’s nothing to take back.'; if(G.lesson) return 'A lesson only goes forward. You can start it again from the menu.';
  if((playing||V!==S)&&!(G.ai&&theirs())) return 'Wait until everything has settled.'; if(stack.length<2) return G.moves.length?'Everything is taken back already.':'Nobody has done anything yet.'; if(S.over&&isNet()) return 'The game is over.';
  if(G.moves.reduce((n,c)=>n+(c==='u'),0)>=UNDOS) return 'Take-back has been used too often in this game.'; const c=C(), turned='New cards have been turned over since then, so it can’t be taken back.', me=seatIn(G), ah=aheadAt(G,stack,G.moves.length);
  if(E.both(c)&&usual(G)&&me===opp(c.first)&&ah){ const l=G.q.m.map(P.decode); return E.ahead(c,l.slice(0,-1)).X.shown===E.ahead(c,l).X.shown?1:turned; }      // the last move made ahead
  let n=1; if(G.ai){ while(n<stack.length&&stack[stack.length-n].by!==me) n++; if(n>=stack.length) return 'You haven’t done anything yet.'; } else if(!(shared()||isTable()||c.by===mine(S))) return `${nm(c.by)} moved last, so yours stays.`;
  if(ah&&!ah.k&&G.ai){ if(stack[stack.length-1-n].key!==c.key&&madeAhead(G,c).X.shown!==c.shown) return turned; } else if(ah&&!ah.k&&(S.wait||stack[stack.length-1-n].key!==c.key)) return `${nm(opp(c.first))} has already used a lamp or a boat, so ${S.wait?'your turn stays ended':'the lamps stay'}.`;
  return stack[stack.length-1-n].shown===c.shown?n:turned; }
const canUndo = () => typeof undoCount()==='number';
function undo(){ const n=undoCount(); if(typeof n!=='number'){ snd('no'); toast(n); return; } if(playing) jump(); G.mineU=true; if(G.booked){ unbook(); G.booked=false; } ui.over=false; ui.overSeen=null; hurry=false; clearTimeout(aiT); clearTimeout(overT); clearPick(); hap('light');
  const c=C(), at=G.moves.length; if(E.both(c)&&usual(G)&&seatIn(G)===opp(c.first)&&aheadAt(G,stack,at)){ setAhead(c,G.q.m.slice(0,-1)); show([{...tableNow(),fx:[{k:'undo',w:seatIn(G)}]}]); return; }
  // (one of the moves that were made ahead: it must not come back if the first player takes back being done)
  const mineAhead=G.q&&G.q.m.length&&c.key&&P.aheadKey(c)===G.q.k&&stack[stack.length-n].by===opp(c.first); for(let i=0;i<n;i++) enlog('u'); sendFrom(at); if(mineAhead) setAhead(C(),[]); show([{...tableNow(),fx:C().fx}]); }

let toastT=0;
function toast(t,p,ms){ ui.toastQ.push({t,p:p||'',ms:ms||(p?4600:2600)}); if(ui.toastQ.length>3) ui.toastQ.shift(); nextToast(); }
function nextToast(){ clearTimeout(toastT); renderLayer(); if(ui.toastQ.length) toastT=setTimeout(()=>{ ui.toastQ.shift(); nextToast(); },ui.toastQ[0].ms); }
