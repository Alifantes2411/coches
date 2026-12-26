# Hace cantar a una voz de piper: saca los fonemas con su duración, coloca cada sílaba en su nota y pone el tono de la melodía, con su portamento, su vibrato y sus quiebros.
import os, re, unicodedata, warnings; warnings.filterwarnings('ignore')
import numpy as np, pyworld as pw
from scipy.signal import resample_poly
from piper_tts import PiperVoice, SynthesisConfig
VOCES = os.environ.get('VOCES', 'voz'); FS = 22050; PASO = 5.0; _v = {}; _c = {}
VOC = set('aeiouɛɔ'); SONORO = set('aeiouɛɔmnɲŋlʎɾrjwβðɣbdɡʝ') | {'ɪ', 'ʊ'}; GRUPO = {'pɾ', 'bɾ', 'tɾ', 'dɾ', 'kɾ', 'ɡɾ', 'fɾ', 'pl', 'bl', 'kl', 'ɡl', 'fl', 'βɾ', 'ðɾ', 'ɣɾ', 'βl', 'ɣl', 'tʃ', 'dʒ'}
def voz(n):
    if n not in _v: _v[n] = PiperVoice.load(f'{VOCES}/{n}.onnx', include_alignments=True)
    return _v[n]
def analiza(texto, n, lento=1.6):
    """Fonemas con su tramo y el análisis de la voz, guardado para no repetirlo."""
    k = (texto, n, lento)
    if k in _c: return _c[k]
    au, al, t = [], [], 0
    for ch in voz(n).synthesize(texto, SynthesisConfig(length_scale=lento, noise_scale=.45, noise_w_scale=.4), include_alignments=True):
        au.append(ch.audio_float_array); q = t
        for p in ch.phoneme_alignments or []: al.append([p.phoneme, q / FS, (q + p.num_samples) / FS]); q += p.num_samples
        t += len(ch.audio_float_array)
    x = np.concatenate(au).astype(np.float64); f, tt = pw.harvest(x, FS, f0_floor=65, f0_ceil=420, frame_period=PASO); sp = pw.cheaptrick(x, f, tt, FS); ap = pw.d4c(x, f, tt, FS); _c[k] = (al, f, sp, ap); return _c[k]
def silabas(al):
    """[(tramo de consonantes, tramo de vocal, tramo de cola, tónica)]"""
    F, ac = [], False
    for p, a, b in al:
        if p in 'ˈ': ac = True; continue
        if not p.strip() or p in '_^$ˌː.,;!?¡¿-|ʲ' or p == '͡' or unicodedata.combining(p[0]):
            if F: F[-1][2] = b if p in 'ː͡' or unicodedata.combining((p or ' ')[0]) else F[-1][2]
            if p == ' ' and F: F[-1][4] = True
            continue
        F.append([p, a, b, ac and p[0] in VOC, False]); ac = ac and p[0] not in VOC
    S, on = [], []
    i = 0
    while i < len(F):
        p = F[i]
        if p[0][0] in VOC:
            j = i + 1; fin = p[2]
            while j < len(F) and F[j][0] in ('ɪ', 'ʊ', 'j', 'w') and not (j + 1 < len(F) and F[j + 1][0][0] in VOC): fin = F[j][2]; j += 1
            if not on and S and not S[-1]['cola'] and F[i - 1][4] and not (p[3] and S[-1]['ton']): S[-1]['v'][1] = fin; S[-1]['ton'] |= p[3] # sinalefa
            else: S.append({'on': on, 'v': [p[1], fin], 'cola': [], 'ton': p[3]})
            on = []; k = j
            while k < len(F) and F[k][0][0] not in VOC: k += 1
            C = F[j:k]
            if k >= len(F): S[-1]['cola'] = C; break
            n = 0 if not C else 1
            while n and n < len(C) and (C[-n][0] in 'jw' or C[-n - 1][0] + C[-n][0] in GRUPO): n += 1
            S[-1]['cola'] = C[:len(C) - n]; on = C[len(C) - n:]; i = k
        else: on.append(p); i += 1
    return S
