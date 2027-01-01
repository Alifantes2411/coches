"""Prepara los coches para el juego. Lo que se repite de unos a otros (asientos, volante, motor, llantas, frenos, muelles, bisagras, tornillos…) se guarda una sola vez en
`comun.glb`; cada coche solo lleva lo suyo y una lista de «esta pieza común va aquí, con esta medida y este color».

No hay que marcar nada a mano: dos mallas son la misma si tienen los mismos triángulos y una se obtiene de la otra girándola, moviéndola o estirándola.

uso: python comun.py carpeta_con_pkl id [id…]   → modelos/coches/<id>.glb.gz, <id>.json y comun.glb.gz
     python comun.py carpeta_con_pkl --sueltos id [id…]   → solo esos coches, cada uno con todas sus piezas dentro: no toca comun.glb.gz ni obliga a exportar los demás (así van los seis de la 1.18.2)"""
import hashlib, json, os, subprocess, sys
import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
from malla import Mesh, unit
from montaje import GRUPOS, eje_caras
import acabados as ac
from exporta import a_gl, arbol, copias, ficha, NOMBRE, _mats

PROPIOS = ('cara', 'piel', 'dentro')          # la chapa y lo que la sigue es siempre de cada coche
MATS = ['Paint', 'Paint2', 'Glass', 'Lens', 'Emissive_Head', 'Emissive_Tail', 'Emissive_Turn', 'Emissive_Reverse', 'Tire', 'Rim', 'Detail']
LENTES = ['lisa', 'estrias', 'prismas', 'lineas']
SALIDA = os.environ.get('SALIDA') or os.path.join(ac.RAIZ, 'modelos/coches')


def nivel(m):
    """En qué niveles se ve una malla: 0, 1 o 2, del completo hasta ese; 3 y 4, solo en los ligeros (1, o 1 y 2); 5, solo en el escaparate."""
    e = np.sort(np.ptp(m['P'], 0))[2]
    n = 2 if m['g'] == 'optica' or e > .11 else 1 if e > .022 else 0
    return {'fino': 0, 'basto': 2 + max(1, n), 'escaparate': 5}.get(m.get('ve'), n)


def marca(m):
    """Lo que el juego tiene que poder distinguir dentro de una malla: 1 alerón de serie (se quita al montar otro), 2 cola de escape (tiembla y se cambia),
    3 tercera luz de freno (no luce con las de posición) y pinza de freno (se pinta)."""
    r, t = m['r'], m['tes']
    if r in ('aleron', 'labio_tras') and m['parte'] in ('Trunk_Lid', 'Chassis_Core', 'Bumper_Rear') and m['g'] not in ('cara', 'piel', 'dentro'):
        return 1
    if r == 'escape' and m['parte'] == 'Chassis_Core' and t != 'hierro':
        return 2
    if r == 'tercera_luz' and m['mat'] == 'Emissive_Tail' or m['parte'].startswith('Brake_Disc') and t in ('metal_claro', 'claro'):
        return 3
    return 0


