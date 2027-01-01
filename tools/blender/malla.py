"""Núcleo de malla: subdivisión con pliegues, cortes por contorno y acabado de piezas (junta, canto, grosor).
Sistema de trabajo: x hacia delante, y a la izquierda, z arriba, en metros."""
import numpy as np
from scipy import sparse

UP = np.array([0., 0., 1.])


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def smooth(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def seda(a, b, x):
    """Como `smooth`, pero la curvatura también empieza y acaba en cero: el reflejo no se quiebra donde nace la forma."""
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t ** 3 * (t * (t * 6 - 15) + 10)


def lerp(a, b, t):
    return a + (b - a) * t


def curve(pts, x):
    """Curva suave (Hermite monótona) por puntos [(x, y)…]."""
    from scipy.interpolate import PchipInterpolator
    p = np.array(sorted(pts), float)
    if len(p) == 1:
        return np.full(np.shape(x), p[0, 1])
    return PchipInterpolator(p[:, 0], p[:, 1])(np.clip(x, p[0, 0], p[-1, 0]))


# ---------------------------------------------------------------- subdivisión
def _edges(Q):
    e = np.stack([Q, np.roll(Q, -1, 1)], -1).reshape(-1, 2)
    s = np.sort(e, 1)
    u, inv = np.unique(s[:, 0].astype(np.int64) * (s.max() + 1) + s[:, 1], return_inverse=True)
    first = np.zeros(len(u), int)
    first[inv] = np.arange(len(e))
    return s[first], inv.reshape(-1, 4)


def catmull(P, Q, crease, tags):
    """Un paso de Catmull-Clark. crease: dict {(a, b): dureza}. Conserva el orden: los vértices viejos van primero."""
    n, m = len(P), len(Q)
    E, qe = _edges(Q)
    ne = len(E)
    F = P[Q].mean(1)
    cnt = np.bincount(qe.ravel(), minlength=ne)
    fs = np.zeros((ne, P.shape[1]))
    np.add.at(fs, qe.ravel(), np.repeat(F, 4, 0))
    mid = P[E].mean(1)
    sharp = np.zeros(ne)
    if crease:
        key = {(int(a), int(b)): i for i, (a, b) in enumerate(E)}
        for (a, b), s in crease.items():
            i = key.get((min(a, b), max(a, b)))
            if i is not None:
                sharp[i] = s
    sharp[cnt < 2] = 9
    k = np.clip(sharp, 0, 1)[:, None]
    ep = (1 - k) * (mid * 2 + fs) / np.maximum(2 + cnt, 1)[:, None] + k * mid
    val = np.bincount(Q.ravel(), minlength=n).astype(float)
    fa = np.zeros_like(P)
    np.add.at(fa, Q.ravel(), np.repeat(F, 4, 0))
    ra, rv = np.zeros_like(P), np.zeros(n)
    for c in (0, 1):
        np.add.at(ra, E[:, c], mid)
        np.add.at(rv, E[:, c], 1)
    val = np.maximum(val, 1)[:, None]
    nv = np.maximum(rv, 1)[:, None]
    sm = (fa / val + 2 * ra / nv + (nv - 3) * P) / nv
    hot = sharp > 0
    nc, sa, sb = np.zeros(n), np.zeros_like(P), np.zeros(n)
    for c in (0, 1):
        np.add.at(nc, E[hot, c], 1)
        np.add.at(sa, E[hot, c], P[E[hot, 1 - c]])
        np.add.at(sb, E[hot, c], sharp[hot])
    cr = np.where(nc[:, None] == 2, (6 * P + sa) / 8, P)
    w = np.where(nc >= 2, np.clip(sb / np.maximum(nc, 1), 0, 1), 0)[:, None]
    vp = sm * (1 - w) + cr * w
    ei, fi = n + qe, (n + ne + np.arange(m))
    N = np.stack([np.stack([Q[:, i], ei[:, i], fi, ei[:, i - 1]], 1) for i in range(4)], 1).reshape(-1, 4)
    nxt = {}
    for i in np.nonzero(sharp > 1)[0]:
        if cnt[i] == 2:
            a, b = map(int, E[i])
            nxt[(a, n + int(i))] = nxt[(b, n + int(i))] = sharp[i] - 1
    return np.concatenate([vp, ep, F]), N, nxt, np.repeat(tags, 4)


def subdivide(P, Q, crease, tags, levels):
    for _ in range(levels):
        P, Q, crease, tags = catmull(P, Q, crease, tags)
    return P, Q, tags


def fit(P, Q, crease, tags, levels, rounds=5, k=.92):
    """Mueve la jaula para que la superficie pase por los puntos pedidos."""
    C, n = P.copy(), len(P)
    for _ in range(rounds):
        S, _, _ = subdivide(C, Q, crease, tags, 2)
        C += k * (P - S[:n])
    return subdivide(C, Q, crease, tags, levels)


# ---------------------------------------------------------------- malla de triángulos
class Mesh:
    """P posiciones, N normales, T triángulos, G etiqueta de zona de cada triángulo."""

    def __init__(s, P, N, T, G=None):
        s.P, s.N, s.T = np.asarray(P, float).reshape(-1, 3), np.asarray(N, float).reshape(-1, 3), np.asarray(T, int).reshape(-1, 3)
        s.G = np.zeros(len(s.T), int) if G is None else np.asarray(G, int)

    def copy(s):
        return Mesh(s.P.copy(), s.N.copy(), s.T.copy(), s.G.copy())

    def center(s):
        return s.P[s.T].mean(1)

    def take(s, mask):
        T = s.T[mask]
        used, inv = np.unique(T, return_inverse=True)
        return Mesh(s.P[used], s.N[used], inv.reshape(-1, 3), s.G[mask])

    def mirror(s):
        f = np.array([1, -1, 1.])
        return Mesh(s.P * f, s.N * f, s.T[:, ::-1], s.G)

    def both(s, tol=1e-5):
        eje = abs(s.P[:, 1]) < 1e-4          # en el eje las dos mitades comparten punto y normal: si no, queda una raja
        P, N = s.P.copy(), s.N.copy()
        P[eje, 1] = 0
        N[eje] = unit(N[eje] * [1, 0, 1])
        M = Mesh(P, N, s.T, s.G)
        return join([M, M.mirror()]).weld(tol)

    def weld(s, tol=1e-5):
        k = np.round(s.P / tol).astype(np.int64)
        nk = np.round(s.N * 12).astype(np.int64)
        _, first, inv = np.unique(np.concatenate([k, nk], 1), axis=0, return_index=True, return_inverse=True)
        T = inv.ravel()[s.T]
        ok = (T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])
        return Mesh(s.P[first], s.N[first], T[ok], s.G[ok])

    def move(s, d):
        return Mesh(s.P + np.asarray(d, float), s.N, s.T, s.G)

    def renormal(s, angle=None):
        """Normales nuevas, medias por área. Con `angle` (grados) separa las aristas vivas."""
        A, B, C = (s.P[s.T[:, i]] for i in range(3))
        f = np.cross(B - A, C - A)
        if angle is None:
            N = np.zeros_like(s.P)
            for i in range(3):
                np.add.at(N, s.T[:, i], f)
            return Mesh(s.P, unit(N), s.T, s.G)
        # agrupa las caras de cada vértice por dirección
        fu, cos = unit(f), np.cos(np.radians(angle))
        _, pid = np.unique(np.round(s.P / 1e-5).astype(np.int64), axis=0, return_inverse=True)
        pid = pid.ravel()
        cor, face = pid[s.T].ravel(), np.repeat(np.arange(len(s.T)), 3)
        o = np.argsort(cor, kind='stable')
        cor, face, slot = cor[o], face[o], np.arange(len(o))[o]
        st = np.nonzero(np.diff(np.concatenate([[-1], cor])))[0]
        en = np.concatenate([st[1:], [len(cor)]])
        NN = np.zeros((len(cor), 3))
        for a, b in zip(st, en):
            fs = face[a:b]
            w = (fu[fs] @ fu[fs].T > cos).astype(float)
            NN[slot[a:b]] = w @ f[fs]
        return Mesh(s.P[s.T].reshape(-1, 3), unit(NN), np.arange(len(s.T) * 3).reshape(-1, 3), s.G).weld()


