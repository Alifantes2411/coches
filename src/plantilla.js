// Los puestos del equipo contratado del modo carrera y lo que da cada nivel: descuentos, horas de taller, fama y dinero de las marcas. Son solo tablas y no importa nada, para que lo puedan usar el almacén, el mantenimiento, la fama y los patrocinadores sin dar vueltas.
/** name: puesto; icon: dibujo; what: qué hace; family: puesto que hace la familia hasta que contratas a alguien; pay: cuánto cobra respecto a los demás; perk(nivel): lo que da, además de los consejos, en una frase. */
export const ROLES = {
  jefe: { name: 'Jefe de equipo', icon: 'casco', family: true, pay: 1.15, what: 'Mira el tiempo, calcula a qué puesto puedes aspirar y dice cómo tomarse cada carrera.', perk: l => `Los demás piden un ${pct(PERK.calma[l])} menos al firmar` },
  ruedas: { name: 'Ingeniero de neumáticos', icon: 'rueda', family: true, pay: 1, what: 'Dice qué ruedas llevar a cada circuito y cuánto te van a durar.', perk: l => `Neumáticos un ${pct(PERK.goma[l])} más baratos, y se gastan un ${pct(PERK.dura[l])} menos` },
  piezas: { name: 'Jefe de compras', icon: 'almacen', family: true, pay: .95, what: 'Dice qué recambios hacen falta y qué pieza te conviene. Puede comprar solo, con el presupuesto que le des.', perk: l => `Piezas y recambios un ${pct(PERK.pieza[l])} más baratos` },
  mecanico: { name: 'Jefe de mecánicos', icon: 'llave', pay: 1.1, what: 'Repara más barato y te avisa de lo que se va a romper. Puede arreglar el coche sin que se lo pidas.', perk: l => `Reparar cuesta un ${pct(PERK.taller[l])} menos${PERK.horas[l] ? `, y hay ${PERK.horas[l] === 1 ? 'una hora más' : `${PERK.horas[l]} horas más`} de taller entre carreras` : ''}` },
  pista: { name: 'Ingeniero de pista', icon: 'volante', pay: 1.05, what: 'Se estudia el circuito: dónde frenar, a cuánto entrar y cómo coger cada curva. En carrera te lo recuerda por radio.', perk: l => `Te explica ${l === 1 ? 'la curva más difícil' : `las ${l} curvas más difíciles`} de cada circuito` },
  ojeador: { name: 'Analista de rivales', icon: 'lupa', pay: .9, what: 'Estudia a los demás: a quién vigilar, qué punto débil tiene y cómo pasarle.', perk: l => `Estudia a ${l === 1 ? 'un rival' : `${l} rivales`} por carrera${l > 2 ? ' y te trae gratis el informe de cada torneo' : ''}` },
  prensa: { name: 'Jefe de prensa', icon: 'sonido', pay: .9, what: 'Habla con las marcas y con los periodistas. Cuida lo que piden tus patrocinadores.', perk: l => `Los patrocinadores pagan un ${pct(PERK.marca[l])} más y ganas un ${pct(PERK.fama[l])} más de fama${l > 2 ? '. También te busca ofertas' : ''}` },
  coches: { name: 'Asesor de coches', icon: 'coche', pay: .9, what: 'Mira el mercado y te dice qué coche te conviene comprar y por qué. También consigue más dinero por los que vendes.', perk: l => `Te recomienda ${l === 1 ? 'un coche' : `hasta ${l} coches`} y saca un ${pct(PERK.venta[l])} más al vender los tuyos` },
};
export const KEYS = Object.keys(ROLES);
/** Lo que da cada nivel, del 0 (nadie) al 5. */
export const PERK = { calma: [0, .02, .04, .07, .1, .14], goma: [0, .04, .07, .11, .15, .2], dura: [0, .03, .06, .1, .14, .18], pieza: [0, .03, .06, .09, .12, .16], taller: [0, .06, .11, .17, .23, .3], horas: [0, 0, 0, 1, 1, 2], marca: [0, .03, .06, .1, .14, .2], fama: [0, .04, .08, .12, .16, .22], venta: [0, .02, .04, .07, .1, .14] };
const pct = v => `${Math.round(v * 100)} %`;
/** Lo que cobra al mes cada nivel, antes de contar el puesto y el carácter. */
export const PAY = [0, 80, 170, 360, 680, 1150];
export const LEVELS = ['', 'Aprendiz', 'Oficial', 'Experto', 'Maestro', 'Leyenda'];
/** Hasta qué nivel se aprende en cada categoría. Contratar no tiene límite: hay un puesto de cada y viene quien quiera venir. */
export const CAP = { P: 2, T: 4, X: 5 };
/** Quien tienes contratado en un puesto, o nada. */
export const manIn = (C, role) => C?.staff?.hired?.[role] || null;
/** Nivel con el que trabaja: a disgusto, rinde uno menos. */
export const skill = (C, role) => { const m = manIn(C, role); return !m ? 0 : m.mood < 25 ? Math.max(0, m.lv - 1) : m.lv; };
/** Lo que da ahora mismo una ventaja (`k` de PERK) quien ocupa ese puesto. */
export const perk = (C, role, k) => PERK[k][skill(C, role)];
