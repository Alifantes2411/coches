// Programa de escritorio: una ventana a pantalla completa con el juego, sin navegador. Internet solo se usa para buscar actualizaciones, desde Opciones
const { app, BrowserWindow, Menu, ipcMain, net, powerSaveBlocker, session } = require('electron'), path = require('path'), { Actualizador } = require('./actualizar.cjs');
if (!app.requestSingleInstanceLock()) app.quit(); else {
  app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required'); // la música empieza sin esperar a la primera pulsación
  app.commandLine.appendSwitch('force_high_performance_gpu'); // en portátiles con dos gráficas, la potente
  let win; Menu.setApplicationMenu(null);
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.on('window-all-closed', () => app.quit());
  const guardar = () => { try { session.defaultSession.flushStorageData(); } catch { } }; app.on('before-quit', guardar); // Chromium escribe lo guardado con segundos de retraso: al cerrar se fuerza
  const salir = () => { guardar(); app.quit(); setTimeout(() => app.exit(0), 3000); }; ipcMain.on('salir', salir); // si el juego está atascado dibujando, se cierra igual
  const prueba = process.argv.includes('--prueba'), A = new Actualizador({ version: app.getVersion(), dir: path.join(app.getPath('temp'), 'coches-actualizacion'), fetch: (u, o) => net.fetch(u, o), api: (prueba && process.argv.find(a => a.startsWith('--versiones='))?.slice(12)) || undefined });
  const hacer = { buscar: () => A.buscar(), descargar: () => A.descargar(p => win?.webContents.send('avance', p)), instalar: () => A.instalar().then(() => { setTimeout(salir, 700); }) };
  ipcMain.handle('actualizar', async (e, que) => { try { return { v: await hacer[que]() }; } catch (x) { return { error: x.message }; } });
  app.whenReady().then(() => {
    A.limpiar();
    win = new BrowserWindow({ width: 1280, height: 720, minWidth: 800, minHeight: 450, fullscreen: true, backgroundColor: '#000000', title: 'The Last Tenth', icon: path.join(__dirname, 'icono.png'), webPreferences: { preload: path.join(__dirname, 'puente.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false, autoplayPolicy: 'no-user-gesture-required' } });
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