def join(L):
    L = [m for m in L if m is not None and len(m.T)]
    if not L:
        return Mesh(np.zeros((0, 3)), np.zeros((0, 3)), np.zeros((0, 3), int))
    o = np.cumsum([0] + [len(m.P) for m in L])
    return Mesh(np.concatenate([m.P for m in L]), np.concatenate([m.N for m in L]), np.concatenate([m.T + k for m, k in zip(L, o)]), np.concatenate([m.G for m in L]))


def from_quads(P, Q, tags):
    T = np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]])
    A, B, C, D = (P[Q[:, i]] for i in range(4))
    f, N = np.cross(C - A, D - B), np.zeros_like(P)
    for i in range(4):
        np.add.at(N, Q[:, i], f)
    # corta cada cuadro por la diagonal corta
    d = np.linalg.norm(A - C, axis=1) > np.linalg.norm(B - D, axis=1)
    m = len(Q)
    T[:m][d], T[m:][d] = Q[d][:, [0, 1, 3]], Q[d][:, [1, 2, 3]]
    return Mesh(P, unit(N), T, np.concatenate([tags, tags]))


def _mid(M, a, b, t):
    """Punto intermedio de una arista siguiendo la curvatura que marcan las normales."""
    pa, pb, na, nb, t = M.P[a], M.P[b], M.N[a], M.N[b], np.reshape(t, (-1, 1))
    p = pa + (pb - pa) * t
    qa = p - ((p - pa) * na).sum(1, keepdims=True) * na
    qb = p - ((p - pb) * nb).sum(1, keepdims=True) * nb
    flat = ((na * nb).sum(1, keepdims=True) > .55)
    q = np.where(flat, p + .75 * (qa * (1 - t) + qb * t - p), p)
    return q, unit(na * (1 - t) + nb * t)


