import { smooth, lerp, table, archD } from './body.js';
export const circle = (cx, cy, r, n = 40, ry = r) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos(i / n * 2 * Math.PI), cy + ry * Math.sin(i / n * 2 * Math.PI)]);
// contorno del paso de rueda (cerrado por abajo)
export const archPath = (A, grow = 0, y0 = .10, n = 40) => { const p = [[A.x + A.rx + grow, y0]]; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI; p.push([A.x + (A.rx + grow) * Math.cos(a), A.y + (A.ry + grow) * Math.sin(a)]); } p.push([A.x - A.rx - grow, y0]); return p; };
// anchura: planta (abajo / habitáculo) x sección medida desde la línea de cintura x hombro
export function widthOf(o) {
  const lo = table(o.plan), hi = table(o.planTop), se = table(o.sect), bl = table(o.belt), b0 = o.belt0;
  return (x, y) => {
    const yy = y > b0 - .25 ? y - (bl(x) - b0) * smooth(b0 - .25, b0 - .03, y) : y;
    let w = o.WB * lerp(lo(x), hi(x), smooth(b0 - .04, b0 + .16, yy)) * se(yy);
    const d = archD(o, x, y); w += o.flare[0] * smooth(o.flare[2], o.flare[1], d);
    const out = o.track + o.tyreW * .515 + .012; if (out > w) w += (out - w) * smooth(o.archOut ?? .36, .03, d); // la aleta siempre tapa el neumático
    if (o.extra) w += o.extra(x, y, yy); return w;
  };
}
// puntos [x, z, y] -> coordenadas de las vistas en abanico que rodean el morro y la zaga
export const fan = p => p.map(([x, z, y, c]) => c ? [Math.atan2(z, x - 1), y, c] : [Math.atan2(z, x - 1), y]);
export const fanR = p => p.map(([x, z, y, c]) => c ? [Math.atan2(z, -.95 - x), y, c] : [Math.atan2(z, -.95 - x), y]);
export const Z0 = -0.12; // algo más allá del eje, para cerrar las formas simétricas
export const rectP = (a, b, c, d) => [[a, b, 1], [c, b, 1], [c, d, 1], [a, d, 1]];
