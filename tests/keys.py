#!/usr/bin/env python3
"""What the guide says about the keyboard (guide.js, "The buttons"), tried with real keys on a computer-sized page."""
import os, sys
from playwright.sync_api import sync_playwright
from offline import offline
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); fails = []
def check(n, ok, d=''): print(('ok   ' if ok else 'FAIL ') + n + ('' if ok else f'  {d}'), flush=True); ok or fails.append(n)
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome'); c = b.new_context(viewport={'width': 1280, 'height': 800}); offline(c); c.add_init_script("localStorage.setItem('crosslight.prefs','{\"fast\":true,\"seen\":{\"intro\":1},\"view\":\"flat\",\"fx\":false,\"music\":false}')")
    errs = []; pg = c.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto('file://' + (os.environ.get('CL_SITE') or R) + '/index.html'); pg.wait_for_function('()=>window.__CL'); pg.evaluate("__CL.DO.local()"); pg.wait_for_function('()=>__CL.live()&&!__CL.playing'); pg.wait_for_timeout(400)
    ev = pg.evaluate; sel = lambda: ev("(()=>{const s=__CL.ui.sel;return s&&{...s}})()"); key = lambda k: (pg.keyboard.press(k), pg.wait_for_timeout(120)); n = lambda: ev("__CL.G.moves.length"); ready = lambda: (pg.wait_for_function('()=>!__CL.playing&&__CL.live()'), pg.wait_for_timeout(80))
    seen = set(); L = ev("__CL.E.lampSpots(__CL.V,__CL.V.cur)")
    for _ in range(len(L)): key('ArrowRight'); seen.add((sel() or {}).get('p'))
    check('the arrow keys go to every place where a lamp can go', seen == set(L), (seen, L)); a = sel()['p']; key('ArrowLeft'); check('and back', sel()['p'] != a); key('ArrowRight'); check('to the same one', sel()['p'] == a)
    key('Escape'); check('Esc lets go of it', not sel()); key('Enter'); check('Enter does nothing without a choice', n() == 0); key('ArrowRight'); q = sel()['p']; key('Enter'); ready(); check('Enter puts the lamp there', n() == 1 and ev(f"Object.values(__CL.S.P).some(p=>p.lamps.some(l=>l.p==={q}))"), n())
    key('u'); ready(); check('U takes it back', ev("__CL.S.P.A.lamps.length+__CL.S.P.B.lamps.length") == 0); key('i'); check('I shows the island', ev("!!__CL.ui.isle")); key('i'); check('and closes it', ev("!__CL.ui.isle")); key('h'); check('H shows ideas', ev("__CL.ui.tips")); key('Escape'); check('Esc closes them', ev("!__CL.ui.tips"))
    for _ in range(40):
        if ev("__CL.S.ph") == 'take': break
        ev("__CL.act(__CL.AI.choose(__CL.S,1))"); ready()
    w = ev("__CL.S.cur"); want = ev("(()=>{const p=__CL.S.P[__CL.S.cur];return p.lamps.filter(l=>!l.u&&l.p<12).length+p.boats.filter(b=>!b.u).length})()"); got = set()
    for _ in range(want): key('ArrowRight'); s = sel() or {}; got.add((s.get('k'), s.get('p'), s.get('q')))
    check('the arrows go through everything still to use', len(got) == want and None not in [g[0] for g in got], (got, want))
    key('ArrowRight'); a, k0 = sel(), n(); ev("__CL.DO.settings()"); key('Enter'); key('ArrowRight'); check('keys do nothing in the game while a sheet is open', n() == k0 and sel() == a, sel()); key('Escape'); check('Esc closes the sheet', ev("!__CL.ui.sheet"))
    pg.focus('[data-act=menu]') if pg.locator('[data-act=menu]').count() else None; f = ev("getComputedStyle(document.activeElement).outlineStyle"); check('a button reached with Tab shows it', f != 'none' or ev("getComputedStyle(document.activeElement).boxShadow") != 'none', f)
    check('no page errors', not errs, errs[:3]); b.close()
print('all passed' if not fails else f'{len(fails)} failed: {fails}'); sys.exit(bool(fails))
