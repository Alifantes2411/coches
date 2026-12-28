// Opciones gráficas: lo guardado se limpia, cada una cambia lo suyo, el límite de fotogramas reparte bien y el piloto de lejos pesa poco sin deformarse.
import * as THREE from 'three';
import { GRAF0, GRAFICOS, cleanGraf, mezcla, ritmo } from '../src/graficos.js';
import { ligera } from '../src/lejos.js';
let bad = 0; const ok = (n, v, t = '') => { console.log(v ? 'ok   ' : 'FALLO', n, v ? '' : t); if (!v) bad++; }, same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
ok('una partida vieja, sin opciones, queda en automático', same(cleanGraf(undefined), GRAF0) && same(cleanGraf(null), GRAF0));
ok('lo que no existe se descarta y lo demás se conserva', same(cleanGraf({ aa: 'raro', escala: .67, fps: 7, otra: 1 }), { ...GRAF0, escala: .67 }));
ok('cada valor de la lista se guarda tal cual', GRAFICOS.every(o => o.list.every(([v]) => cleanGraf(JSON.parse(JSON.stringify({ [o.k]: v })))[o.k] === v)));
const q = { samples: 4, taa: 1, ratio: 1.5, aniso: 16, live: 1, grass: 1, relief: 2, fine: 1 };
ok('en automático no cambia nada de la calidad', same(mezcla(q, GRAF0), q));
for (const [k, v] of [['aa', 'smaa'], ['escala', .5], ['relieve', 0], ['suelos', 1], ['filtro', 2], ['sombras', 1024], ['hierba', .18], ['objetos', 0], ['vivos', 0]]) ok(`«${k}» cambia algo y no toca la calidad de partida`, !same(mezcla(q, { ...GRAF0, [k]: v }), q) && q.samples === 4 && q.grass === 1);
ok('cada opción tiene explicación para cada valor', GRAFICOS.every(o => typeof o.note === 'string' || o.list.every(([v]) => o.note[v])));
for (const [hz, fps, want] of [[60, 30, 30], [144, 60, 60], [144, 30, 30], [60, 60, 60], [60, 120, 60], [120, 0, 120]]) { const t = ritmo(); let n = 0; for (let i = 0; i < hz * 10; i++) if (t(i * 1000 / hz + (i % 3) * .2, fps)) n++; ok(`pantalla de ${hz} Hz con límite ${fps || 'quitado'}: ${want} por segundo`, Math.abs(n / 10 - want) < want * .03, n / 10); }
{ const g = new THREE.SphereGeometry(.15, 160, 120).toNonIndexed(), n = g.attributes.position.count; for (const [k, z] of [['aC', 3], ['skinIndex', 4]]) g.setAttribute(k, new THREE.BufferAttribute(new Uint8Array(n * z), z)); for (let i = 0; i < n; i++) if (g.attributes.position.getY(i) > 0) g.attributes.skinIndex.setX(i, 3); g.computeBoundingSphere();
  const f = ligera(g), t0 = n / 3, t1 = f.index.count / 3; ok('de lejos, menos de la quinta parte de triángulos', t1 > 50 && t1 < t0 / 5, `${t0} a ${t1}`); f.computeBoundingBox(); const s = f.boundingBox.getSize(new THREE.Vector3()); ok('y el mismo tamaño', Math.abs(s.x - .3) < .01 && Math.abs(s.y - .3) < .01, JSON.stringify(s)); ok('sin mezclar huesos', new Set(f.attributes.skinIndex.array).size === 2); }
console.log(bad ? `${bad} FALLOS` : 'TODO OK'); if (bad) process.exit(1);
