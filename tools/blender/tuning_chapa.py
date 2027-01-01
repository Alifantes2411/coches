# Aletas, capós, techos y llantas del taller de tuning de la 1.22.3, modelados en Blender. Lo usa tools/blender/tuning.py, que pone la escena y guarda las mallas.
# Capós y techos: X, hacia el morro, desde 0; Y, a lo ancho desde el centro del coche; Z, lo que sube sobre la chapa, que en el juego se curva con cada coche. Llantas: el buje en el origen, radio 1, la cara mira a +Z y el borde de fuera está en 0.
import math, bpy
from mathutils import Vector
from tuning import PI, PASO, DENTRO, lerp, clamp, smooth, suave, ranura, encoge, moldura
ANCHO = .100   # desde aquí, una aleta se estrecha en los coches con el capó muy cerca de la rueda


# ---------- herramientas ----------
def bulto(p, x0, x1, y0, y1, h, nx=30, ny=22, mat='kit'):
    """Chapa abombada: `h(x, y)` metros sobre el coche; en los bordes tiene que meterse un poco por debajo de 0."""
    X = [lerp(x0, x1, i / nx) for i in range(nx + 1)]; Y = [lerp(y0, y1, j / ny) for j in range(ny + 1)]; V = [(x, y, h(x, y)) for x in X for y in Y]; n = ny + 1
    me = bpy.data.meshes.new(p.nombre); me.from_pydata(V, [], [(i * n + j, (i + 1) * n + j, (i + 1) * n + j + 1, i * n + j + 1) for i in range(nx) for j in range(ny) if max(V[k][2] for k in (i * n + j, (i + 1) * n + j, (i + 1) * n + j + 1, i * n + j + 1)) > -.0058]); return p.malla(me, mat, None, 50)   # lo que queda del todo hundido no se hace: asomaría junto a las rejillas de serie

def plana(p, mat, C, z=.003, g=.004, huecos=(), bisel=.0015): return p.placa(mat, C, (0, 0, z - g / 2), (1, 0, 0), (0, 1, 0), g, bisel, huecos)   # chapa tumbada con la cara de arriba a la altura z
def marco(p, C, k=.88, z=.014, mat='kit', hueco=None): plana(p, mat, C, z, z + .006, [hueco or encoge(C, k)], .004)   # cerco levantado alrededor de una boca
def boca(p, x, y0, y1, h, mira, n=14):
    """Fondo oscuro de una toma en `x`. `h(y)`: alto; `mira`: 1 hacia el morro y -1 hacia el parabrisas."""
    Y = [lerp(y0, y1, i / n) for i in range(n + 1)]; d = -.016 * mira; p.loft('dark', [[(x + d, y, -.004), (x + d, y, h(y) - .002), (x + d - .003 * mira, y, h(y) - .002), (x + d - .003 * mira, y, -.004)] for y in Y])
def labio(p, x, y0, y1, h, mira, mat='kit', n=20):
    """Canto redondo de una toma, siguiendo su boca."""
    p.tubo(mat, [(x + .002 * mira, lerp(y0, y1, i / n), max(-.002, h(lerp(y0, y1, i / n)) - .002)) for i in range(n + 1)], .0055, 8)
def dentro(P, a, b):
    """Trozo del segmento a-b que queda dentro del contorno convexo P."""
    t0, t1, s = 0., 1., sum(P[i - 1][0] * q[1] - q[0] * P[i - 1][1] for i, q in enumerate(P)); dx, dy = b[0] - a[0], b[1] - a[1]
    for i, q in enumerate(P):
        o = P[i - 1]; ex, ey = q[0] - o[0], q[1] - o[1]; k = 1 if s > 0 else -1; num = k * (ex * (a[1] - o[1]) - ey * (a[0] - o[0])); den = k * (ex * dy - ey * dx)
        if abs(den) < 1e-9:
            if num < 0: return None
            continue
        t = -num / den
        if den > 0: t0 = max(t0, t)
        else: t1 = min(t1, t)
    return None if t1 - t0 < .02 else ((a[0] + dx * t0, a[1] + dy * t0), (a[0] + dx * t1, a[1] + dy * t1))
