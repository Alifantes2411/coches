"""Equipamiento y juntas de cada coche: puertas, cara, zaga, llantas y remates. Medidas en metros."""
import numpy as np


def O(cx, cy, r, ry=None, n=28):
    a = np.arange(n) / n * 2 * np.pi
    return np.stack([cx + r * np.cos(a), cy + (ry or r) * np.sin(a)], 1)


PRALINE = dict(
    interior=dict(tela='#a79a86'),
    Ra=.334, aleta=(.017, .15), marcos='negro', labio_rueda=dict(h=.004, ancho=.020), pintura=dict(tipo='metalizada'),
    nervios=[dict(pts=[(-1.72, -.110), (-1.15, -.120), (-.3, -.135), (.5, -.140), (1.0, -.110), (1.45, -.060)], h=.008, arriba=.12, abajo=.055, hueco=.004, nace=.25, muere=.35),
             dict(pts=[(-.80, -.455), (-.2, -.500), (.4, -.500), (.82, -.455)], tipo='concha', h=.011, arriba=.13, abajo=.07, nace=.12, muere=.12),
             dict(zona='capo', pts=[(1.80, .30), (1.45, .30), (1.10, .36)], tipo='pliegue', h=.006, arriba=.10, abajo=.04, nace=.15, muere=.10),
             dict(zona='zaga', pts=[(0, .985), (.40, .985), (.62, .960)], h=.006, arriba=.05, abajo=.05, nace=0, muere=.12)],
    molduras=[dict(z=.455, alto=.046, grueso=.013)], tirador=dict(acabado='Paint'),
    puertas=dict(frente=[(-.06, 0), (-.010, .13), (.010, .42), (-.022, .92)], pilarB=[(-.022, 0), (-.002, .30), (-.014, 1)], r=.05, pilar=.034, bajo=.262, xa=.735, xb=-.215, xe=-1.10, xt=-1.02, ze=.60, dB=-.035, marco=.040, xq=-1.03, custodia=[(-1.135, 1.045), (-1.115, 1.29), (-1.30, 1.268), (-1.47, 1.06)], rq=.035),
    corteF=[(.15, 1.60), (.40, 1.585), (.56, 1.60), (.70, 1.63), (.80, 1.65)], capoL=[(.8, .665), (1.23, .665), (1.55, .640), (1.80, .60)],
    faro=dict(pts=[(.42, -.115), (.405, -.055), (.47, -.030), (.70, -.026), (.95, -.024), (1.13, -.026), (1.17, -.055), (1.10, -.110), (.92, -.170), (.70, -.185), (.52, -.165)], r=.045),
    tomas=[dict(pts=[(0, -.052), (.27, -.058), (.305, -.075), (.27, -.092), (0, -.086)], capo=1, r=.010, tipo='sonrisa'),
           dict(pts=[(0, .505), (.36, .50), (.47, .42), (.44, .315), (.32, .275), (0, .27)], r=.05, tipo='lamas'),
           dict(pts=O(.625, .385, .052), centro=0, r=.0, tipo='niebla')],
    luna=dict(L=.86, margen=.034), matricula={'del': .545}, emblema={'del': ('capo', 1.745, .036), 'tras': (.930, .040)}, escape=dict(r=.022),
    rotulos=[dict(t='Praline', y=-.42, z=.885, alto=.034), dict(t='1.4', y=.44, z=.885, alto=.028)], luneta=dict(pts=[(0, 1.065), (.46, 1.075), (.515, 1.115), (.485, 1.27), (.43, 1.325), (0, 1.352)], r=.05),
    piloto=dict(pts=[(.60, -.32), (.575, -.22), (.60, -.06), (.68, .015), (.80, .02), (.90, -.03), (.96, -.14), (.93, -.27), (.80, -.36), (.68, -.37)], r=.05),
    corteR=[(0, .60), (.60, .60), (.90, .625), (1.3, .64)],
    porton=dict(tipo='porton', pts=[(0, .615), (.50, .615), (.565, .67), (.60, .95), (.635, 1.04), (.60, 1.22), (.545, 1.60), (0, 1.60)], r=.03),
)
KAMINARI = dict(
    retranqueo=.004,      # la chapa va 2 cm por dentro de la ficha: el ancho lo dan las aletas
    interior=dict(tela='#2b4f9e', hilo='tapon'),
    Ra=.350, aleta=(.028, .20), marcos='negro', labio_rueda=dict(h=.006, ancho=.018), deportivo=True, llanta_acabado='oro',
    nervios=[dict(pts=[(-2.10, -.085), (-1.26, -.080), (-.3, -.092), (.6, -.094), (1.10, -.088)], h=.007, arriba=.085, abajo=.030, hueco=.004, nace=.1, muere=.30),
             dict(pts=[(-.86, -.430), (0, -.455), (.84, -.460)], h=.007, arriba=.11, abajo=.030, hueco=.003, nace=.12, muere=.12),
             dict(zona='capo', pts=[(1.92, .375), (1.4, .390), (.98, .42)], tipo='pliegue', h=.008, arriba=.06, abajo=.05, nace=.12, muere=.10),
             dict(zona='zaga', pts=[(0, .945), (.55, .945), (.70, .940)], h=.004, arriba=.03, abajo=.02, nace=0, muere=.1)],
    franjas=[dict(zonas=('lado',), modo='cintura', lim=(-.300, -.262), fin=[(-1.86, -.5), (1.60, -.5)]), dict(zonas=('lado',), modo='cintura', lim=(-.250, -.238), fin=[(-1.86, -.5), (1.60, -.5)])],
    puertas=dict(frente=[(-.035, 0), (-.004, .10), (.004, .5), (-.022, .92)], pilarB=[(.016, 0), (.010, .35), (-.012, 1)], pilar=.032, bajo=.262, xa=.730, xb=-.150, xe=-1.045, xt=-.80, ze=.60, dB=-.035, marco=.036, xq=-1.03),
    corteF=[(.15, 1.665), (.42, 1.65), (.55, 1.665), (.66, 1.74), (.75, 1.78)], capoL=[(.6, .715), (1.26, .715), (1.65, .685), (1.95, .64)],
    faro=dict(pts=[(.385, -.150), (.375, -.065), (.43, -.026), (.75, -.022), (1.02, -.020), (1.13, -.030), (1.13, -.070), (1.02, -.125), (.82, -.158), (.50, -.166)], r=.024),
    tomas=[dict(pts=[(0, -.034), (.19, -.038), (.285, -.075), (.235, -.158), (0, -.164)], capo=1, r=.014, tipo='hex'),
           dict(pts=[(0, .478), (.405, .472), (.485, .405), (.43, .232), (0, .222)], r=.018, tipo='radiador'),
           dict(pts=O(.640, .355, .088), centro=0, r=.0, tipo='niebla')],
    luna=dict(L=.84, margen=.032), matricula={'del': .470}, emblema={'del': ('frente', .585, .036, .012), 'tras': (.925, .036)}, escape=dict(r=.042, y=[-.46]),
    tirador=dict(estilo='arco'), rotulos=[dict(t='KAMINARI', y=-.40, z=.905, alto=.026), dict(t='Arashi 2.0', y=.44, z=.905, alto=.024)], luneta=dict(pts=[(0, 1.035), (.52, 1.035), (.575, 1.06), (.47, 1.27), (.43, 1.298), (0, 1.322)], r=.03),
    piloto=dict(pts=[(.47, -.265), (.465, -.085), (.49, -.055), (.90, -.050), (1.10, -.052), (1.13, -.080), (1.11, -.235), (1.06, -.270)], r=.016),
    corteR=[(0, .60), (.6, .60), (1.0, .615), (1.4, .625)],
    zaga_baja=dict(z=[(0, .338), (.40, .338), (.50, .322), (.86, .300)], acabado=4),
    traseras=[dict(pts=[(.560, .462), (.735, .470), (.752, .450), (.742, .372), (.725, .352), (.545, .352), (.530, .372), (.540, .445)], r=.014, tipo='lamas', n=3, hondo=.034),
              dict(pts=[(.055, .318), (.205, .318), (.205, .268), (.055, .268)], r=.008, tipo='niebla')],
    aderezos=dict(fins=5, faldillas=('faldilla',), ganchos=[(.340, .398)], reflectantes=[dict(pts=[(.250, .562), (.500, .560)], alto=.016)]), difusor_w=.42, difusor_z=.060,
    porton=dict(tipo='tapa', pts=[(0, .555), (.585, .545), (.625, .50), (.635, .06), (.60, -.012), (.462, -.040), (.452, -.340), (0, -.340)], r=.024),
)
CORRECAMINOS = dict(
    interior=dict(tela='#8d7352'),
    revestido=(.0, .125, 3), aderezos=dict(estribo=(.12,)), Ra=.490, archn=2.3, aleta=(.014, .16), marcos='mate', labio_rueda=dict(h=.0, ancho=.020), llanta_acabado='mate',
    nervios=[dict(pts=[(-2.58, -.115), (-1.5, -.115), (0, -.112), (1.0, -.105), (2.10, -.085)], h=.010, arriba=.075, abajo=.040, hueco=.006, nace=.06, muere=.12),
             dict(pts=[(-1.0, -.560), (-.3, -.520), (.4, -.480), (1.02, -.440)], h=.013, arriba=.17, abajo=.045, hueco=.005, nace=.06, muere=.06),
             dict(zona='capo', pts=[(2.34, .40), (1.7, .44), (1.10, .52)], tipo='pliegue', h=.016, arriba=.08, abajo=.05, hueco=.004, nace=.05, muere=.06)],
    franjas=[dict(zonas=('capo', 'techo', 'zaga', 'frente'), modo='ancho', lim=(.055, .205))],
    puertas=dict(frente=[(-.11, 0), (-.055, .10), (-.014, .30), (0, .60), (-.014, .92)], pilar=.034, bajo=.505, xa=.885, xb=-.005, xe=-.905, xt=-.80, ze=.95, dB=-.015, marco=.045, xq=-.86, r=.035),
    corteF=[(.3, 2.13), (.60, 2.12), (.80, 2.13), (1.1, 2.15)], capoL=[(.8, .800), (1.56, .820), (2.1, .800), (2.4, .77)],
    faro=dict(pts=[(.575, -.345), (.575, -.060), (.60, -.045), (1.10, -.045), (1.21, -.060), (1.19, -.16), (1.03, -.235), (.95, -.345)], r=.016),
    tomas=[dict(pts=[(0, -.052), (.535, -.052), (.555, -.075), (.545, -.345), (.50, -.385), (0, -.385)], capo=1, r=.016, tipo='malla'),
           dict(pts=[(0, .600), (.50, .600), (.55, .565), (.50, .475), (0, .470)], r=.016, tipo='lamas'),
           dict(pts=[(.66, .620), (.86, .620), (.87, .520), (.70, .500)], centro=0, r=.014, tipo='niebla2')],
    luna=dict(L=.86, margen=.034), matricula={'del': .640, 'tras': .860, 'luz': 0}, tirador=dict(estilo='grande', acabado='plastico'), paragolpes=(None, 'plastico'), escape=dict(r=.040, y=[-.62, .62]),
    emblema={'tras': (1.080, .055)}, rotulos=[dict(t='CORRECAMINOS', y=0, z=.985, alto=.060, acabado='negro')], luneta=dict(pts=[(0, 1.265), (.60, 1.265), (.64, 1.29), (.60, 1.60), (.57, 1.625), (0, 1.645)], r=.022),
    piloto=dict(pts=[(.80, -.42), (.80, -.04), (.82, -.025), (1.07, -.025), (1.09, -.05), (1.09, -.34), (1.02, -.42)], r=.014),
    corteR=[(0, .665), (.8, .665), (1.1, .68), (1.6, .70)],
    porton=dict(tipo='caja', pts=[(0, .685), (.755, .685), (.780, .71), (.780, 1.30), (0, 1.30)], r=.016),
    caja=dict(pts=[(-1.07, -.80), (-1.07, .80), (-2.565, .80), (-2.565, -.80)], fondo=.70), xaletaR=-.85,
)
EQUIPO = dict(praline=PRALINE, kaminari=KAMINARI, correcaminos=CORRECAMINOS)
