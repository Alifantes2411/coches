"""Lo que hay debajo de la chapa: motor, radiador, traviesas, suspensión y transmisión. Formas sencillas pero en su sitio."""
import numpy as np
from malla import *
from chapa import tira, tubo, aligera
from cara import coloca, base
from forma import ZONES
from scipy.spatial import cKDTree
from habitaculo import hacia
from piezas import X, Z

EX, EY, EZ = np.eye(3)


class Mecanica:
    def mecanica(s):
        s._grupo = 'motor'
        s.motor()
        s._grupo = 'frontal'          # lo que va sujeto a la chapa se deforma con ella; el bloque, no
        s.frontal()
        s._libra = False              # muelle, brazos y palieres sí van en el hueco de la rueda
        s.suspension()

    def tubo3(s, part, pts, r, acab, n=18, abrazaderas=False):
        q = resample(np.array(pts, float), n)
        for _ in range(3):
            q[1:-1] = (q[:-2] + 2 * q[1:-1] + q[2:]) / 4
        g = np.arange(12) / 12 * 2 * np.pi
        t = unit(np.gradient(q, axis=0))
        u = unit(np.cross(t, [.13, .31, .94]))
        v = np.cross(t, u)
        S = q[:, None] + (np.cos(g)[None, :, None] * u[:, None] + np.sin(g)[None, :, None] * v[:, None]) * r
        s.add(part, orient_local(grid(S, closed_v=True, angle=80, cap=3), q), acab)
        if abrazaderas:
            for i in (1, n - 2):
                s.add(part, coloca(orient(lathe([(r * 1.10, -.006), (r * 1.10, .006), (r * .9, .006), (r * .9, -.006)], 18, closed=True, angle=30)), q[i], t[i]), 'acero')

    def tornillo(s, part, p, n, r=.007):
        s.add(part, coloca(lathe([(.0004, r * .9), (r * .8, r * .85), (r, r * .5), (r, 0), (r * 1.6, 0), (r * 1.6, -.002)], 6, angle=25), np.asarray(p, float), n), 'acero')

    def motor(s):
        h, c = s.s, s.c
        CH = 'Chassis_Core'
        o = c.get('motor', {})
        tipo = o.get('tipo', {'k': 'l', 'a': 'l', 'o': 'b', 'm': 'v', 'e': 'e', 'E': 'e'}.get(s.car['motor'].get('k', 'a'), 'l'))
        zcap = lambda x, y=0: float(s.capoP(np.array([[x, abs(y) + .002]]))[0][0, 2])
        x0, x1 = s.c['puertas']['xa'] + .16, h.F - .40
        xm = lerp(x0, x1, .52)
        zb = s.zvano
        top = zcap(xm) - .105
        put = lambda m, a: s.add(CH, m, a)
        capo = zcap, x0, x1, xm, top
        if s.central():         # el motor va detrás de los asientos, bajo la tapa trasera
            K = s.M.take(np.isin(s.zona, [ZONES[z] for z in ('maletero', 'zaga', 'luneta')]) & (s.M.center()[:, 2] > h.zT - .30))
            kd = cKDTree(K.P[:, :2])
            zcap = lambda x, y=0: float(K.P[kd.query([[x, abs(y)]], 6)[1][0], 2].max())
            xm = lerp(s.xresp - .10, -h.axle - .16, .50)
            zb = h.zdif + .10
            top = min(zcap(xm), zcap(xm - .2)) - .105
        if tipo == 'e':        # eléctrico: inversor y cargador en una caja con aletas, y los cables naranjas
            put(box((xm, 0, (zb + top) / 2 - .02), (.38, .56, top - zb - .06), .03), 'motor')
            put(box((xm, 0, top - .035), (.40, .60, .07), .022, 4), 'aluminio')
            for i in range(15):
                put(box((xm - .02, -.245 + i * .035, top + .004), (.30, .007, .014), .002), 'aluminio')
            put(box((xm + .165, .02, top + .002), (.05, .34, .012), .004), 'motor_negro')
            for sg in (1, -1):
                put(box((xm - .20, sg * .17, top - .03), (.05, .11, .05), .010), 'alta_tension')
                for d in (-.022, .022):
                    s.tubo3(CH, [[xm - .215, sg * .17 + d, top - .03], [xm - .27, sg * .17 + d, top - .035], [xm - .29, sg * .21 + d, top - .12], [xm - .25, sg * .26 + d, zb + .06]], .011, 'alta_tension', 12)
            for x_, y_ in ((-.17, -.27), (-.17, .27), (.17, -.27), (.17, .27)):
                s.tornillo(CH, (xm + x_, y_, top + .001), EZ)
            s.tubo3(CH, [[xm + .19, -.20, top - .06], [xm + .28, -.22, top - .07], [xm + .33, -.30, top - .16]], .017, 'manguito', abrazaderas=True)
        elif tipo == 'l':        # cuatro en línea atravesado
            put(box((xm, .02, (zb + top) / 2 - .03), (.24, .52, top - zb - .10), .015), 'motor')
            for i in range(6):
                put(box((xm + .124, -.20 + i * .088, (zb + top) / 2 - .05), (.014, .016, (top - zb) * .5), .004), 'motor')
            put(box((xm - .010, .02, top - .035), (.27, .50, .055), .018, 4), 'motor_negro')
            for i in range(5):
                put(box((xm - .010, -.16 + i * .09, top - .004), (.22, .022, .012), .005), 'motor_negro')
            put(box((xm - .01, .02, top - .001), (.055, .20, .014), .005), o.get('color', 'motor_color'))
            for i in range(4):
                s.tornillo(CH, (xm + (.115 if i % 2 else -.135), .02 + (.22 if i > 1 else -.22), top - .008), EZ)
                y = -.15 + i * .115
                s.tubo3(CH, [[xm - .12, y, top - .05], [xm - .19, y, top - .045], [xm - .215, y, top - .12], [xm - .16, y, top - .19]], .021, 'motor_negro', 12)
                s.tubo3(CH, [[xm - .05, y, top - .006], [xm + .02, y - .02, top + .012], [xm + .10, y - .06, top - .01], [xm + .13, -.24, top - .05]], .0045, 'manguito', 10)
            put(coloca(orient(lathe([(.0004, .055), (.052, .05), (.058, .03), (.058, -.03), (.052, -.05), (.0004, -.055)], 28, angle=35)), np.array([xm + .06, .36, zb + .20]), EY), 'aluminio')
            for r_, p in ((.075, (xm + .01, .30, zb + .12)), (.042, (xm + .06, .30, zb + .22)), (.036, (xm - .07, .30, zb + .24))):
                put(coloca(lathe([(.0004, .012), (r_ * .5, .010), (r_ * .9, .012), (r_, .010), (r_ * .92, 0), (r_, -.010), (r_ * .9, -.012)], 28, angle=35), np.array(p, float), EY), 'acero')
            put(box((xm, -.36, zb + .15), (.24, .20, .24), .03), 'aluminio')
        elif tipo == 'b':      # bóxer longitudinal con intercooler encima
            put(box((xm - .05, 0, zb + .13), (.44, .30, .22), .02), 'motor')
            for sg in (1, -1):
                put(box((xm - .05, sg * .25, zb + .12), (.40, .20, .17), .02), 'aluminio')
                put(box((xm - .05, sg * .37, zb + .12), (.38, .05, .15), .018), 'motor_color')
                for i in range(4):
                    s.tubo3(CH, [[xm - .19 + i * .095, sg * .20, zb + .20], [xm - .19 + i * .095, sg * .17, zb + .30], [xm - .15 + i * .07, sg * .06, zb + .33]], .018, 'aluminio', 10)
            xi = xm - .12
            zi = zcap(xi) - .085
            put(box((xi, 0, zi), (.24, .48, .055), .012), 'aluminio')
            for i in range(31):
                put(box((xi, -.225 + i * .015, zi + .0285), (.21, .0035, .005)), 'negro')
            for sg in (1, -1):
                put(box((xi, sg * .262, zi), (.21, .055, .062), .02), 'motor_negro')
            s.tubo3(CH, [[xi, .28, zi], [xi + .10, .33, zi - .04], [xm + .15, .30, zb + .26], [xm + .20, .10, zb + .24]], .030, 'manguito', abrazaderas=True)
            s.tubo3(CH, [[xi, -.28, zi], [xi + .12, -.34, zi - .05], [xm + .12, -.40, zb + .20]], .030, 'manguito', abrazaderas=True)
            put(box((xm + .16, -.02, zb + .24), (.10, .26, .10), .03), 'motor_negro')
            for r_, p in ((.070, (xm + .20, 0, zb + .10)), (.045, (xm + .20, .15, zb + .19)), (.040, (xm + .20, -.15, zb + .19))):
                put(coloca(lathe([(.0004, .012), (r_ * .5, .010), (r_ * .9, .012), (r_, .010), (r_ * .92, 0), (r_, -.010), (r_ * .9, -.012)], 28, angle=35), np.array(p, float), EX), 'acero')
        else:                  # uve longitudinal
            put(box((xm - .05, 0, zb + .15), (.56, .32, .26), .02), 'motor')
            for sg in (1, -1):
                R = rot((1, 0, 0), sg * 38)
                put(box((xm - .05, sg * .205, zb + .335), (.54, .17, .12), .02, R=R), 'aluminio')
                put(box((xm - .05, sg * .245, zb + .400), (.52, .15, .06), .02, 4, R=R), o.get('color', 'motor_color'))
                for i in range(4):
                    s.tubo3(CH, [[xm - .23 + i * .13, sg * .30, zb + .29], [xm - .23 + i * .13, sg * .38, zb + .25], [xm - .20 + i * .10, sg * .40, zb + .10]], .019, 'escape_viejo', 10)
                    s.tubo3(CH, [[xm - .23 + i * .13, sg * .30, zb + .40], [xm - .21 + i * .13, sg * .20, zb + .46], [xm + .10, sg * .10, zb + .42]], .0045, 'manguito', 10)
                for i in (-1, 1):
                    s.tornillo(CH, np.array([xm - .05 + i * .22, 0, 0]) + [0, sg * .265, zb + .432], R @ EZ)
            zt = min(zcap(xm) - .075, zb + .52)
            put(box((xm - .05, 0, zt - .045), (.50, .20, .10), .025, 4), 'motor_negro')
            for i in range(9):
                put(box((xm - .05 + (i - 4) * .052, 0, zt + .008), (.020, .16, .012), .004), 'aluminio')
            s.tubo3(CH, [[xm + .20, 0, zt - .045], [xm + .30, 0, zt - .04], [xm + .38, -.16, zt - .05], [xm + .40, -.30, zt - .08]], .045, 'manguito', abrazaderas=True)
            for r_, p in ((.085, (xm + .25, 0, zb + .12)), (.050, (xm + .25, .16, zb + .26)), (.045, (xm + .25, -.16, zb + .26)), (.035, (xm + .25, 0, zb + .33))):
                put(coloca(lathe([(.0004, .012), (r_ * .5, .010), (r_ * .9, .012), (r_, .010), (r_ * .92, 0), (r_, -.010), (r_ * .9, -.012)], 28, angle=35), np.array(p, float), EX), 'acero')
        zcap, x0, x1, xm, top = capo
        zb = s.zvano
        s._grupo = 'frontal'
        if s.central():
            s.maletero_del(zcap, x0, x1)
            return
        # accesorios del vano: batería, filtro, vasos de expansión, servofreno, torretas
        yb = min(.52, c['capoL'][0][1] - .13)
        xt = h.axle
        s._xbat = 0
        # la batería, por detrás del fondo del faro
        F = s.region('faro').P
        F = np.concatenate([F - [.140, 0, .02], getattr(s, '_fondo_faro', np.zeros((0, 3)))])
        F = F[abs(F[:, 1] - yb + .03) < .14] if len(F) else F
        xf = min(x1 - .02, F[:, 0].min() - .125) if len(F) else x1 - .02
        xf = max(xf, xt - .16)
        p = np.array([xf, yb - .03, zcap(xf, yb - .02) - .20])
        put(box(p, (.20, .17, .17), .008), 'negro')
        s.quad(CH, p + [.045, 0, .0955], EY, -EX, .070, .036, EZ, 'Detail', 'etiqueta')
        put(box(p + [0, 0, .088], (.19, .16, .012), .004), 'gris_int')
        put(box(p + [0, 0, .100], (.03, .19, .010), .003), 'acero')
        for sg in (1, -1):
            put(coloca(lathe([(.0004, .016), (.010, .016), (.011, 0)], 16, angle=40), p + [sg * .06, -.04, .094], EZ), 'cobre')
            s.tubo3(CH, [p + [sg * .06, -.04, .105], p + [sg * .05, -.10, .11], p + [sg * .02 - .05, -.17, .02]], .007, 'motor_color' if sg > 0 else 'manguito', 10)
        xa_ = xf if len(F) else x1 - .03
        put(box((xa_, -yb + .05, zcap(xa_, yb - .05) - .16), (.24, .24, .13), .02), 'motor_negro')
        for i in range(5):
            put(box((xa_, -yb - .03 + i * .04, zcap(xa_, yb - .05) - .094), (.20, .012, .010), .003), 'motor_negro')
        s.tubo3(CH, [[xa_ - .07, -yb + .10, zcap(xa_, yb) - .16], [xm + .20, -.22, top - .02], [xm + .05, -.12, top - .03]], .034, 'manguito', abrazaderas=True)
        s.tubo3(CH, [[h.F - .30, .30, h.zN - .16], [xm + .22, .26, top - .10], [xm + .10, .16, top - .09]], .019, 'manguito', abrazaderas=True)
        zc = zcap(x0 + .03, yb)
        put(orient(coloca(lathe([(.0004, .075), (.040, .070), (.052, .055), (.058, .040), (.060, -.05), (.0004, -.055)], 28, angle=50), np.array([x0 + .08, yb - .06, zc - .15]), EZ)), 'deposito')
        put(coloca(lathe([(.0004, .100), (.022, .098), (.024, .076)], 20, angle=40), np.array([x0 + .08, yb - .06, zc - .15]), EZ), 'tapon')
        put(coloca(orient(lathe([(.0004, .07), (.09, .055), (.112, .012), (.112, -.012), (.09, -.045), (.0004, -.06)], 36, angle=45)), np.array([x0 + .05, .36, zc - .17]), (1., 0, .1)), 'motor_negro')
        put(orient(coloca(lathe([(.0004, .055), (.030, .05), (.034, .03), (.034, -.045), (.0004, -.05)], 20, angle=45), np.array([x0 + .16, .36, zc - .10]), EZ)), 'deposito')
        put(orient(coloca(lathe([(.0004, .050), (.040, .045), (.048, .03), (.048, -.045), (.0004, -.05)], 20, angle=45), np.array([x1 - .16, -yb + .02, zcap(x1 - .16, yb) - .12]), EZ)), 'deposito')
        put(coloca(lathe([(.0004, .068), (.024, .066), (.026, .046)], 20, angle=40), np.array([x1 - .16, -yb + .02, zcap(x1 - .16, yb) - .12]), EZ), 'azul_tapon')
        yt = h.W - h.tw - .10
        zt = min(s.zw + s.Ra + .10, zcap(xt, min(yt, yb)) - .055)
        for sg in (1, -1):     # torretas de la suspensión
            q = np.array([xt - .02, sg * (yt - .03), zt])
            put(coloca(lathe([(.0004, .016), (.018, .016), (.020, .008), (.062, .006), (.070, 0), (.095, -.02), (.108, -.05), (.115, -.14)], 36, angle=40), q, EZ), 'Paint')
            for i in range(3):
                a = i * 2 * np.pi / 3
                s.tornillo(CH, q + [np.cos(a) * .045, np.sin(a) * .045, .006], EZ)
        if s.deportivo:
            put(sweep(resample(np.array([[xt - .02, -(yt - .03), zt + .020], [xt - .02, -.2, zt + .042], [xt - .02, .2, zt + .042], [xt - .02, yt - .03, zt + .020]]), 16), .030, .018, round_=2), 'aluminio')

    def central(s):
        return s.car['body'] == 'central'

    def maletero_del(s, zcap, x0, x1):
        """Con el motor detrás, bajo el capó hay un maletero: cubeta forrada y una tapa de plástico que llega a los bordes."""
        h, c = s.s, s.c
        yb = min(c['capoL'][0][1], c['capoL'][-1][1] if len(c['capoL']) > 1 else 9) + .02
        x = np.linspace(x0 - .06, x1 + .02, 60)
        y = np.linspace(-yb, yb, 61)
        Z = np.array([[zcap(a, b) - .050 for b in y] for a in x])
        a0, a1, b1 = x0 + .07, x1 - .10, min(.40, yb - .12)
        d = np.maximum.reduce([a0 - x[:, None] + 0 * y, x[:, None] - a1 + 0 * y, abs(y) - b1 + 0 * x[:, None]])     # <0 dentro de la cubeta
        zf = max(s.zvano + .03, Z.min() - .42)
        k = smooth(.004, -.030, d)
        borde = .010 * np.exp(-((d - .012) / .010) ** 2)
        P = np.stack([np.repeat(x[:, None], 61, 1), np.repeat(y[None], 60, 0), lerp(Z + borde, zf, k)], 2)
        M = hacia(grid(P, angle=50), EZ)
        den = d.reshape(-1)[cKDTree(P.reshape(-1, 3)).query(M.P)[1]][M.T].mean(1) < -.004
        s.add('Chassis_Core', M.take(den), 'moqueta')
        s.add('Chassis_Core', M.take(~den), 'motor_negro')
        for sg in (1, -1):      # tapones del limpia y del freno
            put = np.array([x0 + .015, sg * (yb - .09), zcap(x0 + .015, yb - .09) - .046])
            s.add('Chassis_Core', coloca(lathe([(.0004, .018), (.024, .016), (.026, .002), (.034, 0)], 24, angle=40), put, EZ), 'azul_tapon' if sg > 0 else 'negro')

    def frontal(s):
        """Detrás del paragolpes: traviesa, radiador, travesaño y soportes. También detrás del trasero."""
        h, c = s.s, s.c
        CH = 'Chassis_Core'
        z = (h.zchin + h.zN) / 2 + .01
        y = np.linspace(-.90, .90, 21) * (h.W - .19)
        x = np.array([h.x0f + (h.F - h.x0f) * (1 - abs(v / (h.W - .02)) ** h.nf) ** (1 / h.nf) for v in y]) - .115
        xr = h.F - .27
        zr0, zr1 = h.zchin + .055, h.zN - .10
        L = s.region('faro').P                     # nada debe cruzar por delante del fondo de los faros
        yl = .55
        if L[:, 1].min() < .47:
            zr1 = max(zr0 + .20, min(zr1, L[L[:, 1] < .50][:, 2].min() - .035))
        if zr1 + .05 > L[:, 2].min():
            yl = min(yl, L[:, 1].min() - .075)
        if abs(z - (L[:, 2].min() + L[:, 2].max()) / 2) < np.ptp(L[:, 2]) / 2 + .07:
            z = L[:, 2].min() - .08
        s.add(CH, box((xr, 0, (zr0 + zr1) / 2), (.030, .84, zr1 - zr0), .004), 'negro')
        for sg in (1, -1):
            Q = np.array([[[xr + sg * .0165, y, zz] for y in (-.42, 0, .42)] for zz in (zr0, zr1)])
            m = grid(Q)
            s.add(CH, m if m.N[:, 0].mean() * sg > 0 else Mesh(m.P, -m.N, m.T[:, ::-1]), 'condensador')
        for sg in (1, -1):
            s.add(CH, box((xr, sg * .445, (zr0 + zr1) / 2), (.045, .055, zr1 - zr0 + .01), .008), 'motor_negro')
        s.add(CH, box((xr + .005, 0, zr1 + .022), (.075, 2 * yl, .040), .010), 'bajos')
        s.add(CH, sweep(np.stack([x, y, np.full(21, z)], 1), .110, .050, up=np.repeat([EX], 21, 0)), 'bajos')
        s.add(CH, box((xr + .005, 0, zr0 - .022), (.075, 1.06, .040), .010), 'bajos')
        s.add(CH, coloca(lathe([(.180, -.03), (.180, .0), (.170, .003)], 40, angle=30), np.array([xr - .035, 0, (zr0 + zr1) / 2]), -EX), 'motor_negro')
        for sg in (1, -1):      # largueros
            s.add(CH, sweep(resample(np.array([[h.F - .16, sg * .43, z], [h.axle + .3, sg * .43, z - .02], [h.axle - .38, sg * .42, h.bottom(h.axle - .38) + .05]]), 16), .065, .095, up=EZ), 'bajos')
        zt = (h.zdif + (c['corteR'][0][1])) / 2 + .02
        if 'caja' in c:
            zt = min(zt, c['caja']['fondo'] - .080)       # por debajo del suelo de la caja
        y = np.linspace(-.90, .90, 21) * (h.W - .19)
        x = np.array([h.x0r - (h.x0r - h.B) * (1 - abs(v / (h.W - .02)) ** h.nr) ** (1 / h.nr) for v in y]) + .105
        s.add(CH, sweep(np.stack([x, y, np.full(21, zt)], 1), .105, .048, up=np.repeat([-EX], 21, 0)), 'aluminio')
        # chapa trasera que cierra el maletero por detrás del paragolpes
        y = np.linspace(-1, 1, 31) * (h.W - .10)
        x = np.array([h.x0r - (h.x0r - h.B - .05) * (1 - min(.999, abs(v / (h.W - .03))) ** h.nr) ** (1 / h.nr) for v in y]) + .060
        z1 = c['corteR'][0][1] + .012
        k = np.linspace(0, 1, 6)
        P = np.stack([np.stack([x + .02 - .04 * t + .006 * np.sin(t * 9), y, np.full(31, lerp(h.zdif + .03, z1, t))], 1) for t in k])
        M = grid(P, angle=50)
        s.add(CH, M if M.N[:, 0].mean() < 0 else Mesh(M.P, -M.N, M.T[:, ::-1]), 'Paint')

    def suspension(s):
        h = s.s
        CH = 'Chassis_Core'
        yi = h.W - h.tw - .06
        R = h.R
        for k, x0 in ((1, h.axle), (-1, -h.axle)):
            zc = h.bottom(x0) + .015
            s.add(CH, box((x0, 0, zc + .012), (.13, 2 * (yi - .30), .07), .015), 'bajos')
            for dx in (.10, -.13):
                s.lr(CH, sweep(resample(np.array([[x0 + dx, yi - .32, zc + .012], [x0, yi - .015, R - .085]]), 6), .045, .028, up=EZ), 'hierro')
            top = s.zw + s.Ra * .93
            a, b = np.array([x0 - .02 * k, yi - .055, R - .04]), np.array([x0 - .045 * k, yi - .105, top])
            s.lr(CH, sweep(np.stack([a, lerp(a, b, .55)]), .050, .050, round_=2), 'amortiguador' if s.deportivo else 'negro')
            s.lr(CH, sweep(np.stack([lerp(a, b, .5), b]), .024, .024, round_=2), 'cromo')
            t = np.linspace(0, 1, 70)
            d = unit(b - a)
            u = unit(np.cross(d, EX))
            v = np.cross(d, u)
            g = t * 5.2 * 2 * np.pi
            q = a + np.outer(lerp(.42, .97, t), b - a) + (np.outer(np.cos(g), u) + np.outer(np.sin(g), v)) * .058
            s.lr(CH, sweep(q, .012, .012, up=np.repeat([d], 70, 0), round_=2), 'muelle' if s.deportivo else 'negro')
            if k < 0 and s.c['porton']['tipo'] != 'caja':        # torre forrada: dentro del maletero no se ve el muelle
                z0, zt = a[2] + (b[2] - a[2]) * .22, b[2] + .022
                T = coloca(lathe([(.030, 0), (.078, -.002), (.092, -.012), (.097, -.035), (.100, z0 - zt)], 32, angle=35), np.array([b[0], b[1], zt]), EZ)
                T = T if ((T.P - [b[0], b[1], zt]) * T.N)[:, :2].sum(1).mean() > 0 else Mesh(T.P, -T.N, T.T[:, ::-1])
                s.lr(CH, T, 'bajos' if s.central() else 'moqueta')
                s.lr(CH, coloca(lathe([(.0004, .010), (.020, .009), (.031, .002), (.032, -.002)], 24, angle=35), np.array([b[0], b[1], zt]), EZ), 'negro')
            s.lr(CH, box((x0, yi - .010, R), (.10, .05, .17), .02), 'hierro')
            if (k > 0 and s.car['motor']['drive'] != 'RWD') or (k < 0 and s.car['motor']['drive'] != 'FWD'):
                s.lr(CH, sweep(np.array([[x0, .10, zc + .10], [x0, yi - .02, R]]), .030, .030, round_=2), 'cardan')
        if s.car['motor']['drive'] != 'FWD':
            s.add(CH, orient(coloca(lathe([(.0004, .13), (.06, .11), (.095, .03), (.095, -.03), (.06, -.10), (.0004, -.12)], 24, angle=45), np.array([-h.axle, 0, h.bottom(-h.axle) + .075]), EX)), 'hierro')
            s.add(CH, sweep(np.array([[h.axle - .55, 0, h.bottom(0) + .02], [-h.axle + .12, 0, h.bottom(-h.axle) + .06]]), .062, .062, round_=2), 'cardan')
        s.add(CH, box((-h.axle + s.Ra + .22, .10, h.bottom(-h.axle + .5) + .004), (.34, .70, .05), .02), 'negro')

    def herrajes(s):
        """Bisagras de las puertas (brazos en arco alrededor del eje real, que entran en el pilar), cerraduras, resbalones, y cierre y varilla del capó."""
        h, c = s.s, s.c
        CH = 'Chassis_Core'
        pu = c['puertas']
        cuatro = (s.lab == 'puertaR').any()
        for k, xa in (('F', pu['xa']), ('R', pu['xb'])):
            reg = f'puerta{k}'
            if not (s.lab == reg).any():
                continue
            E = s.region(reg)
            eje = s.ejes[f'Door_{k}']
            borde = lambda z, lado: E.P[abs(E.P[:, 2] - z) < .035][np.argmin(E.P[abs(E.P[:, 2] - z) < .035][:, 0] * lado)]
            R = .045 if k == 'F' else .066

            def brazo(R, g0, g1, z):      # arco alrededor del eje; se queda solo la parte que va por dentro de la chapa
                a = np.radians(np.linspace(g0, g1, 40))
                q = np.stack([eje[0] + R * np.cos(a), eje[1] + R * np.sin(a), np.full(40, z)], 1)
                en = q[:, 1] < s.costado(q[:, [X, Z]])[0][:, 1] - .016
                L = max(np.split(np.arange(40), np.flatnonzero(np.diff(en.astype(int))) + 1), key=lambda i: len(i) * en[i[0]])
                return resample(q[L], 14) if en[L[0]] and len(L) > 9 else None
            libre = lambda z: k == 'R' or np.hypot(eje[0] + .06 - h.axle, z - s.zw) > s.Ra + .02      # si caería dentro del paso de rueda, no va
            for z in filter(libre, (pu['bajo'] + .15, h.crest(xa) - .16)):
                q = brazo(R, 212, 318, z)
                if q is None:
                    continue
                s.lr(f'Door_{k}%', sweep(q, .036, .007, up=unit(q - [eje[0], eje[1], z]), round_=False), 'acero')
                if q[0, 1] - .010 < s.costado(q[:1, [X, Z]] - [.033, 0])[0][0, 1] - .016:
                    s.lr(f'Door_{k}%', box(q[0] + [-.016, 0, 0], (.034, .008, .058), .002), 'Paint')
                if k == 'F':
                    b = borde(z, -1)
                    for dz in (-.030, .030):
                        s.tornillo2(CH, [b[0] + .0030, b[1] - .024, z + dz], -EX, .006)
            # tirante de freno de la puerta
            z = (pu['bajo'] + h.crest(xa)) / 2
            q = brazo(R + .02, 222, 300, z)
            if libre(z) and q is not None:
                s.lr(f'Door_{k}%', sweep(q, .018, .005, up=unit(q - [eje[0], eje[1], z]), round_=False), 'negro')
            # cerradura en el canto trasero y resbalón en el pilar
            z = h.crest(pu['xb'] if k == 'F' else pu['xe']) - .21
            b = borde(z, 1)
            s.lr(f'Door_{k}%', box([b[0] + .0070, b[1] - .024, z], (.010, .026, .080), .002), 'acero')
            s.lr(f'Door_{k}%', box([b[0] + .0026, b[1] - .026, z + .004], (.004, .014, .022), .001), 'junta')
            s.tornillo2(f'Door_{k}%', [b[0] + .0020, b[1] - .024, z - .028], -EX, .0045, lr=True)
            if k == 'F' and cuatro:
                q0 = np.array([b[0] + .022, b[1] - .062, z])
                s.lr(CH, box(q0, (.045, .006, .055), .002), 'acero')
                t = np.linspace(0, np.pi, 9)
                s.lr(CH, sweep(np.stack([q0[0] + .012 * np.cos(t), q0[1] + .024 * np.sin(t), np.full(9, z)], 1), .006, .006, up=EZ, round_=2), 'cromo')
            else:
                q0 = np.array([b[0] - .0045, b[1] - .036, z])
                s.lr(CH, box(q0, (.004, .034, .050), .001), 'acero')
                t = np.linspace(-np.pi / 2, np.pi / 2, 9)
                s.lr(CH, sweep(np.stack([q0[0] + .022 * np.cos(t), q0[1] + .010 * np.sin(t), np.full(9, z)], 1), .006, .006, up=EZ, round_=2), 'cromo')
        # cierre y varilla del capó
        Q = s.M.P[(abs(s.M.P[:, 0] - h.F + .245) < .06) & (abs(s.M.P[:, 1]) < .55) & (s.M.P[:, 2] > h.zN - .25)]      # por debajo de la chapa, caiga como caiga el morro
        zl = min(h.zN - .052, Q[abs(Q[:, 1]) < .10, 2].min() - .042) if len(Q) else h.zN - .052
        zv = min(h.zN - .075, Q[:, 2].min() - .028) if len(Q) else h.zN - .075
        s.add(CH, box((h.F - .245, 0, zl), (.05, .09, .035), .006), 'acero')
        s.add(CH, sweep(np.array([[h.F - .25, .50, zv], [h.F - .27, -.32, zv + .005]]), .007, .007, round_=2), 'acero')

    def tornillo2(s, part, p, n, r, lr=False):
        M = coloca(lathe([(.0004, r * .5), (r * .8, r * .45), (r, r * .1), (r, 0)], 6, angle=25), np.asarray(p, float), n)
        s.lr(part, M, 'acero')
