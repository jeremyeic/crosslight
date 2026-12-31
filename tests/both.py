#!/usr/bin/env python3
"""Both players use their lamps and boats at the same time: the hard cases, on two or three real pages. both.py [test names]
The positions in both_games.json come from both_find.js: each one stops right after the last lamp or boat of a night.
OLD=<folder with an older copy of the site> plays old against new (test 'old'). VIEW=bay runs it all in the 3D bay instead of Simple view."""
import functools, http.server, json, os, sys, threading, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import e2e; from e2e import *
GAMES_ = json.load(open(os.path.join(ROOT, 'tests', 'both_games.json'))); NEW = e2e.URL
other = lambda w: 'B' if w == 'A' else 'A'
def saved(g, seat, **k):      # the same game, saved on a device that has this seat
    host = seat == 'A' and not k.get('table'); return {**dict(gid=g['gid'], created=1, updated=int(time.time() * 1000), set='a', x=g['x'], names={'A': 'Ann', 'B': 'Ben'}, moves=g['moves'], role='host' if host else 'join', hostSeat='A', mySeat=None if k.get('table') else seat, oneSeat=None, net={'internet': True, 'sound': False}, joined=True, sentJ=True, exp={}, known=True), **k}
def put(b, g, seat, name=None, url=None, prefs='', **k):
    d = Dev(b, name or ('Ann' if seat == 'A' else 'Ben'), prefs + (',"view":"bay"' if os.environ.get('VIEW') == 'bay' else '')); d.p.close(); G = json.dumps(saved(g, seat, **k)); d.ctx.add_init_script(f"if(!localStorage.getItem('crosslight.games')&&location.protocol!=='about:'){{localStorage.setItem('crosslight.games',JSON.stringify({{'{g['gid']}':{G}}}));localStorage.setItem('crosslight.cur','\"{g['gid']}\"')}}")
    was = e2e.URL; e2e.URL = url or NEW
    try: d.open()
    finally: e2e.URL = was
    d.wait('X.G&&X.S&&!X.playing'); d.wait("X.NET.status==='online'"); return d
def two(b, g, **k):      # the player who goes first tonight, and the second
    RELAY.msgs.clear(); d = {w: put(b, g, w, **k) for w in 'AB'}; f, s = d[g['first']], d[other(g['first'])]; time.sleep(4.3); settle(f, s); return f, s       # after opening, a page reads the log for 4 seconds before it shows moves one by one
SAFE = "X.act(X.E.legal(X.S).find(a=>a.t!=='end'&&(a.t!=='place'||!['drift','look','ferry'].includes(X.S.lay[a.p]))))"
END = "X.act({t:'end'})"
USE = "(()=>{const p=X.S.P[X.S.cur],l=p.lamps.find(l=>!l.u&&l.p<12&&!['drift','look'].includes(X.S.lay[l.p]))||p.lamps.find(l=>!l.u&&l.p<12),b=p.boats.find(b=>!b.u);X.DO.use(l?{p:l.p}:{q:b.q});return JSON.stringify(X.ui.sel)})()"       # choose something that is still to be used
def finish(d, limit=30):
    for _ in range(limit):
        if not d.ev('X.live()'): return
        d.ev(MOVE); d.wait('!X.playing')
done = lambda d: d.ev("!X.live()&&X.bothNow(X.S)")
txt = lambda d, q: d.ev(f"(document.querySelector('{q}')||{{innerText:''}}).innerText")

