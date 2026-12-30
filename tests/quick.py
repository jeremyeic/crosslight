#!/usr/bin/env python3
"""A tap while your own move is still being acted out counts: the rest goes by at once. A double tap on the big button doesn't.   quick.py [flat|bay]"""
import functools, http.server, os, sys, threading
from playwright.sync_api import sync_playwright
from offline import offline
ROOT = os.environ.get('CL_SITE') or os.path.dirname(os.path.dirname(os.path.abspath(__file__))); bad = 0
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
site = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT)); threading.Thread(target=site.serve_forever, daemon=True).start()
def check(n, ok, d=''):
    global bad; bad += not ok; print(('ok   ' if ok else 'FAIL ') + n + ('' if ok else f'  {d}'), flush=True)
# plays with the computer's choices until the player on the move has at least n things to use
TO = """async n=>{const H=__CL,w=m=>new Promise(r=>setTimeout(r,m));for(let i=0;i<4000;i++){if(H.playing||!H.live()){await w(20);continue;}const p=H.S.P[H.S.cur],o=p.lamps.filter(l=>!l.u).length+p.boats.filter(b=>!b.u).length;if(H.S.ph==='take'&&!H.S.ask&&o>=n)return true;H.act(H.AI.choose(H.S,1));await w(10);}return false;}"""
OPEN = "()=>{const p=__CL.S.P[__CL.S.cur];return [...p.lamps.filter(l=>!l.u&&l.p<12&&['wood','glass','coral','shelter'].includes(__CL.S.lay[l.p]+'')).map(l=>l.p)]}"
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--use-angle=metal'])
    for view in sys.argv[1:] or ['flat', 'bay']:
        c = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, service_workers='block'); offline(c); c.add_init_script("""localStorage.setItem('crosslight.prefs','{"fast":false,"view":"%s","fx":false,"music":false,"seen":{"intro":1}}')""" % view)
        g = c.new_page(); errs = []; g.on('pageerror', lambda e: errs.append(str(e))); g.goto(f'http://127.0.0.1:{site.server_address[1]}/index.html'); g.wait_for_function('()=>window.__CL'); g.wait_for_timeout(800); g.evaluate("__CL.DO.local()"); g.wait_for_timeout(900)
        for how in ['a tap in the bay', 'a tap on a button']:
            check(f'{view}: somebody has three things to use', g.evaluate(TO, 3)); g.wait_for_function('()=>__CL.live()')
            # do one thing with the computer's choice, then tap another of my lamps straight away
            r = g.evaluate("""()=>{const H=__CL,w=H.S.cur,a=H.AI.choose(H.S,1),v=H.S.v;H.act(a);const p=H.S.P[w];return {w,cur:H.S.cur,ask:!!H.S.ask,v,playing:H.playing,left:p.lamps.filter(l=>!l.u&&l.p<12).map(l=>l.p),boats:p.boats.filter(b=>!b.u).map(b=>b.q),say:document.querySelector('#acts').innerText,chips:document.querySelectorAll('#info [data-act=use]').length}}""")
            if r['ask'] or r['cur'] != r['w'] or not (r['left'] or r['boats']): print('     (this move asked something more: not used)', r); continue
            check(f'{view}: the move is being shown and the big button doesn’t say it’s somebody else’s turn', r['playing'] and 'Not your turn' not in r['say'], r); check(f'{view}: what is still to be used stays on the screen', r['chips'] == len(r['left']) + len(r['boats']), r)
            g.wait_for_timeout(120)
            if how == 'a tap in the bay' and r['left']:
                at = g.evaluate("p=>{const a=__CL.WD.at({k:'place',p});return [a.x,a.y]}", r['left'][0]); g.touchscreen.tap(*at)
            else: g.click('#info [data-act=use]')
            g.wait_for_timeout(260); s = g.evaluate("()=>({playing:__CL.playing,sel:__CL.ui.sel&&[__CL.ui.sel.k,__CL.ui.sel.p,__CL.ui.sel.q],live:__CL.live()})"); check(f'{view}: {how} counts at once', s['live'] and s['sel'] is not None, s)
            g.evaluate("__CL.DO.unsel()"); g.wait_for_timeout(200)
        g.wait_for_function("()=>__CL.live()"); n = g.evaluate("__CL.G.moves.length"); g.evaluate("()=>{const H=__CL;H.act(H.AI.choose(H.S,1));}"); g.click('#acts .main', force=True); g.wait_for_timeout(100); check(f'{view}: the big button does nothing meanwhile', g.evaluate("__CL.G.moves.length") == n + 1); check(f'{view}: no page errors', not errs, errs[:3]); c.close()
    b.close()
print('all passed' if not bad else f'{bad} FAILED'); sys.exit(bool(bad))
