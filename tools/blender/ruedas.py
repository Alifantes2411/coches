"""Ruedas: neumático, llanta de radios o tapacubos, disco y pinza. Se dibujan con el buje en el origen, el eje en y y la cara de fuera hacia +y."""
import numpy as np
from malla import *
from malla import _inward
import acabados as ac
from cara import cuenco


def sm(a, b, k):
    e = np.maximum(k - abs(a - b), 0) / k
    return np.minimum(a, b) - e * e * k / 4


def neumatico(R, r, w, seg=112):
    """Perfil con talón, protector, flanco abombado y hombro. uv: u da la vuelta, v del talón interior al exterior."""
    h = w / 2
    lado = [(r - .006, .76), (r + .006, .90), (r + .014, .945), (r + .022, .955), (r + .030, .995), (r + (R - r) * .45, 1.055), (r + (R - r) * .66, 1.045), (R - .024, 1.00), (R - .012, .955), (R - .0045, .88), (R - .0010, .76)]
    prof = [(a, -h * b) for a, b in lado] + [(R, -h * .40), (R, 0), (R, h * .40)] + [(a, h * b) for a, b in lado[::-1]]
    p = np.array(prof)
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    n, k = len(p), len(lado) - 2
    a, b = L[k], L[n - 1 - k]
    v = np.where(L < a, L / a * .285, np.where(L > b, .715 + (L - b) / (L[-1] - b) * .285, .285 + (L - a) / (b - a) * .43))
    t = np.arange(seg + 1) / seg * 2 * np.pi
    P = np.stack([p[:, :1] * np.cos(t), np.repeat(p[:, 1:], seg + 1, 1), p[:, :1] * np.sin(t)], -1)
    # normal del perfil, suave
    d = np.gradient(p, axis=0)
    nn = unit(np.stack([d[:, 1], -d[:, 0]], 1))
    N = np.stack([nn[:, :1] * np.cos(t), np.repeat(nn[:, 1:], seg + 1, 1), nn[:, :1] * np.sin(t)], -1)
    I = np.arange(n * (seg + 1)).reshape(n, seg + 1)
    A, B, C, D = I[:-1, :-1].ravel(), I[1:, :-1].ravel(), I[1:, 1:].ravel(), I[:-1, 1:].ravel()
    T = np.concatenate([np.stack([A, B, C], 1), np.stack([A, C, D], 1)])
    M = Mesh(P.reshape(-1, 3), N.reshape(-1, 3), T)
    if ((M.N * (M.P - [0, 0, 0])).sum(1)).mean() < 0:
        M.N = -M.N
    f = np.cross(M.P[T[:, 1]] - M.P[T[:, 0]], M.P[T[:, 2]] - M.P[T[:, 0]])
    if (f * M.N[T[:, 0]]).sum(1).mean() < 0:
        M.T = M.T[:, ::-1]
    uv = np.stack([np.repeat((t / (2 * np.pi))[None], n, 0), np.repeat(v[:, None], seg + 1, 1)], -1).reshape(-1, 2)
    return M, uv


def gira_y(M, g):
    """Gira alrededor del eje de la rueda."""
    c, s = np.cos(g), np.sin(g)
    f = lambda A: np.stack([A[:, 0] * c - A[:, 2] * s, A[:, 1], A[:, 0] * s + A[:, 2] * c], 1)
    return Mesh(f(M.P), f(M.N), M.T, M.G)


