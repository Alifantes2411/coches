# El estudio: percusión sintetizada, guitarra y demás instrumentos con la fuente de sonidos FluidR3 (licencia MIT), voces de canto.py, mezcla y máster.
import os, struct, subprocess, tempfile, zlib
import numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, fftconvolve, lfilter
import canto
SR = 44100; SF2 = os.environ.get('SF2', '/usr/share/sounds/sf2/FluidR3_GM.sf2'); TAU = 2 * np.pi; R = np.random.default_rng(1)
VOZ = {'dani': 'es_ES-davefx-medium', 'leo': 'es_MX-ald-medium'}
def filt(x, tipo, f, o=2): return sosfilt(butter(o, f, tipo, fs=SR, output='sos'), x, axis=0)
def env(n, d, a=.001): t = np.arange(n) / SR; return np.minimum(1, t / a) * np.exp(-t / d)
def ruido(s): return R.standard_normal(int(s * SR))
def bombo(f0=165, f1=47, d=.16, s=.42): t = np.arange(int(s * SR)) / SR; y = np.sin(TAU * (f1 * t + (f0 - f1) * .028 * (1 - np.exp(-t / .028)))) * env(len(t), d); y[:300] += filt(ruido(300 / SR), 'high', 1500) * np.linspace(.35, 0, 300); return np.tanh(y * 1.7)
def caja(tono=205, d=.085, br=.8): n = int(.26 * SR); t = np.arange(n) / SR; return np.tanh(1.5 * (np.sin(TAU * tono * t * (1 + .25 * np.exp(-t / .012))) * env(n, .045) * .8 + filt(filt(R.standard_normal(n), 'high', 900), 'low', 9000) * env(n, d) * .55 * br))
def rim(): n = int(.09 * SR); t = np.arange(n) / SR; return (np.sin(TAU * 1720 * t) + .7 * np.sin(TAU * 830 * t)) * env(n, .013) + filt(R.standard_normal(n), 'high', 3000) * env(n, .006) * .4
def hat(d=.022): n = int(max(.05, d * 6) * SR); return filt(R.standard_normal(n), 'high', 7200, 4) * env(n, d)
def shaker(): n = int(.10 * SR); t = np.arange(n) / SR; return filt(R.standard_normal(n), 'band', [4200, 11000]) * np.sin(np.pi * np.clip(t / .075, 0, 1)) ** 2
def palma(cl=1): # palma de flamenco: varias manos casi a la vez, clara o sorda
    n = int(.16 * SR); y = np.zeros(n)
    for _ in range(3): k = int(R.uniform(0, .010) * SR); f = R.uniform(1500, 2300) if cl else R.uniform(620, 900); b = filt(R.standard_normal(n), 'band', [f * .72, f * 1.5]) * env(n, R.uniform(.010, .016) if cl else .020, .0006) + filt(R.standard_normal(n), 'high', 3500) * env(n, .004) * (.35 if cl else .08); y[k:] += b[:n - k] * R.uniform(.7, 1)
    return y
