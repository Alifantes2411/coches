// Los 24 países del campeonato, en el orden de la temporada: uno cada dos semanas, con tres circuitos cada uno. Sin dependencias gráficas.
// Circuito: [id, nombre, lon, lat, tipo, paisaje, descripción]. Tipo: c, circuito permanente; r, carretera cerrada; t, tramo de tierra. Los que ya existían llevan solo [id, lon, lat].
// El trazado de los demás lo dibuja tools/circuitos.mjs y se guarda en engine/data/tracks/mundo.json; su ambiente sale de src/themes.js.
import VARIANTES from '../engine/data/tracks/variantes.json' with { type: 'json' };
export const COUNTRIES = [
  { id: 'ES', name: 'España', flag: 'es', of: 'de España', box: [-10.2, 34.6, 4.8, 44.4], tracks: [['alcaniz', -.206, 41.08], ['riglos', -.726, 42.349], ['sierra', -4.0, 40.78]] },
  { id: 'MA', name: 'Marruecos', flag: 'ma', of: 'de Marruecos', box: [-13.5, 27.5, -.8, 36], tracks: [
    ['marrakech', 'Marrakech', -7.99, 31.63, 'c', 'desierto', 'Circuito llano a las puertas de la ciudad roja, con dos rectas muy largas'], ['atlas', 'Alto Atlas', -6.4, 31.95, 'r', 'rojo', 'Carretera de montaña entre laderas de tierra roja'], ['merzouga', 'Dunas de Merzouga', -4.0, 31.1, 't', 'desierto', 'Pista de arena dura junto a las dunas: rápida, abierta y resbaladiza']] },
  { id: 'PT', name: 'Portugal', flag: 'pt', of: 'de Portugal', box: [-10.2, 36.7, -5.8, 42.3], tracks: [
    ['algarve', 'Algarve', -8.3, 37.15, 'c', 'mar', 'Sube y baja sin parar con el Atlántico al fondo'], ['sintra', 'Sierra de Sintra', -9.35, 38.8, 'r', 'verde', 'Carretera estrecha entre bosques húmedos'], ['alentejo', 'Alentejo', -7.9, 38.4, 't', 'seco', 'Caminos de tierra entre dehesas, con rasantes que hacen saltar']] },
  { id: 'AE', name: 'Emiratos Árabes', flag: 'ae', of: 'de los Emiratos', box: [50.6, 22.4, 57, 26.4], tracks: [
    ['abudabi', 'Abu Dabi', 54.6, 24.4, 'c', 'costadesierto', 'Moderno y ancho, entre el desierto y el Golfo'], ['hajar', 'Montes Hajar', 56.2, 25.4, 'r', 'desierto', 'Asfalto nuevo entre montañas peladas'], ['liwa', 'Oasis de Liwa', 53.8, 23.15, 't', 'desierto', 'Arena y nada más: hay que ir suave para no enterrarse en las cunetas']] },
  { id: 'TH', name: 'Tailandia', flag: 'th', of: 'de Tailandia', box: [96.8, 5.3, 106.2, 20.7], tracks: [
    ['bangkok', 'Bangkok', 100.6, 13.9, 'c', 'tropico', 'Curvas enlazadas rodeadas de selva'], ['phuket', 'Phuket', 98.4, 8.0, 'r', 'costatropico', 'Carretera de playa, revirada y con mucho verde'], ['chiangmai', 'Chiang Mai', 98.9, 18.8, 't', 'tropico', 'Barro y raíces en las montañas del norte']] },
  { id: 'AU', name: 'Australia', flag: 'au', of: 'de Australia', box: [112, -44.5, 155, -10], tracks: [
    ['victoria', 'Costa de Victoria', 145.2, -38.2, 'c', 'mar', 'Curvas rapidísimas sobre los acantilados del sur'], ['queensland', 'Queensland', 152.4, -27.4, 'r', 'tropico', 'Carretera entre plantaciones, con cambios de rasante'], ['roja', 134, -24.5]] },
  { id: 'JP', name: 'Japón', flag: 'jp', of: 'de Japón', box: [128, 30, 147, 46], tracks: [
    ['fuji', 'Faldas del Fuji', 138.75, 35.3, 'c', 'alpes', 'Recta larguísima y un final lento cuesta arriba'], ['kioto', 'Kioto', 135.7, 35.1, 'c', 'verde', 'Técnico y estrecho, casi sin rectas'], ['hokkaido', 'Hokkaido', 142.8, 43.4, 'r', 'norte', 'Carretera fría entre bosques de abetos']] },
  { id: 'TR', name: 'Turquía', flag: 'tr', of: 'de Turquía', box: [25.4, 35.3, 45.2, 42.6], tracks: [
    ['bosforo', 'Bósforo', 29.4, 41.0, 'c', 'mar', 'Curva rápida de cuatro vértices y frenadas fuertes'], ['tauro', 'Montes Tauro', 32.6, 37.0, 'r', 'alpes', 'Puerto de montaña con curvas de herradura'], ['capadocia', 'Capadocia', 34.85, 38.65, 't', 'rojo', 'Caminos de polvo entre peñascos']] },
  { id: 'GR', name: 'Grecia', flag: 'gr', of: 'de Grecia', box: [19.2, 34.6, 28.5, 42], tracks: [
    ['atica', 'Ática', 23.75, 38.0, 'c', 'mar', 'Pequeño y bacheado, con el Egeo detrás'], ['tesalia', 'Tesalia', 22.2, 39.55, 'r', 'medit', 'Carretera de valle entre olivos y cipreses'], ['peloponeso', 'Peloponeso', 22.2, 37.45, 't', 'seco', 'El tramo más roto del año: piedra suelta y calor']] },
  { id: 'IT', name: 'Italia', flag: 'it', of: 'de Italia', box: [6.2, 36.2, 18.8, 47.3], tracks: [['autodromo', 11.37, 43.99], ['costa', 10.98, 42.72], ['puerto', 13.6, 42.4]] },
  { id: 'FR', name: 'Francia', flag: 'fr', of: 'de Francia', box: [-5.4, 41.2, 9.8, 51.3], tracks: [
    ['camarga', 'Camarga', 4.55, 43.6, 'c', 'costaseca', 'Llano y ventoso, junto a las marismas'], ['auvernia', 'Auvernia', 2.95, 45.65, 'r', 'sierra', 'Carretera entre volcanes dormidos'], ['normandia', 'Normandía', .1, 49.0, 'c', 'verde', 'Rápido y verde, con dos chicanes que rompen el ritmo']] },
  { id: 'AT', name: 'Austria', flag: 'at', of: 'de Austria', box: [9.3, 46.2, 17.4, 49.2], tracks: [
    ['estiria', 'Estiria', 14.75, 47.2, 'c', 'alpes', 'Corto y en cuesta: se sube a fondo y se baja frenando'], ['tirol', 'Tirol', 11.3, 47.1, 'r', 'alpes', 'Herraduras con los Alpes encima'], ['danubio', 'Danubio', 15.5, 48.35, 'c', 'verde', 'Curvas largas en la ribera del río']] },
  { id: 'GB', name: 'Reino Unido', flag: 'gb', of: 'del Reino Unido', box: [-8.4, 49.7, 2.1, 59.2], tracks: [
    ['cotswolds', 'Cotswolds', -1.9, 51.85, 'c', 'verde', 'Antiguo aeródromo: ancho, llano y muy rápido'], ['highlands', 'Tierras Altas', -4.8, 57.1, 'r', 'sierra', 'Carretera solitaria entre montañas y lagos'], ['gales', 'Bosques de Gales', -3.7, 52.4, 't', 'norte', 'Pista forestal mojada, estrecha y sin sitio para fallar']] },
  { id: 'BE', name: 'Bélgica', flag: 'be', of: 'de Bélgica', box: [2.2, 49.3, 6.7, 51.7], tracks: [
    ['ardenas', 'Ardenas', 5.75, 50.2, 'c', 'norte', 'Entre bosques, con una subida ciega que se hace a fondo'], ['brabante', 'Brabante', 4.7, 50.75, 'c', 'verde', 'Clásico de curvas medias enlazadas'], ['flandes', 'Flandes', 3.3, 50.95, 'r', 'verde', 'Carreteras de campo con esquinas en ángulo recto']] },
  { id: 'DE', name: 'Alemania', flag: 'de', of: 'de Alemania', box: [5.4, 47, 15.3, 55.2], tracks: [
    ['eifel', 'Eifel', 6.95, 50.35, 'c', 'norte', 'Largo, revirado y siempre en cuesta'], ['selvanegra', 'Selva Negra', 8.2, 48.3, 'r', 'norte', 'Carretera oscura entre abetos'], ['baviera', 'Baviera', 11.7, 48.3, 'c', 'verde', 'Rectas largas y horquillas para adelantar']] },
  { id: 'FI', name: 'Finlandia', flag: 'fi', of: 'de Finlandia', box: [19, 59.5, 32, 70.3], tracks: [
    ['bosque', 25.7, 62.2], ['saimaa', 'Lago Saimaa', 28.2, 61.4, 'c', 'norte', 'Rápido y ondulado, a la orilla del lago'], ['laponia', 'Laponia', 26.2, 67.2, 't', 'norte', 'Tierra rapidísima: saltos y curvas a fondo']] },
  { id: 'CA', name: 'Canadá', flag: 'ca', of: 'de Canadá', box: [-141, 41, -52, 71], tracks: [
    ['quebec', 'Quebec', -72.3, 46.9, 'c', 'norte', 'Muros cerca y frenadas fuertes'], ['ontario', 'Ontario', -81.5, 44.6, 'c', 'verde', 'Curvas ciegas en subida, de los de antes'], ['rocosas', 'Montañas Rocosas', -116.5, 51.6, 'r', 'alpes', 'Carretera de altura con precipicio a un lado']] },
  { id: 'US', name: 'Estados Unidos', flag: 'us', of: 'de Estados Unidos', box: [-126, 24, -66, 50], tracks: [
    ['texas', 'Texas', -98, 30.2, 'c', 'seco', 'Subida a la primera curva y una serie de eses rápidas'], ['mojave', 'Desierto de Mojave', -116.8, 35.4, 'c', 'desierto', 'Curvas anchísimas en medio de la nada'], ['colorado', 'Colorado', -105.6, 39.0, 'r', 'alpes', 'Subida a la montaña con el aire muy fino']] },
  { id: 'MX', name: 'México', flag: 'mx', of: 'de México', box: [-118, 14, -86, 33], tracks: [
    ['anahuac', 'Valle de Anáhuac', -99.1, 19.5, 'c', 'verde', 'Una recta enorme y un final revirado'], ['yucatan', 'Yucatán', -89, 20.6, 'r', 'costatropico', 'Carretera llana entre selva y mar'], ['baja', 'Baja California', -114.2, 29.6, 't', 'desierto', 'Desierto, cactus y saltos largos']] },
  { id: 'KE', name: 'Kenia', flag: 'ke', of: 'de Kenia', box: [33, -5.4, 42.6, 5.6], tracks: [
    ['nairobi', 'Nairobi', 36.9, -1.35, 'c', 'sabana', 'Circuito de altura en plena sabana'], ['montekenia', 'Monte Kenia', 37.4, 0, 'r', 'tropico', 'Carretera verde alrededor de la montaña'], ['rift', 'Valle del Rift', 35.7, -.9, 't', 'sabana', 'Tierra dura y muy rápida, con agujeros de verdad']] },
  { id: 'ZA', name: 'Sudáfrica', flag: 'za', of: 'de Sudáfrica', box: [15.5, -35.5, 33.5, -21.5], tracks: [
    ['gauteng', 'Gauteng', 28.1, -26.1, 'c', 'sabana', 'Rectas largas a 1.600 metros de altitud'], ['cabo', 'Península del Cabo', 18.7, -33.8, 'r', 'mar', 'Carretera colgada sobre el océano'], ['karoo', 'Gran Karoo', 22.6, -32.3, 't', 'rojo', 'Meseta de polvo con curvas para ir cruzado']] },
  { id: 'BR', name: 'Brasil', flag: 'br', of: 'de Brasil', box: [-75, -34.5, -33, 6], tracks: [
    ['saopaulo', 'São Paulo', -46.8, -23.6, 'c', 'tropico', 'Bajada, curvas enlazadas y una subida larga a meta'], ['bahia', 'Bahía', -39, -13, 'r', 'costatropico', 'Carretera de costa entre playas'], ['amazonas', 'Amazonas', -60, -3.2, 't', 'tropico', 'Barro rojo en mitad de la selva']] },
  { id: 'AR', name: 'Argentina', flag: 'ar', of: 'de Argentina', box: [-77, -55.5, -52, -21.5], tracks: [
    ['pampa', 'La Pampa', -63, -36, 'c', 'seco', 'Llanura infinita: motor y aerodinámica'], ['patagonia', 'Patagonia', -71, -42.5, 'r', 'sierra', 'Viento de costado entre lagos y montañas'], ['cordoba', 'Sierras de Córdoba', -64.7, -31.4, 't', 'seco', 'Vados, piedras y público por todas partes']] },
  { id: 'CL', name: 'Chile', flag: 'cl', of: 'de Chile', box: [-81, -56, -62, -17.2], tracks: [
    ['santiago', 'Santiago', -70.5, -33.5, 'c', 'alpes', 'La final del año, con los Andes nevados de fondo'], ['valparaiso', 'Valparaíso', -71.8, -32.2, 'r', 'mar', 'Cuestas y curvas cerradas sobre el Pacífico'], ['atacama', 'Atacama', -69.4, -24, 't', 'desierto', 'El desierto más seco del mundo']] },
];
/** Todos los circuitos nuevos: {id, name, note, kind, scene, country, seed} */
export const NEW = COUNTRIES.flatMap((c, i) => c.tracks.filter(t => t.length > 3).map(([id, name, , , kind, scene, note]) => ({ id, name, note, kind, scene, country: c.id, seed: [...id].reduce((n, q) => Math.imul(n, 31) + q.charCodeAt(0) | 0, 7) >>> 0 })));
// Los 16 urbanos: calles cerradas de una ciudad real, con sus calles y sus edificios de verdad. Se corren en carrera suelta, en copas y, desde Turismos, también en los torneos puntuables (temporada.js).
// [id, nombre, país, lon, lat, descripción]. Su aspecto (arquitectura, luz, arbolado) sale de src/urbes.js
export const URBAN = [
  ['zaragoza', 'Zaragoza', 'ES', -.878, 41.655, 'Calcado de las calles de verdad: Echegaray junto al Ebro, la plaza del Pilar, Don Jaime, Independencia y vuelta por la Mina'],
  ['urbbarcelona', 'Barcelona', 'ES', 2.165, 41.39, 'El Eixample de verdad, del paseo de Gracia a la Sagrada Família'],
  ['urblisboa', 'Lisboa', 'PT', -9.14, 38.715, 'La Baixa: del Tajo al Rossio entre casas de colores y tranvías'],
  ['urbcasablanca', 'Casablanca', 'MA', -7.6, 33.58, 'Avenidas blancas junto al Atlántico, con la gran mezquita al fondo'],
  ['urbdubai', 'Dubái', 'AE', 55.27, 25.2, 'De noche a los pies del Burj Khalifa: rápido y sin escapatorias'],
  ['urbsidney', 'Sídney', 'AU', 151.21, -33.87, 'Del muelle a The Rocks, con la Ópera y el puente a la vista'],
  ['urbtokio', 'Tokio', 'JP', 139.7, 35.68, 'De noche alrededor de la Torre de Tokio, con subidas y bajadas'],
  ['urbestambul', 'Estambul', 'TR', 28.97, 41.01, 'Entre Santa Sofía, la Mezquita Azul y el antiguo hipódromo'],
  ['urbatenas', 'Atenas', 'GR', 23.73, 37.98, 'Alrededor de la Acrópolis, el templo de Zeus y el estadio de mármol'],
  ['urbnapoles', 'Nápoles', 'IT', 14.25, 40.85, 'De la plaza del Plebiscito al puerto, con el Vesubio enfrente'],
  ['urblyon', 'Lyon', 'FR', 4.83, 45.76, 'Al atardecer por los muelles del Saona, a los pies de Fourvière'],
  ['urbviena', 'Viena', 'AT', 16.37, 48.21, 'La Ringstrasse entre palacios: el más rápido de los urbanos'],
  ['urblondres', 'Londres', 'GB', -.12, 51.51, 'De Trafalgar al Big Ben y vuelta por la orilla del Támesis'],
  ['urbberlin', 'Berlín', 'DE', 13.4, 52.52, 'Puerta de Brandeburgo, Reichstag y rectas largas'],
  ['urbnuevayork', 'Nueva York', 'US', -73.98, 40.74, 'De noche por Broadway, Times Square y la Quinta Avenida'],
  ['urbbuenosaires', 'Buenos Aires', 'AR', -58.4, -34.6, 'Del Obelisco a la plaza de Mayo por la Nueve de Julio'],
].map(([id, name, country, lon, lat, note]) => ({ id, name, country, lon, lat, note, kind: 'u', scene: 'ciudad', seed: [...id].reduce((n, q) => Math.imul(n, 31) + q.charCodeAt(0) | 0, 7) >>> 0 }));
export const URBS = Object.fromEntries(URBAN.map(u => [u.id, u]));
/** Otros trazados del mismo circuito (corto, al revés o con chicanes; tools/variantes.mjs): el circuito del que sale cada uno, los que tiene un circuito con él delante, y cómo se llama cada trazado. */
const BASE = Object.fromEntries(VARIANTES.map(v => [v.id, v.base])), LAYOUT = { corta: 'Corto', reves: 'Al revés', chicane: 'Con chicanes' };
export const baseOf = id => BASE[id] || id, layoutsOf = id => [baseOf(id), ...VARIANTES.filter(v => v.base === baseOf(id)).map(v => v.id)], layoutName = id => BASE[id] ? LAYOUT[id.slice(BASE[id].length + 1)] : 'Completo';
/** País de un circuito, sea del campeonato o urbano, y todos los de un país. */
export const landOf = id => URBS[id] ? COUNTRIES.find(c => c.id === URBS[id].country) : homeOf[baseOf(id)], allIn = c => [...c.tracks.map(t => t[0]), ...URBAN.filter(u => u.country === c.id).map(u => u.id)];
export const PINS = Object.fromEntries([...COUNTRIES.flatMap(c => c.tracks.map(t => t.length > 3 ? [t[0], [t[2], t[3]]] : [t[0], [t[1], t[2]]])), ...URBAN.map(u => [u.id, [u.lon, u.lat]])]); for (const v of VARIANTES) PINS[v.id] = PINS[v.base];
export const homeOf = Object.fromEntries(COUNTRIES.flatMap(c => c.tracks.map(t => [t[0], c])));
export const countryOf = id => COUNTRIES.find(c => c.id === id);
/** Proyección de Miller, la del mapa del mundo (tools/recursos/mapa.mjs): se lee bien de lejos y al acercarse a un país no lo deforma. */
export const mapX = lon => (lon + 180) * 10, mapY = lat => { const f = Math.max(-60, Math.min(84, lat)) * Math.PI / 180; return 1320 - 1.25 * Math.log(Math.tan(Math.PI / 4 + .4 * f)) * 1800 / Math.PI; };
/** Recuadro de un país en el mapa: [x, y, ancho, alto]. */
export const boxOf = ([w, s, e, n]) => [mapX(w), mapY(n), mapX(e) - mapX(w), mapY(s) - mapY(n)];
