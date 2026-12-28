"""Junta todo lo que forma un coche en piezas con pocos materiales: reparte coordenadas de textura en metros, tintes y oclusión ambiental.

Resultado: `s.piezas[pieza][material]` = dict(P, N, T, UV, C), con C = color de vértice (tinte × oclusión, lineal)."""
import numpy as np
from malla import *
from malla import _split, _tri_edges
import acabados as ac

ESPECIALES = ('Paint', 'Paint2', 'Glass', 'Lens', 'Emissive_Head', 'Emissive_Tail', 'Emissive_Turn', 'Emissive_Reverse', 'Tire', 'Rim')
CON_DIBUJO = ('grano', 'grano_claro', 'cuero_negro', 'cuero', 'perforado', 'tela_negra', 'tela', 'sarga', 'moqueta', 'techo', 'carbono', 'malla', 'panal', 'radiador', 'altavoz', 'difusor')
PASO_PINTURA = .12


def eje_caras(M):
    """Eje dominante de cada cara (0 x, 1 y, 2 z)."""
    f = np.cross(M.P[M.T[:, 1]] - M.P[M.T[:, 0]], M.P[M.T[:, 2]] - M.P[M.T[:, 0]])
    f = unit(f) * .35 + unit(M.N[M.T].sum(1))
    return abs(f).argmax(1)


PLANO = {0: (1, 2), 1: (0, 2), 2: (0, 1)}


def caja_uv(M):
    """Proyección en caja: separa los vértices por eje dominante. Devuelve (malla, coordenadas en metros)."""
    e = eje_caras(M)
    k = M.T * 3 + e[:, None]
    u, inv = np.unique(k, return_inverse=True)
    v, a = u // 3, u % 3
    Q = Mesh(M.P[v], M.N[v], inv.reshape(-1, 3), M.G)
    pl = np.array([PLANO[i] for i in range(3)])[a]
    w = np.arange(len(v))
    return Q, np.stack([Q.P[w, pl[:, 0]], Q.P[w, pl[:, 1]]], 1), a


def cuadricula(M, paso, eps=.02):
    """Corta la malla por una cuadrícula de lado `paso` en los dos ejes de cada cara, para que cada casilla de la textura salga entera."""
    e = eje_caras(M)
    out = []
    for ax in range(3):
        if not (e == ax).any():
            continue
        q = M.take(e == ax)
        for d in PLANO[ax]:
            for _ in range(40):
                E = _tri_edges(q.T)
                a, b = q.P[E[:, 0], d] / paso, q.P[E[:, 1], d] / paso
                k = np.floor(np.minimum(a, b) + eps) + 1          # primera línea que cruza la arista
                s = k < np.maximum(a, b) - eps
                if not s.any():
                    break
                q, _ = _split(q, E[s], ((k - a) / np.where(abs(b - a) < 1e-12, 1, b - a))[s], 'recto')
        out.append(q)
    return join(out)


def junta(L):
    """Une mallas con sus atributos: [(P, N, T, UV, C)…]."""
    o = np.cumsum([0] + [len(a[0]) for a in L])
    return dict(P=np.concatenate([a[0] for a in L]), N=np.concatenate([a[1] for a in L]), T=np.concatenate([a[2] + k for a, k in zip(L, o)]), UV=np.concatenate([a[3] for a in L]), C=np.concatenate([a[4] for a in L]))


def suelda(M, UV=None):
    """Suelda vértices iguales y quita caras nulas o repetidas sin cambiar el orden: dos piezas iguales en sitios distintos quedan con los mismos triángulos."""
    N = unit(M.N)
    k = [np.round(M.P / 1e-5), np.round(N * 30)] + ([np.round(np.asarray(UV) * 4096)] if UV is not None else [])
    _, f, inv = np.unique(np.concatenate(k, 1).astype(np.int64), axis=0, return_index=True, return_inverse=True)
    T = f[inv.ravel()][M.T]
    P = M.P
    A, B, D = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]
    T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2]) & (np.linalg.norm(np.cross(B - A, D - A), axis=1) > 2e-10)]
    _, i = np.unique(np.sort(T, 1), axis=0, return_index=True)
    T = T[np.sort(i)]
    u, inv = np.unique(T, return_inverse=True)
    return P[u], N[u], inv.reshape(-1, 3).astype(np.int32), None if UV is None else np.asarray(UV, float)[u]


