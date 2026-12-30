#!/usr/bin/env python3
"""Renders every sound and every mood into memory and measures them, then works the switches in a live page.
  python3 ../games-ios/tools/slot.py ../games-ios/.venv/bin/python tests/sfx_check.py     everything, about five minutes
  ... sfx_check.py levels     the effects: loudness, clicks, length, key; and the LV each would need
  ... sfx_check.py music      the moods: loudness, bands, holes, changes on the bar, the water, how many sound at once
  ... sfx_check.py mix        the effects against the music (part of the full run too)
  ... sfx_check.py repeat     quick repeats and everything at once
  ... sfx_check.py long       20 minutes: drift, leaks, loudness minute by minute, work for the processor
  ... sfx_check.py live       (or live 1/4 to 4/4) a real page: unlock, switches, hold, pause, phone calls, a broken browser
  ... sfx_check.py repeat 1/3 (levels, music, repeat, wav): a third of the list, short enough to run without a slot; the last part also does what comes after the list, and 4/3 only that
  ... sfx_check.py wav        WAVs and spectrograms into shots/sfx/
The written notes are checked without a browser:  tests/run.sh sfx_score.js "" sfx.js"""
import base64, functools, http.server, json, math, os, re, sys, threading, wave
from playwright.sync_api import sync_playwright
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# loudness wanted, in dB: the loudest 125 ms, weighted for the ear, over 300 Hz, which is about what a phone's speaker plays
WANT = {'tap': -26, 'close': -25, 'open': -24.5, 'undo': -23.5, 'no': -23, 'flip': -23, 'pay': -22, 'ferry': -21.5, 'away': -21.5, 'trade': -21, 'boat': -21, 'moon': -21, 'dock': -20.5, 'glass': -20.5, 'coral': -20.5, 'pearl': -20.5, 'wood': -20, 'point': -20, 'sell': -20, 'mirror': -20, 'shelter': -20, 'lamp': -20,
        'cross': -18.5, 'bell': -18, 'build': -18, 'join': -18.5, 'goal': -17.5, 'turn': -17.5, 'street': -17, 'win': -16, 'draw': -17, 'lose': -18, 'storm': -20, 'dawn': -23, 'rain': -24.5, 'fog': -26.5}
LEN = {'tap': (.02, .35), 'no': (.1, .5), 'open': (.1, .7), 'close': (.1, .7), 'undo': (.1, .8), 'flip': (.1, .6), 'storm': (2.4, 3.3), 'win': (3, 5), 'lose': (3, 5), 'draw': (3, 5), 'fog': (1.8, 3.4), 'dawn': (1.8, 3.5), 'bell': (1.8, 3.6), 'rain': (1.2, 2.2)}      # seconds until it is under -60; anything else .2 to 3
FULL = {'lamp': {'w': 'A'}, 'cross': {'n': 2}, 'point': {'n': 3}, 'pay': {'n': 4}, 'street': {'n': 5}, 'build': {'w': 'B'}, 'sell': {'n': 2}}
UNPITCHED = {'storm': 'wind, rain and thunder', 'rain': 'rain', 'dawn': 'gulls over the notes', 'tap': 'a peg on wood', 'flip': 'paper', 'coral': 'a dry branch', 'away': 'a splash', 'ferry': 'oars', 'boat': 'oars', 'dock': 'wood and rope', 'pearl': 'a shell', 'wood': 'planks', 'glass': 'a glass rim', 'no': 'dull wood', 'pay': 'things put down', 'shelter': 'canvas', 'trade': 'things pushed across'}
MUSIC, TOP, GAP = -38, -28.5, 7                                   # a mood's average and its loudest 125 ms, measured the same way; the average stays this far and more under every effect
MAIN = ['lamp', 'cross', 'build', 'street', 'goal', 'turn', 'join', 'win', 'lose', 'draw', 'bell']
MOODS = ['home', 'dusk', 'night', 'dawn', 'storm', 'over']; NEVER = -.05
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=R)); threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_port}/tests/sfx.html'
# counts contexts, makes chance the same every run, and records on the sound thread everything that reaches a live page's speaker
TAP = """(() => { let q = 12345; Math.random = () => { q = (q + 0x6D2B79F5) | 0; let t = Math.imul(q ^ (q >>> 15), q | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const C = AudioContext; window.MADE = 0; window.FAKE = {tries: 0};      // FAKE: what an iPhone can do to a page. state: what it says it is, ct: its clock stands still, deny: it won't wake, boom: it can't be made
  window.AudioContext = class extends C { constructor(...a){ if (FAKE.boom) throw new Error('no more contexts'); super(...a); window.MADE++; window.CTX = this; FAKE.state = FAKE.ct = undefined; if (FAKE.deny === 1) FAKE.deny = 0; } get state(){ return FAKE.state || super.state; } get currentTime(){ return FAKE.ct === undefined ? super.currentTime : FAKE.ct; } resume(){ FAKE.tries++; if (FAKE.deny) return Promise.reject(new Error('interrupted')); FAKE.state = FAKE.ct = undefined; return super.resume(); } };
  const con = AudioNode.prototype.connect; window.REC = []; window.CTX = null;
  const JS = "registerProcessor('rec', class extends AudioWorkletProcessor { process([i]){ const L = i[0], R = i[1] || L, o = new Float32Array(128); if (L) for (let k = 0; k < 128; k++) o[k] = (L[k] + R[k]) / 2; this.port.postMessage({t: currentTime, a: o}); return true; } })";
  AudioNode.prototype.connect = function(d, ...a){ const c = this.context;
    if (d instanceof AudioDestinationNode && !(c instanceof OfflineAudioContext) && !c.__rec && this instanceof WaveShaperNode){ c.__rec = true;
      c.audioWorklet.addModule(URL.createObjectURL(new Blob([JS], {type: 'text/javascript'}))).then(() => { const n = new AudioWorkletNode(c, 'rec', {numberOfOutputs: 0}); n.port.onmessage = e => { REC.push(e.data); if (REC.length > 16000) REC.shift(); }; con.call(this, n); }); }
    return con.call(this, d, ...a); };
  window.span = (t0, t1) => { let e = 0, n = 0, j = 0, pk = 0, p = null; for (const r of REC) if (r.t >= t0 && r.t < t1) for (const x of r.a){ e += x * x; n++; pk = Math.max(pk, Math.abs(x)); if (p !== null) j = Math.max(j, Math.abs(x - p)); p = x; } return {rms: 20 * Math.log10(Math.max(1e-7, Math.sqrt(e / Math.max(1, n)))), jump: j, peak: pk, n}; };
})();"""
bad = []
def ok(c, what):
    print(('ok    ' if c else 'FAIL  ') + what, flush=True)
    if not c: bad.append(what)
