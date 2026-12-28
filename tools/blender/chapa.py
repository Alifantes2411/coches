"""Chapa: convierte cada zona recortada de la superficie en una pieza con junta, canto redondeado, vuelta y cara interior,
y construye lo que hay detrás (marcos de puerta, pilares, vano motor, maletero, pasos de rueda y bajos)."""
from contextlib import contextmanager
import numpy as np
from scipy.spatial import cKDTree
from malla import *
from malla import _inward, _split, _tri_edges
from forma import ZONES
from piezas import Car, Patch, X, Y, Z
from acabados import en_cristal

JUNTA, CANTO, CHAPA = .0034, .0024, .016


def tira(rows, mats, angle=38, flip=False, cerrada=True):
    """Superficie que une filas de puntos (n, 3). `mats`: acabado de cada tramo. Devuelve [(malla, acabado)…]."""
    n, k = len(rows[0]), len(rows)
    P = np.concatenate(rows)
    i = np.arange(n) if cerrada else np.arange(n - 1)
    j = (i + 1) % n
    T, G = [], []
    for r in range(k - 1):
        a, b, c, d = r * n + i, r * n + j, (r + 1) * n + j, (r + 1) * n + i
        T += [np.stack([a, c, b], 1), np.stack([a, d, c], 1)]
        G += [np.full(2 * len(i), r)]
    T = np.concatenate(T)
    A, B, C = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]
    G = np.concatenate(G)
    ok = np.linalg.norm(np.cross(B - A, C - A), axis=1) > 1e-10
    M = Mesh(P, np.zeros_like(P), (T[:, ::-1] if flip else T)[ok], G[ok]).renormal(angle)
    out = []
    for m in dict.fromkeys(mats):
        out.append((M.take(np.isin(M.G, [r for r in range(k - 1) if mats[r] == m])), m))
    return out


def alisa(p, n=3, cerrada=True):
    """Suaviza un recorrido sin mover su forma general."""
    p = np.array(p, float)
    for _ in range(n):
        q = (np.roll(p, 1, 0) + 2 * p + np.roll(p, -1, 0)) / 4
        if not cerrada:
            q[0], q[-1] = p[0], p[-1]
        p = q
    return p


def tubo(sections, mats=None, angle=35, cap=3):
    """Sólido por secciones cerradas (n, m, 3)."""
    S = np.asarray(sections, float)
    M = grid(S, closed_v=True, angle=angle, cap=cap)
    c = S.mean(1)
    return orient_local(M, resample(c, max(12, len(c))))


def bajo_chapa(I, M, ratio):
    """Cara interior de una pieza, aligerada y siempre por debajo de su chapa: en un pliegue cerrado el grosor entero saldría por el otro lado."""
    import bpy  # trae mathutils
    from mathutils.bvhtree import BVHTree
    t = BVHTree.FromPolygons(M.P.tolist(), M.T.tolist(), epsilon=0)

    def fuera(P):
        """Cuánto le falta a cada punto para quedar 1 mm por dentro de la chapa más cercana, y hacia dónde."""
        f, n = np.zeros(len(P)), np.zeros_like(P)
        for i, p in enumerate(P.tolist()):
            q, m, _, d = t.find_nearest(p, .03)
            if q is not None:
                m = np.array(m)
                f[i], n[i] = max(0, (np.array(p) - np.array(q)) @ m + .001), m
        return f, n

    def asoma(A):
        F = A.P[A.T]
        a = np.linalg.norm(np.cross(F[:, 1] - F[:, 0], F[:, 2] - F[:, 0]), axis=1) > 2e-6
        return sum((fuera(np.einsum('nij,i->nj', F[a], w))[0] > .0012).sum() for w in ((.34, .33, .33), (.5, .5, 0), (0, .5, .5), (.5, 0, .5)))

    A = aligera(I, ratio)
    if asoma(A):
        I = I.copy()
        for _ in range(4):
            f, n = fuera(I.P)
            I.P = I.P - n * (f * 1.05)[:, None]
        for r in (ratio, min(1, ratio * 2), 1):
            A = aligera(I, r)
            if not asoma(A):
                break
        A = A.renormal(40)
    return A