def voltea(P, N, T, vueltas=8):
    """Elige la diagonal de cada par de triángulos que va a lo largo de la curva (la que une normales parecidas): así los reflejos salen rectos y no en dientes de sierra."""
    T = T.copy()
    f = lambda t: np.cross(P[t[:, 1]] - P[t[:, 0]], P[t[:, 2]] - P[t[:, 0]])
    for _ in range(vueltas):
        n = len(T)
        E = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]])
        op, de = np.concatenate([T[:, 2], T[:, 0], T[:, 1]]), np.tile(np.arange(n), 3)
        k = np.minimum(E[:, 0], E[:, 1]).astype(np.int64) * len(P) + np.maximum(E[:, 0], E[:, 1])
        o = np.argsort(k, kind='stable')
        k2 = k[o]
        i = np.nonzero((k2[1:] == k2[:-1]) & np.r_[True, k2[1:-1] != k2[:-2]] & np.r_[k2[2:] != k2[1:-1], True])[0]
        x, y = o[i], o[i + 1]
        x = np.where(E[x, 0] == E[y, 1], x, -1)
        ok = x >= 0
        x, y = x[ok], y[ok]
        a, b, c, d = E[x, 0], E[x, 1], op[x], op[y]
        nd = lambda u, v: ((N[u] - N[v]) ** 2).sum(1)
        ld = lambda u, v: ((P[u] - P[v]) ** 2).sum(1)
        viejo, nuevo = nd(a, b) + .0004 * ld(a, b) / (ld(a, b) + ld(c, d)), nd(c, d) + .0004 * ld(c, d) / (ld(a, b) + ld(c, d))
        t1, t2 = np.stack([a, d, c], 1), np.stack([d, b, c], 1)
        f0, f1, f2 = f(T[de[x]]) + f(T[de[y]]), f(t1), f(t2)
        A = np.linalg.norm(f0, axis=1) + 1e-18
        q = unit(f0)
        g = viejo - nuevo
        ok = (g > np.maximum(1.5e-4, .12 * viejo)) & (c != d) & ((f1 * q).sum(1) > .16 * A) & ((f2 * q).sum(1) > .16 * A) & (ld(c, d) < 3.4 * ld(a, b))
        if not ok.any():
            break
        j = np.nonzero(ok)[0]
        j = j[np.lexsort((np.round(P[a[j]] + P[b[j]], 5)[:, 0], -np.round(g[j], 7)))]
        # un volteo por triángulo en cada vuelta: gana el que más mejora
        rango = np.full(n, len(j))
        for z in (de[x[j]], de[y[j]]):
            np.minimum.at(rango, z, np.arange(len(j)))
        r = np.arange(len(j))
        j = j[(rango[de[x[j]]] == r) & (rango[de[y[j]]] == r)]
        T[de[x[j]]], T[de[y[j]]] = t1[j], t2[j]
    return T


GRUPOS = ['cara', 'piel', 'dentro', 'optica', 'detalle', 'rueda', 'interior', 'motor', 'frontal', 'herraje']
PATRON = {'Lens': 'lisa', 'Emissive_Tail': 'prismas', 'Emissive_Turn': 'prismas', 'Emissive_Head': 'lisa', 'Emissive_Reverse': 'lisa'}


