// Cómo cuidan las gomas los pilotos rivales: con la goma pasada de temperatura, el que lee bien la carrera levanta un poco para que se enfríe y le dure; el temerario sigue apretando y la gasta antes. Sin dependencias gráficas.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Lo pasada de temperatura que va la goma que peor está: 0 en su punto, 1 fuera de su margen. */
export const pasada = v => { let w = 0; for (const t of v.sim.tyres) { const p = t.p.thermal; w = Math.max(w, (.6 * t.surfaceTemp + .4 * t.coreTemp - p.optimal) / p.range); } return clamp(w, 0, 1); };
/** Lo que cuida las gomas un carácter, de 0 a 1. */
export const mimo = M => clamp((M.wait || 0) * .6 + (M.read ?? .6) * .6 - (M.wild || 0) * .6, 0, 1);
/** × ritmo en curva. En arcade nadie cuida nada: ahí la temperatura no le quita agarre en curva al jugador, y tampoco a ellos. */
export const cuida = (v, M) => { if (v.arcade) return 1; const p = pasada(v); return p < .15 ? 1 : 1 - Math.min(.025, (p - .15) * .06) * mimo(M); };
