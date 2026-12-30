# Crosslight

A game for two about a bay at night, for phones, tablets and computers. Each night you both put lamps on the shore. A lamp gives
you something where it stands, and its beam shines across the water. Where two of your own beams cross, your boat takes what is
there: goods, or a building for your island.

**Play:** https://jeremyeic.github.io/crosslight/

An original game: its places, buildings, goods, numbers, words, pictures, sounds and music are its own.

## One night
- **Fog** covers one place on the shore. No lamp can go there tonight.
- **Lamps**: in turns, three each. Not where a lamp stands, and not straight across the water from a lamp of the other player.
- **Boats**: one goes to each square where two of your own beams cross.
- **Use them**, both players at the same time, each in any order: take goods, swap, sell, build on one of your three streets, or put a
  building on your dock for later. On a night when both can move a boat you take turns, and also on one shared device and by sound.
- **Storm**: every third night you pay goods or lose points, or use a shelter.

After 12 nights the points on buildings, full streets and powers are added up. A street full of one kind gives most.

**Expansions**, each with its own switch, any mix: mirrors that turn a beam, lamps on the corners, keepers with powers, moonlight,
goals, 25 more buildings, a shuffled shore, and a short game of 8 nights.

## Ways to play
Three played-through lessons, the computer at three levels, one device for both, two devices online with a code, nearby in the
Pocket Table app, by sound, and a third device as the table. A game can change from one to another while it's going on. A tap only
shows; the button does it. Undo, ideas with reasons, "Explain everything", a guide with every card, turn alerts, a 3D bay or a
simple flat view, and it works without internet once it has loaded.

## Work on it
`src/` is the source, `python3 build.py` (needs Pillow) writes `index.html`, `sw.js`, the manifest and icons at the root, which
GitHub Pages serves. Don't edit those by hand. `DESIGN.md` has the rules with all their numbers and says how the parts talk to
each other.

| File | What it is |
|---|---|
| `src/engine.js` | the rules and every building, no page needed. Frozen: a saved or online game is replayed from its moves |
| `src/words.js` | every card's text, made from its numbers |
| `src/ai.js`, `src/coach.js` | the computer players; the ideas and their reasons |
| `src/proto.js` | move codes, the messages between devices, undo |
| `src/crosslight.src.html` | the page and the links between devices |
| `src/world.js`, `src/models.js`, `src/flat.js` | the 3D bay, its buildings, and the flat view with the same calls |
| `src/sfx.js` | every sound and the music, made on the device |
| `src/guide.js`, `src/lessons.js`, `src/deep.js` | the guide, the lessons, "Explain everything" |
| `src/ui1.js` to `ui5.js`, `src/style.css` | turns and undo; drawing; choosing; home and sheets; links and start |

NET, NEAR, SYNC, SND, ALERT and REPORT in the page are shared with the other games: change their masters, not this copy.

## Tests
`tests/all.py` runs everything (`all.py rules` or `all.py pages` for a part; a name for one). `CL_SITE=<folder>` lets the page tests use a copy made
with `tools/freeze.sh <folder>`, so work can go on meanwhile.
- `tests/run.sh audit.js`, `audit_cases.js`: the rules against a second telling of them, written from DESIGN.md alone
- `tests/run.sh cross_test.js`, `proto_test.js`, `fuzz.js`, `lessons_test.js`, `words_test.js`, `ai_test.js`: crossings, move codes,
  random games, the lessons, every text at every moment, the computer. The head of each file says which `src/` files it needs
- `tests/e2e.py` (needs Playwright): two devices, the table, seats, no internet, crossed take-backs, alerts, expansions, lessons,
  problem reports; `tests/edges.py`: the awkward moments; `tests/ending.py`: many
  endings on the iPhone Duo, clear of its clock
- `tests/both_test.js`: both at once, in every order in time, ends like one after the other; `tests/both.py`: the same on two and three
  real pages (no internet, a closed page, take-backs, an older copy with `OLD=<folder>`). `tests/both_find.js` makes its positions
- `tests/taps.py`: whole games with real touches only, on six screen sizes and in Safari's engine; `tests/keys.py`: the keyboard
- `tests/screens.py`: every screen size with the foldable iPhone's clock corner; `tests/appside.py`: the app's hooks and offline
- `tests/monkey.py`: random touches, buttons and keys through whole games; `tests/quick.py`: taps while a move is still being acted out; `tests/grow.py`: the page turning and changing size
- `tests/look.py`, `tests/pages.py`: pictures of the page, every sheet and every step of the lessons
- `tools/match.py`: how strong the computer is and how even the two seats are
