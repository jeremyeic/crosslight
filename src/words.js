// ===== WORDS: what everything in the game does, in plain words, made from the engine's own numbers. The cards, the guide and the explanations all read it from here. =====
// Texts may hold icon marks such as {wood}, which the page turns into small drawings.
const WORDS = (() => {
const {HOUSES,PLACES,KEEPERS,KINDS,RULE,GOODS} = E, pl = E.pl;
const G = {w:'wood',g:'glass',c:'coral',p:'a pearl',s:'points'}, kinds = k => KINDS[k]+'s';
// 'wwg' -> '2 wood and 1 glass', with a small picture in front of each when icons is on
const goods = (s,icons) => !icons?E.words(s):(t=>{ const l=['w','g','c','p','s'].filter(k=>t[k]).map(k=>`{${GOODS[k]}} ${k==='p'||k==='s'?pl(t[k],GOODS[k]):t[k]+' '+GOODS[k]}`); return l.length>1?l.slice(0,-1).join(', ')+' and '+l[l.length-1]:l[0]||'nothing'; })(E.tally(s));
const street = (i,x) => { const l=x&E.OPT.short?RULE.shortPlots:RULE.plots; return `your street with ${l[Math.min(i,l.length-1)]} plots`; };
// Every power, as [when, what]. when: 'now' at once and only once, 'always' from now on, 'end' when the game ends
function parts(pw,x,own){ const o=[]; if(!pw) return o; const add=(k,t)=>o.push([k,t]);
  if(pw.now) add('now',`you get ${goods(pw.now)}.`);
  if(pw.night) add('always',`at the start of every night you get ${goods(pw.night)}.`);
  if(pw.cheap) add('always',`your ${kinds(pw.cheap[0])} cost 1 ${G[pw.cheap[1]]} less.`);
  if(pw.built) add('always',`each time you build ${own?'a':'another'} ${KINDS[pw.built[0]]}, you get ${goods(pw.built[1])}.`);
  if(pw.row) add('always',`each time you build ${own?'a':'another'} building in ${street(pw.row[0],x)}, you get ${goods(pw.row[1])}.`);
  if(pw.more) add('always',`each time you use your lamp at the ${PLACES[pw.more[0]].name}, you also get ${goods(pw.more[1])}.`);
  if(pw.catch) add('always',`each time a goods card gives you ${G[pw.catch[0]]}, you also get ${goods(pw.catch[1])}.`);
  if(pw.dive) add('always',`you give nothing at the ${PLACES.pearl.name}.`);
  if(pw.store) add('always',`your store holds ${pw.store} more goods.`);
  if(pw.dock) add('always',`your dock holds ${pl(pw.dock,'more building','more buildings')}.`);
  if(pw.shelter) add('always',pw.shelter>4?'you never pay for a storm.':`a storm asks you for ${pl(pw.shelter,'good')} less and ${pl(pw.shelter,'point')} less. If that leaves 0 of one, you pay nothing.`);
  if(pw.fog) add('always','your lamps may stand in the fog.');
  if(pw.face) add('always','your lamps may face the other player’s lamps.');
  if(pw.ferry) add('always','once a night you may move one of your boats to a square next to it.');
  if(pw.per) add('end',`${pl(pw.per[1],'point')} for each of your ${kinds(pw.per[0])}, this one included.`);
  if(pw.full) add('end',`${pl(pw.full,'point')} for each full street.`);
  if(pw.plain) add('end',pw.plain<1?`1 point for every ${1/pw.plain} of your buildings without a power.`:`${pl(pw.plain,'point')} for each of your buildings without a power.`);
  if(pw.all) add('end',`${pl(pw.all,'point')} if you have all five kinds of building.`);
  if(pw.most) add('end',`${pl(pw.most[1],'point')} if you have more ${kinds(pw.most[0])} than the other player.`);
  if(pw.left) add('end',pw.left[0]==='*'?`${pl(pw.left[1],'point')} for every 3 goods you have left.`:`${pl(pw.left[1],'point')} for each ${GOODS[pw.left[0]]} you have left.`);
  if(pw.pair) add('end',`${pl(pw.pair[2],'point')} for each pair of a ${KINDS[pw.pair[0]]} and a ${KINDS[pw.pair[1]]}.`);
  return o; }
const WHEN = {now:'At once',always:'Always',end:'At the end'};
const cap = t => t[0].toUpperCase()+t.slice(1);
// one label for everything that works at the same time
const lines = l => ['now','always','end'].map(w=>{ const t=l.filter(x=>x[0]===w).map(x=>x[1]); return t.length?`<b>${WHEN[w]}:</b> ${t.map((x,i)=>i?cap(x):x).join(' ')}`:''; }).filter(Boolean).join(' ');
const powerOf = (id,x) => parts(HOUSES[id].pw,x), power = (id,x) => lines(powerOf(id,x));
const keeperK = id => KEEPERS.find(k=>k.id===id);
const keeper = (id,x) => { const K=keeperK(id); return (K.start?`<b>At the start:</b> you get ${goods(K.start)}. `:'')+lines(parts(K.pw,x,true)); };
const src = id => id&&id[0]==='k'?keeperK(id.slice(1)).name:HOUSES[id]?HOUSES[id].name:'';      // who a power belongs to, as the engine names it
// goods cards. '??' any 2 goods
const card = g => { const s=E.DRIFT[g], n=E.asks(s), r=s.replace(/\?/g,''); return [r?goods(r):'',n?(n>1?`${n} goods of your choice`:'1 good of your choice'):''].filter(Boolean).join(' and '); };
// the options, in the order they are shown: bit, name, what it changes, and which are expansions
const OPTIONS = [
  {k:'short',  name:'Short game',   say:`${RULE.shortNights} nights instead of ${RULE.nights}, and two streets instead of three. About half as long.`},
  {k:'shore',  name:'Mixed shore',  say:'The 12 places lie in a different order in every game.'},
  {k:'mirrors',name:'Mirrors',      say:`Each of you has ${RULE.mirrors} mirrors. A mirror turns the beam of a lamp to the left or to the right.`,big:1},
  {k:'corners',name:'Corner Lamps', say:'Lamps may also stand on the 4 corners. From there they shine diagonally.',big:1},
  {k:'keepers',name:'Keepers',      say:'Each of you plays as one of 12 people, each with a power of their own.',big:1},
  {k:'moon',   name:'Moonlight',    say:'Every night one water square has an extra gift for the boat that goes there.',big:1},
  {k:'goals',  name:'Goals',        say:`Three goals for both of you. The first to reach one gets ${RULE.goal[0]} points, the second ${RULE.goal[1]}.`,big:1},
  {k:'far',    name:'Far Islands',  say:`${E.HIDS.filter(h=>HOUSES[h].far).length} more buildings, with new powers.`,big:1},
];
const chosen = x => OPTIONS.filter(o=>x&E.OPT[o.k]).map(o=>o.name), list = l => l.length>1?l.slice(0,-1).join(', ')+' and '+l[l.length-1]:l[0]||'';
return {goods,parts,powerOf,power,WHEN,keeper,keeperK,src,card,OPTIONS,chosen,list,street,kinds};
})();
