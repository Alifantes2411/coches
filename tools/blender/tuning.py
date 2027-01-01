# Alerones, faldones, delanteras, traseras y embellecedores de rueda del taller de tuning, modelados en Blender. Hace la escena «Tuning» y guarda las mallas para tools/blender/tuning.mjs, que las mete en src/assets/piezas.bin.
#   blender -b --factory-startup --python tools/blender/tuning.py -- salida.json [pieza,…]
# También se puede ejecutar dentro de un Blender abierto: solo toca su propia escena.
# Alerones: X, a lo ancho; Y, hacia atrás; Z, hacia arriba desde la chapa; en metros, con media envergadura de MEDIA. Tiras (faldones, labios y embellecedores): X, a lo largo; -Y, hacia fuera; Z, hacia arriba. Los embellecedores se dibujan estirados: X empieza en el faldón y da la vuelta a la rueda, y Z se aleja de ella.
import bpy, os, sys, json, math
from mathutils import Matrix, Vector
PI, MEDIA, LARGO, BORDE, HONDO, PASO, FRENTE, ALTO, BAJO = math.pi, .68, 1.75, .58, .115, 1.50, 1.10, .150, .100   # media envergadura, largo de un faldón, medio borde de techo, lo que baja un faldón hondo, largo de un embellecedor, y medio largo, subida y bajada de un paragolpes
ESCENA = 'Tuning'


def lerp(a, b, t): return a + (b - a) * t
def clamp(v, a=0., b=1.): return max(a, min(b, v))
def smooth(a, b, v):
    t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t)
def puntas(u, a=.06): return min(1, smooth(0, a, u), smooth(0, a, 1 - u))


# ---------- la escena ----------
class Pieza:
    """Una pieza del taller: un vacío con sus mallas dentro. Cada malla lleva su acabado: kit (color de los accesorios), metal, negro o dark (fondo oscuro)."""
    def __init__(self, esc, tipo, nombre, **datos):
        self.tipo, self.nombre, self.datos, self.esc = tipo, nombre, datos, esc
        self.col = bpy.data.collections.new(f'{tipo}.{nombre}'); esc.collection.children.link(self.col)
        self.raiz = bpy.data.objects.new(f'{tipo}.{nombre}', None); self.raiz.empty_display_size = .05; self.col.objects.link(self.raiz); self.mallas = []

    def malla(self, me, mat, m=None, angulo=34):
        if m is not None: me.transform(m)
        me.validate(); me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(angulo)); me.materials.clear(); me.materials.append(acabado(mat))
        o = bpy.data.objects.new(f'{self.nombre}.{mat}', me); o['mat'] = mat; o.parent = self.raiz; self.col.objects.link(o); self.mallas.append(o); return o

    def loft(self, mat, S, tapas=(True, True), angulo=34):
        """Une secciones cerradas con el mismo número de puntos."""
        n = len(S[0]); V = [p for s in S for p in s]; F = [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for i in range(len(S) - 1) for k in range(n)]
        if tapas[0]: F.append(tuple(range(n - 1, -1, -1)))
        if tapas[1]: F.append(tuple((len(S) - 1) * n + k for k in range(n)))
        me = bpy.data.meshes.new(self.nombre); me.from_pydata(V, [], F); hacia_fuera(me); return self.malla(me, mat, None, angulo)

    def placa(self, mat, C, o, A, B, g=.008, bisel=.002, huecos=(), fino=0):
        """Chapa de contorno `C` y grueso `g` con el canto biselado y agujeros de verdad. `o`: origen; `A` y `B`: ejes del dibujo."""
        cu = bpy.data.curves.new('placa', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; bisel = min(bisel, g * .49); cu.extrude = g / 2 - bisel; cu.bevel_depth = bisel; cu.offset = -bisel; cu.bevel_resolution = fino
        for L in (C, *huecos):
            s = cu.splines.new('POLY'); s.points.add(len(L) - 1); s.use_cyclic_u = True
            for p, q in zip(s.points, L): p.co = (q[0], q[1], 0, 1)
        t = bpy.data.objects.new('placa', cu); self.esc.collection.objects.link(t); vl = self.esc.view_layers[0]; vl.update(); me = bpy.data.meshes.new_from_object(t.evaluated_get(vl.depsgraph)); bpy.data.objects.remove(t); bpy.data.curves.remove(cu)
        A, B = Vector(A), Vector(B); N = A.cross(B).normalized(); m = Matrix.Identity(4)
        for i in range(3): m[i][0], m[i][1], m[i][2], m[i][3] = A[i], B[i], N[i], o[i]
        me.transform(m); tramos(me, .055 if self.datos.get('via') == 'frente' else .12) if self.tipo == 'strip' else None; return self.malla(me, mat, None, 30)

    def tubo(self, mat, P, r, lados=12, tapas=True):
        """Tubo por una lista de puntos; `r`: radio o función del recorrido (0 a 1)."""
        P = [Vector(p) for p in P]; S = []; ref = Vector((0, 0, 1))
        for i, p in enumerate(P):
            d = (P[min(len(P) - 1, i + 1)] - P[max(0, i - 1)]).normalized(); a = d.cross(ref).normalized() if abs(d.dot(ref)) < .95 else d.cross(Vector((0, 1, 0))).normalized(); b = a.cross(d); R = r(i / (len(P) - 1)) if callable(r) else r
            S.append([p + a * R * math.cos(k / lados * 2 * PI) + b * R * math.sin(k / lados * 2 * PI) for k in range(lados)])
        return self.loft(mat, S, (tapas, tapas), 50)

    def tornillo(self, o, N, r=.0075, h=.005):
        """Cabeza de tornillo hexagonal con su arandela."""
        N = Vector(N).normalized(); o = Vector(o); a = N.orthogonal().normalized(); b = N.cross(a); aro = lambda R, z, n: [o + N * z + a * R * math.cos(k / n * 2 * PI) + b * R * math.sin(k / n * 2 * PI) for k in range(n)]
        self.loft('metal', [aro(r * 1.45, -.002, 12), aro(r * 1.45, .0015, 12)], (False, True)); self.loft('metal', [aro(r, 0, 6), aro(r, h * .8, 6), aro(r * .8, h, 6)], (False, True))


def tramos(me, paso=.12):
    """Corta de través las chapas largas de las tiras, para que luego sigan la curva de la carrocería."""
    import bmesh
    X = [v.co.x for v in me.vertices]; a, b = min(X), max(X); n = int((b - a) / paso)
    if n < 2: return
    q = bmesh.new(); q.from_mesh(me); bmesh.ops.dissolve_limit(q, angle_limit=.01, verts=q.verts, edges=q.edges)
    for i in range(1, n): bmesh.ops.bisect_plane(q, geom=[*q.verts, *q.edges, *q.faces], dist=1e-5, plane_co=(a + (b - a) * i / n, 0, 0), plane_no=(1, 0, 0))
    q.to_mesh(me); q.free()

def cuadros(me, paso):
    """Corta a lo largo y a lo ancho las caras grandes, para que luego sigan la curva de la chapa."""
    import bmesh
    q = bmesh.new(); q.from_mesh(me)
    for e in (0, 1):
        X = [v.co[e] for v in q.verts]; a, n = min(X), math.ceil((max(X) - min(X)) / paso)
        for i in range(1, n):
            c = a + paso * i; F = [f for f in q.faces if min(v.co[e] for v in f.verts) < c - 1e-4 and max(v.co[e] for v in f.verts) > c + 1e-4]
            if F: bmesh.ops.bisect_plane(q, geom=[*{v for f in F for v in f.verts}, *{k for f in F for k in f.edges}, *F], dist=1e-5, plane_co=(c if e == 0 else 0, c if e else 0, 0), plane_no=(1 - e, e, 0))
    q.to_mesh(me); q.free()

def hacia_fuera(me):
    import bmesh
    b = bmesh.new(); b.from_mesh(me); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(me); b.free()


COLORES = {'kit': ((.80, .52, .02, 1), .30, .0), 'metal': ((.55, .57, .60, 1), .28, 1.), 'dark': ((.004, .004, .005, 1), .85, .0), 'negro': ((.03, .03, .035, 1), .55, 0.), 'luz': ((.95, .95, .85, 1), .15, 0.), 'plata': ((.60, .62, .65, 1), .27, .62), 'plomo': ((.25, .27, .29, 1), .3, .7), 'cromo': ((.82, .84, .86, 1), .16, .85), 'blanco': ((.85, .86, .86, 1), .32, 0.), 'acero': ((.5, .52, .55, 1), .32, .9)}
def acabado(n):
    m = bpy.data.materials.get('Tuning ' + n)
    if m: return m
    m = bpy.data.materials.new('Tuning ' + n); c, r, k = COLORES[n]; m.diffuse_color = c; m.roughness = r; m.metallic = k; m.use_nodes = True; q = next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED'); q.inputs['Base Color'].default_value = c; q.inputs['Roughness'].default_value = r; q.inputs['Metallic'].default_value = k; return m


# ---------- contornos ----------
def suave(P, r, n=3):
    """Contorno cerrado con las esquinas redondeadas. `r`: radio, o uno por esquina."""
    O, N = [], len(P)
    for i, p in enumerate(P):
        R = r[i] if isinstance(r, (list, tuple)) else r; p, a, b = Vector(p), Vector(P[i - 1]), Vector(P[(i + 1) % N]); u, v = (a - p), (b - p); d = min(R, u.length * .48, v.length * .48)
        if d < 1e-5: O.append(tuple(p)); continue
        u, v = p + u.normalized() * d, p + v.normalized() * d
        for k in range(n + 1): t = k / n; O.append(tuple(u * (1 - t) ** 2 + p * 2 * t * (1 - t) + v * t * t))
    return O

def ranura(cx, cy, l, h, g=0., n=4):
    """Agujero alargado de largo `l` y alto `h`, inclinado `g`."""
    r, a = h / 2, l / 2 - h / 2; P = [(a + r * math.cos(t), r * math.sin(t)) for t in [(-.5 + k / n) * PI for k in range(n + 1)]] + [(-a + r * math.cos(t), r * math.sin(t)) for t in [(.5 + k / n) * PI for k in range(n + 1)]]; c, s = math.cos(g), math.sin(g); return [(cx + x * c - y * s, cy + x * s + y * c) for x, y in P]

def encoge(P, k, dx=0, dy=0):
    cx, cy = sum(p[0] for p in P) / len(P), sum(p[1] for p in P) / len(P); return [(cx + (p[0] - cx) * k + dx, cy + (p[1] - cy) * k + dy) for p in P]

def trazo(P, W):
    """Contorno de una línea gruesa: puntos y ancho en cada uno."""
    V = [Vector(p) for p in P]; A, B = [], []
    for i, p in enumerate(V): d = (V[min(len(V) - 1, i + 1)] - V[max(0, i - 1)]).normalized(); n = Vector((-d.y, d.x)); A.append(tuple(p + n * W[i] / 2)); B.append(tuple(p - n * W[i] / 2))
    return A + B[::-1]

def curva(P, n=16):
    """Curva suave que pasa por los puntos (Catmull-Rom)."""
    P = [Vector(p) for p in P]; O = []; Q = [P[0] * 2 - P[1], *P, P[-1] * 2 - P[-2]]
    for i in range(1, len(Q) - 2):
        a, b, c, d = Q[i - 1:i + 3]; m = max(2, round(n / (len(P) - 1)))
        for k in range(m): t = k / m; O.append(tuple(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)))
    return O + [tuple(P[-1])]


