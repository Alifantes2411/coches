"""Remates con nombre propio que llevaban los coches del juego: alerones, viseras, tomas, ollares, bacas, rueda de repuesto, parachoques cromados, barras de luz…
Cada uno copia la idea del coche actual (src/cars/inventados/aderezos.js y fabrica.js) con volumen, canto y juntas de verdad."""
import numpy as np
from scipy.spatial import cKDTree
from malla import *
from malla import _inward
from chapa import tira, tubo, JUNTA
from piezas import Patch, X, Y, Z
from cara import base, coloca, cuenco
from forma import ZONES

EX, EY, EZ = np.eye(3)


def cerrado(S, angle=45):
    """Tubo de secciones [i][j] con las tapas puestas y mirando hacia fuera."""
    S = np.asarray(S, float)
    return orient_local(grid(S, closed_v=True, angle=angle, cap=3), resample(S.mean(1), len(S)))


def ala(c, e, n=12):
    """Perfil de ala: cuerda c (borde de ataque en +x), grueso e."""
    t = (1 - np.cos(np.linspace(0, np.pi, n + 1))) / 2
    y = e * 2.6 * (.2969 * np.sqrt(t) - .126 * t - .3516 * t ** 2 + .2843 * t ** 3 - .09 * t ** 4) + .0014
    return np.concatenate([np.stack([c * (.5 - t), y], 1), np.stack([c * (.5 - t), -y * .62], 1)[1:-1][::-1]])


