"""Identidad de cada coche: lee en la ficha del catálogo (la misma con la que se dibuja el coche actual del juego) la cara, la zaga y los remates, los pasa a
la forma nueva y apunta la lista de rasgos que el modelo nuevo está obligado a tener. Así el coche nuevo es el mismo coche, mejor hecho.

El coche actual se dibuja con medidas relativas: en el morro z (semianchos) y v (0 paragolpes … 1 borde del capó); en faros y pilotos el ángulo alrededor de una
esquina y v. Aquí se resuelven en metros con sus mismas fórmulas (src/cars/inventados/fabrica.js) y se llevan a la carrocería nueva por regla de tres de alturas."""
import json, os
import numpy as np
from malla import *
from forma import ZONES
from piezas import Patch

AQUI = os.path.dirname(os.path.abspath(__file__))
CAT = json.load(open(os.path.join(AQUI, 'datos/catalogo.json')))
CARROS = {c['id']: c for c in CAT['cars']}
ACAB = {'chrome': 'cromo', 'gloss': 'negro_brillo', 'black': 'negro', 'plastic': 'plastico', 'mesh': 'metal_malla', 'paint': 'Paint', 'ribete': 'ribete'}
_ = lambda a, b, t: a + (b - a) * t


# cabinas del coche actual (src/cars/inventados/cabinas.js): colores de cada estilo y tapicería de cada marca
CABINA = dict(clas=dict(up='#2b2622', low='#4a4039', door='#4a4039', roof='#cfc8b6', rug='#2a2420', aire='redondo', cubo='redondo', visera='caja'), util=dict(up='#2f3236', low='#3b3e43', door='#33363a', roof='#a9aaa7', rug='#1b1c1f', aire='recto', cubo='tri', visera='caja'),
              mod=dict(up='#25272a', low='#4a4d51', door='#3a3d41', roof='#b7b8b5', rug='#18191b', aire='recto', cubo='redondo', visera='caja'), dep=dict(up='#1d1e21', low='#242629', door='#212326', roof='#2c2d30', rug='#121315', aire='redondo', cubo='redondo', visera='arco'),
              tt=dict(up='#34352f', low='#4c4c43', door='#45463d', roof='#a7a598', rug='#20211d', aire='recto', cubo='caja', visera='caja'))
TELA = dict(zalmora='#5c2a1c', clairval='#2f7378', moravik='#4c5a45', kronwerk='#33373d', nordhem='#8a7f6c', wexcombe='#6b2430', aldori='#7d1a1a', takumori='#4a4c50', kazeno='#1f4f73', sorabi='#6d6a86', redmesa='#3a2a22', colterra='#7a5a38', veldrand='#6e6a4a', caipora='#3f6a48', cierzo='#3d4654', ilmari='#45596e')


def cabina(car):
    q, d5 = car['dims'], car['dims'].get('doors') == 5
    if q.get('cab') == 'clasica':
        return 'clas'
    if q.get('cab') == 'recta':
        return 'tt'
    if d5:
        return 'util' if car['year'] < 2010 else 'mod'
    return 'clas' if car['year'] < 1985 else 'dep' if q.get('tail') in ('mid', 'fast', 'sedan') else 'util' if car['year'] < 2010 else 'mod'


def anillo(u, v, ru, rv=None, n=36):
    a = np.arange(n) / n * 2 * np.pi
    return np.stack([u + ru * np.cos(a), v + (rv or ru) * np.sin(a)], 1)


