#!/usr/bin/env python3
"""A monkey at the table: random touches, buttons and keys through whole games with random expansions. Nothing may break, and no text may show a hole.
monkey.py [seconds] [seed] [flat|bay] [sound]"""
import functools, http.server, os, random, sys, threading, time
from playwright.sync_api import sync_playwright
from offline import offline
ROOT = os.environ.get('CL_SITE') or os.path.dirname(os.path.dirname(os.path.abspath(__file__))); SECS = float(sys.argv[1]) if len(sys.argv) > 1 else 50; SEED = int(sys.argv[2]) if len(sys.argv) > 2 else 1; VIEW = sys.argv[3] if len(sys.argv) > 3 else 'flat'
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
site = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT)); threading.Thread(target=site.serve_forever, daemon=True).start(); R = random.Random(SEED)
# Runs inside the page: many small steps, each a random thing a person could do
JS = """async ([seed,ms])=>{ const H=__CL; let r=seed; const rnd=n=>{ r=(Math.imul(r,1103515245)+12345)|0; return (r>>>8)%n; }, w=m=>new Promise(f=>setTimeout(f,m)), did=[], out={moves:0,taps:0,games:0,keys:0,holes:[],last:''}; const t0=performance.now();
 const NO=/^(home|copy|acopy|invite|share|install|reload|report|full|again|gdel|alertlink|hostnet|joinnet|host|join|soundsheet|soundon|sndon|near|table|be)/;
 const vis=e=>{ const b=e.getBoundingClientRect(); return b.width>0&&b.height>0; };
 while(performance.now()-t0<ms){ if(H.ui.home||!H.G||H.S&&H.S.over&&rnd(6)===0){ H.DO.home(); H.prefs.x=rnd(3)?rnd(256):0; H.prefs.deep=!!rnd(2); rnd(2)?H.DO.solo({l:rnd(3)}):H.DO.local(); out.games++; await w(30); }
  const k=rnd(20); try{ if(H.playing&&rnd(3)===0) H.jump();
   if(k<8&&H.live()){ const a=H.AI.choose(H.S,rnd(2)); if(H.act(a)) out.moves++; }
   else if(k<14){ const y=document.querySelector('#yard').getBoundingClientRect(), spots=[]; for(let q=0;q<9;q++) spots.push({k:'water',q}); for(let p=0;p<16;p++) spots.push({k:'place',p}); for(const s of ['A','B']){ spots.push({k:'isle',w:s},{k:'dock',w:s}); for(let i=0;i<3;i++) spots.push({k:'plot',w:s,r:i,i:rnd(5)}); } const s=spots[rnd(spots.length)]; const a=H.WD.at(s), x=a?a.x:y.left+rnd(y.width), Y=a?a.y:y.top+rnd(y.height), v=document.querySelector('#view'); out.last='tap '+JSON.stringify(s); const o={clientX:x,clientY:Y,bubbles:true,pointerId:7,button:0,buttons:1,pointerType:'touch'}; v.dispatchEvent(new PointerEvent('pointerdown',o)); if(rnd(5)===0) for(let i=0;i<4;i++) v.dispatchEvent(new PointerEvent('pointermove',{...o,clientX:x+rnd(200)-100,clientY:Y+rnd(200)-100})); v.dispatchEvent(new PointerEvent('pointerup',{...o,buttons:0})); out.taps++; }
   else if(k<18){ const l=[...document.querySelectorAll('[data-act]')].filter(e=>!e.disabled&&vis(e)&&!NO.test(e.dataset.act)); if(l.length){ const e=l[rnd(l.length)]; out.last='button '+e.dataset.act+' '+JSON.stringify(e.dataset); e.click(); out.taps++; } }
   else { const key=['ArrowLeft','ArrowRight','Enter','Escape','ArrowUp','ArrowDown','u',' '][rnd(8)]; out.last='key '+key; document.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true})); out.keys++; } }catch(e){ throw new Error(out.last+': '+e.message+' '+(e.stack||'').slice(0,300)); }
  if(rnd(4)===0) await w(rnd(3)?0:rnd(90)); const t=(document.querySelector('#g')||document.body).innerText+(document.querySelector('#lsheet')||{innerText:''}).innerText; const m=t.match(/.{0,40}(undefined|NaN|\\[object|null|\\{[a-z]+\\}).{0,40}/); if(m&&out.holes.length<5) out.holes.push([out.last,m[0]]); }
 return out; }"""
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--use-angle=metal']); bad = []; tot = {}; t0 = time.time()
    for size in [(390, 844), (844, 390), (1180, 820)]:
        c = b.new_context(viewport={'width': size[0], 'height': size[1]}, has_touch=True, service_workers='block'); offline(c); c.add_init_script("""localStorage.setItem('crosslight.prefs','{"fast":true,"view":"%s","fx":%s,"music":%s,"seen":{"intro":1}}')""" % ((VIEW,) + (('true', 'true') if 'sound' in sys.argv else ('false', 'false'))))
        g = c.new_page(); g.on('pageerror', lambda e: bad.append(str(e)[:200] + ' | ' + (e.stack or '')[:500])); g.on('console', lambda m: m.type in ('error', 'warning') and 'GPU stall' not in m.text and 'WebGL' not in m.text and 'Service Worker' not in m.text and '://127.0.0.1' in ((m.location or {}).get('url') or '://127.0.0.1') and bad.append(m.type + ': ' + m.text[:300] + ' ' + (m.location or {}).get('url', '')[:200])); g.goto(f'http://127.0.0.1:{site.server_address[1]}/index.html'); g.wait_for_function('()=>window.__CL'); g.wait_for_timeout(500)
        try: r = g.evaluate(JS, [R.randrange(1 << 30), SECS / 3 * 1000])
        except Exception as e: bad.append('stopped: ' + str(e)[:700]); r = {}
        for k, v in r.items():
            if isinstance(v, int): tot[k] = tot.get(k, 0) + v
        bad += [f'a hole in the text after {x}' for x in r.get('holes', [])]; c.close()
    b.close()
print(tot); [print('FAIL', x) for x in dict.fromkeys(bad)]; print('all passed' if not bad else f'{len(set(bad))} kinds of trouble'); sys.exit(bool(bad))