def malla_rombos(p, C, paso=.040, inc=1.5, g=.0045, z=.009, mat='negro'):
    x0, x1, y0, y1 = min(q[0] for q in C), max(q[0] for q in C), min(q[1] for q in C), max(q[1] for q in C); H = (y1 - y0) * inc
    for s in (1, -1):
        c = x0 - H
        while c < x1 + H:
            q = dentro(C, (c, y0 if s > 0 else y1), (c + H, y1 if s > 0 else y0)); c += paso
            if q: a, b = q; l = math.hypot(b[0] - a[0], b[1] - a[1]); nx, ny = -(b[1] - a[1]) / l * g / 2, (b[0] - a[0]) / l * g / 2; p.loft(mat, [[(x + nx, y + ny, z - .007), (x + nx, y + ny, z), (x - nx, y - ny, z), (x - nx, y - ny, z - .007)] for x, y in (a, b)], (False, False))
def vuelta(p, mat, L, n=72, angulo=34):
    """Pieza torneada alrededor de Z: `L`, perfil cerrado [radio, z]."""
    m = len(L); V = [(r * math.cos(a), r * math.sin(a), z) for a in [k / n * 2 * PI for k in range(n)] for r, z in L]; me = bpy.data.meshes.new(p.nombre)
    me.from_pydata(V, [], [(i * m + k, i * m + (k + 1) % m, (i + 1) % n * m + (k + 1) % m, (i + 1) % n * m + k) for i in range(n) for k in range(m)]); from tuning import hacia_fuera; hacia_fuera(me); return p.malla(me, mat, None, angulo)


# ---------- capós ----------
def hcobra(p):  # dos lomos largos que respiran por detrás, hacia el parabrisas
    c = lambda x: lerp(.215, .190, x / .78); w = lambda x: lerp(.112, .060, smooth(.1, .78, x)); h = lambda x, y: .052 * (1 - smooth(.10, .78, x)) ** .8 * (1 - smooth(w(x) * .52, w(x), abs(y - c(x)))) - .0062 * max(smooth(w(x) * .86, w(x) * 1.06, abs(y - c(x))), smooth(.70, .80, x))
    bulto(p, .04, .80, .08, .345, h, 40, 34); f = lambda y: h(.04, y); boca(p, .04, .118, .312, f, -1); labio(p, .04, .112, .318, f, -1)
def hfosas(p):  # toma ancha partida en dos fosas que miran al morro
    w = lambda x: lerp(.150, .205, smooth(.05, .62, x)); h = lambda x, y: .066 * smooth(.02, .56, x) * (1 - smooth(w(x) * .74, w(x), y)) * (1 - .34 * math.exp(-(y / .020) ** 2)) - .0062 * max(smooth(w(x) * .90, w(x) * 1.05, y), 1 - smooth(0, .09, x))
    bulto(p, 0, .62, 0, .235, h, 36, 40); f = lambda y: h(.62, y); boca(p, .62, .022, .194, f, 1, 20); labio(p, .62, .020, .200, f, 1, n=26); p.placa('kit', suave([(.50, -.004), (.628, -.004), (.622, .044), (.50, .050)], .004), (0, .001, 0), (1, 0, 0), (0, 0, 1), .036, .006)
def hmalla(p):  # dos salidas grandes con malla de rombos
    C = suave([(.16, .125), (.60, .150), (.52, .345), (.24, .375)], .035); I = suave(encoge([(.16, .125), (.60, .150), (.52, .345), (.24, .375)], .86), .028); plana(p, 'dark', encoge(C, .95), .0025); marco(p, C, z=.015, hueco=I); malla_rombos(p, encoge(C, .90), z=.010)
