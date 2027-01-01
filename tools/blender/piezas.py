"""Despiece de la carrocería: corta la superficie por sus juntas y da a cada pieza canto, grosor y fondo."""
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.interpolate import LinearNDInterpolator, NearestNDInterpolator
from malla import *
from malla import _inward
from forma import Shape, ZONES
from nervios import Nervios, desplaza, afina

X, Y, Z = 0, 1, 2
# coches en los que la superficie a tres niveles mueve un canto lo justo para tapar algo del faro o del rótulo, o asomar el forro: con dos salen limpios
BASTAN2 = {'zirkel', 'peregrine', 'kokerboom', 'buleria', 'hyrske', 'tumbleweed', 'sandveld', 'tuisku', 'arashi', 'barami', 'correcaminos', 'fura', 'itadori', 'kaede', 'lucciola', 'vinterled', 'saci', 'holme', 'dubek', 'anker', 'curlew', 'haneul', 'tsubame', 'speicher', 'vespro', 'hinata', 'curupira', 'alegria', 'kaminari', 'suzume'}


def contorno(pts, r=.02):
    """Distancia a un contorno o a varios a la vez (faros redondos dobles, pilotos de tres círculos)."""
    L = pts if np.ndim(pts[0]) == 2 else [pts]
    F = [sdf(soften(p, r) if r else np.asarray(p, float)) for p in L]
    return F[0] if len(F) == 1 else lambda q: np.min([f(q) for f in F], 0)


class Patch:
    """Trozo de superficie leído por dos coordenadas (u, v): devuelve punto y normal."""

    def __init__(s, M, f):
        q = f(M.P)
        q = q + np.random.default_rng(1).normal(0, 1e-7, q.shape)
        A = np.concatenate([M.P, M.N], 1)
        s.i, s.n = LinearNDInterpolator(q, A), NearestNDInterpolator(q, A)

    def __call__(s, uv, d=0.):
        uv = np.atleast_2d(np.asarray(uv, float))
        a = s.i(uv)
        bad = np.isnan(a[:, 0])
        if bad.any():
            a[bad] = s.n(uv[bad])
        n = unit(a[:, 3:])
        return a[:, :3] + n * np.reshape(d, (-1, 1)), n