class Viejo:
    """La cara del coche actual, en sus propias medidas."""

    def __init__(s, id):
        c = s.car = CARROS[id]
        q = s.q = c['dims']
        f = {**CAT['face'][c['brand']], **c.get('f', {})}
        s.F, s.B, s.g, s.W, s.b = q['F'], q['B'], q['g'], q['W'], q['b']
        s.bm, s.bt, s.yN, s.yd, s.yr, s.sq, s.axle = q['bm'], q['bt'], q['yN'], q['yd'], q['yr'], q.get('sq', .5), q['axle']
        if c['year'] < 1985 and not f['lamp'].get('round'):
            cuadro = dict(a=[.50, .90], v=[.36, .90], pts=[[0, 0], [1, 0], [1, 1], [0, 1]], r=.016) if s.sq > .55 else dict(a=[.50, .96], v=[.36, 1.0], round=[.50, .50, .090], bezel='chrome')
            f['lamp'] = {**f['lamp'], 'drl': [], 'el': [[.5, .5, .054]], 'wall': '#d3d8dc', 'clear': 1, **cuadro}
        s.f, s.cola = f, q.get('tail', 'sedan')
        s.alta, s.recta = s.cola in ('sedan', 'fast', 'mid'), s.cola in ('pickup', 'box')
        s.T0, s.T1 = s.bt + .05, s.yd - .05 if s.alta else s.b if s.cola == 'pickup' else s.b + .035
        s.KW = min(1, .86 / .94) * s.W
        s.fan, s.tail = s.F - .988, s.B + .954
        s.golpes = bool((f.get('bump') or q.get('bump')) and c['year'] < 1995)

    FV = lambda s, v: _(s.bm + .055, s.yN - .014, v)
    MV = lambda s, v: _(s.g + .05, s.bm + .01, v)
    TV = lambda s, v: _(s.T0, s.T1, v)
    LA = lambda s, u: _(*s.f['lamp']['a'], u)
    LV = lambda s, v: s.FV(_(*s.f['lamp']['v'], v))
    TA = lambda s, u: _(*s.f['tail']['a'], u)
    ZF = lambda s, z: z * s.KW * 1.02
    KZ = lambda s, z: z * s.W / .818

    def TY(s, v):
        return s.TV(np.minimum(.985 if s.alta else 9, _(*s.f['tail']['v'], np.asarray(v, float))))

    def faros(s):
        """[(contorno en (ángulo, altura), ¿redondo?: (ángulo, altura, radio))…] y focos [(ángulo, altura, radio)…]."""
        L = s.f['lamp']
        if L.get('round'):
            u, v, r = L['round']
            R = [(s.LA(u), s.LV(v), r)]
            if L.get('twin'):
                R.append((s.LA(u - L['twin'] / (L['a'][1] - L['a'][0]) * 1.12), s.LV(v), r * .82))
            foc = [(s.LA(a), s.LV(b), q) for a, b, q in L.get('el', [])] + ([(R[1][0], R[1][1], r * .82 * .70)] if len(R) > 1 else [])
            return [(None, k) for k in R], foc
        P = np.array(L['pts'], float)
        return [(np.stack([s.LA(P[:, 0]), s.LV(P[:, 1])], 1), None)], [(s.LA(a), s.LV(b), q) for a, b, q in L.get('el', [])]


def media(P):
    """Mitad derecha (y ≥ 0) de un contorno simétrico, de arriba en el centro a abajo en el centro."""
    P = [tuple(map(float, p)) for p in P]
    out = []
    for a, b in zip(P, P[1:] + P[:1]):
        if a[0] >= 0:
            out.append(a)
        if a[0] * b[0] < 0:
            t = a[0] / (a[0] - b[0])
            out.append((0., _(a[1], b[1], t)))
    Q = []
    for p in out:
        if not Q or np.hypot(p[0] - Q[-1][0], p[1] - Q[-1][1]) > 1e-6:
            Q.append(p)
    # de arriba en el centro a abajo en el centro, sin repetir los puntos del eje
    eje = [p for p in Q if p[0] < 1e-6]
    arr, aba = max(p[1] for p in eje), min(p[1] for p in eje)
    L = [p for p in Q if p[0] >= 1e-6]
    i = next(k for k, p in enumerate(Q) if p[0] < 1e-6)
    L = [p for p in Q[i:] + Q[:i] if p[0] >= 1e-6]
    if abs(L[0][1] - arr) > abs(L[-1][1] - arr):
        L = L[::-1]
    return np.array([(0., arr)] + L + [(0., aba)])


