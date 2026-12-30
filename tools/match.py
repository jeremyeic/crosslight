#!/usr/bin/env python3
"""Lets computer players play each other and adds up what happened: who wins, how points are made, which buildings and places are too strong or too weak.

    python3 tools/match.py [-n deals] [-l 2,2] [-x options] [--patch file.js] [--sub file.json] [--json out] [--load out] [--from k] [--short]

Every deal is played twice with the seats swapped, so -n 500 is 1,000 games. At most 4 processes. --patch: a file with `function PATCH(){ ... }` that changes
E.HOUSES, E.RULE and so on before the first game (to try new numbers without touching the engine). -l c,2: the left one follows the first idea of src/coach.js. Costs patched in E.HOUSES are seen by AI because it is loaded after it.
"""
import argparse, collections, json, math, os, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JSC = '/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc'


SUBS = []                                                                    # [old, new] pieces of source to try another rule with (--sub file.json), engine and AI alike


def source(f):
    s = open(os.path.join(HERE, f)).read()
    for old, new in SUBS:
        if f == 'src/engine.js' and old not in s and old not in open(os.path.join(HERE, 'src/ai.js')).read(): sys.exit('--sub: this text is in neither file any more: ' + old)
        s = s.replace(old, new)
    return s


COACH = None      # --coach: another copy of src/coach.js, to compare two versions on the same deals


def run(n, lv='2,2', x=0, patch='', start=0, head='', procs=4, ai=None):
    """plays n deals (2n games), returns the list of game records"""
    eng, bot, play = source('src/engine.js'), ai or source('src/ai.js'), source('tests/match.js')
    if 'c' in str(lv): bot = source('src/words.js') + '\n' + bot + '\n' + (open(COACH).read() if COACH else source('src/coach.js')); lv = ','.join("'c'" if z == 'c' else z for z in lv.split(','))       # read once: somebody may be editing them
    size = max(1, math.ceil(n / (procs * 4))); jobs = [(k, min(size, start + n - k)) for k in range(start, start + n, size)]

    def one(job):
        with tempfile.NamedTemporaryFile('w', suffix='.js', delete=False) as f:
            f.write(f'const FROM={job[0]}, GAMES={job[1]}, LV=[{lv}], XO={x};\n{head}\n' + eng + '\n' + (patch and patch + '\nif(typeof EARLY!=="undefined") EARLY();\n') + bot + '\n' + play)
        out = subprocess.run([JSC, f.name], capture_output=True, text=True); os.unlink(f.name)
        if out.returncode or 'Exception' in out.stdout: sys.exit(out.stdout[-1500:] + out.stderr[-500:])
        return [json.loads(l) for l in out.stdout.splitlines() if l.startswith('{')]
    with ThreadPoolExecutor(procs) as ex: return [g for r in ex.map(one, jobs) for g in r]


def pct(a, b): return 100 * a / b if b else float('nan')
def mean(l): l = list(l); return sum(l) / len(l) if l else float('nan')
def sd(l): m = mean(l); return math.sqrt(mean((x - m) ** 2 for x in l)) if l else 0
def half(g, k): return .5 if g['win'] < 0 else float(g['win'] == k)
def se(n): return 50 / math.sqrt(n) if n else 99


def houses(patch=''):
    """the printed table, read from the engine (with a patch, as patched)"""
    with tempfile.NamedTemporaryFile('w', suffix='.js', delete=False) as f: f.write(open(os.path.join(HERE, 'src/engine.js')).read() + '\n' + patch + '\nif(typeof EARLY!=="undefined") EARLY(); print(JSON.stringify([E.HOUSES,E.KEEPERS]));')
    r = json.loads(subprocess.run([JSC, f.name], capture_output=True, text=True).stdout); os.unlink(f.name); return r