# ---------- alas ----------
def perfil(c, g, m, n=9):
    """Perfil de ala que empuja hacia abajo: cuerda, grueso relativo y curvatura. Borde de ataque en 0; borde de salida con canto."""
    y = lambda x: (5 * g * (.2969 * math.sqrt(x) - .126 * x - .3516 * x * x + .2843 * x ** 3 - .1015 * x ** 4) + .004 * x) * c; k = lambda x: -m * 4 * x * (1 - x) * c; X = [(1 - math.cos(i / n * PI)) / 2 for i in range(n + 1)]
    return [(x * c, k(x) + y(x)) for x in X] + [(x * c, k(x) - y(x)) for x in reversed(X[1:])]

def ala(p, f, u0=-1., u1=1., n=30, mat='kit', gurney=0.):
    """Ala entre dos sitios de la envergadura. `f(u)`: (x, y, z, cuerda, grueso, curvatura, ángulo) del borde de ataque. `gurney`: alto de la pestaña de atrás."""
    S, G = [], []
    for i in range(n + 1):
        x, y, z, c, g, m, a = f(lerp(u0, u1, i / n)); C, s = math.cos(a), math.sin(a); S.append([(x, y + q * C - h * s, z + q * s + h * C) for q, h in perfil(c, g, m)])
        if gurney: G.append([(x, y + q * C - h * s, z + q * s + h * C) for q, h in [(c - .003, .0), (c - .003, gurney), (c + .0005, gurney + .001), (c + .0015, .0)]])
    p.loft(mat, S)
    if gurney: p.loft(mat, G)

def lateral(p, x, C, r, huecos=(), mat='kit', g=.008, bisel=.0025, giro=0.):
    """Chapa de pie en `x`: contorno [atrás, arriba]. `giro`: lo que se abre hacia fuera por arriba."""
    p.placa(mat, suave(C, r), (x, 0, 0), (0, 1, 0), (math.sin(giro), 0, math.cos(giro)), g, bisel, [suave(h, .012) if len(h) < 8 else h for h in huecos])

def pie(p, x, y0, y1, a0, a1, z, g=.012, hueco=True, base=True):
    """Soporte de chapa con el pie atornillado: de [y0, y1] en la chapa a [a0, a1] bajo el ala, a la altura `z`."""
    s = lambda t: t * t * (3 - 2 * t); T = [k / 8 for k in range(9)]; L = [(lerp(y0, a0, s(t)), z * t) for t in T], [(lerp(y1, a1, s(t) ** .8), z * t) for t in T]; C = L[0][::-1] + L[1]
    H = [suave([(lerp(L[0][i][0], L[1][i][0], q), L[0][i][1]) for i, q in ((2, .28), (2, .72), (6, .70), (6, .30))], .010)] if hueco and z > .07 else []; p.placa('metal', C, (x, 0, 0), (0, 1, 0), (0, 0, 1), g, .002, H)
    if base:
        p.placa('metal', suave([(-.024, y0 - .008), (.024, y0 - .008), (.024, y1 + .008), (-.024, y1 + .008)], .010), (x, 0, .003), (1, 0, 0), (0, 1, 0), .006, .0015)
        for d in (-1, 1): p.tornillo((x + d * .016, lerp(y0, y1, .5 + d * .28), .006), (0, 0, 1), .006, .004)

def cuello(p, x, P, W, g=.011, hueco=None):
    """Soporte de cuello de cisne: sube por delante y sujeta el ala por arriba. `P`: línea [atrás, arriba]; `W`: anchos."""
    L = curva(P, 20); n = len(L); w = [lerp(W[min(len(W) - 2, int(k))], W[min(len(W) - 2, int(k)) + 1], k - min(len(W) - 2, int(k))) for k in [i / (n - 1) * (len(W) - 1) for i in range(n)]]; p.placa('metal', trazo(L, w), (x, 0, 0), (0, 1, 0), (0, 0, 1), g, .002, hueco or [])
    y = P[0][0]; p.placa('metal', suave([(-.026, y - W[0] * .62), (.026, y - W[0] * .62), (.026, y + W[0] * .62), (-.026, y + W[0] * .62)], .010), (x, 0, .003), (1, 0, 0), (0, 1, 0), .006, .0015)
    for d in (-1, 1): p.tornillo((x + d * .018, y + d * W[0] * .34, .006), (0, 0, 1), .006, .004)

def pernos(p, x, L, s):
    for y, z in L: p.tornillo((x, y, z), (s, 0, 0), .0065, .004)