def t_together(b):
    g = GAMES_['free'][1]; f, s = two(b, g); check('both can use their lamps and boats at once', f.ev('X.live()') and s.ev('X.live()'), where(f, s)); n = f.ev('X.G.moves.length')
    # the first has something chosen; the second does two things meanwhile
    sel = f.ev(USE); check('something is chosen', bool(sel) and sel != 'null', sel)
    s.ev(SAFE); check('it shows on the other device', f.wait('X.G.q&&X.G.q.m.length===1') and settle(f, s), where(f, s)); check('the choice made there is still there', f.ev('JSON.stringify(X.ui.sel)') == sel and f.ev('X.live()')); check('a line says what the other one did', 'gets' in txt(f, '.nt_') or 'sells' in txt(f, '.nt_') or 'swaps' in txt(f, '.nt_') or bool(txt(f, '.nt_')), txt(f, '.nt_')); check('nothing covers that line', f.ev("(()=>{const m=document.querySelector('#sky u'),r=m.getBoundingClientRect(),e=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return !document.querySelector('.nt_')||!!e.closest('.nt_')})()")); check('it is not in the log yet', f.ev('X.G.moves.length') == n)
    f.tap('[data-act=go]') if f.p.locator('[data-act=go]:not(.off)').count() else f.ev(SAFE); check('the first one’s move counts too', s.wait(f'X.G.moves.length==={n + 1}') and settle(f, s), where(f, s)); check('and the second can still go on', s.ev('X.live()'))
    # taking back: each only their own
    h = s.ev(SEEN); s.ev(SAFE); settle(f, s); s.tap('[data-act=undo]'); check('the second takes back only their own last move', settle(f, s) and s.ev(SEEN) == h and s.ev('X.G.moves.length') == n + 1, where(f, s)); f.tap('[data-act=undo]'); check('so does the first', settle(f, s) and s.ev('X.G.q.m.length') == 1 and f.ev('X.G.moves.slice(-1)[0]') == 'u', where(f, s)); f.ev(SAFE); settle(f, s)
    finish(s); check('the second is done before the first', done(s) and settle(f, s) and f.ev('X.live()'), where(f, s)); check('and is told so', 'You are done' in txt(s, '#say'), txt(s, '#say')); check('the first sees it', f.p.locator('.dn_').count() == 1)
    s.tap('[data-act=undo]'); check('being done can be taken back', s.wait('X.live()') and settle(f, s) and f.p.locator('.dn_').count() == 0, where(f, s)); finish(s); check('and done again', settle(f, s) and done(s))
    k = f.ev('X.S.night'); finish(f); check('when the first is done too, the night ends on both', f.wait(f'X.S.night>{k}||X.S.ph==="storm"') and s.wait(f'X.S.night>{k}||X.S.ph==="storm"') and settle(f, s), where(f, s)); check('the moves are in the log in the old order', f.ev('X.G.moves.join()') == s.ev('X.G.moves.join()')); play([f, s]); check('and the game goes on to the end', f.ev('!!X.S.over') and same(f, s), where(f, s))
def t_button(b):      # something is chosen and you read about something else: the button says what it is for
    g = GAMES_['free'][1]; f, s = two(b, g); f.ev(USE); name = f.ev("X.E.PLACES[X.S.lay[X.ui.sel.p]].name"); check('nothing extra while you look at what you chose', f.p.locator('[data-act=go] small').count() == 0); f.ev(f"(X.tapSpot({{k:'place',p:X.S.P['{other(g['first'])}'].lamps[0].p}}),1)"); q = '#acts [data-act=go]'; check('the button names the chosen place', name in txt(f, q + ' small'), (name, txt(f, '#acts'))); check('in the button’s own colour', f.ev(f"getComputedStyle(document.querySelector('{q} small')).color===getComputedStyle(document.querySelector('{q}')).color"))
