#!/usr/bin/env python3
"""Pictures of the models into shots/models/<name>.png and a check of the budgets.
models_shots.py name:WxH[@dpr]:query ...   any picture (query: see tests/models.html); no arguments: the contact sheets for the lead; --check: triangles, meshes, size and time of every model (exit 1 when one is over)."""
import functools, http.server, json, os, sys, threading
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = os.path.join(ROOT, 'shots', 'models'); os.makedirs(OUT, exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_address[1]}/tests/models.html'
USUAL = [f'{n}:1500x1010@2:ids={k}&cell=300' for k, n in (('h', 'homes'), ('b', 'ships'), ('w', 'workshops'), ('g', 'gardens'))] + ['towers:1500x1270@2:ids=t&cell=300&tall=1.4&fit=1.4'] + ['places:1200x1010@2:ids=places&cell=300', 'things:1400x920@2:ids=small,goods&cell=175', 'keepers:1200x450@2:ids=keepers&cell=200&cols=6&fit=.62&cy=.3', 'all-70px:1120x430@3:ids=houses&cell=70&names=0', 'all-70px-mixed-dim:1120x430@3:ids=houses&cell=70&names=0&mix=1&light=dim']
args = sys.argv[1:]; check = '--check' in args; args = [a for a in args if a != '--check']; bad = 0
if check and not args: args = ['-:300x300@1:ids=all&names=0']
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--use-angle=metal', '--enable-gpu'])
    for a in args or USUAL:
        name, size, q = a.split(':', 2); size, _, d = size.partition('@'); w, h = map(int, size.split('x')); c = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=float(d or 2)); pg = c.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:900])); pg.on('console', lambda m: errs.append(m.text[:1500]) if m.type in ('error', 'warning') and 'GPU stall' not in m.text else None)
        pg.goto(URL + '?' + q)
        try: pg.wait_for_function('self.READY', timeout=60000)
        except Exception: print(name, 'did not start', errs[:4]); bad = 1; c.close(); continue
        info = pg.evaluate('CHECK()')
        if name != '-': pg.screenshot(path=os.path.join(OUT, name + '.png'))
        over = []
        for m in info:
            k = m['k'].split('-')[0]; tower = m['k'].startswith('house-t'); lim = 2500 if k == 'house' else 1200
            if m['tris'] > lim or m['calls'] > 3 or m['wide'] > .455 or m['top'] > (1.9 if tower else 1.5): over.append(f"{m['k']}: {m['tris']} tris, {m['calls']} calls, half width {m['wide']:.3f}, top {m['top']:.2f}")
        print(name, len(info), 'models;', 'tris', max((m['tris'] for m in info), default=0), 'most,', 'ms', round(sorted(m['ms'] for m in info)[len(info) // 2], 1) if info else '-', 'middle', round(max((m['ms'] for m in info), default=0), 1), 'worst', errs[:3] or '')
        if check:
            for m in sorted(info, key=lambda m: m['k']): print(f"  {m['k']:<16}{m['tris']:>6} tris {m['calls']} meshes  half width {m['wide']:.3f}  top {m['top']:.2f}  {m['ms']:.1f} ms")
        for o in over: print('  OVER', o)
        bad |= bool(errs or (check and over)); c.close()
    b.close()
sys.exit(bad)
