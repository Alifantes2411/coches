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


def limpia(d, kn=30, ku=4096):
    """Suelda vértices iguales y quita caras degeneradas."""
    P, N, UV, C = d['P'], unit(d['N']), d['UV'], d['C']
    k = np.concatenate([np.round(P / 1e-5), np.round(N * kn), np.round(UV * ku), np.round(C * 64)], 1).astype(np.int64)
    _, f, inv = np.unique(k, axis=0, return_index=True, return_inverse=True)
    T = inv.ravel()[d['T']]
    A, B, D = P[f][T[:, 0]], P[f][T[:, 1]], P[f][T[:, 2]]
    ok = (T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2]) & (np.linalg.norm(np.cross(B - A, D - A), axis=1) > 2e-10)
    T = T[ok]
    # nada de la misma cara dos veces
    s = np.sort(T, 1)
    _, i = np.unique(s, axis=0, return_index=True)
    T = T[np.sort(i)]
    u, inv = np.unique(T, return_inverse=True)
    return dict(P=P[f][u], N=N[f][u], T=inv.reshape(-1, 3), UV=UV[f][u], C=C[f][u])


def reduce(M, ratio, borde=True, suave=0):
    """Menos triángulos conservando el aspecto: la normal de cada vértice nuevo se toma del original más parecido."""
    from chapa import aligera
    from scipy.spatial import cKDTree
    if ratio >= .98 or len(M.T) < 16:
        return M
    R = aligera(M, ratio, borde, minimo=0)
    if not len(R.T):
        return M
    if suave:
        R = R.renormal(suave)
    k = min(8, len(M.P))
    d, i = cKDTree(M.P).query(R.P, k=k)
    c = np.einsum('ijk,ik->ij', M.N[i], R.N) - d / (d[:, :1] + .02) * .15
    j = c.argmax(1)
    n = M.N[i[np.arange(len(R.P)), j]]
    ok = (n * R.N).sum(1) > .6
    R.N[ok] = n[ok]
    return R


# cuánto queda de cada grupo en los niveles 1 (rivales cercanos) y 2 (lejanos). Tamaño: lo menor que eso se quita.
REBAJA = dict(interior=.62, motor=.72, frontal=.72, herraje=.6)        # nivel 0: lo que se ve menos lleva menos triángulos
NIVEL = {1: dict(piel=.42, dentro=.10, optica=.40, detalle=.38, rueda=1, interior=.13, motor=.10, frontal=.10, herraje=.25, minimo=.022), 2: dict(piel=.085, dentro=0, optica=.10, detalle=.12, rueda=1, interior=.022, motor=0, frontal=0, herraje=0, minimo=.075)}