def _split(M, E, t, mark):
    """Parte las aristas E (pares ordenados) en t. Devuelve la malla nueva y los índices de los puntos creados."""
    if mark == 'recto':
        k = np.reshape(t, (-1, 1))
        p, n = M.P[E[:, 0]] * (1 - k) + M.P[E[:, 1]] * k, unit(M.N[E[:, 0]] * (1 - k) + M.N[E[:, 1]] * k)
    else:
        p, n = _mid(M, E[:, 0], E[:, 1], t)
    base, big = len(M.P), len(M.P) + 1
    keys = E[:, 0].astype(np.int64) * big + E[:, 1]
    o = np.argsort(keys)
    keys, idx = keys[o], base + o
    T, G = M.T, M.G

    def find(a, b):
        k = np.minimum(a, b).astype(np.int64) * big + np.maximum(a, b)
        i = np.clip(np.searchsorted(keys, k), 0, len(keys) - 1)
        return np.where(keys[i] == k, idx[i], -1)
    X = np.stack([find(T[:, i], T[:, (i + 1) % 3]) for i in range(3)], 1)
    c = (X >= 0).sum(1)
    P, out, tag = np.concatenate([M.P, p]), [T[c == 0]], [G[c == 0]]
    for i in range(3):  # una arista
        s = (c == 1) & (X[:, i] >= 0)
        a, b, d, m = T[s, i], T[s, (i + 1) % 3], T[s, (i + 2) % 3], X[s, i]
        out += [np.stack([a, m, d], 1), np.stack([m, b, d], 1)]
        tag += [G[s]] * 2
    for i in range(3):  # dos aristas: las que tocan al vértice i
        s = (c == 2) & (X[:, (i + 1) % 3] < 0)
        a, b, d, u, v = T[s, i], T[s, (i + 1) % 3], T[s, (i + 2) % 3], X[s, i], X[s, (i + 2) % 3]
        k = np.linalg.norm(P[u] - P[d], axis=1) < np.linalg.norm(P[v] - P[b], axis=1)
        out += [np.stack([a, u, v], 1), np.where(k[:, None], np.stack([u, b, d], 1), np.stack([u, b, v], 1)), np.where(k[:, None], np.stack([u, d, v], 1), np.stack([v, b, d], 1))]
        tag += [G[s]] * 3
    s = c == 3
    a, b, d, u, v, w = T[s, 0], T[s, 1], T[s, 2], X[s, 0], X[s, 1], X[s, 2]
    out += [np.stack(q, 1) for q in ((a, u, w), (u, b, v), (w, v, d), (u, v, w))]
    tag += [G[s]] * 4
    return Mesh(P, np.concatenate([M.N, n]), np.concatenate(out), np.concatenate(tag)), base


