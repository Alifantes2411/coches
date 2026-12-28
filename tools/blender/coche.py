"""Un coche entero: junta la chapa, la cara, las ruedas, los remates, el interior y la mecánica a partir de su ficha."""
import json, os
import numpy as np
from chapa import Chapa
from cara import Cara
from ruedas import Ruedas
from remates import Remates
from habitaculo import Habitaculo
from mecanica import Mecanica
from montaje import Montaje
from malla import Mesh, loops, resample, unit
from chapa import JUNTA

AQUI = os.path.dirname(os.path.abspath(__file__))
CAT = json.load(open(os.path.join(AQUI, 'datos/catalogo.json')))
CARROS = {c['id']: c for c in CAT['cars']}
MARCAS = CAT['brands'] if isinstance(CAT['brands'], list) else list(CAT['brands'])


class Coche(Chapa, Cara, Ruedas, Remates, Habitaculo, Mecanica, Montaje):
    def __init__(s, id, forma=None, equipo=None):
        if forma is None:
            import genera
            forma, equipo = genera.ficha(id)
        import copy
        super().__init__(forma, copy.deepcopy(equipo))
        c = s.car = CARROS[id]
        s.id, s.year = id, c['year']
        import identidad
        identidad.aplica(s)
        s.f_lamp, s.f_tail = s.viejo.f['lamp'], s.viejo.f['tail']
        r = c.get('rim') or ['kro1', .21]
        s.rim, s.rimr = {**CAT['rims'][r[0]], **s.c.get('llanta', {})}, s.c.get('llanta_r', r[1] if len(r) > 1 else .21)
        s.deportivo = s.c.get('deportivo', c['motor']['hp'] >= 190)
        s.ad = c.get('ad', {})
        s.imarca = MARCAS.index(c['brand'])
        s.plazas = s.c.get('plazas', 5)
        s.acabados = {'asiento': ('tela', s.c.get('interior', {}).get('tela', '#6d6f72')), **s.c.get('acabados', {})}
        s.estria = s.c.get('faro', {}).get('estria', 'estrias' if s.year < 1994 else 'lisa')

    def ejes_bisagra(s):
        """Eje real de cada bisagra: justo por delante del borde fijo y a ras de la chapa, para que al abrir nada se cruce."""
        s.ejes, s.topes, h = {}, {}, s.s
        for k, reg in (('F', 'puertaF'), ('R', 'puertaR')):
            if not (s.lab == reg).any():
                continue
            R = s.region(reg)
            x1 = R.P[:, 0].max()
            f = R.P[R.P[:, 0] > x1 - .06]
            y = f[:, 1].max() - .006
            q = s.c.get('aderezos', {}).get('aleta') or s.ad.get('aleta')
            if q and k == 'F' and R.P[:, 0].max() > h.axle - s.Ra - q[0]:      # si el aletín pisa la puerta, el eje sale con él: si no, al abrir se clavaría en la aleta
                y += q[1]
            s.ejes[f'Door_{k}'] = np.array([x1 + .011, y, 0.])
            s.topes[f'Door_{k}'] = 64 if k == 'F' else 66
        H = s.region('capo')
        x0 = H.P[:, 0].min()
        s.ejes['Hood'] = np.array([x0 - .012, 0, H.P[H.P[:, 0] < x0 + .30][:, 2].max() - .004])
        s.topes['Hood'] = 52
        tipo = s.c['porton']['tipo']
        T = s.region('porton', 'lunetaN') if tipo == 'porton' else s.region('porton')
        if tipo == 'caja':
            z0 = T.P[:, 2].min()
            f = T.P[T.P[:, 2] < z0 + .05]
            s.ejes['Trunk_Lid'] = np.array([f[:, 0].min() + .004, 0, z0 - .008])
            s.topes['Trunk_Lid'] = 88
        else:
            x1 = T.P[T.P[:, 2] > T.P[:, 2].max() - .10][:, 0].max()
            s.ejes['Trunk_Lid'] = np.array([x1 + (.024 if tipo == 'porton' else .012), 0, T.P[T.P[:, 0] > x1 - .25][:, 2].max() + (.004 if tipo == 'porton' else -.004)])
            s.topes['Trunk_Lid'] = 78 if tipo == 'porton' else 72
        s.signo = {'Hood': -1, 'Trunk_Lid': 1 if tipo != 'caja' else -1}

    def despeja(s):
        """Los cantos y forros que giran junto a su bisagra se recortan en cilindro alrededor del eje: nada queda más cerca de él que el filo de la chapa, y así al abrir no tocan el hueco."""
        for k, reg in (('Door_F', ['puertaF']), ('Door_R', ['puertaR']), ('Hood', ['capo']), ('Trunk_Lid', ['porton', 'pilotoT'] + (['luneta', 'lunetaN'] if s.c['porton']['tipo'] == 'porton' else []))):
            if k not in s.ejes or not np.isin(s.lab, reg).any():
                continue
            pu, R = k.startswith('Door'), s.region(*reg)
            e, a, l = s.ejes[k], [0, 1] if pu else [0, 2], 2 if pu else 1     # el eje es vertical en las puertas y va de lado a lado en las tapas
            B = np.concatenate([resample(R.P[L], 2600, True) for L in loops(R.T)])
            if not pu:
                B = B[abs(B[:, 1]) > 1e-3] if (abs(B[:, 1]) > 1e-3).any() else B
            r = np.hypot(*(B[:, a] - e[a]).T)
            u = np.linspace(B[:, l].min(), B[:, l].max(), 220)
            ce = [abs(B[:, l] - v) < (u[1] - u[0]) * .55 for v in u]
            f = np.array([r[c].min() if c.any() else 0 for c in ce]) + JUNTA
            for p in [q for q in s.parts if q == k or q in (k + 'L', k + 'R')]:
                L = s.parts[p]
                for i, (m, *resto) in enumerate(L):
                    if resto[3] in ('cara', 'herraje'):
                        continue
                    q = m.P * [1, -1 if p.endswith('R') and pu else 1, 1]
                    d = q[:, a] - e[a]
                    rr = np.hypot(*d.T)
                    # solo lo que cuelga por dentro del eje; lo que ya está por fuera se aparta solo al girar
                    falta = np.interp(abs(q[:, l]) if not pu else q[:, l], u, f) + .001 - rr
                    x = (falta > 0) & (rr > 1e-4) & (d[:, 1] < 0 if k != 'Trunk_Lid' or s.signo[k] == 1 else d[:, 0] > 0)
                    if not x.any() or falta[x].max() < .0004:
                        continue
                    n = d[x] / rr[x][:, None]
                    q[np.ix_(x, a)] += n * falta[x][:, None]
                    L[i] = (Mesh(q * [1, -1 if p.endswith('R') and pu else 1, 1], m.N, m.T, m.G), *resto)

    def abre(s, parte, giros):
        """Punto y giro de una pieza para una apertura 0..1. Los cristales y retrovisores van con su puerta."""
        from malla import rot
        dueño = s.dueño(parte)
        if dueño not in giros:
            return None
        if dueño.startswith('Door'):
            k, sg = dueño[:6], 1 if dueño.endswith('L') else -1
            return s.ejes[k] * [1, sg, 1], rot((0, 0, 1), -sg * s.topes[k] * giros[dueño])
        return s.ejes[dueño], rot((0, 1, 0), s.signo[dueño] * s.topes[dueño] * giros[dueño])

    def dueño(s, parte):
        if parte in ('Glass_FL', 'Glass_FR', 'Glass_RL', 'Glass_RR'):
            return 'Door_' + parte[-2:]
        if parte.startswith('SideMirror'):
            return 'Door_F' + parte[-1]
        if parte == 'Glass_Rear' and s.c['porton']['tipo'] == 'porton':
            return 'Trunk_Lid'
        return parte

    def fuera(s, parte):
        """Hacia dónde se aparta cada pieza en la vista explotada."""
        d = s.dueño(parte)
        if d in ('Chassis_Core',):
            return (0, 0, 0)
        if d == 'Interior' or parte == 'Steering_Wheel':
            return (0, 0, 1.15)
        if d == 'Engine':
            return (0, 0, .55)
        P = np.concatenate([q['P'] for q in s.piezas[parte].values()])
        c = (P.min(0) + P.max(0)) / 2
        lado = np.sign(c[1]) if abs(c[1]) > .2 else 0
        v = {'Hood': (.35, 0, .75), 'Trunk_Lid': (-.6, 0, .45), 'Bumper_Front': (.75, 0, -.05), 'Bumper_Rear': (-.75, 0, -.05), 'Grille_Insert': (1.15, 0, .15), 'Glass_Windshield': (.35, 0, .95), 'Glass_Rear': (-.35, 0, .85), 'Glass_Quarter': (-.2, 0, .5)}.get(parte)
        if v:
            return v
        if parte.startswith('Headlight'):
            return (.95, lado * .30, .25)
        if parte.startswith('Taillight'):
            return (-.95, lado * .30, .25)
        if parte.startswith('Fender'):
            return (.30 * np.sign(c[0]), lado * .55, .10)
        if parte.startswith('SideMirror'):
            return (.15, lado * 1.15, .25)
        if parte.startswith('Glass'):
            return (0, lado * .95, .40)
        if parte.startswith('Door'):
            return (0, lado * .75, 0)
        k = {'Tire': 1.35, 'Rim': 1.05, 'Brake': .62}.get(parte.split('_')[0], .5)
        return (0, lado * k, 0)

    def construye(s, ao=True):
        s.cut()
        s.ejes_bisagra()
        g = lambda n: setattr(s, '_grupo', n)
        g('piel'), s.carroceria()
        s.superficies()
        g('optica'), s.faros(), s.pilotos()
        g('detalle'), s.tomas(), s.traseras()
        g('rueda'), s.ruedas()
        g('detalle'), s.remates()
        s._mete, s._libra = .030, True
        g('interior'), s.habitaculo()
        s._mete = .012
        g('motor'), s.mecanica()
        s._mete, s._libra = None, False
        g('herraje'), s.herrajes()
        s.despeja()
        s.monta()
        if ao:
            s.oclusion()
        return s
