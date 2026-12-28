"""Árbol de nodos, ficha y .blend de trabajo de un coche. Los datos para el juego los prepara `comun.py` y los escribe `empaqueta.mjs`.

Ejes en el .glb: delante +Z, arriba +Y, izquierda del coche +X, metros. Toda malla va con posición 0, giro 0 y escala 1 dentro de su nodo `_Pivot`,
que es un nodo vacío colocado en la bisagra (puertas, capó, portón), en el buje (ruedas) o en el centro de la pieza (lo demás)."""
import json, os
import numpy as np
import acabados as ac

a_gl = lambda P: np.asarray(P)[..., [1, 2, 0]]                 # coche (x delante, y izquierda, z arriba) → glTF
NOMBRE = lambda id: 'Car_' + id.upper().replace('-', '_')


def arbol(k):
    """[(nodo, padre, pivote en ejes de coche, pieza o None, extras)…] del nivel 0."""
    B = NOMBRE(k.id)
    c, h = k.c, k.s
    L = [(B, None, np.zeros(3), None, None)]
    ejes = k.ejes

    def centro(p):
        P = np.concatenate([q['P'] for q in k.piezas[p].values()])
        return (P.min(0) + P.max(0)) / 2
    fijas = ['Chassis_Core', 'Interior', 'Engine']
    for p in fijas:
        if p in k.piezas:
            L.append((f'{B}_{p}', B, np.zeros(3), p, dict(pieza=p)))
    hechas = set(fijas)

    def nodo(p, piv, padre=B, **ex):
        n = f'{B}_{p}'
        L.append((n + '_Pivot', padre, np.asarray(piv, float), None, dict(pivote_de=p, **ex)))
        L.append((n, n + '_Pivot', np.asarray(piv, float), p, dict(pieza=p)))
        hechas.add(p)
        return n + '_Pivot'
    for p in ('Hood', 'Trunk_Lid'):
        ej = np.array([0, k.signo[p], 0.])                    # giro positivo = abrir
        pv = nodo(p, ejes[p], eje=a_gl(ej).tolist(), tope=k.topes[p], bisagra=True)
        if p == 'Trunk_Lid' and c['porton']['tipo'] == 'porton' and 'Glass_Rear' in k.piezas:
            nodo('Glass_Rear', centro('Glass_Rear'), pv)
    for e in ('F', 'R'):
        for l, sg in (('L', 1), ('R', -1)):
            p = f'Door_{e}{l}'
            if p not in k.piezas:
                continue
            pv = nodo(p, ejes[f'Door_{e}'] * [1, sg, 0] + [0, 0, 0], eje=a_gl(np.array([0, 0, -sg * 1.])).tolist(), tope=k.topes[f'Door_{e}'], bisagra=True)
            g = f'Glass_{e}{l}'
            if g in k.piezas:
                nodo(g, centro(g), pv)
            if e == 'F':
                m = f'SideMirror_{l}'
                nodo(m, k.piv_retro * [1, sg, 1], pv)
    if 'Steering_Wheel' in k.piezas:
        nodo('Steering_Wheel', k.pvol, eje=a_gl(k.avol).tolist())
    for e, x0 in (('F', h.axle), ('R', -h.axle)):
        for l, sg in (('L', 1), ('R', -1)):
            w = f'{B}_Wheel_{e}{l}'
            q = np.array([x0, sg * k.via, h.R])
            L.append((w + '_Pivot', B, q, None, dict(pivote_de=f'Wheel_{e}{l}', dirige=e == 'F', radio=h.R, ancho=h.tw)))
            L.append((w, w + '_Pivot', q, None, dict(pieza=f'Wheel_{e}{l}', gira=True)))
            for p, pa in ((f'Tire_{e}{l}', w), (f'Rim_{e}{l}', w), (f'Brake_Disc_{e}{l}', w + '_Pivot')):
                if p in k.piezas:
                    L.append((f'{B}_{p}', pa, q, p, dict(pieza=p)))
                    hechas.add(p)
    for p in sorted(k.piezas):
        if p not in hechas:
            nodo(p, centro(p))
    return L


DENSIDAD = {'Hood': 14, 'Trunk_Lid': 16, 'Door_F': 26, 'Door_R': 23, 'Fender_F': 4, 'Fender_R': 7, 'Bumper_Front': 7, 'Bumper_Rear': 7, 'Glass_Windshield': 13, 'Glass_Rear': 8, 'SideMirror': 1.1, 'Headlight': 2.6, 'Taillight': 1.4, 'Grille_Insert': 1.2, 'Glass': 3.2, 'Engine': 190, 'Tire': 9, 'Rim': 8, 'Brake_Disc': 7}


def masa(k, p):
    m = next((v for q, v in DENSIDAD.items() if p.startswith(q)), 5)
    return round(m * (k.s.W / .87) * ((k.s.F - k.s.B) / 4.2), 1)


DECADA = lambda y: '90s' if y < 2000 else '2000s' if y < 2010 else '2010s' if y < 2020 else '2020s'


