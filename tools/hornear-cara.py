# Hornea la cabeza de los pilotos: recorta la de la malla base de MakeHuman (CC0), junta sus deformaciones y pinta los mapas de piel, cejas, pelo y barba. python3 tools/hornear-cara.py <carpeta mpfb2 del paquete anny de PyPI>
import os, sys, gzip, json, collections, numpy as np
D = sys.argv[1].rstrip('/') + '/'; OUT = sys.argv[2] if len(sys.argv) > 2 else 'src/assets/cara'; M = .1  # decímetros a metros
V, T, F, g = [], [], collections.defaultdict(list), ''
for l in open(D + '3dobjs/base.obj'):
    p = l.split()
    if not p: continue
    if p[0] == 'v': V.append([float(x) for x in p[1:4]])
    elif p[0] == 'vt': T.append([float(x) for x in p[1:3]])
    elif p[0] == 'g': g = p[1]
    elif p[0] == 'f': F[g].append([[int(x or 0) - 1 for x in q.split('/')[:2]] for q in p[1:]])
V, T = np.array(V), np.array(T); C = np.array([0, 7.05, .35]); LOW = 5.48  # centro del mapa y por dónde se corta el cuello
def body(f):
    c = V[[q[0] for q in f]].mean(0); t = T[[q[1] for q in f]].mean(0)
    if t[0] > .75 and t[1] < .15: return c[2] > .6  # del interior de la boca, lo que se asoma entre los labios
    return c[1] > LOW and np.hypot(c[0], c[2] - .1) < (1.9 if c[1] > 5.85 else .84)
skin = [[q[0] for q in f] for f in F['body'] if body(f)]
eyes = [[[q[0] for q in f] for f in F[f'helper-{s}-eye']] for s in 'lr']; lash = [[(q[0], q[1]) for q in f] for s in 'lr' for k in '12' for f in F[f'helper-{s}-eyelashes-{k}']]
# ---- una vuelta de Catmull-Clark: la malla queda lisa también de cerca. Se guarda como mezcla de vértices para aplicarla igual a las deformaciones
def subdivide(faces):
    vs = sorted({v for f in faces for v in f}); ix = {v: i for i, v in enumerate(vs)}; Q = [[ix[v] for v in f] for f in faces]; n = len(vs); E = {}; fv = collections.defaultdict(list); ev = collections.defaultdict(list)
    for fi, f in enumerate(Q):
        for a, b in zip(f, f[1:] + f[:1]): E.setdefault((min(a, b), max(a, b)), []).append(fi)
        for a in f: fv[a].append(fi)
    ek = {e: i for i, e in enumerate(E)}; W = np.zeros((n + len(Q) + len(E), n), np.float32)
    for fi, f in enumerate(Q):
        for a in f: W[n + fi, a] += 1 / len(f)
    for (a, b), fs in E.items():
        r = n + len(Q) + ek[a, b]; ev[a].append((b, len(fs))); ev[b].append((a, len(fs)))
        if len(fs) == 2: W[r, a] += .25; W[r, b] += .25; W[r] += .25 * (W[n + fs[0]] + W[n + fs[1]])
        else: W[r, a] = W[r, b] = .5
    for a in range(n):
        rim = [b for b, k in ev[a] if k == 1]; k = len(fv[a])
        if rim: W[a, a] = .75; [W[a].__setitem__(b, W[a, b] + .125) for b in rim[:2]]; continue
        W[a, a] = (k - 3) / k  # (F + 2R + (k-3)P)/k, con R la media de los puntos medios
        for fi in fv[a]: W[a] += W[n + fi] / k / k
        for b, _ in ev[a]: W[a, a] += 1 / k / k; W[a, b] += 1 / k / k
    out = []
    for fi, f in enumerate(Q):
        m = len(f)
        for j, a in enumerate(f): b, p = f[(j + 1) % m], f[j - 1]; out.append([a, n + len(Q) + ek[min(a, b), max(a, b)], n + fi, n + len(Q) + ek[min(a, p), max(a, p)]])
    return np.array(vs), W, out
vs, W, Q = subdivide(skin); P = W @ V[vs]
# ---- coordenadas del mapa: longitud y latitud vistas desde el centro de la cabeza, con más sitio para la cara; costura en la nuca
def uvof(p, side):
    d = p - C; lon = np.arctan2(d[..., 0], d[..., 2]) / np.pi; lon = np.where((np.abs(d[..., 0]) < 1e-3) & (d[..., 2] < 0), side, lon); lat = np.arcsin(np.clip(d[..., 1] / np.linalg.norm(d, axis=-1), -1, 1)) / (np.pi / 2)
    return np.stack([.5 + .5 * np.sign(lon) * np.abs(lon) ** .75, .5 + .5 * np.sign(lat) * np.abs(lat) ** .85], -1)
key, src, UV, tri = {}, [], [], []
def vert(i, side):
    q = (i, side if abs(P[i, 0]) < 1e-3 and P[i, 2] < C[2] else 0)
    if q not in key: key[q] = len(src); src.append(i); UV.append(uvof(P[i], side))
    return key[q]
for f in Q:
    s = 1 if P[f, 0].mean() > 0 else -1; a = [vert(i, s) for i in f]; tri += [a[0], a[1], a[2], a[0], a[2], a[3]]
