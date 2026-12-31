// ===== UI 3: putting a move together, looking at things, fingers, mouse and keys. A touch only shows; the big button does it. =====
const lampOf=s=>s.m!=null?{p:s.p,m:s.m,d:s.d}:{p:s.p};
// the move the current choice stands for, or null while something is still missing
function selAct(){ const s=ui.sel; if(!s) return null; switch(s.k){
  case 'lamp': return {t:'lamp',...lampOf(s)}; case 'boat': return {t:'boat',q:s.q}; case 'end': return {t:'end'}; case 'any': return {t:'pick',s:s.s}; case 'drop': return {t:'drop',s:s.s}; case 'keeper': return s.i==null?null:{t:'keeper',i:s.i};
  case 'power': return s.b==null?null:{t:'ferry',a:s.a,b:s.b}; case 'storm': return {t:'storm',s:s.m==='g'?s.s:s.m}; case 'new': return s.r==='x'?{t:'new',i:0,r:'x'}:s.i==null||s.r==null?null:{t:'new',i:s.i,r:s.r};
  case 'take': return V.water[s.q].h?s.r==null?null:{t:'take',q:s.q,r:s.r}:{t:'take',q:s.q,s:s.s};
  case 'use': { const a={t:'place',p:s.p}; switch(s.key){ case 'trade': return s.give.length&&s.give.length===s.get.length?{...a,s:[...s.give].map((g,i)=>g+s.get[i]).join('')}:null; case 'pearl': if(E.has(V.P[s.w],'dive').length) return a; // falls through
    case 'sell': case 'bell': return s.s?{...a,s:s.s}:null; case 'ferry': return s.b==null?null:{...a,a:s.a,b:s.b};
    case 'build': return s.r==null?null:s.r==='x'?s.s?{...a,i:s.i,r:'x',s:s.s}:null:{...a,i:s.i,r:s.r}; } return a; } } return null; }
const mirrorOK=(s,q)=>!E.lampWhy(V,s.w,{p:s.p,m:q,d:'l'})||!E.lampWhy(V,s.w,{p:s.p,m:q,d:'r'});
const ferryOK=(s,q)=>!whyNot(s.k==='power'?{t:'ferry',a:s.a,b:q}:{t:'place',p:s.p,a:s.a,b:q});
// When there is only one street, or only one thing to choose, it's chosen already
const firstStreet=id=>{ const p=V.P[V.cur], f=E.free(V,p); return E.covers(p,E.costOf(p,id))&&f.length===1?f[0]:null; };
const only=l=>l.length===1?l[0]:'';
function pick(n){ ui.sel=n; ui.info=null; ui.tips=false; ui.tip=null; ui.more=false; ui.isle=null; if(n) hap('light'); render(); aimView(); showGhost(); }
function unselect(){ ui.sel=null; ui.more=false; keepSel(); render(); aimView(); showGhost(); }

// ---------- choosing something ----------
function selectPlace(p){ const w=V.cur; if(E.lampWhy(V,w,{p})){ look({k:'place',p}); return; } const s=ui.sel; if(s&&s.k==='lamp'&&s.p===p){ unselect(); snd('close'); return; } snd('tap',{w}); pick({k:'lamp',w,p}); }
function selectUse(p){ const w=V.cur, P_=V.P[w], s=ui.sel, k=V.lay[p]; if(s&&s.k==='use'&&s.p===p){ unselect(); snd('close'); return; } snd('tap'); pick({k:'use',w,p,key:k,s:k==='pearl'&&!E.has(P_,'dive').length?only(E.BASIC.filter(g=>P_[g])):'',give:'',get:'',i:0,r:k==='build'&&P_.dock.length?firstStreet(P_.dock[0]):null,a:k==='ferry'&&P_.boats.filter(b=>!b.u).length===1?P_.boats.find(b=>!b.u).q:null,b:null}); }
function selectTake(q){ const w=V.cur, s=ui.sel, x=V.water[q]; if(s&&s.k==='take'&&s.q===q){ unselect(); snd('close'); return; } snd('tap'); pick({k:'take',w,q,s:'',r:x&&x.h?firstStreet(x.h):null}); }
function selectBoat(q){ const s=ui.sel; if(s&&s.k==='boat'&&s.q===q){ unselect(); return; } snd('tap'); pick({k:'boat',w:V.cur,q}); }
function selectPower(){ const b=V.P[V.cur].boats.filter(b=>!b.u); snd('tap'); pick({k:'power',w:V.cur,a:b.length===1?b[0].q:null,b:null}); }
// only looking: the choice stays as it is
function look(i){ const same=ui.info&&JSON.stringify(ui.info)===JSON.stringify(i); ui.info=same?null:i; ui.tips=false; ui.tip=null; ui.more=false; snd('tap'); render(); showGhost(); }