class Montaje:
    def monta(s):
        """`s.mallas`: cada malla del coche con su pieza, material, dibujo, tinte y grupo. `s.piezas`: lo mismo junto por pieza y material, para medir y comprobar."""
        acab = {**ac.ACABADOS, **s.acabados}
        s.mallas = []
        for parte, L in s.parts.items():
            for m, mat, col, uv, g, ra, ve in L:
                if not len(m.T):
                    continue
                P, N, T, U = suelda(m, uv)
                if not len(T):
                    continue
                if g == 'cara' or mat == 'Glass':
                    T = voltea(P, N, T)
                dest = 'Engine' if g == 'motor' and parte == 'Chassis_Core' else parte      # el motor va aparte: se mueve entero en un choque
                tinte = np.ones(4)
                if col is not None:
                    tinte[:len(np.ravel(col))] = np.ravel(col)
                if mat in ESPECIALES:
                    name, tes = mat, (s.estria if mat == 'Lens' else PATRON.get(mat))
                    if mat == 'Glass' and U is None:
                        raise ValueError('cristal sin coordenadas en ' + parte)
                else:
                    name, tes = 'Detail', None
                    if mat != 'Detail':
                        tes, tin = acab[mat]
                        if tin:       # la tesela neutra es clara: el tinte la lleva al color pedido
                            tinte[:3] *= np.clip(np.array(ac.lin(tin)) / np.array(ac.lin(ac.TESELAS[tes][0][1])), 0, 1)
                s.mallas.append(dict(parte=dest, mat=name, tes=tes, tinte=tinte, g=g, P=P, N=N, T=T, UV=U, AO=np.ones(len(P)), r=ra, ve=ve))
        R = {}
        for m in s.mallas:
            if m['ve'] not in ('basto', 'blender') or m['mat'] == 'Tire':
                R.setdefault(m['parte'], {}).setdefault(m['mat'], []).append(m)
        une = lambda L: dict(P=np.concatenate([m['P'] for m in L]), N=np.concatenate([m['N'] for m in L]), T=np.concatenate([m['T'] + o for m, o in zip(L, np.cumsum([0] + [len(m['P']) for m in L]))]))
        s.piezas = {p: {k: une(L) for k, L in q.items()} for p, q in R.items()}
        s.herr = {}
        for m in s.mallas:
            if m['g'] == 'herraje':
                s.herr.setdefault(m['parte'], []).append(m['P'])
        s.herr = {p: np.concatenate(L) for p, L in s.herr.items()}
        return s

    def tris(s, parte=None):
        return sum(len(d['T']) for p, q in s.piezas.items() for d in q.values() if parte is None or p == parte)

    def para_blender(s):
        """Piezas con coordenadas de textura y color de vértice completos, para dibujar en Blender y para el .blend: los dibujos se cortan por casillas
        porque allí no hay un material que los repita. En el juego lo hace el propio material y no hace falta cortar nada."""
        out = {}
        for d in s.mallas:
            if d['ve'] == 'basto':
                continue
            M, uv = Mesh(d['P'], d['N'], d['T']), d['UV']
            ao = d['AO']
            if uv is None:
                tes = d['tes']
                if d['mat'] == 'Detail' and tes in CON_DIBUJO:
                    e, esc = np.sort(np.ptp(M.P, 0)), ac.TESELAS[tes][1]
                    if e[1] > esc * .55 or e[2] > esc * 1.2:
                        M = cuadricula(M, esc)
                M, w, _ = caja_uv(M)
                uv = ac.doblar(tes, w) if d['mat'] == 'Detail' else ac.en_lente(tes, w) if tes else w / PASO_PINTURA
                from scipy.spatial import cKDTree
                dd, i = cKDTree(np.concatenate([d['P'], d['N'] * .02], 1)).query(np.concatenate([M.P, M.N * .02], 1), k=min(3, len(d['P'])))
                dd, i = np.reshape(dd, (len(M.P), -1)), np.reshape(i, (len(M.P), -1))
                q = 1 / (dd + 1e-5)
                ao = (ao[i] * q).sum(1) / q.sum(1)
            c = np.repeat(d['tinte'][None], len(M.P), 0)
            if not d['mat'].startswith('Emissive'):
                c[:, :3] *= ao[:, None]
            out.setdefault(d['parte'], {}).setdefault(d['mat'], []).append((M.P, M.N, M.T, np.asarray(uv, float), c))
        return {p: {k: junta(L) for k, L in q.items()} for p, q in out.items()}

    def oclusion(s, rayos=28, distancia=.30, suelo=.30):
        """Oclusión ambiental por vértice sobre el coche montado: juntas, huecos y bajos tienen fondo. En la cara de fuera de la chapa se mide sin los
        añadidos (molduras, tiradores, rótulos) y se promedia en unos centímetros: así no sale un dentado que siga los triángulos."""
        L = [m for m in s.mallas if m['mat'] not in ('Glass', 'Lens') and m['ve'] != 'basto']       # lo transparente no tapa
        o = np.cumsum([0] + [len(d['P']) for d in L])
        P, N = np.concatenate([d['P'] for d in L]), np.concatenate([d['N'] for d in L])
        T = np.concatenate([d['T'] + a for d, a in zip(L, o)])
        piso = np.array([[-4, -2, 0], [4, -2, 0], [4, 2, 0], [-4, 2, 0]], float)

        def escena(t):
            g = len(P)
            return np.concatenate([P, piso]), np.concatenate([t, [[g, g + 1, g + 2], [g, g + 2, g + 3]]])
        A = luz(*escena(T), P, N, rayos, distancia)
        # quita el grano: media con los vecinos que miran hacia el mismo lado
        E = np.unique(np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1), axis=0)
        w = np.clip((N[E[:, 0]] * N[E[:, 1]]).sum(1), 0, 1) ** 4 / (.004 + np.linalg.norm(P[E[:, 0]] - P[E[:, 1]], axis=1))
        g = len(P)
        for _ in range(2):
            sa, sw = A * 60, np.full(g, 60.)
            for a, b in ((0, 1), (1, 0)):
                sa = sa + np.bincount(E[:, a], w * A[E[:, b]], g)
                sw = sw + np.bincount(E[:, a], w, g)
            A = sa / sw
        cara = np.zeros(g, bool)
        for d, a in zip(L, o):
            if d['g'] == 'cara':
                cara[a:a + len(d['P'])] = True
        if cara.any():
            from scipy.spatial import cKDTree
            fuera = np.concatenate([np.full(len(d['T']), d['g'] in ('detalle', 'optica', 'herraje')) for d in L])
            i = np.nonzero(cara)[0]
            B = luz(*escena(T[~fuera]), P[i], N[i], rayos * 2, distancia, .003)
            k = cKDTree(P[i])
            dd, j = k.query(P[i], k=64, distance_upper_bound=.060)
            ok = np.isfinite(dd)
            j = np.where(ok, j, 0)
            q = np.exp(-(np.where(ok, dd, 9) / .028) ** 2) * np.clip((N[i][j] * N[i][:, None]).sum(-1), 0, 1) ** 6 + 1e-9 * (dd == 0)
            A[i] = (q * B[j]).sum(1) / q.sum(1)
        A = suelo + (1 - suelo) * np.clip(A, 0, 1) ** 1.15
        for d, a in zip(L, o):
            ao = A[a:a + len(d['P'])]
            if d['parte'] in ('Interior', 'Steering_Wheel'):      # dentro no llega casi luz: se aclara para que se lea
                ao = .28 + .72 * ao
            d['AO'] = .25 + .75 * ao if d['mat'] == 'Rim' else ao
        # las versiones sencillas de los niveles ligeros toman la sombra de la pieza fina que tienen encima
        from scipy.spatial import cKDTree
        k = {}
        for m in s.mallas:
            if m['ve'] == 'basto' and m['mat'] not in ('Glass', 'Lens'):
                p = m['parte']
                if p not in k:
                    q = [d for d in L if d['parte'] == p]
                    k[p] = (cKDTree(np.concatenate([d['P'] for d in q])), np.concatenate([d['AO'] for d in q])) if q else None
                if k[p]:
                    dd, j = k[p][0].query(m['P'], k=min(6, len(k[p][1])))
                    m['AO'] = np.reshape(k[p][1][j], (len(m['P']), -1)).mean(1)
        return s