def t_small(b):       # small phones, long names, everything in the store: nothing leaves the bar at the top, and the name can be read
    g = GAMES_['free'][1]; f, s = two(b, g, names={'A': 'Wilhelma', 'B': 'Bartmomo'}); finish(s); settle(f, s); f.ev("(['A','B'].forEach(w=>Object.assign(X.S.P[w],{bag:1,w:10,g:4,c:11,p:2})),X.render(),1)"); bad = []
    for w, h in [(360, 640), (375, 667), (402, 874), (466, 678), (669, 950), (844, 390), (844, 292)]:
        f.p.set_viewport_size({'width': w, 'height': h}); time.sleep(.6); f.ev('(X.render(),1)'); r = f.p.evaluate('''()=>[...document.querySelectorAll('.pl')].map(e=>{ const b=e.getBoundingClientRect(), l=e.querySelector('.nu').lastElementChild.getBoundingClientRect(), n=e.querySelector('.nm>b'), p=e.querySelector('.n-point').getBoundingClientRect(); return [+(l.right-b.right+2).toFixed(1), +(p.right-b.right).toFixed(1), Math.round(n.clientWidth), n.textContent]; }).filter(x=>x[0]>0||x[1]>0||x[2]<(x[3]==='You'?20:38))''')
        if r: bad.append((w, h, r))
    check('the top bar holds everything, with a long name and done', not bad, bad)
def t_firstdone(b):      # the first finishes while the second is still busy
    g = GAMES_['free'][2]; f, s = two(b, g); s.ev(SAFE); settle(f, s); sel = s.ev(USE); finish(f)
    check('the first is done', settle(f, s) and not f.ev('X.live()'), where(f, s)); check('the second’s moves are in the log now', s.ev('X.G.moves.slice(-1)[0]') == s.ev('X.G.q.m.slice(-1)[0]') and not s.ev('X.bothNow(X.S)'), where(f, s)); check('their choice is still there', s.ev('JSON.stringify(X.ui.sel)') == sel, (sel, s.ev('X.ui.sel'))); check('and they can still take back their own', s.ev('X.live()') and s.p.locator('.btn.un:not(.off)').count() == 1); h = s.ev('X.G.moves.length'); s.tap('[data-act=undo]'); check('which works', settle(f, s) and s.ev('X.G.moves.length') == h + 1 and s.ev('X.live()'), where(f, s))
    check('now nothing of the second’s is done, so the first may go back too', settle(f, s) and f.p.locator('.btn.un:not(.off)').count() == 1); f.tap('[data-act=undo]'); check('and both are busy again, with nothing that came back', f.wait('X.live()') and s.wait('X.live()') and settle(f, s) and not s.ev('X.G.q.m.length') and s.ev("X.S.P[X.G.mySeat].lamps.every(l=>!l.u)"), where(f, s)); s.ev(SAFE); settle(f, s); finish(f); settle(f, s); f.tap('[data-act=undo]'); time.sleep(.5); check('once the second has done something, being done stays', not f.ev('X.live()') and settle(f, s), where(f, s)); play([f, s], f'X.S.night>{g["night"] + 1}'); check('and play goes on', same(f, s))
def t_away(b):      # the second finishes and closes the game; the first goes on alone
    g = GAMES_['free'][1]; f, s = two(b, g); finish(s); settle(f, s); s.p.close(); k = f.ev('X.S.night'); finish(f); check('the night ends although the other one has left', f.wait(f'X.S.night>{k}||X.S.ph==="storm"', 12), where(f)); play([f], '!X.live()', limit=3); n = f.ev('X.G.moves.length'); s.open(); check('who comes back finds the same table', s.wait(f'X.G&&X.G.moves.length>={n}') and settle(f, s), where(f, s)); play([f, s], f'X.S.night>{k + 2}'); check('and play goes on', same(f, s), where(f, s))
def t_reopen(b):      # moves made ahead survive closing the page, on both sides
    g = GAMES_['free'][0]; f, s = two(b, g); s.ev(SAFE); s.wait('!X.playing'); s.ev(SAFE); settle(f, s); h = s.ev(SEEN); s.p.close(); s.open(); check('they are still there after closing the page', s.wait('X.live()') and s.ev(SEEN) == h, where(s)); f.p.close(); f.open(); check('and on the other device too', f.wait('X.live()') and f.ev(SEEN) == h)
    n = Dev(b, 'New'); n.join('Ann' if g['first'] == 'A' else 'Ben', g['gid']); check('a new device gets them from the log', n.wait("X.ui.sheet&&X.ui.sheet.k==='seat'")); n.tap(f'[data-act=seatpick][data-s={g["first"]}]'); check('and shows the same table', n.wait('X.G&&X.G.mySeat&&X.S') and settle(n, s), where(n, s)); play([n, s], f'X.S.night>{g["night"] + 1}'); check('and play goes on', same(n, s))
