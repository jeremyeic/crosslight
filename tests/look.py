#!/usr/bin/env python3
"""Pictures of the page while building it: look.py [name ...] -> shots/ui/. VIEW=bay for the 3D view."""
import functools, http.server, os, sys, threading
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = os.path.join(ROOT, 'shots/ui'); os.makedirs(OUT, exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
site = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=os.environ.get('CL_SITE') or ROOT)); threading.Thread(target=site.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{site.server_address[1]}/index.html'; VIEW = os.environ.get('VIEW', 'flat'); X = os.environ.get('X', '0')
SIZES = {'phone': (390, 844), 'wide': (1280, 800), 'side': (844, 390), 'low': (844, 292), 'small': (375, 667)}
want = sys.argv[1:] or ['phone', 'wide']; errs = []
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome')
    for n in want:
        w, h = SIZES[n]; c = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=1, has_touch=n != 'wide', service_workers='block')
        c.add_init_script("if(!localStorage.getItem('crosslight.prefs')) localStorage.setItem('crosslight.prefs','{\"fast\":true,\"view\":\"%s\",\"fx\":false,\"music\":false,\"x\":%s,\"seen\":{\"intro\":1}}')" % (VIEW, X))
        p = c.new_page(); p.on('pageerror', lambda e: errs.append(f'{n}: {e} {(e.stack or "")[:500]}')); p.on('console', lambda m: m.type == 'error' and '404' not in m.text and errs.append(f'{n}: {m.text}'))
        snap = lambda k: (p.wait_for_timeout(500), p.screenshot(path=f'{OUT}/{n}-{k}.png'))
        p.goto(URL); p.wait_for_timeout(700); snap('home')
        if errs: continue
        try:
            p.click('[data-act=local]', timeout=3000); p.wait_for_timeout(700); snap('1start')
            spot = lambda k, i: p.evaluate('([k,i])=>{const X=window.__CL;X.tapSpot(k==="p"?{k:"place",p:i}:{k:"water",q:i});}', [k, i])
            can = p.evaluate('()=>{const X=window.__CL;return X.E.legal?X.E.legal(X.S).filter(a=>a.t==="lamp").map(a=>a.p):[]}'); can and spot('p', can[0]); snap('2lamp')
            for _ in range(int(os.environ.get('MOVES', '260'))):
                if p.evaluate('()=>{const X=window.__CL;if(X.S.over||X.S.night>=+(%s)&&X.S.ph==="take"&&X.S.P[X.S.cur].lamps.some(l=>!l.u)) return 1; if(X.live()) X.act(X.AI.choose(X.S,1)); X.jump(); return 0; }' % os.environ.get('NIGHT', '7')): break
                p.wait_for_timeout(5)
            p.wait_for_timeout(1300); snap('3use')
            p.evaluate('()=>{const X=window.__CL;const w=X.S.P[X.S.cur];const l=w.lamps.find(l=>!l.u);if(l)X.tapSpot({k:"place",p:l.p});}'); snap('4place')
            p.click('[data-act=plate]', timeout=3000); p.wait_for_timeout(700); snap('5isle')
        except Exception as e: errs.append(f'{n}: {str(e)[:600]}'); snap('fail')
    b.close()
print('\n'.join(errs) or 'no errors')