class Montaje:
    def monta(s, nivel=0):
        """Reparte las mallas por pieza y material. nivel 0: todo; 1 y 2: versiones ligeras."""
        acab = {**ac.ACABADOS, **s.acabados}
        out = {}
        q = NIVEL.get(nivel)
        partes = s.parts
        if q:
            s.nivel = nivel
            guarda, s.parts, s._grupo = s.parts, {}, 'rueda'
            s.ruedas()
            ruedas, s.parts, s.nivel = s.parts, guarda, 0
            partes = {**{p: L for p, L in guarda.items() if not p.startswith(('Tire', 'Rim', 'Brake'))}, **ruedas}
        for parte, L in partes.items():
            if q:      # une por acabado antes de reducir: menos trozos y mejor reparto
                J = {}
                for m, mat, col, uv, g in L:
                    e = np.ptp(m.P, 0) if len(m.P) else np.zeros(3)
                    fijo = uv is not None or (col is not None and np.ndim(col) > 1)
                    if q[g] == 0 or (np.sort(e)[2] < q['minimo'] and g != 'optica') or (nivel == 2 and (fijo and mat == 'Glass')):
                        if not (nivel == 2 and mat == 'Glass'):
                            continue
                    if fijo and mat != 'Glass':
                        J.setdefault(len(J), (m, mat, col, uv, g))
                    else:
                        k = (mat, None if col is None else tuple(np.ravel(col)), g)
                        J.setdefault(k, []).append(m)
                L = []
                for k, v in J.items():
                    if isinstance(v, tuple):
                        L.append(v)
                    else:
                        L.append((reduce(join(v).weld(), q[k[2]] * (.6 if k[0] == 'Glass' else 1), nivel == 1 and k[2] == 'piel', 62), k[0], k[1], None, k[2]))
            for m, mat, col, uv, g in L:
                if not len(m.T):
                    continue
                if not q and g in REBAJA and uv is None and (col is None or np.ndim(col) < 2) and len(m.T) > 160:
                    m = reduce(m, REBAJA[g], False)
                if mat in ESPECIALES:
                    name = mat
                    if uv is None:
                        m, w, _ = caja_uv(m)
                        if mat == 'Glass':
                            uv = ac.en_cristal(w[:, 0] / .024, np.full(len(w), .97), s.c.get('lunas_oscuras') and parte in ('Glass_RL', 'Glass_RR', 'Glass_Rear', 'Glass_Quarter'))
                        elif mat == 'Lens' or mat.startswith('Emissive'):
                            uv = ac.en_lente({'Emissive_Tail': 'prismas', 'Emissive_Turn': 'prismas'}.get(mat, s.estria if mat == 'Lens' else 'lisa'), w)
                        else:
                            uv = w / PASO_PINTURA
                    c = np.ones((len(m.P), 4))
                    if col is not None:
                        col = np.atleast_2d(np.asarray(col, float))
                        c[:, :col.shape[1]] = col
                else:
                    name = 'Detail'
                    c = np.ones((len(m.P), 4))
                    if mat != 'Detail':
                        tes, tin = acab[mat]
                        esc = ac.TESELAS[tes][1]
                        if uv is None:
                            if tes in CON_DIBUJO and not q:
                                ext = np.sort(np.ptp(m.P, 0))
                                if ext[1] > esc * .55 or ext[2] > esc * 1.2:
                                    m = cuadricula(m, esc)
                            m, w, _ = caja_uv(m)
                            uv = ac.doblar(tes, w)
                        c = np.ones((len(m.P), 4))
                        if tin:       # la tesela neutra es clara: el tinte la lleva al color pedido
                            c[:, :3] = np.clip(np.array(ac.lin(tin)) / np.array(ac.lin(ac.TESELAS[tes][0][1])), 0, 1)
                    if col is not None:
                        c[:, :3] *= np.asarray(col, float)[..., :3]
                dest = 'Engine' if not q and g == 'motor' and parte == 'Chassis_Core' else parte      # el motor y las suspensiones van aparte: se mueven enteros en un choque
                out.setdefault(dest, {}).setdefault(name, []).append((m.P, m.N, m.T, np.asarray(uv, float), c))
        r = {p: {k: limpia(junta(L), *((30, 4096), (9, 1024), (5, 256))[nivel]) for k, L in d.items()} for p, d in out.items()}
        r = {p: {k: d for k, d in q_.items() if len(d['T'])} for p, q_ in r.items()}
        r = {p: q_ for p, q_ in r.items() if q_}
        if nivel == 0:
            s.herr = {p: np.concatenate(q_) for p, q_ in ((p, [m.P for m, *_, g in L if g == 'herraje']) for p, L in s.parts.items()) if q_}
            s.piezas = r
        else:
            s.niveles[nivel] = r
        return s

    def tris(s, parte=None):
        return sum(len(d['T']) for p, q in s.piezas.items() for d in q.values() if parte is None or p == parte)

    def oclusion(s, rayos=28, distancia=.30, suelo=.30):
        """Oclusión ambiental por vértice sobre el coche montado; se multiplica en el color de vértice y así juntas, huecos y bajos tienen fondo."""
        L = [(p, k, d) for p, q in s.piezas.items() for k, d in q.items()]
        op = [(p, k, d) for p, k, d in L if k not in ('Glass', 'Lens')]       # lo transparente no tapa
        o = np.cumsum([0] + [len(d['P']) for _, _, d in op])
        P, N = np.concatenate([d['P'] for _, _, d in op]), np.concatenate([d['N'] for _, _, d in op])
        T = np.concatenate([d['T'] + a for (_, _, d), a in zip(op, o)])
        g = len(P)
        piso = np.array([[-4, -2, 0], [4, -2, 0], [4, 2, 0], [-4, 2, 0]], float)
        A = luz(np.concatenate([P, piso]), np.concatenate([T, [[g, g + 1, g + 2], [g, g + 2, g + 3]]]), P, N, rayos, distancia)
        # quita el grano: media con los vecinos que miran hacia el mismo lado
        E = np.unique(np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1), axis=0)
        w = np.clip((N[E[:, 0]] * N[E[:, 1]]).sum(1), 0, 1) ** 4 / (.004 + np.linalg.norm(P[E[:, 0]] - P[E[:, 1]], axis=1))
        for _ in range(2):
            sa, sw = A * 60, np.full(g, 60.)
            for a, b in ((0, 1), (1, 0)):
                sa = sa + np.bincount(E[:, a], w * A[E[:, b]], g)
                sw = sw + np.bincount(E[:, a], w, g)
            A = sa / sw
        tono = lambda A: suelo + (1 - suelo) * np.clip(A, 0, 1) ** 1.15
        s._tapa = (np.concatenate([P, piso]), np.concatenate([T, [[g, g + 1, g + 2], [g, g + 2, g + 3]]]))
        A = tono(A)
        for q in s.niveles.values():       # los niveles ligeros miden la luz contra el coche completo
            for p, z in q.items():
                for k, d in z.items():
                    if k not in ('Glass', 'Lens') and not k.startswith('Emissive'):
                        f = tono(luz(*s._tapa, d['P'], d['N'], rayos, distancia, .004))
                        d['C'][:, :3] *= (.28 + .72 * f if p in ('Interior', 'Steering_Wheel') else .25 + .75 * f if k == 'Rim' else f)[:, None]
        for (p, k, d), a in zip(op, o):
            d['AO'] = A[a:a + len(d['P'])]
            if p in ('Interior', 'Steering_Wheel'):      # dentro no llega casi luz: se aclara para que se lea
                d['AO'] = .28 + .72 * d['AO']
            f = d['AO'][:, None]
            if not k.startswith('Emissive'):
                d['C'][:, :3] *= f if k != 'Rim' else .25 + .75 * f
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
