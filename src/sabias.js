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
/** Lo que se cuenta de las demás ciudades. */
const CIUDADES = {
  urbbarcelona: [['Manzanas con las esquinas cortadas', 'El Eixample lo trazó Ildefonso Cerdà en 1859. Los chaflanes se pensaron para que los carros girasen mejor, y hoy abren cada cruce.'], ['La Sagrada Família', 'La primera piedra es de 1882. Antoni Gaudí le dedicó más de cuarenta años y está enterrado en su cripta.'], ['La Pedrera y la Casa Batlló', 'Las dos son de Gaudí y están en el paseo de Gracia. La Pedrera se llama en realidad Casa Milà.']],
  urblisboa: [['La Baixa, nueva por un terremoto', 'El terremoto de 1755 arrasó el centro. Lo rehízo el marqués de Pombal con calles rectas y casas pensadas para aguantar otro.'], ['El elevador de Santa Justa', 'Abrió en 1902 para subir del llano al Carmo. Mide unos 45 metros y es todo de hierro.'], ['La plaza del Comercio', 'Los lisboetas aún la llaman Terreiro do Paço: ahí estuvo el palacio real hasta el terremoto. Se abre al Tajo.']],
  urbcasablanca: [['Un alminar de doscientos metros', 'El de la mezquita Hassan II se ve desde toda la ciudad. Se terminó en 1993 y parte del templo está ganada al mar.'], ['Casa Blanca', 'El nombre actual viene de los portugueses, que la llamaron Casa Branca. En árabe es Dar el Beida, que significa lo mismo.']],
  urbdubai: [['El edificio más alto del mundo', 'El Burj Khalifa mide 828 metros y se inauguró en enero de 2010. Su planta tiene tres alas, como una flor.'], ['Una ópera con forma de barco', 'La Ópera de Dubái abrió en 2016 y recuerda a un dhow, el velero tradicional del Golfo.']],
  urbsidney: [['La Ópera', 'La proyectó el danés Jørn Utzon y se inauguró en 1973. Todas las velas salen de una misma esfera y las cubren más de un millón de azulejos.'], ['La percha', 'Así llaman al puente de la bahía. Se abrió en 1932 y su arco salva 503 metros.']],
  urbtokio: [['La Torre de Tokio', 'Mide 333 metros, unos pocos más que la Eiffel, y es de 1958. El naranja y el blanco son por seguridad aérea.'], ['Zōjō-ji', 'El templo que hay a los pies de la torre guarda tumbas de seis sogunes Tokugawa. Su gran puerta roja es de 1622.']],
  urbestambul: [['Santa Sofía', 'Se terminó en el año 537 y durante casi mil años fue la catedral más grande del mundo. Su cúpula mide unos 31 metros de ancho.'], ['Seis alminares', 'La Mezquita Azul se acabó en 1616. Tener seis alminares fue tan raro que dio mucho que hablar.'], ['El hipódromo', 'Por la plaza de Sultanahmet corrían los carros de caballos de Constantinopla. El obelisco vino de Egipto y tiene unos 3.500 años.']],
  urbatenas: [['El Partenón', 'Se levantó entre los años 447 y 432 a. C. en honor de Atenea. Casi no tiene líneas rectas: están curvadas para que lo parezcan.'], ['El estadio de mármol', 'En el Panathinaikó se celebraron los primeros Juegos Olímpicos modernos, en 1896. Es todo de mármol blanco.'], ['Zeus Olímpico', 'El templo tardó más de seis siglos en terminarse. De sus 104 columnas quedan quince en pie y una tumbada por una tormenta en 1852.']],
  urbnapoles: [['Un volcán en el horizonte', 'El Vesubio sepultó Pompeya en el año 79 y su última erupción fue en 1944. Mide 1.281 metros.'], ['El teatro más antiguo', 'El San Carlos abrió en 1737 y es el teatro de ópera en activo más antiguo del mundo.'], ['Castel Nuovo', 'Los napolitanos lo llaman Maschio Angioino. Entre dos de sus torres oscuras hay un arco de mármol por la entrada de Alfonso de Aragón.']],
  urblyon: [['La colina que reza', 'La basílica de Fourvière domina la ciudad desde 1884. A la otra colina, la de los tejedores de seda, la llaman la que trabaja.'], ['Entre dos ríos', 'El centro es una lengua de tierra entre el Ródano y el Saona. El circuito cruza dos veces el Saona.']],
  urbviena: [['La Ringstrasse', 'Ocupa el sitio de las antiguas murallas, que el emperador Francisco José mandó derribar en 1857.'], ['Dos museos gemelos', 'El de Bellas Artes y el de Historia Natural están frente a frente y por fuera son casi iguales. En medio se sienta María Teresa.'], ['El Ayuntamiento', 'Su torre mide unos 98 metros, y arriba hay un caballero de hierro, el Rathausmann.']],
  urblondres: [['Big Ben es la campana', 'La torre se llama Elizabeth Tower desde 2012. La campana grande pesa más de trece toneladas.'], ['La columna de Nelson', 'Mide unos 52 metros y recuerda la batalla de Trafalgar, de 1805. Los cuatro leones llegaron más tarde, en 1867.'], ['Una noria provisional', 'El London Eye mide 135 metros y se montó para celebrar el año 2000. Iba a estar solo cinco años.']],
  urbberlin: [['La Puerta de Brandeburgo', 'Es de 1791. Durante la Guerra Fría quedó junto al Muro, en tierra de nadie, y hoy es el símbolo de la ciudad unida.'], ['Una cúpula de cristal', 'La del Reichstag es obra de Norman Foster y se abrió en 1999. Se puede subir andando por dentro.'], ['2.711 bloques', 'El Monumento a los Judíos de Europa Asesinados se inauguró en 2005. Se puede entrar por cualquier lado y perderse entre los bloques.']],
  urbnuevayork: [['El Empire State', 'Se levantó en poco más de un año y fue el edificio más alto del mundo desde 1931 hasta los años setenta.'], ['Times Square', 'Se llama así por el periódico The New York Times, que se mudó allí en 1904. La bola de Nochevieja baja desde 1907.'], ['La cuadrícula', 'Las calles numeradas de Manhattan se dibujaron en 1811. Broadway es más antigua, y por eso la cruza en diagonal.']],
  urbbuenosaires: [['El Obelisco', 'Se levantó en 1936, en unos dos meses, por los cuatrocientos años de la primera fundación. Mide 67,5 metros.'], ['La Casa Rosada', 'Es la sede del Gobierno. Está en la plaza de Mayo, frente al antiguo Cabildo.'], ['La Nueve de Julio', 'Es una de las avenidas más anchas del mundo: unos 140 metros de fachada a fachada.']],
};
export const FACTS = { ...Object.fromEntries(TEMAS.slice(0, 3).map(t => [t[2], t[3]])), ...CIUDADES };
