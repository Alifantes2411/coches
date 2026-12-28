"""Junta forma, puertas, cristales, cara y remates de un coche a partir de su clase, su marca, su año y sus decisiones de dibujo."""
import json, os
import numpy as np
from forma import Shape
import trazos, reparto

AQUI = os.path.dirname(os.path.abspath(__file__))
CARROS = {c['id']: c for c in json.load(open(os.path.join(AQUI, 'datos/catalogo.json')))['cars']}


def llanta(c):
    """Dibujo y radio de la llanta; si el catálogo no da el radio, sale de la rueda y del perfil de neumático de su año."""
    r = list(c.get('rim') or ['kro1'])
    return r[0], r[1] if len(r) > 1 else round(c['dims']['R'] * (.66 if c['year'] < 2005 else .70), 3)


def ficha(id):
    """(forma, equipo) de cualquiera de los 128: los del piloto van dibujados a mano."""
    c = CARROS[id]
    r = llanta(c)[1]
    if id not in reparto.D:
        from fichas import FORMAS
        from equipo import EQUIPO
        return FORMAS[id], {'llanta_r': r, **EQUIPO[id]}
    q = reparto.D[id]
    f = trazos.forma(c, q)
    h = Shape(f)
    e = dict(Ra=h.R + q.get('luz', .034), llanta_r=r)
    e['puertas'] = trazos.cristales(c, q, h, e['Ra'], h.R + .006)
    lu, ycm, H = trazos.ventanas(c, q, h)
    e['luneta'] = lu
    return f, e