class Nuevo:
    """Pasa puntos de la cara vieja a la carrocería nueva. `k`: coche nuevo a medio hacer (necesita `s`, `fv`, `rv`, `top`)."""

    def __init__(s, k, v):
        s.k, s.v, h = k, v, k.s
        s.h = h
        M = h.surface(2)
        fuera = np.isin(M.G, [ZONES['frente'], ZONES['lado']]) & (M.center()[:, 0] > .1)
        atras = np.isin(M.G, [ZONES['zaga'], ZONES['lado']]) & (M.center()[:, 0] < -.1)
        s.xf, s.xr = h.F - .988, h.B + .954
        s.del_ = Patch(M.take(fuera), lambda P: np.stack([np.arctan2(P[:, 1], np.maximum(P[:, 0] - s.xf, -.6)), P[:, 2]], 1))
        s.tras = Patch(M.take(atras), lambda P: np.stack([np.arctan2(P[:, 1], np.maximum(s.xr - P[:, 0], -.6)), P[:, 2]], 1))
        s.kw = h.W / v.W
        s.aj_ = {}

    def zf(s, z):
        h, v = s.h, s.v
        return h.zchin + (np.asarray(z, float) - v.g) * (h.zN - h.zchin) / (v.yN - v.g)

    def zr(s, z):
        h, v = s.h, s.v
        return h.zdif + (np.asarray(z, float) - v.g) * (h.zT - h.zdif) / ((v.yd if v.alta else v.b) - v.g)

    def _punto(s, P, q, leer, techo, margen):
        """(ángulo, altura nueva) → coordenadas de recorte (recorrido desde el centro, altura bajo el borde)."""
        q = np.array(q, float).reshape(-1, 2)
        for _k in range(3):
            p, _n = P(q)
            t = techo(p)
            q[:, 1] = np.minimum(q[:, 1], t - margen)
        p, _n = P(q)
        return leer(p), p

    def faro(s, q, margen=.024):
        """Puntos (ángulo, altura vieja) del faro → (sf, dz)."""
        q = np.array(q, float).reshape(-1, 2)
        q[:, 1] = s._aj('faro', s.zf(q[:, 1]))
        return s._punto(s.del_, q, s.k.fv, lambda p: s.k.top(p, 1), margen)

    def encaja(s, cual, P, margen=.024):
        """Conserva el alto real de la óptica aunque la cara nueva sea más baja: la estira desde su centro y, si se sale por arriba, la baja entera en vez de recortarla."""
        h, v = s.h, s.v
        q = np.array(P, float).reshape(-1, 2)
        if cual == 'faro':
            k, z = np.clip((v.yN - v.g) / (h.zN - h.zchin), 1, 1.30), s.zf(q[:, 1])
            lee, sg, piso = s.del_, 1, h.zchin + .16
        else:
            k, z = np.clip(((v.yd if v.alta else v.b) - v.g) / (h.zT - h.zdif), 1, 1.35), s.zr(q[:, 1])
            lee, sg, piso = s.tras, -1, h.zdif + .14
        c = (z.min() + z.max()) / 2
        z2 = c + (z - c) * k
        p, _n = lee(np.stack([q[:, 0], np.minimum(z2, h.zN if sg > 0 else h.zT)], 1))
        baja = max(0., float((z2 - (s.k.top(p, sg) - margen)).max()))
        baja = min(baja, max(0., float(z2.min()) - piso))
        s.aj_[cual] = (c, k, baja)

    def _aj(s, cual, z):
        c, k, b = s.aj_.get(cual, (0, 1, 0))
        return c + (z - c) * k - b

    def piloto(s, q, margen=.024):
        q = np.array(q, float).reshape(-1, 2)
        q[:, 1] = s._aj('piloto', s.zr(q[:, 1]))
        return s._punto(s.tras, q, s.k.rv, lambda p: s.k.top(p, -1), margen)

    def redondo(s, P, leer, a, z, r, n=40):
        """Círculo de radio r centrado en (ángulo, altura nueva), redondo mirado de frente a la chapa, como en el coche actual."""
        d = .02
        c, izq, der = (P(np.array([[a + e, z]]))[0][0] for e in (0, -d, d))
        t = unit((der - izq) * [1, 1, 0])
        e = np.arange(n) / n * 2 * np.pi
        q = c + np.outer(r * np.cos(e), t) + np.outer(r * np.sin(e), [0, 0, 1.])
        tras = P is s.tras
        an = np.arctan2(q[:, 1], (s.xr - q[:, 0]) if tras else (q[:, 0] - s.xf))
        p = P(np.stack([an, q[:, 2]], 1))[0]
        return leer(p), p


def libra_rueda(k, p, q, eje, margen):
    """Encoge hacia el centro los puntos de un contorno que pisarían el paso de rueda. p: puntos 3D; q: contorno; devuelve el factor."""
    h = k.s
    d = np.hypot(p[:, 0] - eje, p[:, 2] - k.zw) - k.Ra
    return (d < margen) & (p[:, 1] > h.W * .55)