M = MEDIA
def bajodelta(p):  # ala en flecha que se afila hacia las puntas
    f = lambda u: (M * u, .165 * abs(u) ** 1.25, .095 + .028 * u * u, lerp(.30, .115, abs(u) ** .9), .105, .05, .10); ala(p, f, n=36, gurney=.010)
    for s in (-1, 1): lateral(p, s * M, [(.150, .075), (.290, .085), (.318, .185), (.262, .190)], .012); pie(p, s * .21, .075, .200, .055, .185, .098)

def bajoflotante(p):  # apoyada solo en las orillas, con las patas curvadas hacia dentro
    f = lambda u: (M * u, .015 * u * u, .148 + .010 * (1 - u * u), .235, .115, .06, .12); ala(p, f, n=26, gurney=.012)
    for s in (-1, 1):
        S = []
        for i in range(13):
            t = i / 12; x = s * lerp(.500, .672, 1 - (1 - t) ** 2.2); y0, y1 = lerp(.050, .018, t), lerp(.250, .235, t); g = lerp(.016, .010, t); S.append([(x - s * g / 2, y0, t * .152), (x + s * g / 2, y0 + .006, t * .152), (x + s * g / 2, y1 - .006, t * .152), (x - s * g / 2, y1, t * .152)])
        p.loft('kit', S); p.placa('kit', suave([(-.035, .035), (.035, .035), (.035, .262), (-.035, .262)], .016), (s * .500, 0, .004), (1, 0, 0), (0, 1, 0), .008, .002); [p.tornillo((s * .478, y, .008), (0, 0, 1), .006, .004) for y in (.075, .225)]

def gemelosuve(p):  # dos aletas inclinadas hacia fuera, con timón
    for s in (-1, 1):
        S = []
        for i in range(15):
            t = i / 14; c = lerp(.205, .085, t ** .85); y = lerp(.0, .135, t ** 1.1); x, z = s * (.455 + .135 * t), .205 * t; N = Vector((s * .205, 0, -.135)).normalized(); S.append([tuple(Vector((x, y + q, z)) + N * h) for q, h in perfil(c, .115 if t < .97 else .06, 0)])
        p.loft('kit', S); p.placa('kit', suave([(-.030, -.014), (.030, -.014), (.030, .222), (-.030, .222)], .020), (s * .455, 0, .004), (1, 0, 0), (0, 1, 0), .008, .002); [p.tornillo((s * .455 + d * .021, y, .008), (0, 0, 1), .0055, .0035) for y in (.012, .196) for d in (-1, 1)]

def puentedoble(p):  # un arco de lado a lado con otra ala encima
    S = []
    for i in range(41):
        u = -1 + i / 20; k = smooth(.60, 1, abs(u)); z = lerp(.150, .002, k ** 1.3); x = .535 * u; a = -math.copysign(k * .95, u); C, s = math.cos(a), math.sin(a); S.append([(x + h * -s, .02 * k + q * math.cos(.11) - h * math.sin(.11), z + q * math.sin(.11) + h * C) for q, h in perfil(lerp(.185, .205, k), .13, .045)])
    p.loft('kit', S); f = lambda u: (.365 * u, .070, .232, .130, .12, .07, .26); ala(p, f, n=14, gurney=.010)
    for s in (-1, 1): lateral(p, s * .365, [(.060, .165), (.150, .168), (.208, .262), (.196, .292), (.062, .246)], .012); pie(p, s * .150, .075, .135, .095, .150, .078, .009, False, False); p.mallas[-1].data.transform(Matrix.Translation((0, 0, .160)))

def ranurapersiana(p):  # cuatro lamas en escalera entre dos tapas caladas
    for i in range(4): ala(p, lambda u, i=i: (M * .98 * u, .020 + .058 * i, .088 + .047 * i, .098, .10, .075, .36), n=16)
    for s in (-1, 1):
        lateral(p, s * M * .985, [(-.005, .055), (.085, .052), (.318, .248), (.310, .305), (.185, .292), (-.005, .125)], .018, [ranura(.105, .118, .060, .013, .72), ranura(.245, .248, .060, .013, .72)]); pernos(p, s * (M * .985 + .004), [(.060 + .058 * i, .104 + .047 * i) for i in range(4)], s)
        pie(p, s * .26, .020, .130, .030, .105, .096); lateral(p, s * .26, [(.022, .078), (.100, .090), (.268, .238), (.216, .246), (.030, .110)], .010, mat='metal', g=.008)

def onduladogaviota(p):  # sube en el centro, baja y vuelve a subir hacia las puntas
    d = lambda a: .062 * (1 - smooth(0, .42, a)) + .085 * smooth(.44, 1, a); f = lambda u: (M * 1.04 * u, .050 * smooth(.35, 1, abs(u)), .128 + d(abs(u)), lerp(.265, .185, abs(u)), .115, .07, .13); ala(p, f, n=48, gurney=.010)
    for s in (-1, 1): lateral(p, s * M * 1.04, [(.030, .165), (.225, .172), (.262, .285), (.170, .292), (.040, .232)], .016, [ranura(.150, .197, .070, .010, .06)]); pie(p, s * .285, .045, .185, .050, .190, .128)

def ranuradoble(p):  # ala principal y dos alerillas, con cuello de cisne
    ala(p, lambda u: (M * 1.05 * u, .0, .165 + .010 * (1 - u * u), .205, .125, .07, .11), n=26); ala(p, lambda u: (M * 1.05 * u, .188, .205 + .010 * (1 - u * u), .092, .11, .09, .50), n=20); ala(p, lambda u: (M * 1.05 * u, .262, .262 + .010 * (1 - u * u), .072, .11, .09, .88), n=20, gurney=.008)
    for s in (-1, 1):
        x = s * M * 1.05; lateral(p, x, [(-.030, .100), (.250, .085), (.325, .150), (.330, .355), (.215, .350), (.120, .262), (-.030, .205)], .022, [ranura(.075, .122, .090, .012), ranura(.195, .118, .080, .012), ranura(.262, .148, .050, .012, .9)]); pernos(p, x + s * .004, [(.060, .172), (.150, .188), (.228, .228), (.290, .300)], s)
        cuello(p, s * .27, [(.070, .0), (.030, .110), (.010, .205), (.060, .240), (.125, .205)], [.110, .070, .050, .044, .036])

def biplano3(p):  # tres alas, una encima de otra
    for y, z, c, a in ((.0, .118, .240, .09), (.025, .208, .185, .20), (.085, .292, .140, .33)): ala(p, lambda u: (M * 1.02 * u, y, z + .008 * (1 - u * u), c, .12, .065, a), n=22, gurney=.008 if z > .28 else 0)
    for s in (-1, 1):
        x = s * M * 1.02; lateral(p, x, [(-.022, .072), (.262, .072), (.272, .285), (.235, .385), (.090, .368), (-.022, .175)], .020, [ranura(.190, .180, .105, .012, .10), ranura(.200, .268, .090, .012, .22)]); pernos(p, x + s * .004, [(.060, .122), (.180, .130), (.080, .216), (.170, .230), (.130, .308), (.195, .330)], s)
        pie(p, s * .30, .050, .190, .055, .185, .120); lateral(p, s * .30, [(.070, .128), (.165, .136), (.200, .322), (.130, .306)], .010, mat='metal', g=.008)

