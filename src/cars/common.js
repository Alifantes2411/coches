import { smooth, lerp, table, archD } from './body.js';
// Estilos de acabado compartidos por el atlas (h = relieve en metros)
export const ST = {
  glass: { color: '#050607', cut: 1, rough: 0.1 },
  rubber: { color: '#070708', rough: 0.72, h: -.001 },
  black: { color: '#0c0d0e', rough: 0.55 },
  plastic: { color: '#17181a', rough: 0.7 },
  dark: { color: '#030303', rough: 0.95, h: -.004 },
  chrome: { color: '#d8dadd', rough: 0.12, metal: 1 },
  paint: { color: '#000', paint: 1, rough: 0.3 },
  lampCut: { color: '#8d949b', cut: 1, rough: 0.22, metal: .9 },
  amber: { color: '#d9730f', cut: 1, rough: 0.2, metal: .15 },
  seat: { color: '#050505', rough: .7, h: -.002 },
};
export const circle = (cx, cy, r, n = 40, ry = r) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos(i / n * 2 * Math.PI), cy + ry * Math.sin(i / n * 2 * Math.PI)]);
export const bump = (d, w) => { const t = Math.abs(d) / w; return t >= 1 ? 0 : (1 - t * t) ** 2; };
// contorno del paso de rueda (cerrado por abajo)
export const archPath = (A, grow = 0, y0 = .10, n = 40) => { const p = [[A.x + A.rx + grow, y0]]; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI; p.push([A.x + (A.rx + grow) * Math.cos(a), A.y + (A.ry + grow) * Math.sin(a)]); } p.push([A.x - A.rx - grow, y0]); return p; };
// anchura: planta (abajo / habitáculo) x sección medida desde la línea de cintura x hombro
export function widthOf(o) {
  const lo = table(o.plan), hi = table(o.planTop), se = table(o.sect), bl = table(o.belt), b0 = o.belt0;
  return (x, y) => {
    const yy = y > b0 - .25 ? y - (bl(x) - b0) * smooth(b0 - .25, b0 - .03, y) : y;
    let w = o.WB * lerp(lo(x), hi(x), smooth(b0 - .04, b0 + .16, yy)) * se(yy);
    const d = archD(o, x, y); w += o.flare[0] * smooth(o.flare[2], o.flare[1], d);
    const out = o.track + o.tyreW * .515 + .012; if (out > w) w += (out - w) * smooth(.36, .03, d); // la aleta siempre tapa el neumático
    if (o.extra) w += o.extra(x, y, yy); return w;
  };
}
export function windowCut(D, view, pts, seal = 0.014, o = {}) { D.fill(view, pts, ST.rubber, { grow: seal, ...o }); D.fill(view, pts, ST.glass, o); }
// tulipa trasera: rojo con nervios, zonas y borde
export function tailLamp(D, view, pts, zones, o = {}) {
  D.fill(view, pts, ST.seat, { grow: 0.0055, ...o });
  D.fill(view, pts, { color: '#780306', rough: 0.05, glow: 0.35, h: .0012 }, o);
  for (const z of zones) D.fill(view, z.pts, z.st, { ...o, ...z.o });
}
export const LENS = { red: { color: '#a00508', rough: .05, glow: 1, h: .002 }, deep: { color: '#4a0204', rough: .05, glow: .3, h: .0005 }, orange: { color: '#cf6a12', rough: .05, h: .0016 }, white: { color: '#d5d8da', rough: .05, h: .0016 }, ring: { color: '#d9a0a0', rough: .08, metal: .6, h: .0024 } };
// faro: alojamiento, cristal recortado y dibujo interior
export function headLamp(D, view, pts, inner) { const only = ['front', 'side']; D.fill(view, pts, ST.seat, { grow: 0.0055, only }); D.fill(view, pts, ST.lampCut, { only }); for (const i of inner) i.line ? D.line(view, i.line, i.w, { cut: 1, rough: .2, ...i.st }, i.o) : D.fill(view, i.pts, { cut: 1, rough: .2, ...i.st }, { only, ...i.o }); }
export const mirrorZ = p => p.map(([a, b, c]) => c ? [-a, b, c] : [-a, b]);
// puntos [x, z, y] -> coordenadas de las vistas en abanico que rodean el morro y la zaga
export const fan = p => p.map(([x, z, y, c]) => c ? [Math.atan2(z, x - 1), y, c] : [Math.atan2(z, x - 1), y]);
export const fanR = p => p.map(([x, z, y, c]) => c ? [Math.atan2(z, -.95 - x), y, c] : [Math.atan2(z, -.95 - x), y]);
export const Z0 = -0.12; // algo más allá del eje, para cerrar las formas simétricas
export const rectP = (a, b, c, d) => [[a, b, 1], [c, b, 1], [c, d, 1], [a, d, 1]];
