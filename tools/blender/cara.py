"""Cara y zaga: faros, pilotos, parrillas y tomas, antinieblas, matrículas, emblema y rótulos."""
import numpy as np
from scipy.spatial import cKDTree
from malla import *
from malla import _inward
from chapa import tira, tubo, aligera, JUNTA
from piezas import Patch, contorno, X, Y, Z
import acabados as ac

FW = np.array([1., 0, 0])
CLARO, ROJO, AMBAR, HUMO = (.62, .66, .70, .13), (.42, .004, .006, .66), (.80, .22, .01, .60), (.30, .31, .33, .34)


def dentro(poly, q):
    """¿Está cada punto dentro del polígono?"""
    a, b = poly, np.roll(poly, -1, 0)
    q = np.atleast_2d(q)
    c = (a[:, 1] > q[:, None, 1]) != (b[:, 1] > q[:, None, 1])
    x = q[:, None, 0] < (b[:, 0] - a[:, 0]) * (q[:, None, 1] - a[:, 1]) / (b[:, 1] - a[:, 1] + 1e-30) + a[:, 0]
    return (c & x).sum(1) % 2 == 1


def cruces(poly, a, b):
    """Trozos de la recta a-b que caen dentro del polígono: [(t0, t1)…]."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    p, q = poly, np.roll(poly, -1, 0)
    d, e = b - a, q - p
    D = d[0] * e[:, 1] - d[1] * e[:, 0]
    ok = abs(D) > 1e-12
    r = p - a
    t = np.where(ok, (r[:, 0] * e[:, 1] - r[:, 1] * e[:, 0]) / np.where(ok, D, 1), 9)
    u = np.where(ok, (r[:, 0] * d[1] - r[:, 1] * d[0]) / np.where(ok, D, 1), 9)
    T = np.sort(np.concatenate([t[(u >= 0) & (u < 1) & (t > 0) & (t < 1)], [0, 1]]))
    out = []
    for i in range(len(T) - 1):
        if T[i + 1] - T[i] > 1e-6 and dentro(poly, a + d * (T[i] + T[i + 1]) / 2)[0]:
            if out and abs(out[-1][1] - T[i]) < 1e-9:
                out[-1] = (out[-1][0], T[i + 1])
            else:
                out.append((T[i], T[i + 1]))
    return out


def base(a, up=(0, 0, 1)):
    """Giro que lleva el eje y de un torneado a la dirección `a`."""
    a = unit(np.asarray(a, float))
    s = unit(np.cross(np.asarray(up, float), a)) if abs(a[2]) < .95 else np.array([0, 1., 0])
    return np.stack([s, a, np.cross(s, a)], 1)


def coloca(M, p, a):
    R = base(a)
    return Mesh(M.P @ R.T + p, M.N @ R.T, M.T, M.G)


def cuenco(prof, n=48, angle=35, wobble=None):
    """Pieza torneada abierta que mira hacia +y (aros, reflectores, cristales): da igual en qué sentido venga el perfil."""
    M = lathe(prof, n, angle=angle, wobble=wobble)
    f = np.cross(M.P[M.T[:, 1]] - M.P[M.T[:, 0]], M.P[M.T[:, 2]] - M.P[M.T[:, 0]])
    return M if f[:, 1].sum() > 0 else Mesh(M.P, -M.N, M.T[:, ::-1], M.G)


def bola(M, f):
    """Lo de fuera de un contorno f(P) < 0, con el corte limpio."""
    M = imprint(M, lambda P, N: f(P), lambda m: np.ones(len(m.T), bool), size=.0045, band=.001)
    return M.take(f(M.center()) > 0)


class Cara:
    def optica(s, R, a, part, d0, pared, lente, collar='negro', aro=None, estrias=False, rebaje=.10):
        """Caja de una óptica: lente a ras, junta y paredes hasta la máscara. `a`: hacia dónde mira. Devuelve la función que mete un punto hasta la máscara."""
        c = R.P.mean(0)
        fondo = lambda P, d=d0: P + (c - P) * rebaje * min(1, d / .05) - a * d
        lens, dentro_ = panel(inset(R, .0016), 0, .0022, .0035)
        if lente is not None:
            s.lr(part, lens, 'Lens', lente)
            if estrias:       # vidrio prensado: acanalado por dentro, como los faros de antes
                I = tupida(dentro_, .0042)
                s.fina(part, relieve(I, .0011 * abs(np.sin(I.P[:, 1] / .0105 * np.pi)) * smooth(.0, .012, abs(I.P[:, 1]))), 'Lens', col=(*lente[:3], lente[3] * .7))
        bd = lambda q, h: (lambda p, n, d: p + d * q - n * h)
        rows = [bd(-.0014, .0045), bd(-.0014, .010), bd(.0045, .010), bd(.0060, .013), lambda p, n, d: fondo(p + d * .006)]
        s.lrs(part, s.marco(R, rows, ['junta', collar, collar, pared]))
        for L in loops(R.T):       # goma redonda entre la óptica y la chapa
            L = np.array(L)
            q = R.P[L] - R.N[L] * .0022 - _inward(R, L) * .0012
            s.fina(part, sweep(resample(q, max(40, int(np.linalg.norm(np.diff(q, axis=0), axis=1).sum() / .007)), True), .0030, .0030, up=a, closed=True, round_=2), 'goma')
            if aro:
                ac_, w = aro
                q = R.P[L] - _inward(R, L) * (w * .18) + R.N[L] * .0015
                m = max(48, int(np.linalg.norm(np.diff(q, axis=0), axis=1).sum() / .009))
                q = resample(q, m, True)
                u = R.N[L][cKDTree(R.P[L]).query(q)[1]]
                with s.rasgo('faro_aro' if part.startswith('Head') else 'piloto_aro', 2):
                    s.lr(part, sweep(q, w, .012, up=u, closed=True, round_=3), ac_)
        return fondo

    def tras(s, R, p, a, r, off=.004, n=20):
        """Cuánto hay que retirar un círculo (centro p, eje a, radio r) para que quede detrás de la lente."""
        t = cKDTree(R.P)
        k = np.arange(n) / n * 2 * np.pi
        B = base(a)
        ring = (B[:, 0][None] * np.cos(k)[:, None] + B[:, 2][None] * np.sin(k)[:, None]) * r
        for h in np.arange(.004, .16, .003):
            q = p - np.asarray(a) * h + ring
            _, i = t.query(q)
            if (((q - R.P[i]) * R.N[i]).sum(1) < -off).all():
                return h
        return .16

    # ---------------------------------------------------------------- piezas de luz sueltas
    def parabola(s, part, q, a, r, mat='reflector', gajos=16, filas=5, put=None):
        """Reflector de facetas abombadas con su bombilla y su capuchón."""
        put = put or (lambda M, m: s.lr(part, M, m))
        cu = r * .82
        t = np.linspace(0, 1, filas * 5 + 1)
        n = gajos * 6
        ang = np.arange(n) / n * 2 * np.pi
        rad, hz = r * (1 - t * .80), -cu * (1 - (1 - t * .80) ** 2) / .96
        T_, A_ = np.meshgrid(t, ang, indexing='ij')
        alto = .035 * r * (1 - ((T_ * filas) % 1 * 2 - 1) ** 2) * (1 - ((A_ / (2 * np.pi) * gajos) % 1 * 2 - 1) ** 2) * (T_ > 0) * (T_ < 1)
        RR = np.repeat(rad[:, None], n, 1) + 0 * alto
        X = np.stack([RR * np.cos(A_), np.repeat(hz[:, None], n, 1) + alto, RR * np.sin(A_)], -1)
        M = grid(X, closed_v=True, angle=24)
        f_ = np.cross(M.P[M.T[:, 1]] - M.P[M.T[:, 0]], M.P[M.T[:, 2]] - M.P[M.T[:, 0]])
        if f_[:, 1].sum() < 0:
            M = Mesh(M.P, M.N, M.T[:, ::-1])
        if M.N[:, 1].mean() < 0:
            M = Mesh(M.P, -M.N, M.T)
        basta = lathe([(r, 0), (r * .8, -cu * .37), (r * .5, -cu * .76), (r * .2, -cu)], 26, angle=60)
        with s.ve('fino'):
            put(coloca(M, q, a), mat)
        with s.ve('basto'):
            put(coloca(basta if basta.N[:, 1].mean() > 0 else Mesh(basta.P, -basta.N, basta.T[:, ::-1]), q, a), mat)
        put(coloca(cuenco([(r * 1.075, -.006), (r * 1.075, .0005), (r * 1.04, .0022), (r, .0010), (r * .985, -.003)], 56, angle=40), q, a), 'cromo')
        # casquillo y bombilla halógena con la punta tapada
        put(coloca(cuenco([(r * .21, -cu * .98), (r * .20, -cu * .80), (r * .13, -cu * .74)], 24, angle=40), q, a), 'reflector')
        w = min(.0085, r * .20)
        L = [(w * np.sin(x), -cu * .30 - (1 - np.cos(x)) * w * .8 + w * .8) for x in np.linspace(0, np.pi / 2, 5)]
        put(coloca(cuenco([(.0002, L[0][1])] + L[1:] + [(w, -cu * .78)], 20, angle=60), q, a), 'Emissive_Head')
        put(coloca(cuenco([(.0002, -cu * .30 + w * .95), (w * .8, -cu * .30 + w * .7), (w * 1.12, -cu * .30), (w * 1.12, -cu * .44)], 20, angle=50), q, a), 'cepillado')

    def proyector(s, part, q, a, r, put=None, aro='cromo'):
        """Proyector: lente de cristal en su casquillo, con aro estriado y visera por dentro."""
        put = put or (lambda M, m: s.lr(part, M, m))
        n = 64
        put(coloca(cuenco([(r * 1.07, -.010), (r * 1.07, .000), (r * 1.03, .0028), (r * .97, .0028), (r * .94, .0008), (r * .90, -.0040)], n, angle=40), q, a), aro)
        dientes = lathe([(r * .90, -.0040), (r * .86, -.0055), (r * .80, -.0060), (r * .765, -.0045), (r * .75, -.0010)], 120, angle=20, wobble=lambda i, j: .0009 * ((j % 4) < 2) * (i > 0) * (i < 4))
        with s.ve('fino'):
            put(coloca(dientes, q, a), 'negro_brillo')
        with s.ve('basto'):
            put(coloca(cuenco([(r * .90, -.0040), (r * .80, -.0060), (r * .75, -.0010)], 24), q, a), 'negro_brillo')
        put(coloca(cuenco([(r * .75, -.0010), (r * .735, .0008), (r * .715, -.0004)], n, angle=50), q, a), 'cromo')
        t = np.linspace(0, np.pi / 2 * .985, 13)
        D = lathe([(r * .72 * np.cos(x), r * .40 * np.sin(x) - .0012) for x in t], n, angle=85)
        put(coloca(D if D.N[:, 1].mean() > 0 else Mesh(D.P, -D.N, D.T[:, ::-1]), q, a), 'Emissive_Head')

    # ---------------------------------------------------------------- faros
    def faros(s):
        c, f = s.c['faro'], s.f_lamp
        part = 'Headlight_%'
        T = trozos(s.region('faro'))
        claro = c.get('claro', True)
        pared = ('faro_espejo' if s.year < 2010 else 'reflector') if claro else 'lampara_media'
        proy = s.year >= 2012 or (s.year >= 1999 and f.get('clear', 1) < .6)
        s.tiene['faro'] = 0
        fl_, U_ = contorno(c['pts'], 0), [s.fv(t.P) for t in T]
        kd_, de_ = cKDTree(np.concatenate(U_)), np.concatenate([np.full(len(u), i) for i, u in enumerate(U_)])
        for it_, R in enumerate(T):
            uv = U_[it_]
            P = Patch(R, s.fv)
            nm = unit(R.N.mean(0))
            a = unit(FW * .84 + nm * .16)
            mio = lambda q: (fl_(np.atleast_2d(q)) < .004) & (de_[kd_.query(np.atleast_2d(q))[1]] == it_)       # dentro del contorno y en esta óptica
            E = [e for e in c['el'] if mio(e[:2])]
            red = c.get('redondos') and len(R.P) and True
            if red:           # el redondo mira casi como su chapa: así la parábola queda a ras y no al fondo de un tubo
                a = unit(FW * .42 + nm * .58)
            with s.rasgo('faro', 2):
                bordes = cKDTree(np.concatenate([resample(R.P[L], 160, True) for L in loops(R.T)]))
                d0 = .012 if red else .024
                fondo = s.optica(R, a, part, d0, pared, CLARO, collar=('parabola' if s.year < 2012 else 'reflector') if red else 'negro', aro=c.get('aro'), estrias=s.year < 1994)
            # focos: dónde caben detrás de la lente
            Q = []
            for u, v, r in E:
                p, n = P(np.array([[u, v]]))
                if red:
                    r = c['redondos'][int(np.argmin([np.hypot(u - k[0], v - k[1]) for k in c['redondos']]))][2] * .86
                else:
                    r = min(r * 1.05, bordes.query(p[0])[0] * .92)
                Q.append((p[0] - a * s.tras(R, p[0], a, r * 1.08), r))
            with s.rasgo('faro_foco', 2 * len(Q)):
                for q, r in Q:
                    s.proyector(part, q, a, r) if proy and not red else s.parabola(part, q, a, r, mat='parabola' if s.year < 2012 else 'reflector')
            # intermitente: en el sitio más despejado, tirando hacia fuera
            if not red:
                lo, hi = uv.min(0), uv.max(0)
                g = np.stack(np.meshgrid(np.linspace(lo[0], hi[0], 46), np.linspace(lo[1], hi[1], 24)), -1).reshape(-1, 2)
                g = g[cKDTree(uv).query(g)[0] < .010]
                pp = P(g)[0]
                libre = bordes.query(pp)[0] - .004
                for q, r in Q:
                    w = pp - q
                    libre = np.minimum(libre, np.linalg.norm(w - (w @ a)[:, None] * a, axis=1) - r * 1.12)
                k = int((np.minimum(libre, .021) + .010 * (g[:, 0] - lo[0]) / (hi[0] - lo[0])).argmax())
                rt = float(np.clip(libre[k], .008, .021))
                qt = pp[k] - a * s.tras(R, pp[k], a, rt * 1.05)
                with s.rasgo('intermitente', 2):
                    s.lr(part, coloca(cuenco([(rt * 1.06, -.006), (rt * 1.05, 0), (rt, 0), (rt * .86, -.007), (rt * .5, -.012)], 40, angle=50), qt, a), 'reflector')
                    s.lr(part, coloca(cuenco([(rt * .86, -.007), (rt * .66, .000), (rt * .34, .0045), (.0004, .0055)], 32, angle=70), qt, a), 'Emissive_Turn')
                Q.append((qt, rt))
            # máscara: sigue la lente por detrás, se acerca a cada foco y lleva escalones finos
            for ve_, paso in (('fino', .0036 if len(Q) else .006), ('basto', .016)):
                M = tupida(inset(R, .0060), paso)
                rho = lambda P_, q: np.linalg.norm((P_ - q) - ((P_ - q) @ a)[:, None] * a, axis=1)
                for q, r in Q:
                    M = bola(M, lambda P_, q=q, r=r: rho(P_, q) - r * 1.055)
                de = bordes.query(M.P)[0]
                d = d0 + .020 * smooth(.006, .045, de) * (0 if red else 1)
                cerca = np.zeros(len(M.P))
                for q, r in Q:
                    w = smooth(r * 1.55 + .006, r * 1.06, rho(M.P, q))
                    d = lerp(d, np.maximum(.006, (M.P - q) @ a + .0008), w)
                    cerca = np.maximum(cerca, w)
                if ve_ == 'fino' and s.year >= 2010:
                    esc = abs(((M.P[:, 2] - .25 * M.P[:, 1]) / .0085) % 1 * 2 - 1)
                    d = d + .0013 * esc * (1 - cerca) * smooth(.008, .016, de)
                X = np.stack([fondo(M.P[i:i + 1], d[i])[0] for i in range(0)], 0) if 0 else M.P + (R.P.mean(0) - M.P) * (.10 * np.minimum(1, d / .05))[:, None] * (0 if len(Q) else 1) - a * d[:, None]
                with s.ve(ve_):
                    s.lr(part, Mesh(X, M.N, M.T).renormal(32), pared if not red else 'parabola' if s.year < 2012 else 'reflector')
            # luz diurna: tubo de led siguiendo el dibujo de la marca, con su canal detrás
            L = [np.array(w) for w in c.get('drl', []) if mio(np.array([np.mean(w, 0)]))[0] or mio(np.array(w)[:1])[0]]
            trozos_ = []
            for w in L:            # el tubo se corta al llegar a cada foco
                w = resample(w, 72)
                tapa = np.zeros(72, bool)
                for u, v, r in E:
                    tapa |= np.hypot(w[:, 0] - u, w[:, 1] - v) < min(r * 1.05, .032) * 1.22
                for t in np.split(np.arange(72), np.nonzero(np.diff(tapa.astype(int)))[0] + 1):
                    if not tapa[t[0]] and len(t) > 5:
                        trozos_.append(w[t])
            with s.rasgo('faro_drl', 2 if L or c.get('anillo') and red else 0):
                for w in trozos_:
                    w = resample(w, 72)
                    for _ in range(7):
                        w[1:-1] = (w[:-2] + 2 * w[1:-1] + w[2:]) / 4
                    w = np.clip(w, lo + .010, hi - .010)
                    ww = c.get('drlw', float(np.clip((hi[1] - lo[1]) * .13, .0065, .0105)))
                    p, n = P(w, -.0135)
                    s.lr(part, sweep(p, ww, .008, up=n, round_=3), 'Emissive_Head')
                    p, n = P(w, -.0185)
                    s.lr(part, sweep(p, ww * 1.75, .009, up=n, round_=3), 'negro_brillo')
                if c.get('anillo') and red:
                    for q, r in Q[:1]:
                        e = np.arange(80) / 80 * 2 * np.pi
                        B = base(a)
                        s.lr(part, sweep(q + a * .004 + (B[:, 0] * np.cos(e)[:, None] + B[:, 2] * np.sin(e)[:, None]) * r * 1.09, .011, .007, up=a, closed=True, round_=3), 'Emissive_Head')
            # en los faros redondos el intermitente va suelto, debajo
            if red and R is T[-1] and (R.P[:, 1].mean() >= max(t.P[:, 1].mean() for t in T) - 1e-6):
                s.inter_suelto(R)
        if c.get('redondos') and s.tiene.get('intermitente', 0) == 0:
            s.inter_suelto(max(T, key=lambda t: t.P[:, 1].mean()))

    def inter_suelto(s, R):
        """Intermitente de tulipa naranja en el paragolpes, debajo del faro redondo."""
        F = s.region('paraF', 'aletaF')
        y, z = R.P[:, 1].mean() + .012, R.P[:, 2].min() - .050
        k = cKDTree(F.P[:, 1:]).query([y, z])[1]
        L = Patch(F, lambda P: P[:, [1, 2]])
        q = soften([(y - .042, z - .014), (y + .042, z - .014), (y + .042, z + .014), (y - .042, z + .014)], .010, .005)
        filas = [L(lerp(q, q.mean(0), t), d)[0] for t, d in ((-.10, -.001), (-.08, .006), (.05, .008), (.10, .005))]
        tapa = [L(lerp(q, q.mean(0), t), d)[0] for t, d in ((.10, .005), (.18, .011), (.45, .0135), (.93, .0145))]
        with s.rasgo('intermitente', 2):
            for f, m in ((filas, 'cromo' if s.year < 1990 else 'negro'), (tapa, 'Emissive_Turn')):
                g = tira(f, ['x'] * 3, 50)[0][0]
                if (g.N[:, 0]).mean() < 0:
                    g = Mesh(g.P, -g.N, g.T[:, ::-1])
                s.lr('Bumper_Front' if 0 else 'Headlight_%', g, m)
            s.lr('Headlight_%', disc(tapa[-1], FW), 'Emissive_Turn')

    # ---------------------------------------------------------------- pilotos
    def pilotos(s):
        """Pilotos. Cuando la junta de la tapa los cruza (`parte`), el trozo de dentro va en la tapa y se abre con ella; una barra de lado a lado se hace entera."""
        c = s.c['piloto']
        todo = lambda m: np.ones(len(m.T), bool)
        tono = {'red': ROJO, 'white': (.70, .74, .78, .16), 'amber': AMBAR, 'orange': AMBAR}
        rv = lambda P: s.rv(np.stack([P[:, 0], abs(P[:, 1]), P[:, 2]], 1))
        TR, PZ = [], []
        for reg, pz in (('piloto', 'Taillight_%'), ('pilotoT', 'Trunk_Lid')):
            for R in trozos(s.region(reg)) if (s.lab == reg).any() else []:
                if np.ptp(R.P, axis=0).max() > .03:
                    TR.append(R), PZ.append(pz)
        cen_ = np.array([rv(R.P).mean(0) for R in TR])
        suelto = len(c['pts']) > 1
        for ir_, (R, part) in enumerate(zip(TR, PZ)):
            s._entera = R.P[:, 1].min() < 1e-4
            if s._entera:
                R = R.both()
            uv = rv(R.P)
            P = Patch(s.region('piloto', 'pilotoT'), s.rv)
            cerca = cKDTree(np.concatenate([uv, rv(tupida(R, .008).P)]))
            nm = unit(R.N.mean(0))
            a = unit(np.array([-.8, 0, 0]) + nm * .4)
            Z = [(np.asarray(z), k) for z, k in c['zonas'] if not suelto or np.argmin(np.linalg.norm(cen_ - np.asarray(z).mean(0), axis=1)) == ir_]
            with s.rasgo('piloto', 2 if part[0] == 'T' and part[1] == 'a' else 0):
                s.optica(R, a, part, .020, 'lampara_clara', None, aro=c.get('aro'), rebaje=.04)
            fs = [sdf(z) for z, _ in Z]
            vistas = set() if part[1] == 'a' or not c.get('parte') else set(range(1, len(Z) + 1))
            # la lente se parte por el dibujo de las zonas y cada una lleva su color
            M = inset(R, .0016)
            for g in fs:
                M = imprint(M, lambda P_, N_, g=g: g(rv(P_)), todo, size=.010, band=.002)
            C = M.center()
            G = np.zeros(len(M.T), int)
            for i, g in enumerate(fs):
                G[g(rv(C)) < 0] = i + 1
            M.G = G
            cuerpo = panel(M, 0, .0022, .0035, back=False)[0]
            nb = len(M.T)
            for i in range(len(Z) + 1):
                sel = np.arange(len(cuerpo.T)) < nb
                sel = (sel & (cuerpo.G == i)) | (~sel & (i == 0))
                if sel.any():
                    with s.rasgo('piloto_lente', 0):
                        s.lr(part, cuerpo.take(sel), 'Lens', tono['red' if i == 0 else Z[i - 1][1]])
            # fondo: por zonas, con prismas de verdad; rojo donde alumbra rojo, espejo donde va la marcha atrás
            for ve_, paso in (('fino', .0036), ('basto', .018)):
                D = tupida(inset(R, .0060), paso)
                for g in fs:
                    D = imprint(D, lambda P_, N_, g=g: g(rv(P_)), todo, size=paso, band=.001)
                q = rv(D.P)
                C = rv(D.center())
                G = np.zeros(len(D.T), int)
                for i, g in enumerate(fs):
                    G[g(C) < 0] = i + 1
                hz = np.full(len(D.P), .0195) - (0 if ve_ != 'fino' else .0015 * celdillas(q[:, 0], q[:, 1], .0105) if s.year < 2008 else .0018 * abs((q[:, 1] / .0095) % 1 * 2 - 1))
                for i, g in enumerate(fs):
                    v = -g(q)
                    cen = Z[i][0].mean(0)
                    if ve_ == 'fino':
                        rel = .0016 * celdillas(q[:, 0], q[:, 1], .0105) if s.year < 2008 else .0022 * abs(((q[:, 1] - cen[1]) / .011) % 1 * 2 - 1)
                    else:
                        rel = 0
                    hz = np.where(v > 0, .0195 + .007 * smooth(0, .018, v) - rel, hz)
                X = Mesh(D.P + (R.P.mean(0) - D.P) * .04 - a * hz[:, None], D.N, D.T, G).renormal(30)
                with s.ve(ve_):
                    for i in range(len(Z) + 1):
                        m = X.take(X.G == i)
                        if len(m.T):
                            k = 'red' if i == 0 else Z[i - 1][1]
                            if i and ve_ == 'fino':
                                s._zv = getattr(s, '_zv', set()) | {(ir_ if suelto else -1, i)}
                                s.tiene['piloto_zona'] = 2 * len(s._zv)
                            s.lr(part, m, 'lampara_roja' if i == 0 else 'Emissive_Tail' if k == 'red' else 'Emissive_Turn' if k in ('amber', 'orange') else 'reflector')
            # bombillas detrás de lo claro: marcha atrás e intermitente
            hay = any(k in ('amber', 'orange') for _, k in Z)
            for z, k in Z:
                if k != 'white':
                    continue
                lo, hi = z.min(0), z.max(0)
                w, e = hi - lo, int(np.argmax(hi - lo))
                r = float(np.clip(min(w) * .30, .007, .016))
                pos = [lo + w / 2] if hay or w[e] < r * 4.4 else [lo + w * np.where(np.arange(2) == e, t, .5) for t in (.30, .72)]
                for j, u in enumerate(pos):
                    if cerca.query(u)[0] > .012:       # cae en el otro trozo
                        continue
                    p, n = P(np.array([u]))
                    b = p[0] - a * .024
                    lr = s.lr if not s._entera else (lambda pp, mm, *q_, **k_: (s.add(pp.replace('%', 'L'), mm, *q_, **k_), s.add(pp.replace('%', 'L'), mm.mirror(), *q_, **k_)))
                    lr(part, coloca(cuenco([(r * 1.35, .0005), (r * 1.25, .0020), (r * 1.05, .0010), (r * 1.0, -.004)], 32, angle=40), b, a), 'cromo')
                    m = coloca(cuenco([(r * 1.0, -.002), (r * .86, r * .42), (r * .5, r * .74), (.0003, r * .84)], 28, angle=80), b, a)
                    tr = len(pos) == 2 and j == 1 or len(pos) == 1 and not hay
                    lr(part, m, 'Emissive_Turn' if tr else 'lampara_clara', uv=np.zeros((len(m.P), 2)) if tr else None)
            L = [np.array(w) for w in c.get('led', [])] if s.year >= 2008 else []
            s._led = getattr(s, '_led', set())
            with s.rasgo('piloto_led', 0):
                for iw, w in enumerate(L):
                    w = resample(w, 60)
                    for _ in range(4):
                        w[1:-1] = (w[:-2] + 2 * w[1:-1] + w[2:]) / 4
                    w = w[cerca.query(w)[0] < .007]
                    if len(w) < 6:
                        continue
                    s._led.add(iw)
                    s.tiene['piloto_led'] = 2 * len(s._led)
                    p, n = P(w, -.0090)
                    if s._entera:
                        o_ = np.argsort(p[:, 1])
                        if p[o_[0], 1] < .03:           # de lado a lado, en una sola tira
                            p, n = p[o_], n[o_]
                            e_ = np.array([1, -1, 1])
                            p, n = np.concatenate([(p * e_)[::-1], p[1:]]), np.concatenate([(n * e_)[::-1], n[1:]])
                            s.add(part.replace('%', 'L'), sweep(p, .0085, .006, up=n, round_=3), 'Emissive_Tail')
                            continue
                        s.add(part.replace('%', 'L'), sweep(p * [1, -1, 1], .0085, .006, up=n * [1, -1, 1], round_=3), 'Emissive_Tail')
                    s.lr(part, sweep(p, .0085, .006, up=n, round_=3), 'Emissive_Tail')
            s._entera = False

    # ---------------------------------------------------------------- parrillas y tomas
    def en_faro(s, q):
        """Distancia, en las coordenadas de la toma que se está haciendo, al borde del faro más cercano; negativa dentro. Hay coches con los faros metidos en la parrilla."""
        k = s._plano.__name__
        F = s._borde_faros.get(k)
        if F is None:
            F = s._borde_faros[k] = [sdf(s._plano(R.P[L])) for R in trozos(s.region('faro')) for L in loops(R.T) if len(L) > 8] if (s.lab == 'faro').any() else []
        q = np.atleast_2d(q) * 1.
        q[:, 0] = abs(q[:, 0])
        return np.min([f(q) for f in F], 0) if F else np.full(len(q), 9.)

    def sin_faro(s, a, b, m=.004):
        """Tramos de la recta a-b que no pasan por delante ni por dentro de un faro."""
        n = max(8, int(np.linalg.norm(b - a) / .002))
        q = a + (b - a) * np.linspace(0, 1, n)[:, None]
        v = s.en_faro(q) > m
        if v.all():
            return [(a, b)]
        i = np.flatnonzero(np.diff(np.concatenate([[0], v.astype(int), [0]])))
        return [(q[j], q[k - 1]) for j, k in zip(i[::2], i[1::2]) if k - j > 2]

    def malla_hueco(s, poly, P, hondo, tipo, o, fino=True):
        """Lo que llena una toma: lamas, rombos, panal, malla de alambre, postes…, siguiendo la curva del frontal."""
        lo, hi = poly.min(0), poly.max(0)
        w, hh = hi - lo
        L = []
        paso = .016 if fino else .05

        def barra(a, b, gr, al, forma, caida=0.):
            n = max(4, int(np.linalg.norm(np.subtract(b, a)) / paso) + 2)
            q = np.linspace(a, b, n)
            q[:, 1] -= caida * (1 - (2 * np.linspace(0, 1, n) - 1) ** 2)
            p, N = P(q, -hondo)
            L.append(sweep(p, gr, al, up=N, round_=forma if fino else False))

        def recta(a, b, gr, al, forma=3, caida=0.):
            a, b = np.array(a, float), np.array(b, float)
            for t0, t1 in cruces(poly, a, b):
                for u0, u1 in s.sin_faro(a + (b - a) * t0, a + (b - a) * t1):
                    barra(u0, u1, gr, al, forma, caida)
        n = o.get('n', 0)
        if tipo == 'lamas':
            n = n or max(2, int(hh / .045))
            for i in range(n):
                v = lerp(lo[1], hi[1], (i + 1) / (n + 1))
                recta((lo[0] - .01, v), (hi[0] + .01, v), o.get('al', .011), .024)
            for y in o.get('postes', []):
                for sg in (1, -1):
                    recta((sg * y, lo[1] - .01), (sg * y, hi[1] + .01), .008, .014)
        elif tipo == 'onda':
            v = lerp(lo[1], hi[1], .5)
            recta((lo[0] - .01, v), (hi[0] + .01, v), o.get('al', .009), .020, 3, .012)
        elif tipo == 'postes':
            for i in range(n):
                x = lerp(lo[0], hi[0], (i + 1) / (n + 1))
                recta((x * (.8 if o.get('abanico') else 1), lo[1] - .01), (x, hi[1] + .01), o.get('al', .006), .018)
        elif tipo == 'rombos':
            d = max(o.get('paso', .034), .020)
            for i in np.arange(-(w + hh) / d - 2, (w + hh) / d + 2):
                x = lo[0] + w / 2 + i * d
                for sg in (1, -1):
                    recta((x - sg * hh * .55, lo[1] - .005), (x + sg * hh * .55, hi[1] + .005), o.get('al', .0052), .010 if sg > 0 else .008, 2)
        elif tipo == 'panal':
            d = o.get('paso', .030)
            r = d / np.sqrt(3)
            for i in range(int(w / (1.5 * r)) + 2):
                for j in range(int(hh / d) + 2):
                    cx = (lo[0] + hi[0]) / 2 + (i - int(w / (1.5 * r)) // 2 - 1) * 1.5 * r
                    cy = lo[1] + (j + (.5 if i % 2 else 0)) * d
                    for q in range(3):
                        a0, a1 = np.radians(60 * q), np.radians(60 * q + 60)
                        recta((cx + r * np.cos(a0), cy + r * np.sin(a0)), (cx + r * np.cos(a1), cy + r * np.sin(a1)), .0050, .010, 2)
        elif tipo == 'fina':       # malla de alambre
            d = o.get('paso', .0105) if fino else .030
            g = .0022 if fino else .0045
            for v in np.arange(lo[1] + d / 2, hi[1], d):
                recta((lo[0] - .01, v), (hi[0] + .01, v), g, g, 2)
            for x in np.arange(-int(w / 2 / (d * 1.4)), int(w / 2 / (d * 1.4)) + 1) * d * 1.4 + (lo[0] + hi[0]) / 2:
                recta((x, lo[1] - .01), (x, hi[1] + .01), g, g, 2)
        elif tipo == 'puntos':     # hileras de botones
            d = o.get('paso', .030)
            f = sdf(poly)
            for j in range(int(hh / (d * .92)) + 1):
                for i in range(-int(w / d) - 1, int(w / d) + 2):
                    q = np.array([[(i + (j % 2) * .5) * d, lo[1] + d * .5 + j * d * .92]])
                    r = d * .40 * lerp(1.0, .5, (q[0, 1] - lo[1]) / hh)
                    if f(q)[0] < -r * .8:
                        p, N = P(q, -hondo)
                        L.append(coloca(cuenco([(r, 0), (r * .92, r * .30), (r * .55, r * .52), (.0003, r * .60)] if fino else [(r, 0), (.0003, r * .5)], 14 if fino else 6, angle=70), p[0], N[0]))
        return join(L)

    RELLENO = {'lamas': 'lamas', 'hex': 'fina', 'radiador': 'fina', 'malla': 'rombos', 'panal': 'panal', 'postes': 'postes', 'onda': 'onda', 'puntos': 'puntos'}

    def tomas(s):
        h, c = s.s, s.c
        s.pos_parrilla, s._borde_faros = None, {}
        for i, o in enumerate(c['tomas']):
            reg = f'toma{i}'
            if not (s.lab == reg).any():
                continue
            cen = o.get('centro', 1)
            R = s.region(reg)
            if cen:
                R = R.both()
            f = s.yv if o.get('capo') else s.yz
            P, s._plano = Patch(R, f), f
            poly = o['poly']
            ra = o.get('rasgo', 'boca' if i else 'parrilla')
            part = o.get('pieza', 'Grille_Insert' if i == 0 else 'Bumper_Front')
            put = (lambda m, a, col=None, part=part: s.add(part, m, a, col)) if cen else (lambda m, a, col=None, part=part: s.lr(part, m, a, col))
            D = o.get('hondo', .055)
            tipo = o['tipo']
            with s.rasgo(ra, 1 if cen else 2):
                if tipo.startswith('niebla'):
                    s.niebla(R, P, poly, o, put)
                    continue
                for m, a in s.marco(R, [(-JUNTA, .004), (-JUNTA, .012), (.003, .014), (.012, D)], ['junta', 'negro', 'negro']):
                    put(m, a)
                ip = offset_poly(poly, -.004)
                pat = s.RELLENO.get(tipo)
                hm = o.get('hmalla', .020)
                if o.get('placa') or tipo == 'ranuras':      # placa con ranuras a lo ancho
                    K = inset(R, .004)
                    K = Mesh(K.P - K.N * .010, K.N, K.T)
                    lo, hi = poly.min(0), poly.max(0)
                    zm = (hi[0]) * .46
                    for j in range(o.get('n', 3)):
                        y = lerp(lo[1], hi[1], .15 + .70 * j / max(1, o.get('n', 3) - 1))
                        b = o.get('ancho', .03) / 2
                        g = sdf(soften([(-zm, y - b), (zm, y - b), (zm, y + b), (-zm, y + b)], .010, .006))
                        K = bola(K, lambda P_, g=g: g(f(P_)))
                    put(panel(K, 0, .002, .008)[0], 'negro_brillo')
                elif pat:
                    for ve_, fi in (('fino', True), ('basto', False)):
                        with s.ve(ve_):
                            put(s.malla_hueco(ip, P, hm, pat, o, fi), o.get('acabado', 'negro'))
                # fondo: negro, con el radiador detrás cuando se ve
                back = Mesh(R.P * [1, .97, 1] - [D, 0, 0], R.N, R.T)
                put(aligera(back, .3), 'junta')
                if tipo in ('radiador', 'malla', 'hex') and cen:
                    lo, hi = R.P[:, 1:].min(0), R.P[:, 1:].max(0)
                    w2 = (hi[0] - lo[0]) * .48 * (.80 if tipo == 'radiador' else 1)
                    xr = R.P[:, 0].max() - D - .022
                    z0, z1 = lo[1] + (hi[1] - lo[1]) * .04, hi[1] - (hi[1] - lo[1]) * .04
                    tubos = []
                    for z in np.arange(z0 + .006, z1, .0115):       # cada tubo llega hasta donde lo tapa la chapa
                        y = np.linspace(0, w2, 40)
                        dentro = np.any([(y >= abs(w2) * (2 * t0 - 1) - 1e-6) & (y <= w2 * (2 * t1 - 1) + 1e-6) for t0, t1 in cruces(ip, (-w2, z), (w2, z))] or [y < 0], 0) & (P(np.stack([y, np.full(40, z)], 1))[0][:, 0] > xr + .020) & np.logical_and.accumulate(s.en_faro(np.stack([y, np.full(40, z)], 1)) > .002)
                        if dentro[:6].any():
                            tubos.append((z, y[dentro].max()))
                    if tubos:
                        m = grid(np.array([[[xr, y, z] for y in (-w, 0, w)] for z, w in tubos]))
                        put(m if m.N[:, 0].mean() > 0 else Mesh(m.P, -m.N, m.T[:, ::-1]), 'condensador')
                        with s.ve('fino'):      # tubos del condensador
                            put(join([sweep(np.array([[xr + .004, -w, z], [xr + .004, 0, z], [xr + .004, w, z]]), .0030, .010, up=FW, round_=3) for z, w in tubos]), 'motor_negro')
                if s.pos_parrilla is None:
                    s.pos_parrilla = R.P.mean(0)
            if o.get('marco'):   # cerco cromado o negro
                a, w, al = o['marco']
                with s.rasgo(ra + '_marco'):
                    for L in loops(R.T):
                        L = np.array(L)
                        if len(L) < 12:
                            continue
                        q = R.P[L] + _inward(R, L) * (w * .30) + R.N[L] * .0015
                        q = resample(q, max(80, int(np.linalg.norm(np.diff(q, axis=0), axis=1).sum() / .010)), True)
                        _, k = cKDTree(R.P[L]).query(q)
                        n, v = R.N[L[k]], s.en_faro(f(q)) > w * .30 + .004       # alrededor del faro no: ya lleva su propio aro
                        if v.all():
                            put(sweep(q, w, al, up=n, closed=True, round_=3), a)
                            continue
                        g = -np.argmin(v)
                        q, n, v = np.roll(q, g, 0), np.roll(n, g, 0), np.roll(v, g)
                        e = np.flatnonzero(np.diff(np.concatenate([[0], v.astype(int), [0]])))
                        for j, m in zip(e[::2], e[1::2]):
                            if m - j > 6:
                                put(sweep(q[j:m], w, al, up=n[j:m], round_=3), a)
            with s.rasgo(ra + '_barra', len(o.get('barras', []))):
                for b in o.get('barras', []):   # barras grandes: (altura relativa, grueso, acabado)
                    v = lerp(ip[:, 1].min(), ip[:, 1].max(), b[0])
                    a0, a1 = ip[:, 0].min() - .01, ip[:, 0].max() + .01
                    for t0, t1 in [(u[0], w[0]) for r0, r1 in cruces(ip, (a0, v), (a1, v)) for u, w in s.sin_faro(np.array([a0 + (a1 - a0) * r0, v]), np.array([a0 + (a1 - a0) * r1, v]))]:
                        q = np.linspace(t0, t1, 60)
                        p, n = P(np.stack([q, np.full(60, v)], 1), -.006)
                        put(sweep(p, b[1], .018, up=n, round_=3), b[2])
            if o.get('partida'):
                with s.rasgo(ra + '_partida'):
                    p, n = P(np.stack([np.full(16, .0005), np.linspace(ip[:, 1].min(), ip[:, 1].max(), 16)], 1), -.004)
                    put(sweep(p, o['partida'], .018, up=n, round_=3), 'negro_brillo')

    def traseras(s):
        """Huecos del paragolpes trasero: salidas de aire, antinieblas y catadióptricos."""
        for i, o in enumerate(s.c.get('traseras', [])):
            reg = f'atras{i}'
            if not (s.lab == reg).any():
                continue
            cen = o.get('centro', 0)
            R = s.region(reg)
            R = R.both() if cen else R
            P, D, tipo = Patch(R, s.yz), o.get('hondo', .030), o['tipo']
            s._borde_faros = {'yz': []}
            s._plano = s.yz
            put = (lambda m, a, col=None: s.add('Bumper_Rear', m, a, col)) if cen else (lambda m, a, col=None: s.lr('Bumper_Rear', m, a, col))
            luz_ = tipo in ('niebla', 'reflex')
            D = .012 if luz_ else D
            for m, a in s.marco(R, [(-JUNTA, .004), (-JUNTA, .012), (.003, .014), (.010, D)], ['junta', 'negro', 'negro']):
                put(m, a)
            I = inset(R, .0022 if luz_ else .008)
            if luz_:
                B = Mesh(I.P - I.N * .005, I.N, I.T, I.G) if tipo == 'niebla' else I
                put(panel(B, 0, .0018, .004)[0], 'rojo_reflex' if tipo == 'reflex' else 'negro_brillo')
                if tipo == 'niebla':
                    put(panel(inset(R, .006), 0, .0012, .004)[0], 'rojo_reflex')
                continue
            put(Mesh(I.P - I.N * D, I.N, I.T), 'junta')
            pat = {'lamas': 'lamas', 'malla': 'rombos', 'fina': 'fina', 'panal': 'panal'}.get(tipo)
            if pat:
                for ve_, fi in (('fino', True), ('basto', False)):
                    with s.ve(ve_):
                        put(s.malla_hueco(offset_poly(o['poly'], -.004), P, o.get('hmalla', .012), pat, o, fi), o.get('acabado', 'negro'))

    def niebla(s, R, P, poly, o, put):
        """Antiniebla: hueco, aro, reflector y cristal prensado."""
        cen = poly.mean(0)
        r = o.get('r_foco', min(np.ptp(poly[:, 0]), np.ptp(poly[:, 1])) * .36)
        L = []
        for k in (o.get('focos') or [cen]):
            p, n = P(np.array([k]))
            a = unit(FW * .8 + n[0] * .2)
            t = s.tras(R, p[0], a, r * 1.10, .001)
            L.append((p[0] - a * t, a, t))
        D = max(.045, max(t for _, _, t in L) + r * .5)
        for m, a in s.marco(R, [(-JUNTA, .004), (-JUNTA, .012), (.002, .014), (.010, D)], ['junta', 'negro', 'negro']):
            put(m, a)
        I = inset(R, .010)
        put(Mesh(I.P - I.N * D, I.N, I.T), 'negro')
        led = o.get('led', s.year >= 2014)
        for q, a, _ in L:
            put(coloca(cuenco([(r * 1.02, -.030), (r * 1.12, -.002), (r * 1.10, .0030), (r * 1.04, .0045), (r * .985, .0030), (r * .97, -.002)], 72, angle=45), q, a), o.get('aro', 'cromo' if not led else 'negro_brillo'))
            if led:
                # cuatro celdas de led que llenan el aro, con su cruz oscura y un cristal liso delante: de lejos se lee un faro, no cuatro puntos
                put(coloca(cuenco([(r, -.004), (r * .7, -.012), (.0004, -.014)], 48, angle=60), q, a), 'lampara_negra')
                B = base(a)
                for j in range(4):
                    g = np.linspace(0, np.pi / 2, 13) + j * np.pi / 2
                    b0, m = r * .055, np.array([np.cos(j * np.pi / 2 + np.pi / 4), np.sin(j * np.pi / 2 + np.pi / 4)])
                    con = np.concatenate([[[0, 0]], np.stack([np.cos(g), np.sin(g)], 1) * r * .86]) + m * b0 * 1.41
                    con = soften(con, r * .10, r * .07)
                    ce = m * r * .50
                    F = [np.outer(q0[:, 0], B[:, 0]) + np.outer(q0[:, 1], B[:, 2]) + q + a * h_ for q0, h_ in ((con, -.0025), (lerp(con, ce, .10), -.004), (lerp(con, ce, .45), -.0095), (lerp(con, ce, .72), -.0120))]
                    M = grid(np.array(F), closed_v=True, angle=50)
                    if (M.N @ a).mean() < 0:
                        M = Mesh(M.P, -M.N, M.T[:, ::-1])
                    put(M, 'faro_espejo')
                    put(coloca(cuenco([(r * .165, -.0125), (r * .15, -.0085), (r * .09, -.0065), (.0004, -.0060)], 20, angle=70), q + B[:, 0] * ce[0] + B[:, 2] * ce[1], a), 'blanco_reflex')
                with s.ve('fino'):
                    put(coloca(cuenco([(r * .985 * x, .0050 * (1 - x ** 2) - .0010) for x in np.linspace(1, 0.004, 9)], 72, angle=80), q, a), 'Lens')
            else:
                # cuenco cromado con su bombilla y cristal abombado delante; de lejos, un disco claro
                with s.ve('fino'):
                    tt = np.linspace(.96, .16, 12)
                    cu = r * .62
                    put(coloca(cuenco([(r * x, -.002 - cu * (1 - (x / .96) ** 2)) for x in tt], 64, angle=70), q, a), 'faro_espejo')
                    put(coloca(cuenco([(r * .20, -cu * .96), (r * .19, -cu * .62), (r * .12, -cu * .56)], 24, angle=40), q, a), 'cepillado')
                    put(coloca(cuenco([(r * .115, -cu * .60), (r * .12, -cu * .30), (r * .085, -cu * .16), (.0003, -cu * .10)], 20, angle=70), q, a), 'lampara_clara')
                    put(coloca(cuenco([(r * .30, -cu * .14), (r * .27, -cu * .05), (r * .14, -cu * .00), (.0003, cu * .015)], 24, angle=60), q, a), 'cromo')
                    n = 72
                    M = cuenco([(r * .985 * x, .0060 * (1 - x ** 2) - .0010) for x in np.linspace(1, 0.004, 9)], n, angle=80)
                    put(coloca(M, q, a), 'Lens')
                B = cuenco([(r * .975, -.001), (r * .5, .0030), (.0003, .0040)], 24, angle=70)
                with s.ve('basto'):
                    put(coloca(B, q, a), 'lampara_clara')

    # ---------------------------------------------------------------- focos auxiliares
    def focos(s, part, L, r, acab='negro'):
        """Faros auxiliares redondos: [(y, z)…] sobre el frontal."""
        for y, z in L:
            M = s.M.take(np.isin(s.lab, ['toma0', 'paraF', 'capo', 'faro']))
            i = cKDTree(M.P[:, 1:]).query([abs(y), z])[1]
            en_capo = s.verts('capo').query([M.P[i, 0], abs(y), M.P[i, 2]])[0] < .03
            p = np.array([M.P[i, 0] + (.068 if en_capo else .012), y, z])      # delante del capó va sobre su soporte, sin meterse en él: si no, no se podría abrir
            a = FW
            put = lambda pr, ac, n=40, an=40: s.add(part, coloca(cuenco(pr, n, angle=an), p, a), ac)
            s.add(part, coloca(cuenco([(r * 1.03, .004), (r * 1.03, .018), (r * .97, .020), (r * .955, .012)], 40, angle=40), p, a), acab)
            K = cuenco([(r * .0004, -.062), (r * .30, -.060), (r * .62, -.055), (r * .94, -.022), (r * 1.03, .004)], 40, angle=40)
            s.add(part, coloca(Mesh(K.P, -K.N, K.T[:, ::-1], K.G), p, a), acab)      # carcasa: se ve por detrás
            put([(r * .955, .012), (r * .90, -.004), (r * .60, -.022), (r * .36, -.030)], 'reflector', an=70)
            put([(r * .36, -.030), (r * .2, -.026), (.0004, -.024)], 'Emissive_Head', 24, 70)
            put([(.0004, .010), (r * .16, .009), (r * .20, .002), (r * .17, -.020)], 'negro', 20)
            for b in (-1, 1):   # rejilla de protección
                s.add(part, box(p + [.017, b * r * .42, 0], (.004, .004, r * 1.72)), acab)
            s.add(part, box(p + [.018, 0, 0], (.004, r * 1.9, .005)), acab)
            s.add(part, box(p + [-.050, 0, -r * .8], (.030, .022, r * .7), .004), acab)

    # ---------------------------------------------------------------- matrícula, emblema y rótulos
    def placa(s, part, p, n, w=.52, h=.112):
        """Matrícula: soporte negro y chapa con su dibujo."""
        n = unit(np.asarray(n, float) * [1, 0, 1])
        right = unit(np.cross([0, 0, 1.], n))          # hacia la izquierda de quien la mira de frente queda −right
        up = np.cross(n, right)
        R = np.stack([n, right, up], 1)
        # soporte: un marco, sin tapa detrás de la chapa (al doblarse en un golpe no la atraviesa)
        for sg in (1, -1):
            s.add(part, box(p + right * sg * (w / 2 + .004), (.012, .011, h + .018), .003, R=R), 'negro')
            s.add(part, box(p + up * sg * (h / 2 + .004), (.012, w + .018, .011), .003, R=R), 'negro')
        # la chapa se compone letra a letra con el abecedario del atlas: así la matrícula de cada coche no necesita textura propia
        txt = s.car.get('plate', '')
        alto = h - .006
        cel = alto * .80                       # alto de la casilla de una letra
        paso = min(cel * 32 / 72 * 1.22, (w * .86) / max(1, len(txt)))
        x0, x1 = -w / 2 + .003, w / 2 - .003
        banda = .040
        cx = x0 + banda + (x1 - x0 - banda) / 2 - paso * len(txt) / 2
        V, UV, T = [], [], []

        def cuadro(a, b, z0, z1, rec):
            q = np.array([[a, z0], [b, z0], [b, z1], [a, z1]])
            k = len(V) * 4
            V.append(p + n * .0062 + right * q[:, :1] + up * q[:, 1:])
            UV.append(ac.recorte(rec, np.array([0, 1, 1, 0.]), np.array([0, 0, 1, 1.])))
            T.append([[k, k + 1, k + 2], [k, k + 2, k + 3]])
        cuadro(x0, x0 + banda, -alto / 2, alto / 2, 'placa_banda')
        cuadro(x0 + banda, cx, -alto / 2, alto / 2, 'placa')
        cuadro(cx, x1, cel / 2, alto / 2, 'placa'), cuadro(cx, x1, -alto / 2, -cel / 2, 'placa')
        for i, ch in enumerate(txt):
            cuadro(cx + i * paso, cx + (i + 1) * paso, -cel / 2, cel / 2, 'l' + ch if ch in ac.LETRAS else 'placa')
        cuadro(cx + len(txt) * paso, x1, -cel / 2, cel / 2, 'placa')
        P, T = np.concatenate(V), np.concatenate(T)
        if np.cross(P[1] - P[0], P[2] - P[0]) @ n < 0:
            T = T[:, ::-1]
        s.add(part, Mesh(P, np.repeat(n[None], len(P), 0), T), 'Detail', uv=np.concatenate(UV))

    def emblema(s, part, p, n, r=.042, grueso=.006, lado=False):
        """Emblema de la marca: su silueta con canto metálico y el dibujo encima, algo abombado."""
        n = unit(np.asarray(n, float))
        right = unit(np.cross([0, 0, 1.], n))
        add = s.lr if lado else s.add
        up = np.cross(n, right)
        cont = s.silueta_emblema()
        k = len(cont)
        P0 = lambda q, z: p + right * (q[:, :1] * r) + up * (q[:, 1:] * r) + n * np.reshape(z, (-1, 1))
        lados = tira([P0(cont, np.zeros(k)), P0(cont, np.full(k, grueso * .7)), P0(cont * .97, np.full(k, grueso))], ['emblema_canto'] * 2, 30)
        m = lados[0][0]
        if ((m.P - p) * m.N).sum(1).mean() < 0:
            m = Mesh(m.P, -m.N, m.T[:, ::-1])
        add(part, m, 'emblema_canto')
        q = np.concatenate([cont * t for t in (.97, .60, .25)] + [np.zeros((1, 2))])
        z = grueso + .0022 * (1 - (q ** 2).sum(1))
        i, j = np.arange(k), (np.arange(k) + 1) % k
        T = [np.stack([a * k + i, a * k + j, (a + 1) * k + j], 1) for a in range(2)] + [np.stack([a * k + i, (a + 1) * k + j, (a + 1) * k + i], 1) for a in range(2)] + [np.stack([2 * k + i, 2 * k + j, np.full(k, 3 * k)], 1)]
        T = np.concatenate(T)
        PP = P0(q, z)
        f = np.cross(PP[T[:, 1]] - PP[T[:, 0]], PP[T[:, 2]] - PP[T[:, 0]]) @ n
        T[f < 0] = T[f < 0][:, ::-1]
        N = unit(n + right * q[:, :1] * .10 + up * q[:, 1:] * .10)
        add(part, Mesh(PP, N, T), 'Detail', uv=ac.recorte(f'emblema{s.imarca}', (q[:, 0] + 1) / 2, (q[:, 1] + 1) / 2))

    def silueta_emblema(s):
        if not hasattr(s, '_sil'):
            from PIL import Image
            import os
            im = Image.open(os.path.join(ac.RAIZ, 'src/assets/marca/emblemas.webp')).convert('RGBA')
            k, i = im.width // 4, s.imarca
            A = np.asarray(im.crop((i % 4 * k, i // 4 * k, i % 4 * k + k, i // 4 * k + k)))[..., 3] / 255.
            t = np.arange(48) / 48 * 2 * np.pi
            rr = np.linspace(.2, 1.0, 160)
            out = []
            for a in t:
                x, y = (rr * np.cos(a) + 1) / 2 * (k - 1), (1 - rr * np.sin(a)) / 2 * (k - 1)
                v = A[np.clip(y.astype(int), 0, k - 1), np.clip(x.astype(int), 0, k - 1)] > .5
                R = rr[np.nonzero(v)[0].max()] if v.any() else .9
                out.append([R * np.cos(a) * .985, R * np.sin(a) * .985])
            s._sil = np.array(out)
        return s._sil

    def letras(s, txt, espacio=1.12, fuente='Barlow'):
        """Contorno relleno de un texto, centrado y con alto 1: (vértices, triángulos)."""
        import bpy, os
        cu = bpy.data.curves.new('t', 'FONT')
        cu.body, cu.size, cu.extrude, cu.space_character = txt, 1, 0, espacio
        f = os.path.join(ac.RAIZ, 'src/assets/fuentes', 'barlow-condensed-latin-700-italic.woff2' if fuente == 'cursiva' else 'barlow-condensed-latin-600-normal.woff2')
        if os.path.exists(f):
            cu.font = bpy.data.fonts.load(f, check_existing=True)
        cu.resolution_u = 2
        o = bpy.data.objects.new('t', cu)
        bpy.context.scene.collection.objects.link(o)
        me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
        me.calc_loop_triangles()
        V = np.array([v.co[:2] for v in me.vertices])
        T = np.array([t.vertices for t in me.loop_triangles])
        bpy.data.objects.remove(o)
        V, inv = np.unique(np.round(V, 5), axis=0, return_inverse=True)
        T = inv.ravel()[T]
        T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]
        e1, e2 = (V[T[:, 1]] - V[T[:, 0]]).T, (V[T[:, 2]] - V[T[:, 0]]).T
        a2 = e1[0] * e2[1] - e1[1] * e2[0]
        T[a2 < 0] = T[a2 < 0][:, ::-1]
        T = T[abs(a2) > 1e-9]
        lo, hi = V.min(0), V.max(0)
        return (V - (lo + hi) / 2) / (hi[1] - lo[1]), T

    def rotulo(s, part, txt, p, n, alto=.028, acab='cromo', ancho=None, hondo=.0035, espacio=1.12, fuente='Barlow', lector=None):
        """Letras de verdad, con relieve, apoyadas en la chapa. `lector((y, z)…)` da el punto de la chapa: así siguen su curva."""
        V, T = s.letras(txt, espacio, fuente)
        k = alto if not ancho else min(alto, ancho / np.ptp(V[:, 0]))
        V = V * k
        if lector:      # letras partidas en trozos menudos: siguen la curva de la chapa
            B_ = tupida(Mesh(np.concatenate([V, 0 * V[:, :1]], 1), np.repeat([[0, 0, 1.]], len(V), 0), T), .009)
            V, T = B_.P[:, :2], B_.T
        n = unit(np.asarray(n, float))
        right = unit(np.cross([0, 0, 1.], n))
        up = np.cross(n, right)
        f3 = lambda z: p + right * V[:, :1] + up * V[:, 1:] + n * z
        if lector:
            q = np.stack([p[1] + right[1] * V[:, 0], p[2] + V[:, 1] * max(.25, up[2])], 1)      # en una chapa tumbada la letra se mide por la chapa, no en vertical
            sg = np.where(q[:, 0] < 0, -1, 1)
            b0, _ = lector(np.stack([abs(q[:, 0]), q[:, 1]], 1))
            b0 = b0 * np.stack([np.ones(len(sg)), sg, np.ones(len(sg))], 1)
            f3 = lambda z: b0 + n * z
        m = len(V)
        L = loops(T)
        A, B = f3(hondo), f3(-.002)
        S = [Mesh(A, np.repeat(n[None], m, 0), T)]
        for l in L:
            l = np.array(l)
            j = np.roll(l, -1)
            q = np.concatenate([A[l], A[j], B[j], B[l]])
            e = len(l)
            i = np.arange(e)
            t = np.concatenate([np.stack([i, i + 2 * e, i + e], 1), np.stack([i, i + 3 * e, i + 2 * e], 1)])
            S.append(Mesh(q, np.zeros_like(q), t).renormal(20))
        s.add(part, join(S), acab)
