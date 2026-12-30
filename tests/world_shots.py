"""Pictures of the 3D bay. Run: ../games-ios/.venv/bin/python tests/world_shots.py [sizes] [states] [--out DIR] [--gfx auto|high|low] [--bare] [--labels] [--nomodels] [--prefix P]
sizes: 390,360,466,951,844,834,1376 or all. States: names from tests/world.html (start lamps dusk take used storm late over mirrors corners short all heavy), then @A or @B for an island close, :mood for another hour (dusk night dawn storm over),
home, ghost, bad, ghosthouse, marks. Example: tests/world_shots.py 390 take,take:night,late@A"""
import functools, http.server, os, sys, threading
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
args = sys.argv[1:]
def opt(n, d=None):
    if n in args: i = args.index(n); v = args[i + 1]; del args[i:i + 2]; return v
    return d
def flag(n):
    if n in args: args.remove(n); return True
    return False
OUT, GFX, PRE = opt('--out', os.path.join(ROOT, 'shots', 'world')), opt('--gfx', 'auto'), opt('--prefix', '')
Q = ''.join('&' + n for n in ('bare', 'labels', 'nomodels') if flag('--' + n))
SIZES = {'390': (390, 844, 3), '360': (360, 640, 3), '466': (466, 678, 2), '951': (951, 669, 2), '844': (844, 390, 3), '834': (834, 1194, 2), '1376': (1376, 1032, 1)}
pick = list(SIZES) if not args or args[0] == 'all' else args[0].split(',')
states = args[1].split(',') if len(args) > 1 else ['home', 'start', 'dusk', 'take:night', 'take', 'storm', 'over', 'late@A', 'late@B', 'ghost', 'marks']
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT)); port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
SHOW = """async st => { let [s, md] = st.split(':'), [n, look] = s.split('@'); W.ghost(null); W.mark([]); if (n === 'home') { document.getElementById('labels').textContent = ''; W.frame(TITLE()); W.home(true); await until(() => !W._t.jobs); W._t.setTime(41); return; }
  if (n === 'ghost' || n === 'bad' || n === 'marks' || n === 'ghosthouse') { await show(n === 'ghosthouse' ? 'late' : 'lamps', look || (n === 'ghosthouse' ? 'A' : 'bay')); const S = STATES.lamps(), w = S.cur, l = EN.lampSpots(S, w), all = p => EN.crossings([...S.P[w].lamps, {p}]).length, p = l.slice().sort((a, b) => all(b) - all(a))[0];
    if (n === 'ghost') W.ghost({k: 'lamp', w, p}); if (n === 'bad') W.ghost({k: 'lamp', w, p: S.fog, bad: true}); if (n === 'ghosthouse') { const T = STATES.late(), r = T.P.A.isle.findIndex((x, i) => x.length < 3 + i); W.ghost({k: 'house', w: 'A', r: Math.max(0, r), i: r < 0 ? 0 : T.P.A.isle[r].length, id: 'h3'}); }
    if (n === 'marks') W.mark([...l.slice(0, 5).map(p => ({at: {k: 'place', p}, k: 'can'})), {at: {k: 'place', p: l[6]}, k: 'on'}, {at: {k: 'place', p: S.fog}, k: 'no'}, {at: {k: 'water', q: 4}, k: 'hint'}, {at: {k: 'water', q: 0}, k: 'can'}, {at: {k: 'water', q: 8}, k: 'moon'}, {at: {k: 'water', q: 2}, k: 'on'}]); await until(() => !W._t.jobs); return; }
  await show(n === 'heavy' ? heavy() : n, look || 'bay'); if (md) W._t.setMood(md, 0); W._t.setTime(41); }"""
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome', headless=True, args=['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist']); os.makedirs(OUT, exist_ok=True)
    for s in pick:
        w, h, d = SIZES[s]; c = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=d); p = c.new_page(); errs = []
        p.on('console', lambda m: errs.append(m.text[:900]) if m.type in ('error', 'warning') else None); p.on('pageerror', lambda e: errs.append(str(e)[:900]))
        p.goto(f'http://127.0.0.1:{port}/tests/world.html?gfx={GFX}{Q}')
        try: p.wait_for_function('self.READY && W.ready', timeout=60000)
        except Exception: print('NOT READY', *errs[:4], sep='\n'); print(p.evaluate('self.W && W._t.info()')); c.close(); continue
        for st in states:
            p.evaluate(SHOW, st); p.wait_for_timeout(700); p.screenshot(path=f'{OUT}/{PRE}{s}-{st.replace("@", "-").replace(":", "-")}.png')
        print(s, p.evaluate('({...W._t.info(), ...W.probe()})'), *errs[:4], sep='\n'); c.close()
    b.close()
srv.shutdown()
