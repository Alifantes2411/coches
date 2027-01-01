"""Cada pieza que se suelta, en su sitio: que su caja no se salga de lo razonable, que no invada la de la vecina y que el lado derecho sea el espejo del izquierdo.

Los límites están en datos/cajas.json: lo que miden esas piezas en los 128 coches con las hojas aprobadas, según el tipo de zaga, más un margen.
Para sacarlos otra vez: `python cajas.py carpeta_de_pkl id id…`."""
import json
import os
import numpy as np

AQUI = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'datos/cajas.json')
PIEZAS = ['Hood', 'Trunk_Lid', 'Bumper_Front', 'Bumper_Rear', 'Fender_FL', 'Fender_RL', 'Door_FL', 'Door_RL']
VECINAS = [('Hood', 'Bumper_Front'), ('Hood', 'Fender_FL'), ('Hood', 'Door_FL'), ('Bumper_Front', 'Fender_FL'), ('Fender_FL', 'Door_FL'), ('Door_FL', 'Door_RL'), ('Door_RL', 'Fender_RL'), ('Door_FL', 'Fender_RL'),
           ('Fender_RL', 'Bumper_Rear'), ('Fender_RL', 'Trunk_Lid'), ('Trunk_Lid', 'Bumper_Rear')]
MARGEN = .045          # en partes del largo, del medio ancho y del alto


def cajas(k):
    """{pieza: [x0, x1, y0, y1, z0, z1]} de la chapa, en partes del coche: x de la zaga (0) al morro (1), y en medias anchuras, z del suelo (0) al techo (1)."""
    P = {}
    for m in k.mallas:
        if m['g'] == 'cara' and m['ve'] != 'basto' and (m['parte'] in PIEZAS or m['parte'][:-1] + 'L' in PIEZAS):
            q = m['P'][m['T']]
            P.setdefault(m['parte'], []).append(np.c_[q.reshape(-1, 3), np.repeat(np.linalg.norm(np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]), axis=1), 3)])
    P = {p: np.concatenate(v) for p, v in P.items()}
    techo = max(d['P'][:, 2].max() for q in ('Chassis_Core', 'Glass_Windshield') for n, d in k.piezas[q].items() if n in ('Paint', 'Paint2', 'Glass'))
    h, out = k.s, {}
    for p, v in P.items():
        a, b = canto(v)          # sin el pico suelto de un pliegue: eso lo mira `fuera`
        out[p] = [(a[0] - h.B) / (h.F - h.B), (b[0] - h.B) / (h.F - h.B), a[1] / h.W, b[1] / h.W, a[2] / techo, b[2] / techo]
    return out


def canto(v, q=.0005):
    """Extremos en x, y, z dejando fuera el 0,05 % de la superficie. Por superficie y no por vértices: así no depende de lo fina que sea la malla ni cuenta una esquirla de dos milímetros."""
    out = np.empty((2, 3))
    for e in range(3):
        i = np.argsort(v[:, e])
        w = np.cumsum(v[i, 3])
        out[:, e] = v[i[np.searchsorted(w, [q * w[-1], (1 - q) * w[-1]])], e]
    return out


def invade(a, b):
    """Parte de la caja más pequeña que ocupa la otra."""
    a, b = np.array(a).reshape(3, 2), np.array(b).reshape(3, 2)
    c = np.prod(np.maximum(np.minimum(a[:, 1], b[:, 1]) - np.maximum(a[:, 0], b[:, 0]), 0))
    return float(c / max(min(np.prod(a[:, 1] - a[:, 0]), np.prod(b[:, 1] - b[:, 0])), 1e-9))


def clase(k):
    return k.c['porton']['tipo'], 'Door_RL' in k.piezas


def medidas(k):
    C = cajas(k)
    return {**{p: C[p] for p in PIEZAS if p in C}, **{f'{a}×{b}': [invade(C[a], C[b])] for a, b in VECINAS if a in C and b in C}}


def revisa(k):
    """Lo que se sale de su sitio: [texto…]."""
    C, lim, out = cajas(k), json.load(open(AQUI)), []
    eje = ('empieza por detrás en', 'acaba por delante en', 'por dentro en', 'por fuera en', 'por abajo en', 'por arriba en')
    L = lim['/'.join(map(str, clase(k)))]
    for n, v in medidas(k).items():
        if n not in L:
            continue
        for i, x in enumerate(v):
            a, b = L[n][i]
            if '×' in n:
                if x > b + .08:
                    out.append(f'{n}: se meten una en la caja de la otra {x * 100:.0f} % (lo normal, hasta {b * 100:.0f} %)')
            elif not a - MARGEN <= x <= b + MARGEN:
                out.append(f'{n} {eje[i]} {x:.2f} (lo normal, {a:.2f} a {b:.2f})')
    for p in PIEZAS:
        q = p[:-1] + 'R'
        if p.endswith('L') and p in C and q in C:
            d = np.abs(np.array(C[p])[[0, 1, 4, 5]] - np.array(C[q])[[0, 1, 4, 5]]).max()
            if d > .02:
                out.append(f'{q} no es el espejo de {p}: {d:.2f}')
        if p.endswith('L') and p in C and q not in C:
            out.append(f'falta {q}')
    B = {p: np.concatenate([m['P'] for m in k.mallas if m['parte'] == p and m['g'] == 'cara'] or [np.zeros((1, 3))]) for p in ('Bumper_Front', 'Bumper_Rear')}
    for p, v in B.items():          # el paragolpes cruza de lado a lado: nadie le come el centro
        c = v[abs(v[:, 1]) < .06]
        if not len(c) or np.ptp(c[:, 2]) < .10:
            out.append(f'{p} no llega al centro del coche')
    if 'Trunk_Lid' in C and 'Bumper_Rear' in C and clase(k)[0] == 'tapa' and C['Trunk_Lid'][4] < C['Bumper_Rear'][5] - .05:
        out.append(f"Trunk_Lid baja a {C['Trunk_Lid'][4]:.2f} y Bumper_Rear empieza en {C['Bumper_Rear'][5]:.2f}")
    return out


if __name__ == '__main__':
    import sys
    import bpy  # noqa: trae mathutils
    import lote
    T = {}
    for i in sys.argv[2:]:
        k = lote.carga(f'{sys.argv[1]}/{i}.pkl')
        T[i] = ('/'.join(map(str, clase(k))), medidas(k))
    out = {}
    for c in sorted({c for c, _ in T.values()}):
        Q = [m for d, m in T.values() if d == c]
        out[c] = {n: [[round(min(q[n][j] for q in Q if n in q), 3), round(max(q[n][j] for q in Q if n in q), 3)] for j in range(len(next(q[n] for q in Q if n in q)))] for n in sorted({n for q in Q for n in q})}
    json.dump(out, open(AQUI, 'w'), ensure_ascii=False, indent=0)
    print({c: sum(d == c for d, _ in T.values()) for c in out})
