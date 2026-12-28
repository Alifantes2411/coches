"""Texturas propias, generadas por código y compartidas por todos los coches.

- `detalle`: atlas de 2048 con teselas de 256 (plásticos con grano, cuero, telas, moqueta, goma, metales, fibra, mallas, radiador…),
  más matrículas, emblemas, relojes y pantallas. Una sola llamada de dibujo por pieza para todo lo que no es pintura, vidrio ni luz.
- `pintura`: escama metálica (normal de la base) y piel de naranja (normal del barniz), repetibles.
- `neumatico`: cuatro gomas (calle, sport, tierra, clásico) en bandas; repite a lo largo.
- `cristal`: serigrafía de puntos del borde. `lente`: estrías y prismas de faros y pilotos. `desgaste`: arañazos, imprimación, chapa y suciedad.

Las teselas se aplican con coordenadas en metros dobladas dentro de su casilla (como un espejo), así nunca asoma la vecina.
El color propio de cada coche (tela, pinza, tapa del motor) va en el color de vértice, que además lleva la oclusión ambiental."""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import gaussian_filter

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.abspath(os.path.join(AQUI, '..', '..'))
LADO, TES, ORLA = 2048, 256, 12
UTIL = TES - 2 * ORLA


def rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def lin(h):
    c = np.array(rgb(h) if isinstance(h, str) else h, float) / 255
    return tuple(np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4))


def fuente(px, peso='normal'):
    """Barlow Condensed, la letra del juego (OFL)."""
    return ImageFont.truetype(os.path.join(RAIZ, 'src/assets/fuentes', 'barlow-condensed-latin-700-italic.woff2' if peso == 'cursiva' else 'barlow-condensed-latin-600-normal.woff2'), px)


# ---------------------------------------------------------------- generadores de relieve (n × n, 0..1, en metros de alto aparte)
def ruido(n, s, seed, wrap=False):
    a = np.random.default_rng(seed).normal(size=(n, n))
    a = gaussian_filter(a, s, mode='wrap' if wrap else 'reflect')
    return (a - a.min()) / (np.ptp(a) + 1e-9)


def celdas(n, k, seed, wrap=True):
    """Voronoi: distancia al primer y segundo punto, e índice."""
    from scipy.spatial import cKDTree
    r = np.random.default_rng(seed)
    g = np.stack(np.meshgrid(np.arange(k), np.arange(k)), -1).reshape(-1, 2) + r.uniform(.1, .9, (k * k, 2))
    g = g / k * n
    G = np.concatenate([g + [i * n, j * n] for i in (-1, 0, 1) for j in (-1, 0, 1)]) if wrap else g
    y, x = np.mgrid[0:n, 0:n] + .5
    d, i = cKDTree(G).query(np.stack([x, y], -1).reshape(-1, 2), k=2)
    return d[:, 0].reshape(n, n), d[:, 1].reshape(n, n), (i[:, 0] % len(g)).reshape(n, n)


def norm(h, esc, fuerza=1.):
    """Alturas en metros → mapa de normales. esc: metros por píxel. Eje v hacia arriba (convenio de glTF)."""
    gy, gx = np.gradient(h, esc)
    v = np.stack([-gx * fuerza, gy * fuerza, np.ones_like(h)], -1)
    return v / np.linalg.norm(v, axis=-1, keepdims=True)


N = UTIL
T = np.linspace(0, 1, N, endpoint=False) + .5 / N
UU, VV = np.meshgrid(T, 1 - T)


def _liso(col, r, m=0, ruid=.03, seed=1, h=0.):
    def f(esc):
        k = ruido(N, 6, seed) - .5
        return np.zeros((N, N)) + h * ruido(N, 1.2, seed + 5), np.full((N, N), 1.) + k * .04, np.full((N, N), r) + k * ruid * 2, np.full((N, N), float(m))
    return f, col


def _grano(col, r, k, alto, seed, junto=.55):
    def f(esc):
        a, b, _ = celdas(N, k, seed)
        d = np.clip((b - a) / (N / k * junto), 0, 1)
        h = d ** .8 * (.75 + .25 * ruido(N, 3, seed + 1))
        return h * alto, .86 + .16 * h, r + .10 * (1 - h), np.zeros((N, N))
    return f, col


