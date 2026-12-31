#!/usr/bin/env python3
"""The awkward moments between devices, pages and turns, each one found by hand once: tests/edges.py [test names]"""
import json, sys, time
import e2e
from e2e import *
TOASTS = "()=>{ window.__T=[]; const n=document.querySelector('#ltoast'); new MutationObserver(()=>{ const t=n.innerText.replace(/\\n/g,' / ').trim(); if(t&&t!==window.__T[window.__T.length-1]) window.__T.push(t); }).observe(n,{childList:true,subtree:true}); }"
AIR = "window.__AIR={mic(o){this.on=o;},attach(h){this.h=h;},tx:t=>new Promise(r=>setTimeout(r,200))};"
FIN = 'document.querySelector(".fin")'
said = lambda d: ' | '.join(d.p.evaluate('window.__T'))
def finish(*d): play(list(d)); return all(x.wait(FIN) for x in d)
def solo(d, lvl=0): d.tap('[data-act=solosheet]'); d.tap(f'[data-act=solo][data-l="{lvl}"]'); d.wait('X.live()')

def t_kept(b):         # an invite survives going home, and Play again joins it
    a, c, code, _ = pair(b); finish(a, c); a.tap('[data-act=again]'); c.wait('X.ui.invite'); c.tap('.fin [data-act=home]'); c.tap(f'.sv [data-act=gopen][data-g="{code}"]')
    check('an invite is still there after going home', c.wait('X.ui.invite', 5)); c.p.close(); c.open(); check('and after closing the page', c.wait('X.ui.invite', 5))
    c.tap('[data-act=showover]'); c.tap('.fin [data-act=again]'); check('Play again joins it', c.wait('X.G.gid===' + repr(a.ev('X.G.gid')), 6) and a.wait('X.G.joined', 6), (a.ev('X.G.gid'), c.ev('X.G.gid'))); play([a, c], 'X.G.moves.length>3')
def t_declined(b):     # Not now, then a game of one's own: the two still end up together, and it says so
    a, c, _, _ = pair(b); finish(a, c); a.tap('[data-act=again]'); c.wait('X.ui.invite'); c.p.evaluate(TOASTS); c.tap('[data-act=invno]'); time.sleep(.4); c.ev('X.DO.again({})'); check('both in one game', c.wait('X.G.gid===' + repr(a.ev('X.G.gid')), 9)); time.sleep(.3); check('and it says so', 'You’re in Ann’s game' in said(c), said(c))
def t_tableagain(b):   # both tap Play again at once: the table goes where the players went
    a, c, code, _ = pair(b); settle(a, c); t = Dev(b, 'Table'); t.table(code); t.wait('X.G&&X.G.table&&X.G.known'); play([a, c], watch=[t]); a.wait(FIN); c.wait(FIN); RELAY.lag = .4; a.p.evaluate('__CL.DO.again({})'); c.p.evaluate('__CL.DO.again({})'); time.sleep(6); RELAY.lag = 0
    t.tap('[data-act=invjoin]'); time.sleep(1); check('players and table in one game', a.ev('X.G.gid') == c.ev('X.G.gid') == t.ev('X.G.gid'), [d.ev('X.G.gid') for d in (a, c, t)]); check('it plays on', play([a, c], 'X.G.moves.length>4', watch=[t]) > 3)
def t_tableseen(b):    # joined as a player by mistake, cancelled, then the table, while both players sleep
    a, c, code, _ = pair(b); play([a, c], 'X.G.moves.length>3'); a.p.close(); c.p.close(); t = Dev(b, 'T'); t.join('Tab', code); t.wait("X.ui.sheet&&X.ui.sheet.k==='seat'"); t.tap('#lsheet [data-act=joincancel]'); t.table(code); check('the table gets the game after a cancelled join', t.wait('X.G&&X.G.table&&X.G.known&&X.G.moves.length>3', 8))
