#!/usr/bin/env python3
"""Every size the app knows, in Safari's engine, with the clock corner of the iPhone Duo set as the app sets it: pictures, and what lies under the corner or off the screen.
screens.py [out dir] [sizes...]"""
import os, sys
from playwright.sync_api import sync_playwright
from offline import offline
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(R, '..', 'games-ios', 'tests', 'desktop'))
import screens as SC
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(R, 'shots', 'screens'); os.makedirs(OUT, exist_ok=True); NAMES = sys.argv[2:] or list(SC.SCREENS) + ['side', 'mini']
SC.SCREENS.update({'side': (874, 402, 0, 0, 0), 'mini': (375, 667, 0, 0, 0)})
PLAY = "async k=>{const H=__CL,w=m=>new Promise(r=>setTimeout(r,m));H.prefs.fast=true;H.prefs.seen.intro=1;H.DO.local();await w(900);let n=0;while(n<k&&!H.S.over){if(H.playing||!H.live()){await w(20);continue;}H.act(H.AI.choose(H.S,0));n++;await w(20);}await w(900);}"
ALL = "()=>{__CL.DO.home();__CL.prefs.x=254;}"
STEPS = [('home', '()=>__CL.DO.close()'), ('settings', '()=>__CL.DO.settings()'), ('opts', '()=>__CL.DO.opts()'), ('game', ALL), ('lamp', '()=>{const X=__CL;for(let i=0;i<90&&(X.S.ph!=="lamp"||X.S.P[X.S.cur].lamps.length!==1);i++){if(X.live())X.act(X.AI.choose(X.S,0));X.jump();}X.tapSpot({k:"place",p:X.E.lampSpots(X.V,X.V.cur).find(p=>p<12)});X.DO.mirror&&X.DO.mirror({})}'),
    ('look', '()=>{const X=__CL;X.DO.unsel({});X.tapSpot({k:"water",q:4})}'), ('take', '()=>{const X=__CL;for(let i=0;i<200&&!(X.S.ph==="take"&&X.S.P[X.S.cur].boats.some(b=>!b.u&&X.S.water[b.q].h));i++){if(X.live())X.act(X.AI.choose(X.S,0));X.jump();}const b=X.S.P[X.S.cur].boats.find(b=>!b.u&&X.S.water[b.q].h);X.tapSpot({k:"water",q:b.q})}'),
    ('trade', '()=>{const X=__CL,w=X.V.cur,l=X.V.P[w].lamps.find(l=>!l.u&&l.p<12);if(l)X.tapSpot({k:"place",p:l.p})}'), ('isle', '()=>__CL.DO.plate({w:"A"})'), ('storm', '()=>{const X=__CL;X.DO.unisle();for(let i=0;i<200&&X.S.ph!=="storm";i++){if(X.live())X.act(X.AI.choose(X.S,0));X.jump();}X.render();X.DO.stormm({m:"g"})}'), ('tips', '()=>__CL.DO.tips()'), ('nights', '()=>__CL.DO.nights()'), ('guide', '()=>__CL.DO.guide()'), ('menu', '()=>__CL.DO.menu()'), ('lesson', '()=>{__CL.DO.home();__CL.DO.lesson({n:0})}'), ('link', '()=>{__CL.DO.home();__CL.DO.hostnet()}'), ('over', None)]
OFF = """()=>{const o=[];for(const e of document.querySelectorAll('button,[data-act],input,h1,h2,.pl,#say>*')){const r=e.getBoundingClientRect();if(!r.width||!r.height||getComputedStyle(e).visibility==='hidden')continue;if(e.closest('.toc'))continue;const s=e.closest('.sheet,#home,#info');if(r.left<-1||r.right>innerWidth+1||!s&&(r.top<-1||r.bottom>innerHeight+1))o.push((e.dataset.act||e.className||e.tagName)+' '+[r.left,r.top,r.right,r.bottom].map(Math.round));const wide=(()=>{const g=document.createRange();g.selectNodeContents(e);const t=[...g.getClientRects()];return t.length&&Math.max(...t.map(q=>q.right))>r.right+1;})();if(wide&&e.tagName==='BUTTON'&&!e.matches('.swt')&&!e.closest('.pl')&&getComputedStyle(e).overflow!=='hidden')o.push('spills: '+(e.dataset.act||e.className)+' '+e.innerText.slice(0,20));}return o;}"""
SMALL = """()=>{const o=[];for(const e of document.querySelectorAll('button')){const r=e.getBoundingClientRect();if(!r.width)continue;const b=getComputedStyle(e,'::before'),x=b.content!=='none'&&b.position==='absolute'?[-parseFloat(b.top)||0,-parseFloat(b.left)||0]:[0,0];const h=r.height+2*Math.max(0,x[0]),w=r.width+2*Math.max(0,x[1]);if(h<40||w<36)o.push((e.dataset.act||e.className)+' '+Math.round(w)+'x'+Math.round(h));}return [...new Set(o)];}"""
bad = 0
with sync_playwright() as p:
    b = SC.webkit(p)
    for n in NAMES:
        c = offline(SC.context(b, n)); pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto('file://' + (os.environ.get('CL_SITE') or R) + '/index.html'); pg.wait_for_function('()=>!!window.__CL'); pg.wait_for_timeout(1500); tiny = set()
        for k, js in STEPS:
            try:
                if k == 'game': pg.evaluate(js); js = None; pg.evaluate(PLAY, 60)
                if k == 'over': pg.evaluate('()=>__CL.DO.home()'); pg.evaluate(PLAY, 999); pg.wait_for_function('()=>document.querySelector(".fin")', timeout=20000)
                if js: pg.evaluate(js)
            except Exception as e: print(n, k, 'ERROR', str(e)[:300]); bad += 1
            pg.wait_for_timeout(900); pg.screenshot(path=f'{OUT}/{n}-{k}.png'); pg.evaluate('()=>{const e=document.querySelector("#lsheet .sheet");if(e)e.scrollTop=0;}'); hits, off = SC.corner_hits(pg), pg.evaluate(OFF); tiny |= set(pg.evaluate(SMALL))
            if hits or off: bad += 1; print(n, k, '| under the clock:', hits, '| off the screen:', off[:6])
        print(n, 'done', errs[:2], 'small targets:', sorted(tiny), flush=True); bad += bool(errs); c.close()
    b.close()
print('nothing under the clock or off the screen' if not bad else f'{bad} places to look at'); sys.exit(bool(bad))