class Comunes:
    def __init__(s):
        s.L, s.k = [], {}

    def ajusta(s, A, B, tol):
        """Transformación afín que lleva la pieza común A a la malla B, o None."""
        c, d = A['P'].mean(0), B['P'].mean(0)
        X, Y = A['P'] - c, B['P'] - d
        v = np.linalg.svd(X, compute_uv=False)
        if v[2] < v[0] * 4e-3:        # plana: se le pone la normal para que no quede suelta
            t = v[0] / np.sqrt(len(X))
            n, q = unit(A['N'].mean(0)), unit(B['N'].mean(0))
            if v[1] < v[0] * 4e-3 or abs(np.linalg.norm(A['N'].mean(0)) - 1) > .05:
                return None
            X, Y = np.concatenate([X, [n * t] * 4]), np.concatenate([Y, [q * t] * 4])
        M = np.linalg.lstsq(X, Y, rcond=None)[0].T
        if abs(X @ M.T - Y).max() > tol or abs(np.linalg.det(M)) < 1e-4:
            return None
        N = unit(A['N'] @ np.linalg.inv(M))
        if (N * B['N']).sum(1).mean() < .996:
            return None
        return np.concatenate([M, (d - M @ c)[:, None]], 1)

    def busca(s, m, nueva=True):
        """Pieza común que vale para esta malla: (número, matriz). Si no hay, la apunta como candidata."""
        if m['g'] in PROPIOS or m['mat'] == 'Glass':
            return None
        clave = hashlib.md5(m['T'].tobytes() + (np.round(m['UV'] * 2048).astype(np.int32).tobytes() if m['UV'] is not None else b'') + f"{m['g']}{m.get('ve')}".encode()).hexdigest()
        tol = 1.2e-3 if m['g'] == 'rueda' else 4e-4
        for i in s.k.get(clave, []):
            M = s.ajusta(s.L[i], m, tol)
            if M is not None:
                return i, M
        if not nueva:
            return None
        s.L.append({**{a: m[a] for a in ('P', 'N', 'T', 'UV', 'AO', 'g', 've')}, 'usos': 0, 'coches': set(), 'nivel': nivel(m)})
        s.k.setdefault(clave, []).append(len(s.L) - 1)
        return len(s.L) - 1, np.eye(3, 4)


def abre_ejes(m):
    """Separa los vértices por el eje por el que se proyecta el dibujo. Devuelve (origen de cada vértice, eje, triángulos)."""
    if m['UV'] is not None:
        return np.arange(len(m['P'])), np.full(len(m['P']), 3), m['T']
    if m['g'] == 'optica' and m['mat'] != 'Detail' and abs(m['N'][:, 2]).mean() < .8:      # las ópticas doblan la esquina: su dibujo se desenrolla (|y| ∓ x) en vez de saltar de un lado a otro donde la chapa mira a 45°
        return np.arange(len(m['P'])), np.full(len(m['P']), 4 if m['P'][:, 0].mean() > 0 else 5), m['T']
    e = eje_caras(Mesh(m['P'], m['N'], m['T']))
    u, inv = np.unique(m['T'] * 3 + e[:, None], return_inverse=True)
    return u // 3, u % 3, inv.reshape(-1, 3)


def simetria(P, T, clase):
    """Parte una malla central en lo que es igual a los dos lados y el resto: (caras de la izquierda que se reflejan, caras que quedan)."""
    from scipy.spatial import cKDTree
    C = P[T].mean(1)
    iz, de = np.nonzero(C[:, 1] > 1e-6)[0], np.nonzero(C[:, 1] < -1e-6)[0]
    todo = np.arange(len(T))
    if len(iz) < 40 or len(de) < 40:
        return todo[:0], todo
    dist, j = cKDTree(C[de]).query(C[iz] * [1, -1, 1])
    j = de[j]
    ok = (dist < 4e-5) & (clase[iz] == clase[j])
    # con el mismo centro no basta: en un suelo plano dos triángulos distintos pueden compartirlo, y al reflejarlos quedaban agujeros
    V, W = P[T[iz]] * [1, -1, 1], P[T[j]]
    ok &= np.linalg.norm(V[:, :, None] - W[:, None], axis=3).min(2).max(1) < 2e-4
    _, u = np.unique(np.where(ok, j, -1 - np.arange(len(j))), return_index=True)
    uno = np.zeros(len(j), bool)
    uno[u] = True
    ok &= uno
    if ok.sum() < 40:
        return todo[:0], todo
    fuera = np.zeros(len(T), bool)
    fuera[iz[ok]] = fuera[j[ok]] = True
    return iz[ok], todo[~fuera]


class Escribe:
    """Trozos crudos para empaqueta.mjs: por vértice P3 N3 UV2 D4 (oclusión 0..63, eje, color de la paleta, 0) y por triángulo a, b, c, grupo + 16 · nivel."""

    def __init__(s):
        s.B, s.o = [], 0

    def trozo(s, P, N, UV, D, T, G):
        q, inv = np.unique(T, return_inverse=True)
        A = np.concatenate([P[q], N[q], UV[q], D[q]], 1).astype(np.float32)
        t = np.concatenate([inv.reshape(-1, 3), G[:, None]], 1).astype(np.uint32)
        r = dict(v=len(A), t=len(t), o=s.o)
        s.B += [A.tobytes(), t.tobytes()]
        s.o += A.nbytes + t.nbytes
        return r