def t_offline(b):
    g = GAMES_['free'][1]; f, s = two(b, g); RELAY.go_down(); s.ev(SAFE); s.wait('!X.playing'); s.ev(SAFE); f.ev(SAFE); time.sleep(1); check('both go on without internet', s.ev('X.G.q.m.length') == 2 and f.ev('X.live()') and s.ev('X.live()')); RELAY.come_up(); check('and see each other’s moves when it comes back', f.wait('X.G.q&&X.G.q.m.length===2', 60) and settle(f, s, t=60), where(f, s))
    RELAY.go_down(); finish(s); finish(f); time.sleep(3.5); RELAY.come_up(); check('both done without internet: the night ends the same on both', settle(f, s, t=70) and f.ev('X.S.night') > g['night'] or f.ev('X.S.ph') == 'storm', where(f, s)); play([f, s], f'X.S.night>{g["night"] + 2}'); check('and play goes on', same(f, s), where(f, s))
def early(gid): return sum(l.startswith('Q') for t, ms in list(RELAY.msgs.items()) if t.startswith(f'crosslight-{gid}') for m in list(ms) for l in m['message'].split('\n'))
def t_waiting(b):      # a page that only waits must not fill the game's log on the relay
    g = GAMES_['free'][0]; f, s = two(b, g); k = early(g['gid']); s.ev(SAFE); s.wait('!X.playing'); settle(f, s); time.sleep(75); n = early(g['gid']) - k; check('a move made ahead is sent once and repeated three times at most, however long the other player takes', 1 <= n <= 4, n)
    k += n; s.ev(SAFE); s.wait('!X.playing'); check('and the next one still arrives', settle(f, s) and f.ev('X.G.q.m.length') == 2 and early(g['gid']) > k, (where(f, s), early(g['gid']) - k)); play([f, s], f'X.S.night>{g["night"] + 1}'); check('and play goes on', same(f, s), where(f, s))
def t_lost(b):      # every line about moves made ahead gets lost on the way: they come with the log when the first player is done
    g = GAMES_['free'][1]; f, s = two(b, g); lost = []
    def cut(r):
        t = r.request.post_data or ''; keep = [l for l in t.split('\n') if not l.startswith('Q')]
        if r.request.method != 'POST' or len(keep) == len(t.split('\n')): r.fallback(); return
        lost.append(t); r.fallback(post_data='\n'.join(keep)) if keep else r.fulfill(status=200, body='{}', headers={'Access-Control-Allow-Origin': '*'})
    s.ctx.route('**/crosslight-*', cut); finish(s); time.sleep(1); check('nothing of it reached the other device', len(lost) > 1 and not f.ev('X.G.q&&X.G.q.m.length') and s.ev('X.G.q.m.length') > 1, (len(lost), where(f, s)))
    finish(f); check('when the first player is done, both have the same table', settle(f, s, t=30) and (f.ev('X.S.night') > g['night'] or f.ev('X.S.ph') != 'take'), where(f, s)); play([f, s], f'X.S.night>{g["night"] + 1}'); check('and play goes on', same(f, s), where(f, s))