def gigantesubida(p):  # dos alas enormes y tapas altas, como en las subidas de montaña
    W = M * 1.16; ala(p, lambda u: (W * u, .0, .215 + .012 * (1 - u * u), .335, .12, .08, .13), n=28); ala(p, lambda u: (W * u, .105, .385 + .012 * (1 - u * u), .245, .12, .09, .24), n=28); ala(p, lambda u: (W * u, .322, .450 + .012 * (1 - u * u), .088, .11, .09, .74), n=20, gurney=.010)
    for s in (-1, 1):
        x = s * W; lateral(p, x, [(-.045, .120), (.300, .085), (.400, .165), (.425, .500), (.395, .580), (.110, .540), (-.050, .285)], .035, [ranura(.085, .150, .110, .014, -.05), ranura(.225, .140, .110, .014, -.05), *[ranura(.355 - .018 * i, .250 + .045 * i, .070, .013, .25) for i in range(3)]], g=.010, bisel=.003); pernos(p, x + s * .005, [(.080, .225), (.220, .245), (.180, .400), (.290, .428), (.360, .488)], s)
        cuello(p, s * .29, [(.085, .0), (.030, .150), (.005, .275), (.070, .330), (.165, .268)], [.150, .095, .066, .058, .046], .013); lateral(p, s * .29, [(.110, .285), (.200, .290), (.245, .415), (.165, .400)], .012, mat='metal', g=.009)


# ---------- tiras: X a lo largo, -Y hacia fuera, Z hacia arriba ----------
def tira(p, sec, L, u0=0., u1=1., n=16, mat='kit', r=.003, tapas=(True, True)):
    """Sección [fuera, arriba] que recorre la tira y puede cambiar con `u` (0 a 1)."""
    p.loft(mat, [[(L * u, -a, b) for a, b in suave(sec(u), r, 1)] for u in [lerp(u0, u1, i / n) for i in range(n + 1)]], tapas, 40)

def hoja(p, L, C, z, g=.009, r=.006, mat='kit'):
    """Chapa tumbada a la altura `z`: contorno [a lo largo, hacia fuera]."""
    p.placa(mat, suave(C, r), (0, 0, z), (1, 0, 0), (0, -1, 0), g, .0025)

def costilla(p, x, C, r=.006, g=.008, mat='kit', cae=0., giro=0.):
    """Chapa de través en `x`: contorno [fuera, arriba]. `cae`: lo que se echa hacia atrás por arriba; `giro`: hacia dónde mira."""
    p.placa(mat, suave(C, r), (x, 0, 0), (math.sin(giro), -math.cos(giro), 0), (cae, 0, 1), g, .002)

def panel(p, x, C, fuera, huecos=(), g=.007, mat='kit', r=.006):
    """Chapa de pie a lo largo, a `fuera` metros de la chapa del coche: contorno [a lo largo, arriba]."""
    p.placa(mat, suave(C, r), (x, -fuera, 0), (1, 0, 0), (0, 0, 1), g, .002, huecos)

def rejilla(p, x, C, fuera, lamas, sesgo=0., fondo=.014):
    """Boca con fondo oscuro y lamas detrás de un agujero del panel."""
    p.placa('dark', encoge(C, 1.10), (x, -(fuera - fondo), 0), (1, 0, 0), (0, 0, 1), .003, .0005); x0, x1, z0, z1 = min(a for a, _ in C), max(a for a, _ in C), min(b for _, b in C), max(b for _, b in C)
    for i in range(lamas): z = lerp(z0, z1, (i + .6) / lamas); d = sesgo * (z - z0); p.loft('kit', [[(x + X, -(fuera - .012), z + .005), (x + X, -(fuera + .001), z - .001), (x + X, -(fuera + .001), z - .0035), (x + X, -(fuera - .012), z + .0015)] for X in (x0 + d - .004, x1 + d + .004)])

F = LARGO
def talon(k, w=.012, alto=.058, bajo=-.034): return [(-.03, alto), (.002, alto), (w * k + .003, alto - .016), (w * 1.6 * k + .003, .0), (w * 1.6 * k + .002, bajo + .008), (w * 1.2 * k, bajo), (-.09, bajo)]

def sierra(p):  # hoja con el canto en dientes, como una sierra
    tira(p, lambda u: talon(puntas(u), .008, .040, -.016), F); C = [(.10, -.05), (.10, .030)]; n = 9
    for i in range(n): a = lerp(.13, F - .13, i / n); b = (F - .26) / n; C += [(a, .046), (a + b * .80, .100), (a + b * .93, .098)]
    hoja(p, F, C + [(F - .10, .046), (F - .10, -.05)], -.012, .010, .005)

def triple(p):  # tres hojas, cada una más larga y más salida
    tira(p, lambda u: talon(puntas(u), .006, .080, -.036), F)
    for z, w, d in ((.050, .046, .20), (.012, .064, .12), (-.028, .084, .05)): hoja(p, F, [(d, -.02), (d + .07, w), (F - d - .07, w), (F - d, -.02)], z, .009, .022)
    for x in (.40, F / 2, F - .40): costilla(p, x, [(.0, -.030), (.050, -.030), (.032, .050), (.0, .050)], .004)

def tiburon(p):  # aletas que crecen hacia la rueda de atrás
    tira(p, lambda u: talon(puntas(u), .015, .056, -.036), F)
    for i in range(6): x, h = .34 + i * .215, .052 + .012 * i; p.placa('kit', curva([(-.075, -.028), (-.030, .000), (.012, h * .60), (.052, h)], 9) + [(.060, h - .004)] + curva([(.040, h * .45), (.036, .0), (.050, -.028)], 6), (x, -.022, 0), (1, 0, 0), (0, -.22, .975), .008, .002)

def trestomas(p):  # panel con tres bocas de verdad, con lamas
    z0, z1, o = -.028, .062, .040; B = [(-.120, -.012), (.085, -.012), (.120, .046), (-.085, .046)]; X = (.40, F / 2, F - .40); panel(p, 0, [(.045, z0), (F - .045, z0), (F - .030, z1), (.030, z1)], o, [suave([(x + a, b) for a, b in B], .010) for x in X], .007, r=.012)
    for x in X: rejilla(p, x, B, o, 4, .6)
    tira(p, lambda u: [(-.08, .096), (.002, .096), (.030, .080), (.0435, .064), (.0365, .058), (.0, .072)], F, .018, .982); tira(p, lambda u: [(.030, -.020), (.0435, -.026), (.058, -.040), (.056, -.050), (-.09, -.050), (-.09, -.042)], F, .022, .978)
    for x in (.036, F - .036): costilla(p, x, [(-.02, -.046), (.042, -.046), (.042, .066), (.0, .092), (-.02, .092)], .004)

def canto(p):  # hoja ancha de borde levantado, con tapa detrás
    tira(p, lambda u: talon(puntas(u), .006, .036, -.018), F); k = lambda u: puntas(u, .10); tira(p, lambda u: [(-.02, -.006), (.040, -.010), (.070 * k(u) + .010, -.006), (.082 * k(u) + .010, .030 * k(u)), (.089 * k(u) + .010, .030 * k(u)), (.081 * k(u) + .010, -.014), (.040, -.020), (-.02, -.017)], F, .03, .97, 18, r=.004)
    p.placa('kit', suave([(-.095, -.018), (.060, -.018), (.066, .108), (.030, .112), (-.050, .030)], .014), (F * .885, -.079, 0), (1, 0, 0), (0, 0, 1), .008, .0025, [ranura(.020, .040, .070, .012, .95)])

def tubolateral(p):  # escape a la vista con protector calado
    tira(p, lambda u: talon(puntas(u), .010, .056, -.036), F); L = curva([(.20, .010, .004), (.27, -.040, .004), (.42, -.052, .004), (1.20, -.052, .004), (1.42, -.054, .004), (1.52, -.080, .002)], 30); p.tubo('metal', L, .026, 14); q, d = Vector(L[-1]), (Vector(L[-1]) - Vector(L[-3])).normalized(); p.tubo('metal', [q - d * .055, q - d * .050, q + d * .012, q + d * .016, q + d * .012, q - d * .02], lambda t: (.027, .032, .034, .032, .028, .027)[round(t * 5)], 16, False); p.tubo('dark', [q + d * .004, q + d * .005], .0285, 16)
    S = [[(x, -.052 + r * math.sin(a), .004 + r * math.cos(a)) for r, R in ((.036, range(11)), (.033, range(10, -1, -1))) for a in [lerp(-1.35, .55, k / 10) * -1 for k in R]] for x in (.52, .56, 1.12, 1.16)]; p.loft('kit', [[tuple(v) for v in s] for s in S], angulo=40)
    for i in range(7): x = .60 + i * .080; a = -.45; c = Vector((x, -.052 + .0362 * math.sin(a), .004 + .0362 * math.cos(a))); p.placa('dark', ranura(0, 0, .046, .014), c, (1, 0, 0), (0, math.cos(a), -math.sin(a)), .0015, .0003)
    for x in (.46, 1.22): p.tubo('metal', [(x - .008, -.052, .004), (x + .008, -.052, .004)], .0305, 14); costilla(p, x, [(.0, -.010), (.045, -.010), (.045, .014), (.0, .014)], .003, .012, 'metal')