def t_listen(b):       # closing the listening sheet any way there is puts the microphone away
    a = Dev(b, 'Ann'); a.p.close(); a.ctx.add_init_script(AIR); a.open()
    for how in ("a.tap('#lsheet .x')", "a.p.keyboard.press('Escape')", "a.tap('[data-act=joinsndcancel]')"):
        a.tap('[data-act=soundsheet]'); a.tap('[data-act=joinsnd]'); a.wait("X.ui.sheet&&X.ui.sheet.k==='listen'"); on = a.ev('X.SND.started'); eval(how); time.sleep(.3); check(f'microphone off after {how[2:14]}', on and not a.ev('X.SND.started||X.ui.joining'))
    solo(a); g = a.ev('X.G.gid'); a.p.evaluate("window.__AIR.h&&window.__AIR.h.hear('Nqq1qqa00BBen')"); time.sleep(.8); check('a chirp from elsewhere changes nothing', a.ev('X.G.gid') == g)
    a.ev('X.DO.home()'); a.tap('[data-act=soundsheet]'); a.tap('[data-act=joinsnd]'); a.wait("X.ui.joining"); a.p.evaluate("window.__AIR.h.hear('Nqq1qqa00BBen')"); check('listening and hearing an invite joins it', a.wait("X.G&&X.G.gid==='qq1qq'&&X.G.mySeat==='A'", 5)); check('and the sheet is gone', a.ev('!X.ui.sheet'))
def t_newer(b):        # cards this copy doesn't know
    a, c, code, _ = pair(b); play([a, c], 'X.G.moves.length>3'); a.ev(f'X.NET.publish("{code}",["Nzz9zzazzAAnn"])'); c.wait('X.ui.invite'); c.tap('[data-act=invjoin]'); time.sleep(.6); check('an unknown set of cards says update', 'Update needed' in c.p.inner_text('#lbase'), c.p.inner_text('#lbase')[:90]); check('takes no seat and allows no move', c.ev('!X.G.mySeat&&!X.live()'))
    d = Dev(b, 'Link'); d.p.close(); d.open('?g=zz1zz&s=A&h=A&a=Ann&b=Ben&x=999'); time.sleep(.6); check('so does a link', 'Update needed' in d.p.inner_text('#lbase') and d.ev('!X.live()'), d.p.inner_text('#lbase')[:90])
def t_catchup(b):      # five or more moves missed: straight to the last position
    a, c, _, _ = pair(b); play([a, c], 'X.G.moves.length>2'); c.wait('Date.now()>X.ui.quietUntil'); c.ctx.set_offline(True); RELAY.drop(); a.wait('X.NET.status==="online"'); a.ev('X.DO.onephone()')
    for _ in range(9): a.wait('X.live()'); a.ev(MOVE)
    a.wait('!X.playing'); a.ev('X.DO.twophones()'); m = a.ev('X.G.moves.length'); c.ev('X.prefs.fast=false'); c.ctx.set_offline(False); c.wait(f'X.G.moves.length==={m}', 40); t = time.time(); c.wait('!X.playing&&X.V===X.S', 40); check('caught up at once', time.time() - t < 6, round(time.time() - t, 1)); check('and the same', settle(a, c))
def t_cross(b):        # a take-back that meets a move: the move stands, and only the one who took back hears about it
    a, c, _, _ = pair(b); play([a, c], 'X.G.moves.length>3')
    for _ in range(12):
        t = next((d for d in (a, c) if d.ev('X.live()')), None); o = c if t is a else a
        if t: t.ev(MOVE)
        if settle(a, c) and o.ev('X.live()'): break
    time.sleep(6); [d.p.evaluate(TOASTS) for d in (a, c)]; RELAY.lag = .6; t.ev('X.DO.undo()'); time.sleep(.25); o.ev(MOVE); time.sleep(3); RELAY.lag = 0
    check('both agree', settle(a, c)); check('the one who took back is told', 'Too late' in said(t), said(t)); check('the one who moved hears nothing', not said(o), said(o))
def t_book(b):         # the logbook counts each game once, and taking one back takes out only that one
    a = Dev(b, 'Ann'); g = []
    for _ in range(3): solo(a); g.append(a.ev('X.G.gid')); play([a]); a.wait(FIN); a.tap('.fin [data-act=home]')
    n = lambda: a.p.evaluate("Object.keys(JSON.parse(localStorage.getItem('crosslight.book'))).length"); check('three in the book', n() == 3, n()); 
    for q in g:       # one whose last turn turned no card over, or Undo is rightly refused
        a.tap(f'.sv [data-act=gopen][data-g="{q}"]'); a.wait('X.G&&!X.playing'); time.sleep(.3)
        if a.p.evaluate("!document.querySelector('#acts [data-act=undo]').classList.contains('off')&&!document.querySelector('#acts [data-act=undo]').disabled"): break
        a.tap('[data-act=menu]'); a.tap('[data-act=home]')
    a.tap('#acts [data-act=undo]'); a.wait('!X.S.over'); check('undo takes out only its own', n() == 2, n()); play([a]); a.wait(FIN); check('and it counts again', n() == 3, n())