def t_behind(b):      # the first player's device is behind: last night's early moves are still on it when the last lamp and tonight's early move come in together
    for how in ('offline', 'closed'):
        g = GAMES_['free'][1]; f, s = two(b, g); finish(s); finish(f); settle(f, s)
        for _ in range(60):      # on to the next night with early moves on both sides, up to its last lamp
            if f.ev("X.S.ph==='lamp'&&X.S.P.A.lamps.length+X.S.P.B.lamps.length===5"): break
            for d in (f, s):
                if d.ev('X.live()'): d.ev(MOVE); break
            settle(f, s)
        first = f.ev('X.S.first'); one, late = (f, s) if f.ev('X.G.mySeat') == first else (s, f); stale = one.ev('X.G.q&&X.G.q.k'); check(f'{how}: five lamps are placed, and last night’s early moves are still known', f.ev("X.S.ph==='lamp'") and stale and late.ev('X.live()'), where(f, s))
        if how == 'offline': one.ctx.set_offline(True); one.ev("window.dispatchEvent(new Event('offline'))")
        else: one.p.close()
        time.sleep(.5); late.ev(MOVE); late.wait("!X.playing&&X.S.ph==='take'"); both_ = late.ev("X.S.apart===''&&X.live()")
        check(f'{how}: the other places the last lamp and may start', both_, where(late)); late.ev(SAFE); late.wait('!X.playing'); n = late.ev('X.G.q.m.length'); time.sleep(33)
        if how == 'offline': one.ctx.set_offline(False)
        else: one.open()
        check(f'{how}: back again, the device shows tonight’s early move', n == 1 and one.wait(f"X.G&&X.G.q&&X.G.q.k!=='{stale}'&&X.G.q.m.length===1", 45) and settle(one, late, t=20), where(one, late)); play([f, s], f'X.S.night>{one.ev("X.S.night")}'); check(f'{how}: and play goes on', same(f, s), where(f, s)); f.p.close(); s.p.close()
def t_backlate(b):      # the second takes back being done, but nobody hears it, and the first device has ended the night
    g = GAMES_['free'][1]; f, s = two(b, g); finish(s); settle(f, s); s.ctx.set_offline(True); time.sleep(.3); s.ev('X.DO.undo()'); s.wait('!X.playing'); finish(f); check('the night ends on the first device', f.wait(f'X.S.night>{g["night"]}||X.S.ph==="storm"', 12)); time.sleep(1); s.ctx.set_offline(False); check('the second follows when they are back', settle(f, s, t=60), where(f, s)); play([f, s], f'X.S.night>{g["night"] + 1}'); check('and play goes on', same(f, s), where(f, s))
def t_slow(b):       # everything takes half a second to arrive, and both act as fast as they can
    g = GAMES_['free'][1]; f, s = two(b, g); RELAY.lag = .5
    for _ in range(40):
        for d in (f, s): d.ev('X.live()') and d.ev(MOVE)
        time.sleep(.12)
        if f.ev(f'X.S.night>{g["night"] + 1}'): break
    RELAY.lag = 0; check('a slow line and quick fingers: the same table in the end', settle(f, s, t=40), where(f, s)); play([f, s], f'X.S.night>{g["night"] + 3}'); check('and play goes on', same(f, s), where(f, s))
def t_boats(b):      # both can move a boat: this night is played in turns
    for g in GAMES_['boats']:
        f, s = two(b, g); check(f'night {g["night"]}: only the first may use lamps and boats', f.ev('X.live()') and not s.ev('X.live()') and f.ev("X.S.apart==='boats'"), where(f, s)); check('the other one is told why', 'take turns' in txt(s, '#say'), txt(s, '#say')); finish(f); check('then the other', settle(f, s) and s.wait('X.live()'), where(f, s)); play([f, s], f'X.S.night>{g["night"]}||!!X.S.over'); check('and play goes on', same(f, s)); f.ctx.close(); s.ctx.close()
def t_pile(b):
    for g in GAMES_['pile'][:2]: f, s = two(b, g); check(f'night {g["night"]}, a pile runs out: in turns', f.ev('X.live()') and not s.ev('X.live()') and 'take turns' in txt(s, '#say'), (where(f, s), txt(s, '#say'))); play([f, s]); check('to the end', f.ev('!!X.S.over') and same(f, s)); f.ctx.close(); s.ctx.close()