src, UV = np.array(src), np.array(UV); nS = len(src)
# ojos y pestañas, detrás de la piel; las pestañas con sus coordenadas de siempre
ei, eT, eC = [], [], []
for e in eyes:
    u = sorted({v for f in e for v in f}); m = {v: len(ei) + i for i, v in enumerate(u)}; ei += u; eT += [m[f[k]] for f in e for k in (0, 1, 2, 0, 2, 3)]
lk, li, lT, lU = {}, [], [], []
for f in lash:
    for q in f:
        if q not in lk: lk[q] = len(li); li.append(q[0]); lU.append(T[q[1]])
    lT += [lk[f[k]] for k in (0, 1, 2, 0, 2, 3)]
lU = np.array(lU)
def full(d): return np.concatenate([d[vs], d[ei], d[li]])  # se guarda la malla de control; la vuelta de Catmull-Clark la da src/cabeza.js
base = full(V); N = len(base); fine = np.concatenate([P[src], V[ei], V[li]])
# ---- deformaciones
def target(*names):
    d = np.zeros_like(V)
    for name in names:
        raw = open(D + '../faceunits01/targets/faceunits/' + name[5:] + '.target' if name.startswith('face:') else D + 'targets/' + name + '.target.gz', 'rb').read()
        for l in (gzip.decompress(raw) if raw[:2] == b'\x1f\x8b' else raw).decode().splitlines():
            p = l.split()
            if len(p) == 4 and p[0].isdigit(): d[int(p[0])] += [float(x) for x in p[1:]]
    return d
two = lambda k: [k, k.replace('/l-', '/r-')] if '/l-' in k else [k]
ring = np.abs(V[vs][:, 1] - 5.6) < .25
MACRO = {}
for r in ('caucasian', 'african', 'asian'):
    for s in ('male', 'female'):
        for a in ('young', 'old'): MACRO[f'{r[0:2]}_{s[0]}_{a[0]}'] = [f'macrodetails/{r}-{s}-{a}']
for s in ('male', 'female'):
    for a in ('young', 'old'):
        for w in ('average', 'min', 'max'): MACRO[f'u_{s[0]}_{a[0]}_{w}'] = [f'macrodetails/universal-{s}-{a}-averagemuscle-{w}weight']