def hresistencia(p):  # salida central grande, con repisa delante y guías a lo largo
    C = [(.06, 0), (.06, .300), (.52, .215), (.52, 0)]; w = lambda x: lerp(.300, .215, (x - .06) / .46); plana(p, 'dark', C, .0025, bisel=.0008)
    p.loft('kit', [[(x, w(x) - .004, -.004), (x, w(x) - .004, .030 * e), (x, w(x) + .006, .030 * e + .002), (x, w(x) + .034, -.004)] for x, e in [(lerp(.05, .555, i / 14), .35 + .65 * smooth(0, .3, i / 14)) for i in range(15)]])
    bulto(p, .515, .66, 0, .262, lambda x, y: .034 * (1 - smooth(.515, .655, x)) * (1 - smooth(.212, .256, y)) - .004 * smooth(.625, .66, x) - .004 * smooth(.235, .262, y), 12, 22); p.loft('dark', [[(.514, y, -.004), (.514, y, .031), (.511, y, .031), (.511, y, -.004)] for y in (0, .07, .14, .212)])
    for k in range(3): y = .052 + k * .066; p.loft('kit', [[(x, y * (1.28 - .5 * (x - .06)) - .003, -.003), (x, y * (1.28 - .5 * (x - .06)) - .002, z), (x, y * (1.28 - .5 * (x - .06)) + .002, z), (x, y * (1.28 - .5 * (x - .06)) + .003, -.003)] for x, z in [(lerp(.085, .512, i / 10), .006 + .022 * smooth(0, .6, i / 10)) for i in range(11)]])
def htrompetas(p):  # ocho trompetas de admisión asomando por una ventana del capó
    C = suave([(.10, -.150), (.52, -.150), (.52, .150), (.10, .150)], .045); plana(p, 'dark', encoge(C, .96), .003); marco(p, C, z=.017, hueco=suave([(.126, -.124), (.494, -.124), (.494, .124), (.126, .124)], .030))
    for i in range(4):
        for s in (-1, 1):
            x, y = .172 + i * .092, s * .060; R = [(.0, .024), (.35, .024), (.62, .026), (.82, .031), (.94, .038), (1., .043)]; r = lambda t: next(lerp(a[1], b[1], (t - a[0]) / (b[0] - a[0])) for a, b in zip(R, R[1:]) if t <= b[0] + 1e-9)
            p.tubo('metal', [(x, y, .002 + .060 * t) for t in [k / 10 for k in range(11)]], r, 20, False); p.tubo('metal', [(x, y, .002 + .060 * t) for t in [k / 10 for k in range(11)]], lambda t: r(t) - .003, 20, False); p.loft('dark', [[(x + .0255 * math.cos(a), y + .0255 * math.sin(a), z) for a in [k / 16 * 2 * PI for k in range(16)]] for z in (.020, .022)])
    for x, y in ((.113, .137), (.507, .137), (.31, .137)): [p.tornillo((x, s * y, .017), (0, 0, 1), .006, .004) for s in (-1, 1)]
def hflechas(p):  # cuatro escalones en flecha con salida de aire detrás
    for i in range(4):
        x = .12 + i * .135; b = .34 - i * .028; f = lambda y: x + .30 * y * .55
        p.loft('kit', [[(f(y) + .114, y, -.010), (f(y) + .106, y, .003), (f(y) + .060, y, .006 + .012 * e), (f(y) + .010, y, .028 * e), (f(y), y, .027 * e), (f(y) + .004, y, .021 * e - .001), (f(y) + .060, y, -.010)] for y, e in [(b * k / 14, 1 - .70 * smooth(.74, 1, k / 14)) for k in range(15)]])
        p.loft('dark', [[(f(y) - .020, y, -.003), (f(y) - .020, y, .0022), (f(y) + .030, y, .0026), (f(y) + .030, y, -.003)] for y in [b * .93 * k / 10 for k in range(11)]])


