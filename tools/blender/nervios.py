"""Relieve de la chapa: líneas de carácter, hombros, conchas, domos del capó y labios de los pasos de rueda.
Cada relieve es un campo de desplazamiento; la normal se calcula del propio campo, así el reflejo sale limpio aunque la malla sea irregular."""
import numpy as np
from malla import *
from malla import _split, _tri_edges

X, Y, Z = 0, 1, 2


def desplaza(M, D, e=.0012):
    """Mueve la malla por el campo D(P, N) → vectores, y recalcula la normal con su gradiente."""
    P, N = M.P, M.N
    a = unit(np.cross(N, np.where(abs(N[:, 2:]) < .9, [[0, 0, 1.]], [[1., 0, 0]])))
    b = np.cross(N, a)
    d0 = D(P, N)
    ga = ((D(P + a * e, N) - D(P - a * e, N)) * N).sum(1) / (2 * e)
    gb = ((D(P + b * e, N) - D(P - b * e, N)) * N).sum(1) / (2 * e)
    mid = abs(P[:, 1]) < 1e-6
    Q, NN = P + d0, unit(N - a * ga[:, None] - b * gb[:, None])
    Q[mid, 1], NN[mid, 1] = 0, 0
    return Mesh(Q, unit(NN), M.T, M.G)


def afina(M, grados=7, minimo=.018, pasos=2, zona=None):
    """Más triángulos donde la chapa se curva: parte las aristas cuyas normales giran más de lo pedido."""
    c = np.cos(np.radians(grados))
    for _ in range(pasos):
        E = _tri_edges(M.T if zona is None else M.T[zona(M)])
        L = np.linalg.norm(M.P[E[:, 0]] - M.P[E[:, 1]], axis=1)
        s = ((M.N[E[:, 0]] * M.N[E[:, 1]]).sum(1) < c) & (L > minimo * 2)
        if not s.any():
            break
        M, _ = _split(M, E[s], np.full(s.sum(), .5), None)
    return M


def polilinea(pts, n=160):
    """Distancia con signo a una línea abierta (positiva a la izquierda de su sentido) y avance 0..1."""
    from scipy.spatial import cKDTree
    p = np.asarray(pts, float)
    u = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    if len(p) > 2:
        from scipy.interpolate import PchipInterpolator
        t = np.linspace(0, u[-1], n)
        p = np.stack([PchipInterpolator(u, p[:, 0])(t), PchipInterpolator(u, p[:, 1])(t)], 1)
    else:
        t = np.linspace(0, u[-1], n)
        p = p[0] + (p[1] - p[0]) * (t / u[-1])[:, None]
    d = unit(np.gradient(p, axis=0))
    k = cKDTree(p)

    def f(q):
        _, i = k.query(q)
        r = q - p[i]
        a = (r * d[i]).sum(1)
        i2 = np.clip(i + np.sign(a).astype(int), 0, n - 1)
        # interpola entre los dos puntos cercanos para que la distancia sea continua
        L = np.linalg.norm(p[i2] - p[i], axis=1)
        s = np.where(L > 0, np.clip(abs(a) / np.maximum(L, 1e-9), 0, 1), 0)[:, None]
        c, dd = p[i] + (p[i2] - p[i]) * s, unit(d[i] + (d[i2] - d[i]) * s)
        r = q - c
        w = dd[:, 0] * r[:, 1] - dd[:, 1] * r[:, 0]
        return np.sign(w) * np.linalg.norm(r, axis=1), (i + s[:, 0] * np.sign(a)) / (n - 1), t[-1]
    return f


def cresta(t, a, b):
    """Perfil de pliegue: 1 en la línea y cae a 0 en `a` por arriba y en `b` por debajo, con arista viva."""
    x = np.where(t >= 0, t / a, -t / b)
    return np.clip(1 - x, 0, 1) ** 2.2      # más de 2: la curvatura también llega a cero en el borde y el reflejo no hace dientes


