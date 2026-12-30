// Los dos tipos de conducción, iguales en todo el juego: con el mismo coche se conduce lo mismo en una carrera suelta que en el modo carrera. En el juego libre se cambia en Opciones; en el modo carrera se elige al empezar y ya no se toca.
export const DRIVES = [['real', 'Realista'], ['arcade', 'Arcade']];
export const cleanDrive = d => d === 'arcade' ? 'arcade' : 'real', driveName = d => DRIVES.find(q => q[0] === d)?.[1] || 'Realista';
export const DRIVE_NOTE = { real: 'Las gomas, el peso y la tracción mandan, y cada coche pide lo suyo. Se conduce igual aquí que en el modo carrera.', arcade: 'Como un juego de rally: toca el freno de mano, o pisa el freno cuando ya estás girando, y sostén el derrape con volante y gas. Solo das un trompo si te cuelgas del freno de mano.' };
/** Lo que no se ajusta: es igual para ti y para los rivales, y los tiempos y los récords cuentan con ello. */
export const FAIR = { grip: 1.42, power: 1.22, brake: 1.35, damage: .5 };
/** En difícil los rivales también le sacan al coche arcade todo lo que da (medido: a partir de 1,3 se salen). En la realista ya van al límite de las gomas. */
export const PUSH = 1.28;
/** Y en difícil llevan el coche algo mejor preparado que el tuyo, en PR. */
export const PREP = 1.08;
/** Lo mejor preparado que va el coche de un rival según la dificultad. */
export const prepOf = level => ({ hard: PREP, elite: 1.10 })[level] || 1;
/** Dificultades en las que los rivales van al límite: Élite es Difícil y algo más. */
export const hardish = level => level === 'hard' || level === 'elite';
/** Desde la 1.19.2, Élite es un 15 % menos difícil: lo que le sacan por vuelta a Normal (agarre, empuje y preparación) baja de un 10,1 a un 8,6 %. Se mide con tools/medir-elite.mjs; al tocarlo, hay que rehacer SHARP y los récords. */
/** En Élite los rivales ya van al límite, así que para que bajen los tiempos de verdad sus coches agarran y empujan algo más que el tuyo. */
export const EDGE = { grip: 1.108, power: 1.098 };
const RAD = Math.PI / 180;
/** Conducción arcade a partir de los ajustes de Sensaciones. Con `out`, reutiliza el objeto: el coche lo lee en marcha. */
export const arcadeFrom = (v, out = {}) => Object.assign(out, FAIR, { steer: v.arcSteer, angle: v.arcAngle * RAD, ease: v.arcEase, recover: v.arcRecover });
export const RIVAL = { ...FAIR, steer: 1, angle: 24 * RAD, ease: 0, recover: 1 };
