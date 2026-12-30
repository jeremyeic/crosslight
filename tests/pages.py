#!/usr/bin/env python3
"""Pictures of the sheets, the guide and every step of the lessons, to read them as a player does: pages.py [sheets|lessons|guide ...] -> shots/pages/. VIEW=bay|flat"""
import functools, http.server, os, sys, threading
from playwright.sync_api import sync_playwright
from offline import offline
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = os.path.join(ROOT, 'shots/pages'); os.makedirs(OUT, exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
site = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=os.environ.get('CL_SITE') or ROOT)); threading.Thread(target=site.serve_forever, daemon=True).start()
want = sys.argv[1:] or ['sheets', 'guide', 'lessons']; errs = []
import re; src = open(os.path.join(ROOT, 'tests/e2e.py')).read(); WANT = re.search(r'WANT = """(.*?)"""', src, re.S).group(1)
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome', args=['--use-angle=metal', '--enable-gpu']); c = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, service_workers='block'); offline(c)
    c.add_init_script("if(!localStorage.getItem('crosslight.prefs')) localStorage.setItem('crosslight.prefs','{\"fast\":true,\"view\":\"%s\",\"fx\":false,\"music\":false,\"seen\":{\"intro\":1}}')" % os.environ.get('VIEW', 'flat'))
    p = c.new_page(); p.on('pageerror', lambda e: errs.append(str(e) + (e.stack or '')[:400])); p.goto(f'http://127.0.0.1:{site.server_address[1]}/index.html'); p.wait_for_function('()=>window.__CL'); p.wait_for_timeout(800); snap = lambda k: (p.wait_for_timeout(350), p.screenshot(path=f'{OUT}/{k}.png'))
    if 'sheets' in want:
        for k in ['opts', 'solosheet', 'soundsheet', 'settings', 'lessons', 'joinnet', 'hostnet', 'menu', 'nights', 'players', 'log', 'upgrade']:
            if k == 'menu': p.evaluate('()=>{const X=__CL;X.DO.close();X.DO.home();X.prefs.x=254;X.DO.local();for(let i=0;i<120;i++){if(X.live())X.act(X.AI.choose(X.S,0));X.jump();}}'); p.wait_for_timeout(800)
            p.evaluate(f'()=>__CL.DO.{k}({{}})'); snap('s-' + k); p.evaluate('()=>__CL.DO.close()')
        p.evaluate('()=>{const X=__CL;for(let i=0;i<900&&!X.S.over;i++){if(X.live())X.act(X.AI.choose(X.S,0));X.jump();}}'); p.wait_for_timeout(2500); snap('s-over'); p.evaluate('()=>__CL.DO.home()'); snap('s-home'); p.evaluate('()=>document.querySelector("#home").scrollTo(0,9999)'); snap('s-home2')
    if 'guide' in want:
        p.evaluate('()=>__CL.DO.guide()'); p.wait_for_timeout(300); n = p.evaluate('()=>{const e=document.querySelector("#lsheet .sheet");return Math.ceil(e.scrollHeight/(e.clientHeight-60))}')
        for i in range(n): p.evaluate('i=>{const e=document.querySelector("#lsheet .sheet");e.scrollTop=i*(e.clientHeight-60)}', i); snap(f'g-{i:02d}')
        p.evaluate('()=>{document.querySelectorAll("#lsheet details").forEach(d=>d.open=true);document.querySelector("#g-houses").scrollIntoView()}'); p.wait_for_timeout(1500); snap('g-open'); p.evaluate('()=>__CL.DO.close()')
    if 'lessons' in want:
        for n in range(3):
            p.evaluate('n=>__CL.DO.lesson({n})', n); p.wait_for_timeout(700)
            for k in range(40):
                p.wait_for_function('()=>!__CL.playing&&!__CL.G.lesson.go', timeout=20000); p.wait_for_timeout(700); snap(f'l{n + 1}-{k:02d}')
                if p.locator('[data-act=lesend]').count(): break
                p.locator('[data-act=lesnext]').first.click() if p.locator('[data-act=lesnext]').count() else p.evaluate(WANT)
                p.wait_for_timeout(80)
    b.close()
print('\n'.join(errs) or 'no errors')