MODE = sys.argv[1] if len(sys.argv) > 1 else 'all'; do = lambda *m: MODE in ('all',) + m
OUT = os.path.join(R, 'shots', 'sfx')
PA, PZ = map(int, next((a for a in sys.argv[2:] if '/' in a), '1/1').split('/')); part = lambda l: l[(PA - 1) * len(l) // PZ:PA * len(l) // PZ]; LASTP = PA >= PZ      # 'repeat 2/3' does the second third of the list; the last part does the rest
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--autoplay-policy=user-gesture-required']); pg = b.new_page(); errs = []
    def watch(pg):
        pg.on('console', lambda m: errs.append(m.text) if m.type in ('error', 'warning') else None); pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('request', lambda r: errs.append('asked for ' + r.url) if not re.search(r'/tests/sfx\.html|/src/sfx\.js|favicon|^blob:', r.url) else None); pg.route('**/favicon.ico', lambda r: r.fulfill(status=204))
    watch(pg); pg.add_init_script(TAP); pg.goto(URL); J = pg.evaluate; names = J('SFX.names')
    say = lambda n, sec, o=None: J('a => measure(...a)', [n, sec, o or {}]); fmt = lambda v: ' '.join(f'{x:.0f}' for x in v)

    def balance(heard, mean, mus):                             # the effects against the music: over it, but not by too much
        low = min((v, k) for k, v in heard.items() if k not in ('tap', 'fog')); a = max(mean.values()); t = max(mus.values()); m = min((heard[k], k) for k in MAIN)
        ok(low[0] - a >= GAP and m[0] - t >= GAP, f"the fullest mood averages {a:.1f} dB, {low[0] - a:.0f} under the quietest effect ({low[1]}); its loudest moment is {t:.1f}, {m[0] - t:.0f} under the quietest main effect ({m[1]})"); ok(3 <= heard['fog'] - a <= 16, f"the foghorn is soft but not lost: {heard['fog'] - a:.0f} over the fullest mood's average, {t - heard['fog']:.0f} from its loudest moment")

    if do('levels'):
        lines = open(os.path.join(R, 'DESIGN.md'), encoding='utf-8').read().splitlines(); line = next(x for x in lines if x.startswith('- `play(name')); asked = [w.strip() for w in re.sub(r'\([^)]*\)', '', line.split('`:', 1)[1]).strip(' .').split(',')]
        ok(sorted(names) == sorted(asked), f'the {len(names)} names are the ones in DESIGN.md {sorted(set(names) ^ set(asked))}'); ml = next(x for x in lines if x.startswith('- `music(mood)')); ok(J('SFX.moods') == re.findall(r"'(\w+)'", ml), 'and the moods'); LV = J('SFX.levels')
        print(f"\n{'':9} {'raw peak':>8} {'peak':>6} {'ear':>6} {'phone':>6} {'want':>6} {'length':>6} {'<150':>5} {'>6k':>5} {'in key':>6} {'most':>4}   level to use"); lv = {}; heard = {}; sings = []
        for n in part(names):
            sec = 6 if n in ('win', 'lose', 'draw') else 4.2; o = dict(FULL.get(n, {}), chord='G6'); raw = [say(n, sec, dict(o, raw=True)) for _ in range(5)]; m = say(n, sec, o); key = J('inkey(0, 2.5)')
            ph = sum(x['phone'] for x in raw) / len(raw); rp = max(x['peak'] for x in raw); heard[n] = ph; lv[n] = LV[n][0] * 10 ** ((WANT[n] - ph) / 20); lo = sum(m['bands'][:2]); hi = m['bands'][-1]; every = raw + [m]
            print(f"{n:9} {rp:8.3f} {m['peak']:6.3f} {m['loud']:6.1f} {ph:6.1f} {WANT[n]:6.1f} {m['len']:6.2f} {lo:5.1f} {hi:5.1f} {key['share'] * 100:5.0f}% {m['most']:4d}   {lv[n]:.3g}  {', '.join(key['bad']) if key['share'] < .85 else ''}")
            a, z = LEN.get(n, (.2, 3)); t = [w for w, c in {'NaN': any(x['nan'] for x in every), 'silent': m['peak'] < .02, 'peak': any(x['peak'] >= .891 for x in every), 'leans on the limiter': rp > .8, 'loudness': abs(ph - WANT[n]) > 1.2, 'uneven': max(x['phone'] for x in raw) - min(x['phone'] for x in raw) > 6, 'length': not a <= m['len'] <= z, 'starts late': m['first'] > .06 and n != 'fog',
                 'first sample': any(x['s0'] > .003 for x in every), 'last sample': any(x['s1'] > .0005 for x in every), 'never ends': m['end'] > -66, 'clicks': sum(x['spikes'] for x in every) > 3, 'offset': any(abs(x['dc']) > .001 for x in every), 'shrill': hi > 14, 'out of key': n not in UNPITCHED and key['share'] < .8}.items() if c]
            if MODE != 'levels' or 'v' in sys.argv: ok(not t, f'{n}: ' + (', '.join(t) or 'clean'))
        print('\nLV ' + json.dumps({k: float(f'{v:.3g}') for k, v in lv.items()}))
        if LASTP:
            soft = ('fog', 'tap', 'rain'); w = [v for k, v in WANT.items() if k not in soft]; ok(max(w) - min(w) <= 9.01, f'apart from {", ".join(soft)} the effects lie within {max(w) - min(w):.0f} dB of each other'); print('      judged by their written notes only, not by their spectrum: ' + ', '.join(f'{k} ({v})' for k, v in UNPITCHED.items()))
            for n, ks in {'cross': (1, 2, 3, 6), 'wood': (1, 2, 3), 'glass': (1, 2, 3), 'coral': (1, 2, 3), 'point': range(1, 9), 'pay': range(1, 7), 'street': (3, 4, 5), 'sell': (1, 3, 6)}.items():
                ms = [say(n, 4, {'n': k}) for k in ks]; ok(max(x['peak'] for x in ms) < .891 and max(x['len'] for x in ms) < 3 and max(x['phone'] for x in ms) - min(x['phone'] for x in ms) < 6, f"{n} with n = {ks[0]} to {ks[-1]}: {', '.join(str(round(x['len'], 2)) for x in ms)} s, {min(x['phone'] for x in ms):.0f} to {max(x['phone'] for x in ms):.0f} dB")
            for n in ('lamp', 'boat', 'build', 'dock', 'ferry', 'shelter'):
                x, y = say(n, 4, {'w': 'A', 'chord': 'G6'}), say(n, 4, {'w': 'B', 'chord': 'G6'}); ok(abs(x['phone'] - y['phone']) < 3.5, f"{n}: A {x['phone']:.1f} and B {y['phone']:.1f} dB")
            off = {i: J('cents', i) for i in J("SFX.banks().filter(x => /^(hrp|bas|cel|mar|bel|gls|pad|red|gtk)@/.test(x))")}; ok(all(abs(v) <= 6 for v in off.values()), 'the instruments are in tune within 6 cents: ' + ' '.join(f'{k} {v}' for k, v in off.items() if abs(v) > 3)); sm = {i: J('seam', i) for i in J("SFX.banks().filter(x => /^(pad|red|air|wat|rai)/.test(x))")}; ok(max(sm.values()) < 1, f'the loops have no seam: the step there is at most {max(sm.values()):.2f} of the largest step inside')

    if do('music') or MODE == 'levels' and PZ == 1:
        print(f"\n{'':9} {'peak':>6} {'LUFS':>6} {'phone':>6} {'top':>6} {'<80':>5} {'<150':>5} {'-300':>5} {'-600':>5} {'-1.2k':>5} {'-2.4k':>5} {'-4k':>5} {'-6k':>5} {'>6k':>5} {'most':>4} {'lost':>4}   level to use"); mus = {}; mean = {}; full = {}
        now = J('SFX.mix.MOOD')
        for m in part(MOODS):
            xs = [say('music:' + m, 52, {'seed': s}) for s in (1, 2, 3)]; x = xs[0]; avg = 10 * math.log10(sum(10 ** (v['avg'] / 10) for v in xs) / 3); mus[m] = max(v['phone'] for v in xs); mean[m] = avg; lo = x['bands'][0] + x['bands'][1]; off = (MUSIC - avg + TOP - mus[m]) / 2; full[m] = x['bands']
            print(f"{m:9} {x['peak']:6.3f} {x['lufs']:6.1f} {avg:6.1f} {mus[m]:6.1f} " + ' '.join(f'{v:5.1f}' for v in x['bands']) + f" {max(v['most'] for v in xs):4d} {sum(v['lost'] for v in xs):4d}   {now[m]['level'] * 10 ** (off / 20):.3g}")
            t = [w for w, c in {'NaN': x['nan'], 'silent': x['peak'] < .008, 'peak': max(v['peak'] for v in xs) >= .6, 'loudness': abs(off) > 1, 'clicks': sum(v['spikes'] for v in xs) > 2, 'offset': abs(x['dc']) > .0005, 'first sample': x['s0'] > .001, 'last sample': x['s1'] > .001, 'muddy': lo > 45, 'shrill': x['bands'][-1] > 4, 'too many at once': max(v['most'] for v in xs) > 28}.items() if c]; ok(not t, f'{m}: 3 times 52 seconds, ' + (', '.join(t) or 'clean'))
        if len(full) == len(MOODS):
            d = lambda a, c: sum(abs(x - y) for x, y in zip(full[a], full[c])) / 2; pairs = {(a, c): d(a, c) for i, a in enumerate(MOODS) for c in MOODS[i + 1:]}; k = min(pairs, key=pairs.get); print(f'      the moods by their spectrum alone: the closest two are {k[0]} and {k[1]}, {pairs[k]:.0f}% of the energy lies elsewhere')
            if MODE == 'all':
                balance(heard, mean, mus)
            same = J("Promise.all([1, 1, 2].map(seed => SFX.render('music:dusk', 12, {seed, dry: 1}))).then(([a, b, c]) => { const d = (x, y) => { let e = 0; for (let i = 0; i < x.a.length; i++) e = Math.max(e, Math.abs(x.a[i] - y.a[i])); return e; }; return [d(a, c)]; })"); ok(same[0] > 1e-3, 'another seed, other music')

        # the water alone, and the holes without it
        w = J("SFX.render('music:dusk', 60, {seed: 1}).then(async x => { const y = await SFX.render('music:dusk', 60, {seed: 1, dry: 1}); LAST = y; const dry = steps(0, 58, .5); LAST = x; const wet = steps(0, 58, .5); return {dry, wet}; })")
        for m in part(MOODS):
            x = say('music:' + m, 150, {'seed': 4, 'dry': 1}); log = x['log']; q = J('steps(0, 148, .25)'); runs = []; i = 0
            while i < len(q):
                if q[i] < -60:
                    k0 = i
                    while i < len(q) and q[i] < -60: i += 1
                    runs.append((k0 * .25, (i - k0) * .25))
                else: i += 1
            at = lambda t: next((e['s'] for e in reversed(log) if e['t'] <= t), '?'); long = [(round(t), l, at(t)) for t, l in runs if l > 1.6]; ok(all(s in 'WU' for _, _, s in long) and all(l < 5.5 for _, l, _ in long), f"{m}: without the water, silent for more than 1.6 s only where it is meant to be, and never over 5.5 s: {long[:5]}")
        if LASTP:
            sea = J("SFX.render('music:dusk', 200, {seed: 1}).then(x => { LAST = x; const L = x.log.filter(e => (e.s === 'W' || e.s === 'U') && (e.b === 3 || e.b === 7)); return L.map(e => steps(e.t + .9, e.t + 2, 1.1)[0]); })"); ok(sea and all(-60 < v < -45 for v in sea), 'the water by itself, in bars where nothing plays: ' + fmt(sea) + ' dB, quiet but there')
            # every change of mood: no gap, no jump, on a bar line, the tune where it was
            bar = J('SFX.bar'); orders = ['dusk', 'night', 'dawn', 'dusk', 'night', 'storm', 'dusk', 'dawn', 'storm', 'dawn', 'over', 'home', 'night', 'over', 'dusk']; script = 'music:home' + ''.join(f'>{m}@{11 + i * 11}' for i, m in enumerate(orders)); x = say(script, 11 * (len(orders) + 1), {'seed': 3}); log = x['log']; ch = [e for e in log if e.get('change')]
            ok([e['mood'] for e in ch] == orders and all(abs((e['t'] - log[0]['t']) / bar - round((e['t'] - log[0]['t']) / bar)) < 1e-6 for e in ch), 'each change falls on a bar line'); ok(all(-.2 < e['t'] - (11 + i * 11) < bar + 1.1 for i, e in enumerate(ch)), 'within a bar of being asked: ' + ' '.join(f"{e['t'] - 11 - i * 11:.1f}" for i, e in enumerate(ch)))
            walk = [(e['s'], e['b'], e['mood']) for e in log]; jumps = [(walk[i], walk[i + 1]) for i in range(len(walk) - 1) if walk[i + 1][1] != (walk[i][1] + 1) % 8]; ok(all(z[1] == 0 and a[1] % 2 == 1 for a, z in jumps) and len(jumps) <= 4, f'the tune never restarts; into and out of the closing mood it leaves at the end of a phrase for the start of a section: {[(a[0] + str(a[1] + 1), z[0] + str(z[1] + 1), z[2]) for a, z in jumps]}')
            w = J("([ts, bar]) => ts.map(t => steps(t - bar / 2, t + 1.75 * bar, bar / 4))", [[e['t'] for e in ch], bar]); at = [log.index(e) for e in ch]; thin = [any(z['s'] in 'WU' for z in log[max(0, i - 1):i + 2]) for i in at];      # the window reaches into the bars on both sides
            ok(all(min(q) > MUSIC - (24 if z else 14) for q, z in zip(w, thin)), 'no gap in any quarter of a bar round a change (more is allowed in the two sections that are nearly only water), in dB: ' + ' '.join(f'{min(q):.0f}' for q in w)); ok(max(max(q) for q in w) < TOP + 3, f'and nothing piles up there: {max(max(q) for q in w):.0f} dB at most'); ok(x['spikes'] <= 2 and x['peak'] < .6 and x['most'] <= 28, f"no click; at most {x['most']} sources at once")
            x = say('music:home>dusk@9>night@9.5>dawn@10>storm@12.2>over@14.4>dusk@16.6', 30, {'seed': 5}); ok(x['spikes'] <= 2 and x['peak'] < .6 and x['most'] <= 28 and x['log'][-1]['mood'] == 'dusk', f"six changes in eight seconds: peak {x['peak']:.2f}, at most {x['most']} sources"); print()

    if MODE == 'mix':
        heard = {}; mean = {}; mus = {}
        for n in names: x = [say(n, 6 if n in ('win', 'lose', 'draw') else 4.2, dict(FULL.get(n, {}), chord='G6', raw=True)) for _ in range(2)]; heard[n] = sum(v['phone'] for v in x) / 2
        for m in MOODS: xs = [say('music:' + m, 52, {'seed': k}) for k in (1, 2)]; mean[m] = 10 * math.log10(sum(10 ** (v['avg'] / 10) for v in xs) / 2); mus[m] = max(v['phone'] for v in xs)
        print('      music, average and loudest: ' + ', '.join(f'{m} {mean[m]:.1f}/{mus[m]:.1f}' for m in MOODS)); balance(heard, mean, mus)

    if do('repeat'):
        worst = 0; rows = []      # at most 6 dB: chance alone moves one sound (pearl) between +3.4 and +5.4, measured with nine different starts; the peak is what could distort
        for n in part(names):
            o = FULL.get(n, {}); one = say(n, 4, dict(o, raw=True, chord='G6')); ten = say('+'.join(f'{n}@{i * .06:.2f}' for i in range(10)), 5, dict(o, raw=True, chord='G6')); fin = say('+'.join(f'{n}@{i * .06:.2f}' for i in range(10)), 5, dict(o, chord='G6')); g = ten['phone'] - one['phone']; rows.append((g, n)); worst = max(worst, ten['most']); ok(g < 6 and fin['peak'] < .88 and ten['spikes'] < 6, f"{n}: ten in 0.6 s are {g:+.1f} dB on one, peak {fin['peak']:.2f}, {ten['most']} sources at once") if g >= 4 or fin['peak'] >= .8 or ten['spikes'] >= 6 or MODE == 'repeat' else None
        ok(max(rows)[0] < 6, f'ten of a kind in 0.6 s: at most {max(rows)[0]:+.1f} dB on one ({max(rows)[1]}); never more than {worst} sources')
        if LASTP:
            x = say('music:storm+' + '+'.join(f'{n}@{4 + i * .05:.2f}' for i, n in enumerate(names)), 14, {'n': 5, 'w': 'A', 'seed': 2}); ok(x['peak'] < .88 and x['most'] <= 28 and x['spikes'] < 8, f"all {len(names)} effects within 1.8 s over the storm: peak {x['peak']:.2f}, at most {x['most']} sources, {x['lost']} notes left out")
            x = say('music:over>storm@4+' + '+'.join(f'{n}@{t}' for t, n in [(4.3, 'build'), (4.5, 'point'), (4.6, 'street'), (4.7, 'cross'), (5, 'goal'), (6, 'win'), (6.2, 'lamp')]), 14, {'n': 5, 'w': 'A', 'seed': 2}); ok(x['peak'] < .88 and x['most'] <= 28 and x['spikes'] < 4, f"a full turn during a change of mood: peak {x['peak']:.2f}, at most {x['most']} sources, {x['lost']} left out")
            # the effects against the harmony that sounds at that moment, all through the piece and its changes of mood
            x = J('''async names => { const pitched = names.filter(n => !['win', 'lose', 'draw', 'tap', 'rain', 'storm'].includes(n)); let what = 'music:home>dusk@14>night@40>dawn@49>storm@80>dusk@92>dawn@120>over@150'; pitched.concat(pitched, pitched, pitched, pitched).forEach((n, i) => { what += `+${n}@${(2 + i * 1.13).toFixed(2)}`; });
              const x = await SFX.render(what, 2 + pitched.length * 5 * 1.13 + 3, {n: 3, w: 'B', seed: 7, trace: 1, rate: 16000, mono: 1}); let n = 0, rub = 0, out = 0; const by = {}; for (const [t, m, fx, i] of x.trace){ if (fx === 'music' || i === 'hbl' || !fx) continue; n++; const e = [...x.log].reverse().find(e => e.t <= t + .01); if (!e) continue; const c = SFX.tunes.CH[e.ch.length > 1 && t - e.t >= SFX.bar / 2 ? e.ch[1] : e.ch[0]]; if (![2, 4, 6, 7, 9, 11, 1, 0].includes(m % 12)) out++; if (c.v.some(v => [1, 11].includes((((m - v) % 12) + 12) % 12)) && !c.v.some(v => v % 12 === m % 12)){ rub++; by[fx] = (by[fx] || 0) + 1; } } return {n, rub, out, by}; }''', names)
            ok(x['out'] == 0 and x['rub'] / x['n'] < .06, f"{x['n']} notes of effects thrown into the music, through seven changes of mood: none outside the key, {x['rub']} a semitone from the chord sounding at that moment ({', '.join(f'{k} {v}' for k, v in x['by'].items())}); those run over a bar line")
            print()

    if do('long'):
        print('twenty minutes of a game: dusk, night and dawn in turn, a storm now and then'); t = 0; s = 'music:home'; mm = []; i = 0
        while t < 1160:
            t += 25; mm.append('dusk'); s += f'>dusk@{t}'; t += 28; s += f'>night@{t}'; t += 7; s += f'>dawn@{t}'; i += 1
            if i % 3 == 0: t += 30; s += f'>storm@{t}'
        x = J("""async ([what, sec]) => { const w = [], t0 = performance.now(); let busy = 0; const x = LAST = await SFX.render(what, sec, {seed: 9, mono: 1, rate: 16000, watch: (t, o) => { w.push([t, o.voices, o.nodes, o.src, o.queue, o.bars, o.next]); }}); const took = performance.now() - t0, a = x.a, per = []; for (let m = 0; m < 20; m++){ let e = 0; const i0 = m * 60 * 16000, i1 = Math.min(a.length, i0 + 60 * 16000); for (let i = i0; i < i1; i++) e += a[i] * a[i]; per.push(10 * Math.log10(e / (i1 - i0))); }
            const L = x.log, bar = SFX.bar; let drift = 0; L.forEach((e, i) => { drift = Math.max(drift, Math.abs(e.t - L[0].t - i * bar)); }); const at = m => { const q = w.filter(z => z[0] >= m * 60 && z[0] < m * 60 + 60); return [1, 2, 3, 4].map(k => Math.max(...q.map(z => z[k]))); };
            return {took, per, drift, bars: L.length, most: x.most, lost: x.lost, left: x.left, by: Array.from({length: 20}, (_, m) => at(m)), sections: new Set(L.map(e => e.k)).size, nan: a.some(v => v !== v)}; }""", [s, 1200])
        ok(x['drift'] < 1e-6 and x['bars'] > 540, f"{x['bars']} bars, {x['sections']} sections; bar n starts at n bars exactly (largest difference {x['drift']:.1e} s)"); ok(max(x['per'][:-1]) - min(x['per'][:-1]) < 5 and not x['nan'], 'loudness by the minute, dB: ' + fmt(x['per'])); v = [q[0] for q in x['by']]; n = [q[1] for q in x['by']]; ok(max(n[10:]) < 1.3 * max(n[:5]) and max(v) < 60, f"nothing piles up: at most {max(v)} voices and {max(n)} nodes at any time, first five minutes {max(n[:5])}, last ten {max(n[10:])}"); ok(x['most'] <= 28, f"at most {x['most']} sources at once, {x['lost']} notes left out to keep to it")
        cost = J("""async () => { const t0 = performance.now(); await SFX.render('music:over', 60, {seed: 1, rate: 48000}); const a = performance.now() - t0; let n = 0; const t1 = performance.now(); for (let i = 0; i < 200; i++) n += SFX.score('over', 8, i).length; return [a / 60, (performance.now() - t1) / 1600]; }"""); print(f"      work: {cost[0]:.1f} ms for each second of the fullest mood ({cost[0] / 10:.1f}% of one core here), {cost[1]:.2f} ms to write a bar; load now {os.getloadavg()[0]:.0f}"); ok(cost[0] < 100, 'the sound itself is cheap')

    if do('wav'):
        os.makedirs(OUT, exist_ok=True)
        def save(name, title, sec, frm=None, to=None, gain=0, pic=True):
            with wave.open(os.path.join(OUT, name + '.wav'), 'wb') as f: f.setnchannels(2); f.setsampwidth(2); f.setframerate(44100); f.writeframes(base64.b64decode(J('a => wav(...a)', [frm, to])))
            if pic: open(os.path.join(OUT, name + '.png'), 'wb').write(base64.b64decode(J('a => picture(...a)', [title, sec, 11000, 900, 300, gain])))
        for n in names: d = 5 if n in ('win', 'lose', 'draw') else 3.4 if n in ('storm', 'fog', 'dawn', 'bell') else 2.2; say(n, d, dict(FULL.get(n, {}), chord='G6')); save('fx-' + n, n, d)
        say('lamp', 2.2, {'w': 'B', 'chord': 'G6'}); save('fx-lamp-B', 'lamp, B', 2.2)
        for m in MOODS: say('music:' + m, 40, {'seed': 1}); save('music-' + m, m, 24, gain=16)
        say('music:home>dusk@18>night@54>dawn@63>dusk@98>night@130>dawn@139>storm@170>dusk@185>over@203', 240, {'seed': 4}); save('music-a-short-game', 'home, dusk, night, dawn, dusk, night, dawn, storm, dusk, over', 240, gain=16)
        print('WAVs and spectrograms are in shots/sfx/')
    if do('live'):
        now = lambda: J('CTX.currentTime')
        def silent(js, what, more='0'):                             # from 90 ms after the switch, nothing at all reaches the speaker
            t = J(f'(() => {{ const t = CTX.currentTime; {js}; return t; }})()'); J(more); pg.wait_for_timeout(1300); s = J(f'span({t} + .09, {t} + 9)'); ok(s['rms'] < -100, f"{what}: {s['rms']:.0f} dB in {s['n']} samples"); return J('SFX.stats()')
        seg = lambda k: PZ == 1 or PA == k      # 'live 1/4' to 'live 4/4': about a minute each, and each sets up its own page
        def fresh(mood='dawn'):                                 # a new page with the music going, for a part that is run by itself
            if PZ > 1: pg.goto(URL); J(f"SFX.music('{mood}')"); pg.mouse.click(700, 5); pg.wait_for_timeout(3000)
        if seg(1):
            q = b.new_page(); watch(q); q.goto(URL); cd = q.context.new_cdp_session(q); cd.send('Emulation.setCPUThrottlingRate', {'rate': 4})      # the first tap of a visit on a processor four times slower: at once, and after the title has been up for a while
            slow = q.evaluate("() => { const o = []; for (const id of SFX.banks()){ const t = performance.now(); SFX.bank(id); o.push([Math.round(performance.now() - t), id]); } return o.sort((a, b) => b[0] - a[0]).slice(0, 4); }"); print(f'      the slowest instruments to work out, ms, slowed four times (load {os.getloadavg()[0]:.0f}): {slow}'); q.close(); cold = []
            for wait in (0, 14000):
                q = b.new_page(); q.add_init_script(TAP); watch(q); q.goto(URL); cd = q.context.new_cdp_session(q); cd.send('Emulation.setCPUThrottlingRate', {'rate': 4}); q.wait_for_timeout(wait)
                q.evaluate("() => { SFX.music('home'); window.T = []; const go = () => { for (const f of [() => new OfflineAudioContext(1, 1, 44100), () => SFX.unlock(), () => SFX.play('tap'), () => SFX.play('build', {w: 'A'}), () => SFX.play('win')]){ const t = performance.now(); f(); T.push(Math.round(performance.now() - t)); } }; document.addEventListener('pointerdown', go, {once: true}); }")
                q.mouse.click(700, 5); q.wait_for_timeout(2500); cold.append((q.evaluate('T'), q.evaluate('SFX.stats()'))); q.close()
            ok(cold[1][1]['late'] == 0 and cold[1][1]['playing'] == 'home', f"every instrument is ready before the first tap: in ms, slowed four times, starting {cold[1][0][1]}, tap {cold[1][0][2]}, build {cold[1][0][3]}, win {cold[1][0][4]} (a tap in the very first moment finds {cold[0][1]['late']} still to make: {cold[0][0][1:]})")
        if seg(2):
            pg.goto(URL); ok(J("(() => { for (const n of SFX.names) SFX.play(n); SFX.music('dawn'); SFX.music(null); SFX.hold(true); SFX.hold(false); SFX.pause(true); SFX.pause(false); return SFX.stats().state + MADE; })()") == 'none0', 'before the first touch: no context, no errors')
            J("SFX.music('home')"); pg.mouse.click(700, 5); pg.wait_for_timeout(2500); st = J('SFX.stats()'); ok(st['state'] == 'running' and J('MADE') == 1 and st['playing'] == 'home', 'the first tap starts one context and the music that was asked for'); ok(J('span(CTX.currentTime - 1.5, CTX.currentTime).rms') > -60, 'and it is heard')
            mx = J("(async () => { let m = 0, k = 0, slow = 0; for (let i = 0; i < 200; i++){ const t = performance.now(); SFX.play(SFX.names[i % SFX.names.length], {n: i % 11, w: 'AB'[i % 2]}); slow = Math.max(slow, performance.now() - t); m = Math.max(m, SFX.stats().fx); k = Math.max(k, SFX.stats().nodes); if (i % 5 === 4) await sleep(16); } return [m, k, slow, SFX.stats().most]; })()"); pg.wait_for_timeout(300); pk = J('span(CTX.currentTime - 1.1, CTX.currentTime)'); ok(mx[0] <= 9 and pk['peak'] < .891 and mx[3] <= 28, f"200 effects in {200 // 5 * 16} ms: at most {mx[0]} effects, {mx[3]} sources and {mx[1]} nodes, peak {pk['peak']:.2f}, slowest call {mx[2]:.1f} ms")
            J("for (let i = 0; i < 200; i++) SFX.play(SFX.names[i % SFX.names.length])"); ok(J('SFX.stats().fx') <= 9, '200 more in one go'); pg.wait_for_timeout(7000); ok(J('SFX.stats().fx') == 0, 'and all of them are taken apart again'); J("SFX.music('dawn')"); pg.wait_for_timeout(9000); st = J('SFX.stats()'); ok(st['nodes'] < 220 and st['playing'] == 'dawn', f"dawn in full swing: {st['sources']} sources, {st['nodes']} nodes")
            st = silent('SFX.musicOn(false)', 'music off'); ok(st['sources'] + st['nodes'] == 0 and not st['timer'], f"nothing left over, no timer running ({st['nodes']} nodes)"); at = st['at']; J("SFX.play('build', {w: 'A'})"); pg.wait_for_timeout(500); ok(J('span(CTX.currentTime - .5, CTX.currentTime).rms') > -50, 'the effects still play'); pg.wait_for_timeout(2600)
            J('SFX.musicOn(true)'); pg.wait_for_timeout(900); st = J('SFX.stats()'); ok(st['playing'] == 'dawn' and st['at'][0] == at[0], f"music on again: it goes on in the same section ({at}, {st['at']})")
            J("SFX.play('win')"); pg.wait_for_timeout(300); t = now(); J('SFX.on(false)'); pg.wait_for_timeout(800); st = J('SFX.stats()'); ok(st['fx'] == 0 and st['playing'] == 'dawn' and J(f'span({t} + .1, {t} + .7).rms') < -33, 'effects off: a win stops at once, the music stays'); J('SFX.play("build")'); ok(J('SFX.stats().fx') == 0, 'and none start'); J('SFX.on(true)')
        if seg(3):
            fresh()
            for a, z, w in (('SFX.hold(true)', 'SFX.hold(false)', 'hold'), ('SFX.pause(true)', 'SFX.pause(false)', 'pause')):
                pg.wait_for_timeout(700); J("SFX.play('win')"); st = silent(a, w, 'SFX.play("turn"); SFX.unlock(); SFX.music("night"); 0'); ok(st['fx'] + st['nodes'] == 0 and st['state'] == 'suspended' and not st['timer'], f'{w}: suspended, nothing left over, no timer'); pg.mouse.click(700, 5); pg.wait_for_timeout(200); ok(J('SFX.stats().state') == 'suspended' and J('MADE') == 1, 'a tap meanwhile does nothing')
                J(z); pg.wait_for_timeout(2600); st = J('SFX.stats()'); ok(st['state'] == 'running' and st['playing'] == 'night' and J('span(CTX.currentTime - 1.2, CTX.currentTime).rms') > -62, f'after {w} the music comes back, in the mood asked for meanwhile'); J("SFX.music('dawn')")
            J("(() => { let h = true; Object.defineProperty(document, 'hidden', {get: () => h, configurable: true}); document.dispatchEvent(new Event('visibilitychange')); window.show = () => { h = false; document.dispatchEvent(new Event('visibilitychange')); }; })()"); pg.wait_for_timeout(300); ok(J('SFX.stats().state') == 'suspended', 'a hidden page is silent by itself'); J('show()'); pg.wait_for_timeout(900); ok(J('SFX.stats().state') == 'running', 'and comes back')
            J('for (let i = 0; i < 7; i++) SFX.hold(i % 2 === 0)'); pg.wait_for_timeout(600); ok(J('SFX.stats().state') == 'suspended', 'hold flicked on and off ends held'); J('SFX.hold(false)'); pg.wait_for_timeout(900); J("SFX.on(false); SFX.musicOn(false)"); pg.wait_for_timeout(500); ok(J('SFX.stats().state') == 'suspended', 'both switches off: suspended'); J("SFX.on(true); SFX.musicOn(true)"); pg.wait_for_timeout(3500)
            for m in ('dusk', 'night', 'storm', 'over', 'home'):
                t = now(); J(f"SFX.music('{m}')"); pg.wait_for_timeout(7600); w = [J(f'span({t} + {i * 1.44}, {t} + {i * 1.44 + 1.44})') for i in range(5)]; ok(min(x['rms'] for x in w) > -60 and max(x['jump'] for x in w) < .06 and J('SFX.stats().playing') == m, f"live, to {m}: {' '.join(str(round(x['rms'])) for x in w)} dB, largest step {max(x['jump'] for x in w):.3f}")
        if seg(4):
            fresh()
            J("SFX.music('dusk'); SFX.music('night'); SFX.music('dusk'); SFX.music('over')"); pg.wait_for_timeout(4200); ok(J('SFX.stats().playing') == 'over', 'changed its mind three times: the last one counts'); J("SFX.music(null)"); pg.wait_for_timeout(2600); st = J('SFX.stats()'); ok(st['nodes'] == 0 and not st['timer'], f"music(null) fades out and frees everything ({st['nodes']} nodes)")
            J("for (const x of [undefined, null, 'nope', '__proto__', 'constructor', 'toString', 7, {}, []]){ SFX.play(x); SFX.music(x); } SFX.music(null); for (const n of [NaN, -3, 0, 1e9, 'x', null, {}]) for (const k of SFX.names) SFX.play(k, {n, w: n}); SFX.play('tap', null); SFX.play('tap', 5); SFX.hold(); SFX.pause(); SFX.on(true); SFX.musicOn(true); SFX.init(); SFX.unlock()")
            r = J("Promise.all([SFX.render('nope', 1), SFX.render(null, 'x'), SFX.render('music:zz', 1)]).then(a => a.map(x => x.peak))"); ok(r == [0, 0, 0], 'odd arguments are shrugged off')
            # what an iPhone can do to it
            J("SFX.music('dusk')"); pg.wait_for_timeout(1500); J("FAKE.tries = 0; FAKE.deny = 2; FAKE.state = 'interrupted'; CTX.onstatechange()"); pg.wait_for_timeout(3400); n1 = J('FAKE.tries'); J('FAKE.deny = 0'); pg.wait_for_timeout(2200); st = J('SFX.stats()'); ok(2 <= n1 <= 5 and st['state'] == 'running' and st['playing'] == 'dusk', f'a phone call: it asks to be woken now and then ({n1} times in 3.4 s) and plays on when it is allowed to, without a touch')
            J("FAKE.tries = 0; FAKE.ct = CTX.currentTime"); pg.mouse.click(700, 5); pg.wait_for_timeout(900); pg.mouse.click(700, 5); pg.wait_for_timeout(1500); t = now(); pg.wait_for_timeout(300); ok(J('MADE') == 1 and now() > t, 'it says it is running but its clock stands still: a touch or two starts it again')
            J("FAKE.deny = 1; FAKE.state = 'suspended'; FAKE.ct = CTX.currentTime"); at = J('SFX.stats().at')
            for _ in range(5): pg.mouse.click(700, 5); pg.wait_for_timeout(800)
            pg.wait_for_timeout(1200); st = J('SFX.stats()'); ok(J('MADE') == 2 and st['state'] == 'running' and st['playing'] == 'dusk' and st['at'][0] == at[0], f"a context that never wakes is replaced after a few touches, and the tune goes on where it was ({at}, {st['at']})"); ok(J("(() => { SFX.play('build'); return SFX.stats().fx; })()") == 1, 'and the effects play in the new one')
            J("CTX.close()"); pg.wait_for_timeout(400); pg.mouse.click(700, 5); pg.wait_for_timeout(1500); ok(J('MADE') == 3 and J('SFX.stats().state') == 'running', 'a context that was closed is replaced at the next touch'); heap = J("(performance.memory || {}).usedJSHeapSize"); pg.close()
            for what, js in (('no Web Audio', 'delete window.AudioContext; delete window.webkitAudioContext; delete window.OfflineAudioContext; delete window.StereoPannerNode;'), ('a context that can not be made', TAP + 'FAKE.boom = 1;'), ('no stereo', 'delete BaseAudioContext.prototype.createStereoPanner;')):
                q = b.new_page(); q.on('pageerror', lambda e: errs.append(str(e))); q.add_init_script(js); q.goto(URL); q.mouse.click(700, 5); q.click('#fx-build'); q.click('#mu-dusk'); q.wait_for_timeout(600); st = q.evaluate('SFX.stats()'); q.click('#sw-hold'); q.click('#sw-hold'); q.click('#sw-pause'); q.click('#sw-pause'); ok(st['state'] == ('running' if what == 'no stereo' else 'none'), f'{what}: no errors, {st["state"]}'); ok(q.evaluate("SFX.render('build', 1).then(a => a.a.length)") == 44100, '   and render gives silence or sound, never an error'); q.close()
            src = open(os.path.join(R, 'src/sfx.js'), encoding='utf-8').read(); ok('</scr' + 'ipt' not in src and 'fetch(' not in src and 'import ' not in src and len(re.findall(r'^(?:const|let|var|function|class) ', src, re.M)) == 1, f'plain script, one global, no network; {len(src) // 1024} KB')
    ok(not errs, 'no console errors ' + str(errs[:4])); b.close()
print('SFX CHECK: ' + ('all passed' if not bad else f'{len(bad)} FAILED: ' + ' | '.join(bad)[:900])); sys.exit(1 if bad else 0)