def t_power(b):      # the first player wins the power to move boats while the second has moved one already
    for g in GAMES_['power']:
        f, s = two(b, g); w = g['first']; z = other(w); mv = s.ev("X.E.legal(X.S).filter(a=>a.t==='ferry'||a.t==='place'&&X.S.lay[a.p]==='ferry')"); check('the second can move a boat', bool(mv)); s.p.evaluate('a=>__CL.act(a)', mv[0]); settle(f, s); q = f.ev("X.E.legal(X.S).find(a=>a.t==='take'&&X.S.water[a.q]&&X.S.water[a.q].h==='b3'&&typeof a.r==='number')")
        if not q: print('     the building can’t be reached here'); f.ctx.close(); s.ctx.close(); continue
        f.p.evaluate('a=>__CL.act(a)', q); check('the first wins the boat power', settle(f, s) and f.ev(f"X.E.mover(X.S,'{w}')"), where(f, s)); check('the moved boat stays moved', s.ev('X.G.q.m.length') == 1); bad = [mv[0]['a'], mv[0]['b']]
        n = f.ev('X.G.moves.length'); r = f.p.evaluate("""bad=>{ const X=__CL, w=X.S.cur, out=[]; for(const b of X.S.P[w].boats) if(!b.u) for(const q of X.E.NEXT[b.q]) if(bad.includes(q)) out.push([q,X.act({t:'ferry',a:b.q,b:q})]); return out; }""", bad); check('no boat goes where the other one is or was', all(not x[1] for x in r) and f.ev('X.G.moves.length') == n, r); play([f, s], f'X.S.night>{g["night"]}'); check('and the night ends the same on both', same(f, s), where(f, s)); f.ctx.close(); s.ctx.close()
def t_tabledev(b):      # a table device beside the two phones
    g = GAMES_['free'][1]; RELAY.msgs.clear(); f, s = put(b, g, g['first']), put(b, g, other(g['first'])); t = put(b, g, 'A', 'Table', table=True); time.sleep(4.3); s.ev(SAFE); check('the table shows what is made ahead', settle(f, s, t) and t.ev('X.G.q.m.length') == 1, where(f, s, t)); t.ev(SAFE); check('the table moves for the first player', settle(f, s, t) and f.ev('X.G.moves.length') == len(g['moves']) + 1, where(f, s, t)); s.p.close(); finish(f); check('it goes on without the second’s phone', t.wait('X.live()', 12) and t.ev('X.S.cur') == other(g['first']), where(f, t)); play([f, t], f'X.S.night>{g["night"]}'); s.open(); check('who finds the same table later', settle(f, s, t), where(f, s, t)); play([f, s], f'X.S.night>{g["night"] + 1}', watch=[t]); check('and play goes on', same(f, s, t))
def t_oneseat(b):      # in the middle of a night, one device takes over both players
    g = GAMES_['free'][1]; f, s = two(b, g); s.ev(SAFE); settle(f, s); f.ev('X.DO.onephone()'); check('one device takes over', s.wait('X.G.oneSeat') and settle(f, s) and not s.ev('X.live()'), where(f, s)); play([f], f'X.S.night>{g["night"]}', watch=[s]); check('what was made ahead counts', same(f, s) and f.ev('X.G.moves.join()').find(s.ev('X.G.q.m[0]')) >= 0, where(f, s)); f.ev('X.DO.twophones()'); s.wait('!X.G.oneSeat'); play([f, s], f'X.S.night>{g["night"] + 1}'); check('and two again', same(f, s))