def _tri_edges(T):
    e = np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1)
    return np.unique(e, axis=0)


def refine(M, f, zone, size, band, steps=3):
    """Afina la malla cerca del contorno f=0 (hasta `size`) sin dejar grietas."""
    for _ in range(steps):
        E = _tri_edges(M.T[zone(M)])
        if not len(E):
            return M
        L = np.linalg.norm(M.P[E[:, 0]] - M.P[E[:, 1]], axis=1)
        va, vb = f(M.P[E[:, 0]], M.N[E[:, 0]]), f(M.P[E[:, 1]], M.N[E[:, 1]])
        s = (L > size * 1.35) & ((va * vb < 0) | (np.minimum(abs(va), abs(vb)) < band))
        if not s.any():
            return M
        M, _ = _split(M, E[s], np.full(s.sum(), .5), None)
    return M


def imprint(M, f, zone, size=.022, band=.006, snap=.18, quietos=None):
    """Graba el contorno f(P, N)=0 en la malla: después ninguna cara de la zona lo cruza. quietos(P) → vértices que no se pueden arrimar (los de una arista ya grabada: si se movieran, su reflejo saldría a mordiscos)."""
    M = refine(M, f, zone, size, band)
    T = M.T[zone(M)]
    if not len(T):
        return M
    E = _tri_edges(T)
    v = np.full(len(M.P), np.nan)
    u = np.unique(T)
    v[u] = f(M.P[u], M.N[u])
    a, b = E[:, 0], E[:, 1]
    x = v[a] * v[b] < 0
    if not x.any():
        return M
    M = M.copy()

    def root(a, b, va, vb):
        """Cruce exacto: cuerda con el truco de Illinois. A medias (partiendo por la mitad) quedaba hasta medio milímetro de error, y en un pliegue eso se ve en el reflejo."""
        lo, hi, fl, fh, lado = np.zeros(len(a)), np.ones(len(a)), va.copy(), vb.copy(), np.zeros(len(a))
        t = fl / (fl - fh)
        for _ in range(9):
            p, n = _mid(M, a, b, t)
            ft = f(p, n)
            igual = ft * fl > 0
            fh = np.where(igual, np.where(lado > 0, fh / 2, fh), ft)
            fl = np.where(igual, ft, np.where(lado < 0, fl / 2, fl))
            lo, hi = np.where(igual, t, lo), np.where(igual, hi, t)
            lado = np.where(igual, 1, -1)
            q = fl - fh
            nt = np.where(abs(q) > 1e-14, lo + (hi - lo) * fl / np.where(abs(q) > 1e-14, q, 1), t)
            t = np.where(abs(ft) < 1e-7, t, np.clip(nt, lo, hi))
            if (abs(ft) < 1e-6).all():
                break
        return t
    a, b = a[x], b[x]
    t = root(a, b, v[a], v[b])
    # los vértices casi pegados al contorno se llevan hasta él, para no dejar astillas
    near, d = np.where(t < .5, a, b), np.minimum(t, 1 - t)
    s = d < snap
    if s.any():
        p, n = _mid(M, a, b, t)
        libre = ((M.N[near] * n).sum(1) > .9996) | (np.linalg.norm(M.P[near] - p, axis=1) < .0007)      # tampoco se arrima el que lleva otra normal: está en un pliegue
        if quietos is not None:
            libre &= ~quietos(M.P[near])
        s &= libre
    if s.any():
        o = np.argsort(d[s])
        w, i = np.unique(near[s][o], return_index=True)
        ii = np.nonzero(s)[0][o][i]
        p, n = _mid(M, a[ii], b[ii], t[ii])
        M.P[w], M.N[w], v[w] = p, n, 0
    x = v[a] * v[b] < 0
    a, b = a[x], b[x]
    if len(a):
        t = root(a, b, v[a], v[b])
        M, _ = _split(M, np.stack([a, b], 1), t, None)
    return M


