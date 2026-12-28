// Dónde se guarda. En el navegador, en su almacén; en el programa instalado, además en un archivo (escritorio/guardado.cjs), que es el que manda: el almacén a veces se lee vacío al arrancar
export const load = k => { try { const t = window.escritorio?.leer?.(k); if (t) return t; } catch { } try { return localStorage.getItem(k); } catch { return null; } };
export const store = (k, t) => { try { localStorage.setItem(k, t); } catch { } try { window.escritorio?.guardar?.(k, t); } catch { } };