def hpersiana(p):  # pared alta de lamas inclinadas entre dos montantes
    H = HONDO; tira(p, lambda u: [(-.08, .062), (.004, .062), (.034 * puntas(u) + .006, .046), (.034 * puntas(u) + .006, .032), (.0, .028), (-.08, .028)], F, .022, .978); p.placa('dark', [(.05, -H + .010), (F - .05, -H + .010), (F - .05, .034), (.05, .034)], (0, -.012, 0), (1, 0, 0), (0, 0, 1), .004, .0005)
    for i in range(6): z = lerp(.022, -H + .030, i / 5); tira(p, lambda u: [(.008, z + .010), (.042, z - .006), (.046, z - .010), (.042, z - .014), (.008, z + .001)], F, .035, .965, 14, r=0)
    for x in (.052, F * .355, F * .665, F - .052): costilla(p, x, [(-.03, -H + .004), (.052, -H + .004), (.050, .030), (.034, .046), (-.08, .046)], .006, .016)
    tira(p, lambda u: [(-.09, -H + .012), (.052, -H + .013), (.064, -H + .007), (.060, -H), (-.09, -H)], F, .02, .98, 16)

def hmuralla(p):  # pared lisa con costillas de pie y canto grueso
    H = HONDO; tira(p, lambda u: [(-.08, .062), (.003, .062), (.018 * puntas(u) + .004, .040), (.016 * puntas(u) + .004, -H + .034), (.030 * puntas(u) + .008, -H + .020), (.054 * puntas(u) + .008, -H + .016), (.060 * puntas(u) + .008, -H + .008), (.054 * puntas(u) + .008, -H), (-.09, -H)], F, n=18)
    for i in range(9): costilla(p, lerp(.17, F - .17, i / 8), [(.0, -H + .008), (.058, -H + .010), (.054, -H + .030), (.034, -.020), (.016, .038), (.0, .042)], .008, .014, cae=.22)

def hturismo(p):  # cajón de turismos: hoja larga y salida de aire
    H = HONDO; o = .040; B = [(-.150, -H + .040), (.115, -H + .040), (.165, .022), (-.085, .022)]; x = .46; panel(p, 0, [(.040, -H + .012), (F - .040, -H + .012), (F - .040, .036), (.040, .036)], o, [suave([(x + a, b) for a, b in B], .012)], .007, r=.010); p.placa('dark', encoge(B, 1.08), (x, -(o - .018), 0), (1, 0, 0), (0, 0, 1), .003, .0005)
    for i in range(5): a = -.105 + .050 * i; p.placa('kit', suave([(a, -H + .030), (a + .010, -H + .030), (a + .068, .030), (a + .058, .030)], .002), (x, -(o - .003), 0), (1, 0, 0), (0, 0, 1), .014, .002)
    tira(p, lambda u: [(-.08, .064), (.003, .064), (.030, .050), (.0435, .038), (.0365, .030), (.0, .046)], F, .018, .982); hoja(p, F, [(.030, -.09), (.045, .070), (.10, .098), (F - .10, .098), (F - .045, .070), (F - .030, -.09)], -H + .006, .011, .020)
    for x in (.036, F - .036): costilla(p, x, [(-.02, -H + .008), (.042, -H + .008), (.042, .040), (.0, .062), (-.02, .062)], .004)

def hondulado(p):  # el borde de abajo sube y baja tres veces
    H = HONDO; e = lambda u: .5 + .5 * math.cos(u * PI * 6); tira(p, lambda u: (lambda k, b, q: [(-.08, .062), (.003, .062), (.022 * k + .003, .040), (.020 * k + .003, .012), (.012 * k + .003, .006), (.012 * k + .003, .000), (.022 * k + .003, -.008), (.018 * k + .003, lerp(-.008, b, .55)), (.030 * k + .018 * k * q + .003, b + .012), (.032 * k + .022 * k * q + .003, b + .005), (.026 * k + .020 * k * q, b), (-.09, b)])(puntas(u), -H + .044 * (1 - e(u)), e(u)), F, n=36)


# ---------- labios: media tira por el borde del techo o del maletero, desde el centro ----------
T = BORDE
def labiopicos(p):  # labio con el borde de atrás en dientes
    k = lambda u: 1 - .5 * smooth(.75, 1, u); tira(p, lambda u: [(-.078, .003), (-.02, .014), (.030 * k(u), .021), (.056 * k(u), .032 * k(u)), (.054 * k(u), .020 * k(u)), (.030 * k(u), .002), (.0, -.012), (-.055, -.008)], T, n=20, r=.004, tapas=(False, True))
    for i in range(7):
        a, b = T * i / 7.35, T * (i + 1) / 7.35; q = k((i + .5) / 7.35); p.placa('kit', suave([(a + .003, .0), (b - .003, .0), (b - .020, .066 * q), (b - .032, .066 * q)], .006), (0, -.036 * q, .021), (1, 0, 0), (0, -.88, .47), .008, .0022)

def labiopartido(p):  # dos mitades altas con hueco en medio
    k = lambda u: smooth(.02, .30, u) * (1 - .55 * smooth(.70, 1, u)); tira(p, lambda u: [(-.104, .003), (-.04, .016), (.02 * k(u), .027), (.080 * k(u), .058 * k(u) + .004), (.120 * k(u), .092 * k(u) + .004), (.128 * k(u), .088 * k(u) + .003), (.094 * k(u), .036 * k(u)), (.045 * k(u), .002), (.0, -.012), (-.075, -.008)], T, .15, 1, 24, r=.005)

def labiocuernos(p):  # casi plano en el centro y con las puntas levantadas
    c = lambda u: smooth(.40, .90, u); tira(p, lambda u: (lambda k, w: [(-.078, .003), (-.02, .013), (.035 * w, .016 + .036 * k), (.070 * w, .028 + .098 * k), (.079 * w, .024 + .099 * k), (.052 * w, .002 + .044 * k), (.0, -.012), (-.055, -.008)])(c(u), 1 - .28 * c(u)), T, n=30, r=.004, tapas=(False, True))

def labiovisera(p):  # visera con ventanas abiertas y alerilla detrás
    k = lambda u: 1 - .38 * smooth(.70, 1, u); tira(p, lambda u: [(-.088, .003), (-.03, .016), (.020, .020), (.034, .013), (.028, .001), (.0, -.012), (-.055, -.008)], T, n=20, r=.004, tapas=(False, True)); tira(p, lambda u: [(.108 * k(u), .004), (.116 * k(u), .015), (.150 * k(u), .026), (.180 * k(u), .046), (.187 * k(u), .043), (.160 * k(u), .008), (.120 * k(u), -.002)], T, n=20, r=.003, tapas=(False, True))
    for u, w in ((.0, .010), (.33, .013), (.66, .013), (.975, .010)): x, q = T * u, k(u); p.loft('kit', [[(x + d * w * (1.7 if i in (0, 6) else 1), -lerp(.018, .128 * q, i / 6), z + .012) for d, z in ((-1, -.006), (1, -.006), (1, .004), (-1, .004))] for i in range(7)] if u else [[(d * w * (1.7 if i in (0, 6) else 1), -lerp(.018, .128 * q, i / 6), z + .012) for d, z in ((0, -.006), (1, -.006), (1, .004), (0, .004))] for i in range(7)])


