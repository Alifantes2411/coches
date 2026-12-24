// Pilotos inventados: nombre y apellido al azar según el país, y su bandera dibujada. Sin dependencias gráficas.
// v / h: franjas verticales u horizontales (color, o [color, peso]); cross: cruz nórdica; over: dibujo encima. Lienzo de 30×20.
const star = (x, y, r, c) => `<path fill="${c}" d="M${Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .4 : r; return (x + Math.cos(a) * q).toFixed(1) + ' ' + (y + Math.sin(a) * q).toFixed(1); }).join('L')}Z"/>`;
const N = {
  es: ['España', { h: ['#c60b1e', ['#ffc400', 2], '#c60b1e'], over: '<path fill="#ad1519" d="M8 7.5h4v4q-2 2.4-4 0z"/><path fill="#c8a200" d="M8.4 6h3.2v1.2H8.4z"/>' }, 'Adrián Bruno Darío Gonzalo Iker Leandro Marc Nerea Olalla Rubén Unai Vega', 'Arrieta Bastida Carmona Echevarría Fontán Garrido Lozano Montalbo Navas Pedraza Quiroga Sandoval'],
  it: ['Italia', { v: ['#009246', '#fff', '#ce2b37'] }, 'Alessio Bianca Dario Elio Fabrizio Giada Loris Matteo Nico Silvia Tullio', 'Arcuri Bellandi Caruso Donati Ferrero Galvani Lombardo Marchetti Pavesi Rinaldi Santoro Vitale'],
  fr: ['Francia', { v: ['#0055a4', '#fff', '#ef4135'] }, 'Adrien Bastien Camille Émile Florent Gaël Hugo Léa Mathis Noé Thibault', 'Aubert Beaumont Chevallier Delorme Fournier Garnier Lacombe Marchand Perrault Renaud Tissot Vasseur'],
  pt: ['Portugal', { v: [['#046a38', 2], ['#da291c', 3]], over: '<circle cx="12" cy="10" r="3.6" fill="#ffe900"/><path fill="#da291c" stroke="#fff" stroke-width=".7" d="M10.3 8h3.4v3q-1.7 2-3.4 0z"/>' }, 'Afonso Beatriz Duarte Gonçalo Inês Lourenço Matilde Rui Tiago Vasco', 'Azevedo Barroso Cardoso Figueira Lacerda Meireles Nogueira Pacheco Queirós Sampaio Teles Valente'],
  de: ['Alemania', { h: ['#111', '#dd0000', '#ffce00'] }, 'Annika Bastian Clemens Emil Finn Greta Jonas Lukas Moritz Nele Till', 'Ahrens Brandt Dietrich Eckhardt Falk Hartwig Kessler Lindner Pohlmann Reinhardt Steiger Wagenbach'],
  be: ['Bélgica', { v: ['#111', '#fae042', '#ed2939'] }, 'Arne Bram Célestine Dries Jasper Lotte Maxime Quinten Senne Wout', 'Claes Dewaele Goossens Hendrickx Lambrecht Maes Peeters Smeets Thijs Vandamme Wouters'],
  nl: ['Países Bajos', { h: ['#ae1c28', '#fff', '#21468b'] }, 'Bas Daan Femke Jelle Koen Lieke Mees Pim Sander Teun', 'Bakker Dekker Hoekstra Jansma Kuipers Mulder Postma Schouten Veenstra Willemsen Zijlstra'],
  ie: ['Irlanda', { v: ['#169b62', '#fff', '#ff883e'] }, 'Aoife Brendan Cillian Declan Eoin Fionn Niamh Oisín Ronan Tadhg', 'Brannigan Callaghan Devlin Fitzgerald Gallagher Hennessy Keane Mulcahy Nolan Quinlan Tierney'],
  pl: ['Polonia', { h: ['#fff', '#dc143c'] }, 'Bartek Dawid Filip Hania Jakub Kacper Maja Oskar Szymon Tymon', 'Borkowski Czarnecki Gajewski Jasiński Kowalik Malinowski Nowicki Pawlak Rutkowski Zaremba'],
  se: ['Suecia', { bg: '#006aa7', cross: ['#fecc00'] }, 'Anton Ebba Elias Hampus Isak Linnea Ludvig Måns Nils Tove', 'Åkerlund Bergqvist Dahlberg Ekström Forsberg Hedlund Lindgren Nyström Sandell Wikander'],
  no: ['Noruega', { bg: '#ba0c2f', cross: ['#fff', '#00205b'] }, 'Aksel Eirik Håkon Ingrid Jonas Lars Magnus Sindre Tuva Vetle', 'Aasen Brekke Dalen Fossum Haugen Kvamme Lunde Nygård Solheim Tveit'],
  dk: ['Dinamarca', { bg: '#c8102e', cross: ['#fff'] }, 'Asger Emil Freja Gustav Karla Laust Mikkel Rasmus Signe Villads', 'Bjerre Dalgaard Frandsen Holm Krogh Lauridsen Mortensen Skovgaard Toft Winther'],
  fi: ['Finlandia', { bg: '#fff', cross: ['#002f6c'] }, 'Aaro Eetu Helmi Ilmari Jari Kalle Lauri Onni Pekka Venla', 'Aaltonen Heikkinen Järvinen Koskela Laaksonen Mäkelä Niemi Peltola Rautio Salmela'],
  at: ['Austria', { h: ['#ed2939', '#fff', '#ed2939'] }, 'Anton Elisa Fabian Jakob Konrad Lorenz Marlene Raphael Tobias', 'Aigner Brunner Ebner Fuchsberger Gruber Haslinger Leitner Moser Pichler Stadler'],
  ch: ['Suiza', { bg: '#d52b1e', over: '<path fill="#fff" d="M13 4h4v4h4v4h-4v4h-4v-4H9V8h4z"/>' }, 'Andri Corsin Flurina Gian Livio Mauro Nadja Reto Urs', 'Ammann Baumgartner Caduff Egli Frei Gerber Huber Imhof Luthi Zgraggen'],
  hu: ['Hungría', { h: ['#cd2a3e', '#fff', '#436f4d'] }, 'Ádám Balázs Dóra Gergő Levente Máté Réka Zoltán', 'Bartos Csonka Fekete Halmos Juhász Kertész Lakatos Orbán Szalai Vörös'],
  ro: ['Rumanía', { v: ['#002b7f', '#fcd116', '#ce1126'] }, 'Andrei Bogdan Cosmin Ioana Luca Matei Radu Sorin Vlad', 'Albu Bălan Cojocaru Dumitrescu Enache Lupu Munteanu Rusu Stoica Ursu'],
  cz: ['Chequia', { h: ['#fff', '#d7141a'], over: '<path fill="#11457e" d="M0 0l15 10L0 20z"/>' }, 'Adéla Dominik Jakub Karel Matěj Ondřej Radek Tereza Vojta', 'Bartoš Čermák Dvořák Havel Kučera Marek Novotný Pospíšil Sýkora Vlček'],
  ee: ['Estonia', { h: ['#0072ce', '#111', '#fff'] }, 'Andres Kaarel Liis Mihkel Rasmus Siim Triin Uku', 'Ilves Kask Lepik Mägi Oja Pärn Rebane Saar Tamm Vaher'],
  jp: ['Japón', { bg: '#fff', over: '<circle cx="15" cy="10" r="6" fill="#bc002d"/>' }, 'Aoi Daichi Haruto Kaede Kenta Mei Ren Riku Sora Yuma', 'Arakawa Fujimori Hoshino Inaba Kitagawa Matsuda Nishimura Okada Sakamoto Uehara'],
  ar: ['Argentina', { h: ['#74acdf', '#fff', '#74acdf'], over: '<circle cx="15" cy="10" r="2.2" fill="#f6b40e"/>' }, 'Agustín Bautista Camila Facundo Joaquín Lautaro Martina Nahuel Tomás Valentín', 'Aguirre Benítez Correa Domínguez Ferreyra Godoy Ledesma Medina Ojeda Villalba'],
  cl: ['Chile', { h: ['#fff', '#d52b1e'], over: '<path fill="#0039a6" d="M0 0h10v10H0z"/>' + star(5, 5, 3.4, '#fff') }, 'Antonia Benjamín Cristóbal Ignacio Maite Matías Renato Vicente', 'Araya Bustamante Carrasco Fuenzalida Henríquez Olivares Poblete Sepúlveda Tapia Urrutia'],
  co: ['Colombia', { h: [['#fcd116', 2], '#003893', '#ce1126'] }, 'Andrés Catalina Esteban Felipe Juliana Mauricio Santiago Simón', 'Arango Cárdenas Echeverri Giraldo Jaramillo Londoño Ospina Restrepo Uribe Zuluaga'],
  pe: ['Perú', { v: ['#d91023', '#fff', '#d91023'] }, 'Alonso Diego Fabiola Gianmarco Micaela Renzo Rodrigo Sergio', 'Alarcón Bazán Cáceres Huamán Llanos Paredes Quispe Salazar Tello Vilca'],
  mx: ['México', { v: ['#006847', '#fff', '#ce1126'], over: '<circle cx="15" cy="10" r="2.6" fill="none" stroke="#7a5a2a" stroke-width="1.3"/>' }, 'Alejandra Emiliano Gael Iván Leonardo Mariana Octavio Ximena', 'Arriaga Bárcenas Covarrubias Escobedo Lozoya Montaño Orozco Rentería Tamayo Zepeda'],
};
export const NATIONS = Object.keys(N), nationName = id => N[id][0], firstNames = id => N[id][2].split(' '), lastNames = id => N[id][3].split(' ');
const flags = {};
/** Bandera en SVG de un país. */
export function flag(id) {
  return flags[id] ||= (() => {
    const f = N[id][1]; let s = f.bg ? `<path fill="${f.bg}" d="M0 0h30v20H0z"/>` : '';
    for (const [k, L] of [['v', f.v], ['h', f.h]]) if (L) { const Q = L.map(q => [q].flat()), T = Q.reduce((a, q) => a + (q[1] || 1), 0), W = k === 'v' ? 30 : 20; let p = 0; for (const [c, w = 1] of Q) { const d = W * w / T; s += k === 'v' ? `<path fill="${c}" d="M${p.toFixed(2)} 0h${(d + .1).toFixed(2)}v20h-${(d + .1).toFixed(2)}z"/>` : `<path fill="${c}" d="M0 ${p.toFixed(2)}h30v${(d + .1).toFixed(2)}H0z"/>`; p += d; } }
    (f.cross || []).forEach((c, i) => { const w = i ? 2 : 4.4; s += `<path fill="${c}" d="M${11 - w / 2} 0h${w}v20h-${w}zM0 ${10 - w / 2}h30v${w}H0z"/>`; });
    return `<svg class="flag" viewBox="0 0 30 20" role="img" aria-label="${N[id][0]}">${s}${f.over || ''}</svg>`;
  })();
}
/** `n` pilotos distintos: ni se repite el apellido ni, mientras haya países de sobra, el país. */
export function makeDrivers(n, rnd = Math.random, not = []) {
  const free = NATIONS.filter(k => !not.includes(k)), out = [], pick = L => L[Math.floor(rnd() * L.length)];
  while (out.length < n) { const nat = free.splice(Math.floor(rnd() * free.length), 1)[0] || pick(NATIONS), [, , F, S] = N[nat], first = pick(F.split(' ')), last = pick(S.split(' ')); if (!out.some(d => d.last === last)) out.push({ first, last, name: `${first} ${last}`, short: `${first[0]}. ${last}`, nat }); }
  return out;
}