// After a move of either player: is what was chosen still possible? Some moments ask for a choice by themselves
function keepSel(){ if(!V||V.over||!G){ ui.sel=null; return; } if(!live()&&!(V===S&&canAct())){ ui.sel=null; return; } const w=V.cur, s=ui.sel, want=V.ph==='keeper'?'keeper':V.ph==='drop'?'drop':V.ph==='storm'?'storm':V.ask?V.ask.k:'';
  if(want){ if(!s||s.k!==want||s.w!==w||s.v!==myKey(V)) ui.sel={k:want,w,v:myKey(V),s:'',i:want==='new'&&V.ask.h.length===1?0:null,r:null,m:want==='storm'?(V.P[w].bag?null:null):null}; return; }
  if(!s||s.w!==w||/^(keeper|drop|storm|any|new)$/.test(s.k)){ ui.sel=null; return; } if(s.k==='lamp'){ if(V.ph!=='lamp'||E.lampWhy(V,w,lampOf(s))) ui.sel=null; return; } if(s.k==='boat'){ if(V.ph!=='boat'||!E.boatSpots(V,w).includes(s.q)) ui.sel=null; return; } if(V.ph!=='take') ui.sel=null;
  else if(s.k==='use'&&!V.P[w].lamps.some(l=>l.p===s.p&&!l.u)||s.k==='take'&&!V.P[w].boats.some(b=>b.q===s.q&&!b.u)) ui.sel=null; }

// the see-through lamp, boat or building that shows what the choice would do
let ghostK=''; function showGhost(h){ let g=null; const s=ui.sel, i=ui.info; if(V&&!ui.home&&!V.over&&!playing){ if(i&&i.k==='place'&&V.ph==='lamp'&&!(s&&s.k==='lamp')){ const w=mine(V), of=['A','B'].some(x=>V.P[x].lamps.some(l=>l.p===i.p)); if(!of&&V.P[w].lamps.length<RULE.lamps) g={k:'lamp',w,p:i.p,bad:!!E.lampWhy(V,w,{p:i.p})}; } else if(s) switch(s.k){ case 'lamp': g={k:'lamp',w:s.w,...lampOf(s),bad:!!E.lampWhy(V,s.w,lampOf(s))}; break; case 'use': case 'power': if(s.b!=null) g={k:'boat',w:s.w,q:s.b,from:s.a}; else if(s.key==='build'&&typeof s.r==='number') g=ghostHouse(s,V.P[s.w].dock[s.i]); break; case 'take': if(typeof s.r==='number') g=ghostHouse(s,V.water[s.q].h); break; case 'new': if(s.i!=null&&typeof s.r==='number') g=ghostHouse(s,V.ask.h[s.i]); break; }
    else if(h&&h.k==='place'&&live()&&V.ph==='lamp'&&!E.lampWhy(V,V.cur,{p:h.p})) g={k:'lamp',w:V.cur,p:h.p}; }
  const k=JSON.stringify(g); if(k===ghostK) return; ghostK=k; try{ WD.ghost(g); }catch(e){ console.warn(e); } }
