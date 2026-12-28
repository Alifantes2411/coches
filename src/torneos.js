// Torneos que se pueden correr cuando se quiera, fuera del modo carrera: los clásicos, uno por país, los de rally y los de ciudad. Solo datos.
import { ARAGON, ROUNDS, RALLY, on } from './trophy.js';
import { COUNTRIES } from './paises.js';
const W = ['despejado', 'cambiante', 'viento', 'lluvia', 'despejado', 'despejado', 'niebla', 'despejado', 'tormenta', 'despejado'], sky = (i, k) => W[(i * 7 + k * 3) % W.length];
export const KINDS = [['especial', 'Especiales'], ['pais', 'Por país'], ['tierra', 'Rally y tierra'], ['ciudad', 'Ciudades']];
const own = (id, kind, name, note, rounds) => ({ id, kind, name, the: (/^(Copa|Vuelta)/.test(name) ? 'la ' : 'el ') + name, note, rounds: rounds.map(r => typeof r === 'string' ? on(...r.split(':')) : r) });
export const CUPS = [
  own('clasico', 'especial', 'Trofeo Clásico', 'El de siempre: autódromo, sierra y costa.', ROUNDS),
  own('aragon', 'especial', 'Copa de Aragón', 'Zaragoza, Alcañiz y los Mallos de Riglos.', ARAGON),
  own('montana', 'especial', 'Copa de los Puertos', 'Carreteras de montaña, curvas cerradas y vistas largas.', ['tirol', 'tauro:viento', 'rocosas']),
  own('nieve', 'especial', 'Copa del Invierno', 'Nieve de verdad: en la pista, en los árboles y cayendo.', ['hokkaido:nieve', 'saimaa:nieve', 'laponia:nieve']),
  own('mares', 'especial', 'Copa de los Mares', 'Siempre con el mar a la vista.', ['algarve', 'victoria:viento', 'cabo']),
  own('desierto', 'especial', 'Copa del Desierto', 'Rectas muy largas, calor y arena.', ['marrakech', 'abudabi', 'mojave:viento']),
  own('selva', 'especial', 'Copa de la Selva', 'Vegetación espesa y lluvia de repente.', ['bangkok:cambiante', 'queensland:lluvia', 'yucatan']),
  own('volcanes', 'especial', 'Copa de los Volcanes', 'A los pies de cuatro volcanes, en cuatro carreras.', ['fuji', 'anahuac', 'auvernia:niebla', 'montekenia:cambiante']),
  own('historicos', 'especial', 'Copa de los Castillos', 'Europa vieja: piedra, bosque y asfalto estrecho.', ['cotswolds', 'eifel:lluvia', 'sintra', 'sierra']),
  ...COUNTRIES.map((c, i) => ({ id: 'p-' + c.id.toLowerCase(), kind: 'pais', flag: c.flag, name: c.name, the: `el Torneo ${c.of}`, note: c.tracks.length + ' carreras ' + c.of + '.', rounds: c.tracks.map((t, k) => on(t[0], sky(i, k))) })),
  own('rally', 'tierra', 'Rally Clásico', 'Tres tramos que mezclan tierra y asfalto, cada uno con su tiempo.', RALLY),
  own('r-africa', 'tierra', 'Rally de África', 'Arena, sabana y tierra roja.', ['merzouga', 'rift:viento', 'karoo']),
  own('r-norte', 'tierra', 'Rally del Norte', 'Bosque, barro y nieve.', ['gales:lluvia', 'laponia:nieve', 'bosque:niebla']),
  own('r-america', 'tierra', 'Rally de América', 'De Baja California a los Andes.', ['baja', 'amazonas:tormenta', 'cordoba', 'atacama:viento']),
  own('r-oriente', 'tierra', 'Rally de Oriente', 'Dunas, chimeneas de piedra y monte.', ['liwa', 'capadocia', 'chiangmai:cambiante']),
  own('r-iberia', 'tierra', 'Rally Ibérico', 'Caminos de dehesa y puertos viejos.', ['alentejo', 'puerto:cambiante', 'peloponeso']),
  own('u-iberia', 'ciudad', 'Copa del Estrecho', 'Barcelona, Lisboa y Casablanca.', ['urbbarcelona', 'urblisboa:viento', 'urbcasablanca']),
  own('u-centro', 'ciudad', 'Copa de las Capitales', 'Londres, Berlín y Viena.', ['urblondres:lluvia', 'urbberlin', 'urbviena']),
  own('u-sur', 'ciudad', 'Copa del Mediterráneo', 'Nápoles, Atenas y Estambul.', ['urbnapoles', 'urbatenas', 'urbestambul:cambiante']),
  own('u-noche', 'ciudad', 'Copa de los Rascacielos', 'Nueva York, Dubái y Tokio.', ['urbnuevayork', 'urbdubai', 'urbtokio:lluvia']),
  own('u-mundo', 'ciudad', 'Vuelta a las Ciudades', 'Cinco ciudades en cuatro continentes.', ['urblyon', 'urbsidney', 'urbbuenosaires', 'urblisboa', 'urbtokio']),
];
export const cupOf = id => CUPS.find(c => c.id === id) || CUPS[0];