def aligera(M, ratio, borde=True, minimo=60):
    """Menos triángulos en lo que apenas se ve (caras interiores). Usa el diezmado de Blender y respeta los bordes."""
    import bpy
    if len(M.T) < minimo or ratio >= 1:
        return M
    P, inv = np.unique(np.round(M.P / 1e-6).astype(np.int64), axis=0, return_inverse=True)
    inv = inv.ravel()
    Q = np.zeros((len(P), 3))
    Q[inv] = M.P
    T = inv[M.T]
    T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]
    me = bpy.data.meshes.new('tmp')
    me.from_pydata(Q.tolist(), [], T.tolist())
    o = bpy.data.objects.new('tmp', me)
    bpy.context.scene.collection.objects.link(o)
    if borde:
        e = np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1)
        u, c = np.unique(e, axis=0, return_counts=True)
        g = o.vertex_groups.new(name='b')
        w = np.ones(len(Q))
        w[np.unique(u[c == 1])] = 0
        free = np.nonzero(w)[0]
        g.add(free.tolist(), 1, 'REPLACE')
    d = o.modifiers.new('d', 'DECIMATE')
    d.ratio = ratio
    if borde:
        d.vertex_group = 'b'
    d.use_collapse_triangulate = True
    ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    V = np.zeros(len(ev.vertices) * 3)
    ev.vertices.foreach_get('co', V)
    ev.calc_loop_triangles()
    F = np.zeros(len(ev.loop_triangles) * 3, int)
    ev.loop_triangles.foreach_get('vertices', F)
    V, F = V.reshape(-1, 3), F.reshape(-1, 3)
    bpy.data.objects.remove(o)
    bpy.data.meshes.remove(me)
    out = Mesh(V, np.zeros_like(V), F).renormal(50)
    # recupera las normales originales donde el vértice sigue estando
    d, i = cKDTree(M.P).query(out.P)
    keep = (d < 1e-5) & ((M.N[i] * out.N).sum(1) > .5)
    out.N[keep] = M.N[i][keep]
    return out


def justos(p, tol=.0005, largo=.060):
    """Índices de los puntos que hacen falta para seguir un contorno cerrado sin apartarse más de `tol`."""
    n = len(p)
    if n < 12:
        return np.arange(n)
    # esquinas de partida: las más separadas
    a = int(np.linalg.norm(p - p.mean(0), axis=1).argmax())
    b = int(np.linalg.norm(p - p[a], axis=1).argmax())
    q = lambda i: p[i % n]
    fijos, pila = {a, b}, [(a, b if b > a else b + n), (b, a if a > b else a + n)]
    while pila:
        i, j = pila.pop()
        if j - i < 2:
            continue
        k = np.arange(i + 1, j)
        u = q(j) - q(i)
        L = np.linalg.norm(u)
        r = p[k % n] - q(i)
        t = np.clip(r @ u / max(L * L, 1e-12), 0, 1)
        e = np.linalg.norm(r - t[:, None] * u, axis=1)
        m = int(e.argmax())
        if e[m] < tol:
            if L < largo:
                continue
            m = len(k) // 2
        fijos.add(int(k[m] % n))
        pila += [(i, int(k[m])), (int(k[m]), j)]
    return np.array(sorted(fijos))


