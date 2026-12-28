"""Renders finales y `.blend` del piloto a partir de los coches ya generados: python piloto.py <carpeta con los .pkl> <salida> id…"""
import os, sys
AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import lote, escena, exporta
from estudio import scene, shoot

TODO = {p: 1 for p in ('Door_FL', 'Door_FR', 'Door_RL', 'Door_RR', 'Hood', 'Trunk_Lid')}
tmp, sale, ids = sys.argv[1], sys.argv[2], sys.argv[3:]
os.makedirs(sale, exist_ok=True)
for id in ids:
    k = lote.carga(os.path.join(tmp, id + '.pkl'))
    z = (k.s.F - k.s.B) / 4.2
    for sufijo, abre, separa, vistas in (('', {}, 0, ('f34', 'r34', 'lado', 'faro', 'rueda', 'cola')), ('_abierto', TODO, 0, ('f34', 'r34')), ('_despiece', {}, 1., ('f34',))):
        scene((1280, 720), 40, 1.7)
        escena.suelta(k, abre, separa)
        for v in vistas:
            shoot(os.path.join(sale, f'{id}{sufijo}_{v}.png'), v, max(1, z) * (1.62 if separa else 1.25 if abre else 1) if v in ('f34', 'r34', 'lado') else 1)
    os.makedirs(os.path.join(lote.RAIZ, 'modelos/piloto/blend'), exist_ok=True)
    exporta.blend(k, os.path.join(lote.RAIZ, 'modelos/piloto/blend', id + '.blend'))
    print(id, 'hecho', flush=True)