def moldura(p, C, w=1., n=46, mat='kit', r=0.):
    """Tira que da la vuelta al paso de rueda: sección [fuera, desde la rueda], más fina en las dos puntas. `w`: ancho, o función del recorrido."""
    e = lambda u: .30 + .70 * min(1, smooth(0, .022, u), smooth(0, .10, 1 - u)); k = w if callable(w) else lambda u: w
    tira(p, lambda u: [(a * e(u) if a > 0 else a, b * k(u) * (.55 + .45 * e(u)) if b > .010 else b) for a, b in C], PASO, n=n, mat=mat, r=r)
DENTRO = [(-.055, -.003), (-.055, .0)]   # la vuelta hacia dentro del paso de rueda

def mfina(p):  # media caña fina
    moldura(p, [(-.006, .038), (.005, .035), (.012, .025), (.015, .013), (.012, .002), (.004, -.003), *DENTRO])

def mnegra(p):  # plástico ancho de todocamino, con ranura y clips
    moldura(p, [(-.006, .080), (.007, .077), (.012, .070), (.012, .052), (.008, .050), (.008, .046), (.013, .044), (.016, .012), (.012, .002), (.003, -.003), *DENTRO], mat='negro')
    for i in range(6): x = PASO * (.14 + i * .144); p.tubo('negro', [(x, -.010, .062), (x, -.0145, .062), (x, -.016, .062)], lambda t: .0075 if t < .9 else .0055, 7)

def mdoble(p):  # dos pasos, el de dentro más salido
    moldura(p, [(-.006, .074), (.006, .071), (.010, .064), (.010, .044), (.022, .037), (.025, .014), (.020, .003), (.007, -.003), *DENTRO])

def mmetal(p):  # cordón de metal sobre una base negra
    moldura(p, [(-.006, .048), (.004, .046), (.007, .040), (.007, .006), (.003, -.003), *DENTRO], mat='negro'); moldura(p, [(.004, .030), (.012, .028), (.016, .021), (.012, .014), (.004, .012)], mat='metal')

def mlamas(p):  # se ensancha por encima del faldón y lleva tres salidas de aire
    w = lambda u: 1 + 1.05 * smooth(.13, .20, u) * (1 - smooth(.36, .48, u)); moldura(p, [(-.006, .050), (.012, .0475), (.0165, .042), (.018, .014), (.014, .003), (.005, -.003), *DENTRO], w, 48)
    for i in range(4): x = .325 + i * .052; C = suave([(-.013, .028), (.010, .028), (.019, .066), (-.004, .066)], .005, 1); p.placa('dark', C, (x, -.0178, 0), (1, 0, 0), (0, 0, 1), .003, .0006); p.placa('kit', [(.010, .026), (.017, .026), (.026, .068), (.019, .068)], (x, -.0195, 0), (1, 0, 0), (0, 0, 1), .012, .002)

def mpernos(p):  # labio redondeado con tornillos a la vista
    moldura(p, [(-.006, .068), (.007, .064), (.014, .055), (.016, .036), (.026, .024), (.028, .012), (.022, .001), (.008, -.004), *DENTRO])
    for i in range(9): p.tornillo((PASO * (.115 + i * .096), -.0145, .046), (0, -1, .1), .0062, .005)


# ---------- frontales y traseras: media tira sobre la cara del paragolpes, del centro a la rueda. Altura 0: borde de abajo de la chapa; sube ALTO y baja BAJO ----------
E = .003   # lo que pasa del centro, para que no se vea la junta de las dos mitades
def cara(p, sec, u1=1., n=28, mat='kit', u0=None, r=.003): tira(p, sec, FRENTE, -E / FRENTE if u0 is None else u0, u1, n, mat, r, (u0 is not None, True))
def canto_alto(p, o, z=None):  # de la chapa a la cara, por arriba
    z = ALTO if z is None else z; cara(p, lambda u: [(-.04, z), (.002, z), (o * .70, z - .010), (o + .0035, z - .028), (o - .0035, z - .034), (.0, z - .018), (-.04, z - .018)])
def pie_labio(p, o, w, zb=None, g=.013, mat='kit', u0=None):  # labio de abajo, que se recoge junto a la rueda
    zb = -BAJO if zb is None else zb; k = lambda u: .50 + .50 * smooth(1, .78, u); cara(p, lambda u: [(-.075, zb + g), (o + .001, zb + g + .006), (o + .005 + w * .3 * k(u), zb + g), (o + w * k(u), zb + g * .75), (o + w * k(u) + .004, zb + g * .35), (o + w * k(u), zb), (-.075, zb)], mat=mat, u0=u0)
def con_boca(w0, w1, m0, m1, zb=None, zt=None):  # contorno de la cara con una boca abierta en el centro, de medio ancho w0 abajo y w1 arriba; y sus redondeos
    zb = -BAJO + .010 if zb is None else zb; zt = ALTO - .031 if zt is None else zt; return [(-E, zb), (FRENTE, zb), (FRENTE, zt), (-E, zt), (-E, m1), (w1, m1), (w0, m0), (-E, m0)], [0, .003, .003, 0, 0, .020, .020, 0]
def fondo(p, C, o, d=.020): p.placa('dark', C, (0, -(o - d), 0), (1, 0, 0), (0, 0, 1), .003, .0005)

def rombos(p, x0, x1, z0, z1, o, paso=.046, inc=1., g=.0045, mat='negro'):
    """Malla de rombos dentro de un rectángulo."""
    for s in (1, -1):
        q = math.hypot(1, inc); nx, nz = -s * inc / q * g / 2, g / 2 / q; c = x0 - (z1 - z0) / inc + paso * .5
        while c < x1:
            a, b = (c, z0) if s > 0 else (c, z1), (c + (z1 - z0) / inc, z1) if s > 0 else (c + (z1 - z0) / inc, z0); f = lambda x: (x, a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0])); u, v = f(max(a[0], x0)), f(min(b[0], x1)); c += paso
            if v[0] - u[0] > .008: p.loft(mat, [[(x + nx, -(o - .014), z + nz), (x + nx, -(o - .005), z + nz), (x - nx, -(o - .005), z - nz), (x - nx, -(o - .014), z - nz)] for x, z in (u, v)], (False, False))

def lamas(p, x0, x1, Z, o, mat='kit', w=.018, g=.007, n=10, cae=.006):  # lamas tumbadas de lado a lado de una boca
    for z in Z: tira(p, lambda u: [(o - w, z + g / 2 + cae), (o - .002, z + g / 2), (o + .001, z), (o - .002, z - g / 2), (o - w, z - g / 2 + cae)], FRENTE, x0 / FRENTE, x1 / FRENTE, n, mat, 0, (x0 > 0, True))

def filete(p, sec, x0, x1, n=6, mat='kit'): p.loft(mat, [sec(lerp(x0, x1, i / n)) for i in range(n + 1)])

def frombos(p):  # boca ancha y esquinas con malla de rombos
    o = .030; C, r = con_boca(.375, .430, -.056, .078); B = suave([(.585, -.050), (.800, -.050), (.875, .066), (.665, .066)], .016); panel(p, 0, C, o, [B], .007, r=r); fondo(p, [(-E, -.068), (.392, -.068), (.448, .090), (-E, .090)], o); fondo(p, encoge(B, 1.08), o)
    rombos(p, -E, .432, -.060, .082, o); rombos(p, .580, .880, -.054, .070, o, .038); canto_alto(p, o); pie_labio(p, o, .030)
    tira(p, lambda u: [(o - .004, .092), (o + .009, .090), (o + .011, .086), (o + .009, .082), (o - .004, .080)], FRENTE, -E / FRENTE, .42, 12, r=0, tapas=(False, True))

