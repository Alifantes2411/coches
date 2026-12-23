// Mando de PS5 a fondo (WebHID): dureza de los gatillos adaptativos y los dos motores, que la Gamepad API no deja tocar juntos.
// Botones y palancas se siguen leyendo por la Gamepad API. Sin permiso, o en un navegador sin WebHID, el juego sigue con la vibración normal.
// Formato de los informes: el del controlador de Linux (hid-playstation) para el mando y los efectos de gatillo que documenta la comunidad.
const SONY = 0x054c, MODELS = [0x0ce6, 0x0df2]; // DualSense y DualSense Edge
const FILTERS = MODELS.map(productId => ({ vendorId: SONY, productId })), GAP = 15, REPEAT = 900; // ms entre envíos y repetición por si se pierde uno
const OFF = 0x05, RESIST = 0x21, BUZZ = 0x26, RIGHT = 10, LEFT = 21; // modos de gatillo y sitio de cada uno en el informe
export const BRAKE = LEFT, GAS = RIGHT;
const TABLE = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? c >>> 1 ^ 0xedb88320 : c >>> 1; TABLE[i] = c; }
const SEED = (() => { let c = 0xffffffff; for (const b of [0xa2, 0x31]) c = c >>> 8 ^ TABLE[(c ^ b) & 255]; return c; })(); // cabecera que entra en la suma pero no viaja en los datos
const crc = (D, n) => { let c = SEED; for (let i = 0; i < n; i++) c = c >>> 8 ^ TABLE[(c ^ D[i]) & 255]; return (c ^ 0xffffffff) >>> 0; };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

export class DualSense {
  constructor(hid = globalThis.navigator?.hid) {
    this.hid = hid; this.dev = null; this.bt = false; this.busy = false; this.sent = 0; this.seq = 0; this.dirty = false; this.fails = 0; this.note = '';
    this.body = new Uint8Array(47); this.last = new Uint8Array(47); this.usb = new Uint8Array(47); this.air = new Uint8Array(77); // común, lo último enviado y los dos envoltorios
    this.done = () => { this.busy = false; this.fails = 0; if (this.stopping) { this.stopping = false; this.write(performance.now()); } }; this.fail = () => { this.busy = false; if (++this.fails > 20) this.drop(); };
    this.clear(); if (!hid) return; hid.addEventListener?.('connect', e => { if (!this.dev) this.open(e.device); }); hid.addEventListener?.('disconnect', e => { if (e.device === this.dev) this.drop(); }); this.find();
    globalThis.addEventListener?.('pagehide', () => this.release()); globalThis.addEventListener?.('blur', () => this.release());
  }
  get on() { return !!this.dev; }
  get status() { return this.dev ? `Activos por ${this.bt ? 'Bluetooth' : 'cable USB'}` : !this.hid ? 'Este navegador no puede: usa Chrome, Edge o el programa instalado' : this.note || 'Pulsa aquí con el ratón para activarlos'; }
  /** Mandos a los que ya se dio permiso (en el programa instalado, cualquiera que se conecte). */
  async find() { try { for (const d of await this.hid.getDevices()) if (this.match(d) && await this.open(d)) return true; } catch { } return false; }
  match(d) { return d?.vendorId === SONY && MODELS.includes(d.productId); }
  /** Pide permiso; el navegador exige que venga de un clic o de una tecla. */
  async ask() { if (this.dev || !this.hid || await this.find()) return this.on; try { const L = await this.hid.requestDevice({ filters: FILTERS }); for (const d of L) if (await this.open(d)) return true; this.note = L.length ? 'No se ha podido abrir. Cierra Steam o DS4Windows y prueba otra vez' : 'No se ha elegido ningún mando. Conéctalo y pulsa otra vez'; } catch (e) { this.note = e?.name === 'SecurityError' ? 'Hazlo con el ratón o con Intro: el mando no puede dar el permiso' : 'No se ha podido abrir el mando'; } return false; }
  async open(d) {
    if (!this.match(d)) return false; const has = id => d.collections?.some(c => c.outputReports?.some(r => r.reportId === id)); if (!has(0x02) && !has(0x31)) return false; // un mando ofrece varias interfaces y solo una mueve motores
    try { if (!d.opened) await d.open(); this.bt = !has(0x02); if (this.bt) await d.receiveFeatureReport(0x05).catch(() => { }); /* por Bluetooth arranca en modo reducido hasta que se lee su calibración */ this.dev = d; this.busy = false; this.fails = 0; this.note = ''; this.clear(); this.write(performance.now()); return true; } catch { return false; }
  }
  drop() { this.dev = null; this.busy = false; this.note = 'Mando desconectado. Conéctalo y pulsa aquí'; }
  clear() { this.body.fill(0); this.body[0] = 0x0f; /* vibración compatible, motores y los dos gatillos */ this.body[RIGHT] = this.body[LEFT] = OFF; }

