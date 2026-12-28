"""Hojas de imágenes rotuladas: `hoja(ruta, filas, titulo)` con filas = [[(archivo, rótulo), …], …]."""
from PIL import Image, ImageDraw, ImageFont
import os
F = next((f for f in ('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf') if os.path.exists(f)), None)
letra = lambda n: ImageFont.truetype(F, n) if F else ImageFont.load_default(n)


def hoja(ruta, filas, titulo='', ancho=720, calidad=88, fondo=(24, 27, 31)):
    I = [[(Image.open(a).convert('RGB') if a else None, t) for a, t in f] for f in filas]
    w0, h0 = next(i for f in I for i, _ in f if i).size
    w, h, m = ancho, round(ancho * h0 / w0), 8
    nc, top = max(map(len, I)), 54 if titulo else m
    H = Image.new('RGB', (m + nc * (w + m), top + len(I) * (h + m)), fondo)
    d = ImageDraw.Draw(H)
    if titulo:
        d.text((m + 6, 12), titulo, font=letra(26), fill=(238, 240, 243))
    for j, f in enumerate(I):
        for i, (im, t) in enumerate(f):
            x, y = m + i * (w + m), top + j * (h + m)
            if im:
                H.paste(im.resize((w, h), Image.LANCZOS), (x, y))
            if t:
                q = d.textbbox((0, 0), t, font=letra(17))
                d.rectangle((x, y, x + q[2] + 18, y + 28), fill=(16, 18, 21))
                d.text((x + 9, y + 4), t, font=letra(17), fill=(238, 240, 243))
    H.save(ruta, quality=calidad)
    return H.size