class Nervios:
    """Mezcla de `Car`: aplica c['nervios'] a la superficie antes de cortar las piezas."""

    def nervio(s, M, o):
        h = s.s
        z = o.get('zona', 'lado')
        zonas = {'lado': ('lado', 'frente', 'zaga'), 'capo': ('capo',), 'frente': ('frente',), 'zaga': ('zaga',), 'maletero': ('maletero',), 'techo': ('techo',), 'porton': ('zaga', 'luneta')}[z]
        ids = [s.ZN[k] for k in zonas]
        en = lambda m: np.isin(m.G, ids)
        P0 = np.array(o['pts'], float)
        if z == 'lado':
            if o.get('rel', 1):       # alturas bajo la cintura
                P0 = np.stack([P0[:, 0], h.crest(P0[:, 0]) + P0[:, 1]], 1)
            uv = lambda P: P[:, [X, Z]]
            lado = lambda P: smooth(.30, .55, P[:, Y] / h.W)
        elif z in ('capo', 'maletero', 'techo'):
            uv = lambda P: P[:, [X, Y]]
            lado = lambda P: np.ones(len(P))
        else:
            uv = lambda P: P[:, [Y, Z]]
            lado = lambda P: np.ones(len(P))
        f = polilinea(P0)
        fa, fb = o.get('nace', .22), o.get('muere', .22)      # tramo (m) en que la línea aparece y se pierde
        tipo, H = o.get('tipo', 'pliegue'), o.get('h', .005)
        A, B = o.get('arriba', .10), o.get('abajo', .035)

        def campo(q):
            t, u, L = f(q)
            k = smooth(-.001, fa / L if fa else -.0005, u) * smooth(1.001, 1 - fb / L if fb else 1.0005, u)
            if tipo == 'pliegue':
                d = H * cresta(t, A, B) - o.get('hueco', 0) * np.exp(-((t + B * 1.1) / (B * .9)) ** 2) * (t < 0) * smooth(0, -B * .5, t)
            elif tipo == 'surco':
                d = -H * np.exp(-(t / B) ** 2)
            elif tipo == 'concha':
                d = -H * np.clip(1 - np.where(t > 0, t / A, -t / B) ** 2, 0, 1) ** 2.5
            elif tipo == 'escalon':
                d = H * smooth(-B / 2, B / 2, t) * smooth(A * 2.2, A, t)
            elif tipo == 'domo':
                d = H * smooth(-B / 2, B / 2, t)
            return d * k
        ej = o.get('eje', 'n')
        # filas de vértices justo a los lados de la línea: arista viva con un radio pequeño
        r = o.get('r', .0035)
        cerca = lambda m: en(m) & (abs(f(uv(m.center()))[0]) < max(A, B) * 1.1)
        if tipo in ('pliegue', 'surco'):
            L = (-r, r) if tipo == 'pliegue' else (-B * .9, 0, B * .9)
        elif tipo == 'concha':
            L = (0,)
        else:
            L = (-B / 2, B / 2)
        filas = []
        quietos = lambda P: np.any([abs(f(uv(P))[0] - d) < 1e-4 for d in filas], 0) if filas else np.zeros(len(P), bool)
        for d in L:
            M = imprint(M, lambda P, N, d=d: np.where((P[:, Y] < h.W * .25) & (z == 'lado'), 1., f(uv(P))[0] - d), en, size=o.get('malla', .040), band=.004, quietos=quietos)
            filas.append(d)
        # y más filas paralelas a la línea en la ladera: la normal solo cambia de fila a fila y el reflejo sale recto
        for d in {'pliegue': (-B * 1.05, -B * .72, -B * .4, -B * .18, A * .10, A * .28, A * .60), 'surco': (-B * 1.8, B * 1.8), 'concha': (-B * 1.04, -B * .72, -B * .38, A * .36, A * .70, A * 1.04), 'escalon': (0,), 'domo': (0,)}[tipo]:
            M = imprint(M, lambda P, N, d=d: np.where((P[:, Y] < h.W * .25) & (z == 'lado'), 1., f(uv(P))[0] - d), en, size=.075, band=.0, snap=.34, quietos=quietos)
            filas.append(d)
        if tipo in ('concha',) or B > .03:
            M = refine(M, lambda P, N: f(uv(P))[0], en, .045, min(max(A, B), .12), 1)

        def suave(q):
            # redondea la arista: media de cuatro muestras a los lados
            return (campo(q + [0, r]) + campo(q - [0, r]) + campo(q + [r, 0]) + campo(q - [r, 0])) / 4

        def D(P, N):
            k = suave(uv(P)) * lado(P)
            if ej == 'z':
                return np.stack([0 * k, 0 * k, k], 1)
            return N * k[:, None]
        m = np.zeros(len(M.P), bool)
        m[np.unique(M.T[en(M)])] = True
        Q = desplaza(M, lambda P, N: D(P, N) * m[:, None])
        return Q

    def labios(s, M):
        """Labio de los pasos de rueda: un reborde que sigue el arco."""
        h, c = s.s, s.c
        o = c.get('labio_rueda', {})
        H, w = o.get('h', .005), o.get('ancho', .022)
        ex = c.get('archn', 2.0)
        ids = [s.ZN[k] for k in ('lado', 'frente', 'zaga')]
        en = lambda m: np.isin(m.G, ids)
        for x0 in (h.axle, -h.axle):
            r = lambda P: (abs(P[:, X] - x0) ** ex + abs(P[:, Z] - s.zw) ** ex) ** (1 / ex) - s.Ra
            filas = []
            quietos = lambda P: np.any([abs(r(P) - d) < 1e-4 for d in filas], 0) if filas else np.zeros(len(P), bool)
            for d in (w - .004, w + .014, w + .005, w + .001, w + .009):       # filas que siguen el arco por toda la ladera del labio: con dos, el reflejo salía dentado
                M = imprint(M, lambda P, N, d=d: np.where(P[:, Y] > h.W * .5, r(P) - d, 1), en, size=.026, band=.004, snap=.3, quietos=quietos)
                filas.append(d)
            m = np.zeros(len(M.P), bool)
            m[np.unique(M.T[en(M)])] = True
            M = desplaza(M, lambda P, N: np.stack([0 * P[:, 0], H * seda(w + .014, w - .004, r(P)) * (P[:, Y] > h.W * .5) * m, 0 * P[:, 0]], 1))
        return M
