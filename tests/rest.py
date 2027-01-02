#!/usr/bin/env python3
"""A game nobody touches must not keep drawing: it slows down after 20 seconds and rests after a minute, in both views, and comes back with a touch or a move.
The wait is not sat out: _t.age() says how long ago the last thing happened. 'real' also waits it out once. rest.py [real]"""
import os, sys
from playwright.sync_api import sync_playwright
from offline import offline
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); bad = []
def ok(n, v, d=''): print('ok  ' if v else 'FAIL', n, '' if v else d, flush=True); v or bad.append(n)
COUNT = "window.__n=0;for(const [c,f] of [[window.WebGL2RenderingContext,'clear'],[window.CanvasRenderingContext2D,'createLinearGradient']]){const o=c.prototype[f];c.prototype[f]=function(...a){if(this.canvas.isConnected)__n++;return o.apply(this,a);}}"
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    for view in ('bay', 'flat'):
        c = offline(b.new_context(viewport={'width': 393, 'height': 852})); pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.add_init_script(COUNT + "localStorage.getItem('crosslight.prefs')||localStorage.setItem('crosslight.prefs','{\"seen\":{\"intro\":1},\"view\":\"%s\",\"fx\":false,\"music\":false}')" % view)
        pg.goto('file://' + (os.environ.get('CL_SITE') or R) + '/index.html'); pg.wait_for_function('()=>!!window.__CL'); pg.evaluate('__CL.DO.local()'); pg.wait_for_timeout(6000)
        def rate(ms=2000): a = pg.evaluate('__n'); pg.wait_for_timeout(ms); return (pg.evaluate('__n') - a) * 1000 / ms
        r0 = rate(); ok(f'{view}: moving at first', 8 < r0 < 42, r0)
        pg.evaluate('__CL.WD._t.age(25000)'); pg.wait_for_timeout(300); r1 = rate(); ok(f'{view}: slower after 20 seconds', 4 < r1 < 20 and r1 <= r0, (r0, r1))
        pg.evaluate('__CL.WD._t.age(65000)'); pg.wait_for_timeout(300); r2 = rate(); ok(f'{view}: rests after a minute', r2 == 0, r2)
        pg.mouse.move(200, 300); pg.mouse.move(205, 305); r3 = rate(); ok(f'{view}: a touch wakes it', r3 > 8, r3)
        pg.evaluate('__CL.WD._t.age(65000)'); pg.wait_for_timeout(300); z = rate(600); pg.evaluate('__CL.act(__CL.AI.choose(__CL.S,0))'); r4 = rate(); ok(f'{view}: a move wakes it', z == 0 and r4 > 8, (z, r4))
        if 'real' in sys.argv: pg.wait_for_timeout(75000); r5 = rate(4000); ok(f'{view}: rests by itself when really left alone', r5 == 0, r5)
        print('    ', view, 'pictures a second:', r0, r1, r2, r3, r4); ok(f'{view}: no page errors', not errs, errs[:2]); c.close()
    b.close()
print('all passed' if not bad else f'{len(bad)} failed'); sys.exit(bool(bad))
