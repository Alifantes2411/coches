"""Ruedas: neumático, llanta de radios o tapacubos, disco y pinza. Se dibujan con el buje en el origen, el eje en y y la cara de fuera hacia +y."""
import numpy as np
from malla import *
from chapa import tubo, aligera
from montaje import reduce
import acabados as ac


def sm(a, b, k):
    e = np.maximum(k - abs(a - b), 0) / k
    return np.minimum(a, b) - e * e * k / 4


def neumatico(R, r, w, seg=64, filas=None):
    """Perfil con talón, protector, flanco abombado y hombro. uv: u da la vuelta, v del talón interior al exterior."""
    h = w / 2
    lado = [(r - .006, .76), (r + .006, .90), (r + .014, .945), (r + .022, .955), (r + .030, .995), (r + (R - r) * .45, 1.055), (r + (R - r) * .66, 1.045), (R - .024, 1.00), (R - .012, .955), (R - .0045, .88), (R - .0010, .76)]
    if filas:                 # versión ligera: solo algunas filas del flanco (las dos últimas mandan en la textura)
        lado = [lado[i] for i in filas]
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


def llanta(q, r, w):
    """Cara de la llanta: disco abombado al que se le recortan las ventanas, con canto redondeado y fondo; más el barrilete."""
    h, rr = w / 2, r - .010
    n = q['n']
    k = r / .21                       # los dibujos están pensados para una llanta de 21 cm de radio
    y0 = h * .80
    st = 2 * np.pi / n
    crown = q.get('crown', 0)

    def dish(d):
        return y0 - .022 * smooth(rr, .05, d) + .006 * smooth(.075, .055, d) - crown * np.sin(np.minimum(1, d / rr) * np.pi)
    hub = q.get('hub', .06) * min(1, k * 1.02)
    na, nr = max(10, int(np.ceil(100 / n)) * 2), 22
    a = np.linspace(-st / 2, st / 2, na + 1)
    d = np.concatenate([[.012], np.linspace(.030, rr, nr)])
    A, Dd = np.meshgrid(a, d, indexing='ij')
    X = np.stack([Dd * np.cos(A), dish(Dd), Dd * np.sin(A)], -1)
    M = grid(X)
    if M.N[:, 1].mean() < 0:
        M = Mesh(M.P, -M.N, M.T[:, ::-1])
    # normales analíticas, iguales a los dos lados del corte entre sectores
    e = 1e-4
    d0 = np.hypot(M.P[:, 0], M.P[:, 2])
    dd = (dish(d0 + e) - dish(d0 - e)) / (2 * e)
    M.N = unit(np.stack([-dd * M.P[:, 0] / d0, np.ones(len(d0)), -dd * M.P[:, 2] / d0], 1))

    def forma(P, N=None):
        dist, ang = np.hypot(P[:, 0], P[:, 2]), np.arctan2(P[:, 2], P[:, 0])
        u, v = dist * np.cos(ang), abs(dist * np.sin(ang))
        t = np.clip((dist - .045) / (rr - .045), 0, 1)
        if q.get('cap'):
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
    cap = q.get('cap')
    M = imprint(M, lambda P, N: forma(P), lambda m: np.ones(len(m.T), bool), size=.0085, band=.002, snap=.22)
    S = M.take(forma(M.center()) < 0)
    # radio abombado (el centro sobresale un poco), con normales calculadas de la propia forma para que el reflejo salga limpio
    def alto(P):
        dist = np.hypot(P[:, 0], P[:, 2])
        y = dish(dist)
        if not cap:
            y = y - .0045 * (1 - np.clip(-forma(P) / .012, 0, 1)) ** 2 * smooth(rr, rr - .02, dist)
        return y
    S.P[:, 1] = alto(S.P)
    e = 6e-4
    dx, dz = np.array([e, 0, 0]), np.array([0, 0, e])
    S.N = unit(np.stack([-(alto(S.P + dx) - alto(S.P - dx)) / (2 * e), np.ones(len(S.P)), -(alto(S.P + dz) - alto(S.P - dz)) / (2 * e)], 1))
    tw = q.get('twist', 0)
    L = []
    for i in range(n):
        dist, ang = np.hypot(S.P[:, 0], S.P[:, 2]), np.arctan2(S.P[:, 2], S.P[:, 0])
        g = ang + i * st - tw * (dist - .10)
        dg = g - ang
        c, s_ = np.cos(dg), np.sin(dg)
        Q = np.stack([S.P[:, 0] * c - S.P[:, 2] * s_, S.P[:, 1], S.P[:, 0] * s_ + S.P[:, 2] * c], 1)
        Nn = np.stack([S.N[:, 0] * c - S.N[:, 2] * s_, S.N[:, 1], S.N[:, 0] * s_ + S.N[:, 2] * c], 1)
        L.append(Mesh(Q, Nn, S.T))
    F = join(L).weld(2e-5)
    cara, _ = panel(F, 0, .0032 if not cap else .0022, .020 if not cap else .006, back=False)
    L = [cara]
    # tapa central y tornillos
    y1 = dish(np.array([.03]))[0]
    L.append(lathe([(.0004, y1 + .009), (.018, y1 + .008), (.024, y1 + .005), (.026, y1 - .001), (.0265, y1 - .012)], 28, angle=40))
    if not cap:
        nb = 5 if n % 5 == 0 or n in (7, 14) else 6 if r > .22 else 4 if n % 2 == 0 and n != 6 else 5
        for i in range(nb):
            g = i / nb * 2 * np.pi + st / 2
            b = lathe([(.0004, y1 + .0045), (.0055, y1 + .0045), (.0075, y1 + .002), (.0075, y1 - .010)], 6, angle=30)
            L.append(b.move([np.cos(g) * .043, 0, np.sin(g) * .043]))
    # barrilete y pestaña exterior
    bar = [(r + .004, h * .845), (r + .0065, h * .90), (r + .002, h * .925), (r - .004, h * .915), (r - .010, h * .84), (r - .014, y0 - .012), (r - .017, y0 - .030), (r - .021, h * .1), (r - .022, -h * .3), (r - .012, -h * .72), (r + .002, -h * .86)]
    B = lathe(bar, 56, angle=45)
    # la cara interior del barrilete mira al eje
    c = B.center()
    f = np.cross(B.P[B.T[:, 1]] - B.P[B.T[:, 0]], B.P[B.T[:, 2]] - B.P[B.T[:, 0]])
    m = c[:, 1] < y0 - .03
    rad = c * [1, 0, 1]
    if (f[m] * rad[m]).sum(1).mean() > 0:
        B = Mesh(B.P, -B.N, B.T[:, ::-1])
    L.append(B)
    return join(L)