def t_ai(b):      # the computer uses its lamps and boats while you do
    for i, w in ((1, 'A'), (1, 'B'), (2, 'A'), (2, 'B')):
        g = GAMES_['free'][i]; d = Dev(b, 'Ann'); d.p.close(); G = saved(g, 'A', role='local', mySeat=None, hostSeat=None, net={'internet': False, 'sound': False}, ai={'seat': other(w), 'level': 1}); d.ctx.add_init_script(f"if(!localStorage.getItem('crosslight.games')){{localStorage.setItem('crosslight.games',JSON.stringify({{'{g['gid']}':{json.dumps(G)}}}));localStorage.setItem('crosslight.cur','\"{g['gid']}\"')}}"); d.open(); d.wait('X.live()'); first = g['first'] == w; what = 'first' if first else 'second'
        sel = d.ev(USE); n = d.ev('X.G.moves.length'); ok = d.wait('X.G.q&&X.G.q.m.length>0' if first else f'X.G.moves.length>{n}', 12); check(f'you go {what}: the computer plays while you choose', ok and d.ev('X.live()') and d.ev('JSON.stringify(X.ui.sel)') == sel, (d.ev('X.G.q'), sel, d.ev('X.ui.sel')))
        time.sleep(9); check('and finishes by itself', d.ev(f"!X.acts(X.S,'{other(w)}')") and d.ev('X.live()'), where(d)); h = d.ev('JSON.stringify(X.S.P)'); d.ev(SAFE); d.wait('!X.playing'); d.tap('[data-act=undo]'); check('undo takes back only your own move', d.wait('X.live()') and d.ev('JSON.stringify(X.S.P)') == h, where(d)); d.p.close(); d.open(); check('closing the page changes nothing', d.wait('X.live()') and d.ev('JSON.stringify(X.S.P)') == h); play([d]); check('and the game goes on to the end', d.ev('!!X.S.over')); d.ctx.close()
def t_alerts(b):      # nobody is told twice, and nobody is forgotten
    g = GAMES_['free'][1]; al = {'A': 'annalert', 'B': 'benalert'}
    f, s = two(b, g, prefs=',"alerts":true', alertIds=al); f.p.close(); time.sleep(1.5); k = len(RELAY.alerts); s.ev(SAFE); s.wait('!X.playing'); s.ev(SAFE); s.wait('!X.playing'); time.sleep(.8); check('no alert while both are busy', len(RELAY.alerts) == k, RELAY.alerts[k:]); finish(s); time.sleep(1); new = RELAY.alerts[k:]; check('one when the other is done and waits', len(new) == 1 and 'is done' in new[0]['message'], new); f.open(); s.p.close(); time.sleep(4.6); k = len(RELAY.alerts); finish(f); f.wait(f'X.S.night>{g["night"]}||X.S.ph==="storm"', 12); time.sleep(1.2); new = RELAY.alerts[k:]; print('    ', where(f), [x['message'] for x in new]); need = f.ev(f"X.acts(X.S,'{other(g['first'])}')"); check('and one when the night has ended and it is their turn', len(new) == (1 if need else 0), new)
def t_nearby(b):      # in the app, beside each other: whoever leaves before doing anything hears that the other one is done
    # The app's side is a stand-in: it only keeps what the page sends. `looks`: is the first player looking at the game when the night's lamps are all placed?
    g = GAMES_['free'][1]; w = g['first']; before = dict(g, moves=g['moves'][:-1]); last = g['moves'][-1]
    BRIDGE = f"window.__sent=[];window.webkit={{messageHandlers:{{nearby:{{postMessage:o=>__sent.push(o)}},app:{{postMessage(){{}}}}}}}};if(location.protocol!=='about:'){{localStorage.setItem('near.gids','[\"{g['gid']}\"]');localStorage.setItem('near.hosts','[\"{g['gid']}\"]')}}"
    said = lambda d: d.ev("__sent.filter(o=>o.op==='alert').map(o=>o.alert.message)")
    for looks in (True, False):
        s = Dev(b, 'Ben', ',"alerts":true'); s.p.close(); s.ctx.add_init_script(BRIDGE + f";if(location.protocol!=='about:'&&!localStorage.getItem('crosslight.games')){{localStorage.setItem('crosslight.games',JSON.stringify({{'{g['gid']}':{json.dumps(saved(before, other(w), alertIds={'A': 'annalert', 'B': 'benalert'}))}}}));localStorage.setItem('crosslight.cur','\"{g['gid']}\"')}}")
        s.open(); s.wait('X.G&&X.S&&!X.playing'); s.ev(f"__near.status('{g['gid']}','online',1,true)"); time.sleep(4.3); how = 'looking' if looks else 'not looking'
        s.ev(f"__near.here('{g['gid']}','{w}','{'h' if looks else 'g'}')"); check(f'{how}: the last lamp is still to be placed', s.ev("X.S.ph==='lamp'&&X.live()"), where(s)); s.p.evaluate('c=>__CL.act(__CL.P.decode(c))', last); s.wait('!X.playing'); time.sleep(.5)
        check(f'{how}: the first alert goes to the app, which shows it only to somebody who isn’t looking', len(said(s)) == 1 and 'is done' not in said(s)[0], said(s)); s.ev(f"__near.here('{g['gid']}','{w}','g')"); finish(s); time.sleep(.5); new = said(s)[1:]
        check(f'{how}: ' + ('one more when the other is done, because the first was never shown' if looks else 'no second one the same night'), len(new) == 1 and 'is done' in new[0] if looks else not new, new); s.p.close()