# ---------------------------------------------------------------- contornos planos
def soften(pts, r=.02, step=.008):
    """Redondea un polígono cerrado: lo reparte en pasos iguales y suaviza las esquinas con radio r."""
    p = np.asarray(pts, float)
    q = np.roll(p, -1, 0)
    L = np.linalg.norm(q - p, axis=1)
    p, L = p[L > 1e-9], L[L > 1e-9]
    q = np.roll(p, -1, 0)
    c = np.concatenate([[0], np.cumsum(L)])
    n = max(12, int(round(c[-1] / step)))
    d = np.arange(n) * c[-1] / n
    i = np.clip(np.searchsorted(c, d, 'right') - 1, 0, len(p) - 1)
    o = p[i] + (q[i] - p[i]) * ((d - c[i]) / L[i])[:, None]
    for _ in range(int(round((r / step) ** 2 * .55))):
        o = (np.roll(o, 1, 0) + 2 * o + np.roll(o, -1, 0)) / 4
    return o


def sdf(poly):
    """Distancia con signo a un polígono cerrado (negativa dentro). El contorno debe estar repartido en pasos cortos (soften)."""
    from scipy.spatial import cKDTree
    A = np.asarray(poly, float)
    if len(A) < 40:   # pocos puntos: se reparte sin tocar las esquinas
        A = np.concatenate([a + (b - a) * np.linspace(0, 1, max(2, int(np.ceil(np.linalg.norm(b - a) / .012))), endpoint=False)[:, None] for a, b in zip(A, np.roll(A, -1, 0))])
    B = np.roll(A, -1, 0)
    n = len(A)
    area = np.sum(A[:, 0] * B[:, 1] - B[:, 0] * A[:, 1])
    D = B - A
    L2 = np.maximum((D ** 2).sum(1), 1e-18)
    tree = cKDTree((A + B) / 2)

    def f(q):
        q = np.asarray(q, float)
        _, i = tree.query(q, k=3)
        a, d = A[i], D[i]
        r = q[:, None] - a
        t = np.clip((r * d).sum(-1) / L2[i], 0, 1)
        e = r - t[..., None] * d
        m = (e ** 2).sum(-1)
        j = m.argmin(1)
        w = np.arange(len(q))
        # signo: lado de los tramos cercanos, ponderado por lo perpendicular que cae el punto (vale también en las esquinas)
        c = d[..., 0] * r[..., 1] - d[..., 1] * r[..., 0]
        s = c / np.sqrt(L2[i])
        near = m <= m[w, j][:, None] * 1.0001 + 1e-14
        s = np.where(near, s, 0)
        k = np.abs(s).argmax(1)
        return np.sqrt(m[w, j]) * np.where(s[w, k] * np.sign(area) > 0, -1, 1)
    return f


def offset_poly(poly, d):
    """Contorno paralelo (d > 0 hacia fuera), simple: vale para formas suaves."""
    p = np.asarray(poly, float)
    t = unit(np.roll(p, -1, 0) - np.roll(p, 1, 0))
    n = np.stack([t[:, 1], -t[:, 0]], 1)
    area = .5 * np.sum(p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1])
    return p + n * d * np.sign(area)


# ---------------------------------------------------------------- bordes y acabado
def loops(T, P=None, tol=None):
    """Bordes abiertos de la malla, como listas de índices en el sentido de las caras."""
    e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]])
    have = set(map(tuple, e.tolist()))
    nxt = {}
    for a, b in e.tolist():
        if (b, a) not in have:
            nxt.setdefault(a, []).append(b)
    out = []
    while nxt:
        a = next(iter(nxt))
        L, c = [a], a
        while c in nxt:
            b = nxt[c].pop()
            if not nxt[c]:
                del nxt[c]
            if b == a:
                break
            L.append(b)
            c = b
        if len(L) > 2:
            out.append(L)
    return out


