"""Escribe modelos/reparto.json y modelos/reparto.md: qué arquetipo lleva cada uno de los 128 coches y qué rasgos conserva del coche que ya había en el juego.
uso: python hace_reparto.py"""
import json, os, sys
AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import genera, reparto
from coche import Coche
RAIZ = os.path.dirname(os.path.dirname(AQUI))
NOMBRE = dict(parrilla='parrilla', boca='boca', tomas_lado='tomas a los lados', niebla='antinieblas', barra_luz='tira de luz', ollares='ollares', faro='faros', faro_foco='focos', faro_aro='aro del faro', faro_drl='luz diurna', piloto_led='led detrás', marca_tras='marca en letras',
              toma_capo='toma en el capó', aleron='alerón', labio_del='labio delantero', faldon='faldones', difusor='difusor', aletines='aletines', canard='aletas de paragolpes', persiana='persiana', snorkel='toma de techo', rejilla_capo='rejillas del capó', foco='faros auxiliares',
              labio_tras='labio trasero', toma_lado='tomas de costado', salida_aleta='salidas de aleta', parachoques_cromo='parachoques cromado', repuesto='rueda de repuesto', baca='baca', franja='franjas', dos_tonos='dos tonos', techo_negro='techo de otro color', cromo_lunas='cromo de ventanillas')
PILOTO = dict(praline=1, kaminari=6, correcaminos=17)
R = {}
for id, c in genera.CARROS.items():
    k = Coche(id)
    r = k.rasgos
    R[id] = dict(marca=c['maker'], modelo=c['model'], ano=c['year'], decada=c['year'] // 10 * 10, categoria=c['body'], arquetipo=reparto.D[id]['a'] if id in reparto.D else PILOTO[id], color=c['color'], llanta=c['rim'][0], matricula=c.get('plate', ''),
                 medidas=dict(largo=c['dims']['len'], batalla=c['dims']['wb'], ancho=round(2 * c['dims']['W'], 3), rueda=c['dims']['R']), rasgos=r)
json.dump(R, open(os.path.join(RAIZ, 'modelos/reparto.json'), 'w'), ensure_ascii=False, indent=0)
L = ['# Reparto de los 128 coches', '', 'Lo escribe `tools/blender/hace_reparto.py`. La forma sale del arquetipo, la clase, la década y la marca (`reparto.py`, `trazos.py`, `rostros.py`); la cara, la zaga, el color, la llanta y la matrícula, del coche que ya había en el juego (`identidad.py`).', '',
     'Cada rasgo se cuenta al construir el coche y `comprueba.py` avisa si falta alguno. Los comunes a todos (faros, pilotos, intermitentes, emblemas, rótulo, matrículas, retrovisores, tiradores, limpias, depósito) no se repiten en la tabla.', '']
COMUN = {'faro', 'faro_foco', 'intermitente', 'piloto', 'piloto_zona', 'emblema_del', 'emblema_tras', 'emblema_llanta', 'emblema_volante', 'rotulo', 'matricula_del', 'matricula_tras', 'deposito', 'tirador', 'retrovisor', 'antena', 'tercera_luz', 'limpia', 'limpia_tras', 'escape'}
for a, n in reparto.ARQUETIPOS.items():
    q = sorted((i for i in R if R[i]['arquetipo'] == a), key=lambda i: R[i]['ano'])
    if not q:
        continue
    L += [f'## {a}. {n} ({len(q)})', '', '| coche | marca | año | clase | rasgos propios que conserva |', '|---|---|---|---|---|']
    L += [f"| `{i}` {R[i]['modelo']} | {R[i]['marca']} | {R[i]['ano']} | {R[i]['categoria']} | {', '.join(NOMBRE.get(x, x) for x in R[i]['rasgos'] if x not in COMUN)} |" for i in q] + ['']
open(os.path.join(RAIZ, 'modelos/reparto.md'), 'w').write('\n'.join(L))
print(len(R), {a: sum(r['arquetipo'] == a for r in R.values()) for a in reparto.ARQUETIPOS})
