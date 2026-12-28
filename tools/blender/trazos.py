"""De unas pocas decisiones de diseño (altura, capó, luna, caída del techo, zaga, cintura, morro…) a la ficha de forma y a los cortes de puertas y cristales.
La medida real del coche (largo, ancho, batalla y rueda) sale siempre del catálogo; aquí solo se decide el dibujo. Metros; x delante, z arriba."""
import numpy as np
from malla import smooth, lerp

# ---------------------------------------------------------------- secciones del costado: (altura 0 faldón … 1 cintura, cuánto se mete, dureza)
SECCIONES = {
    'barril': [(0, .17, 0), (.03, .085, 0), (.12, .036, 0), (.28, .008, 0), (.46, 0, 0), (.62, .012, 0), (.78, .040, 0), (.91, .082, 0), (1, .122, .3)],
    'setenta': [(0, .15, 0), (.03, .050, .8), (.12, .020, 0), (.30, .005, 0), (.50, 0, 1.1), (.64, .012, 0), (.80, .026, 0), (.92, .045, 0), (1, .070, 1.1)],
    'ochenta': [(0, .13, 0), (.03, .038, 1.3), (.13, .012, 0), (.30, .004, 0), (.48, 0, 1.6), (.60, .012, 0), (.78, .020, 0), (.91, .030, 0), (1, .050, 1.5)],
    'noventa': [(0, .14, 0), (.03, .042, 1), (.12, .014, 0), (.30, .003, 0), (.50, 0, .5), (.66, .008, 0), (.80, .018, 0), (.92, .036, 0), (1, .062, 1.2)],
    'dosmil': [(0, .15, 0), (.02, .045, 1.2), (.10, .018, 0), (.26, .004, 0), (.46, 0, 0), (.64, .006, 0), (.79, .016, 0), (.91, .040, 0), (1, .072, 1.2)],
    'dosmils': [(0, .14, 0), (.02, .035, 1.6), (.11, .010, 0), (.25, .008, 0), (.44, .002, 0), (.60, 0, 0), (.73, .003, 1.3), (.88, .032, 0), (1, .062, 1.4)],
    'hombro': [(0, .14, 0), (.03, .036, 1.4), (.12, .010, 0), (.28, .003, 0), (.46, 0, 0), (.62, .002, 0), (.80, .004, 1.8), (.88, .040, 0), (1, .085, 1.5)],
    'diez': [(0, .13, 0), (.03, .030, 1.8), (.12, .012, 0), (.26, .016, 0), (.44, .010, 0), (.62, 0, 0), (.75, -.001, 1.6), (.89, .030, 0), (1, .060, 1.5)],
    'veinte': [(0, .13, 0), (.03, .030, 2), (.12, .010, .8), (.24, .022, 0), (.42, .018, 0), (.60, .006, 0), (.76, -.004, 2), (.90, .028, 0), (1, .055, 1.6)],
    'talla': [(0, .12, 0), (.03, .026, 2), (.13, .006, 1), (.25, .034, 0), (.42, .030, 0), (.58, .012, 0), (.72, -.004, 1.8), (.88, .022, 0), (1, .050, 1.8)],
    'recta': [(0, .07, 0), (.03, .022, 1.6), (.14, .005, 0), (.30, 0, 0), (.50, 0, 0), (.66, .002, 0), (.80, .007, 0), (.92, .016, 0), (1, .032, 1.7)],
    'baja': [(0, .11, 0), (.04, .024, 1.5), (.14, 0, .6), (.28, .018, 0), (.46, .026, 0), (.62, .010, 0), (.76, -.003, 1.1), (.90, .036, 0), (1, .088, .9)],
}
# ---------------------------------------------------------------- morro y zaga: (altura 0 bajo … 1 borde del capó, cuánto se mete, dureza)
MORROS = {
    'redondo': [(0, .16, 0), (.03, .055, .6), (.12, .016, 0), (.28, 0, 0), (.46, .004, 0), (.62, .022, 0), (.77, .058, 0), (.90, .115, 0), (1, .185, 0)],
    'suave': [(0, .13, 0), (.03, .030, 1), (.14, .004, 0), (.32, 0, 0), (.50, .006, 0), (.64, .022, 0), (.78, .046, 0), (.90, .080, 0), (1, .130, .6)],
    'cuña': [(0, .12, 0), (.03, .030, 1), (.14, .004, 0), (.30, 0, 0), (.46, .010, 0), (.60, .040, 0), (.74, .085, 0), (.88, .140, 0), (1, .205, .6)],
    'flecha': [(0, .09, 0), (.05, .020, 1.2), (.18, 0, .5), (.34, .012, 0), (.50, .045, 0), (.64, .095, 0), (.78, .160, 0), (.90, .235, 0), (1, .315, .3)],
    'recto': [(0, .10, 0), (.03, .020, 1.2), (.14, .002, 0), (.36, 0, 1.2), (.44, .030, .8), (.60, .034, 0), (.76, .040, 0), (.90, .050, 0), (1, .078, 1.4)],
    'caja': [(0, .16, 0), (.04, .050, 1.5), (.14, .008, 0), (.30, 0, 0), (.42, .006, 1.2), (.56, .020, 0), (.72, .024, 0), (.90, .034, 0), (1, .085, 1.4)],
    'muro': [(0, .10, 0), (.04, .030, 1.4), (.14, .004, 0), (.30, 0, 1.4), (.38, .048, 1), (.56, .050, 0), (.74, .052, 0), (.90, .056, 0), (1, .078, 1.8)],
    'ceño': [(0, .13, 0), (.03, .050, .8), (.14, .016, 0), (.30, .004, .9), (.40, .034, .4), (.58, .026, 0), (.76, .014, 0), (.91, .010, 0), (1, .046, 1.5)],
    'afilado': [(0, .15, 0), (.03, .046, 1.6), (.13, .012, 0), (.28, .006, 0), (.46, .002, 0), (.64, 0, 0), (.80, .012, .8), (.92, .042, 0), (1, .105, 1)],
    'alto': [(0, .15, 0), (.03, .044, 1.2), (.13, .010, 0), (.30, 0, 0), (.50, .002, 0), (.68, .010, 0), (.82, .026, 0), (.93, .062, 0), (1, .125, .8)],
    'clasico': [(0, .14, 0), (.05, .070, 0), (.18, .045, 0), (.34, .036, 0), (.50, .030, 0), (.66, .030, 0), (.80, .044, 0), (.92, .080, 0), (1, .150, .2)],
}
ZAGAS = {
    'suave': [(0, .17, 0), (.03, .060, .6), (.12, .016, 0), (.28, 0, 0), (.44, .004, 0), (.58, .030, 0), (.74, .048, 0), (.88, .066, 0), (1, .092, 0)],
    'escalon': [(0, .16, 0), (.03, .045, 1), (.14, .008, 0), (.32, 0, 0), (.46, .002, .8), (.52, .028, 0), (.70, .032, 0), (.90, .034, 0), (1, .048, 1.2)],
    'recta': [(0, .12, 0), (.03, .030, 1), (.14, .004, 0), (.34, 0, 1.2), (.42, .026, .8), (.58, .028, 0), (.76, .030, 0), (.90, .034, 0), (1, .046, 1)],
    'caja': [(0, .10, 0), (.04, .022, 1.2), (.14, .002, 0), (.28, 0, 1.4), (.34, .034, 1), (.54, .035, 0), (.74, .036, 0), (.90, .037, 0), (1, .044, 1.6)],
    'pico': [(0, .22, 0), (.03, .110, 1.2), (.14, .060, 0), (.30, .040, 0), (.44, .034, .6), (.60, .040, 0), (.78, .030, 0), (.92, .008, 0), (1, 0, 2)],
    'corte': [(0, .20, 0), (.03, .090, 1.4), (.14, .036, 0), (.28, .010, 0), (.42, 0, .8), (.58, .022, 0), (.76, .024, 0), (.92, .020, 0), (1, .030, 2)],
    'gota': [(0, .20, 0), (.03, .100, 0), (.14, .040, 0), (.30, .008, 0), (.46, 0, 0), (.62, .014, 0), (.78, .044, 0), (.91, .092, 0), (1, .165, 0)],
    'clasica': [(0, .16, 0), (.05, .080, 0), (.18, .050, 0), (.34, .036, 0), (.50, .030, 0), (.66, .034, 0), (.80, .050, 0), (.92, .084, 0), (1, .140, .2)],
}
# lo que tarda cada época en redondear las esquinas vistas desde arriba (exponentes del morro y de la zaga)
ESQUINAS = {'blanda': (2.45, 2.6), 'media': (2.9, 3.1), 'dura': (3.6, 4.0), 'cuadrada': (4.6, 6.2)}

