// El año del modo carrera: 52 semanas que empiezan en lunes, repartidas en meses de cuatro o cinco como en un calendario de verdad (el de 2026). Sin dependencias.
export const YEAR = 52, MONTHS = 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split(' ');
const DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31], WEEKS = []; // una fila por semana: mes, lugar en el mes, día del lunes y día y mes del domingo
for (let m = 0, d = 5; m < 12; m++) { let i = 0; for (; d <= DAYS[m]; d += 7) { const over = d + 6 > DAYS[m]; WEEKS.push({ m, i: i++, from: d, to: over ? d + 6 - DAYS[m] : d + 6, toM: over ? (m + 1) % 12 : m }); } d -= DAYS[m]; }
/** Mes y lugar de una semana: {m, i, from, to, toM}. Vale también una semana absoluta. */
export const dateOf = w => WEEKS[(w % YEAR + YEAR) % YEAR];
/** Primera semana de un mes y cuántas tiene. */
export const monthStart = m => WEEKS.findIndex(q => q.m === m), monthSize = m => WEEKS.filter(q => q.m === m).length;
export const weekText = w => { const q = dateOf(w); return `semana ${q.i + 1} de ${MONTHS[q.m]}`; };
/** Los días que abarca: «del 9 al 15 de marzo». */
export const daysText = w => { const q = dateOf(w); return q.m === q.toM ? `del ${q.from} al ${q.to} de ${MONTHS[q.m]}` : `del ${q.from} de ${MONTHS[q.m]} al ${q.to} de ${MONTHS[q.toM]}`; }, shortDays = w => { const q = dateOf(w), s = m => MONTHS[m].slice(0, 3); return q.m === q.toM ? `${q.from}–${q.to} ${s(q.m)}` : `${q.from} ${s(q.m)} – ${q.to} ${s(q.toM)}`; };
/** Los 24 torneos: uno cada dos semanas y, cada seis torneos, una semana más de descanso. La última semana es la fase de ascenso. */
export const EVENTS = 24, eventWeek = n => n * 2 + Math.floor(n / 6), eventAt = w => { for (let n = 0; n < EVENTS; n++) if (eventWeek(n) === w) return n; return -1; };
/** Los años tenían 48 semanas hasta la 1.13: pasa una semana absoluta de entonces a la de ahora, con cada torneo en su sitio. */
export const from48 = abs => { if (!Number.isFinite(abs) || abs < 0) return abs; const w = abs % 48; return Math.floor(abs / 48) * YEAR + (w === 47 ? YEAR - 1 : eventWeek(Math.floor(w / 2)) + w % 2); };
