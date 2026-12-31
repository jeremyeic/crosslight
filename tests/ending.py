#!/usr/bin/env python3
"""The end of many games on the screens with a clock corner (iPhone Duo): how tall the result is depends on the game, so one ending proves little. Nothing of it may lie under the clock, and no number may leave the table.
ending.py [how many endings]"""
import os, sys
from playwright.sync_api import sync_playwright
from offline import offline
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(R, '..', 'games-ios', 'tests', 'desktop'))
import screens as SC
N = int(sys.argv[1]) if len(sys.argv) > 1 else 8; bad = []; NAMES = [None, ('Al', 'Bo'), ('Wilhelma', 'Bartmomo')]
GAME = """async ([x,names])=>{const H=__CL,w=m=>new Promise(r=>setTimeout(r,m));H.DO.home();H.prefs.x=x;H.DO.local();await w(150);if(names)[H.G.names.A,H.G.names.B]=names;let n=0;while(!H.S.over&&n++<900){if(H.playing)H.jump();if(H.live())H.act(H.AI.choose(H.S,0));if(H.playing)H.jump();if(n%25===0)await w(0);}for(let i=0;i<200&&!document.querySelector('.fin');i++){if(H.playing)H.jump();await w(50);}H.render();await w(120);return !!document.querySelector('.fin');}"""
TIE = "async ([w,tie])=>{for(const s of new Set([__CL.S,__CL.V])){s.over.win=w;s.over.tie=tie;}__CL.render();await new Promise(r=>setTimeout(r,120));}"
SPILL = """()=>{const s=document.querySelector('.fin'),t=s.querySelector('.sc').getBoundingClientRect(),o=[];for(const e of s.querySelectorAll('.sc th span,.sc td')){const g=document.createRange();g.selectNodeContents(e);for(const r of g.getClientRects())if(r.width&&(r.left<t.left-1||r.right>t.right+1))o.push(e.innerText);}const h=[...s.querySelectorAll('.sc th span')].map(e=>e.getBoundingClientRect());if(h[0].right>h[1].left)o.push('the names touch');const k=window.__sbox;for(const e of s.querySelectorAll('.sc th svg,.sc th span')){const r=e.getBoundingClientRect();if(k&&r.right>innerWidth-k.r&&r.top<k.h)o.push('under the clock: '+(e.innerText||'the lamp')+' '+[r.left,r.top,r.right,r.bottom].map(Math.round));}return o;}"""
with sync_playwright() as p:
    b = SC.webkit(p)
    for n in ('duo-shut', 'duo-open'):
        c = offline(SC.context(b, n)); pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.add_init_script("localStorage.getItem('crosslight.prefs')||localStorage.setItem('crosslight.prefs','{\"fast\":true,\"seen\":{\"intro\":1},\"view\":\"flat\",\"fx\":false,\"music\":false}')")
        pg.goto('file://' + (os.environ.get('CL_SITE') or R) + '/index.html'); pg.wait_for_function('()=>!!window.__CL'); pg.wait_for_timeout(500); hit = 0; tops = set()
        for i in range(N):
            ok = pg.evaluate(GAME, [[0, 254, 1, 63][i % 4], NAMES[i % 3]]); h = SC.corner_hits(pg, n) if ok else ['no result']; s = pg.evaluate(SPILL) if ok else []
            for k in (('A', 'left'), (None, '')) if ok else ():      # few games end level, so the two longer sentences are tried after every game
                pg.evaluate(TIE, k); h += SC.corner_hits(pg, n); s += pg.evaluate(SPILL)
            tops.add(round(pg.evaluate("document.querySelector('.fin').getBoundingClientRect().top")) if ok else None)
            if h or s: hit += 1; bad.append(n); print('FAIL', n, 'ending', i + 1, 'under the clock:', [(q.get('text'), q.get('rect')) if isinstance(q, dict) else q for q in h][:3], 'in the table:', s[:3], flush=True)
            if i < 3 or h or s: os.makedirs(R + '/shots/ending', exist_ok=True); pg.screenshot(path=f'{R}/shots/ending/{n}-{i + 1}.png')
        print(f'{"FAIL" if hit or errs else "ok  "} {n}: {N} endings, the result begins at {sorted(tops, key=str)}', errs[:2], flush=True); bad += errs; c.close()
    b.close()
print('all passed' if not bad else f'{len(bad)} faults'); sys.exit(bool(bad))
