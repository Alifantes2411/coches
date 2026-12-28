"""Superficie de la carrocería: una jaula de cuadros sacada de las líneas del coche (capó, cintura, techo, planta y sección) y subdividida.
Todo se define para medio coche (y >= 0) y se refleja. x hacia delante, y izquierda, z arriba; el origen, entre los dos ejes y en el suelo."""
import numpy as np
from scipy.spatial import cKDTree
from malla import curve, lerp, smooth, unit, fit, subdivide, from_quads, Mesh

ZONES = {k: i for i, k in enumerate(['frente', 'lado', 'zaga', 'capo', 'luna', 'cabina', 'luneta', 'techo', 'maletero'])}
Q5 = np.array([0, .28, .56, .80, .93, 1.])      # reparto a lo ancho, del centro al borde
ROWS = np.array([0, .10, .48, .88, 1.])         # alturas de la cabina, de la cintura al techo


def desdobla(S, Q, tags):
    """En alguna esquina muy cerrada la superficie se pliega y enseña el revés en unos milímetros: se alisa solo ahí hasta que no queda ninguna cara vuelta."""
    for _ in range(60):
        M = from_quads(S, Q, tags)
        F = S[M.T]
        n = np.cross(F[:, 1] - F[:, 0], F[:, 2] - F[:, 0])
        a = np.linalg.norm(n, axis=1)
        mal = (a > 2e-8) & ((n * M.N[M.T].mean(1)).sum(1) < .2 * a)
        if not mal.any():
            break
        v = np.unique([j for L in cKDTree(S).query_ball_point(S[np.unique(M.T[mal])], .022) for j in L])
        g, k = np.zeros((len(S), 3)), np.zeros((len(S), 1))
        for p in range(4):
            for q in (p - 1, (p + 1) % 4):
                np.add.at(g, Q[:, p], S[Q[:, q]]), np.add.at(k, Q[:, p], 1)
        S = S.copy()
        S[v] = (S[v] + g[v] / k[v]) / 2
    return M