# ---------------------------------------------------------------- proporciones de partida por clase
CLASES = {
    'urbano': dict(cow=.14, ws=31, morro='redondo', zaga='suave', sec='dosmil', esq='blanda', tum=.71),
    'kei': dict(cow=.10, ws=36, morro='alto', zaga='recta', sec='noventa', esq='dura', tum=.76),
    'compacto': dict(cow=.22, ws=29.5, morro='suave', zaga='suave', sec='dosmils', esq='media', tum=.70),
    'tres': dict(cow=.20, ws=29.5, morro='suave', zaga='suave', sec='dosmils', esq='media', tum=.70),
    'berlina': dict(cow=.32, ws=29, morro='suave', zaga='escalon', sec='dosmils', esq='media', tum=.675, deck=1),
    'familiar': dict(cow=.30, ws=29, morro='suave', zaga='suave', sec='dosmils', esq='media', tum=.70),
    'coupe': dict(cow=.50, ws=29, morro='cuña', zaga='escalon', sec='dosmils', esq='media', tum=.64, deck=1),
    'muscular': dict(cow=.60, ws=30, morro='ceño', zaga='escalon', sec='setenta', esq='dura', tum=.64, deck=1),
    'central': dict(cow=.06, ws=25.5, morro='flecha', zaga='pico', sec='baja', esq='media', tum=.60, deck=1),
    'suv': dict(cow=.22, ws=31, morro='alto', zaga='suave', sec='diez', esq='media', tum=.71),
    'gransuv': dict(cow=.38, ws=33, morro='caja', zaga='recta', sec='hombro', esq='dura', tum=.72),
    'todoterreno': dict(cow=.32, ws=46, morro='muro', zaga='caja', sec='recta', esq='cuadrada', tum=.78),
    'pickup': dict(cow=.42, ws=35, morro='caja', zaga='caja', sec='recta', esq='cuadrada', tum=.70, deck=1),
    'camperita': dict(cow=.18, ws=31, morro='suave', zaga='recta', sec='dosmil', esq='media', tum=.72, deck=1),
    'monovolumen': dict(cow=.02, ws=29, morro='redondo', zaga='suave', sec='dosmil', esq='media', tum=.73),
    'clasico': dict(cow=.32, ws=41, morro='clasico', zaga='clasica', sec='barril', esq='media', tum=.68, deck=1),
}


