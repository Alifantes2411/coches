// Actualiza el programa desde las versiones publicadas en GitHub: mira cuál es la última, la baja, comprueba que es el archivo original y abre su instalador
const fs = require('fs'), path = require('path'), { createHash } = require('crypto'), { spawn } = require('child_process');
const REPO = 'Alifantes2411/coches-descargas', NOMBRE = 'Coches-Instalador.exe', VALE = /^(?:Coches|The-Last-Tenth-\d+\.\d+\.\d+)-Instalador\.exe$/, nums = v => String(v).replace(/^v/i, '').split('.').map(n => parseInt(n, 10) || 0);
/** ¿Es `a` posterior a `b`? Compara número a número: 1.10.0 es posterior a 1.9.0. */
const posterior = (a, b) => { const A = nums(a), B = nums(b); for (let i = 0; i < 3; i++) if ((A[i] || 0) !== (B[i] || 0)) return (A[i] || 0) > (B[i] || 0); return false; };
class Actualizador {
  /** version: la instalada · dir: carpeta temporal propia · fetch: el de Electron, que respeta el proxy del equipo · api: solo la cambian las pruebas */
  constructor({ version, dir, fetch, pausa = 1500, api = `https://api.github.com/repos/${REPO}/releases/latest` }) { Object.assign(this, { version, dir, fetch, api, pausa, total: 0, nueva: null, archivo: '' }); }
  async pide(url, headers, ms) { // corta si pasa `ms` sin llegar nada, no por lo que dure la descarga
    const c = new AbortController(); let t; const vivo = () => { clearTimeout(t); t = setTimeout(() => c.abort(), ms); }; vivo();
    try { const r = await this.fetch(url, { headers, signal: c.signal, cache: 'no-store' }); return { r, vivo, fin: () => clearTimeout(t) }; } catch { clearTimeout(t); throw Error('No hay conexión con el servidor. Prueba más tarde'); }
  }
  async ultima() {
    const { r, vivo, fin } = await this.pide(this.api, { accept: 'application/vnd.github+json', 'user-agent': 'coches' }, 45000); // con el equipo muy cargado la respuesta puede tardar más de 20 s en atenderse; sin red de verdad falla al momento
    if (r.status === 404) { fin(); throw Object.assign(Error('Todavía no hay versiones publicadas'), { fija: true }); }
    vivo(); try { if (!r.ok) throw 0; return await r.json(); } catch { throw Error('El servidor no responde bien. Prueba más tarde'); } finally { fin(); }
  }
  /** Mira la última versión publicada. Devuelve { actual, nueva, mb }; `nueva` vacía si ya tienes la última. */
  async buscar() {
    const d = await this.ultima().catch(e => { if (e.fija) throw e; return this.ultima(); }); // un corte suelto se reintenta una vez sin molestar
    this.nueva = null; if (!/^v?\d+(\.\d+){0,2}$/i.test(d.tag_name) || !posterior(d.tag_name, this.version)) return { actual: this.version, nueva: '', mb: 0 };
    const a = (d.assets || []).find(a => VALE.test(a.name)), suma = /^sha256:([0-9a-f]{64})$/.exec(a?.digest || '')?.[1]; if (!suma || a.state === 'starter') throw Error('La versión nueva aún se está publicando. Prueba en unos minutos');
    this.nueva = { version: String(d.tag_name).replace(/^v/i, ''), url: a.browser_download_url, bytes: a.size, suma }; return { actual: this.version, nueva: this.nueva.version, mb: Math.round(a.size / 1e6) };
  }
  limpiar() { try { fs.rmSync(this.dir, { recursive: true, force: true }); } catch { } } // si el instalador aún se está cerrando, se borra la próxima vez
  /** Baja el instalador y avisa del porcentaje. Si se corta, sigue desde donde iba, hasta 5 cortes seguidos sin recibir nada. Solo lo da por bueno si su suma es la publicada. */
  async descargar(avance = () => { }) {
    const n = this.nueva; if (!n) throw Error('No hay nada que descargar'); this.archivo = ''; this.total = 0; this.limpiar(); const file = path.join(this.dir, NOMBRE); let f, h = createHash('sha256'), got = 0, last = -1, cortes = 0;
    try {
      fs.mkdirSync(this.dir, { recursive: true }); f = await fs.promises.open(file, 'w');
      while (got < n.bytes) {
        let fin = () => { }; const antes = got;
        try {
          const p = await this.pide(n.url, { 'user-agent': 'coches', ...(got ? { range: `bytes=${got}-` } : {}) }, 45000), { r, vivo } = p; fin = p.fin; if (!r.ok) throw Error('El servidor no responde bien. Prueba más tarde');
          if (got && !(r.status === 206 && r.headers.get('content-range')?.startsWith(`bytes ${got}-`))) { await f.truncate(0); h = createHash('sha256'); got = 0; } // el servidor no sabe seguir: desde el principio
          for await (const b of r.body) { vivo(); await f.write(b, 0, b.length, got); h.update(b); got += b.length; if (got > n.bytes) break; const c = Math.min(100, Math.floor(100 * got / n.bytes)); if (c > last) avance(last = c); }
          if (got < n.bytes) throw Error('corte');
        } catch (e) { if (e.code === 'ENOSPC') throw e; cortes = got > antes ? 1 : cortes + 1; if (cortes >= 5 || ++this.total > 40) throw e; await new Promise(r => setTimeout(r, this.pausa * cortes)); } finally { fin(); }
      }
      await f.close(); f = null; if (got !== n.bytes || h.digest('hex') !== n.suma) throw Error('La descarga ha llegado dañada. Vuelve a intentarlo'); this.archivo = file;
    } catch (e) { await f?.close().catch(() => { }); this.limpiar(); throw e.code === 'ENOSPC' ? Error('No queda sitio en el disco') : /^(El servidor|La descarga)/.test(e.message) ? e : Error('Se ha cortado la descarga. Vuelve a intentarlo'); }
  }
  /** Abre el instalador en modo actualización: espera a que se cierre el juego, instala encima y lo vuelve a abrir. */
  instalar() { return new Promise((ok, no) => { if (!this.archivo) return no(Error('No hay nada que instalar')); const p = spawn(this.archivo, ['/ACTUALIZAR'], { detached: true, stdio: 'ignore' }); p.once('error', () => no(Error('Windows no ha dejado abrir el instalador'))); p.once('spawn', () => { p.unref(); ok(); }); }); }
}
module.exports = { Actualizador, posterior, REPO };