def t_tabs(b):         # two pages open on one device
    a = Dev(b, 'Ann'); a.tap('[data-act=local]'); a.wait('X.live()'); play([a], 'X.G.moves.length>2'); g1, p1 = a.ev('X.G.gid'), a.p; a.open(); a.ev('X.DO.home()'); a.tap('[data-act=local]'); a.wait('X.live()'); play([a], 'X.G.moves.length>6'); g2, p2 = a.ev('X.G.gid'), a.p
    a.p = p1; a.ev(MOVE); a.wait('!X.playing'); time.sleep(.4); a.p = p2; a.ev('X.DO.home()'); a.tap(f'.sv [data-act=gdel][data-g="{g1}"]'); a.tap('[data-act=confirmok]'); check('deleted here', a.ev(f'!X.games["{g1}"]')); p1.close(); a.p.close(); a.open(); check('the second page’s game is still there', a.ev(f'!!X.games["{g2}"]'), a.ev('Object.keys(X.games)')); check('a game open elsewhere can’t break the list', a.ev('Object.values(X.games).every(g=>g.moves)'))
def t_store(b):        # a damaged entry, and no room left
    a = Dev(b, 'S'); a.tap('[data-act=local]'); a.wait('X.live()'); a.ev(MOVE); g = a.ev('X.G.gid'); a.ev('X.DO.home()'); a.p.evaluate("()=>{ const k='crosslight.games', o=JSON.parse(localStorage.getItem(k)); o.abcde=null; o.bbbbb={gid:'bbbbb',moves:['r']}; localStorage.setItem(k,JSON.stringify(o)); }"); a.p.close(); a.open(); check('a damaged entry leaves the others', a.ev(f'!!X.games["{g}"]&&!X.games.abcde&&!X.games.bbbbb') and 'Crosslight' in a.p.inner_text('#home'))
    a.p.evaluate(TOASTS); a.p.evaluate("()=>{ for(const n of [1<<20,1<<14,1<<8]) try{ for(let i=0;i<3000;i++) localStorage.setItem('f'+n+i,'x'.repeat(n)); }catch(e){} }"); a.tap('[data-act=local]'); a.wait('X.live()'); a.ev(MOVE); time.sleep(.4); check('no room left is said', 'isn’t being saved' in said(a), said(a))
def t_skip(b):         # Skip and Escape run through the computer's turns; Undo works while it moves
    a = Dev(b, 'Ann'); a.ev('X.prefs.fast=false'); solo(a); a.wait('X.live()'); n = 0; how = ['tap', 'key', 'undo']
    for k in range(60):
        if n >= 6 or a.ev('X.S.over'): break
        a.wait('X.live()||X.S.over', 20); both, h, mine = a.ev('X.bothNow(X.S)'), a.ev('X.P.stateHash(X.S)'), a.ev('JSON.stringify(X.S.P[X.S.cur])'); a.ev(MOVE)
        if not a.wait("document.querySelector('[data-act=skip]')", 2): continue
        w = how[n % 3]; t = time.time(); n += 1
        if w == 'tap': a.p.locator('#say [data-act=skip]').click(timeout=3000); ok = a.wait('X.live()||X.S.over', 6)
        elif w == 'key': a.p.keyboard.press('Escape'); ok = a.wait('X.live()||X.S.over', 6)
        else: a.tap('#acts [data-act=undo]'); ok = a.wait(f'X.live()&&X.P.stateHash(X.S)==={h!r}' if not both else f'X.live()&&JSON.stringify(X.S.P[X.S.cur])==={json.dumps(mine)}', 6)       # while both are busy, what the computer did meanwhile stays
        check(f'{w}: my turn again', ok and time.time() - t < 5, (round(time.time() - t, 1), a.ev('[X.playing,X.S.cur,X.G.moves.length]')))
    check('enough turns to skip', n >= 6, n)