PAIR = {  # nombre: (carpeta/objetivo, menos, más)
  'cabAncho': ('head/head-scale-horiz', 'decr', 'incr'), 'cabAlto': ('head/head-scale-vert', 'decr', 'incr'), 'cabFondo': ('head/head-scale-depth', 'decr', 'incr'), 'nuca': ('head/head-back-scale-depth', 'decr', 'incr'), 'grasa': ('head/head-fat', 'decr', 'incr'), 'cuello': ('neck/neck-scale-horiz', 'decr', 'incr'), 'papada': ('neck/neck-double', 'decr', 'incr'),
  'frenteAlto': ('forehead/forehead-scale-vert', 'decr', 'incr'), 'frenteFondo': ('forehead/forehead-trans', 'backward', 'forward'), 'sienes': ('forehead/forehead-temple', 'decr', 'incr'), 'cejaAlto': ('eyebrows/eyebrows-trans', 'down', 'up'), 'cejaAngulo': ('eyebrows/eyebrows-angle', 'down', 'up'), 'cejaFondo': ('eyebrows/eyebrows-trans', 'backward', 'forward'),
  'ojoTam': ('eyes/l-eye-scale', 'decr', 'incr'), 'ojoSep': ('eyes/l-eye-trans', 'in', 'out'), 'ojoAlto': ('eyes/l-eye-trans', 'down', 'up'), 'ojoAbre': ('eyes/l-eye-height2', 'decr', 'incr'), 'ojoFuera': ('eyes/l-eye-corner2', 'down', 'up'), 'ojoDentro': ('eyes/l-eye-corner1', 'down', 'up'), 'parpado': ('eyes/l-eye-eyefold', 'down', 'up'), 'pliegue': ('eyes/l-eye-epicanthus', 'out', 'in'), 'ojeras': ('eyes/l-eye-bag', 'decr', 'incr'), 'ojoHondo': ('eyes/l-eye-push2', 'in', 'out'),
  'narAncho': ('nose/nose-scale-horiz', 'decr', 'incr'), 'narLargo': ('nose/nose-scale-vert', 'decr', 'incr'), 'narFondo': ('nose/nose-scale-depth', 'decr', 'incr'), 'narCurva': ('nose/nose-curve', 'concave', 'convex'), 'narHueso': ('nose/nose-hump', 'decr', 'incr'), 'narPunta': ('nose/nose-point', 'down', 'up'), 'narBola': ('nose/nose-point-width', 'decr', 'incr'), 'narAletas': ('nose/nose-nostrils-width', 'decr', 'incr'), 'narPuente': ('nose/nose-width2', 'decr', 'incr'), 'narVol': ('nose/nose-volume', 'decr', 'incr'), 'narRaiz': ('nose/nose-greek', 'decr', 'incr'),
  'bocaAncho': ('mouth/mouth-scale-horiz', 'decr', 'incr'), 'bocaAlto': ('mouth/mouth-trans', 'down', 'up'), 'bocaFondo': ('mouth/mouth-scale-depth', 'decr', 'incr'), 'labioSup': ('mouth/mouth-upperlip-volume', 'decr', 'incr'), 'labioInf': ('mouth/mouth-lowerlip-volume', 'decr', 'incr'), 'labioSupAlto': ('mouth/mouth-upperlip-height', 'decr', 'incr'), 'labioInfAlto': ('mouth/mouth-lowerlip-height', 'decr', 'incr'), 'comisuras': ('mouth/mouth-angles', 'down', 'up'), 'arco': ('mouth/mouth-cupidsbow', 'decr', 'incr'), 'surcos': ('mouth/mouth-laugh-lines', 'out', 'in'), 'hoyuelos': ('mouth/mouth-dimples', 'out', 'in'),
  'mentonAncho': ('chin/chin-width', 'decr', 'incr'), 'mentonAlto': ('chin/chin-height', 'decr', 'incr'), 'mentonSale': ('chin/chin-prominent', 'decr', 'incr'), 'hoyuelo': ('chin/chin-cleft', 'decr', 'incr'), 'mandibula': ('chin/chin-bones', 'decr', 'incr'), 'mordida': ('chin/chin-prognathism', 'decr', 'incr'),
  'pomulos': ('cheek/l-cheek-bones', 'decr', 'incr'), 'mejillas': ('cheek/l-cheek-volume', 'decr', 'incr'), 'mejillaAlto': ('cheek/l-cheek-trans', 'down', 'up'), 'mejillaHueco': ('cheek/l-cheek-inner', 'decr', 'incr'),
  'orejaTam': ('ears/l-ear-scale', 'decr', 'incr'), 'orejaSale': ('ears/l-ear-wing', 'decr', 'incr'), 'lobulo': ('ears/l-ear-lobe', 'decr', 'incr'),
  # las de la 1.20.1
  'frenteBulto': ('forehead/forehead-nubian', 'decr', 'incr'), 'narGriega': ('nose/nose-greek', 'decr', 'incr'), 'narVuelo': ('nose/nose-flaring', 'decr', 'incr'), 'narMedia': ('nose/nose-width2', 'decr', 'incr'), 'narBase': ('nose/nose-base', 'down', 'up'), 'narTorcida': ('asym/asym-nose-3', 'l', 'r'),
  'mandBaja': ('chin/chin-jaw-drop', 'decr', 'incr'), 'filtro': ('mouth/mouth-philtrum-volume', 'decr', 'incr'), 'labioInfAncho': ('mouth/mouth-lowerlip-width', 'decr', 'incr'), 'labioSupAncho': ('mouth/mouth-upperlip-width', 'decr', 'incr'),
  'orejaAlto': ('ears/l-ear-scale-vert', 'decr', 'incr'), 'ojoEntra': ('eyes/l-eye-height1', 'decr', 'incr'), 'ojoSaleAlto': ('eyes/l-eye-height3', 'decr', 'incr'), 'parpadoCurva': ('eyes/l-eye-eyefold', 'concave', 'convex'),
}
SHAPE = {f'f_{k}': [f'head/head-{k}'] for k in ('oval', 'round', 'square', 'rectangular', 'triangular', 'invertedtriangular', 'diamond')}
SHAPE.update({f'o_{k}': two(f'ears/l-ear-shape-{k}') for k in ('pointed', 'round', 'square', 'triangle')}); SHAPE['m_pico'] = ['chin/chin-triangle']
ASYM = {f'a_{k}': [f'asym/asym-{k}'] for k in ('brown-1-l', 'brown-2-r', 'eye-3-l', 'eye-7-r', 'jaw-1-l', 'jaw-1-r', 'mouth-1-l', 'mouth-2-r', 'nose-1-l', 'nose-1-r', 'cheek-1-r')}
FACE = {'e_risa': ['face:mouthSmileLeft', 'face:mouthSmileRight', 'face:cheekSquintLeft', 'face:cheekSquintRight'], 'e_parpado': ['face:eyeBlinkLeft', 'face:eyeBlinkRight'], 'e_ceno': ['face:browDownLeft', 'face:browDownRight'], 'e_cejas': ['face:browInnerUp', 'face:browOuterUpLeft', 'face:browOuterUpRight'], 'e_labios': ['face:mouthPressLeft', 'face:mouthPressRight'], 'e_boca': ['face:jawOpen']}
ALL = dict(MACRO); ALL.update(SHAPE)
for k, (n, a, b) in PAIR.items(): ALL[k + '-'] = two(f'{n}-{a}'); ALL[k + '+'] = two(f'{n}-{b}')
ALL.update(ASYM); ALL.update(FACE); blob, index = [], {}; at = 0
def put(a):
    global at; b = a.tobytes(); b += b'\0' * (-len(b) % 4); o = at; blob.append(b); at += len(b); return o
head = {'n': N, 'skin': len(vs), 'eye': len(ei), 'lash': len(li)}
for k, names in ALL.items():
    d = target(*names)
    if k in MACRO: d = d - d[vs][ring].mean(0)  # la estatura no cuenta: solo cómo es la cabeza
    f = full(d) * M; m = np.abs(f).max(1); i = np.nonzero(m > 4e-5)[0]
    if not len(i): print('vacía', k); continue
    s = max(1e-6, np.abs(f[i]).max()) / 32767; dense = len(i) > N * .75
    if dense: i = np.arange(N)
    index[k] = [len(i), float(s), -1 if dense else put(i.astype('<u2')), put(np.round(f[i] / s).astype('<i2'))]