def malla_gl(m, pal, piv=np.zeros(3)):
    v, e, T = abre_ejes(m)
    P, N = m['P'][v], m['N'][v]
    D = np.stack([np.round(np.clip(m['AO'][v], 0, 1) * 63), e, np.full(len(v), pal), 0 * v], 1).astype(float)
    return a_gl(P - piv), a_gl(N), m['UV'][v] if m['UV'] is not None else np.zeros((len(v), 2)), D, T, np.full(len(T), GRUPOS.index(m['g']) + 16 * nivel(m)), P


GL = np.array([[0, 1, 0], [0, 0, 1], [1, 0, 0]], float)      # ejes de coche → glTF


def crudo(k, C, ruta):
    """JSON + binario de un coche. `C`: biblioteca ya elegida (cada pieza con su número en `n`)."""
    E, F, R = Escribe(), ficha(k), NOMBRE(k.id)
    cop = copias(k.piezas)
    pal, idx, inst = [], {}, []

    def color(m, tes):
        t = -1 if tes is None else ac.ORDEN.index(tes) if m['mat'] == 'Detail' else LENTES.index(tes)
        q = (MATS.index(m['mat']), t, *np.round(m['tinte'], 4).tolist(), *([marca(m)] if marca(m) else []))
        return idx.setdefault(q, len(idx)) if q in idx or not pal.append(q) else 0
    por, piezas = {}, [p for p in k.piezas]
    for m in k.mallas:
        if m['parte'] not in cop and m['ve'] != 'blender':
            por.setdefault(m['parte'], []).append(m)
    prop = {}
    pivs = {p: v for _, _, v, p, _ in arbol(k) if p}
    for p, L in por.items():
        J = {}
        for m in L:
            c = color(m, m['tes'])
            r = C.busca(m, False)
            if r and 'n' in C.L[r[0]]:
                i, M = r
                A = C.L[i]
                g = float(np.clip(m['AO'].mean() / max(.05, A['AO'].mean()), .4, 1.9))
                Mg = np.concatenate([GL @ M[:, :3] @ GL.T, (GL @ (M[:, 3] - pivs[p]))[:, None]], 1)
                inst.append([A['n'], piezas.index(p), c, nivel(m), round(g * 128), Mg.ravel().tolist()])
            else:
                J.setdefault((m['mat'], m['UV'] is not None), []).append(malla_gl(m, c, pivs[p]))
        for (mat, uv), Q in J.items():
            o = np.cumsum([0] + [len(q[0]) for q in Q])
            P, N, UV, D, Pc = (np.concatenate([q[a] for q in Q]) for a in (0, 1, 2, 3, 6))
            T, G = np.concatenate([q[4] + a for q, a in zip(Q, o)]), np.concatenate([q[5] for q in Q])
            central = abs(pivs[p][1]) < 1e-9 and p[-1] not in 'LR' and not uv
            a, b = simetria(Pc, T, D[T[:, 0], 2] * 1000 + G) if central else (np.zeros(0, int), np.arange(len(T)))
            tr = [dict(mitad=1, **E.trozo(P, N, UV, D, T[a], G[a]))] if len(a) else []
            tr += [E.trozo(P, N, UV, D, T[b], G[b])] if len(b) else []
            prop.setdefault(p, []).append(dict(mat=mat, uv=uv, trozos=tr))
    nodos = []
    for n, pa, v, p, ex in arbol(k):
        ex = dict(ex or {})
        if p in cop:
            ex.update(copia=f'{R}_{cop[p][0]}', **{('vuelta' if cop[p][1] == 'vuelta' else 'refleja'): bool(cop[p][1])})
        if p == 'Tire_FL':
            ex['neumatico'] = [k.s.R, k.rimr, k.s.tw, k.banda]
        nodos.append(dict(nombre=n, padre=pa, pos=a_gl(v).tolist(), extras=ex or None, prims=prop.get(p) if p and p not in cop else None))
    json.dump(dict(raiz=R, ficha=F, materiales=_mats(k), nodos=nodos, paleta=pal, piezas=piezas, mats=MATS, inst=inst, escala=[ac.TESELAS[t][1] for t in ac.ORDEN]), open(ruta + '.json', 'w'))
    open(ruta + '.bin', 'wb').write(b''.join(E.B))
    return F


