"""Plató fotográfico: luz de estudio propia (cajas de luz calculadas, sin HDRI ajeno) y cámaras fijas para comparar coches.
Las mismas cajas de luz se usan en la página de demostración, así lo que se ve en Blender y en Three.js coincide."""
import os
import bpy, numpy as np
from mathutils import Vector
from malla import smooth, unit


def to_bl(P):
    """De coche (x delante, y izquierda, z arriba) a Blender (delante = -Y). Al exportar a glTF el frente queda en +Z."""
    P = np.asarray(P, float)
    return np.stack([P[..., 1], -P[..., 0], P[..., 2]], -1)


def softboxes(w=1024, h=512, dark=1.0):
    """Imagen equirectangular lineal (h, w, 3): techo grande de luz, dos tiras laterales, contraluz y horizonte suave. Ejes de Blender."""
    v, u = np.meshgrid((np.arange(h) + .5) / h, (np.arange(w) + .5) / w, indexing='ij')
    az, el = (u - .5) * 2 * np.pi, (v - .5) * np.pi              # fila 0 = abajo, como guarda Blender las imágenes
    d = np.stack([np.cos(el) * np.cos(az), np.cos(el) * np.sin(az), np.sin(el)], -1)
    up = np.clip(d[..., 2], -1, 1)
    base = np.where(up > 0, .30 + .34 * np.exp(-(up / .16) ** 2) - .10 * up, .30 + .05 * up)[..., None] * np.array([.96, .985, 1.02])
    base *= dark

    def panel(center, right, half, power, soft=.05, tint=(1, 1, 1)):
        nonlocal base
        c = unit(np.array(center, float))
        dist = np.linalg.norm(center)
        r = np.array(right, float)
        r = unit(r - c * (r @ c))
        t = np.cross(c, r)
        k = d @ c
        x, y = d @ r / np.maximum(k, 1e-4) * dist, d @ t / np.maximum(k, 1e-4) * dist
        m = np.where(k > .02, smooth(half[0] + soft, half[0] - soft, abs(x)) * smooth(half[1] + soft, half[1] - soft, abs(y)), 0)
        base = base + (m * power * (.82 + .18 * np.cos(x / half[0] * 1.2)))[..., None] * np.array(tint)
    # a lo largo del coche (eje Y de Blender): techo, dos tiras altas y un contraluz detrás de la cámara habitual
    panel((0, 0, 4.2), (1, 0, 0), (1.35, 3.6), 4.6, .22)
    panel((5.6, -.6, 2.3), (0, 1, 0), (3.6, .55), 3.4, .16, (1, .985, .96))
    panel((-5.6, .2, 2.6), (0, 1, 0), (3.6, .50), 2.8, .16, (.95, .98, 1))
    panel((.8, -7.0, 2.2), (1, 0, 0), (2.4, .7), 2.2, .16)
    panel((-.8, 7.0, 2.4), (1, 0, 0), (2.4, .6), 2.0, .16)
    return base.astype(np.float32)


def scene(res=(960, 540), samples=24, strength=1.0, dark=1.0, suelo=True):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.samples, s.cycles.use_denoising = samples, True
    s.cycles.max_bounces, s.cycles.transparent_max_bounces = 6, 16
    s.cycles.sample_clamp_indirect = 6
    s.render.resolution_x, s.render.resolution_y = res
    s.view_settings.view_transform = 'AgX'
    s.view_settings.look = 'AgX - Medium High Contrast'
    s.view_settings.exposure = -.05
    w = bpy.data.worlds.new('plato')
    s.world = w
    w.use_nodes = True
    nt = w.node_tree
    A = softboxes(dark=dark)
    im = bpy.data.images.new('plato', A.shape[1], A.shape[0], float_buffer=True, is_data=True)
    im.pixels.foreach_set(np.concatenate([A, np.ones_like(A[..., :1])], -1).ravel())
    im.pack()
    e = nt.nodes.new('ShaderNodeTexEnvironment')
    e.image = im
    nt.links.new(e.outputs[0], nt.nodes['Background'].inputs[0])
    nt.nodes['Background'].inputs[1].default_value = strength * .62
    if suelo:
        floor()
    return s