head['m'] = index; O = np.array([0, 7.05, .35]) * M  # el origen, en el centro de la cabeza
cage = {v: i for i, v in enumerate(vs)}; quads = np.array([[cage[v] for v in f] for f in skin], '<u2'); eT, lT = np.array(eT) + len(vs), np.array(lT) + len(vs) + len(ei)
head['pos'] = put((base * M - O).astype('<f4')); head['quads'] = [put(quads), len(quads)]; head['eyeTri'] = [put(eT.astype('<u2')), len(eT)]; head['lashTri'] = [put(lT.astype('<u2')), len(lT)]; head['lashUv'] = put(((lU - lU.min(0)) / np.ptp(lU, 0)).astype('<f4')); head['origin'] = O.tolist()

# ================= mapas =================  coordenadas de pintar: centímetros desde el centro de la cabeza (x a un lado, y arriba, z hacia delante)
from PIL import Image, ImageDraw, ImageFilter
rng = np.random.default_rng(7); G = (fine[:nS] - C) * 10; TR = np.array(tri).reshape(-1, 3); S = 1024
def raster(A, S):  # interpola un dato de los vértices en cada punto del mapa
    o = np.zeros((S, S, A.shape[1]), np.float32); far = np.full((S, S), -9., np.float32); hit = np.zeros((S, S), bool); uv = UV * [S, -S] + [0, S]
    for t in TR:
        a, b, c = uv[t]; x0, y0 = np.maximum(np.floor(np.min([a, b, c], 0)).astype(int) - 1, 0); x1, y1 = np.minimum(np.ceil(np.max([a, b, c], 0)).astype(int) + 2, S); d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if x1 <= x0 or y1 <= y0 or abs(d) < 1e-9: continue
        X, Y = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5); u = ((X - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y - a[1])) / d; v = ((b[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b[1] - a[1])) / d; k = (u >= -.02) & (v >= -.02) & (u + v <= 1.02)
        val = (1 - u - v)[..., None] * A[t[0]] + u[..., None] * A[t[1]] + v[..., None] * A[t[2]]; r = np.linalg.norm(val[..., :3], axis=-1); k &= r > far[y0:y1, x0:x1]  # manda lo de fuera: ni la cuenca del ojo ni la boca por dentro
        o[y0:y1, x0:x1][k] = val[k]; far[y0:y1, x0:x1][k] = r[k]; hit[y0:y1, x0:x1] |= k
    return o, hit
def fill(o, hit, n=24):
    for _ in range(n):
        k = ~hit
        if not k.any(): break
        s = np.zeros_like(o); w = np.zeros(hit.shape)
        for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)): h = np.roll(hit, (dy, dx), (0, 1)); s += np.roll(o, (dy, dx), (0, 1)) * h[..., None]; w += h
        q = k & (w > 0); o[q] = s[q] / w[q][:, None]; hit = hit | q
    return o
# sombra propia: cuánto tapan la nariz, las orejas y los labios a cada punto
def shade():
    A = fine[:nS]; B = A[TR]; E1, E2 = B[:, 1] - B[:, 0], B[:, 2] - B[:, 0]; fn = np.cross(E1, E2); N = np.zeros_like(A)
    for k in range(3): np.add.at(N, TR[:, k], fn)
    N /= np.linalg.norm(N, axis=1)[:, None] + 1e-12;
    from collections import defaultdict as dd
    H = dd(list); q = .35; cen = B.mean(1)
    for i, c in enumerate(cen): H[tuple(np.floor(c / q).astype(int))].append(i)
    dirs = rng.normal(size=(40, 3)); dirs /= np.linalg.norm(dirs, axis=1)[:, None]; out = np.ones(nS, np.float32); memo = {}
    for i in range(nS):
        c = tuple(np.floor(A[i] / q).astype(int))
        if c not in memo: memo[c] = np.array([t for x in (-1, 0, 1) for y in (-1, 0, 1) for z in (-1, 0, 1) for t in H.get((c[0] + x, c[1] + y, c[2] + z), ())])
        T_ = memo[c]; D_ = dirs[dirs @ N[i] > .15]; o = A[i] + N[i] * .012; e1, e2, v0 = E1[T_], E2[T_], B[T_, 0]; h = np.cross(D_[:, None], e2[None]); a = (h * e1).sum(-1); f = 1 / np.where(np.abs(a) < 1e-9, 1e-9, a); s = o - v0; u = f * (h @ np.eye(3) * s).sum(-1); qv = np.cross(s, e1); v = f * (D_ @ qv.T); t = f * (e2 * qv).sum(-1)
        hitd = ((u > 0) & (v > 0) & (u + v < 1) & (t > 0) & (t < .5)).any(1); w = D_ @ N[i]; out[i] = 1 - (hitd * w).sum() / w.sum()
    return out
if os.environ.get('CACHE') and os.path.exists(os.environ['CACHE']): pos = np.load(os.environ['CACHE'])  # para probar solo la pintura sin volver a medir
else:
    pos, hit = raster(np.concatenate([G, shade()[:, None]], 1), S); pos = fill(pos, hit)
    if os.environ.get('CACHE'): np.save(os.environ['CACHE'], pos)
