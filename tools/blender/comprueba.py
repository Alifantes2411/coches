"""Comprobaciones de un coche ya construido: despiece completo, medidas de la ficha, mallas sanas y piezas que se abren sin atravesar nada."""
import numpy as np
from scipy.spatial import cKDTree
import bpy  # trae mathutils
from mathutils.bvhtree import BVHTree

OBLIGA = ['Chassis_Core', 'Interior', 'Hood', 'Trunk_Lid', 'Bumper_Front', 'Bumper_Rear', 'Grille_Insert', 'Fender_FL', 'Fender_FR', 'Fender_RL', 'Fender_RR', 'Door_FL', 'Door_FR', 'Glass_Windshield', 'Glass_FL', 'Glass_FR', 'Glass_Rear', 'SideMirror_L', 'SideMirror_R', 'Headlight_L', 'Headlight_R', 'Taillight_L', 'Taillight_R'] + [f'{a}_{w}' for a in ('Tire', 'Rim', 'Brake_Disc') for w in ('FL', 'FR', 'RL', 'RR')]


def junta(k, partes, giros={}):
    P, T, o = [], [], 0
    for p in partes:
        g = k.abre(p, giros)
        for d in k.piezas.get(p, {}).values():
            q = d['P']
            if g:
                c, R = g
                q = (q - c) @ np.asarray(R).T + c
            P.append(q), T.append(d['T'] + o)
            o += len(q)
    return np.concatenate(P), np.concatenate(T)


def choca(A, B):
    a, b = (BVHTree.FromPolygons(P.tolist(), T.tolist(), epsilon=0) for P, T in (A, B))
    r = a.overlap(b)
    if not r:
        return np.zeros((0, 3))
    i = np.unique(np.array(r)[:, 0])
    return A[0][A[1][i]].mean(1)


def lejos(k, parte, giros, q):
    H = getattr(k, 'herr', {}).get(parte)
    if H is None or not len(q):
        return np.ones(len(q), bool)
    g = k.abre(parte, giros)
    if g:
        H = (H - g[0]) @ np.asarray(g[1]).T + g[0]
    return cKDTree(H).query(q)[0] > .022


def aperturas(k, pasos=(.12, .3, .6, 1)):
    """Zonas donde cada pieza móvil corta a otra al abrirse: {pieza: [(apertura, contra, triángulos, centro)…]}."""
    S = k.piezas
    todo = lambda *n: [p for p in n if p in S]
    grupos = {'Door_FL': (todo('Door_FL', 'Glass_FL', 'SideMirror_L'), ['Chassis_Core', 'Fender_FL', 'Door_RL', 'Hood', 'Interior', 'Tire_FL']),
              'Door_RL': (todo('Door_RL', 'Glass_RL'), ['Chassis_Core', 'Fender_RL', 'Door_FL', 'Glass_Quarter', 'Interior', 'Tire_RL']),
              'Hood': (['Hood'], ['Chassis_Core', 'Fender_FL', 'Headlight_L', 'Bumper_Front', 'Grille_Insert', 'Glass_Windshield']),
              'Trunk_Lid': (todo('Trunk_Lid', *(['Glass_Rear'] if k.dueño('Glass_Rear') == 'Trunk_Lid' else [])), ['Chassis_Core', 'Fender_RL', 'Taillight_L', 'Bumper_Rear', 'Interior'] + ([] if k.dueño('Glass_Rear') == 'Trunk_Lid' else ['Glass_Rear']))}
    out = {}
    for m, (mov, contra) in grupos.items():
        if m not in S:
            continue
        for a in pasos:
            A = junta(k, mov, {m: a})
            for c in todo(*contra):
                for otra in ((0, 1) if c.startswith('Door') and m == 'Door_FL' else (0,)):
                    if otra and a < 1:
                        continue
                    q = choca(A, junta(k, [c], {c: 1.} if otra else {}))
                    q = q[lejos(k, m, {m: a}, q) & lejos(k, c, {c: 1.} if otra else {}, q)]      # bisagras y cerraduras encajan unas en otras a propósito
                    if len(q):
                        out.setdefault(m, []).append((a, c + ('*' if otra else ''), len(q), q.mean(0).round(2).tolist(), np.ptp(q, 0).round(2).tolist()))
    return out


