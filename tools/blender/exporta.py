"""Saca un coche a disco: datos crudos para `empaqueta.mjs` (que escribe los .glb comprimidos) y, si se pide, el .blend de trabajo.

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
                piezas=P, triangulos=k.tris(), llamadas=sum(len(q) for q in k.piezas.values()))


def _mats(k):
    from escena import materiales
    return {n: {a: (list(map(float, b)) if isinstance(b, (tuple, list, np.ndarray)) else b) for a, b in p.items()} for n, p in materiales(k).items()}


def simetria(d):
    """Parte una pieza central en lo que es igual a los dos lados y el resto. Devuelve (mitad izquierda, resto): quien carga refleja la mitad."""
    from scipy.spatial import cKDTree
    P, T = d['P'], d['T']
    C = P[T].mean(1)
    U = d['UV'][T].mean(1)
    K = d['C'][T].mean(1)
    iz, de = np.nonzero(C[:, 1] > 1e-6)[0], np.nonzero(C[:, 1] < -1e-6)[0]
    if len(iz) < 40 or len(de) < 40:
        return None, d
    dist, j = cKDTree(C[de]).query(C[iz] * [1, -1, 1])
    j = de[j]
    ok = dist < 4e-5
    if d.get('uv_fija', True):
        ok &= abs(U[iz] - U[j]).max(1) < 2e-3
    ok &= abs(K[iz] - K[j]).max(1) < .35
    _, u = np.unique(np.where(ok, j, -1 - np.arange(len(j))), return_index=True)
    uno = np.zeros(len(j), bool)
    uno[u] = True
    ok &= uno
    if ok.sum() < 40:
        return None, d
    fuera = np.zeros(len(T), bool)
    fuera[iz[ok]] = fuera[j[ok]] = True

    def trozo(t):
        q, inv = np.unique(t, return_inverse=True)
        return {**{a: d[a][q] for a in ('P', 'N', 'UV', 'C')}, 'T': inv.reshape(-1, 3)}
    return trozo(T[iz[ok]]), (trozo(T[~fuera]) if (~fuera).any() else None)


PAR = lambda p: p[:-1] + 'R' if p.endswith('L') and p not in () else None


def copias(Z):
    """Qué piezas no hace falta guardar: las de la derecha son el reflejo de las de la izquierda y las cuatro ruedas comparten neumático y llanta."""
    out = {}
    for a in ('Tire', 'Rim'):
        for w in ('FR', 'RL', 'RR'):
            if f'{a}_{w}' in Z and f'{a}_FL' in Z:
                out[f'{a}_{w}'] = (f'{a}_FL', w.endswith('R'))
    for p in Z:
        q = p[:-1] + 'L'
        if p.endswith('R') and p not in out and q in Z and set(Z[p]) == set(Z[q]) and all(abs(len(Z[p][m]['T']) - len(Z[q][m]['T'])) <= 170 for m in Z[p]):
            out[p] = (q, True)
    return out


def crudo(k, ruta):
    """JSON + binario con los tres niveles. Orden de los atributos por vértice: P3 N3 UV2 C4 (float32)."""
    B, off = [], 0
    F = ficha(k)

    def prim(d, piv):
        nonlocal off
        A = np.concatenate([a_gl(d['P'] - piv), a_gl(d['N']), d['UV'], d['C']], 1).astype(np.float32)
        T = d['T'].astype(np.uint32)
        r = dict(v=len(A), t=len(T), o=off)
        B.append(A.tobytes()), B.append(T.tobytes())
        off += A.nbytes + T.nbytes
        return r

    def prims(p, m, d, piv):
        """[trozo…]: el primero puede ser media pieza que se refleja (mitad)."""
        if abs(piv[1]) < 1e-9 and not p.startswith(('Tire', 'Rim', 'Brake')) and p[-1] not in 'LR':
            mitad, resto = simetria({**d, 'uv_fija': not m.startswith('Paint')})
            return ([dict(mitad=1, **prim(mitad, piv))] if mitad else []) + ([prim(resto, piv)] if resto else [])
        return [prim(d, piv)]
    copia = copias(k.piezas)
    nodos = []
    for n, pa, v, p, ex in arbol(k):
        if p in copia:
            q, refleja = copia[p]
            ex = {**ex, 'copia': f'{NOMBRE(k.id)}_{q}', 'refleja': refleja}
        nodos.append(dict(nombre=n, padre=pa, pos=a_gl(v).tolist(), extras=ex, prims={m: prims(p, m, d, v) for m, d in k.piezas[p].items()} if p and p not in copia else None))
    niveles = {}
    for i, q in k.niveles.items():
        R = {}
        cp = copias(q)
        for p, z in q.items():
            rueda = next((w for w in ('FL', 'FR', 'RL', 'RR') if p in ('Tire_' + w, 'Rim_' + w, 'Brake_Disc_' + w)), None)
            if rueda and rueda != 'FL':
                continue                  # en los niveles ligeros las cuatro ruedas son la misma
            if p in cp:
                continue
            piv = np.array([k.s.axle, k.via, k.s.R]) if rueda else np.zeros(3)
            par = [b for b, (a, _) in cp.items() if a == p]
            for m, d in z.items():
                L = R.setdefault('Wheel' if rueda else 'Body', {}).setdefault(m, [])
                for t in prims(p, m, d, piv):
                    if par and not rueda:
                        t['par'] = par[0]
                    L.append(dict(pieza=p, **t))
        niveles[i] = R
    json.dump(dict(raiz=NOMBRE(k.id), ficha=F, materiales=_mats(k), nodos=nodos, niveles=niveles), open(ruta + '.json', 'w'))
    open(ruta + '.bin', 'wb').write(b''.join(B))
    return F


def blend(k, ruta):
    """Archivo de trabajo de Blender con la misma jerarquía de vacíos y mallas."""
    import bpy
    import escena
    from estudio import to_bl
    bpy.ops.wm.read_factory_settings(use_empty=True)
    M = {n: escena.material(n, p) for n, p in escena.materiales(k).items()}
    col = bpy.context.scene.collection
    obs, pos = {}, {}
    for n, pa, v, p, ex in arbol(k):
        if p:
            Q = k.piezas[p]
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
