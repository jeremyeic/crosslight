#!/usr/bin/env python3
"""Every test, one after the other; ends with a list of what passed and what didn't, and exits 1 if anything failed.
all.py            everything (about an hour on a free Mac; run it through ../games-ios/tools/slot.py)
all.py rules      only what needs no browser        all.py pages   only what does        all.py <part of a name> ...   only those"""
import os, subprocess, sys, time
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PY = sys.executable
js = lambda f, head='', *src: ['tests/run.sh', f, head, *src]
RULES = [
    ('cross', js('cross_test.js')), ('fuzz', js('fuzz.js', 'const GAMES=600;')), ('proto', js('proto_test.js', 'const GAMES=150;', 'proto.js')),
    ('audit', js('audit.js', 'const GAMES=400;')), ('audit-cases', js('audit_cases.js', '', 'proto.js')),
    ('lessons-rules', js('lessons_test.js', '', 'words.js', 'proto.js', 'lessons.js')), ('words', js('words_test.js', '', 'words.js', 'deep.js', 'guide.js')), ('words-all', js('words_look.js', '', 'words.js')),
    ('ai', js('ai_test.js', 'const GAMES=60;', 'ai.js')), ('music-score', js('sfx_score.js', '', 'sfx.js')),
    ('report-block', [PY, '../games-ios/tools/report_copy.py', '--check', 'src/crosslight.src.html'])]
if os.path.exists(R + '/tests/coach_test.js'): RULES.insert(9, ('coach', js('coach_test.js', '', 'words.js', 'ai.js', 'coach.js')))
PAGES = [(f'{f}{"-" + "-".join(a) if a else ""}', [PY, f'tests/{f}.py', *a]) for f, *a in (
    ['e2e'], ['edges'], ['keys'], ['quick'], ['appside'], ['monkey', '60', '1', 'flat'], ['monkey', '60', '2', 'bay'], ['screens'], ['ending'], ['grow'], ['pages'],
    ['taps', 'phone-flat'], ['taps', 'small-flat-all'], ['taps', 'land'], ['taps', 'duo'], ['taps', 'ipad-all'], ['taps', 'phone-wk'], ['sfx_check'], ['world_shots'], ['models_shots'])]
def main():
    want = sys.argv[1:]; T = [(k, n, c) for k, l in (('rules', RULES), ('pages', PAGES)) for n, c in l]
    if want: T = [t for t in T if any(w == t[0] or w == t[1] or (w not in ('rules', 'pages') and w in t[1]) for w in want)]
    if not T: sys.exit('no such test')
    out = os.path.join(R, 'shots', 'all'); os.makedirs(out, exist_ok=True); bad = []
    for _, n, c in T:
        t = time.time(); log = os.path.join(out, n + '.txt')
        with open(log, 'w') as f: r = subprocess.run(c, cwd=R, stdout=f, stderr=subprocess.STDOUT).returncode
        text = open(log).read(); wrong = r != 0 or 'FAIL' in text or 'DIFFERS' in text
        print(('FAIL ' if wrong else 'ok   ') + f'{n}, {time.time() - t:.0f} s', flush=True)
        if wrong: bad.append(n); print('     ' + '\n     '.join(text.strip().splitlines()[-6:]), flush=True)
    print(f'ALL {len(T)} PASSED' if not bad else f'{len(bad)} OF {len(T)} FAILED: ' + ', '.join(bad)); sys.exit(1 if bad else 0)
main()
