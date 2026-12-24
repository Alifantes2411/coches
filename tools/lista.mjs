// Todos los coches con su color y su aspecto de fábrica, para tools/carteles.mjs
import { ALL_IDS, COLORS } from '../src/catalogo.js'; import { stockLook } from '../src/aspecto.js';
console.log(JSON.stringify(ALL_IDS.map(id => ({ id, color: COLORS[id], look: stockLook() }))));
