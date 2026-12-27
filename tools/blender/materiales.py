"""Materiales compartidos. Casi todo lo que no es pintura, cristal ni luz va en un solo material, `Detail`, con una paleta en textura:
cada acabado es una casilla lisa (color, y rugosidad + metal), así plásticos, goma, cromados e interior salen en una sola llamada de dibujo.
En la misma textura viajan la matrícula, el emblema, los relojes y la pantalla."""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFont

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.abspath(os.path.join(AQUI, '..', '..'))

# acabado: (color sRGB, rugosidad, metal)
PALETA = {
    'goma': ('#111112', .70, 0), 'junta': ('#040405', .95, 0), 'plastico': ('#1b1c1e', .58, 0), 'negro': ('#0c0c0d', .50, 0), 'negro_brillo': ('#070708', .10, 0),
    'plastico_int': ('#2a2b2e', .72, 0), 'salpicadero': ('#1f2023', .78, 0), 'gris_int': ('#55585c', .60, 0), 'techo_int': ('#a9a69e', .95, 0), 'tarjeta': ('#26272a', .75, 0),
    'tapiceria': ('#2b2c2f', .92, 0), 'tapiceria2': ('#444649', .88, 0), 'cuero': ('#6b4a30', .55, 0), 'moqueta': ('#17181a', .98, 0), 'cinturon': ('#1a1b1d', .80, 0),
    'cromo': ('#d6d9dc', .10, 1), 'reflector': ('#e2e5e8', .16, 1), 'lampara_clara': ('#aab0b6', .28, .85), 'lampara_negra': ('#101113', .28, .1), 'aluminio': ('#a9adb1', .34, .9), 'acero': ('#7d8184', .42, .9),
    'hierro': ('#4a4340', .68, .6), 'disco': ('#9a9c9e', .30, 1), 'pinza': ('#5a5d61', .50, .6), 'pinza_color': ('#c21a1a', .35, .1), 'escape': ('#b9b6b0', .22, 1), 'escape_viejo': ('#6d655d', .55, .7),
    'bajos': ('#141414', .88, 0), 'forro': ('#0d0d0e', .92, 0), 'radiador': ('#33363a', .60, .5), 'motor': ('#8a8d90', .48, .8), 'motor_negro': ('#161719', .55, 0), 'motor_color': ('#a01818', .45, .2),
    'manguito': ('#1a1a1b', .65, 0), 'bateria': ('#202124', .60, 0), 'deposito': ('#d5d6d0', .35, 0), 'tapon': ('#d8b21a', .5, 0), 'cobre': ('#a9643a', .4, .9),
    'franja': ('#f0b414', .28, 0), 'franja2': ('#111214', .28, 0), 'ambar': ('#e07a10', .18, 0), 'rojo_reflex': ('#8a0a0c', .18, 0), 'blanco_reflex': ('#dfe3e6', .14, .2),
    'espejo': ('#e6e9ec', .02, 1), 'antena': ('#0c0c0d', .4, 0), 'tuerca': ('#c8cbce', .25, 1), 'cardan': ('#2c2d2f', .5, .7), 'amortiguador': ('#c9a21a', .4, .2), 'muelle': ('#9a1c1c', .45, .2),
    'emblema_canto': ('#c9cdd1', .15, 1), 'aguja': ('#e8431a', .5, 0), 'lona': ('#141517', .85, 0), 'caja': ('#1c1d1f', .85, 0), 'suela': ('#3a3c3f', .55, .6),
}
CASILLAS = list(PALETA)
LADO, PASO = 512, 16                    # textura y tamaño de cada casilla
FILA = LADO // PASO
REC = {'matricula': (0, 128, 512, 240), 'emblema': (0, 256, 224, 480), 'relojes': (232, 256, 512, 352), 'pantalla': (232, 360, 512, 512)}   # x0, y0, x1, y1 en píxeles