def t_newcomer(b):     # the very first game: three lines, and a lesson if you'd rather
    a = Dev(b, 'New'); a.p.evaluate("localStorage.setItem('crosslight.prefs','{\"view\":\"flat\",\"fast\":true,\"fx\":false,\"music\":false}')"); a.p.close(); a.ctx.close(); a = Dev(b, 'New', ',"seen":{}'); a.tap('[data-act=solosheet]'); a.tap('[data-act=solo][data-l="0"]'); a.wait('X.ui.sheet'); check('the first game explains itself', 'How to play' in a.p.inner_text('#lsheet')); a.tap('[data-act=showme]'); check('Show me first opens a lesson', a.wait('X.G.lesson') and a.ev('Object.keys(X.games).length') == 0)
    a.ev('X.DO.home()'); solo(a); check('it explains itself only once', a.ev('!X.ui.sheet'))
    for k in range(25):    # a first game that the computer begins
        a.ev('(X.DO.home(),X.prefs.seen={})'); a.tap('[data-act=solosheet]'); a.tap('[data-act=solo][data-l="0"]'); a.wait('X.ui.sheet')
        if a.ev('X.S.cur===X.G.ai.seat'): break
    n = a.ev('Object.keys(X.games).length'); time.sleep(2.5); check('the computer waits until that is read', a.ev('X.G.moves.length') == 0 and a.ev('X.S.cur===X.G.ai.seat')); a.tap('[data-act=showme]')
    check('and that game is gone when the lesson is chosen', a.wait('X.G.lesson') and a.ev('Object.keys(X.games).length') == n - 1); a.ev('(X.DO.home(),X.prefs.seen={})')
    for k in range(25):
        a.tap('[data-act=solosheet]'); a.tap('[data-act=solo][data-l="0"]'); a.wait('X.ui.sheet')
        if a.ev('X.S.cur===X.G.ai.seat'): break
        a.ev('(X.DO.home(),X.prefs.seen={})')
    a.tap('#lsheet [data-act=close]'); check('or it begins once the sheet is closed', a.wait('X.G.moves.length>0', 6))
def t_appdrop(b):      # Pocket Table deletes an online game that is open: this device forgets it, the other plays on and could let it back in
    a, c, code, _ = pair(b); n = c.ev('X.G.moves.length'); check('the open online game goes', a.p.evaluate(f"__deleteSaved('{code}')") is True and a.ev('X.ui.home&&!X.G') and a.ev('Object.keys(X.games).length') == 0)
    time.sleep(2.5); check('and stays gone', a.ev('Object.keys(X.games).length') == 0 and a.ev('X.ui.home')); check('the other one still has it', c.ev('X.G.gid') == code and c.ev('X.G.moves.length') == n and not c.ev('X.ui.home'))
def t_when(b):         # opening a game, or saving it again, is no change; a move is
    a = Dev(b, 'W'); solo(a); a.ev(MOVE); a.wait('X.live()||X.S.over', 20); g = a.ev('X.G.gid'); u = a.ev('X.G.changed'); time.sleep(.3); a.ev('X.DO.home()'); a.tap(f'[data-act=gopen][data-g="{g}"]'); a.wait('X.live()'); a.p.reload(); a.wait('window.__CL&&X.games')
    check('opening a game leaves its time alone', a.ev(f'X.games["{g}"].changed') == u, (u, a.ev(f'X.games["{g}"].changed'))); a.ev('X.ui.home') and a.tap(f'[data-act=gopen][data-g="{g}"]'); a.wait('X.live()'); a.ev(MOVE); check('a move does not', a.wait(f'X.games["{g}"].changed>{u}', 5))
def t_mouse(b):        # a mouse button let go where the page can't see it, and a slide that ends off the shore
    a = Dev(b, 'M'); a.tap('[data-act=local]'); a.wait('X.live()'); time.sleep(.5); P = lambda n: a.p.evaluate('n=>{const p=__CL.WD.at({k:"place",p:n});return [p.x,p.y]}', n)
    F = "([x,y,t,b])=>document.elementFromPoint(x,y).dispatchEvent(new PointerEvent(t,{bubbles:true,pointerId:9,pointerType:'mouse',clientX:x,clientY:y,button:t==='pointermove'?-1:0,buttons:b}))"
    l = a.ev('X.E.lampSpots(X.V,X.V.cur).filter(p=>p<12)'); p, q, z = l[0], l[1], l[4]; a.p.evaluate(F, [*P(p), 'pointerdown', 1]); a.p.evaluate(F, [*P(q), 'pointermove', 1]); check('sliding shows the place under the pointer', a.ev('X.ui.sel&&X.ui.sel.p') == q, a.ev('X.ui.sel')); a.p.evaluate(F, [*P(z), 'pointermove', 0]); check('with the button up it stops following', a.ev('X.ui.sel&&X.ui.sel.p') == q, a.ev('X.ui.sel')); check('and nothing was played', a.ev('X.G.moves.length') == 0)
