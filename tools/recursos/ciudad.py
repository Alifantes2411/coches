# Texturas de las ciudades: python3 -I tools/recursos/ciudad.py <carpeta con tex/*.zip de ambientCG y kit/ de Poly Haven> <salida>
# muros.json + una lámina de color (con la oclusión ya aplicada) y otra de relieve (normal x, y y rugosidad) por capa y por mueble
import sys, os, io, json, zipfile
import numpy as np
from PIL import Image
from concurrent.futures import ProcessPoolExecutor
src, out = sys.argv[1:3]
# capa: [original, metros que mide]
CAPAS = [['PaintedPlaster017', 3], ['Plaster007', 3.4], ['Concrete048', 2.6], ['Bricks101', 1.8], ['Bricks059', 1.28], ['Bricks105', 2.4], ['Bricks060', 1.28], ['Tiles141', 3], ['Tiles143', 3], ['Concrete031', 3.2], ['Bricks066', 3.2], ['Marble016', 2.4],
  ['RoofingTiles012A', 3.4], ['RoofingTiles013A', 3.4], ['PavingStones136', 1.8], ['PavingStones057', 4], ['PavingStones130', 2.4], ['PavingStones105', 2], ['Concrete034', 3], ['Bricks113A', 2.6], ['Facade018A', 20], ['Facade020A', 20], ['Facade006', 26], ['Facade021A', 34], ['Facade001', 32]]
def cuadra(a): return np.concatenate([a, a], 0) if a.shape[0] * 2 == a.shape[1] else a
def hoja(rgb, n, r, ao, size, name, q=90):
    c = rgb.astype(np.float32)
    if ao is not None: c *= (.35 + .65 * ao[..., None] / 255.)
    Image.fromarray(np.clip(c, 0, 255).astype(np.uint8)).resize((size, size), Image.LANCZOS).save(f'{out}/{name}.webp', quality=q, method=6)
    Image.fromarray(np.dstack([n[..., 0], n[..., 1], r])).resize((size, size), Image.LANCZOS).save(f'{out}/{name}_n.webp', quality=q, method=6)
def capa(k):
    i, m = CAPAS[k]; z = zipfile.ZipFile(f'{src}/tex/{i}.zip'); names = z.namelist()
    def lee(s, modo='L'):
        f = f'{i}_2K-JPG_{s}.jpg'; return cuadra(np.array(Image.open(io.BytesIO(z.read(f))).convert(modo))) if f in names else None
    hoja(lee('Color', 'RGB'), lee('NormalGL', 'RGB'), lee('Roughness'), lee('AmbientOcclusion'), 1024, f'm{k:02d}'); return i
# mueble: [carpeta, material, lado]
MUEBLES = {'farola': ['street_lamp_01'] * 2, 'aplique': ['street_lamp_02'] * 2, 'hidrante': ['fire_hydrant', 'fire_hydrant_aged'], 'papelera': ['metal_trash_can'] * 2, 'armario': ['utility_box_01'] * 2, 'armario2': ['utility_box_02'] * 2, 'macetero': ['planter_box_01'] * 2, 'macetero2': ['planter_box_02'] * 2, 'aire': ['exterior_aircon_unit', 'exterior_aircon_unit_01'],
  'persiana': ['rollershutter_door'] * 2, 'pintada': ['rollershutter_door', 'rollershutter_door_graffiti'], 'bloque': ['concrete_road_barrier'] * 2, 'bloque2': ['concrete_road_barrier_02'] * 2, 'lona': ['covered_car'] * 2, 'tapa': ['water_manhole_cover'] * 2, 'silla': ['outdoor_table_chair_set_01', 'outdoor_table_chair_set_01_chair'], 'mesa': ['outdoor_table_chair_set_01', 'outdoor_table_chair_set_01_table'],
  'escalera': ['modular_fire_escape', 'modular_fire_escape_01'], 'escalera2': ['modular_fire_escape', 'modular_fire_escape_02'], **{'banco_' + k: ['modular_street_seating', 'modular_street_seating_' + m] for k, m in [('brazos', 'armrests'), ('patas', 'supports'), ('tablas', 'timber')]}, 'camara': ['security_camera_01'] * 2}
def mueble(k):
    d, m = MUEBLES[k]; g = json.load(open(f'{src}/kit/{d}/{d}.gltf')); M = next(q for q in g['materials'] if q['name'] == m); P = M['pbrMetallicRoughness']
    def lee(t, modo='RGB'): return np.array(Image.open(f"{src}/kit/{d}/{g['images'][g['textures'][t['index']]['source']]['uri']}").convert(modo)) if t else None
    c, arm, n = lee(P.get('baseColorTexture')), lee(P.get('metallicRoughnessTexture')), lee(M.get('normalTexture')); s = 1024 if k in ('farola', 'bloque', 'bloque2', 'lona', 'persiana', 'pintada', 'hidrante', 'banco_tablas') else 512
    hoja(c, n, arm[..., 1], arm[..., 0], s, 'o_' + k, 88); return k, float(arm[..., 2].mean() / 255)
if __name__ == '__main__':
    os.makedirs(out, exist_ok=True)
    with ProcessPoolExecutor(3) as e: a = list(e.map(capa, range(len(CAPAS)))); b = dict(e.map(mueble, MUEBLES))
    json.dump({'capas': [m for _, m in CAPAS], 'metal': {k: round(v, 2) for k, v in b.items()}}, open(f'{out}/muros.json', 'w')); print(a, b)