def casilla(nombre):
    """Coordenadas de textura (glTF: origen arriba) del centro de una casilla."""
    i = CASILLAS.index(nombre)
    return ((i % FILA + .5) * PASO / LADO, (i // FILA + .5) * PASO / LADO)


def recorte(nombre, u, v):
    """u, v en 0..1 (v hacia arriba) dentro de un dibujo → coordenadas de la textura."""
    x0, y0, x1, y1 = REC[nombre]
    return np.stack([(x0 + 1 + (x1 - x0 - 2) * np.asarray(u)) / LADO, (y1 - 1 - (y1 - y0 - 2) * np.asarray(v)) / LADO], -1)


def rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def lin(h):
    c = np.array(rgb(h) if isinstance(h, str) else h, float) / 255
    return tuple(np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4))


def fuente(px, peso='normal'):
    """Barlow Condensed, la letra del juego (OFL)."""
    return ImageFont.truetype(os.path.join(RAIZ, 'src/assets/fuentes', 'barlow-condensed-latin-700-italic.woff2' if peso == 'cursiva' else 'barlow-condensed-latin-600-normal.woff2'), px)


def atlas(coche, marca, indice_marca, cambios=None):
    """Texturas de `Detail` de un coche: color y ORM (rugosidad en G, metal en B)."""
    pal = {**PALETA, **(cambios or {})}
    C, O = Image.new('RGB', (LADO, LADO), (20, 20, 21)), Image.new('RGB', (LADO, LADO), (255, 150, 0))
    c, o = ImageDraw.Draw(C), ImageDraw.Draw(O)
    for i, n in enumerate(CASILLAS):
        h, r, m = pal[n]
        q = (i % FILA * PASO, i // FILA * PASO, i % FILA * PASO + PASO - 1, i // FILA * PASO + PASO - 1)
        c.rectangle(q, fill=rgb(h)), o.rectangle(q, fill=(255, round(r * 255), round(m * 255)))
    # matrícula
    x0, y0, x1, y1 = REC['matricula']
    c.rectangle((x0, y0, x1, y1), fill=(228, 230, 228)), o.rectangle((x0, y0, x1, y1), fill=(255, 80, 0))
    c.rounded_rectangle((x0 + 4, y0 + 4, x1 - 5, y1 - 5), 12, outline=(16, 17, 19), width=3)
    c.rounded_rectangle((x0 + 7, y0 + 7, x0 + 52, y1 - 8), 9, fill=(18, 48, 140))
    f = fuente(24)
    c.text((x0 + 29, y1 - 28), marca.get('id', ''), font=f, fill=(240, 242, 245), anchor='mm')
    for k in range(12):
        a = k * np.pi / 6
        c.ellipse((x0 + 29 + 13 * np.cos(a) - 1.6, y0 + 34 + 13 * np.sin(a) - 1.6, x0 + 29 + 13 * np.cos(a) + 1.6, y0 + 34 + 13 * np.sin(a) + 1.6), fill=(246, 206, 40))
    t = Image.new('L', (900, 160), 0)
    ImageDraw.Draw(t).text((450, 80), coche.get('plate', ''), font=fuente(110), fill=255, anchor='mm')
    b = t.getbbox() or (0, 0, 10, 10)
    t = t.crop(b).resize((min(430, int((b[2] - b[0]) * 1.05)), 72), Image.LANCZOS)
    C.paste((14, 15, 17), (x0 + 58 + (x1 - x0 - 62 - t.width) // 2, (y0 + y1) // 2 - 36), t)
    # emblema de la marca (dibujos propios del juego)
    im = Image.open(os.path.join(RAIZ, 'src/assets/marca/emblemas.webp')).convert('RGBA')
    k = im.width // 4
    e = im.crop((indice_marca % 4 * k, indice_marca // 4 * k, indice_marca % 4 * k + k, indice_marca // 4 * k + k))
    x0, y0, x1, y1 = REC['emblema']
    e = e.resize((x1 - x0, y1 - y0), Image.LANCZOS)
    C.paste(rgb('#c9cdd1'), (x0, y0, x1, y1)), C.paste(e.convert('RGB'), (x0, y0), e.split()[3])
    o.rectangle((x0, y0, x1, y1), fill=(255, 62, 110))
    # relojes
    x0, y0, x1, y1 = REC['relojes']
    c.rectangle((x0, y0, x1, y1), fill=(9, 10, 12)), o.rectangle((x0, y0, x1, y1), fill=(255, 90, 0))
    for j, (cx, n) in enumerate(((x0 + 66, 9), (x1 - 66, 9))):
        cy, R = (y0 + y1) // 2 + 3, 42
        c.ellipse((cx - R, cy - R, cx + R, cy + R), fill=(16, 17, 20), outline=(150, 154, 160), width=2)
        for i in range(n * 2 + 1):
            a = np.radians(220 - i * 260 / (n * 2))
            r0 = R - (11 if i % 2 == 0 else 7)
            c.line((cx + r0 * np.cos(a), cy - r0 * np.sin(a), cx + (R - 4) * np.cos(a), cy - (R - 4) * np.sin(a)), fill=(232, 234, 236) if i < n * 1.6 or j else (225, 50, 30), width=2)
        a = np.radians(205)
        c.line((cx, cy, cx + 33 * np.cos(a), cy - 33 * np.sin(a)), fill=(232, 70, 28), width=3)
        c.ellipse((cx - 5, cy - 5, cx + 5, cy + 5), fill=(40, 41, 44))
    c.rounded_rectangle(((x0 + x1) // 2 - 26, y0 + 18, (x0 + x1) // 2 + 26, y1 - 16), 4, fill=(24, 40, 46))
    c.text(((x0 + x1) // 2, y0 + 40), '3', font=fuente(26), fill=(160, 220, 215), anchor='mm')
    # pantalla central: mapa sencillo o radio según el año
    x0, y0, x1, y1 = REC['pantalla']
    c.rectangle((x0, y0, x1, y1), fill=(10, 13, 17)), o.rectangle((x0, y0, x1, y1), fill=(255, 60, 0))
    if coche.get('year', 2000) >= 2009:
        for a, b, w, q in (((0, 90), (280, 40), 7, (70, 82, 92)), ((60, 0), (120, 152), 5, (56, 66, 76)), ((180, 0), (230, 152), 5, (56, 66, 76)), ((0, 130), (150, 88), 9, (58, 132, 214)), ((150, 88), (214, 30), 9, (58, 132, 214))):
            c.line((x0 + a[0], y0 + a[1], x0 + b[0], y0 + b[1]), fill=q, width=w)
        c.ellipse((x0 + 142, y0 + 80, x0 + 158, y0 + 96), fill=(250, 250, 250)), c.ellipse((x0 + 146, y0 + 84, x0 + 154, y0 + 92), fill=(230, 72, 30))
        c.rectangle((x0, y1 - 22, x1, y1), fill=(22, 27, 33))
        c.text((x0 + 14, y1 - 11), '21:47   19°', font=fuente(14), fill=(200, 206, 212), anchor='lm')
    else:
        c.rounded_rectangle((x0 + 14, y0 + 20, x1 - 14, y0 + 74), 6, fill=(26, 34, 26))
        c.text(((x0 + x1) // 2, y0 + 47), '98.4 FM', font=fuente(34), fill=(226, 150, 50), anchor='mm')
        for i in range(6):
            c.rounded_rectangle((x0 + 16 + i * 42, y0 + 94, x0 + 50 + i * 42, y0 + 122), 5, fill=(38, 40, 44))
    return C, O


def neumatico(ancho=2048, alto=512, tipo='calle', semilla=1):
    """Relieve del neumático (u da la vuelta media vez, v del talón interior al exterior) → mapa de normales."""
    from scipy.ndimage import gaussian_filter
    H = Image.new('L', (ancho, alto), 150)
    d = ImageDraw.Draw(H)
    a0, a1 = .285, .715
    Xv = lambda t: (1 - (a0 + (a1 - a0) * t)) * alto
    banda = lambda t0, t1, g: d.rectangle((0, min(Xv(t0), Xv(t1)), ancho, max(Xv(t0), Xv(t1))), fill=g)
    rng = np.random.default_rng(semilla)
    paso = {'calle': [30, 34, 39, 34], 'sport': [44, 50, 56, 50], 'tierra': [52, 58, 64, 58], 'clasico': [20, 22, 24, 22]}[tipo]
    hondo, w0 = {'calle': (40, 6), 'sport': (40, 6), 'tierra': (10, 15), 'clasico': (60, 4)}[tipo]
    x, i, mid = 0, 0, []
    while x < ancho - paso[0] * .6:
        p = paso[i % 4]
        cortes = [(-.10, .17, p * .5, w0), (.83, 1.10, -p * .5, w0), (.21, .36, p * .4, w0 * .6), (.64, .79, p * .4, w0 * .6)] + ([(.42, .58, p * .35, w0 * .5)] if i % 2 or tipo == 'tierra' else [])
        if tipo == 'sport':
            cortes = [(-.10, .20, p * .8, w0), (.80, 1.10, -p * .8, w0), (.24, .45, p * .9, w0 * .8)]
        for t0, t1, k, w in cortes:
            for o in (-ancho, 0, ancho):
                d.line((x + o, Xv(t0), x + o + k, Xv(t1)), fill=hondo, width=max(2, int(round(w))))
        for t0, t1, k in ((.02, .13, 8), (.87, .98, -8), (.24, .35, 9), (.65, .76, 9)):
            d.line((x + p * .5, Xv(t0), x + p * .5 + k, Xv(t1)), fill=95, width=2)
        x += p
        i += 1
    for t in ((.18, .385, .615, .82) if tipo != 'tierra' else (.36, .64)):
        banda(t - .021, t + .021, 25)
    V = lambda q, s: (1 - q) * alto if s else q * alto
    for s in (0, 1):
        for a, b, g in ((.262, .272, 172), (.050, .070, 190), (.080, .085, 165), (.226, .231, 165)):
            d.rectangle((0, min(V(a, s), V(b, s)), ancho, max(V(a, s), V(b, s))), fill=g)
        for k in range(0, ancho, 8):
            d.line((k, V(.238, s), k, V(.256, s)), fill=168, width=3)
    F = lambda px: fuente(px)
    for s in (0, 1):
        for k in (0, 1):
            for txt, u, q, px in (('RODAL', .13, .160, 60), ('185/60 R15 84H' if tipo != 'tierra' else '285/60 R20 112T', .37, .158, 34), ('TUBELESS RADIAL', .36, .108, 18)):
                m = Image.new('L', (520, 70), 0)
                ImageDraw.Draw(m).text((260, 35), txt, font=F(px), fill=255, anchor='mm')
                b = m.getbbox()
                m = m.crop(b)
                m = m.resize((int(m.width * 1.25), m.height))
                if s == 0:
                    m = m.rotate(180)
                H.paste(205, (int(((u + .5 * k) % 1) * ancho - m.width / 2), int(V(q, s) - m.height / 2)), m)
    h = gaussian_filter(np.asarray(H, float) / 255 * .012, .8, mode=('nearest', 'wrap'))
    esc = (np.pi * .62) / ancho          # metros por píxel, aproximado
    gy, gx = np.gradient(h, esc * 1.0)
    n = np.stack([-gx * .55, gy * .55, np.ones_like(h)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    N = Image.fromarray(np.uint8(np.clip(n * .5 + .5, 0, 1) * 255 + .5))
    # color: goma gastada y polvorienta en la pisada, casi negra en las ranuras y mate en el flanco
    v = (np.arange(alto) + .5) / alto
    pisa = np.clip((np.minimum(v, 1 - v) - .27) / .03, 0, 1)[:, None]
    ran = np.clip((h / .012 * 255 - 60) / 70, 0, 1)
    g = (30 + 12 * pisa) * (.30 + .70 * ran) + np.clip(h / .012 * 255 - 158, 0, 60) * .22 * (1 - pisa)
    return N, Image.fromarray(np.uint8(np.clip(g[..., None] * [1, .985, .96], 0, 255)))
