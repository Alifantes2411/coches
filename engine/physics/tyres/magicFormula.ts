/**
 * Magic Formula de Pacejka sobre deslizamiento normalizado (s = 1 en el máximo agarre):
 *   f(s) = sin( C · atan( B·s − E·(B·s − atan(B·s)) ) )
 * B no se ajusta a mano: se resuelve para que el pico caiga exactamente en s = 1.
 */
export const magic = (s: number, b: number, c: number, e: number): number => {
  const bs = b * s;
  return Math.sin(c * Math.atan(bs - e * (bs - Math.atan(bs))));
};

/** Halla B tal que C·atan(B − E(B − atan B)) = π/2. Requiere C > 1 y E < 1. */
export const solveStiffness = (c: number, e: number): number => {
  const target = Math.tan(Math.PI / (2 * c));
  let lo = 0, hi = 50;
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2;
    if (m - e * (m - Math.atan(m)) < target) lo = m; else hi = m;
  }
  return (lo + hi) / 2;
};
