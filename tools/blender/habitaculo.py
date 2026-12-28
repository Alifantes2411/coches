"""Interior: suelo, salpicadero, relojes, volante, asientos, consola, paneles de puerta y bandeja o caja de carga."""
import numpy as np
from malla import *
from malla import _inward
from chapa import tira, tubo, aligera
from piezas import Patch, X, Y, Z
from cara import coloca, base
import acabados as ac

EX, EY, EZ = np.eye(3)
CUAD = np.array([[-1, -1], [1, -1], [1, 1], [-1, 1]], float)


def cojin(secs, e=3.2, n=44, angle=60):
    """Volumen blando: secciones (centro, medio ancho, medio alto, eje u, eje v) de esquinas redondeadas."""
    t = np.arange(n) / n * 2 * np.pi
    cu, cv = np.sign(np.cos(t)) * abs(np.cos(t)) ** (2 / e), np.sign(np.sin(t)) * abs(np.sin(t)) ** (2 / e)
    S = [np.asarray(c, float) + np.outer(cu * a, u) + np.outer(cv * b, v) for c, a, b, u, v in secs]
    return tubo(np.array(S), angle=angle)


def hacia(M, d):
    """Da la vuelta a una lámina si mira al lado contrario de d."""
    return M if (M.N @ np.asarray(d, float)).mean() > 0 else Mesh(M.P, -M.N, M.T[:, ::-1], M.G)


