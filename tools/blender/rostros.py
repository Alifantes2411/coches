"""Cara, zaga y costado de cada coche: rasgos de su marca, hechos como los haría su época y colocados sobre su propia forma.
Coordenadas de dibujo, para que el mismo trazo sirva en un urbano y en una pickup:
  s: recorrido desde el centro (0) hasta donde dobla la esquina (1) y desde ahí hasta el paso de rueda (2);
  u: ancho relativo a la esquina;  v: altura entre el borde de abajo del paragolpes (0) y el del capó o la zaga (1)."""
import numpy as np
from malla import lerp, smooth, sdf, soften, offset_poly

# ---------------------------------------------------------------- contornos de ópticas en su caja (0..1, 0..1): u de dentro a fuera, v de abajo a arriba
FORMAS = {
    'caja': [(0, 0), (1, 0), (1, 1), (0, 1)],
    'cuña': [(0, .30), (.10, .95), (.55, 1), (1, .96), (.88, .45), (.45, .04), (.14, .08)],
    'garra': [(0, .55), (.06, 1), (1, .97), (.95, .55), (.62, .42), (.30, 0), (.12, .06)],
    'gota': [(.02, .44), (0, .82), (.09, .97), (.39, 1), (.71, 1), (.95, 1), (1, .81), (.91, .47), (.67, .09), (.39, 0), (.15, .12)],
    'ojo': [(0, .22), (.12, .62), (.5, .94), (1, 1), (.92, .64), (.6, .16), (.26, 0)],
    'almendra': [(0, .42), (.10, .80), (.42, 1), (.80, .98), (1, .80), (.90, .36), (.55, .04), (.2, .08)],
    'L': [(0, 0), (.38, 0), (.45, .40), (1, .50), (.97, 1), (0, 1)],
    'trapecio': [(0, .10), (0, .92), (.05, 1), (1, 1), (.90, .10), (.82, 0), (.05, 0)],
    'bloque': [(0, .06), (.03, .96), (.97, 1), (1, .55), (.90, .05), (.5, 0)],
    'flecha': [(0, .16), (.10, .55), (.60, .90), (1, 1), (.88, .50), (.48, .04)],
    'hoja': [(0, .30), (.30, .78), (1, 1), (.80, .52), (.40, .04)],
    'ceja': [(0, .05), (.02, .70), (.55, .92), (1, 1), (.96, .45), (.50, .12)],
    'raya': [(0, 0), (0, 1), (1, 1), (.96, 0)],
    'colmillo': [(0, .60), (.04, 1), (1, .92), (.96, .58), (.45, .40), (.34, 0), (.16, .05)],
    'pestaña': [(0, .35), (.05, .85), (.5, .90), (1, 1), (.98, .62), (.60, .36), (.55, 0), (.30, 0), (.26, .30)],
    'bumeran': [(0, .50), (0, 1), (1, 1), (.92, .30), (.62, .04), (.46, .04), (.42, .50)],
    'rombo': [(0, .50), (.08, .98), (.90, 1), (1, .84), (.80, .30), (.40, 0), (.26, .05)],
    'C': [(0, .56), (0, 1), (1, 1), (1, 0), (.58, 0), (.44, .56)],
    'lagrima': [(0, .34), (.10, .80), (.40, 1), (.80, .98), (1, .74), (.94, .30), (.70, .02), (.36, 0), (.10, .12)],
    'cuerno': [(0, .30), (.02, .62), (.40, .74), (.72, 1), (1, 1), (.90, .40), (.60, .10), (.20, .04)],
    'bastion': [(0, 0), (0, .55), (.46, .66), (.52, 1), (1, 1), (1, 0)],
    'gancho': [(0, .62), (0, 1), (1, 1), (1, .30), (.80, 0), (.66, 0), (.70, .55)],
    'ala': [(0, .52), (.05, .86), (.70, 1), (1, .90), (.95, .30), (.55, .02), (.40, .10)],
}
R4 = [(0, 0), (1, 0), (1, 1), (0, 1)]


def rect(a, b, c, d): return [(a, c), (b, c), (b, d), (a, d)]