def forma(c, q):
    """c: coche del catálogo; q: decisiones de diseño (ver reparto.py). Devuelve la ficha para `Shape`."""
    d = c['dims']
    q = {**CLASES[c['body']], **q}
    ax, W, R, g = d['wb'] / 2, d['W'], d['R'], d['g']
    F = ax + d['fo'] + q.get('vuelo', 0)          # el voladizo delantero puede variar; el largo no
    B = F - d['len']
    H, zc, zN = q['H'], q['zc'], q['zN']
    fl = q.get('fl', (.010, .15))
    W2 = W - q.get('mete', min(.020, fl[0] * .6))     # las aletas ensanchan: la chapa va algo por dentro de la ficha
    nose, tail = [list(p) for p in MORROS[q['morro']]], [list(p) for p in ZAGAS[q['zaga']]]
    kn, kt = q.get('kmorro', 1), q.get('kzaga', 1)
    nose = [(t, a * kn, k) for t, a, k in nose]
    tail = [(t, a * kt, k) for t, a, k in tail]
    deck = bool(q.get('deck'))
    if not deck and 'rg' in q:       # cuánto se adelanta el pie de la luneta respecto al paragolpes
        k = q['rg'] - tail[8][1]
        tail = [(t, a + k * smooth(.5, 1, t), z) for t, a, z in tail]
    F8, B8 = F - nose[8][1], B + tail[8][1]
    nf, nr = ESQUINAS[q['esq']] if isinstance(q['esq'], str) else q['esq']
    if c['body'] in ('pickup', 'camperita'):      # el portón de la caja es casi plano: al bajarlo no puede quedar como un esquí
        nr = max(nr, 8.5)
    Ra = R + q.get('luz', .034)
    kf, kr = .5 ** (1 / nf), .5 ** (1 / nr)
    x0f = max(ax - .22, (ax + Ra + .03 - F8 * kf) / (1 - kf))
    x0r = min(-ax + .24, (-ax - Ra - .03 - B8 * kr) / (1 - kr))
    x0f, x0r = min(x0f, F8 - .12), max(x0r, B8 + .12)
    # ---- capó, luna y techo
    xc = ax - q['cow']
    xA = xc - q.get('curva', .25)
    zw = H - q.get('df', .07)
    run = (zw - zc) / np.tan(np.radians(q['ws']))
    xw = xc - run
    xq = -ax + q['xq']                 # borde trasero del techo, contado desde el eje trasero
    xk = lerp(xw, xq, q.get('xk', .42))
    if deck:
        pie = (B + q['dl'], q['zg'])
    else:
        pie = (B8, q['zT'])
    # el techo nunca cae más deprisa que la luneta: si no, la línea se hunde al llegar al cristal
    kd = q.get('kdr', .28)
    tope = lambda d: 1.5 * d * (1 - kd) / (.45 * (xk - xq)) - (H - d - pie[1]) / max(xq - pie[0], .02)
    if not q.get('hundida') and tope(q['dr']) > 0:
        a, b = 0., q['dr']
        for _ in range(30):
            m = (a + b) / 2
            a, b = (m, b) if tope(m) < 0 else (a, m)
        q['dr'] = a
    zq = H - q['dr']
    p = q.get('panza', .70)
    t = np.array([0, .22, .50, .78])
    for _ in range(40):         # la aleta tiene que pasar por encima de la rueda: si el morro queda más bajo que ella, sube y se abomba lo justo
        capo = [(lerp(F8 - .004, xc, u), zN + (zc - zN) * u ** p) for u in t] + [(xc, zc)]
        hood = lambda x: np.interp(x, [a for a, _ in capo[::-1]], [b for _, b in capo[::-1]])
        if hood(ax) >= 2 * R + q.get('luz', .034) + .048 + .052 or p < .30:
            break
        zN, p = zN + .0025, p - .012
    techo = [(xw, zw), (lerp(xw, xk, .45), H - (H - zw) * .30), (xk, H), (lerp(xk, xq, .55), H - q['dr'] * q.get('kdr', .28)), (xq, zq)]
    # ---- cintura: cresta del costado
    zA = zc - q.get('hombro', .070)
    zT = q['zT']
    bt = q.get('cinta', 'recta')
    xr = xq if not deck else B + q['dl'] + .2
    f = lambda u: lerp(xA, B8 + .16, u)
    zR = zT - q.get('hombroT', .004)
    k = {'recta': (.25, .50, .75), 'cuña': (.14, .40, .76), 'cadera': (.06, .16, .86), 'arco': (.34, .68, .98), 'escalera': (.02, .06, .97)}[bt]
    dip = {'cadera': (-.010, -.012, .012), 'arco': (.004, .012, .018)}.get(bt, (0, 0, 0))
    cresta = [(F8 - .05, zN - .022), (lerp(F8, ax, .45), hood(lerp(F8, ax, .45)) - .036), (ax, max(hood(ax) - .052, min(hood(ax) - .006, 2 * R + q.get('luz', .034) + .046))), (xA, max(zA, min(zA + .02, 2 * R + q.get('luz', .034) + .030)))]
    cresta += [(f(u), lerp(zA, zR, v) + e) for u, v, e in zip((.28, .52, .80), k, dip)] + [(B8 + .14, zR), (B8 - .02, zR - .004)]
    g0 = g - q.get('baja', .012)
    bajo = [(F - .17, g0 - .004), (ax, g0), (ax - .45, g0 + .004), (-ax + .45, g0 + .010), (-ax, g0 + .020), (B + .06, g0 + q.get('sube', .045))]
    o = dict(F=F, B=B, axle=ax, W=W2, R=R, tw=d['tw'], deck=deck, x0f=x0f, nf=nf, x0r=x0r, nr=nr, capo=capo[::1], zN=zN, zchin=g0 - .008 + q.get('barbilla', 0), zT=zT, zdif=g0 + q.get('sube', .045) + .012,
             cresta=cresta, bajo=bajo, xc=xc, zc=zc, xA=xA, xw=xw, xwr=xw - q.get('curvaT', .10), xq=xq, xqr=xq + q.get('curvaQ', .055), techo=techo,
             combaf=q.get('combaf', .011), combar=q.get('combar', .010), combal=q.get('combal', .018), sec=SECCIONES[q['sec']], nose=nose, tail=tail, canto=q.get('canto', .5), pilarA=q.get('pilarA', .8), pilarC=q.get('pilarC', 0 if q['esq'] in ('blanda', 'media') else 1.0), capop=q.get('capop', 2.6))
    pl = {'huso': (.955, .985, 1., 1., .985, .94), 'cintura': (.945, .998, .962, .962, .994, .93), 'caja': (.975, 1., .985, .985, 1., .955), 'avispa': (.95, 1., .945, .955, .985, .93)}[q.get('planta', 'huso')]
    o['planta'] = [(B, pl[0]), (-ax, pl[1]), (-.45, pl[2]), (.30, pl[3]), (ax, pl[4]), (F, pl[5])]
    tum, dz = q['tum'] * W, q.get('canal', .055)
    o['riel'] = [(xw - .10, zw - dz + .002), (lerp(xw, xk, .5), H - (H - zw) * .25 - dz - .010), (xk, H - dz - .016), (lerp(xk, xq, .55), H - q['dr'] * q.get('kdr', .28) - dz - .014), (o['xqr'], zq - dz + .002)]
    o['rielw'] = [(xw - .10, tum * .955), (xk, tum), (o['xqr'], tum * q.get('cierra', .955))]
    if deck:
        xg = B + q['dl']
        o['xg'], o['zg'] = xg, q['zg']
        o['xC'] = max(xg + q.get('curvaC', .17), B8 + .20)
        o['cola'] = [(xg, q['zg']), (lerp(xg, B8, .5), lerp(q['zg'], zT, .5) + q.get('lomo', .008)), (B8 + .02, zT)]
    if q.get('ajusta'):
        o.update(q['ajusta'])
    return o