def _inward(M, L):
    """Dirección, dentro de la chapa, que se aleja del borde L."""
    p, n = M.P[L], M.N[L]
    t = unit(np.roll(p, -1, 0) - np.roll(p, 1, 0))
    return unit(np.cross(n, t))


def ribbon(rows, norms, flip=False):
    """Une filas de puntos cerradas en una tira. rows: [(n, 3)…]; norms: normales de cada fila."""
    n, k = len(rows[0]), len(rows)
    P, N = np.concatenate(rows), np.concatenate(norms)
    i, j = np.arange(n), (np.arange(n) + 1) % n
    T = []
    for r in range(k - 1):
        a, b, c, d = r * n + i, r * n + j, (r + 1) * n + j, (r + 1) * n + i
        T += [np.stack([a, c, b], 1), np.stack([a, d, c], 1)]
    T = np.concatenate(T)
    return Mesh(P, N, T[:, ::-1] if flip else T)


def inset(M, gap):
    """Encoge la pieza por sus bordes para dejar junta. `gap`: metros, o función de los puntos."""
    M = M.copy()
    for L in loops(M.T):
        g = gap(M.P[L]) if callable(gap) else np.full(len(L), gap)
        M.P[L] += _inward(M, L) * g[:, None]
    return M


def panel(M, gap=.0022, roll=.0028, thick=.016, ease=None, back=True):
    """Pieza de chapa: junta, canto redondeado, vuelta hacia dentro y cara interior. Devuelve (fuera, dentro).
    `ease(P)`: 1 junta normal, 0 unión a ras (dos piezas que se ven como una)."""
    e = (lambda P: np.ones(len(P))) if ease is None else ease
    M = inset(M, lambda P: gap * e(P))
    rims, inner = [], []
    for L in loops(M.T):
        L = np.array(L)
        p, n, d = M.P[L], M.N[L], _inward(M, L)
        k = (roll * e(p))[:, None]
        r2, r3 = p - d * k - n * k, p - d * k - n * thick
        rims.append(ribbon([p, r2, r3], [n, unit(-d + n * .25), -d]))
        inner.append((L, r3))
    out = join([M] + rims)
    if not back:
        return out, None
    I = Mesh(M.P - M.N * thick, -M.N, M.T[:, ::-1], M.G)
    for L, r3 in inner:
        I.P[L] = r3
    return out, I


def sheet(M, thick):
    """Lámina con grosor: dos caras y canto."""
    a, b = panel(M, 0, 0, thick)
    return join([a, b])


# ---------------------------------------------------------------- sólidos simples
def grid(P, closed_u=False, closed_v=False, flip=False, angle=None, cap=None):
    """Malla de una rejilla (u, v, 3)."""
    P = np.asarray(P, float)
    U, V = P.shape[:2]
    I = np.arange(U * V).reshape(U, V)
    if closed_u:
        I = np.concatenate([I, I[:1]], 0)
    if closed_v:
        I = np.concatenate([I, I[:, :1]], 1)
    a, b, c, d = I[:-1, :-1].ravel(), I[1:, :-1].ravel(), I[1:, 1:].ravel(), I[:-1, 1:].ravel()
    T = np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)])
    X = P.reshape(-1, 3)
    if cap:
        ends = []
        for e in ([0] if cap in (1, 3) else []) + ([U - 1] if cap in (2, 3) else []):
            r = np.arange(V) + e * V
            c0 = len(X)
            X = np.concatenate([X, X[r].mean(0)[None]])
            k = np.stack([r, np.roll(r, -1), np.full(V, c0)], 1)
            ends.append(k if e == 0 else k[:, ::-1])
        T = np.concatenate([T] + ends)
        # el sentido de las tapas depende del de la rejilla
    if flip:
        T = T[:, ::-1]
    return Mesh(X, np.zeros_like(X), T).renormal(angle)


def orient(M):
    """Da la vuelta a un sólido cerrado si mira hacia dentro."""
    A, B, C = (M.P[M.T[:, i]] for i in range(3))
    if np.einsum('ij,ij->i', A, np.cross(B, C)).sum() < 0:
        return Mesh(M.P, -M.N, M.T[:, ::-1], M.G)
    return M


