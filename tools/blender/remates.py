"""Remates exteriores: retrovisores, tiradores, limpias, escape, molduras, alerón, tomas del capó, faldones, aletines, antena y bajos vistos."""
import numpy as np
from scipy.spatial import cKDTree
from malla import *
from malla import _inward
from chapa import tira, tubo, aligera, JUNTA
from piezas import Patch, X, Y, Z
from cara import base, coloca, FW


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


class Remates:
    def superficies(s):
        """Lectores de la chapa: costado (x, z), capó (x, y), zaga y tapa."""
        band = np.isin(s.zona, [1, 0, 2])
        m = band & (s.M.center()[:, 1] > s.s.W * .45)
        s.costado = Patch(s.M.take(m), lambda P: P[:, [X, Z]])
        s.capoP = Patch(s.M.take(np.isin(s.lab, ['capo', 'cowl'])), lambda P: P[:, [X, Y]])
        s.frenteP = Patch(s.M.take(np.isin(s.zona, [0])), lambda P: P[:, [Y, Z]])
        s.zagaP = Patch(s.M.take(np.isin(s.zona, [2])), lambda P: P[:, [Y, Z]])
        s.techoP = Patch(s.M.take(np.isin(s.zona, [7])), lambda P: P[:, [X, Y]])

    def remates(s):
        s.superficies()
        s.retrovisores()
        s.tiradores()
        s.molduras()
        s.limpias()
        s.escapes()
        s.placas()
        s.aderezos()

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
        z = o.get('z', min(np.interp(abs(np.array(ys)) + r, yb, zb).min(), np.interp(abs(np.array(ys)) - r, yb, zb).min()) - r * 1.12)
        xe = np.interp(max(abs(np.array(ys))), yb, xb) - o.get('sale', .030)
        for y in ys:
            prof = [(r * .78, -.10), (r * .82, .0), (r * .90, .002), (r, 0), (r * 1.0, -.10), (r * .9, -.17), (r * .72, -.24)]
            e = coloca(lathe(prof, 24, angle=40), np.array([xe, y, z]), (-1., 0, 0))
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
        s.placa('Bumper_Front', p[0] + unit(n[0] * [1, 0, 1]) * m.get('sale', .010), n[0] * [1, 0, m.get('incl', .35)])
        z = m.get('tras', .80)
        p, n = s.zagaP(np.array([[0.004, z]]))
        s.placa(m.get('pieza', 'Trunk_Lid'), p[0] + unit(n[0] * [1, 0, 1]) * .008, n[0] * [1, 0, .6])
        if m.get('luz', 1):   # embellecedor con las luces de la matrícula
            q, nn = s.zagaP(np.stack([np.linspace(.0, .27, 9), np.full(9, z + .082)], 1))
            q = np.concatenate([(q * [1, -1, 1])[::-1][:-1], q])
            nn = np.concatenate([(nn * [1, -1, 1])[::-1][:-1], nn])
            s.add(m.get('pieza', 'Trunk_Lid'), sweep(q + nn * .006, .026, .026, up=nn, taper=1 - .5 * abs(np.linspace(-1, 1, 17)) ** 10), m.get('acabado', 'Paint'))
        e = c.get('emblema', {})
        if 'del' in e:
            q = e['del']
            P = s.capoP if q[0] == 'capo' else s.frenteP
            p, n = P(np.array([[q[1], .004]]) if q[0] == 'capo' else np.array([[.004, q[1]]]), q[3] if len(q) > 3 else 0)
            s.emblema('Hood' if q[0] == 'capo' else e.get('pieza', 'Grille_Insert'), p[0] * [1, 0, 1], n[0] * [1, 0, 1], q[2])
        if 'tras' in e:
            q = e['tras']
            p, n = s.zagaP(np.array([[.004, q[0]]]))
            s.emblema('Trunk_Lid', p[0] * [1, 0, 1], n[0] * [1, 0, 1], q[1])
        # nombres: se arriman al borde de la tapa sin pisar los pilotos
        T, L = s.region('porton').P, s.region('piloto').P
        for r in c.get('rotulos', []):   # texto, y (+ derecha del coche visto por detrás), z, alto
            z, sg, al = r['z'], np.sign(r['y']), r.get('alto', .026)
            an = np.ptp(s.letras(r['t'], fuente=r.get('fuente', ''))[0][:, 0]) * al / 2
            tope = min(T[abs(T[:, 2] - z) < .04][:, 1].max(), np.append(L[abs(L[:, 2] - z) < .03][:, 1], 9).min()) - .022 - an
            y = min(abs(r['y']), tope)
            p, n = s.zagaP(np.array([[max(y, .001), z]]))
            sg = sg or 1
            s.rotulo(r.get('pieza', 'Trunk_Lid'), r['t'], p[0] * [1, sg if y > .01 else 0, 1], n[0] * [1, sg, 1], al, r.get('acabado', 'cromo'), fuente=r.get('fuente', ''), lector=s.zagaP)

    # ---------------------------------------------------------------- aderezos: alerón, tomas, faldones, aletines
    def aderezos(s):
        h, c = s.s, s.c
        A = {**s.ad, **c.get('aderezos', {})}
        if A.get('wing') and A['wing'][0] == 'puente':
            s.puente(*A['wing'][1:])
        if A.get('scoop'):
            s.toma_capo(A['scoop'])
        for o in A.get('rejillas', []):
            s.rejilla_capo(o)
        if A.get('split'):
            s.labio(A['split'], A.get('kit_acabado', 'negro'))
        if A.get('skirt'):
            s.faldon(A['skirt'], A.get('kit_acabado', 'negro'))
        if A.get('estribo'):
            s.estribo(*A['estribo'])
        if A.get('fins'):
            s.difusor(A['fins'])
        if A.get('aleta'):
            s.aletines(A['aleta'])
        if A.get('focos'):
            n, r, z, half = A['focos'] if not c.get('focos') else c['focos']
            ys = [half * (i * 2 + 1) / (n - 1) for i in range(n // 2)] if n > 2 else [half]
            s.focos('Grille_Insert', [(sg * y, z) for y in ys for sg in (1, -1)], r)
        if A.get('faldillas'):
            s.faldillas(*A['faldillas'])
        for o in A.get('reflectantes', []):      # tiras pegadas: dict(pts=[(y, z)…], alto, acabado, pieza)
            L = resample(np.array(o['pts'], float), 14)
            p, n = s.zagaP(L)
            s.lr(o.get('pieza', 'Bumper_Rear'), sweep(p + n * .002, .005, o.get('alto', .018), up=np.repeat([[0, 0, 1.]], 14, 0), taper=1 - .30 * abs(np.linspace(-1, 1, 14)) ** 16), o.get('acabado', 'rojo_reflex'))
        for y, z in A.get('ganchos', []):      # cinta de remolque: lazo de tela roja que sale del paragolpes trasero
            p, n = s.zagaP(np.array([[abs(y), z]]))
            q = p[0] * [1, np.sign(y) or 1, 1]
            L = q + np.array([[.02, 0, 0], [-.030, 0, .004], [-.060, 0, -.018], [-.066, 0, -.050], [-.052, 0, -.074], [-.034, 0, -.060], [-.020, 0, -.030], [.02, 0, -.012]])
            s.add('Bumper_Rear', sweep(resample(L, 18), .030, .0035, up=np.repeat([[0, 1., 0]], 18, 0) if 0 else np.repeat([[1., 0, .3]], 18, 0), round_=False), 'cinta')
        an = c.get('antena', {'tipo': 'varilla'})
        x = an.get('x', h.xq + .16 if not h.deck else h.xq + .10)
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
            s.add('Chassis_Core', tubo(np.array(sec), angle=60), an.get('acabado', 'Paint'))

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

    def puente(s, H=.17, cu=.165, half=.62):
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
        s.add('Trunk_Lid', tubo(np.array(S), angle=50), 'Paint')
        for sg in (1, -1):
            y = sg * half * .80
            sec = []
            for t in np.linspace(0, 1, 9):
                zz = lerp(D(np.array([[x + .02, y]]))[0][0, 2] - .010, z0 + H + .010, t)
                L = cu * lerp(.86, .52, smooth(0, .9, t)) * (1 + .25 * (1 - t) ** 6)
                w = .013 * (1 + 1.2 * (1 - t) ** 6)
                e = np.arange(16) / 16 * 2 * np.pi
                sec.append(np.stack([x + .030 * (1 - t) + np.cos(e) * L / 2, y + sg * .006 * t + np.sin(e) * w, np.full(16, zz)], 1))
            s.add('Trunk_Lid', tubo(np.array(sec), angle=60), 'Paint')
            # chapa de los extremos
            L = np.array([[.62, -.026], [-.56, -.036], [-.60, .034], [.44, .026]]) * [cu, 1]
            L = soften(L, .008, .006)
            a = np.stack([x - .02 + L[:, 0], np.full(len(L), sg * (half - .001)), z0 + H - .008 + L[:, 1]], 1)
            b = a + [0, sg * .009, 0]
            s.add('Trunk_Lid', orient_local(grid(np.stack([a, b]), closed_v=True, angle=40, cap=3), resample(np.stack([a.mean(0), b.mean(0)]), 4)), 'Paint')
        s.freno3 = dict(part='Trunk_Lid', p=np.array([x - cu * .52, 0, z0 + H + .004]), w=.30)

    def toma_capo(s, q):
        """Toma de aire del capó: labio, boca con rejilla y caída suave hacia el parabrisas."""
        h = s.s
        x0, L, w, H = q[:4]
        X1, X0 = h.xA + s.c.get('tomaX', .30) + L, h.xA + s.c.get('tomaX', .30)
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
            if b[2] - a[2] > .008:
                s.add('Hood', box((a + b) / 2, (.010, .0035, b[2] - a[2])), 'negro')
        zz = np.linspace(.25, .75, 2)
        for t in zz:
            q3 = lerp(sue, ins, t)[2:-2] + [-.016, 0, 0]
            s.add('Hood', sweep(q3, .004, .003, round_=False), 'negro')

    def rejilla_capo(s, o):
        """Salidas de aire del capó: lamas negras a ras, a los dos lados."""
        h = s.s
        x0, n, y0, y1 = o['x'], o.get('n', 4), o['y0'], o['y1']
        for i in range(n):
            y = np.linspace(y0, y1, 8)
            x = x0 - i * o.get('paso', .034) - (y - y0) * o.get('sesgo', .25)
            p, nn = s.capoP(np.stack([x, y], 1), .0015)
            M = sweep(p, o.get('ancho', .022), .004, up=nn, round_=False)
            s.add('Hood', M, 'junta'), s.add('Hood', M.mirror(), 'junta')
            M = sweep(p + [.010, 0, .003], .006, .010, up=nn)
            s.add('Hood', M, 'Paint'), s.add('Hood', M.mirror(), 'Paint')

    def borde_bajo(s, reg, frente=1):
        """Borde inferior del paragolpes, de lado a lado, ordenado."""
        R = s.region(reg)
        L = max(loops(R.T), key=len)
        p, n = R.P[L], R.N[L]
        h = s.s
        z = h.zchin if frente > 0 else h.zdif
        b = np.array([h.bottom(x) for x in p[:, 0]])
        q = p[(p[:, 2] < np.minimum(b, z) + .012 + .02) & (p[:, 0] * frente > h.axle)]
        q = q[np.argsort(q[:, 1])]
        # una sola línea: en cada ancho, el punto más salido (en el centro puede haber varios casi iguales)
        ys = np.concatenate([[0], np.linspace(.02, q[:, 1].max(), 40)])
        L = [q[abs(q[:, 1] - y) < .022] for y in ys]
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
        f = [(-.02, .078), (.004, .074), (1., .030), (1.02, .014), (.9, .000), (-3.2, .004)]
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
            s.lr(f'Fender_{k}%', m, ac)
            # remates de los extremos y tornillos
            for i in (0, -1):
                e = np.array([g[i] for g in f])
                d = disc(e, (0, 0, -1.))
                s.lr(f'Fender_{k}%', d, ac)
            for i in range(4, 42, 5):
                p = f[2][i] * .4 + f[3][i] * .6
                n = unit(np.array([rad[i, 0] * .35, 1, rad[i, 2] * .35]))
                s.lr(f'Fender_{k}%', coloca(lathe([(.0004, .004), (.006, .0035), (.0085, 0)], 10, angle=50), p, n), 'acero')
