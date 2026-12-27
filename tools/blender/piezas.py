"""Despiece de la carrocería: corta la superficie por sus juntas y da a cada pieza canto, grosor y fondo."""
import numpy as np
from scipy.interpolate import LinearNDInterpolator, NearestNDInterpolator
from malla import *
from malla import _inward
from forma import Shape, ZONES

X, Y, Z = 0, 1, 2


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


class Car:
    def __init__(s, forma, cfg):
        s.s, s.c = Shape(forma), cfg
        s.parts = {}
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
    def sculpt(s, M):
        h, c = s.s, s.c
        P, N = M.P, M.N
        band = P[:, Z] < h.crest(P[:, X]) + .01
        fl, wd = c.get('aleta', (.012, .13))
        for x0, k in ((h.axle, c.get('aletaF', 1)), (-h.axle, 1)):
            d = np.hypot(P[:, X] - x0, P[:, Z] - s.zw) - s.Ra
            up = smooth(-.12, .10, P[:, Z] - s.zw)
            a = fl * k * smooth(wd, .0, d) * smooth(.45, .75, P[:, Y] / h.W) * (.25 + .75 * up)
            P[:, Y] += np.where(band, a, 0)
        for f in c.get('relieve', []):
            P += N * f(s, P, N)[:, None]
        return M.renormal()

    # ---- contornos
    def door_polys(s):
        h, d = s.s, s.c['puertas']
        zs = d['bajo']
        g = d.get('marco', .042)          # del borde de la puerta al cristal
        ap, rl = d.get('pilar', .050), d.get('canal', .020)
        rail = lambda x: h.rail(x) - rl
        xa, xb, xe = d['xa'], d['xb'], d['xe']
        belt = lambda x: h.crest(x)
        A0, A1 = np.array([h.xA - ap, belt(h.xA)]), np.array([h.xwr - ap - .01, rail(h.xwr)])
        at = lambda p, q, t: p + (q - p) * t
        cut = lambda z: at(A0, A1, (z - A0[1]) / (A1[1] - A0[1]))
        xBt = xb + d.get('dB', -.03)
        up = [(x, rail(x)) for x in np.linspace(A1[0] - .02, xBt, 10)]
        front = [(xa - .012, zs), (xa, zs + .10), (xa, .55 * belt(xa) + .45 * zs), (xa - .025, belt(xa) - .05), (min(xa - .05, A0[0] - .0), belt(xa) + .004), tuple(cut(belt(h.xA) + .06)), tuple(cut(rail(h.xwr) - .05)), *up, (xb - .008, belt(xb)), (xb, zs + .12), (xb, zs)]
        sill = lambda x: belt(x) + d.get('alfeizar', .016)
        xg0 = A0[0] - .055
        fg = [(xg0 + .02, sill(xg0)), tuple(cut(belt(h.xA) + .075) - [g * .75, 0]), tuple(cut(rail(h.xwr) - .05) - [g * .75, .012])] + [(x, rail(x) - g) for x in np.linspace(A1[0] - .075, xBt + .034, 9)] + [(xb + .030, sill(xb))]
        out = {'DF': soften(front, d.get('r', .03)), 'GF': soften(fg, d.get('rg', .016))}
        if d.get('puertas', 5) == 5:
            xt, ze = d['xt'], d['ze']
            rear = [(xb, zs), (xb, zs + .12), (xb - .008, belt(xb)), *[(x, rail(x)) for x in np.linspace(xBt, xt, 10)], (lerp(xt, xe, .55), lerp(rail(xt), belt(xe), .5)), (xe, belt(xe) + .02), (xe + .012, belt(xe) - .10), (xe + .05, ze), (xe + .17, zs)]
            out['DR'] = soften(rear, d.get('r', .03))
            xq = d.get('xq', xe)
            rg = [(xb - .034, sill(xb)), *[(x, rail(x) - g) for x in np.linspace(xBt - .036, xt + d.get('gt', .03), 9)], (lerp(xt, xq, .55) + g * .9, lerp(rail(xt), belt(xe), .5)), (xq + g, sill(xq))]
            out['GR'] = soften(rg, d.get('rg', .016))
        if 'custodia' in d:
            out['GQ'] = soften(d['custodia'], d.get('rq', .03))
        return out

    def cut(s):
        h, c = s.s, s.c
        M = s.sculpt(h.surface(2))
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
        fl = sdf(soften(f['pts'], f.get('r', .02)))
        cut('lamp', lambda P: fl(s.fv(P)), zone('frente', 'lado'), size=.016)
        for i, o in enumerate(c['tomas']):
            p = np.array(o['pts'], float)
            if o.get('centro', 1):
                p = np.concatenate([p, p[::-1] * [-1, 1]])
            o['poly'] = soften(p, o.get('r', .02))
            g = sdf(o['poly'])
            fn = s.yv if o.get('capo') else s.yz
            cut(f'in{i}', lambda P, g=g, fn=fn: g(fn(P)), zone('frente', 'lado') if o.get('centro', 1) == 0 else zone('frente'), size=.018)
        for i, st in enumerate(c.get('franjas', [])):
            for j, e in enumerate(st['lim']):
                cut(f'fr{i}{j}', lambda P, e=e, st=st: st['f'](s, P) - e, zone(*st['zonas']), size=.05)
        # lunas
        s.glass_front(cut, zone)
        # zaga
        t = c['piloto']
        tl = sdf(soften(t['pts'], t.get('r', .02)))
        cut('tail', lambda P: tl(s.rv(P)), zone('zaga', 'lado'), size=.016)
        cut('br', lambda P: P[:, Z] - curve(c['corteR'], s.sr(P)), zone('zaga', 'lado'), size=.035)
        K = c['porton']
        kp = sdf(soften(np.concatenate([np.array(K['pts'], float), np.array(K['pts'], float)[::-1] * [-1, 1]]), K.get('r', .03)))
        xe = h.B8
        s.kuv = (lambda P: np.stack([P[:, Y], np.where(P[:, Z] > s.top(P, -1) - .004, np.maximum(P[:, X] - xe, 0), P[:, Z] - s.top(P, -1))], 1)) if K['tipo'] == 'tapa' else (lambda P: P[:, [Y, Z]])
        cut('trunk', lambda P: kp(s.kuv(P)), zone('zaga', 'maletero') if K['tipo'] == 'tapa' else zone('zaga', 'luneta') if K['tipo'] == 'porton' else zone('zaga'), size=.030)
        if 'caja' in c:
            bx = sdf(soften(c['caja']['pts'], .04))
            cut('bed', lambda P: bx(P[:, [X, Y]]), zone('maletero'), size=.05)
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
        a, b = sdf(poly(0)), sdf(poly(.030))
        cut('ws', lambda P: a(wuv(P)), zone('luna'), size=.035)
        cut('wsf', lambda P: b(wuv(P)), zone('luna'), size=.06)
        # luneta
        r = c['luneta']
        rp = np.array(r['pts'], float)
        full = lambda k: offset_poly(soften(np.concatenate([rp, rp[::-1] * [-1, 1]]), r.get('r', .04)), -k)
        ra, rb = sdf(full(0)), sdf(full(.026))
        cut('rs', lambda P: ra(P[:, [Y, Z]]), zone('luneta'), size=.030)
        cut('rsf', lambda P: rb(P[:, [Y, Z]]), zone('luneta'), size=.05)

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
        for k, n in (('GF', 'lunaF'), ('GR', 'lunaR'), ('GQ', 'lunaQ')):
            if k in v:
                lab[g['cabina'] & (v[k] < 0)] = n
        # morro
        lab[(g['frente'] | g['lado']) & (x > 0) & (v['lamp'] < 0)] = 'faro'
        for i, o in enumerate(c['tomas']):
            lab[(g['frente'] | g['lado']) & (x > 0) & (v[f'in{i}'] < 0)] = f'toma{i}'
        lab[g['luna'] & (v['ws'] < 0)] = 'parabrisasN'
        lab[g['luna'] & (v['wsf'] < 0)] = 'parabrisas'
        # zaga
        k = {'tapa': g['zaga'] | g['maletero'], 'porton': g['zaga'] | g['luneta'], 'caja': g['zaga']}[c['porton']['tipo']]
        lab[k & (v['trunk'] < 0)] = 'porton'
        if 'bed' in v:
            lab[g['maletero'] & (v['bed'] < 0)] = 'caja'
        lab[(g['zaga'] | g['lado']) & (x < 0) & (v['tail'] < 0)] = 'piloto'
        lab[g['luneta'] & (v['rs'] < 0)] = 'lunetaN'
        lab[g['luneta'] & (v['rsf'] < 0)] = 'luneta'
        for a in ('af', 'ar'):
            lab[band & (v[a] < 0)] = 'nada'
        s.lab, s.zona = lab, M.G.copy()
        s.M.G = s.acabado(C, v)
        s._kd = {}

    def acabado(s, C, v):
        """Acabado de cada cara de la chapa: 0 pintura, 1 franja, 2 negro."""
        return np.zeros(len(C), int)

    def region(s, *names):
        return s.M.take(np.isin(s.lab, names))