def box(c, s, bevel=.0, seg=2, R=None):
    """Caja centrada en c, de medidas s, con cantos redondeados."""
    s = np.asarray(s, float) / 2
    if bevel <= 0:
        q = np.array([[x, y, z] for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)], float) * s
        F = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]
        T = np.array([[f[0], f[1], f[2]] for f in F] + [[f[0], f[2], f[3]] for f in F])
        M = Mesh(q, np.zeros_like(q), T).renormal(30)
    else:
        b = np.minimum(bevel, s.min() * .98)
        t = np.concatenate([-np.ones(seg + 1), np.ones(seg + 1)])
        ang = np.concatenate([np.linspace(-1, 0, seg + 1), np.linspace(0, 1, seg + 1)])
        P, N, T, o = [], [], [], 0
        n = len(t)
        for ax in range(3):
            for sg in (-1, 1):
                u, v = np.meshgrid(np.arange(n), np.arange(n), indexing='ij')
                core = np.zeros((n, n, 3))
                e = np.zeros((n, n, 3))
                a1, a2 = (ax + 1) % 3, (ax + 2) % 3
                core[..., ax], core[..., a1], core[..., a2] = sg * (s[ax] - b), t[u] * (s[a1] - b), t[v] * (s[a2] - b)
                e[..., ax], e[..., a1], e[..., a2] = sg, np.tan(ang[u] * np.pi / 4), np.tan(ang[v] * np.pi / 4)
                e = unit(e)
                P.append((core + e * b).reshape(-1, 3))
                N.append(e.reshape(-1, 3))
                I = np.arange(n * n).reshape(n, n) + o
                a, bb, c1, d = I[:-1, :-1].ravel(), I[1:, :-1].ravel(), I[1:, 1:].ravel(), I[:-1, 1:].ravel()
                q = np.concatenate([np.stack([a, bb, c1], 1), np.stack([a, c1, d], 1)])
                T.append(q if sg > 0 else q[:, ::-1])
                o += n * n
        M = Mesh(np.concatenate(P), np.concatenate(N), np.concatenate(T)).weld()
    if R is not None:
        M = Mesh(M.P @ np.asarray(R).T, M.N @ np.asarray(R).T, M.T, M.G)
    return M.move(c)


def rot(axis, deg):
    a, (x, y, z) = np.radians(deg), unit(np.asarray(axis, float))
    c, s, k = np.cos(a), np.sin(a), 1 - np.cos(a)
    return np.array([[c + x * x * k, x * y * k - z * s, x * z * k + y * s], [y * x * k + z * s, c + y * y * k, y * z * k - x * s], [z * x * k - y * s, z * y * k + x * s, c + z * z * k]])


def turn(M, R, about=(0, 0, 0)):
    a = np.asarray(about, float)
    return Mesh((M.P - a) @ R.T + a, M.N @ R.T, M.T, M.G)


def lathe(prof, n=48, axis='y', angle=35, closed=False, wobble=None):
    """Sólido de revolución. prof: [(radio, avance)…] alrededor del eje y."""
    p = np.asarray(prof, float)
    a = np.arange(n) / n * 2 * np.pi
    r = p[:, 0][:, None]
    if wobble is not None:
        r = r + wobble(np.arange(len(p))[:, None], np.arange(n)[None])
    X = np.stack([r * np.cos(a), np.broadcast_to(p[:, 1][:, None], (len(p), n)), r * np.sin(a)], -1)
    return grid(X, closed_u=closed, closed_v=True, angle=angle, flip=True)


