// Dibujos pequeños de los menús y las pantallas de carga: trazo de 24×24, sin relleno.
const ALTA = 'M7 14h10a3.7 3.7 0 0 0 .5-7.35A5.2 5.2 0 0 0 7.2 5.8 4.1 4.1 0 0 0 7 14z';
const ICON = {
  despejado: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5.3 5.3 7 7M17 17l1.7 1.7M5.3 18.7 7 17M17 7l1.7-1.7"/>',
  viento: '<path d="M3 9h11.5a2.6 2.6 0 1 0-2.6-2.6M3 13h16a2.6 2.6 0 1 1-2.6 2.6M3 17h7.5a2.2 2.2 0 1 1-2.2 2.2"/>',
  niebla: `<path d="${ALTA}M4 17.5h16M7 21h10"/>`, lluvia: `<path d="${ALTA}M8.5 17l-1.2 3.4M12.8 17l-1.2 3.4M17 17l-1.2 3.4"/>`,
  tormenta: `<path d="${ALTA}M12.6 14l-2.8 4h4l-2.4 3.8"/>`, cambiante: '<circle cx="8" cy="7.6" r="3"/><path d="M8 1.8v1M2.2 7.6h1M3.9 3.5l.7.7M12.1 3.5l-.7.7M9 17h8.4a3.4 3.4 0 0 0 .4-6.77A4.7 4.7 0 0 0 9.3 9.9 3.6 3.6 0 0 0 9 17zM11 19.4l-.8 2.2M15.4 19.4l-.8 2.2"/>',
};
export const weatherIcon = id => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[id] || ''}</svg>`;
/** Iconos de botones y apartados, del mismo trazo. */
const MENU = {
  gota: '<path d="M12 3.2c3.4 4.3 5.8 7.4 5.8 10.7a5.8 5.8 0 0 1-11.6 0C6.2 10.6 8.6 7.5 12 3.2z"/><path d="M9.2 14.4a2.9 2.9 0 0 0 2.6 2.7"/>', rayo: '<path d="M13.6 2.8 5.8 13.4h5l-1 7.8 8.4-11.2h-5.4z"/>', escudo: '<path d="M12 3l7.4 2.6v5.6c0 4.6-3 8-7.4 9.8-4.4-1.8-7.4-5.2-7.4-9.8V5.6z"/><path d="M8.6 11.8l2.5 2.5 4.4-4.8"/>', reloj: '<circle cx="12" cy="12" r="7.4"/><path d="M12 7.6V12l3 1.8M9.4 4.9 10 2.4h4l.6 2.5M9.4 19.1l.6 2.5h4l.6-2.5"/>', lata: '<path d="M7.2 5.4h9.6v13.2H7.2zM7.2 5.4 8.4 3h7.2l1.2 2.4M7.2 18.6 8.4 21h7.2l1.2-2.4M7.2 14.4l9.6-5"/>', disco: '<circle cx="12" cy="12" r="8.6"/><circle cx="12" cy="12" r="3"/><path d="M12 5.4v.1M17.7 8.7l-.1.1M17.7 15.3l-.1-.1M12 18.6v-.1M6.3 15.3l.1-.1M6.3 8.7l.1.1"/>', bidon: '<path d="M6 8.6 9.4 4H18v17H6zM9.6 4v4.6H6M9 13h6M9 16.4h6"/>', bujia: '<path d="M10 2.6h4v4h-4zM9 6.6h6v5H9zM10 11.6h4v5h-4zM12 16.6v2.6M9.6 21.4h4.8"/>',
  volante: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.4"/><path d="M3.2 10.4 9.8 11.4M20.8 10.4l-6.6 1M12 14.4V21"/>',
  almacen: '<path d="M3 20.5V9l9-5.5L21 9v11.5M7 20.5V12h10v8.5M7 15h10M7 17.8h10"/>',
  copa: '<path d="M7 4h10v5.5a5 5 0 0 1-10 0zM7 5.5H3.5c0 3.8 1.4 5.8 4 6.2M17 5.5h3.5c0 3.8-1.4 5.8-4 6.2M12 14.5V18M8 20.5h8M9.5 18h5"/>',
  meta: '<path d="M5 21V3.5M5 4.5h14l-2.6 4.5L19 13.5H5M9.6 4.5v9M14.3 4.5v9M5 9h11.4"/>',
  rueda: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.3"/><path d="M12 7v3.7M16.8 10.5l-3.6 1.1M15 16l-2.2-3M9 16l2.2-3M7.2 10.5l3.6 1.1"/>',
  lupa: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.3 15.3 21 21M8 10.5h5M10.5 8v5"/>',
  monte: '<path d="M2.5 19 9 7l4 7 2.2-3.6L21.5 19zM7.2 10.4l1.8 1.8 1.6-1.5"/>',
  ajustes: '<path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h7M15 17h5"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="13" cy="17" r="2"/>',
  moneda: '<circle cx="12" cy="12" r="9"/><path d="M15.3 8.4a4.6 4.6 0 1 0 0 7.2M6.8 10.8h6M6.8 13.2h6"/>',
  borrar: '<path d="M4.5 6.5h15M9 6.5V4h6v2.5M6.5 6.5 7.5 20h9l1-13.5M10.3 10v6.5M13.7 10v6.5"/>', mas: '<path d="M12 4.5v15M4.5 12h15"/>',
  salir: '<path d="M14 4H5v16h9M10 12h11M17.2 8.2 21 12l-3.8 3.8"/>', imagen: '<rect x="3" y="4.5" width="18" height="12.5" rx="1"/><path d="M9 21h6M12 17v4M6.5 13.5l3.4-4 2.7 3 1.9-1.8 3 2.8"/>',
  sonido: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18.2 6.4a8 8 0 0 1 0 11.2"/>', mando: '<path d="M7.5 7h9a4.5 4.5 0 0 1 4.4 3.7l.9 5a2.6 2.6 0 0 1-4.7 1.9L15.5 15h-7l-1.6 2.6a2.6 2.6 0 0 1-4.7-1.9l.9-5A4.5 4.5 0 0 1 7.5 7zM8.5 9.5v3M7 11h3M15.5 10.2h.1M17 12h.1"/>',
  bajar: '<path d="M12 3.5v11M7.5 10.5l4.5 4.5 4.5-4.5M4 17v3.5h16V17"/>', seguir: '<path d="M7 4.5 19 12 7 19.5z"/>', otra: '<path d="M19.5 12a7.5 7.5 0 1 1-2.4-5.5M19.5 3.5v4.2h-4.2"/>', linea: '<path d="M6 21c0-7 12-7 12-13 0-3-2-4.5-4.5-4.5"/><path d="M9.5 12.5 8 11M14 14.5l1.5 1.5"/>',
  castillo: '<path d="M4 20.5V8h3v2.5h2.5V8h5v2.5H17V8h3v12.5zM9.8 20.5V16a2.2 2.2 0 0 1 4.4 0v4.5M12 8V3l4 1.6-4 1.6"/>',
  casco: '<path d="M4 15a8 8 0 0 1 16-1v1.5h-7.5a2.5 2.5 0 0 1-2.5-2.5v-1.5h9.5M4 15v3.5h9l2-3"/>', llave: '<path d="M20 6.5 16.5 10 14 7.5 17.5 4A5 5 0 0 0 11 10.3L3.8 17.5a1.9 1.9 0 0 0 2.7 2.7L13.7 13A5 5 0 0 0 20 6.5z"/>', pincel: '<path d="M20.5 3.5 10.5 13M8.5 13.5c-2.8 0-3.5 2-3.5 3.8 0 1.5-1 2.2-2 2.7 3.5 1.2 8 .3 8-3.5a2.7 2.7 0 0 0-2.5-3zM20.5 3.5l-8 11"/>',
};
export const icon = id => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${(MENU[id] || '')}</svg>`;