def ojos(k, L):
    """Ojos del piloto y lo que hay que bajarlo para que el casco no toque el techo. Los techos nuevos son más bajos que los de antes: la cámara baja hasta caber, pero sin meterse detrás del volante."""
    import bpy  # noqa: sin él no hay mathutils
    from mathutils.bvhtree import BVHTree
    o = np.asarray(k.ojo, float).copy()
    F = [m for m in L if m['tes'] == 'techo' and m['parte'] == 'Chassis_Core']
    if not F:
        return o, 0.                                                # descapotado
    n = np.cumsum([0] + [len(m['P']) for m in F])
    t = BVHTree.FromPolygons(np.concatenate([m['P'] for m in F]).tolist(), np.concatenate([m['T'] + a for m, a in zip(F, n)]).tolist(), epsilon=0)
    libre = forro = 9.
    for a in np.linspace(0, 2 * np.pi, 13)[:-1]:
        for r in (0, .06, .115):
            q = t.ray_cast((o[0] - .085 + r * np.cos(a), o[1] + r * np.sin(a), o[2] - .35), (0, 0, 1))[0]
            if q is not None:
                libre = min(libre, q.z - np.sqrt(.139 ** 2 - r * r))      # centro más alto que puede tener el casco
            q = t.ray_cast((o[0] + .02 + .8 * r * np.cos(a), o[1] + .8 * r * np.sin(a), o[2] - .35), (0, 0, 1))[0]
            if q is not None:
                forro = min(forro, q.z)
    volante = max(m['P'][:, 2].max() for m in L if m['parte'] == 'Steering_Wheel')
    o[2] = min(o[2], max(libre - .044, min(volante + .12, forro - .085)))      # por encima del aro se ven los relojes
    return o, round(float(min(0., libre - .012 - (o[2] + .032))), 4)


def anclas(k):
    """Puntos del coche que usa el juego, en ejes de glTF: ojos del piloto, volante, relojes, pomo, espejos, colas de escape, matrículas, disco y radios de la llanta."""
    L = [m for m in k.mallas if m.get('ve') != 'blender']
    gl = lambda p: [round(float(v), 4) for v in a_gl(np.asarray(p, float))]
    centro = lambda P: (P.min(0) + P.max(0)) / 2
    R = dict(volante=dict(p=gl(k.pvol), eje=gl(k.avol)), pomo=None, espejos={}, escapes=[], matriculas={}, rayos=int(k.rim.get('n', 5)), llanta=round(float(k.rimr), 4))
    R['ojo'], R['cabeza'] = ojos(k, L)
    R['ojo'] = gl(R['ojo'])
    R['arco'] = [round(float(v), 4) for v in (k.Ra, k.zw, k.c.get('archn', 2.0))]      # paso de rueda: radio, altura del centro y exponente (2 = redondo)
    H = 1. / ac.LADO
    for m in L:
        P, U = m['P'], m['UV']
        if m['parte'] == 'Interior' and U is not None and len(P) == 4:
            c = U.mean(0)
            for n, (x0, y0, x1, y1) in ac.REC.items():
                if n.startswith('relojes') and x0 * H < c[0] < x1 * H and y0 * H < c[1] < y1 * H:
                    u, v = U[:, 0] - c[0], U[:, 1] - c[1]          # hacia dónde crecen el ancho y el alto del dibujo
                    q = P - P.mean(0)
                    dx, dy = (q * u[:, None]).sum(0) / abs(u).sum() * 2, (q * -v[:, None]).sum(0) / abs(v).sum() * 2
                    R['relojes'] = dict(c=gl(P.mean(0)), x=gl(dx), y=gl(dy))
        elif m['parte'] == 'Interior' and abs(centro(P)[1]) < .02 and all(abs(np.ptp(P, 0) - [.048, .043, .058]) < [.006, .003, .006]):
            R['pomo'] = gl(centro(P))
        elif m['tes'] == 'espejo':
            R['espejos'][{'Interior': 'C', 'SideMirror_L': 'L', 'SideMirror_R': 'R'}[m['parte']]] = gl(centro(P))
        elif m['r'] == 'escape' and m['parte'] == 'Chassis_Core' and m['tes'] not in ('hierro', 'hueco'):
            R['escapes'].append(gl([P[:, 0].min(), *centro(P)[1:]]))
        elif m['r'] in ('matricula_del', 'matricula_tras') and len(P) > 3:
            q = R['matriculas'].setdefault(m['r'][10:], [P.min(0), P.max(0)])
            q[0], q[1] = np.minimum(q[0], P.min(0)), np.maximum(q[1], P.max(0))
    R['matriculas'] = {a: gl((b[0] + b[1]) / 2) for a, b in R['matriculas'].items()}
    D = [m['P'] - [k.s.axle, k.via, k.s.R] for m in L if m['parte'] == 'Brake_Disc_FL' and m['UV'] is not None]
    if D:
        D = max(D, key=lambda P: P[:, 1].max())
        r = np.hypot(D[:, 0], D[:, 2])
        R['disco'] = [round(float(v), 4) for v in (r.min(), r.max(), D[:, 1].max())]
    return R