x, y, z, ao = [pos[..., i] for i in range(4)]; ax = np.abs(x)
ss = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1)); ell = lambda cx, cy, rx, ry: np.hypot((ax - cx) / rx, (y - cy) / ry)
def noise(P, f, seed):  # ruido de valores en 3D, suave
    r = np.random.default_rng(seed).random((64, 64, 64), np.float32); q = P * f + 100; i = np.floor(q).astype(int); t = q - i; t = t * t * (3 - 2 * t); o = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): o = o + r[(i[..., 0] + a) % 64, (i[..., 1] + b) % 64, (i[..., 2] + c) % 64] * np.abs(1 - a - t[..., 0]) * np.abs(1 - b - t[..., 1]) * np.abs(1 - c - t[..., 2])
    return o
P3 = pos[..., :3]; front = ss(4, 7, z)
# labios: contorno por arriba (con su arco) y por abajo
top = np.interp(ax, [0, .55, 1.2, 2.0, 2.65], [-3.72, -3.55, -3.72, -4.08, -4.42]); bot = np.interp(ax, [0, .8, 1.6, 2.2, 2.65], [-5.42, -5.36, -5.08, -4.72, -4.42]); lips = np.where(z > 5, ss(-.10, .20, np.minimum(top - y, y - bot) + .16 * (noise(P3, 3.2, 8) - .5)), 0) * (ax < 2.75)
flush = np.clip(.75 * np.exp(-((ax - 4.3) / 1.9) ** 2 - ((y + .6) / 1.9) ** 2) * front + .85 * np.exp(-(ax / 1.5) ** 2 - ((y + 1.0) / 1.2) ** 2) * ss(9.5, 11.5, z) + .5 * np.exp(-(ax / 1.8) ** 2 - ((y + 7.2) / 1.2) ** 2) * front + .8 * ss(6.6, 7.4, ax) * ss(-2.2, -1.4, y) * ss(3.4, 2.8, y) * ss(-1, 0, z) * ss(4, 3, z) + .35 * np.exp(-((ell(3.2, 2.3, 1.7, .95) - 1) / .35) ** 2) * front, 0, 1) * (.35 + .75 * noise(P3, 1.1, 3) + .55 * noise(P3, 3.4, 9))
vena = np.clip(1 - np.abs(noise(P3 + .5 * noise(P3, 2, 11)[..., None], 2.6, 10) - .5) / .022, 0, 1) * ss(.45, .7, noise(P3, 1.7, 12)); flush = np.clip(flush + .5 * vena * np.exp(-((ax - 1.9) / 1.5) ** 2 - ((y + 1.4) / 1.3) ** 2) * front, 0, 1)  # venitas junto a la nariz
spots = np.zeros((S, S), np.float32)
im = Image.new('L', (S * 2, S * 2)); d = ImageDraw.Draw(im); w = np.clip(np.exp(-((ax - 2.6) / 2.6) ** 2 - ((y - .4) / 1.9) ** 2) * front + .22 * front * ss(-8, -5, y) * ss(9, 6, y), 0, 1); w *= (ell(3.2, 2.35, 1.5, .75) > 1) * (lips < .05); cy, cx = np.nonzero(rng.random((S, S)) < w * .022)
for a, b in zip(cx, cy): r = rng.uniform(.5, 1.9) ** 1.3; d.ellipse([a * 2 - r, b * 2 - r, a * 2 + r, b * 2 + r], fill=int(rng.uniform(60, 235)))
spots = np.asarray(im.filter(ImageFilter.GaussianBlur(.9)).resize((S, S), Image.BOX), np.float32) / 255
save = lambda name, chans, q=88: Image.fromarray((np.clip(np.stack(chans, -1), 0, 1) * 255).astype(np.uint8)).save(f'{OUT}-{name}.webp', quality=q, method=6)
save('tinte', [lips, flush, spots])
# pelo: distancia con signo a la línea del nacimiento (cm, dentro positivo). Barba: lo mismo con su zona entera
line = np.interp(ax, [0, 2.2, 4.2, 5.6, 6.4], [8.6, 8.75, 8.3, 7.0, 5.4])  # frente
sideback = np.minimum(y + .7 + .9 * ss(1.5, -3, z), 99)                      # por encima y detrás de la oreja
hz = 6.6 - ss(9, 3.2, y) * 1.6; burn = np.interp(y, [-1.2, 1, 3, 4.6, 5.6], [3.6, 3.9, 4.6, 5.2, 6.8]); scalp = np.where(z > burn, y - line, np.minimum(burn - z, 99)); scalp = np.where((z > burn) & (y > 4.6), np.maximum(y - line, 0 * y - 9), scalp); scalp = np.where(y > 5.4, np.maximum(scalp, y - line), scalp); nape = y + 5.6 + 0 * z; scalp = np.minimum(scalp, np.where(z < 0.2, nape, y + 1.0)); ear = np.hypot((z - 1.6) / 1.9, (y - .6) / 2.9) - 1; scalp = np.where(ax > 6.2, np.minimum(scalp, ear * 2.2), scalp)
cheek = np.interp(z, [2.4, 4, 6, 8, 10.5], [1.2, .2, -1.4, -2.6, -3.0]); beard = np.minimum(cheek - y, y + 10.0 + .25 * np.maximum(z - 4, 0)); beard = np.minimum(beard, z - np.interp(y, [-9, -4, -1, 1], [3.4, 1.6, 2.7, 3.0])); must = np.minimum(np.minimum(-2.35 - y, z - 7), 2.9 - ax * .9); beard = np.maximum(beard, must); labio = np.where(z > 5, np.maximum(np.maximum(y - top, bot - y), ax - 2.55) - .10, 9); beard = np.minimum(beard, np.where(labio < 0, labio * 1.6, np.where(labio < .9, labio * 1.1, 9))); beard = np.where((ax < 3) & (np.abs(y + 4.4) < 1.3) & (z < 10.75 - ax * ax * .24), -1.5, beard);  # rodea los labios de cerca y no entra en la boca
beard = np.where((ax > 6.3) & (y > -2.2), np.minimum(beard, 3.1 - z + 9 * (z > 3.0)), beard)
def blur(a, n):
    for _ in range(n * 2): a = (a * 2 + np.roll(a, 1, 0) + np.roll(a, -1, 0) + np.roll(a, 1, 1) + np.roll(a, -1, 1)) / 6
    return a
