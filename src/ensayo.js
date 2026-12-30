// Ensayo antes de la salida: con la pantalla de carga todavía puesta se dibuja una vez todo lo que puede aparecer en la carrera (humo, gente, conos, espejos, lo que hay al otro lado del circuito…), para que nada se prepare tarde y dé un tirón.
/** Lo ensena todo un momento, con un solo triángulo de cada cosa: así la tarjeta gráfica recibe las mallas, las texturas y los sombreadores sin apenas trabajo. `salta`: lo que no va a salir. Devuelve la función que lo deja como estaba. */
export function ensena(scene, salta = []) {
  const no = new Set(salta), O = [], G = new Map(); (function ve(o) {
    if (no.has(o)) return; O.push([o, o.visible, o.frustumCulled, o.isInstancedMesh ? o.count : -1]); if (!o.isLight) o.visible = true; o.frustumCulled = false; if (o.isInstancedMesh) o.count = Math.min(1, o.instanceMatrix.count);
    const g = o.geometry; if (g && !G.has(g)) { G.set(g, [g.drawRange.start, g.drawRange.count, g.instanceCount]); g.setDrawRange(0, 3); if (g.isInstancedBufferGeometry) g.instanceCount = 1; } for (const c of o.children) ve(c);
  })(scene);
  return () => { for (const [o, v, f, n] of O) { o.visible = v; o.frustumCulled = f; if (n >= 0) o.count = n; } for (const [g, [a, n, k]] of G) { g.setDrawRange(a, n); if (g.isInstancedBufferGeometry) g.instanceCount = k; } };
}