def t_look(b):         # looking never changes the game, and the choice stays while looking elsewhere
    a = Dev(b, 'L'); a.tap('[data-act=local]'); a.wait('X.live()'); l = a.ev('X.E.lampSpots(X.V,X.V.cur).filter(p=>p<12)'); a.p.evaluate('p=>__CL.tapSpot({k:"place",p})', l[2]); a.p.evaluate('()=>__CL.tapSpot({k:"water",q:4})'); check('looking at a square keeps the lamp chosen', a.ev('X.ui.sel&&X.ui.sel.p') == l[2] and a.ev('X.ui.info.q') == 4); a.tap('.pl.B'); check('and so does looking at an island', a.ev('X.ui.isle.w') == 'B' and a.ev('X.ui.sel.p') == l[2]); a.p.keyboard.press('Escape')
    a.tap('[data-act=go]') if a.p.locator('#acts [data-act=go]').count() else None; check('the button then puts the lamp there', a.wait(f'X.S.P[X.S.first].lamps.some(l=>l.p==={l[2]})', 4)); f = a.ev('X.S.fog'); n = a.ev('X.G.moves.length'); a.p.evaluate('p=>__CL.tapSpot({k:"place",p})', f); check('a tap on the fog only explains', a.ev('X.ui.info&&X.ui.info.p') == f and a.ev('!X.ui.sel') and a.ev('X.G.moves.length') == n and 'fog' in a.p.inner_text('#info').lower(), a.p.inner_text('#info'))
    for k in ('goal', 'nights'): a.ev(f'X.DO.{k}({{i:0}})') if k == 'nights' else None
    check('the storms can be seen', a.wait("X.ui.sheet&&X.ui.sheet.k==='nights'") and 'storm' in a.p.inner_text('#lsheet').lower()); a.p.keyboard.press('Escape'); check('nothing of this was a move', a.ev('X.G.moves.length') == n)
def t_message(b):      # a short message never lies on the shore or the water, whatever the screen
    a = Dev(b, 'Ann'); a.tap('[data-act=local]'); a.wait('X.live()'); bad = []
    for w, h in [(390, 844), (375, 667), (844, 390), (874, 330), (667, 375), (951, 669), (669, 950), (834, 1194), (1440, 900)]:
        a.p.set_viewport_size({'width': w, 'height': h}); time.sleep(.9)
        r = a.p.evaluate("""async()=>{const X=__CL; X.ui.toastQ=[{t:'This place already has a lamp',p:'',ms:9e5}]; X.render(); await new Promise(r=>setTimeout(r,450)); if(!document.querySelector('.toast')) return ['no message']; const hid=[]; for(const [k,n] of [['place',16],['water',9]]) for(let i=0;i<n;i++){const q=X.WD.at(k==='place'?{k,p:i}:{k,q:i}); if(!q) continue; const e=document.elementFromPoint(q.x,q.y); if(e&&e.closest('.toast')) hid.push(k+i)} document.querySelector('.toast').click(); return hid.concat(X.ui.toastQ.length?['a tap doesn’t close it']:[]);}""")
        if r: bad.append((w, h, r))
    check('a message covers no place on any screen, and a tap closes it', not bad, bad)