def mallas(k):
    """Triángulos degenerados, normales al revés y valores no finitos."""
    out = {}
    for p, z in k.piezas.items():
        for m, d in z.items():
            P, N, T = d['P'], d['N'], d['T']
            f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
            a = np.linalg.norm(f, axis=1)
            rev = ((f * N[T].sum(1)).sum(1) < 0) & (a > 1e-9)
            bad = dict(nulos=int((a < 1e-12).sum()), reves=int(rev.sum()), raros=int((~np.isfinite(P)).sum() + (~np.isfinite(N)).sum()), area=round(float(a[rev].sum() / max(a.sum(), 1e-12)), 4))
            if bad['raros'] or bad['nulos'] > .002 * len(T) + 2 or bad['reves'] > 2 and bad['area'] > .004:
                out[f'{p}/{m}'] = {**bad, 'de': len(T)}
    return out


def medidas(k):
    h = k.s
    P = np.concatenate([d['P'] for p in ('Bumper_Front', 'Bumper_Rear', 'Fender_FL', 'Fender_RL', 'Door_FL') for m, d in k.piezas[p].items() if m in ('Paint', 'Paint2')] or [d['P'] for d in k.piezas['Bumper_Front'].values()])
    t = np.concatenate([d['P'] for d in k.piezas['Tire_FL'].values()])
    r = dict(morro=(P[:, 0].max(), h.F), radio=(np.ptp(t[:, 2]) / 2, h.R), eje=((t[:, 0].max() + t[:, 0].min()) / 2, h.axle), suelo=(t[:, 2].min(), 0))
    return {a: [round(float(x), 3) for x in b] for a, b in r.items() if abs(b[0] - b[1]) > .03}


def fuera(k):
    """Piezas que se salen de lo razonable: cerradas, de la caja del coche; abiertas, de la que barre la propia pieza (un vértice suelto se nota aquí)."""
    h, out = k.s, {}
    alto = float(max(h.crest(0) + .75, max(d['P'][:, 2].max() for d in k.piezas['Chassis_Core'].values())))
    for p, z in k.piezas.items():
        P = np.concatenate([d['P'] for d in z.values()])
        a, b = P.min(0), P.max(0)
        x = dict(morro=b[0] - h.F - .14, zaga=h.B - .34 - a[0], lado=max(b[1], -a[1]) - h.W - .25, alto=b[2] - alto - .62, suelo=-.03 - a[2])
        x = {q: round(float(v), 2) for q, v in x.items() if v > 0}
        # vértices sueltos: triángulos larguísimos en una pieza pequeña
        g = k.abre(p, {p: 1.}) if p.startswith(('Door', 'Hood', 'Trunk')) else None
        if g:
            q = (P - g[0]) @ np.asarray(g[1]).T + g[0]
            v = abs(q[:, 1]).max() - h.W - (1.45 if p.startswith('Door') else .10)
            if v > 0:
                x['abierta'] = round(float(v), 2)
        if p.startswith(('Door', 'Glass_F', 'Glass_R')) and p != 'Glass_Rear':
            c = k.c['puertas']
            lim = c['xb'] + min(0, c.get('dB', 0)) if p[-2] == 'F' else c.get('xe')
            if lim is not None and (P[:, 0] < lim - .06).any():
                x['punta'] = round(float(lim - P[:, 0].min()), 2)
        if x:
            out[p] = x
    return out


