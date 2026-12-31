# Crosslight: design brief

An original two-player game for phones, tablets and desktops. Two lighthouse keepers share one bay. Every night each puts three lamps on
the shore; where two of your own beams cross, your boat takes what floats there. The rules are `src/engine.js` (global `E`); this file says
them in words. If the two disagree, that is a bug: report it.

**Everything here is ours**: name, setting, buildings, costs, powers, numbers, words, drawings, music. Don't copy or imitate the board, cards,
art, wording or theme of any published game, nor any film's or studio's characters, places or look, nor any existing tune. Don't look
such things up.

## Words: one name per thing, always the same one
lamp, beam, **crossing** (a water square where two of your own beams cross), boat, **place** (one of the 12 on the shore), **water square**, **goods**
(wood, glass, coral; and pearls), **point**, **building**, kind (Home, Ship, Workshop, Garden, Tower), **island** (yours), **street** (a row of spaces; the code calls a space `plot`), **dock**
(where one building waits), **store** (your goods), **fog**, **storm**, **shelter**, night. Plain, literal, short sentences. Say what to tap and what happens. No metaphors,
no cute asides, no new names for things that have one. The user asked for exactly this: "Be very clear and simple".
From a first-time reader (2026-12-29): never "1 good" (say "1 wood, glass or coral", or "1 piece of goods" when pearls count too); never "mixed" (say "all different"); a Ship is a
building, a boat is what a player sends out; "straight across", never "opposite" or "facing"; "none", not "neither"; closed places get a cross, never the glow that means "tap here".

## The rules
**Goal:** the most points when the game ends.

**The bay** is 3 by 3 water squares. Round it are 12 places, 3 on each side, and 4 corners. Each water square holds goods or a building.
At the start goods lie on the corner squares and in the middle, buildings on the other four.

**You start** with 2 wood, 2 glass, 2 coral and 3 points. Chance decides who goes first; after
that you take turns going first, night by night.

**"Goods" to choose** ("1 good of your choice") are wood, glass or coral, never a pearl. A pearl counts in the store, and in a storm as any one good.
Powers of the same sort add up: two powers that move a boat once a night move two boats, or one boat twice.

**A night**
1. **Fog.** It covers one place. Every night it moves on to the next place, clockwise. It starts at the first place after a corner, on a side chosen by chance.
2. **Lamps.** The first player puts a lamp on a place, then the other, until both have put 3. A lamp can't go: in the fog; where a lamp stands; on the place
   straight across from the other player's lamp (your own is fine). Each lamp shines straight across the water: 3 squares.
3. **Boats.** Each player has 2 boats. They go to the squares where two of that player's own beams cross. Two lamps that face each other shine along the same line: that is not a crossing. If there are more crossings than boats (only with
   expansions), the first player chooses squares for both boats, then the other. One boat to a square: where both players' beams cross on the same square, the first player's boat gets it, if they send one there.
4. **Take.** Both players use their 3 lamps and 2 boats at the same time, in any order, and then tap I’m done. Anything may be left unused. (Nobody is done by themselves, so the last
   thing done can still be taken back. A player who has nothing to use is passed over.) The result is always the same as if the first player had done everything first and then the other: see "Both at once".
   They take turns, first player first, on a night when both can move a boat, on a night when the second player would draw from a pile that is too small, on one shared device and by sound.
   - A lamp does what its place says (below).
   - A boat takes what is in its square. **Goods** go to your store. A **building** you can build now (pay its cost), put on your dock (it holds 1), or leave. A square
     a boat was sent to is always emptied, whatever you did with it. After a boat has been moved away from a square, that square keeps what it has. The square of a boat that wasn't used is emptied at the end of the night; until then no other boat can go there.
   - A store holds 10 goods, pearls included. If you have more when you are done, put some back until you have 10.
5. **New things.** Each emptied square gets something new: a building where goods were, goods where a building was.
6. **Storm**, at the end of nights 3, 6, 9 and 12. The four storms are known from the start. Each asks for goods or points; the first player pays first. A pearl counts as any one good. Also when it asks for one kind or for different ones. If you
   have fewer points than asked, you lose what you have. A shelter pays for a whole storm. A power that makes storms cheaper takes its number off both the goods and the points; if either becomes 0, nothing is paid.

