// Lo único que el juego puede pedirle al programa: cerrarse
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('escritorio', { salir: () => ipcRenderer.send('salir') });