# dibujos de piloto: zonas en su caja [(contorno, color)…] y color de lo demás
ZONAS = {
    'pisos': ([(rect(.08, .92, .66, .94), 'red'), (rect(.08, .92, .36, .60), 'amber'), (rect(.08, .92, .06, .30), 'white')], 'red'),
    'pisos2': ([(rect(.08, .92, .55, .94), 'red'), (rect(.08, .92, .30, .50), 'white'), (rect(.08, .92, .06, .25), 'red')], 'red'),
    'franja': ([(rect(.05, .95, .58, .92), 'red'), (rect(.05, .50, .10, .50), 'red'), (rect(.56, .95, .10, .50), 'white')], 'red'),
    'clara_abajo': ([(rect(.06, .94, .46, .94), 'red'), (rect(.10, .90, .08, .38), 'white')], 'red'),
    'clara_dentro': ([(rect(.40, .95, .10, .92), 'red'), (rect(.06, .33, .14, .88), 'white')], 'red'),
    'clara_medio': ([(rect(.06, .94, .64, .93), 'red'), (rect(.06, .94, .38, .58), 'white'), (rect(.06, .94, .07, .32), 'red')], 'red'),
    'tres': ([(rect(.03, .30, .10, .90), 'red'), (rect(.36, .64, .10, .90), 'white'), (rect(.70, .97, .10, .90), 'red')], 'red'),
    'barras': ([(rect(.04, .19, .1, .9), 'red'), (rect(.24, .38, .1, .9), 'red'), (rect(.43, .57, .1, .9), 'white'), (rect(.62, .76, .1, .9), 'red'), (rect(.81, .95, .1, .9), 'red')], 'red'),
    'lineas': ([(rect(.05, .95, .72, .86), 'red'), (rect(.05, .95, .46, .60), 'red'), (rect(.05, .45, .16, .34), 'white')], 'red'),
    'hilo': ([(rect(.03, .97, .60, .84), 'red'), (rect(.40, .97, .18, .40), 'white')], 'red'),
    'hilo_humo': ([(rect(.03, .97, .56, .84), 'red'), (rect(.40, .97, .16, .40), 'amber')], 'white'),
    'solo': ([(rect(.05, .95, .10, .90), 'red')], 'red'),
    'solo_blanca': ([(rect(.05, .95, .10, .90), 'white')], 'white'),
    'humo': ([(rect(.05, .46, .12, .88), 'red'), (rect(.54, .95, .50, .88), 'amber'), (rect(.54, .95, .12, .42), 'white')], 'white'),
    'corchete': ([([(.06, .10), (.30, .10), (.30, .26), (.18, .26), (.18, .74), (.94, .74), (.94, .90), (.06, .90)], 'red'), (rect(.42, .94, .16, .50), 'white')], 'red'),
    'ese': ([([(.05, .62), (.95, .62), (.95, .90), (.05, .90)], 'red'), ([(.50, .12), (.90, .12), (.90, .50), (.50, .50)], 'red')], 'red'),
    'rejilla3': ([(rect(.10, .90, .68, .92), 'red'), (rect(.10, .90, .39, .63), 'amber'), (rect(.10, .90, .08, .33), 'white')], 'red'),
}
CIRCULO = lambda cx, cy, r, ry=None, n=26: [(cx + r * np.cos(a), cy + (ry or r) * np.sin(a)) for a in np.arange(n) / n * 2 * np.pi]


class Lienzo:
    """Pasa del dibujo a metros sobre la forma de un coche."""

    def __init__(k, h, Ra):
        k.h, k.Ra = h, Ra
        k.hN, k.hT = h.zN - h.zchin, h.zT - h.zdif
        f, r = h.column(end=1, q=1.), h.column(end=-1, q=1.)
        k.yc, k.yr = f[6, 1], r[6, 1]
        k.sc = f[6, 1] + h.F - f[6, 0]
        k.rc = r[6, 1] + r[6, 0] - h.B
        k.sf = h.W + (h.F - h.axle) - Ra - .045          # final útil: el paso de rueda
        k.sr = h.W + (-h.axle - h.B) - Ra - .045

    def S(k, s): return s * k.sc if s <= 1 else lerp(k.sc, k.sf, s - 1)
    def Q(k, s): return s * k.rc if s <= 1 else lerp(k.rc, k.sr, s - 1)

    def caja(k, forma, s0, s1, v0, v1, tras=False):
        H, f = (k.hT, k.Q) if tras else (k.hN, k.S)
        a, b = f(s0), f(s1)
        P = FORMAS[forma] if isinstance(forma, str) else forma
        return [(lerp(a, b, u), (lerp(v0, v1, v) - 1) * H) for u, v in P]

    def toma(k, P, alta):
        """Media boca, de arriba en el centro a abajo en el centro."""
        if alta:
            return [(u * k.yc, (v - 1) * k.hN) for u, v in P]
        return [(u * k.yc, k.h.zchin + v * k.hN) for u, v in P]


