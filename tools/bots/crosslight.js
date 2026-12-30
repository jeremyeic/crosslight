// Bot for the Nearby tests: the body of an async function run in the Crosslight page on one device.
// Makes one legal move if this device may: the computer player's choice. Nothing is hidden in this game, so the table device may make any move too.
// Both players use their lamps and boats at the same time. What the second player does before the first one is done is not in the log yet (G.moves),
// it waits in G.q.m. It counts here as made, and it is part of the hash, so that "all devices agree" covers it too.
// Returns {over, moves, hash, mine, moved} like every game's bot.
const X = window.__CL;
if (!X || !X.G || !X.S) return {err: 'no game open'};
for (let k = 0; k < 80 && X.playing; k++) await new Promise(r => setTimeout(r, 50));      // the last move is still being acted out
const may = () => !X.S.over && X.live(), log = () => X.C || X.S;
const early = () => X.bothNow && X.bothNow(X.S) && X.G.q && X.G.q.k === X.P.aheadKey(log()) ? X.G.q.m : [];
const count = () => X.G.moves.length + early().length, n = count();
const info = extra => Object.assign({over: !!X.S.over, moves: count(), hash: X.P.stateHash(log()) + early().map(c => '.' + c).join(''), mine: may()}, extra);
if (!may()) return info({moved: false});
const a = X.AI.choose(X.plain ? X.plain(X.S) : X.S, 0);
const did = X.act(a);
return info({moved: did !== false && did !== undefined ? !!did : count() > n});