def cuenta(texto, n): return [s['ton'] for s in silabas(analiza(texto, n)[0])]
def canta(texto, n, notas, formante=1.0, brillo=0, aire=0):
    """notas: [(inicio s, duración s, [tonos midi])] por sílaba. Devuelve (audio a 44100, segundo en que empieza)."""
    al, f0, sp, ap = analiza(texto, n); S = silabas(al); assert len(S) == len(notas), (texto, len(S), len(notas)); K = []; ini = None
    for k, (s, (t, d, P)) in enumerate(zip(S, notas)):
        c0 = s['on'][0][1] if s['on'] else s['v'][0]; lc = s['v'][0] - c0; prev = notas[k - 1][0] + notas[k - 1][1] if k else -9; hueco = t - (notas[k - 1][0] if k else -9); lc2 = min(lc * .62, hueco * .42)
        if k == 0: ini = t - lc2 - .02; K.append((ini, c0 - .02))
        cola = s['cola']; lq = (cola[-1][2] - cola[0][1]) if cola else 0; sig = notas[k + 1] if k + 1 < len(S) else None; T1 = t + d
        if sig is not None: s2 = S[k + 1]; lc3 = (s2['v'][0] - s2['on'][0][1]) if s2['on'] else 0; T1 = min(T1, sig[0] - min(lc3 * .62, (sig[0] - t) * .42)) if sig[0] - T1 < .12 else T1
        lq2 = min(lq * .62, (T1 - t) * .35); K.append((t, s['v'][0])); vs, ve = s['v']; a = min(.05, (ve - vs) * .3, (T1 - lq2 - t) * .3); K.append((t + a, vs + a)); K.append((T1 - lq2 - a * .6, ve - a * .6)); K.append((T1 - lq2, ve))
        if cola: K.append((T1, cola[-1][2]))
        if sig is not None and sig[0] - T1 > .15: K.append((T1 + .03, (cola[-1][2] if cola else ve) + .01)); K.append((T1 + .031, -1)); s2 = S[k + 1]; q = s2['on'][0][1] if s2['on'] else s2['v'][0]; K.append((sig[0] - min((s2['v'][0] - q) * .62, .2) - .01, -1)); K.append((sig[0] - min((s2['v'][0] - q) * .62, .2) - .009, q))
    fin = K[-1][0] + .09; K.append((fin, K[-1][1] + .05)); K = [K[0]] + [b for a, b in zip(K, K[1:]) if b[0] > a[0] + 1e-4]; kt, ks = np.array(K).T
    N = int((fin - ini) * 1000 / PASO) + 1; T = ini + np.arange(N) * PASO / 1000; src = np.interp(T, kt, ks); mudo = src < 0; I = np.clip(src * 1000 / PASO, 0, len(f0) - 1); i0 = np.floor(I).astype(int); i1 = np.minimum(i0 + 1, len(f0) - 1); w = (I - i0)[:, None]
    Sp = np.exp(np.log(sp[i0] + 1e-16) * (1 - w) + np.log(sp[i1] + 1e-16) * w); Ap = ap[i0] * (1 - w) + ap[i1] * w; voz_ = (f0[i0] > 0)
    tr = [(a, b) for p, a, b in al if p[0] in SONORO]
    for a, b in tr: voz_ |= (src > a + .008) & (src < b - .008)
    m = np.zeros(N); m[:] = notas[0][2][0]
    for t, d, P in notas:
        n = len(P); fin_ = d * .30 if n > 1 and d > .5 else 0; q = min(.13, (d - fin_) / (n + .6)); base = d - fin_ - q * (n - 1 - (fin_ > 0)) # la primera se sostiene, las de en medio son el quiebro y la última reposa
        for j, p in enumerate(P): m[T >= t - .015 + (base + q * (j - 1) if j else 0)] = p
    h = np.hanning(9); m = np.convolve(np.pad(m, 4, 'edge'), h / h.sum(), 'valid')
    for t, d, P in notas:
        if d > .42: r = np.clip((T - t - .22) / .35, 0, 1) * ((T < t + d + .05) & (T > t)); m = m + r * .24 * np.sin(2 * np.pi * 5.4 * (T - t))
    F = np.where(voz_, 440 * 2 ** ((m - 69) / 12), 0.0)
    if formante != 1: fr = np.arange(Sp.shape[1]) / formante; g = np.clip(fr, 0, Sp.shape[1] - 1); a = np.floor(g).astype(int); b = np.minimum(a + 1, Sp.shape[1] - 1); u = g - a; Sp = Sp[:, a] * (1 - u) + Sp[:, b] * u; Ap = Ap[:, a] * (1 - u) + Ap[:, b] * u
    if aire: Ap = np.clip(Ap + aire, 0, 1)
    y = pw.synthesize(F, Sp.copy(order='C'), Ap.copy(order='C'), FS, PASO); g = np.where(mudo, 0, 1.0); g = np.convolve(np.pad(g, 3, 'edge'), np.ones(7) / 7, 'valid'); n_ = np.arange(len(y)) / FS * 1000 / PASO; y = y * np.interp(n_, np.arange(N), g); r = int(.008 * FS); y[:r] *= np.linspace(0, 1, r); r = int(.05 * FS); y[-r:] *= np.linspace(1, 0, r)
    # cada sílaba, a un nivel parecido
    e = np.sqrt(np.convolve(y ** 2, np.ones(1100) / 1100, 'same') + 1e-9); y = y / np.maximum(e, .012) ** .55; return resample_poly(y, 2, 1), ini