_lib = None


def luz(V, T, P, N, rayos, dist, aparta=.0012):
    """Trazador de rayos cortos en C (oclusion.c), compilado la primera vez."""
    global _lib
    import ctypes, os, subprocess, tempfile, hashlib
    if _lib is None:
        src = os.path.join(ac.AQUI, 'oclusion.c')
        so = os.path.join(tempfile.gettempdir(), 'oclusion-' + hashlib.md5(open(src, 'rb').read()).hexdigest()[:10] + '.so')
        if not os.path.exists(so):
            subprocess.check_call(['gcc', '-O3', '-march=native', '-fopenmp', '-shared', '-fPIC', src, '-o', so + '.tmp', '-lm'])
            os.replace(so + '.tmp', so)
        _lib = ctypes.CDLL(so)
    f = lambda a, t: np.ascontiguousarray(a, t)
    V, T, P, N = f(V, np.float32), f(T, np.int32), f(P, np.float32), f(N, np.float32)
    out = np.zeros(len(P), np.float32)
    p = lambda a: a.ctypes.data_as(ctypes.c_void_p)
    _lib.oclusion(len(V), p(V), len(T), p(T), len(P), p(P), p(N), rayos, ctypes.c_float(dist), ctypes.c_float(aparta), p(out))
    return out.astype(float)
