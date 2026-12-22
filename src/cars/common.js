import { smooth } from './body.js';
// Estilos de acabado compartidos por el atlas
export const ST = {
  glass: { color: '#050607', cut: 1, rough: 0.1 },
  rubber: { color: '#070708', rough: 0.75 },
  black: { color: '#0c0d0e', rough: 0.55 },
  plastic: { color: '#17181a', rough: 0.7 },
  dark: { color: '#030303', rough: 0.9 },
  chrome: { color: '#d8dadd', rough: 0.12, metal: 1 },
  paint: { color: '#000', paint: 1, rough: 0.3 },
  lampCut: { color: '#101113', cut: 1, rough: 0.1 },
};
export const bump = (d, w) => { const t = Math.abs(d) / w; return t >= 1 ? 0 : (1 - t * t) ** 2; };
export function flare(x, y, ax, cy, R, amp) {
  let r = 0; for (const s of [1, -1]) { const d = Math.hypot(x - s * ax, y - cy); r = Math.max(r, amp * smooth(R + 0.16, R + 0.005, d)); } return r;
}
// ventana: goma negra alrededor + hueco de cristal
export function windowCut(D, view, pts, seal = 0.014, o = {}) { D.fill(view, pts, ST.rubber, { grow: seal, ...o }); D.fill(view, pts, ST.glass, o); }

// tulipa trasera: rojo con zonas de intermitente y marcha atrás
export function tailLamp(D, view, pts, zones, o = {}) {
  D.fill(view, pts, { color: '#050505', rough: 0.6 }, { grow: 0.006, ...o });
  D.fill(view, pts, { color: '#7d0508', rough: 0.06, glow: 0.35 }, o);
  for (const z of zones) D.fill(view, z.pts, z.st, { ...o, ...z.o });
}
export function plate(ctxKind, c, cx, cy, w, h) {
  if (ctxKind === 'c') { c.fillStyle = '#0a0a0a'; c.fillRect(cx - w / 2 - .012, cy - h / 2 - .012, w + .024, h + .024); }
  else { c.fillStyle = ctxKind === 'p' ? 'rgb(0,0,0)' : 'rgb(0,150,0)'; c.fillRect(cx - w / 2 - .012, cy - h / 2 - .012, w + .024, h + .024); }
}