class Habitaculo:
    def habitaculo(s):
        h, c = s.s, s.c
        o = s.oi = {'ancho_asiento': .50, **c.get('interior', {})}
        pu = c['puertas']
        s.zs = pu['bajo'] + o.get('suelo', -.020)                      # suelo del coche
        s.wi = h.W - .135                                             # medio ancho útil
        s.xcf = pu['xa'] + o.get('fuego', .10)                         # mamparo
        s.ojo = np.array(o['ojo'])                                    # ojos del piloto: los mismos que usa la cámara interior del juego
        s.pared = 1.
        if c['porton']['tipo'] == 'caja' and s.plazas < 4:      # cabina corta: la cabeza y el respaldo no pueden quedar en la pared de atrás
            xp = float(lerp(h.xg, h.xq, np.clip((s.ojo[2] - h.zg) / (float(np.ravel(h.roof(h.xq))[0]) - h.zg), 0, 1)))
            s.ojo[0] = max(s.ojo[0], xp + .28)
            s.pared = s.ojo[0] - xp
        s.xf = o.get('x_del', s.ojo[0] + .155)
        s.x_atras = o.get('x_atras', min(pu.get('xe', pu['xb'] - .75) + (.02 if h.deck else -.05), max(s.xf - .215 - .62 - .10, -h.axle + .10)))   # respaldo trasero
        s.suelo()
        s.salpicadero()
        s.volante()
        s.asientos()
        s.consola()
        s.paneles()
        s.carga()
        s.cinturones()

    def hilo(s, q, col=None, up=None, gr=.0030, lado=False):
        """Costura vista: puntadas sueltas sobre la línea q (en los niveles ligeros no se ve)."""
        q = np.asarray(q, float)
        L = np.linalg.norm(np.diff(q, axis=0), axis=1).sum()
        n = max(2, int(L / .0085))
        p = resample(q, 2 * n)
        a, b = p[0::2], p[1::2]
        t = unit(b - a)
        u = np.broadcast_to(np.array([0, 0, 1.]) if up is None else np.asarray(up, float), a.shape) if np.ndim(up) < 2 or up is None else resample(np.asarray(up, float), n)
        w = unit(np.cross(t, u))
        u = unit(np.cross(w, t))
        k = gr / 2
        sec = [(-1, -.6), (-.6, .8), (.6, .8), (1, -.6)]
        P = np.stack([c + w * k * x + u * k * z for c in (a, a + (b - a) * .15 + u * k * .6, b - (b - a) * .15 + u * k * .6, b) for x, z in sec], 1)
        T = [[4 * r + i, 4 * r + i + 1, 4 * r + i + 5] for r in range(3) for i in range(3)] + [[4 * r + i, 4 * r + i + 5, 4 * r + i + 4] for r in range(3) for i in range(3)]
        T = np.array(T)
        T = (T[None] + (np.arange(n) * 16)[:, None, None]).reshape(-1, 3)
        Q = P.reshape(-1, 3)
        f = np.cross(Q[T[:, 1]] - Q[T[:, 0]], Q[T[:, 2]] - Q[T[:, 0]])
        if (f * np.repeat(u, 18, 0)).sum() < 0:
            T = T[:, ::-1]
        M = Mesh(Q, np.zeros((n * 16, 3)), T).renormal(60)
        with s.ve('fino'):
            (s.lr if lado else s.add)(lado or 'Interior', M, col or s.oi.get('hilo', 'costura'))

    def cinturones(s):
        """Cinturones delanteros: del montante al anclaje del suelo pegados al respaldo, con su paso, su lengüeta y el cierre junto al túnel."""
        h, I = s.s, 'Interior'
        pu = s.c['puertas']
        y0, xb = s.ojo[1], pu['xb'] - .03
        zp = min(h.rail(xb) - .13, s.zs + 1.02)
        yp = s.wi + .045 - .10 * smooth(h.crest(xb), h.rail(xb), zp)
        piv = np.array([xb, yp, zp])
        a = np.array([s.xf - .30, y0 + .20, s.zs + .62])
        b = np.array([s.xf - .19, y0 + .275, s.zs + .10])
        q = resample(np.stack([piv - [0, .004, .012], lerp(piv, a, .5) + [0, 0, -.012], a + [.02, .035, 0], lerp(a, b, .5) + [-.005, .050, 0], b]), 26)
        n = np.repeat([[.35, -1., 0]], 26, 0)
        s.lr(I, sweep(q, .046, .0016, up=n, round_=False), 'cinturon')
        s.lr(I, sweep(np.stack([piv - [0, .0, .030], [xb - .01, yp + .012, s.zs + .18]]), .046, .0016, up=(0, -1., 0), round_=False), 'cinturon')
        s.lr(I, box(piv, (.075, .012, .036), .005, 3), 'negro')
        s.lr(I, box(piv + [0, -.007, -.010], (.056, .006, .006), .002), 'cromo')
        c = q[13]
        s.lr(I, box(c + [.006, -.010, 0], (.012, .040, .055), .004, 3), 'negro')
        s.lr(I, box(c + [.008, -.012, -.040], (.004, .032, .030), .0015), 'acero')
        k = np.array([s.xf - .13, y0 - .265, s.zs + .285])
        s.lr(I, sweep(np.stack([k - [.01, 0, .14], k - [0, 0, .03]]), .022, .010, up=(1., 0, 0), round_=3), 'negro')
        s.lr(I, box(k, (.030, .022, .062), .005, 3), 'negro')
        s.lr(I, box(k + [0, 0, .0315], (.020, .013, .003), .001), 'ambar' if s.year < 1990 else 'cinta')

    def quad(s, part, c, r, u, hw, hh, n, mat, dib=None):
        Q = c + np.outer(CUAD[:, 0] * hw, r) + np.outer(CUAD[:, 1] * hh, u)
        T = np.array([[0, 1, 2], [0, 2, 3]])
        T = T if np.cross(Q[1] - Q[0], Q[2] - Q[0]) @ n > 0 else T[:, ::-1]
        s.add(part, Mesh(Q, np.repeat(np.asarray(n, float)[None], 4, 0), T), mat, uv=None if not dib else (ac.en_tesela if dib in ac.TESELAS else ac.recorte)(dib, (CUAD[:, 0] + 1) / 2, (CUAD[:, 1] + 1) / 2))

    def suelo(s):
        h = s.s
        I = 'Interior'
        zs, w = s.zs, s.wi + .055
        x0, x1 = s.xcf, s.x_atras - .02
        y = np.array([-w, -.22, -.17, -.12, -.07, 0, .07, .12, .17, .22, w])
        tun = s.oi.get('tunel', .10)
        z = np.array([0, 0, .25, .75, 1, 1, 1, .75, .25, 0, 0]) * tun + zs
        xs = [x0 + .03, x0, x0 - .10, x1 + .24, x1 + .10, x1]
        dz = [.30, .17, 0, 0, .13, .13]
        P = np.stack([np.stack([np.full(11, a), y, np.maximum(z, zs + b)], 1) for a, b in zip(xs, dz)])
        s.add(I, hacia(grid(P, angle=40), EZ), 'moqueta')
        zt = h.zc - .03
        P = np.array([[[x0, -w, zs], [x0, w, zs]], [[x0 + .04, -w, zs + .35], [x0 + .04, w, zs + .35]], [[x0 + .02, -w, zt], [x0 + .02, w, zt]]])
        s.add(I, hacia(grid(P, angle=20), -EX), 'moqueta')
        xa = s.c['puertas']['xa']
        w = min(w, s.costado(np.array([[xa - .050, v] for v in np.linspace(zs + .10, zt - .02, 6)]))[0][:, 1].min() - .086)      # detrás del panel de la puerta
        P = np.array([[[x0 + .03, w, zs], [x0 + .03, w, zt]], [[xa - .050, w, zs], [xa - .050, w, zt]]])
        s.lr(I, hacia(grid(P, angle=20), -EY), 'plastico_int')
        for sg in (1, -1):
            s.add(I, box((s.xcf - .32, sg * .38, zs + .010), (.46, .40, .012), .005), 'goma')
            for k in range(7):
                s.add(I, box((s.xcf - .32, sg * .38 - .15 + k * .05, zs + .017), (.38, .012, .006), .002), 'goma')

    def salpicadero(s):
        h, o = s.s, s.oi
        I = 'Interior'
        w = s.wi + .03
        zc = h.zc - .012
        moderno = s.year >= 2009
        n = 61
        y = np.linspace(-w, w, n)
        q = abs(y) / h.wide(h.xA, 8)
        xg = h.xA + (h.xc - h.xA) * (1 - np.clip(q, 0, 1) ** 2.2)        # pie del parabrisas
        zg = h.crest(h.xA) + (h.zc - h.crest(h.xA)) * (1 - np.clip(q, 0, 1) ** 2)
        xf = h.xA - o.get('salpi', .235) - .030 * (1 - (y / w) ** 2)       # borde que mira al conductor
        ztop = zc - .035
        cap = .030 * np.exp(-((y - s.ojo[1]) / .17) ** 4) if not moderno else 0 * y
        cen = np.exp(-(y / .15) ** 6)
        F = [(xg + .015, zg - .020), (xg - .05, zg - .021), (xg - .10, zg - .022), (lerp(xg, xf, .40), lerp(zg - .022, ztop, .6) + cap * .15), (lerp(xg, xf, .62), ztop + cap * .5), (lerp(xg, xf, .75), ztop + cap * .85),
             (xf + .045, ztop - .003 + cap), (xf + .022, ztop - .008 + cap), (xf + .008, ztop - .018 + cap), (xf, ztop - .036 + cap * .5), (xf + .003, ztop - .055),
             (xf + .016 - .020 * cen, ztop - .10), (xf + .012 - .024 * cen, ztop - .14), (xf + .008 - .026 * cen, ztop - .185), (xf + .015 - .033 * cen, ztop - .23), (xf + .030 - .040 * cen, ztop - .27),
             (xf + .065 - .075 * cen, ztop - .305), (xf + .110 - .11 * cen, ztop - .33), (xf + .22 - .12 * cen, ztop - .335 + 0 * cen)]
        P = np.stack([np.stack([a, y, np.broadcast_to(b, y.shape)], 1) for a, b in F], 1)
        M = grid(P, angle=55)
        if M.N[(M.P[:, 2] > ztop - .02)][:, 2].mean() < 0:
            M = Mesh(M.P, -M.N, M.T[:, ::-1])
        up = M.center()[:, 2] > ztop - .060
        s.add(I, M.take(up), 'salpicadero')
        s.add(I, M.take(~up), o.get('bajo_acabado', 'plastico_int'))
        yy = np.linspace(-w + .02, w - .02, 41)     # moldura a lo ancho
        xm = np.interp(yy, y, xf)
        s.add(I, sweep(np.stack([xm + .001, yy, np.full(41, ztop - .066)], 1), .020 if not moderno else .012, .012, up=np.repeat([[-1., 0, .1]], 41, 0)), o.get('moldura', 'gris_int'))
        # costura del borde
        s.hilo(np.stack([np.interp(yy, y, xf) + .020, yy, ztop - .0055 + np.interp(yy, y, cap)], 1))
        # relojes: visera y cuadro
        yd = float(s.ojo[1])
        xq = float(np.interp(yd, y, xf))
        zq = ztop + .012
        a = unit(np.array([-1., 0, .30]))
        r = -EY
        u = unit(np.array([.30, 0, 1.]))
        cw, ch = .150, .058
        cc = np.array([xq + .050, yd, zq])
        t = np.linspace(np.pi * -.04, np.pi * 1.04, 30)
        arc = lambda k, d: cc + np.outer(np.cos(t) * cw * k, EY) + np.outer(np.sin(t) * ch * k * 1.12 - .030, u) + a * d
        s.add(I, hacia(tira([arc(1.0, .060), arc(1.04, .066), arc(1.10, .066), arc(1.16, .062), arc(1.24, .03), arc(1.30, .0), arc(1.40, -.07)], ['x'] * 6, 60, cerrada=False)[0][0], u), 'salpicadero')
        s.add(I, hacia(tira([arc(1.0, .060), arc(.98, .004)], ['x'], 50, cerrada=False)[0][0], -u), 'negro')
        s.quad(I, cc + a * .006 + u * .004, r, u, cw * .98, ch * .72, a, 'Detail', f"relojes{o.get('relojes', 2 if s.deportivo else 0 if s.year < 2000 else 1 if s.year < 2016 else 3)}")
        # consola central: pantalla o radio, aireadores y mandos
        xc0 = float(np.interp(0, y, xf))
        fx = lambda z: float(np.interp(z, [ztop - .27, ztop - .185, ztop - .10, ztop - .036], [xc0 - .010, xc0 - .018, xc0 - .004, xc0]))
        pw, ph = (.115, .062) if moderno else (.090, .030)
        pz = ztop - (.010 if moderno else .118)
        px = xc0 - .020 if moderno else fx(pz) - .004
        a2, u2 = unit(np.array([-1., 0, .18 if moderno else .10])), unit(np.array([.18 if moderno else .10, 0, 1.]))
        if moderno:
            s.add(I, box((px + .008, 0, pz), (.014, pw * 2 + .016, ph * 2 + .016), .005, R=np.stack([a2, np.cross(u2, a2), u2], 1)), 'negro_brillo')
        s.quad(I, np.array([px, 0, pz]) + a2 * .0015, r, u2, pw, ph, a2, 'Detail', f"pantalla{o.get('pantalla', 0 if s.year < 1999 else 1 if s.year < 2009 else 2 if s.year < 2018 else 3)}")
        zv = ztop - (.105 if moderno else .062)
        for yv, ww in ((-.075, .062), (.075, .062), (w - .085, .055), (-w + .085, .055)):
            xv = float(np.interp(yv, y, xf)) + (fx(zv) - xc0 if abs(yv) < .1 else .004)
            if o.get('aire', 'recto') == 'redondo':
                rr = .034
                s.add(I, coloca(lathe([(rr * 1.22, -.004), (rr * 1.20, .007), (rr * 1.06, .010), (rr, .004), (rr * .98, -.012), (.0004, -.012)], 32, angle=45), np.array([xv, yv, zv + .004]), (-1., 0, .05)), 'gris_int')
                for j in range(-2, 3):
                    ll = np.sqrt(max(0, 1 - (j * .36) ** 2)) * rr
                    s.add(I, box((xv - .004, yv, zv + .004 + j * rr * .36), (.010, ll * 2, .003), .001), 'negro')
            else:
                s.add(I, box((xv, yv, zv), (.012, ww * 2 * .96, .052), .005, 3), 'gris_int')
                for j in range(5):
                    s.add(I, box((xv - .006, yv, zv - .018 + j * .009), (.008, ww * 2 * .84, .0034), .001), 'negro')
                s.add(I, box((xv - .010, yv, zv), (.006, .010, .010), .002), 'cromo')
        for j in (-1, 0, 1):
            zz = ztop - .205
            p = np.array([fx(zz) - .001, j * .062, zz])
            s.add(I, coloca(lathe([(.0004, .021), (.014, .020), (.0165, .017), (.0185, .006), (.021, .003), (.022, 0)], 32, angle=35), p, (-1., 0, .1)), 'gris_int')
            s.add(I, box(p + [-.0215, 0, .011], (.002, .0025, .009)), 'blanco_reflex')
        for j in range(6):
            zz = ztop - .160
            s.add(I, box((fx(zz) - .003, -.082 + j * .0328, zz), (.010, .027, .015), .003), 'negro')
        s.xc0, s.ztop = xc0, ztop
        # columna de dirección y mandos
        s.pvol = np.array([np.clip(xq - .115 - o.get('vol_x', 0), s.ojo[0] + .38, s.ojo[0] + .54), yd, ztop - .075 + o.get('vol_z', 0)])
        s.avol = unit(np.array([-1., 0, .42]))
        s.add(I, sweep(resample(np.stack([s.pvol - s.avol * .22, s.pvol - s.avol * .04]), 4), .078, .072, up=EZ, round_=2, taper=[1, 1, 1, .92]), 'plastico_int')
        for sg in (1, -1):
            q = s.pvol - s.avol * .055
            s.add(I, sweep(resample(np.stack([q + [0, sg * .03, 0], q + [.01, sg * .16, .012]]), 5), .013, .011, round_=2, taper=[1, .9, .9, 1.2, 1.1]), 'negro')
        yg = np.linspace(-.52, -.20, 12)     # guantera
        for dz in (-.150, -.262):
            s.add(I, sweep(np.stack([np.interp(yg, y, xf) + (.0095 if dz > -.2 else .026), yg, np.full(12, ztop + dz)], 1), .004, .004, round_=False), 'junta')
        s.add(I, box((float(np.interp(-.36, y, xf)) + .006, -.36, ztop - .170), (.014, .07, .014), .004), 'negro')

    def volante(s):
        W = 'Steering_Wheel'
        p, a = s.pvol, s.avol
        B = base(a)
        Rv = .182
        t = np.arange(64) / 64 * 2 * np.pi
        aro = p + (np.outer(np.cos(t), B[:, 0]) + np.outer(np.sin(t), B[:, 2])) * Rv
        nn = unit(aro - p)
        n2 = 12
        g = np.arange(n2) / n2 * 2 * np.pi
        S = aro[:, None] + (np.cos(g)[None, :, None] * nn[:, None] + np.sin(g)[None, :, None] * a) * .0148
        s.add(W, orient_local(grid(S, closed_u=True, closed_v=True, angle=80), aro), 'cuero_negro')
        q = p + (np.outer(np.cos(t), B[:, 0]) + np.outer(np.sin(t), B[:, 2])) * (Rv - .0148)
        s.add(W, sweep(q, .003, .0026, up=np.repeat(a[None], 64, 0), closed=True, round_=False), s.oi.get('hilo', 'costura'))
        depor = s.deportivo
        for g in ((-90, 0, 180) if depor or s.year >= 2009 else (-150, -30, 90)):
            g = np.radians(g) if B[2, 2] > 0 else -np.radians(g)
            d = np.cos(g) * B[:, 0] + np.sin(g) * B[:, 2]
            q = np.stack([p - a * .028 + d * .02, p - a * .022 + d * .09, p - a * .004 + d * (Rv - .008)])
            s.add(W, sweep(resample(q, 9), .046, .013, up=a, taper=np.linspace(1.15, .62, 9)), 'gris_int')
        s.add(W, coloca(lathe([(.0004, .005), (.020, .0045), (.038, .002), (.048, -.003), (.054, -.012), (.057, -.024), (.050, -.045)], 40, angle=60), p, a), 'plastico_int')
        with s.rasgo('emblema_volante'):
            s.emblema(W, p + a * .0045, a, .020, .003)

    def asiento(s, x, y, w=.25, alto=.60, tela='tapiceria', centro='asiento', cabecera=True, depor=False, z=None, incl=18):
        """Asiento delantero: banqueta y respaldo con orejas, centro en el color de la marca, vivos cosidos y reposacabezas."""
        I = 'Interior'
        z = (s.zs + .235) if z is None else z
        hilo = s.oi.get('hilo', 'costura')
        s.add(I, box((x + .02, y, s.zs + .085), (.42, .35, .12), .02), 'plastico_int')
        for sg in (1, -1):
            s.add(I, box((x + .02, y + sg * .15, s.zs + .014), (.62, .035, .024), .004), 'acero')
        L = .50
        xs = np.linspace(-.5, .5, 13)
        b = .062
        sec = [((x + .02 + k * L, y, z - .010 + .022 * k + .012 * np.cos(k * np.pi)), w * (1 - .12 * smooth(.30, .5, k)), b * (1 - .55 * abs(2 * k) ** 5), EY, EZ) for k in xs]
        s.add(I, cojin(sec, 3.4), tela)
        top = lambda k: np.array([x + .02 + k * L * .84, y, z + .046 + .020 * k + .012 * np.cos(k * np.pi)])
        # el centro va en bandas mullidas separadas por costuras
        nb = 4
        for i in range(nb):
            ks = np.linspace(-.5 + i / nb + .008, -.5 + (i + 1) / nb - .008, 5)
            s.add(I, cojin([(top(k), w * .60, .018 * (1 - .55 * abs(2 * (j / 4) - 1) ** 4), EY, EZ) for j, k in enumerate(ks)], 4.5, 44), centro)
        o = .034 if depor else .022
        for sg in (1, -1):
            S = [((x + .02 + k * L * .92, y + sg * (w - .030), z + .038 + .02 * k), .036, (.034 + o) * (1 - .7 * abs(2 * k) ** 4), EY, EZ) for k in xs]
            s.add(I, cojin(S, 2.4, 32), tela)
            q = np.array([top(k) + [0, sg * w * .625, .012] for k in np.linspace(-.48, .48, 14)])
            s.hilo(q, hilo)
        a = np.radians(incl)
        up, fw = np.array([-np.sin(a), 0, np.cos(a)]), np.array([np.cos(a), 0, np.sin(a)])
        p0 = np.array([x - .215, y, z + .005])
        ts = np.linspace(0, 1, 15)
        anch = w * (1 - .02 * ts - (.16 if depor else .22) * smooth(.62, 1, ts))
        gro = .060 - .016 * ts
        S = [(p0 + up * (t * alto) - fw * .012, anch[i] * (1 - .30 * max(0, (t - .92) / .08) ** 2), gro[i] * (1 if t < .95 else .62), EY, fw) for i, t in enumerate(ts)]
        s.add(I, cojin(S, 3.6), tela)
        fr = lambda t: p0 + up * (t * alto) + fw * (.040 - .012 * t + .008 * np.sin(np.pi * t))
        nb = 5
        for i in range(nb):
            kt = np.linspace(.10 + .76 * i / nb + .006, .10 + .76 * (i + 1) / nb - .006, 5)
            s.add(I, cojin([(fr(t), w * .58 * (1 - .16 * t), .016 * (1 - .55 * abs(2 * (j / 4) - 1) ** 4), EY, fw) for j, t in enumerate(kt)], 4.5, 44), centro)
        for sg in (1, -1):
            S = [(p0 + up * (lerp(.06, .80, t) * alto) + EY * sg * (np.interp(lerp(.06, .80, t), ts, anch) - .030) + fw * (.030 + (.030 if depor else .014) * np.sin(np.pi * t)), .034, (.034 + o * .6) * (1 - .6 * abs(2 * t - 1) ** 4), EY, fw) for t in ts]
            s.add(I, cojin(S, 2.4, 32), tela)
            q = np.array([fr(t) + EY * sg * w * .60 * (1 - .16 * t) + fw * .010 for t in np.linspace(.09, .87, 16)])
            s.hilo(q, hilo, fw)
        # bolsillo y tapa de plástico del respaldo por detrás
        s.add(I, box(p0 + up * alto * .40 - fw * .068, (.012, w * 1.5, alto * .55), .005, R=np.stack([fw, EY, up], 1)), 'plastico_int')
        if cabecera:
            q = p0 + up * (alto + .075) + fw * .012
            S = [(q + up * (.135 * (t - .5)), .125 * (1 - .22 * abs(2 * t - 1) ** 3), .040 * (1 - .45 * abs(2 * t - 1) ** 3), EY, fw) for t in np.linspace(0, 1, 11)]
            s.add(I, cojin(S, 3), tela)
            for sg in (1, -1):
                s.add(I, sweep(np.stack([p0 + up * (alto - .02) + EY * sg * .045, q - up * .05 + EY * sg * .045]), .010, .010, round_=2), 'cromo')

    def asientos(s):
        h, c, o = s.s, s.c, s.oi
        pu = c['puertas']
        xf = s.xf
        alto = min(.62, h.roof(xf - .3) - s.zs - .235 - .27)
        depor = s.deportivo
        for sg in (1, -1):
            s.asiento(xf, sg * o.get('y_del', s.ojo[1]), o['ancho_asiento'] / 2, alto, depor=depor, incl=12 if s.pared < .40 else 18)
        s.xresp, s.zresp = xf - .5, s.zs + .7
        if s.plazas < 4:
            return
        I = 'Interior'
        caja = c['porton']['tipo'] == 'caja'        # en una pickup el respaldo va casi vertical contra la pared de la cabina
        xb, w = s.x_atras + (.20 if caja else .16), s.wi - .045
        z = s.zs + .245
        hilo = o.get('hilo', 'costura')
        ks = np.linspace(-.5, .5, 13)
        S = [((xb + .12 + k * .46, 0, z + .018 * k), w, .075 * (1 - .5 * abs(2 * k) ** 5), EY, EZ) for k in ks]
        s.add(I, cojin(S, 5, 44), 'tapiceria')
        a = np.radians(o.get('incl_tras', 7 if caja else 22))
        up, fw = np.array([-np.sin(a), 0, np.cos(a)]), np.array([np.cos(a), 0, np.sin(a)])
        p0 = np.array([xb - .10, 0, z + .02])
        al = min(.56, (h.crest(xb - .3) + .055 - z) / np.cos(a))
        ts = np.linspace(0, 1, 13)
        S = [(p0 + up * t * al, w * (1 - .03 * t), .058 * (1 - .45 * max(0, (t - .85) / .15) ** 2), EY, fw) for t in ts]
        s.add(I, cojin(S, 6, 44), 'tapiceria')
        for sg in (1, -1):
            for i in range(3):
                kk = np.linspace(-.5 + i / 3 + .01, -.5 + (i + 1) / 3 - .01, 5)
                s.add(I, cojin([((xb + .13 + k * .40, sg * .345, z + .068 + .014 * k), .170, .016 * (1 - .55 * abs(2 * j / 4 - 1) ** 4), EY, EZ) for j, k in enumerate(kk)], 5, 40), 'asiento')
                kt = np.linspace(.12 + .78 * i / 3 + .008, .12 + .78 * (i + 1) / 3 - .008, 5)
                s.add(I, cojin([(p0 + up * (t * al) + EY * sg * .345 + fw * .052, .165, .016 * (1 - .55 * abs(2 * j / 4 - 1) ** 4), EY, fw) for j, t in enumerate(kt)], 5, 40), 'asiento')
            for e in (.175, -.175):
                q = np.array([p0 + up * (t * al) + EY * (sg * .345 + e) + fw * .060 for t in np.linspace(.10, .92, 9)])
                s.hilo(q, hilo, fw)
            q = p0 + up * (al + .040) + EY * sg * .345 + fw * .004
            S = [(q + up * (.10 * (t - .5)), .120 * (1 - .25 * abs(2 * t - 1) ** 3), .038 * (1 - .45 * abs(2 * t - 1) ** 3), EY, fw) for t in np.linspace(0, 1, 9)]
            s.add(I, cojin(S, 3), 'tapiceria')
        s.zresp = p0[2] + al * np.cos(a)
        s.xresp = p0[0] - al * np.sin(a) - .06

    def consola(s):
        h, o = s.s, s.oi
        I = 'Interior'
        zs, tun = s.zs, o.get('tunel', .10)
        x0, x1 = s.xc0 + .05, s.xf - .16
        z0 = s.ztop - .325
        L = np.linspace(0, 1, 15)
        zt = lerp(z0, zs + tun + .115, smooth(0, .35, L)) + .05 * smooth(.62, .70, L)
        S = []
        for i, t in enumerate(L):
            x, w = lerp(x0, x1, t), .105 - .015 * t
            S.append([[x, -w, zs + .02], [x, -w, zt[i] - .016], [x, -w + .005, zt[i] - .005], [x, -w + .016, zt[i]], [x, w - .016, zt[i]], [x, w - .005, zt[i] - .005], [x, w, zt[i] - .016], [x, w, zs + .02]])
        s.add(I, tubo(np.array(S), angle=50), 'plastico_int')
        zt_ = lambda t: float(np.interp(t, L, zt))
        # palanca de cambios con su fuelle
        g = np.array([lerp(x0, x1, .40), 0, zt_(.40)])
        a = unit(np.array([-.12, 0, 1.]))
        s.add(I, coloca(lathe([(.056, -.002), (.054, .004), (.050, .005), (.044, .014), (.046, .018), (.036, .028), (.036, .033), (.026, .042), (.024, .048), (.013, .058)], 28, angle=60), g, a), 'cuero_negro')
        s.add(I, sweep(np.stack([g + a * .05, g + a * .125]), .010, .010, round_=2), 'cromo')
        s.add(I, coloca(orient(lathe([(.0004, .176), (.010, .1745), (.017, .170), (.0215, .158), (.0215, .146), (.016, .130), (.0105, .122), (.0085, .118)], 28, angle=60)), g, a), 'negro_brillo')
        # freno de mano, posavasos y apoyabrazos
        g = np.array([lerp(x0, x1, .74), .040, zt_(.70) + .004])
        s.add(I, sweep(resample(np.stack([g + [.06, 0, 0], g + [-.10, 0, .030]]), 6), .022, .024, round_=2, taper=[.8, .9, 1, 1.1, 1.1, .8]), 'cuero_negro')
        for i in range(2):
            c = np.array([lerp(x0, x1, .53 + .12 * i), -.035, zt_(.53 + .12 * i) + .0015])
            s.add(I, coloca(lathe([(.037, 0), (.036, .0035), (.033, .0035), (.031, .001), (.0004, -.0)], 28, angle=40), c, EZ), 'negro')
        # pedales
        for y, w in ((.29, .05), (.37, .058), (.47, .045)):
            R = rot(EY, 22)
            s.add(I, box((s.xcf - .055, y, zs + .13), (.012, w, .075), .004, R=R), 'acero')
            for j in range(4):
                s.add(I, box(np.array([s.xcf - .055, y, zs + .13]) + R @ [-.008, 0, -.024 + j * .016], (.006, w * .8, .006), .002, R=R), 'goma')
            s.add(I, sweep(np.stack([[s.xcf - .045, y, zs + .15], [s.xcf + .01, y, zs + .34]]), .012, .012, round_=2), 'negro')
        # espejo interior, parasoles y luz de techo
        zr = h.roof(h.xw) - .075
        P = np.array([h.xw + .055, 0, zr - .035])
        s.add(I, sweep(np.stack([[h.xw + .03, 0, h.roof(h.xw) - .035], P]), .012, .012, round_=2), 'negro')
        R = rot(EY, -12)
        s.add(I, box(P + [-.006, 0, -.012], (.022, .225, .062), .010, 4, R=R), 'negro')
        a = unit(np.array([-1., .0, -.21]))
        s.quad(I, P + [-.006, 0, -.012] + a * .0118, -EY, unit(np.array([-.21, 0, 1.])), .1035, .0235, a, 'espejo')
        for sg in (1, -1):
            x = h.xw - .10
            s.add(I, box((x, sg * .33, h.roof(x) - .062 - .018), (.15, .34, .014), .006, 3, R=rot(EY, -10)), 'techo_int')
        s.add(I, box((h.xw - .20, 0, h.roof(h.xw - .2) - .050), (.11, .16, .020), .007), 'plastico_int')
        s.add(I, box((h.xw - .20, 0, h.roof(h.xw - .2) - .060), (.05, .10, .006), .002), 'blanco_reflex')

    def paneles(s):
        """Paneles de las puertas: apoyabrazos, tirador, altavoz, bolsa, elevalunas; y en el canto, cerradura y bisagras."""
        h, c = s.s, s.c
        for k, I in s.puerta_int.items():
            P = Patch(I, lambda p: p[:, [X, Z]])
            pu = c['puertas']
            xa, xb = (pu['xa'], pu['xb']) if k == 'F' else (pu['xb'], pu['xe'] + .10)
            part = f'Door_{k}%'
            z0 = pu['bajo']
            bl = h.crest((xa + xb) / 2)
            put = lambda m, a: s.lr(part, m, a)

            def sobre(x, z, d=0, aire=.030):      # el canto de la puerta puede ir inclinado: cada cosa se queda dentro del panel que hay a su altura
                x = np.atleast_1d(np.asarray(x, float))
                f = I.P[abs(I.P[:, 2] - z) < .045][:, 0]
                if len(f) > 3 and np.ptp(f) > 2 * aire + .06:
                    a, b = f.min() + aire, f.max() - aire
                    if len(x) > 2:
                        t = (x - x.min()) / max(np.ptp(x), 1e-9)
                        a, b = max(a, x.min()), min(b, x.max())
                        x = a + (b - a) * t if b > a else x
                    else:
                        x = np.clip(x, a, b)
                return P(np.stack([x, np.full(len(x), float(z))], 1), d)
            x = np.linspace(xa - .16, xb + .07, 22)
            p, n = sobre(x, bl - .235)
            t = abs(np.linspace(-1, 1, 22))
            put(sweep(p + n * .018 + [0, 0, .010], .062, .050, up=np.repeat([EZ], 22, 0), round_=3, taper=1 - .45 * t ** 5), 'puerta_int')
            p, n = sobre(np.linspace(xa - .10, xb + .05, 22), bl - .135)
            filas = []        # paño acolchado: se amolda al panel también de arriba abajo; plano, la curva del panel lo cortaría a mordiscos
            for v in (-1, -.985, -.93, -.80, -.45, 0, .45, .80, .93, .985, 1):
                alto_ = .065 * (1 - .3 * t ** 6)
                q, m = P(np.stack([p[:, 0], p[:, 2] + v * alto_], 1))
                filas.append(q + m * (.0135 * (1 - abs(v) ** 5) * (1 - t ** 14) - (.004 if abs(v) == 1 else -.002))[:, None])
            G = grid(np.array(filas), angle=40)
            put(hacia(G, n.mean(0)), 'asiento')
            for dz in (-.0665, .0665):
                s.hilo((p + n * .0085 + [0, 0, dz])[2:-2], None, n[2:-2], lado=part)
            p, n = sobre(np.linspace(xa - .15, xa - .24, 7), bl - .075)
            put(sweep(p + n * .010, .020, .012, up=n, taper=[.7, .9, 1, 1, 1, .9, .7]), 'cromo')
            p, n = sobre(np.array([xa - .19 if k == 'F' else xa - .15]), z0 + .165, aire=.115)
            put(coloca(lathe([(.078, .0), (.077, .007), (.072, .009), (.066, .006), (.045, .010), (.0004, .012)], 40, angle=50), p[0], n[0]), 'negro')
            B = base(n[0])
            for rr, m in ((.020, 8), (.034, 14), (.048, 20), (.060, 26)):   # rejilla del altavoz
                for j in range(m):
                    g = j * 2 * np.pi / m
                    put(box(p[0] + n[0] * (.0118 - .002 * (rr / .06)) + (B[:, 0] * np.cos(g) + B[:, 2] * np.sin(g)) * rr, (.004, .004, .004)), 'junta')
            x = np.linspace(xa - .30, xb + .09, 13) if k == 'F' else np.linspace(xa - .27, xb + .16, 13)
            if x[0] - x[-1] > .1:
                p, n = sobre(x, z0 + .125)
                put(sweep(p + n * .016, .115, .026, up=n, taper=1 - .15 * abs(np.linspace(-1, 1, 13)) ** 6), 'puerta_int')
            p, n = sobre(np.array([lerp(xa, xb, .42)]), bl - .198)
            for j in range(2):
                put(box(p[0] + n[0] * .030 + [j * .035 - .017, 0, .002], (.026, .020, .010), .003), 'gris_int')

    def carga(s):
        h, c = s.s, s.c
        I = 'Interior'
        tipo = c['porton']['tipo']
        zb = c.get('zcarga', .0)
        w = s.wi - .02
        if tipo == 'porton':
            x0, x1 = s.xresp + .02, h.B + .125
            zf = zb or h.zdif + .20
            P = np.stack([np.stack([np.full(9, x), np.linspace(-w, w, 9) * k, np.full(9, zf)], 1) for x, k in ((x0 + .30, 1), (lerp(x0, x1, .5), 1), (x1, .92))])
            s.add(I, hacia(grid(P), EZ), 'moqueta')
            zt = h.crest(-h.axle) - .012
            S = [((lerp(x0 - .02, h.B + .21, t), 0, zt), w * lerp(1.0, .86, t), .012, EY, EZ) for t in np.linspace(0, 1, 7)]
            s.add(I, cojin(S, 8, 34, 40), 'moqueta')
        elif tipo == 'tapa':
            x0, x1 = s.xresp + .06, h.B + .115
            cen = s.central()                 # motor central: ahí va el vano, sin moqueta y con la tapa hasta el motor
            forro = 'bajos' if cen else 'moqueta'
            if cen:
                x0 = s.xresp - .02
            zf = zb or h.zdif + .13
            w2 = w - .02
            zt = h.zg - .030
            G = np.array([[[x0, -w2, zf], [x0, w2, zf]], [[x1, -w2 * .92, zf], [x1, w2 * .92, zf]]])
            s.add(I, hacia(grid(G), EZ), forro)
            zu = c['corteR'][0][1] - .01
            for a, b, nn, zz in (([x0, -w2, 0], [x0, w2, 0], -EX, zt), ([x1, -w2 * .92, 0], [x1, w2 * .92, 0], EX, zu), ([x0, w2, 0], [x1, w2 * .92, 0], -EY, zt - .05), ([x0, -w2, 0], [x1, -w2 * .92, 0], EY, zt - .05)):
                a, b = np.array(a, float), np.array(b, float)
                k = np.linspace(0, 1, 9)[:, None]
                s.add(I, hacia(grid(np.stack([a + (b - a) * k + EZ * zf, a + (b - a) * k + EZ * zz])), nn), forro)
            if cen:
                return
            y = np.linspace(-w, w, 17)
            P = np.stack([np.stack([np.full(17, s.xresp + .09), y, np.full(17, s.zresp + .005)], 1), np.stack([np.full(17, h.xg + .06), y * .95, np.full(17, h.zg - .035)], 1)])
            s.add(I, hacia(grid(P), EZ), forro)
            for sg in (1, -1):     # altavoces de la bandeja
                s.add(I, coloca(lathe([(.075, 0), (.073, .008), (.0004, .010)], 32, angle=50), lerp(P[0][8 + sg * 4], P[1][8 + sg * 4], .5), EZ), 'negro')
        else:
            s.caja_carga()

    def caja_carga(s):
        """Caja de la pickup: paredes con nervios, suelo acanalado, pases de rueda y argollas."""
        h, c = s.s, s.c
        CH = 'Chassis_Core'
        U = s.region('caja').both()
        zf = c['caja']['fondo']
        L = max(loops(U.T), key=len)
        p = resample(U.P[L], 200, True)
        d = _inward_plano(p)
        # la pared de atrás es el propio portón: la caja solo cierra por debajo de su canto
        tras, zp = (d[:, 0] > .80) & (p[:, 0] < p[:, 0].min() + .12), s.region('porton').P[:, 2].min() - .010
        tras &= abs(p[:, 1]) < s.region('porton', 'pilotoT').P[:, 1].max() + .004          # a los lados del portón sí sube hasta arriba: tapa la caja de los pilotos
        p[tras, 2] = np.minimum(p[tras, 2], max(zp, zf + .062))
        r = [p + [0, 0, .001], p + [0, 0, -.004] + d * .004, p * [1, 1, 0] + d * .012 + [0, 0, zf + .06], p * [1, 1, 0] + d * .030 + [0, 0, zf]]
        for m, a in tira(r, ['Paint', 'caja', 'caja'], 35, True):
            if (m.N * d.mean()).sum() == 0:
                pass
            C = m.center()
            f = np.cross(m.P[m.T[:, 1]] - m.P[m.T[:, 0]], m.P[m.T[:, 2]] - m.P[m.T[:, 0]])
            cen = p.mean(0)
            if ((cen - C)[:, :2] * f[:, :2]).sum() < 0:
                m = Mesh(m.P, -m.N, m.T[:, ::-1])
            s.add(CH, m, a)
        x0, x1, w = c['caja']['pts'][0][0], c['caja']['pts'][2][0], abs(c['caja']['pts'][0][1])
        ny = 15
        y = np.repeat(np.linspace(-w, w, ny), 4)
        dy = np.tile([-.030, -.022, .022, .030], ny)
        z = np.tile([0, .012, .012, 0], ny)
        yy = np.clip(y + dy, -w, w)
        P = np.stack([np.stack([np.full(len(yy), xx), yy, zf + .002 + z], 1) for xx in np.linspace(x0, x1, 6)])
        s.add(CH, hacia(grid(P, angle=25), EZ), 'caja')
        for x in np.linspace(x0 - .22, x1 + .20, 5):     # nervios de las paredes
            s.lr(CH, box((x, w - .012, lerp(zf, h.crest(x), .52)), (.05, .014, (h.crest(x) - zf) * .72), .006), 'caja')
        rw = s.Ra + .035
        yi = h.W - h.tw - .24          # deja dentro del pase el muelle y el amortiguador
        t = np.linspace(0, np.pi, 33)
        S = [np.stack([-h.axle + rw * np.cos(t), np.full(33, q), np.maximum(s.zw + rw * np.sin(t), zf)], 1) for q in (yi, w + .005)]
        M = grid(np.array(S), angle=30)
        if (M.N * (M.P - [-h.axle, 0, s.zw])).sum(1).mean() < 0:
            M = Mesh(M.P, -M.N, M.T[:, ::-1])
        s.lr(CH, M, 'caja')
        s.lr(CH, disc(S[0], (0, -1., 0)), 'caja')
        for x in (x0 - .10, x1 + .12):
            t = np.arange(20) / 20 * 2 * np.pi
            s.lr(CH, sweep(np.stack([x + .022 * np.cos(t), np.full(20, w - .020), zf + .33 + .022 * np.sin(t)], 1), .007, .007, up=(0, 1., 0), closed=True, round_=2), 'acero')


def _inward_plano(p):
    """Hacia dentro en planta, de un contorno cerrado."""
    t = unit((np.roll(p, -1, 0) - np.roll(p, 1, 0)) * [1, 1, 0])
    d = np.stack([-t[:, 1], t[:, 0], 0 * t[:, 0]], 1)
    return d if ((p.mean(0) - p) * d).sum() > 0 else -d