def _cuero(col, r, seed, k=30, alto=.00022):
    def f(esc):
        a, b, _ = celdas(N, k, seed)
        c, d, _ = celdas(N, k // 3, seed + 3)
        g1, g2 = np.clip((b - a) / (N / k * .5), 0, 1), np.clip((d - c) / (N / k * .9), 0, 1)
        h = .65 * g1 ** .5 + .35 * g2 ** .6
        return h * alto, .80 + .22 * h, r + .16 * (1 - h), np.zeros((N, N))
    return f, col


def _tela(col, r, k, seed, alto=.00035, sarga=0):
    def f(esc):
        x, y = UU * k, VV * k
        i, j = np.floor(x), np.floor(y)
        sobre = ((i + j * (1 if not sarga else 1)) % (2 if not sarga else 4)) < (1 if not sarga else 2)
        fx, fy = x - i - .5, y - j - .5
        h = np.where(sobre, np.cos(fy * np.pi) ** .7 * (.75 + .25 * np.cos(fx * np.pi)), np.cos(fx * np.pi) ** .7 * (.75 + .25 * np.cos(fy * np.pi)))
        z = ruido(N, 1, seed)
        t = np.random.default_rng(seed).uniform(.88, 1.08, (k + 1, k + 1))[j.astype(int), i.astype(int)]
        return (h + .25 * z) * alto, (.62 + .40 * h) * t * (.94 + .12 * z), np.full((N, N), r), np.zeros((N, N))
    return f, col


def _moqueta(col, seed):
    def f(esc):
        a = ruido(N, 1.1, seed) * .6 + ruido(N, 2.6, seed + 1) * .4
        a = (a - a.min()) / np.ptp(a)
        return a * .0011, .45 + .85 * a, np.full((N, N), .97), np.zeros((N, N))
    return f, col


def _bajos(col, seed):
    def f(esc):
        a = ruido(N, 5, seed) * .5 + ruido(N, 2, seed + 1) * .5
        d = ruido(N, 26, seed + 2)
        return a * .0016, .70 + .5 * a + .35 * d ** 3, .86 + .1 * a, np.zeros((N, N))
    return f, col


def _cepillado(col, r, seed, m=.95, alto=.00003, eje=0):
    def f(esc):
        g = np.random.default_rng(seed).normal(size=(N, N))
        a = gaussian_filter(g, (.6, 28) if eje == 0 else (28, .6), mode='wrap')
        a = (a - a.min()) / np.ptp(a)
        return a * alto, .86 + .24 * a, r + .16 * (a - .5), np.full((N, N), m)
    return f, col


def _fundido(col, r, m, seed, alto=.0004, mancha=0.):
    def f(esc):
        a = ruido(N, 1.6, seed) * .6 + ruido(N, 4, seed + 1) * .4
        d = ruido(N, 18, seed + 2)
        return a * alto, .80 + .30 * a - mancha * d ** 2, r + .12 * a + mancha * .3 * d, np.full((N, N), m) - mancha * d * .5
    return f, col


def _carbono(col):
    def f(esc):
        k = 16
        x, y = UU * k, VV * k
        i, j = np.floor(x), np.floor(y)
        s = ((i + j) % 4) < 2
        fx, fy = x - i, y - j
        hebra = np.where(s, np.sin(fy * np.pi * 6) * .5 + .5, np.sin(fx * np.pi * 6) * .5 + .5)
        # cada mechón mira hacia un lado: ese es el brillo a cuadros de la fibra
        incl = np.where(s, (fx - .5), (fy - .5))
        h = (.5 - incl ** 2) * .00016
        return h, np.where(s, 1.35, .60) * (.85 + .25 * hebra), np.where(s, .30, .42), np.full((N, N), .25)
    return f, col


def _malla(col, k=12, hueco='#020202'):
    """Rejilla de rombos con agujeros oscuros: gradas finas, altavoces, tomas de aire."""
    def f(esc):
        a, b = (UU + VV) * k, (UU - VV) * k
        d = np.maximum(abs(a % 1 - .5), abs(b % 1 - .5)) * 2
        al = np.clip((d - .62) / .10, 0, 1)
        h = al * np.sqrt(np.clip(1 - ((d - .85) / .24) ** 2, 0, 1)) * .0012
        return h, .10 + .95 * al, .95 - .5 * al, np.zeros((N, N))
    return f, col


def _panal(col, k=9):
    def f(esc):
        r = 1 / k / np.sqrt(3)
        q, p = np.meshgrid(np.arange(-1, int(1 / (1.5 * r)) + 3), np.arange(-1, k + 2))
        C = np.stack([q.ravel() * 1.5 * r, (p.ravel() + .5 * (q.ravel() % 2)) / k], 1)
        from scipy.spatial import cKDTree
        d, _ = cKDTree(C).query(np.stack([UU, VV], -1).reshape(-1, 2), k=2)
        e = ((d[:, 1] - d[:, 0]) * k).reshape(N, N)
        al = np.clip((.30 - e) / .10, 0, 1)
        return al * .0015, .10 + .95 * al, .95 - .55 * al, np.zeros((N, N))
    return f, col


def _radiador(col):
    def f(esc):
        n = 9
        y = (VV * n) % 1
        tubo = np.clip((.16 - abs(y - .5) ) / .05, 0, 1)
        z = abs(((UU * 46 + np.where(VV * n % 2 < 1, 0, .5)) % 1) - .5) * 2
        h = np.where(tubo > .5, .0010, z * .0006)
        return h, .28 + .62 * tubo + .38 * z * (1 - tubo), .55 - .15 * tubo, np.full((N, N), .6)
    return f, col


def _estrias(col, r, k, m=1, alto=.0012, eje=0):
    """Reflector con facetas verticales (faros de los 90 y 2000)."""
    def f(esc):
        t = (UU if eje == 0 else VV) * k % 1
        h = np.sin(t * np.pi) * alto
        return h, .82 + .2 * np.sin(t * np.pi), np.full((N, N), r), np.full((N, N), float(m))
    return f, col


def _prismas(col, r, k, m=0, alto=.0010):
    def f(esc):
        x, y = UU * k % 1 - .5, VV * k % 1 - .5
        h = np.clip(1 - (x ** 2 + y ** 2) * 2.6, 0, 1) ** .8
        return h * alto, .70 + .34 * h, np.full((N, N), r), np.full((N, N), float(m))
    return f, col


def _disco(col):
    """Disco de freno: u = radio, v = vuelta. Marcas de giro y tono azulado por el calor."""
    def f(esc):
        g = np.random.default_rng(3).normal(size=N)
        a = gaussian_filter(g, .8, mode='wrap')
        b = gaussian_filter(g, 7, mode='wrap')
        a, b = (a - a.min()) / np.ptp(a), (b - b.min()) / np.ptp(b)
        q = np.repeat((.65 * a + .35 * b)[None], N, 0) * (.95 + .1 * ruido(N, 20, 4))
        return q * .00009, .74 + .36 * q, .30 + .16 * q, np.full((N, N), .96)
    return f, col


def _etiqueta():
    def f(esc):
        im = Image.new('L', (N, N), 26)
        d = ImageDraw.Draw(im)
        d.rectangle((0, 40, N, 150), fill=205)
        d.text((N / 2, 74), 'VOLTIA', font=fuente(58), fill=30, anchor='mm')
        d.text((N / 2, 120), '12V 60Ah 540A(EN)', font=fuente(24), fill=40, anchor='mm')
        for i in range(4):
            d.rounded_rectangle((16 + i * 53, 164, 58 + i * 53, 206), 6, outline=190, width=2)
            d.text((37 + i * 53, 185), '!+–i'[i], font=fuente(34), fill=200, anchor='mm')
        return np.zeros((N, N)), np.asarray(im, float) / 255 * 1.0, np.full((N, N), .42), np.zeros((N, N))
    return f, '#ffffff'


# tesela: (generador, metros que cubre)
TESELAS = {
    'mate': (_liso('#151516', .92, seed=2), .10), 'satin': (_liso('#0e0e0f', .50, seed=3, h=.00002), .10), 'brillo': (_liso('#060607', .07, seed=4, ruid=.01), .10), 'hueco': (_liso('#030303', .97, seed=5), .10),
    'grano': (_grano('#2a2b2f', .62, 62, .00020, 11), .096), 'grano_ext': (_grano('#1a1b1c', .60, 52, .00028, 12), .100), 'grano_claro': (_grano('#b9b9b9', .60, 62, .00018, 13), .096),
    'cuero_negro': (_cuero('#202022', .46, 21, 42, .00026), .110), 'cuero': (_cuero('#bcbcbc', .46, 22, 42, .00026), .110), 'perforado': (None, .110),
    'tela_negra': (_tela('#303136', .92, 46, 31, .0005), .110), 'tela': (_tela('#c2c2c2', .92, 46, 32, .0005), .110), 'sarga': (_tela('#c2c2c2', .90, 40, 33, .0005, sarga=1), .110), 'cinta': (_tela('#1a1a1c', .74, 20, 34, .0004), .048),
    'moqueta': (_moqueta('#303136', 41), .120), 'techo': (_tela('#b4b1a8', .95, 58, 42, .00022), .160), 'goma': (_fundido('#111112', .72, 0, 43, .00006), .060), 'bajos': (_bajos('#191919', 44), .26),
    'carbono': (_carbono('#17181a'), .048), 'cromo': (_liso('#dadddf', .055, 1, .01, 51), .10), 'cepillado': (_cepillado('#a9adb2', .34, 52), .070), 'fundido': (_fundido('#9a9da1', .50, .85, 53), .080),
    'acero': (_cepillado('#83878b', .44, 54, .9, .00002), .080), 'hierro': (_fundido('#5a4c42', .66, .7, 55, .0005, .5), .090), 'disco': (_disco('#a7a9ab'), 1.), 'escape': (_cepillado('#b5ab9c', .27, 56, 1, .00002, 1), .10),
    'reflector': (_liso('#e6e9ec', .20, .85, .01, 57), .10), 'estriado': (_estrias('#e2e5e9', .14, 14), .080), 'difusor': (_prismas('#eef0f2', .22, 12, 0), .050), 'reflectante': (_prismas('#ffffff', .16, 16, 0, .0008), .050),
    'malla': (_malla('#2a2b2d'), .080), 'panal': (_panal('#26272a'), .085), 'radiador': (_radiador('#6b6f73'), .100), 'altavoz': (_prismas('#101011', .6, 18, 0, -.0008), .056), 'etiqueta': (_etiqueta(), .20),
    'claro': (_liso('#f4f4f4', .34, seed=61, ruid=.02), .10), 'claro_mate': (_liso('#f4f4f4', .62, seed=62, ruid=.05), .10), 'metal_claro': (_liso('#d2d4d6', .28, .9, .02, 63), .10), 'espejo': (_liso('#eceff1', .015, 1, 0, 64), .10),
}


def _perf(esc):
    h0 = _cuero('#000', .5, 23)[0](esc)
    k = 18
    x, y = (UU * k + .5 * (np.floor(VV * k) % 2)) % 1 - .5, VV * k % 1 - .5
    d = np.hypot(x, y)
    a = np.clip((d - .15) / .06, 0, 1)
    return h0[0] * a - (1 - a) * .0008, h0[1] * (.10 + .90 * a), h0[2], h0[3]


TESELAS['perforado'] = ((_perf, '#bcbcbc'), .110)
ORDEN = list(TESELAS)
POR = LADO // TES

# acabado que piden las piezas → (tesela, tinte sRGB o None)
ACABADOS = {
    'goma': ('goma', None), 'junta': ('hueco', None), 'plastico': ('grano_ext', None), 'negro': ('satin', None), 'negro_brillo': ('brillo', None),
    'plastico_int': ('grano', None), 'salpicadero': ('grano', None), 'gris_int': ('claro_mate', '#85878b'), 'techo_int': ('techo', None), 'tarjeta': ('grano', None),
    'tapiceria': ('tela_negra', None), 'asiento': ('tela', '#3a7f86'), 'cuero_negro': ('cuero_negro', None), 'costura': ('claro_mate', '#8f8c84'), 'moqueta': ('moqueta', None), 'cinturon': ('cinta', None),
    'cromo': ('cromo', None), 'reflector': ('reflector', None), 'parabola': ('claro', '#c6ccd1'), 'lampara_clara': ('claro', '#dde4ea'), 'lampara_media': ('metal_claro', '#7d848c'), 'lampara_roja': ('claro', '#94141a'), 'metal_malla': ('metal_claro', '#9aa0a5'), 'lampara_negra': ('satin', None), 'aluminio': ('fundido', None), 'acero': ('acero', None),
    'hierro': ('hierro', None), 'disco': ('disco', None), 'pinza': ('metal_claro', '#5a5d61'), 'pinza_color': ('claro', '#c21a1a'), 'escape': ('escape', None), 'escape_viejo': ('hierro', '#c9bfb4'),
    'bajos': ('bajos', None), 'aislante': ('grano_claro', '#6c6f73'), 'condensador': ('radiador', '#2b2e33'), 'forro': ('bajos', '#a0a0a0'), 'radiador': ('radiador', None), 'motor': ('fundido', '#e6e8ea'), 'motor_negro': ('grano_ext', None), 'motor_color': ('claro', '#a01818'),
    'manguito': ('goma', None), 'bateria': ('etiqueta', None), 'deposito': ('claro', '#dcdcd4'), 'tapon': ('claro', '#d8b21a'), 'azul_tapon': ('claro', '#1f58b0'), 'alta_tension': ('claro', '#e8641a'), 'cobre': ('metal_claro', '#b06a42'),
    'cinta': ('tela', '#b3121a'), 'faldilla': ('claro_mate', '#b3121a'), 'ambar': ('reflectante', '#f07a08'), 'rojo_reflex': ('reflectante', '#a00a0c'), 'blanco_reflex': ('reflectante', '#eef1f3'),
    'espejo': ('espejo', None), 'antena': ('satin', None), 'tuerca': ('cromo', None), 'letra_clara': ('claro', '#e9edf0'), 'letra_oscura': ('claro', '#15171a'), 'llanta_plata': ('metal_claro', '#c9cdd1'), 'puerta_int': ('grano', None), 'faro_espejo': ('cromo', '#dfe9f2'), 'cardan': ('hierro', '#b0b2b5'), 'amortiguador': ('claro', '#c9a21a'), 'muelle': ('claro', '#9a1c1c'),
    'franja2': ('claro', '#d8261c'), 'franja3': ('claro', '#f0b010'), 'ribete': ('claro', '#b3120f'), 'emblema_canto': ('cromo', None), 'caja': ('bajos', None), 'suela': ('cepillado', '#9a9ea2'), 'rejilla': ('malla', None), 'panal': ('panal', None), 'altavoz': ('altavoz', None), 'carbono': ('carbono', None), 'cepillado': ('cepillado', None),
}


def tesela(i):
    return i % POR * TES, i // POR * TES


# dibujos sueltos: x0, y0, x1, y1 en píxeles
_f = (len(ORDEN) + POR - 1) // POR * TES
REC = {}
for _i in range(16):
    REC[f'emblema{_i}'] = (_i % 8 * TES, _f + _i // 8 * TES, _i % 8 * TES + TES, _f + _i // 8 * TES + TES)
_f += 2 * TES
_libre = LADO - _f
assert _libre >= 256, _libre
for _i in range(4):   # media tesela de alto cada cuadro; pantallas al lado
    REC[f'relojes{_i}'] = (_i % 2 * 384, _f + _i // 2 * 128, _i % 2 * 384 + 384, _f + _i // 2 * 128 + 128)
    REC[f'pantalla{_i}'] = (768 + _i * 220, _f, 768 + _i * 220 + 220, _f + 120)
LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-·'
_gw, _gy = 32, _f + 124
for _i, _c in enumerate(LETRAS):
    REC['l' + _c] = (768 + _i % 40 * _gw, _gy, 768 + _i % 40 * _gw + _gw, _gy + 72)
REC['placa'] = (768, _f + 200, 768 + 256, _f + 256)
REC['placa_banda'] = (1030, _f + 200, 1030 + 40, _f + 256)


def recorte(nombre, u, v):
    """u, v en 0..1 (v hacia arriba) dentro de un dibujo → coordenadas de la textura (glTF: origen arriba)."""
    x0, y0, x1, y1 = REC[nombre]
    return np.stack([(x0 + 1.5 + (x1 - x0 - 3) * np.asarray(u)) / LADO, (y1 - 1.5 - (y1 - y0 - 3) * np.asarray(v)) / LADO], -1)


def doblar(nombre, m):
    """Coordenadas en metros (…, 2) → dentro de la tesela, rebotando en los bordes."""
    i = ORDEN.index(nombre)
    x0, y0 = tesela(i)
    t = np.asarray(m, float) / TESELAS[nombre][1]
    t = 1 - abs((t % 2) - 1)
    return np.stack([(x0 + ORLA + t[..., 0] * UTIL) / LADO, (y0 + ORLA + (1 - t[..., 1]) * UTIL) / LADO], -1)


def en_tesela(nombre, u, v):
    """u, v en 0..1 recorriendo la tesela entera una vez."""
    x0, y0 = tesela(ORDEN.index(nombre))
    return np.stack([(x0 + ORLA + np.asarray(u) * UTIL) / LADO, (y0 + ORLA + (1 - np.asarray(v)) * UTIL) / LADO], -1)


def _u8(a):
    return np.uint8(np.clip(np.asarray(a) * 255 + .5, 0, 255))


def _srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)


def atlas(marcas):
    """Color, normal y ORM del atlas de detalle."""
    C = np.zeros((LADO, LADO, 3)) + .08
    O = np.zeros((LADO, LADO, 3)) + [1, .6, 0]
    Nn = np.zeros((LADO, LADO, 3)) + [.5, .5, 1]
    for i, n in enumerate(ORDEN):
        (f, col), esc = TESELAS[n]
        h, alb, r, m = f(esc / UTIL)
        x, y = tesela(i)
        pad = lambda a: np.pad(a, [(ORLA, ORLA), (ORLA, ORLA)] + [(0, 0)] * (a.ndim - 2), 'symmetric')
        c = _srgb(np.array(lin(col)) * alb[..., None])
        nn = norm(h, esc / UTIL) * .5 + .5
        C[y:y + TES, x:x + TES] = pad(c)
        O[y:y + TES, x:x + TES] = pad(np.stack([np.ones_like(r), np.clip(r, .02, 1), np.clip(m, 0, 1)], -1))
        Nn[y:y + TES, x:x + TES] = pad(nn)
    C, O, Nn = (Image.fromarray(_u8(a)) for a in (C, O, Nn))
    c, o = ImageDraw.Draw(C), ImageDraw.Draw(O)
    # emblemas de las marcas (dibujos propios del juego)
    im = Image.open(os.path.join(RAIZ, 'src/assets/marca/emblemas.webp')).convert('RGBA')
    k = im.width // 4
    for i in range(16):
        x0, y0, x1, y1 = REC[f'emblema{i}']
        e = im.crop((i % 4 * k, i // 4 * k, i % 4 * k + k, i // 4 * k + k)).resize((TES, TES), Image.LANCZOS)
        C.paste(rgb('#c9cdd1'), (x0, y0, x1, y1)), C.paste(e.convert('RGB'), (x0, y0), e.split()[3])
        o.rectangle((x0, y0, x1 - 1, y1 - 1), fill=(255, 62, 110))
        g = np.asarray(e.split()[3], float) / 255 * (.4 + .6 * np.asarray(e.convert('L'), float) / 255)
        Nn.paste(Image.fromarray(_u8(norm(gaussian_filter(g, 1.4) * .0009, .084 / TES) * .5 + .5)), (x0, y0))
    for i in range(4):
        _relojes(C, c, o, REC[f'relojes{i}'], i), _pantalla(C, c, o, REC[f'pantalla{i}'], i)
    # letras y chapa de la matrícula
    f = fuente(76)
    x0, y0, x1, y1 = REC['lA']
    fin = REC['l' + LETRAS[-1]][2]
    c.rectangle((x0, y0, min(fin, LADO) - 1, y1 - 1), fill=(229, 231, 229)), o.rectangle((x0, y0, min(fin, LADO) - 1, y1 - 1), fill=(255, 80, 0))
    for ch in LETRAS:
        x0, y0, x1, y1 = REC['l' + ch]
        t = Image.new('L', (120, 110), 0)
        ImageDraw.Draw(t).text((60, 55), ch, font=f, fill=255, anchor='mm')
        b = t.getbbox()
        if ch not in '-·':
            t = t.crop(b).resize((min(_gw - 5, b[2] - b[0]), 64), Image.LANCZOS)
        else:
            t = t.crop(b).resize((14, 8), Image.LANCZOS)
        C.paste((15, 16, 18), ((x0 + x1) // 2 - t.width // 2, (y0 + y1) // 2 - t.height // 2), t)
        h = np.zeros((y1 - y0, _gw))
        a = np.asarray(t, float) / 255
        yy, xx = (y1 - y0) // 2 - t.height // 2, _gw // 2 - t.width // 2
        h[yy:yy + t.height, xx:xx + t.width] = a
        Nn.paste(Image.fromarray(_u8(norm(gaussian_filter(h, 1.2) * .0010, .052 / _gw) * .5 + .5)), (x0, y0))
    q = REC['placa']
    c.rectangle((q[0], q[1], q[2] - 1, q[3] - 1), fill=(229, 231, 229)), o.rectangle((q[0], q[1], q[2] - 1, q[3] - 1), fill=(255, 80, 0))
    q = REC['placa_banda']
    c.rectangle((q[0], q[1], q[2] - 1, q[3] - 1), fill=(18, 48, 140)), o.rectangle((q[0], q[1], q[2] - 1, q[3] - 1), fill=(255, 80, 0))
    for k in range(12):
        a = k * np.pi / 6
        x, y = (q[0] + q[2]) / 2 + 12 * np.cos(a), (q[1] + q[3]) / 2 + 12 * np.sin(a)
        c.ellipse((x - 1.8, y - 1.8, x + 1.8, y + 1.8), fill=(246, 206, 40))
    return C, Nn, O


def _relojes(C, c, o, q, i):
    """Cuadros de instrumentos: 90, 2000, deportivo y digital."""
    x0, y0, x1, y1 = q
    S = 3
    I = Image.new('RGB', ((x1 - x0) * S, (y1 - y0) * S), (8, 9, 11))
    d = ImageDraw.Draw(I)
    W, H = I.size
    blanco, rojo = (232, 234, 236), (232, 62, 30)

    def esfera(cx, cy, R, n, tope, paso, aguja, zona=None, fondo=(14, 15, 18), txt='', num=blanco):
        d.ellipse((cx - R, cy - R, cx + R, cy + R), fill=fondo, outline=(168, 172, 178), width=4)
        for j in range(n * 2 + 1):
            a = np.radians(220 - j * 260 / (n * 2))
            L = .16 if j % 2 == 0 else .09
            k = rojo if zona is not None and j / (n * 2) >= zona else num
            d.line([(cx + R * f * np.cos(a), cy - R * f * np.sin(a)) for f in (.94, .94 - L)], fill=k, width=5 if j % 2 == 0 else 3)
            if j % 2 == 0 and (j // 2) % paso == 0:
                v = j // 2 * tope / n
                d.text((cx + R * .62 * np.cos(a), cy - R * .62 * np.sin(a)), f'{v:g}', font=fuente(int(R * .24)), fill=k, anchor='mm')
        d.text((cx, cy + R * .42), txt, font=fuente(int(R * .17)), fill=(150, 154, 160), anchor='mm')
        a = np.radians(220 - aguja * 260)
        d.line((cx - R * .16 * np.cos(a), cy + R * .16 * np.sin(a), cx + R * .82 * np.cos(a), cy - R * .82 * np.sin(a)), fill=rojo, width=8)
        d.ellipse((cx - R * .13, cy - R * .13, cx + R * .13, cy + R * .13), fill=(32, 33, 36))
    if i == 0:
        d.rounded_rectangle((10, 10, W - 10, H - 10), 40, fill=(12, 13, 15))
        esfera(W * .30, H * .5, H * .42, 9, 180, 1, .03, txt='km/h'), esfera(W * .70, H * .5, H * .42, 7, 7, 1, .13, .88, txt='x1000')
        esfera(W * .08, H * .5, H * .20, 4, 4, 9, .6), esfera(W * .92, H * .5, H * .20, 4, 4, 9, .45)
    elif i == 1:
        esfera(W * .22, H * .52, H * .42, 8, 240, 1, .02, txt='km/h', fondo=(18, 26, 40)), esfera(W * .78, H * .52, H * .42, 8, 8, 1, .11, .8, txt='x1000', fondo=(18, 26, 40))
        d.rounded_rectangle((W * .42, H * .2, W * .58, H * .8), 14, fill=(180, 92, 30))
        for t, y in (('19:42', .36), ('082 314', .58), ('P 1 2 3', .72)):
            d.text((W / 2, H * y), t, font=fuente(int(H * (.15 if y < .4 else .11))), fill=(36, 12, 4), anchor='mm')
    elif i == 2:
        esfera(W * .5, H * .5, H * .46, 9, 9, 1, .11, .83, txt='x1000 rpm', fondo=(226, 226, 220), num=(20, 20, 22))
        esfera(W * .17, H * .54, H * .37, 7, 280, 2, .02, txt='km/h'), esfera(W * .83, H * .54, H * .37, 4, 2, 1, .30, txt='turbo bar')
    else:
        d.rounded_rectangle((6, 6, W - 6, H - 6), 30, fill=(6, 10, 16))
        for cx in (.2, .8):
            for r, k in ((.40, (30, 60, 92)), (.36, (10, 18, 28))):
                d.ellipse((W * cx - H * r, H * .5 - H * r, W * cx + H * r, H * .5 + H * r), fill=k)
            d.arc((W * cx - H * .40, H * .1, W * cx + H * .40, H * .9), 140, 250 if cx < .5 else 210, fill=(70, 190, 240), width=12)
        d.text((W * .2, H * .5), '0', font=fuente(int(H * .34)), fill=blanco, anchor='mm'), d.text((W * .8, H * .5), 'P', font=fuente(int(H * .34)), fill=blanco, anchor='mm')
        d.text((W * .2, H * .72), 'km/h', font=fuente(int(H * .10)), fill=(130, 150, 170), anchor='mm')
        d.polygon([(W * .40, H * .86), (W * .60, H * .86), (W * .53, H * .30), (W * .47, H * .30)], fill=(24, 34, 46))
        d.line((W * .5, H * .84, W * .5, H * .34), fill=(200, 210, 220), width=6)
        d.text((W * .5, H * .18), 'Autonomía 512 km', font=fuente(int(H * .11)), fill=(190, 205, 218), anchor='mm')
    C.paste(I.resize((x1 - x0, y1 - y0), Image.LANCZOS), (x0, y0))
    o.rectangle((x0, y0, x1 - 1, y1 - 1), fill=(255, 60, 0))


def _pantalla(C, c, o, q, i):
    x0, y0, x1, y1 = q
    S = 3
    I = Image.new('RGB', ((x1 - x0) * S, (y1 - y0) * S), (10, 12, 14))
    d = ImageDraw.Draw(I)
    W, H = I.size
    if i == 0:       # radio casete
        d.rounded_rectangle((W * .05, H * .10, W * .95, H * .44), 12, fill=(20, 34, 20))
        d.text((W * .5, H * .27), 'FM1  98.4', font=fuente(int(H * .26)), fill=(110, 226, 120), anchor='mm')
        d.rounded_rectangle((W * .22, H * .52, W * .78, H * .66), 5, fill=(2, 2, 2), outline=(70, 72, 76), width=3)
        for j in range(8):
            d.rounded_rectangle((W * (.05 + j * .1135), H * .75, W * (.145 + j * .1135), H * .92), 7, fill=(38, 40, 44))
            d.text((W * (.0975 + j * .1135), H * .835), '1234«»⏏•'[j] if j < 6 else '+-'[j - 6], font=fuente(int(H * .13)), fill=(190, 194, 198), anchor='mm')
    elif i == 1:     # radio cd de pantalla ámbar
        d.rounded_rectangle((W * .05, H * .08, W * .95, H * .56), 12, fill=(38, 22, 8))
        d.text((W * .36, H * .32), 'CD 04', font=fuente(int(H * .32)), fill=(246, 150, 40), anchor='mm'), d.text((W * .78, H * .25), '02:17', font=fuente(int(H * .20)), fill=(246, 150, 40), anchor='mm')
        for j in range(14):
            h = (.05 + .10 * abs(np.sin(j * 2.1))) * H
            d.rectangle((W * (.62 + j * .022), H * .52 - h, W * (.635 + j * .022), H * .52), fill=(246, 150, 40))
        for j in range(6):
            d.rounded_rectangle((W * (.05 + j * .152), H * .68, W * (.18 + j * .152), H * .90), 8, fill=(44, 46, 50))
            d.text((W * (.115 + j * .152), H * .79), '123456'[j], font=fuente(int(H * .15)), fill=(210, 212, 216), anchor='mm')
    else:            # navegador
        fondo, calle, agua = ((225, 226, 220), (255, 255, 255), (160, 200, 225)) if i == 2 else ((18, 24, 32), (54, 66, 80), (20, 46, 70))
        d.rectangle((0, 0, W, H), fill=fondo)
        d.polygon([(0, H * .7), (W * .3, H * .8), (W * .5, H), (0, H)], fill=agua)
        for a, b, w in (((0, .6), (1, .25), 22), ((.2, 0), (.42, 1), 16), ((.62, 0), (.8, 1), 16), ((0, .3), (.6, .9), 12), ((.5, 0), (1, .7), 10)):
            d.line((a[0] * W, a[1] * H, b[0] * W, b[1] * H), fill=calle, width=w)
        d.line([(W * .05, H * .585), (W * .31, H * .49), (W * .52, H * .42), (W * .70, H * .355), (W * .655, H * .12)], fill=(46, 134, 232), width=18, joint='curve')
        d.ellipse((W * .49, H * .36, W * .55, H * .46), fill=(255, 255, 255)), d.ellipse((W * .502, H * .38, W * .538, H * .44), fill=(232, 72, 30))
        d.rounded_rectangle((W * .03, H * .05, W * .40, H * .25), 12, fill=(24, 96, 60)), d.text((W * .215, H * .15), '350 m', font=fuente(int(H * .16)), fill=(255, 255, 255), anchor='mm')
        d.rectangle((0, H * .86, W, H), fill=(14, 18, 24)), d.text((W * .03, H * .93), '19:42    21°    Costa Norte', font=fuente(int(H * .11)), fill=(214, 220, 226), anchor='lm')
    C.paste(I.resize((x1 - x0, y1 - y0), Image.LANCZOS), (x0, y0))
    o.rectangle((x0, y0, x1 - 1, y1 - 1), fill=(255, 46, 0))


# ---------------------------------------------------------------- pintura, cristal, lentes, desgaste
def pintura(n=512):
    """Escama metálica: cada laminilla mira a un lado (12 cm por vuelta). Piel de naranja del barniz (10 cm)."""
    r = np.random.default_rng(7)
    a, b, i = celdas(n, 190, 71)
    k = i.max() + 1
    ang, inc = r.uniform(0, 2 * np.pi, k), np.abs(r.normal(0, .16, k)).clip(0, .5)
    nx, ny = (np.cos(ang) * inc)[i], (np.sin(ang) * inc)[i]
    E = np.stack([nx, ny, np.sqrt(1 - nx ** 2 - ny ** 2)], -1)
    h = ruido(256, 9, 72, True) * .5 + ruido(256, 18, 73, True) * .5
    P = norm(h * .00007, .12 / 256)
    return Image.fromarray(_u8(E * .5 + .5)), Image.fromarray(_u8(P * .5 + .5))


CLARAS = ((.035, .046, .048, .30), (.012, .014, .015, .80))       # vidrio normal y vidrio oscuro: color lineal y opacidad


def cristal(n=256):
    """Borde serigrafiado: de fuera (canto) a dentro (7 cm): negro, puntos que menguan y vidrio limpio. Repite en u (2,4 cm).
    Dos bandas: arriba vidrio normal, abajo vidrio oscuro."""
    S = 4
    y, x = np.mgrid[0:n * S, 0:n * S] / (n * S)
    a = (y < .40).astype(float)
    k = 10                                  # filas de puntos entre .40 y .75
    paso = .35 / k
    for j in range(k):
        c = .40 + (j + .35) * paso
        r = paso * .60 * (1 - j / k) ** .55
        for i in range(-1, 5):
            cx = (i + (.5 if j % 2 else 0)) / 3
            a = np.maximum(a, (np.hypot((x - cx) * .024 / .07, y - c) < r).astype(float))
    a = a.reshape(n, S, n, S).mean((1, 3))[..., None]
    A = np.concatenate([np.array([.008, .008, .009, 1.]) * a + np.array(q) * (1 - a) for q in CLARAS])
    A[..., :3] = _srgb(A[..., :3])
    return Image.fromarray(_u8(A))


def en_cristal(u, d, oscuro=False):
    """u: avance por el contorno / 2,4 cm; d: distancia al canto 0..1."""
    return np.stack([u, (np.clip(d, .004, .990) + (1 if oscuro else 0)) / 2], -1)


LENTE = {'lisa': (0, 0), 'estrias': (1, 0), 'prismas': (0, 1), 'lineas': (1, 1)}


def lente(n=512):
    """Normales de las ópticas en cuatro casillas: lisa, estrías verticales, prismas y líneas."""
    m = n // 2
    y, x = (np.mgrid[0:m, 0:m] + .5) / m
    Z = np.zeros((m, m))
    A = np.zeros((n, n, 3)) + [.5, .5, 1]
    esc = .06 / m
    hs = {'estrias': np.sin((x * 9 % 1) * np.pi) * .0011, 'prismas': np.clip(1 - ((x * 12 % 1 - .5) ** 2 + (y * 12 % 1 - .5) ** 2) * 2.8, 0, 1) ** .8 * .0010, 'lineas': np.sin((y * 14 % 1) * np.pi) * .0008, 'lisa': Z}
    for k, (i, j) in LENTE.items():
        A[j * m:(j + 1) * m, i * m:(i + 1) * m] = norm(hs[k], esc) * .5 + .5
    return Image.fromarray(_u8(A))


def en_lente(k, m, esc=.06):
    i, j = LENTE[k]
    t = 1 - abs((np.asarray(m, float) / esc % 2) - 1)
    t = .03 + t * .94
    return np.stack([(i + t[..., 0]) / 2, (j + 1 - t[..., 1]) / 2], -1)


def desgaste(n=1024):
    """Máscaras del daño (repetible, 0,6 m): R arañazos finos, G desconchones hasta la imprimación, B chapa vista, A suciedad."""
    r = np.random.default_rng(9)
    S = Image.new('L', (n, n), 0)
    d = ImageDraw.Draw(S)
    for _ in range(620):
        x, y, L, a = r.uniform(0, n), r.uniform(0, n), r.exponential(90) + 18, r.normal(0, .16) + (np.pi / 2 if r.random() < .08 else 0)
        for ox in (-n, 0, n):
            for oy in (-n, 0, n):
                d.line((x + ox, y + oy, x + ox + L * np.cos(a), y + oy + L * np.sin(a)), fill=int(r.uniform(70, 255)), width=int(r.choice([1, 1, 1, 2, 3])))
    R = np.asarray(S, float) / 255
    base = ruido(n, 14, 91, True) * .55 + ruido(n, 5, 92, True) * .3 + ruido(n, 1.8, 93, True) * .15
    base = (base - base.min()) / np.ptp(base)
    G = np.clip(.5 + (base - .5) * 1.6, 0, 1)
    m = ruido(n, 8, 94, True) * .5 + ruido(n, 3, 95, True) * .5
    B = np.clip(.5 + ((m - m.mean()) / m.std()) * .22, 0, 1)
    q = ruido(n, 40, 96, True) * .6 + ruido(n, 6, 97, True) * .4
    A = np.clip(.5 + (q - q.mean()) / q.std() * .25, .02, 1)
    return Image.fromarray(_u8(np.stack([R, G, B, A], -1)))


GOMAS = ['calle', 'sport', 'tierra', 'clasico']


def neumaticos(ancho=2048, alto=256):
    """Las cuatro gomas en bandas horizontales: normal y color + rugosidad en alfa no hace falta (la da el material)."""
    from materiales import neumatico
    Ns, Cs = [], []
    for i, t in enumerate(GOMAS):
        a, b = neumatico(ancho, alto * 2, t, 1 + i)
        Ns.append(a.resize((ancho, alto), Image.LANCZOS)), Cs.append(b.resize((ancho, alto), Image.LANCZOS))
    A, B = Image.new('RGB', (ancho, alto * 4)), Image.new('RGB', (ancho, alto * 4))
    for i in range(4):
        A.paste(Ns[i], (0, i * alto)), B.paste(Cs[i], (0, i * alto))
    return A, B


def todas(out):
    os.makedirs(out, exist_ok=True)
    C, Nn, O = atlas(None)
    sv = lambda im, n, q=90, **k: im.save(os.path.join(out, n + '.webp'), quality=q, method=6, **k)
    sv(C, 'detalle_c', 90), sv(Nn, 'detalle_n', 92), sv(O, 'detalle_orm', 86)
    E, P = pintura()
    sv(E, 'pintura_n', 88), P.save(os.path.join(out, 'barniz_n.webp'), lossless=True, method=6)
    sv(cristal(), 'cristal', 92, exact=True), sv(lente(), 'lente_n', 94), sv(desgaste(), 'desgaste', 80, alpha_quality=85, exact=True)
    A, B = neumaticos()
    sv(A, 'neumatico_n', 88), sv(B, 'neumatico_c', 84)


if __name__ == '__main__':
    import sys
    todas(sys.argv[1] if len(sys.argv) > 1 else os.path.join(RAIZ, 'modelos/texturas'))
