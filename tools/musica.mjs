// Las canciones: que estén todas, que cada una tenga autor, lista y licencia, y que las que obligan a nombrar al autor salgan en los créditos del juego y del README: node tools/run.mjs musica
import fs from 'fs'; import { LISTS, SONGS, cleanList, inList } from '../src/feel/musica.js';
let bad = 0; const ok = (t, v, x = '') => { if (!v) bad++; console.log(v ? 'bien ' : 'FALLO', t, v ? '' : x); }, dir = 'src/assets/musica/', files = fs.readdirSync(dir).filter(f => f.endsWith('.ogg')).map(f => f.slice(0, -4));
ok('cada canción tiene su archivo y no sobra ninguno', files.length === SONGS.length && SONGS.every(s => files.includes(s.id)) && new Set(SONGS.map(s => s.id)).size === SONGS.length, files.filter(f => !SONGS.some(s => s.id === f)).join());
ok('ningún archivo está vacío ni pasa de 5 MB', files.every(f => { const n = fs.statSync(dir + f + '.ogg').size; return n > 3e5 && n < 5e6; }));
ok('todas tienen nombre, autor, estilo y una lista que existe', SONGS.every(s => s.name && s.author && s.style && LISTS.some(l => l[0] === s.list && l[0] !== 'todas')));
ok('todas las listas tienen canciones y «Todas» las junta', LISTS.every(([id]) => SONGS.some(s => inList(s, id))) && SONGS.every(s => inList(s, 'todas')));
ok('la lista Fiesta tiene diez', SONGS.filter(s => s.list === 'fiesta').length === 10); ok('una lista desconocida vuelve a «Todas»', cleanList('loquesea') === 'todas' && cleanList('fiesta') === 'fiesta');
const R = fs.readFileSync('README.md', 'utf8'), by = SONGS.filter(s => s.lic); ok('las de licencia CC BY dicen de dónde salen', by.length === 10 && by.every(s => /^CC BY \d\.\d$/.test(s.lic) && s.url)); ok('y el README las nombra con autor, enlace y licencia', by.every(s => R.includes(`[${s.name}](${s.url}), de ${s.author}, [${s.lic}]`)), by.filter(s => !R.includes(s.url)).map(s => s.id).join());
console.log(bad ? `${bad} FALLOS` : 'TODO OK'); process.exit(bad ? 1 : 0);