def llanta(q, r, w):
    """Llanta por piezas, con el eje en y: {nombre: [(malla, acabado, tornillo o radio que se repite)…]}. Los radios salen de un sector que se repite n veces: tienen lomo o canal
    fresado, canto redondeado, costados que se hunden hacia el freno y escalón en la garganta; el cubo lleva los avellanados de las tuercas; la tapa, el emblema de la marca."""
    h, rr = w / 2, r - .010
    n = q['n']
    k = r / .21                       # los dibujos están pensados para una llanta de 21 cm de radio
    y0 = h * .80
    st = 2 * np.pi / n
    crown = q.get('crown', 0)
    cap = q.get('cap')
    tw = q.get('twist', 0)

    def dish(d):
        return y0 - .022 * smooth(rr, .05, d) + .006 * smooth(.075, .055, d) - crown * np.sin(np.minimum(1, d / rr) * np.pi)
    hub = q.get('hub', .06) * min(1, k * 1.02)
    na, nr = max(12, int(np.ceil(150 / n)) * 2), 30
    a = np.linspace(-st / 2, st / 2, na + 1)
    d = np.concatenate([[.012], np.linspace(.030, rr, nr)])
    A, Dd = np.meshgrid(a, d, indexing='ij')
    M = grid(np.stack([Dd * np.cos(A), dish(Dd), Dd * np.sin(A)], -1))
    if M.N[:, 1].mean() < 0:
        M = Mesh(M.P, -M.N, M.T[:, ::-1])

    def forma(P, N=None):
        dist, ang = np.hypot(P[:, 0], P[:, 2]), np.arctan2(P[:, 2], P[:, 0])
        u, v = dist * np.cos(ang), abs(dist * np.sin(ang))
        t = np.clip((dist - .045) / (rr - .045), 0, 1)
        if cap:
            u0, u1, w0 = q['u0'] * k, q['u1'] * k, q['w']
            vv = abs(dist * np.sin(ang) - q.get('off', 0))
            a_, b_ = abs(u - (u0 + u1) / 2) - (u1 - u0) / 2 + .004, vv - w0 * (.7 + .3 * u / u1) + .004
            win = np.hypot(np.maximum(a_, 0), np.maximum(b_, 0)) + np.minimum(np.maximum(a_, b_), 0) - .004
            return -win
        s = v - (q['w0'] + (q['w1'] - q['w0']) * t - q.get('pinch', 0) * np.sin(t * np.pi)) * (k ** .3)
        if q.get('slot'):
            t0, s0, s1 = q['slot']
            s = -sm(-s, -((s0 + (s1 - s0) * (t - t0) / (1 - t0)) - v - .18 * np.maximum(0, t0 - t)), .005)
        s = sm(s, dist - hub, .022)
        return sm(s, rr - .012 - dist, .014)
    M = imprint(M, lambda P, N: forma(P), lambda m: np.ones(len(m.T), bool), size=.0062, band=.002, snap=.22)
    S = tupida(M.take(forma(M.center()) < 0), .0062)
    ancho = min(q.get('w0', .02), q.get('w1', .02))
    canal = not cap and not q.get('slot') and ancho > .0195

    def alto(P):
        dist = np.hypot(P[:, 0], P[:, 2])
        y = dish(dist)
        e = np.maximum(0, -forma(P))
        if cap:      # tapacubos: aros en relieve y borde de las ventanas algo hundido
            return y - .0020 * (1 - smooth(0, .007, e)) + .0016 * np.exp(-((dist - (rr - .016)) / .0032) ** 2) + .0014 * np.exp(-((dist - .062 * k) / .0030) ** 2)
        en = smooth(rr - .004, rr - .020, dist)              # el relieve muere en la garganta
        R1 = min(.011, ancho * .75)
        y = y - .0062 * (1 - np.sqrt(1 - (1 - np.clip(e / R1, 0, 1)) ** 2)) * en
        if canal:    # canal fresado a lo largo del radio
            t = (dist - hub) / (rr - hub)
            y = y - .0034 * smooth(R1 * .92, R1 * 1.22, e) * smooth(.10, .20, t) * smooth(.93, .82, t)
        return y - .0040 * smooth(rr - .0125, rr - .0095, dist) + .0025 * smooth(rr - .004, rr, dist)
    S.P[:, 1] = alto(S.P)
    e = 4e-4
    dx, dz = np.array([e, 0, 0]), np.array([0, 0, e])
    S.N = unit(np.stack([-(alto(S.P + dx) - alto(S.P - dx)) / (2 * e), np.ones(len(S.P)), -(alto(S.P + dz) - alto(S.P - dz)) / (2 * e)], 1))
    L = []
    for i in range(n):
        dist, ang = np.hypot(S.P[:, 0], S.P[:, 2]), np.arctan2(S.P[:, 2], S.P[:, 0])
        L.append(gira_y(S, 0))
        dg = i * st - tw * (dist - .10)
        c, s_ = np.cos(dg), np.sin(dg)
        L[-1] = Mesh(np.stack([S.P[:, 0] * c - S.P[:, 2] * s_, S.P[:, 1], S.P[:, 0] * s_ + S.P[:, 2] * c], 1), np.stack([S.N[:, 0] * c - S.N[:, 2] * s_, S.N[:, 1], S.N[:, 0] * s_ + S.N[:, 2] * c], 1), S.T)
    F = join(L).weld(2e-5)
    # canto y costados: el costado del radio se mete un poco y baja hasta detrás del dibujo
    rims = [F]
    for Lp in loops(F.T):
        Lp = np.array(Lp)
        p, nn, dd = F.P[Lp], F.N[Lp], _inward(F, Lp)
        r0 = np.hypot(p[:, 0], p[:, 2]).mean()
        if r0 > rr - .004 or r0 < .02 and not cap:
            continue
        ro, th = (.0016, .030) if not cap else (.0012, .0065)
        abajo = np.array([0, -1., 0])
        r1, r2 = p - dd * ro * .3 + abajo * ro * .35, p - dd * ro + abajo * ro
        r3, r4 = p - dd * (ro + (.0010 if not cap else 0)) + abajo * th * .5, p + dd * (.0015 if not cap else 0) + abajo * th
        rims.append(ribbon([p, r1, r2, r3, r4], [nn, unit(nn * .75 - dd * .66), unit(-dd + nn * .15), -dd, -dd]))
    F = join(rims)
    c = F.center()
    dist = np.hypot(c[:, 0], c[:, 2])
    ang = np.arctan2(c[:, 2], c[:, 0]) + tw * (dist - .10)
    ang = (ang + np.pi) % (2 * np.pi) - np.pi
    S = F.take((ang > -st / 2) & (ang <= st / 2))
    y1 = float(dish(np.array([.03]))[0])
    out = {'radio': [(gira_y(S, i * st), 'Rim') for i in range(n)]}
    nb = 5 if n % 5 == 0 or n in (7, 14) else 6 if r > .22 else 4 if n % 2 == 0 and n != 6 else 5
    rt = min(hub - .017, .043) if not cap else .043
    y2 = y1 + (.0035 if not cap else .0015)
    if not cap:       # cubo con los avellanados
        rh = hub - .004
        af = np.arange(nb * 24) / (nb * 24) * 2 * np.pi
        rf = np.concatenate([np.linspace(.020, rh - .004, 17), rh - .004 + .004 * np.sin(np.linspace(0, np.pi / 2, 5)[1:]), [rh + .0004]])
        g = (af + np.pi / nb) % (2 * np.pi / nb) - np.pi / nb
        A, Q = np.meshgrid(g, rf, indexing='ij')
        A2 = np.meshgrid(af, rf, indexing='ij')[0]
        dt = np.hypot(Q * np.cos(A) - rt, Q * np.sin(A))
        Y = y2 - .0085 * smooth(.0132, .0104, dt) - .0012 * smooth(.0150, .0132, dt) - .0040 * (1 - np.sqrt(np.clip(1 - np.clip((Q - rh + .004) / .004, 0, 1) ** 2, 0, 1))) - .004 * (Q > rh)
        H = grid(np.stack([Q * np.cos(A2), Y, Q * np.sin(A2)], -1), closed_u=True, angle=48)
        out['cubo'] = [(H if H.N[:, 1].mean() > 0 else Mesh(H.P, -H.N, H.T[:, ::-1]), 'Rim')]
        out['tuerca'] = []
        for i in range(nb):
            g = i / nb * 2 * np.pi
            c = np.array([np.cos(g) * rt, y2 - .0085, np.sin(g) * rt])
            t1 = join([cuenco([(.0102, -.0004), (.0102, .0014), (.0094, .0024), (.0074, .0026)], 20, angle=40), cuenco([(.0072, .0020), (.0072, .0102), (.0060, .0122), (.0034, .0128), (.0002, .0130)], 6, angle=22)])
            out['tuerca'].append((t1.move(c), 'tuerca'))
    rc = .0245 if not cap else .027
    out['tapa'] = [(lathe([(rc - .0065, y2 + .0050), (rc - .0050, y2 + .0062), (rc - .0022, y2 + .0064), (rc - .0004, y2 + .0046), (rc, y2 + .001), (rc + .0002, y2 - .004)], 48, angle=50), 'Rim'),
                   (lathe([(.0002, y2 + .0046), (rc - .0064, y2 + .0046)], 32), 'negro_brillo')]
    s_y = y2 + .0046
    # barrilete: pestaña, asiento del talón, garganta y escalones; en los tapacubos, la rueda de chapa detrás
    bar = [(r + .004, h * .845), (r + .0060, h * .870), (r + .0068, h * .900), (r + .0052, h * .922), (r + .002, h * .930), (r - .002, h * .926), (r - .0045, h * .910), (r - .007, h * .870), (r - .0090, h * .845), (r - .0095, y0 - .004), (r - .013, y0 - .014), (r - .016, y0 - .032), (r - .0205, y0 - .046), (r - .022, h * .1), (r - .022, -h * .3), (r - .012, -h * .72), (r + .002, -h * .86)]
    B = lathe(bar, 120, angle=38)
    c = B.center()      # la cara interior del barrilete mira al eje
    f = np.cross(B.P[B.T[:, 1]] - B.P[B.T[:, 0]], B.P[B.T[:, 2]] - B.P[B.T[:, 0]])
    m = c[:, 1] < y0 - .03
    if (f[m] * (c * [1, 0, 1])[m]).sum(1).mean() > 0:
        B = Mesh(B.P, -B.N, B.T[:, ::-1])
    out['aro'] = [(B, 'llanta_plata' if q.get('tone') or q.get('paint') else 'Rim')]
    if cap:
        pr = [(.002, y0 - .050), (.060, y0 - .050), (.072, y0 - .036), (.095, y0 - .034), (.120, y0 - .046), (r - .040, y0 - .050), (r - .018, y0 - .040)]
        W = orient(lathe(pr, 60, angle=40))
        out['chapa'] = [(W if W.N[:, 1].mean() > 0 else Mesh(W.P, -W.N, W.T[:, ::-1]), 'negro')]
    # válvula con su capuchón, y plomos de equilibrado
    g = st / 2 if not cap else 0
    e1, e2 = np.array([np.cos(g), 0, np.sin(g)]), np.array([0, 1., 0])
    pv, ej = e1 * (rr - .013) + e2 * (y0 - .020), unit(e2 - e1 * .55)
    Bv = base(ej)
    val = lambda pr, seg: (lambda m: Mesh(m.P @ Bv.T + pv, m.N @ Bv.T, m.T))(orient(lathe(pr, seg, angle=40)))
    out['valvula'] = [(val([(.0055, -.006), (.0050, .002), (.0034, .006), (.0034, .012)], 18), 'goma'), (val([(.0040, .011), (.0043, .012), (.0043, .021), (.0030, .0232), (.0002, .0235)], 18), 'negro')]
    out['plomo'] = [(box((np.cos(j) * (r - .0245), y0 - .062, np.sin(j) * (r - .0245)), (.005, .013, .022), .0015, R=np.array([[np.cos(j), 0, -np.sin(j)], [0, 1, 0], [np.sin(j), 0, np.cos(j)]])), 'acero') for j in (g + .9, g + 1.02, g + 1.14)]
    return out, s_y


