// Pasa el catálogo del juego (fichas, marcas, caras, llantas y medidas) a datos/catalogo.json, de donde lo lee el generador de Blender:  node tools/run.mjs blender/hace_catalogo
import fs from 'node:fs'; import { CARS } from '../../src/cars/inventados/datos.js'; import { BRANDS } from '../../src/cars/inventados/marcas.js'; import { FACE, RIMS } from '../../src/cars/inventados/caras.js'; import { BODY, frame } from '../../src/cars/inventados/cuerpos.js';
const file = 'tools/blender/datos/catalogo.json', old = JSON.parse(fs.readFileSync(file)), was = Object.fromEntries(old.cars.map(c => [c.id, JSON.stringify(c)]));
const cars = CARS.map(c => ({ ...c, dims: frame({ ...BODY[c.body], ...c.g }) })); // los rasgos que dependen de la cara los suma el generador
const odd = cars.filter(c => was[c.id] && JSON.stringify(JSON.parse(JSON.stringify(c))) !== was[c.id]).map(c => c.id), fresh = cars.filter(c => !was[c.id]).map(c => c.id);
fs.writeFileSync(file, JSON.stringify({ cars, brands: BRANDS, face: FACE, rims: RIMS, body: BODY })); console.log(cars.length, 'coches; nuevos:', fresh.join(' ') || 'ninguno', '; cambian:', odd.join(' ') || 'ninguno');
