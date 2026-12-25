# Suelos a 2K para los circuitos (calidad Alta y Ultra): python3 -I tools/recursos/finos.py <carpeta con tex/*.zip de ambientCG y sue/*.jpg de Poly Haven> <salida>
# Mismos originales que los de 1K (suelos.py), salvo el asfalto, que es de pista. El color medio se iguala al de 1K: el juego está ajustado a ese tono.
import sys, io, zipfile, numpy as np
from PIL import Image
from concurrent.futures import ProcessPoolExecutor
src, out = sys.argv[1:3]; S = 2048
L = [('asfalto', 'asphalt_pit_lane', 80, 78), ('cesped', 'Grass004', 74, 72), ('prado', 'Ground037', 74, 72), ('roca', 'Rock030', 74, 74), ('grava', 'Gravel041', 74, 72), ('tierra', 'rocky_trail_02', 74, 72)]
def lee(n, k, m):
    if n[0].isupper(): z = zipfile.ZipFile(f'{src}/tex/{n}.zip'); f = io.BytesIO(z.read(f'{n}_2K-JPG_{dict(c="Color", n="NormalGL", d="Displacement")[k]}.jpg'))
    else: f = f'{src}/sue/{n}_{dict(c="diff", n="nor_gl", d="disp")[k]}.jpg'
    return np.asarray(Image.open(f).convert(m).resize((S, S), Image.LANCZOS), np.float32)
def hace(q):
    o, n, qc, qn = q; v = lambda a: np.power(a / 255, 2.2).mean((0, 1)); c = lee(n, 'c', 'RGB'); base = v(np.asarray(Image.open(f'src/assets/{o}.webp').convert('RGB'), np.float32)); c = np.power(np.clip(np.power(c / 255, 2.2) * base / v(c), 0, 1), 1 / 2.2) * 255
    N = lee(n, 'n', 'RGB'); D = lee(n, 'd', 'L'); lo, hi = np.percentile(D, 1), np.percentile(D, 99); D = np.clip((D - lo) / (hi - lo) * 255, 0, 255); u = np.asarray(Image.open(f'src/assets/{o}_n.webp').convert('RGB'), np.float32)[..., 2]; D = np.clip((D - D.mean()) * min(1.6, u.std() / max(1, D.std())) + u.mean(), 0, 255) # misma altura media y mismo contraste que la de 1K
    Image.fromarray((c + .5).astype(np.uint8)).save(f'{out}/f_{o}.webp', quality=qc, method=5); Image.fromarray(np.dstack([N[..., 0], N[..., 1], D]).astype(np.uint8)).save(f'{out}/f_{o}_n.webp', quality=qn, method=5); return o, n, base.round(3)
if __name__ == '__main__':
    with ProcessPoolExecutor(4) as e:
        for r in e.map(hace, L): print(*r)
