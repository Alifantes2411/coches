import { Curve } from '../../physics/math/curve.ts';
import { axesFromQuat, integrateQuat, quat, quatFromAxes } from '../../physics/math/quat.ts';
import { vec3 } from '../../physics/math/vec3.ts';
import { near, test } from '../harness.ts';

test('la curva pasa por sus puntos y no crea picos', () => {
  const c = new Curve([[0, 0], [1, 2], [2, 2], [3, 1]]);
  near(c.at(1), 2, 1e-12); near(c.at(1.5), 2, 1e-12); near(c.at(9), 1, 0);
});
test('cuaternión: girar 90° sobre Y lleva delante a la izquierda', () => {
  const q = quat(), f = vec3(), u = vec3(), r = vec3();
  for (let i = 0; i < 1000; i++) integrateQuat(q, 0, Math.PI / 2, 0, 0.001);
  axesFromQuat(q, f, u, r); near(f.z, -1, 1e-4); near(r.x, 1, 1e-4);
  const p = quat(); quatFromAxes(p, f, u, r); near(Math.abs(p.y * q.y + p.w * q.w), 1, 1e-9);
});
