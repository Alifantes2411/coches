"""Cara y zaga: faros, pilotos, parrillas y tomas, antinieblas, matrículas, emblema y rótulos."""
import numpy as np
from scipy.spatial import cKDTree
from malla import *
from malla import _inward
from chapa import tira, tubo, aligera, JUNTA
from piezas import Patch, X, Y, Z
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


class Cara:
    def optica(s, reg, f, dirv, part, hondo, pared, lente, collar='negro'):
        """Caja de una óptica: lente a ras, junta, paredes y fondo. Devuelve la función que hunde un punto hasta el fondo."""
        R = s.region(reg)
        c = R.P.mean(0)
        fondo = lambda P: P + (c - P) * [.10, .10, .10] + dirv * hondo
        lens, back = panel(inset(R, .0016), 0, .0022, .0035)
        if lente is not None:
            s.lr(part, join([lens]), 'Lens', lente)
        bd = lambda a, h: (lambda p, n, d: p + d * a - n * h)
        rows = [bd(-.0014, .0045), bd(-.0014, .010), bd(.0045, .010), bd(.0060, .016), lambda p, n, d: fondo(p + d * .008)]
        s.lrs(part, s.marco(R, rows, ['junta', collar, collar, pared]))
        I = inset(R, .007)
        I = Mesh(fondo(I.P), I.N, I.T)
        s.lr(part, aligera(I, .35), pared)
        if reg == 'faro':
            s._fondo_faro = I.P
        return R, fondo

    def tras(s, R, p, a, r, off=.004, n=16):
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

    # ---------------------------------------------------------------- faros
    def faros(s):
        h, c, f = s.s, s.c, s.f_lamp
        part = 'Headlight_%'
        R = s.region('faro')
        uv = s.fv(R.P)
        lo, hi = uv.min(0), uv.max(0)
        P = Patch(R, s.fv)
        dirv = unit(-R.N.mean(0) + np.array([-.35, 0, 0]))
        claro = ac.rgb(f.get('wall', '#d3d8dc'))[0] > 120
        pared = 'lampara_clara' if claro else 'lampara_negra'
        R, fondo = s.optica('faro', s.fv, dirv, part, c['faro'].get('hondo', .070), pared, CLARO)
        at = lambda u, v: P(np.array([[lerp(lo[0], hi[0], u), lerp(lo[1], hi[1], v)]]))
        proy = s.year >= 2009 or f.get('proyector')
        for i, e in enumerate(f.get('el', [])):
            u, v, r = e[:3]
            u, v = c['faro'].get('el', {}).get(i, (u, v))
            r *= c['faro'].get('kr', 1.0)
            p, n = at(u, v)
            a = unit(FW * .86 + n[0] * .14)
            q = p[0] - a * s.tras(R, p[0], a, r * 1.06)
            cu = r * .95
            bowl = lathe([(r * 1.05, -.004), (r * 1.045, .0), (r, .0005), (r * .97, -.004), (r * .90, -cu * .20), (r * .72, -cu * .52), (r * .52, -cu * .74)], 40, angle=50)
            s.lr(part, coloca(bowl, q, a), 'reflector')
            s.lr(part, coloca(lathe([(r * 1.05, -.004), (r * 1.06, -.05)], 32), q, a), pared)
            if proy:   # proyector: lente de cristal en su casquillo
                s.lr(part, coloca(lathe([(r * .80, -cu * .40), (r * .80, .002), (r * .70, .003), (r * .66, -.002)], 32, angle=30), q, a), 'negro_brillo')
                dome = [(r * .68 * np.cos(t), r * .42 * np.sin(t) - .004) for t in np.linspace(0, np.pi / 2 * .97, 8)]
                s.lr(part, coloca(lathe(dome, 32, angle=80), q, a), 'Emissive_Head')
            else:      # parábola con bombilla y su capuchón
                s.lr(part, coloca(lathe([(r * .52, -cu * .74), (r * .30, -cu * .90), (.0005, -cu * .96)], 32, angle=80), q, a), 'Emissive_Head')
                s.lr(part, coloca(orient(lathe([(.0004, -cu * .9), (.0075, -cu * .9), (.0082, -cu * .34), (.0060, -cu * .24), (.0004, -cu * .22)], 14, angle=40)), q, a), 'reflector')
        # luz diurna: tubo de led siguiendo el dibujo de la marca
        for L in f.get('drl', []):
            w = np.array([[lerp(lo[0], hi[0], lerp(.04, .96, u)), lerp(lo[1], hi[1], lerp(.05, .95, v))] for u, v in L])
            w = resample(w, 40)
            for _ in range(5):
                w[1:-1] = (w[:-2] + 2 * w[1:-1] + w[2:]) / 4
            p, n = P(w, -.017)
            s.lr(part, sweep(p, c['faro'].get('drlw', .011), .008, up=n), 'Emissive_Head')
            p, n = P(w, -.026)
            s.lr(part, sweep(p, c['faro'].get('drlw', .011) * 1.9, .010, up=n), 'negro_brillo')
        # intermitente
        u, v = c['faro'].get('turn', (.90, .62))
        p, n = at(u, v)
        r = c['faro'].get('rturn', .021)
        a = unit(FW * .55 + n[0] * .45)
        q = p[0] - a * s.tras(R, p[0], a, r * 1.05)
        s.lr(part, coloca(lathe([(r * 1.06, -.006), (r * 1.05, 0), (r, 0), (r * .86, -.007), (r * .5, -.014)], 28, angle=50), q, a), 'reflector')
        s.lr(part, coloca(lathe([(r * .86, -.007), (r * .62, .001), (r * .30, .005), (.0004, .006)], 24, angle=70), q, a), 'Emissive_Turn')

    # ---------------------------------------------------------------- pilotos
    def pilotos(s):
        h, c, t = s.s, s.c, s.f_tail
        part = 'Taillight_%'
        R = s.region('piloto')
        uv = s.rv(R.P)
        lo, hi = uv.min(0), uv.max(0)
        P = Patch(R, s.rv)
        dirv = unit(-R.N.mean(0) + np.array([.3, 0, 0]))
        zonas = [(np.array(z, float) * (hi - lo) + lo, k) for z, k in c['piloto'].get('zonas', t.get('zones', []))]
        zonas = [(soften(z, c['piloto'].get('rz', .008), .006) if len(z) < 20 else z, k) for z, k in zonas]
        R0, fondo = s.optica('piloto', s.rv, dirv, part, .050, 'lampara_clara', None)
        # la lente se parte por el dibujo de las zonas y cada una lleva su color
        M = inset(R, .0016)
        fs = [sdf(z) for z, _ in zonas]
        for g in fs:
            M = imprint(M, lambda P_, N_, g=g: g(s.rv(P_)), lambda m: np.ones(len(m.T), bool), size=.013, band=.003)
        C = M.center()
        G = np.zeros(len(M.T), int)
        for i, g in enumerate(fs):
            G[g(s.rv(C)) < 0] = i + 1
        M.G = G
        fondo_c = c['piloto'].get('fondo', 'red')
        tono = {'red': ROJO, 'white': HUMO, 'amber': AMBAR}
        lens, _ = panel(M, 0, .0022, .0035)
        cuerpo = panel(M, 0, .0022, .0035, back=False)[0]
        nb = len(M.T)
        for i in range(len(zonas) + 1):
            k = fondo_c if i == 0 else zonas[i - 1][1]
            sel = np.arange(len(cuerpo.T)) < nb
            sel = (sel & (cuerpo.G == i)) | (~sel & (i == 0))
            if sel.any():
                s.lr(part, cuerpo.take(sel), 'Lens', tono.get(k, ROJO))
        # detrás de cada zona, su reflector con anillos y la luz
        blancas = 0
        for i, (z, k) in enumerate(zonas):
            cen = (z.min(0) + z.max(0)) / 2
            z = resample(z, 28, True)
            filas = []
            for j, q in enumerate(np.linspace(.94, .06, 7)):
                p, n = P(cen + (z - cen) * q, -.016 - (.006 if j % 2 else 0) - .010 * (1 - q))
                filas.append(p)
            L = tira(filas, ['x'] * (len(filas) - 1), 30)
            m = L[0][0]
            nn, _ = P(cen[None], 0), 0
            if (m.N.mean(0) @ nn[1][0]) < 0:
                m = Mesh(m.P, -m.N, m.T[:, ::-1])
            tapa = disc(filas[-1], nn[1][0])
            m = join([m, tapa])
            if k == 'red':
                s.lr(part, m, 'Emissive_Tail')
            elif k == 'amber':
                s.lr(part, m, 'Emissive_Turn')
            else:
                # zona clara: media intermitente y media marcha atrás (solo en un lado; en el otro, antiniebla)
                blancas += 1
                ancho = z[:, 0].max() - z[:, 0].min()
                a, b = m.copy(), m.copy()
                cu = s.rv(m.center())[:, 0]
                far = cu > cen[0]
                s.lr(part, m.take(far), 'Emissive_Turn')
                s.add(part.replace('%', 'L'), m.take(~far), 'blanco_reflex')
                s.add(part.replace('%', 'R'), m.take(~far).mirror(), 'blanco_reflex')
        if not blancas and not any(k == 'amber' for _, k in zonas):
            pass

    # ---------------------------------------------------------------- parrillas y tomas
    def malla_hueco(s, poly, f, P, hondo, tipo, o):
        """Lo que llena una toma: lamas, rombos, panal o rejilla fina, siguiendo la curva del frontal."""
        lo, hi = poly.min(0), poly.max(0)
        w, hh = hi - lo
        L = []
        barra = lambda a, b, gr, al, k=None: L.append(sweep(P(np.linspace(a, b, k or max(4, int(np.linalg.norm(np.subtract(b, a)) / .05) + 2)), -hondo)[0], gr, al, up=P(np.linspace(a, b, k or max(4, int(np.linalg.norm(np.subtract(b, a)) / .05) + 2)))[1], round_=False))

        def recta(a, b, gr, al):
            a, b = np.array(a, float), np.array(b, float)
            for t0, t1 in cruces(poly, a, b):
                barra(a + (b - a) * t0, a + (b - a) * t1, gr, al)
        n = o.get('n', 0)
        if tipo == 'lamas':
            n = n or max(2, int(hh / .045))
            for i in range(n):
                v = lerp(lo[1], hi[1], (i + .5) / n)
                recta((lo[0] - .01, v), (hi[0] + .01, v), o.get('al', .011), .026)
            for y in o.get('postes', []):
                for sg in (1, -1):
                    recta((sg * y, lo[1] - .01), (sg * y, hi[1] + .01), .008, .014)
        elif tipo == 'rombos':
            d = o.get('paso', .034)
            k = np.arange(-(w + hh) / d - 2, (w + hh) / d + 2)
            for i in k:
                x = lo[0] + w / 2 + i * d
                for sg in (1, -1):
                    recta((x - sg * hh * .55, lo[1] - .005), (x + sg * hh * .55, hi[1] + .005), o.get('al', .0052), .010)
        elif tipo == 'panal':
            d = o.get('paso', .030)
            r = d / np.sqrt(3)
            for i in range(int(w / (1.5 * r)) + 2):
                for j in range(int(hh / d) + 2):
                    cx = (lo[0] + hi[0]) / 2 + (i - int(w / (1.5 * r)) // 2 - 1) * 1.5 * r
                    cy = lo[1] + (j + (.5 if i % 2 else 0)) * d
                    for q in range(3):
                        a0, a1 = np.radians(60 * q), np.radians(60 * q + 60)
                        recta((cx + r * np.cos(a0), cy + r * np.sin(a0)), (cx + r * np.cos(a1), cy + r * np.sin(a1)), .0050, .010)
        elif tipo == 'fina':
            d = o.get('paso', .020)
            for v in np.arange(lo[1] + d / 2, hi[1], d):
                recta((lo[0] - .01, v), (hi[0] + .01, v), .0045, .006)
            for x in np.arange(-(w / 2) + d / 2, w / 2, d * 1.6):
                recta((x, lo[1] - .01), (x, hi[1] + .01), .0035, .005)
        return join(L)

    def tomas(s):
        h, c = s.s, s.c
        s.pos_parrilla = None
        for i, o in enumerate(c['tomas']):
            reg = f'toma{i}'
            if not (s.lab == reg).any():
                continue
            cen = o.get('centro', 1)
            R = s.region(reg)
            if cen:
                R = R.both()
            f = s.yv if o.get('capo') else s.yz
            P = Patch(R, f)
            poly = o['poly']
            part = o.get('pieza', 'Grille_Insert' if i == 0 else 'Bumper_Front')
            put = (lambda m, a, col=None, part=part: s.add(part, m, a, col)) if cen else (lambda m, a, col=None, part=part: s.lr(part, m, a, col))
            D = o.get('hondo', .055)
            tipo = o['tipo']
            if tipo.startswith('niebla'):
                s.niebla(R, P, poly, o, put)
                continue
            marco = o.get('marco')
            rows = [(-JUNTA, .004), (-JUNTA, .012), (.003, .014), (.012, D)]
            for m, a in s.marco(R, rows, ['junta', 'negro', 'negro']):
                put(m, a)
            if marco:   # cerco cromado o negro
                a, w, al = marco
                for L in loops(R.T):
                    L = np.array(L)
                    q = R.P[L] + _inward(R, L) * (w * .5 + .001) - R.N[L] * (.002 - al * .4)
                    q = resample(q, max(60, int(np.linalg.norm(np.diff(q, axis=0), axis=1).sum() / .02)), True)
                    _, k = cKDTree(R.P[L]).query(q)
                    put(sweep(q, w, al, up=R.N[L[k]], closed=True), a)
            ip = offset_poly(poly, -.004)
            for b in o.get('barras', []):   # barras grandes: (altura relativa, grueso, acabado)
                v = lerp(ip[:, 1].min(), ip[:, 1].max(), b[0])
                for t0, t1 in cruces(ip, (ip[:, 0].min() - .01, v), (ip[:, 0].max() + .01, v)):
                    a0, a1 = ip[:, 0].min() - .01, ip[:, 0].max() + .01
                    q = np.linspace(a0 + (a1 - a0) * t0, a0 + (a1 - a0) * t1, 26)
                    p, n = P(np.stack([q, np.full(26, v)], 1), -.010)
                    put(sweep(p, b[1], .016, up=n), b[2])
            pat = {'sonrisa': None, 'lamas': 'lamas', 'hex': 'fina', 'radiador': 'fina', 'malla': 'rombos', 'panal': 'panal'}[tipo]
            if pat:
                put(s.malla_hueco(ip, f, P, o.get('hmalla', .022), pat, o), o.get('acabado', 'negro'))
            # fondo: radiador con sus tubos, o negro
            back = Mesh(R.P * [1, .97, 1] - [D, 0, 0], R.N, R.T)
            put(aligera(back, .3), 'junta')
            if tipo in ('radiador', 'malla', 'hex') and cen:
                lo, hi = R.P[:, 1:].min(0), R.P[:, 1:].max(0)
                x0 = R.P[:, 0].min() if R.P[:, 0].max() - R.P[:, 0].min() < .25 else np.percentile(R.P[:, 0], 35)
                w2 = (hi[0] - lo[0]) * .48
                ys = np.linspace(-w2, w2, 3)
                xr = R.P[:, 0].max() - D - .03
                m = grid(np.array([[[xr, y, z] for y in ys] for z in (lo[1], hi[1])]))
                put(m if m.N[:, 0].mean() > 0 else Mesh(m.P, -m.N, m.T[:, ::-1]), 'radiador')
            if s.pos_parrilla is None:
                s.pos_parrilla = R.P.mean(0)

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
                    put(panel(inset(R, .010), 0, .0012, .004)[0], 'rojo_reflex')
                continue
            put(Mesh(I.P - I.N * D, I.N, I.T), 'junta')
            pat = {'lamas': 'lamas', 'malla': 'rombos', 'fina': 'fina', 'panal': 'panal'}.get(tipo)
            if pat:
                put(s.malla_hueco(offset_poly(o['poly'], -.004), s.yz, P, o.get('hmalla', .012), pat, o), o.get('acabado', 'negro'))

    def niebla(s, R, P, poly, o, put):
        cen = poly.mean(0)
        r = o.get('r_foco', min(np.ptp(poly[:, 0]), np.ptp(poly[:, 1])) * .36)
        L = []
        for k in (o.get('focos') or [cen]):
            p, n = P(np.array([k]))
            a = unit(FW * .8 + n[0] * .2)
            t = s.tras(R, p[0], a, r * 1.2, .003)
            L.append((p[0] - a * t, a, t))
        D = max(.05, max(t for _, _, t in L) + r * .5)
        for m, a in s.marco(R, [(-JUNTA, .004), (-JUNTA, .012), (.004, .014), (.014, D)], ['junta', 'negro', 'negro']):
            put(m, a)
        I = inset(R, .012)
        put(Mesh(I.P - I.N * D, I.N, I.T), 'negro')
        led = o.get('led', s.year >= 2014)
        for q, a, _ in L:
            put(coloca(lathe([(r * 1.02, -.030), (r * 1.14, 0), (r * 1.10, .004), (r * 1.02, .003), (r, -.002)], 40, angle=40), q, a), o.get('aro', 'cromo' if not led else 'negro_brillo'))
            if led:
                put(coloca(lathe([(r, -.004), (r * .7, -.010), (.0004, -.012)], 32, angle=60), q, a), 'lampara_negra')
                for j in range(4):
                    g = j * np.pi / 2 + np.pi / 4
                    B = base(a)
                    c = q + (B[:, 0] * np.cos(g) + B[:, 2] * np.sin(g)) * r * .46
                    put(coloca(lathe([(r * .30, -.008), (r * .28, -.003), (r * .18, .000), (.0004, .0015)], 18, angle=60), c, a), 'blanco_reflex')
            else:
                put(coloca(lathe([(r, -.002), (r * .88, -r * .30), (r * .55, -r * .58), (r * .2, -r * .70), (.0004, -r * .72)], 40, angle=70), q, a), 'reflector')
                put(coloca(lathe([(.0004, -r * .15), (r * .18, -r * .17), (r * .22, -r * .60)], 18, angle=40), q, a), 'blanco_reflex')

    # ---------------------------------------------------------------- focos auxiliares
    def focos(s, part, L, r, acab='negro'):
        """Faros auxiliares redondos: [(y, z)…] sobre el frontal."""
        for y, z in L:
            M = s.M.take(np.isin(s.lab, ['toma0', 'paraF', 'capo', 'faro']))
            i = cKDTree(M.P[:, 1:]).query([abs(y), z])[1]
            p = np.array([M.P[i, 0] + .012, y, z])
            a = FW
            put = lambda pr, ac, n=40, an=40: s.add(part, coloca(lathe(pr, n, angle=an), p, a), ac)
            put([(r * .30, -.060), (r * .62, -.055), (r * .94, -.022), (r * 1.03, .004), (r * 1.03, .018), (r * .97, .020), (r * .955, .012)], acab)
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

    def emblema(s, part, p, n, r=.042, grueso=.006):
        """Emblema de la marca: su silueta con canto metálico y el dibujo encima, algo abombado."""
        n = unit(np.asarray(n, float))
        right = unit(np.cross([0, 0, 1.], n))
        up = np.cross(n, right)
        cont = s.silueta_emblema()
        k = len(cont)
        P0 = lambda q, z: p + right * (q[:, :1] * r) + up * (q[:, 1:] * r) + n * np.reshape(z, (-1, 1))
        lados = tira([P0(cont, np.zeros(k)), P0(cont, np.full(k, grueso * .7)), P0(cont * .97, np.full(k, grueso))], ['emblema_canto'] * 2, 30)
        m = lados[0][0]
        if ((m.P - p) * m.N).sum(1).mean() < 0:
            m = Mesh(m.P, -m.N, m.T[:, ::-1])
        s.add(part, m, 'emblema_canto')
        q = np.concatenate([cont * t for t in (.97, .60, .25)] + [np.zeros((1, 2))])
        z = grueso + .0022 * (1 - (q ** 2).sum(1))
        i, j = np.arange(k), (np.arange(k) + 1) % k
        T = [np.stack([a * k + i, a * k + j, (a + 1) * k + j], 1) for a in range(2)] + [np.stack([a * k + i, (a + 1) * k + j, (a + 1) * k + i], 1) for a in range(2)] + [np.stack([2 * k + i, 2 * k + j, np.full(k, 3 * k)], 1)]
        T = np.concatenate(T)
        PP = P0(q, z)
        f = np.cross(PP[T[:, 1]] - PP[T[:, 0]], PP[T[:, 2]] - PP[T[:, 0]]) @ n
        T[f < 0] = T[f < 0][:, ::-1]
        N = unit(n + right * q[:, :1] * .10 + up * q[:, 1:] * .10)
        s.add(part, Mesh(PP, N, T), 'Detail', uv=ac.recorte(f'emblema{s.imarca}', (q[:, 0] + 1) / 2, (q[:, 1] + 1) / 2))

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
        a2 = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
        T[a2 < 0] = T[a2 < 0][:, ::-1]
        T = T[abs(a2) > 1e-9]
        lo, hi = V.min(0), V.max(0)
        return (V - (lo + hi) / 2) / (hi[1] - lo[1]), T

    def rotulo(s, part, txt, p, n, alto=.028, acab='cromo', ancho=None, hondo=.0035, espacio=1.12, fuente='Barlow', lector=None):
        """Letras de verdad, con relieve, apoyadas en la chapa. `lector((y, z)…)` da el punto de la chapa: así siguen su curva."""
        V, T = s.letras(txt, espacio, fuente)
        k = alto if not ancho else min(alto, ancho / np.ptp(V[:, 0]))
        V = V * k
        n = unit(np.asarray(n, float))
        right = unit(np.cross([0, 0, 1.], n))
        up = np.cross(n, right)
        f3 = lambda z: p + right * V[:, :1] + up * V[:, 1:] + n * z
        if lector:
            q = np.stack([p[1] + right[1] * V[:, 0], p[2] + V[:, 1]], 1)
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