# ---------------------------------------------------------------- bocas y parrillas: medio contorno (u, v)
def trap(w1, w2, v0, v1): return [(0, v1), (w1, v1), (w2, v0), (0, v0)]
def hexa(wt, wm, wb, v0, vm, v1): return [(0, v1), (wt, v1), (wm, vm), (wb, v0), (0, v0)]
def oval(w, v0, v1, n=2.2): return [(w * np.sin(a) ** (2 / n), (v0 + v1) / 2 + (v1 - v0) / 2 * np.sign(np.cos(a)) * abs(np.cos(a)) ** (2 / n)) for a in np.linspace(0, np.pi, 15)]
def bigote(w, v0, v1, cae=.05, punta=.4): return [(0, v1), (w * .5, v1 - cae * .3), (w, v1 - cae), (w * .98, v1 - cae - (v1 - v0) * punta), (w * .5, v0 - cae * .3), (0, v0)]
def sube(w, v0, v1, alza=.10, punta=.6): return [(0, v1), (w * .5, v1 + alza * .35), (w, v1 + alza), (w * .92, v1 + alza - (v1 - v0) * punta), (w * .5, v0 + alza * .2), (0, v0)]
def escudo(w, v0, v1, pico=.3): return [(0, v1), (w * .55, v1 - .02), (w, v1 - (v1 - v0) * .16), (w * .92, v0 + (v1 - v0) * pico), (w * .55, v0 + .015), (0, v0)]
def corazon(w, v0, v1): return [(0, v1 - .02), (w * .35, v1), (w, v1 - (v1 - v0) * .22), (w * .80, v0 + (v1 - v0) * .42), (w * .30, v0 + .02), (0, v0)]


def T(P, tipo, alta=None, **k): return dict(P=P, tipo=tipo, alta=alta, **k)
def lateral(u0, u1, v0, v1, tipo='lamas', inc=0, **k): return dict(P=[(u0 + inc, v1), (u1, v1 - .02), (u1 - .02, v0 + .01), (u0 - inc, v0)], tipo=tipo, lado=1, **k)
def niebla(u, v, r=.045, tipo='niebla', **k): return dict(c=(u, v), r=r, tipo=tipo, lado=1, **k)


