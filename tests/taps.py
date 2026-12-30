#!/usr/bin/env python3
"""Whole games with real touches only (no calls into the game): lamps put down by tapping and sliding, mirrors, boats, every choice in the panel.
taps.py [size ...]   sizes: phone small land duo ipad desk; add -flat for the simple view, -all for every expansion, -wk for Safari's engine (mouse there). GAMES=1"""
import functools, http.server, os, random, sys, threading, time
from playwright.sync_api import sync_playwright
from offline import offline
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
site = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=os.environ.get('CL_SITE') or ROOT)); threading.Thread(target=site.serve_forever, daemon=True).start(); URL = f'http://127.0.0.1:{site.server_address[1]}/index.html'
sys.path.insert(0, os.path.join(ROOT, '..', 'games-ios', 'tests', 'desktop'))
from screens import webkit
SIZES = {'phone': (390, 844), 'small': (375, 667), 'land': (844, 390), 'duo': (951, 669), 'duoup': (669, 950), 'ipad': (834, 1194), 'desk': (1440, 900)}
FAILS = []
def check(n, ok, d=''): print(('ok   ' if ok else 'FAIL ') + n + ('' if ok else f'  {d}'), flush=True); ok or FAILS.append(n); return ok
class Hand:
    def __init__(s, pg, touch): s.p, s.touch = pg, touch; s.c = pg.context.new_cdp_session(pg) if touch else None
    def t(s, k, *q): s.c.send('Input.dispatchTouchEvent', {'type': 'touch' + k, 'touchPoints': [{'x': x, 'y': y, 'id': 1} for x, y in q]})
    def tap(s, x, y):
        if s.touch: s.t('Start', (x, y)); time.sleep(.03); s.t('End')
        else: s.p.mouse.click(x, y)
    def slide(s, pts):
        if not s.touch: s.p.mouse.move(*pts[0]); s.p.mouse.down(); [s.p.mouse.move(*q, steps=6) for q in pts[1:]]; s.p.mouse.up(); return
        s.t('Start', pts[0]); time.sleep(.03); x, y = pts[0]
        for u, v in pts[1:]:
            for i in range(1, 9): s.t('Move', (x + (u - x) * i / 8, y + (v - y) * i / 8)); time.sleep(.012)
            x, y = u, v
        time.sleep(.05); s.t('End')
