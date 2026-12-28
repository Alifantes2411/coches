"""Lleva un coche montado a Blender: mismos materiales que saldrán en el .glb, con la misma jerarquía de pivotes."""
import os
import bpy
import numpy as np
from estudio import to_bl
import acabados as ac

TEX = os.path.join(ac.RAIZ, 'modelos/texturas')


def _img(nt, nombre, datos=False, ext='REPEAT'):
    n = nt.nodes.new('ShaderNodeTexImage')
    n.image = bpy.data.images.load(os.path.join(TEX, nombre + '.webp'), check_existing=True)
    n.image.colorspace_settings.name = 'Non-Color' if datos else 'sRGB'
    n.extension = ext
    return n


def _normal(nt, img, fuerza=1.):
    m = nt.nodes.new('ShaderNodeNormalMap')
    m.inputs['Strength'].default_value = fuerza
    nt.links.new(img.outputs['Color'], m.inputs['Color'])
    return m


def _por(nt, a, b):
    m = nt.nodes.new('ShaderNodeMix')
    m.data_type, m.blend_type = 'RGBA', 'MULTIPLY'
    m.inputs['Factor'].default_value = 1
    I = [i for i in m.inputs if i.type == 'RGBA']
    for x, i in ((a, I[0]), (b, I[1])):
        if isinstance(x, tuple):
            i.default_value = (*x, 1)
        else:
            nt.links.new(x, i)
    return [o for o in m.outputs if o.type == 'RGBA'][0]


def material(nombre, p):
    """p: parámetros del material (los mismos que se escriben en el .glb)."""
    m = bpy.data.materials.new(nombre)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    v = nt.nodes.new('ShaderNodeVertexColor')
    v.layer_name = 'Color'
    L = nt.links.new
    b.inputs['Roughness'].default_value, b.inputs['Metallic'].default_value = p.get('rough', .5), p.get('metal', 0)
    col = p.get('color', (1, 1, 1))
    if 'tex' in p:
        t = _img(nt, p['tex'], ext='REPEAT')
        L(_por(nt, t.outputs['Color'], v.outputs['Color']), b.inputs['Base Color'])
        if p.get('alfa'):
            L(t.outputs['Alpha'], b.inputs['Alpha'])
    else:
        L(_por(nt, col, v.outputs['Color']), b.inputs['Base Color'])
        if p.get('alfa'):
            L(v.outputs['Alpha'], b.inputs['Alpha'])
    if 'orm' in p:
        t = _img(nt, p['orm'], True)
        s = nt.nodes.new('ShaderNodeSeparateColor')
        L(t.outputs['Color'], s.inputs['Color'])
        L(s.outputs['Green'], b.inputs['Roughness']), L(s.outputs['Blue'], b.inputs['Metallic'])
    if 'normal' in p:
        L(_normal(nt, _img(nt, p['normal'], True), p.get('fnormal', 1)).outputs['Normal'], b.inputs['Normal'])
    if p.get('barniz'):
        b.inputs['Coat Weight'].default_value, b.inputs['Coat Roughness'].default_value = p['barniz'], p.get('rbarniz', .03)
        if 'nbarniz' in p:
            L(_normal(nt, _img(nt, p['nbarniz'], True), 1).outputs['Normal'], b.inputs['Coat Normal'])
    if p.get('emite'):
        b.inputs['Emission Color'].default_value = (*p['emite'], 1)
        b.inputs['Emission Strength'].default_value = p.get('fuerza', 0)
    return m