def base(a):
    """Base con el eje y a lo largo de a."""
    a = unit(np.asarray(a, float))
    x = unit(np.cross([0, 0, 1.] if abs(a[2]) < .9 else [1., 0, 0], a))
    return np.stack([x, a, np.cross(x, a)], 1)


def freno(D, grueso=.022, color='pinza', ang=155, trasera=False, y=-.012, depor=False, letras=None):
    """Disco ventilado con sus álabes, campana, pinza con pastillas, tornillos y latiguillo, y plato. Devuelve [(malla, acabado)…]. No gira con la rueda."""
    g = grueso / 2
    out = []
    ri = D * .60
    out.append((lathe([(ri, y + g), (ri + .003, y + g + .0004), (D - .003, y + g), (D - .0006, y + g - .0008), (D, y + g - .002), (D, y + g * .35), (D - .010, y + g * .30)], 96, angle=30), 'disco'))
    out.append((lathe([(D - .010, y - g * .30), (D, y - g * .35), (D, y - g + .002), (D - .003, y - g), (ri, y - g)], 72, angle=30), 'disco'))
    if not trasera or depor:      # álabes
        V = [box((D - .013, y, 0), (.022, g * .72, .0036), 0) for _ in range(1)][0]
        out.append((join([gira_y(V, i * 2 * np.pi / 44) for i in range(44)]), 'hierro'))
    out.append((lathe([(D - .024, y + g * .32), (D - .024, y - g * .32)], 48), 'junta'))
    if depor:                     # taladros en espiral
        T = []
        for i in range(14):
            for j, rh in enumerate((.70, .79, .88)):
                a = i * 2 * np.pi / 14 + j * .13
                T.append(gira_y(cuenco([(.0030, y + g + .0009), (.0002, y + g + .0009)], 10).move([rh * D, 0, 0]), a))
        out.append((join(T), 'junta'))
    out.append((lathe([(.030, y + .0296), (.050, y + .030), (.0555, y + .0288), (.060, y + .0245), (.062, y + g + .002), (.066, y + g + .0006), (D * .60, y + g)], 64, angle=35), 'hierro'))
    out.append((orient(lathe([(D + .006, y - g - .012), (D + .008, y - g - .006), (D * .3, y - g - .006), (.0005, y - g - .006)], 40, angle=35)), 'bajos'))
    # pinza: puente alrededor del disco
    a0, span = np.radians(ang), .052 / D * (1.15 if not trasera else .85) * (1.18 if depor else 1)
    r0, r1 = D * .66, D + .014
    sec = [(r0, g + .004), (r0, g + .022), (r0 + .003, g + .027), (r0 + .010, g + .031), (r0 + .022, g + .0325), (r1 - .016, g + .031), (r1 - .004, g + .026), (r1, g + .019), (r1, -g - .019), (r1 - .004, -g - .026), (r1 - .012, -g - .030), (r0 + .006, -g - .030), (r0, -g - .022), (r0, -g - .004), (r1 - .010, -g - .004), (r1 - .010, g + .004)]
    S = []
    ts = np.concatenate([[-1, -.985, -.95], np.linspace(-.86, .86, 11), [.95, .985, 1]])
    for t in ts:
        k_ = 1 - .10 * abs(t) ** 6 - .05 * smooth(.94, 1, abs(t))
        hu = .0045 * smooth(.42, .34, abs(abs(t) - .0)) if depor else .006 * np.exp(-(t / .5) ** 6)      # ventana central o abombado
        a = a0 + t * span
        S.append([[lerp(r0, r_, k_) * np.cos(a), y + (y_ - (hu if y_ > g + .024 and depor else -hu if y_ > g + .024 else 0)) * (1 - .10 * abs(t) ** 6), lerp(r0, r_, k_) * np.sin(a)] for r_, y_ in sec])
    S = np.array(S)
    M = grid(S, closed_v=True, angle=32, cap=3)
    out.append((orient(M), color))
    en = lambda t, r_, y_: np.array([r_ * np.cos(a0 + t * span), y + y_, r_ * np.sin(a0 + t * span)])
    for sg in (1, -1):      # pastillas y tornillos
        out.append((box(en(0, r0 + (r1 - r0) * .42, sg * (g + .0035)), (.030, .006, span * 2 * D * .62), .0015, R=np.array([[np.cos(a0), 0, -np.sin(a0)], [0, 1, 0], [np.sin(a0), 0, np.cos(a0)]])), 'hierro'))
    for t in (-.72, .72):
        out.append((cuenco([(.0002, g + .0385), (.0042, g + .0380), (.0052, g + .0365), (.0052, g + .030)], 6 if not depor else 14, angle=30).move(en(t, (r0 + r1) / 2 - .002, 0)), 'acero'))
    q = np.array([en(.2, r0 - .004, -g - .018), en(.35, r0 - .030, -g - .028), en(.1, r0 - .06, -g - .060), en(-.2, r0 - .05, -g - .10)])
    out.append((sweep(resample(q, 14), .008, .008, round_=2), 'goma'))
    if letras is not None and depor:
        V, T = letras
        T = T[:, ::-1] if 0 else T
        k_ = min(.0115, span * D * 1.15 / np.ptp(V[:, 0]))
        tg, rd = np.array([-np.sin(a0), 0, np.cos(a0)]), np.array([np.cos(a0), 0, np.sin(a0)])
        sg = -1 if (np.cross(tg, rd))[1] < 0 else 1
        p = en(0, r0 + (r1 - r0) * .50, g + .0290) + tg * sg * V[:, :1] * k_ + rd * V[:, 1:] * k_
        m = Mesh(p, np.repeat([[0, 1., 0]], len(p), 0), T)
        f = np.cross(p[T[:, 1]] - p[T[:, 0]], p[T[:, 2]] - p[T[:, 0]])[:, 1].mean()
        out.append((m if f > 0 else Mesh(m.P, m.N, m.T[:, ::-1]), 'blanco_reflex'))
    return out