def game(b, size, flat, x, touch, seed):
    w, h = SIZES[size]; rnd = random.Random(seed); ctx = b.new_context(viewport={'width': w, 'height': h}, has_touch=touch, service_workers='block'); offline(ctx); errs = []; used = {}; name = f'{size}{" flat" if flat else ""}{" all" if x else ""}{"" if touch else " mouse"}'
    ctx.add_init_script("localStorage.setItem('crosslight.prefs','{\"fast\":true,\"seen\":{\"intro\":1},\"fx\":false,\"music\":false,\"view\":\"%s\",\"x\":%d}')" % ('flat' if flat else 'bay', x))
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e) + (e.stack or '')[:300])); pg.goto(URL); pg.wait_for_function('()=>!!window.__CL'); H = Hand(pg, touch)
    ev = lambda js: pg.evaluate('()=>{const X=window.__CL;return ' + js + '}')
    def wait(js, t=20):
        try: pg.wait_for_function('()=>{const X=window.__CL;return !!(' + js + ')}', timeout=t * 1000); return True
        except Exception: return False
    def at(q):      # the middle of something on the page, if a finger would really meet it there
        return pg.evaluate("""q=>{ const e=[...document.querySelectorAll(q)].find(e=>e.offsetParent&&!e.disabled); if(!e) return null; e.scrollIntoView({block:'nearest',inline:'nearest'}); const r=e.getBoundingClientRect(), x=r.left+r.width/2, y=r.top+r.height/2, h=document.elementFromPoint(x,y); return h&&(e===h||e.contains(h)||h.contains(e))?[x,y]:['hidden by '+(h?h.id||h.className||h.tagName:'nothing'),r.left,r.top,r.width,r.height]; }""", q)
    def press(q):
        p = at(q)
        if (not p or isinstance(p[0], str)) and at('#more.on') and not isinstance(at('#more.on')[0], str): H.tap(*at('#more.on')); time.sleep(.25); p = at(q); used['more'] = 1
        if not p or isinstance(p[0], str): raise AssertionError(f'{q} can’t be pressed: {p}')
        H.tap(*p); time.sleep(.05)
    def spot(k, i):
        for _ in range(40):      # the camera may still be moving
            a = pg.evaluate('([k,i])=>{const X=window.__CL,p=X.WD.at(k==="p"?{k:"place",p:i}:{k:"water",q:i});return p&&[p.x,p.y]}', [k, i]); time.sleep(.06)
            b_ = pg.evaluate('([k,i])=>{const X=window.__CL,p=X.WD.at(k==="p"?{k:"place",p:i}:{k:"water",q:i});return p&&[p.x,p.y]}', [k, i])
            if a and b_ and abs(a[0] - b_[0]) + abs(a[1] - b_[1]) < .6: return b_
        raise AssertionError(f'no place on the screen for {k}{i}')
    def touch_spot(k, i):
        q = spot(k, i); on = pg.evaluate('([x,y])=>{const e=document.elementFromPoint(x,y);return e&&e.id}', q)
        if on != 'view' and ev('X.ui.toastQ.length'):      # a short message lies there: a tap closes it
            H.tap(*q); time.sleep(.15); used['message'] = 1; q = spot(k, i); on = pg.evaluate('([x,y])=>{const e=document.elementFromPoint(x,y);return e&&e.id}', q)
        if on != 'view': raise AssertionError(f'{k}{i} lies under something: {on} at {q}')
        H.tap(*q); time.sleep(.05)
    def goods(act, s):
        for g in s: press(f'#info [data-act={act}][data-g={g}]')
    def do(a):
        t = a['t']; r = a.get('r'); s = a.get('s') or ''
        if t == 'lamp':
            p = a['p']; k = rnd.random()
            if k < .25 and p < 12:      # slide along the shore to it
                q = [spot('p', o) for o in ([(p - 1) % 12, p] if rnd.random() < .5 else [(p + 1) % 12, p])]; H.slide(q); time.sleep(.05); used['slide'] = 1
                if ev('X.ui.sel&&X.ui.sel.p') != p: touch_spot('p', p)
            else: touch_spot('p', p)
            if ev('X.ui.sel&&X.ui.sel.p') != p: raise AssertionError(f'a tap on place {p} chose {ev("X.ui.sel")}')
            if a.get('m') is not None:
                press('#info [data-act=mirror]'); touch_spot('w', a['m']); used['mirror'] = 1
                if ev('X.ui.sel.d') != a['d']: press(f'#info [data-act=mirdir][data-d={a["d"]}]')
        elif t == 'boat': touch_spot('w', a['q']); used['choose boats'] = 1
        elif t == 'keeper': press(f'#info [data-act=newi][data-i="{a["i"]}"]'); used['keeper'] = 1
        elif t == 'place':
            k = ev(f'X.V.lay[{a["p"]}]'); used[k] = 1
            if rnd.random() < .5: touch_spot('p', a['p'])
            else: press(f'#info [data-act=use][data-p="{a["p"]}"]')
            if k == 'trade': goods('give', s[::2]); g = ev('X.ui.sel.get'); s[1::2] and sorted(g) != sorted(s[1::2]) and goods('get', s[1::2])
            elif k == 'sell': goods('sellg', s)
            elif k in ('bell', 'pearl'): ev('X.ui.sel.s') != s and goods('one', s)
            elif k == 'build':
                if a.get('i'): press(f'#info [data-act=docki][data-i="{a["i"]}"]')
                if r is not None and ev('X.ui.sel.r') != r: press(f'#info [data-act=street][data-r="{r}"]')
                if r == 'x': goods('one', s)
            elif k == 'ferry': ev('X.ui.sel.a') != a['a'] and touch_spot('w', a['a']); touch_spot('w', a['b'])
        elif t == 'ferry': press('#info [data-act=power]'); used['boat power'] = 1; ev('X.ui.sel.a') != a['a'] and touch_spot('w', a['a']); touch_spot('w', a['b'])
        elif t == 'take':
            if rnd.random() < .5: touch_spot('w', a['q'])
            else: press(f'#info [data-act=use][data-q="{a["q"]}"]')
            if r is not None and ev('X.ui.sel.r') != r: press(f'#info [data-act=street][data-r="{r}"]')
            goods('any', s); used['take'] = 1
        elif t == 'pick': goods('any', s)
        elif t == 'new':
            if r == 'x': press('[data-act=neither]'); return
            ev('X.ui.sel.i') != a['i'] and press(f'#info [data-act=newi][data-i="{a["i"]}"]'); ev('X.ui.sel.r') != r and press(f'#info [data-act=street][data-r="{r}"]')
        elif t == 'drop': goods('dropg', s); used['put back'] = 1
        elif t == 'storm':
            press(f'#info [data-act=stormm][data-m={"b" if s == "b" else "s" if s == "s" else "g"}]'); used['storm'] = 1
            if s not in ('b', 's') and sorted(ev('X.ui.sel.s')) != sorted(s): goods('stormg', s)
        elif t == 'end': press('#acts [data-act=endturn]'); used['end'] = 1
    press('[data-act=local]'); wait('X.live()'); time.sleep(.6); n = 0; t0 = time.time(); bad0 = len(FAILS)
    while not ev('!!X.S.over') and n < 400 and len(FAILS) - bad0 < 3:
        if not wait('X.S.over||X.live()&&!X.playing'): check(f'{name}: the next turn comes', False, ev('[X.S.ph,X.S.cur,X.playing]')); break
        if ev('!!X.S.over'): break
        a = ev('X.AI.choose(X.S,0)'); k0 = ev('X.G.moves.length'); time.sleep(.05); n += 1
        try:
            do(a)
            if a['t'] != 'end' or ev('X.ui.sel&&X.ui.sel.k==="end"'):
                got = ev('(()=>{const c=X.selAct();return c&&X.P.encode(c)})()'); w_ = pg.evaluate('a=>__CL.P.encode(a)', a)
                if a['t'] in ('sell', 'place', 'pick', 'take', 'storm', 'drop') and got and w_: same = got == w_ or sorted(got) == sorted(w_)
                else: same = got == w_
                if not same: raise AssertionError(f'the touches chose {got}, not {w_}')
                press('#acts [data-act=go]')
            if not wait(f'X.G.moves.length>{k0}', 4): raise AssertionError('the button did nothing: ' + pg.inner_text('#acts'))
        except AssertionError as e:
            check(f'{name}: {a}', False, f'{e} | night {ev("X.S.night")} | {pg.inner_text("#info")[:200]!r}'); pg.screenshot(path=os.path.join(ROOT, 'shots', f'taps-{size}-{n}.png'))
            if not ev(f'X.G.moves.length>{k0}'): pg.evaluate('a=>{const X=__CL;X.DO.close();X.act(a)}', a)
            continue
        if rnd.random() < .06:
            wait('!X.playing', 5); time.sleep(.1); h = ev('X.G.moves.length'); q = at('#acts [data-act=undo]')
            if q and not isinstance(q[0], str): H.tap(*q); used['undo'] = 1; time.sleep(.2)
    over = ev('!!X.S.over'); end = over and wait('document.querySelector(".fin")', 12); check(f'{name}: a whole game by hand', over and end and not errs, (n, errs[:2])); print(f'     {n} turns, {time.time() - t0:.0f} s; used: {", ".join(sorted(used))}', flush=True); ctx.close()
if __name__ == '__main__':
    want = sys.argv[1:] or ['phone', 'phone-all', 'small', 'land-all', 'duo', 'ipad-all', 'desk', 'phone-flat-all', 'phone-wk-all']
    with sync_playwright() as p:
        ch = wk = None
        for x in want:
            z, *o = x.split('-')
            if 'wk' in o: wk = wk or webkit(p); br = wk
            else: ch = ch or p.chromium.launch(channel='chrome', args=['--use-angle=metal', '--enable-gpu']); br = ch
            for g in range(int(os.environ.get('GAMES', '1'))):
                try: game(br, z, 'flat' in o, 255 - 1 if 'all' in o else 0, 'wk' not in o and z != 'desk', sum(map(ord, x)) * 31 + g)
                except Exception as e: check(f'{x} ran to the end', False, repr(e)[:600])
    print('all passed' if not FAILS else f'{len(FAILS)} failed: {FAILS}'); sys.exit(bool(FAILS))
