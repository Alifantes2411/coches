// Lo guardado (partidas, ajustes y vueltas fantasma) va a un archivo del usuario. El almacén de Chromium no basta: medido con este mismo Electron, a veces se lee vacío al arrancar aunque esté en el disco, y otras pierde lo último al cerrar
const fs = require('fs'), path = require('path'), CLAVES = { 'juego-carreras': 'partida', 'juego-fantasmas': 'fantasmas' };
const vale = t => { try { const v = JSON.parse(t); return !!v && typeof v === 'object'; } catch { return false; } };
class Guardado {
  constructor(dir) { this.dir = dir; this.cola = new Map(); this.reloj = null; }
  ruta(k, fin = '') { return path.join(this.dir, CLAVES[k] + fin + '.json'); }
  /** Lo guardado con esa clave, o null. Si el archivo está estropeado, lo de la vez anterior. */
  leer(k) { if (!Object.hasOwn(CLAVES, k)) return null; if (this.cola.has(k)) return this.cola.get(k); for (const fin of ['', '-anterior']) try { const t = fs.readFileSync(this.ruta(k, fin), 'utf8'); if (vale(t)) return t; } catch { } return null; }
  /** Al arrancar: aparta una copia de cómo se quedó todo la última vez. */
  abrir() { try { fs.mkdirSync(this.dir, { recursive: true }); } catch { } for (const k in CLAVES) try { if (vale(fs.readFileSync(this.ruta(k), 'utf8'))) fs.copyFileSync(this.ruta(k), this.ruta(k, '-anterior')); } catch { } }
  /** Apunta lo nuevo y lo escribe enseguida; si llegan varios seguidos, solo el último. */
  guardar(k, t) { if (!Object.hasOwn(CLAVES, k) || typeof t !== 'string' || t.length > 5e7) return; this.cola.set(k, t); this.reloj ||= setTimeout(() => this.escribir(), 150); }
  /** Escribe lo pendiente. Primero en otro archivo y luego se cambia por el bueno: un corte a medias no estropea nada. Si algo lo impide, se intenta otra vez. */
  escribir() {
    clearTimeout(this.reloj); this.reloj = null;
    for (const [k, t] of this.cola) try { const f = this.ruta(k), n = this.ruta(k, '-nuevo'); fs.mkdirSync(this.dir, { recursive: true }); const h = fs.openSync(n, 'w'); try { fs.writeFileSync(h, t); fs.fsyncSync(h); } finally { fs.closeSync(h); } fs.renameSync(n, f); this.cola.delete(k); } catch { }
    if (this.cola.size) this.reloj = setTimeout(() => this.escribir(), 500); return !this.cola.size;
  }
}
/** Trae lo que guardaron las versiones que solo usaban el almacén de Chromium. Cada lectura es con una ventana nueva, que es lo que de verdad vuelve a leerlo. `lee(claves)` da los valores. */
const traer = async (G, lee, veces = 5) => { if (G.leer('juego-carreras')) return 0; const K = Object.keys(CLAVES); for (let i = 1; i <= veces; i++) { let V = []; try { V = await lee(K); } catch { } if (V[0] && vale(V[0])) { K.forEach((k, j) => { if (V[j]) G.guardar(k, V[j]); }); G.escribir(); return i; } } return -1; };
module.exports = { Guardado, traer, CLAVES };