def chasquido(): n = int(.22 * SR); y = np.zeros(n); r = filt(R.standard_normal(n), 'band', [900, 6500]); [y.__iadd__(np.concatenate([np.zeros(k), (r * env(n, .007))[:n - k]])) for k in (0, 440, 900)]; y[1250:] += (r * env(n, .055))[:n - 1250] * .9; return y
def cajon(slap=0): n = int(.28 * SR); t = np.arange(n) / SR; return (filt(R.standard_normal(n), 'band', [450, 5200]) * env(n, .032) * .9 + np.sin(TAU * 240 * t) * env(n, .04) * .5) if slap else np.tanh(1.6 * np.sin(TAU * (74 * t + 1.1 * (1 - np.exp(-t / .02)))) * env(n, .10)) + filt(R.standard_normal(n), 'low', 700) * env(n, .015) * .5
def conga(f=210, ab=1): n = int(.35 * SR); t = np.arange(n) / SR; return np.sin(TAU * (f * t + 1.2 * (1 - np.exp(-t / .015)))) * env(n, .11 if ab else .03) + filt(R.standard_normal(n), 'band', [900, 3500]) * env(n, .008) * .4
def plato(): n = int(2.2 * SR); return filt(R.standard_normal(n), 'high', 4200) * env(n, .55, .002)
def subida(s): n = int(s * SR); t = np.linspace(0, 1, n); x = R.standard_normal(n); return (filt(x, 'high', 5200) * t + filt(x, 'band', [900, 3000]) * t ** 2 * .7) * t ** 2
def grave(m, s, desde=None, sucio=1.8): # 808
    n = int((s + .05) * SR); t = np.arange(n) / SR; f = 440 * 2 ** ((m - 69) / 12); g = np.full(n, f) if desde is None else f + (440 * 2 ** ((desde - 69) / 12) - f) * np.exp(-t / .035); y = np.sin(TAU * np.cumsum(g) / SR); y = np.tanh(y * sucio) + .16 * np.tanh(3 * np.sin(2 * TAU * np.cumsum(g) / SR)); e = np.minimum(1, t / .004) * np.exp(-t / .9); k = int(.045 * SR); e[-k:] *= np.linspace(1, 0, k); return y * e
def pulsado(m, s, br=1.): # sintetizador pulsado
    n = int((s + .25) * SR); t = np.arange(n) / SR; y = 0
    for c in (-.07, .06): f = 440 * 2 ** ((m + c - 69) / 12); p = f * t % 1; y = y + 2 * p - 1 + (.5 * np.sign(p - .5))
    a = filt(y, 'low', 1100 * br); b = filt(y, 'low', 5200 * br); e = np.exp(-t / .07); return (b * e + a * (1 - e)) * env(n, .22) * .5