def materiales(k):
    """Parámetros de los materiales de un coche. Todos son Standard o Physical."""
    c, car = k.c, k.car
    pin = c.get('pintura', {})
    tipo = pin.get('tipo', 'metalizada')
    P = dict(color=ac.lin(pin.get('color', car['color'])), barniz=1., rbarniz=.06, nbarniz='barniz_n')
    P.update({'solida': dict(rough=.48, metal=0.), 'metalizada': dict(rough=.36, metal=.42, normal='pintura_n', fnormal=.38), 'perlada': dict(rough=.34, metal=.24, normal='pintura_n', fnormal=.28), 'mate': dict(rough=.55, metal=.25, barniz=.15, rbarniz=.45)}[tipo])
    f = car.get('stripe') or (car.get('lado') or [car.get('dos') or ['#111214']])[0][0]
    ll = c.get('llanta_acabado', 'tapacubos' if k.rim.get('cap') else 'plata')
    R = {'plata': dict(color=ac.lin('#c3c7ca'), rough=.30, metal=.85), 'pulida': dict(color=ac.lin('#dfe2e5'), rough=.14, metal=1.), 'antracita': dict(color=ac.lin('#4a4d52'), rough=.34, metal=.75), 'negra': dict(color=ac.lin('#17181a'), rough=.28, metal=.3), 'mate': dict(color=ac.lin('#2a2c2f'), rough=.62, metal=.4),
         'oro': dict(color=ac.lin('#b98f3e'), rough=.30, metal=.85), 'bronce': dict(color=ac.lin('#7b5a3a'), rough=.36, metal=.8), 'blanca': dict(color=ac.lin('#e8e9ea'), rough=.32, metal=.05), 'tapacubos': dict(color=ac.lin('#b3b7ba'), rough=.42, metal=.35)}[ll]
    if k.rim.get('tone') and 'llanta_acabado' not in c:      # el tono del coche actual
        R = dict(color=ac.lin(k.rim['tone']), rough=.32, metal=k.rim.get('metal', .55 if max(ac.lin(k.rim['tone'])) > .1 else .25))
    if k.rim.get('paint') and 'llanta_acabado' not in c:
        R = dict(color=ac.lin('#b9bdc1'), rough=.36, metal=.35)
    if c.get('llanta_color'):
        R['color'] = ac.lin(c['llanta_color'])
    return {'Paint': P, 'Paint2': {**P, 'color': ac.lin(f), 'metal': 0., 'rough': .5, 'barniz': .25, 'rbarniz': .22}, 'Rim': {**R, 'normal': 'barniz_n'},
            'Tire': dict(tex='neumatico_c', normal='neumatico_n', rough=.88), 'Glass': dict(tex='cristal', alfa=1, rough=.02),
            'Lens': dict(alfa=1, rough=.04, normal='lente_n', fnormal=.7), 'Detail': dict(tex='detalle_c', normal='detalle_n', orm='detalle_orm'),
            'Emissive_Head': dict(color=(.62, .68, .74), rough=.04, metal=.85, emite=(1, .97, .90), normal='lente_n', fnormal=.3), 'Emissive_Tail': dict(color=(.45, .008, .010), rough=.22, emite=(1, .05, .03), normal='lente_n'),
            'Emissive_Turn': dict(color=(.80, .24, .015), rough=.22, emite=(1, .38, .02), normal='lente_n')}


def malla(nombre, d, mat, origen=(0, 0, 0)):
    me = bpy.data.meshes.new(nombre)
    n, t = len(d['P']), len(d['T'])
    me.vertices.add(n)
    me.vertices.foreach_set('co', to_bl(d['P'] - np.asarray(origen)).ravel())
    me.loops.add(t * 3)
    me.loops.foreach_set('vertex_index', d['T'].ravel())
    me.polygons.add(t)
    me.polygons.foreach_set('loop_start', np.arange(t) * 3)
    me.polygons.foreach_set('use_smooth', np.ones(t, bool))
    me.update()
    me.normals_split_custom_set_from_vertices(to_bl(d['N']).tolist())
    uv = me.uv_layers.new(name='UVMap')
    U = d['UV'][d['T'].ravel()].copy()
    U[:, 1] = 1 - U[:, 1]
    uv.data.foreach_set('uv', U.ravel())
    ca = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
    ca.data.foreach_set('color', np.asarray(d['C'], np.float32).ravel())
    me.materials.append(mat)
    return me


def suelta(k, giros=None, explota=0.):
    """Coche en la escena para retratarlo. giros: {pieza: 0..1} de lo que se abre. explota: separa las piezas."""
    from malla import rot
    M = {n: material(n, p) for n, p in materiales(k).items()}
    obs = []
    for parte, q in k.para_blender().items():
        piv, R = None, None
        ab = k.abre(parte, giros or {})
        for mt, d in q.items():
            d = dict(d)
            if ab:
                o, R = ab
                d['P'], d['N'] = (d['P'] - o) @ R.T + o, d['N'] @ R.T
            if explota:
                d['P'] = d['P'] + np.asarray(k.fuera(parte)) * explota
            o = bpy.data.objects.new(f'{parte}_{mt}', malla(parte, d, M[mt]))
            bpy.context.scene.collection.objects.link(o)
            obs.append(o)
    return obs
