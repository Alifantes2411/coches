// Los dos tipos de conducción. En el juego libre se cambia en Opciones; en el modo carrera se elige al empezar y ya no se toca.
export const DRIVES = [['real', 'Realista'], ['arcade', 'Arcade']];
export const cleanDrive = d => d === 'arcade' ? 'arcade' : 'real', driveName = d => DRIVES.find(q => q[0] === d)?.[1] || 'Realista';
export const DRIVE_NOTE = { real: 'Las gomas, el peso y el freno mandan: hay que frenar en recta y medir el gas.', arcade: 'Como un juego de rally: toca el freno de mano, o frena girando, y sostén el derrape con volante y gas. Si te pasas y no corriges, das un trompo.' };
/** Lo que no se ajusta: es igual para ti y para los rivales, y los tiempos y los récords cuentan con ello. */
export const FAIR = { grip: 1.42, power: 1.22, brake: 1.35, damage: .5 };
/** En difícil los rivales también le sacan al coche arcade todo lo que da (medido: a partir de 1,2 se salen). En la realista ya van al límite de las gomas. */
export const PUSH = 1.165;
/** Y en difícil llevan el coche algo mejor preparado que el tuyo, en PR. */
export const PREP = 1.08;
const RAD = Math.PI / 180;
/** Conducción arcade a partir de los ajustes de Sensaciones. Con `out`, reutiliza el objeto: el coche lo lee en marcha. */
export const arcadeFrom = (v, out = {}) => Object.assign(out, FAIR, { steer: v.arcSteer, angle: v.arcAngle * RAD, ease: v.arcEase, recover: v.arcRecover });
export const RIVAL = { ...FAIR, steer: 1, angle: 24 * RAD, ease: 0, recover: 1 };