class Shape:
    """Líneas de diseño de un coche. `d`: ficha de forma (fichas.py)."""

    def __init__(s, d):
        s.__dict__.update(d)
        s.d = d
        s.sec, s.nose, s.tail = (np.array(d[k], float) for k in ('sec', 'nose', 'tail'))
        s.F8, s.B8 = s.F - s.nose[8, 1], s.B + s.tail[8, 1]

    # ---- líneas de costado
    def crest(s, x): return curve(s.cresta, x)
    def bottom(s, x): return curve(s.bajo, x)
    def roof(s, x): return curve(s.techo, x)
    def rail(s, x): return curve(s.riel, x)
    def railw(s, x): return curve(s.rielw, x)

    def wide(s, x, k):
        """Medio ancho de la fila k en x, con las esquinas redondeadas."""
        dy, W = curve(s.planta, x), s.W
        w = W * dy - curve([(i, v) for i, v in enumerate(s.sec[:, 1])], k)
        af, ar = s.F - np.interp(k, range(9), s.nose[:, 1]) - s.x0f, s.x0r - (s.B + np.interp(k, range(9), s.tail[:, 1]))
        u, v = np.clip((x - s.x0f) / af, 0, 1), np.clip((s.x0r - x) / ar, 0, 1)
        return w * (1 - u ** s.nf) ** (1 / s.nf) * (1 - v ** s.nr) ** (1 / s.nr)

    def column(s, x=None, end=None, q=None):
        """Las nueve filas de una columna: en el costado (x) o en el morro y la zaga (end = 1 | -1, q = 0 centro … 1 esquina)."""
        k = np.arange(9)
        if end:
            x0, n = (s.x0f, s.nf) if end > 0 else (s.x0r, s.nr)
            pr = s.nose if end > 0 else s.tail
            a = (s.F - pr[:, 1] - x0) if end > 0 else (x0 - s.B - pr[:, 1])
            qc = .5 ** (1 / n) * q
            X = x0 + end * a * (1 - qc ** n) ** (1 / n)
            w = s.W * curve(s.planta, x0 + end * .9 * a[4]) - s.sec[:, 1]
            Y = w * qc
            xc = x0 + end * a[8] * .5 ** (1 / n)
            z8 = lerp(s.crest(xc), s.zN if end > 0 else s.zT, 1 - q ** 2.4)
            z0 = lerp(s.bottom(xc), s.zchin if end > 0 else s.zdif, 1 - q ** 3)
            t = pr[:, 0]
            Z = z0 + (z8 - z0) * t
            return np.stack([X, Y, Z], 1)
        xf, xr = s.x0f + (s.F8 - s.x0f) * .5 ** (1 / s.nf), s.x0r - (s.x0r - s.B8) * .5 ** (1 / s.nr)
        wf, wr = smooth(s.axle - .30, xf, x), smooth(-s.axle + .30, xr, x)
        t = s.sec[:, 0] * (1 - wf - wr) + s.nose[:, 0] * wf + s.tail[:, 0] * wr
        # en las esquinas cada fila se retira lo mismo que en el morro
        Z = s.bottom(x) + (s.crest(x) - s.bottom(x)) * t
        X = np.full(9, float(x))
        rf, rr = (xf - s.x0f) / (s.F8 - s.x0f), (s.x0r - xr) / (s.x0r - s.B8)
        if x > s.x0f:
            u = (x - s.x0f) / (s.F8 - s.x0f)
            X = s.x0f + (s.F - s.nose[:, 1] - s.x0f) * u
            Y = (s.W * curve(s.planta, x) - s.sec[:, 1]) * (1 - u ** s.nf) ** (1 / s.nf)
        elif x < s.x0r:
            u = (s.x0r - x) / (s.x0r - s.B8)
            X = s.x0r - (s.x0r - s.B - s.tail[:, 1]) * u
            Y = (s.W * curve(s.planta, x) - s.sec[:, 1]) * (1 - u ** s.nr) ** (1 / s.nr)
        else:
            Y = s.W * curve(s.planta, x) - s.sec[:, 1]
        return np.stack([X, Y, Z], 1)

    def corner(s, end):
        return s.x0f + (s.F8 - s.x0f) * .5 ** (1 / s.nf) if end > 0 else s.x0r - (s.x0r - s.B8) * .5 ** (1 / s.nr)

    def cage(s):
        V, key, faces, tags, crease = [], {}, [], [], {}

        def put(k, p):
            if k not in key:
                key[k] = len(V)
                V.append(np.asarray(p, float))
            return key[k]
        q, m = Q5, len(Q5) - 1
        deck = s.deck
        Nh, Nc, Nd = 6, 9, 5 if deck else 0
        xf, xr = s.corner(1), s.corner(-1)
        xs = list(np.linspace(xf, s.xA, Nh + 1))
        xC = s.xC if deck else xr
        fr = np.array([0, .06, .19, .33, .47, .61, .75, .88, .96, 1.])
        xs += list(s.xA + (xC - s.xA) * fr)[1:]
        if deck:
            brusco = (xC - xr) / Nd > 6 * abs(xs[-1] - xs[-2])       # cabina corta y caja larga: con un salto así entre columnas la superficie se dobla sobre sí misma
            xs += list(xC + (xr - xC) * np.linspace(0, 1, Nd + 1) ** (1.5 if brusco else 1))[1:]
        cols = [s.column(end=1, q=v) for v in q] + [s.column(x=v) for v in xs[1:-1]] + [s.column(end=-1, q=v) for v in q[::-1]]
        nC, cR = len(cols), m + Nh + Nc + Nd
        for c, col in enumerate(cols):
            for k in range(9):
                put(('b', c, k), col[k])
        B = lambda c, k: key[('b', c, k)]
        zone = lambda c: ZONES['frente'] if c < m else ZONES['zaga'] if c >= cR else ZONES['lado']
        for c in range(nC - 1):
            for k in range(8):
                faces.append((B(c, k), B(c + 1, k), B(c + 1, k + 1), B(c, k + 1)))
                tags.append(zone(c))

        def cr(a, b, v):
            if v > 0:
                crease[(min(a, b), max(a, b))] = max(v, crease.get((min(a, b), max(a, b)), 0))
        for k in range(1, 9):   # nervios del costado, el morro y la zaga
            for c in range(nC - 1):
                xm = (cols[c][k][0] + cols[c + 1][k][0]) / 2
                v = s.sec[k, 2] if m <= c < cR else (s.nose if c < m else s.tail)[k, 2]
                if m <= c < cR:
                    v *= smooth(xf + .02, s.axle - .05, xm) * smooth(xr - .02, -s.axle + .05, xm) if k < 8 else 1
                cr(B(c, k), B(c + 1, k), v)

        def coons(bot, top, left, right, zc=None, p=2.2):
            """Rellena una rejilla [i][j] con sus cuatro bordes. i: delante→atrás; j: centro→costado."""
            I, J = len(left), len(bot)
            G = np.zeros((I, J, 3))
            u, v = np.linspace(0, 1, I), q
            L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(right, axis=0), axis=1))])
            u = L / L[-1]
            for i in range(I):
                for j in range(J):
                    G[i, j] = (1 - u[i]) * bot[j] + u[i] * top[j] + (1 - v[j]) * left[i] + v[j] * right[i] - ((1 - u[i]) * (1 - v[j]) * bot[0] + u[i] * v[j] * top[-1] + u[i] * (1 - v[j]) * top[0] + (1 - u[i]) * v[j] * bot[-1])
                    if 0 < i < I - 1:
                        G[i, j, 2] = right[i][2] + (left[i][2] - right[i][2]) * (1 - v[j] ** p)
            G[0], G[-1], G[:, -1] = bot, top, right
            return G
        # ---- capó
        A = cols[m + Nh][8]
        cowl = np.stack([A[0] + (s.xc - A[0]) * (1 - q ** 2.2), A[1] * q, A[2] + (s.zc - A[2]) * (1 - q ** 2)], 1)
        f8 = np.array([cols[j][8] for j in range(m + 1)])
        side = np.array([cols[m + i][8] for i in range(Nh + 1)])
        u = np.linspace(0, 1, Nh + 1)
        cx = lerp(f8[0][0], s.xc, u)
        cen = np.stack([cx, 0 * cx, curve(s.capo, cx)], 1)
        cen[0], cen[-1] = f8[0], cowl[0]
        H = coons(f8, cowl, cen, side, p=s.d.get('capop', 2.6))
        for i in range(Nh + 1):
            for j in range(m + 1):
                key[('h', i, j)] = B(j, 8) if i == 0 else B(m + i, 8) if j == m else put(('h', i, j), H[i, j])
        for i in range(Nh):
            for j in range(m):
                faces.append((key[('h', i, j)], key[('h', i, j + 1)], key[('h', i + 1, j + 1)], key[('h', i + 1, j)]))
                tags.append(ZONES['capo'])
        for j in range(m):
            cr(key[('h', Nh, j)], key[('h', Nh, j + 1)], 2.2)
        # ---- maletero
        if deck:
            a = m + Nh + Nc
            C = cols[a][8]
            base = np.stack([C[0] + (s.xg - C[0]) * (1 - q ** 2.4), C[1] * q, C[2] + (s.zg - C[2]) * (1 - q ** 2.2)], 1)
            r8 = np.array([cols[cR + (m - j)][8] for j in range(m + 1)])
            side = np.array([cols[a + i][8] for i in range(Nd + 1)])
            cx = lerp(s.xg, r8[0][0], np.linspace(0, 1, Nd + 1))
            cen = np.stack([cx, 0 * cx, curve(s.cola, cx)], 1)
            cen[0], cen[-1] = base[0], r8[0]
            K = coons(base, r8, cen, side, p=3)
            for i in range(Nd + 1):
                for j in range(m + 1):
                    key[('d', i, j)] = B(cR + (m - j), 8) if i == Nd else B(a + i, 8) if j == m else put(('d', i, j), K[i, j])
            for i in range(Nd):
                for j in range(m):
                    faces.append((key[('d', i, j)], key[('d', i, j + 1)], key[('d', i + 1, j + 1)], key[('d', i + 1, j)]))
                    tags.append(ZONES['maletero'])
            for j in range(m):
                cr(key[('d', 0, j)], key[('d', 0, j + 1)], 2.2)
        # ---- cabina
        ring, base, top = [], [], []
        for j in range(m + 1):
            ring.append(key[('h', Nh, j)])
            base.append(cowl[j])
            top.append([s.xwr + (s.xw - s.xwr) * (1 - q[j] ** 2.2), s.railw(s.xwr) * q[j], s.rail(s.xwr) + (s.roof(s.xw) - s.rail(s.xwr)) * (1 - q[j] ** 2.3)])
        xt = s.xwr + (s.xqr - s.xwr) * fr
        for i in range(1, Nc + 1):
            ring.append(B(m + Nh + i, 8))
            base.append(cols[m + Nh + i][8])
            top.append([xt[i], s.railw(xt[i]), s.rail(xt[i])])
        for j in range(m - 1, -1, -1):
            ring.append(key[('d', 0, j)] if deck else B(cR + (m - j), 8))
            base.append(K[0, j] if deck else cols[cR + (m - j)][8])
            top.append([s.xqr + (s.xq - s.xqr) * (1 - q[j] ** 2.2), s.railw(s.xqr) * q[j], s.rail(s.xqr) + (s.roof(s.xq) - s.rail(s.xqr)) * (1 - q[j] ** 2.3)])
        base, top, n = np.array(base), np.array(top), len(ring)
        out = np.zeros((n, 3))
        for c in range(n):   # hacia dónde se abomba cada columna
            out[c] = [s.combaf, 0, s.combaf] if c < m else [-s.combar, 0, s.combar] if c > m + Nc else [0, s.combal, 0]
        for r in range(1, 5):
            for c in range(n):
                h = ROWS[r]
                put(('c', c, r), base[c] + (top[c] - base[c]) * h + out[c] * np.sin(np.pi * h) * (1 if r < 4 else 0))
        for c in range(n):
            key[('c', c, 0)] = ring[c]
        cz = lambda c: ZONES['luna'] if c < m else ZONES['luneta'] if c >= m + Nc else ZONES['cabina']
        for c in range(n - 1):
            for r in range(4):
                faces.append((key[('c', c, r)], key[('c', c + 1, r)], key[('c', c + 1, r + 1)], key[('c', c, r + 1)]))
                tags.append(cz(c))
        for r in range(4):
            cr(key[('c', m, r)], key[('c', m, r + 1)], s.d.get('pilarA', .8))
            cr(key[('c', m + Nc, r)], key[('c', m + Nc, r + 1)], s.d.get('pilarC', 0))
        for c in range(m, m + Nc):
            cr(key[('c', c, 0)], key[('c', c + 1, 0)], s.sec[8, 2])
            cr(key[('c', c, 4)], key[('c', c + 1, 4)], s.d.get('canto', .4))
        # ---- techo
        R = np.zeros((Nc + 1, m + 1, 3))
        x = lerp(s.xw, s.xq, fr)
        for i in range(Nc + 1):
            for j in range(m + 1):
                xx = xt[i] + (x[i] - xt[i]) * (1 - q[j] ** 2.2)
                R[i, j] = [xx, s.railw(xt[i]) * q[j], s.rail(xt[i]) + (s.roof(x[i]) - s.rail(xt[i])) * (1 - q[j] ** 2.3)]
        for i in range(Nc + 1):
            for j in range(m + 1):
                key[('t', i, j)] = key[('c', j, 4)] if i == 0 else key[('c', m + i, 4)] if j == m else key[('c', m + Nc + (m - j), 4)] if i == Nc else put(('t', i, j), R[i, j])
        for i in range(Nc):
            for j in range(m):
                faces.append((key[('t', i, j)], key[('t', i, j + 1)], key[('t', i + 1, j + 1)], key[('t', i + 1, j)]))
                tags.append(ZONES['techo'])
        s.key, s.ncol = key, (m, Nh, Nc, Nd, cR, nC)
        return np.array(V), np.array(faces), np.array(tags), crease

    def surface(s, levels=2):
        """Malla fina de medio coche, con normales suaves."""
        V, Q, G, cr = s.cage()
        n = len(V)
        mid = np.abs(V[:, 1]) < 1e-6
        mir = np.arange(n) + n
        mir[mid] = np.nonzero(mid)[0]
        P = np.concatenate([V, V * [1, -1, 1]])
        QQ = np.concatenate([Q, mir[Q][:, ::-1]])
        used, inv = np.unique(QQ, return_inverse=True)
        back = np.full(2 * n, -1)
        back[used] = np.arange(len(used))
        P, QQ, GG = P[used], inv.reshape(-1, 4), np.concatenate([G, G])
        C = {}
        for (a, b), v in cr.items():
            for u in ((a, b), (mir[a], mir[b])):
                i, j = back[u[0]], back[u[1]]
                C[(min(i, j), max(i, j))] = v
        # sentido de las caras: hacia fuera
        cen, f = P[QQ].mean(1), np.cross(P[QQ[:, 2]] - P[QQ[:, 0]], P[QQ[:, 3]] - P[QQ[:, 1]])
        for g in range(len(ZONES)):
            for side in (0, 1):
                k = (GG == g) & ((np.arange(len(GG)) >= len(G)) == bool(side))
                if k.any() and ((cen[k] - [0, 0, .7]) * f[k]).sum() < 0:
                    QQ[k] = QQ[k][:, ::-1]
        S, q2, g2 = fit(P, QQ, C, GG, levels)
        M = desdobla(S, q2, g2)
        keep = M.center()[:, 1] > 0
        M = M.take(keep)
        z = np.abs(M.P[:, 1]) < 1e-6
        M.P[z, 1] = 0
        M.N[z, 1] = 0
        M.N = unit(M.N)
        return M