const ghostHouse=(s,id)=>({k:'house',w:s.w,r:s.r,i:V.P[s.w].isle[s.r].length,id});
// a small change inside the choice: panel, numbers and pictures follow
function changed(sound='tap'){ snd(sound); hap('light'); put('top',topHTML()); drawDeck(); drawSay(); drawMarks(); showGhost(); }
const cyc=(s,g,max,cap)=>{ const n=[...s].filter(x=>x===g).length; return n>=max||s.length>=cap?s.replace(new RegExp(g,'g'),''):s+g; };      // one more; after the last one it starts again at none
// two goods of your choice may be the same or different; tapping a third replaces the oldest
const add2=(s,g,n)=>n===1?s===g?'':g:s.length>=n?s.slice(1)+g:s+g;
const sorted=s=>[...s].sort((a,b)=>'wgcp'.indexOf(a)-'wgcp'.indexOf(b)).join('');
const PICK={
  one:d=>{ const s=ui.sel; s.s=s.s===d.g?'':d.g; changed(GSND[d.g]); },any:d=>{ const s=ui.sel, x=V.ask?V.ask.g:V.water[s.q].g; s.s=add2(s.s,d.g,E.asks(DRIFT[x])); changed(GSND[d.g]); },
  give:d=>{ const s=ui.sel; s.give=cyc(s.give,d.g,V.P[s.w][d.g],RULE.swaps); s.get=s.get.replace(new RegExp(d.g,'g'),''); while(s.get.length>s.give.length) s.get=s.get.slice(1); const o=E.BASIC.filter(g=>!s.give.includes(g)); if(o.length===1&&s.give) s.get=o[0].repeat(s.give.length); changed(GSND[d.g]); },
  get:d=>{ const s=ui.sel; if(!s.give) { snd('no'); toast('First choose what you give'); return; } s.get=s.get.length>=s.give.length?s.get.slice(1)+d.g:s.get+d.g; changed(GSND[d.g]); },
  sellg:d=>{ const s=ui.sel; s.s=sorted(cyc(s.s,d.g,V.P[s.w][d.g],4)); changed(GSND[d.g]); },dropg:d=>{ const s=ui.sel; s.s=sorted(cyc(s.s,d.g,V.P[s.w][d.g],dropN(V))); changed(GSND[d.g]); },
  stormg:d=>{ const s=ui.sel, q=E.stormAsk(V,s.w); if(q.same&&d.g!=='p') s.s=[...s.s].filter(x=>x===d.g||x==='p').join(''); s.s=sorted(cyc(s.s,d.g,q.mix&&d.g!=='p'?1:V.P[s.w][d.g],q.n)); changed(GSND[d.g]); },
  stormm:d=>{ const s=ui.sel; s.m=d.m; s.s=''; if(d.m==='g'){ const l=E.legal(V).filter(a=>a.t==='storm'&&!['s','b'].includes(a.s)); if(l.length===1) s.s=l[0].s; } changed(); },
  street:d=>{ const s=ui.sel; if(!s) return; const r=/^\d$/.test(d.r)?+d.r:d.r; s.r=s.r===r?null:r; if(s.key==='build') s.s=''; changed(r==='s'?'dock':'tap'); },docki:d=>{ const s=ui.sel; s.i=+d.i; s.r=firstStreet(V.P[s.w].dock[s.i]); changed(); },
  newi:d=>{ const s=ui.sel, i=+d.i; if(s.r==='x') s.r=null; s.i=s.i===i&&s.k==='new'?null:i; if(s.k==='new') s.r=s.i==null?null:firstStreet(V.ask.h[s.i]); changed('open'); },neither:()=>{ const s=ui.sel; s.r='x'; s.i=null; changed(); },
  mirror:()=>{ const s=ui.sel; s.mir=true; changed('mirror'); },nomirror:()=>{ const s=ui.sel; s.mir=false; delete s.m; delete s.d; changed('close'); },mirdir:d=>{ const s=ui.sel; s.d=d.d; changed('mirror'); } };
function setMirror(q){ const s=ui.sel, ok=d=>!E.lampWhy(V,s.w,{p:s.p,m:q,d}); if(!E.beam({p:s.p}).includes(q)){ snd('no'); toast('The mirror must stand in the beam'); return; } if(!ok('l')&&!ok('r')){ snd('no'); toast('There the beam would leave the bay at once'); return; }
  if(s.m===q){ const d=s.d==='l'?'r':'l'; if(ok(d)) s.d=d; } else { s.m=q; s.d=ok('l')?'l':'r'; } changed('mirror'); }