def faros_tapados(k):
    """Parte de cada faro en la que, al mirar de frente por la lente, se ve antes una pieza de dentro del coche que el propio faro."""
    L = [(m['P'], m['T']) for m in k.mallas if m['parte'] == 'Headlight_L' and m['mat'] == 'Lens' and m['ve'] != 'basto']
    M = [m for m in k.mallas if m['parte'] in ('Headlight_L', 'Chassis_Core', 'Engine', 'Grille_Insert') and m['mat'] != 'Lens' and m['ve'] != 'basto' and m['g'] != 'cara'] + [m for m in k.mallas if m['parte'] in ('Fender_FL', 'Bumper_Front', 'Hood') and m['tes'] == 'hueco']
    if not L:
        return 0.
    o = np.cumsum([0] + [len(m['P']) for m in M])
    t = BVHTree.FromPolygons(np.concatenate([m['P'] for m in M]).tolist(), np.concatenate([m['T'] + a for m, a in zip(M, o)]).tolist(), epsilon=0)
    de = np.concatenate([np.full(len(m['T']), m['parte'] == 'Headlight_L' or m['tes'] == 'hueco') for m in M])       # el fondo negro de la cuenca es del faro, no lo tapa
    F = np.concatenate([p[q] for p, q in L])
    w = np.linalg.norm(np.cross(F[:, 1] - F[:, 0], F[:, 2] - F[:, 0]), axis=1)
    az = np.random.default_rng(7)
    u, v = az.random((2, 700))
    u, v = np.where(u + v > 1, 1 - u, u), np.where(u + v > 1, 1 - v, v)
    F = F[az.choice(len(F), 700, p=w / w.sum())]            # por superficie: si se cuenta por triángulos, manda el borde, que es donde hay más
    C, mal, n = F[:, 0] + (F[:, 1] - F[:, 0]) * u[:, None] + (F[:, 2] - F[:, 0]) * v[:, None], 0, 0
    for d in ((-1, 0, -.08), (-.92, .30, -.12), (-.92, -.30, -.12)):
        d = np.array(d) / np.linalg.norm(d)
        for c in C:
            h = t.ray_cast((c + d * .001).tolist(), d.tolist(), .30)
            if h[0] is not None:
                n += 1
                mal += not de[h[2]]
    return mal / max(n, 1)


VISTO = dict(aleron=.030, labio_tras=.012)


