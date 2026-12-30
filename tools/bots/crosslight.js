// Bot for the Nearby tests: the body of an async function run in the Crosslight page on one device.
// Makes one legal move if this device may: the computer player's choice. Nothing is hidden in this game, so the table device may make any move too.
// Returns {over, moves, hash, mine, moved} like every game's bot.
const X = window.__CL;
if (!X || !X.G || !X.S) return {err: 'no game open'};
for (let k = 0; k < 80 && X.playing; k++) await new Promise(r => setTimeout(r, 50));      // the last move is still being acted out
const may = () => !X.S.over && X.live(), n = X.G.moves.length;
const info = extra => Object.assign({over: !!X.S.over, moves: X.G.moves.length, hash: X.P.stateHash(X.S), mine: may()}, extra);
if (!may()) return info({moved: false});
const a = X.AI.choose(X.S, 0);
X.act(a);
return info({moved: X.G.moves.length > n});