function go(){ const a=selAct(); if(!live()||!ui.sel) { snd('no'); toast(live()?V.ph==='lamp'?'First tap a place on the shore':'First choose something':bothNow(V)?'You are done for tonight':'It’s not your turn'); return; } const no=a?whyNot(a):missing(); if(no){ snd('no'); hap('bad'); toast(no); return; } act(a); }
const missing=()=>{ const s=ui.sel; return s.key==='trade'?'Choose what you give and what you get':s.key==='ferry'||s.k==='power'?'Tap your boat, then a square next to it':s.k==='take'||s.k==='new'||s.key==='build'?s.i==null&&s.k==='new'?'Choose one of the buildings':'Choose a street, or the dock':s.k==='keeper'?'Choose one of the two':'Choose your goods'; };

// ---------- a touch in the bay ----------
function tapSpot(h,quietly){ if(!h){ if(ui.isle) { ui.isle=null; snd('close'); render(); aimView(); } else if(ui.info||ui.tips){ ui.info=null; ui.tips=false; ui.tip=null; render(); showGhost(); } return; }
  const s=ui.sel, my=live(), w=V.cur; if(h.k==='isle'||h.k==='plot'||h.k==='dock'){ const id=h.k==='plot'?V.P[h.w].isle[h.r]&&V.P[h.w].isle[h.r][h.i]:h.k==='dock'?V.P[h.w].dock[0]:null;
    if(h.k==='plot'&&my&&s&&h.w===w&&!id&&(s.k==='take'&&V.water[s.q].h||s.k==='new'&&s.i!=null||s.key==='build')&&E.free(V,V.P[w]).includes(h.r)){ PICK.street({r:String(h.r)}); return; } if(id&&(ui.isle||pair())){ look({k:'house',id}); return; } seeIsle(h.w); return; }
  if(ui.tip!=null&&my){ ui.tips=false; ui.tip=null; }
  if(h.k==='place'){ if(my&&V.ph==='lamp'){ selectPlace(h.p); return; } if(my&&V.ph==='take'&&!V.ask&&h.p<12&&V.P[w].lamps.some(l=>l.p===h.p&&!l.u)){ selectUse(h.p); return; } if(h.p<12||E.on(V,'corners')) look({k:'place',p:h.p}); return; }
  if(h.k==='water'){ const q=h.q; if(my&&s&&s.k==='lamp'&&s.mir){ setMirror(q); return; } if(my&&V.ph==='boat'&&E.boatSpots(V,w).includes(q)){ selectBoat(q); return; }
    if(my&&V.ph==='take'&&!V.ask){ const b=V.P[w].boats.find(b=>b.q===q&&!b.u); if(s&&(s.key==='ferry'||s.k==='power')){ if(b){ s.a=q; s.b=null; changed('boat'); return; } if(s.a!=null&&ferryOK(s,q)){ s.b=s.b===q?null:q; changed('ferry'); return; } } if(b){ selectTake(q); return; } } look({k:'water',q}); } }
// one player's island from close by, with everything about them in the panel
function seeIsle(w){ if(ui.isle&&ui.isle.w===w&&!ui.isle.auto){ ui.isle=null; snd('close'); } else { ui.isle={w}; ui.info=null; ui.tips=false; ui.tip=null; snd('open'); } ui.more=false; render(); aimView(); }