def freno(D, grueso=.022, color='pinza', ang=155, trasera=False, y=-.012):
    """Disco ventilado, campana, pinza y plato. Devuelve [(malla, acabado)…]. No gira con la rueda."""
    g = grueso / 2
    out = []
    out.append((lathe([(D * .60, y + g), (D - .003, y + g), (D, y + g - .002), (D, y + g * .35), (D - .010, y + g * .30)], 56, angle=30), 'disco'))
    out.append((lathe([(D - .010, y - g * .30), (D, y - g * .35), (D, y - g + .002), (D - .003, y - g), (D * .60, y - g)], 56, angle=30), 'disco'))
    out.append((lathe([(D - .006, y + g * .32), (D - .006, y - g * .32)], 40), 'junta'))
    out.append((lathe([(.0005, y + .030), (.050, y + .030), (.058, y + .026), (.062, y + g), (D * .60, y + g)], 40, angle=35), 'hierro'))
    out.append((orient(lathe([(D + .006, y - g - .012), (D + .008, y - g - .006), (D * .3, y - g - .006), (.0005, y - g - .006)], 40, angle=35)), 'bajos'))
    # pinza: puente alrededor del disco
    a0, span = np.radians(ang), .052 / D * (1.15 if not trasera else .85)
    r0, r1 = D * .66, D + .014
    sec = [(r0, g + .004), (r0, g + .024), (r0 + .010, g + .031), (r1 - .012, g + .031), (r1, g + .021), (r1, -g - .021), (r1 - .012, -g - .030), (r0 + .006, -g - .030), (r0, -g - .022), (r0, -g - .004), (r1 - .010, -g - .004), (r1 - .010, g + .004)]
    S = []
    for t in np.linspace(-1, 1, 9):
        k = 1 - .10 * abs(t) ** 4
        a = a0 + t * span
        S.append([[lerp(r0, r_, k) * np.cos(a), y + y_ * (1 - .12 * abs(t) ** 6), lerp(r0, r_, k) * np.sin(a)] for r_, y_ in sec])
    S = np.array(S)
    M = grid(S, closed_v=True, angle=32, cap=3)
    M = orient(Mesh(M.P - M.P.mean(0), M.N, M.T, M.G)).move(S.reshape(-1, 3).mean(0) * 0 + M.P.mean(0))
    out.append((M, color))
    return out


class Ruedas:
    def ruedas(s):
        h, q = s.s, s.rim
        r = s.rimr
        niv = s.nivel
        ty, uv = neumatico(h.R, r, h.tw, (112, 40, 20)[niv], (None, [0, 3, 5, 7, 9, 10], [0, 5, 9, 10])[niv])
        if not hasattr(s, '_llanta'):
            s._llanta = llanta(q, r, h.tw)
        cara = s._llanta if not niv else reduce(s._llanta, min(1, (1, 2500, 620)[niv] / len(s._llanta.T)), False)
        depor = s.deportivo
        Df = min(r - .034, .120 + (.045 if depor else .010) + max(0, r - .2) * .6)
        Dr = Df * .92
        s.via = h.W - h.tw / 2 - s.c.get('retranqueo', .022)
        for e, x0 in (('F', h.axle), ('R', -h.axle)):
            c = np.array([x0, s.via, h.R])
            s.lr(f'Tire_{e}%', ty.move(c), 'Tire', uv=uv)
            s.lr(f'Rim_{e}%', cara.move(c), 'Rim')
            for m, a in freno(Df if e == 'F' else Dr, .024 if e == 'F' else .014, s.c.get('pinza', 'pinza_color' if depor else 'pinza'), 160 if e == 'F' else 20, e == 'R'):
                uvd = None
                if niv:
                    if niv == 2 and a != 'disco':
                        continue
                    m = reduce(m, (1, .34, .20)[niv], False)
                if a == 'disco':        # marcas de giro: u = radio, v = vuelta
                    q, D = np.hypot(m.P[:, 0], m.P[:, 2]), Df if e == 'F' else Dr
                    uvd = ac.en_tesela('disco', np.clip((q / D - .6) / .4, .01, .99), .5 + .45 * np.sin(np.arctan2(m.P[:, 2], m.P[:, 0])))
                s.lr(f'Brake_Disc_{e}%', m.move(c), 'Detail' if uvd is not None else a, uv=uvd)