# ---------- fuente de sonidos ----------
def midi(N, prog, bpm=120, canal=0, bend=()):
    ev = []
    for t, d, n, v in N: a = max(0, int(t * 960)); ev += [(a, 1, bytes([0x90 | canal, int(n), int(max(1, min(127, v)))])), (max(a + 1, int((t + d) * 960)), 0, bytes([0x80 | canal, int(n), 0]))]
    ev.sort(key=lambda e: (e[0], e[1])); out = b'\x00\xff\x51\x03' + struct.pack('>I', 500000)[1:] + bytes([0, 0xC0 | canal, prog]); q = 0
    def vl(x): b = [x & 127]; x >>= 7; \
        [b.append(x >> 7 * i & 127 | 128) for i in range((x.bit_length() + 6) // 7)]; return bytes(b[::-1])
    for a, _, m in ev: out += vl(a - q) + m; q = a
    out += vl(1920) + b'\xff\x2f\x00'; return b'MThd' + struct.pack('>IHHH', 6, 0, 1, 480) + b'MTrk' + struct.pack('>I', len(out)) + out
def toca(N, prog, dur, canal=0): # N: [(segundo, duración, nota, fuerza)]
    y = np.zeros((int(dur * SR), 2))
    if not N: return y
    with tempfile.TemporaryDirectory() as d:
        open(d + '/a.mid', 'wb').write(midi(N, prog, canal=canal)); subprocess.run(['fluidsynth', '-ni', '-q', '-R', '0', '-C', '0', '-g', '0.7', '-r', str(SR), '-F', d + '/a.wav', SF2, d + '/a.mid'], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); x = sf.read(d + '/a.wav')[0]
    n = min(len(x), len(y)); y[:n] = x[:n]; return y

# ---------- armonía ----------
NOTA = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}; ESC = [0, 2, 3, 5, 7, 8, 10]
def acorde(s): r = NOTA[s[0]]; q = s[1:]; r += q.count('#') - (1 if q.startswith('b') else 0); q = q.lstrip('#b'); return r % 12, [0, 3, 7] + [10] * (q == 'm7') if q.startswith('m') else [0, 4, 7] + [10] * (q == '7')
def clases(s): r, I = acorde(s); return {(r + i) % 12 for i in I}
def grado(d, tono): h = d.count('h') - d.count('b'); k = int(d.strip('hb')) - 1; return tono + 12 * (k // 7) + ESC[k % 7] + h
def ajusta(m, ac): C = clases(ac); return min((m + k for k in (0, -1, 1, -2, 2, 3) if (m + k) % 12 in C), key=lambda q: abs(q - m), default=m)
def cuerdas(ac): # postura de guitarra: en cada cuerda, el primer traste que cae en el acorde
    C, r = clases(ac), acorde(ac)[0]; L = [next((o + f for f in range(5) if (o + f) % 12 in C), None) for o in (40, 45, 50, 55, 59, 64)]; i = next(i for i, n in enumerate(L) if n % 12 == r); return L[i:]

# ---------- ritmos de la letra ----------
FLOW = {'dos': [2], 'tres': [3, 3, 2], 'sinc': [2, 1, 2, 1, 2], 'semi': [1, 1, 2], 'lento': [2, 2, 3, 1]}
def ritmo(ton, flow, fin=16, tope=30):
    """Pasos (semicorcheas, dentro de dos compases) de cada sílaba: la última tónica cae en `fin` y las demás se colocan hacia atrás."""
    n = len(ton); L = max((i for i, t in enumerate(ton) if t), default=n - 1); L = L if n - L <= 3 else n - 1; G = [FLOW[flow][i % len(FLOW[flow])] for i in range(L)]; cabe = fin + 3
    i = 0
    while sum(G) > cabe and max(G) > 1: j = max(range(len(G)), key=lambda q: (G[q], -((q * 7 + i) % len(G)))); G[j] -= 1; i += 1
    P = [fin - sum(G[i:]) for i in range(L)] + [fin]; q = fin
    for _ in range(n - L - 1): q += 2 if fin + 3 * (n - L - 1) > 24 else 3; P.append(q)
    D = [b - a for a, b in zip(P, P[1:])] + [min(8, tope - P[-1])]; return P, D

CUENTA = [0, 0] # pasos cantados y pasos en notas del acorde
class Pista:
    def __init__(s, dur): s.x = np.zeros((int(dur * SR), 2))
    def pon(s, y, t, g=1., pan=0.):
        i = int(t * SR); y = y if y.ndim == 2 else np.column_stack([y * np.cos((pan + 1) * np.pi / 4), y * np.sin((pan + 1) * np.pi / 4)]) * 1.2
        if i < 0: y = y[-i:]; i = 0
        n = min(len(y), len(s.x) - i)
        if n > 0: s.x[i:i + n] += y[:n] * g
def sala(d, corte=6500, pre=.018): n = int(d * 1.6 * SR); y = np.column_stack([filt(filt(R.standard_normal(n), 'low', corte), 'high', 260) for _ in 'lr']) * np.exp(-np.arange(n) / SR / (d / 3))[:, None]; y = np.concatenate([np.zeros((int(pre * SR), 2)), y]); return y / np.sqrt((y ** 2).sum(0)).mean()
def reverb(x, ir): return np.column_stack([fftconvolve(x[:, c], ir[:, c])[:len(x)] for c in (0, 1)])
def eco(x, t, fb=.36, n=5):
    y = np.zeros_like(x); z = x
    for k in range(1, n): z = filt(filt(z, 'low', 4200), 'high', 350); i = int(t * k * SR); q = z * fb ** k * 1.6; q = q if k % 2 else q[:, ::-1]; y[i:] += (q * ([1, .45] if k % 2 else [1, .45][::-1]))[:len(y) - i]
    return y
def compr(x, umbral=-20, ratio=3., at=.005, rel=.12):
    e = np.abs(x).max(1); k = 64; m = len(e) // k * k; p = e[:m].reshape(-1, k).max(1); a = np.exp(-k / SR / at); r = np.exp(-k / SR / rel); s = 0.; o = np.empty(len(p))
    for i, v in enumerate(p): s = a * s + (1 - a) * v if v > s else r * s + (1 - r) * v; o[i] = s
    db = 20 * np.log10(o + 1e-6); g = 10 ** (np.minimum(0, (umbral - db) * (1 - 1 / ratio)) / 20); return x * np.interp(np.arange(len(x)), np.arange(len(p)) * k + k / 2, g)[:, None]
def nivel(x, db): # nivel medio de lo que suena, sin contar los silencios
    q = x[:len(x) // 2205 * 2205].reshape(-1, 2205, 2); p = (q ** 2).mean((1, 2)); p = p[p > p.max() * .01] if p.max() > 0 else p; return x * (10 ** (db / 20) / np.sqrt(p.mean() + 1e-12)) if len(p) else x

def produce(c, salida, solo=None):
    """Monta una canción entera a partir de su ficha (ver letras.py)."""
    global R; R = np.random.default_rng(zlib.crc32(c['id'].encode())); bpm = c['bpm']; paso = 60 / bpm / 4; comp = paso * 16; tono = c['tono']; g = c['ritmo']; corto = bpm < 88; sw = c.get('swing', 0)
    F = [('intro', 4), ('V1', 8), ('P', 4), ('C', 8), ('hook', 4), ('V2', 8)] + ([] if corto else [('P', 4)]) + [('C', 8), ('puente', 4), ('C', 8), ('fin', 4)]; nb = sum(n for _, n in F); dur = nb * comp + 3; T = lambda b, s=0: b * comp + (s + (sw if s % 2 == 1 else 0)) * paso
    vm = c.get('voz', 'dani'); v2 = 'leo' if vm == 'dani' else 'dani'; fm = c.get('formante', 1.0); P = {k: Pista(dur) for k in 'kick drums palmas bass gtr hook pad vox dobl adlib'.split()}; tir, K = Pista(dur), []; gt, hk, pd, bs, lead = [], [], [], [], []; secc = []
    prog = lambda s, b: (c['ac'] if s in ('V1', 'V2', 'intro') else c.get('acC', c['ac']))[b % len(c['ac'] if s in ('V1', 'V2', 'intro') else c.get('acC', c['ac']))]
    S = {'k': bombo(), 'k2': bombo(140, 44, .24, .6), 's': caja(), 's2': caja(180, .11, 1.1), 'r': rim(), 'cl': chasquido(), 'h': hat(), 'ho': hat(.09), 'sh': shaker(), 'cb': cajon(), 'cs': cajon(1), 'c1': conga(205), 'c2': conga(280), 'c3': conga(330, 0), 'pl': plato()}; PA = [palma(1) for _ in range(6)]; PS = [palma(0) for _ in range(6)]
    def linea(txt, con, b, s, coro, vuelta):
        ton = canto.cuenta(txt, VOZ[vm]); n = len(ton); Q, D = ritmo(ton, c['flow'][1 if coro else 0], 16 if n > 7 else 12); con = con.split(); N, H = [], []
        for k in range(n):
            tk = con[-1] if k == n - 1 else con[round(k * (len(con) - 2) / max(1, n - 2))] if len(con) > 1 else con[0]; ac = prog(s, b + (Q[k] // 16)); M = [grado(q, tono) for q in tk.split('~')]
            if D[k] >= 3 or Q[k] % 4 == 0 or len(M) > 1: M = [ajusta(M[0], ac)] + M[1:-1] + [ajusta(M[-1], ac)] * (len(M) > 1)
            CUENTA[0] += D[k]; CUENTA[1] += D[k] * ((M[0] % 12) in clases(ac))
            t = T(b) + Q[k] * paso + (sw * paso if Q[k] % 2 else 0); N.append((t, D[k] * paso * (.93 if k == n - 1 else 1), M)); H.append((t + .012, D[k] * paso * (.9 if k == n - 1 else 1), [ajusta(m + 4, ac) if ajusta(m + 4, ac) != m else m + 3 for m in M]))
        y, i = canto.canta(txt, VOZ[vm], N, fm); P['vox'].pon(y, i); u = int(max(0, (N[-1][0] - i)) * SR); P['adlib'].pon(y[u:] * np.minimum(1, np.arange(len(y) - u) / 900), N[-1][0], .8)
        if coro:
            if vuelta: y, i = canto.canta(txt, VOZ[vm], H, fm * 1.04); P['dobl'].pon(y, i, .75, -.7)
            if len(canto.cuenta(txt, VOZ[v2])) == n: y, i = canto.canta(txt, VOZ[v2], [(a + .018, d, m) for a, d, m in N], 1.0); P['dobl'].pon(y, i, .6, .7)
    def quejio(b, base=0): # el «ay» de entrada, con sus quiebros
        for k, (q, d, M) in enumerate(c.get('ay', [(0, 14, '5'), (16, 6, '6~5'), (24, 7, '5~4~3'), (32, 22, '4~5~4~3~2~3~2')])): ac = prog('intro', b + q // 16); M = [grado(m, tono) for m in M.split('~')]; M[0] = ajusta(M[0], ac); M[-1] = ajusta(M[-1], prog('intro', b + int(q + d * .75) // 16)); y, i = canto.canta('ay', VOZ[vm], [(T(b) + q * paso, d * paso * .95, M)], fm); P['vox'].pon(y, i, .8); P['adlib'].pon(y, i, .9)
    def grito(t, w, pan=0): n = len(canto.cuenta(w, VOZ[v2])); y, i = canto.canta(w, VOZ[v2], [(t + k * paso * 1.5, paso * (1.4 if k < n - 1 else 3), [tono + 7, tono + 5][-1:] if k else [tono + 7]) for k in range(n)], 1.02); P['adlib'].pon(y, i, .9, pan)
    def gancho(b, s, inst='hook', fza=92, oct=0):
        q = 0
        for tk in c['gancho'].split() * 4:
            d, l = tk.split('.'); l = int(l)
            if q >= 64: break
            if d != '-': m = grado(d, tono + 12 + oct); m = ajusta(m, prog(s, b + q // 16)) if l >= 3 else m; (hk if inst == 'hook' else lead).append((T(b) + q * paso + R.uniform(-.004, .004), l * paso * .95, m, fza + R.integers(-8, 8)))
            q += l
    def rasgueo(t, ac, v, abajo=1, largo=.4, n=6):
        L = cuerdas(ac); L = L if abajo else L[::-1][:4]; e = R.uniform(.009, .014) if abajo else .007
        for i, m in enumerate(L[-n:] if abajo else L): gt.append((t + i * e, largo, m, v - i * 2 + R.integers(-5, 5)))
    def falseta(b, bars, s): # guitarra de picado: baja por la escala con vueltas y descansa en el acorde
        m = grado('8', tono + 12); esc = sorted({tono + 12 * o + i for o in range(-1, 4) for i in ESC}); j = esc.index(m)
        for q in range(0, bars * 16):
            ac = prog(s, b + q // 16); r = q % 16
            if q % 32 >= 28 or (r in (3, 7, 11) and R.random() < .35): continue
            if r % 8 == 0: j = min(range(len(esc)), key=lambda k: abs(esc[k] - ajusta(esc[j], ac))); n = ajusta(esc[j], ac); l = 2
            else: j += [-1, -1, 1, -1, 2, -1, -1, 1][r % 8] if j > 9 else 1; j = max(8, min(len(esc) - 6, j)); n = esc[j]; l = 1
            lead.append((T(b) + q * paso, l * paso, n, 96 if r % 4 == 0 else 78 + R.integers(0, 10)))
            if r % 8 == 6: lead.append((T(b) + (q + .5) * paso, paso * .5, n + 1, 70))
    b = 0; vC = 0; vP = 0
    for idx, (s, n) in enumerate(F):
        secc.append((s, T(b))); lleno = s in ('C', 'hook'); suave = s in ('intro', 'puente'); fin = s == 'fin'
        if s in ('V1', 'V2'): [linea(c[s][k], c['mV'][k % len(c['mV'])], b + 2 * k, s, 0, 0) for k in range(4)]
        if s == 'P': [linea(c['P'][k], c['mP'][k % len(c['mP'])], b + 2 * k, s, vP, vP) for k in range(2)]; vP += 1
        if s == 'C': [linea(c['C'][k], c['mC'][k % len(c['mC'])], b + 2 * k, s, 1, vC) for k in range(4)]; vC += 1; grito(T(b, -5), c.get('grito', 'vamos'), .4) if vC > 1 else None
        if s in ('intro', 'puente'): quejio(b)
        if s == 'intro': falseta(b, 4, s) if c.get('falseta', 1) else gancho(b, s, 'lead', 84)
        if s in ('hook', 'fin'): gancho(b, s); grito(T(b, 28 if s == 'hook' else 24), c.get('grito2', 'ole'), -.4)
        if s == 'C': gancho(b, s, fza=66); gancho(b + 4, s, fza=70)
        if s == 'puente': gancho(b, s, 'lead', 80)
        if lleno: P['drums'].pon(S['pl'], T(b), .16, .2)
        if s in ('P', 'puente'): tir.pon(subida(comp * 2), T(b + n - 2), .10)
        for k in range(n):
            B = b + k; ac = prog(s, B if s not in ('C', 'V1', 'V2', 'P', 'hook') else b + k); ra, I = acorde(ac); r0 = 36 + (ra - 0) % 12; r0 = r0 - 12 if r0 > 43 else r0; ult = k == n - 1; corte = ult and s in ('V1', 'P', 'V2', 'puente')
            # batería
            hay = not suave and not fin or (fin and k < 3)
            pat = {'dembow': ([0, 4, 8, 12], [3, 6, 11, 14]), 'perreo': ([0, 4, 8, 12], [3, 6, 11, 14]), 'dembow2': ([0, 4, 8, 12], [3, 6, 10, 14]), 'trap': ([0, 7, 10], [8]), 'rumba': ([0, 6, 10], [4, 12]), 'tangos': ([0, 6, 8], [4, 12]), 'bachata': ([0, 8], [12]), 'moom': ([0, 4, 8, 12], [3, 6, 12]), 'afro': ([0, 6, 10], [4, 12])}[g]
            if hay:
                for q in pat[0]:
                    if corte and q >= 8: continue
                    if s in ('V1',) and k < 2 and q % 8: continue
                    t = T(B, q); y = S['cb'] if g in ('rumba', 'tangos', 'bachata') else S['k2'] if g == 'trap' else S['k']; P['kick'].pon(y, t, .9 if q % 8 == 0 else .8); K.append(t)
                for q in pat[1]:
                    if corte and q >= 11: continue
                    t = T(B, q); P['drums'].pon(S['cs'] if g in ('rumba', 'tangos', 'bachata') else S['s2'] if g == 'trap' else S['s'], t, R.uniform(.44, .5)); lleno and P['drums'].pon(S['cl'], t, .26 if g in ('trap', 'afro', 'rumba', 'tangos') else .16, -.15)
                    if g in ('dembow', 'dembow2', 'perreo', 'moom'): P['drums'].pon(S['r'], t, .16, .25)
                for q in range(16):
                    v = [1, .35, .6, .4][q % 4]
                    if g == 'trap': P['drums'].pon(S['h'], T(B, q), .15 * v if q % 2 else .15, .15); (k % 2 and q in (6, 14)) and [P['drums'].pon(S['h'], T(B, q) + j * paso / 3, .10, .15) for j in range(1, 6)]
                    elif g in ('rumba', 'bachata', 'tangos'): P['drums'].pon(S['sh'], T(B, q), .10 * v, .3); (q in (2, 7, 10, 15)) and P['drums'].pon(S['cs'], T(B, q), .09)
                    else: (q % 2 == 0 or lleno) and P['drums'].pon(S['sh'] if q % 4 != 2 else S['h'], T(B, q), .15 * v, .3); (lleno and q % 4 == 2) and P['drums'].pon(S['ho'], T(B, q), .055, -.3)
                if lleno or g in ('afro', 'bachata', 'rumba'): [P['drums'].pon(S[z], T(B, q), .12, pn) for q, z, pn in ((3, 'c3', .5), (6, 'c2', .5), (7, 'c2', .5), (11, 'c3', .5), (14, 'c1', .4), (15, 'c1', .4))]
                if g == 'bachata': [P['drums'].pon(S['c3'] if q % 4 else S['c2'], T(B, q), .16, -.4) for q in range(0, 16, 2)]
                if corte: [P['drums'].pon(S['s'] if g not in ('rumba', 'tangos') else S['cs'], T(B, 12 + j), .2 + .07 * j) for j in range(4)]
            # palmas
            if c.get('palmas', 1) and (lleno or suave or g in ('rumba', 'tangos') or fin):
                pt = {'rumba': [(0, 0), (3, 1), (4, 1), (6, 0), (7, 1), (10, 1), (12, 1), (14, 0)], 'tangos': [(4, 1), (6, 0), (8, 1), (10, 0), (12, 1), (14, 1)], 'bachata': [(4, 1), (12, 1)]}.get(g, [(2, 0), (4, 1), (7, 1), (10, 0), (12, 1), (15, 1)])
                for q, cl in pt: P['palmas'].pon((PA if cl else PS)[R.integers(6)], T(B, q) + R.uniform(-.004, .005), (.5 if cl else .4) * (.7 if suave else 1), -.45); (q % 4 == 0 and lleno) and P['palmas'].pon(PA[R.integers(6)], T(B, q) + .006, .4, .5)
            # bajo
            if hay or (suave and k > 1):
                pb = {'trap': [(0, 6, 0), (7, 3, 0), (10, 5, 0)], 'rumba': [(0, 5, 0), (6, 4, 7), (12, 3, 12)], 'tangos': [(0, 5, 0), (6, 3, 0), (10, 5, 7)], 'bachata': [(0, 6, 0), (8, 3, 7), (12, 3, 12)], 'moom': [(0, 3, 0), (3, 3, 0), (6, 5, 0), (12, 3, 7)], 'afro': [(0, 3, 0), (6, 3, 0), (10, 5, 7)]}.get(g, [(0, 3, 0), (3, 3, 0), (6, 2, 7), (8, 3, 0), (11, 3, 0), (14, 2, 12)] if lleno else [(0, 6, 0), (6, 2, 0), (8, 6, 0), (14, 2, 7)])
                for q, l, iv in pb:
                    if corte and q >= 11: continue
                    iv = -5 if iv == 7 and r0 + 7 > 48 else iv
                    if g in ('rumba', 'tangos', 'bachata'): bs.append((T(B, q), l * paso * .9, r0 + iv, 100 if q == 0 else 86))
                    else: P['bass'].pon(grave(r0 + iv, l * paso * .92, bs_[0] if (bs_ := P.get('_u')) and q in (0, 14) else None), T(B, q), .8); P['_u'] = [r0 + iv]
            # guitarra
            if fin and k == 3: rasgueo(T(B), ac, 104, 1, 2.6); P['kick'].pon(S['cb'], T(B), .9); P['palmas'].pon(PA[0], T(B), .6); continue
            if g in ('rumba', 'tangos') and not suave or c.get('gtr') == 'rumba' and lleno: # ventilador
                for q, ab, v, l in ((0, 1, 92, .3), (3, 0, 74, .16), (4, 1, 60, .05), (6, 0, 84, .2), (7, 1, 78, .16), (10, 0, 84, .24), (12, 1, 62, .05), (14, 0, 82, .2), (15, 1, 70, .1)): rasgueo(T(B, q) + R.uniform(-.003, .004), ac, v - (10 if s in ('V1', 'V2') else 0), ab, l * 1.2)
            else:
                L = cuerdas(ac); ar = {'bachata': [0, 2, 3, 4, 3, 2, 4, 3]}.get(g, [0, 3, 2, 4, 1, 3, 2, 4] if k % 2 else [0, 2, 3, 4, 3, 2, 3, 1]); v0 = 72 if s in ('V1', 'V2', 'P') else 80
                for i, a in enumerate(ar): gt.append((T(B, i * 2) + R.uniform(-.004, .006), paso * 3.4, L[min(a, len(L) - 1)] + (12 if g == 'bachata' and a > 1 else 0), v0 + (12 if i == 0 else 0) + R.integers(-6, 6)))
                if lleno or suave: rasgueo(T(B), ac, 86, 1, comp * .5); lleno and rasgueo(T(B, 11), ac, 74, 0, .25)
                if suave and k == n - 1: [rasgueo(T(B, 8) + j * paso * .5, ac, 60 + j * 4, j % 2 == 0, .12) for j in range(12)]
            if s in ('P', 'C', 'puente') or fin: [pd.append((T(B), comp * .98, 60 + (ra + i) % 12, 70)) for i in I]
        b += n
    # instrumentos
    P['gtr'].x += toca(gt, 24, dur) * [1, .62]; P['gtr'].x += toca(lead, 24, dur) * [.8, 1.25]; P['pad'].x += toca(pd, c.get('pad', 48), dur)
    if bs: P['bass'].x += toca(bs, c.get('bajo', 33), dur)
    if c.get('inst', 'syn') == 'syn': [P['hook'].pon(pulsado(m, d), t, v / 100, R.uniform(-.25, .25)) for t, d, m, v in hk]
    else: P['hook'].x += toca(hk, c['inst'], dur)
    P.pop('_u', None); X = {k: p.x for k, p in P.items()}
    # mezcla
    ir, ir2 = sala(1.7), sala(.55, 8000, .004); duck = np.ones(len(X['kick'])); 
    for t in K: i = int(t * SR); m = int(.16 * SR); w = 1 - .55 * np.exp(-np.arange(m) / SR / .05); duck[i:i + m] = np.minimum(duck[i:i + m], w[:len(duck) - i])
    v = filt(X['vox'], 'high', 110); v = v + .35 * filt(v, 'high', 3200, 1) + .10 * np.tanh(filt(v, 'high', 2600) * 5) - .25 * filt(v, 'band', [280, 520], 1); v = nivel(compr(nivel(v, -17), -22, 3.6), -16.5)
    d = filt(X['dobl'], 'high', 190); d = nivel(compr(nivel(d, -18), -24, 4), -25) if d.any() else d; a = nivel(filt(filt(X['adlib'], 'high', 320), 'low', 5200), -27) if X['adlib'].any() else X['adlib']
    ba = X['bass']; ba = filt(ba, 'high', 32); ba = nivel(np.tanh(nivel(ba, -12) * 1.5), -17.5) * duck[:, None]; gu = nivel(filt(X['gtr'], 'high', 120), -23 + c.get('dbG', 0)); h = nivel(filt(X['hook'], 'high', 220), -23.5 + c.get('dbH', 0)); pa = nivel(filt(X['pad'], 'high', 240), -32) * (.45 + .55 * duck[:, None])
    # con la voz delante, guitarra y gancho se apartan
    e = np.sqrt(lfilter([.0004], [1, -.9996], (v ** 2).mean(1))); ap = 1 - .34 * np.clip(e / .09, 0, 1); gu *= ap[:, None]; h *= ap[:, None]
    dr = nivel(X['drums'], -20.5); k = nivel(X['kick'], -15.5); pm = nivel(filt(X['palmas'], 'high', 350), -25)
    if solo == 'voz': sf.write(salida, v / abs(v).max() * .8, SR); return secc, dur
    if solo == 'pistas': np.savez(salida, voz=v.mean(1), dobl=d.mean(1), bajo=ba.mean(1), guitarra=gu.mean(1), gancho=h.mean(1), fondo=pa.mean(1), bombo=k.mean(1), bateria=dr.mean(1)); return secc, dur
    env_ = reverb(v * .17 + d * .35 + a * .3 + gu * .16 + h * .22 + pm * .25, ir) + reverb(dr * .18 + pm * .5 + gu * .15 + v * .06, ir2) + eco(a * .75 + h * .14, paso * 3) + eco(v * .07, paso * 4)
    mz = v + d + a * .35 + ba + gu + h + pa + dr + k + pm + env_ * .9 + tir.x; mz = filt(mz, 'high', 28); mz = compr(mz, -13, 2, .012, .15); f = int(2.2 * SR); mz[-f:] *= np.linspace(1, 0, f)[:, None] ** 1.5; mz = mz / np.percentile(np.abs(mz), 99.9) * .82; mz = np.tanh(mz * 1.25) / np.tanh(1.25)
    sf.write(salida, mz * .9, SR, subtype='FLOAT'); return secc, dur
