// Hace MAPA.md, el índice del código: qué es cada archivo y qué exporta. Lo rehace `npm run build`; con --comprueba solo avisa si está viejo (lo usa npm test)
import { execFileSync } from 'node:child_process'; import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'; import { dirname, join } from 'node:path'; import { fileURLToPath } from 'node:url';
const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..'), lee = f => readFileSync(join(RAIZ, f), 'utf8');
/** Por dónde se empieza según lo que se quiera tocar. Es lo único que se escribe a mano. */
const TEMAS = [
  ['Arranque, bucle del juego, cámaras, partida guardada', 'src/main.js, src/guardado.js, escritorio/guardado.cjs'],
  ['Menús y marcador (qué se pinta y cómo se navega)', 'src/ui.js, src/ui-*.js, src/index.html (estilos), src/input.js (mando y teclado)'],
  ['Portada, opciones, torneos sueltos, galería de circuitos', 'src/ui-inicio.js, src/ui-pasos.js, src/torneos.js'],
  ['Modo carrera: reglas, dinero, licencias, semana', 'src/carrera.js, src/limites.js (qué coches entran en sueltas, torneos y retos), src/tareas.js, src/oficio.js, src/calendario.js, src/temporada.js'],
  ['Modo carrera: pantallas', 'src/ui-hub.js, src/ui-carrera.js, src/ui-semana.js, src/ui-previa.js, src/ui-datos.js'],
  ['Rivales, clasificación mundial, puntos', 'src/mundo.js, src/historia.js, src/enemigo.js, src/numeros.js, src/valoracion.js'],
  ['Fama, prensa y patrocinadores', 'src/fama.js, src/entrevistas.js, src/patrocinio.js, src/patros.js (marcas), src/logos.js, src/anuncios-patro.js, src/cars/vinilos-equipo.js, src/ui-patro.js'],
  ['Pruebas de fuera de la pista (taller, actos, regateo, radio…)', 'src/oficio.js y src/pruebas.js (reglas), src/tareas.js (cuándo salen y qué pagan), src/ui-faena.js y src/ui-pruebas.js (pantallas), tools/ver-pruebas.mjs (fotos)'],
  ['Noticias, llamadas y semanas especiales', 'src/prensa.js, src/llamadas.js y src/ui-llamadas.js, src/semanas.js'],
  ['Equipo contratado, consejos, radio y correo', 'src/plantilla.js (puestos y ventajas), src/personal.js, src/consejos.js, src/radio.js, src/correo.js, src/ui-equipo.js, src/ui-correo.js'],
  ['Piezas, tuning, precios y grados', 'src/tienda.js, src/ui-taller.js, src/parts.js, src/aspecto.js, src/grados.js, src/escaparate.js'],
  ['Averías, recambios y neumáticos', 'src/almacen.js, src/mantenimiento.js, src/workshop.js, src/ui-almacen.js, src/tyres.js'],
  ['Carrera: parrilla, salida, IA, adelantamientos', 'src/race.js, src/line.js, src/drivers.js'],
  ['Física del coche', 'engine/ (engine/README.md), src/vehicle.js, src/conduccion.js, src/feel/'],
  ['Imagen final: color, resplandor, desenfoque, calidades y opciones gráficas', 'src/post.js, src/graficos.js, src/INFORME-IMAGEN.md, src/light.js, src/themes.js'],
  ['Efectos: humo, chispas, lluvia, rebufo', 'src/fx.js, src/rain.js, src/estela.js, src/agua.js'],
  ['Coches de Blender: cargar, pintar, romper', 'src/cars/coche-juego.js, coche3d.js, destruccion.js, deforma3d.js, materiales3d.js, archivos3d.js'],
  ['Coches de Blender: hacerlos', 'tools/blender/ (lote.py construye, comun.py exporta, comprueba.py revisa), modelos/ESTADO.md, modelos/registro.json'],
  ['Coches de siempre y tuning en 3D', 'src/cars/car.js, src/cars/paint.js, src/cars/tuning.js, src/cars/vinilos.js, src/cars/inventados/'],
  ['Circuitos, paisajes y ciudades', 'src/trackdata.js, src/world.js, src/ground.js, src/paisaje.js, src/zonas.js, src/ciudad.js, src/ciudades.js, src/monumentos.js'],
  ['Sonido y música', 'src/feel/, src/musica'],
  ['Construir, instalador y versión', 'build.mjs, tools/version.mjs, tools/escritorio.mjs, escritorio/, .github/workflows/instalador.yml'],
  ['Pruebas', 'package.json (npm test), tools/run.mjs, tools/e2e.mjs, tools/play.mjs, tools/probar-instalador.mjs'],
];
const lista = d => { const out = []; for (const e of readdirSync(join(RAIZ, d), { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) { const f = `${d}/${e.name}`; if (e.isDirectory()) { if (!/^(assets|recursos|texturas|datos|coches|__pycache__|musica)$/.test(e.name)) out.push(...lista(f)); } else if (/\.(js|mjs|cjs|ts|py)$/.test(e.name)) out.push(f); } return out; };
const corta = (s, n) => s.length > n ? s.slice(0, n).replace(/\s+\S*$/, '') + '…' : s;
const que = (f, t) => { const L = t.split('\n').slice(0, 12).join('\n'), m = f.endsWith('.py') ? /^\s*"""([^\n"]+)/m.exec(L) || /^#\s*([^\n]+)/m.exec(L) : /\/\*\*\s*([^\n]*?)\s*(?:\*\/|$)/m.exec(L.split('\n')[0]) || /^\s*\/\/\s*([^\n]+)/m.exec(L); return corta((m?.[1] || '').trim(), 190); };
const saca = (f, t) => { const S = new Set(); if (f.endsWith('.py')) for (const m of t.matchAll(/^(?:def|class) (\w+)/gm)) S.add(m[1]); else { for (const m of t.matchAll(/^export (?:default )?(?:async )?(?:function\*?|class|const|let|type|interface|enum) (\w+)/gm)) S.add(m[1]); for (const m of t.matchAll(/^export \{([^}]*)\}(?! from)/gm)) for (const n of m[1].split(',')) S.add(n.trim().split(/\s+as\s+/).pop()); } if (!S.size && /^src\/main/.test(f)) for (const m of t.matchAll(/^(?:async )?function (\w+)/gm)) S.add(m[1]); return [...S].filter(Boolean); };
export function mapa() {
  const out = ['# Mapa del código', '', 'Lo hace `node tools/mapa.mjs` (y cada `npm run build`): no se edita a mano. Para no leerlo entero: mira la tabla y luego `grep` de lo que busques, o `node tools/busca.mjs texto`.', '', '## Por dónde empezar', '', '| Quiero cambiar… | Está en |', '|---|---|', ...TEMAS.map(([a, b]) => `| ${a} | ${b} |`)];
  for (const [d, n] of [['src', 'El juego'], ['engine', 'Motor de física'], ['escritorio', 'Programa de Windows'], ['tools', 'Herramientas y pruebas']]) { out.push('', `## ${n} (\`${d}/\`)`, ''); for (const f of lista(d)) { const t = lee(f), E = saca(f, t), q = que(f, t); out.push(`- \`${f}\` ${t.split('\n').length} l.${q ? ` ${q}` : ''}${E.length ? ` **Tiene:** ${corta(E.join(', '), f === 'src/main.js' ? 1500 : 260)}` : ''}`); } }
  return out.join('\n') + '\n';
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const m = mapa(), f = join(RAIZ, 'MAPA.md'), sin = s => s.replace(/` \d+ l\./g, '`'), viejo = !existsSync(f) || sin(readFileSync(f, 'utf8')) !== sin(m); if (process.argv.includes('--comprueba')) { console.log(viejo ? 'FALLO MAPA.md está viejo: node tools/mapa.mjs' : 'TODO OK, MAPA.md al día'); process.exit(viejo ? 1 : 0); } writeFileSync(f, m); console.log(`MAPA.md: ${m.split('\n').length} líneas, ${(m.length / 1024).toFixed(0)} KB`); }