def aplica(k):
    """Rellena `k.c` (equipo del coche) con la cara, la zaga y los remates del coche actual. Lo que ya traiga el equipo a mano manda, salvo lo que define la identidad."""
    c, h, v = k.c, k.s, Viejo(k.id)
    n, f, car, q = Nuevo(k, v), v.f, v.car, v.q
    aj = c.get('ajuste', {})
    año = car['year']
    s = k.viejo = v
    k.pasa = n
    # ---- faros
    F, foc = v.faros()
    L = f['lamp']
    drl = [np.array(d, float) for d in L.get('drl', [])] if año >= 2008 else []
    drl = [np.stack([v.LA(d[:, 0]), v.LV(d[:, 1])], 1) for d in drl]

    def cabe(a1):
        """Encoge en ángulo el faro si pisaría la rueda."""
        return a1
    pts, red, p3 = [], [], []
    sube = aj.get('faro_z', 0)
    for P, r in F:
        if r is None:
            P = soften(P, .004, .010)
            n.encaja('faro', P)
            for _k in range(40):
                uv, p = n.faro(P)
                mal = libra_rueda(k, p, uv, h.axle, .030)
                if not mal.any():
                    break
                a0 = P[:, 0].min()
                P[:, 0] = a0 + (P[:, 0] - a0) * .97
                for D in drl:
                    D[:, 0] = a0 + (D[:, 0] - a0) * .97
                foc = [(a0 + (a - a0) * .97, b, rr) for a, b, rr in foc]
            pts.append(uv + [0, sube])
            p3.append(p)
        else:
            a, z, rr = r
            zz = float(n.zf(z)) + sube
            for _k in range(60):
                p = n.del_(np.array([[a, zz + rr]]))[0]
                if zz + rr <= k.top(p, 1)[0] - .022:
                    break
                zz -= .003
            for _k in range(30):
                uv, p = n.redondo(n.del_, k.fv, a, zz, rr)
                if not libra_rueda(k, p, uv, h.axle, .028).any():
                    break
                a -= .012
            pts.append(uv)
            p3.append(p)
            red.append((float(uv[:, 0].mean()), float(uv[:, 1].mean()), rr, a, zz))
    ff = []
    for a, z, r in foc:
        if red:
            i = int(np.argmin([abs(a - q_[3]) for q_ in red]))
            ff.append((red[i][0], red[i][1], r))
        else:
            uv, _p = n.faro([[a, z]])
            ff.append((*(uv[0] + [0, sube]), r))
    if L.get('ring') and red and año >= 2008:
        drl = []
    claro = not (año >= 2012 and int(L['wall'][1:3], 16) < 90)
    c['faro'] = {**dict(pts=pts, r=0 if red else L.get('r', .01), abs=1, el=ff, redondos=[q_[:3] for q_ in red], drl=[n.faro(D)[0] + [0, sube] for D in drl], anillo=bool(L.get('ring') and red and año >= 2008), claro=claro,
                          aro=(ACAB[L['bezel']], .014 if L['bezel'] == 'chrome' else .010) if L.get('bezel') else None), **{a: b for a, b in c.get('faro', {}).items() if a in ('hondo', 'turn', 'rturn', 'drlw', 'estria', 'kr')}}
    # ---- parrilla, boca y tomas laterales
    T = []
    G = f.get('grille')
    lat = n.kw
    lampin = min(float(p[:, 0].min()) for p in pts)

    def dibujo(pat, y0, y1, z1):
        """Patrón del coche actual → relleno de la toma."""
        if not pat:
            return dict(tipo='lamas', n=2)
        t = pat[0]
        if t == 'h':
            return dict(tipo='lamas', n=pat[1], al=max(.007, pat[2] * 1.05), acabado=ACAB[pat[3]])
        if t == 'x':
            return dict(tipo='malla', paso=2 * z1 / pat[1] * lat, al=max(.0036, pat[2] * .85))
        if t == 'dots':
            return dict(tipo='puntos', paso=pat[2] * 2.5)
        if t == 'cooler':
            return dict(tipo='radiador')
        if t in ('v', 'fan'):
            return dict(tipo='postes', n=pat[1], al=max(.0042, pat[2]), acabado=ACAB[pat[3]], abanico=t == 'fan')
        if t == 'wave':
            return dict(tipo='onda', al=max(.008, pat[2]), acabado=ACAB[pat[3]])
        if t == 'slots':
            return dict(tipo='ranuras', n=pat[1], ancho=pat[2])
        raise KeyError(t)
    ex = 1 if G and G.get('wide') else 1 - 1.25 * max(0, q['nl'] - .2)
    k.rasgos_cara = {}
    if G:
        P = np.array([[v.ZF(z) * ex, v.FV(b)] for z, b in G['pts']])
        z1, y0, y1 = P[:, 0].max(), P[:, 1].min(), P[:, 1].max()
        M = media(P)
        M[:, 0] *= lat
        ancho = M[:, 0].max()
        if G.get('wide') and p3:           # no pasa de la esquina: acaba justo por fuera de los faros
            M[:, 0] *= min(1., (max(float(p[:, 1].max()) for p in p3) + .022) / ancho)
        if not G.get('wide') and ancho > lampin - .030:
            M[:, 0] *= (lampin - .030) / ancho
        Z = n.zf(M[:, 1])
        dz = Z - h.zN + aj.get('parr_z', 0)
        dz -= max(0, dz.max() + .030)
        o = dict(pts=np.stack([M[:, 0], dz], 1), capo=1, r=max(.006, G.get('r', .01)), **dibujo(G.get('pat'), y0, y1, z1), rasgo='parrilla')
        if G.get('frame'):
            o['marco'] = (ACAB[G['frame'][0]], max(.011, G['frame'][1] * 1.5), .010)
        ny = lambda b: (float(n.zf(v.FV(b))) - h.zN - dz.min()) / max(1e-6, dz.max() - dz.min())
        o['barras'] = [(float(np.clip(ny(b), .06, .94)), w, ACAB[m]) for b, w, m in (G[x] for x in ('bar', 'bar2') if G.get(x))]
        if G.get('split'):
            o['partida'] = G['split']
        if G.get('plate'):
            o['placa'] = 1
        T.append(o)
    B = f.get('mouth') if año >= 1985 else None
    if B:
        P = np.array([[v.ZF(z), v.MV(b)] for z, b in B['pts']])
        M = media(P)
        M[:, 0] *= lat
        M[:, 1] = n.zf(M[:, 1])
        if T:      # que no se monte sobre la parrilla
            bajo = h.zN + T[0]['pts'][:, 1].min() - (.030 if not G.get('wide') else .022)
            M[:, 1] -= max(0, M[:, 1].max() - bajo) * np.clip((M[:, 1] - M[:, 1].min()) / max(1e-6, np.ptp(M[:, 1])), 0, 1)
        o = dict(pts=M, r=max(.008, B.get('r', .012)), **dibujo(B.get('pat'), P[:, 1].min(), P[:, 1].max(), P[:, 0].max()), rasgo='boca')
        if not T:
            o['pieza'] = 'Grille_Insert'
        else:
            o['pieza'] = 'Bumper_Front'
        if B.get('frame'):
            o['marco'] = (ACAB[B['frame'][0]], max(.011, B['frame'][1] * 1.4), .009)
        T.append(o)
    V = f.get('vents')
    if V:
        P = np.array([[v.ZF(z) * lat, n.zf(v.MV(b))] for z, b in V['pts']])
        P = P if _area(P) > 0 else P[::-1]
        T.append(dict(pts=P, centro=0, r=.010, tipo='niebla' if V.get('lampy') else 'lamas', n=2, acabado=ACAB.get(V.get('bar'), 'negro'), hondo=.040, rasgo='tomas_lado', pieza='Bumper_Front', **(dict(r_foco=.028) if V.get('lampy') else {})))
    if f.get('fog') and año > 1985:
        y, b, r = f['fog']
        T.append(dict(pts=anillo(v.ZF(y) * lat, float(n.zf(v.MV(b))), r * 1.10), centro=0, r=0., tipo='niebla', r_foco=r * .92, clara=1, rasgo='niebla', pieza='Bumper_Front'))
    c['tomas'] = [_libra_toma(k, n, o) for o in T] + c.get('tomas_extra', [])
    # ---- pilotos
    t, t3 = f['tail'], []
    if t.get('dots'):
        Z = [(anillo(0, 0, 1), None)]
        pts, zonas = [], []
        for i in range(3):
            a, z, z2 = v.TA(.5), *(float(n.zr(v.TY(.17 + j * .33))) for j in (i, 2))
            z = min(z, min(z2, float(k.top(n.tras(np.array([[a, z2]]))[0], -1)[0]) - .062) - (2 - i) * .097)       # si la de arriba choca con la cintura, baja la columna entera: nunca se montan
            uv, p = n.redondo(n.tras, k.rv, a, z, .045)
            pts.append(uv)
            t3.append(p)
            zonas.append((n.redondo(n.tras, k.rv, a, z, .038, 28)[0], 'white' if i == 1 else 'red'))
        c['piloto'] = dict(pts=pts, r=0, zonas=zonas, abs=1, aro=('cromo', .007), led=[])
    else:
        U = lambda P: np.stack([v.TA(np.asarray(P, float)[:, 0]), v.TY(np.asarray(P, float)[:, 1])], 1)
        P = U(t['pts'])
        zonas = [(np.array(z, float), w) for z, w in t['zones']]
        led = [np.array(z, float) for z in t.get('led', [])]
        if t.get('bar'):          # de lado a lado: cada mitad llega al centro
            P = np.concatenate([[[.004, v.TY(0)], [.004, v.TY(1)]], U(t['pts'][2:])])
        e = dict(aj.get('piloto', {}))
        A = soften(P, .003, .010)
        n.encaja('piloto', A)
        esc, a0 = 1., A[:, 0].min()
        for _k in range(40):
            A2 = A.copy()
            A2[:, 0] = a0 + (A[:, 0] - a0) * esc
            uv, p = n.piloto(A2)
            if not libra_rueda(k, p, uv, -h.axle, .030).any():
                break
            esc *= .97
        t3.append(p)
        if t.get('bar'):
            uv[A2[:, 0] < .02, 0] = -.02
        def zona(z):
            Q = U(z)
            if t.get('bar'):
                Q[:, 0] = np.where(z[:, 0] < .05, .010, Q[:, 0])
            Q = soften(Q, .003, .008) if len(Q) < 20 else Q
            Q[:, 0] = a0 + (Q[:, 0] - a0) * esc
            u_ = n.piloto(Q)[0]
            if t.get('bar'):
                u_[Q[:, 0] < .02, 0] = -.02
            return u_
        def linea(z):
            Q = U(z)
            Q[:, 0] = np.maximum(.010, a0 + (Q[:, 0] - a0) * esc)
            return n.piloto(Q)[0]
        c['piloto'] = dict(pts=[uv], r=t.get('r', .01), zonas=[(zona(z), w) for z, w in zonas], abs=1, led=[linea(z) for z in led])
    # ---- emblemas, nombres y matrículas
    PP = [p[1] for p in (G or {}).get('pts', [])]
    if f.get('beam'):
        e = v.FV(.60)
    elif G and min(PP) < .9 and not G.get('split') and G['pat'][0] not in ('v', 'fan'):
        e = v.FV(G['bar'][0]) if G.get('bar') else v.FV(.62 if G.get('wide') or PP[0] > .9 else .90)
    else:
        e = v.FV(1)
    ze = float(n.zf(e))
    enparr = bool(G) and h.zN + T[0]['pts'][:, 1].min() + .012 < ze < h.zN + T[0]['pts'][:, 1].max()
    ze = min(ze, h.zN - .046)
    rear = v.TV(.80) if v.alta else _(v.bt, v.b, .82) if v.recta else None
    baja = not v.golpes and (t.get('bar') or v.recta or v.cola in ('mid', 'fast'))
    pr = q.get('plate') or ('low' if baja else 'high')
    py = v.bt - (.20 if v.golpes else .14) if v.cola == 'box' and (f.get('spare') or q.get('spare')) else v.bt - .125 if pr == 'low' else v.TV(.26 if v.recta else .40)
    if rear is None:
        rear = v.T1 - .035 if pr == 'high' else v.TV(.30 if t.get('bar') else .62)
    zpl = float(n.zf(v.bm - .105 if v.golpes else min(v.MV(.80), v.bm - .02) if f.get('mouth') else v.bm))
    zpt = float(n.zr(py))
    if f.get('mouth') and año >= 1985 and not v.golpes:      # en la boca, a la misma altura relativa que en el actual
        y_ = [v.MV(b) for _z, b in f['mouth']['pts']]
        o = T[1 if G else 0]['pts'][:, 1]
        k_ = (v.MV(.80) if v.MV(.80) < v.bm - .02 else v.bm - .02) - min(y_)
        zpl = max(float(o.min() + k_ / (max(y_) - min(y_)) * np.ptp(o)), float(o.min()) + .062)
        if G:       # sin pisar la parrilla
            zpl = min(zpl, h.zN + T[0]['pts'][:, 1].min() - .070 if not G.get('wide') else 9)
    mt = {**dict([('del', zpl), ('tras', zpt)]), 'pieza': 'Bumper_Rear' if pr == 'low' else 'Trunk_Lid', 'luz': 0 if pr == 'low' else 1, **c.get('matricula', {})}
    c['matricula'] = mt
    c['emblema'] = {'del': ('frente', ze, .050, .012 if enparr else .002), 'tras': (float(n.zr(rear)), .049), 'pieza': 'Grille_Insert' if enparr else 'Bumper_Front', **aj.get('emblema', {})}
    zro = v.T0 + .035 if v.alta or pr != 'high' and not v.recta else v.bt + .10 if v.recta else v.T1 - .03
    R = [dict(t=car['model'].upper(), y=v.KZ(.33) * lat, z=float(n.zr(zro)), alto=.032 if len(car['model']) > 9 else .036, rasgo='rotulo', fuente='cursiva' if 'italic' in f.get('word', '') else '')]
    if f.get('letter'):
        R.append(dict(t=car['maker'].upper(), y=0, z=float(n.zr(_(v.T0, v.T1, .32) if v.alta else _(v.T0, v.T1, .60 if v.recta else .90))), alto=.052, rasgo='marca_tras', espacio=1.5))
    c['rotulos'] = aj.get('rotulos', R)
    # ---- color, franjas y techo
    kz0 = (h.crest(0) - h.bottom(0)) / (v.b - v.g)
    fr = []
    if car.get('stripe') and not car.get('plain'):
        fr.append(dict(zonas=('capo', 'techo', 'zaga', 'frente', 'maletero') if h.deck and v.cola != 'pickup' else ('capo', 'techo', 'zaga', 'frente'), modo='ancho', lim=tuple(car.get('ancha') or (.055, .205)), rasgo='franja'))
    # en el morro las franjas no bajan con la cresta del capó: pasan rozando el faro por debajo, como en el actual
    morro = None
    if car.get('lado'):
        P3 = np.concatenate(p3) if p3 else None
        ex = P3[P3[:, 1] > np.median(P3[:, 1])]
        i = ex[:, 2].argmin()
        xm = float(ex[i, 0])
        morro = (h.xc - .10, xm, max(0., float(ex[i, 2]) - .014 - max(l[2] for l in car['lado']) * kz0 - float(h.crest(xm))))
    tonos = {}
    for col, y0, y1, *w in (car.get('lado') or []) if not car.get('plain') else []:
        tonos.setdefault(col, (1, 6, 7)[min(len(tonos), 2)])
        kz = (h.crest(0) - h.bottom(0)) / (v.b - v.g)
        fr.append(dict(zonas=('lado', 'frente', 'zaga'), modo='cintura', lim=(y0 * kz, y1 * kz), sesgo=(w[0] if w else 0) / (v.F - v.B) * kz, morro=morro, color=col, acabado=tonos[col], fin=[(h.B + .13, -.3), (h.F - .22, -.3)], rasgo='franja'))
    c['franjas'] = fr
    c['acabados'] = {**{{6: 'franja2', 7: 'franja3'}[a]: ('claro', col) for col, a in tonos.items() if a > 1}, **c.get('acabados', {})}
    if car.get('dos') and not car.get('plain'):
        col, y, *fil = car['dos']
        c['dos'] = dict(color=col, dz=y * (h.crest(0) - h.bottom(0)) / (v.b - v.g), filete=fil[0] if fil else None, zf=float(min(p[:, 2].min() for p in p3)) - .012 if p3 else None)
    two = car.get('roof', f.get('roof'))
    if two and not car.get('plain'):
        c['techo2'] = 2
    # ---- marcos, tiradores, retrovisores
    trim = f.get('trim')
    if car.get('pillars'):
        c['marcos'] = 'color'
    if trim == 'chrome' and not car.get('plain'):
        c['cromo_lunas'] = 1
    hd = f.get('hand', 'bar')
    c['tirador'] = {**dict(acabado='plastico' if car.get('plain') else 'cromo' if trim == 'chrome' and hd != 'flush' else 'Paint'), **(dict(estilo='enrasado') if hd == 'flush' else dict(estilo='arco')), **c.get('tirador', {})}
    c['retro'] = {**c.get('retro', {}), 'acabado': 'plastico' if car.get('plain') else 'negro_brillo' if f.get('roof') else 'Paint'}
    # ---- bajos oscuros del coche actual
    dep = .05 if car.get('pipes', 0) >= 2 and not q.get('clad') else 0
    a = np.linspace(0, 1.02, 14)
    if q.get('clad'):
        za = v.bt - .185 + .03 * smooth(.5, 1.2, a)
        zd = v.g + .02 + .34 * (v.bm - v.g) + .07 * smooth(.5, 1.2, a)
    else:
        za = v.bt - .205 + dep - (.03 + dep) * smooth(.48, .60, a) - .06 * smooth(.60, 1.02, a)
        zd = v.g + .046 + .045 * smooth(.45, .85, np.linspace(0, .88, 14))
    pa = n.tras(np.stack([a, n.zr(za)], 1))[0]
    o = np.argsort(pa[:, 1])
    zb_ = n.zr(za) if q.get('clad') else h.zdif + (n.zr(za) - h.zdif) * .62        # la zaga vieja se mete por debajo: a la vista solo queda la parte alta
    c['zaga_baja'] = dict(z=[(float(y), float(z)) for y, z in zip(pa[o, 1], zb_[o])], acabado=3)
    yy = np.linspace(0, .88, 14) * h.W if not q.get('clad') else n.del_(np.stack([a, n.zf(zd)], 1))[0][:, 1]
    o = np.argsort(yy)
    c['cara_baja'] = dict(z=[(float(y), float(z)) for y, z in zip(yy[o], n.zf(zd)[o])], acabado=3)
    # ---- remates con nombre propio (campo `ad`) y de serie
    ad = car.get('ad', {})
    A = dict(c.get('aderezos', {}))
    X = lambda x0: h.xc + x0 * (h.corner(1) - h.xc) / (q['edge'] - q['xc'])          # recorrido por el capó, desde el parabrisas
    if ad.get('scoop'):
        x0, La, w, H, *z = ad['scoop']
        A['scoop'] = [X(x0), X(x0 + La) - X(x0), w * lat, H * 1.0, (z[0] if z else 0) * lat]
    if ad.get('slats'):
        c['nervios'] = [e_ for e_ in c.get('nervios', []) if e_.get('zona') != 'capo']      # las salidas van sobre chapa lisa
        x0, m, z0, z1, *r = ad['slats']
        d, sl = (r + [.042, .30][len(r):])[:2] if len(r) < 2 else r[:2]
        A['rejillas'] = [dict(n=1, x=X(x0) + i * d, y0=z0 * lat, y1=z1 * lat, sesgo=sl) for i in range(m)]
    c['aderezos'] = A
    if v.sq > .5:
        c['deposito'] = dict(x=(-.06, .07), z=(-.115, -.005), forma='cuadro')
    else:
        c['deposito'] = dict(xc=max(-v.axle - .16, v.B + .52) - v.axle * -1, forma='redondo')
    if not q.get('clad') and año > 1990:
        A.setdefault('reflectantes', [dict(ang=(.70, .92, float(n.zr(v.bt - .163))), alto=.018)])
    alto = v.cola in ('sedan', 'fast', 'mid')
    c['antena'] = {**dict(tipo='aleta' if año >= 2006 else 'varilla'), **c.get('antena', {})}
    np_, y0 = car.get('pipes', 0), v.KZ(.42) * lat
    c['escape'] = {**dict(r=.036 if np_ >= 2 or car['motor']['hp'] >= 190 else .026, y={4: [y0 - .045, y0 + .045, -y0 + .045, -y0 - .045], 3: [-.048, .048], 2: [-y0 + .045, -y0 - .045]}.get(np_, [-y0])), **c.get('escape', {})}
    if car['motor']['k'] in 'eE':
        c['escape'] = None
    # cabina: estilo y colores del coche actual, y asientos alrededor de los mismos ojos
    cab = CABINA[cabina(car)]
    c['interior'] = {**dict(tela=TELA[car['brand']], aire=cab['aire'], cubo=cab['cubo'], visera=cab['visera'], ojo=(q['cx'] - .19, .35 * v.W / .818 * lat, 1.19 + q['cy'])), **c.get('interior', {}), 'pal': cab}
    c['acabados'] = {'salpicadero': ('grano_claro', cab['up']), 'plastico_int': ('grano_claro', cab['low']), 'puerta_int': ('grano_claro', cab['door']), 'techo_int': ('techo', cab['roof']), **c.get('acabados', {})}
    from aderezos import prepara
    prepara(k)
    if 'porton' not in c:
        import genera
        genera.juntas(k, np.concatenate(p3), np.concatenate(t3))
    k.rasgos = rasgos(k)
    return c


