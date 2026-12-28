"""Equipamiento y juntas de cada coche: puertas, cara, zaga, llantas y remates. Medidas en metros."""
import numpy as np


def O(cx, cy, r, ry=None, n=28):
    a = np.arange(n) / n * 2 * np.pi
    return np.stack([cx + r * np.cos(a), cy + (ry or r) * np.sin(a)], 1)


PRALINE = dict(
    Ra=.334, aleta=(.017, .15), marcos='negro', labio_rueda=dict(h=.004, ancho=.020), pintura=dict(tipo='metalizada'),
    nervios=[dict(pts=[(-1.72, -.110), (-1.15, -.120), (-.3, -.135), (.5, -.140), (1.0, -.110), (1.45, -.060)], h=.008, arriba=.12, abajo=.055, hueco=.004, nace=.25, muere=.35),
             dict(pts=[(-.80, -.455), (-.2, -.500), (.4, -.500), (.82, -.455)], tipo='concha', h=.011, arriba=.13, abajo=.07, nace=.12, muere=.12),
             dict(zona='capo', pts=[(1.80, .30), (1.45, .30), (1.10, .36)], tipo='pliegue', h=.006, arriba=.10, abajo=.04, nace=.15, muere=.10),
             dict(zona='zaga', pts=[(0, .985), (.40, .985), (.62, .960)], h=.006, arriba=.05, abajo=.05, nace=0, muere=.12)],
    puertas=dict(frente=[(-.06, 0), (-.010, .13), (.010, .42), (-.022, .92)], pilarB=[(-.022, 0), (-.002, .30), (-.014, 1)], r=.05, pilar=.034, bajo=.262, xa=.735, xb=-.215, xe=-1.10, xt=-1.02, ze=.60, dB=-.035, marco=.040, xq=-1.03, custodia=[(-1.135, 1.045), (-1.115, 1.29), (-1.30, 1.268), (-1.47, 1.06)], rq=.035),
    corteF=[(.15, 1.60), (.40, 1.585), (.56, 1.60), (.70, 1.63), (.80, 1.65)], capoL=[(.8, .665), (1.23, .665), (1.55, .640), (1.80, .60)],
    luna=dict(L=.86, margen=.034),
    luneta=dict(pts=[(0, 1.065), (.46, 1.075), (.515, 1.115), (.485, 1.27), (.43, 1.325), (0, 1.352)], r=.05),
    corteR=[(0, .60), (.60, .60), (.90, .625), (1.3, .64)],
    porton=dict(tipo='porton', pts=[(0, .615), (.50, .615), (.565, .67), (.60, .95), (.635, 1.04), (.60, 1.22), (.545, 1.60), (0, 1.60)], r=.03),
)
KAMINARI = dict(
    retranqueo=.004,      # la chapa va 2 cm por dentro de la ficha: el ancho lo dan las aletas
    interior=dict(hilo='tapon'),
    Ra=.350, aleta=(.028, .20), marcos='negro', labio_rueda=dict(h=.006, ancho=.018), deportivo=True,
    nervios=[dict(pts=[(-2.10, -.085), (-1.26, -.080), (-.3, -.092), (.6, -.094), (1.10, -.088)], h=.007, arriba=.085, abajo=.030, hueco=.004, nace=.1, muere=.30),
             dict(pts=[(-.86, -.430), (0, -.455), (.84, -.460)], h=.007, arriba=.11, abajo=.030, hueco=.003, nace=.12, muere=.12),
             dict(zona='capo', pts=[(1.92, .375), (1.4, .390), (.98, .42)], tipo='pliegue', h=.008, arriba=.06, abajo=.05, nace=.12, muere=.10),
             dict(zona='zaga', pts=[(0, .945), (.55, .945), (.70, .940)], h=.004, arriba=.03, abajo=.02, nace=0, muere=.1)],
    puertas=dict(frente=[(-.035, 0), (-.004, .10), (.004, .5), (-.022, .92)], pilarB=[(.016, 0), (.010, .35), (-.012, 1)], pilar=.032, bajo=.262, xa=.730, xb=-.150, xe=-1.045, xt=-.80, ze=.60, dB=-.035, marco=.036, xq=-1.03, custodia=[(-1.056, .985), (-.872, 1.268), (-.935, 1.272), (-1.330, .995)], rq=.016),
    corteF=[(.15, 1.665), (.42, 1.65), (.55, 1.665), (.66, 1.74), (.75, 1.78)], capoL=[(.6, .715), (1.26, .715), (1.65, .685), (1.95, .64)],
    luna=dict(L=.84, margen=.032),
    tirador=dict(estilo='arco'), luneta=dict(pts=[(0, 1.035), (.52, 1.035), (.575, 1.06), (.47, 1.27), (.43, 1.298), (0, 1.322)], r=.03),
    corteR=[(0, .60), (.6, .60), (1.0, .615), (1.4, .625)],
    porton=dict(tipo='tapa', pts=[(0, .555), (.585, .545), (.625, .50), (.635, .06), (.60, -.012), (.462, -.040), (.452, -.340), (0, -.340)], r=.024),
)
CORRECAMINOS = dict(
    revestido=(.0, .125, 3), aderezos=dict(estribo=(.12,)), Ra=.490, archn=2.3, aleta=(.014, .16), marcos='mate', labio_rueda=dict(h=.0, ancho=.020),
    nervios=[dict(pts=[(-2.58, -.115), (-1.5, -.115), (0, -.112), (1.0, -.105), (2.10, -.085)], h=.010, arriba=.075, abajo=.040, hueco=.006, nace=.06, muere=.12),
             dict(pts=[(-1.0, -.560), (-.3, -.520), (.4, -.480), (1.02, -.440)], h=.013, arriba=.17, abajo=.045, hueco=.005, nace=.06, muere=.06),
             dict(zona='capo', pts=[(2.34, .40), (1.7, .44), (1.10, .52)], tipo='pliegue', h=.016, arriba=.08, abajo=.05, hueco=.004, nace=.05, muere=.06)],
    puertas=dict(frente=[(-.11, 0), (-.055, .10), (-.014, .30), (0, .60), (-.014, .92)], pilar=.034, bajo=.505, xa=.885, xb=-.005, xe=-.905, xt=-.80, ze=.95, dB=-.015, marco=.045, xq=-.86, r=.035),
    corteF=[(.3, 2.13), (.60, 2.12), (.80, 2.13), (1.1, 2.15)], capoL=[(.8, .800), (1.56, .820), (2.1, .800), (2.4, .77)],
    luna=dict(L=.86, margen=.034), tirador=dict(estilo='grande', acabado='plastico'), paragolpes=(None, 'plastico'),
    luneta=dict(pts=[(0, 1.265), (.60, 1.265), (.64, 1.29), (.60, 1.60), (.57, 1.625), (0, 1.645)], r=.022),
    corteR=[(0, .665), (.8, .665), (1.1, .68), (1.6, .70)],
    porton=dict(tipo='caja', pts=[(0, .685), (.755, .685), (.780, .71), (.780, 1.30), (0, 1.30)], r=.016),
    caja=dict(pts=[(-1.07, -.80), (-1.07, .80), (-2.565, .80), (-2.565, -.80)], fondo=.70), xaletaR=-.85,
)
EQUIPO = dict(praline=PRALINE, kaminari=KAMINARI, correcaminos=CORRECAMINOS)