# ---------- techos. Con `libre`, lo que pasa de esa altura va recto y lo de debajo baja hasta la chapa ----------
def patas(p, X, y, z, mat='negro'):
    for x in X: p.loft(mat, [[(x - a, y - b, h), (x + a, y - b, h), (x + a, y + b, h), (x - a, y + b, h)] for h, a, b in ((-.003, .032, .020), (.008, .030, .018), (.016, .016, .010), (z, .013, .008))])
def tbaca(p):  # cesta de aventura de tubo
    z, A = .060, .46; R = suave([(.05, -A), (.95, -A), (.95, A), (.05, A)], .09, 5)
    for h in (z, z + .085): p.tubo('kit', [(x, y, h) for x, y in R + R[:2]], .011, 10, False)
    for i in range(14): x, y = [(.05, -.30), (.05, 0), (.05, .30), (.95, -.30), (.95, 0), (.95, .30), (.20, A), (.40, A), (.60, A), (.80, A), (.20, -A), (.40, -A), (.60, -A), (.80, -A)][i]; p.tubo('kit', [(x, y, z), (x, y, z + .085)], .0075, 8)
    for i in range(9): x = .12 + i * .095; p.loft('negro', [[(x - .019, y, z - .004), (x + .019, y, z - .004), (x + .016, y, z + .006), (x - .016, y, z + .006)] for y in (-A, A)])
    for y in (-.38, .38): patas(p, (.17, .83), y, z); p.tubo('negro', [(.08, y, z - .008), (.92, y, z - .008)], .009, 8)
def ttabla(p):  # tabla de surf con dos barras, cinchas y quillas
    zb = .060
    for x in (.24, .84): p.loft('negro', [[(x - .030, y, zb), (x - .016, y, zb + .012), (x + .016, y, zb + .012), (x + .030, y, zb), (x + .014, y, zb - .010), (x - .014, y, zb - .010)] for y in (-.46, .46)]); patas(p, (x,), -.42, zb); patas(p, (x,), .42, zb)
    w = lambda t: .205 * (math.sin(PI * clamp(t) ** .78) ** .62) + .004; L = 1.50; z0 = zb + .018; S = []
    for i in range(41): t = i / 40; x = -.20 + L * t; k = w(t); c = .075 * smooth(.62, 1, t) ** 1.6 + .018 * (1 - smooth(0, .2, t)); g = .006 + .040 * min(1, k / .12); S.append([(x, k * a, z0 + c + g * b) for a, b in ((0, 0), (.55, .0), (.86, .12), (1, .46), (.90, .82), (.55, .98), (0, 1.04), (-.55, .98), (-.90, .82), (-1, .46), (-.86, .12), (-.55, .0))])
    p.loft('kit', S); p.loft('negro', [[(x, a, z + b) for a, b in ((-.006, -.001), (.006, -.001), (.006, .0015), (-.006, .0015))] for x, z in [(s[6][0], s[6][2]) for s in S[3:38]]])
    for x in (.24, .84): t = (x + .20) / L; k = w(t); g = .046; p.tubo('negro', [(x, y, z) for y, z in ((-k - .020, zb + .008), (-k - .006, z0 + g * .5), (-k * .88, z0 + g * .86), (-k * .5, z0 + g * 1.04), (0, z0 + g * 1.10), (k * .5, z0 + g * 1.04), (k * .88, z0 + g * .86), (k + .006, z0 + g * .5), (k + .020, zb + .008))], .0055, 6)
    for y, s in ((0, 1), (-.085, .8), (.085, .8)): p.placa('negro', suave([(-.13 * s - .03, .04), (-.02, .04), (-.055, .060 + .10 * s), (-.085, .065 + .10 * s)], .012), (0, y, z0 + .010), (1, 0, 0), (0, 0, 1), .006, .002)
