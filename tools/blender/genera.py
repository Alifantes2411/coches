"""Junta forma, puertas, cristales, cara y remates de un coche a partir de su clase, su marca, su año y sus decisiones de dibujo."""
import json, os
import numpy as np
from forma import Shape
from malla import lerp
import trazos, reparto, rostros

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
    q = {**trazos.CLASES[c['body']], **reparto.D[id]}
    f = trazos.forma(c, q)
    h = Shape(f)
    return f, equipo(c, q, h, r)


def equipo(c, q, h, llanta_r):
    """Lo que no depende de la cara: puertas, cristales, pasos de rueda, pliegues del costado y del capó, revestidos y remates de clase."""
    from caras import CARA
    k, cl, año = CARA[c['id']], c['body'], c['year']
    alto = bool(c['dims'].get('clad'))
    e = dict(Ra=h.R + q.get('luz', .034), llanta_r=llanta_r, aleta=q.get('fl', (.010, .15)), archn=q.get('archn', 2.0), marcos='negro', labio_rueda=dict(h=.0 if alto else .004 if año < 2008 else .003, ancho=.020))
    e['puertas'] = trazos.cristales(c, q, h, e['Ra'], h.R + .006)
    e['luneta'] = trazos.ventanas(c, q, h)[0]
    e['luna'] = dict(L=round(float(np.hypot(h.xc - h.xw, h.zc - h.roof(h.xw))) * .985, 3), margen=.034)
    L = rostros.Lienzo(h, e['Ra'])
    e['nervios'] = rostros.costado(L, k['lado']) + rostros.capo(L, k['capo'])
    cam = cl in ('pickup', 'camperita')
    if alto:
        e['revestido'] = (0. if c.get('ad', {}).get('aleta') else .046 if año >= 2005 else .036, (k['plastico'] if isinstance(k.get('plastico'), float) else .115) + .03, 3)
    e['molduras'] = [dict(z=float(h.bottom(0) + (h.crest(0) - h.bottom(0)) * v), alto=al, grueso=.010 if al > .03 else .006, acabado=ac) for v, al, ac in k.get('molduras', [])]
    if cl in ('pickup', 'todoterreno', 'gransuv') and c['f'].get('hand', 'bar') != 'flush' if c.get('f') else cl in ('pickup', 'todoterreno'):
        e['tirador'] = dict(estilo='grande')
    elif año < 1990:
        e['tirador'] = dict(estilo='solapa')
    e['retro'] = dict(medidas=(.112, .080, .095) if cl in ('pickup', 'todoterreno', 'gransuv') else (.080, .056, .070) if año < 1980 else (.092, .060, .078) if año < 2000 else (.100, .066, .088))
    mono = cam and c['dims']['doors'] != 5
    e['plazas'] = 2 if mono or c['dims'].get('tail') == 'mid' or cl == 'central' else 4 if cl in ('coupe', 'muscular', 'urbano', 'kei', 'tres') else 5
    if cam:
        x1, w = h.B + .075, h.W - .185
        zf = max(h.bottom(-h.axle) + .24, min(h.zT - .46, h.R * 2 + .06 if h.R > .36 else h.zT - .40))
        e['caja'] = dict(pts=[(h.xg - .085, -w), (h.xg - .085, w), (x1, w), (x1, -w)], fondo=float(zf))
        e['xaletaR'] = h.xg + .135
    A = dict(k.get('aderezos', {}))
    if k.get('estribo') and alto:
        A['estribo'] = (.12, 'plastico')
    if k.get('baca'):
        A['baca'] = k['baca']
    e['aderezos'] = A
    e['auto'] = q
    return e


