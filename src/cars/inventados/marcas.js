// Las dieciséis marcas inventadas: de dónde son, a qué se dedican y sus colores. Nada de esto existe: nombres, emblemas e historias son del juego.
export const BRANDS = {
  zalmora: { name: 'Zalmora', id: 'ES', at: [-.38, 39.47], city: 'Valencia', since: 1962, color: '#d9541e', gama: 'Utilitarios deportivos', note: 'Empezó haciendo motocarros para la huerta y acabó corriendo rallys con ellos.' },
  clairval: { name: 'Clairval', id: 'FR', at: [-1.55, 47.22], city: 'Nantes', since: 1931, color: '#0f7f86', gama: 'Urbanos y familiares cómodos', note: 'Su lema: llegar tarde, pero descansado.' },
  moravik: { name: 'Moravik', id: 'CZ', at: [16.61, 49.20], city: 'Brno', since: 1908, color: '#1e6b3c', gama: 'Berlinas y familiares prácticos', note: 'De los telares de Moravia a los coches que caben en todas partes y lo llevan todo.' },
  kronwerk: { name: 'Kronwerk', id: 'DE', at: [9.48, 51.31], city: 'Kassel', since: 1924, color: '#1f3350', gama: 'Todas las gamas', note: 'Una fábrica de engranajes que un día decidió ponerles un coche alrededor.' },
  nordhem: { name: 'Nordhem', id: 'SE', at: [17.31, 62.39], city: 'Sundsvall', since: 1946, color: '#16407a', gama: 'Rancheras y todocaminos seguros', note: 'Prueba sus frenos en un lago helado desde el primer invierno.' },
  wexcombe: { name: 'Wexcombe', id: 'GB', at: [-2.72, 52.06], city: 'Hereford', since: 1935, color: '#5b1220', gama: 'Clásicos y cupés', note: 'Todavía monta los salpicaderos a mano, al lado de una sidrería.' },
  aldori: { name: 'Aldori', id: 'IT', at: [9.67, 45.70], city: 'Bérgamo', since: 1958, color: '#b10f1f', gama: 'Deportivos de motor central', note: 'Dos hermanos relojeros hartos de las cosas lentas.' },
  takumori: { name: 'Takumori', id: 'JP', at: [136.91, 35.18], city: 'Nagoya', since: 1949, color: '#a01622', gama: 'Todas las gamas, a prueba de todo', note: 'Dicen que uno de sus motores lleva encendido desde 1981.' },
  kazeno: { name: 'Kazeno', id: 'JP', at: [135.19, 34.69], city: 'Kobe', since: 1961, color: '#0b7fb8', gama: 'Deportivos para el taller de tuning', note: 'Sale de fábrica pidiendo que lo cambies.' },
  sorabi: { name: 'Sorabi', id: 'KR', at: [127.38, 36.35], city: 'Daejeon', since: 1979, color: '#6a2f96', gama: 'Crossovers y eléctricos', note: 'Antes de coches hacía radios de bolsillo. Se le nota en las pantallas.' },
  redmesa: { name: 'Redmesa', id: 'US', at: [-112.07, 33.45], city: 'Phoenix, Arizona', since: 1953, color: '#8f2415', gama: 'Músculo americano', note: 'Rectas largas, motores grandes y ninguna prisa por girar.' },
  colterra: { name: 'Colterra', id: 'MX', at: [-106.09, 28.63], city: 'Chihuahua', since: 1957, color: '#9a5a16', gama: 'Camionetas', note: 'Las primeras llevaban heno; las de ahora, también, pero más deprisa.' },
  veldrand: { name: 'Veldrand', id: 'ZA', at: [26.21, -29.12], city: 'Bloemfontein', since: 1951, color: '#4c5426', gama: 'Todoterrenos duros', note: 'Si se rompe en mitad del Karoo, se arregla con un alambre.' },
  caipora: { name: 'Caipora', id: 'BR', at: [-49.27, -25.43], city: 'Curitiba', since: 1968, color: '#1c8a3c', gama: 'Utilitarios y camionetas pequeñas', note: 'Lleva el nombre del duende que protege la selva y corre como él.' },
  ilmari: { name: 'Ilmari', id: 'FI', at: [25.47, 65.01], city: 'Oulu', since: 1952, color: '#2a5f8f', gama: 'Compactos de rally 4x4', note: 'Herreros del norte. Probar un coche allí es tirarlo por un camino nevado.' },
  cierzo: { name: 'Cierzo', id: 'ES', at: [-.88, 41.65], city: 'Zaragoza', since: 1987, color: '#2b3038', gama: 'De todo un poco, y todo con nervio', note: 'Se llama como el viento del Ebro. Su túnel de viento es una ventana abierta en enero.' },
};
export const BRAND_IDS = Object.keys(BRANDS);