def sweep(path, w, h, up=None, closed=False, round_=True, taper=None, angle=40):
    """Barra de sección w x h (redondeada) a lo largo de una línea. `up`: normal en cada punto."""
    p = np.asarray(path, float)
    n = len(p)
    t = unit(np.roll(p, -1, 0) - np.roll(p, 1, 0)) if closed else unit(np.gradient(p, axis=0))
    up = np.broadcast_to(UP if up is None else np.asarray(up, float), p.shape)
    s = unit(np.cross(t, up))
    u = unit(np.cross(s, t))
    c = np.array([[-.5, -.5], [.5, -.5], [.5, .28], [.28, .5], [-.28, .5], [-.5, .28]]) if round_ else np.array([[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]])
    if round_ == 2:
        a = np.arange(8) / 8 * 2 * np.pi
        c = np.stack([np.cos(a), np.sin(a)], 1) * .5
    if round_ == 3:      # perfil fino de cantos redondos, para lo que se ve de cerca
        a = np.arange(14) / 14 * 2 * np.pi + .2
        q = abs(np.cos(a)) ** 3.4 + abs(np.sin(a)) ** 3.4
        c = np.stack([np.cos(a), np.sin(a)], 1) * .5 / q[:, None] ** (1 / 3.4)
    k = np.ones(n) if taper is None else np.asarray(taper, float)
    X = p[:, None] + s[:, None] * (c[:, 0] * w)[None, :, None] * k[:, None, None] + u[:, None] * (c[:, 1] * h)[None, :, None] * k[:, None, None]
    return orient_local(grid(X, closed_u=closed, closed_v=True, angle=angle if round_ not in (2, 3) else 80, cap=None if closed else 3), p)


def orient_local(M, path):
    """Orienta un tubo mirando si las caras apuntan lejos de su línea."""
    c = M.center()
    d2 = ((c[:, None] - np.asarray(path)[None]) ** 2).sum(-1)
    near = np.asarray(path)[d2.argmin(1)]
    A, B, C = (M.P[M.T[:, i]] for i in range(3))
    if np.einsum('ij,ij->i', np.cross(B - A, C - A), c - near).sum() < 0:
        return Mesh(M.P, -M.N, M.T[:, ::-1], M.G)
    return M


def resample(p, n, closed=False):
    p = np.asarray(p, float)
    if closed:
        p = np.concatenate([p, p[:1]])
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    t = np.linspace(0, L[-1], n + (1 if closed else 0))
    q = np.stack([np.interp(t, L, p[:, i]) for i in range(p.shape[1])], 1)
    return q[:-1] if closed else q


def disc(poly3, normal=None):
    """Tapa un contorno 3D casi plano con un abanico."""
    p = np.asarray(poly3, float)
    c = p.mean(0)
    n = len(p)
    T = np.stack([np.arange(n), (np.arange(n) + 1) % n, np.full(n, n)], 1)
    M = Mesh(np.concatenate([p, c[None]]), np.zeros((n + 1, 3)), T).renormal()
    if normal is not None and (M.N[-1] @ np.asarray(normal)) < 0:
        M = Mesh(M.P, -M.N, M.T[:, ::-1])
    return M


def tupida(M, size, vueltas=9):
    """Parte las aristas más largas que `size` hasta que la malla queda pareja (para dar relieve fino)."""
    for _ in range(vueltas):
        E = _tri_edges(M.T)
        L = np.linalg.norm(M.P[E[:, 0]] - M.P[E[:, 1]], axis=1)
        k = L > size * 1.35
        if not k.any():
            break
        M, _i = _split(M, E[k], np.full(k.sum(), .5), None)
    return M


def trozos(M):
    """Partes sueltas de una malla."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    if not len(M.T):
        return []
    E = np.concatenate([M.T[:, [0, 1]], M.T[:, [1, 2]]])
    _, c = connected_components(coo_matrix((np.ones(len(E)), (E[:, 0], E[:, 1])), shape=(len(M.P),) * 2), directed=False)
    c = c[M.T[:, 0]]
    return [M.take(c == i) for i in np.unique(c)]


def relieve(M, alto, angle=None):
    """Mueve cada punto `alto` metros por su normal y recalcula normales."""
    return Mesh(M.P + M.N * np.reshape(alto, (-1, 1)), M.N, M.T, M.G).renormal(angle)


def celdillas(u, v, paso):
    """Cojines de `paso` metros: 0 en las juntas, 1 en el centro."""
    a, b = (u / paso) % 1 * 2 - 1, (v / paso) % 1 * 2 - 1
    return (1 - a * a) * (1 - b * b)
