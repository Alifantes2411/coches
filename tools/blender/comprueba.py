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


def rasgos(k):
    """Lo que tiene el coche actual y le falta al nuevo: {rasgo: (hay, debía haber)}."""
    return {r: (k.tiene.get(r, 0), n) for r, n in getattr(k, 'rasgos', {}).items() if k.tiene.get(r, 0) < n}


def todo(k):
    puertas = ['Door_RL', 'Door_RR', 'Glass_RL', 'Glass_RR'] if (k.lab == 'puertaR').any() else []
    return dict(rasgos=rasgos(k), faltan=[p for p in OBLIGA + puertas if p not in k.piezas], medidas=medidas(k), mallas=mallas(k), aperturas=aperturas(k))
