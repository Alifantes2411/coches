// Prepara el programa para Windows: node tools/escritorio.mjs → dist/instalador/Coches-Instalador.exe. Necesita makensis (paquete nsis). Con «linux» deja solo la carpeta para probarlo aquí
import fs from 'fs'; import path from 'path'; import { createHash } from 'crypto'; import { execFileSync as run } from 'child_process';
const V = '45.8.2', SUM = { win32: '995589212d0daceb6e37e828dcc565765c343aba9bf2b7acbc4f912c8b1be3b3', linux: 'fac4e412c83c71d4fe78c098aba46486db84e76e7511bce28dfe914ee2c737a3' }; // sumas del paquete oficial electron@45.8.2 (checksums.json)
const so = process.argv[2] === 'linux' ? 'linux' : 'win32', OUT = path.resolve('dist/instalador'), APP = `${OUT}/${so}`, zip = `${OUT}/electron-${V}-${so}-x64.zip`, version = JSON.parse(fs.readFileSync('escritorio/package.json')).version;
for (const f of ['coches.html', 'ciudad.js', 'zonas.js', 'musica']) if (!fs.existsSync('dist/' + f)) throw Error(`Falta dist/${f}. Ejecuta antes: npm run build`); fs.mkdirSync(OUT, { recursive: true });
const sum = f => createHash('sha256').update(fs.readFileSync(f)).digest('hex');
if (!fs.existsSync(zip) || sum(zip) !== SUM[so]) { // primero el sitio oficial y, si no se llega, el espejo que recoge la documentación de Electron; la suma decide si vale
  for (const base of ['https://github.com/electron/electron/releases/download/v', 'https://registry.npmmirror.com/-/binary/electron/v']) { try { run('curl', ['-fsSL', '-o', zip, `${base}${V}/electron-v${V}-${so}-x64.zip`], { stdio: 'pipe' }); break; } catch { } }
  if (!fs.existsSync(zip) || sum(zip) !== SUM[so]) throw Error('No se ha podido descargar Electron o el archivo no es el original'); }
fs.rmSync(APP, { recursive: true, force: true }); fs.mkdirSync(APP); run('unzip', ['-q', zip, '-d', APP]);
fs.rmSync(APP + '/resources/default_app.asar', { force: true }); fs.rmSync(APP + '/version', { force: true }); for (const f of fs.readdirSync(APP + '/locales')) if (!/^(es|en-US)\.pak$/.test(f)) fs.rmSync(`${APP}/locales/${f}`);
const to = APP + '/resources/app'; fs.mkdirSync(to); for (const f of ['package.json', 'principal.cjs', 'puente.cjs', 'actualizar.cjs', 'icono.png']) fs.copyFileSync('escritorio/' + f, `${to}/${f}`); for (const f of ['coches.html', 'ciudad.js', 'zonas.js']) fs.copyFileSync('dist/' + f, `${to}/${f}`); fs.cpSync('dist/musica', `${to}/musica`, { recursive: true }); // el juego y las texturas de las ciudades y de los países
if (so === 'linux') { fs.renameSync(APP + '/electron', APP + '/coches'); console.log(APP); process.exit(); }
// nombre, versión e icono del ejecutable
const R = await import('resedit'), P = R.NtExecutable.from(fs.readFileSync(APP + '/electron.exe')), res = R.NtExecutableResource.from(P), ico = R.Data.IconFile.from(fs.readFileSync('escritorio/icono.ico'));
for (const g of R.Resource.IconGroupEntry.fromEntries(res.entries)) R.Resource.IconGroupEntry.replaceIconsForResource(res.entries, g.id, g.lang, ico.icons.map(i => i.data));
const vi = R.Resource.VersionInfo.fromEntries(res.entries)[0], [a, b, c] = version.split('.').map(Number); vi.setFileVersion(a, b, c, 0); vi.setProductVersion(a, b, c, 0); for (const l of vi.getAllLanguagesForStringValues()) vi.setStringValues(l, { ProductName: 'The Last Tenth', FileDescription: 'The Last Tenth', InternalName: 'Coches', OriginalFilename: 'Coches.exe', CompanyName: '' });
vi.outputToResourceEntries(res.entries); res.outputResource(P); fs.writeFileSync(APP + '/Coches.exe', Buffer.from(P.generate())); fs.rmSync(APP + '/electron.exe');
// listas exactas para instalar y para desinstalar
const dirs = [], files = []; (function walk(d) { for (const e of fs.readdirSync(path.join(APP, d), { withFileTypes: true })) { const r = path.join(d, e.name); if (e.isDirectory()) { dirs.push(r); walk(r); } else files.push(r); } })(''); const win = s => s.replaceAll('/', '\\'), at = d => '$INSTDIR' + (d ? '\\' + win(d) : '');
fs.writeFileSync(OUT + '/instalar.nsh', ['', ...dirs].map(d => `SetOutPath "${at(d)}"\n` + files.filter(f => path.dirname(f) === (d || '.')).map(f => `File "${APP}/${f}"`).join('\n')).join('\n') + '\n');
fs.writeFileSync(OUT + '/borrar.nsh', files.map(f => `Delete "${at(f)}"`).join('\n') + '\nDelete "$INSTDIR\\Desinstalar.exe"\n' + dirs.reverse().map(d => `RMDir "${at(d)}"`).join('\n') + '\nRMDir "$INSTDIR"\n');
const kb = Math.round(files.reduce((s, f) => s + fs.statSync(`${APP}/${f}`).size, 0) / 1024), exe = OUT + '/Coches-Instalador.exe';
run('makensis', ['-V2', '-INPUTCHARSET', 'UTF8', `-DSALIDA=${exe}`, `-DVERSION=${version}`, `-DKB=${kb}`, `-DICONO=${path.resolve('escritorio/icono.ico')}`, `-DLISTA=${OUT}/instalar.nsh`, `-DLISTA_BORRAR=${OUT}/borrar.nsh`, 'escritorio/instalador.nsi'], { stdio: 'inherit' });
console.log(exe, (fs.statSync(exe).size / 1048576).toFixed(0) + ' MB; instalado', (kb / 1024).toFixed(0) + ' MB');