def fgarras(p):  # tres garras curvas en cada esquina
    k = lambda u: .5 + .5 * smooth(1, .78, u); cara(p, lambda u: [(-.04, ALTO), (.002, ALTO), (.016, ALTO - .013), (.022, .060), (.019, -.015), (.024, -.066), (.024 + .020 * k(u), -BAJO + .014), (.026 + .020 * k(u), -BAJO + .006), (.020 + .020 * k(u), -BAJO), (-.075, -BAJO)])
    for x, a in ((.545, .92), (.690, 1.), (.835, 1.)):
        S = []
        for i in range(13): t = i / 12; z = lerp(-BAJO + .004, .132, t); c = x + .125 * t ** 1.7; h = .016 + .050 * a * math.sin(PI * clamp(.16 + .84 * t)) ** .75 * (1 - .35 * t); w = .017 * (1 - .72 * t) + .003; S.append([(c - w, -.012, z), (c - w * .62, -h * .75, z), (c + w * .20, -h, z), (c + w * .55, -h * .97, z), (c + w, -.012, z)])
        p.loft('kit', S, angulo=46)
    W = [(-E, -.052), (.350, -.052), (.395, .058), (-E, .058)]; fondo(p, W, .0265, .0); o = .034; panel(p, 0, [(-E, -.066), (.362, -.066), (.418, .072), (-E, .072), (-E, .056), (.390, .056), (.345, -.050), (-E, -.050)], o, (), .012, r=[0, .020, .020, 0, 0, .012, .012, 0]); lamas(p, -E, .385, (.022, -.016), o, 'negro', .010, .006)

def falaba(p):  # un ala de verdad colgada delante del mentón, con alerilla y tapas
    k = lambda u: 1 - .48 * smooth(.62, .96, u); cara(p, lambda u: [(-.04, .074), (.002, .074), (.013, .062), (.016, .010), (.012, -.040), (.004, -.054), (-.06, -.054)])
    for c, d, z, a, g in ((.092, .150, -.090, .10, .15), (.046, .078, -.050, .34, .17)): tira(p, lambda u: [((d - q * math.cos(a)) * k(u), z + q * math.sin(a) + h) for q, h in perfil(c, g, .05, 6)], FRENTE, -E / FRENTE, .935, 24, r=0, tapas=(False, True))
    for x in (.20, .585): costilla(p, x, [(-.02, -.040), (.020, -.036), (.060, -.074), (.112, -.080), (.108, -.090), (.052, -.090), (.010, -.058), (-.02, -.056)], .004, .009, 'metal')
    costilla(p, FRENTE * .942, [(-.02, -BAJO), (.084, -BAJO), (.088, -.062), (.060, -.022), (.030, .012), (-.02, .020)], .010, .009)

def fquilla(p):  # quilla en el centro y dos bocas inclinadas a los lados
    b = lambda u: lerp(lerp(-BAJO, -.056, smooth(.02, .30, u)), -.084, smooth(.52, .92, u)); q = lambda u: 1 - smooth(.0, .17, u); k = lambda u: .5 + .5 * smooth(1, .78, u)
    cara(p, lambda u: [(-.04, ALTO), (.002, ALTO), (.018 + .010 * q(u), ALTO - .014), (.024 + .026 * q(u), .055), (.022 + .034 * q(u), .0), (.022 + .042 * q(u), b(u) + .026), (.022 + .018 * k(u) + .048 * q(u), b(u) + .013), (.024 + .018 * k(u) + .048 * q(u), b(u) + .005), (.018 + .018 * k(u) + .046 * q(u), b(u)), (-.075, b(u))], n=36)
    B = [(.225, -.034), (.510, -.044), (.590, .076), (.255, .088)]; G = suave(encoge(B, 1.13), .026); H = suave(B, .018); panel(p, 0, G, .031, [H], .016, r=0); fondo(p, encoge(B, 1.04), .0265, .0)
    for i in range(5): a = .262 + i * .062; p.placa('kit', [(a, -.050), (a + .012, -.050), (a + .058, .092), (a + .046, .092)], (0, -.0325, 0), (1, 0, 0), (0, 0, 1), .009, .002)

def fcortinas(p):  # dos cortinas de aire de pie junto a la rueda, boca baja y labio negro
    o = .030; C, r = con_boca(.500, .465, -.064, .030); S = [suave([(a, -.060), (a + .040, -.060), (a + .078, .094), (a + .038, .094)], .012) for a in (.700, .800)]; panel(p, 0, C, o, S, .007, r=r); fondo(p, [(-E, -.076), (.515, -.076), (.480, .042), (-E, .042)], o); fondo(p, [(.685, -.072), (.862, -.072), (.900, .106), (.722, .106)], o)
    for a in (.700, .800): p.loft('kit', [[(a + .040 + .038 * t - .002, -(o - .004), z), (a + .046 + .038 * t, -(o + .022 * math.sin(PI * lerp(.12, .88, t))), z), (a + .052 + .038 * t, -(o + .022 * math.sin(PI * lerp(.12, .88, t))), z), (a + .060 + .038 * t, -(o - .002), z)] for t in [i / 8 for i in range(9)] for z in [lerp(-.066, .100, t)]], angulo=46)
    lamas(p, -E, .490, (.004, -.030), o, 'kit', .020, .008, 12); canto_alto(p, o); pie_labio(p, o, .050, mat='negro'); k = lambda u: .50 + .50 * smooth(1, .78, u); cara(p, lambda u: [(o + .050 * k(u) - .012, -BAJO + .017), (o + .050 * k(u) + .004, -BAJO + .015), (o + .050 * k(u) + .010, -BAJO + .008), (o + .050 * k(u) + .004, -BAJO + .001), (o + .050 * k(u) + .001, -BAJO + .008)], r=0)

def zrombos(p):  # esquinas de seis lados con malla de rombos
    o = .030; B = suave([(.560, .012), (.625, -.052), (.835, -.052), (.900, .012), (.835, .080), (.625, .080)], .012); panel(p, 0, [(-E, -BAJO + .010), (FRENTE, -BAJO + .010), (FRENTE, ALTO - .031), (-E, ALTO - .031)], o, [B], .007, r=[0, .003, .003, 0]); fondo(p, encoge(B, 1.07), o); rombos(p, .555, .905, -.056, .084, o, .040); canto_alto(p, o); pie_labio(p, o, .022)
    tira(p, lambda u: [(o - .004, .052), (o + .010 * puntas(u * FRENTE / .50, .12) + .001, .046), (o + .012 * puntas(u * FRENTE / .50, .12) + .001, .0), (o + .010 * puntas(u * FRENTE / .50, .12) + .001, -.030), (o - .004, -.036)], FRENTE, -E / FRENTE, .455, 14, r=.002, tapas=(False, True))

def zquillas(p):  # difusor negro con quillas curvas entre dos esquinas
    b = lambda u: lerp(.004, -BAJO, smooth(.455, .555, u)); k = lambda u: .45 + .55 * smooth(1, .80, u); cara(p, lambda u: [(-.04, ALTO), (.002, ALTO), (.018, ALTO - .013), (.026, .070), (.022, lerp(.070, b(u), .60)), (.022 + .010 * k(u), b(u) + .016), (.024 + .010 * k(u), b(u) + .006), (.018 + .010 * k(u), b(u)), (-.075, b(u))], n=40)
    tira(p, lambda u: [(.014, .012), (.004, -.030), (-.022, -.088), (-.030, -.088), (-.030, .012)], FRENTE, -E / FRENTE, .54, 16, 'negro', 0, (False, True))
    for x, g in ((.0, 0), (.130, .10), (.262, .20), (.394, .30)): costilla(p, x, curva([(-.060, -BAJO), (.004, -BAJO), (.046, -.084), (.058, -.052), (.040, -.018), (.020, .010)], 14) + [(-.030, .010)], 0, .011, 'kit', 0, g)