def t_labels(b):       # the labels on the water never touch each other, with the widest ones side by side, on every size and in both views
    a = Dev(b, 'L'); a.tap('[data-act=local]'); a.wait('X.live()'); play([a], 'X.S.ph==="take"'); a.p.add_style_tag(content='#labels *{transition:none!important}'); bad = []
    a.ev('''(()=>{ const H=X.E.HOUSES, D=X.E.DRIFT, by=n=>Object.keys(H).filter(h=>H[h].cost.length===n), g=D.findIndex(s=>s.length===3), w=[5,4,3].flatMap(n=>by(n).slice(0,2)); X.S.P.A.lamps=[0,1,2].map(p=>({p})); X.S.P.B.lamps=[6,7,8].map(p=>({p})); X.S.water=X.S.water.map((_,q)=>q%4===3&&g>=0?{g}:{h:w[q%w.length]}); X.render(); return w.length; })()''')
    for view in ('flat', 'bay'):
        a.ev(f"(X.setView('{view}'),1)"); time.sleep(1.5)
        for w, h in [(402, 874), (375, 667), (360, 640), (466, 678), (669, 950), (951, 669), (844, 390), (844, 292), (834, 1194), (1440, 900)]:
            a.p.set_viewport_size({'width': w, 'height': h}); time.sleep(1.1); a.ev('(X.render(),1)')
            r = a.p.evaluate('''()=>{ const l=[...document.querySelectorAll('#labels .wl')].map(e=>{ const r=e.getBoundingClientRect(), f=+getComputedStyle(e).getPropertyValue('--f'), u=e.closest('.slim')?.9:1.2, m=/[uv]B/.test(e.className)?3*u*f:/[uv]A/.test(e.className)?1.6*u*f:0; return [r.left-m,r.right+m,r.top,r.bottom]; }), out=[]; for(let i=0;i<l.length;i++) for(let j=i+1;j<l.length;j++){ const [a,b]=[l[i],l[j]], x=Math.min(a[1],b[1])-Math.max(a[0],b[0]), y=Math.min(a[3],b[3])-Math.max(a[2],b[2]); if(x>.5&&y>.5) out.push([i,j,+x.toFixed(1)]); } return l.length<9?['only '+l.length]:out; }''')
            if r: bad.append((view, w, h, r[:4]))
    check('no label on the water touches another', not bad, bad); a.ev("(X.S.P.A.bag=1,X.S.P.B.bag=1,X.S.P.A.w=10,X.S.P.A.g=11,X.S.P.B.c=12,X.S.P.B.p=10,X.render(),1)"); bad = []
    for w, h in [(360, 640), (375, 667), (402, 874), (466, 678), (844, 390)]:
        a.p.set_viewport_size({'width': w, 'height': h}); time.sleep(.6); a.ev('(X.render(),1)'); r = a.p.evaluate("()=>[...document.querySelectorAll('.pl')].map(e=>{const b=e.getBoundingClientRect(),l=e.querySelector('.nu').lastElementChild.getBoundingClientRect();return +(l.right-b.right+2).toFixed(1)}).filter(x=>x>0)")
        if r: bad.append((w, h, r))
    check('a player’s goods stay inside their plate', not bad, bad)
def t_undoall(b):      # Undo goes back to the start of one's turn, but never past a card that was turned over
    a = Dev(b, 'U'); a.tap('[data-act=local]'); a.wait('X.live()'); play([a], 'X.S.night>=3&&X.S.ph==="take"'); n = 0     # no more than 200 in one game, so not for ever
    for _ in range(300):
        if a.ev('!!X.S.over||X.G.moves.filter(c=>c==="u").length>195') or n > 12: break
        h, k, sh = a.ev('X.P.stateHash(X.S)'), a.ev('X.G.moves.length'), a.ev('X.S.shown'); a.ev(MOVE); a.wait('!X.playing')
        if a.ev('X.S.over'): break
        if a.ev('X.S.shown') != sh: a.ev('X.DO.undo()'); time.sleep(.05); a.ev('X.G.moves.length') == k + 1 or check('a turned card can’t be taken back', False, a.ev('X.G.moves.slice(-3)')); n += 1
        else: a.ev('X.DO.undo()'); ok = a.wait(f'X.live()&&X.P.stateHash(X.S)==={h!r}', 4); ok or check('undo gives back the same position', False, a.ev('[X.G.moves.slice(-3),X.playing,X.V===X.S,X.live(),document.querySelector("#ltoast").innerText,X.G.moves.filter(c=>c==="u").length]')); a.ev(MOVE); a.wait('!X.playing')
    check('undo tried all along a game', n > 3 and not FAILS, n)

if __name__ == '__main__':
    T = {k[2:]: v for k, v in list(globals().items()) if k.startswith('t_') and v.__module__ == '__main__'}
    with sync_playwright() as p:
        b = p.chromium.launch(channel='chrome')
        for n in sys.argv[1:] or T:
            print('==', n, flush=True)
            try: T[n](b)
            except Exception as e: check(n + ' ran', False, repr(e)[:400])
            RELAY.lag = 0
            for c in list(b.contexts): c.close()
        b.close()
    check('no errors in any page', not ERRS, ERRS[:5]); print('FAILED: ' + ', '.join(FAILS) if FAILS else 'edges ok'); sys.exit(bool(FAILS))