def juntas(k, faro, piloto):
    """Cortes de paragolpes, capó y portón alrededor de los faros y pilotos ya colocados. faro, piloto: puntos 3D de sus contornos."""
    c, h, v = k.c, k.s, k.viejo
    q, año = c['auto'], k.car['year']
    x1 = lambda x, i=8: float(h.wide(np.array([float(x)]), i)[0])
    # ---- paragolpes delantero contra la aleta: sale del paso de rueda y muere en el faro
    ar = h.axle + k.Ra
    zl, xl = float(faro[:, 2].min()), float(faro[:, 0].min())
    tope = h.F8 - .10
    xs = min(max(ar + .075, xl + .030), tope)
    z0 = k.zw + .10
    c['corteF'] = [(h.zchin - .06, min(ar + .045, tope)), (k.zw + .02, min(ar + .028, tope)), (min(z0 + .06, zl - .06), min(ar + .040, tope)), (max(zl, z0 + .10), xs), (max(zl, z0 + .10) + .12, xs + .012)]
    # ---- capó
    y = min(x1(h.xA), x1(h.axle)) - q.get('capo_m', .064)
    c['capoL'] = [(h.xA - .2, y), (h.axle, y), (lerp(h.axle, h.F8, .55), y * .965), (h.F8, y * .91)]
    # ---- paragolpes trasero contra aleta y tapa
    zp = float(k.pasa.zr(v.bt)) - .02
    zlo, zhi, yin = float(piloto[:, 2].min()), float(piloto[:, 2].max()), float(piloto[:, 1].min())
    zp = float(np.clip(zp, h.zdif + .16, h.zT - .22))
    if zlo > zp and zlo - zp < .05:          # que no quede una tira de chapa entre el piloto y el paragolpes
        zp = zlo - .05
    zp = q.get('corte_tras', zp)
    c['corteR'] = [(0, zp), (.60, zp), (1.0, zp + .014), (1.45, zp + .024)]
    barra = bool(v.f['tail'].get('bar'))
    parte = barra or (año >= 2004 and yin < .47 * h.W / .85)
    W = h.W
    tipo = 'caja' if 'caja' in c else 'tapa' if h.deck else 'porton'
    zb = zp + .015
    if tipo == 'porton':
        lu = np.array(c['luneta']['pts'], float)
        ycm = x1(h.corner(-1))
        wl = .60 * W / .85 if parte else np.clip(yin - .034, .36, .66 * W / .85)
        wb = min(wl, .57 * W / .85)
        arr = lambda z: np.interp(z, lu[1:-1, 1], lu[1:-1, 0]) + .088
        P = [(0, zb), (wb - .055, zb), (wb, zb + .055)]
        if not parte and zlo - .012 > zb + .07:
            P.append((min(wb + .01, .60 * W / .85), zlo - .02))
        P += [(wl, max(zlo, zb + .09)), (wl, max(zhi + .004, zb + .16))]
        z2 = max(h.zT + .012, zhi + .05)
        P += [(min(arr(z2), ycm - .035), z2), (arr(lerp(z2, lu[-2, 1], .6)), lerp(z2, lu[-2, 1], .6)), (arr(lu[-2, 1]), lu[-2, 1]), (arr(9) - .03, h.roof(h.xq) + .30), (0, h.roof(h.xq) + .30)]
        c['porton'] = dict(tipo='porton', pts=P, r=.028)
    elif tipo == 'tapa':
        D = h.xg - h.B8 - .040
        xf = h.xg - .06
        wf = min(x1(xf) - .070, float(np.array(c['luneta']['pts'])[:, 0].max()) + .070)
        wr = min(x1(h.B8 + .10) - .055, wf + .055)
        zb -= h.zT
        P = [(0, D), (wf - .01, D - .010), (wf, D - .055), (wr, .075), (wr - .03, -.012)]
        if parte or yin > wr - .05:
            w = min(wr - .05, .60 * W / .85)
            P += [(w, -.050), (w - .012, zb), (0, zb)]
        else:
            w = max(yin - .015, .34)
            P += [(w + .010, -.038), (w, -.075), (w - .010, max(zb, zlo - h.zT - .01)), (min(w - .010, .52), zb), (0, zb)]
        c['porton'] = dict(tipo='tapa', pts=P, r=.022)
    else:
        w = min(yin - .022, W - .19) if not parte else .60 * W / .85
        c['porton'] = dict(tipo='caja', pts=[(0, zb), (w - .02, zb), (w, zb + .02), (w, h.zT + .10), (0, h.zT + .10)], r=.016)
    if parte:
        c['piloto']['parte'] = 1
    if v.cola == 'box' and (v.f.get('spare') or v.q.get('spare')):
        c['limpia_tras'] = 0
