"""Compara los coches con las fotos de las hojas aprobadas: misma cámara, misma luz.

uso: python aprobado.py carpeta_aprobada carpeta_ahora salida.jpg [cuántos | id id…]
Las fotos son <id>_f34_nuevo.png y <id>_r34_nuevo.png. Ordena los coches por cuánto han cambiado y monta la hoja «antes / ahora» con los que más, o con los que se pidan.
Desde que el generador está congelado, cualquier cambio que toque a más de un coche repite esto."""
import os
import sys
import numpy as np
from PIL import Image, ImageFilter
from hojas import hoja


def lee(f):
    return Image.open(f).convert('RGB').filter(ImageFilter.GaussianBlur(1.6))


def cambio(a, b):
    """(parte del coche que ha cambiado de verdad, media del cambio): fuera ruido del dibujo y reflejos finos."""
    A, B = (np.asarray(i).astype(float) for i in (a, b))
    d = np.abs(A - B).max(-1)
    fondo = np.asarray(a.filter(ImageFilter.GaussianBlur(20))).astype(float)
    borde = np.abs(np.asarray(a).astype(float) - fondo).max(-1) > 6       # zona con dibujo: el coche y poco más
    return float((d > 26).sum() / max(borde.sum(), 1)), float(d.mean())


if __name__ == '__main__':
    antes, ahora, sale, *q = sys.argv[1:]
    ids = sorted(f[:-14] for f in os.listdir(ahora) if f.endswith('_f34_nuevo.png') and os.path.exists(os.path.join(antes, f)))
    R = {}
    for i in ids:
        R[i] = sum(cambio(lee(f'{antes}/{i}_{v}_nuevo.png'), lee(f'{ahora}/{i}_{v}_nuevo.png'))[0] for v in ('f34', 'r34')) / 2
    L = sorted(R, key=lambda i: -R[i])
    print(len(L), 'coches comparados')
    print(' '.join(f'{i}:{R[i] * 100:.1f}' for i in L))
    que = [i for i in q if i in R] or L[:int(q[0]) if q else 20]
    hoja(sale, [[(f'{d}/{i}_{v}_nuevo.png', f'{i} · {t} · {R[i] * 100:.0f} %') for v in ('f34', 'r34') for d, t in ((antes, 'antes'), (ahora, 'ahora'))] for i in que], ancho=560, calidad=84)