def zala(p):  # ala baja de lado a lado, por encima de los escapes
    k = lambda u: 1 - .42 * smooth(.62, .96, u); cara(p, lambda u: [(-.04, ALTO), (.002, ALTO), (.014, ALTO - .012), (.018, .080), (.015, -.010), (.021, -.052), (.026, -.064), (.021, -.074), (-.075, -.074)])
    tira(p, lambda u: [((.040 + q * math.cos(.24)) * k(u), .050 + q * math.sin(.24) + h) for q, h in perfil(.100, .14, .06, 7)], FRENTE, -E / FRENTE, .935, 26, r=0, tapas=(False, True)); tira(p, lambda u: [(.134 * k(u), .070), (.139 * k(u), .092), (.142 * k(u), .092), (.142 * k(u), .070)], FRENTE, -E / FRENTE, .935, 18, r=0, tapas=(False, True))
    for x in (.0, .300, .640): costilla(p, x, [(-.005, .020), (.018, .020), (.060, .046), (.100, .062), (.060, .064), (.018, .070), (-.005, .070)], .004, .010, 'metal')
    costilla(p, FRENTE * .942, [(-.02, -.030), (.040, -.024), (.086, .022), (.090, .106), (.056, .118), (.016, .124), (-.02, .124)], .012, .009)

def zbranquias(p):  # tres branquias altas en cada esquina y una ranura larga en el centro
    o = .030; S = [suave([(a, -.046), (a + .036, -.046), (a + .070, .088), (a + .034, .088)], .010) for a in (.560, .655, .750)]; C, r = con_boca(.400, .372, -.058, -.018); panel(p, 0, C, o, S, .007, r=r); fondo(p, [(.545, -.058), (.800, -.058), (.838, .100), (.580, .100)], o); fondo(p, [(-E, -.070), (.412, -.070), (.386, -.006), (-E, -.006)], o)
    for a in (.560, .655, .750): p.loft('kit', [[(a + .070 * q - .010, -(o - .004), z), (a + .070 * q - .016, -(o + .026 * math.sin(PI * lerp(.12, .90, t))), z), (a + .070 * q - .010, -(o + .028 * math.sin(PI * lerp(.12, .90, t))), z), (a + .070 * q + .004, -(o - .002), z)] for t in [i / 8 for i in range(9)] for q, z in [(t * .5, lerp(-.052, .094, t))]], angulo=46)
    canto_alto(p, o); pie_labio(p, o, .026)

def zescamas(p):  # cuatro escalones montados unos sobre otros
    def sec(u):
        k = .06 + .94 * smooth(.87, .66, u); L = [(-.04, ALTO), (.002, ALTO)]; H = [ALTO - .008, .082, .022, -.038, -BAJO]
        for i in range(4): a, b = H[i], H[i + 1]; L += [(.017, a - .004), (.018 + (.016 + .006 * i) * k, b + .010), (.018 + (.017 + .006 * i) * k, b + .004), (.015 + (.014 + .006 * i) * k, b + .0005)]
        return L + [(-.075, -BAJO)]
    cara(p, sec, n=28, r=0)


# ---------- qué es cada una ----------
# under: altura, en metros, por debajo de la que el alerón se estira hasta tocar la chapa; apoyo: medio ancho que tiene que caber en el techo o el maletero, en los que se sujetan por las orillas; baja: no sube más en los coches con maletero
ALAS = {bajodelta: dict(under=.090), bajoflotante: dict(under=.146, apoyo=.535), gemelosuve: dict(under=.030, apoyo=.500, baja=1), puentedoble: dict(under=.130, apoyo=.545), ranurapersiana: dict(under=.074), onduladogaviota: dict(under=.120), ranuradoble: dict(under=.150), biplano3: dict(under=.110), gigantesubida: dict(under=.200)}
FALDONES = {sierra: 0, triple: 0, tiburon: 0, trestomas: 0, canto: 0, tubolateral: 0, hpersiana: HONDO, hmuralla: HONDO, hturismo: HONDO, hondulado: HONDO}
LABIOS = [labiopicos, labiopartido, labiocuernos, labiovisera]
MOLDURAS = [mfina, mnegra, mdoble, mmetal, mlamas, mpernos]
BOCAS = {zrombos: dict(boca=(.545, .915)), zbranquias: dict(boca=(.540, .840))}   # de dónde a dónde va la boca de la esquina, para apartarla de los escapes
FRENTES = [frombos, fgarras, falaba, fquilla, fcortinas, zrombos, zquillas, zala, zbranquias, zescamas]


def haz(solo=None):
    vieja = bpy.data.scenes.get(ESCENA)
    if vieja:  # solo lo que hizo este mismo archivo
        for c in list(vieja.collection.children): [bpy.data.objects.remove(o) for o in list(c.objects)]; bpy.data.collections.remove(c)
        esc = vieja
    else: esc = bpy.data.scenes.new(ESCENA)
    L = []
    for f, d in ALAS.items(): L.append((f, Pieza(esc, 'wing', f.__name__, **d)) if not solo or f.__name__ in solo else None)
    for f, h in FALDONES.items(): L.append((f, Pieza(esc, 'strip', f.__name__, via='faldon', largo=LARGO, hondo=h)) if not solo or f.__name__ in solo else None)
    for f in LABIOS: L.append((f, Pieza(esc, 'strip', f.__name__, via='techo', largo=BORDE)) if not solo or f.__name__ in solo else None)
    for f in MOLDURAS: L.append((f, Pieza(esc, 'strip', f.__name__, via='paso', largo=PASO)) if not solo or f.__name__ in solo else None)
    for f in FRENTES: L.append((f, Pieza(esc, 'strip', f.__name__, via='frente', largo=FRENTE, alto=ALTO, hondo=BAJO, **BOCAS.get(f, {}))) if not solo or f.__name__ in solo else None)
    if os.path.dirname(os.path.abspath(__file__)) not in sys.path: sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import tuning_chapa as T   # aletas, capós, techos y llantas de la 1.22.3
    for tipo, D in (('capo', T.CAPOS), ('techo', T.TECHOS), ('strip', {f: dict(via='paso', largo=PASO, ancha=1) for f in T.ALETAS}), ('llanta', T.LLANTAS)):
        for f, d in D.items(): L.append((f, Pieza(esc, tipo, f.__name__, **d)) if not solo or f.__name__ in solo else None)
    L = [q for q in L if q]
    for i, (f, p) in enumerate(L): f(p); p.raiz.location = ((i % 5) * 2.1, (i // 5) * 1.1, 0) if p.tipo == 'wing' else ((i % 5) * 2.1 - .8, (i // 5) * 1.1, .15)
    esc.view_layers[0].update(); return esc, [p for _, p in L]


def saca(P):
    """Triángulos de cada pieza con la normal de cada esquina, en los ejes del juego: alerones, x adelante, y arriba, z a la derecha, con media envergadura 1; tiras, x a lo largo, y arriba, z hacia fuera, en metros."""
    out = {}
    for p in P:
        if p.tipo in ('capo', 'techo') and not p.datos.get('recta'): [cuadros(o.data, .045) for o in p.mallas]
        G, ala_ = {}, p.tipo == 'wing'; k = 1 / MEDIA if ala_ else 1; eje = (lambda v: (-v[1], v[2], -v[0])) if ala_ else (lambda v: tuple(v)) if p.tipo == 'llanta' else (lambda v: (v[0], v[2], -v[1]))
        for o in p.mallas:
            me = o.data; me.calc_loop_triangles(); N = me.corner_normals; g = G.setdefault(o['mat'], {'p': [], 'n': []})
            for t in me.loop_triangles:
                if t.area < 1e-9: continue
                for v, l in zip(t.vertices, t.loops): g['p'] += [round(c * k, 5) for c in eje(me.vertices[v].co)]; g['n'] += [round(c, 4) for c in eje(N[l].vector)]
        q = dict(p.datos)
        if ala_: q.update({c: round(q[c] * k, 5) for c in ('under', 'apoyo') if c in q})
        out[p.nombre] = {'tipo': p.tipo, **q, 'mallas': G}
    return out


if __name__ == '__main__' and '--' in sys.argv:
    a = sys.argv[sys.argv.index('--') + 1:]; _, P = haz(a[1].split(',') if len(a) > 1 else None); R = saca(P); json.dump(R, open(a[0], 'w'))
    for n, q in R.items(): print(f"{n:16} {' '.join(f'{m} {len(g[chr(112)]) // 9}' for m, g in q['mallas'].items())} triángulos")
