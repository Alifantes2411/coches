// Dibujos pequeños del clima para los menús y las pantallas de carga: trazo de 24×24, sin relleno.
const ALTA = 'M7 14h10a3.7 3.7 0 0 0 .5-7.35A5.2 5.2 0 0 0 7.2 5.8 4.1 4.1 0 0 0 7 14z';
const ICON = {
  despejado: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5.3 5.3 7 7M17 17l1.7 1.7M5.3 18.7 7 17M17 7l1.7-1.7"/>',
  viento: '<path d="M3 9h11.5a2.6 2.6 0 1 0-2.6-2.6M3 13h16a2.6 2.6 0 1 1-2.6 2.6M3 17h7.5a2.2 2.2 0 1 1-2.2 2.2"/>',
  niebla: `<path d="${ALTA}M4 17.5h16M7 21h10"/>`, lluvia: `<path d="${ALTA}M8.5 17l-1.2 3.4M12.8 17l-1.2 3.4M17 17l-1.2 3.4"/>`,
  tormenta: `<path d="${ALTA}M12.6 14l-2.8 4h4l-2.4 3.8"/>`, cambiante: '<circle cx="8" cy="7.6" r="3"/><path d="M8 1.8v1M2.2 7.6h1M3.9 3.5l.7.7M12.1 3.5l-.7.7M9 17h8.4a3.4 3.4 0 0 0 .4-6.77A4.7 4.7 0 0 0 9.3 9.9 3.6 3.6 0 0 0 9 17zM11 19.4l-.8 2.2M15.4 19.4l-.8 2.2"/>',
};
export const weatherIcon = id => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[id] || ''}</svg>`;