class Aderezos:
    # ---------------------------------------------------------------- lectores
    def arriba(s):
        """Lector de toda la parte de arriba (techo, luneta, tapa): (x, |y|) → punto y normal."""
        if not hasattr(s, '_arriba'):
            m = np.isin(s.zona, [ZONES[k] for k in ('techo', 'luneta', 'maletero')]) | (s.zona == ZONES['zaga']) & (s.M.N[s.M.T].mean(1)[:, 2] > .55)
            s._arriba = Patch(s.M.take(m), lambda P: P[:, [X, Y]])
        return s._arriba

    def en(s, L, x, y, d=0.):
        """Lee con el signo de y puesto."""
        x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float))
        p, n = L(np.stack([x.ravel(), abs(y.ravel())], 1), d)
        g = np.where(y.ravel() < 0, -1., 1.)[:, None] * [0, 1, 0] + [1, 0, 1]
        return p * g, n * g

    def borde_techo(s):
        """Línea donde el techo se encuentra con la luneta: x(y), z(y)."""
        T = s.M.T
        a = np.unique(T[s.zona == ZONES['techo']])
        b = np.unique(T[s.zona == ZONES['luneta']])
        e = np.intersect1d(a, b)
        p = s.M.P[e]
        p = p[np.argsort(p[:, Y])]
        n = s.M.N[e][np.argsort(s.M.P[e][:, Y])]
        return p, n

    # ---------------------------------------------------------------- alerones
    def visera(s, H=.05, c=.17, half=.47, acab='Paint', gurney=False):
        """Prolonga el techo de un portón y baja por los lados. Va en el portón y se abre con él."""
        h = s.s
        p, _n = s.borde_techo()
        half = min(half * h.W / .818, p[:, Y].max() - .035)
        k = np.linspace(-1, 1, 41)
        y = half * k
        xb, zb = np.interp(abs(y), p[:, Y], p[:, X]), np.interp(abs(y), p[:, Y], p[:, Z])
        q, _ = s.en(s.arriba(), xb + .10, y)
        pen = np.clip((zb - q[:, Z]) / (xb - q[:, X] - 1e-9), 0, .32)         # el techo sigue con la caída que trae
        q, _ = s.en(s.arriba(), xb - c * .95, y)
        pen = np.minimum(np.minimum(pen, .13), np.maximum(-.17, ((zb - q[:, Z]) - .052 - H * .30) / (c * .95)))      # sobre un cristal tumbado se despega de él: tiene que verse como alerón
        pen = np.full_like(pen, pen[len(pen) // 2 - 6:len(pen) // 2 + 7].mean()) * (1 - .4 * abs(k) ** 4) + pen * .4 * abs(k) ** 4
        R = Patch(s.M.take(np.isin(s.zona, [ZONES['luneta'], ZONES['zaga']])), lambda P: P[:, [Y, Z]])
        V = np.array(s.c['luneta']['pts'], float)[:, :2]                    # por debajo no pasa del borde de arriba del cristal: en los portones tumbados asomaba una tira de chapa sobre la luneta
        e0, e1 = V, np.roll(V, -1, 0)
        zv = np.array([max([lerp(a[1], b[1], (v - a[0]) / (b[0] - a[0])) for a, b in zip(e0, e1) if min(a[0], b[0]) <= v <= max(a[0], b[0]) and abs(b[0] - a[0]) > 1e-6], default=-9.) for v in abs(y)])
        baja = np.clip(zb - zv - .012, .012, .058)
        baja = np.minimum.reduce([np.pad(baja, 3, 'edge')[i:i + len(y)] for i in range(7)])
        bajo = R(np.stack([abs(y), zb - baja], 1))[0]
        L = c * (1 - .10 * k ** 2) * (1 - .55 * abs(k) ** 14)
        dr = H * abs(k) ** 5
        f = lambda dx, dz: np.stack([xb + dx, y, zb + dz], 1)
        S = np.stack([f(-.001 + 0 * y, .0005 + 0 * y), f(-.014 + 0 * y, .0065 - .014 * pen), f(-L * .55, .008 - L * .55 * pen - dr * .30), f(-L * .93, .0045 - L * pen - dr * .55),
                      f(-L, -.001 - L * pen - dr * .55), f(-L * .985, -.010 - L * pen - dr * .55), f(-L * .5, -.034 - L * .5 * pen - dr * .6), np.stack([bajo[:, X] - .002, y, zb - baja + .002], 1), np.stack([bajo[:, X] + .012, y, zb - baja + .008], 1)], 1)
        s.add('Trunk_Lid', cerrado(S, 38), acab)
        if gurney:
            a, b = S[:, 3], S[:, 4]
            G = np.stack([a + [.020, 0, .004], a + [-.006, 0, .013], a + [-.0085, 0, .011], b + [-.006, 0, -.004], b + [.012, 0, -.003]], 1)
            s.add('Trunk_Lid', cerrado(G, 30), 'negro_brillo')
        s._ala_x = float(xb.min() - c)

    def pato(s, H=.04, half=.62, acab='Paint', largo=.16):
        """Labio que nace de la tapa del maletero y sube hacia atrás."""
        h = s.s
        T = s.region('porton')
        half = min(half * h.W / .818, T.P[T.P[:, Z] > h.zT - .06][:, Y].max() - .012)
        k = np.linspace(-1, 1, 45)
        y = half * k
        D = Patch(s.M.take(np.isin(s.lab, ['porton'])), lambda P: P[:, [X, Y]])
        # canto de la tapa: donde la chapa deja de mirar hacia arriba
        ar = T.N[T.T].mean(1)[:, Z] > .50
        if h.deck and ar.any():
            D = Patch(T.take(ar), lambda P: P[:, [X, Y]])
        C, u0 = T.P[np.unique(T.T[ar])] if ar.any() else T.P, np.linspace(0, half, 23)
        bx = np.array([np.sort(C[abs(C[:, Y] - v) < .045, X])[:3].mean() if (abs(C[:, Y] - v) < .045).any() else np.nan for v in u0])
        if not h.deck:
            zl = min(p[1] for p in s.c['luneta']['pts']) - .040
            half = min(half, T.P[abs(T.P[:, Z] - zl) < .03][:, Y].max() - .010)
            y = half * k
            bx = s.zagaP(np.stack([np.linspace(0, half, 23), np.full(23, zl)], 1))[0][:, X]
        if not h.deck:        # zaga tumbada: cola de pato que sale de la chapa por debajo de la luneta
            zl += .012
            pos = lambda dz: s.zagaP(np.stack([abs(y), np.full(45, zl + dz)], 1))[0] * np.stack([0 * y + 1, np.where(y < 0, -1, 1), 0 * y + 1], 1)
            e = (1 - abs(k) ** 9)[:, None]
            suave = lambda P: np.stack([np.stack([k ** 0, k ** 2, k ** 4, k ** 8], 1) @ np.linalg.lstsq(np.stack([k ** 0, k ** 2, k ** 4, k ** 8], 1), P[:, X], rcond=None)[0], y, P[:, Z]], 1)
            pa, pm, pb, pz = pos(.030), suave(pos(.014)), suave(pos(0)), pos(-.034 * (1 - abs(k) ** 5) - .004)
            sal, alza = .030 + H * .75, .004 + H * .42
            pu = pb + e * [-sal, 0, alza]
            S = np.stack([pa + [.002, 0, .0002], pa + [-.003, 0, .0022], lerp(pm, pu, .22) + e * [0, 0, .004], lerp(pm, pu, .62) + e * [0, 0, .003], pu + [0, 0, .001], pu + [-.004, 0, -.003], pu + [-.002, 0, -.009],
                          lerp(pb, pu, .5) + e * [0, 0, -.017] - [.002, 0, 0], pz + [-.0025, 0, 0], pz + [.012, 0, .004]], 1)
            s.add('Trunk_Lid', cerrado(S, 40), acab)
            return
        bx = np.where(np.isnan(bx), np.nanmax(bx), bx)
        v = np.flatnonzero(bx - bx[:4].mean() > .13)       # cola muy redonda: el labio acaba antes de que el canto se vaya hacia delante
        if len(v) and v[0] > 8:
            n_ = v[0] - 1
            half = u0[n_]
            y, u0, bx = half * k, np.linspace(0, half, 23), np.interp(np.linspace(0, half, 23), u0, bx)
        liso = lambda u, z: np.stack([u ** 0, u ** 2, u ** 4, u ** 8], 1) @ np.linalg.lstsq(np.stack([u ** 0, u ** 2, u ** 4, u ** 8], 1), z, rcond=None)[0]     # curva pareja y simétrica: el canto no hereda los escalones de la malla
        xe = np.interp(abs(y), np.linspace(0, half, 23), liso(np.linspace(0, 1, 23), bx)) + .006
        e = (1 - abs(k) ** 7)
        # el labio es la propia chapa de la tapa levantada: nunca se hunde ni se despega, y muere en los extremos
        xe = lambda P: np.interp(abs(P[:, Y]), u0, liso(np.linspace(0, 1, 23), bx)) + .004
        ze_ = s.en(D, np.interp(u0, u0, xe(np.stack([0 * u0, u0, 0 * u0], 1))), u0)[0][:, Z]
        ze = lambda P: np.interp(abs(P[:, Y]), u0, liso(np.linspace(0, 1, 23), ze_))
        kv = lambda P: np.stack([P[:, Y], np.maximum(P[:, X] - xe(P), 0) + np.minimum(P[:, Z] - ze(P), 0) * (1 - smooth(.02, .06, P[:, X] - xe(P)))], 1)
        borde = kv(np.concatenate([T.P[L] for L in loops(T.T)]))
        borde = borde[(borde[:, 0] > .2) & (borde[:, 1] < largo + .01)]
        cabe = lambda b_: min([half] + list(borde[borde[:, 1] > -b_ - .004, 0] - .012))
        baja = next((b_ for b_ in (.030, .022, .015, .010) if cabe(b_) > half * .85), .030)        # si los pilotos se comen la tapa por debajo del canto, falda más corta en vez de labio más estrecho
        half = cabe(baja)
        g = sdf(soften([(-.5, -baja), (half, -baja), (half, largo), (-.5, largo)], .020, .004))
        v = kv(T.P)[T.T]
        m = T.take(((v[..., 0].min(1) < half + .03) & (v[..., 1].max(1) > -baja - .03) & (v[..., 1].min(1) < largo + .03)))
        m = imprint(tupida(m, .014), lambda P, N: g(kv(P)), lambda M_: np.ones(len(M_.T), bool), size=.010, band=.002)
        m = m.take(g(kv(m.center())) < 0)
        filas = (0, .012, -.006, -.012, -baja * .62, -baja * .82, .030, .055)       # a lo largo del canto: el filo y los reflejos salen rectos
        for i, c_ in enumerate(filas):
            m = imprint(m, lambda P, N: kv(P)[:, 1] - c_, lambda M_: np.ones(len(M_.T), bool), size=.012, band=.001, snap=.08, quietos=lambda P: (abs(kv(P)[:, 1:] - np.array(filas[:i] or [9.])) < 1e-4).any(1))
        m = tupida(m, .012)
        v = kv(m.P)
        t = v[:, 1]
        e = np.maximum(0, 1 - (abs(v[:, 0]) / half) ** 7)
        f = np.where(t > 0, np.clip(1 - t / largo, 0, 1) ** 1.7, smooth(-baja, 0, t)) * e
        filo = np.clip(1 - abs(t) / .012, 0, 1) * e
        P = m.P + m.N * .0016 + np.outer(H * f, EZ) + np.outer(.30 * H * filo, -EX)
        m = Mesh(P, m.N, m.T).both().renormal(42)
        s.add('Trunk_Lid', panel(m, 0, .0012, .0040, back=False)[0], acab)

    def gt(s, H=.20, cu=.27, half=.66, inc=.12, acab='Paint', pie='negro'):
        """Alerón alto de carreras: ala de lado a lado sobre dos puntales finos, con placas en los extremos."""
        h = s.s
        D = Patch(s.region('porton'), lambda P: P[:, [X, Y]])
        x = h.B + .17
        half = half * h.W / .818
        z0 = s.en(D, x, 0.)[0][0, Z]
        n = 41
        k = np.linspace(-1, 1, n)
        F = ala(cu, .034)
        S = []
        for i in range(n):
            u, v = F[:, 0] * np.cos(inc) - F[:, 1] * np.sin(inc), -F[:, 0] * np.sin(inc) * -1 * -1 + F[:, 1] * np.cos(inc)
            S.append(np.stack([x + .02 * k[i] ** 2 + u, np.full(len(F), half * k[i]), z0 + H + v], 1))
        s.add('Trunk_Lid', cerrado(S, 50), acab)
        s.add('Trunk_Lid', sweep(np.stack([np.full(21, x - cu * .47), np.linspace(-half, half, 21) * .985, np.full(21, z0 + H + cu * .48 * np.sin(inc) + .010)], 1), .004, .016, up=np.repeat([EZ], 21, 0)), 'negro_brillo')
        for sg in (1, -1):
            y = sg * half * .42
            zb = s.en(D, x + .01, y)[0][0, Z] - .010
            a = cu * .30
            L = soften(np.array([[x + a + .045, zb], [x - a - .02, zb], [x - a * .8, z0 + H - .010], [x + a * .75, z0 + H - .014]]), .012, .008)
            G = np.stack([np.stack([L[:, 0], np.full(len(L), y + e), L[:, 1]], 1) for e in (-.0055, -.0045, .0045, .0055)])
            G[0], G[-1] = G[0] * [1, 1, 1], G[-1]
            s.add('Trunk_Lid', cerrado(G, 30), pie)
            s.add('Trunk_Lid', box((x + .012, y, zb + .012), (a * 2 + .07, .052, .010), .003), pie)
            for dx in (-a * .8, a * .9):
                for dy in (-.017, .017):
                    s.tornillo('Trunk_Lid', (x + .012 + dx, y + dy, zb + .017), EZ, .005)
            E_ = soften(np.array([[.62, -.045], [-.60, -.060], [-.66, .046], [.40, .026]]) * [cu, 1], .012, .006)
            G = np.stack([np.stack([x + .02 + E_[:, 0], np.full(len(E_), sg * (half - .002 + e)), z0 + H + E_[:, 1]], 1) for e in (0, .0015, .0085, .010)])
            s.add('Trunk_Lid', cerrado(G, 30), 'negro_brillo')

    def aro(s, H=.085, cu=.12, half=.60, acab='Paint'):
        """Alerón de aro: sale de los dos lados de la tapa y cruza de lado a lado en una pieza."""
        h = s.s
        D = Patch(s.region('porton'), lambda P: P[:, [X, Y]])
        T = s.region('porton')
        half = min(half * h.W / .818, T.P[T.P[:, Z] > h.zT - .06][:, Y].max() - .03)
        x = h.B + .20
        zc = s.en(D, x, 0.)[0][0, Z] + H
        P = []
        for y, k in ((1.0, -.10), (.99, .20), (.955, .62), (.88, .92), (.72, 1.01), (.4, 1.03), (0, 1.04)):
            zz = s.en(D, x, half * y)[0][0, Z] - .006
            P.append([x - .05 * max(k, 0), half * y, lerp(zz, zc, k)])
        P = np.array(P)
        P = resample(np.concatenate([P, (P * [1, -1, 1])[::-1][1:]]), 61)
        for _ in range(2):
            P[1:-1] = (P[:-2] + 2 * P[1:-1] + P[2:]) / 4
        t = np.gradient(P, axis=0)
        k = np.linspace(-1, 1, 61)
        S = []
        for i in range(61):
            d = t[i] * [0, 1, 1] / max(1e-9, np.linalg.norm(t[i] * [0, 1, 1]))
            up = np.array([0, -d[2], d[1]])
            up = up if up[2] >= 0 or abs(d[1]) < .3 else -up
            if d[1] > 0:
                up = np.array([0, -d[2], d[1]])
            else:
                up = np.array([0, d[2], -d[1]])
            F = ala(cu * (1 - .18 * abs(k[i]) ** 6), .030)
            S.append(P[i] + np.outer(F[:, 0], EX) + np.outer(F[:, 1] - F[:, 0] * .10, up))
        s.add('Trunk_Lid', cerrado(S, 50), acab)

    def persiana(s, n=5, acab='negro'):
        """Lamas sobre la luneta, con sus dos largueros."""
        L = s.region('lunetaN')
        T = s.arriba()
        P = L.P
        x0, x1 = P[:, X].min() + .02, P[:, X].max() - .02
        part = 'Trunk_Lid' if s.c['porton']['tipo'] == 'porton' else 'Chassis_Core'
        paso = (x1 - x0) / n
        for i in range(n):
            x = lerp(x1 - paso * .45, x0 + paso * .35, i / max(1, n - 1))
            yy = P[abs(P[:, X] - x) < .035][:, Y].max() - .012
            y = np.linspace(-yy, yy, 25)
            p, m = s.en(T, x, y)
            d = unit(np.stack([-m[:, 2], 0 * y, m[:, 0]], 1))              # hacia atrás y abajo por la luna
            d = np.where(d[:, :1] > 0, -d, d)
            g = np.outer(1 - .5 * abs(np.linspace(-1, 1, 25)) ** 10, np.ones(3))
            a, b = p + m * .012 - d * paso * .42 * g, p + m * .040 + d * paso * .46 * g
            S = np.stack([a, lerp(a, b, .5) + m * .004, b, b - m * .006, lerp(a, b, .5) - m * .0035, a - m * .006], 1)
            s.add(part, cerrado(S, 35), acab)
        for sg in (1, -1):
            xs = np.linspace(x1 + .005, x0 - .005, 12)
            q, m = s.en(T, xs, np.full(12, sg * (P[:, Y].max() * .62)))
            s.add(part, sweep(q + m * .012, .016, .014, up=m, round_=3), acab)

    def snorkel(s, L=.72, w=.15, H=.07, acab='Paint'):
        """Toma de aire sobre el techo."""
        h = s.s
        T = s.arriba()
        x1 = lerp(h.xw, h.xq, .10)
        nu, nv = 28, 25
        u, v = np.linspace(0, 1, nu), np.linspace(-1, 1, nv)
        S = []
        for a in u:
            p, m = s.en(T, np.full(nv, x1 - L * a), w * v * lerp(1, .82, a))
            e = H * (1 - .55 * a) * (1 - smooth(.72, 1, a)) * (1 - abs(v) ** 4) ** .5 + .001
            S.append(p + np.outer(e, EZ) - [.030 * (1 - a) ** 4, 0, 0] * np.ones((nv, 1)) * (1 - e / H)[:, None])
        S = np.array(S)
        M = grid(S, angle=60)
        s.add('Chassis_Core', M if M.N[:, Z].mean() > 0 else Mesh(M.P, -M.N, M.T[:, ::-1]), acab)
        lip = S[0]
        cen = lip.mean(0) - [0, 0, H * .1]
        ins = cen + (lip - cen) * [1, .90, .80]
        fin = ins - [.09, 0, .0]
        for m, a in tira([lip, lip + [.004, 0, -.001], ins + [.002, 0, 0], fin], [acab, acab, 'negro'], 40, cerrada=False):
            m = m if (a == 'negro') != (m.N[:, X].mean() > .2) or a != 'negro' and m.N[:, X].mean() > 0 else Mesh(m.P, -m.N, m.T[:, ::-1])
            s.add('Chassis_Core', m, a)
        s.add('Chassis_Core', disc(np.concatenate([fin, fin[::-1] * [1, 1, 0] + [0, 0, fin[:, Z].min() - .004]]), EX), 'junta')
        for i in range(1, 8):
            j = int(i * (nv - 1) / 8)
            a, b = ins[j] * [1, 1, 0] + [-.022, 0, lip[:, Z].min()], ins[j] - [.022, 0, 0]
            if b[2] - a[2] > .012:
                s.add('Chassis_Core', box((a + b) / 2, (.008, .0035, b[2] - a[2])), 'negro')

    def canards(s):
        """Dos aletas pequeñas en cada esquina del paragolpes delantero."""
        h = s.s
        P = s.pasa.del_
        for k in (0, 1):
            a = np.linspace(.78, 1.02, 15)
            z = h.zchin + .085 + k * .080 + .035 * np.linspace(0, 1, 15)
            p, n = P(np.stack([a, z], 1))
            n = unit(n * [1, 1, 0])
            sale = .055 * np.sin(np.linspace(.35, np.pi - .35, 15)) ** .6
            S = np.stack([p - n * .006 + [0, 0, .0022], p + n * sale[:, None] + [0, 0, .0052], p + n * (sale[:, None] + .001) + [0, 0, .003], p - n * .006 - [0, 0, .0022]], 1)
            s.lr('Bumper_Front', cerrado(S, 30), 'negro_brillo')

    # ---------------------------------------------------------------- huecos con fondo
    def huecos(s):
        """Paredes, fondo y lamas de los huecos cortados en la chapa (tomas del costado, salidas de aleta y ollares)."""
        for i, o in enumerate(s.c.get('huecos', [])):
            if not (s.lab == f'hueco{i}').any():
                continue
            R = s.region(f'hueco{i}')
            d = o.get('fondo', .035)
            part, a = o['pieza'], unit(np.array(o.get('mira', (0, 1., 0)), float))
            F = lambda dd, me: (lambda p, n, q: p + q * me - a * dd - n * .001)
            with s.rasgo(o['rasgo'], o.get('n', 2)):
                s.lrs(part, s.marco(R, [F(0, -JUNTA), F(.003, .0015), F(d * .55, .004), F(d, .010)], [o.get('canto', 'Paint'), 'negro', 'negro']))
                G = inset(R, .004)
                s.lr(part, Mesh(G.P - a * (d - .001), G.N, G.T), 'junta')
                # lamas a lo largo del lado corto
                lo, hi = R.P.min(0), R.P.max(0)
                nl = o.get('lamas', 3)
                e1 = X if o['vista'] == 'lado' and o.get('tumba') else (Z if o['vista'] == 'lado' else Y)
                e2 = Z if e1 == X else X
                U = Patch(R, lambda P: P[:, [e1, e2]])
                for j in range(nl):
                    t = lerp(lo[e1], hi[e1], (j + 1) / (nl + 1))
                    m = abs(R.P[:, e1] - t) < max(.006, (hi[e1] - lo[e1]) * .06)
                    if m.sum() < 3:
                        continue
                    b = np.linspace(R.P[m, e2].min() - .002, R.P[m, e2].max() + .002, 9)
                    p, n = U(np.stack([np.full(9, t), b], 1))
                    s.lr(part, sweep(p - a * d * .42, .004, .017, up=np.repeat([unit(a + (EZ if e1 == Z else EX) * .7)], 9, 0), round_=2), o.get('lama', 'negro_brillo'))

    # ---------------------------------------------------------------- cromados, bacas, repuesto y barras de luz
    def golpes(s):
        """Parachoques de hoja cromada, delante y detrás, con sus topes de goma."""
        v, n_, h_ = s.viejo, s.pasa, s.s
        for L, z, part, r in ((n_.del_, float(n_.zf(v.bm)), 'Bumper_Front', 'del'), (n_.tras, float(n_.zr(v.bt - .10)), 'Bumper_Rear', 'tras')):
            a = np.linspace(0, 1.05, 80)
            eje = h_.axle * (1 if r == 'del' else -1)
            q_ = L(np.stack([a, np.full(80, z)], 1))[0]
            m = np.hypot(q_[:, X] - eje, z - s.zw) > s.Ra + .035          # acaba antes del paso de rueda
            fin = a[m].max() if m.all() else a[np.argmin(m) - 1]
            a = np.linspace(0, fin, 34)
            p, n = L(np.stack([a, np.full(34, z)], 1))
            n = unit(n * [1, 1, 0])
            p[0, Y], n[0, Y] = 0, 0
            p = p * [1, 1, 0] + [0, 0, z] + np.outer(.010 * smooth(fin - .45, fin, a), EZ)
            for _ in range(3):
                p[1:-1] = (p[:-2] + 2 * p[1:-1] + p[2:]) / 4
            w = 1 - .55 * smooth(fin - .12, fin, a)
            prof = [(.010, -.036), (.030, -.036), (.042, -.028), (.046, -.012), (.044, 0), (.046, .012), (.042, .028), (.030, .036), (.010, .036), (.014, 0)]
            S = np.stack([p + n * (o_ + .004) + np.outer(w * b, EZ) for o_, b in prof], 1)
            S = np.concatenate([(S * [1, -1, 1])[::-1][:-1], S])
            with s.rasgo('parachoques_cromo'):
                s.add(part, cerrado(S, 32), 'cromo')
            i = int(np.argmin(abs(p[:, Y] - .30)))
            q = p[i] + n[i] * .052
            for sg in (1, -1):
                s.add(part, orient(box(q * [1, sg, 1], (.030, .036, .125), .012, 4)), 'cromo')
                s.add(part, box(q * [1, sg, 1] + np.array([.014 if r == 'del' else -.014, 0, 0]), (.012, .020, .100), .004), 'goma')

    def baca(s, acab='negro'):
        """Barras de techo a lo largo, con sus pies."""
        h = s.s
        T = s.arriba()
        x = np.linspace(lerp(h.xw, h.xq, .16), lerp(h.xw, h.xq, .97), 31)
        y = np.array([h.railw(v) for v in x]) * .885
        for _ in range(2):
            y[1:-1] = (y[:-2] + 2 * y[1:-1] + y[2:]) / 4
        p, n = T(np.stack([x, y], 1))
        t = abs(np.linspace(-1, 1, 31))
        with s.rasgo('baca', 2):
            alto = .036 * (1 - smooth(.86, 1.0, t)) + .003
            s.lr('Chassis_Core', sweep(p + np.outer(alto, EZ), .021, .014, up=np.repeat([EZ], 31, 0), round_=4), acab)
            for i in (3, 15, 27):
                s.lr('Chassis_Core', box(p[i] + [0, 0, alto[i] / 2], (.075, .017, alto[i] + .008), .004), acab)

    def repuesto(s):
        """Rueda de repuesto en el portón, con su soporte."""
        h, v = s.s, s.viejo
        y, z = .10 * h.W, lerp(float(s.pasa.zr(v.bt)), h.roof(h.xq), .33)
        p = s.zagaP(np.array([[y, z]]))[0][0]
        ho = h.tw / 2
        w = np.array([p[X] - ho - .034, -y, z])
        R0 = h.R * .97
        g, s._grupo = s._grupo, 'rueda'
        with s.rasgo('repuesto'):
            # funda negra con costura, reborde y el nombre de la marca
            pr = [(.0004, ho + .004), (R0 * .55, ho + .004), (R0 * .80, ho + .001), (R0 * .93, ho - .008), (R0 * .985, ho - .024), (R0, ho - .050), (R0, -ho + .040), (R0 * .97, -ho + .012), (R0 * .90, -ho), (R0 * .50, -ho + .004), (.0004, -ho + .004)]
            s.add('Trunk_Lid', coloca(orient(lathe(pr, 96, angle=38)), w, -EX), 'plastico')
            for r_, z_ in ((R0 * .90, ho - .0040), (R0 * 1.001, ho - .056)):
                a = np.arange(96) / 96 * 2 * np.pi
                B = base(-EX)
                s.add('Trunk_Lid', sweep(w - EX * z_ + (B[:, 0] * np.cos(a)[:, None] + B[:, 2] * np.sin(a)[:, None]) * r_, .006, .005, up=np.repeat([-EX], 96, 0), closed=True, round_=2), 'goma')
        s._grupo = g
        s.add('Trunk_Lid', coloca(lathe([(.0004, .07), (.055, .07), (.075, .02), (.105, .0), (.115, -.02)], 32, angle=40), np.array([p[X] - .004, -y, z]), -EX), 'negro')
        with s.rasgo('emblema_tras'):
            s.emblema('Trunk_Lid', w - [ho + .003, 0, R0 * .22], -EX, .060, .006)
        for r in s.c.get('rotulos', []):
            if r.get('rasgo') == 'marca_tras':
                with s.rasgo('marca_tras'):
                    s.rotulo('Trunk_Lid', r['t'], w - [ho + .0035, 0, -R0 * .20], -EX, .044, 'letra_clara', ancho=R0 * 1.25, espacio=1.3)

    def barra_luz(s, o):
        """Tira de luz de lado a lado bajo el borde del capó."""
        v, n_ = s.viejo, s.pasa
        a = np.linspace(-o['to'], o['to'], 61)
        z = float(n_.zf(v.FV(o['v'])))
        p, n = n_.del_(np.stack([abs(a), np.full(61, z)], 1))
        z = min(z, float((s.top(p, 1) - .020).min()))
        p, n = n_.del_(np.stack([abs(a), np.full(61, z)], 1))
        g = np.stack([0 * a + 1, np.sign(a) + (a == 0), 0 * a + 1], 1)
        p, n = p * g, n * g
        p[30, Y], n[30, Y] = 0, 0
        w = max(.010, o['w'] * 1.3)
        with s.rasgo('barra_luz'):
            s.add('Bumper_Front', sweep(p + n * .0008, .006, w + .009, up=np.repeat([EZ], 61, 0), round_=3), 'negro_brillo')
            s.add('Bumper_Front', sweep((p + n * .0036)[1:-1], .005, w, up=np.repeat([EZ], 59, 0), round_=3), 'Emissive_Head')

    def protector(s):
        """Chapa de protección bajo el morro."""
        h = s.s
        q = s.borde_bajo('paraF', 1)
        q = q[q[:, Y] < .46 * h.W]
        y = np.linspace(0, q[:, Y].max(), 14)
        x, z = np.interp(y, q[:, Y], q[:, X]), np.interp(y, q[:, Y], q[:, Z])
        f = [(.004, .045), (.012, .030), (.006, -.004), (-.16, -.030), (-.16, -.024), (-.004, .004)]
        S = np.stack([np.stack([x + a, y, z + b], 1) for a, b in f], 1)
        S = np.concatenate([(S * [1, -1, 1])[::-1][:-1], S])
        with s.rasgo('protector'):
            s.add('Bumper_Front', cerrado(S, 25), 'aluminio')
            for sg in (1, -1):
                for k in (4, 9):
                    s.tornillo('Bumper_Front', (x[k] + .013, sg * y[k], z[k] + .034), EX, .006)


def prepara(k):
    """Huecos y avisos que hay que saber antes de cortar la chapa. Se llama desde identidad.aplica."""
    v, c, h, n = k.viejo, k.c, k.s, k.pasa
    f, q = v.f, v.q
    H = c.setdefault('huecos', [])
    fz = lambda x, z: float(h.bottom(x) + (z - v.g) * (h.crest(x) - h.bottom(x)) / (v.b - v.g))
    if f.get('scoop') and v.cola == 'mid':        # toma grande por delante de la rueda trasera
        r = k.Ra - q['rx']
        P = [(.36, -.30), (.10, -.10), (.055, -.13), (.06, -.36)]
        xb = c['puertas']['xb']
        m = [(-h.axle + q['rx'] + a + r, v.b + b) for a, b in P]
        kx = min(1., (xb - .035 - m[2][0]) / (m[0][0] - m[2][0]))          # sin pisar la puerta
        m = [(m[2][0] + (x - m[2][0]) * kx, fz(x, z)) for x, z in m]
        dent = max(0, max(-h.axle + np.sqrt(max(0, (k.Ra + .030) ** 2 - (z - k.zw) ** 2)) - x for x, z in m))
        H.append(dict(vista='lado', pts=[(x + dent * (1 if x < m[0][0] - .1 else .3), z) for x, z in m], r=.016, fondo=.055, mira=(.15, 1, 0), en=['aletaR', 'chasis'], pieza='Fender_R%', rasgo='toma_lado', lamas=2))
    if f.get('vent2'):                            # salida de aire en la aleta, detrás de la rueda
        xa = c['puertas']['xa']
        x0, x1 = xa + .024, xa + .024 + .080
        z1, z0 = fz(xa, v.b - .13), fz(xa, v.b - .32)
        al = c.get('aderezos', {}).get('aleta') or c.get('ad', {}).get('aleta')
        libre = k.Ra + (al[0] + .024 if al else .028)          # con aletines, por delante de ellos
        arco = lambda z: h.axle - np.sqrt(max(0, libre ** 2 - (z - k.zw) ** 2))
        while al and x0 + .040 > arco(z1 - .05) and z1 < fz(xa, v.b - .055):
            z1, z0 = z1 + .006, z0 + .006
        while x1 > arco(z0) and z0 < z1 - .06:
            z0 += .006
        while x1 > arco(z1 - .02) and x1 > x0 + .035:
            x1 -= .004
        z0 = min(z0, z1 - .055)
        H.append(dict(vista='lado', pts=[(x1 + .010, z1), (x0 + .006, z1 - .012), (x0, z0), (x1 - .012, z0 + .010)], r=.009, fondo=.030, en=['aletaF'], pieza='Fender_F%', rasgo='salida_aleta', lamas=3))
    if f.get('nostril'):
        X_ = lambda e: h.xc + (q['edge'] + e - q['xc']) * (h.corner(1) - h.xc) / (q['edge'] - q['xc'])
        w = h.W / v.W
        d = 0
        for _k in range(20):                      # que caiga entero en el capó
            y_, x_ = .34 * w, X_(-.05) - d
            if h.wide(np.array([x_]), 8)[0] > y_ + .05 and x_ < h.F8 - .07:
                break
            d += .012
        H.append(dict(vista='capo', pts=[(X_(-.05) - d, .13 * w), (X_(-.10) - d, .33 * w), (X_(-.19) - d, .34 * w), (X_(-.15) - d, .14 * w)], r=.014, fondo=.045, mira=(-.45, 0, 1), en=['capo'], pieza='Hood', rasgo='ollares', lamas=2))
