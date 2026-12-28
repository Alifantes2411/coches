"""Genera coches por lotes. Cada coche va por pasos (construir, comprobar y, si se pide, dibujar) y un fallo se apunta en el registro sin parar el resto.

uso: python lote.py id [id…] [--sin-ao] [--vistas f34,r34,lado] [--blend] [--solo-render] [--res 760x420] [--parte i/n]
Deja <id>.pkl en la carpeta temporal y apunta en modelos/registro.json. Después, `comun.py` escribe los .glb de todos a la vez, porque lo que se repite se guarda una sola vez."""
import fcntl, json, os, pickle, subprocess, sys, time, traceback
import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
RAIZ = os.path.dirname(os.path.dirname(AQUI))
SALIDA = os.path.join(RAIZ, 'modelos/coches')
REG = os.path.join(RAIZ, 'modelos/registro.json')


def apunta(id, **k):
    """Registro común, con candado: puede haber dos procesos a la vez."""
    with open(REG + '.lock', 'w') as L:
        fcntl.flock(L, fcntl.LOCK_EX)
        R = json.load(open(REG)) if os.path.exists(REG) else {}
        R[id] = {**(R.get(id) or {}), **k}
        json.dump(dict(sorted(R.items())), open(REG + '.tmp', 'w'), ensure_ascii=False, indent=0)
        os.replace(REG + '.tmp', REG)


def guarda(k, f):
    d = dict(k.__dict__)
    for a, b in list(d.items()):
        if a in ('parts', 'M', '_piel', '_kd', 'costado', 'capoP', 'frenteP', 'zagaP', 'techoP', '_tapa', 'f', 'wuv', 'kuv'):
            d.pop(a)
            continue
        try:
            pickle.dumps(b)
        except Exception:
            d.pop(a)
    pickle.dump(d, open(f, 'wb'))


def carga(f):
    from coche import Coche
    k = Coche.__new__(Coche)
    k.__dict__.update(pickle.load(open(f, 'rb')))
    return k


def coche(id, tmp, ao=True, vistas=(), blend=False, res=(760, 420), solo_render=False, muestras=12):
    from coche import Coche
    import comprueba
    paso, t0 = 'construir', time.time()
    try:
        f = os.path.join(tmp, id + '.pkl')
        if solo_render and os.path.exists(f):
            k = carga(f)
        else:
            k = Coche(id).construye(ao=ao)
            guarda(k, f)
            paso = 'comprobar'
            r = comprueba.todo(k)
            graves = {a: [q for q in L if q[0] >= .3 and q[2] > 40] for a, L in r['aperturas'].items()}
            avisos = dict(cajas=r['cajas'], rasgos=r['rasgos'], faltan=r['faltan'], medidas=r['medidas'], mallas={a: b for a, b in r['mallas'].items() if b['raros'] or b['reves'] > .03 * b['de'] and b['area'] > .01}, aperturas={a: q for a, q in graves.items() if q})
            avisos = {a: b for a, b in avisos.items() if b}
            apunta(id, estado='fallo' if r['cajas'] or r['faltan'] else 'con avisos' if avisos else 'construido',          # una pieza fuera de su sitio es un fallo, no un aviso
                   avisos=avisos, error=None, paso='comprobar', triangulos=k.tris(), rasgos=len(k.rasgos), segundos=round(time.time() - t0, 1))
            print(id, 'ok', round(time.time() - t0, 1), 's', k.tris(), 'triángulos', json.dumps(avisos), flush=True)
        if blend:
            paso = 'blend'
            import exporta
            os.makedirs(os.path.join(RAIZ, 'modelos/blend'), exist_ok=True)
            exporta.blend(k, os.path.join(RAIZ, 'modelos/blend', id + '.blend'))
        if vistas:
            paso = 'dibujar'
            import escena
            from estudio import scene, shoot
            scene(res, muestras, 1.7)
            escena.suelta(k, {}, 0)
            z = max(1., (k.s.F - k.s.B) / 4.35)
            for v in vistas:
                shoot(os.path.join(tmp, f'{id}_{v}.png'), v, z)
        return True
    except Exception as e:
        apunta(id, estado='fallo', paso=paso, error=f'{type(e).__name__}: {e}'[:400])
        print(id, 'FALLO en', paso, flush=True)
        traceback.print_exc()
        return False


if __name__ == '__main__':
    A = sys.argv[1:]
    op = lambda n, d=None: A[A.index(n) + 1] if n in A else d
    con = ('--vistas', '--res', '--parte', '--tmp', '--muestras')
    ids = [a for i, a in enumerate(A) if not a.startswith('--') and (i == 0 or A[i - 1] not in con)]
    if op('--parte'):
        i, n = map(int, op('--parte').split('/'))
        ids = ids[i - 1::n]
    tmp = op('--tmp', os.path.join(os.environ.get('TMPDIR', '/tmp'), 'coches'))
    os.makedirs(tmp, exist_ok=True)
    mal = [i for i in ids if not coche(i, tmp, ao='--sin-ao' not in A, vistas=[v for v in (op('--vistas') or '').split(',') if v], blend='--blend' in A, res=tuple(map(int, op('--res', '760x420').split('x'))), solo_render='--solo-render' in A, muestras=int(op('--muestras', 12)))]
    if mal:
        print('con fallo:', mal)
