// ===== SECOND: the rules of Crosslight told a second time, from DESIGN.md, by someone who had not read src/engine.js. =====
// Slow, plain and long on purpose: small steps, words instead of letters, no tricks. It takes from the engine only what chance decided (the shuffled piles, the first
// night's water, the order of the places, the storms, the moon, the goals, the dealt keepers, who starts) and the printed tables (costs, powers).
// READ holds the places where DESIGN.md can be read in two ways; each one is set to what the engine does and is explained in notes/audit.md.
const SECOND = (() => {
const READ = {
  bellShiftsTurns: true,    // after a bell night, does the taking turns go on from the one who rang (true) or by the old order (false)?
  moonWhenLeft: true,       // a boat that leaves the building: does it still get the moon's gift?
  moonCaught: false,         // does the moon's gift count as something the boat brought (Fishing Boat and the like)?
  rowCountsItself: false,    // Tree House built in the street of 3: does it pay for itself?
  boatsShareSquare: false,   // may both players have a boat on one square?
  mirrorMaySendOut: false,   // may a mirror stand where it turns the beam straight out of the bay?
  leftBoatEmptiesLate: true, // a boat nobody used: its square is emptied only at dawn (true) or as soon as that player's turn ends (false)?
  driftIsCaught: true,       // does the card from the Driftwood Bank count for "when a boat brings that good"?
  pearlIsAnyGood: false,     // storms "all of one kind" and "all different": may pearls stand in for what is missing? (DESIGN.md: "a pearl counts as any one good")
  shortBakery: true,         // short game has no third street: does "when you build in the street of 5" then mean the longest street?
  ferryPowersAddUp: false,   // two buildings that let a boat move once a night: twice a night?
  adaChooses: false,         // Ada's extra good: the player's choice, or the one they have least of (after paying the diver)?
};
const LETTER = {wood:'w', glass:'g', coral:'c', pearl:'p', point:'s'};
const WORD = {w:'wood', g:'glass', c:'coral', p:'pearl', s:'point'};
const THREE_GOODS = ['wood','glass','coral'];
const other = who => { if(who==='A') return 'B'; return 'A'; };

// ---------- the bay as a picture ----------
// A 5 by 5 table: rows 0..4, columns 0..4; the water is rows 1..3, columns 1..3; the rest is shore.
const TABLE = [
  ['c12','p0', 'p1', 'p2', 'c13'],
  ['p11','q0', 'q1', 'q2', 'p3' ],
  ['p10','q3', 'q4', 'q5', 'p4' ],
  ['p9', 'q6', 'q7', 'q8', 'p5' ],
  ['c15','p8', 'p7', 'p6', 'c14']];
function whereIs(name){ for(let row=0;row<5;row++) for(let col=0;col<5;col++) if(TABLE[row][col]===name) return {row, col}; throw new Error('no '+name); }
function shoreName(place){ if(place>=12) return 'c'+place; return 'p'+place; }
function waterAt(row, col){ if(row<1||row>3||col<1||col>3) return -1; return Number(TABLE[row][col].slice(1)); }
// The way a lamp looks: from the edge towards the water
function wayOf(place){
  if(place===12) return 'SE'; if(place===13) return 'SW'; if(place===14) return 'NW'; if(place===15) return 'NE';
  if(place<=2) return 'S'; if(place<=5) return 'W'; if(place<=8) return 'N'; return 'E';
}
const STEP = {N:[-1,0], NE:[-1,1], E:[0,1], SE:[1,1], S:[1,0], SW:[1,-1], W:[0,-1], NW:[-1,-1]};
const COMPASS = ['N','NE','E','SE','S','SW','W','NW'];   // clockwise
function turnRight(way){ return COMPASS[(COMPASS.indexOf(way)+2)%8]; }
function turnLeft(way){ return COMPASS[(COMPASS.indexOf(way)+6)%8]; }
// The squares a lamp lights, one after the other, and the ways the light goes over each of them
function lightOf(place, mirrorSquare, mirrorTurn){
  let {row, col} = whereIs(shoreName(place)), way = wayOf(place), turned = false; const lit = [];
  for(let guard=0; guard<20; guard++){
    row += STEP[way][0]; col += STEP[way][1];
    const square = waterAt(row, col); if(square<0) return lit;
    const ways = [way];
    if(!turned && mirrorSquare===square){ turned = true; way = mirrorTurn==='l' ? turnLeft(way) : turnRight(way); ways.push(way); }
    lit.push({square, ways});
  }
  throw new Error('light without end');
}
function placeAcross(place){   // walk straight over the water to the far shore
  let {row, col} = whereIs(shoreName(place)); const way = wayOf(place);
  do { row += STEP[way][0]; col += STEP[way][1]; } while(waterAt(row,col)>=0);
  return Number(TABLE[row][col].slice(1));
}
function axis(way){ if(way==='N'||way==='S') return 'NS'; if(way==='E'||way==='W') return 'EW'; if(way==='NE'||way==='SW') return 'NESW'; return 'NWSE'; }
function crossingsOf(lamps){
  const found = [];
  for(let square=0; square<9; square++){
    let crossed = false;
    for(let i=0;i<lamps.length;i++) for(let j=i+1;j<lamps.length;j++){
      const one = lightOf(lamps[i].place, lamps[i].mirrorSquare, lamps[i].mirrorTurn).find(x=>x.square===square);
      const two = lightOf(lamps[j].place, lamps[j].mirrorSquare, lamps[j].mirrorTurn).find(x=>x.square===square);
      if(!one||!two) continue;
      for(const a of one.ways) for(const b of two.ways) if(axis(a)!==axis(b)) crossed = true;   // the same line is not a crossing; on a mirror's square a beam runs both ways
    }
    if(crossed) found.push(square);
  }
  return found;
}
function nextTo(square){ const at = whereIs('q'+square), list = [];
  for(const way of ['N','E','S','W']){ const s = waterAt(at.row+STEP[way][0], at.col+STEP[way][1]); if(s>=0) list.push(s); } return list; }

const moonIsOn = S => (S.x & E.OPT.moon)!==0;
// ---------- setting up: everything chance decided comes from the engine's first state ----------
function start(engineState){
  const S = engineState, yes = name => (S.x & E.OPT[name])!==0;
  const game = {
    options:{short:yes('short'), mirrors:yes('mirrors'), corners:yes('corners'), keepers:yes('keepers'), moon:yes('moon'), goals:yes('goals')},
    night:0, starter:S.first, first:S.first, whoseTurn:null, step:'', shore:S.lay.slice(), fogStart:S.from,
    water:S.water.map(x=>x.g!==undefined?{goods:x.g}:{house:x.h}),
    goodsPile:S.deckG.slice(), housePile:S.deckH.slice(), usedGoods:[], usedHouses:[],
    storms:S.storms.slice(), moonNights:moonIsOn(S)?S.moon.map(m=>({square:m.q, gift:m.g})):null,
    goals:S.goals?S.goals.map(g=>({name:g.k, reachedBy:[]})):[],
    players:{}, question:null, rang:null, filled:false, result:null, hint:null, notes:{}};
  game.lastNight = game.options.short ? 8 : 12; game.plots = game.options.short ? [3,4] : [3,4,5]; game.stormNights = game.options.short ? [3,6] : [3,6,9,12];
  for(const who of ['A','B']){
    game.players[who] = {wood:2, glass:2, coral:2, pearl:0, point:3, streets:game.plots.map(()=>[]), dock:[], shelter:false,
      mirrors:game.options.mirrors?3:0, keeper:null, dealt:null, lamps:[], boats:[], ferryPowerUsed:0, goalPoints:0};
  }
  game.players[other(S.first)].coral += 1;
  if(game.options.keepers){
    for(const who of ['A','B']) game.players[who].dealt = S.P[who].deal.slice();
    game.step = 'choose keeper'; game.whoseTurn = other(S.first);
  } else beginNight(game);
  return game;
}

// A made-up state (tests build them by hand): everything visible is read from it, as you would read a table somebody else has set up
function readTable(S){
  const game = start({...S, P:{A:{...S.P.A, deal:['0','1']}, B:{...S.P.B, deal:['0','1']}}});
  game.night = S.night; game.first = S.first; game.fog = S.fog; game.rang = S.bell; game.whoseTurn = S.cur;
  game.step = {keeper:'choose keeper', lamp:'lamps', boat:'boats', take:'take', drop:'tidy', storm:'storm'}[S.ph];
  game.usedGoods = S.outG.slice(); game.usedHouses = S.outH.slice(); game.goodsPile = S.deckG.slice(); game.housePile = S.deckH.slice();
  game.goals = S.goals?S.goals.map(g=>({name:g.k, reachedBy:g.by.slice()})):[];
  game.wasThere = {};
  for(const who of ['A','B']){ const p = S.P[who], q = game.players[who];
    for(const l of 'wgcps') q[WORD[l]] = p[l];
    q.streets = p.isle.map(r=>r.slice()); q.dock = p.dock.slice(); q.shelter = !!p.bag; q.mirrors = p.mirrors; q.keeper = p.keeper; q.goalPoints = p.goal; q.ferryPowerUsed = p.ferried;
    q.lamps = p.lamps.map(l=>({place:l.p, used:!!l.u, mirrorSquare:l.m, mirrorTurn:l.d})); q.boats = p.boats.map(b=>({square:b.q, used:!!b.u}));
    if(buildingsOf(q).length===game.plots.reduce((a,b)=>a+b,0)) game.filled = true; }
  return game;
}

// ---------- what a player's buildings and keeper can do ----------
function buildingsOf(player){ const list = []; for(const street of player.streets) for(const id of street) list.push(id); return list; }
function kindOf(id){ return id.charAt(0); }
function howMany(player, kind){ let n = 0; for(const id of buildingsOf(player)) if(kindOf(id)===kind) n++; return n; }
function powersOf(player){
  const list = [];
  for(const id of buildingsOf(player)) if(E.HOUSES[id].pw) list.push({from:id, power:E.HOUSES[id].pw});
  if(player.keeper!==null){ const k = E.KEEPERS.find(x=>x.id===player.keeper); if(k.pw) list.push({from:'keeper', power:k.pw}); }
  return list;
}
function addUp(player, name){ let n = 0; for(const x of powersOf(player)) if(typeof x.power[name]==='number') n += x.power[name]; return n; }
function hasPower(player, name){ return powersOf(player).some(x=>x.power[name]!==undefined); }
function storeLimit(player){ return 10 + addUp(player,'store'); }
function dockLimit(player){ return 1 + addUp(player,'dock'); }
function goodsIn(player){ return player.wood+player.glass+player.coral+player.pearl; }
function priceOf(player, id){
  const price = {wood:0, glass:0, coral:0, pearl:0};
  for(const letter of E.HOUSES[id].cost) price[WORD[letter]]++;
  for(const x of powersOf(player)) if(x.power.cheap && x.power.cheap[0]===kindOf(id)){ const good = WORD[x.power.cheap[1]]; if(price[good]>0) price[good]--; }
  return price;
}
function canPay(player, price){ for(const good of Object.keys(price)) if(player[good]<price[good]) return false; return true; }
function hasPlot(game, player, street){ return street>=0 && street<game.plots.length && player.streets[street].length<game.plots[street]; }
function streetsFor(game, player, id){ const list = []; if(!canPay(player, priceOf(player,id))) return list; for(let r=0;r<game.plots.length;r++) if(hasPlot(game,player,r)) list.push(r); return list; }

// ---------- giving and taking ----------
function give(player, letters){ for(const letter of letters) player[WORD[letter]]++; }
function take(player, letters){ for(const letter of letters){ player[WORD[letter]]--; if(player[WORD[letter]]<0) throw new Error('below nothing'); } }
function streetMeant(game, r){ if(READ.shortBakery && r>=game.plots.length) return game.plots.length-1; return r; }
function putUp(game, who, id, street){
  const player = game.players[who], price = priceOf(player, id);
  for(const good of Object.keys(price)) player[good] -= price[good];
  const before = powersOf(player);
  player.streets[street].push(id);
  if(E.HOUSES[id].pw && E.HOUSES[id].pw.now) give(player, E.HOUSES[id].pw.now);
  for(const x of before) if(x.power.built && x.power.built[0]===kindOf(id)) give(player, x.power.built[1]);
  for(const x of READ.rowCountsItself?powersOf(player):before) if(x.power.row && streetMeant(game,x.power.row[0])===street) give(player, x.power.row[1]);
  if(buildingsOf(player).length===game.plots.reduce((a,b)=>a+b,0)) game.filled = true;
}

// ---------- the piles. The top card is the last one of the list. ----------
// When a pile has run out the used cards are shuffled. Which order that gives is chance, so it is asked from the engine ("hint"), but the cards must be the right ones.
function sorted(list){ return list.slice().sort((a,b)=>String(a)<String(b)?-1:String(a)>String(b)?1:0); }
function topCard(game, kind){
  const pile = kind==='goods'?game.goodsPile:game.housePile, used = kind==='goods'?game.usedGoods:game.usedHouses;
  if(pile.length===0){
    if(used.length===0) return undefined;
    while(used.length) pile.push(used.pop());
    game.shuffled[kind] = true; game.notes['shuffled '+kind] = (game.notes['shuffled '+kind]||0)+1;
  }
  if(!game.shuffled[kind]) return pile.pop();
  const wanted = game.hint(kind), at = pile.indexOf(wanted);
  if(at<0) throw new Error('the engine drew '+wanted+', which is not in the shuffled '+kind+' pile');
  pile.splice(at,1); return wanted;
}

// ---------- the course of a night ----------
function whoStartsNight(game, night){ if(night%2===1) return game.starter; return other(game.starter); }
function beginNight(game){
  const before = game.first; game.night++;
  if(game.night===1) game.first = game.starter;
  else if(game.rang!==null) game.first = game.rang;
  else if(READ.bellShiftsTurns) game.first = other(before);
  else game.first = whoStartsNight(game, game.night);
  game.rang = null;
  game.fog = (game.fogStart + game.night - 1) % 12;
  for(const who of ['A','B']){ const player = game.players[who]; player.lamps = []; player.boats = []; player.ferryPowerUsed = 0; }
  for(const who of [game.first, other(game.first)]) for(const x of powersOf(game.players[who])) if(x.power.night) give(game.players[who], x.power.night);
  game.step = 'lamps'; game.whoseTurn = game.first;
  lampTurn(game, game.first);
}
function whyNoLamp(game, who, place){
  const mine = game.players[who], theirs = game.players[other(who)];
  if(place>=12 && !game.options.corners) return 'no corners';
  if(place===game.fog && !hasPower(mine,'fog')) return 'fog';
  if(mine.lamps.concat(theirs.lamps).some(l=>l.place===place)) return 'taken';
  if(theirs.lamps.some(l=>l.place===placeAcross(place)) && !hasPower(mine,'face')) return 'facing';
  return '';
}
function placesForLamp(game, who){ const list = []; for(let p=0;p<16;p++) if(whyNoLamp(game,who,p)==='') list.push(p); return list; }
function lampTurn(game, wanted){   // whose turn it is to put a lamp; the other one goes on when somebody can't
  const canGo = who => game.players[who].lamps.length<3 && placesForLamp(game,who).length>0;
  if(canGo(wanted)) game.whoseTurn = wanted;
  else if(canGo(other(wanted))) game.whoseTurn = other(wanted);
  else sendBoats(game);
}
function squaresForBoat(game, who){
  const list = [];
  for(const square of crossingsOf(game.players[who].lamps)){
    if(game.players[who].boats.some(b=>b.square===square)) continue;
    if(!READ.boatsShareSquare && game.players[other(who)].boats.some(b=>b.square===square)) continue;
    list.push(square);
  }
  return list;
}
function sendBoats(game){
  for(const who of [game.first, other(game.first)]){
    const player = game.players[who], free = squaresForBoat(game,who), boatsLeft = 2-player.boats.length;
    if(boatsLeft===0) continue;
    if(free.length>boatsLeft){ game.step = 'boats'; game.whoseTurn = who; return; }
    for(const square of free) player.boats.push({square, used:false});
  }
  beginTaking(game, game.first);
}
// A turn never ends by itself. Only somebody who has nothing at all to use when the turn comes is passed over.
function nothingToUse(player){ return player.boats.length===0 && player.lamps.every(l=>l.place>=12); }
function beginTaking(game, who){ game.step = 'take'; game.whoseTurn = who; if(nothingToUse(game.players[who])) finishTaking(game); }
function finishTaking(game){
  const player = game.players[game.whoseTurn];
  for(const boat of player.boats) if(!boat.used){ if(!READ.leftBoatEmptiesLate) emptySquare(game, boat.square, true); boat.used = 'left'; }
  if(goodsIn(player)>storeLimit(player)){ game.step = 'tidy'; return; }
  nextPlayer(game);
}
function nextPlayer(game){
  if(game.whoseTurn===game.first) beginTaking(game, other(game.first));
  else newThings(game);
}
function emptySquare(game, square, toUsed){   // toUsed: the card goes to the used cards
  const thing = game.water[square]; if(!thing) return;
  if(toUsed){ if(thing.house!==undefined) game.usedHouses.push(thing.house); else game.usedGoods.push(thing.goods); }
  game.wasThere[square] = thing.house!==undefined?'house':'goods'; game.water[square] = null;
}
function newThings(game){
  for(const who of ['A','B']) for(const boat of game.players[who].boats) if(boat.used==='left') emptySquare(game, boat.square, true);
  for(let square=0; square<9; square++) if(game.water[square]===null){
    game.nowAt = square;
    if(game.wasThere[square]==='goods') game.water[square] = {house:topCard(game,'house')};
    else game.water[square] = {goods:topCard(game,'goods')};
  }
  game.nowAt = -1; game.wasThere = {};
  if(game.stormNights.includes(game.night)){ game.step = 'storm'; game.whoseTurn = game.first; stormSpares(game); }
  else endNight(game);
}
function stormAsks(game, who){
  const storm = E.STORMS[game.storms[game.stormNights.indexOf(game.night)]][1], less = addUp(game.players[who],'shelter');
  return {goods:Math.max(0,storm.n-less), points:Math.max(0,storm.pts-less), rule:storm.same?'all of one kind':storm.mix?'all different':'any'};
}
function stormSpares(game){ const asks = stormAsks(game, game.whoseTurn); if(asks.goods===0||asks.points===0) afterStorm(game); }
function afterStorm(game){ if(game.whoseTurn===game.first){ game.whoseTurn = other(game.first); stormSpares(game); } else endNight(game); }
function goodsPayStorm(asks, letters){   // may these goods pay for the storm? a pearl counts as any one good
  if(letters.length!==asks.goods) return false;
  const plain = letters.split('').filter(x=>x!=='p');
  if(asks.rule==='all of one kind') return READ.pearlIsAnyGood ? plain.every(x=>x===plain[0]) : new Set(letters).size===1;
  if(asks.rule==='all different') return READ.pearlIsAnyGood ? new Set(plain).size===plain.length && letters.length<=3 : new Set(letters).size===letters.length;
  return true;
}
function endNight(game){ if(game.filled || game.night===game.lastNight) finish(game); else beginNight(game); }

// ---------- goals ----------
function goalReached(game, player, name){
  const kindsCount = ['h','b','w','g','t'].map(k=>howMany(player,k)), all = buildingsOf(player);
  if(name==='a') return kindsCount.every(n=>n>=1);
  if(name==='b') return kindsCount.some(n=>n>=3);
  if(name==='c') return player.streets.some((street,r)=>street.length===game.plots[r]);
  if(name==='d') return player.pearl>=3;
  if(name==='e') return goodsIn(player)>=9;
  if(name==='f') return all.length>=6;
  if(name==='g') return all.filter(id=>E.HOUSES[id].pw).length>=4;
  if(name==='h') return kindsCount.filter(n=>n>=2).length>=3;
  if(name==='i') return all.filter(id=>E.HOUSES[id].pts>=3).length>=2;
  if(name==='j') return player.streets.every(street=>street.length>=2);
  if(name==='k') return player.wood>=6||player.glass>=6||player.coral>=6;
  if(name==='l') return howMany(player,'t')>=2;
  throw new Error('goal '+name);
}
function lookAtGoals(game, who){
  for(const goal of game.goals) if(!goal.reachedBy.includes(who) && goalReached(game, game.players[who], goal.name)){
    game.players[who].goalPoints += goal.reachedBy.length===0 ? 4 : 2; goal.reachedBy.push(who);
  }
}

// ---------- the end ----------
function streetPoints(game, player, r){
  const street = player.streets[r]; if(street.length<game.plots[r]) return 0;
  const different = new Set(street.map(kindOf)).size;
  if(different===1) return {3:4, 4:6, 5:9}[game.plots[r]];
  if(different===street.length) return {3:2, 4:3, 5:5}[game.plots[r]];
  return 0;
}
function powerPoints(game, who, power){
  const player = game.players[who], rival = game.players[other(who)]; let points = 0;
  if(power.per) points += howMany(player,power.per[0])*power.per[1];
  if(power.full) for(let r=0;r<game.plots.length;r++) if(player.streets[r].length===game.plots[r]) points += power.full;
  if(power.plain){ let n = 0; for(const id of buildingsOf(player)) if(!E.HOUSES[id].pw) n++; points += Math.floor(n*power.plain); }
  if(power.all && ['h','b','w','g','t'].every(k=>howMany(player,k)>0)) points += power.all;
  if(power.most && howMany(player,power.most[0])>howMany(rival,power.most[0])) points += power.most[1];
  if(power.left){ if(power.left[0]==='*') points += Math.floor(goodsIn(player)/3)*power.left[1]; else points += player[WORD[power.left[0]]]*power.left[1]; }
  if(power.pair) points += Math.min(howMany(player,power.pair[0]),howMany(player,power.pair[1]))*power.pair[2];
  return points;
}
function scoreOf(game, who){
  const player = game.players[who], sheet = {pointsKept:player.point, buildings:0, streets:0, powers:0, goals:player.goalPoints, mirrors:player.mirrors};
  for(const id of buildingsOf(player)) sheet.buildings += E.HOUSES[id].pts;
  for(let r=0;r<game.plots.length;r++) sheet.streets += streetPoints(game,player,r);
  for(const x of powersOf(player)) sheet.powers += powerPoints(game,who,x.power);
  sheet.total = sheet.pointsKept+sheet.buildings+sheet.streets+sheet.powers+sheet.goals+sheet.mirrors; sheet.goodsLeft = goodsIn(player);
  return sheet;
}
function finish(game){
  const a = scoreOf(game,'A'), b = scoreOf(game,'B'); let winner = 'draw', byGoods = false;
  if(a.total>b.total) winner = 'A'; else if(b.total>a.total) winner = 'B';
  else if(a.goodsLeft!==b.goodsLeft){ byGoods = true; winner = a.goodsLeft>b.goodsLeft?'A':'B'; }
  game.step = 'over'; game.result = {winner, byGoods, A:a, B:b};
}

// ---------- every move a player may make, in the engine's way of writing moves ----------
function choices(howMany_, letters){   // all ways to choose n goods when order doesn't matter
  if(howMany_===0) return ['']; const out = [];
  letters.forEach((letter,i)=>{ for(const rest of choices(howMany_-1, letters.slice(i))) out.push(letter+rest); }); return out;
}
function has(player, letters){ const left = {w:player.wood,g:player.glass,c:player.coral,p:player.pearl}; for(const l of letters){ if(!left[l]) return false; left[l]--; } return true; }
function swaps(player){   // up to three swaps, each: one wood, glass or coral for another of them
  const single = []; for(const a of 'wgc') for(const b of 'wgc') if(a!==b) single.push(a+b);
  const out = []; const grow = (list, from) => { if(list.length) out.push(list.join('')); if(list.length===3) return; for(let i=from;i<single.length;i++){ const next = list.concat(single[i]); if(has(player,next.map(x=>x[0]).join(''))) grow(next,i); } };
  grow([],0); return out;
}
function unknownsOn(card){ return E.DRIFT[card].split('').filter(x=>x==='?').length; }
function ferryTargets(game, who, from){
  return nextTo(from).filter(to => game.water[to]!==null && !['A','B'].some(w=>game.players[w].boats.some(b=>b.square===to && b.used===false)) && !['A','B'].some(w=>game.players[w].boats.some(b=>b.square===to)));
}
function moves(game){
  const who = game.whoseTurn, player = game.players[who], list = [];
  if(game.step==='choose keeper') return [{t:'keeper',i:0},{t:'keeper',i:1}];
  if(game.step==='lamps'){
    for(const place of placesForLamp(game,who)){
      list.push({t:'lamp',p:place});
      if(player.mirrors>0) for(const x of lightOf(place)) for(const turn of ['l','r']){
        const lit = lightOf(place, x.square, turn); if(!READ.mirrorMaySendOut && lit[lit.length-1].square===x.square) continue;
        list.push({t:'lamp',p:place,m:x.square,d:turn});
      }
    } return list;
  }
  if(game.step==='boats') return squaresForBoat(game,who).map(q=>({t:'boat',q}));
  if(game.step==='tidy') return choices(goodsIn(player)-storeLimit(player), ['w','g','c','p']).filter(s=>has(player,s)).map(s=>({t:'drop',s}));
  if(game.step==='storm'){
    const asks = stormAsks(game,who); list.push({t:'storm',s:'s'}); if(player.shelter) list.push({t:'storm',s:'b'});
    for(const s of choices(asks.goods, ['w','g','c','p'])) if(has(player,s)&&goodsPayStorm(asks,s)) list.push({t:'storm',s}); return list;
  }
  if(game.step!=='take') return list;
  const housePlans = (id, extra) => {   // build it in a street, or put it on the dock
    for(const r of streetsFor(game,player,id)) list.push({...extra, r});
    if(player.dock.length<dockLimit(player)) list.push({...extra, r:'s'});
  };
  if(game.question){
    if(game.question.kind==='choose goods') return choices(game.question.number,['w','g','c']).map(s=>({t:'pick',s}));
    game.question.cards.forEach((id,i)=>housePlans(id,{t:'new',i})); list.push({t:'new',i:0,r:'x'}); return list;
  }
  for(const lamp of player.lamps){
    if(lamp.used||lamp.place>=12) continue;
    const at = {t:'place',p:lamp.place}, name = game.shore[lamp.place];
    if(name==='wood'||name==='glass'||name==='coral'||name==='drift'||name==='look') list.push(at);
    if(name==='shelter' && !player.shelter) list.push(at);
    if(name==='bell') for(const s of ['w','g','c']) list.push({...at,s});
    if(name==='pearl') for(const s of ['w','g','c']) if(has(player,s)) list.push({...at,s});
    if(name==='trade') for(const s of swaps(player)) list.push({...at,s});
    if(name==='sell') for(let n=1;n<=4;n++) for(const s of choices(n,['w','g','c','p'])){ if(!has(player,s)) continue; let worth = 0; for(const l of s) worth += l==='p'?2:1; if(worth===2||worth===4) list.push({...at,s}); }
    if(name==='ferry') for(const boat of player.boats) if(!boat.used) for(const to of ferryTargets(game,who,boat.square)) list.push({...at,a:boat.square,b:to});
    if(name==='build') player.dock.forEach((id,i)=>{ for(const r of streetsFor(game,player,id)) list.push({...at,i,r}); for(const s of ['w','g','c']) list.push({...at,i,r:'x',s}); });
  }
  for(const boat of player.boats){
    if(boat.used) continue; const thing = game.water[boat.square], base = {t:'take',q:boat.square};
    if(thing.house!==undefined){ housePlans(thing.house, base); list.push({...base,r:'x'}); }
    else for(const s of choices(unknownsOn(thing.goods),['w','g','c'])) list.push({...base,s});
  }
  if(player.ferryPowerUsed<(READ.ferryPowersAddUp?addUp(player,'ferry'):Math.min(1,addUp(player,'ferry')))) for(const boat of player.boats) if(!boat.used) for(const to of ferryTargets(game,who,boat.square)) list.push({t:'ferry',a:boat.square,b:to});
  list.push({t:'end'}); return list;
}

// ---------- making a move. `after` is the engine's state after the same move, asked only for what chance decided. ----------
function bonusFor(player, placeName){ for(const x of powersOf(player)) if(x.power.more && x.power.more[0]===placeName && x.power.more[1]!=='?') give(player, x.power.more[1]); }
function choiceBonus(player, placeName){ let n = 0; for(const x of powersOf(player)) if(x.power.more && x.power.more[0]===placeName && x.power.more[1]==='?') n++; return n; }
function scarcest(player){ let least = 'wood'; for(const good of THREE_GOODS) if(player[good]<player[least]) least = good; return least; }
function boatBrought(player, letters){ for(const x of powersOf(player)) if(x.power.catch && letters.includes(x.power.catch[0])) give(player, x.power.catch[1]); }
function moonShines(game, square){ if(!game.moonNights) return null; const m = game.moonNights[game.night-1]; return m.square===square ? m.gift : null; }
function moveBoat(player, from, to){ const boat = player.boats.find(b=>b.square===from && !b.used); boat.square = to; }
function handleHouse(game, who, id, r){   // built, docked or left; true when it was kept
  if(r==='x'){ game.usedHouses.push(id); return false; }
  if(r==='s'){ game.players[who].dock.push(id); return true; }
  putUp(game, who, id, r); return true;
}
function play(game, move, after){
  const who = game.whoseTurn, player = game.players[who];
  game.shuffled = {}; game.wasThere = game.wasThere||{};
  let lookedUp = 0;
  game.hint = kind => {
    if(game.nowAt>=0){ const w = after.water[game.nowAt]; return kind==='goods'?w.g:w.h; }
    if(kind==='goods') return after.fx.find(f=>f.k==='flip').g;
    return after.fx.find(f=>f.k==='look').h[lookedUp];
  };
  if(move.t==='keeper'){
    player.keeper = player.dealt[move.i]; give(player, E.KEEPERS.find(k=>k.id===player.keeper).start);
    if(who===game.first) beginNight(game); else game.whoseTurn = game.first;
  } else if(move.t==='lamp'){
    const lamp = {place:move.p, used:false}; if(move.m!==undefined){ lamp.mirrorSquare = move.m; lamp.mirrorTurn = move.d; player.mirrors--; }
    player.lamps.push(lamp); lampTurn(game, other(who));
  } else if(move.t==='boat'){
    player.boats.push({square:move.q, used:false}); sendBoats(game);
  } else if(move.t==='place'){
    const lamp = player.lamps.find(l=>l.place===move.p), name = game.shore[move.p]; lamp.used = true;
    if(name==='wood'||name==='glass'||name==='coral') player[name]++;
    if(name==='shelter') player.shelter = true;
    if(name==='bell'){ give(player,move.s); game.rang = who; }
    if(name==='pearl'){ take(player,move.s); player.pearl++; }
    if(name==='trade'){ let away = '', back = ''; for(let i=0;i<move.s.length;i+=2){ away += move.s[i]; back += move.s[i+1]; } take(player,away); give(player,back); }
    if(name==='sell'){ let worth = 0; for(const l of move.s) worth += l==='p'?2:1; take(player,move.s); player.point += worth===4?3:1; }
    if(name==='ferry') moveBoat(player,move.a,move.b);
    if(name==='build'){ const id = player.dock[move.i]; player.dock.splice(move.i,1); if(move.r==='x'){ game.usedHouses.push(id); give(player,move.s); } else putUp(game,who,id,move.r); }
    bonusFor(player,name);
    if(name==='drift'){
      const card = topCard(game,'goods'), printed = E.DRIFT[card].replace(/\?/g,''); game.usedGoods.push(card);
      if(unknownsOn(card)) game.question = {kind:'choose goods', number:unknownsOn(card), printed}; else { give(player, printed); if(READ.driftIsCaught) boatBrought(player, printed); }
    }
    if(name==='look'){ const cards = []; for(let i=0;i<2;i++){ lookedUp = i; const c = topCard(game,'house'); if(c!==undefined) cards.push(c); } if(cards.length) game.question = {kind:'two cards', cards}; }
    if(!READ.adaChooses) for(let i=0;i<choiceBonus(player,name);i++) player[scarcest(player)]++;
    else if(choiceBonus(player,name)) game.question = {kind:'choose goods', number:choiceBonus(player,name), printed:''};
  } else if(move.t==='pick'){
    const all = game.question.printed+move.s; give(player,all); if(READ.driftIsCaught && game.question.printed!==null) boatBrought(player,all); game.question = null;
  } else if(move.t==='new'){
    const cards = game.question.cards.slice(); game.question = null;
    if(move.r!=='x'){ const id = cards[move.i]; cards.splice(move.i,1); if(move.r==='s') player.dock.push(id); else putUp(game,who,id,move.r); }
    while(cards.length) game.housePile.unshift(cards.shift());
  } else if(move.t==='take'){
    const boat = player.boats.find(b=>b.square===move.q && !b.used), thing = game.water[move.q], gift = moonShines(game,move.q); let kept = true;
    boat.used = true; emptySquare(game, move.q, thing.house===undefined);
    if(thing.house!==undefined){ kept = handleHouse(game,who,thing.house,move.r); if(gift!==null && READ.moonCaught && (kept||READ.moonWhenLeft)) boatBrought(player,gift); }
    else { const got = E.DRIFT[thing.goods].replace(/\?/g,'')+move.s; give(player,got); boatBrought(player, got+(gift!==null&&READ.moonCaught?gift:'')); }
    if(gift!==null && (kept||READ.moonWhenLeft)) give(player,gift);
  } else if(move.t==='ferry'){
    player.ferryPowerUsed++; moveBoat(player,move.a,move.b);
  } else if(move.t==='end'){
    for(const lamp of player.lamps) lamp.used = true;   // only bookkeeping: the turn is over
    finishTaking(game); lookAtGoals(game,who); lookAtGoals(game,other(who)); return settle(game,after);
  } else if(move.t==='drop'){
    take(player,move.s); nextPlayer(game);
  } else if(move.t==='storm'){
    if(move.s==='b') player.shelter = false;
    else if(move.s==='s') player.point = Math.max(0, player.point-stormAsks(game,who).points);
    else take(player,move.s);
    afterStorm(game);
  } else throw new Error('move '+move.t);
  lookAtGoals(game,who); lookAtGoals(game,other(who));
  settle(game,after);
}
function settle(game, after){   // a pile that was shuffled in this move now lies in the engine's order, if it holds the same cards
  if(game.shuffled.goods){ if(sorted(game.goodsPile).join()!==sorted(after.deckG).join()) throw new Error('the shuffled goods pile has other cards'); game.goodsPile = after.deckG.slice(); }
  if(game.shuffled.house){ if(sorted(game.housePile).join()!==sorted(after.deckH).join()) throw new Error('the shuffled building pile has other cards'); game.housePile = after.deckH.slice(); }
}
return {READ, start, readTable, moves, play, scoreOf, crossingsOf, lightOf, placeAcross, squaresForBoat, powersOf, buildingsOf, goodsIn, storeLimit, dockLimit, priceOf, stormAsks, streetPoints, powerPoints, goalReached, other, sorted, whyNoLamp, ferryTargets};
})();