def tfocos(p):  # cuatro focos redondos sobre una barra
    zb = .062; p.tubo('negro', [(.10, y, zb) for y in (-.44, 0, .44)], .013, 10); [patas(p, (.10,), y, zb) for y in (-.40, .40)]
    for y in (-.315, -.105, .105, .315):
        o = lambda r, x: [(x, y + r * math.cos(a), zb + .083 + r * math.sin(a)) for a in [k / 24 * 2 * PI for k in range(24)]]
        p.loft('negro', [o(.030, .045), o(.056, .058), (o(.070, .088)), o(.074, .122), o(.074, .140), o(.067, .140), o(.065, .130)], (True, False)); p.loft('luz', [o(.0655, .130), o(.060, .134), o(.030, .138)]); p.tubo('metal', [(.1405, y + .0705 * math.cos(a), zb + .083 + .0705 * math.sin(a)) for a in [k / 24 * 2 * PI for k in range(25)]], .0035, 6, False); p.loft('negro', [[(.085, y - .012, h), (.115, y - .012, h), (.115, y + .012, h), (.085, y + .012, h)] for h in (zb, zb + .016)])
def tquillas(p):  # cinco quillas bajas que recorren el techo, más altas hacia atrás
    for y, k, x1 in ((0, 1, .92), (.17, .88, .86), (.34, .76, .80)): p.placa('kit', suave([(0, -.004), (x1, -.004), (x1 * .62, .020 * k), (.16, .052 * k), (-.010, .060 * k)], .010), (0, y, 0), (1, 0, 0), (0, 0, 1), .009, .003); p.loft('kit', [[(x, y - w, -.004), (x, y - w * .5, .005 * (w > .006)), (x, y + w * .5, .005 * (w > .006)), (x, y + w, -.004)] for x, w in [(lerp(-.012, x1 + .01, i / 12), .004 + .014 * min(1, smooth(0, .12, i / 12), smooth(0, .12, 1 - i / 12))) for i in range(13)]])
def tconducto(p):  # toma ancha de rally con tres lamas en la boca
    w = lambda x: lerp(.120, .215, smooth(.02, .50, x)); h = lambda x, y: .078 * smooth(-.02, .44, x) * (1 - smooth(w(x) * .80, w(x), y)) - .0062 * max(smooth(w(x) * .90, w(x) * 1.05, y), 1 - smooth(0, .07, x))
    bulto(p, 0, .50, 0, .245, h, 30, 34); f = lambda y: h(.50, y); boca(p, .485, 0, .198, f, 1, 18); labio(p, .50, 0, .206, f, 1, n=24)
    for z, b in ((.022, .186), (.040, .180), (.058, .172)): p.loft('negro', [[(.470, y, z + .010), (.498, y, z + .002), (.499, y, z - .001), (.470, y, z + .006)] for y in (0, b / 2, b)])


# ---------- aletas: la parte ancha va por encima de la rueda y se recoge hacia las puntas ----------
def sobre(a=.60, b=1., u0=.03, u1=.36, v0=.52, v1=.95): return lambda u: lerp(a, b, smooth(u0, u1, u) * (1 - smooth(v0, v1, u)))
def acaja(p):  # cajón de turismos de los ochenta: cara plana y canto vivo arriba
    moldura(p, [(-.008, .134), (.010, .130), (.036, .118), (.046, .108), (.049, .096), (.050, .010), (.046, .001), (.036, -.004), *DENTRO], sobre(.56), 60, r=.003)
def acapas(p):  # tres hojas superpuestas, cada una más salida
    w = sobre(.58); moldura(p, [(-.008, .138), (.008, .134), (.014, .126), (.014, .094), (.030, .088), (.034, .080), (.034, .052), (.049, .046), (.053, .036), (.052, .006), (.045, -.002), (.036, -.004), *DENTRO], w, 60)