class Car(Nervios):
    def __init__(s, forma, cfg):
        s.s, s.c = Shape(forma), cfg
        s.parts, s.tiene = {}, {}
        h = s.s
        s.Ra, s.zw = cfg.get('Ra', h.R + .035), cfg.get('zw', h.R + .006)

    # ---- coordenadas auxiliares
    def sf(s, P): return P[:, Y] + (s.s.F - P[:, X])
    def sr(s, P): return P[:, Y] + (P[:, X] - s.s.B)

    def top(s, P, end=1):
        """Altura del borde del capó (o de la zaga) sobre cada punto."""
        h = s.s
        xc = h.corner(end)
        yc = (h.W * curve(h.planta, xc) - h.sec[8, 1]) * .5 ** (1 / (h.nf if end > 0 else h.nr))
        q = np.clip(P[:, Y] / yc, 0, 1)
        zc = h.zN if end > 0 else h.zT
        fr = h.crest(xc) + (zc - h.crest(xc)) * (1 - q ** 2.4)
        side = P[:, X] < xc if end > 0 else P[:, X] > xc
        return np.where(side, h.crest(P[:, X]), fr)

    def fv(s, P): return np.stack([s.sf(P), P[:, Z] - s.top(P, 1)], 1)     # faros: (recorrido desde el centro, altura bajo el capó)
    def rv(s, P): return np.stack([s.sr(P), P[:, Z] - s.top(P, -1)], 1)    # pilotos
    def yz(s, P): return P[:, [Y, Z]]
    def yv(s, P): return np.stack([P[:, Y], P[:, Z] - s.top(P, 1)], 1)
    def xz(s, P): return P[:, [X, Z]]

    def add(s, part, mesh, mat):
        if mesh is not None and len(mesh.T):
            s.parts.setdefault(part, []).append((mesh, mat))

    def lr(s, part, mesh, mat):
        """Añade una pieza y su reflejo. `part` lleva % donde va el lado."""
        if mesh is not None and len(mesh.T):
            s.add(part.replace('%', 'L'), mesh, mat)
            s.add(part.replace('%', 'R'), mesh.mirror(), mat)

    def mid(s, part, mesh, mat):
        if mesh is not None and len(mesh.T):
            s.add(part, mesh.both(), mat)

    # ---- relieve sobre la superficie
    ZN = ZONES

    def sculpt(s, M):
        """Ensancha los pasos de rueda y marca las líneas de carácter, los domos y los labios."""
        h, c = s.s, s.c
        M = afina(M, c.get('finura', 7))
        for x0 in (h.axle, -h.axle):       # la aleta nace y muere dentro de una banda estrecha: ahí la malla va tupida para que el reflejo no salga a trozos
            M = refine(M, lambda P, N, x0=x0: np.hypot(P[:, X] - x0, P[:, Z] - s.zw) - s.Ra - .065, lambda m: (abs(np.hypot(m.center()[:, X] - x0, m.center()[:, Z] - s.zw) - s.Ra - .06) < .12) & (m.center()[:, Y] > .4 * h.W), .024, .09, 2)
        fl, wd = c.get('aleta', (.012, .13))
        ids = [ZONES[k] for k in ('frente', 'lado', 'zaga')]
        m = np.zeros(len(M.P), bool)
        m[np.unique(M.T[np.isin(M.G, ids)])] = True

        def D(P, N):
            g = 0
            for x0, k in ((h.axle, c.get('aletaF', 1)), (-h.axle, c.get('aletaT', 1))):
                d = np.hypot(P[:, X] - x0, P[:, Z] - s.zw) - s.Ra
                g = g + fl * k * seda(wd, .0, d) * seda(.45, .75, P[:, Y] / h.W) * (.25 + .75 * seda(-.12, .10, P[:, Z] - s.zw))
            return np.stack([0 * g, g * m, 0 * g], 1)
        M = desplaza(M, D)
        for o in c.get('nervios', []):
            M = s.nervio(M, o)
        return s.labios(M)

    # ---- contornos
    def door_polys(s):
        h, d = s.s, s.c['puertas']
        zs = d['bajo']
        g = d.get('marco', .042)          # del borde de la puerta al cristal
        ap, rl = d.get('pilar', .050), d.get('canal', .020)
        rail = lambda x: h.rail(x) - rl
        xa, xb, xe = d['xa'], d['xb'], d.get('xe')
        belt = lambda x: h.crest(x)
        A0, A1 = np.array([h.xA - ap, belt(h.xA)]), np.array([h.xwr - ap - .01, rail(h.xwr)])
        at = lambda p, q, t: p + (q - p) * t
        cut = lambda z: at(A0, A1, (z - A0[1]) / (A1[1] - A0[1]))
        xBt = xb + d.get('dB', -.03)
        up = [(x, rail(x)) for x in np.linspace(A1[0] - .02, xBt, 10)]
        # canto delantero y pilar central: [(desvío en x, altura 0 faldón … 1 cintura)…]; cada marca y época tiene su corte
        fA = [(xa + dx, lerp(zs, belt(xa), t)) for dx, t in d.get('frente', [(-.012, 0), (0, .16), (0, .55), (-.025, .92)])]
        fB = [(xb + dx, lerp(zs, belt(xb), t)) for dx, t in d.get('pilarB', [(0, 0), (0, .2), (-.008, 1)])]
        sill = lambda x: belt(x) + d.get('alfeizar', .016)
        if 'xv' in d:        # el marco sube casi recto y delante queda un triángulo fijo
            xv, zv = d['xv'], d['zv']
            alto = [tuple(cut(zv + .03)), tuple(cut(rail(h.xwr) - .05))] if zv < rail(h.xwr) - .10 else []
            up = up if alto else [u for u in up if u[0] < xv - .06]
            top = min(zv, rail(xv) - .012)
            front = [*fA, (xv, belt(xv) + .03), (xv - .012, top - .02), *alto, *up, *fB[::-1]]
            fg = [(xv - g * .9, sill(xv)), (xv - .010 - g * .9, top - .03 - g * .6), *[tuple(np.array(a) - [g * .75, .012]) for a in alto[1:]]] + [(x, rail(x) - g) for x in np.linspace(A1[0] - .075, xBt + .034, 9) if x < xv - .08] + [(xb + .030, sill(xb))]
        else:
            front = [*fA, (min(xa - .05, A0[0] - .0), belt(xa) + .004), tuple(cut(belt(h.xA) + .06)), tuple(cut(rail(h.xwr) - .05)), *up, *fB[::-1]]
            xg0 = A0[0] - .055
            fg = [(xg0 + .02, sill(xg0)), tuple(cut(belt(h.xA) + .075) - [g * .75, 0]), tuple(cut(rail(h.xwr) - .05) - [g * .75, .012])] + [(x, rail(x) - g) for x in np.linspace(A1[0] - .075, xBt + .034, 9)] + [(xb + .030, sill(xb))]
        xB_ = xBt + .034
        if A1[0] - .075 < xB_ + .03:        # la luna llega tan atrás que la ventanilla acaba en punta: se cierra donde el pilar alcanza el canto trasero
            t = np.linspace(0, 1, 200)
            q = at(np.array([A0[0], A0[1]]), np.array(A1), t[:, None]) - [g * .75, .012]
            q = q[(q[:, 0] > xB_ + .040) & (q[:, 1] > fg[0][1] + .06)]
            fg = [fg[0], *[tuple(v) for v in q[::12]], tuple(q[-1]), (xB_ + .004, q[-1, 1] + .010), (xb + .030, sill(xb))]
        out = {'DF': soften(front, d.get('r', .03)), 'GF': soften(fg, d.get('rg', .016))}
        if d.get('puertas', 5) == 5:
            xt, ze = d['xt'], d['ze']
            rear = [*fB, *[(x, rail(x)) for x in np.linspace(xBt, xt, 10)], (lerp(xt, xe, .55), lerp(rail(xt), belt(xe), .5)), (xe, belt(xe) + .02), (xe + .012, belt(xe) - .10), (xe + .05, ze), (xe + .17, zs)]
            out['DR'] = soften(rear, d.get('r', .03))
            xq = d.get('xq', xe)
            rg = [(xb - .034, sill(xb)), *[(x, rail(x) - g) for x in np.linspace(xBt - .036, xt + d.get('gt', .03), 9)], (lerp(xt, xq, .55) + g * .9, lerp(rail(xt), belt(xe), .5)), (xq + g, sill(xq))]
            out['GR'] = soften(rg, d.get('rg', .016))
        if 'custodia' in d:
            Q = d['custodia'] if np.ndim(d['custodia'][0][0]) else [d['custodia']]
            for i, p in enumerate(Q):
                out['GQ' if i == 0 else f'GQ{i}'] = soften(p, d.get('rq', .03))
        return out

    def bajos_dos(s, P):
        """Altura sobre la línea del segundo color: paralela a la cintura y, en el morro, justo por debajo de los faros."""
        h, o = s.s, s.c['dos']
        z = h.crest(P[:, X]) + o['dz']
        if o.get('zf') is not None:
            z = lerp(z, o['zf'], smooth(h.axle - .10, h.axle + s.Ra + .10, P[:, X]))
        return P[:, Z] - z

    def medida(s, modo, P, sesgo=0., morro=None):
        """Coordenada en la que se miden las franjas."""
        if modo == 'cintura' and morro:
            x0, x1, d = morro
            x = np.minimum(P[:, X], x1)
            return P[:, Z] - s.s.crest(x) - d * smooth(x0, x1, x) + sesgo * (P[:, X] - s.s.B)
        return P[:, Z] - s.s.crest(P[:, X]) + sesgo * (P[:, X] - s.s.B) if modo == 'cintura' else abs(P[:, Y]) if modo == 'ancho' else P[:, Z] if modo == 'alto' else P[:, X]

    def cut(s):
        h, c = s.s, s.c
        M = s.sculpt(h.surface(c.get('niveles', 2 if s.id in BASTAN2 else 3)))
        zone = lambda *k: (lambda m: np.isin(m.G, [ZONES[i] for i in k]))
        band, side = zone('frente', 'lado', 'zaga'), zone('lado')
        A = {}
        s.f = A

        def cut(name, f, z, **k):
            nonlocal M
            A[name] = f
            M = imprint(M, lambda P, N: f(P), z, **k)
        ex = c.get('archn', 2.0)
        for n, x0 in (('af', h.axle), ('ar', -h.axle)):
            cut(n, lambda P, x0=x0: np.where(P[:, Y] > h.W * .5, (abs(P[:, X] - x0) ** ex + abs(P[:, Z] - s.zw) ** ex) ** (1 / ex) - s.Ra, 1), band, size=.030)
        zs = c['puertas']['bajo']
        cut('sill', lambda P: P[:, Z] - zs, side, size=.05)
        xb = c['corteF']    # línea paragolpes / aleta: [(z, x)…]
        cut('bf', lambda P: P[:, X] - curve(xb, P[:, Z]), zone('frente', 'lado'), size=.035)
        L = {k: sdf(v) for k, v in s.door_polys().items()}
        s.poly = s.door_polys()
        for k in L:
            z = zone('lado', 'cabina') if k[0] == 'D' else zone('cabina')
            cut(k, lambda P, k=k: L[k](P[:, [X, Z]]), z, size=.030 if k[0] == 'D' else .022)
        # capó
        q = lambda P: np.clip(P[:, Y] / h.wide(h.xA, 8), 0, 1)
        cow = lambda P: h.xA + (h.xc - h.xA) * (1 - q(P) ** 2.2)
        hs = c['capoL']     # medio ancho del capó: [(x, y)…]
        cut('hs', lambda P: P[:, Y] - curve(hs, P[:, X]), zone('capo'), size=.035)
        cut('hr', lambda P: P[:, X] - cow(P) - c.get('cowl', .055), zone('capo'), size=.040)
        # morro
        f = c['faro']
        fl = contorno(f['pts'], f.get('r', .02))
        cut('lamp', lambda P: fl(s.fv(P)), zone('frente', 'lado'), size=.016)
        for i, o in enumerate(c['tomas']):
            p = np.array(o['pts'], float)
            if o.get('centro', 1):
                p = np.concatenate([p, p[::-1] * [-1, 1]])
            o['poly'] = soften(p, o.get('r', .02))
            g = sdf(o['poly'])
            fn = s.yv if o.get('capo') else s.yz
            xq_ = h.corner(1) - .30
            cut(f'in{i}', lambda P, g=g, fn=fn: np.where(P[:, X] > xq_, g(fn(P)), 1.), zone('frente', 'lado'), size=.018)
        for i, st in enumerate(c.get('franjas', [])):
            for j, e in enumerate(st['lim']):
                cut(f'fr{i}{j}', lambda P, e=e, st=st: s.medida(st['modo'], P, st.get('sesgo', 0.), st.get('morro')) - e, zone(*st['zonas']), size=.05)
            for j, (x0, sesgo) in enumerate(st.get('fin', [])):       # remates inclinados: (x en la cintura, avance por metro bajado)
                cut(f'fx{i}{j}', lambda P, x0=x0, sesgo=sesgo: P[:, X] - x0 - sesgo * (P[:, Z] - h.crest(P[:, X])), zone(*st['zonas']), size=.05)
        # línea de cintura (separa el marco de la ventanilla del cuerpo de la puerta) y borde del revestido de plástico
        cut('cinta', lambda P: P[:, Z] - h.crest(P[:, X]) - .006, zone('cabina', 'lado'), size=.05)
        if c.get('dos'):      # bajos de otro color
            cut('dos', s.bajos_dos, band, size=.05)
        rv = c.get('revestido')
        if rv:
            zr = lambda P: h.bottom(P[:, X]) + rv[1] if np.isscalar(rv[1]) else curve(rv[1], P[:, X])
            cut('rev', lambda P: P[:, Z] - zr(P), band, size=.05)
            if rv[0] > .004:
                cut('rva', lambda P: np.minimum(A['af'](P), A['ar'](P)) - rv[0], band, size=.04)
        # huecos sueltos con fondo: tomas del costado, salidas de aleta, ollares
        for i, o in enumerate(c.get('huecos', [])):
            g = sdf(soften(np.array(o['pts'], float), o.get('r', .010)))
            a, b = (X, Z) if o['vista'] == 'lado' else (X, Y)
            cut(f'hu{i}', lambda P, g=g, a=a, b=b: g(P[:, [a, b]]), side if o['vista'] == 'lado' else zone('capo'), size=.018)
        # lunas
        s.glass_front(cut, zone)
        # zaga
        t = c['piloto']
        tl = contorno(t['pts'], t.get('r', .02))
        cut('tail', lambda P: tl(s.rv(P)), zone('zaga', 'lado'), size=.016)
        cut('br', lambda P: P[:, Z] - curve(c['corteR'], s.sr(P)), zone('zaga', 'lado'), size=.035)
        # si el paragolpes sube más que el paso de rueda, encima de la rueda se separa de la aleta por una línea recta
        enc = M.P[np.unique(M.T[side(M)])]
        enc = enc[abs(enc[:, X] + h.axle) < .05]
        if len(enc) and ((A['br'](enc) < -.004) & (A['ar'](enc) > .004)).any():
            cut('bt', lambda P: P[:, X] + h.axle, side, size=.035)
        for i, o in enumerate(c.get('traseras', [])):     # huecos del paragolpes trasero: mismo formato que las tomas, visto desde detrás
            p = np.array(o['pts'], float)
            if o.get('centro', 0):
                p = np.concatenate([p, p[::-1] * [-1, 1]])
            o['poly'] = soften(p, o.get('r', .012))
            g = sdf(o['poly'])
            cut(f'at{i}', lambda P, g=g: np.where(P[:, X] < 0, g(P[:, [Y, Z]]), 1.), zone('zaga', 'lado') if not o.get('centro', 0) else zone('zaga'), size=.018)
        for k, sg in (('cara_baja', 1), ('zaga_baja', -1)):      # parte de abajo del paragolpes en otro acabado: [(y, z)…]
            if c.get(k):
                cut(k, lambda P, k=k, sg=sg: np.where(P[:, X] * sg > 0, P[:, Z] - curve(c[k]['z'], P[:, Y]), 1.), zone('frente' if sg > 0 else 'zaga', 'lado'), size=.045)
        K = c['porton']
        kp = sdf(soften(np.concatenate([np.array(K['pts'], float), np.array(K['pts'], float)[::-1] * [-1, 1]]), K.get('r', .03)))
        xe = h.B8
        # distancia al canto de la tapa: hacia delante por arriba, hacia abajo por detrás; suma continua, para que la junta no haga un escalón en las colas redondas
        t0 = float(s.top(np.array([[h.B, 0., 0.]]), -1)[0])

        def caida(P):          # arriba sigue la curva del canto; abajo, la horizontal del paragolpes
            t = s.top(P, -1)
            return np.minimum(P[:, Z] - t + (t - t0) * smooth(.06, .24, t - P[:, Z]), 0)
        
        def alto(P):           # más abajo del canto manda la altura: la panza de la zaga también se va hacia delante y no es tapa
            d, g = P[:, X] - xe, 1 - smooth(.08, .16, s.top(P, -1) - P[:, Z])
            return np.maximum(d, 0) * g + caida(P) * (1 - smooth(.03, .08, d) * g)
        s.kuv = (lambda P: np.stack([P[:, Y], alto(P)], 1)) if K['tipo'] == 'tapa' else (lambda P: P[:, [Y, Z]])
        # el portón de una caja se lleva también su canto de arriba: al bajarlo no queda una barra cruzada
        s.xcaja = min(q[0] for q in c['caja']['pts']) + .02 if 'caja' in c else -9.
        cut('trunk', lambda P: kp(s.kuv(P)) if K['tipo'] != 'caja' else np.where(P[:, X] < s.xcaja, kp(s.kuv(P)), 1.), zone('zaga', 'luneta') if K['tipo'] == 'porton' else zone('zaga', 'maletero'), size=.030)
        if 'caja' in c:
            bx = sdf(soften(c['caja']['pts'], .04))
            cut('bed', lambda P: bx(P[:, [X, Y]]), zone('maletero'), size=.05)
        # un corte puede comerse una esquirla pegada al eje: sus vértices vuelven al centro y la chapa queda cerrada
        for l in loops(M.T):
            l = np.array(l)
            l = l[(M.P[l, Y] > 0) & (M.P[l, Y] < .005)]
            M.P[l, Y] = 0
        s.M = M
        s.label()
        return s

    def glass_front(s, cut, zone):
        """Parabrisas y luneta: contorno en (ancho relativo, altura relativa) llevado a metros."""
        h, c = s.s, s.c
        yA, yr = h.wide(h.xA, 8), h.railw(h.xwr)

        def wuv(P):
            z0, z1 = h.crest(h.xA), h.rail(h.xwr)
            t = (P[:, Z] - z0) / (z1 - z0)
            hw = yA + (yr - yA) * np.clip(t, -.2, 1.2)
            q = np.clip(P[:, Y] / hw, 0, 1.2)
            b, e = z0 + (h.zc - z0) * (1 - q ** 2), z1 + (h.roof(h.xw) - z1) * (1 - q ** 2.3)
            return np.stack([q * (yA + yr) / 2, (P[:, Z] - b) / (e - b) * c['luna'].get('L', .85)], 1)
        s.wuv = wuv
        L, y = c['luna'].get('L', .85), (yA + yr) / 2
        m = c['luna'].get('margen', .045)
        poly = lambda k: soften([(-y + m + k, .015 + k), (y - m - k, .015 + k), (y - m - k, L - .028 - k), (-y + m + k, L - .028 - k)], .035)
        a = sdf(poly(0))
        cut('ws', lambda P: a(wuv(P)), zone('luna'), size=.035)
        # luneta
        r = c['luneta']
        rp = np.array(r['pts'], float)
        full = lambda k: offset_poly(soften(np.concatenate([rp, rp[::-1] * [-1, 1]]), r.get('r', .04)), -k)
        ra = sdf(full(0))
        cut('rs', lambda P: ra(P[:, [Y, Z]]), zone('luneta'), size=.030)

    def label(s):
        """Reparte las caras entre las piezas."""
        h, c, M, A = s.s, s.c, s.M, s.f
        C = M.center()
        v = {k: f(C) for k, f in A.items()}
        g = {k: M.G == i for k, i in ZONES.items()}
        band = g['frente'] | g['lado'] | g['zaga']
        lab = np.full(len(M.T), 'chasis', dtype='U16')
        x = C[:, X]
        # costado
        xa = c['puertas']['xa']
        lab[band & (x > xa - .3) & (v['bf'] < 0) & (C[:, Z] > c['puertas']['bajo'])] = 'aletaF'
        lab[band & (x > h.axle) & (C[:, Z] <= c['puertas']['bajo'])] = 'paraF'
        lab[band & (x > 0) & (v['bf'] >= 0)] = 'paraF'
        lab[g['capo']] = 'aletaF'
        lab[g['capo'] & (v['hs'] < 0) & (v['hr'] < 0)] = 'cowl'
        lab[g['capo'] & (v['hs'] < 0) & (v['hr'] >= 0)] = 'capo'
        tras = band & (x < c.get('xaletaR', -.2)) & (C[:, Z] > c['puertas']['bajo'])
        lab[tras] = 'aletaR'
        lab[band & (x < -h.axle) & (v['br'] < 0)] = 'paraR'
        lab[band & (x < -h.axle) & (C[:, Z] <= c['puertas']['bajo'])] = 'paraR'
        if h.deck:
            lab[g['maletero']] = 'aletaR'
        for k, n in (('DF', 'puertaF'), ('DR', 'puertaR')):
            if k in v:
                lab[(g['lado'] | g['cabina']) & (v[k] < 0)] = n
        lab[(x < 0) & np.isin(lab, ['aletaF'])] = 'chasis'
        for k, n in (('GF', 'lunaF'), ('GR', 'lunaR'), ('GQ', 'lunaQ'), ('GQ1', 'lunaQ')):
            if k in v:
                lab[g['cabina'] & (v[k] < 0)] = n
        # morro
        for i, o in enumerate(c['tomas']):
            lab[(g['frente'] | g['lado']) & (x > 0) & (v[f'in{i}'] < 0)] = f'toma{i}'
        lab[(g['frente'] | g['lado']) & (x > 0) & (v['lamp'] < 0)] = 'faro'
        lab[g['luna'] & (v['ws'] < 0)] = 'parabrisasN'
        # zaga
        k = {'tapa': g['zaga'] | g['maletero'], 'porton': g['zaga'] | g['luneta'], 'caja': g['zaga'] | g['maletero'] & (x < s.xcaja)}[c['porton']['tipo']]
        lab[k & (v['trunk'] < 0)] = 'porton'
        if 'bed' in v:
            lab[g['maletero'] & (v['bed'] < 0)] = 'caja'
        lab[(g['zaga'] | g['lado']) & (x < 0) & (v['tail'] < 0)] = 'piloto'
        if c['piloto'].get('parte'):       # el piloto se reparte entre la aleta y la tapa
            lab[(lab == 'piloto') & k & (v['trunk'] < 0)] = 'pilotoT'
        lab[g['luneta'] & (v['rs'] < 0)] = 'lunetaN'
        for i, o in enumerate(c.get('traseras', [])):
            lab[(lab == 'paraR') & (v[f'at{i}'] < 0)] = f'atras{i}'
        for i, o in enumerate(c.get('huecos', [])):
            m = (g['lado'] if o['vista'] == 'lado' else g['capo']) & (v[f'hu{i}'] < 0) & np.isin(lab, o['en'])
            lab[m] = f'hueco{i}'
        for a in ('af', 'ar'):
            lab[band & (v[a] < 0)] = 'nada'
        lab = s.sin_islas(lab, M)
        s.lab, s.zona = lab, M.G.copy()
        s.M.G = s.acabado(C, v)
        s._kd = {}

    def sin_islas(s, lab, M):
        """Las esquirlas que los cortes dejan sueltas (y que abrirían una raja en la junta) pasan a la pieza vecina."""
        A, B, D = (M.P[M.T[:, i]] for i in range(3))
        area = np.linalg.norm(np.cross(B - A, D - A), axis=1) / 2
        e = np.sort(np.concatenate([M.T[:, [0, 1]], M.T[:, [1, 2]], M.T[:, [2, 0]]]), 1)
        f = np.tile(np.arange(len(M.T)), 3)
        o = np.lexsort((e[:, 1], e[:, 0]))
        e, f = e[o], f[o]
        k = np.nonzero((e[1:] == e[:-1]).all(1))[0]
        par = np.concatenate([np.stack([f[k], f[k + 1]], 1), np.stack([f[k + 1], f[k]], 1)])
        lab = lab.copy()
        for _ in range(3):
            propio = np.bincount(par[:, 0], lab[par[:, 0]] == lab[par[:, 1]], len(lab))
            # esquirla: pequeña y con un solo lado (o ninguno) unido a los suyos
            m = np.nonzero((propio <= 1) & (area < 1.2e-5) & (abs(M.center()[:, Y]) < .012) | (propio == 0) & (area < 4e-5))[0]
            if not len(m):
                break
            for i in m:
                v = lab[par[par[:, 0] == i, 1]]
                v = v[v != lab[i]]
                if len(v):
                    lab[i] = max(set(v), key=list(v).count)
        # trozos sueltos de una pieza (el pico de un faro que asoma en la aleta, por ejemplo)
        for r, tope in (('faro', .12), ('piloto', .08), ('pilotoT', .08), ('capo', .03), ('porton', .03), ('paraF', .02), ('paraR', .02), ('puertaF', .03), ('puertaR', .03)):
            u = lab[par[:, 0]] == lab[par[:, 1]]
            u &= lab[par[:, 0]] == r
            i = np.nonzero(lab == r)[0]
            if not len(i):
                continue
            _, com = connected_components(coo_matrix((np.ones(u.sum()), (par[u, 0], par[u, 1])), (len(lab),) * 2), False)
            A_ = np.bincount(com[i], area[i], com.max() + 1)
            for q in np.nonzero((A_ > 0) & (A_ < tope * A_.max()))[0]:
                t = (com == q) & (lab == r)
                v = lab[par[t[par[:, 0]] & ~t[par[:, 1]], 1]]
                v = v[v != 'nada']
                if len(v):
                    lab[t] = max(set(v), key=list(v).count)
        return lab

    def acabado(s, C, v):
        """Acabado de cada cara de la chapa: 0 pintura, 1 segundo color, 2 negro brillo, 3 plástico con grano, 4 negro mate, 5 fibra."""
        h, c = s.s, s.c
        A = np.zeros(len(C), int)
        zona = lambda *k: np.isin(s.zona, [ZONES[i] for i in k])
        # franjas y segundo color
        for i, f in enumerate(c.get('franjas', [])):
            k = zona(*f['zonas'])
            m = k & (v[f'fr{i}0'] > 0) & (v[f'fr{i}1'] < 0)
            if 'fin' in f:
                m &= (v[f'fx{i}0'] > 0) & (v[f'fx{i}1'] < 0)
            A[m] = f.get('acabado', 1)
        if c.get('dos'):
            A[zona('lado', 'frente', 'zaga') & (v['dos'] < 0)] = 1
        if c.get('techo2'):
            A[zona('techo') | (zona('cabina', 'luna', 'luneta') & (s.lab == 'chasis'))] = c['techo2'] if c['techo2'] is not True else 1
        if c.get('capo5'):
            A[s.lab == 'capo'] = 5
        # marcos de las ventanillas y pilar central
        arriba = np.isin(s.lab, ['puertaF', 'puertaR']) & (v['cinta'] > 0)
        mk = c.get('marcos', 'pilar')
        n = {'mate': 4, 'negro': 2, 'pilar': 2}.get(mk, 0)
        if mk == 'pilar':
            xb = c['puertas']['xb']
            arriba &= abs(C[:, X] - xb) < c['puertas'].get('ancho_pilar', .075)
        if n:
            A[arriba] = n
        for k, reg in (('cara_baja', 'paraF'), ('zaga_baja', 'paraR')):
            if c.get(k):
                aleta, sg = ('aletaF', 1) if k == 'cara_baja' else ('aletaR', -1)
                A[((s.lab == reg) | (s.lab == aleta) & (C[:, X] * sg > h.axle)) & (v[k] < 0)] = c[k].get('acabado', 4)
        # revestido de plástico en pasos de rueda y bajos
        r = c.get('revestido')
        if r:
            arco = (np.minimum(v['af'], v['ar']) < r[0]) if r[0] > .004 else np.zeros(len(C), bool)
            A[zona('lado', 'frente', 'zaga') & ((arco & (v['rev'] < .9)) | (v['rev'] < 0))] = r[2] if len(r) > 2 else 3
        return A

    def region(s, *names):
        return s.M.take(np.isin(s.lab, names))