def ficha(k):
    """Manifiesto del coche: lo mismo que viaja en los `extras` del nodo raíz, más las medidas de cada pieza."""
    h, c, car = k.s, k.c, k.car
    P = {}
    piv = {q: (n, v, ex) for n, pa, v, q, ex in arbol(k) if q}
    ex = {e['pivote_de']: e for *_, e in arbol(k) if e and 'pivote_de' in e}
    for p, q in k.piezas.items():
        A = np.concatenate([d['P'] for d in q.values()])
        r = dict(nodo=f'{NOMBRE(k.id)}_{p}', pivote=[round(float(v), 4) for v in a_gl(piv[p][1])], caja=[[round(float(v), 3) for v in a_gl(A.min(0))], [round(float(v), 3) for v in a_gl(A.max(0))]],
                 masa=masa(k, p) if p not in ('Chassis_Core', 'Interior') else None, triangulos=k.tris(p), materiales=sorted(q))
        r['caja'] = [np.minimum(*r['caja']).tolist(), np.maximum(*r['caja']).tolist()]
        for a in ('eje', 'tope'):
            if a in ex.get(p, {}):
                r[a] = ex[p][a]
        P[p] = r
    R = c.get('reparto', {})
    return dict(id=k.id, nombre=car['name'], marca=car['brand'], modelo=car['model'], anio=car['year'], decada=DECADA(car['year']), categoria=car['body'], arquetipo=R.get('arquetipo'), arquetipo_nombre=R.get('nombre'), ejes=dict(delante='+Z', arriba='+Y', izquierda='+X'), unidad='m',
                medidas=dict(largo=round(h.F - h.B, 3), ancho=round(2 * k.car['dims']['W'], 3), batalla=round(2 * h.axle, 3), radio_rueda=h.R, ancho_rueda=h.tw, morro=h.F, zaga=h.B, via=round(2 * k.via, 3), alto=round(float(max(d['P'][:, 2].max() for p in ('Chassis_Core',) for m, d in k.piezas[p].items() if m == 'Paint')), 3)),
                anclas=anclas(k), piezas=P, triangulos=k.tris(), llamadas=sum(len(q) for q in k.piezas.values()))


def _mats(k):
    from escena import materiales
    return {n: {a: (list(map(float, b)) if isinstance(b, (tuple, list, np.ndarray)) else b) for a, b in p.items()} for n, p in materiales(k).items()}


def copias(Z):
    """Qué piezas no hace falta guardar: las de la derecha son el reflejo de las de la izquierda y las cuatro ruedas comparten neumático y llanta
    (las de la derecha, con media vuelta: así las letras y el emblema no salen al revés)."""
    out = {}
    for a in ('Tire', 'Rim'):
        for w in ('FR', 'RL', 'RR'):
            if f'{a}_{w}' in Z and f'{a}_FL' in Z:
                out[f'{a}_{w}'] = (f'{a}_FL', 'vuelta' if w.endswith('R') else False)
    for p in Z:
        q = p[:-1] + 'L'
        if p.endswith('R') and p not in out and q in Z and set(Z[p]) == set(Z[q]) and all(abs(len(Z[p][m]['T']) - len(Z[q][m]['T'])) <= 170 for m in Z[p]):
            out[p] = (q, True)
    return out


def blend(k, ruta):
    """Archivo de trabajo de Blender con la misma jerarquía de vacíos y mallas."""
    import bpy
    import escena
    from estudio import to_bl
    bpy.ops.wm.read_factory_settings(use_empty=True)
    M = {n: escena.material(n, p) for n, p in escena.materiales(k).items()}
    col = bpy.context.scene.collection
    todas = k.para_blender()
    obs, pos = {}, {}
    for n, pa, v, p, ex in arbol(k):
        if p:
            Q = todas[p]
            ds = list(Q.values())
            o0 = np.cumsum([0] + [len(d['P']) for d in ds])
            J = dict(P=np.concatenate([d['P'] for d in ds]), N=np.concatenate([d['N'] for d in ds]), T=np.concatenate([d['T'] + a for d, a in zip(ds, o0)]), UV=np.concatenate([d['UV'] for d in ds]), C=np.concatenate([d['C'] for d in ds]))
            me = escena.malla(n, J, M[list(Q)[0]], v)
            for m in list(Q)[1:]:
                me.materials.append(M[m])
            me.polygons.foreach_set('material_index', np.repeat(np.arange(len(ds)), [len(d['T']) for d in ds]))
            o = bpy.data.objects.new(n, me)
        else:
            o = bpy.data.objects.new(n, None)
            o.empty_display_size = .08
        col.objects.link(o)
        if pa:
            o.parent = obs[pa]
        o.location = to_bl(np.asarray(v) - (pos[pa] if pa else 0)).tolist()
        for a, b in (ex or {}).items():
            o[a] = b
        obs[n], pos[n] = o, np.asarray(v, float)
    for im in bpy.data.images:
        if im.filepath:
            im.filepath = bpy.path.relpath(im.filepath, start=os.path.dirname(ruta)) if os.path.dirname(ruta) else im.filepath
    bpy.ops.wm.save_as_mainfile(filepath=ruta, compress=True, relative_remap=False)