// ---------- fingers, mouse and keys ----------
// A finger that slides along the shore shows the beam of every place it passes; lifting it leaves the last one chosen
let drag=null, noClick=false; const inGame=()=>V&&!ui.home&&!ui.sheet&&!(ui.over&&V.over)&&!playing;
document.addEventListener('pointerdown',e=>{ noClick=false; SX.unlock(); if(drag||e.button>0||e.target.id!=='view') return; if(!inGame()){ if(!ui.sheet&&!ui.isle&&mineShown()) drag={x:e.clientX,y:e.clientY,p:e.pointerId,late:true,off:true}; return; } drag={x:e.clientX,y:e.clientY,p:e.pointerId,h:WD.hit(e.clientX,e.clientY)}; });
document.addEventListener('pointermove',e=>{ if(!drag){ if(e.pointerType==='mouse'&&!e.buttons&&inGame()) hover(e); return; } const d=drag; if(e.pointerId!==d.p||!inGame()) return; if(e.pointerType==='mouse'&&!e.buttons){ drag=null; return; } if(!d.on&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<12) return;
  if(!d.on&&!(live()&&V.ph==='lamp'&&d.h&&d.h.k==='place'&&!(ui.sel&&ui.sel.mir))){ d.off=true; return; } d.on=true; const h=WD.hit(e.clientX,e.clientY); if(!h||h.k!=='place'||d.at===h.p) return; if(E.lampWhy(V,V.cur,{p:h.p})) return; d.at=h.p; if(ui.sel&&ui.sel.k==='lamp'&&ui.sel.p===h.p) return; snd('tap',{w:V.cur}); pick({k:'lamp',w:V.cur,p:h.p}); });
function drop(e){ const d=drag; if(!d||e.pointerId!==d.p) return; drag=null; if(e.type!=='pointerup'||d.on||Math.hypot(e.clientX-d.x,e.clientY-d.y)>24) return; const go_=()=>{ if(inGame()) tapSpot(d.late?WD.hit(d.x,d.y):d.h); }; if(!d.late||!hasten(go_)) go_(); }
document.addEventListener('pointerup',drop); document.addEventListener('pointercancel',drop);
let hovK=''; function hover(e){ const h=e.target.id==='view'?WD.hit(e.clientX,e.clientY):null, k=JSON.stringify(h); if(k===hovK) return; hovK=k; $('#view').style.cursor=h?'pointer':''; showGhost(h); }
let touchT=0; document.addEventListener('touchend',e=>{ const n=Date.now(); if(n-touchT<320&&!e.target.closest('input,button,select,a')) e.preventDefault(); touchT=n; },{passive:false});
// what the arrow keys walk through: the places a lamp can go to, the crossings, or whatever is still to be used
function keyList(){ if(!live()||V.ask) return []; const w=V.cur, p=V.P[w]; if(V.ph==='lamp') return E.lampSpots(V,w).map(x=>({k:'place',p:x})); if(V.ph==='boat') return E.boatSpots(V,w).map(q=>({k:'water',q})); if(V.ph==='take') return [...p.lamps.filter(l=>!l.u&&l.p<12).map(l=>({k:'place',p:l.p})),...p.boats.filter(b=>!b.u).map(b=>({k:'water',q:b.q}))]; return []; }
function walk(d){ const l=keyList(), s=ui.sel; if(!l.length) return; const at=s?l.findIndex(x=>x.k==='place'?s.p===x.p:s.q===x.q):-1, n=l[(at<0?d>0?0:l.length-1:at+d+l.length)%l.length]; if(l.length===1&&at===0) return; tapSpot(n); }
document.addEventListener('keydown',e=>{ if(e.target.closest&&e.target.closest('input,select')){ if(e.key==='Enter'&&e.target.id==='jcode') DO.joingo(); return; }
  if(e.key==='Escape'){ if(!ui.sheet&&!ui.home&&theirs()&&!hurry) skip(); else if(ui.sheet&&ui.sheet.k!=='seat') closeSheet(); else if(ui.over&&V&&V.over) DO.closeover(); else if(ui.isle||ui.info||ui.tips||ui.more){ ui.isle=ui.info=null; ui.tips=ui.more=false; ui.tip=null; render(); aimView(); showGhost(); } else if(ui.sel) unselect(); return; }
  if(!inGame()||e.metaKey||e.ctrlKey&&e.key!=='z'||e.altKey) return; const k=e.key.toLowerCase(), A={arrowright:1,arrowdown:1,arrowleft:-1,arrowup:-1}[k];
  if(A){ e.preventDefault(); walk(A); } else if(k==='enter'){ const on=e.target.closest&&e.target.closest('button'); if(!on&&ui.sel){ e.preventDefault(); go(); } } else if(k==='z'||k==='u') undo(); else if(k==='i') DO.plate({w:mine(V)}); else if(k==='h') DO.tips(); });