zo = [np.clip(.5 + blur(q, 2) / 8, 0, 1) for q in (scalp, beard)]; mini = np.stack([np.clip(q.reshape(256, 4, 256, 4).mean((1, 3)) * 255, 0, 255) for q in zo], -1).astype(np.uint8); head['zona'] = [put(mini), 256]  # en pequeño, para saber dónde nace cada mechón
save('zonas', [np.clip(.5 + blur(scalp, 2) / 8, 0, 1), np.clip(.5 + blur(beard, 2) / 8, 0, 1), ao], 92)
# relieve: arrugas y rayitas de los labios; lo menudo (poros y pelitos) va aparte, en un cuadro que se repite
X, Y, Z = x, y, z; AX, fr = ax, ss(4, 7, z); qL = np.stack([X * 1.0 + .35 * (noise(P3, 2.2, 4) - .5) + .10 * np.sign(X) * (Y + 4.5) * AX, Y * .16, Z * .05], -1); pliegue = lambda f, k, s: np.clip(1 - np.abs(noise(qL, f, s) - .5) / k, 0, 1); lines = 1 - lips * np.clip(.75 * pliegue(5.5, .10, 5) + .5 * pliegue(11, .16, 6), 0, 1) * (.35 + .65 * noise(P3, 2.4, 7))  # rayitas de los labios: cada una por su lado
hueco = (np.abs(AX - 3.15) < 1.75) & (np.abs(Y - 2.25) < 1.0) & (Z < 9.2) & (Z > 0); roza = ~hueco & (Z > 9.2) & (np.roll(hueco, 1, 0) | np.roll(hueco, -1, 0) | np.roll(hueco, 1, 1) | np.roll(hueco, -1, 1)); filo = P3[roza]; borde = np.ones((S, S), np.float32); cerca = np.argwhere((np.abs(AX - 3.15) < 2.8) & (np.abs(Y - 2.25) < 1.9) & (Z > 7) & ~hueco)
for k in range(0, len(cerca), 500): w = cerca[k:k + 500]; borde[w[:, 0], w[:, 1]] = np.clip(np.linalg.norm(P3[w[:, 0], w[:, 1]][:, None] - filo[None], axis=-1).min(1) / .8, 0, 1)
borde[hueco] = 0  # a cuánto queda la abertura del ojo (0, en el borde; 1, a 8 mm o más): para el filo de los párpados y las pestañas
wob = lambda f, k, s: (noise(P3, f, s) - .5) * k; crease = lambda d, w: np.exp(-(d / w) ** 2); wr = np.zeros((S, S), np.float32)
rota = lambda f, k: ss(.28, .58, noise(P3 * [1, .35, .5], f, k))  # ninguna arruga va entera de lado a lado
for i, y0 in enumerate((5.35, 5.85, 6.5, 7.1, 7.8)): wr += [.55, .85, 1, .8, .5][i] * crease(Y - y0 - .16 * np.cos(AX * .8 + i * .3) - wob(.45, .5, 20 + i), .06 + .05 * noise(P3, .9, 25 + i)) * ss(5.2, 2.6, AX + wob(.8, 2.4, 30 + i)) * fr * (.25 + .75 * rota(.75, 120 + i))
for i in range(9): wr += .34 * crease(Y - 5.1 - i * .36 - .12 * np.cos(AX * .7 + i) - wob(.6, .45, 130 + i), .035) * ss(4.8, 2.4, AX + wob(1, 2.5, 140 + i)) * fr * rota(1.1, 150 + i)
wr += .7 * crease(AX - .62 - .10 * (Y - 4.2) - wob(1, .3, 40), .09) * ss(3.0, 3.5, Y) * ss(5.3, 4.5, Y) * fr
for i in range(5): a = -.75 + i * .38; dx, dy = AX - 4.75, Y - 2.35; along = dx * np.cos(a) + dy * np.sin(a); wr += .62 * (.5 + .6 * noise(P3, 2, 90 + i)) * crease(-dx * np.sin(a) + dy * np.cos(a) - wob(1.4, .22, 50 + i) - .05 * along ** 2, .055 + .012 * np.maximum(along, 0)) * ss(.1, .5, along) * ss(1.9 + .3 * (i % 2), .8, along) * fr
for i in range(3): wr += [.6, .42, .32][i] * crease(Y - 1.35 + .33 * i - .1 * (AX - 3.2) ** 2 - wob(1.2, .2, 60 + i), .06) * ss(1.5, 2.1, AX) * ss(5.1, 4.3, AX) * fr
nl = np.interp(Y, [-5.6, -4.4, -2.6, -1.2, -.6], [3.5, 3.35, 2.75, 1.95, 1.6]); wr += .75 * crease(AX - nl - wob(.8, .25, 80), .10 + .10 * noise(P3, .8, 81)) * ss(-5.9, -4.6, Y) * ss(-.5, -1.1, Y) * fr
for i, y0 in enumerate((-9.9, -10.9)): wr += .8 * crease(Y - y0 + .02 * Z * Z - wob(.7, .8, 70 + i), .09) * ss(0, 3, Z)
save('relieve', [1 - np.clip(wr, 0, 1), lines, borde], 92)
n = 512; im = Image.new('L', (n * 2, n * 2), 0); d = ImageDraw.Draw(im)  # pelitos cortos, que casan por los bordes
for _ in range(5200):
    a, b = rng.uniform(0, n * 2, 2); t = np.pi / 2 + rng.normal(0, .35); l = rng.uniform(26, 58); c = int(rng.uniform(110, 255)); w = int(rng.integers(2, 5))
    for ox in (-n * 2, 0, n * 2):
        for oy in (-n * 2, 0, n * 2): d.line([a + ox, b + oy, a + ox + np.cos(t) * l, b + oy + np.sin(t) * l], fill=c, width=w)