def _area(P):
    return .5 * np.sum(P[:, 0] * np.roll(P[:, 1], -1) - np.roll(P[:, 0], -1) * P[:, 1])


def _libra_toma(k, n, o):
    """Aparta del paso de rueda lo que quede demasiado cerca (nieblas y tomas laterales)."""
    if o.get('centro', 1):
        return o
    P = np.array(o['pts'], float)
    h = k.s
    yl = np.interp(P[:, 1].mean(), [h.zchin, h.zN], [1, 1]) * h.W
    for _k in range(30):
        # x de la chapa en ese (y, z)
        a = np.linspace(.02, 1.25, 60)
        z = P[:, 1].mean()
        p = n.del_(np.stack([a, np.full(60, z)], 1))[0]
        x = np.interp(P[:, 0].max(), p[:, 1], p[:, 0])
        if np.hypot(x - h.axle, z - k.zw) - k.Ra > .035 and P[:, 0].max() < p[:, 1].max() - .015:
            break
        P[:, 0] -= .008
    o['pts'] = P
    return o


def rasgos(k):
    """Lo que el coche actual tiene y el nuevo no puede perder: {rasgo: cuántos como mínimo}."""
    v, car, f, c = k.viejo, k.viejo.car, k.viejo.f, k.c
    R = {}
    G, B, L, t, ad = f.get('grille'), f.get('mouth') if car['year'] >= 1985 else None, f['lamp'], f['tail'], car.get('ad', {})
    if G:
        R['parrilla'] = 1
        if G.get('frame'):
            R['parrilla_marco'] = 1
        nb = sum(1 for a in ('bar', 'bar2') if G.get(a))
        if nb:
            R['parrilla_barra'] = nb
        if G.get('split'):
            R['parrilla_partida'] = 1
    if B:
        R['boca'] = 1
        if B.get('frame'):
            R['boca_marco'] = 1
    if f.get('vents'):
        R['tomas_lado'] = 2
    if f.get('fog') and car['year'] > 1985:
        R['niebla'] = 2
    if f.get('beam'):
        R['barra_luz'] = 1
    if f.get('nostril'):
        R['ollares'] = 2
    F, foc = v.faros()
    R['faro'], R['intermitente'] = 2, 2
    if len(foc):
        R['faro_foco'] = 2 * len(foc)
    if L.get('bezel'):
        R['faro_aro'] = 2 * len(F)
    if car['year'] >= 2008 and (L.get('drl') or L.get('ring') and L.get('round')):
        R['faro_drl'] = 2
    R['piloto'] = 2
    R['piloto_zona'] = 2 * (3 if t.get('dots') else len(t['zones']))
    if t.get('led') and car['year'] >= 2008:
        R['piloto_led'] = 2 * len(t['led'])
    R.update(emblema_del=1, emblema_tras=1, emblema_llanta=4, emblema_volante=1, rotulo=1, matricula_del=1, matricula_tras=1, deposito=2, tirador=4 if v.q.get('doors') == 5 else 2, retrovisor=2, antena=1, tercera_luz=1, limpia=2)
    if f.get('letter'):
        R['marca_tras'] = 1
    for a, b in (('scoop', 'toma_capo'), ('wing', 'aleron'), ('split', 'labio_del'), ('skirt', 'faldon'), ('fins', 'difusor'), ('aleta', 'aletines'), ('canard', 'canard'), ('persiana', 'persiana'), ('snorkel', 'snorkel')):
        if ad.get(a):
            R[b] = 1
    if ad.get('slats'):
        R['rejilla_capo'] = 2 * ad['slats'][1]
    if ad.get('focos'):
        R['foco'] = ad['focos'][0]
    if car.get('lip') and v.cola != 'pickup':
        R['labio_tras'] = 1
    if f.get('scoop') and v.cola == 'mid':
        R['toma_lado'] = 2
    if f.get('vent2'):
        R['salida_aleta'] = 2
    if v.golpes:
        R['parachoques_cromo'] = 2
    if (f.get('spare') or v.q.get('spare')) and v.cola == 'box':
        R['repuesto'] = 1
    if (f.get('rack') or v.q.get('rack')) and not v.alta and v.cola != 'pickup':
        R['baca'] = 2
    if car.get('lights') and not v.alta:
        R['luces_techo'] = 1
    if 'eE'.find(car['motor']['k']) < 0:
        R['escape'] = {4: 4, 3: 1, 2: 2}.get(car.get('pipes', 0), 1)
    if c.get('franjas'):
        R['franja'] = 1
    if c.get('dos'):
        R['dos_tonos'] = 1
    if c.get('techo2'):
        R['techo_negro'] = 1
    if c.get('cromo_lunas'):
        R['cromo_lunas'] = 1
    return R
