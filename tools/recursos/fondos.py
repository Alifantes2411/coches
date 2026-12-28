# Pasa las fotos de tools/fondos.mjs al juego, en grande y en pequeño: python3 tools/recursos/fondos.py <carpeta de png> src/assets/fotos 72
import sys, os, glob
from PIL import Image
src, dst = sys.argv[1], sys.argv[2]; q = int(sys.argv[3])
for f in sorted(glob.glob(src + '/*.png')):
    n = os.path.basename(f)[:-4]; im = Image.open(f).convert('RGB'); assert im.size == (1600, 900), n
    im.save(f'{dst}/{n}.webp', quality=q, method=6); im.resize((640, 360), Image.LANCZOS).save(f'{dst}/mini/{n}.webp', quality=q, method=6)