def report(gs, lv, short=False, patch=''):
    n = len(gs); H, KP = houses(patch); sides = [(g, k) for g in gs for k in (0, 1)]
    print(f'{n} games, levels {lv}')
    if any('keep' in g for g in gs):
        kp = collections.Counter(); [kp.update(g.get('keep', {})) for g in gs]; ids = collections.defaultdict(lambda: [0] * 4)
        for g in gs:
            for k, l in g.get('ideas', {}).items(): ids[k] = [a + b for a, b in zip(ids[k], l)]
        print(f"  the first idea is level 2's own move in {pct(sum(g['same'] for g in gs), sum(g['all'] for g in gs)):.1f}% of {sum(g['all'] for g in gs)} decisions; ideas in a list (0, 1, 2, 3): {dict(ids)}")
        for ph in ('lamp', 'boat', 'take'):
            tot = sum(v for k, v in kp.items() if k.startswith(ph + ' ')); print(f'  {ph}: {tot} things named as still to come: ' + ', '.join(f'{k[len(ph)+1:]} {v} ({pct(v, tot):.1f}%)' for k, v in sorted(kp.items(), key=lambda z: -z[1]) if k.startswith(ph + ' ')))
    print(f"  left player wins {pct(sum(half(g, 0) for g in gs), n):.1f}% (+-{se(n):.1f}), whoever is first {pct(sum(half(g, g['first']) for g in gs), n):.1f}%, draws {pct(sum(g['win'] < 0 for g in gs), n):.1f}%")
    sc = [g['score'][k]['sum'] for g, k in sides]; mg = [abs(g['score'][0]['sum'] - g['score'][1]['sum']) for g in gs]
    q = sorted(sc); print(f"  points {mean(sc):.1f} (sd {sd(sc):.1f}; a tenth below {q[len(q)//10]}, a tenth above {q[len(q)*9//10]}); 25 to 50: {pct(sum(25 <= s <= 50 for s in sc), len(sc)):.0f}%; left {mean(g['score'][0]['sum'] for g in gs):.1f}, right {mean(g['score'][1]['sum'] for g in gs):.1f}; first {mean(g['score'][g['first']]['sum'] for g in gs):.1f}, second {mean(g['score'][1-g['first']]['sum'] for g in gs):.1f}")
    print(f'  margin {mean(mg):.1f}, under 10: {pct(sum(m < 10 for m in mg), n):.0f}%, up to 3: {pct(sum(m <= 3 for m in mg), n):.0f}%')
    part = lambda f: mean(f(g['score'][k]) for g, k in sides)
    print(f"  made of: points {part(lambda s: s['pts']):.1f}, buildings {part(lambda s: s['houses']):.1f}, streets {part(lambda s: sum(s['streets'])):.1f}, powers {part(lambda s: s['powers']):.1f}, goals {part(lambda s: s['goals']):.1f}, mirrors {part(lambda s: s['mirrors']):.1f}; goods left {part(lambda s: s['left']):.1f}")
    lens = collections.Counter(g['nights'] for g in gs); full = max(E for E in lens); caps = 12 if not gs[0]['x'] & 1 else 8
    fin = sum(any(sum(1 for _ in g['built'][k]) >= (7 if g['x'] & 1 else 12) for k in (0, 1)) for g in gs)
    print(f"  buildings each {part(lambda s: s['n']):.1f}; somebody filled the island in {pct(fin, n):.0f}% of the games; nights " + ' '.join(f'{k}:{pct(v, n):.0f}%' for k, v in sorted(lens.items())))
    st = collections.Counter(); al = collections.Counter()
    for g, k in sides:
        rows = [[], [], []]
        for h, _, r in g['built'][k]: rows[r].append(h[0])
        for r, l in enumerate(rows):
            cap = ([3, 4] if g['x'] & 1 else [3, 4, 5]) + [99]
            if len(l) >= cap[r]: st[(r, 'alike' if len(set(l)) == 1 else 'mixed' if len(set(l)) == len(l) else 'nothing')] += 1
            else: st[(r, 'open')] += 1
    for r in range(3):
        t = sum(v for (a, _), v in st.items() if a == r)
        if t: print(f'  street of {3 + r}: ' + ', '.join(f'{b} {pct(v, t):.0f}%' for (a, b), v in sorted(st.items()) if a == r))
    nn = sum(g['nights'] for g in gs)
    print(f"  crossings a night {sum(sum(g['cross']) for g in gs)/2/nn:.2f}; nights with fewer than 2: {pct(sum(sum(g['few']) for g in gs), 2*nn):.0f}%; boats a game: goods {mean(g['boatG'][k] for g, k in sides):.1f}, buildings {mean(g['boatH'][k] for g, k in sides):.1f}")
    print('  goods and points gained a game: ' + ', '.join(f"{t} {mean(g['gain'][k].get(t, 0) for g, k in sides):.1f}" for t in ('place', 'boat', 'house', 'keeper', 'moon')) + f"; put back {mean(g['drop'][k] for g, k in sides):.2f}; storms: goods {mean(g['stormG'][k] for g, k in sides):.1f}, points {mean(g['stormS'][k] for g, k in sides):.1f}, shelters {mean(g['stormB'][k] for g, k in sides):.2f}")
    if short: return
    # places: how often a lamp goes there (of the nights), how often it opens the night, and whether using it goes with winning
    lamps = collections.Counter(); use = collections.Counter(); lead = collections.Counter()
    for g, k in sides: lamps.update(g['lamps'][k]); use.update(g['use'][k])
    for g in gs: lead.update(g.get('lead', {}))
    print('  places (lamp there in % of nights by either / opens the night / used when lit / more often by the winner):')
    for p in sorted(lamps, key=lambda p: -lamps[p]):
        w = sum(g['lamps'][g['win']].get(p, 0) for g in gs if g['win'] >= 0); l = sum(g['lamps'][1 - g['win']].get(p, 0) for g in gs if g['win'] >= 0)
        print(f'    {p:8s}{pct(lamps[p], nn):5.0f}%{pct(lead[p], nn):6.1f}%{pct(use[p], lamps[p]):6.0f}%   {pct(w, w + l):.1f}%')
    # buildings: offered = nights it lay on the water at dusk; owner's win rate with a correction for how many buildings the owner had
    own = collections.defaultdict(list); offer = collections.Counter(); exp = collections.defaultdict(list); byn = collections.defaultdict(list); pts = collections.defaultdict(list); when = collections.defaultdict(list)
    for g, k in sides: byn[min(12, max(5, len(g['built'][k]) - len(g['built'][1 - k]) + 8))].append(half(g, k))
    for g in gs:
        for h in g['seenH']: offer[h] += 1
    for g, k in sides:
        d = min(12, max(5, len(g['built'][k]) - len(g['built'][1 - k]) + 8))
        for h, ni, _ in g['built'][k]: own[h].append(half(g, k)); exp[h].append(mean(byn[d])); when[h].append(ni); pts[h].append(sum(v for i, v in g['score'][k]['pw'] if i == h))
    if own:
        print(f'  buildings: owner wins, minus what owners of as many buildings win (se about {se(mean(len(v) for v in own.values())):.1f}); built in % of the games in which it lay out; night; points from its power')
        for h in sorted(own, key=lambda h: -(mean(own[h]) - mean(exp[h]))):
            z = H[h]; m = len(own[h]); print(f"    {h} {z['name']:22s} {z['cost']:6s}{z['pts']} {json.dumps(z['pw'], separators=(',', ':')) if z['pw'] else '':24s} {100*(mean(own[h])-mean(exp[h])):+5.1f} +-{se(m):.1f}  owner {100*mean(own[h]):.1f}%  built {pct(m, offer[h]):4.0f}%  night {mean(when[h]):.1f}  {mean(pts[h]):.1f}")
    kk = collections.defaultdict(list); dealt = collections.Counter()
    for g, k in sides:
        if g['keeper'][k] is not None: kk[g['keeper'][k]].append(half(g, k)); dealt.update(g['deal'][k])
    if kk:
        print('  keepers: wins, how often taken when dealt')
        for i in sorted(kk, key=lambda i: -mean(kk[i])): z = [a for a in KP if a['id'] == i][0]; print(f"    {i} {z['name']:6s} {z['job']:14s} {100*mean(kk[i]):.1f}% +-{se(len(kk[i])):.1f}  taken {pct(len(kk[i]), dealt[i]):.0f}%")


if __name__ == '__main__':
    a = argparse.ArgumentParser(); a.add_argument('-n', type=int, default=100); a.add_argument('-l', default='2,2'); a.add_argument('-x', type=int, default=0); a.add_argument('--patch'); a.add_argument('--coach'); a.add_argument('--json'); a.add_argument('--load'); a.add_argument('--from', dest='start', type=int, default=0); a.add_argument('--short', action='store_true'); a.add_argument('--sub'); a = a.parse_args(); COACH = a.coach
    if a.sub: SUBS += json.load(open(a.sub))
    if a.load: gs = [json.loads(l) for l in open(a.load)]
    else: gs = run(a.n, a.l, a.x, open(a.patch).read() if a.patch else '', a.start)
    if a.json: open(a.json, 'w').write('\n'.join(json.dumps(g) for g in gs))
    report(gs, a.l, a.short, open(a.patch).read() if a.patch else '')