# ---------------------------------------------------------------- puertas y cristales
def cristales(c, q, h, Ra, zw):
    """Cortes de puertas y ventanillas para una forma `h` (Shape). Devuelve el diccionario `puertas` de la ficha de equipo."""
    q = {**CLASES[c['body']], **q}
    cinco = c['dims']['doors'] == 5
    ax = h.axle
    zs = q.get('talon', h.bottom(0) + .062)
    ap = q.get('pilar', .034)
    marco = q.get('marco', .038)
    belt, rail = h.crest, lambda x: h.rail(x) - .020
    # borde delantero: tan adelante como dejen la rueda y el pilar
    arco = lambda z: ax - np.sqrt(np.maximum(Ra ** 2 - (z - zw) ** 2, 0))
    lim = float(ax - Ra - .055)
    xa = min(h.xA + q.get('adelanta', .05), ax - Ra * .62)
    xa = max(xa, h.xA - .10) if xa > h.xA - .10 else xa
    ts = [0, .10, .22, .36, .52, .70, .92]
    fr, cur = [], q.get('corte_del', 0.)
    for t in ts:
        z = lerp(zs, belt(xa), t)
        x = min(xa + cur * (t - .5) ** 2 * 4 * -.02, float(arco(z)) - .050 if abs(z - zw) < Ra else 9)
        fr.append((x - xa, t))
    # pilar central y borde trasero
    r2 = lambda z: lerp(_atras(h, belt, 0), h.xqr, np.clip((z - belt(h.xq)) / (rail(h.xqr) - belt(h.xq)), 0, 1))
    xR, xT = _atras(h, belt, 0), h.xqr
    g = {}
    dB = q.get('dB', -.035)
    if cinco:
        xb = xa - q.get('largoF', .93 if h.axle > 1.2 else .90)
        xe = q.get('xe', -ax + max(.12, Ra * .46))
        xe = max(xe, xR + .13)
        xe = min(xe, xb - .62)
        gap = q.get('custodia_ancho', 0)
        xt = max(xe + q.get('inclR', .10), xT + .055 + gap * .8)
        xt = min(xt, xb + dB - .30)
        ze = q.get('ze', belt(xe) - .36)
        g.update(xe=xe, xt=xt, ze=ze, xq=min(xe + .04, xb - .5))
        tr = xe
    else:
        L = q.get('largoF', 1.18)
        xb = max(xa - L, -ax + Ra * .45, (h.xC if h.deck else xR) + .16, xT + .07 - dB)
        g['puertas'] = 3
        tr = xb
    pb = {'recto': [(0, 0), (0, .3), (dB * .35, 1)], 'curvo': [(-.022, 0), (-.002, .30), (-.014, 1)], 'delante': [(.030, 0), (.022, .35), (-.012, 1)]}[q.get('pilarB', 'recto')]
    g.update(frente=fr, pilarB=pb, r=q.get('rpuerta', .04), pilar=ap, bajo=zs, xa=xa, xb=xb, dB=dB, marco=marco)
    # triángulo fijo delante de la puerta, cuando el pilar arranca mucho antes que ella
    pil0 = np.array([h.xA - ap, belt(h.xA)])
    pil1 = np.array([h.xwr - ap - .01, rail(h.xwr)])
    L = []
    if pil0[0] - xa > .10:
        xv = xa - .015
        k = (xv - pil0[0]) / (pil1[0] - pil0[0])
        zI = pil0[1] + (pil1[1] - pil0[1]) * k
        g['xv'], g['zv'] = xv, float(zI)
        b = belt(xv) + .022
        if zI - b > .10:
            t = lambda z: pil0[0] + (pil1[0] - pil0[0]) * (z - pil0[1]) / (pil1[1] - pil0[1])
            L.append([(xv + .045, b), (t(b + .012) - .045, b), (t(b + .03) - .050, b + .012), (xv + .045, zI - .055 * (zI - b) / .3 - .02)])
    # custodia: el cristal fijo de detrás
    hueco = tr - xR
    tipo = q.get('custodia', ('larga' if hueco > .34 and not h.deck and c['body'] in ('suv', 'gransuv', 'familiar') else None) if cinco else 'cuarto')
    lado = lambda z, m: lerp(xR, xT, np.clip((z - belt(xR)) / (rail(xT) - belt(xR)), 0, 1.1)) + m
    m = q.get('pilarC_ancho', .075)
    if tipo:
        xi = tr - .018
        b0, b1 = belt(xi) + .020, belt(xR + m) + q.get('sube_custodia', .028)
        if cinco:     # paralela al corte de la puerta trasera
            up = lambda z: lerp(g['xe'], g['xt'], np.clip((z - belt(g['xe']) - .02) / (rail(g['xt']) - belt(g['xe']) - .02), 0, 1)) - .016
        else:
            up = lambda z: xb + dB * np.clip((z - belt(xb)) / (rail(xb) - belt(xb)), 0, 1) - .016
        zt = min(rail(up(9)), rail(xT)) - marco * .9 if tipo != 'ojo' else 0
        if tipo in ('cuarto', 'larga', 'tri'):
            z2 = rail(lado(9, m)) - marco * .9
            if lado(z2, m) > up(z2) - .05:        # el techo acaba antes que la puerta: la ventanilla termina en punta, donde se juntan los dos cantos
                zz = np.linspace(b1 + .02, z2, 60)
                k = [z for z in zz if lado(z, m) < up(z) - .05 and z < rail(up(z)) - marco * .9]
                L += [[(up(b0), b0), (up(k[-1]), k[-1]), (lado(k[-1], m), k[-1]), (lado(b1, m), b1)]] if k else []
            else:
                L.append([(up(b0), b0), (up(rail(up(9)) - marco), rail(up(9)) - marco * .9), (lado(z2, m), z2), (lado(b1, m), b1)])
        elif tipo == 'pico':        # sube por abajo: la línea de cintura se levanta hacia atrás
            z2 = rail(lado(9, m)) - marco * .9
            b1 = lerp(b0, z2, q.get('pico', .55))
            L.append([(up(b0), b0), (up(rail(up(9)) - marco), rail(up(9)) - marco * .9), (lado(z2, m), z2), (lado(b1, m), b1), (lerp(up(b0), lado(b1, m), .45), lerp(b0, b1, .22))])
        elif tipo == 'opera':       # ventanita estrecha e inclinada
            w = q.get('opera', .24)
            at = lambda z: max(lado(z, m), up(z) - w * lerp(1, .55, np.clip((z - b0) / .25, 0, 1)))
            zt = min(rail(up(9)), rail(at(9))) - marco * .9
            L.append([(up(b0) - .01, b0 + .01), (up(zt) - .01, zt), (at(zt), rail(at(zt)) - marco * .9), (at(b0 + .03), b0 + .03)])
    L = [p for p in L if min(np.ptp([a for a, _ in p]), np.ptp([b for _, b in p])) > .055]
    if L:
        g['custodia'] = L if len(L) > 1 else L[0]
        g['rq'] = q.get('rq', .022)
    return g