def aremaches(p):  # ensanche montado sobre la chapa, con pestaña y tornillos a la vista
    w = sobre(.64); moldura(p, [(-.007, .138), (.006, .136), (.009, .130), (.009, .100), (.022, .092), (.043, .066), (.054, .034), (.055, .008), (.048, -.001), (.038, -.004), *DENTRO], w, 60)
    for i in range(10): u = .18 + i * .064; p.tornillo((PASO * u, -.0085, .117 * w(u)), (0, -1, 0), .0068, .006)
def apersiana(p):  # cinco lamas de salida de aire justo encima de la rueda
    w = sobre(.58); S = lambda b: .030 * (1 - smooth(.030, .130, b)) + .018; moldura(p, [(-.008, .140), (.010, .136), (.018, .126), (.024, .100), (.036, .060), (.046, .032), (.048, .008), (.042, -.001), (.034, -.004), *DENTRO], w, 60)
    for i in range(6):
        x = PASO * .36 + i * .052; C = suave([(-.019, .046), (.013, .046), (.013, .116), (-.019, .116)], .006, 1); o = lambda b: lerp(.041, .0205, (b - .046) / .070); k = math.hypot(1, .0205 / .070); n = .0205 / .070 / k
        p.placa('dark', [(a, (b - .046) * k) for a, b in C], (x, -o(.046) - .0012, .046), (1, 0, 0), (0, n, 1 / k), .003, .0006); p.loft('kit', [[(x - .020, -o(b) + .002, b), (x + .016, -o(b) - .013, b), (x + .018, -o(b) - .010, b), (x + .018, -o(b) + .002, b)] for b in (.043, .070, .095, .119)])
def abranquias(p):  # cortes inclinados detrás de la rueda y una hoja saliente arriba
    w = lambda u: lerp(.56, 1, smooth(.02, .17, u) * (1 - smooth(.52, .95, u))); moldura(p, [(-.008, .136), (.008, .131), (.017, .118), (.022, .070), (.036, .040), (.044, .022), (.043, .005), (.034, -.004), *DENTRO], w, 60)
    o = lambda b: lerp(.0335, .0180, (b - .046) / .066); q = .0155 / .066; k = math.hypot(1, q); e = (0, q / k, 1 / k)   # la cara por donde van, que cae hacia arriba
    for i in range(4): x = PASO * .185 + i * .046; p.placa('dark', suave([(0, 0), (.018, 0), (.028, .060), (.010, .060)], .005, 1), (x, -o(.048) - .001, .048), (1, 0, 0), e, .003, .0008); p.loft('kit', [[(x + a - .006, -o(b) + .002, b), (x + a - .004, -o(b) - .011, b), (x + a, -o(b) - .011, b), (x + a + .004, -o(b) + .002, b)] for a, b in ((-.003, .046), (.002, .078), (.008, .110))])
def aalerin(p):  # ensanche limpio con un alerín que recorre la parte de arriba
    w = sobre(.60); moldura(p, [(-.008, .124), (.006, .120), (.014, .110), (.026, .076), (.040, .044), (.047, .022), (.045, .005), (.036, -.004), *DENTRO], w, 60)
    n = 30; p.loft('kit', [[(PASO * u, -(.008), .098), (PASO * u, -(.016 + .036 * e), .104 + .020 * e), (PASO * u, -(.018 + .036 * e), .101 + .020 * e), (PASO * u, -(.014), .088)] for u, e in [(lerp(.27, .73, i / n), min(1, smooth(0, .22, i / n), smooth(0, .22, 1 - i / n))) for i in range(n + 1)]])


# ---------- llantas ----------
def aro(p, mat='plata', canto=None, fondo=.868):
    vuelta(p, canto or mat, [(1., -.012), (.995, 0), (.975, .0), (.955, -.014), (.940, -.040), (.935, -.040), (.935, -.060), (1., -.060)], 96); vuelta(p, mat, [(.945, -.030), (.925, -.050), (fondo, -.160), (fondo + .02, -.166), (.96, -.166), (.96, -.040)], 96)
