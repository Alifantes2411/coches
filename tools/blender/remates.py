"""Remates exteriores: retrovisores, tiradores, limpias, escape, molduras, alerón, tomas del capó, faldones, aletines, antena y bajos vistos."""
import numpy as np
from scipy.spatial import cKDTree
from malla import *
from malla import _inward
from chapa import tira, tubo, aligera, JUNTA
from piezas import Patch, X, Y, Z
from cara import base, coloca, dentro, FW
from forma import ZONES


def concha(a, b, c, e=2.4, taper=0., nr=9, n=30, p=2.2):
    """Carcasa: tapa redonda por delante (x+), abierta por detrás. a, b: medio ancho y medio alto; c: fondo."""
    t = np.arange(n) / n * 2 * np.pi
    cy, cz = np.sign(np.cos(t)) * abs(np.cos(t)) ** (2 / e), np.sign(np.sin(t)) * abs(np.sin(t)) ** (2 / e)
    R = []
    for k in np.linspace(0, 1, nr) ** 1.4:
        q = max(1e-3, (1 - (1 - k) ** p) ** (1 / p))
        R.append(np.stack([np.full(n, c * (1 - k)), a * cy * q, b * cz * q * (1 + taper * cy)], 1))
    return R


def perfil_ala(c, e, n=9):
    t = (1 - np.cos(np.linspace(0, np.pi, n + 1))) / 2
    y = e * 2.6 * (.2969 * np.sqrt(t) - .126 * t - .3516 * t ** 2 + .2843 * t ** 3 - .09 * t ** 4) + .0012
    up = np.stack([c * (.5 - t), y], 1)
    dn = np.stack([c * (.5 - t), -y * .62], 1)[1:-1][::-1]
    return np.concatenate([up, dn])


from aderezos import Aderezos