def _atras(h, belt, m):
    """x del canto trasero de la cabina a la altura de la cintura."""
    return h.xC if h.deck else h.corner(-1)


def ventanas(c, q, h):
    """Luneta y tapa trasera."""
    q = {**CLASES[c['body']], **q}
    W = h.W
    ycm = (W * np.interp(h.x0r, *np.array(h.planta).T)) * .5 ** (1 / h.nr)     # medio ancho de la zaga donde dobla la esquina
    ytop = h.railw(h.xqr)
    zq = h.roof(h.xq)
    H = max(b for _, b in h.techo)
    if h.deck:
        zlo, zhi = h.zg + q.get('luneta_baja', .036), zq - q.get('luneta_alta', .030)
        yb = (W - h.sec[8, 1]) * np.interp(h.xC, *np.array(h.planta).T)
        ylo, yhi = min(yb * q.get('luneta_w', .74), yb - .10), ytop * .80
    else:
        zlo, zhi = h.zT + q.get('luneta_baja', .032), zq - q.get('luneta_alta', .050)
        ylo, yhi = (ycm - h.sec[8, 1] * .75) * q.get('luneta_w', .90), ytop * .80
    e = .035
    return dict(pts=[(0, zlo), (ylo - .04, zlo + .004), (ylo, zlo + e), (lerp(ylo, yhi, .86), lerp(zlo, zhi, .80)), (yhi, zhi - .02), (0, zhi)], r=q.get('luneta_r', .035)), ycm, H