class Chapa(Car):
    """Todo lo que es carrocería. Las piezas se guardan en `parts`: nombre → [(malla, acabado, color de vértice, uv)…]."""

    # ---------------------------------------------------------------- utilidades
    def add(s, part, mesh, mat, col=None, uv=None):
        if mesh is not None and len(mesh.T):
            if s._mete is not None:
                mesh = s.adentro(mesh, s._mete, 0 if part.startswith('Door') else .070)
            if s._libra and part in ('Chassis_Core', 'Interior'):
                corta = s.sin_paso(mesh)
                if not len(corta.T) or uv is not None and len(corta.P) != len(mesh.P):      # una etiqueta no se parte: si cae en el paso de rueda, no se pone
                    return
                mesh = corta
            s.parts.setdefault(part, []).append((mesh, mat, col, uv, s._grupo, s._rasgo, s._ve))

    def fina(s, part, M, mat, basta=None, col=None, lado=True, matb=None):
        """Pieza muy detallada para el coche completo y, si se da, otra sencilla para los niveles ligeros."""
        f = s.lr if lado else s.add
        with s.ve('fino'):
            f(part, M, mat, col)
        if basta is not None:
            with s.ve('basto'):
                f(part, basta, matb or mat, col)

    def adentro(s, M, margen, puerta=0):
        """Mete hacia dentro lo que asomaría por la chapa. Lo que cuelga por debajo no se toca. `puerta`: margen donde la chapa es una puerta, que tiene su grosor y su panel."""
        if not hasattr(s, '_piel'):
            s._piel = cKDTree(s.M.P)
            s._es_puerta = np.zeros(len(s.M.P), bool)
            s._es_puerta[np.unique(s.M.T[np.isin(s.lab, ('puertaF', 'puertaR'))])] = True
        q = M.P * [1, 1, 1]
        q[:, 1] = abs(q[:, 1])
        d, i = s._piel.query(q)
        n = s.M.N[i]
        f = ((q - s.M.P[i]) * n).sum(1) + np.where(s._es_puerta[i], max(margen, puerta), margen)
        m = (f > 0) & (n[:, 2] > -.6) & (q[:, 2] > s.M.P[i][:, 2] - .10)
        if not m.any():
            return M
        q[m] -= n[m] * f[m][:, None]
        P = q.copy()
        P[:, 1] *= np.where(M.P[:, 1] < 0, -1, 1)
        return Mesh(P, M.N, M.T, M.G)

    def sin_paso(s, M):
        """Quita lo que invade el hueco de una rueda: el vano del motor, el maletero y los guarnecidos llegan hasta el pase de rueda, que ya los cierra, y no lo cruzan."""
        h, ex, yi = s.s, s.c.get('archn', 2.0), s.s.W - s.s.tw - .127
        for x0 in (h.axle, -h.axle):
            f = lambda P, N=None: np.maximum((abs(P[:, X] - x0) ** ex + abs(P[:, Z] - s.zw) ** ex) ** (1 / ex) - s.Ra, yi - abs(P[:, Y]))

            def cerca(m):
                a, b = m.P[m.T].min(1), m.P[m.T].max(1)
                return (a[:, X] < x0 + s.Ra) & (b[:, X] > x0 - s.Ra) & (a[:, Z] < s.zw + s.Ra) & (np.maximum(abs(a), abs(b))[:, Y] > yi)
            for _ in range(7):
                k = cerca(M)
                if not k.any():
                    break
                E = _tri_edges(M.T[k])
                E = E[np.linalg.norm(M.P[E[:, 0]] - M.P[E[:, 1]], axis=1) > .07]
                if not len(E):
                    break
                M, _i = _split(M, E, np.full(len(E), .5), None)
            k = cerca(M)
            if not k.any() or f(M.center()[k]).min() > 0:
                continue
            M = imprint(M, f, cerca, size=.030, band=.003)
            M = M.take(f(M.center()) > 0)
            if not len(M.T):
                break
        return M

    def adds(s, part, L):
        for m, a in L:
            s.add(part, m, a)

    def lr(s, part, mesh, mat, col=None, uv=None):
        """Pieza de la izquierda y su reflejo. En `part`, % es el lado (L/R)."""
        if s._entera:                # la malla ya va de lado a lado
            return s.add(part.replace('%', 'L'), mesh, mat, col, uv)
        if mesh is not None and len(mesh.T):
            s.add(part.replace('%', 'L'), mesh, mat, col, uv)
            s.add(part.replace('%', 'R'), mesh.mirror(), mat, col, uv)

    def lrs(s, part, L):
        for m, a in L:
            s.lr(part, m, a)

    def verts(s, *names):
        """Vértices de unas zonas, con y positiva: sirve para saber qué bordes tocan a qué."""
        k = tuple(sorted(names))
        if k not in s._kd:
            m = np.isin(s.lab, names)
            s._kd[k] = cKDTree(s.M.P[np.unique(s.M.T[m])]) if m.any() else None
        return s._kd[k]

    def toca(s, P, *names, tol=1e-6):
        t = s.verts(*names)
        if t is None:
            return np.zeros(len(P), bool)
        return t.query(np.stack([P[:, 0], abs(P[:, 1]), P[:, 2]], 1))[0] < tol

    PINTA = {0: 'Paint', 1: 'Paint2', 2: 'negro_brillo', 3: 'plastico', 4: 'negro', 5: 'carbono', 6: 'franja2', 7: 'franja3'}
    _mete, _libra, _grupo, _rasgo, _ve, _entera = None, False, 'piel', None, None, False

    @contextmanager
    def rasgo(s, r, n=1):
        """Lo que se añada dentro queda etiquetado como el rasgo `r` del coche; al salir se apunta que hay `n` más."""
        a, s._rasgo = s._rasgo, r
        q = sum(map(len, s.parts.values()))
        yield
        s._rasgo = a
        if sum(map(len, s.parts.values())) > q:
            s.tiene[r] = s.tiene.get(r, 0) + n

    @contextmanager
    def ve(s, k):
        """Dónde se dibuja lo que se añada dentro: 'fino' solo en el coche completo, 'escaparate' solo al mirarlo parado, 'basto' solo en los niveles ligeros."""
        a, s._ve = s._ve, k
        yield
        s._ve = a

    def reparte(s, part, M, lado=False, pinta=None):
        """Añade la cara de fuera separada por acabados."""
        g0, s._grupo = s._grupo, 'cara'
        for g in np.unique(M.G):
            if g in (1, 6, 7) or g == 2 and s.c.get('techo2'):
                s.tiene[{2: 'techo_negro'}.get(int(g), 'dos_tonos' if s.c.get('dos') else 'franja')] = 1
            (s.lr if lado else s.add)(part, M.take(M.G == g), pinta or s.PINTA[int(g)])
        s._grupo = g0

    def pieza(s, part, M, lado=False, gap=JUNTA, roll=CANTO, thick=CHAPA, ease=None, canto=None, dentro='Paint', pinta=None, ratio=.35):
        """Pieza de chapa completa. thick: grosor (número o función de P, N). canto(P) → acabado de la vuelta de cada borde."""
        th = thick if callable(thick) else (lambda P, N: np.full(len(P), float(thick)))
        e = ease or (lambda P: np.ones(len(P)))
        edge = [(L, e(M.P[L])) for L in loops(M.T)]
        M = M.copy()
        inn, new = [], M.P.copy()
        for L, k in edge:
            L = np.array(L)
            new[L] += _inward(M, L) * (gap * k)[:, None]
        M.P = new
        I = Mesh(M.P - M.N * th(M.P, M.N)[:, None], -M.N, M.T[:, ::-1], M.G * 0)
        rims = []
        cara_de = {}
        for j, tr in enumerate(M.T.tolist()):
            for q in ((tr[0], tr[1]), (tr[1], tr[2]), (tr[2], tr[0])):
                cara_de[q] = j
        for L, k in edge:
            L = np.array(L)
            p, n, d = M.P[L], M.N[L], _inward(M, L)
            r = (roll * np.maximum(k, .02))[:, None]
            r2, r3 = p - d * r * .75 - n * r, p - d * r * .75 - n * th(p, n)[:, None]
            m1 = canto(p) if canto else None
            m1 = None if m1 == 'Paint' else m1
            # la vuelta del borde lleva el acabado de la chapa de al lado; la pared va negra: es lo que se ve por la junta
            G = np.array([M.G[cara_de.get((L[i], L[(i + 1) % len(L)]), 0)] for i in range(len(L))])
            R1, R2 = ribbon([p, r2], [n, unit(-d + n * .25)]), ribbon([r2, r3], [unit(-d + n * .25), -d])
            if (k > .5).all():
                rims.append((R1, 'junta'))
            elif m1 or pinta:
                rims.append((R1, m1 or pinta))
            else:
                for g in np.unique(G):
                    rims.append((R1.take(np.tile(G == g, 2)), s.PINTA[int(g)]))
            if (k > .5).all():
                rims.append((R2, 'junta'))
            else:            # donde la pieza sigue sin junta no hay pared que valga
                rims.append((R2, m1 or pinta or s.PINTA[int(np.bincount(G).argmax())]))
            I.P[L] = r3
        s.reparte(part, M, lado, pinta)
        for m, a in rims:
            (s.lr if lado else s.add)(part, m, a)
        if dentro:
            g, s._grupo = s._grupo, 'dentro'
            (s.lr if lado else s.add)(part, bajo_chapa(I, M, ratio), dentro)
            s._grupo = g
        return M, I

    def marco(s, U, rows, mats, flip=True, sel=None, angle=38, fino=.0005):
        """Paredes de un hueco. U: zona que lo tapa; rows: [(meter, hondo)…], números o funciones de (p, n)."""
        out = []
        for L in loops(U.T):
            L = np.array(L)
            p, n, d = U.P[L], U.N[L], _inward(U, L)
            if sel is not None and not sel(p):
                continue
            k = justos(p, fino)
            p, n, d = p[k], n[k], d[k]
            R = []
            for r in rows:
                if callable(r):
                    R.append(r(p, n, d))
                else:
                    a, b = (np.asarray(v(p, n) if callable(v) else np.full(len(p), float(v))) for v in r)
                    R.append(p + d * a[:, None] - n * b[:, None])
            out += tira(R, mats, angle, flip)
        return out

    # ---------------------------------------------------------------- carrocería
    def hondo(s, P, N):
        """Distancia de la chapa al guarnecido del habitáculo."""
        return lerp(.072, .034, smooth(.80, .97, N[:, 2]))

    def carroceria(s):
        h, c = s.s, s.c
        s.estructura()
        s.puertas()
        s.tapas()
        s.aletas()
        s.paragolpes()
        s.pasos()
        s.bajos()

    def estructura(s):
        h, c = s.s, s.c
        CH = 'Chassis_Core'
        flush = lambda P: 1. - s.toca(P, 'aletaR', 'aletaF') * 1.
        s.pieza(CH, s.region('chasis').both(), ease=flush, thick=.014, dentro=None)
        # guarnecido: techo y pilares por dentro
        m = (s.lab == 'chasis') & np.isin(s.zona, [ZONES[k] for k in ('luna', 'cabina', 'luneta', 'techo')])
        I = s.M.take(m)
        I = Mesh(I.P - I.N * s.hondo(I.P, I.N)[:, None], -I.N, I.T[:, ::-1]).both()
        s.add(CH, aligera(I, .30), 'techo_int')
        # marco de las puertas: pared, pestaña con goma y vuelta hacia dentro
        U = s.region('puertaF', 'puertaR', 'lunaF', 'lunaR')
        D, f = .060, .034
        ui = lambda P, N: s.hondo(P, N)
        uf = lambda P, N: np.maximum(.072, ui(P, N) + .006)            # el marco monta sobre el guarnecido: a ras se cruzaban en zigzag
        s.lrs(CH, s.marco(U, [(-JUNTA, .010), (-JUNTA, D), (f, D), (f, uf), (-JUNTA, uf), (-JUNTA - .014, lambda P, N: ui(P, N) - .004)], ['junta', 'Paint', 'plastico_int', 'plastico_int', 'plastico_int']))
        for L in loops(U.T):
            q = alisa(resample(U.P[L] + _inward(U, L) * (f - .005) - U.N[L] * (D - .007), 110, True))
            _, i = cKDTree(U.P[L]).query(q)
            s.lr(CH, sweep(q, .011, .014, up=U.N[np.array(L)[i]], closed=True, round_=True), 'goma')
        s.pilarB(U, D)
        # parabrisas (y luneta si no va en el portón): asiento del cristal y remate interior
        W = s.region('parabrisas', 'parabrisasN').both()
        rows = [(-.0015, .003), (-.0015, .011), (.016, .011), (.016, .020), (-.0015, lambda P, N: ui(P, N) + .003), (-.013, lambda P, N: ui(P, N) + .003), (-.016, lambda P, N: ui(P, N) - .004)]
        s.adds(CH, s.marco(W, rows, ['goma', 'goma', 'goma', 'plastico_int', 'plastico_int', 'plastico_int']))
        s.cristal('Glass_Windshield', W, .0008, frit=.028)
        if c['porton']['tipo'] != 'porton':
            W = s.region('luneta', 'lunetaN').both()
            s.adds(CH, s.marco(W, rows, ['goma', 'goma', 'goma', 'plastico_int', 'plastico_int', 'plastico_int']))
            s.cristal('Glass_Rear', W, .0008, frit=.024)
        if (s.lab == 'lunaQ').any():
            W = s.region('lunaQ')
            s.lrs(CH, s.marco(W, rows, ['goma', 'goma', 'goma', 'plastico_int', 'plastico_int', 'plastico_int']))
            s.cristal('Glass_Quarter', W, .0012, lado=2, frit=.020)
        s.pieza(CH, s.region('cowl').both(), thick=.012, pinta='plastico', dentro=None, canto=lambda P: 'plastico')

    def pilarB(s, U, D):
        """Pilar central, con su guarnecido."""
        if not (s.lab == 'puertaR').any():
            return
        a, b = s.verts('puertaF', 'lunaF'), s.region('puertaR', 'lunaR')
        q = np.unique(b.T)
        q = q[a.query(b.P[q])[0] < 1e-6]
        q = q[np.argsort(b.P[q, 2])]
        P, N = b.P[q], b.N[q]
        t = np.linspace(P[0, 2], P[-1, 2], 13)
        p = np.stack([np.interp(t, P[:, 2], P[:, i]) for i in range(3)], 1)
        n = unit(np.stack([np.interp(t, P[:, 2], N[:, i]) for i in range(3)], 1))
        p[0] -= [0, 0, .02]
        sec = lambda w, o: np.stack([p + np.array([x, 0, 0]) * w[:, None] - n * y for x, y in o], 1)
        w = lerp(.060, .040, smooth(.0, .8, np.linspace(0, 1, 13)))
        s.lr('Chassis_Core', tubo(sec(w, [(-1, D), (1, D), (1, D + .012), (-1, D + .012)])), 'Paint')
        s.lr('Chassis_Core', tubo(sec(w * .92, [(-1.12, D + .008), (1.12, D + .008), (1.12, D + .045), (.75, D + .058), (-.75, D + .058), (-1.12, D + .045)])), 'puerta_int')
        # cinturón de seguridad por delante del pilar
        k = slice(2, 11)
        s.lr('Chassis_Core', sweep(p[k] - n[k] * (D + .062), .044, .003, up=n[k], round_=False), 'cinturon')

    def cristal(s, part, W, dentro, grueso=.0045, lado=0, frit=.018):
        """Luna: dos caras y canto. La banda negra con puntos del borde va en la textura `cristal`: v = distancia al canto, u = avance por el contorno."""
        W = Mesh(W.P - W.N * dentro, W.N, W.T, W.G)
        W = inset(W, .0012)
        B = [resample(W.P[L], max(80, int(np.linalg.norm(np.diff(W.P[L + L[:1]], axis=0), axis=1).sum() / .010)), True) for L in loops(W.T)]
        s.lunas = getattr(s, 'lunas', {})
        s.lunas[part] = dict(bordes=np.concatenate(B))
        borde = np.concatenate(B)
        k = cKDTree(borde)
        paso = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(borde, axis=0), axis=1))])
        ancho = frit / .40 if lado != 1 else .015      # el negro macizo llega a v = .40; las de las puertas no llevan banda: su borde solo dice dónde quedan dientes al romperse
        dist = lambda P, N=None: k.query(P)[0]
        for d in (frit, frit * 1.9, ancho * 1.02) if lado != 1 else (ancho,):
            W = imprint(W, lambda P, N, d=d: dist(P) - d, lambda m: np.ones(len(m.T), bool), size=.030, band=.004)
        G, _ = panel(W, 0, .0012, grueso, back=False)      # el material se ve por las dos caras
        # cada triángulo toma su propio avance para que no salte donde el contorno se cierra
        T = G.T
        P, N3 = G.P[T].reshape(-1, 3), G.N[T].reshape(-1, 3)
        d, i = k.query(P)
        ci = np.repeat(k.query(G.center())[1], 3)
        u = paso[i]
        L = paso[-1]
        u = np.where(u - paso[ci] > L / 2, u - L, np.where(paso[ci] - u > L / 2, u + L, u))
        # la cuenta se guarda con pocos decimales: cada triángulo resta vueltas enteras del dibujo, y el vidrio limpio va todo al mismo punto
        u = u / .024
        u -= np.repeat(np.floor(u.reshape(-1, 3).min(1) / 6) * 6, 3)
        limpio = np.repeat((d.reshape(-1, 3) > ancho * .999).all(1), 3)
        u, d = np.where(limpio, 0, u), np.where(limpio, ancho, d)
        osc = s.c.get('lunas_oscuras') and part in ('Glass_R%', 'Glass_Rear', 'Glass_Quarter')
        v = d / ancho if lado != 1 else np.where(limpio, 1, .765 + .21 * np.minimum(d / ancho, 1))
        uv = en_cristal(u, v, osc)
        G = Mesh(P, N3, np.arange(len(P)).reshape(-1, 3))
        col = None
        if lado == 0:
            s.add(part, G, 'Glass', col, uv)
        else:
            s.add(part if lado == 2 else part.replace('%', 'L'), G, 'Glass', col, uv)
            s.add(part if lado == 2 else part.replace('%', 'R'), G.mirror(), 'Glass', col, uv)

    # ---------------------------------------------------------------- puertas
    def puertas(s):
        h, c = s.s, s.c
        th = lambda P, N: lerp(.048, .034, smooth(-.02, .02, P[:, 2] - h.crest(P[:, 0])))
        for reg, lun, k in (('puertaF', 'lunaF', 'F'), ('puertaR', 'lunaR', 'R')):
            if not (s.lab == reg).any():
                continue
            part = f'Door_{k}%'
            M = s.region(reg)
            gl = s.verts(lun)
            canto = lambda P, gl=gl: 'goma' if gl is not None and (gl.query(P)[0] < .008).mean() > .8 else 'Paint'
            M2, I = s.pieza(part, M, lado=True, thick=th, canto=canto, dentro='tarjeta', ratio=.30)
            s.puerta_int = getattr(s, 'puerta_int', {})
            s.puerta_int[k] = I
            s.cristal(f'Glass_{k}%', s.region(lun), .007, lado=1)

    # ---------------------------------------------------------------- capó y portón
    def tapas(s):
        h, c = s.s, s.c
        CH = 'Chassis_Core'
        H = s.region('capo').both()
        _, I = s.pieza('Hood', H, thick=.018, dentro='Paint')
        s.forro_tapa('Hood', I, .075, 'aislante', 'capo')
        zb = c.get('vano', h.bottom(h.axle) + .10)
        s.zvano = zb
        fondo = lambda p, n, d: np.stack([p[:, 0] + d[:, 0] * .045, p[:, 1] + d[:, 1] * .045, np.full(len(p), zb)], 1)
        s._libra = True
        H = s.region('capo', *[f'hueco{i}' for i, o in enumerate(c.get('huecos', [])) if o['vista'] == 'capo']).both()      # el vano no repite por debajo las salidas de aire
        s.adds(CH, s.marco(H, [(-JUNTA, .010), (-JUNTA, .032), (.026, .036), (.032, .070), (.036, .16), fondo], ['Paint', 'Paint', 'Paint', 'Paint', 'bajos']))
        for L in loops(H.T):
            p = fondo(H.P[L], H.N[L], _inward(H, L))
            s.add(CH, disc(p[::4], (0, 0, 1)), 'bajos')
        s._libra = False
        T = s.region('porton', 'pilotoT', 'luneta', 'lunetaN').both() if c['porton']['tipo'] == 'porton' else s.region('porton', 'pilotoT').both()
        s.hueco_maletero = T
        tipo = c['porton']['tipo']
        if tipo == 'porton':
            gl = s.verts('lunetaN')
            canto = lambda P: 'goma' if (gl.query(np.stack([P[:, 0], abs(P[:, 1]), P[:, 2]], 1))[0] < .008).mean() > .8 else 'Paint'
            th = lambda P, N: lerp(.045, .030, smooth(-.03, .03, P[:, 2] - h.crest(-h.axle)))
            s.pieza('Trunk_Lid', s.region('porton').both(), thick=th, canto=canto, dentro='plastico_int', ratio=.3)
            s.cristal('Glass_Rear', s.region('luneta', 'lunetaN').both(), .0008, frit=.026)
            s.adds(CH, s.marco(T, [(-JUNTA, .010), (-JUNTA, .056), (.030, .056), (.030, .070), (-.02, .080)], ['Paint', 'Paint', 'plastico_int', 'plastico_int']))
            D, f = .056, .030
        elif tipo == 'tapa':
            _, I = s.pieza('Trunk_Lid', s.region('porton').both(), thick=.020, dentro='Paint')
            s.forro_tapa('Trunk_Lid', I, .055, 'moqueta', 'tapa')
            s.adds(CH, s.marco(T, [(-JUNTA, .010), (-JUNTA, .034), (.026, .036), (.030, .075)], ['Paint', 'Paint', 'Paint']))
            D, f = .036, .026
        else:
            luz = (s.lab == 'pilotoT').any()
            s.pieza('Trunk_Lid', s.region('porton').both(), thick=.070 if luz else .045, dentro='Paint')
            if luz:            # la caja del piloto que va en el portón, tapada por dentro
                g, s._grupo = s._grupo, 'dentro'
                L = s.region('pilotoT').both()
                s.add('Trunk_Lid', Mesh(L.P - L.N * .070, -L.N, L.T[:, ::-1]), 'Paint')
                s._grupo = g
            D = None
        if D:
            for L in loops(T.T):
                q = alisa(resample(T.P[L] + _inward(T, L) * (f - .004) - T.N[L] * (D - .008), 120, True), 6)
                _, i = cKDTree(T.P[L]).query(q)
                s.add(CH, sweep(q, .012, .015, up=T.N[np.array(L)[i]], closed=True), 'goma')

    def forro_tapa(s, part, I, margen, acab, tipo):
        """Refuerzo embutido y guarnecido de la cara interior de una tapa: marco de chapa a la vista y panel acolchado en el centro."""
        I = Mesh(I.P, I.N, I.T)
        bd = cKDTree(np.concatenate([resample(I.P[L], 200, True) for L in loops(I.T)]))
        d = lambda P, N=None: bd.query(P)[0]
        todo = lambda m: np.ones(len(m.T), bool)
        for v in (margen, margen + .018):
            I = imprint(I, lambda P, N, v=v: d(P) - v, todo, size=.05, band=.004)
        # nervios de chapa a la vista: una V de las bisagras al cierre y un travesaño; entre ellos, los paños acolchados
        P2 = I.P[d(I.P) > margen + .018] if (d(I.P) > margen + .018).any() else I.P
        (x0, y0), (x1, y1) = P2[:, :2].min(0), P2[:, :2].max(0)
        a, b = (x0, x1) if tipo == 'capo' else (x1, x0)
        L_, fr = x1 - x0, y1
        seg = [((a, fr * .80), (b, fr * .16)), ((lerp(a, b, .44), 0), (lerp(a, b, .44), fr * .80 + .08))] if L_ > .42 else [((a, fr * .42), (b, fr * .42))]

        def nerv(P, N=None):
            p = np.stack([P[:, 0], abs(P[:, 1])], 1)
            o = np.full(len(p), 9.)
            for q0, q1 in seg:
                q0, v = np.array(q0), np.array(q1) - np.array(q0)
                t = np.clip(((p - q0) @ v) / (v @ v), -.1, 1.1)
                o = np.minimum(o, np.linalg.norm(p - q0 - t[:, None] * v, axis=1))
            return o
        for v in (.024, .040):
            I = imprint(I, lambda P, N, v=v: nerv(P) - v, todo, size=.030, band=.004, quietos=lambda P: np.any([abs(d(P) - u) < 2e-4 for u in (margen, margen + .018)] + ([abs(nerv(P) - .024) < 2e-4] if v > .03 else []), 0))
        c = d(I.center())
        C = I.take((c > margen) & (nerv(I.center()) > .024))
        if not len(C.T):
            return
        w = np.minimum(d(C.P) - margen, nerv(C.P) - .024)
        C = Mesh(C.P + C.N * (smooth(0, .017, w) * .012 + .0012)[:, None], C.N, C.T).renormal(50)
        g, s._grupo = s._grupo, 'dentro'
        s.add(part, C, acab)
        s._grupo = g

    # ---------------------------------------------------------------- aletas y paragolpes
    def aletas(s):
        s.pieza('Fender_F%', s.region('aletaF'), lado=True, dentro='bajos')
        fl = lambda P: 1. - s.toca(P, 'chasis')
        s.pieza('Fender_R%', s.region('aletaR'), lado=True, ease=fl, dentro='bajos')

    def paragolpes(s):
        s.pieza('Bumper_Front', s.region('paraF').both(), dentro='plastico', thick=.012, pinta=s.c.get('paragolpes', (None, None))[0])
        s.pieza('Bumper_Rear', s.region('paraR').both(), dentro='plastico', thick=.012, pinta=s.c.get('paragolpes', (None, None))[1])

    # ---------------------------------------------------------------- pasos de rueda y bajos
    def mete(s, w, margen):
        """Puntos llevados por dentro de la chapa (al menos `margen`) si se salen de ella."""
        if getattr(s, '_pielv', None) is None or s._pielv[3] is not s.M:
            u = np.unique(s.M.T[s.lab != 'nada'])
            s._pielv = cKDTree(s.M.P[u]), s.M.P[u], s.M.N[u], s.M
        t, P, N, _ = s._pielv
        w = np.array(w, float)
        for _ in range(4):
            d, i = t.query(w, k=4)
            f = ((w[:, None] - P[i]) * N[i]).sum(-1)
            j = f.argmin(1)               # la más dentro de las cuatro: junto a un canto no cuenta la cara de al lado
            q = np.arange(len(w))
            f = np.maximum(0, f[q, j] + margen) * (d[:, 0] < .16)
            w -= N[i[q, j]] * f[:, None]
        return w

    def pasos(s):
        h = s.s
        N = s.region('nada')
        s.arco = {}
        for k, x0 in (('F', h.axle), ('R', -h.axle)):
            for L in loops(N.T):
                p = N.P[L]
                if abs(p[:, 0].mean() - x0) > .6:
                    continue
                a = np.arctan2(p[:, 2] - s.zw, p[:, 0] - x0)
                ex = s.c.get('archn', 2.0)
                r = (abs(p[:, 0] - x0) ** ex + abs(p[:, 2] - s.zw) ** ex) ** (1 / ex)
                on = abs(r - s.Ra) < .004
                p, a = p[on], a[on]
                o = np.argsort(a)
                p, a = p[o], a[o]
                q = resample(p, 40)
                s.arco[k] = q
                rad = unit(np.stack([q[:, 0] - x0, 0 * q[:, 0], q[:, 2] - s.zw], 1))
                out = q + rad * .006 - [0, .016, 0]
                yi = h.W - h.tw - .115
                mid = out + rad * .012
                mid[:, 1] = lerp(out[:, 1], yi, .5)
                inn = out - rad * .015
                inn[:, 1] = yi
                # en los morros bajos el pase no puede asomar por encima de la aleta: se pega por debajo de la chapa
                arr = s.M.take((s.M.N[s.M.T].mean(1)[:, 2] > .35) & (abs(s.M.center()[:, 0] - x0) < s.Ra + .25))
                med = lerp(mid, inn, .5)
                if len(arr.T):
                    techo = Patch(arr, lambda P: P[:, :2])
                    for w in (mid, med, inn):
                        w[:, 2] = np.minimum(w[:, 2], techo(w[:, :2])[0][:, 2] - .010 - .014)
                c0 = np.stack([np.full(40, x0), np.full(40, yi), np.full(40, s.zw)], 1)
                c0 = c0 + (inn - c0) * .25
                c0[:, 1] = yi - .01
                # ni salirse por la esquina del paragolpes: lo que cae fuera vuelve por la normal de la chapa
                dentro_ = lambda w, m_: s.mete(w, m_)
                mid, med, inn, c0 = (dentro_(w, .012) for w in (mid, med, inn, c0))
                s.lrs('Chassis_Core', tira([out, mid, med, inn, c0], ['forro'] * 4, 30, flip=False, cerrada=False))
                # por dentro del coche: chapa del pase de rueda
                g = .010
                O2, M2, D2, I2, C2 = (dentro_(w, .005) for w in (out + rad * g - [0, .02, 0], mid + rad * g, med + rad * g, inn + rad * g - [0, g, 0], c0 - [0, g, 0]))
                s.lrs('Chassis_Core', tira([O2, M2, D2, I2, C2], ['bajos' if k == 'F' else 'moqueta'] * 4, 30, flip=True, cerrada=False))

    def bajos(s):
        """Suelo por debajo: chapa plana que sigue la planta y esquiva las ruedas."""
        h = s.s
        ra = s.Ra + .02
        xs = np.unique(np.round(np.concatenate([np.linspace(h.B + .20, h.F - .20, 30), [h.axle - ra, h.axle - ra + .002, h.axle + ra, h.axle + ra - .002, -h.axle - ra, -h.axle - ra + .002, -h.axle + ra, -h.axle + ra - .002]]), 4))
        yi = h.W - h.tw - .125
        w = []
        for x in xs:
            q = h.wide(np.array([np.clip(x, h.B + .17, h.F - .17)]), 0)[0] - .01
            if min(abs(x - h.axle), abs(x + h.axle)) < ra - .001:
                q = min(q, yi)
            w.append(max(q, .05))
        w = np.array(w)
        z = h.bottom(xs) + .012
        t = np.linspace(-1, 1, 9)
        G = np.stack([np.repeat(xs[:, None], 9, 1), w[:, None] * t, np.repeat(z[:, None], 9, 1)], -1)
        M = grid(G, angle=30)
        if M.N[:, 2].mean() > 0:
            M = Mesh(M.P, -M.N, M.T[:, ::-1])
        s.add('Chassis_Core', M, 'bajos')
        s.zbajo = z