def bsdf(name, color=(.5, .5, .5), rough=.4, metal=0, coat=0, alpha=1, emit=None, power=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value, b.inputs['Metallic'].default_value = rough, metal
    b.inputs['Coat Weight'].default_value, b.inputs['Coat Roughness'].default_value = coat, .03
    b.inputs['Alpha'].default_value = alpha
    if emit:
        b.inputs['Emission Color'].default_value, b.inputs['Emission Strength'].default_value = (*emit, 1), power
    return m


def floor(z=0, color=(.20, .205, .215)):
    """Suelo del plató: plano y curvo al fondo, para que no haya raya de horizonte."""
    k, n = 9, 48
    P, F = [(0, 0, z)], []
    R = [2, 5, 8, 11, 13, 15, 16.5, 17.5, 18.2]
    H = [0, 0, 0, .05, .5, 1.6, 3.4, 6, 11]
    for r, h in zip(R, H):
        P += [(r * np.cos(a), r * np.sin(a), z + h) for a in np.arange(n) / n * 2 * np.pi]
    F += [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)]
    for j in range(len(R) - 1):
        a, b = 1 + j * n, 1 + (j + 1) * n
        F += [(a + i, b + i, b + (i + 1) % n, a + (i + 1) % n) for i in range(n)]
    me = bpy.data.meshes.new('plato')
    me.from_pydata(P, [], F)
    for p in me.polygons:
        p.use_smooth = True
    o = bpy.data.objects.new('plato', me)
    bpy.context.scene.collection.objects.link(o)
    me.materials.append(bsdf('plato', color, .42))
    o.visible_glossy = False     # la chapa refleja las cajas de luz, no las paredes
    o.visible_diffuse = False
    return o


def add(name, M, mat):
    me = bpy.data.meshes.new(name)
    me.from_pydata(to_bl(M.P).tolist(), [], M.T.tolist())
    me.update()
    me.normals_split_custom_set_from_vertices(to_bl(M.N).tolist())
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    me.materials.append(mat)
    return o


VIEWS = {'f34': ((5.4, 3.9, 1.35), (.05, 0, .60), 52), 'r34': ((-5.5, 3.9, 1.55), (-.05, 0, .64), 52), 'lado': ((0, 11, .95), (0, 0, .70), 66),
         'frente': ((11, 0, .95), (0, 0, .70), 92), 'zaga': ((-11, 0, 1.1), (0, 0, .72), 92), 'arriba': ((0.01, 0, 12), (0, 0, 0), 66),
         'cara': ((4.1, 1.75, .95), (1.62, .22, .60), 62), 'cola': ((-4.3, 1.9, 1.15), (-1.72, .28, .72), 62), 'f34d': ((5.4, -3.9, 1.35), (.05, 0, .60), 52), 'picado': ((4.4, 3.6, 3.6), (.1, 0, .55), 50), 'faro': ((3.6, 1.65, 1.05), (1.72, .60, .68), 110), 'bajo': ((4.6, 3.0, -.75), (0, 0, .35), 45),
         'cabina': ((.9, 2.7, 1.45), (-.15, 0, .72), 42), 'motor': ((3.4, .95, 2.05), (1.40, 0, .72), 55), 'maletero': ((-3.7, 1.1, 1.75), (-1.55, 0, .70), 52), 'luna': ((2.6, 1.5, 1.75), (.75, .35, 1.05), 85),
         'rueda': ((2.4, 3.0, .62), (1.24, .80, .33), 105), 'puesto': ((-.22, .37, 1.13), (.9, .22, .86), 22), 'costado': ((1.9, 4.2, 1.15), (.1, .8, .62), 52)}


def shoot(path, view, scale=1.0, dz=0.):
    s = bpy.context.scene
    p, t, f = VIEWS[view] if isinstance(view, str) else view
    c = bpy.data.objects.get('cam')
    if not c:
        c = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
        s.collection.objects.link(c)
        s.camera = c
    c.data.lens = f / scale
    p, t = np.array(p, float) + [0, 0, dz], np.array(t, float) + [0, 0, dz]
    P, T = Vector(to_bl(p).tolist()), Vector(to_bl(t).tolist())
    c.location = P
    c.rotation_euler = (T - P).to_track_quat('-Z', 'Y').to_euler()
    s.render.filepath = path
    bpy.ops.render.render(write_still=True)


def hoja(out, files, cols=3, scale=1.0, labels=None):
    """Junta varias imágenes en una lámina."""
    from PIL import Image
    I = [Image.open(f).convert('RGB') for f in files]
    w, h = I[0].size
    S = Image.new('RGB', (w * cols, h * ((len(I) + cols - 1) // cols)))
    for i, m in enumerate(I):
        S.paste(m.resize((w, h)), (i % cols * w, i // cols * h))
    if scale != 1:
        S = S.resize((int(S.width * scale), int(S.height * scale)), Image.LANCZOS)
    S.save(out)
