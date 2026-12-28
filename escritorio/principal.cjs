// Programa de escritorio: una ventana a pantalla completa con el juego, sin navegador. Internet solo se usa para buscar actualizaciones, desde Opciones
const { app, BrowserWindow, Menu, ipcMain, net, powerSaveBlocker, session, shell } = require('electron'), fs = require('fs'), path = require('path'), { Actualizador } = require('./actualizar.cjs'), { Guardado, traer } = require('./guardado.cjs');
if (!app.requestSingleInstanceLock()) app.quit(); else {
  app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required'); // la música empieza sin esperar a la primera pulsación
  app.commandLine.appendSwitch('force_high_performance_gpu'); // en portátiles con dos gráficas, la potente
  let win; Menu.setApplicationMenu(null);
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.on('window-all-closed', () => { if (win) app.quit(); }); // antes de la del juego se abren otras un momento, para leer lo guardado
  const G = new Guardado(path.join(app.getPath('userData'), 'partidas')); ipcMain.on('leer', (e, k) => { e.returnValue = G.leer(k); }); ipcMain.on('guardar', (e, k, t) => G.guardar(k, t));
  const ojea = async claves => { const v = new BrowserWindow({ show: false, webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false } }); try { await v.loadFile(path.join(__dirname, 'vacia.html')); return await v.webContents.executeJavaScript(`${JSON.stringify(claves)}.map(k => localStorage.getItem(k))`); } finally { v.destroy(); } };
  const guardar = () => { G.escribir(); try { session.defaultSession.flushStorageData(); } catch { } }; app.on('before-quit', guardar); // Chromium escribe lo guardado con segundos de retraso: al cerrar se fuerza
  // Windows guarda el dibujo de cada programa según su ruta, así que al cambiar de icono seguía saliendo el antiguo en la barra de tareas y en los accesos. Con un archivo de icono aparte y una identidad propia, coge siempre el bueno
  const ICONO = path.join(__dirname, process.platform === 'win32' ? 'the-last-tenth.ico' : 'icono.png'), IDENTIDAD = 'TheLastTenth.Juego'; if (process.platform === 'win32') app.setAppUserModelId(IDENTIDAD);
  const accesos = () => { if (process.platform !== 'win32') return; const menu = path.join(app.getPath('appData'), 'Microsoft'), barra = path.join(menu, 'Internet Explorer', 'Quick Launch', 'User Pinned', 'TaskBar'); for (const d of [app.getPath('desktop'), path.join(menu, 'Windows', 'Start Menu', 'Programs'), barra]) for (const n of ['The Last Tenth.lnk', 'Coches.lnk']) try { const f = path.join(d, n); if (!fs.existsSync(f)) continue; const q = shell.readShortcutLink(f); if (q.target.toLowerCase() !== process.execPath.toLowerCase() || q.icon === ICONO && q.appUserModelId === IDENTIDAD) continue; shell.writeShortcutLink(f, 'update', { target: q.target, icon: ICONO, iconIndex: 0, appUserModelId: IDENTIDAD }); } catch { } }; // solo los del juego
  const salir = () => { guardar(); app.quit(); setTimeout(() => app.exit(0), 3000); }; ipcMain.on('salir', salir); // si el juego está atascado dibujando, se cierra igual
  const prueba = process.argv.includes('--prueba'), A = new Actualizador({ version: app.getVersion(), dir: path.join(app.getPath('temp'), 'coches-actualizacion'), fetch: (u, o) => net.fetch(u, o), api: (prueba && process.argv.find(a => a.startsWith('--versiones='))?.slice(12)) || undefined });
  const hacer = { buscar: () => A.buscar(), descargar: () => A.descargar(p => win?.webContents.send('avance', p)), instalar: () => A.instalar().then(() => { setTimeout(salir, 700); }) };
  ipcMain.handle('actualizar', async (e, que) => { try { return { v: await hacer[que]() }; } catch (x) { return { error: x.message }; } });
  app.whenReady().then(async () => {
    A.limpiar(); accesos(); G.abrir(); await traer(G, ojea);
    win = new BrowserWindow({ width: 1280, height: 720, minWidth: 800, minHeight: 450, fullscreen: true, backgroundColor: '#000000', title: 'The Last Tenth', icon: ICONO, webPreferences: { preload: path.join(__dirname, 'puente.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false, autoplayPolicy: 'no-user-gesture-required' } });
    win.webContents.on('before-input-event', (e, k) => { if (k.type === 'keyDown' && !k.isAutoRepeat && (k.key === 'F11' || (k.alt && k.key === 'Enter'))) { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); } });
    win.webContents.on('will-navigate', e => e.preventDefault()); win.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); // solo el juego
    // del equipo, lo único que puede tocar el juego es el mando de PS5: dureza de los gatillos y vibración
    const S = win.webContents.session, ps5 = d => d?.vendorId === 0x054c && [0x0ce6, 0x0df2].includes(d.productId);
    S.setPermissionRequestHandler((w, p, ok) => ok(false)); S.setPermissionCheckHandler((w, p) => p === 'hid'); S.setDevicePermissionHandler(d => d.deviceType === 'hid' && ps5(d.device));
    S.on('select-hid-device', (e, d, ok) => { e.preventDefault(); ok(d.deviceList.find(ps5)?.deviceId ?? ''); });
    powerSaveBlocker.start('prevent-display-sleep'); // con el mando no se toca el teclado y se apagaría la pantalla
    win.loadFile(path.join(__dirname, 'coches.html'), { hash: prueba ? 'test' : '' });
  });
}
