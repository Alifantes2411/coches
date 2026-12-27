"""Vista rápida: python ver.py <coche,…> [vistas] [carpeta]"""
import sys, os, time
import bpy, numpy as np
from mathutils import Vector
HDRI = os.path.join(os.path.dirname(bpy.utils.resource_path('LOCAL')), '4.5')


def to_bl(P):
    """De coche (x delante, y izquierda) a Blender (delante = -Y)."""
    P = np.asarray(P, float)
    return np.stack([P[..., 1], -P[..., 0], P[..., 2]], -1)


def scene(res=(960, 540), samples=24, world='studio.exr', strength=1.0):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.samples, s.cycles.use_denoising = samples, True
    s.cycles.max_bounces, s.cycles.transparent_max_bounces = 6, 12
    s.render.resolution_x, s.render.resolution_y = res
    s.view_settings.view_transform = 'AgX'
    w = bpy.data.worlds.new('w')
    s.world = w
    w.use_nodes = True
    nt = w.node_tree
    p = os.path.join(bpy.utils.resource_path('LOCAL'), 'datafiles/studiolights/world', world)
    e = nt.nodes.new('ShaderNodeTexEnvironment')
    e.image = bpy.data.images.load(p)
    nt.links.new(e.outputs[0], nt.nodes['Background'].inputs[0])
    nt.nodes['Background'].inputs[1].default_value = strength
    return s


def add(name, M, mat):
    me = bpy.data.meshes.new(name)
    me.from_pydata(to_bl(M.P).tolist(), [], M.T.tolist())
    me.update()
    me.normals_split_custom_set_from_vertices(to_bl(M.N).tolist())
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    me.materials.append(mat)
    return o


def mat(name, color, rough=.4, metal=0, coat=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value, b.inputs['Metallic'].default_value, b.inputs['Coat Weight'].default_value = rough, metal, coat
    b.inputs['Coat Roughness'].default_value = .03
    return m


def floor(z=0):
    me = bpy.data.meshes.new('suelo')
    k = 40
    me.from_pydata([(-k, -k, z), (k, -k, z), (k, k, z), (-k, k, z)], [], [(0, 1, 2, 3)])
    o = bpy.data.objects.new('suelo', me)
    bpy.context.scene.collection.objects.link(o)
    me.materials.append(mat('suelo', (.18, .18, .19), .55))


VIEWS = {'f34': ((5.6, 4.1, 1.55), (0.05, 0, .62), 50), 'r34': ((-5.7, 4.1, 1.7), (-.05, 0, .66), 50), 'lado': ((0, 11, 1.0), (0, 0, .72), 62), 'frente': ((11, 0, 1.1), (0, 0, .72), 85), 'zaga': ((-11, 0, 1.2), (0, 0, .75), 85), 'arriba': ((0.01, 0, 12), (0, 0, 0), 62), 'cara': ((4.2, 1.9, 1.05), (1.6, .25, .62), 60), 'cola': ((-4.4, 2.0, 1.2), (-1.7, .3, .75), 60), 'bajo': ((5.2, 3.2, .5), (.3, 0, .55), 52)}


def shoot(path, view, scale=1.0, cam=None):
    s = bpy.context.scene
    p, t, f = VIEWS[view] if isinstance(view, str) else view
    c = bpy.data.objects.get('cam')
    if not c:
        c = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
        s.collection.objects.link(c)
        s.camera = c
    c.data.lens = f / scale
    P, T = Vector(to_bl(np.array(p, float)).tolist()), Vector(to_bl(np.array(t, float)).tolist())
    c.location = P
    c.rotation_euler = (T - P).to_track_quat('-Z', 'Y').to_euler()
    s.render.filepath = path
    bpy.ops.render.render(write_still=True)