**The 12 places**
| Place | What it does |
|---|---|
| Wood Pier, Glass Beach, Coral Steps | take 1 of that |
| Driftwood Bank | turn over the top goods card and take it |
| Trading Post | swap up to 3 goods, one for one, for other goods (no pearls; you can't get back a kind you give) |
| Market | sell goods worth 2 for 1 point, or worth 4 for 3 points (a pearl is worth 2) |
| Ferry | move one unused boat to a square next to it (not diagonally) that has no boat and still has something in it. Your boat, before it takes |
| Builder | build the building on your dock and pay for it; or throw it away and take 1 good of your choice |
| Post Office | look at the top 2 building cards: build one, or put one on your dock, or neither. The rest go under the pile |
| Harbour Bell | take 1 good of your choice; you go first tomorrow, whoever's turn it would be |
| Storm Wall | take a shelter (you can have only 1) |
| Pearl Diver | swap 1 good for 1 pearl |

**Your island** has three streets: 3, 4 and 5 plots. Build in any street, always on its next free plot from the left. Buildings never move.
Most buildings give points; many have a power (see `HOUSES` in the engine for all of them, and the list of powers above it).
**A full street** scores at the end: all of one kind 4, 6 or 9 points (street of 3, 4, 5); all of different kinds 2, 3 or 5; anything else 0.

**The end:** after night 12, or at the end of the night in which somebody filled their island (12 buildings), its storm included.
Points: the ones you have, your buildings', full streets, powers, goals, 1 for each mirror left. The same number: more goods left wins; if that is the same too, it's a draw.

Nothing is secret but the order of the two card piles. Used goods cards and thrown-away buildings are shuffled again when a pile runs out.

The line is repeated three times at most (4, 12 and 28 seconds after it was sent), because a device never hears its own `Q` line back and the relay keeps only the newest 2,000 messages of a game: a page left open must not push the moves out. If every one of them is lost, the moves still arrive with the log once the first player is done. The number in the line counts within one night only (tests/both.py `waiting` and `lost`).

## Optional: each has its own switch, any mix works (`x` is a sum of the bits in `E.OPT`)
| Bit | Name | What it changes |
|---|---|---|
| 1 | Short game | 8 nights, streets of 3 and 4 plots (7 buildings end it), storms after nights 3 and 6 only |
| 2 | New shore | the 12 places lie in another order each game |
| 4 | **Mirrors** | each has 3 mirrors for the whole game. When you put a lamp you may put a mirror on one of the squares its beam crosses: the beam turns left or right there and goes on to the edge. A mirror can't send the beam straight out of the bay. Used once, then gone. Each one left is 1 point |
| 8 | **Corner Lamps** | lamps may also stand on the 4 corners. They give nothing themselves, but shine diagonally. You can't face the other player's corner lamp either |
| 16 | **Keepers** | each player is dealt 2 characters and plays one: a small gift at the start and a power for the whole game. The second player chooses first |
| 32 | **Moonlight** | each night the moon shines on one water square (tonight's and tomorrow's are shown). A boat that is used there also gets the moon's gift: a good, a pearl or a point, also when it leaves the building |
| 64 | **Goals** | three goals for both, counted at any moment of the game (the short game leaves out two long ones). The first to reach one gets 4 points, the other can still get 2 |
| 128 | **Far Islands** | 25 more buildings in the pile, with new powers |

## Look
A small bay at night, as if you leaned over a beautiful handmade miniature that is alive: dark clear water with slow swell and moon glitter, warm lit windows, thick soft fog that really creeps, and above all
**beams of light you can follow at a glance** from the lamp to the far edge. Every night has its own light: **dusk** while lamps are being placed (violet and rose sky, lamps come on one by one),
**deep night** when the last lamp is lit and the boats row out, **dawn** while things are taken (gold and pink, mist on the water). Storm: rain, wind, lightning far off. The game's end: full sunrise over both islands with everything lit.
As the game goes on the two islands grow into small harbour towns.
Clear before pretty. At a glance: every place, every water square, whose lamp and whose beam, what floats where. It must never be too dark to read on a phone in daylight.

**Clear and calm** (rebuilt after a player's report on an unfolded iPhone Duo held upright: "Beams are too hard to see, also things are too cluttered"). These hold in the bay and in Simple view:
- A beam is a band of real colour with sharp edges and a soft shine just outside it. Amber: one broad band. Violet: two rails. Never a pale haze. `world_check.py colour` measures how far a beam's colour is from the water and from the other beam, in every mood.
- Beams that run across keep to the upper half of their squares, labels lie in the lower half. Behind a label, a beam that runs up or down goes on as two shining sides of that label.
- A crossing is one small sign, round for Amber and square for Violet: dark with a boat (a boat goes here), full of colour (the boat is waiting), dim with a tick (it has taken its goods).
- A used lamp is dark and its beam much weaker, for both players, because both are at work at the same time.
- Each thing is shown once. Goods and buildings on the water are labels, not also models. Few trees, no small props, still dark water under the beams.

Players: **A** amber `#ffb43a` (lamp: a round lantern), **B** violet `#a98bff` (lamp: a tall, square lantern). Told apart by shape as well as colour.
Goods, by shape and colour: wood `#d9914e` (a plank bundle or log), glass `#4fd6c0` (a shard with facets), coral `#ff6f7d` (a branching twig), pearl `#f4f0ff` (a ball in a shell), point `#ffd65c` (a four-pointed star).
Kinds: Home `#ec6b4c` (a pitched red roof), Ship `#3f95e8` (a two-master), Workshop `#b98a5a` (an anvil or a saw-tooth roof with chimney), Garden `#55b85f` (a leaf), Tower `#efe9da` (a tower with stripes).
Ink `#0e1a33`, night panel `#13213f`, paper `#fdf6e6`. Type: Young Serif for titles and numbers, Hanken Grotesk for the rest.

## Who does what
| File | What | Global |
|---|---|---|
| `src/engine.js` | rules | `E` |
| `src/proto.js` | move codes, the messages between devices, undo | `P` |
| `src/ai.js`, `src/coach.js` | the computer player; suggestions with reasons | `AI`, `COACH` |
| `src/models.js` | every 3D thing: buildings, places, goods, lamps, boats | `MODELS` |
| `src/world.js` | the 3D bay (three.js r170, global `THREE`) | `WORLD` |
| `src/flat.js` | the same bay drawn flat (Canvas 2D): the Simple view, and where WebGL is missing | `FLAT` |
| `src/words.js` | what every card, power, place and option does, in plain words, made from the engine's numbers. All texts read from it | `WORDS` |
| `src/sfx.js` | sounds and music, made in code (Web Audio) | `SFX` |
| `src/guide.js`, `src/lessons.js`, `src/deep.js` | guide, lessons, "Explain everything" | `GUIDE`, `LESSONS`, `DEEP` |
| `src/ui1.js` ... | everything you touch | |
| `src/crosslight.src.html`, `build.py` | page, links between devices | `NET`, ... |

Each file is one classic script (no modules, no imports), `const NAME = (() => { ... return {...}; })();`. No network, no libraries but THREE. All scripts share one global scope: no other top-level names.

## Both at once
Both players use their lamps and boats at the same time, and still the list of moves is what it always was: the first player's whole turn, then the other's. So a saved game, an older copy and a
newer copy all read the same game.
- The first player's moves go into the list at once. The second player's wait beside it, in `G.q = {k: which night, r: counts up with every change, m: [moves]}`, and are sent whole, as a line `Q...`. An older copy ignores that line.
- `E.ahead(S, moves)` works out the second player's moves on the table as it is, `E.fuse` lays both together for the screen. When the first player is done, the waiting moves go into the list, one by one.
- That is right only because what one player does with lamps and boats can't change what the other may do. `tests/both_test.js` checks it: any mix in time must end exactly like one after the other. The exceptions are found when the boats set out (`S.apart`),
  and then they take turns, first player first: `'boats'` (both can move a boat, so both could want the same square) and `'pile'` (the second player would draw from a pile that may be too small). If a player wins the power to move boats in the middle of
  a night, squares the other has used or moved to are closed (`E.crossed`), and new boat moves of the second player wait until the first is done.
- Goals: while the first player is still busy, the second gets the points that are sure (2). The rest comes when the first is done and hasn't reached that goal.
- Take-back: each only their own last move. Being done can be taken back until the other one's moves are in the list.
- If the second player's device is away when the first is done, the first player's device puts the waiting moves into the list after 2.6 s, but only if the second was done. A table device does it in any case.
- In turns as before: one device for both, playing by sound, and the lessons.

## Numbers for places and squares
Water squares 0..8, row by row from the top left. Places 0..11, clockwise from the top left: 0 1 2 along the top (left to right), 3 4 5 down the right side, 6 7 8 along the bottom (right to left), 9 10 11 up the left side.
Corners 12 top left, 13 top right, 14 bottom right, 15 bottom left. `E.FACING[p]` is the place across; `E.beam({p,m,d})` the squares a lamp lights, in order; `S.lay[p]` what stands on place p (a key of `E.PLACES`).
Plot: `{w, r, i}`: whose island, street 0..2 (0 has 3 plots), plot from the left.

## The view API: WORLD and FLAT are interchangeable
All x, y, w, h are CSS pixels in the window. A **spot** is `{k:'place',p}` (0..15), `{k:'water',q}`, `{k:'plot',w,r,i}`, `{k:'isle',w}` or `{k:'dock',w}`.
- `init(canvas, {gfx:'auto'|'high'|'low', still, onMove})` may throw when it can't run. `still`: reduced motion. `onMove()` is called on every frame in which the camera moved and once when it stops: the page's labels follow it.
- `gfx(q)`, `resize()`, `pause(on)` (page hidden: no frames at all).
- `frame({x,y,w,h, wide})`: the free part of the window, between the bars and the panel. What `look` shows must lie inside it; water, sky and hills fill the whole canvas behind.
- `look(to, jump)`: `'bay'`: the whole 5 by 5 board as big as the frame allows (on a 390 px wide phone it must use the full width: a place is about 70 px), the camera high enough that no square hides another. `'A'` / `'B'`: that island close, all plots and the dock in view. With `frame.wide` the bay stands in the middle and both islands
  are in view beside it, readable; `look('A')` still goes close. Glides (650 ms, eased); `jump` true: at once.
- `seat(w)`: whose device it is. On a tall screen that player's island lies in front of the bay (towards the viewer), the other's behind it; on a wide one it is on the left.
- `sync(model, {quiet})`: show exactly this. `model = {night, nights, fog (place, -1 none), lay, water, P:{A:{lamps,boats,isle,dock,bag,keeper},B:{..}}, plots, cur, first, ph, moon:{q,g}|null, next:{q,g}|null, storm:bool, corners:bool, over}`; `water[q]` is null, `{g: goods card}` (`E.DRIFT[g]` says what is on it) or `{h: building id}`.
  Lamps are `{p,m,d,u}` (u: used already), boats `{q,u}`. Cheap to call often: only changes are rebuilt.
- `play(fx, model)` returns a Promise that settles when the animation is done (never rejects; at most 1.4 s, `over` and `storm` 3 s). `model` is the state after the move. `rush()`: finish everything at once.
- `ghost(g)`: what is being considered, or null. `{k:'lamp',w,p,m,d,bad}`: a see-through lamp with its see-through beam (mirror included), and a mark on every square where it would cross that player's other beams; `bad`: it isn't allowed (red). `{k:'boat',w,q,from}`. `{k:'house',w,r,i,id}`: that building see-through on its plot.
- `mark(list)`: soft highlights, `[{at: spot, k}]`, k: `'can'` (may be chosen), `'hint'` (slow pulse), `'on'` (chosen now), `'no'`, `'moon'`. `[]` clears.
- `hit(x, y)`: the spot under a finger, or null. Generous: 44 px at least. `at(spot)` returns `{x, y, s}`: the window position of its middle on the ground and the pixels one square takes there (null when it's behind the camera). They must agree with each other, also right after `look(.., true)`, `resize()` or `frame()`.
- `thumb(kind, id, size)` returns a canvas (device pixels, transparent) with a picture of `('house', id)`, `('place', key)`, `('goods', letter)`, `('lamp', w)`, `('keeper', id)`, seen from the same angle as in the bay. Cached. May return a simple drawing at first and call `WORLD.onThumb(kind, id)` (set by the page) when the good one is ready.
- `home(jump)`: the title view: a slow drift over the bay at night with a few beams turning and two pretty made-up towns.
- `probe()`: `{calls, tris, ms, dpr}` of the last frame, for tests.
The page draws goods, costs, points and names as its own labels over the squares, at `at(spot)`. The view draws no text.

## The models: MODELS
- `house(id)`, `place(key)`, `goods(letters)` (what floats for a goods card: the things themselves tied together on a small raft), `lamp(w)`, `boat(w)`, `mirror()`, `keeper(id)`, `raft()`: each returns a `THREE.Group`, its ground at y 0, its front towards +z, inside a footprint of 0.9 by 0.9 units (a square of the bay is 1 by 1) and at most 1.5 high (towers 1.9).
- Built from few merged meshes with vertex colours and shared materials: at most 3 draw calls and 2,500 triangles for a building, 1,200 for a thing. `userData.glow`: the mesh with lit windows and lamps (its emissive strength is turned up at night by the world). `userData.sway`: parts that may move, `[{o, kind:'sail'|'smoke'|'leaf'|'wheel'}]`.
- Every one of the 75 buildings is its own small building one can tell from the others: it shows its name (the Glassworks has a glowing kiln, the Rope Maker long ropes, the Bakery a chimney and bread sign), and all of one kind share a family look and its colour. A Boat is a boat at a short jetty; a Garden is a walled garden.

## What happens: `S.fx` after a move, in order
`{k:'night',n,fog,first}` a night begins · `{k:'lamp',w,p,m,d}` · `{k:'boat',w,q}` a boat rows to a crossing · `{k:'turn',w,ph}` whose turn it is now · `{k:'place',w,p,n}` a place is used · `{k:'gain',w,s,src}` goods come (`s` letters; `src`: a water square number, `'<p>@'` a place, a building id, `'moon'`, `'k<id>'` a keeper) · `{k:'lose',w,s,src}` goods go (`src` a building id: paid for it; `'storm'`, `'drop'`, `'<p>@'`) ·
`{k:'flip',w,g}` a goods card is turned over · `{k:'look',w,h:[ids]}` · `{k:'take',w,q,x}` · `{k:'build',w,id,r,i}` · `{k:'street',w,r,n}` a street is full (n points) · `{k:'dock',w,id}` · `{k:'away',w,id}` · `{k:'none',w}` · `{k:'ferry',w,a,b}` · `{k:'bell',w}` · `{k:'bag',w}` a shelter · `{k:'full',w}` · `{k:'dawn',q:[squares]}` new things float in · `{k:'storm',id}` · `{k:'sheltered',w}` · `{k:'spared',w}` ·
`{k:'keeper',w,id}` · `{k:'goal',w,g,n}` · `{k:'over',win}` · from the page `{k:'undo'}`.

## The sound API: SFX
- `init()`, `unlock()` (call from a touch), `on(bool)`, `musicOn(bool)`, `hold(bool)` (true: silent, the microphone is in use), `pause(bool)` (page hidden).
- `play(name, {n, w})`: tap, no, open, close, lamp (a lamp is lit, its beam comes on: w 'A' warm, 'B' cool), cross (two beams meet; n = how many), boat, wood, glass, coral, pearl, point (n), pay (n), build, street, dock, away, flip, trade, sell, bell, shelter, ferry, fog, storm (3 s), rain, dawn, goal, mirror, moon, turn (your turn), join, undo, win, lose, draw.
- `music(mood)`: 'home', 'dusk', 'night', 'dawn', 'storm', 'over', null. One piece in several dresses: it crossfades at a bar line, never restarts. Calm, warm, a little mysterious; never tiring over 40 minutes.

## The words API: GUIDE, LESSONS, DEEP, COACH (strings, never the page itself)
Speak to the player as "you" and call the other one by name. `ctx = {me:'A'|'B', name:{A,B}, both:bool}`: `both` is true when two people share the screen, then use names for both. Names arrive already escaped.
Every number comes from the engine, never typed in a sentence. Text may hold `<b>` and icon marks `{wood}` `{glass}` `{coral}` `{pearl}` `{point}` `{any}` `{home}` `{boat}` `{workshop}` `{garden}` `{tower}` `{lamp}` `{fog}` `{storm}` `{shelter}` `{mirror}` `{moon}`, which the page turns into small drawings.
- `COACH.start(S)` returns `{step(ms) -> done, list}`; `list` = up to 3 `{a, label, why, more}`, best first and really different ideas. `a` is a whole action. `label`: at most 34 characters, says what to do ("Lamp on the Market"). `why`: one plain sentence with the real reason ("Its beam crosses your other one at 3 wood."). `more`: up to 3 short sentences.
  Steady: the same table always gets the same advice. It points; it never plays. It knows only what a player knows (never the order of the piles).
- `AI.start(S, level)` returns `{step(ms) -> done, best}`, level 0..2. The same table gives the same move. How far it looks is counted in positions, not in time. It knows only what a player knows: before it looks ahead it shuffles both piles with dice of its own.

## House rules
- A touch only shows; a button does it. Undo is always in the same place. Hints point, they never play.
- iPhone first: 390 px wide, 60 frames a second on an iPhone 13. **Never block for more than about 30 ms**: prepare scenes a piece per frame. iPhones drop a WebGL page that blocks or uses too much memory. Cap the pixel ratio (2 at most), no shadow map above 1024 on 'low'/'auto' phones. No `position:fixed` layer below z 0 inside a scroller.
- A canvas sized once goes wrong when an iPhone opens the page sideways: watch the canvas's own size with a ResizeObserver.
- Tests run in macOS `jsc` (`tests/run.sh`) or Playwright (`../games-ios/.venv/bin/python`, `channel='chrome'`). Run anything longer than a minute through `python3 ../games-ios/tools/slot.py <command>`: other sessions share this Mac, and it is busy.
- Card ids, numbers, option bits and move codes are frozen once the site is public.