  // ---------- efectos: cada gatillo tiene 10 zonas a lo largo de su recorrido y 8 fuerzas ----------
  /** Zonas activas desde `from`, con fuerza de `a` a `b` (0..8) hasta el fondo; tres bits por zona. */
  zones(side, mode, from, a, b) {
    const B = this.body; let on = 0, lo = 0, hi = 0; for (let i = from; i < 10; i++) { const s = Math.round(clamp(a + (b - a) * (i - from) / Math.max(1, 9 - from), 0, 8)); if (s < 1) continue; on |= 1 << i; if (i < 5) lo |= s - 1 << i * 3; else hi |= s - 1 << (i - 5) * 3; }
    for (let i = 1; i < 11; i++) B[side + i] = 0; if (!on) { B[side] = OFF; return false; }
    B[side] = mode; B[side + 1] = on & 255; B[side + 2] = on >> 8; B[side + 3] = lo & 255; B[side + 4] = lo >> 8 & 127 | (hi & 1) << 7; B[side + 5] = hi >> 1 & 255; B[side + 6] = hi >> 9 & 63; return true; // 30 bits seguidos: 15 de las cinco primeras zonas y 15 de las demás
  }
  /** Muelle duro: el dedo tiene que hacer fuerza. */
  resist(side, from, a, b) { this.zones(side, RESIST, from, a, b); }
  /** El gatillo tiembla a `hz`. */
  buzz(side, from, force, hz) { if (this.zones(side, BUZZ, from, force, force)) this.body[side + 9] = clamp(Math.round(hz), 1, 255); }
  motors(low, high) { this.body[2] = Math.round(clamp(high, 0, 1) * 63) * 4; this.body[3] = Math.round(clamp(low, 0, 1) * 63) * 4; }
  /** Manda lo preparado si ha cambiado, sin atascar al mando. */
  send(now) { if (!this.dev || this.busy || now - this.sent < GAP) return; if (now - this.sent < REPEAT) { let same = true; for (let i = 0; i < 47; i++) if (this.body[i] !== this.last[i]) { same = false; break; } if (same) return; } this.write(now); }
  write(now) {
    const d = this.dev; if (!d) return; this.busy = true; this.sent = now; this.last.set(this.body); let p;
    try { if (this.bt) { const A = this.air; A[0] = this.seq << 4; this.seq = this.seq + 1 & 15; A[1] = 0x10; A.set(this.body, 2); const c = crc(A, 73); A[73] = c & 255; A[74] = c >>> 8 & 255; A[75] = c >>> 16 & 255; A[76] = c >>> 24; p = d.sendReport(0x31, A); } else { this.usb.set(this.body); p = d.sendReport(0x02, this.usb); } } catch { this.fail(); return; }
    p.then(this.done, this.fail);
  }
  /** Suelta gatillos y motores: pausa, menú, salir o cambiar de ventana. */
  release() { this.clear(); if (this.busy) this.stopping = true; else this.write(performance.now()); }
}