# ---------------------------------------------------------------- nervios del costado: d baja desde la cintura en fracción del costado; x por fracción entre ejes (1 eje delantero, 0 trasero)
def costado(k, estilo, f=1., **o):
    h = k.h
    ax = h.axle
    Hc = float(h.crest(0) - h.bottom(0))
    X = lambda t: lerp(-ax, ax, t)
    xF, xB = ax + (h.F - ax) * .55, -ax + (h.B + ax) * .72
    n = lambda pts, h_=.007, a=.10, b=.04, **q: dict(pts=[(X(t) if abs(t) < 3 else t, -d * Hc) for t, d in pts], h=h_ * f, arriba=a, abajo=b, **{'nace': .2, 'muere': .3, **q})
    fr, tr = (xF + ax) / (2 * ax), (xB + ax) / (2 * ax)
    bajo = lambda d=.60, sube=.0, h_=.009: n([(.17, d - sube), (.5, d), (.84, d + .01)], h_, .12, .05, tipo='concha', nace=.12, muere=.12)
    pliegueb = lambda d=.60, h_=.008: n([(.16, d - .05), (.5, d), (.85, d + .01)], h_, .12, .035, hueco=.004, nace=.1, muere=.1)
    G = {
        'recta': [n([(tr, .13), (0, .13), (.5, .14), (1, .13), (fr, .11)], .007, .09, .03, hueco=.004), pliegueb()],
        'media': [n([(tr, .30), (0, .30), (.5, .305), (1, .30), (fr, .28)], .009, .11, .05, hueco=.005, nace=.1), bajo(.66)],
        'doble': [n([(tr, .12), (.5, .13), (fr, .10)], .006, .07, .025, hueco=.003), n([(tr, .24), (.5, .25), (fr, .21)], .006, .05, .03, hueco=.004), pliegueb(.64, .006)],
        'cuña': [n([(tr, .06), (0, .09), (.5, .18), (1, .27), (fr, .30)], .009, .11, .04, hueco=.005), bajo(.62)],
        'cuñabaja': [n([(tr, .10), (0, .13), (.5, .15), (1, .14), (fr, .12)], .006, .09, .035), n([(.12, .42), (.45, .56), (.86, .68)], .012, .16, .045, hueco=.005, nace=.12, muere=.10)],
        'ese': [n([(.42, .22), (.70, .17), (1, .13), (fr, .12)], .008, .10, .04, hueco=.004, nace=.3), n([(tr, .08), (0, .07), (.28, .13), (.55, .24)], .009, .10, .05, hueco=.005, muere=.35), bajo(.62)],
        'cadera': [n([(tr, .07), (0, .06), (.24, .12), (.42, .20)], .013, .10, .07, hueco=.004, muere=.3), n([(.20, .20), (.6, .19), (1, .15), (fr, .12)], .006, .08, .04, nace=.25), bajo(.60, .02, .012)],
        'tornado': [n([(tr, .085), (0, .085), (.5, .09), (1, .10), (fr, .10)], .006, .045, .022, hueco=.006, nace=.08, muere=.12), bajo(.60, 0, .006)],
        'tornado2': [n([(tr, .10), (0, .11), (.5, .14), (1, .16), (fr, .15)], .008, .06, .03, hueco=.007, nace=.08, muere=.15), n([(.15, .50), (.5, .60), (.85, .66)], .012, .15, .05, hueco=.004, nace=.1, muere=.1)],
        'limpia': [bajo(.52, .04, .013), n([(tr, .10), (0, .10), (.25, .14)], .006, .10, .06, muere=.4)],
        'lisa': [bajo(.64, 0, .006)],
        'hombro': [n([(tr, .02), (0, .03), (.5, .05), (1, .07), (fr, .10)], .012, .05, .09, hueco=.003, nace=.1), bajo(.60, 0, .008)],
        'lanza': [n([(tr, .16), (0, .15), (.5, .18), (.90, .24)], .010, .10, .035, hueco=.006, nace=.1, muere=.12), n([(.14, .56), (.5, .54), (.86, .46)], .011, .05, .14, nace=.12, muere=.12)],
        'filo': [n([(tr, .14), (0, .16), (.35, .21), (.95, .34)], .012, .13, .035, hueco=.007, nace=.1, muere=.12), n([(.30, .10), (.7, .10), (1, .10), (fr, .09)], .006, .08, .05, nace=.3), n([(.14, .58), (.5, .66), (.85, .70)], .012, .16, .04, hueco=.004, nace=.1, muere=.1)],
        'bisel': [n([(.05, .46), (.40, .40), (.72, .20), (.98, .10)], .011, .10, .10, tipo='pliegue', nace=.1, muere=.15), n([(.02, .40), (.3, .62), (.85, .64)], .010, .14, .05, nace=.12, muere=.12)],
        'aletas': [n([(tr, .30), (-.10, .10), (.08, .12), (.24, .40), (.30, .62)], .016, .07, .08, nace=.12, muere=.15), n([(.80, .50), (.74, .28), (.9, .12), (1.06, .06), (fr, .08)], .012, .06, .09, nace=.2, muere=.2), n([(.30, .13), (.55, .14), (.76, .16)], .005, .06, .03, nace=.1, muere=.1)],
        'pontoon': [n([(tr, .13), (0, .12), (.5, .17), (1, .19), (fr, .18)], .008, .05, .10, hueco=.002), n([(.17, .62), (.5, .62), (.84, .62)], .005, .04, .03, nace=.05, muere=.05)],
        'chapa': [n([(tr, .13), (.5, .13), (fr, .13)], .010, .035, .025, hueco=.005, nace=.05, muere=.05), n([(.17, .60), (.5, .60), (.84, .60)], .010, .04, .03, hueco=.004, nace=.04, muere=.04)],
        'musculo': [n([(tr, .18), (0, .14), (.5, .22), (1, .20), (fr, .16)], .012, .10, .10, nace=.1), n([(tr, .02), (0, -.01), (.22, .05), (.36, .12)], .010, .06, .08, muere=.25), bajo(.62, .02, .010)],
        'toma': [n([(.10, .16), (.30, .22), (.58, .34), (.82, .46)], .016, .14, .06, hueco=.008, nace=.06, muere=.2), n([(.12, .62), (.4, .60), (.80, .54)], .012, .06, .14, nace=.08, muere=.2)],
        'pala': [n([(.06, .10), (.35, .20), (.70, .26), (1, .20), (fr, .16)], .008, .10, .05, nace=.1), n([(.05, .56), (.35, .44), (.60, .38)], .018, .16, .09, tipo='concha', nace=.05, muere=.3)],
    }
    return [dict(x) for x in G[estilo]]


def capo(k, estilo):
    h = k.h
    a, b = h.F8 - .05, h.xA + .16
    y = k.yc
    L = lambda y0, y1, h_=.007, A=.09, B=.045, **q: dict(zona='capo', pts=[(a, y0), (lerp(a, b, .5), (y0 + y1) / 2), (b, y1)], tipo='pliegue', h=h_, arriba=A, abajo=B, nace=.10, muere=.10, **q)
    return {
        '': [], 'dos': [L(y * .55, y * .68)], 'uve': [L(y * .34, y * .74, .008)], 'domo': [L(y * .40, y * .46, .014, .10, .06)], 'cuatro': [L(y * .30, y * .42, .006, .06, .03), L(y * .66, y * .80, .008, .06, .04)],
        'ancho': [L(y * .72, y * .82, .010, .08, .05)], 'afilado': [L(y * .26, y * .62, .011, .05, .05, hueco=.004)], 'lomo': [dict(zona='capo', pts=[(a, 0), (b, 0)], tipo='domo', h=.0, arriba=.1, abajo=.1)][:0] + [L(y * .16, y * .24, .012, .06, .05)],
        'musculo': [L(y * .28, y * .40, .018, .07, .06), L(y * .74, y * .84, .008, .06, .05)],
    }[estilo]