def buje(p, r, z, mat='plata', n=5, rt=None):
    vuelta(p, mat, [(0.001, z), (r * .80, z), (r, z - .018), (r * 1.06, -.158), (0.001, -.158)], 48); vuelta(p, 'negro', [(.001, z + .010), (.070, z + .010), (.082, z), (.082, z - .01), (.001, z - .01)], 32)
    for k in range(n): a = (k + .5) / n * 2 * PI; c = (math.cos(a) * (rt or r * .68), math.sin(a) * (rt or r * .68)); [p.loft(m, [[(c[0] + R * math.cos(t), c[1] + R * math.sin(t), h) for t in [q / 6 * 2 * PI for q in range(6)]] for h, R in L]) for m, L in (('negro', ((z - .004, .030), (z + .0015, .030))), ('acero', ((z, .020), (z + .012, .020), (z + .016, .015))))]
def radio(p, n, sec, mat='plata', m=12, r0=.14, r1=.925, giro=lambda t: 0., fase=0., g=.045):
    """`n` radios iguales. `sec(t)`: (medio ancho, altura de la cara, chaflán) del buje (0) al aro (1)."""
    for k in range(n):
        S = []
        for i in range(m + 1):
            t = i / m; r = lerp(r0, r1, t); w, z, c = sec(t); a = (k + fase) / n * 2 * PI + giro(t); u, v = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a)); S.append([(u[0] * r + v[0] * b, u[1] * r + v[1] * b, h) for b, h in ((-w, z - g), (-w, z - c), (-w + c, z), (w - c, z), (w, z - c), (w, z - g))])
        p.loft(mat, S, angulo=28)
def lpalas(p):  # diez palas rectas con la cara plana
    aro(p); buje(p, .20, -.040); radio(p, 10, lambda t: (lerp(.040, .058, t ** 1.4), lerp(-.046, -.030, t) - .016 * math.sin(PI * t), .010))
def lhelice(p):  # siete radios curvados que se montan unos en otros
    aro(p, 'plomo', 'cromo'); buje(p, .21, -.036, 'plomo'); radio(p, 7, lambda t: (lerp(.050, .092, t) - .022 * math.sin(PI * t), lerp(-.044, -.030, t) - .020 * math.sin(PI * t), .014), 'plomo', 16, giro=lambda t: .62 * t ** 1.3)
def lhendida(p):  # cinco radios anchos abiertos por el medio, con el fondo negro
    aro(p); buje(p, .22, -.034)
    for s in (-1, 1): radio(p, 5, lambda t: (lerp(.034, .030, t), lerp(-.040, -.026, t) - .012 * math.sin(PI * t), .008), giro=lambda t: s * lerp(.16, .135, t))
    radio(p, 5, lambda t: (.060, lerp(-.072, -.060, t), .004), 'negro', 8, .16, .90, g=.030); radio(p, 5, lambda t: (.085, -.030, .010), m=3, r0=.80, r1=.935)
def laspas(p):  # tres aspas anchas con una ventana en cada una
    aro(p, 'blanco'); buje(p, .22, -.036, 'blanco')
    for k in range(3):
        a = k / 3 * 2 * PI; f = lambda r, d: (r * math.cos(d), r * math.sin(d)); q = lambda P: [f(r, d) for r, d in P]; borde = [(.17, -.80)] + [(lerp(.20, .93, t), -lerp(.80, .34, smooth(0, .8, t))) for t in [i / 8 for i in range(9)]] + [(.93, d) for d in (-.22, -.11, 0, .11, .22)] + [(lerp(.20, .93, t), lerp(.80, .34, smooth(0, .8, t))) for t in [1 - i / 8 for i in range(9)]] + [(.17, .80)]
        p.placa('blanco', q(borde), (0, 0, -.064), (math.cos(a), math.sin(a), 0), (-math.sin(a), math.cos(a), 0), .050, .010, [suave(q([(.40, -.20), (.60, -.20), (.80, -.17), (.80, .17), (.60, .20), (.40, .20)]), .040)])