class Remates(Aderezos):
    def superficies(s):
        """Lectores de la chapa: costado (x, z), capó (x, y), zaga y tapa."""
        band = np.isin(s.zona, [1, 0, 2])
        m = band & (s.M.center()[:, 1] > s.s.W * .45)
        s.costado = Patch(s.M.take(m), lambda P: P[:, [X, Z]])
        s.capoP = Patch(s.M.take(np.isin(s.lab, ['capo', 'cowl'])), lambda P: P[:, [X, Y]])
        s.frenteP = Patch(s.M.take(np.isin(s.zona, [0])), lambda P: P[:, [Y, Z]])
        s.zagaP = Patch(s.M.take(np.isin(s.zona, [2] if s.s.deck else [2, ZONES['luneta']])), lambda P: P[:, [Y, Z]])
        s.techoP = Patch(s.M.take(np.isin(s.zona, [7])), lambda P: P[:, [X, Y]])

    def remates(s):
        s.superficies()
        with s.rasgo('retrovisor', 2):
            s.retrovisores()
        with s.rasgo('tirador', 2 * sum((s.lab == a).any() for a in ('puertaF', 'puertaR'))):
            s.tiradores()
        s.molduras()
        with s.rasgo('limpia', 2):
            s.limpias()
        if s.c['escape']:
            with s.rasgo('escape', len(s.c['escape']['y'])):
                s.escapes()
        s.placas()
        s.deposito()
        s.cerco_lunas()
        with s.rasgo('tercera_luz'):
            s.tercera_luz()
        s.limpia_tras()
        s.aderezos()
        s.saca_placas()

    def saca_placas(s):
        """Las matrículas, por delante de lo que tengan alrededor: un escalón del parachoques o su hoja cromada tapaban media chapa. Primero sube o baja un poco; si no basta, sale."""
        import bpy  # trae mathutils
        from mathutils.bvhtree import BVHTree
        for r in ('matricula_del', 'matricula_tras'):
            part = next((p for p, L in s.parts.items() if any(q[5] == r for q in L)), None)
            if not part:
                continue
            mia = [q for q in s.parts[part] if q[5] == r]
            c = min((q[0] for q in mia if q[3] is not None), key=lambda m: len(m.T))
            n = unit(c.N[0])
            rt = unit(np.cross([0, 0, 1.], n))
            up, o = np.cross(n, rt), c.P.mean(0)
            w, h = np.ptp((c.P - o) @ rt) / 2 + .010, np.ptp((c.P - o) @ up) / 2 + .010
            P, T, de, k = [], [], [], 0
            for p, L in s.parts.items():
                if p.startswith(('Glass', 'Interior', 'Tire', 'Rim', 'Brake', 'Door', 'Engine')):
                    continue
                for q in L:
                    if q[5] != r and q[6] != 'basto':
                        P.append(q[0].P), T.append(q[0].T + k), de.append(np.full(len(q[0].T), p))
                        k += len(q[0].P)
            P, T, de = np.concatenate(P), np.concatenate(T), np.concatenate(de)
            v = ((P[T].max(1) > o - .4) & (P[T].min(1) < o + .4)).all(1)
            T, de = T[v], de[v]
            t = BVHTree.FromPolygons(P.tolist(), T.tolist(), epsilon=0)
            op = []
            for dz in (0, -.02, .02, -.04, .04, -.06):
                d = [t.ray_cast((o + up * dz + rt * a * w + up * b * h + n * .14).tolist(), (-n).tolist(), .14) for a in np.linspace(-1, 1, 41) for b in np.linspace(-1, 1, 17)]
                d = [q for q in d if q[0] is not None]
                sale = max((.14 - q[3] for q in d), default=0.) + .003
                op.append((max(sale, .003) + abs(dz) * .25, dz, max(sale, .003), [de[q[2]] for q in d if .14 - q[3] > sale - .015]))
            _, dz, sale, quien = min(op, key=lambda q: q[0])
            if sale <= .003 and not dz:
                continue
            otra = max(set(quien), key=quien.count) if quien else part
            s.parts[part] = [q for q in s.parts[part] if q[5] != r]
            s.parts[otra if otra.startswith('Bumper') else part].extend((Mesh(q[0].P + up * dz + n * (sale if sale > .003 else 0), q[0].N, q[0].T), *q[1:]) for q in mia)       # si la tapa un paragolpes, va en él

    def tercera_luz(s):
        """Tercera luz de freno y, en los portones, el limpia de atrás."""
        h = s.s
        z0 = max(p[1] for p in s.c['luneta']['pts'])
        if h.deck and s.c['porton']['tipo'] != 'caja':
            R, z, part, an = s.zagaP, h.zT - .030, 'Trunk_Lid', .155
        else:
            R, z, part, an = Patch(s.M.take(np.isin(s.zona, [ZONES['luneta'], ZONES['techo']]) & (s.M.center()[:, 0] < h.xq + .12)), lambda P: P[:, [Y, Z]]), z0 + .020, 'Trunk_Lid' if s.c['porton']['tipo'] == 'porton' else 'Chassis_Core', .16
        y = np.linspace(-an, an, 25)
        p, n = R(np.stack([abs(y), np.full(25, z)], 1))
        p, n = p * np.stack([0 * y + 1, np.sign(y) + (y == 0), 0 * y + 1], 1), n * np.stack([0 * y + 1, np.sign(y), 0 * y + 1], 1)
        t = 1 - .4 * abs(y / an) ** 14
        s.add(part, sweep(p + n * .0008, .021, .006, up=n, taper=t, round_=3), 'negro_brillo')
        s.add(part, sweep((p + n * .0036)[1:-1], .012, .0045, up=n[1:-1], taper=t[1:-1], round_=3), 'Emissive_Tail')

    def limpia_tras(s):
        h = s.s
        if s.c['porton']['tipo'] != 'porton' or not s.c.get('limpia_tras', 1) or s.ad.get('persiana'):
            return
        L = np.array(s.c['luneta']['pts'])
        R = Patch(s.M.take(np.isin(s.zona, [ZONES['luneta'], ZONES['zaga']])), lambda P: P[:, [Y, Z]])
        zb = L[:, 1].min()
        w = min(.46, L[:, 0].max() - .06)
        nz = R(np.array([[.05, zb + .05]]))[1][0, 2]
        e = max(.30, float(np.sqrt(max(0, 1 - nz ** 2))))          # en lunas tumbadas, lo que se avanza por el cristal sube menos
        f = lambda y, z, d: (lambda p, n: (p * [1, np.sign(y) or 1, 1], n * [1, np.sign(y) or 1, 1]))(*[a[0] for a in R(np.array([[abs(y), z]]), d)])
        # si hay letras debajo de la luna, el eje sale del cristal
        sube = .066 * e if any(abs(r['y']) < .3 and abs(r['z'] - zb + .034) < r['alto'] / 2 + .026 for r in s.c.get('rotulos', [])) else 0
        zb += sube
        piv, np_ = f(.030, zb - .034 * e, .0)
        with s.rasgo('limpia_tras'):
            put = lambda m, a: s.add('Trunk_Lid', m, a)
            put(coloca(lathe([(.0003, .024), (.010, .023), (.0155, .016), (.017, .002), (.019, -.002)], 32, angle=45), piv, np_), 'negro')
            y = np.linspace(-.02, -w, 22)
            q = [f(b, zb + (.034 + .014 * i / 21) * e, .0070) for i, b in enumerate(y)]
            p, n = np.array([a for a, _ in q]), np.array([b for _, b in q])
            put(sweep(p, .0055, .010, up=n, round_=3), 'goma')
            put(sweep((p + n * .0070)[1:-1], .012, .0055, up=n[1:-1], round_=3, taper=1 - .4 * abs(np.linspace(-1, 1, 20)) ** 6), 'negro')
            a, b = piv + np_ * .017, p[12] + n[12] * .017
            c = np.stack([a, lerp(a, b, .3) + np_ * .006, lerp(a, b, .7) + np_ * .005, b])
            put(sweep(resample(c, 14), .015, .009, up=np_, round_=3, taper=np.linspace(1.3, .7, 14)), 'negro')

    def deposito(s):
        """Tapa del depósito: junta en la aleta trasera, tapa a ras y uñero."""
        h, o = s.s, s.c['deposito']
        T = s.region('aletaR')
        L = lambda q, d=0.: s.costado(q, d)[0]
        if o['forma'] == 'cuadro':
            x0, x1 = (-h.axle + v for v in o['x'])
            zc = h.crest((x0 + x1) / 2)
            q = soften([(x0, zc + o['z'][0]), (x1, zc + o['z'][0]), (x1, zc + o['z'][1]), (x0, zc + o['z'][1])], .018, .005)
        else:
            xc = -h.axle + o['xc']
            e = np.arange(64) / 64 * 2 * np.pi
            q = np.stack([xc + .062 * np.cos(e), h.crest(xc) - .078 + .062 * np.sin(e)], 1)
        # el sitio libre más cercano: entera en la aleta y con aire hasta la puerta, el piloto, la ventanilla y el arco
        lado_ = (s.zona == ZONES['lado']) | (s.zona == ZONES['cabina'])
        C_ = s.M.center()[lado_]
        kd, lb = cKDTree(C_[:, [X, Z]]), s.lab[lado_]
        c0 = q.mean(0)
        mejor = None
        ang_ = np.stack([np.cos(np.arange(24) * np.pi / 12), np.sin(np.arange(24) * np.pi / 12)], 1)
        R_ = np.ptp(q, axis=0) / 2 * (1.0 if o['forma'] == 'cuadro' else 1.0)
        for dx in np.arange(-.36, .361, .02):
            for dz in np.arange(-.24, .121, .02):
                cc = c0 + [dx, dz]
                pr = np.concatenate([cc + ang_ * (R_ * f + .020) for f in (1.0, .6, 1.15)])
                if (lb[kd.query(pr)[1]] == 'aletaR').all() and np.hypot(pr[:, 0] + h.axle, pr[:, 1] - s.zw).min() > s.Ra + .024 and pr[:, 1].max() < h.crest(cc[0]) + .004:
                    v_ = np.hypot(dx, dz * 1.4)
                    if mejor is None or v_ < mejor[0]:
                        mejor = (v_, dx, dz)
        if mejor is None:
            s.tiene['deposito'] = s.tiene.get('deposito', 0) + 2      # sin sitio en la aleta (el actual tampoco lo enseña)
            return
        q = q + np.array(mejor[1:])
        c = q.mean(0)
        k = lambda t: lerp(q, np.repeat(c[None], len(q), 0), t)
        with s.rasgo('deposito', 2):
            r = tira([L(q, .0004), L(k(.012), .0004), L(k(.035), -.0025), L(k(.065), -.0025)], ['junta'] * 3, 40)[0][0]
            r = r if (r.N[:, 1]).mean() > 0 else Mesh(r.P, -r.N, r.T[:, ::-1])
            s.lr('Fender_R%', r, 'junta')
            # la tapa es un trozo de la propia aleta: así los pliegues la cruzan sin quebrarse
            D = resample(np.concatenate([k(.055), k(.055)[:1]]), 160)[:-1]
            g = sdf(D)
            t_ = T.P[T.T][:, :, [X, Z]]
            m = T.take(((t_.max(1) > D.min(0) - .03) & (t_.min(1) < D.max(0) + .03)).all(1)).copy()
            m = imprint(tupida(m, .012), lambda P_, N_: g(P_[:, [X, Z]]), lambda M_: np.ones(len(M_.T), bool), size=.008, band=.002, snap=.05)
            m = m.take(g(m.center()[:, [X, Z]]) < 0)
            m = panel(Mesh(m.P + m.N * .0020, m.N, m.T), 0, .0012, .0040, back=False)[0]
            s.lr('Fender_R%', m, 'Paint')
            u = np.stack([np.full(7, c[0] + (q[:, 0].min() - c[0]) * .80), c[1] + np.linspace(-.016, .016, 7)], 1)
            s.lr('Fender_R%', sweep(L(u, .0032), .007, .0030, up=(0, 1., 0), round_=3), 'Paint')

    def cerco_lunas(s):
        """Moldura cromada alrededor de las ventanillas laterales."""
        if not s.c.get('cromo_lunas'):
            return
        h = s.s
        U = s.region(*[a for a in ('puertaF', 'puertaR', 'lunaF', 'lunaR') if (s.lab == a).any()])
        M = s.M.take(np.isin(s.lab, ['puertaF', 'puertaR', 'lunaF', 'lunaR']) & (s.M.center()[:, 2] > h.crest(s.M.center()[:, 0]) - .004))
        with s.rasgo('cromo_lunas', 2):
            for k, reg in (('F', ('puertaF', 'lunaF')), ('R', ('puertaR', 'lunaR'))):
                m = np.isin(s.lab, reg) & (s.M.center()[:, 2] > h.crest(s.M.center()[:, 0]) + .004)
                if not m.any():
                    continue
                R = s.M.take(m)
                L = np.array(max(loops(R.T), key=len))
                p, n, d = R.P[L], R.N[L], _inward(R, L)
                q = p + d * .011 + n * .0012
                # solo arriba y al pie: los cantos de los montantes van negros
                on = (abs(d[:, 2]) > .45)
                on = np.convolve(np.r_[on[-2:], on, on[:2]], np.ones(5), 'valid') > 2
                if on.all():
                    tr = [np.arange(len(L))]
                else:
                    i0 = int(np.nonzero(~on & np.roll(on, -1))[0][0]) + 1
                    o = np.roll(np.arange(len(L)), -i0)
                    b = np.split(o, np.nonzero(np.diff(on[o].astype(int)))[0] + 1)
                    tr = [x for x in b if on[x[0]] and len(x) > 6]
                for x in tr:
                    w = resample(q[x], max(12, int(np.linalg.norm(np.diff(q[x], axis=0), axis=1).sum() / .02)))
                    s.lr(f'Door_{k}%', sweep(w, .010, .0045, up=n[x][cKDTree(q[x]).query(w)[1]], round_=3), 'cromo')

    # ---------------------------------------------------------------- retrovisores
    def retrovisores(s):
        h, c = s.s, s.c
        o = c.get('retro', {})
        G = s.region('lunaF')
        x0 = G.P[:, 0].max()
        a, b, d = o.get('medidas', (.098, .064, .085))
        zc = h.crest(x0) + o.get('dz', .070)
        xm = x0 - o.get('atras', .075)
        i = cKDTree(np.stack([s.M.P[:, 0], s.M.P[:, 2]], 1)).query([xm, zc])[1]
        yc = max(s.M.P[i, 1], h.wide(np.array([xm]), 8)[0]) + o.get('sale', .065) + a
        R = concha(a, b, d, o.get('e', 2.3), o.get('taper', -.12))
        borde = R[-1]
        filas = R + [borde * [1, .965, .955] + [-.004, 0, 0], borde * [1, .93, .91] + [-.002, 0, 0], borde * [1, .91, .885] + [.012, 0, 0]]
        c0 = np.array([xm, yc, zc])
        L = tira([f + c0 for f in filas], ['c'] * (len(R) - 1) + ['b'] * 3, 45)
        acab = o.get('acabado', 'Paint')
        for m, k in L:
            nn = ((m.P - c0) * m.N)[:, 1:].sum(1).mean()
            if k == 'c' and nn < 0:
                L = [(Mesh(q.P, -q.N, q.T[:, ::-1]), w) for q, w in L]
                break
        for m, k in L:
            s.lr('SideMirror_%', m, acab if k == 'c' else 'negro')
        g = borde * [1, .92, .895] + [.010, 0, 0]
        q = np.concatenate([g, [[.0085, 0, 0]]]) + c0
        n = len(g)
        T = np.stack([np.arange(n), (np.arange(n) + 1) % n, np.full(n, n)], 1)
        f = np.cross(q[T[:, 1]] - q[T[:, 0]], q[T[:, 2]] - q[T[:, 0]])
        T = T if f[0, 0] < 0 else T[:, ::-1]
        N = unit(np.concatenate([g * [0, .5, .5], [[0, 0, 0]]]) + np.array([-1, .06, 0]))
        s.lr('SideMirror_%', Mesh(q, N, T), 'espejo')
        # brazo hasta la puerta
        p, nn = s.costado(np.array([[xm + .030, h.crest(xm) - .004]]))
        y0 = p[0, 1] - .012
        pts = np.array([[xm + .050, y0, h.crest(xm) + .012], [xm + .046, lerp(y0, yc - a * .8, .5), h.crest(xm) + .022], [xm + .040, yc - a * .55, zc - b * .72]])
        s.lr('SideMirror_%', sweep(resample(pts, 7), .062, .030, up=(0, 0, 1), round_=2, taper=np.linspace(1.05, .8, 7)), o.get('brazo', 'negro'))
        if s.year >= 2006 or o.get('led'):
            t = np.linspace(-.75, .75, 14)
            q = np.stack([d * .62 * np.ones(14), a * t, np.full(14, -b * .18)], 1)
            k = np.sqrt(np.clip(1 - (abs(t) * .98) ** 2.6, .02, 1))
            q[:, 0] = d * (1 - (1 - k * .80)) * .84
            s.lr('SideMirror_%', sweep(q[6:] + c0 + [.004, .0, 0], .010, .006, up=(0, 0, 1)), 'ambar')
        s.piv_retro = np.array([xm + .05, y0, h.crest(xm) + .012])

    # ---------------------------------------------------------------- tiradores
    def tiradores(s):
        h, c = s.s, s.c
        o = c.get('tirador', {})
        for k, reg, x1 in (('F', 'puertaF', c['puertas']['xb']), ('R', 'puertaR', None)):
            if not (s.lab == reg).any():
                continue
            if x1 is None:
                x1 = c['puertas']['xe'] + o.get('atrasR', .115)
            est = o.get('estilo', 'solapa' if s.year < 1999 else 'arco' if s.year < 2017 else 'enrasado')
            La = o.get('largo', {'solapa': .150, 'arco': .165, 'enrasado': .190, 'grande': .205}[est])
            x = np.linspace(x1 + .055, x1 + .055 + La, 15)
            z = h.crest(x) - o.get('baja', .088)
            t = np.linspace(-1, 1, 15)
            part = f'Door_{k}%'
            p, n = s.costado(np.stack([x, z], 1))
            q_ = np.stack([t ** 0, t, t ** 2], 1)       # el asa no copia los quiebros de los pliegues: curva pareja, por fuera de la chapa
            y_ = q_ @ np.linalg.lstsq(q_, p[:, Y], rcond=None)[0]
            p[:, Y], n = y_ + max(0, (p[:, Y] - y_).max()), unit(q_ @ np.linalg.lstsq(q_, n, rcond=None)[0])
            xm, zm = (x[0] + x[-1]) / 2, z.mean()
            up = np.repeat([[0, 0, 1.]], 15, 0)
            ac_ = o.get('acabado', 'plastico' if est == 'solapa' and s.year < 1996 else 'Paint')
            e = np.arange(40) / 40 * 2 * np.pi

            def hueco(rx, rz, dz, sq=2.0):
                c_, s_ = np.sign(np.cos(e)) * abs(np.cos(e)) ** (2 / sq), np.sign(np.sin(e)) * abs(np.sin(e)) ** (2 / sq)
                ov = lambda r, d: s.costado(np.stack([xm + c_ * rx * r, zm + dz + s_ * rz * r], 1), d)[0]
                cz = tira([ov(1.0, .0008), ov(.96, .0012), ov(.6, .0014)], ['x'] * 2, 40)[0][0]
                if (cz.N * n.mean(0)).sum(1).mean() < 0:
                    cz = Mesh(cz.P, -cz.N, cz.T[:, ::-1])
                s.lr(part, cz, o.get('fondo', 'negro'))
                s.lr(part, disc(ov(.6, .0014), n[7]), o.get('fondo', 'negro'))
            if est in ('arco', 'grande'):      # asa de lado a lado sobre una cazoleta oscura
                sale = o.get('sale', .026 if est == 'arco' else .034) * (1 - abs(t) ** o.get('n', 4)) + .001
                hueco(*((.062, .031, .002) if est == 'arco' else (.070, .036, 0)))
                al = o.get('alto', .021 if est == 'arco' else .030) * (1 + .20 * t ** 4)
                s.lr(part, sweep(p + n * (sale + .004)[:, None], .010 if est == 'arco' else .014, al.min(), up=up, round_=2, taper=al / al.min()), ac_)
                for xx in (x[1], x[-2]):
                    p1, n1 = s.costado(np.array([[xx, h.crest(xx) - o.get('baja', .088)]]))
                    s.lr(part, box(p1[0] + n1[0] * .008, (.020, .020, .016), .003), ac_)
            elif est == 'solapa':              # tapa plana con el hueco debajo
                hueco(La * .56, .030, 0, 6)
                s.lr(part, sweep(p + n * .0055 + [0, 0, .010], .009, .030, up=up, taper=1 - .12 * abs(t) ** 12), ac_)
                s.lr(part, sweep(p + n * .0035 - [0, 0, .021], .006, .010, up=up, taper=1 - .12 * abs(t) ** 12), ac_)
            else:                              # enrasado: lámina casi a ras con su junta
                hueco(La * .515, .0165, 0, 8)
                s.lr(part, sweep(p + n * .0030, .007, .0255, up=up, taper=1 - .25 * abs(t) ** 14), ac_)
                s.lr(part, sweep(p[1:-1] + n[1:-1] * .0068, .0012, .0022, up=up[1:-1], round_=False), o.get('filo', 'cromo'))
            if k == 'F':
                p1, n1 = s.costado(np.array([[x[-1] + .030, z[-1]]]))
                s.add('Door_FL', coloca(lathe([(.0004, .0025), (.0075, .0025), (.0085, 0)], 16), p1[0], n1[0]), 'acero')

    # ---------------------------------------------------------------- molduras
    def molduras(s):
        h, c = s.s, s.c
        # vierteaguas negro al pie de las ventanillas
        for k, reg in (('F', 'lunaF'), ('R', 'lunaR')):
            if not (s.lab == reg).any():
                continue
            G = s.region(reg)
            L = np.array(loops(G.T)[0])
            p, n, d = G.P[L], G.N[L], _inward(G, L)
            low = np.nonzero((d[:, 2] > .80) & (p[:, 2] < h.crest(p[:, 0]) + .07))[0]
            if len(low) < 4:       # ventanilla con el pie en curva: el labio sigue su canto más bajo
                low = np.nonzero(p[:, 2] < p[:, 2].min() + .03)[0]
            q = p[low]
            o = np.argsort(q[:, 0])
            q, nn = resample(q[o], 18), n[low][o][0]
            s.lr(f'Door_{k}%', sweep(q + nn * .0015 - [0, 0, .0035], .007, .016, up=np.repeat([[0, 0, 1.]], 18, 0)), c.get('vierteaguas', 'goma'))
        for o in c.get('molduras', []):    # molduras de costado: z sobre el suelo, alto, grueso, acabado
            z, al, gr, ac = o['z'], o.get('alto', .055), o.get('grueso', .012), o.get('acabado', 'plastico')
            pu = c['puertas']
            tr = [('Door_F%', pu['xa'] - .022, pu['xb'] + .012)]
            if (s.lab == 'puertaR').any():
                tr.append(('Door_R%', pu['xb'] - .012, o.get('fin', -h.axle + s.Ra + .055)))
            for part, x0, x1 in tr:
                x = np.linspace(x0, x1, 18)
                p, n = s.costado(np.stack([x, np.full(18, z) + o.get('sube', 0) * (x0 - x)], 1))
                s.lr(part, sweep(p + n * (gr * .30), al, gr, up=n, taper=1 - .25 * abs(np.linspace(-1, 1, 18)) ** 14), ac)

    # ---------------------------------------------------------------- limpiaparabrisas
    def limpias(s):
        W = s.region('parabrisas', 'parabrisasN').both()
        f = lambda P: np.stack([np.sign(P[:, 1]) * s.wuv(np.stack([P[:, 0], abs(P[:, 1]), P[:, 2]], 1))[:, 0], s.wuv(np.stack([P[:, 0], abs(P[:, 1]), P[:, 2]], 1))[:, 1]], 1)
        P = Patch(W, f)
        y = np.ptp(f(W.P)[:, 0]) / 2
        for y0, y1, piv in ((.10 * y, .86 * y, .44 * y), (-.84 * y, -.06 * y, -.30 * y)):
            t = np.linspace(0, 1, 16)
            uv = np.stack([lerp(y0, y1, t), .055 + .020 * t + .012 * np.sin(np.pi * t)], 1)
            p, n = P(uv, .009)
            s.add('Chassis_Core', sweep(p, .007, .011, up=n, round_=False), 'goma')
            p2, _ = P(uv, .017)
            s.add('Chassis_Core', sweep(p2[1:-1], .010, .004, up=n[1:-1], round_=False), 'negro')
            m, nm = P(np.array([[lerp(y0, y1, .52), .075]]), .021)
            b, nb = P(np.array([[piv - (y1 - y0) * .18, .004]]), .010)
            bp = b[0] + np.array([.030, 0, .004])
            q = np.stack([bp, lerp(bp, m[0], .3) + [0, 0, .014], lerp(bp, m[0], .75) + [0, 0, .006], m[0]])
            s.add('Chassis_Core', sweep(resample(q, 10), .012, .008, up=nm[0], taper=np.linspace(1.25, .7, 10)), 'negro')
            s.add("Chassis_Core", coloca(lathe([(.0004, .012), (.010, .011), (.013, .004), (.013, -.02)], 16, angle=40), bp, (0, 0, 1.)), 'negro')
        # rejilla de ventilación al pie del cristal
        C = s.region('cowl').both()
        PC = Patch(C, lambda P: np.stack([P[:, 1], P[:, 0] - s.cowx(P)], 1))
        yy = np.ptp(C.P[:, 1]) / 2 * .80
        for d in (.018, .028, .038):
            y = np.linspace(-yy, yy, 24)
            p, n = PC(np.stack([y, np.full(24, d)], 1), .0012)
            s.add('Chassis_Core', sweep(p, .0045, .003, up=n, round_=False), 'junta')

    def cowx(s, P):
        h = s.s
        q = np.clip(abs(P[:, Y]) / h.wide(h.xA, 8), 0, 1)
        return h.xA + (h.xc - h.xA) * (1 - q ** 2.2)

    # ---------------------------------------------------------------- escape
    def escapes(s):
        h, c = s.s, s.c
        o = c.get('escape', {})
        r, ys = o.get('r', .026), o.get('y', [-.42])
        q = s.borde_bajo('paraR', -1)
        yb, zb, xb = q[:, 1], q[:, 2], q[:, 0]
        # la boca asoma justo por debajo del borde del paragolpes y sale un par de centímetros por detrás de él
        zb0 = min(np.interp(abs(np.array(ys)) + r, yb, zb).min(), np.interp(abs(np.array(ys)) - r, yb, zb).min())
        dentro = s.year >= 1996                    # los modernos salen por un hueco del faldón; los viejos, por debajo
        z = o.get('z', zb0 + r * 1.45 if dentro else zb0 - r * 1.05)
        ps = s.zagaP(np.stack([abs(np.array(ys)), np.full(len(ys), z)], 1))[0]
        xe = (ps[:, 0].min() if dentro else np.interp(max(abs(np.array(ys))), yb, xb)) - o.get('sale', .026 if dentro else .050)
        if dentro:
            for y, p_ in zip(ys, ps):
                xm = p_[0] - .003
                s.add('Bumper_Rear', coloca(lathe([(r * 1.12, -.030), (r * 1.16, -.002), (r * 1.26, .0035), (r * 1.36, .001), (r * 1.40, -.030)][::-1], 40, angle=40), np.array([xm, y, z]), (-1., 0, 0)), 'negro_brillo')
                s.add('Bumper_Rear', coloca(lathe([(.0004, -.004), (r * 1.18, -.004)], 32), np.array([xm, y, z]), (-1., 0, 0)), 'junta')
        for y in ys:
            prof = [(r * .78, -.10), (r * .84, -.012), (r * .86, -.002), (r * .91, .0022), (r * .97, .0015), (r, -.003), (r * 1.0, -.10), (r * .9, -.17), (r * .72, -.24)]
            e = coloca(lathe(prof, 48, angle=40), np.array([xe, y, z]), (-1., 0, 0))
            s.add('Chassis_Core', e, o.get('acabado', 'escape'))
            s.add('Chassis_Core', coloca(lathe([(.0004, -.095), (r * .80, -.095)], 20), np.array([xe, y, z]), (-1., 0, 0)), 'junta')
        # línea de escape y silencioso
        zf = z + .004
        y = ys[0]
        pts = [[xe + .20, y, zf], [-h.axle - .22, y * .8, zf + .02], [-h.axle + .10, y * .55, zf + .055], [-h.axle + .55, .12 * np.sign(y), zf - .0], [.1, .10 * np.sign(y), h.bottom(0) - .012], [h.axle - .45, .06 * np.sign(y), h.bottom(0) - .008]]
        s.add('Chassis_Core', sweep(resample(np.array(pts), 34), .050, .050, round_=2), 'escape_viejo')
        s.add('Chassis_Core', coloca(orient(lathe([(.0004, .19), (.045, .185), (.068, .16), (.070, 0), (.068, -.16), (.045, -.185), (.0004, -.19)], 20, angle=40)), np.array([h.B + .33, y * .78, zf + .040]), (0, 1., 0)), 'escape_viejo')

    # ---------------------------------------------------------------- matrículas, emblemas y nombres
    def placas(s):
        h, c = s.s, s.c
        m = c.get('matricula', {})
        z = m.get('del', .60)
        p, n = s.frenteP(np.array([[0.004, z]]))
        with s.rasgo('matricula_del'):
            s.placa('Bumper_Front', p[0] + unit(n[0] * [1, 0, 1]) * m.get('sale', .010), n[0] * [1, 0, m.get('incl', .35)])
        z = m.get('tras', .80)
        e = c.get('emblema', {})
        Tz = s.region('porton').P
        Tz = Tz[(abs(Tz[:, 1]) < .22) & (Tz[:, 0] < h.B + .35)]
        luz = m.get('luz', 1)
        labio = s.bajo_labio()
        if 'tras' in e and e['tras'][0] + e['tras'][1] > labio and not (np.isin(s.lab, ['pilotoT']).any() and not h.deck):       # el emblema, bajo el labio, sin que lo pise
            e['tras'] = (labio - e['tras'][1], e['tras'][1])
        if 'tras' in e and m.get('pieza', 'Trunk_Lid') == 'Trunk_Lid' and len(Tz) and abs(e['tras'][0] - z) < .16:
            ze, re_ = e['tras']
            if s.c['porton']['tipo'] == 'porton' and s.c.get('limpia_tras', 1):
                ze = min(ze, min(p_[1] for p_ in s.c['luneta']['pts']) - .064 - re_)
                e['tras'] = (ze, re_)
                z = min(z, ze - .001)
            arriba = ze > z
            if arriba:
                techo = min(Tz[:, 2].max() - (.052 if h.deck else .02), labio)
                falta = (z + .068 + re_ + (.024 if luz else 0)) - ze
                if falta > 0 and luz:
                    luz, falta = 0, falta - .024
                if falta > 0:
                    b = min(falta, max(0, z - .068 - Tz[:, 2].min() - .008))
                    z, falta = z - b, falta - b
                if falta > 0:
                    b = min(falta, max(0, techo - re_ - ze))
                    ze, falta = ze + b, falta - b
                e['tras'] = (ze, max(.026, re_ - max(0, falta) / 2))
        m['tras'], m['luz'] = z, luz
        if s.c['porton']['tipo'] == 'caja' and m.get('pieza') == 'Bumper_Rear':      # el portón de la caja baja hasta quedar tumbado: la matrícula, por debajo
            z = m['tras'] = min(z, s.ejes['Trunk_Lid'][2] - .092)
        p, n = s.zagaP(np.array([[0.004, z]]))
        with s.rasgo('matricula_tras'):
            s.placa(m.get('pieza', 'Trunk_Lid'), p[0] + unit(n[0] * [1, 0, 1]) * .008, n[0] * [1, 0, .6])
        if luz:   # embellecedor con las luces de la matrícula
            q, nn = s.zagaP(np.stack([np.linspace(.0, .27, 9), np.full(9, z + .082)], 1))
            q = np.concatenate([(q * [1, -1, 1])[::-1][:-1], q])
            nn = np.concatenate([(nn * [1, -1, 1])[::-1][:-1], nn])
            s.add(m.get('pieza', 'Trunk_Lid'), sweep(q + nn * .006, .026, .026, up=nn, taper=1 - .5 * abs(np.linspace(-1, 1, 17)) ** 10), m.get('acabado', 'Paint'))
        if 'del' in e:
            q = e['del']
            P = s.capoP if q[0] == 'capo' else s.frenteP
            p, n = P(np.array([[q[1], .004]]) if q[0] == 'capo' else np.array([[.004, q[1]]]), q[3] if len(q) > 3 else 0)
            with s.rasgo('emblema_del'):
                s.emblema('Hood' if q[0] == 'capo' else e.get('pieza', 'Grille_Insert'), p[0] * [1, 0, 1], n[0] * [1, 0, 1], q[2])
        if 'tras' in e:
            q = e['tras']
            p, n = s.zagaP(np.array([[.004, q[0]]]))
            e_ = np.arange(12) / 12 * 2 * np.pi      # si la chapa hace escalón, se apoya en lo más salido
            pa, _n = s.zagaP(np.stack([abs(q[1] * np.cos(e_)), q[0] + q[1] * np.sin(e_)], 1))
            p = p + n * max(0, ((pa * np.stack([0 * e_ + 1, np.sign(np.cos(e_)), 0 * e_ + 1], 1) - p) @ (n[0] * [1, 0, 1])).max())
            s._emb = p[0] * [1, 0, 1], n[0] * [1, 0, 1], q[1]
            if not ((s.viejo.f.get('spare') or s.viejo.q.get('spare')) and s.viejo.cola == 'box'):      # con rueda de repuesto va en su buje
                with s.rasgo('emblema_tras'):
                    s.emblema('Trunk_Lid', *s._emb)
        # nombres: se arriman al borde de la tapa sin pisar los pilotos
        T, L = s.region('porton').P, s.region('piloto', 'pilotoT').P
        import acabados as ac_
        claro = np.dot(ac_.lin(s.c.get('pintura', {}).get('color', s.car['color'])), [.21, .72, .07]) > .32
        letra = 'letra_oscura' if claro else 'letra_clara'
        zl = min(p[1] for p in c['luneta']['pts']) if not s.s.deck else 9
        rep = (s.viejo.f.get('spare') or s.viejo.q.get('spare')) and s.viejo.cola == 'box'
        libres = [(0, m['tras'], .275, .070 + (.030 if luz else 0))] if m.get('pieza', 'Trunk_Lid') == 'Trunk_Lid' else []      # cajas ya ocupadas: (y, z, medio ancho, medio alto)
        if 'tras' in e and not rep:
            libres.append((0, e['tras'][0], e['tras'][1] + .012, e['tras'][1] + .012))
        for r in c.get('rotulos', []):   # texto, y (+ derecha del coche visto por detrás), z, alto
            if rep and r.get('rasgo') == 'marca_tras':       # va en la funda de la rueda
                continue
            z, sg, al = r['z'], np.sign(r['y']), r.get('alto', .026)
            z = min(z, zl - .018 - al / 2) if z < zl + .05 else z
            B_ = L[abs(L[:, 1]) < .06][:, 2] if r.get('rasgo') == 'marca_tras' else []
            barra = len(B_) > 3 and np.ptp(B_) > .040 and not ('tras' in e and B_.min() - .02 < e['tras'][0] < B_.max() + .02)
            if barra:       # con piloto de lado a lado, la marca va escrita encima de él
                z, al = (B_.min() + B_.max()) / 2, min(al, np.ptp(B_) * .52)
            an = np.ptp(s.letras(r['t'], r.get('espacio', 1.12), r.get('fuente', ''))[0][:, 0]) * al / 2
            sg = sg or 1
            if barra:
                y = min(abs(r['y']), .5 - .022 - an)
            else:
                nz = s.zagaP(np.array([[max(abs(r['y']), .02), z]]))[1][0, 2]
                y, z, k = s.sitio_rotulo(r['y'], z, an, al * .42 * max(.3, np.sqrt(max(0, 1 - nz ** 2))), libres)
                al, sg, y = al * k, np.sign(y) or 1, abs(y)
                libres.append((sg * y, z, an * k + .020, al * .42 + .012))
            p, n = s.zagaP(np.array([[max(y, .001), z]]))
            letra_ = letra
            if barra:
                letra_ = 'letra_clara'
            elif c.get('dos') and s.bajos_dos(p)[0] < 0:
                letra_ = 'letra_oscura' if np.dot(ac_.lin(c['dos']['color']), [.21, .72, .07]) > .32 else 'letra_clara'
            with s.rasgo(r.get('rasgo', 'rotulo')):
                s.rotulo(r.get('pieza', 'Trunk_Lid'), r['t'], p[0] * [1, sg if y > .01 else 0, 1], n[0] * [1, sg, 1], al, r.get('acabado', letra_), fuente=r.get('fuente', ''), lector=s.zagaP, espacio=r.get('espacio', 1.12))

    def bajo_labio(s):
        """Altura por debajo de la que queda libre la zaga cuando lleva labio; si no lleva, sin límite."""
        ala = s.ad.get('wing') or s.c.get('aderezos', {}).get('wing') or ['']
        if not (s.car.get('lip') or ala[0] == 'pato') or s.c['porton']['tipo'] == 'caja':
            return 9.
        if s.s.deck:
            T = s.region('porton')
            k = (T.N[:, 2] > .50) & (abs(T.P[:, 1]) < .06)
            return float(T.P[k][np.argsort(T.P[k, 0])[:4], 2].mean() - .044)
        return min(p[1] for p in s.c['luneta']['pts']) - .078 if s.viejo.alta or ala[0] == 'pato' else 9.

    def sitio_rotulo(s, y0, z0, an, al, ocupado):
        """Hueco libre más cercano a (y0, z0) para un letrero de medio ancho `an` y medio alto `al`: entero en la tapa y con aire hasta el cristal, los pilotos, el canto, la matrícula y el emblema."""
        c, h = s.c, s.s
        R = s.region('porton').both()
        bordes = [np.array(l) for l in loops(R.T)]
        q = [R.P[l][:, [Y, Z]] for l in bordes]
        L = max(range(len(q)), key=lambda i: np.ptp(q[i][:, 0]) * np.ptp(q[i][:, 1]))
        paso = .006
        ys, zs = np.arange(-.96, .961, paso), np.arange(q[L][:, 1].min(), q[L][:, 1].max(), paso)
        g = np.stack(np.meshgrid(ys, zs), -1).reshape(-1, 2)
        ok = dentro(q[L], g)
        for i in range(len(q)):
            if i != L and len(q[i]) > 8:
                ok &= ~dentro(q[i], g)
        P = np.full((len(g), 3), 9.)
        p, n = s.zagaP(np.stack([abs(g[ok, 0]), g[ok, 1]], 1))
        P[ok] = p * np.stack([0 * p[:, 0] + 1, np.where(g[ok, 0] < 0, -1, 1), 0 * p[:, 0] + 1], 1)

        def lejos(nube, d):
            if len(nube):
                ok[ok] &= cKDTree(nube).query(P[ok])[0] > d
        fino = lambda l: resample(R.P[l], 900, True)
        lejos(np.concatenate([fino(l) for l in bordes]), .013)
        for reg, d in ((('lunetaN', 'luneta'), .026), (('piloto', 'pilotoT'), .016)):      # el cristal lleva además su cerco
            if np.isin(s.lab, reg).any():
                Q = s.region(*reg).both()
                lejos(np.concatenate([resample(Q.P[l], 600, True) for l in loops(Q.T)]), d)
        if s.car.get('lip') or (s.ad.get('wing') or c.get('aderezos', {}).get('wing') or [''])[0] not in ('', 'gt', 'puente', 'aro'):
            ok &= g[:, 1] < min((h.zT if h.deck else zs[-1]) - (.052 if h.deck else 0), s.bajo_labio())      # el labio tapa el canto de arriba
        for y, z, a, b in ocupado:
            ok &= (abs(g[:, 0] - y) > a) | (abs(g[:, 1] - z) > b)
        A = np.pad(np.cumsum(np.cumsum(ok.reshape(len(zs), len(ys)).astype(int), 0), 1), ((1, 0), (1, 0)))
        mejor = (9e9, y0 or .001, z0, 1.)
        for k in (1, .92, .84, .76, .68, .60, .52):
            a, b = int(np.ceil(an * k / paso)) + 1, int(np.ceil(al * k / paso)) + 1
            if 2 * a + 1 > len(ys) or 2 * b + 1 > len(zs):
                continue
            t = (2 * a + 1) * (2 * b + 1)
            S = A[2 * b + 1:, 2 * a + 1:] - A[:-2 * b - 1, 2 * a + 1:] - A[2 * b + 1:, :-2 * a - 1] + A[:-2 * b - 1, :-2 * a - 1]
            iz, iy = np.nonzero(S == t)
            if not len(iz):
                continue
            y, z = ys[iy + a], zs[iz + b]
            d = np.hypot((y - y0) * (3 if not y0 else 1), (z - z0) * 1.5) + (1 - k) * .45
            i = d.argmin()
            if d[i] < mejor[0]:
                mejor = (d[i], y[i], z[i], k)
        return mejor[1:]

    def kit(s):
        return {'gloss': 'negro_brillo', 'paint': 'Paint'}.get(s.ad.get('kit'), s.c.get('aderezos', {}).get('kit_acabado', 'negro'))

    # ---------------------------------------------------------------- aderezos: alerón, tomas, faldones, aletines
    def aderezos(s):
        h, c = s.s, s.c
        A = {**s.ad, **c.get('aderezos', {})}
        W = A.get('wing')
        tono = {'gloss': 'negro_brillo', 'paint': 'Paint', 'black': 'negro'}
        wm = tono.get(A.get('wingM') or A.get('tint'), 'Paint')
        if W:
            with s.rasgo('aleron'):
                if W[0] == 'puente':
                    s.puente(*W[1:], acab=wm)
                elif W[0] == 'gt':
                    s.gt(*W[1:], inc=A.get('inc', .12), acab=wm)
                elif W[0] == 'aro':
                    s.aro(*W[1:], acab=wm)
                elif W[0] == 'visera':
                    s.visera(*W[1:], acab=wm, gurney=bool(A.get('gurney')))
                else:
                    s.pato(W[1], W[3], acab=wm)
        lip = s.car.get('lip')
        if lip and s.c['porton']['tipo'] != 'caja':
            with s.rasgo('labio_tras'):
                a_ = 'negro_brillo' if lip == 2 else 'Paint'
                if h.deck or s.viejo.alta:
                    s.pato(.040 if lip == 2 else .026, .64, a_, largo=.085 if h.deck else .11)
                else:
                    s.visera(.016, .085, .46, a_)
        if A.get('persiana'):
            with s.rasgo('persiana'):
                s.persiana(A['persiana'], tono.get(A.get('persianaM'), 'negro'))
        if A.get('snorkel'):
            with s.rasgo('snorkel'):
                s.snorkel(*A['snorkel'], acab=tono.get(A.get('tint'), 'Paint'))
        if A.get('canard'):
            with s.rasgo('canard'):
                s.canards()
        s.huecos()
        f, v = s.viejo.f, s.viejo
        if v.golpes:
            s.golpes()
        if A.get('baca') or (f.get('rack') or v.q.get('rack')) and not v.alta and v.cola != 'pickup':
            s.baca(A.get('baca') or 'negro')
        if (f.get('spare') or v.q.get('spare')) and v.cola == 'box':
            s.repuesto()
        if f.get('beam'):
            s.barra_luz(f['beam'])
        if f.get('steel') and v.q.get('clad'):
            s.protector()
        if A.get('scoop'):
            with s.rasgo('toma_capo'):
                s.toma_capo(A['scoop'])
        for o in A.get('rejillas', []):
            with s.rasgo('rejilla_capo', 2):
                s.rejilla_capo(o)
        if A.get('split'):
            with s.rasgo('labio_del'):
                s.labio(A['split'], s.kit())
        if A.get('skirt'):
            with s.rasgo('faldon'):
                s.faldon(A['skirt'], s.kit())
        if A.get('estribo'):
            s.estribo(*A['estribo'])
        if A.get('fins'):
            with s.rasgo('difusor'):
                s.difusor(A['fins'])
        if A.get('aleta'):
            with s.rasgo('aletines'):
                s.aletines(A['aleta'])
        if A.get('focos'):
            n, r, z, half = A['focos'] if not c.get('focos') else c['focos']
            ys = [half * (i * 2 + 1) / (n - 1) for i in range(n // 2)] if n > 2 else [half]
            with s.rasgo('foco', n):
                s.focos('Grille_Insert', [(sg * y, z) for y in ys for sg in (1, -1)], r)
        if A.get('faldillas'):
            s.faldillas(*A['faldillas'])
        for o in A.get('reflectantes', []):      # tiras pegadas: dict(pts=[(y, z)…], alto, acabado, pieza)
            if 'ang' in o:
                a0, a1, z_ = o['ang']
                libre_ = s.Ra + .030 + ((A.get('aleta') or [0])[0])
                for _k in range(40):          # entero en el paragolpes, sin cruzar el paso de rueda
                    p, n = s.pasa.tras(np.stack([np.linspace(a0, a1, 14), np.full(14, z_)], 1))
                    if np.hypot(p[:, 0] + h.axle, p[:, 2] - s.zw).min() > libre_:
                        break
                    a0, a1 = a0 - .015, a1 - .015
            else:
                p, n = s.zagaP(resample(np.array(o['pts'], float), 14))
            s.lr(o.get('pieza', 'Bumper_Rear'), sweep(p + n * .0035, .006, o.get('alto', .018), up=np.repeat([[0, 0, 1.]], 14, 0), taper=1 - .30 * abs(np.linspace(-1, 1, 14)) ** 16), o.get('acabado', 'rojo_reflex'))
        for y, z in A.get('ganchos', []):      # cinta de remolque: lazo de tela roja que sale del paragolpes trasero
            p, n = s.zagaP(np.array([[abs(y), z]]))
            q = p[0] * [1, np.sign(y) or 1, 1]
            L = q + np.array([[.02, 0, 0], [-.030, 0, .004], [-.060, 0, -.018], [-.066, 0, -.050], [-.052, 0, -.074], [-.034, 0, -.060], [-.020, 0, -.030], [.02, 0, -.012]])
            s.add('Bumper_Rear', sweep(resample(L, 18), .030, .0035, up=np.repeat([[0, 1., 0]], 18, 0) if 0 else np.repeat([[1., 0, .3]], 18, 0), round_=False), 'cinta')
        s._rasgo = 'antena'
        s.tiene['antena'] = 1
        an = c.get('antena', {'tipo': 'varilla'})
        x = an.get('x', h.xq + .16 if not h.deck else h.xq + (.10 if an['tipo'] != 'varilla' else .34))
        if an['tipo'] == 'varilla' and s.c['porton']['tipo'] != 'caja':      # la varilla no puede quedar donde sube la tapa con su alerón
            x = max(x, s.ejes['Trunk_Lid'][0] + (.58 if h.deck else .46))
        p, n = s.techoP(np.array([[x, .002]]))
        p = p[0] * [1, 0, 1]
        if an['tipo'] == 'varilla':
            s.add('Chassis_Core', coloca(lathe([(.0004, .024), (.010, .020), (.017, .004), (.020, -.004)], 18, angle=50), p, (0, 0, 1.)), 'goma')
            L = an.get('largo', .38)
            q = np.stack([p + [0, 0, .014], p + [-L * .80, 0, L * .62]])
            s.add('Chassis_Core', sweep(resample(q, 5), .006, .006, round_=2, taper=[1.3, 1.1, .9, .7, .6]), 'antena')
        else:   # aleta de tiburón
            t = np.linspace(0, 1, 9)
            sec = []
            for k in t:
                L, w = .150 * (1 - .72 * k ** 1.3), .036 * (1 - k ** 1.6) + .004
                e = np.arange(14) / 14 * 2 * np.pi
                xs = np.cos(e) * L / 2 - .055 * k ** 1.2
                sec.append(np.stack([p[0] + xs, w * np.sin(e) * (1 - .4 * np.cos(e)), np.full(14, p[2] - .006 + .062 * k)], 1))
            s.add('Chassis_Core', tubo(np.array(sec), angle=60), an.get('acabado', 'negro_brillo'))

    def faldillas(s, col='negro', alto=.17, ruedas='FR'):
        """Faldillas de goma detrás de las ruedas, como en los coches de tramos."""
        h = s.s
        for w, x0 in (('F', h.axle), ('R', -h.axle)):
            if w not in ruedas:
                continue
            x = x0 - s.Ra * .90 - .012
            z1 = s.zw - s.Ra * .42
            y1 = s.costado(np.array([[x0 - s.Ra - .010, max(z1, h.bottom(x0) + .05)]]))[0][0, 1] - .012
            y0 = y1 - h.tw - .035
            z0 = max(.075, z1 - alto)
            F = [[(x + .012 - .034 * t, lerp(y0, y1, u) , lerp(z1, z0, t)) for u in np.linspace(0, 1, 6)] for t in np.linspace(0, 1, 5)]
            M = grid(np.array(F), angle=60)
            if M.N[:, 0].mean() > 0:
                M = Mesh(M.P, -M.N, M.T[:, ::-1])
            s.lr('Fender_F%' if w == 'F' else 'Chassis_Core', panel(M, 0, .0005, .004)[0], col)

    def puente(s, H=.17, cu=.165, half=.62, acab='Paint'):
        """Alerón de puente: ala con perfil sobre dos pies, en la tapa del maletero."""
        h = s.s
        T = s.region('porton').both()
        D = Patch(T, lambda P: P[:, [X, Y]])
        x = h.B + s.c.get('alaX', .20)
        half = min(half, np.ptp(T.P[:, 1]) / 2 + .03)
        z0 = D(np.array([[x, 0.]]))[0][0, 2]
        n = 27
        k = np.linspace(-1, 1, n)
        cen = np.stack([x - .02 * k ** 2, half * k, z0 + H + .022 * (1 - k ** 2) - .010 * abs(k) ** 6], 1)
        F = perfil_ala(cu, .034)
        inc = np.radians(8)
        S = []
        for i in range(n):
            q = F * [1 - .10 * abs(k[i]) ** 6, 1]
            u, v = q[:, 0] * np.cos(inc) + q[:, 1] * np.sin(inc) * -1, -q[:, 0] * np.sin(inc) + q[:, 1] * np.cos(inc)
            S.append(np.stack([cen[i, 0] + u, np.full(len(F), cen[i, 1]), cen[i, 2] + v], 1))
        s.add('Trunk_Lid', tubo(np.array(S), angle=50), acab)
        for sg in (1, -1):
            y = sg * half * .80
            sec = []
            for t in np.linspace(0, 1, 9):
                zz = lerp(D(np.array([[x + .02, y]]))[0][0, 2] - .010, z0 + H + .010, t)
                L = cu * lerp(.86, .52, smooth(0, .9, t)) * (1 + .25 * (1 - t) ** 6)
                w = .013 * (1 + 1.2 * (1 - t) ** 6)
                e = np.arange(16) / 16 * 2 * np.pi
                sec.append(np.stack([x + .030 * (1 - t) + np.cos(e) * L / 2, y + sg * .006 * t + np.sin(e) * w, np.full(16, zz)], 1))
            s.add('Trunk_Lid', tubo(np.array(sec), angle=60), acab)
            # chapa de los extremos
            L = np.array([[.62, -.026], [-.56, -.036], [-.60, .034], [.44, .026]]) * [cu, 1]
            L = soften(L, .008, .006)
            a = np.stack([x - .02 + L[:, 0], np.full(len(L), sg * (half - .001)), z0 + H - .008 + L[:, 1]], 1)
            b = a + [0, sg * .009, 0]
            s.add('Trunk_Lid', orient_local(grid(np.stack([a, b]), closed_v=True, angle=40, cap=3), resample(np.stack([a.mean(0), b.mean(0)]), 4)), acab)
        s.freno3 = dict(part='Trunk_Lid', p=np.array([x - cu * .52, 0, z0 + H + .004]), w=.30)

    def toma_capo(s, q):
        """Toma de aire del capó: labio, boca con rejilla y caída suave hacia el parabrisas."""
        h = s.s
        X0, L, w, H = q[:4]
        X1 = X0 + L
        nu, nv = 22, 26
        u, v = np.linspace(0, 1, nu), np.linspace(-1, 1, nv)
        U, V = np.meshgrid(u, v, indexing='ij')
        ww = w * lerp(1, .80, U)
        xx, yy = lerp(X1, X0, U), ww * V
        p, n = s.capoP(np.stack([xx.ravel(), abs(yy).ravel()], 1))
        p = p.reshape(nu, nv, 3)
        p[..., 1] = yy
        e = H * (1 - smooth(.22, 1, U)) * (1 - abs(V) ** 4.5) ** .55
        e = e + .0
        P = p + np.stack([-.045 * (1 - U) ** 3 * (1 - e / H), 0 * e, e - .0012], -1)
        M = grid(P, angle=70)
        if M.N[:, 2].mean() < 0:
            M = Mesh(M.P, -M.N, M.T[:, ::-1])
        s.add('Hood', M, 'Paint')
        lip, sue = P[0], p[0] + [0, 0, -.002]
        g = .010
        cen = np.array([0, 0, (lip[:, 2].max() + sue[:, 2].mean()) / 2])
        ins = lip.copy()
        ins[:, 2] = np.maximum(ins[:, 2] - g, sue[:, 2] + .002)
        ins[:, 1] *= 1 - g / w
        r1 = lip + [.004, 0, -.002]
        fin = ins + [-.055, 0, 0]
        for m, a in tira([lip, r1, ins, fin], ['Paint', 'Paint', 'negro'], 40, cerrada=False):
            if a == 'Paint' and m.N[:, 0].mean() < 0 or a == 'negro' and m.N[len(m.N) // 2, 2] > 0:
                m = Mesh(m.P, -m.N, m.T[:, ::-1])
            s.add('Hood', m, a)
        # suelo y fondo de la boca
        so = sue + [-.055, 0, 0]
        for A, B in ((sue + [.004, 0, .0035], so + [0, 0, .0035]), (so, fin)):
            m = tira([A, B], ['junta'], 40, cerrada=False)[0][0]
            ref = np.array([0, 0, 1.]) if A is not so else FW
            if (m.N @ ref).mean() < 0:
                m = Mesh(m.P, -m.N, m.T[:, ::-1])
            s.add('Hood', m, 'junta')
        for i in range(1, 12):
            j = int(i * (nv - 1) / 12)
            a, b = sue[j] + [-.018, 0, 0], ins[j] + [-.018, 0, 0]
            if b[2] - a[2] > .010:
                s.add('Hood', box((a + b) / 2 + [0, 0, .002], (.010, .0035, b[2] - a[2] - .003)), 'negro')
        zz = np.linspace(.25, .75, 2)
        for t in zz:
            q3 = lerp(sue, ins, t)[2:-2] + [-.016, 0, 0]
            s.add('Hood', sweep(q3, .004, .003, round_=False), 'negro')

    def rejilla_capo(s, o):
        """Salidas de aire del capó: cuna negra a ras y lama del color del coche levantada por detrás, a los dos lados."""
        x0, n, y0, y1 = o['x'], o.get('n', 4), o['y0'], o['y1']
        w = o.get('ancho', .026)
        for i in range(n):
            y = np.linspace(y0, y1, 15)
            x = x0 - i * o.get('paso', .034) - (y - y0) * o.get('sesgo', .25)
            p, nn = s.capoP(np.stack([x, y], 1))
            pa, _ = s.capoP(np.stack([x + w * .5, y], 1))
            pb, _ = s.capoP(np.stack([x - w * .5, y], 1))
            t = np.linspace(0, 1, 15)[:, None]
            rec = lerp(p[0], p[-1], t)
            nm = unit(nn.mean(0))
            alza = lambda q: max(0, ((q - rec) @ nm).max())
            c = rec + nm * (max(alza(p), alza(pa), alza(pb)) + .0008)
            e = 1 - abs(np.linspace(-1, 1, 15)) ** 8 * .55
            up = np.repeat(nm[None], 15, 0)
            M = sweep(c, w, .0022, up=up, round_=3, taper=e)
            s.lr('Hood', M, 'junta')
            # lama: nace a ras por delante y sube hacia atrás
            fw = unit(np.cross(p[-1] - p[0], nm))
            fw = fw if fw[0] > 0 else -fw
            a_, b_ = c + fw * w * .30 + nm * .0014, c - fw * w * .42 + nm * .0085
            m_ = lerp(a_, b_, .5) + nm * .0016
            k = (e[:, None] - 1) * .5
            cen = c.mean(0)
            aj = lambda q: q + (q - cen) * 0
            S = np.stack([aj(a_), aj(m_), aj(b_), aj(b_) - nm * .0022, aj(m_) - nm * .0022], 1)
            S[0] = lerp(S[0], c[0], .75)
            S[-1] = lerp(S[-1], c[-1], .75)
            s.lr('Hood', tubo(S, angle=40), 'Paint')

    def borde_bajo(s, reg, frente=1):
        """Borde inferior del paragolpes, de lado a lado, ordenado."""
        R = s.region(reg)
        L = max(loops(R.T), key=len)
        p, n = R.P[L], R.N[L]
        h = s.s
        z = h.zchin if frente > 0 else h.zdif
        b = np.array([h.bottom(x) for x in p[:, 0]])
        libre = (np.hypot(p[:, 0] - h.axle * frente, p[:, 2] - s.zw) > s.Ra + .022) | (p[:, 1] < h.W - h.tw - .10)
        q = p[(p[:, 2] < np.maximum(np.minimum(b, z) + .032, p[:, 2].min() + .030)) & (p[:, 0] * frente > h.axle) & (p[:, 1] > 1.5e-3) & libre]
        q = q[np.argsort(q[:, 1])]
        # una sola línea: en cada ancho, el punto más salido (en el centro puede haber varios casi iguales)
        ys = np.concatenate([[0], np.linspace(.02, q[:, 1].max(), 40)])
        L = [q[abs(q[:, 1] - max(y, .03)) < .022] for y in ys]
        L = [a[np.argmax(a[:, 0] * frente)] if len(a) else None for a in L]
        q = np.array([[a[0], y, a[2]] for a, y in zip(L, ys) if a is not None])
        for _ in range(2):
            q[1:-1] = (q[:-2] + 2 * q[1:-1] + q[2:]) / 4
        return q

    def labio(s, sale, acab):
        """Labio bajo el paragolpes delantero."""
        q = s.borde_bajo('paraF', 1)
        c = s.s
        d = unit(np.stack([np.maximum(q[:, 0] - c.x0f, .02), q[:, 1] * .9, 0 * q[:, 0]], 1))
        out = q + d * (.050 + sale) + [0, 0, -.012]
        base0 = q + d * .010 + [0, 0, .004]
        n = 26
        out, base0 = resample(out, n), resample(base0, n)
        t = np.linspace(0, 1, n)
        out = lerp(base0 + unit(out - base0) * .06, out, 1 - smooth(.80, 1, t)[:, None])
        filas = [base0 + [0, 0, .016], lerp(base0, out, .70) + [0, 0, .020], out + [0, 0, .015], out + [.002, 0, .006], out, base0 - [0, 0, .004]]
        f = [np.concatenate([(a * [1, -1, 1])[::-1][:-1], a]) for a in filas]
        S = np.stack(f, 1)
        s.add('Bumper_Front', tubo(S, angle=35), acab)

    def faldon(s, sale, acab):
        """Taloneras entre las ruedas."""
        h = s.s
        x = np.linspace(h.axle - s.Ra - .045, -h.axle + s.Ra + .045, 24)
        zb = h.bottom(x)
        p, n = s.costado(np.stack([x, zb + .070], 1))
        y = p[:, 1]
        t = abs(np.linspace(-1, 1, 24))
        sl = sale * (1 - .55 * smooth(.88, 1, t)) + .010 * smooth(.6, .95, t)
        # nunca por encima del canto bajo de las puertas: si no, al abrirlas lo cortarían
        E = s.region('puertaF', 'puertaR').P
        zp = np.array([min([E[abs(E[:, 0] - v) < .05][:, 2].min()] if (abs(E[:, 0] - v) < .05).any() else [9.]) for v in x])
        zp = np.minimum.reduce([np.pad(zp, 2, 'edge')[i:i + 24] for i in range(5)])
        alto = np.clip((zp - JUNTA - .003 - zb) / .078, .30, 1)
        f = [(-.02, .078 * alto), (.004, .074 * alto), (1., .030 * alto), (1.02, .014 * alto), (.9, .000), (-3.2, .004)]
        S = np.stack([np.stack([x, y + (sl * a if a > 0 else sale * a), zb + b], 1) for a, b in f], 1)
        s.lr('Chassis_Core', tubo(S, angle=30), acab)

    def estribo(s, sale=.13, acab='plastico'):
        """Estribo entre las ruedas: tabla con banda antideslizante y soportes."""
        h = s.s
        x = np.linspace(h.axle - s.Ra - .035, -h.axle + s.Ra + .035, 26)
        t = abs(np.linspace(-1, 1, 26))
        z = np.full(26, h.bottom(0) + .035)
        y = s.costado(np.stack([x, h.bottom(x) + .06], 1))[0][:, 1].min() - .015
        sl = sale * (1 - .35 * smooth(.90, 1, t))
        sec = [(.0, .012), (.92, .018), (1.0, .008), (1.0, -.016), (.88, -.028), (.0, -.022)]
        S = np.stack([np.stack([x, y + sl * a, z + b], 1) for a, b in sec], 1)
        s.lr('Chassis_Core', tubo(S, angle=30), acab)
        for k in (.38, .54, .70):
            q = np.stack([x[2:-2], y + sl[2:-2] * k, z[2:-2] + .0150], 1)
            s.lr('Chassis_Core', sweep(q, .010, .005, up=np.repeat([[0, 0, 1.]], 22, 0), round_=False), 'goma')
        for xx in np.linspace(x[3], x[-4], 3):
            s.lr('Chassis_Core', box((xx, y - .02, z[0] - .012), (.05, .16, .018), .004), 'bajos')

    def difusor(s, n):
        """Difusor trasero: rampa oscura con sus derivas."""
        h, c = s.s, s.c
        w = c.get('difusor_w', .40)
        za, zb = h.zdif + c.get('difusor_z', .085), h.bottom(-h.axle) - .006
        xa, xb = h.B + .055, -h.axle - s.Ra + .02
        y = np.linspace(-w, w, 9)
        T = np.linspace(0, 1, 6)
        P = np.stack([np.stack([np.full(9, lerp(xa, xb, t)), y, np.full(9, lerp(za, zb, t ** .8))], 1) for t in T])
        M = grid(P, angle=30)
        if M.N[:, 2].mean() > 0:
            M = Mesh(M.P, -M.N, M.T[:, ::-1])
        s.add('Bumper_Rear', M, 'negro')
        # marco que lo une al paragolpes
        for i in range(n):
            yy = w * .94 * (-1 + 2 * i / (n - 1)) if n > 1 else 0
            L = np.array([[xa - .004, za], [xa + .010, za - .075], [lerp(xa, xb, .5), lerp(za, zb, .5) - .055], [xb, zb - .008], [xb, zb]])
            S = np.stack([np.stack([L[:, 0], np.full(5, yy + e), L[:, 1]], 1) for e in (-.005, .005)])
            s.add('Bumper_Rear', orient_local(grid(S, closed_v=True, angle=25, cap=3), resample(S.mean(1), 4)), 'negro')

    def parte_aletin(s, m, k):
        """El aletín que cruza el canto de una puerta se corta por la junta, y su trozo se va con la puerta."""
        out = []
        for d in ('F', 'R'):
            if not (s.lab == f'puerta{d}').any():
                continue
            R = s.region(f'puerta{d}')
            f = sdf(R.P[max(loops(R.T), key=len)][:, [X, Z]])
            g = lambda P, N=None: f(P[:, [X, Z]])
            if (g(m.P) < -JUNTA).mean() < .01:
                continue
            todo = lambda M: np.ones(len(M.T), bool)
            for v in (-JUNTA, JUNTA):
                m = imprint(m, lambda P, N, v=v: g(P) - v, todo, size=.012, band=.003)
            c = g(m.center())
            trozo, resto = m.take(c < -JUNTA), m.take(c > JUNTA)
            pared = []
            for M, v in ((trozo, -JUNTA), (resto, JUNTA)):      # canto del corte: del aletín a la chapa
                for L in loops(M.T):
                    L = np.array(L)
                    en = abs(g(M.P[L]) - v) < 6e-4
                    e = np.flatnonzero(en & np.roll(en, -1))
                    if not len(e):
                        continue
                    a, b = M.P[L[e]], M.P[L[(e + 1) % len(L)]]
                    ya, yb = (np.minimum(s.costado(w[:, [X, Z]])[0][:, 1] - .004, w[:, 1]) for w in (a, b))
                    a2, b2 = np.stack([a[:, 0], ya, a[:, 2]], 1), np.stack([b[:, 0], yb, b[:, 2]], 1)
                    n = len(e)
                    P = np.concatenate([a, b, b2, a2])
                    i = np.arange(n)
                    pared.append((v, Mesh(P, np.zeros_like(P), np.concatenate([np.stack([i, i + 2 * n, i + n], 1), np.stack([i, i + 3 * n, i + 2 * n], 1)])).renormal(40)))
            w = [p for v, p in pared if v < 0]
            out.append((f'Door_{d}%', join([trozo] + w) if w else trozo))
            w = [p for v, p in pared if v > 0]
            m = join([resto] + w) if w else resto
        return m, out

    def aletines(s, q):
        """Aletines sobre los pasos de rueda, atornillados."""
        h = s.s
        w, sale, ac = q[0], q[1], ('plastico' if len(q) > 2 else 'Paint')
        for k, x0 in (('F', h.axle), ('R', -h.axle)):
            a = resample(s.arco[k], 44)
            rad = unit(np.stack([a[:, 0] - x0, 0 * a[:, 0], a[:, 2] - s.zw], 1))
            t = np.linspace(-1, 1, 44)
            ww = w * (1 + .30 * abs(t) ** 6)
            sl = sale * (1 - .45 * abs(t) ** 6)
            so, _ = s.costado(np.stack([a[:, 0] + rad[:, 0] * ww, a[:, 2] + rad[:, 2] * ww], 1))
            sm_, _ = s.costado(np.stack([a[:, 0] + rad[:, 0] * ww * .5, a[:, 2] + rad[:, 2] * ww * .5], 1))
            pt = lambda r, y: np.stack([a[:, 0] + rad[:, 0] * r, y, a[:, 2] + rad[:, 2] * r], 1)
            fino = lambda v: np.convolve(np.pad(v, 4, 'edge'), np.ones(9) / 9, 'valid')
            yo, ym, yi = fino(so[:, 1]), fino(sm_[:, 1]), fino(a[:, 1])
            top = np.maximum(ym, yi) + sl
            f = [pt(ww + .001, yo - .012), pt(ww, yo + .006), pt(ww * .92, yo + .013), pt(ww * .55, lerp(yo, top, .82)), pt(ww * .22, top), pt(ww * .02, top - .002), pt(-.006, top - .012), pt(-.004, yi - .030)]
            m = tira(f, ['x'] * 7, 28, cerrada=False)[0][0]
            if m.N[:, 1].mean() < 0:
                m = Mesh(m.P, -m.N, m.T[:, ::-1])
            aleta, puerta = s.parte_aletin(m, k)
            s.lr(f'Fender_{k}%', aleta, ac)
            for pz, M in puerta:
                s.lr(pz, M, ac)

            def de(p):      # pieza a la que va atornillado
                for pz, M in puerta:
                    if (np.linalg.norm(M.P[:, [X, Z]] - np.asarray(p)[[0, 2]], axis=1) < .012).any():
                        return pz
                return f'Fender_{k}%'
            # remates de los extremos y tornillos
            for i in (0, -1):
                e = np.array([g[i] for g in f])
                d = disc(e, (0, 0, -1.))
                s.lr(de(e[1]), d, ac)
            for i in range(4, 42, 5):
                p = f[2][i] * .4 + f[3][i] * .6
                n = unit(np.array([rad[i, 0] * .35, 1, rad[i, 2] * .35]))
                s.lr(de(p), coloca(lathe([(.0004, .004), (.006, .0035), (.0085, 0)], 10, angle=50), p, n), 'acero')
