"""Hoja de siluetas: perfil en negro y a escala de cada coche, sacado de su ficha sin construir el modelo, y medida de parecido entre todos."""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from forma import Shape
from piezas import Car
from malla import curve, lerp

AQUI = os.path.dirname(os.path.abspath(__file__))


def perfil(h):
    """Contorno del coche visto de lado, por el centro."""
    s = h
    n = [(s.F - a, s.zchin + (s.zN - s.zchin) * t) for t, a, _ in s.nose]
    x = np.linspace(s.F8, s.xc, 14)
    cap = [(a, float(curve(s.capo, a))) for a in x[1:]]
    luna = [(lerp(s.xc, s.xw, u) + np.sin(np.pi * u) * s.combaf, lerp(s.zc, s.roof(s.xw), u) + np.sin(np.pi * u) * s.combaf) for u in np.linspace(0, 1, 8)[1:]]
    x = np.linspace(s.xw, s.xq, 26)
    te = [(a, float(s.roof(a))) for a in x[1:]]
    pie = (s.xg, s.zg) if s.deck else (s.B8, s.zT)
    lu = [(lerp(s.xq, pie[0], u) - np.sin(np.pi * u) * s.combar, lerp(s.roof(s.xq), pie[1], u) + np.sin(np.pi * u) * s.combar) for u in np.linspace(0, 1, 8)[1:]]
    co = [(a, float(curve(s.cola, a))) for a in np.linspace(s.xg, s.B8, 10)[1:]] if s.deck else []
    za = [(s.B + a, s.zdif + (s.zT - s.zdif) * t) for t, a, _ in s.tail][::-1]
    ba = [(a, float(s.bottom(a))) for a in np.linspace(s.B + .25, s.F - .22, 20)]
    return np.array([[float(u) for u in p] for p in n + cap + luna + te + lu + co + za + ba])


def dibuja(h, e, esc=110, ancho=640, alto=280, cristal=(150, 156, 163), rueda=True):
    k = 3
    I = Image.new('RGB', (ancho * k, alto * k), (238, 239, 241))
    d = ImageDraw.Draw(I)
    f = lambda P: [(ancho * k / 2 - x * esc * k, (alto - 24 - z * esc) * k) for x, z in P]
    d.polygon(f(perfil(h)), fill=(17, 18, 20))
    c = Car.__new__(Car)
    c.s, c.c = h, e
    zw, Ra = h.R + .006, e['Ra']
    for x in (h.axle, -h.axle):
        a = np.linspace(0, np.pi, 40)
        d.polygon(f([(x + Ra * np.cos(t), zw + Ra * np.sin(t)) for t in a] + [(x - Ra, 0), (x + Ra, 0)]), fill=(238, 239, 241))
        if rueda:
            t = np.linspace(0, 2 * np.pi, 60)
            d.polygon(f([(x + h.R * np.cos(q), h.R + h.R * np.sin(q)) for q in t]), fill=(17, 18, 20))
            d.polygon(f([(x + e['llanta_r'] * np.cos(q), h.R + e['llanta_r'] * np.sin(q)) for q in t]), fill=(105, 110, 116))
    if cristal:
        L = c.door_polys()
        for n, P in L.items():
            if n[0] == 'G':
                d.polygon(f(P), fill=cristal)
            else:
                P = np.array([p for p in P if (p[0] - h.axle) ** 2 + (p[1] - zw) ** 2 > Ra ** 2 and (p[0] + h.axle) ** 2 + (p[1] - zw) ** 2 > Ra ** 2])
                d.line(f(np.concatenate([P, P[:1]])), fill=(92, 96, 102), width=k)
    d.line([(0, (alto - 24) * k), (ancho * k, (alto - 24) * k)], fill=(190, 193, 197), width=k)
    return I.resize((ancho, alto), Image.LANCZOS)


def medida(h, e):
    """Vector para comparar perfiles: alturas de la línea superior e inferior contadas desde el eje delantero, en metros."""
    P = perfil(h)
    i = np.argmax(P[:, 0] + P[:, 1] * 0)
    x = np.linspace(1.1, -4.2, 107)
    top = np.zeros(len(x))
    Q = np.concatenate([P, P[:1]])
    for a, b in zip(Q[:-1], Q[1:]):
        lo, hi = sorted((a[0], b[0]))
        m = (x + h.axle >= lo) & (x + h.axle <= hi)
        if hi > lo:
            top[m] = np.maximum(top[m], a[1] + (b[1] - a[1]) * (x[m] + h.axle - a[0]) / (b[0] - a[0]))
    return top


def fichas(ids):
    from genera import ficha
    out = {}
    for i in ids:
        f, e = ficha(i)
        out[i] = (Shape(f), e)
    return out


def principal(salida, que):
    from coche import CARROS
    orden = ['urbano', 'kei', 'compacto', 'tres', 'berlina', 'familiar', 'coupe', 'muscular', 'central', 'suv', 'gransuv', 'todoterreno', 'pickup', 'camperita', 'monovolumen', 'clasico']
    ids = sorted(CARROS, key=lambda i: (orden.index(CARROS[i]['body']), CARROS[i]['year'], i))
    if que:
        ids = [i for i in ids if i in que or CARROS[i]['body'] in que or CARROS[i]['brand'] in que]
    H = fichas(ids)
    nc = 4 if len(ids) > 40 else 3
    w, a = 470, 205
    f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 13)
    S = Image.new('RGB', (nc * w, -(-len(ids) // nc) * a), (238, 239, 241))
    d = ImageDraw.Draw(S)
    for k, i in enumerate(ids):
        x, y = k % nc * w, k // nc * a
        S.paste(dibuja(*H[i], esc=84, ancho=w, alto=a), (x, y))
        d.text((x + 10, y + 5), f"{CARROS[i]['model']}  {CARROS[i]['year']}  {CARROS[i]['brand']}  {CARROS[i]['body']}", font=f, fill=(40, 42, 46))
    S.save(salida, quality=88)
    M = np.array([medida(*H[i]) for i in ids])
    R = []
    for a_ in range(len(ids)):
        for b in range(a_):
            u = (M[a_] > 0) | (M[b] > 0)
            R.append((float(np.abs(M[a_] - M[b])[u].mean()), ids[b], ids[a_]))
    R.sort()
    print(S.size, 'más parecidos (cm de diferencia media):', '  '.join(f'{b}/{c} {100 * a_:.1f}' for a_, b, c in R[:24]))


if __name__ == '__main__':
    principal(sys.argv[1], sys.argv[2:])