def lpanal(p):  # malla de celdas de seis lados
    aro(p, 'plata', 'cromo'); buje(p, .20, -.040, 'plomo'); n = 14; R = (.19, .36, .52, .71, .94); z = lambda r: -.050 - .018 * math.sin(PI * clamp((r - .19) / .75)); N = lambda j, k: (R[j] * math.cos((k + (j // 2 % 2) * .5) / n * 2 * PI), R[j] * math.sin((k + (j // 2 % 2) * .5) / n * 2 * PI), z(R[j]))
    def barra(a, b, w=.017):
        d = (Vector(b) - Vector(a)).normalized(); s = Vector((-d.y, d.x, 0)).normalized(); e = d * .012; p.loft('plomo', [[tuple(o + s * x + Vector((0, 0, h))) for x, h in ((-w, -.040), (-w, -.006), (-w + .006, 0), (w - .006, 0), (w, -.006), (w, -.040))] for o in (Vector(a) - e, Vector(b) + e)], angulo=28)
    for k in range(n): barra(N(0, k), N(1, k)); barra(N(1, k), N(2, k)); barra(N(1, k), N(2, k - 1)); barra(N(2, k), N(3, k)); barra(N(3, k), N(4, k)); barra(N(3, k), N(4, k + 1))
def lacero(p):  # rueda de acero de rally con agujeros redondos
    aro(p, 'blanco'); n = 48; cir = lambda R, x=0., y=0., m=n: [(x + R * math.cos(k / m * 2 * PI), y + R * math.sin(k / m * 2 * PI)) for k in range(m)]; H = [cir(.088, .655 * math.cos(k / 10 * 2 * PI), .655 * math.sin(k / 10 * 2 * PI), 22) for k in range(10)]
    p.placa('blanco', cir(.90), (0, 0, -.086), (1, 0, 0), (0, 1, 0), .030, .010, H, 1); vuelta(p, 'blanco', [(.34, -.075), (.37, -.052), (.47, -.052), (.50, -.075), (.50, -.09), (.34, -.09)], 64); buje(p, .30, -.050, 'blanco', rt=.205)


# ---------- qué es cada una ----------
# largo: lo que ocupa a lo largo; sitio: 0 pegada al parabrisas (o al final del techo) y 1, al morro (o al parabrisas); espejo: está dibujada media pieza; libre: altura desde la que ya no sigue la chapa; recta: no hace falta cortarla en cuadros
CAPOS = {hcobra: dict(largo=.80, sitio=.15, espejo=1), hfosas: dict(largo=.63, sitio=.55, espejo=1), hmalla: dict(largo=.72, sitio=.5, espejo=1), hresistencia: dict(largo=.68, sitio=.5, espejo=1), htrompetas: dict(largo=.62, sitio=.45, recta=1), hflechas: dict(largo=.72, sitio=.4, espejo=1)}
TECHOS = {tbaca: dict(recta=1, largo=1., sitio=.5, libre=.045), ttabla: dict(recta=1, largo=1.08, sitio=.5, libre=.045), tfocos: dict(recta=1, largo=.16, sitio=1, libre=.045), tquillas: dict(largo=.94, sitio=.3, espejo=1), tconducto: dict(largo=.52, sitio=1, espejo=1)}
ALETAS = [acaja, acapas, aremaches, apersiana, abranquias, aalerin]
LLANTAS = {lpalas: dict(n=10), lhelice: dict(n=7), lhendida: dict(n=5), laspas: dict(n=3), lpanal: dict(n=14), lacero: dict(n=10)}