LLANTA = (.215, .20)       # medida de dibujo; cada coche la estira a la suya, así una llanta se guarda una sola vez
FLANCO = (.300, .215, .20)      # lo mismo para las letras del flanco: radio, llanta y ancho


def banda(s):
    """Dibujo de la banda según época, tipo de coche y medida: 0 calle, 1 deportivo, 2 campo, 3 clásico, 4 invierno."""
    b, q = s.car['body'], s.car['dims']
    if s.c.get('banda') is not None:
        return s.c['banda']
    if q.get('clad') and s.s.R > .345 or q.get('tail') == 'pickup' or s.car.get('ad', {}).get('snorkel'):
        return 2
    if s.year < 1990:
        return 3
    return 1 if s.deportivo else 0


class Ruedas:
    def flanco(s):
        """Letras y medida del neumático, en relieve, a los dos lados de la rueda: [(malla)…] con el buje en el origen y la cara de fuera hacia +y."""
        h, r = s.s, s.rimr
        R0, r0, w0 = FLANCO
        tipo = s.banda
        T = [(-r0 + .006 - .006 + 0, 0)]
        medida = f"{int(round(h.tw * 1000 / 5) * 5)}/{int(round((h.R - r) / h.tw * 100 / 5) * 5)} R{int(round((r - .004) * 2 / .0254))}"
        out = []

        def arco(txt, g0, rad, alto, espacio=1.15, fuente='Barlow'):
            V, T = s.letras(txt, espacio, fuente)
            V = V * alto
            a = np.pi / 2 + V[:, 0] / rad + g0
            q = rad + V[:, 1]
            f = (q - r0) / (R0 - r0)
            y = w0 / 2 * np.interp(f, [.14, .35, .45, .56, .66, .8], [1.004, 1.024, 1.050, 1.056, 1.050, 1.02])
            P = lambda e: np.stack([q * np.cos(a), y + e, q * np.sin(a)], 1)
            A, B = P(.0011), P(-.0006)
            f = np.cross(A[T[:, 1]] - A[T[:, 0]], A[T[:, 2]] - A[T[:, 0]])[:, 1].mean()
            T = T if f > 0 else T[:, ::-1]
            m = len(V)
            S = [Mesh(A, np.repeat([[0, 1., 0]], m, 0), T)]
            for l in loops(T):
                l = np.array(l)
                j, e = np.roll(l, -1), len(l)
                i = np.arange(e)
                S.append(Mesh(np.concatenate([A[l], A[j], B[j], B[l]]), np.zeros((e * 4, 3)), np.concatenate([np.stack([i, i + 2 * e, i + e], 1), np.stack([i, i + 3 * e, i + 2 * e], 1)])).renormal(20))
            return join(S)
        marca = ['RODAL', 'TRAZADA', 'BARRO', 'RODAL', 'NEVADA'][tipo]
        serie = ['VIA 3', 'APEX R', 'M+S', 'CLASSIC', 'HIELO'][tipo]
        rm = r0 + (R0 - r0) * .52
        for g in (0, np.pi):
            out.append(arco(marca, g, rm, .0185, 1.25))
            out.append(arco(medida, g + 1.18, rm, .0125, 1.2))
            out.append(arco(serie, g - 1.02, rm, .0125, 1.25, 'cursiva'))
        return out

    def ruedas(s):
        h, q, r = s.s, s.rim, s.rimr
        s.banda = banda(s)
        ty, uv = neumatico(h.R, r, h.tw, 112)
        uv[:, 1] = ((s.banda if s.banda < 4 else 0) + .01 + uv[:, 1] * .98) / 4
        D, y_tapa = llanta(q, *LLANTA)
        k = np.array([r / LLANTA[0], h.tw / LLANTA[1], r / LLANTA[0]])
        esc = lambda M, k=k: Mesh(M.P * k, unit(M.N / k), M.T, M.G)
        f = (h.R - r) / (FLANCO[0] - FLANCO[1])
        kf = np.array([1, h.tw / FLANCO[2], 1])

        def flanco(M):     # del radio de dibujo al del coche: lo mismo de alto y de sitio entre llanta y banda
            d = np.hypot(M.P[:, 0], M.P[:, 2])
            esc_ = (r + (h.R - r) * .52) / (FLANCO[1] + (FLANCO[0] - FLANCO[1]) * .52)
            return Mesh(M.P * [esc_, kf[1], esc_], M.N, M.T)
        letras = [flanco(m) for m in s.flanco()]
        depor = s.deportivo
        Df = min(r - .034, .120 + (.045 if depor else .010) + max(0, r - .2) * .6)
        Dr = Df * .92
        s.via = h.W - h.tw / 2 - s.c.get('retranqueo', .022)
        FR = s.letras('FRENA', 1.2, 'cursiva')
        for e, x0 in (('F', h.axle), ('R', -h.axle)):
            c = np.array([x0, s.via, h.R])
            with s.ve('blender'):
                s.lr(f'Tire_{e}%', ty.move(c), 'Tire', uv=uv)
            for m in letras:
                with s.ve('fino'):
                    s.lr(f'Tire_{e}%', m.move(c), 'Tire', uv=np.repeat([[.005, .5]], len(m.P), 0))
            for n, L in D.items():
                for m, a in L:
                    m = esc(m).move(c)
                    if n in ('tuerca', 'valvula', 'plomo'):
                        with s.ve('fino'):
                            s.lr(f'Rim_{e}%', m, a)
                    else:
                        s.lr(f'Rim_{e}%', m, a)
            with s.rasgo('emblema_llanta', 2), s.ve('fino'):
                s.emblema(f'Rim_{e}%', c + [0, y_tapa * k[1], 0], (0, 1., 0), .0185, .0016, lado=True)
            for m, a in freno(Df if e == 'F' else Dr, .024 if e == 'F' else .014, s.c.get('pinza', 'pinza_color' if depor else 'pinza'), 160 if e == 'F' else 20, e == 'R', depor=depor, letras=FR):
                uvd = None
                if a == 'disco':        # marcas de giro: u = radio, v = vuelta
                    qq, Dd = np.hypot(m.P[:, 0], m.P[:, 2]), Df if e == 'F' else Dr
                    uvd = ac.en_tesela('disco', np.clip((qq / Dd - .6) / .4, .01, .99), .5 + .45 * np.sin(np.arctan2(m.P[:, 2], m.P[:, 0])))
                s.lr(f'Brake_Disc_{e}%', m.move(c), 'Detail' if uvd is not None else a, uv=uvd)
