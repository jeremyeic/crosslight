// ===== SFX: every sound effect and all the music of Crosslight, made in code with Web Audio (no audio files) =====
// SFX.init()                    once at the start: listens for taps (the first one starts the sound) and for the page being hidden
// SFX.unlock()                  from any touch, as often as you like. iPhones count a finger going up or a click, not one going down
// SFX.play(name, {n, w})        fire and forget. n = how many (points, goods, crossings), w = 'A' or 'B', whose lamp it is
// SFX.music('home'|'dusk'|'night'|'dawn'|'storm'|'over'|null)   changes over at the next bar line, never restarts
// SFX.on(bool)  SFX.musicOn(bool)   the two switches. Off is silent at once
// SFX.hold(bool)                silent at once and lets go of the sound hardware (the microphone is in use)
// SFX.pause(bool)               the page is hidden: silent, nothing is scheduled. The tune goes on from where it was
// SFX.names, SFX.moods, SFX.stats()
// for tests: SFX.render(what, seconds, {n, w, seed, raw, dry, rate, mono, watch, trace, chord}) -> Promise<{L, R, a, peak, log, most}>
//              what: 'lamp', 'point@0+point@.05', 'music:home>dusk@12>dawn@24', 'build@3+music:dusk'. dry: without the water. raw: without the limiter
//            SFX.score(mood, bars, seed), SFX.notes(name, chord, o), SFX.bank(id), SFX.levels, SFX.tunes
// Nothing here throws, and nothing touches the sound hardware before the first unlock.
//
// How it is made: small instruments are worked out once, sample by sample, in BANK (a plucked string, a soft mallet, a reed, a glass …), so a
// note costs two or three nodes. An effect is a short recipe in FX; its loudness is levelled in LV (tests/sfx_check.py measures it).
// The music is one piece, written out below in TUNES and CHORDS. A mood is a way of playing it, so all moods share one bar counter.
const SFX = (() => {
  'use strict';
  const W = typeof window !== 'undefined' ? window : {}, DOC = typeof document !== 'undefined' ? document : null;
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);          // MIDI note to Hz. Everything pitched belongs to D major (with a C natural here and there)
  const rnd = (a, b) => a + Math.random() * (b - a), any = a => a[Math.floor(Math.random() * a.length)];
  const num = (v, d, lo, hi) => { v = v == null ? NaN : +v; return v === v ? Math.min(hi, Math.max(lo, v)) : d; };
  const own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
  const ms = () => W.performance ? performance.now() : Date.now();
  const quiet = p => { try { if (p && p.catch) p.catch(() => {}); } catch (_) {} };
  const seeded = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  function hash(...a){                                       // the same words always give the same number, 0 to 1
    let h = 2166136261; for (const c of a.join('|')) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13; h = Math.imul(h, 3266489917); return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  // ---------- the bank: instruments worked out sample by sample, each when it is first needed ----------
  const SR = 24000, TAU = Math.PI * 2;
  const blank = s => new Float32Array(Math.floor(s * SR));
  function done(a, lv, at, rel){                             // no offset, soft ends, and the loudest 40 ms brought to lv
    let m = 0; for (const x of a) m += x; m /= a.length; const n = a.length, A = Math.max(1, (at || .0008) * SR), R = (rel || .03) * SR, w = Math.floor(.04 * SR); let e = 0, top = 1e-9;
    for (let i = 0; i < n; i++){ a[i] = (a[i] - m) * Math.min(1, i / A, (n - 1 - i) / R); e += a[i] * a[i]; if (i >= w) e -= a[i - w] * a[i - w]; if (e > top) top = e; }
    const k = (lv || .25) / Math.sqrt(top / Math.min(n, w)); for (let i = 0; i < n; i++) a[i] *= k; return a;
  }
  function ring(a, f, g, t60, i0){                           // adds one way of ringing of something that was struck
    if (f > SR * .45) return a; const w = TAU * f / SR, r = Math.pow(10, -3 / (t60 * SR)), c = 2 * r * Math.cos(w), rr = r * r; let y1 = g * Math.sin(w), y2 = 0;
    for (let i = i0 || 0; i < a.length; i++){ a[i] += y1; const y = c * y1 - rr * y2; y2 = y1; y1 = y; } return a;
  }
  function body(a, f, bw, g){                                // adds what a box tuned to f answers
    const r = Math.exp(-Math.PI * bw / SR), w = TAU * f / SR, c = 2 * r * Math.cos(w), k = g * (1 - r) * Math.sqrt(1 - 2 * r * Math.cos(2 * w) + r * r); let y1 = 0, y2 = 0;
    const o = new Float32Array(a.length); for (let i = 0; i < a.length; i++){ const y = k * a[i] + c * y1 - r * r * y2; y2 = y1; y1 = y; o[i] = y; } for (let i = 0; i < a.length; i++) a[i] += o[i]; return a;
  }
  const lowp = (a, f) => { const k = 1 - Math.exp(-TAU * f / SR); let y = 0; for (let i = 0; i < a.length; i++) a[i] = y += k * (a[i] - y); return a; };
  const highp = (a, f) => { const k = 1 - Math.exp(-TAU * f / SR); let y = 0; for (let i = 0; i < a.length; i++){ y += k * (a[i] - y); a[i] -= y; } return a; };
  function puff(a, t, d, g, r, rise){ const i0 = Math.floor(t * SR), n = Math.floor(d * SR), u = Math.max(1, (rise == null ? .15 : rise) * n); for (let i = 0; i < n && i0 + i < a.length; i++) a[i0 + i] += (r() * 2 - 1) * g * Math.min(1, i / u) * Math.pow(1 - i / n, 2); }
  const mix = (a, b, g) => { for (let i = 0; i < a.length && i < b.length; i++) a[i] += b[i] * g; return a; };
  const knock = (T, modes, click, seed) => { const a = blank(T), r = seeded(seed); for (const [f, g, t] of modes) ring(a, f, g, t); if (click) puff(a, 0, click[0], click[1], r, .1); return a; };
  function string(m, T, o){                                  // a plucked string: a bent line running round and round, a little duller each time
    const f = hz(m), P = SR / f, S = o.damp, L = Math.floor(P - S - .2), d = P - S - L, C = (1 - d) / (1 + d), g = Math.pow(10, -3 / (f * o.t60)), a = blank(T), z = new Float32Array(L), r = seeded(m * 11 + 5), b = o.at;
    let q = 0; for (let i = 0; i < L; i++){ const x = (i + .5) / L; q += .4 * (r() * 2 - 1 - q); z[i] = (1 - o.edge) * ((x < b ? x / b : (1 - x) / (1 - b)) - .5) + o.edge * (x < b ? .5 : -.5 * b / (1 - b)) + .12 * q; }
    let p = 0, x1 = 0, ax = 0, ay = 0; for (let i = 0; i < a.length; i++){ const x = z[p]; a[i] = x; const y = g * ((1 - S) * x + S * x1); x1 = x; const v = C * y + ax - C * ay; ax = y; ay = v; z[p] = v; p = p + 1 === L ? 0 : p + 1; }
    return a;
  }
  let SIN = null;
  function fft(re, im){                                      // in place, a power of two long
    const n = re.length; if (!SIN || SIN.length !== n / 2){ SIN = new Float64Array(n / 2 * 1); for (let i = 0; i < n / 2; i++) SIN[i] = Math.sin(TAU * i / n); } const q = n / 4, cos = i => i < q ? SIN[i + q] : -SIN[i - q];
    for (let i = 1, j = 0; i < n; i++){ let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j){ let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (let len = 2; len <= n; len <<= 1){ const h = len >> 1, s = n / len; for (let k = 0, w = 0; k < h; k++, w += s){ const c = cos(w), d = SIN[w]; for (let i = k; i < n; i += len){ const o = i + h, xr = re[o] * c - im[o] * d, xi = re[o] * d + im[o] * c; re[o] = re[i] - xr; im[o] = im[i] - xi; re[i] += xr; im[i] += xi; } } }
  }
  const LOOP = 65536;                                        // 2.7 seconds
  function cloud(fill, seed, lv, shape){                     // a loop without a seam, left and right: energy is put straight on the frequencies that fit the loop, each with a phase of its own
    const L = new Float32Array(LOOP), R = new Float32Array(LOOP), r = seeded(seed), put = (k, a) => { if (k < 1 || k >= LOOP / 2) return; const p = r() * TAU, q = r() * TAU, cp = Math.cos(p) * a, sp = Math.sin(p) * a, cq = Math.cos(q) * a, sq = Math.sin(q) * a, z = LOOP - k; L[k] += cp - sq; R[k] += sp + cq; L[z] += cp + sq; R[z] += cq - sp; };
    fill(put, SR / LOOP, r); fft(L, R); if (shape) for (let i = 0; i < LOOP; i++){ const [x, y] = shape(i / LOOP); L[i] *= x; R[i] *= y; }
    let e = 0; for (let i = 0; i < LOOP; i++) e += L[i] * L[i] + R[i] * R[i]; const k = lv / Math.sqrt(e / LOOP / 2); for (let i = 0; i < LOOP; i++){ L[i] *= k; R[i] *= k; } return [L, R];
  }
  const partials = (list, seed) => cloud((put, bin) => { for (const [f, g, bw] of list){ if (f > 8000) continue; const c = f / bin, w = Math.max(.55, bw / bin), n = Math.ceil(w * 3), c0 = Math.round(c); for (let k = c0 - n; k <= c0 + n; k++) put(k, g / Math.sqrt(w) * Math.exp(-.5 * ((k - c) / w) ** 2)); } }, seed, .16);      // each partial a small cloud, so it breathes like several players
  const noise = (band, seed, shape) => cloud((put, bin) => { for (let k = 1; k * bin < 9000; k++) put(k, band(k * bin)); }, seed, .16, shape);
  // a line through points [time, value, time, value …], eased
  const along = (p, t) => { let i = 0; while (i + 2 < p.length && p[i + 2] <= t) i += 2; if (i + 2 >= p.length || t <= p[0]) return p[i + 1]; let x = (t - p[i]) / (p[i + 2] - p[i]); x = x * x * (3 - 2 * x); return p[i + 1] + (p[i + 3] - p[i + 1]) * x; };
  const SINE = new Float32Array(4097); for (let i = 0; i < 4097; i++) SINE[i] = Math.sin(TAU * i / 4096);
  function gull(T, cries, s){                                // each cry [start, length, pitch up, pitch down, loudness]: a hard, open "kyow", strongest three and four times above its own pitch
    const a = blank(T), r = seeded(s), H = 9, B = 32;
    for (const [t0, d, up, dn, g] of cries){ const i0 = Math.floor(t0 * SR), n = Math.floor(d * SR); let ph = 0, w = 0; const h0 = new Float32Array(H + 1), h1 = new Float32Array(H + 1); let f0 = up * .72;
      for (let i = 0; i < n; i += B){ const x = (i + B) / n, f1 = x < .22 ? up * (.72 + .28 * Math.sin(x / .22 * Math.PI / 2)) : up + (dn - up) * Math.pow((x - .22) / .78, 1.3); w += (r() - .5) * .6 - w * .2; const A = g * Math.pow(Math.sin(Math.PI * Math.min(1, Math.pow(x, .6))), .8) * (1 + .1 * w);
        for (let h = 1; h <= H; h++){ const f = h * f1, m1 = (f - 2300 - 700 * Math.sin(Math.PI * x)) / 750, m2 = (f - 1150) / 420; h1[h] = f > 8500 ? 0 : A * (1 / (1 + m1 * m1) + .45 / (1 + m2 * m2)) * Math.pow(h, -.35); }
        for (let q = 0; q < B && i0 + i + q < a.length; q++){ const u = q / B; ph += (f0 + (f1 - f0) * u) / SR; if (ph >= 1) ph -= 1; let y = 0; for (let h = 1; h <= H; h++) y += (h0[h] + (h1[h] - h0[h]) * u) * SINE[(ph * h % 1) * 4096 | 0]; a[i0 + i + q] += y; } h0.set(h1); f0 = f1; } }
    return done(lowp(a, 3200), .2, .004, .03);
  }
  const every4 = (a, z, s) => { const o = []; for (let m = a; m <= z; m += s) o.push(m); return o; };
  const BANK = {                                             // z: one for every few notes, moved up or down from there. loop: goes round for as long as it is held
    hrp: {z: every4(47, 92, 3), make(m){ const a = string(m, Math.max(1.1, 2.3 - (m - 47) * .022), {damp: .2, at: .24, edge: .4, t60: Math.max(1, 3.1 - (m - 47) * .045)}), r = seeded(m); const b = blank(.03); puff(b, 0, .02, .1, r, .2); mix(a, lowp(b, 1800), 1); lowp(a, 7000); body(a, 210, 50, .25); body(a, 392, 90, .35); body(a, 1150, 300, .3); return done(a, .25, .0016, .14); }},      // a small harp, plucked with the flesh of the finger
    bas: {z: [38, 41, 44, 47, 50, 53], make(m){ const a = string(m, 1.7, {damp: .4, at: .17, edge: .5, t60: 2}), r = seeded(m); puff(a, 0, .02, .12, r, .2); let k = 0; for (const x of a) k = Math.max(k, Math.abs(x)); for (let i = 0; i < a.length; i++) a[i] = Math.tanh(2.6 * a[i] / k); body(a, 290, 90, .7); body(a, 470, 150, .5); return done(highp(highp(lowp(a, 2200), 105), 105), .25, .004, .2); }},      // the partials between 250 and 700 Hz are what a phone can play
    cel: {z: every4(57, 97, 4), make(m){ const f = hz(m), k = (m - 57) * .02, a = blank(Math.max(1, 1.9 - k)), r = seeded(m); ring(a, f, 1, 2 - k); ring(a, f * 1.0021, .3, 1.7 - k); ring(a, f * 3.99, .26, .5); ring(a, f * 9.8, .05, .08); const b = blank(.04); puff(b, 0, .018, .5, r, .25); mix(a, lowp(b, 900), 1); return done(a, .25, .0035, .12); }},      // metal bars, soft mallets
    mar: {z: every4(55, 79, 4), make(m){ const f = hz(m), a = blank(.6), r = seeded(m); ring(a, f, 1, .5); ring(a, f * 3.95, .3, .12); ring(a, f * 9.2, .07, .035); const b = blank(.03); puff(b, 0, .012, .9, r, .15); mix(a, lowp(b, 1200), 1); return done(a, .25, .0015, .06); }},      // a wooden bar
    bel: {z: every4(74, 99, 5), make(m){ const f = hz(m), a = blank(1.5); ring(a, f, 1, 1.4); ring(a, f * 1.0026, .35, 1.2); ring(a, f * 3.01, .16, .4); ring(a, f * 5.42, .05, .1); return done(a, .25, .0016, .15); }},      // a small bell. Its second voice is an octave and a fifth up, so it never sours a chord
    gls: {z: every4(66, 96, 5), make(m){ const f = hz(m), a = blank(2.5); let p = 0, q = 0, s = 0; for (let i = 0; i < a.length; i++){ const t = i / SR; p += TAU * f / SR; q += TAU * f * 1.0017 / SR; s += TAU * f * 2.003 / SR; const e = Math.min(1, t / .34), u = e * e * (3 - 2 * e) * Math.exp(-Math.max(0, t - .5) * 1.5); a[i] = u * (Math.sin(p) + .55 * Math.sin(q) + (.16 + .06 * Math.sin(TAU * 4.6 * t)) * Math.sin(s) + .05 * Math.sin(p * 3)); } return done(a, .2, .02, .3); }},      // a wet finger round the rim of a glass
    pad: {loop: 1, z: every4(52, 72, 5), make: m => { const f = hz(m); return partials([1, .62, .4, .27, .17, .11, .07, .045].map((g, i) => [f * (i + 1), g, f * (i + 1) * .0028]), m); }},      // a dozen soft reeds far off
    red: {loop: 1, z: every4(53, 83, 6), make: m => { const f = hz(m), o = []; [1, .7, .55, .3, .34, .16, .14, .07, .05].forEach((g, i) => { for (const c of [-3.5, 3.5]) o.push([f * (i + 1) * Math.pow(2, c / 1200), g, .3 + .05 * i]); }); return partials(o, m + 100); }},      // one low reed with two tongues a hair apart
    hbl: {make(){ const f = hz(59), a = blank(2.9), r = seeded(9); for (const [k, g, t] of [[.5, .5, 2.9], [1, .8, 2.4], [1.004, .3, 2.2], [1.189, .42, 1.5], [1.498, .2, 1], [2, .9, 1.3], [2.006, .3, 1.2], [2.52, .1, .5], [2.997, .28, .6], [4.02, .22, .35], [5.4, .1, .2], [6.8, .05, .12]]) ring(a, f * k, g, t); puff(a, 0, .008, .35, r, .1); return done(a, .25, .0012, .3); }},      // the harbour bell, on B: a real bell's minor third is in it, so it is only rung where D and B fit
    gtk: {z: [81, 86, 91], make(m){ const f = hz(m), a = blank(.8), r = seeded(m); ring(a, f, 1, .7); ring(a, f * 1.003, .4, .6); ring(a, f * 2.32, .75, .42); ring(a, f * 4.25, .4, .22); ring(a, f * 6.63, .1, .1); puff(a, 0, .002, .5, r, .1); return done(a, .25, .0006, .08); }},      // the rim of a glass, touched
    wod0: {make: () => done(knock(.16, [[480, 1, .08], [1250, .5, .05], [2480, .2, .03]], [.006, .5], 1), .25, .0006, .02)},
    wod1: {make: () => done(knock(.2, [[360, 1, .12], [930, .5, .07], [2050, .18, .035]], [.008, .5], 2), .25, .0006, .02)},
    hul: {make: () => done(knock(.34, [[196, .7, .2], [330, .9, .16], [610, .8, .1], [1180, .4, .05]], [.02, .5], 3), .25, .001, .05)},      // the side of a boat
    stn0: {make: () => done(knock(.12, [[760, 1, .05], [1690, .7, .035], [3150, .35, .02]], [.007, .8], 4), .25, .0005, .02)},
    stn1: {make: () => done(knock(.13, [[610, 1, .055], [1420, .7, .04], [2780, .35, .022]], [.008, .8], 5), .25, .0005, .02)},
    crl0: {make: () => coral([[0, 1, 1], [.052, .8, 1.22], [.088, .55, .9], [.15, .35, 1.36]], 6)}, crl1: {make: () => coral([[0, .9, 1.12], [.04, 1, .88], [.105, .6, 1.3], [.137, .4, 1.05]], 7)},
    prl: {make(){ const a = blank(.62), r = seeded(8); let t = 0, gap = .13, g = 1; for (let i = 0; i < 9 && t < .56; i++){ const i0 = Math.floor(t * SR), k = 1 + (r() - .5) * .02; ring(a, 1865 * k, g * .8, .07, i0); ring(a, 3290 * k, g * .5, .035, i0); ring(a, 5100, g * .2, .015, i0); t += gap; gap *= .68; g *= .7; } return done(a, .22, .0006, .05); }},      // a pearl dropped into a shell: quicker and quicker, then still
    spl0: {make: () => splash(10, 1)}, spl1: {make: () => splash(11, 1.18)},
    ppr: {make(){ const a = blank(.2), r = seeded(12); puff(a, 0, .09, .7, r, .5); puff(a, .07, .1, 1, r, .12); highp(a, 1100); lowp(lowp(a, 5000), 5600); return done(a, .2, .003, .04); }},
    brs: {make(){ const a = blank(.24), r = seeded(13); puff(a, 0, .22, 1, r, .4); highp(a, 1200); lowp(lowp(a, 3800), 3800); return done(a, .2, .004, .04); }},
    crk: {make(){ const a = blank(.34), r = seeded(14); let t = .01, i = 0; while (t < .27){ puff(a, t, .004, .5 + .5 * Math.sin(Math.PI * t / .28), r, .1); t += .009 + .006 * Math.abs(Math.sin(i++ * .35)); } body(a, 520, 90, 1.4); body(a, 980, 140, 1); return done(lowp(highp(a, 260), 2400), .2, .004, .05); }},      // a rope taking the strain
    drm: {make(){ const a = blank(.5), r = seeded(15); let ph = 0; for (let i = 0; i < a.length; i++){ const t = i / SR, f = 98 + 46 * Math.exp(-t / .03); ph += TAU * f / SR; a[i] = (Math.sin(ph) + .5 * Math.sin(1.59 * ph) + .42 * Math.sin(2.14 * ph) + .24 * Math.sin(3.6 * ph)) * Math.exp(-t / .12); } const b = blank(.05); puff(b, 0, .03, .9, r, .2); mix(a, lowp(b, 900), 1); return done(a, .25, .003, .08); }},      // a skin drum, played with the hand
    air: {loop: 1, make: () => noise(f => Math.pow(Math.max(f, 60), -.35), 20)},      // wind, rain, a match: all filtered from this
    wat: {loop: 1, make: () => noise(f => (f < 240 ? Math.pow(f / 240, 2) : Math.pow(f / 240, -1.05)) / (1 + Math.pow(f / 2600, 6)), 21, u => [.42 + .58 * Math.pow(.5 + .28 * Math.sin(TAU * u * 2) + .22 * Math.sin(TAU * u * 5 + 1), 2), .42 + .58 * Math.pow(.5 + .28 * Math.sin(TAU * u * 3 + 2) + .22 * Math.sin(TAU * u * 4), 2)])},      // small waves; played at half speed
    rai: {loop: 1, make(){ const c = noise(f => f < 900 ? Math.pow(f / 900, 2) : Math.pow(f / 900, -.4), 22), r = seeded(23); for (let i = 0; i < 260; i++){ const a = c[i % 2], i0 = Math.floor(r() * LOOP), n = 60 + Math.floor(r() * 240), g = .2 + r() * .7; for (let j = 0; j < n; j++) a[(i0 + j) % LOOP] += (r() * 2 - 1) * g * Math.min(1, j / 6) * Math.pow(1 - j / n, 2); } return c; }},      // rain with single drops in it
    gul0: {make: () => gull(.72, [[0, .3, 1190, 820, 1], [.36, .33, 1130, 760, .8]], 30)},
    gul1: {make: () => gull(1.12, [[0, .2, 1010, 800, .5], [.22, .24, 1250, 900, .9], [.48, .25, 1290, 890, 1], [.76, .3, 1180, 780, .7]], 31)},
    gul2: {make: () => gull(.5, [[0, .46, 980, 690, 1]], 32)},
  };
  function coral(ts, seed){ const a = blank(.3), r = seeded(seed); for (const [t, g, k] of ts){ const i0 = Math.floor(t * SR); ring(a, 1120 * k, g, .055, i0); ring(a, 1870 * k, g * .8, .04, i0); ring(a, 3020 * k, g * .5, .025, i0); puff(a, t, .006, g * .5, r, .1); } for (let i = 0; i < 12; i++) puff(a, r() * .2, .004, .16 * r(), r, .1); return done(a, .24, .0006, .03); }      // a dry branch that clinks: harder than wood, duller than glass
  function splash(seed, k){ const a = blank(.46), r = seeded(seed); puff(a, .004, .2, 1, r, .16); puff(a, .05, .36, .5, r, .3); lowp(highp(a, 420 * k), 2100 * k); lowp(a, 2600 * k); for (let q = 0; q < 6; q++){ const i0 = Math.floor((.05 + r() * .22) * SR), f0 = (420 + r() * 700) * k, n = Math.floor((.03 + r() * .03) * SR), g = .05 + r() * .09; let ph = 0; for (let i = 0; i < n * 3 && i0 + i < a.length; i++){ ph += TAU * f0 * (1 + .9 * i / n) / SR; a[i0 + i] += Math.sin(ph) * g * Math.min(1, i / 30) * Math.exp(-2.4 * i / n); } } return done(a, .22, .004, .08); }      // an oar going in, and the bubbles that come up
  const raw = {}, bufs = {}; let late = 0;
  const zone = (name, m) => { const z = BANK[name].z; if (!z) return name; let b = z[0]; for (const x of z) if (Math.abs(x - m) <= Math.abs(b - m)) b = x; return name + '@' + b; };
  const wave = id => { if (raw[id]) return raw[id]; const [n, m] = id.split('@'); return raw[id] = BANK[n].make(+m); };
  function buffer(c, id){ if (bufs[id]) return bufs[id]; if (!raw[id]) late++; const a = wave(id), two = Array.isArray(a), b = c.createBuffer(two ? 2 : 1, two ? a[0].length : a.length, SR); if (two){ b.getChannelData(0).set(a[0]); b.getChannelData(1).set(a[1]); } else b.getChannelData(0).set(a); delete raw[id]; return bufs[id] = b; }
  const every = () => { const o = []; for (const n of ['wod0', 'wod1', 'air', 'cel', 'hrp', 'gtk', 'red', 'gls', 'bel', 'wat', 'pad', 'bas', 'hul', 'spl0', 'spl1', 'stn0', 'stn1', 'brs', 'ppr', 'mar', ...Object.keys(BANK)]) for (const z of BANK[n].z || [null]){ const id = z ? n + '@' + z : n; if (!o.includes(id)) o.push(id); } return o; };

  // ---------- one kit per context: buses, limiter, a wide bay to ring in ----------
  let bay = null, guard = null;
  function across(c){                                        // open water: a little comes back at once from the boats, a little later from the far shore, and a long dark tail
    if (bay && bay.sampleRate === c.sampleRate) return bay; const r = c.sampleRate, n = Math.floor(1.9 * r), b = c.createBuffer(2, n, r), q = seeded(77), fall = Math.pow(10, -2.6 / n), up = .02 * r;
    for (let ch = 0; ch < 2; ch++){ const d = b.getChannelData(ch); let y = 0, e = .8, k = .62; for (let i = 0; i < n; i++){ y += k * (q() * 2 - 1 - y); if ((i & 255) === 0) k = .05 + .55 * Math.pow(1 - i / n, 3); d[i] = y * e * Math.min(1, i / up) * (1 - i / n); e *= fall; } for (const [t, g] of [[.013, .22], [.029, -.16], [.047, .13], [.083, .15], [.127, -.12]]) d[Math.floor((t + ch * .0041) * r)] += g; }
    return bay = b;
  }
  function bend(){ if (guard) return guard; const n = 2049; guard = new Float32Array(n); for (let i = 0; i < n; i++){ const x = (i / (n - 1) * 2 - 1) * 2, v = Math.abs(x); guard[i] = Math.sign(x) * (v < .58 ? v : .58 + .28 * Math.tanh((v - .58) / .28)); } return guard; }      // the last stop: straight to .58, then bends, never past .86
  const MAKEUP = .78;                                        // undoes the gain a compressor adds by itself
  function kit(c, plain, later){
    const g = v => { const n = c.createGain(); n.gain.value = v; return n; }, hp = f => { const n = c.createBiquadFilter(); n.type = 'highpass'; n.frequency.value = f; return n; };
    const K = {c, fx: g(1), mus: g(1), musWet: g(1), verb: g(1), ret: g(1), master: g(1), off: false, src: [], all: new Set(), fxv: new Set(), last: {}, most: 0, lost: 0, now: 0}, conv = c.createConvolver(), wetCut = hp(230), low = hp(60);
    if (later) setTimeout(safe(() => { conv.buffer = across(c); }), 70); else conv.buffer = across(c); K.musWet.connect(K.verb); K.verb.connect(wetCut); wetCut.connect(conv); conv.connect(K.ret); K.ret.connect(K.master); K.fx.connect(K.master); K.mus.connect(K.master); K.master.connect(low);
    if (plain){ low.connect(c.destination); return K; }
    const comp = c.createDynamicsCompressor(), P = {threshold: -7, knee: 6, ratio: 12, attack: .003, release: .18}; for (const k in P) comp[k].value = P[k];
    const pre = g(.5 * MAKEUP), clip = c.createWaveShaper(); clip.curve = bend(); low.connect(comp); comp.connect(pre); pre.connect(clip); clip.connect(c.destination); return K;
  }

  // ---------- voices. A voice is one effect or one written note; a source is one thing in it that sounds ----------
  const CAP = 26, MUSIC = 19, HARD = 28;                     // sources sounding at once, and how many of them the music may use. One that has to make way fades in 50 ms: before the new note if there is time, or else under it, and never more than HARD with those
  let V = null;                                              // the voice being built (a recipe runs start to finish in one go)
  function voice(K, t, o){
    const c = K.c, v = {K, c, t, name: o.name || '', n: [], src: [], end: t, dead: false, mus: !!o.mus, soft: !!o.soft, out: o.to};
    if (o.gain != null){ v.out = c.createGain(); v.out.gain.value = o.gain; v.out.connect(o.to || K.fx); v.n.push(v.out); if (o.wet){ const w = c.createGain(); w.gain.value = o.wet; v.out.connect(w); w.connect(K.verb); v.n.push(w); } }
    K.all.add(v); return v;
  }
  function free(v){ if (v.dead) return; v.dead = true; v.K.all.delete(v); v.K.fxv.delete(v); for (const x of v.src){ x.e = x.z = -1; x.o.onended = null; try { x.o.stop(); } catch (_) {} } for (const n of v.n) try { n.disconnect(); } catch (_) {} v.n = v.src = []; }
  function sweep(K, now){ for (const v of K.all) if (v.end < now - .25) free(v); if (K.src.length && K.src.some(x => x.z < now - .5)) K.src = K.src.filter(x => x.z >= now - .5); }      // by the clock: an iPhone that was interrupted can forget to say that a sound has ended
  function glide(p, to, t, tau){ const v = p.value; p.cancelScheduledValues(0); p.setValueAtTime(v, t); p.setTargetAtTime(to, t, tau); }      // from wherever it is now, so no jump
  function hush(x, t){ if (t < x.s){ x.g.cancelScheduledValues(0); x.g.value = 0; x.g.setValueAtTime(0, t); x.z = x.e = x.s; try { x.o.stop(x.s); } catch (_) {} return; } x.g.cancelScheduledValues(t); x.g.setTargetAtTime(0, t, .008); x.e = t; x.z = Math.min(x.z, t + .05); try { x.o.stop(t + .05); } catch (_) {} }
  function cutoff(v, t){ v.out.gain.setTargetAtTime(0, t, .008); for (const x of v.src){ x.e = Math.min(x.e, t); x.z = Math.min(x.z, t + .05); try { x.o.stop(Math.max(t + .05, x.s + .001)); } catch (_) {} } v.end = t + .05; v.K.fxv.delete(v); }
  function count(L, s, e, key){ const at = t => { let n = 0; for (const x of L) if (x.s <= t + 1e-6 && x[key] > t + 1e-6) n++; return n; }; let top = at(s); for (const x of L) if (x.s > s && x.s < e) top = Math.max(top, at(x.s)); return top; }      // the most that sound at once between s and e
  function room(K, s, e, mus){                               // may one more source sound from s to e? The oldest ringing string makes way for it, the music's before an effect's
    for (let k = 0; k < 6; k++){
      const over = count(K.src, s, e, 'e') >= CAP, full = mus && count(K.src.filter(x => x.v.mus), s, e, 'e') >= MUSIC; if (!over && !full) return count(K.src, s, s + .001, 'z') < HARD;
      const h = Math.max(s - .05, K.now); let best = null; for (const x of K.src) if (x.give && x.s + x.a < h - .005 && x.e > s + .02 && (!mus || x.v.mus)){ const w = (x.v.mus ? 100 : 0) + (x.v.soft ? 50 : 0) + (s - x.s); if (!best || w > best[0]) best = [w, x]; } if (!best) return false; hush(best[1], h);
    } return false;
  }
  function build(v, fn, a){ V = v; try { fn(a || {}); } finally { V = null; } if (!v.src.length) free(v); return v; }
  const keep = n => { V.n.push(n); return n; };
  function start(o, g, s, z, x){                             // o plays from s to z through the gain g
    const v = V, c = v.K; v.n.push(o); const e = {o, g, s, e: z, z, v, a: x.a || 0, give: !!x.give}; v.src.push(e); c.src.push(e); v.end = Math.max(v.end, z); o.onended = () => { if (v.end <= v.c.currentTime + .02) free(v); }; x.off == null ? o.start(s) : o.start(s, x.off); o.stop(z); const n = count(c.src, s, s + .001, 'z'); if (n > c.most) c.most = n;
  }
  function path(p, s, t){                                    // a value, or [from, to, seconds, to, seconds …] on exponential ramps
    const one = typeof s === 'number'; p.value = one ? s : s[0]; p.setValueAtTime(p.value, t); if (!one) for (let i = 1; i < s.length; i += 2){ t += s[i + 1]; p.exponentialRampToValueAtTime(s[i], t); }
  }
  function tail(head, o, t){                                 // filters in front of a gain, a pan behind it (a number, or [from, to, seconds]: it moves across)
    const c = V.c; let last = head; for (const [k, type] of [['bp', 'bandpass'], ['hp', 'highpass'], ['lp', 'lowpass']]) if (o[k]){ const f = keep(c.createBiquadFilter()); f.type = type; f.Q.value = o.q == null ? .7 : o.q; path(f.frequency, o[k], t); last.connect(f); last = f; }
    if (o.p && c.createStereoPanner){ const p = keep(c.createStereoPanner()); if (typeof o.p === 'number') p.pan.value = o.p; else { p.pan.value = o.p[0]; p.pan.setValueAtTime(o.p[0], t); p.pan.linearRampToValueAtTime(o.p[1], t + o.p[2]); } last.connect(p); last = p; } last.connect(V.out);
  }
  let heard = null;                                          // for tests: a list, and then nothing sounds, but every note asked for is written on it
  function S(name, o){                                       // a sound from the bank. m note, r speed, g level, a: a slower start, d: damped after so long; skip: begin inside it. For a loop h: how long it is held and d: how long it takes to go
    if (heard){ if (o.m != null) heard.push({t: o.t || 0, m: o.m, i: name}); return; } const c = V.c, t = Math.max(0, V.t + (o.t || 0)), id = o.m == null ? name : zone(name, o.m), B = BANK[name], pk = o.g == null ? .3 : o.g, a = o.a || (B.loop ? .06 : 0), r = (o.m == null ? 1 : Math.pow(2, (o.m - +id.split('@')[1]) / 12)) * (o.r || 1);
    const buf = buffer(c, id), len = B.loop ? 0 : (buf.duration - (o.skip || 0)) / (o.to ? Math.min(r, r * o.to[0]) : r), damp = o.d && (B.loop || o.d + .3 < len), off = t + a + (B.loop ? o.h || 0 : Math.max(0, (o.d || 0) - a)), tau = B.loop ? (o.d || .3) / 5 : .05, end = damp || B.loop ? off + tau * 8 : t + len; if (!room(V.K, t, end, V.mus)){ V.K.lost++; if (!V.mus) V.K.lostFx = (V.K.lostFx || 0) + 1; return; } if (V.K.trace && o.m != null) V.K.trace.push([t, o.m, V.name || (V.mus ? 'music' : ''), name]);
    const s = c.createBufferSource(), G = keep(c.createGain()), g = G.gain; s.buffer = buf; s.playbackRate.value = r; if (o.to) s.playbackRate.setValueAtTime(r, t), s.playbackRate.exponentialRampToValueAtTime(r * o.to[0], t + o.to[1]);
    g.value = a ? 0 : pk; g.setValueAtTime(a ? 0 : pk, t); if (a) g.linearRampToValueAtTime(pk, t + a); if (damp || B.loop){ g.setValueAtTime(pk, off); g.setTargetAtTime(0, off, tau); }
    if (B.loop) s.loop = true; s.connect(G); tail(G, o, t); start(s, g, t, end, {a, give: !B.loop, off: B.loop ? rnd(0, 2.6) : o.skip || null});
  }
  function T(o){                                             // a plain tone: f pitch path, a rise, h hold, d fall, w wave
    if (heard){ heard.push({t: o.t || 0, m: o.m, i: 'drop'}); return; } const c = V.c, t = V.t + (o.t || 0), a = o.a || .004, h = o.h || 0, d = o.d || .1, end = t + a + h + d + .012; if (!room(V.K, t, end, V.mus)){ V.K.lost++; if (!V.mus) V.K.lostFx = (V.K.lostFx || 0) + 1; return; } const G = keep(c.createGain()), g = G.gain, s = c.createOscillator();
    g.value = 0; g.setValueAtTime(0, t); g.linearRampToValueAtTime(o.g, t + a); if (h) g.setValueAtTime(o.g, t + a + h); g.exponentialRampToValueAtTime(o.g * .001, t + a + h + d); g.linearRampToValueAtTime(0, end - .004); s.type = o.w || 'sine'; path(s.frequency, o.f, t); s.connect(G); tail(G, o, t); start(s, g, t, end, {a});
  }
  const N = o => S('air', Object.assign({}, o, {a: o.a || .01, d: o.d}));      // moving air: noise through a filter that travels

  // ---------- harmony that the effects and the music share ----------
  const KEY = [2, 4, 6, 7, 9, 11, 1];                        // D E F# G A B C#
  const CH = {};                                             // name: bass, then four notes above it, placed so that each moves to the next by a step or stays
  for (const [n, b, ...v] of [['Em9', 40, 55, 59, 62, 66], ['Em7', 40, 55, 59, 62, 64], ['Em6', 40, 55, 59, 61, 64], ['G6', 43, 55, 59, 62, 64], ['Gmaj9', 43, 57, 59, 62, 66], ['Glyd', 43, 57, 59, 61, 66], ['D/F#', 42, 57, 62, 64, 69], ['D', 38, 57, 62, 66, 69], ['Dadd9', 38, 57, 62, 64, 66], ['Dmaj9', 38, 57, 61, 64, 66],
    ['Bm7', 47, 57, 62, 66, 69], ['Bm11', 47, 57, 62, 64, 66], ['B7sus', 47, 57, 59, 64, 66], ['A9sus', 45, 55, 59, 62, 64], ['A6', 45, 57, 61, 64, 66], ['A/C#', 49, 57, 61, 64, 69], ['A69/C#', 49, 57, 59, 64, 66], ['F#m7', 42, 57, 61, 64, 69], ['Cmaj9', 48, 55, 59, 62, 64], ['Am11', 45, 55, 60, 62, 64]]) CH[n] = {n, b, v};
  const near1 = (p, a) => a.some(x => { const d = (x - p + 24) % 12; return d === 1 || d === 11; });
  for (const n in CH){ const c = CH[n], up = []; for (const m of [...c.v, c.b]){ const p = m % 12; if (!up.includes(p) && !near1(p, up)) up.push(p); } c.up = up; const all = [...new Set([...c.v, c.b].map(m => m % 12))]; c.sc = KEY.map(p => p === 1 && all.includes(0) ? 0 : p); }      // up: its notes with no two a semitone apart, what an effect may ring together. sc: the scale over it
  const climb = (ch, lo, k) => { const o = []; for (let m = Math.max(1, Math.ceil(lo)); o.length < k && m < 120; m++) if (ch.up.includes(m % 12)) o.push(m); return o; };      // the chord's notes going up from lo
  const fit = (ch, m) => { for (let d = 0; d < 7; d++) for (const x of [m - d, m + d]) if (ch.up.includes(((x % 12) + 12) % 12)) return x; return m; };      // the nearest note of the chord
  let chordAt = () => CH.G6;                                 // the harmony at a moment, from the music that is playing

  // ---------- the effects ----------
  const j = (x, k) => x * rnd(1 - (k || .03), 1 + (k || .03));      // never quite the same twice
  const tune = () => rnd(.9985, 1.0015);
  const wood = (t, r, g, o) => S(any(['wod0', 'wod1']), Object.assign({t, r: j(r), g: j(g, .1)}, o));
  const stone = (t, r, g, o) => S(any(['stn0', 'stn1']), Object.assign({t, r: j(r, .05), g: j(g, .1)}, o));
  const oar = (t, r, g, o) => S(any(['spl0', 'spl1']), Object.assign({t, r: j(r, .07), g: j(g, .1)}, o));
  const note = (i, t, m, g, o) => S(i, Object.assign({t, m, g: j(g, .05), r: tune()}, o));
  const strum = (t, ns, g, gap, o) => ns.forEach((m, i) => note('hrp', t + i * gap, m, g * (1 - i * .04), Object.assign({p: (i - 1.5) * .12}, o)));
  const drop = (t, m, g, o) => T(Object.assign({t, m, f: [hz(m) * .52, hz(m), .028], a: .002, d: .1, g}, o));      // a drop of water
  const H = d => chordAt(V.t + (d || 0));                    // the chord sounding d seconds into the effect
  // each player has a side and a colour. A: amber, on the left, harp and reed. B: violet, on the right, soft bars and glass
  const who = w => w === 'B' ? {p: .22, i: 'cel', o: 'hrp'} : {p: -.22, i: 'hrp', o: 'cel'};

  // [level, how much of it goes out over the bay]
  const LV = {
    tap: [1.31, .02], no: [1.84, .015], open: [1.11, .08], close: [1.15, .08], lamp: [1.96, .26], cross: [2.35, .3], boat: [2.08, .12], wood: [2.38, .1], glass: [2.87, .16], coral: [1.71, .12], pearl: [2.29, .2], point: [2.36, .2], pay: [2.01, .08], build: [2.25, .16], street: [2.38, .24], dock: [3.3, .12], away: [1.83, .16], flip: [1.64, .05],
    trade: [2.1, .12], sell: [2.88, .14], bell: [3.28, .3], shelter: [1.92, .14], ferry: [2.07, .14], fog: [1.61, .6], storm: [3.02, .25], rain: [1.54, .15], dawn: [1.88, .4], goal: [2.26, .26], mirror: [2.66, .28], moon: [2.11, .36], turn: [1.9, .24], join: [2.73, .22], undo: [1.42, .04], win: [2.33, .28], lose: [2.83, .3], draw: [2.28, .28],
  };
  const BIG = {win: [3.4, .2], lose: [3.3, .2], draw: [3, .2], storm: [2.2, .5]};      // the music steps back for these: seconds, and how much of it is left
  const FX = {
    tap(){ S('wod0', {r: j(1.5, .05), g: .3}); note('mar', .001, fit(H(), 74), .05, {d: .05}); },
    no(){ const a = fit(H(), 64), b = climb(H(), a - 6, 1)[0]; wood(0, .7, .12); note('mar', 0, a, .24, {d: .06, lp: 1500}); wood(.12, .62, .13); note('mar', .12, b < a ? b : a - 5, .27, {d: .07, lp: 1400}); },      // two soft, dull steps down
    open(){ S('brs', {r: j(1.1, .05), g: .13}); const [a, b] = climb(H(), 73, 2); note('hrp', .02, a, .16, {d: .12}); note('hrp', .09, b, .19, {d: .25}); },
    close(){ S('brs', {r: j(.9, .05), g: .12}); const [a, b] = climb(H(), 73, 2); note('hrp', .01, b, .15, {d: .1}); note('hrp', .08, a, .18, {d: .2}); },
    lamp({w}){                                               // a match, the glass set back over the flame, and the beam that goes out over the water
      const {p, i} = who(w), far = [p, -p * 2.4, 1], ch = H(.3); N({a: .02, d: .13, g: .2, bp: [2300, 3400, .08], q: .9, p}); N({t: .06, a: .04, d: .34, g: .13, bp: [1500, 620, .3], q: .5, p});
      note('gtk', .13, fit(ch, w === 'B' ? 90 : 86), .09, {p});
      if (w === 'B'){ const ns = climb(ch, any([73, 74, 76]), 3); note('gls', .16, ns[0], .22, {p: far, r: 1}); note('gls', .22, ns[2], .16, {p: far, r: 1}); note(i, .2, ns[0], .15, {p}); note(i, .3, ns[2], .12, {p: -p}); }
      else { const ns = climb(ch, any([61, 62, 64]), 3); S('red', {t: .16, m: ns[0], a: .16, h: .3, d: .75, g: .15, lp: 2000, p: far}); S('red', {t: .2, m: ns[1], a: .18, h: .3, d: .75, g: .13, lp: 2000, p: far}); note(i, .2, ns[0], .17, {p}); note(i, .29, ns[2], .19, {p: 0}); note(i, .38, ns[1] + 12, .13, {p: -p}); }
    },
    cross({n = 1}){                                          // from both sides at once, inward, until they meet: for each crossing, and each a little higher
      const k = Math.round(num(n, 1, 1, 4)), gap = .19, lo = any([69, 71]); for (let q = 0; q < k; q++){ const t = q * gap, c = climb(H(t + .15), lo + q * 3, 6), g = .9 + q * .06; note('hrp', t, c[0], .15 * g, {p: -.5, d: .5}); note('cel', t, c[5], .11 * g, {p: .5}); note('hrp', t + .07, c[1], .17 * g, {p: -.25, d: .5}); note('cel', t + .07, c[4], .13 * g, {p: .25});
        note('bel', t + .14, c[2], .17 * g, {p: -.05}); note('bel', t + .146, c[3], .15 * g, {p: .05}); if (q === k - 1){ note('gls', t + .1, c[3], .13, {a: .05, skip: .22, p: .1, r: 1}); note('gls', t + .1, c[2], .13, {a: .05, skip: .22, p: -.1, r: 1}); climb(H(t + .3), c[4], 4).slice(1).forEach((m, x) => note('bel', t + .25 + x * .065, m, .05 - x * .01, {p: x % 2 ? .45 : -.45})); } } },
    boat({w}){ const {p, i} = who(w); for (const [t, g] of [[0, 1], [.46, .8]]){ wood(t, .78, .17 * g, {p}); oar(t + .05, .95, .28 * g, {p: p + .15}); N({t: t + .1, a: .1, d: .24, g: .07 * g, bp: [700, 380, .3], q: .8, p}); } S('hul', {t: .03, r: j(1.05), g: .12}); const [a, b] = climb(H(.5), i === 'cel' ? 69 : 64, 2); note(i, .1, a, .13, {p}); note(i, .56, b, .15, {p: p * .3}); },      // two strokes of the oars
    wood({n = 1}){ const k = Math.round(num(n, 1, 1, 3)); for (let q = 0; q < k; q++){ const t = q * .13; wood(t, .82, .28, {p: q * .15 - .15}); wood(t + .055, 1.12, .13, {p: q * .15}); S('hul', {t: t + .004, r: j(1.35), g: .11}); note('mar', t + .01, climb(H(t), 64, q + 1)[q], .2); } },
    glass({n = 1}){ const k = Math.round(num(n, 1, 1, 3)); for (let q = 0; q < k; q++){ const t = q * .13, m = climb(H(t), 83, q + 2); note('gtk', t, m[q], .2, {p: -.12}); note('gtk', t + .07, m[q + 1], .12, {p: .14}); note('cel', t + .006, m[q] - 12, .055); } },
    coral({n = 1}){ const k = Math.round(num(n, 1, 1, 3)); for (let q = 0; q < k; q++){ const t = q * .15; S(any(['crl0', 'crl1']), {t, r: j(1 + q * .06, .05), g: .25, p: q * .15 - .1}); note('hrp', t + .015, climb(H(t), 71, q + 1)[q], .19, {d: .14}); } },
    pearl(){ S('prl', {r: j(1, .03), g: .16, p: .1}); const c = climb(H(.2), 78, 3); note('cel', .02, c[0], .17); note('gls', .06, c[0], .16, {a: .12, r: 1}); note('bel', .3, c[2], .08, {p: -.15}); },
    point({n = 1}){ const k = Math.round(num(n, 1, 1, 7)), gap = k > 4 ? .075 : .09; const c = climb(H(.2), any([79, 81]), k + 1); for (let q = 0; q < k; q++){ note('bel', q * gap, c[q], .19, {p: q % 2 ? .18 : -.18, d: q < k - 1 ? .3 : 0}); note('cel', q * gap + .003, c[q] - 12, .07, {d: .2}); } if (k > 1) note('bel', k * gap, c[k], .1, {p: .1}); },      // a small bell for each
    pay({n = 2}){ const k = Math.round(num(n, 2, 1, 6)), gap = k > 4 ? .08 : .1, c = climb(H(.2), 64, k + 1).reverse(); for (let q = 0; q < k; q++){ wood(q * gap, q % 2 ? 1.2 : 1.05, .2, {p: .2 - q * .08}); note('hrp', q * gap + .004, c[q], .17, {d: .1, p: .2 - q * .08}); } note('hrp', k * gap, c[k], .19, {d: .3}); },      // put down one by one, going down
    build({w}){                                              // wood, stone, wood, two blows of the hammer, and the lamp goes on inside
      const {p, i} = who(w), a = [[0, 0, .85, .26], [.12, 1, .9, .2], [.23, 0, 1, .24], [.34, 1, 1.05, .22], [.5, 0, 1.25, .26], [.62, 0, 1.32, .3]]; for (const [t, k, r, g] of a) (k ? stone : wood)(Math.max(0, t + rnd(-.008, .008)), r, g, {p: p + rnd(-.15, .15)}); S('hul', {t: .002, r: j(1.1), g: .13});
      const ch = H(.8), c = climb(ch, 57, 5); strum(.76, c, .2, .03); note('cel', .76 + .15, c[4] + 12 > 84 ? c[4] : c[4] + 12, .15, {p: .1}); note('bel', 1.02, climb(ch, 84, 1)[0], .07, {p: -.2}); for (const m of c.slice(0, 3)) S('pad', {t: .74, m, a: .16, h: .35, d: .8, g: .14, lp: 1800}); },
    street({n = 4}){ const k = Math.round(num(n, 4, 2, 9)), z = Math.min(6, k + 1); for (let q = 0; q < z; q++){ const t = q * .11, c = climb(H(.5), 62, z + 1); note('hrp', t, c[q], .2, {p: -.3 + q * .12}); note('cel', t + .004, c[q] + 12, .09 + q * .01, {p: .3 - q * .1}); wood(t, 1.1 + q * .05, .06); }      // a light in each window, all along, then all of them
      const t = z * .11 + .05, ch = H(t), c = climb(ch, 57, 5); strum(t, c, .19, .024); note('bel', t + .03, climb(ch, 81, 1)[0], .16); climb(ch, 84, 4).forEach((m, q) => note('bel', t + .2 + q * .09, m, .09 - q * .012, {p: q % 2 ? .4 : -.4})); for (const m of c.slice(1, 4)) S('pad', {t, m, a: .1, h: .45, d: .8, g: .14, lp: 2000}); },
    dock({w}){ const {p, i} = who(w); S('hul', {r: j(.95), g: .3, p}); wood(.05, .75, .14, {p}); S('crk', {t: .14, r: j(1, .06), g: .15, p: p + .1}); const [a, b] = climb(H(.3), 62, 2); note(i, .06, a, .14, {p, d: .5}); note(i, .34, b, .16, {p, d: .6}); },
    away(){ N({a: .09, d: .22, g: .16, bp: [1600, 420, .3], q: .8, p: [-.2, .3, .35]}); const c = climb(H(.3), 64, 3); note('hrp', .05, c[2], .16, {d: .12}); note('hrp', .15, c[0], .18, {d: .2, p: .15}); oar(.27, .8, .3, {p: .25}); drop(.5, fit(H(.5), 76), .05, {p: .3}); },
    flip(){ S('ppr', {r: j(1.05, .05), g: .22}); wood(.085, 1.3, .13); note('hrp', .09, any(climb(H(), 72, 3)), .11, {d: .12}); },
    trade(){ S('brs', {r: j(1), g: .14, p: [-.4, .4, .25]}); S('brs', {t: .12, r: j(1.12), g: .13, p: [.4, -.4, .25]}); wood(.05, 1, .14, {p: -.3}); S(any(['crl0', 'crl1']), {t: .16, r: 1.1, g: .09, p: .3}); const c = climb(H(.2), 67, 4); note('hrp', .04, c[0], .17, {p: -.35, d: .3}); note('cel', .04, c[3], .13, {p: .35, d: .3}); note('hrp', .2, c[2], .19, {p: .2, d: .5}); note('cel', .2, c[1], .16, {p: -.2, d: .5}); },      // two notes change places
    sell({n = 1}){ const k = Math.round(num(n, 1, 1, 5)); wood(0, .8, .24, {p: -.2}); wood(.08, .95, .2, {p: -.1}); S('hul', {t: .01, r: j(1.2), g: .12}); const c = climb(H(.3), 81, k + 2); for (let q = 0; q <= k; q++) note('bel', .2 + q * .085, c[q], .15, {p: .15 - q * .06}); note('cel', .2, c[0] - 12, .1); },
    bell(){ const ch = H(.4), sour = r => ch.v.reduce((n, m) => n + [0, 3, 7].reduce((k, x) => k + near1(m % 12, [(r + x) % 12]), 0), 0), r = [59, 64, 66].sort((x, y) => sour(x) - sour(y) || x - y)[0], q = Math.pow(2, (r - 59) / 12); if (heard) heard.push({t: 0, m: r, i: 'hbl'}); S('hbl', {r: q, g: .3, p: -.08}); S('hbl', {t: .78, r: q, g: .2, p: .08}); wood(0, .7, .08); wood(.78, .7, .05); },      // two strokes of the big bell
    shelter({w}){ const {p} = who(w); N({a: .015, d: .16, g: .24, bp: [420, 900, .08], q: .7, p}); N({t: .15, a: .02, d: .2, g: .2, bp: [560, 330, .15], q: .7, p: -p}); wood(.33, .85, .26); wood(.39, .7, .16); const c = climb(H(.4), 55, 4); for (const m of [c[0], c[2]]) S('pad', {t: .3, m, a: .1, h: .25, d: .6, g: .17, lp: 1500}); note('hrp', .36, c[0], .2); note('hrp', .4, c[2], .18); },      // a canvas pulled over, a bolt, and it is warm underneath
    ferry({w}){ const {p, i} = who(w); oar(0, 1.05, .26, {p: -.3}); N({t: .06, a: .16, d: .34, g: .1, bp: [420, 950, .2, 460, .3], q: .8, p: [-.4, .4, .5]}); S('hul', {t: .5, r: j(1.15), g: .14, p: .35}); const c = climb(H(.3), i === 'cel' ? 70 : 64, 3); note(i, .06, c[0], .15, {p: -.35, d: .3}); note(i, .22, c[1], .16, {d: .3}); note(i, .4, c[2], .19, {p: .35}); },
    fog(){ const m = fit(H(.6), any([50, 52])), o = {a: .45, h: .75, d: 1.3, lp: 720, q: .5, to: [.985, 1.6]}; S('red', Object.assign({m, g: .24, p: .3}, o)); S('red', Object.assign({t: .03, m: m + 12, g: .06, p: .32}, o)); N({t: .1, a: .9, d: 1.2, g: .045, bp: [320, 520, 1, 300, 1], q: .6, p: [-.5, .5, 2]}); },      // a horn, a long way out
    storm(){                                                 // three seconds: a gust, the rain it brings, and thunder that stays far off
      N({a: .55, d: .9, g: .26, bp: [300, 780, .6, 380, .9], q: .9, p: [-.7, .4, 1.4]}); N({t: 1, a: .6, d: 1.3, g: .24, bp: [340, 950, .7, 330, 1.2], q: .9, p: [.7, -.4, 1.7]}); S('rai', {t: .25, a: .8, h: .75, d: 1.2, g: .15, hp: 1300, lp: 6000});
      for (const [t, g, d] of [[.62, 1, .5], [.8, .8, .9], [1.15, .55, 1.3]]){ N({t, a: .03 + t * .03, d, g: .5 * g, lp: [320, 130, d], p: .25}); N({t, a: .03 + t * .03, d: d * .8, g: .16 * g, bp: [430, 240, d], q: .8, p: .25}); } for (const m of climb(H(1), 52, 2)) S('pad', {t: .3, m, a: .7, h: .5, d: 1.1, g: .1, lp: 900}); },
    rain(){ S('rai', {a: .3, h: .55, d: .8, g: .2, hp: 1100, lp: 6500}); for (let q = 0; q < 5; q++) drop(.1 + q * .24 + rnd(0, .1), any(climb(H(q * .25), 79, 4)), .045, {p: rnd(-.5, .5)}); },
    dawn(){                                                  // the first gulls, far off, and light coming up
      S('gul0', {t: .12, r: j(1, .04), g: .1, p: -.55, lp: 2600}); S(any(['gul1', 'gul2']), {t: 1.05, r: j(.96, .04), g: .075, p: .5, lp: 2400}); const ch = H(.6), c = climb(ch, 62, 6); [0, 1, 2, 3, 5].forEach((x, q) => note(q % 2 ? 'cel' : 'hrp', .05 + q * .17, c[x], .12 + q * .012, {p: -.3 + q * .15})); note('gls', .5, c[4], .13, {r: 1}); note('gls', .62, c[5], .1, {r: 1}); for (const m of [c[0], c[2]]) S('pad', {m, a: .5, h: .5, d: 1, g: .1, lp: 2000}); },
    goal(){ const ch = H(.5), at = [[0, 5], [.17, 3], [.28, 4], [.34, 6]], c = climb(ch, 67, 8); for (const [t, x] of at){ note('cel', t, c[x], .2, {p: -.1}); note('bel', t + .003, c[x], .1, {p: .1}); } strum(.34, climb(ch, 57, 4), .18, .02); note('bel', .5, c[7], .08, {p: .35}); note('bel', .6, c[5] + 12, .06, {p: -.35}); for (const m of climb(ch, 57, 3)) S('pad', {t: .32, m, a: .08, h: .3, d: .6, g: .11, lp: 1900}); },
    mirror(){ N({a: .06, d: .16, g: .08, bp: [2200, 4200, .16], q: 1.2, p: [-.4, .1, .2]}); const c = climb(H(.2), 74, 4); note('cel', .02, c[0], .16, {p: -.45, d: .3}); note('cel', .12, c[1], .17, {p: -.2, d: .3}); note('gtk', .22, fit(H(.2), 88), .15); note('gls', .2, c[2], .16, {a: .04, r: 1}); note('bel', .33, c[1], .13, {p: .3, d: .4}); note('bel', .43, c[3], .13, {p: .55}); },      // a line that comes in from one side and leaves by another
    moon(){ const c = climb(H(.4), 76, 5); note('gls', 0, c[0], .2, {a: .2, p: -.15, r: 1}); note('gls', .08, c[2], .15, {a: .25, p: .15, r: 1}); [4, 3, 2, 1].forEach((x, q) => note('bel', .3 + q * .15, c[x], .1 - q * .012, {p: .4 - q * .27})); note('hrp', .3, c[0] - 12, .14); },
    turn(){ const ch = H(.3), c = climb(ch, 67, 6); [[0, 1], [.15, 3], [.26, 2], [.32, 4]].forEach(([t, x], q) => { note('cel', t, c[x], .19 + q * .03, {p: -.12 + q * .08, d: q < 3 ? .5 : 0}); note('hrp', t + .003, c[x], .11, {d: q < 3 ? .3 : 0}); }); note('bel', .32, c[4], .1); note('hrp', .33, c[1] - 12, .13); wood(0, 1.1, .06); },      // the head of the tune upside down: up, back a step, and up
    join(){ S('hul', {g: .2, p: .3}); wood(.05, .8, .14, {p: .3}); const c = climb(H(.5), 67, 5); note('hrp', .2, c[0], .23, {p: -.35, d: .4}); note('hrp', .34, c[2], .24, {p: -.35, d: .5}); note('cel', .56, c[1], .2, {p: .35, d: .4}); note('cel', .7, c[3], .21, {p: .35, d: .5}); note('hrp', .94, c[2], .22, {p: -.2}); note('cel', .944, c[4], .19, {p: .2}); note('bel', .95, c[2] + 12, .08); },      // one lighthouse calls, the other answers, then both
    undo(){ S('brs', {r: j(.95), g: .16, a: .05, p: [.3, -.3, .2]}); const c = climb(H(), 69, 3); note('hrp', .03, c[2], .16, {d: .08}); note('hrp', .1, c[1], .17, {d: .08}); note('hrp', .17, c[0], .19, {d: .17}); },
    win(){                                                   // the tune in full daylight: its head, its mirror climbing, and every lamp in both towns
      const e = .165, C = (t, n, g) => { const c = CH[n]; note('bas', t, c.b, .15 * g, {d: .7}); strum(t, c.v, .17 * g, .016); }; C(0, 'G6', 1); C(6 * e, 'A9sus', .95); C(9 * e, 'A6', .95); C(12 * e, 'D', 1);
      for (const [x, m, g] of [[0, 76, 1], [3, 71, .85], [5, 73, .8], [6, 74, 1], [9, 76, .95], [11, 78, .9], [12, 81, 1.1]]){ note('hrp', x * e, m, .2 * g, {p: -.15}); note('cel', x * e + .003, m, .17 * g, {p: .15}); if (x > 5) note('bel', x * e + .005, m, .07 * g); }
      [81, 86, 88, 90, 93, 98].forEach((m, q) => note('bel', 12.8 * e + q * .1, m, .1 - q * .009, {p: q % 2 ? .45 : -.45})); for (const m of [57, 62, 66, 69]) S('pad', {t: 12 * e - .05, m, a: .15, h: .75, d: .9, g: .12, lp: 2200}); for (const m of [61, 64]) S('red', {t: 8.8 * e, m, a: .16, h: .25, d: .3, g: .05, lp: 1900}); },
    lose(){                                                  // the lamps are turned down one by one; it is still a good harbour
      const e = .205, C = (t, n, g, o) => { const c = CH[n]; note('bas', t, c.b, .17 * g, {d: .9}); strum(t, c.v, .14 * g, .04, o); }; C(0, 'Gmaj9', 1); C(4 * e, 'Em7', .95); C(8 * e, 'A9sus', .9); C(11 * e, 'Dadd9', 1);
      for (const [x, m, g] of [[0, 78, 1], [2, 74, .8], [3, 76, .85], [4, 71, .95], [7, 74, .75], [8, 71, .9], [10, 67, .75], [11, 69, 1]]){ note('hrp', x * e, m, .19 * g, {p: -.08}); note('red', x * e, m - 12, .045 * g, {a: .08, h: (x === 11 ? .8 : .22), d: .5, lp: 1500, p: .1}); }
      for (const m of [57, 62, 66]) S('pad', {t: 11 * e, m, a: .25, h: .5, d: 1, g: .11, lp: 1500}); note('gls', 11.5 * e, 78, .08, {r: 1}); },
    draw(){                                                  // one comes down, one goes up, they cross, and both end on the same note
      const e = .19, C = (t, n, g) => { const c = CH[n]; note('bas', t, c.b, .17 * g, {d: .8}); strum(t, c.v, .13 * g, .02); }; C(0, 'A9sus', 1); C(6 * e, 'Gmaj9', .95); C(11 * e, 'D', 1);
      for (const [x, a, b] of [[0, 76, 64], [3, 71, 69], [5, 73, 67], [6, 69, 71], [8, 66, 74], [9, 67, 76], [10, 69, 73], [11, 74, 74]]){ note('hrp', x * e, a, .19, {p: -.45 + x * .04}); note('cel', x * e + .003, b, .18, {p: .45 - x * .04}); } note('bel', 11 * e, 86, .1); note('gls', 11 * e, 74, .1, {a: .1, r: 1}); note('gls', 11.2 * e, 81, .08, {a: .1, r: 1}); for (const m of [57, 62, 66]) S('pad', {t: 11 * e, m, a: .12, h: .35, d: .7, g: .11, lp: 1800}); },
  };
  const names = Object.keys(LV);

  // ---------- the piece ----------
  // Six quavers to the bar, rowing: long, short, long. A asks: down a fourth, a step up, down a third and another: a lamp let down on a rope. a is A coming home.
  // B is A held up to a mirror: every step that went down goes up. X is both at once from both sides of the bay; they cross in the first bar and end on one note.
  // C is the deep water (its C natural is the only strange note in the piece), D is the rowing, E the hymn for when the sun is up. W and U are nearly only water.
  // Each has two harmonies under the same tune: n leans on E and B, dark; d on G and D, light. So the same tune is night and morning.
  const TUNES = {                                            // note and quavers, - is a rest; a bar line between two-bar phrases of twelve
    A: 'E5 3 B4 2 C#5 1 A4 3 F#4 3 | G4 2 A4 1 B4 3 D5 5 - 1 | E5 3 B4 2 C#5 1 A4 2 B4 1 D5 3 | F#5 3 E5 2 C#5 1 B4 5 - 1',
    a: 'E5 3 B4 2 C#5 1 A4 3 F#4 3 | G4 2 A4 1 B4 3 D5 3 F#5 3 | G5 3 F#5 2 D5 1 E5 3 B4 3 | A4 2 B4 1 F#4 3 E4 5 - 1',
    B: 'E4 3 A4 2 G4 1 B4 3 D5 3 | C#5 2 B4 1 A4 3 F#4 5 - 1 | A4 3 D5 2 C#5 1 E5 3 G5 3 | F#5 2 E5 1 D5 3 B4 5 - 1',
    C: 'G4 3 B4 3 E5 5 - 1 | D5 3 C5 3 A4 5 - 1 | G4 3 B4 3 F#5 5 - 1 | E5 3 D5 2 C#5 1 B4 5 - 1',
    D: 'B4 2 E5 1 D5 2 B4 1 C#5 2 A4 1 E4 3 | F#4 2 A4 1 D5 2 C#5 1 B4 5 - 1 | B4 2 E5 1 F#5 2 D5 1 E5 2 C#5 1 A4 3 | G4 2 B4 1 A4 2 F#4 1 E4 5 - 1',
    E: 'F#5 3 E5 3 D5 3 A4 3 | B4 3 C#5 3 E5 5 - 1 | F#5 3 G5 3 E5 3 B4 3 | D5 3 C#5 2 B4 1 A4 5 - 1',
    X: 'E5 3 B4 2 C#5 1 A4 3 F#4 3 | G4 2 A4 1 B4 3 F#4 5 - 1 | E4 3 B4 2 G4 1 A4 3 E5 3 | F#5 3 D5 3 B4 5 - 1',
    Y: 'E4 3 A4 2 G4 1 B4 3 D5 3 | E5 3 D5 2 E5 1 F#5 5 - 1 | G5 3 D5 2 E5 1 C#5 3 A4 3 | G4 3 A4 3 B4 5 - 1',      // the other half of X
    W: 'E5 3 B4 2 C#5 1 A4 5 - 1 | - 12 | E4 3 A4 2 G4 1 B4 5 - 1 | - 12',
    U: 'G4 3 B4 3 E5 5 - 1 | - 12 | F#5 3 E5 3 D5 2 E5 1 A4 3 | - 12',
  };
  const CHORDS = {                                           // eight bars each, night and day; a comma: two chords in the bar
    A: ['Em9 D/F# G6 Bm11 A9sus Bm7 F#m7 B7sus', 'G6 D/F# Em7 Gmaj9 A69/C# D A6 Gmaj9'], a: ['Em9 D/F# G6 Bm7 Gmaj9 A9sus Bm7 Em7', 'G6 D/F# Em7 D Em9 A69/C# Gmaj9 Dadd9'],
    B: ['A9sus G6 F#m7 Bm11 D/F# Em7 Gmaj9 B7sus', 'Dadd9 G6 A/C# Bm7 Gmaj9 A9sus D G6'], C: ['Cmaj9 Em7 Am11 D/F# Cmaj9 Bm7 A9sus B7sus', 'G6 Cmaj9 Am11 D/F# Em7 D A9sus G6'],
    D: ['Em7 A/C# D/F# G6 Bm7 A6 A9sus Em7', 'G6 A/C# D/F# Gmaj9 Bm7 A6 A9sus Dadd9'], E: ['Bm11 D/F# Em6 A9sus Em9 Cmaj9 A9sus,A6 F#m7', 'Dmaj9 Bm7 Glyd A/C# Gmaj9 Em7 A9sus,A6 D'],
    X: ['A9sus Bm7 Em7 D/F# Em7 A/C# Gmaj9 B7sus', 'A69/C# Gmaj9 G6 D Em7 A/C# Gmaj9 G6'], W: ['Em7 A9sus A9sus Em7 A9sus G6 G6 Em7', 'G6 D/F# D/F# G6 Dadd9 G6 G6 Dadd9'], U: ['Cmaj9 Em7 Em7 Bm11 Bm11 D/F# D/F# Bm7', 'G6 Cmaj9 Cmaj9 G6 Dmaj9 Bm7 Bm7 D'],
  };
  const PARTS = ['AaBW', 'DAC', 'BaXU', 'EDa', 'AXCW', 'DaEB', 'XaU'], CLOSE = 'EaXEBa';      // the order of a cycle, six and a half minutes; the next one deals the parts again. CLOSE: when the game is over
  const PC = {C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11}, midi = s => PC[s[0]] + (s[1] === '#' ? 1 : 0) + 12 * (+s.slice(-1) + 1);
  const PHR = {}, BAR = {};
  for (const s in TUNES) PHR[s] = TUNES[s].split('|').map(p => { const w = p.trim().split(/\s+/), o = []; let t = 0; for (let i = 0; i < w.length; i += 2){ if (w[i] !== '-') o.push({t, m: midi(w[i]), d: +w[i + 1]}); t += +w[i + 1]; } o.beats = t; return o; });
  for (const s in CHORDS) BAR[s] = CHORDS[s].map(l => l.split(' ').map(x => x.split(',').map(n => CH[n])));
  function form(seed){ let o = ''; for (let c = 0; c < 14; c++){ const p = PARTS.map((x, i) => [c ? hash(seed, 'part', c, i) : i, x]).sort((x, y) => x[0] - y[0]).map(x => x[1]); while (o && (p[0][0] === o[o.length - 1] || p[0][0].toLowerCase() === o[o.length - 1].toLowerCase())) p.push(p.shift()); for (let i = 1; i < p.length; i++) if (p[i][0].toLowerCase() === p[i - 1].slice(-1).toLowerCase()){ const x = p.splice(i, 1)[0]; p.splice(i - 1, 0, x); } o += p.join(''); } return o; }      // an hour and a half of sections
  const inBar = (h, s, b, t) => { const c = BAR[s][h][b]; return c.length > 1 && t >= 3 - 1e-6 ? c[1] : c[0]; };
  const stepFrom = (m, dir, ch) => { let x = m + dir; while (!ch.sc.includes(x % 12)) x += dir; return x; };

  const Q = .36, BARS = Q * 6;                               // 56 dotted beats to the minute; a bar is 2.16 seconds
  // how each mood plays it
  const MOOD = {
    home: {level: 0.578}, dusk: {level: 0.653}, night: {level: 0.594}, dawn: {level: 0.521}, storm: {level: 0.7}, over: {level: 0.452},
  };
  const light = (mood, seed, k, s) => { const x = hash(seed, 'light', k); return mood === 'dawn' || mood === 'over' ? (mood === 'dawn' && x < .12 ? 0 : 1) : mood === 'home' ? (k + (s === 'C' ? 1 : 0)) % 2 : mood === 'dusk' ? (x < .3 ? 1 : 0) : 0; };      // which of the two harmonies: 0 night, 1 day
  // the players: [pan, how much goes out over the bay]
  const DESK = {hrp: [-.24, .24], cel: [.26, .3], red: [.06, .34], bel: [.3, .45], gls: [0, .5], acc: [-.12, .2], bas: [0, .04], pad: [0, .26], drm: [.1, .2], nat: [0, .5]};
  // broken chords: quaver, which chord note (0 low to 3 high, 4 the low one an octave up), how hard
  const PICK = {
    home: [[[1, 0, .7], [2, 1, .8], [3, 2, .9], [5, 3, .7]], [[1, 0, .7], [2, 2, .8], [4, 1, .7], [5, 3, .8]], [[2, 1, .8], [3, 2, .9], [4, 3, .7], [5, 1, .6]], [[1, 1, .7], [2, 2, .8], [3, 0, .8], [4, 2, .7]]],
    dusk: [[[2, 1, .8], [3, 2, .9], [5, 3, .7]], [[1, 0, .7], [2, 2, .8], [4, 1, .8]], [[2, 0, .8], [5, 2, .8]], [[1, 1, .7], [3, 3, .9], [4, 2, .7]], [[2, 2, .8], [3, 1, .8], [5, 0, .7]]],
    night: [[[2, 1, .8], [5, 2, .7]], [[3, 2, .8]], [[1, 0, .7], [2, 1, .7], [3, 3, .8]], [[4, 1, .7], [5, 3, .7]]],
    dawn: [[[0, 0, .8], [1, 1, .7], [2, 2, .8], [3, 3, .9], [4, 2, .7], [5, 1, .6]], [[0, 0, .8], [1, 2, .7], [2, 3, .8], [4, 1, .7], [5, 2, .8]], [[1, 1, .7], [2, 2, .8], [3, 4, .9], [4, 3, .7], [5, 2, .7]], [[0, 0, .8], [2, 1, .8], [3, 2, .8], [5, 3, .8]]],
    storm: [[[0, 0, .9], [1, 1, .6], [2, 2, .7], [3, 0, .9], [4, 1, .6], [5, 2, .7]], [[0, 0, .9], [2, 1, .7], [3, 2, .9], [5, 1, .7]], [[0, 0, .9], [1, 2, .6], [2, 1, .7], [3, 3, .9], [5, 0, .7]], [[0, 1, .9], [1, 0, .6], [3, 1, .9], [4, 2, .6], [5, 3, .7]], [[0, 3, .8], [2, 2, .7], [3, 1, .9], [5, 0, .7]], [[0, 0, .9], [1, 3, .6], [2, 2, .6], [3, 0, .8], [4, 3, .6], [5, 1, .6]]],
    over: [[[0, 0, .8], [1, 1, .7], [2, 2, .8], [3, 3, .9], [5, 1, .7]], [[1, 0, .7], [2, 1, .8], [3, 2, .9], [4, 3, .8], [5, 4, .8]], [[0, 0, .7], [2, 2, .8], [3, 4, .9], [4, 3, .7]]],
  };
  const ANSWER = [[[0, 2], [2, 1], [3, 0]], [[0, 0], [2, 1], [3, 2]], [[0, 1], [1, 2], [3, 1]], [[0, 2], [3, 0]], [[0, 0], [1, 1], [2, 3]]];      // quaver, which chord note going up from below the tune
  // One bar as a list of notes. It depends only on what is passed in, so the player, the tests and the printed score all see the same thing.
  // at: {s section, b bar in it, k how many sections have gone by, then: the bar that follows {s, b}}, seed, h: the harmony (0 night, 1 day)
  function compose(mood, at, seed, h){
    const {s, b, k} = at, R = (...w) => hash(seed, k, mood, ...w), pick = (a, ...w) => a[Math.floor(R(...w) * a.length)], ev = [], ph = b >> 1, off = (b & 1) * 6, ch = t => inBar(h, s, b, t), chP = t => inBar(h, s, b - (b & 1) + (t >= 6 ? 1 : 0), t % 6), N = inBar(h, at.then.s, at.then.b, 0);
    const lilt = t => t + (t % 3 === 1 ? .035 : t % 3 === 2 ? .06 : 0);      // the short one of a pair is always a hair late, as in rowing
    const fits = (m, c) => c.up.includes(m % 12) && ![...c.v, c.b].some(y => Math.abs(y - m) % 12 === 1);
    const arch = .9 + .16 * Math.sin(Math.PI * ((b % 4) + .5) / 4), tide = .5 + .5 * Math.sin(TAU * (k + 2 * hash(seed, 'tide')) / 7);      // every four bars swell and settle; over two minutes more or fewer play
    const add = (i, t, m, len, g, x) => ev.push(Object.assign({i, t: Math.max(0, lilt(t) + (R('h', i, b, t, m) - .5) * .03), m, d: len * Q, g: g * (.92 + .16 * R('v', i, b, t, m))}, x));
    const water = (s === 'W' || s === 'U') && mood !== 'storm', solo = water ? ['hrp', 'cel', 'red', 'hrp', 'gls'][(k + (seed % 5)) % 5] : null;

    // -- the tune: the two-bar phrase this bar is in, and what is done with it this time
    const high = 'aEB'.includes(s) && ph > 0 || s === 'E' || s === 'X', tune = PHR[s][ph].map(x => Object.assign({}, x)), last = tune[tune.length - 1]; let lead, oct = 0, how = R('how', ph), rest = false, thin = false, both = false;
    if (mood === 'home'){ lead = (ph + k) % 2 ? 'cel' : 'hrp'; both = ph === 3; rest = ph === 1 && R('rest') < .2; }
    else if (mood === 'dusk'){ lead = 'CE'.includes(s) ? (k % 2 ? 'red' : 'hrp') : k % 3 === 2 ? 'hrp' : 'cel'; thin = how < .22 + .25 * (1 - tide); rest = ph > 0 && ph < 3 && R('rest', ph) < .3 - .2 * tide; }
    else if (mood === 'night'){ lead = 'BCE'.includes(s) ? 'red' : s === 'D' ? 'cel' : (k + (ph >> 1)) % 2 ? 'red' : 'hrp'; oct = lead === 'red' ? -12 : 0; thin = how > .25; rest = ph === 2 && R('rest') < .3; }
    else if (mood === 'dawn'){ lead = (k + (ph >> 1)) % 3 === 1 ? 'cel' : 'hrp'; both = ph === 3 || R('both', ph) < .3 + .3 * tide; rest = ph === 2 && R('rest') < .16; }
    else if (mood === 'storm'){ lead = 'red'; oct = -12; thin = how > .3; }
    else { lead = s === 'E' && ph < 2 ? 'red' : 'hrp'; both = ph !== 1; thin = how < .2; }
    if (water){ lead = solo; both = rest = false; thin = false; oct = solo === 'red' || solo === 'hrp' && k % 2 ? -12 : solo === 'gls' ? 12 : 0; }
    if (oct < 0 && tune.some(x => x.m + oct < 52)) for (const x of tune) if (x.m + oct < 52) x.m = Math.max(x.m, 52 - oct);
    if (s === 'X'){ thin = rest = both = false; oct = 0; } if (rest) tune.length = 0;
    if (thin){                                               // only the notes that carry it, held until the next one
      for (let i = tune.length - 1; i > 0; i--) if (tune[i].d < 2 || tune[i].t % 3) tune.splice(i, 1); tune.forEach((x, i) => { const n = tune[i + 1], end = Math.min(n ? n.t : 12, x.t + Math.max(x.d, n ? 6 : x.d)); let e = x.t + x.d; while (e < end - .01 && fits(x.m, chP(e))) e = Math.min(end, e + 1); x.d = e - x.t; }); }
    else if (tune.length && !water && s !== 'X'){            // small changes a player would make, one to a phrase
      const longest = tune.reduce((a, x) => x.d > a.d ? x : a, tune[0]);
      if (how < .3 && longest.t > 1){ const c = chP(longest.t), z = tune[tune.indexOf(longest) - 1], up = R('up', ph) < .5 ? 1 : -1; let m = stepFrom(longest.m, up, c); if (z && z.m === m) m = stepFrom(longest.m, -up, c); tune.push({t: longest.t - .28, m, d: .28, grace: true}); }
      else if (how < .62){ const c = []; for (let i = 0; i + 1 < tune.length; i++){ const x = tune[i], y = tune[i + 1], gap = Math.abs(x.m - y.m); if (x.d >= 3 && x.t % 3 === 0 && gap > 2 && gap < 6) c.push(i); } if (c.length){ const i = c[Math.floor(R('fill', ph) * c.length)], x = tune[i], y = tune[i + 1]; x.d -= 1; tune.splice(i + 1, 0, {t: x.t + x.d, m: stepFrom(x.m, Math.sign(y.m - x.m), chP(x.t + x.d)), d: 1}); } }      // a step on the way across a gap
      else if (how < .8 && longest.d >= 5 && lead !== 'red'){ longest.d = 3; tune.push({t: longest.t + 3, m: longest.m, d: 2, again: true}); }
      tune.sort((x, y) => x.t - y.t); }
    const nextUp = ph < 3 ? PHR[s][ph + 1][0] : null, sings = tune.map(x => ({t: x.t, e: x.t + x.d, m: x.m + oct}));
    const other = lead === 'hrp' ? 'cel' : 'hrp', two = s === 'X' ? PHR.Y[ph] : [], swap = lead === 'red' ? 'hrp' : other; for (const x of two) sings.push({t: x.t, e: x.t + x.d, m: x.m});
    const up = tune.some(x => x.m > 79) || high ? 0 : 12;    // the second player: along with the tune, or an octave over it
    for (const [n, x] of tune.entries()) if (x.t >= off && x.t < off + 6){ const t = x.t - off, m = x.m + oct, y = tune[n + 1] || nextUp, long = Math.max(3, x.d * 1.3), hold = lead === 'red' || y && Math.abs(y.m - x.m) < 3 || !fits(x.m, x.t + long < 12 ? chP(x.t + long) : N) ? x.d : long, g = (x.grace ? .5 : x.again ? .65 : 1) * arch * (t % 3 ? .86 : 1); add(lead, t, m, hold, g, {lead: 1, pan: s === 'X' ? -.4 : null});
      if (mood === 'over' && x.d >= 3 && !(x.t % 3) && R('ring', b, t) < .6 && m + 12 < 92) add('bel', t, m + 12, 4, g * .5, {lead: 1, dbl: 1});
      if (both && !x.grace && !x.again) add(lead === 'hrp' ? 'cel' : 'hrp', t, m + up, hold, g * (mood === 'over' ? .5 : .42), {lead: 1, dbl: 1}); }
    for (const [n, x] of two.entries()) if (x.t >= off && x.t < off + 6){ const t = x.t - off, y = two[n + 1]; add(swap, t, x.m, y && Math.abs(y.m - x.m) < 3 || !fits(x.m, x.t + 3 < 12 ? chP(x.t + 3) : N) ? x.d : Math.max(x.d, 3), arch * (t % 3 ? .78 : .92), {lead: 1, two: 1, pan: .4}); }
    // -- the answer from the lighthouse across the bay, in the breath at the end of a phrase
    const says = [], from = rest ? 1 : last ? last.t + (last.d >= 5 ? 2 : last.d) : 12, talk = {home: .7, dusk: .62, night: .5, dawn: .75, storm: 0, over: .6}[mood];
    if (!water && 12 - from >= 4 && (rest || R('talk', ph) < talk)){ const shape = pick(ANSWER, 'shape', ph), base = rest ? 67 : Math.max(62, last.m + oct + (last.m + oct > 73 ? -7 : R('side', ph) < .5 ? -5 : 3)); for (const rep of rest ? [0, 6] : [0]) for (const [t, st] of shape){ const x = from + t + rep; if (x > 11.4) continue; const m = climb(chP(x), base, 4)[st]; says.push({t: x, e: x + 1.5, m}); if (x >= off && x < off + 6) add(rest ? lead : other, x - off, m, Math.min(2.4, 12.2 - x), (rest ? .8 : .5) * arch * (rep ? .8 : 1), {ans: 1}); } }
    // a chord note that would rub against the tune steps aside
    const rubs = (t, m, len) => [...sings, ...says].some(x => x.t < t + off + len && x.e > t + off + .05 && Math.abs(x.m - m) % 12 === 1), clear = (t, m, len, v) => { if (!rubs(t, m, len)) return m; const o = v.filter(x => !rubs(t, x, len)).sort((x, y) => Math.abs(x - m) - Math.abs(y - m)); return o.length ? o[0] : null; };
    const c0 = ch(0), c3 = ch(3), split = c0 !== c3;

    if (!water){
      // -- the broken chords
      const pat = pick(PICK[mood], 'pat', b >> 1, (b & 1) && R('alt', b) < .5 ? 1 : 0), used = {}, lift = mood === 'dawn' && R('lift', b >> 2) < .55 ? 12 : mood === 'storm' && R('lift', b >> 1) < .7 ? -12 : 0, by = mood === 'dusk' && lead !== 'cel' ? 'cel' : mood === 'over' && R('by', b >> 2) < .3 ? 'cel' : 'hrp';      // in the morning the harp climbs an octave, in a storm it goes down one; at dusk whoever hasn't got the tune plays them
      for (const [t, v, g] of pat){ if (mood !== 'storm' && tide < .3 && mood !== 'dawn' && R('few', b, t) < .3) continue; const c = ch(t), top = v < 4 ? c.v[v] : c.v[near1(c.v[0] % 12, c.v.map(m => m % 12)) ? 1 : 0] + 12; let m = clear(t, top + lift, 2.4, c.v.map(x => x + lift)); if (m == null || used[t + ':' + m]) continue; used[t + ':' + m] = 1; add('acc', t, m, Math.min(3.6, (split && t < 3 ? 3 : 6) - t + .1), g * arch * {home: 1, dusk: .9, night: .85, dawn: .92, storm: .8, over: 1}[mood] * (lift > 0 ? .75 : 1) * (by === 'cel' ? .8 : 1), {by}); }
      // -- the bass: where the oars go in
      const low = c0.b, five = climb(c3, low + 3, 4).find(m => m > low && m < 56 && !rubs(3, m, 2)) || low + 12, nx = N.b, lead2 = [nx - 2, nx - 1, nx + 2, nx + 1].find(m => ch(5).sc.includes(m % 12) && m >= 38 && !rubs(5, m, 1) && m !== low) || low;
      if (mood === 'home' || mood === 'over'){ add('bas', 0, low, 3, 1); add('bas', 3, split ? c3.b : five, 2, .7); if (b % 4 === 3) add('bas', 5, lead2, 1, .55); }
      else if (mood === 'dawn'){ add('bas', 0, low, 4, .85); if (split) add('bas', 3, c3.b, 3, .75); else if (R('b', b) < .5) add('bas', 5, lead2, 1, .55); }
      else if (mood === 'dusk'){ if (b % 2 === 0 || tide > .4) add('bas', 0, low, 5, .85); if (split) add('bas', 3, c3.b, 3, .7); }
      else if (mood === 'night') { add('bas', 0, low, 5.5, .95); if (split) add('bas', 3, c3.b, 3, .8); }
      else { add('bas', 0, low, 2.6, 1); add('bas', 3, split ? c3.b : low, 2, .85); add('bas', 5, split ? c3.b : low, 1, .6); }
      // -- the reeds underneath, far off
      const padded = {home: 'BCE'.includes(s) ? .7 : .4, dusk: .45 + .3 * (1 - tide), night: 1, dawn: .5 + .25 * tide, storm: 1, over: .9}[mood];
      for (const [t, c, len] of split ? [[0, c0, 3], [3, c3, 3]] : [[0, c0, 6]]) c.v.forEach((m, q) => { if (q === (R('gap', b) < .5 ? 1 : 2) && padded < .8) return; const lo = m > 64 && oct < 0 ? m - 12 : m; if (lo < 53 || lo !== m && c.v.some(x => Math.abs(x - lo) < 2)) return; const y = clear(t, lo, len, [lo, lo - 12].filter(x => x >= 53)); if (y != null) add('pad', t, y, len, padded * (q === 3 ? .7 : 1) * arch, {q}); });
      if (mood === 'storm') [[0, 1], [3, .7], [5, .45]].forEach(([t, g]) => { if (t !== 5 || b % 2) add('drm', t, 0, 1, g * arch); });
    }
    // -- a beam: one high glass note that sweeps over the water, where the tune leaves room above
    const beams = {home: .3, dusk: .42, night: .55, dawn: .22, storm: .12, over: .35}[mood] * (water ? 0 : 1);
    if (!(b & 1) && R('beam', ph) < beams){ const t = pick([1, 3, 4], 'bt', ph), c = ch(t), c2 = inBar(h, s, b + 1, 0), all = [...c.v, ...c.v.map(m => m + 12), ...c.v.map(m => m + 24)].filter(m => m >= 81 && m <= 93 && fits(m, c) && fits(m, c2) && !sings.some(x => x.e > t && (Math.abs(x.m - m) < 3 || [1, 11].includes(Math.abs(x.m - m) % 12)))); if (all.length){ const m = pick(all, 'bm', ph), z = R('bz', ph) < .5 ? -.75 : .75; add('gls', t, m, 6, .8, {pan: [z, -z, 2.2]}); if (mood === 'night' || mood === 'over') { const y = climb(c, m - 9, 3).find(y => m - y >= 3 && fits(y, c2)); if (y) add('gls', t + 1, y, 6, .5, {pan: [-z, z, 2.2]}); } } }
    // -- the harbour: a bell on a buoy, drops, gulls
    const far = (t, m, g, p) => ev.push({i: 'nat', t, m, d: 1, g, p}), sd = R('sd', b) < .5 ? -1 : 1;
    if ((mood === 'dusk' && R('buoy', b) < .06) || (mood === 'night' && R('buoy', b) < .09) || (water && b % 4 === 3 && R('buoy', b) < .6)){ const c = ch(3), m = [76, 71, 78, 74, 69].find(m => fits(m, c) && fits(m, N) && !rubs(2, m, 4)); if (m) for (const [t, g] of [[1.3, .8], [2.6, .5], [4.7, .65]]) far(t + R('bu', b, t) * .4, m, g, sd * .7); }
    if (mood === 'dawn' && R('gull', b) < .11 || mood === 'over' && R('gull', b) < .07 || mood === 'home' && R('gull', b) < .03) far(R('gt', b) * 3, 'gul' + Math.floor(R('gq', b) * 3), .8, sd * .65);
    if (R('lap', b) < (water ? .55 : .16)) far(R('lt', b) * 4, 'spl' + (R('lq', b) < .5 ? 0 : 1), water ? .6 : .38, sd * .5);
    // a last look: of two notes a semitone apart that ring together, the less important one is left out
    const say = {pad: 3, acc: 4, gls: 5}, wt = e => e.lead ? 0 : e.ans ? 2 : e.i === 'bas' ? (e.t > 4.5 ? 6 : 1) : say[e.i] || 9, pitched = ev.filter(e => typeof e.m === 'number' && e.i !== 'drm' && e.i !== 'nat').sort((x, y) => wt(x) - wt(y)), out = new Set();
    pitched.forEach((e, i) => { for (let n = 0; n < i; n++){ const f = pitched[n]; if (out.has(f)) continue; const gap = Math.abs(e.m - f.m), both = Math.min(e.t + e.d / Q, f.t + f.d / Q) - Math.max(e.t, f.t); if (gap % 12 === 1 && gap < 26 && both > 1.15){ out.add(e); return; } } });
    return ev.filter(e => e.t < 6 && !out.has(e)).sort((x, y) => x.t - y.t);
  }

  // ---------- the player: one bar counter, whatever the mood ----------
  const MIX = {hrp: .3, cel: .25, red: .13, bel: .16, gls: .1, acc: .15, bas: .19, pad: .07, drm: .2, nat: .14};      // how loud each one sits
  const BED = {home: [.011, 0, 0], dusk: [.011, 0, 0], night: [.014, .004, 0], dawn: [.01, 0, 0], storm: [.014, .028, .01], over: [.01, 0, 0]};      // the water, the wind and the rain under each mood
  function sea(K){                                           // the sounds that go round and round
    const on = {}, c = K.c;
    function open(id){                                       // two copies of the waves at different speeds, so that they never line up the same way again
      const g = c.createGain(), v = {K, c, t: c.currentTime, name: 'sea', n: [g], src: [], end: Infinity, dead: false, mus: true, soft: false}; g.gain.value = 0; g.connect(K.mus); K.all.add(v);
      for (const [buf, rate, p, type, f] of {wat: [['wat', .47, -.45, 'lowpass', 1500], ['wat', .64, .45, 'lowpass', 1700]], wnd: [['air', .8, 0, 'bandpass', 420]], rai: [['rai', .9, 0, 'lowpass', 5200]]}[id]){
        const s = c.createBufferSource(), q = c.createBiquadFilter(); s.buffer = buffer(c, buf); s.loop = true; s.playbackRate.value = rate; q.type = type; q.frequency.value = f; q.Q.value = type === 'bandpass' ? .9 : .5; s.connect(q); let z = q; if (p && c.createStereoPanner){ z = c.createStereoPanner(); z.pan.value = p; q.connect(z); v.n.push(z); } z.connect(g); v.n.push(s, q); v.f = q.frequency; const x = {o: s, g: g.gain, s: c.currentTime, e: Infinity, z: Infinity, v, a: 0, give: false}; v.src.push(x); K.src.push(x); s.start(0, rnd(0, 2.6)); }
      return on[id] = {v, g: g.gain, lv: 0};
    }
    function close(id, t, tau){ const o = on[id]; if (!o) return; o.g.setTargetAtTime(0, t, tau); for (const x of o.v.src){ x.e = x.z = t + tau * 7; try { x.o.stop(x.z); } catch (_) {} } o.v.end = t + tau * 7; delete on[id]; }
    return {set(lv, t, tau){ ['wat', 'wnd', 'rai'].forEach((id, i) => { if (!lv[i]) return close(id, t, tau); const o = on[id] || open(id); if (Math.abs(o.lv - lv[i]) < .001) return; o.lv = lv[i]; o.g.setTargetAtTime(lv[i], t, tau); }); },
      gust(t, f){ if (on.wnd) on.wnd.v.f.setTargetAtTime(f, t, .9); }, close(tau){ for (const id in on) close(id, c.currentTime, tau); }};
  }
  function desk(K, mood, t, rise){                           // a mood's own set of channels
    const c = K.c, g = v => { const n = c.createGain(); n.gain.value = v; return n; }, D = {mood, vs: new Set(), out: g(0), wet: g(0), ch: {}, dead: 0, n: []}; D.out.connect(K.mus); D.wet.connect(K.musWet);
    for (const p of [D.out.gain, D.wet.gain]){ p.setValueAtTime(0, t); p.linearRampToValueAtTime(MOOD[mood].level, t + rise); }
    D.to = i => { if (D.ch[i]) return D.ch[i]; const [p, w] = DESK[i], x = g(1), y = g(w); let z = x; if (p && c.createStereoPanner){ z = c.createStereoPanner(); z.pan.value = p; x.connect(z); D.n.push(z); } z.connect(D.out); z.connect(y); y.connect(D.wet); D.n.push(x, y); return D.ch[i] = x; };
    D.fade = (t0, t1) => { for (const p of [D.out.gain, D.wet.gain]){ p.cancelScheduledValues(t0); p.setValueAtTime(MOOD[mood].level, t0); p.linearRampToValueAtTime(0, t1); } D.dead = t1 + .1; };
    D.drop = tau => { for (const p of [D.out.gain, D.wet.gain]) glide(p, 0, c.currentTime, tau); D.dead = Math.min(D.dead || 1e9, c.currentTime + tau * 7); };
    D.clear = () => { for (const v of D.vs) free(v); D.vs.clear(); for (const n of [D.out, D.wet, ...D.n]) try { n.disconnect(); } catch (_) {} };
    return D;
  }
  function sound(K, D, e, t){                                // one written note becomes a voice
    const g = e.g * MIX[e.i], v = voice(K, t, {to: D.to(e.pan != null ? 'gls' : e.i), mus: true, soft: e.i === 'acc' || e.i === 'nat' || e.i === 'pad'}); D.vs.add(v); if (D.vs.size > 60) for (const x of D.vs) if (x.dead) D.vs.delete(x);
    build(v, () => { const p = e.pan;
      if (e.i === 'pad') S('pad', {m: e.m, g, a: Math.min(.55, e.d * .3), h: Math.max(.05, e.d * .62), d: .7, lp: {night: 1600, storm: 1200, dusk: 1900}[D.mood] || 3000, p: (e.q - 1.5) * .35});
      else if (e.i === 'red') S('red', {m: e.m, g, a: .09, h: Math.max(.05, e.d - .22), d: .5, lp: D.mood === 'storm' ? 1500 : 2300, p});
      else if (e.i === 'nat') typeof e.m === 'number' ? S('bel', {m: e.m, g: g * .8, lp: 1700, p: e.p}) : S(e.m, {g, r: 1 + (e.t * 13 % 1 - .5) * .06, p: e.p, lp: e.m[0] === 'g' ? 2300 : 1800});
      else if (e.i === 'drm') S('drm', {g, r: 1 + (e.g * 37 % 1 - .5) * .06});
      else if (e.i === 'bas') S('bas', {m: e.m, g, d: e.d});
      else S(e.i === 'acc' ? e.by : e.i, {m: e.m, g, d: e.i === 'gls' ? 0 : e.d, lp: e.i === 'acc' ? {night: 1900, storm: 1700, dusk: 2800, home: 3600}[D.mood] || 0 : 0, p}); });
  }
  function player(K, seed, from, dry){
    const P = {want: null, live: null, seed, bars: 0}, c = K.c, ORDER = {main: form(seed), over: CLOSE}, bed = dry ? null : sea(K); let next = 0, q = [], gone = [], log = [], at = Object.assign({list: 'main', i: 0, b: 0, k: 0, main: 0}, from), wind = 0;
    const sec = () => ORDER[at.list][at.i], leave = () => (at.b & 1) && (P.want === 'over') !== (at.list === 'over');      // the game is over, or a new one begins: change at the end of a phrase
    function ahead(){ if (leave()) return at.list === 'main' ? {list: 'over', i: 0, b: 0, k: at.k + 1, main: at.i} : {list: 'main', i: (at.main + 1) % ORDER.main.length, b: 0, k: at.k + 1, main: at.main}; return at.b < 7 ? Object.assign({}, at, {b: at.b + 1}) : Object.assign({}, at, {i: (at.i + 1) % ORDER[at.list].length, b: 0, k: at.k + 1}); }
    const spot = () => { const n = ahead(); return {s: sec(), b: at.b, k: at.k, then: {s: ORDER[n.list][n.i], b: n.b}}; }, tone = () => light(P.want || 'dusk', seed, at.k, sec());
    function write(){                                        // the next bar goes on the list; at a change both moods play it over the new harmony, one going and one coming
      const put = (D, h, only) => { for (const e of compose(D.mood, spot(), seed, h)) if ((!only || only(e)) && !(dry && e.i === 'nat')) q.push({t: next + e.t * Q, D, e}); }, h = tone(), old = P.live, change = old.mood !== P.want, s = sec();
      if (change){ put(old, h, e => e.i !== 'gls'); old.fade(next + BARS * .25, next + BARS * 1.02); gone.push(old); P.live = desk(K, P.want, next, BARS * .5); put(P.live, h, e => !e.lead && !e.ans && !(e.i === 'bas' && P.want !== 'storm')); } else put(P.live, h);
      log.push({t: next, mood: P.want, s, b: at.b, k: at.k, h, ch: BAR[s][h][at.b], change: change ? old.mood : null}); if (log.length > 6 && !P.keep) log.shift(); q.sort((x, y) => x.t - y.t);
      if (bed){ const B = BED[P.want], w = s === 'W' || s === 'U' ? 1.45 : 1; bed.set([B[0] * w * (.9 + .2 * hash(seed, 'sea', P.bars)), B[1] * (.6 + .8 * hash(seed, 'wind', P.bars)), B[2]], next, change ? .8 : 1.5); bed.gust(next, 260 + 420 * hash(seed, 'gust', P.bars)); }
      at = ahead(); P.bars++; next += BARS;
    }
    P.fill = (now, until) => {
      K.now = now; sweep(K, now); for (const D of gone.filter(D => D.dead && D.dead < now)){ D.clear(); gone.splice(gone.indexOf(D), 1); q = q.filter(x => x.D !== D); }
      if (!P.want) return;
      if (!P.live){ next = now + .06; at.b -= at.b % 2; if ((P.want === 'over') !== (at.list === 'over')){ at.b |= 1; at = ahead(); } P.live = desk(K, P.want, next, .5); P.t0 = next; P.n0 = P.bars; }
      if (next < now - .1){ next = now + .06; q = []; P.t0 = next; P.n0 = P.bars; }      // the page was stuck for a while: pick up again from here
      while (next < until) write();
      while (q.length && q[0].t < until){ const x = q.shift(); if (x.t > now - .04) sound(K, x.D, x.e, Math.max(x.t, now)); }
    };
    P.stop = tau => { if (P.live){ gone.push(P.live); P.live = null; if (P.bars) at.b = Math.max(0, at.b - 1); } for (const D of gone) D.drop(tau); if (bed) bed.close(tau); q = []; log = []; };
    P.clear = () => { if (P.live && P.bars) at.b = Math.max(0, at.b - 1); if (P.live) gone.push(P.live); P.live = null; for (const D of gone) D.clear(); if (bed) bed.close(.01); for (const v of K.all) if (v.mus) free(v); gone = []; q = []; log = []; K.src = K.src.filter(x => !x.v.dead); };
    P.chord = t => { for (const x of log) if (t >= x.t && t < x.t + BARS) return x.ch.length > 1 && t - x.t >= 3 * Q ? x.ch[1] : x.ch[0]; if (!log.length) return null; if (t >= next && t < next + BARS) return inBar(tone(), sec(), at.b, (t - next) / Q); return log[log.length - 1].ch[0]; };
    P.busy = () => !!P.live || gone.length > 0; P.log = () => log; P.at = () => sec() + (at.b + 1); P.where = () => at; P.next = () => next; P.queue = () => q.length;
    return P;
  }
  function score(mood, bars, seed, close){                   // the notes of a mood from its beginning, for reading and checking
    if (!own(MOOD, mood)) return []; const L = close || mood === 'over' ? CLOSE : form(seed), o = []; for (let n = 0; n < bars; n++){ const k = Math.floor(n / 8), s = L[k % L.length], b = n % 8, h = light(mood, seed, k, s), at = {s, b, k, then: b < 7 ? {s, b: b + 1} : {s: L[(k + 1) % L.length], b: 0}}; o.push({n, s, b, k, h, ch: BAR[s][h][b].map(c => c.n), v: BAR[s][h][b].map(c => [c.b, ...c.v]), ev: compose(mood, at, seed, h)}); } return o;
  }

  // ---------- one effect, live or into memory ----------
  const MAXV = 9, SAME = 3;                                  // most effects at once, and of one kind
  function fire(K, name, t, o, chords){                      // quick repeats come out softer and softer, and never more than three of a kind sound at once
    if (!own(FX, name)) return null; const was = K.last[name], gap = was ? t - was.t : 9; if (gap < .035) return null; K.now = t; const crowd = gap < .45 ? Math.min(5, was.n + 1) : 0; K.last[name] = {t, n: crowd};
    const live = [...K.fxv].filter(v => v.end > t), same = live.filter(v => v.name === name); if (same.length >= SAME) cutoff(same[0], t); else if (live.length >= MAXV) cutoff(live.find(v => !BIG[v.name]) || live[0], t);
    const idle = CH[any(['G6', 'Dadd9', 'Em7', 'Bm11'])]; chordAt = x => chords && chords(x) || idle; const v = voice(K, t, {name, gain: LV[name][0] * Math.pow(.8, crowd), wet: LV[name][1]}); K.fxv.add(v); build(v, FX[name], o);
    if (own(BIG, name)) for (const g of [K.mus.gain, K.musWet.gain]){ glide(g, BIG[name][1], t, .08); g.setTargetAtTime(1, t + BIG[name][0], .8); } return v;
  }
  function notes(name, chord, o){ if (!own(FX, name) || !own(CH, chord)) return []; const out = heard = []; try { chordAt = () => CH[chord]; V = {t: 0}; FX[name](o || {}); } finally { V = heard = null; } return out; }      // which notes an effect would play over a chord

  // ---------- the live side ----------
  const TICK = 200, AHEAD = 1;                               // music is handed over this far ahead (s) from a coarse timer (ms); effects at once
  let ctx = null, K = null, P = null, held = false, paused = false, mood = null, fxOn = true, musOn = true, timer = 0, warm = 0, tried = 0, stuckAt = 0, stuckCt = -1, bad = 0, nudges = 0, nudging = 0, ready = false, seed0 = 0;
  const AC = () => W.AudioContext || W.webkitAudioContext, hidden = () => !!(DOC && DOC.hidden), still = () => held || paused || hidden() || !(fxOn || musOn);
  const session = t => { try { if (W.navigator && navigator.audioSession) navigator.audioSession.type = t; } catch (_) {} };
  const safe = f => (...a) => { try { return f(...a); } catch (_) { V = null; heard = null; } };
  function tick(){ if (!P) return; if (!K.off && ctx.state === 'running') P.fill(ctx.currentTime, ctx.currentTime + AHEAD); if (!P.busy()){ sweep(K, ctx.currentTime); for (const v of K.all) if (v.mus) return; clearInterval(timer); timer = 0; } }      // the timer stays until the water has faded and is put away
  function band(tau){                                        // let the player know what is wanted, and keep its clock going while it has something to do
    const want = musOn && !K.off ? mood : null; if (!want && P.want) P.stop(tau || .22); P.want = want; if (want && ctx.state === 'running') P.live ? P.fill(ctx.currentTime, ctx.currentTime + AHEAD) : setTimeout(safe(tick), 25); if ((want || P.busy()) && !timer) timer = setInterval(safe(tick), TICK);
  }
  function warmUp(){                                         // the instruments, one at a time in the gaps, so that no tap waits for them. Needs no context
    if (warm) return; const all = every(); warm = 1; const one = safe(() => { if (!(fxOn || musOn) || hidden()){ setTimeout(one, 1500); return; } let id; while ((id = all.shift()) && (bufs[id] || raw[id])); if (id){ setTimeout(one, 30); wave(id); } else warm = 2; }); setTimeout(one, 300);
  }
  function resume(){ tried = ms(); quiet(ctx.resume()); if (!nudging) nudging = setTimeout(safe(function again(){ nudging = 0; if (!ctx || still() || ctx.state === 'running' || ctx.state === 'closed' || ++nudges > 40) return; quiet(ctx.resume()); nudging = setTimeout(safe(again), 1500); }), 1500); }      // after a phone call nobody may touch the screen for a while: ask again now and then
  function sync(){                                           // run or suspend, whichever is called for now
    if (!ctx) return; const g = K.master.gain, t = ctx.currentTime;
    if (!still()){
      if (K.off){ K.off = false; g.cancelScheduledValues(0); g.setValueAtTime(0, t); g.linearRampToValueAtTime(1, t + .05); }
      if (ctx.state !== 'running') resume(); band();
    } else if (!K.off){
      K.off = true; g.cancelScheduledValues(0); g.setValueAtTime(0, t); P.clear(); P.want = null; for (const v of K.all) free(v); K.src = []; for (const n of [K.mus.gain, K.musWet.gain]){ n.cancelScheduledValues(0); n.setValueAtTime(1, t); } clearInterval(timer); timer = 0; quiet(ctx.suspend());
    }
  }
  function open(from){                                       // a new context: the first time, or when the old one can't be woken any more
    session('ambient');                                      // mixes with the player's own music and obeys the silent switch
    const c = ctx = new (AC())(); K = kit(c, false, true); seed0 = seed0 || 1 + Math.floor(Math.random() * 1e6); P = player(K, seed0, from); clearInterval(timer); timer = 0; bad = 0; stuckCt = -1;
    const s = c.createBufferSource(); s.buffer = c.createBuffer(1, 1, c.sampleRate); s.connect(c.destination); s.start(0);      // older iPhones want a sound inside the tap
    c.onstatechange = safe(() => { if (c !== ctx) return; if (c.state === 'running'){ nudges = 0; K.off ? quiet(c.suspend()) : band(); } else if (!K.off && c.state !== 'closed' && !still()) resume(); });      // a quick hold and release can finish out of order
  }
  function unlock(){
    if (held || paused || hidden() || !AC()) return; const now = ms(); nudges = 0;
    if (ctx && ctx.state !== 'closed' && !K.off){           // after a phone call an iPhone can say "running" with its clock stopped, or never wake at all
      const ct = ctx.currentTime, moved = ct !== stuckCt; if (moved){ stuckCt = ct; stuckAt = now; bad = 0; } else if (now - stuckAt > 700){ bad++; stuckAt = now; if (ctx.state === 'running'){ const c = ctx; quiet(c.suspend().then(() => c !== ctx || K.off ? 0 : c.resume())); } }
      if (bad >= 3){ const old = ctx, from = P.where(); old.onstatechange = null; try { P.clear(); quiet(old.close()); } catch (_) {} open(from); }
    }
    if (!ctx) open(); else if (ctx.state === 'closed') open(P.where()); sync();
  }
  function play(name, o){
    if (!ctx || K.off || !fxOn || !own(FX, name)) return; if (ctx.state !== 'running' && ms() - tried > 600) return;      // it wouldn't sound soon: drop it
    sweep(K, ctx.currentTime); fire(K, name, ctx.currentTime + .004, o && typeof o === 'object' ? o : {}, P.chord);
  }
  function dry(){ const g = K.ret.gain, t = ctx.currentTime; glide(g, 0, t, .004); g.setTargetAtTime(1, t + 1.9, .25); }      // the echo of what was just switched off goes too
  function hold(v){ v = !!v; if (v === held) return; held = v; if (!v) session('ambient'); sync(); }
  function pause(v){ paused = !!v; sync(); }
  function on(v){ fxOn = !!v; if (ctx && !fxOn && K.fxv.size){ for (const x of [...K.fxv]) cutoff(x, ctx.currentTime); dry(); for (const g of [K.mus.gain, K.musWet.gain]) glide(g, 1, ctx.currentTime, .2); } sync(); }
  function musicOn(v){ musOn = !!v; if (ctx && !K.off && !musOn && P.busy()){ band(.004); dry(); } sync(); }
  function music(m){ m = m || null; if (m && !own(MOOD, m)) return; mood = m; if (ctx && !K.off) band(); }
  function init(){
    if (ready || !DOC) return; ready = true; const go = safe(unlock), look = safe(sync), O = {capture: true, passive: true};
    for (const e of ['pointerup', 'touchend', 'click', 'keydown']) DOC.addEventListener(e, go, O); DOC.addEventListener('visibilitychange', look); W.addEventListener('pagehide', look); W.addEventListener('pageshow', look); if (AC()) warmUp();
  }
  function render(what, seconds, o){                         // the same code path as the live side, into memory
    const OC = W.OfflineAudioContext || W.webkitOfflineAudioContext; o = o || {}; const r = o.rate || 44100, n = Math.ceil(num(seconds, 2, .05, 3000) * r), lead = .3, z = Math.round(lead * r), end = lead + n / r;      // the limiter needs a moment to settle
    const none = () => { const a = new Float32Array(n); return {L: a, R: a, a, peak: 0, log: [], most: 0}; };
    try {
      const c = new OC(o.mono ? 1 : 2, n + z, r), k = kit(c, o.raw), P = player(k, o.seed || 1, o.from, o.dry), changes = [], hits = []; P.keep = true; k.trace = o.trace ? [] : null;
      for (const p of String(what).split('+')) if (p.startsWith('music:')){ p.slice(6).split('>').forEach(x => { const [m, t] = x.split('@'); if (own(MOOD, m)) changes.push([+(t || 0) + lead, m]); }); } else { const [x, t] = p.split('@'); if (own(FX, x)) hits.push([+(t || 0) + lead, x]); }
      hits.sort((a, b) => a[0] - b[0]); if (!changes.length && !hits.length) return Promise.resolve(none()); const step = hits.length ? .1 : .5;
      const fill = t => { for (const [at, m] of changes) if (at <= t + 1e-6) P.want = m; if (changes.length) P.fill(t, Math.min(end, t + AHEAD)); else sweep(k, t); while (hits.length && hits[0][0] < t + step - 1e-6){ const h = hits.shift(); fire(k, h[1], h[0], o, changes.length ? P.chord : o.chord && CH[o.chord] ? () => CH[o.chord] : null); } if (o.watch) o.watch(t - lead, {voices: k.all.size, src: k.src.length, queue: P.queue(), bars: P.bars, next: P.next() - lead, most: k.most, lost: k.lost, nodes: nodes(k.all)}); };
      if (changes.length){ P.want = changes[0][1]; P.fill(lead - .06, lead + AHEAD); const g = k.master.gain; g.setValueAtTime(1, Math.max(lead, end - 1.4)); g.linearRampToValueAtTime(0, end - .02); }
      fill(lead); for (let t = Math.ceil((lead + .05) / step) * step; t < end; t += step) quiet(c.suspend(t).then(() => { try { fill(t); } finally { c.resume(); } }));
      return c.startRendering().then(b => { const x = b.getChannelData(0).subarray(z), y = o.mono ? x : b.getChannelData(1).subarray(z), a = o.mono ? x : new Float32Array(n); let pk = 0; for (let i = 0; i < n; i++){ if (!o.mono) a[i] = (x[i] + y[i]) / 2; pk = Math.max(pk, Math.abs(x[i]), Math.abs(y[i])); } return {L: x, R: y, a, peak: pk, most: k.most, lost: k.lost, lostFx: k.lostFx || 0, left: k.all.size, trace: k.trace && k.trace.map(x => [x[0] - lead, x[1], x[2], x[3]]), log: P.log().map(e => ({t: e.t - lead, mood: e.mood, s: e.s, b: e.b, k: e.k, h: e.h, ch: e.ch.map(c => c.n), change: e.change}))}; }, none);
    } catch (_) { V = null; return Promise.resolve(none()); }
  }
  const nodes = s => { let n = 0; for (const v of s) n += v.n.length; return n; };
  const stats = () => { const t = ctx ? ctx.currentTime : 0; return {state: ctx ? ctx.state : 'none', held, paused, mood, playing: P && P.live ? P.live.mood : null, at: P ? P.at() : '', bars: P ? P.bars : 0, fx: K ? [...K.fxv].filter(v => v.end > t).length : 0, sources: K ? K.src.filter(x => x.s <= t && x.z > t).length : 0, most: K ? K.most : 0, lost: K ? K.lost : 0, nodes: K ? nodes(K.all) : 0, timer: !!timer, late, warm}; };
  return {names, moods: Object.keys(MOOD), init: safe(init), unlock: safe(unlock), play: safe(play), music: safe(music), on: safe(on), musicOn: safe(musicOn), hold: safe(hold), pause: safe(pause),
    render, stats, score, notes, levels: LV, mix: {MIX, MOOD, BED}, bank: id => own(BANK, String(id).split('@')[0]) ? BANK[id.split('@')[0]].make(+id.split('@')[1]) : null, banks: every, tunes: {PHR, BAR, CH, form, CLOSE}, beat: Q, bar: BARS};
})();
