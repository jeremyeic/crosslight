# Crosslight in Pocket Table

What the iOS session needs once the website is live and tested. Port 47824 is reserved (14th game, after Hearthfold, Thousand Eaves and Honeyroof: the port follows the place in the list).

`tools/games.py`
```python
    {'id': 'crosslight',  'folder': 'crosslight',     'port': 47824, 'files': []},
```
`App/Sources/Catalog.swift`
```swift
            ("crosslight", "Crosslight", "Two lighthouse keepers, one bay", "2 players",
             Color(red: 0.45, green: 0.38, blue: 0.88)),
```
`tools/sync_games.py`, WORDS
```python
    'crosslight': [('Close Crosslight and open it again to update it.', 'Update Pocket Table in TestFlight to play it.')],
```
`tools/check_all.sh`: `crosslight` at the end of IDS, and
```bash
    crosslight)  dir=crosslight;    src=src/crosslight.src.html; own=("$PY tests/all.py") ;;
```
- Test player: `tools/bots/crosslight.js`, `crosslight.json`, `crosslight_standins.js`, to be copied to `tests/bots/`. (`crosslight.js` changed when both players began to use lamps and boats at the same time: copy it again.)
- One player against the computer works too; "2 players" is what the game is.
- docs/LAYOUT.md sections 1 to 7 are done: the clock corner, big screens, the list, deleting, the app's sound switches, the one player name, and Report a problem (the shared block, unchanged). `tests/appside.py` and `tests/e2e.py report` check them.
- Nothing is hidden between the players, so the table device may make any move.
