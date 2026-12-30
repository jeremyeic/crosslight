#!/usr/bin/env python3
"""The page changes size while it starts or while a game is on, as on an iPhone held sideways: the picture must always have the page's size, the bay must be in sight and a tap must hit what lies under it.
Ways: the page hears of the new size; it doesn't; only what is fixed to the screen grows (as Safari really does it). Then turned to and fro in a running game.     grow.py   CL_SITE=<folder>"""
import functools, http.server, os, sys, threading
from playwright.sync_api import sync_playwright
from offline import offline
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
class Site(http.server.ThreadingHTTPServer):
    def handle_error(self, *a): pass      # a page that is left while it loads hangs up
site = Site(('127.0.0.1', 0), functools.partial(Quiet, directory=os.environ.get('CL_SITE') or ROOT)); threading.Thread(target=site.serve_forever, daemon=True).start(); bad = n = 0
URL = f'http://127.0.0.1:{site.server_address[1]}/index.html'; READY = '()=>window.__CL&&__CL.G&&!__CL.ui.home&&!__CL.playing&&__CL.canAct()'
LOOK = """()=>{const X=__CL,c=[...document.querySelectorAll('canvas')].filter(c=>c.clientWidth>200).sort((a,b)=>b.clientWidth*b.clientHeight-a.clientWidth*a.clientHeight)[0],r=c.getBoundingClientRect(),
 P=[0,2,3,5,6,8,9,11].map(p=>X.WD.at({k:'place',p})),hits=[0,4,7,10].map(p=>{const a=X.WD.at({k:'place',p}),h=a&&X.WD.hit(a.x,a.y);return !!h&&h.k==='place'&&h.p===p}),
 deck=document.querySelector('#deck').getBoundingClientRect(),cover=P.filter(a=>a&&a.x>deck.left&&a.x<deck.right&&a.y>deck.top&&a.y<deck.bottom).length;
 return {pic:[c.width/r.width,c.height/r.height],size:[Math.round(r.width),Math.round(r.height)],page:[innerWidth,innerHeight],seen:P.every(a=>a&&a.x>0&&a.y>0&&a.x<innerWidth&&a.y<innerHeight),hits:hits.every(Boolean),cover}}"""
def judge(pg, what):
    global n, bad
    o = pg.evaluate(LOOK); full = abs(o['size'][0] - o['page'][0]) < 3 and abs(o['size'][1] - o['page'][1]) < 3; ok = abs(o['pic'][0] - o['pic'][1]) < .03 and full and o['seen'] and o['hits'] and not o['cover']; n += 1; bad += not ok
    print('ok  ' if ok else 'FAIL', f"{what}: picture {o['pic'][0]:.2f} by {o['pic'][1]:.2f}, {o['size']} in {o['page']}, bay in sight {o['seen']}, taps hit {o['hits']}, places under the panel {o['cover']}", flush=True)
PREF = "if(!localStorage.getItem('crosslight.prefs'))localStorage.setItem('crosslight.prefs','{\"fast\":true,\"fx\":false,\"music\":false,\"seen\":{\"intro\":1},\"view\":\"%s\"}')"
START = "()=>{__CL.DO.local()}"
WAYS = [(w, m) for w in ('told', 'not told') for m in (0, 130, 500, 1500)] + [('fixed parts only', m) for m in (0, 130, 500, 1600, 3000)]
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--use-angle=metal'])
    for view in (sys.argv[1:] or ('flat', 'bay')):
        for way, ms in WAYS:
            fixed = way.startswith('fixed'); ctx = b.new_context(viewport={'width': 874 if fixed else 750, 'height': 292}, device_scale_factor=2); offline(ctx); pg = ctx.new_page(); pg.add_init_script(PREF % view)
            if way == 'not told': pg.add_init_script("addEventListener('resize',e=>e.stopImmediatePropagation(),true)")
            if fixed:
                pg.goto(URL); pg.wait_for_function('()=>window.__CL'); pg.evaluate(START); pg.wait_for_function(READY, timeout=60000)
                pg.add_init_script("new MutationObserver((_,o)=>{if(document.body){o.disconnect();document.body.style.cssText='width:750px;transform:translateZ(0)'}}).observe(document,{childList:true,subtree:true})")
                pg.goto(URL + '?again', wait_until='commit'); pg.wait_for_function('()=>window.__CL', timeout=60000); pg.wait_for_timeout(ms); pg.evaluate("()=>{document.body.style.cssText=''}")
                if pg.evaluate('()=>__CL.ui.home'): pg.evaluate("()=>__openSaved(Object.keys(__CL.games)[0])")
            else: pg.goto(URL, wait_until='commit'); pg.wait_for_timeout(ms); pg.set_viewport_size({'width': 874, 'height': 292}); pg.wait_for_function('()=>window.__CL', timeout=60000); pg.wait_for_timeout(300); pg.evaluate(START)
            pg.wait_for_function(READY, timeout=60000); pg.wait_for_timeout(1300); judge(pg, f'{view}, {way}, after {ms} ms'); ctx.close()
        ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2); offline(ctx); pg = ctx.new_page(); pg.add_init_script(PREF % view); pg.goto(URL); pg.wait_for_function('()=>window.__CL'); pg.evaluate(START); pg.wait_for_function(READY, timeout=60000)
        for w, h in ((390, 844), (844, 330), (390, 760), (1024, 1366), (1366, 1024), (390, 844)): pg.set_viewport_size({'width': w, 'height': h}); pg.wait_for_timeout(1300); judge(pg, f'{view}, turned to {w} x {h}')
        ctx.close()
    b.close()
print('ALL GOOD' if not bad else f'{bad} OF {n} WRONG'); sys.exit(1 if bad else 0)