def tile(k, seed):  # ruido que casa por los bordes
    f = np.fft.fftfreq(n) * n; q = np.hypot(*np.meshgrid(f, f)); r = np.random.default_rng(seed).normal(size=(n, n)); o = np.fft.ifft2(np.fft.fft2(r) * np.exp(-((q - k) / (k * .35)) ** 2)).real; return o / o.std()
po = .55 + .13 * tile(60, 1) + .10 * tile(28, 2); po -= .25 * np.clip(tile(44, 3) - 1.1, 0, 1); save('grano', [po, np.asarray(im.resize((n, n), Image.LANCZOS), np.float32) / 255, .5 + .2 * tile(6, 4)], 84)
# la piel de cerca: una red de rayitas finas con poros en los cruces. R y G, hacia dónde cae la superficie; B, lo hondo (oscuro en el fondo del poro)
def celdas(m, seed):  # distancia a los dos puntos más cercanos y al borde entre los dos, casando por los lados
    q = np.random.default_rng(seed); g = (np.stack(np.meshgrid(np.arange(m), np.arange(m)), -1) + .5 + (q.random((m, m, 2)) - .5) * .85) * n / m; Yy, Xx = np.mgrid[0:n, 0:n]; d1 = np.full((n, n), 1e9); d2 = d1.copy(); cx, cy = Xx * m // n, Yy * m // n
    for a in (-2, -1, 0, 1, 2):
        for b in (-2, -1, 0, 1, 2): k = g[(cy + b) % m, (cx + a) % m] + np.stack([(cx + a) // m, (cy + b) // m], -1) * n; d = np.hypot(Xx - k[..., 0], Yy - k[..., 1]); d2 = np.where(d < d1, d1, np.minimum(d2, d)); d1 = np.minimum(d1, d)
    return d1 * m / n, d2 * m / n
a1, a2 = celdas(26, 21); b1, b2 = celdas(44, 22); c1, _ = celdas(17, 23); red = np.clip((a2 - a1) / .30, 0, 1) ** .6 * .55 + np.clip((b2 - b1) / .34, 0, 1) ** .7 * .35; hondo = np.exp(-(c1 / .17) ** 2) * ss(-.9, .8, tile(9, 25)); h = red + .10 * tile(34, 24) + .12 * tile(7, 26) - 1.0 * hondo
h = np.fft.ifft2(np.fft.fft2(h) * np.exp(-(np.hypot(*np.meshgrid(np.fft.fftfreq(n), np.fft.fftfreq(n))) / .20) ** 2)).real; gx, gy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2, (np.roll(h, 1, 0) - np.roll(h, -1, 0)) / 2; save('poros', [.5 + gx * 2.2, .5 + gy * 2.2, np.clip(.72 + .28 * (red - .7) - .6 * hondo, 0, 1)], 86)
# cejas: seis formas, en cajas de 6 x 3 cm (x de 0,6 a 6,6; y de 2,4 a 5,4); los tres canales son tres formas
def brow(path, thick, dens, lng, mess):
    K = 170; im = Image.new('L', (6 * K, 3 * K)); d = ImageDraw.Draw(im); u_ = np.linspace(0, 1, 40); px, py = [np.polyval(np.polyfit(np.linspace(0, 1, len(path)), c, 3), u_) for c in zip(*path)]  # sin picos: una curva seguida
    for _ in range(int(dens)):
        t = rng.random() ** .85; X0 = np.interp(t, np.linspace(0, 1, len(px)), px); Y0 = np.interp(t, np.linspace(0, 1, len(py)), py); w = thick * np.interp(t, [0, .12, .45, .75, 1], [.42, .80, 1, .66, .16]); s = np.clip(rng.normal(0, .42), -1, 1); X0 += rng.normal(0, .03); Y0 += s * w
        a = np.interp(t, [0, .10, .3, .7, 1], [1.25, .75, .25, -.18, -.50]) - s * .55 * ss(0, .2, np.array(t)) + rng.normal(0, mess); l = lng * rng.uniform(.6, 1.15) * np.interp(t, [0, .2, 1], [.75, 1, .7]); bend = -.35; P_ = [(X0, Y0)]
        for k in range(4): P_.append((P_[-1][0] + np.cos(a + bend * k / 4) * l / 4, P_[-1][1] + np.sin(a + bend * k / 4) * l / 4))
        c = int(rng.uniform(95, 255) * np.interp(t, [0, .10, .22], [.45, .75, 1])); q = [((u - .6) * K, (5.4 - v) * K) for u, v in P_]; d.line(q[:4], fill=c, width=3); d.line(q[2:], fill=c, width=2)
    return np.asarray(im.filter(ImageFilter.GaussianBlur(.8)).resize((512, 256), Image.LANCZOS), np.float32) / 255
A1 = [(1.25, 3.85), (2.3, 4.05), (3.5, 4.25), (4.6, 4.08), (5.5, 3.5)]; ST = [(1.2, 3.9), (2.3, 3.98), (3.5, 4.02), (4.6, 3.88), (5.45, 3.5)]; HI = [(1.35, 3.82), (2.4, 4.08), (3.6, 4.42), (4.5, 4.22), (5.4, 3.5)]
rows = [[brow(ST, .34, 820, .62, .16), brow(A1, .25, 620, .52, .10), brow(ST, .50, 1500, .74, .24)], [brow(HI, .17, 520, .42, .07), brow(A1, .30, 330, .55, .22), brow([(1.2, 3.75), (2.3, 4.0), (3.6, 4.28), (4.7, 4.15), (5.55, 3.65)], .36, 950, .62, .13)]]
guarda, rng = rng, np.random.default_rng(1201)  # las seis nuevas, con sus propios dados: lo que viene después no cambia
rows += [[brow([(1.3, 4.15), (2.4, 4.2), (3.6, 4.05), (4.7, 3.6), (5.5, 3.0)], .30, 700, .58, .14), brow([(1.2, 3.7), (2.6, 4.1), (3.8, 4.42), (4.6, 4.2), (5.4, 3.5)], .30, 900, .52, .08), brow([(1.5, 3.95), (2.3, 4.05), (3.1, 4.1), (3.8, 4.05), (4.5, 3.8)], .40, 760, .60, .20)],
         [brow([(.62, 3.72), (1.6, 3.85), (3.2, 4.02), (4.6, 3.9), (5.5, 3.45)], .42, 1350, .70, .26), brow(A1, .34, 950, .56, .12), brow(ST, .44, 640, .85, .55)]]
_g = np.linspace(.6, 6.6, 512); _y = np.linspace(5.4, 2.4, 256)[:, None]; rows[3][1] = rows[3][1] * np.clip(np.abs(_g[None] - 4.45 - (_y - 4.1) * .35) / .10 - .35, 0, 1); rng = guarda  # la del corte
Image.fromarray((np.concatenate([np.stack(r, -1) for r in rows]) * 255).astype(np.uint8)).save(OUT + '-cejas.webp', quality=86, method=6)
# mechones: cuatro tiras de pelo (R, cuánto tapa; G, claro u oscuro; B, altura), de la raíz, arriba, a la punta, abajo
im = [Image.new('L', (1024, 1024)) for _ in range(2)]; dd_ = [ImageDraw.Draw(i) for i in im]
for q, (n, tip, wav) in enumerate(((190, .30, 4), (120, .55, 7), (62, .75, 10), (240, .12, 3))):
    for _ in range(n):
        c = q * 256 + 128; x0 = np.clip(rng.normal(0, 44), -98, 98); en = 1 - tip * rng.random() ** 1.6; x1 = x0 * rng.uniform(.55, .95) + rng.normal(0, 8); ph, f = rng.uniform(0, 6), rng.uniform(2, 5); P_ = [(c + x0 + (x1 - x0) * t ** 1.5 + wav * np.sin(ph + f * t) * t, t * 1024 * en) for t in np.linspace(0, 1, 26)]; w = rng.integers(3, 6); tone = int(rng.uniform(70, 255))
        for k in range(25): ww = max(1, int(round(w * (1 - .75 * (k / 25) ** 3)))); dd_[0].line([P_[k], P_[k + 1]], fill=255, width=ww); dd_[1].line([P_[k], P_[k + 1]], fill=tone, width=ww)
a = np.asarray(im[0].filter(ImageFilter.GaussianBlur(.6)), np.float32) / 255; t = np.asarray(im[1], np.float32) / 255; t = np.where(a > .4, t, .6); save('mechones', [a, t, t], 82)
j = json.dumps(head, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
with open(OUT + '.bin', 'wb') as f: f.write(np.array([len(j)], '<u4').tobytes() + j + b''.join(blob))
print(N, 'vértices de control,', len(tri) // 3, 'triángulos ya lisa,', len(index), 'deformaciones,', (4 + len(j) + at) // 1024, 'KB')