def t_old(b):      # a device with the copy from before
    folder = os.environ.get('OLD'); 
    if not folder: print('     OLD not set: skipped'); return
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=folder)); threading.Thread(target=srv.serve_forever, daemon=True).start(); url = f'http://127.0.0.1:{srv.server_address[1]}/index.html'
    for i, g in enumerate(GAMES_['free']):
        for oldfirst in (True, False):
            RELAY.msgs.clear(); w = g['first']; o = put(b, g, w if oldfirst else other(w), url=url); n = put(b, g, other(w) if oldfirst else w); time.sleep(4.3); same_ = lambda: o.ev('X.G.moves.join()') == n.ev('X.G.moves.join()'); check('the old copy opens the game', o.ev('!!X.S&&!X.C') and same_())
            if oldfirst: n.ev(SAFE); n.wait('!X.playing'); check('the new one plays ahead, the old one goes on undisturbed', n.ev('X.G.q.m.length') == 1 and o.ev('X.live()') and same_()); finish(n)
            t0 = time.time(); stuck = 0
            while time.time() - t0 < 150 and not (o.ev('!!X.S.over') and n.ev('!!X.S.over')):
                m = next((d for d in random.sample([o, n], 2) if d.ev('X.live()')), None)
                if m: m.ev(MOVE); stuck = 0
                else:
                    stuck += 1; time.sleep(.1)
                    if stuck > 150: break
            check(f'a whole game, the old copy goes {"first" if oldfirst else "second"}', o.ev('!!X.S.over') and n.ev('!!X.S.over') and same_() and o.ev('X.P.stateHash(X.S)') == n.ev('X.P.stateHash(X.C)'), (where(n), o.ev('[X.G.moves.length,X.S.cur,X.G.mySeat]'))); o.ctx.close(); n.ctx.close()

if __name__ == '__main__':
    want = sys.argv[1:]
    with sync_playwright() as p:
        b = p.chromium.launch(channel='chrome')
        for n, fn in [(k[2:], v) for k, v in list(globals().items()) if k.startswith('t_') and getattr(v, '__module__', '') == '__main__']:
            if want and n not in want: continue
            print('--', n, flush=True); t0 = time.time()
            try: fn(b)
            except Exception as e: check(n + ' ran to the end', False, repr(e)[:700])
            RELAY.lag = 0; RELAY.come_up() if RELAY.down else None
            for c in list(b.contexts): c.close()
            print(f'     {time.time() - t0:.0f} s', flush=True)
        b.close()
    if ERRS: print('page errors:', *list(dict.fromkeys(ERRS))[:12], sep='\n  ')
    print('all passed' if not FAILS and not ERRS else f'{len(FAILS)} failed: {FAILS}'); sys.exit(bool(FAILS or ERRS))