def crudo_comun(C, ruta):
    E, L = Escribe(), []
    for A in sorted((a for a in C.L if 'n' in a), key=lambda a: a['n']):
        v = malla_gl(dict(A, mat='Detail'), 0)
        L.append(dict(uv=A['UV'] is not None, g=GRUPOS.index(A['g']), usos=A['usos'], trozos=[E.trozo(*v[:6])]))
    json.dump(dict(comun=1, piezas=L), open(ruta + '.json', 'w'))
    open(ruta + '.bin', 'wb').write(b''.join(E.B))


def node(ruta):
    o = subprocess.run(['node', os.path.join(AQUI, 'empaqueta.mjs'), ruta, SALIDA], capture_output=True, text=True)
    if o.returncode:
        raise RuntimeError(o.stderr[-900:])
    for e in ('.json', '.bin'):
        os.remove(ruta + e)
    return json.loads(o.stdout.strip().split('\n')[-1])


def sueltos(tmp, ids):
    from lote import carga, apunta
    for i in ids:
        crudo(carga(os.path.join(tmp, i + '.pkl')), Comunes(), os.path.join(tmp, i))
        r = node(os.path.join(tmp, i))
        if 'SALIDA' not in os.environ:
            apunta(i, paso='exportar', **{a: r[a] for a in ('lod0', 'lod1', 'lod2', 'bytes')})
        print(i, json.dumps(r), flush=True)


def main(tmp, ids):
    from lote import carga, apunta
    C, trae = Comunes(), lambda i: carga(os.path.join(tmp, i + '.pkl'))
    for i in ids:                     # dos vueltas, con un solo coche en memoria: primero lo que se repite y luego cada archivo
        k = trae(i)
        cop = copias(k.piezas)
        for m in k.mallas:
            if m['parte'] in cop or m['ve'] == 'blender':
                continue
            r = C.busca(m)
            if r:
                A = C.L[r[0]]
                A['usos'] += 1
                A['coches'].add(i)
    n = 0
    for A in C.L:
        if A['usos'] > 1 and (A['usos'] - 1) * (len(A['P']) * 6) > A['usos'] * 40:
            A['n'] = n
            n += 1
    os.makedirs(SALIDA, exist_ok=True)
    crudo_comun(C, os.path.join(tmp, 'comun'))
    r = node(os.path.join(tmp, 'comun'))
    print('comun', n, 'piezas de', len(C.L), json.dumps(r), flush=True)
    from multiprocessing import get_context
    with get_context('fork').Pool(min(4, os.cpu_count() or 1), lleva, (C, tmp)) as P:      # la biblioteca ya está decidida: cada coche se escribe por su lado
        for i, r in P.imap_unordered(saca, ids):
            if 'SALIDA' not in os.environ:
                apunta(i, paso='exportar', **{a: r[a] for a in ('lod0', 'lod1', 'lod2', 'bytes')})
            print(i, json.dumps(r), flush=True)


def lleva(C, tmp):
    global _C, _TMP
    _C, _TMP = C, tmp


def saca(i):
    from lote import carga
    r = os.path.join(_TMP, i)
    crudo(carga(r + '.pkl'), _C, r)
    return i, node(r)


if __name__ == '__main__':
    if '--sueltos' in sys.argv:
        sueltos(sys.argv[1], [a for a in sys.argv[2:] if a != '--sueltos'])
    else:
        main(sys.argv[1], sys.argv[2:])
