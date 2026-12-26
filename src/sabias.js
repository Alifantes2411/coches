// Aragón en dos líneas: lo que cuentan las pantallas de carga de sus tres circuitos y la guía. Textos propios sobre hechos conocidos, sin copiar de ninguna parte.
export const TEMAS = [
  ['zaragoza', 'Zaragoza', 'zaragoza', [
    ['Dos mil años', 'La fundaron los romanos hacia el 14 a. C. y le pusieron el nombre del emperador: Caesaraugusta. De ahí, pasando por la Saraqusta islámica, sale Zaragoza.'],
    ['La plaza del Pilar', 'Es una de las plazas peatonales más grandes de España. Tiene la basílica en un lado, el ayuntamiento y la Lonja al lado y la catedral de la Seo al fondo.'],
    ['Goya en el techo', 'Francisco de Goya pintó dos bóvedas de la basílica del Pilar. La primera, cuando tenía veinticinco años.'],
    ['Puente de Piedra', 'Se terminó en el siglo XV y las riadas del Ebro lo han roto y lo han rehecho varias veces. Lo guardan cuatro leones de bronce.'],
    ['Calle Don Jaime I', 'Sigue más o menos la línea de una de las dos calles principales de la ciudad romana. Hoy es estrecha, de adoquín y para ir andando.'],
    ['Paseo de la Independencia', 'Recuerda los Sitios de 1808 y 1809. Tiene porches a los lados y el tranvía por el centro, que aquí va sin cables: carga la batería en las paradas.'],
    ['Plaza de Aragón', 'En el centro está el monumento a Juan de Lanuza, el Justicia que se enfrentó a Felipe II y acabó decapitado en 1591.'],
    ['El cierzo', 'Es el viento frío y seco que baja por el valle del Ebro desde el noroeste. Sopla muchos días al año y a veces pasa de los 100 km/h.'],
  ]],
  ['bajo', 'Alcañiz y Teruel', 'alcaniz', [
    ['Una ciudad de carreras', 'En Alcañiz se corrió por las calles desde 1965 hasta 2003. Unos años después, en 2009, abrió el circuito de MotorLand a las afueras.'],
    ['El castillo de los calatravos', 'La fortaleza que domina Alcañiz fue de la Orden de Calatrava. Guarda pinturas murales de la Edad Media y una parte es hoy parador.'],
    ['Romper la hora', 'En Semana Santa, los pueblos del Bajo Aragón se llenan de tambores y bombos que empiezan a sonar todos a la vez.'],
    ['Teruel mudéjar', 'Sus torres de ladrillo y cerámica vidriada son Patrimonio Mundial. El estilo nació de albañiles musulmanes que trabajaban para reyes cristianos.'],
    ['Los amantes', 'La leyenda de Diego e Isabel, que murieron de amor, se cuenta en Teruel desde hace siglos. La ciudad se viste de medieval cada febrero para recordarla.'],
    ['Albarracín', 'Un pueblo de casas rojizas de yeso colgado sobre el río Guadalaviar, con una muralla que trepa por el monte.'],
  ]],
  ['pirineo', 'Riglos y el Pirineo', 'riglos', [
    ['Los mallos', 'Las paredes rojas de Riglos rondan los 300 metros. Son de cantos rodados pegados entre sí, los restos de ríos que bajaban del Pirineo cuando se levantaba.'],
    ['Vecinos con alas', 'En los mallos cría una gran colonia de buitres leonados. Pasan de los dos metros y medio de punta a punta de ala.'],
    ['Castillo de Loarre', 'Cerca de Riglos está una de las fortalezas románicas mejor conservadas de Europa. Se empezó en el siglo XI, cuando aquello era frontera.'],
    ['El techo del Pirineo', 'El Aneto, en el valle de Benasque, mide 3.404 metros. Es la cumbre más alta de la cordillera.'],
    ['Ordesa', 'El valle de Ordesa es parque nacional desde 1918. Fue uno de los dos primeros de España.'],
    ['Canfranc', 'Su estación internacional, inaugurada en 1928, mide más de 200 metros de largo. Durante años fue la puerta de Francia en mitad de las montañas.'],
  ]],
  ['tierra', 'Historia y costumbres', 'alcaniz', [
    ['Tres provincias', 'Aragón son Huesca, Zaragoza y Teruel. Ocupa casi una décima parte de España y la mitad de su gente vive en la capital.'],
    ['Un reino con medio mar', 'La Corona de Aragón llegó a reunir Valencia, Mallorca, Cataluña, Sicilia, Cerdeña y Nápoles.'],
    ['El Justicia', 'Era un juez que podía frenar al rey si no respetaba las leyes. El cargo sigue existiendo y hoy defiende a los ciudadanos.'],
    ['23 de abril', 'Es el día de Aragón, por San Jorge. Las calles se llenan de puestos de libros y de flores.'],
    ['Tres lenguas', 'Además del castellano, en los valles del Pirineo se habla aragonés y en la franja del este, catalán.'],
    ['A la mesa', 'Ternasco asado, borrajas, migas, melocotón de Calanda con vino y trenza de Almudévar. Y aceite del Bajo Aragón para casi todo.'],
    ['Tres genios', 'De estas tierras eran Goya, que nació en Fuendetodos; Buñuel, de Calanda; y Ramón y Cajal, de Petilla de Aragón, un pueblo navarro rodeado de Zaragoza.'],
  ]],
];
/** Lo que se cuenta mientras carga uno de los tres circuitos aragoneses. */
export const FACTS = Object.fromEntries(TEMAS.slice(0, 3).map(t => [t[2], t[3]]));