def asoma(k, r):
    """Cuánto sobresale de la chapa y el cristal lo que se ha puesto como `r`."""
    P = [m['P'] for m in k.mallas if m.get('r') == r]
    B = [(m['P'], m['T']) for m in k.mallas if m['g'] == 'cara' and m.get('r') != r and m['mat'] in ('Paint', 'Paint2') or m['mat'] == 'Glass']
    if not P or not B:
        return 0.
    o = np.cumsum([0] + [len(p) for p, _ in B])
    t = BVHTree.FromPolygons(np.concatenate([p for p, _ in B]).tolist(), np.concatenate([q + a for (_, q), a in zip(B, o)]).tolist(), epsilon=0)
    P = np.concatenate(P)
    P = P[abs(P[:, 1]) < .30]
    return max((d for *_, d in (t.find_nearest(p) for p in P[::max(1, len(P) // 400)]) if d is not None), default=0.)


def hundido(k, r):
    """Parte de la cara de arriba de un alerón pegado a la tapa que queda por debajo de la chapa."""
    L = [m for m in k.mallas if m['r'] == r and m['ve'] != 'basto' and m['parte'] == 'Trunk_Lid']
    B = [(m['P'], m['T']) for m in k.mallas if m['g'] == 'cara' and m['parte'] in ('Trunk_Lid', 'Fender_RL', 'Fender_RR')]
    if not L or not B:
        return 0.
    o = np.cumsum([0] + [len(p) for p, _ in B])
    t = BVHTree.FromPolygons(np.concatenate([p for p, _ in B]).tolist(), np.concatenate([q + a for (_, q), a in zip(B, o)]).tolist(), epsilon=0)
    F = np.concatenate([m['P'][m['T']] for m in L])
    n = np.cross(F[:, 1] - F[:, 0], F[:, 2] - F[:, 0]) / 2
    F, w = F[n[:, 2] > .4 * np.linalg.norm(n, axis=1)], n[n[:, 2] > .4 * np.linalg.norm(n, axis=1), 2]
    o = np.cumsum([0] + [len(m['P']) for m in L])
    u = BVHTree.FromPolygons(np.concatenate([m['P'] for m in L]).tolist(), np.concatenate([m['T'] + a for m, a in zip(L, o)]).tolist(), epsilon=0)
    v = np.array([u.ray_cast((c + [0, 0, .0004]).tolist(), (0, 0, 1), .15)[0] is None for c in F.mean(1)], bool)       # solo su cara de arriba: lo de dentro no se ve
    F, w = F[v], w[v]
    mal = np.array([t.ray_cast((c + [0, 0, .0004]).tolist(), (0, 0, 1), .08)[0] is not None for c in F.mean(1)], bool)
    return float(w[mal].sum() / max(w.sum(), 1e-9)) if len(F) else 0.


def rotulos(k):
    """Letreros de la zaga pegados a otra cosa: (rótulo, contra qué, milímetros)."""
    out = []
    M = [m for m in k.mallas if m['parte'] == 'Trunk_Lid' and m['ve'] != 'basto']
    cara = [m for m in M if m['g'] == 'cara']
    borde = [np.zeros((0, 3))]
    for m in cara:
        _, i = np.unique(np.round(m['P'] / 1e-5).astype(np.int64), axis=0, return_inverse=True)
        borde.append(m['P'][_borde(i.ravel()[m['T']], m['T'])])
    otros = {'el cristal': [m['P'] for m in k.mallas if m['parte'] == 'Glass_Rear'], 'el piloto': [m['P'] for m in k.mallas if m['parte'].startswith('Taillight') and m['mat'] == 'Lens'],
             'la matrícula': [m['P'] for m in M if m['r'] == 'matricula_tras'], 'el emblema': [m['P'] for m in M if m['r'] == 'emblema_tras'], 'el canto': borde if len(cara) == 1 else []}
    for r in ('rotulo', 'marca_tras'):
        L = [m['P'] for m in M if m['r'] == r]
        for a, Q in otros.items():
            if L and Q and sum(map(len, Q)):
                d = cKDTree(np.concatenate(Q)).query(np.concatenate(L))[0].min() * 1000
                if d < 7 and not (r == 'marca_tras' and a == 'el piloto'):
                    out.append((r, a, round(float(d), 1)))
    return out


def _borde(U, T):
    e = np.concatenate([U[:, [0, 1]], U[:, [1, 2]], U[:, [2, 0]]])
    v = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]])
    s = np.sort(e, 1)
    _, i, n = np.unique(s, axis=0, return_index=True, return_counts=True)
    return np.unique(v[i[n == 1]])


def tapados(k):
    """Matrículas, emblemas y letreros con algo delante: {cuál: parte tapada}."""
    out = {}
    B = [m for m in k.mallas if m['ve'] != 'basto' and not m['parte'].startswith(('Interior', 'Tire', 'Rim', 'Brake', 'Engine'))]
    P, o = np.concatenate([m['P'] for m in B]), np.cumsum([0] + [len(m['P']) for m in B])
    T, de = np.concatenate([m['T'] + a for m, a in zip(B, o)]), np.concatenate([np.full(len(m['T']), str(m['r'])) for m in B])
    a0, a1 = P[T].min(1), P[T].max(1)
    for r in ('matricula_del', 'matricula_tras', 'emblema_del', 'emblema_tras', 'rotulo', 'marca_tras'):
        C = [m for m in B if m['r'] == r and (not r.startswith('matricula') or m['tes'] is None and m['mat'] == 'Detail')]
        if not C:
            continue
        F, N = np.concatenate([m['P'][m['T']] for m in C]), np.concatenate([m['N'][m['T']] for m in C]).mean(1)
        sale = np.sign(F.mean((0, 1))[0])
        w = np.linalg.norm(np.cross(F[:, 1] - F[:, 0], F[:, 2] - F[:, 0]), axis=1) * (N[:, 0] * sale > .35)          # la cara que se ve
        if not w.sum():
            continue
        c = F.reshape(-1, 3)
        v = (de != r) & ((a1 > c.min(0) - .2) & (a0 < c.max(0) + .2)).all(1)
        t, z = BVHTree.FromPolygons(P.tolist(), T[v].tolist(), epsilon=0), np.random.default_rng(3)
        i, u = z.choice(len(F), 260, p=w / w.sum()), z.random((260, 2))
        u = np.where(u.sum(1, keepdims=True) > 1, 1 - u, u)
        q = F[i, 0] + (F[i, 1] - F[i, 0]) * u[:, :1] + (F[i, 2] - F[i, 0]) * u[:, 1:]
        mal = np.mean([t.ray_cast((p + n * .0006).tolist(), n.tolist(), .06)[0] is not None for p, n in zip(q, N[i] / np.linalg.norm(N[i], axis=1, keepdims=True))])
        if mal > (.15 if r in ('rotulo', 'marca_tras') else .05):       # el grueso de las letras ya se tapa a sí mismo un poco
            out[r] = round(float(mal), 2)
    return out


def forro(k):
    """Forro interior que asoma por fuera de su chapa: {pieza: cm² tapados}."""
    out, z = {}, np.random.default_rng(5)
    for p in sorted({m['parte'] for m in k.mallas if m['g'] == 'dentro'}):
        D = [m for m in k.mallas if m['parte'] == p and m['g'] == 'dentro' and m['ve'] != 'basto']
        C = [m for m in k.mallas if m['parte'] == p and m['g'] == 'cara' and m['ve'] != 'basto']
        if not D or not C:
            continue
        F, N = np.concatenate([m['P'][m['T']] for m in C]), np.concatenate([m['N'][m['T']] for m in C]).mean(1)
        w = np.linalg.norm(np.cross(F[:, 1] - F[:, 0], F[:, 2] - F[:, 0]), axis=1) / 2
        n = int(min(12000, w.sum() / 2e-4))
        i, u = z.choice(len(F), n, p=w / w.sum()), z.random((n, 2))
        u = np.where(u.sum(1, keepdims=True) > 1, 1 - u, u)
        q = F[i, 0] + (F[i, 1] - F[i, 0]) * u[:, :1] + (F[i, 2] - F[i, 0]) * u[:, 1:]
        P, o = np.concatenate([m['P'] for m in D]), np.cumsum([0] + [len(m['P']) for m in D])
        t = BVHTree.FromPolygons(P.tolist(), np.concatenate([m['T'] + a for m, a in zip(D, o)]).tolist(), epsilon=0)
        v = N[i] / np.linalg.norm(N[i], axis=1, keepdims=True)
        mal = np.mean([t.ray_cast((a + b * .0003).tolist(), b.tolist(), .05)[0] is not None for a, b in zip(q, v)]) * w.sum() * 1e4
        if mal > 3:
            out[p] = round(float(mal))
    return out


def reves(k, paso=.010, detalle=False):
    """Mira el coche desde fuera, en doce direcciones: donde lo primero que se ve es el revés de una cara, sin otra que tape a menos de 6 cm, hay un agujero o una cara vuelta. {pieza: cm²}."""
    B = [m for m in k.mallas if m['ve'] != 'basto']
    P, o = np.concatenate([m['P'] for m in B]), np.cumsum([0] + [len(m['P']) for m in B])
    T = np.concatenate([m['T'] + a for m, a in zip(B, o)])
    N = np.concatenate([m['N'][m['T']].mean(1) for m in B])
    de = np.concatenate([np.full(len(m['T']), j) for j, m in enumerate(B)])
    t = BVHTree.FromPolygons(P.tolist(), T.tolist(), epsilon=0)
    c, out, puntos = (P.min(0) + P.max(0)) / 2, {}, []
    for az in range(0, 360, 45):
        for el in ((12, 40) if az % 90 else (12,)):
            a, e = np.radians(az), np.radians(el)
            d = -np.array([np.cos(a) * np.cos(e), np.sin(a) * np.cos(e), np.sin(e)])
            u = np.array([-np.sin(a), np.cos(a), 0])
            w = np.cross(d, u)
            q = P - c
            U, W = (np.arange((q @ v).min(), (q @ v).max(), paso) + paso / 2 for v in (u, w))
            for x in U:
                for y in W:
                    p, n, i, _ = t.ray_cast((c + u * x + w * y - d * 5).tolist(), d.tolist(), 10)
                    if i is not None and np.dot(n, d) > .15 and N[i] @ d > .15:
                        m = B[de[i]]
                        if m['mat'] in ('Glass', 'Lens') or m['parte'].startswith(('Rim', 'Tire', 'Brake')):
                            continue
                        q, hondo = p, 0.
                        for _ in range(6):          # el dibujo se salta los reveses: lo que cuenta es si detrás no hay nada cerca que tape
                            q, n, i, l = t.ray_cast((np.array(q) + d * 1e-4).tolist(), d.tolist(), 5)
                            hondo += l if i is not None else 9
                            if i is None or N[i] @ d < 0:
                                break
                        if hondo < .06:
                            continue
                        z = (m['parte'], m['tes'] or m['mat'])
                        out[z] = out.get(z, 0) + paso * paso * 1e4
                        puntos.append((*np.round(p, 2), *z, m['g'], m['r']))
    out = {' '.join(z): round(v) for z, v in out.items() if v >= 4}
    return (out, puntos) if detalle else out


def rasgos(k):
    """Lo que tiene el coche actual y le falta al nuevo: {rasgo: (hay, debía haber)}. Los alerones cuentan si se ven, no por estar puestos."""
    out = {r: (k.tiene.get(r, 0), n) for r, n in getattr(k, 'rasgos', {}).items() if k.tiene.get(r, 0) < n}
    v = faros_tapados(k)
    if v > .008:
        out['faro_limpio'] = (f'tapado {v * 100:.0f} %', '')
    v = hundido(k, 'labio_tras')
    if v > .12:
        out['labio_hundido'] = (f'{v * 100:.0f} % bajo la chapa', '')
    v = tapados(k)
    if v:
        out['tapado'] = (v, '')
    v = {a: b for a, b in reves(k).items() if b >= 150}       # por debajo son rendijas del pase de rueda y de los pilotos
    if v:
        out['reves'] = (v, '')
    v = forro(k)
    if v:
        out['forro_asoma'] = (v, '')
    v = rotulos(k)
    if v:
        out['rotulo_pegado'] = (v, '')
    for r, m in VISTO.items():
        if r in getattr(k, 'rasgos', {}) and r not in out:
            v = asoma(k, r)
            if v < m:
                out[r] = (f'asoma {v * 1000:.0f} mm', f'{m * 1000:.0f} mm')
    return out


def todo(k):
    puertas = ['Door_RL', 'Door_RR', 'Glass_RL', 'Glass_RR'] if (k.lab == 'puertaR').any() else []
    import cajas
    return dict(cajas=cajas.revisa(k), rasgos=rasgos(k), faltan=[p for p in OBLIGA + puertas if p not in k.piezas], fuera=fuera(k), medidas=medidas(k), mallas=mallas(k), aperturas=aperturas(k))
