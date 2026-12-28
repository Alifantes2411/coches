// Lo único que el juego puede pedirle al programa: guardar la partida, cerrarse y actualizarse. Qué se descarga y de dónde lo decide el programa, no el juego
const { contextBridge, ipcRenderer } = require('electron');
const pide = async (que) => { const r = await ipcRenderer.invoke('actualizar', que); if (r.error) throw new Error(r.error); return r.v; };
contextBridge.exposeInMainWorld('escritorio', { leer: k => ipcRenderer.sendSync('leer', k), guardar: (k, t) => ipcRenderer.send('guardar', k, t), salir: () => ipcRenderer.send('salir'), buscar: () => pide('buscar'), descargar: () => pide('descargar'), instalar: () => pide('instalar'), avance: f => { ipcRenderer.on('avance', (e, p) => f(p)); } });
