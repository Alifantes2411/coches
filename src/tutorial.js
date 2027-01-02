// El tutorial del modo carrera: qué explica cada panel la primera vez que se entra, cuáles faltan por ver, la bolita amarilla que los señala y los apartados para releerlo. Se elige al crear el piloto y se puede encender o apagar en Opciones. Cualquier cambio del juego se cuenta también aquí: lo vigila tools/tutorial.mjs. Sin dependencias.
/** Cada tema: título, para qué sirve, puntos [icono, qué, explicación] y un consejo. */
export const TOPICS = {
  resumen: ['Tu oficina', 'Desde aquí se lleva todo: corres, cuidas el coche, ganas dinero y subes de categoría.', [
    ['meta', 'La tarjeta grande', 'Siempre es lo siguiente que te conviene hacer: comprar coche, apuntarte al torneo oficial o correr la fase de ascenso.'],
    ['estrella', 'Las acciones', 'Cada semana tienes tres. Un torneo o una copa gastan dos; una carrera suelta, un trabajo o un acto, una.'],
    ['seguir', 'Pasar de semana', 'Lo decides tú: con el botón de arriba, con Options o con la P. Antes te dice lo que dejas sin hacer.'],
    ['copa', 'Los apartados', 'Resumen, Correr, Garaje, Competición, Escudería, Mundo, Equipo y Club, con L1 y R1, o Q y E. Una admiración avisa de algo pendiente.'],
    ['moneda', 'Arriba a la derecha', 'Tu categoría, el límite de potencia de tu coche y el dinero que tienes.']], 'La bolita amarilla marca lo que no has visitado. Al entrar te lo explico y se apaga. Para releerlo: Opciones, Juego, «Cómo se juega».'],
  semana: ['Correr', 'Todo lo que se puede correr y cuándo.', [
    ['copa', 'Campeonato oficial', 'Los 24 torneos del año. Son los únicos que dan puntos para la clasificación y para subir de categoría.'],
    ['moneda', 'Carreras por dinero', 'Retos, sueltas, torneos de la semana y copas. No dan puntos, pero pagan las facturas.'],
    ['meta', 'Ascenso', 'En la última semana del año, los 24 primeros se juegan diez plazas en la categoría siguiente.'],
    ['reloj', 'Calendario', 'Mira qué viene antes de gastar las acciones: un torneo necesita dos.']], 'Si esta semana hay torneo oficial, guárdate dos acciones para él.'],
  garaje: ['El garaje', 'Tus coches y todo lo que se les hace.', [
    ['volante', 'Tu coche', 'La ficha con sus datos. Si tienes varios, ahí eliges con cuál corres.'],
    ['llave', 'Reparar y revisar', 'Los golpes y el desgaste se quedan en el coche hasta que los arreglas.'],
    ['almacen', 'Almacén', 'Recambios y neumáticos que llevas a los torneos.'],
    ['ajustes', 'Taller y tuning', 'En el taller se gana rendimiento. El tuning es casi todo aspecto, aunque algunas piezas cambian un poco cómo corre.'],
    ['moneda', 'Comprar y vender', 'El concesionario, la venta de los coches que ya no usas y el consejo de cuál comprar.'],
    ['casco', 'Cara y ropa', 'El aspecto de tu piloto. Es gratis.']], 'Una admiración junto al nombre del apartado quiere decir que el coche necesita algo.'],
  liga: ['Competición', 'Cómo vas tú y cómo van los demás.', [
    ['copa', 'Clasificación', 'Los puntos de los torneos oficiales de las últimas 52 semanas.'],
    ['meta', 'Ascenso y descenso', 'Lo que te falta para subir y si corres peligro de bajar.'],
    ['casco', 'Tu ficha', 'Tus notas de piloto: salen de cómo corres de verdad.'],
    ['volante', 'Tu rival', 'Con el que más te peleas en la pista. Aparece solo, a base de carreras.'],
    ['reloj', 'Contra tu fantasma', 'Tú solo en un circuito, contra tu mejor vuelta. No gasta acciones.']], ''],
  escuderia: ['Escudería', 'Cinco pilotos que corren para el mismo nombre. Puedes fichar por una y seguir llevando tu coche.', [
    ['escudo', 'Tu contrato', 'Sueldo cada mes, reparto a final de año y tres objetivos con prima. Se negocia, y pueden decirte que no.'],
    ['copa', 'El campeonato', 'Cada escudería suma los puntos de sus cinco pilotos en los torneos oficiales.'],
    ['gente', 'Los cinco', 'También compites con tus compañeros: quien más puntos pone, más se lleva del reparto.'],
    ['moneda', 'Dos patrocinadores más', 'Son de la escudería y van cambiando. Sus pegatinas se suman a las tuyas, en el sitio que elijas.']], 'Para que te quieran cuentan tu coche, tus resultados en los torneos oficiales y tu prestigio.'],
  mundo: ['El mundo', 'Lo que pasa fuera de tu garaje.', [
    ['sobre', 'Noticias', 'Resultados, fichajes, averías y líos de los demás pilotos.'],
    ['monte', 'Mapamundi', 'Los países y sus circuitos.'],
    ['estrella', 'Estadísticas y récords', 'Tu evolución, los mejores de cada categoría y la vuelta rápida de cada circuito.']], ''],
  equipo: ['Tu equipo', 'La gente que trabaja contigo. Empiezas con alguien de tu familia, que no cobra.', [
    ['gente', 'Contratar', 'Hay ocho puestos, del jefe de mecánicos al analista de rivales. Cobran cada mes y cada uno mejora una cosa.'],
    ['lupa', 'Consejos', 'Qué ruedas llevar, cómo coger las curvas y a quién vigilar.'],
    ['almacen', 'Encargos', 'Que reparen y compren recambios sin pedírselo.'],
    ['moneda', 'Sueldos', 'Lo que se va cada mes. Si no te llega, tendrás que vender coches, recambios o licencias para pagar.']], 'No contrates a nadie hasta tener dinero para dos o tres meses de sueldo.'],
  'c-dorsal': ['Tu número', 'El dorsal es tuyo toda la temporada y sale en el coche, en la clasificación y en los resultados.', [
    ['casco', 'Los ocupados', 'Del 1 al 999, el que quieras. Dos pilotos no pueden llevar el mismo: los que ya tienen dueño salen marcados.'],
    ['estrella', 'Cambiarlo', 'Al empezar cada temporada puedes elegir otro. Se pinta gratis en todos tus coches y no se toca hasta la siguiente.']], ''],
  'c-tareas': ['Qué hacer esta semana', 'Aquí se gastan las acciones. Arriba están las carreras; abajo, lo que se hace fuera de la pista.', [
    ['estrella', 'Lo que cuesta', 'Cada tarjeta dice cuántas acciones gasta. Las que ponen «Gratis» no gastan ninguna.'],
    ['llave', 'Trabajar en el taller', 'Hay once oficios, de cambiar ruedas a sacar bollos, y cada vez eliges entre tres encargos. Lo haces tú: cuanto mejor, más cobras.'],
    ['sonido', 'Rachas y prisas', 'En el taller, los aciertos seguidos hacen racha y un fallo la corta. Cuando quedan unos 8 segundos, el borde se pone rojo y late. Solo es emoción: cobras por lo bien que quede. El ruido y el temblor se ajustan en Opciones, Tacto al volante.'],
    ['casco', 'Actos con aficionados', 'Firmas, exhibiciones o trompos. Dan fama, y con más fama llegan mejores patrocinadores. Muchos seguidos rinden menos. En Amateur la fama llega hasta 62 y en Turismos hasta 84.'],
    ['meta', 'Estudiar, clases y entrenar', 'Preparan el próximo torneo: a quién vigilar, un reto con premio y tu forma física.'],
    ['moneda', 'Otros trabajos', 'Desguace, radio, karts, pasear a clientes o probar frenos. Cada semana salen dos, y los karts siempre si empezaste allí.']], 'Si algo sale apagado, la propia tarjeta dice por qué no se puede.'],
  'c-calendario': ['El calendario', 'El año tiene 52 semanas y aquí se ve mes a mes.', [
    ['copa', 'Torneos oficiales', 'Hay 24 en el año, más o menos uno cada dos semanas. La última semana es la del ascenso y el descenso.'],
    ['seguir', 'Pasar de semana', 'Las acciones que no gastes se pierden. Al pasar llegan ofertas, noticias, cobros y pagos.'],
    ['moneda', 'Una vez al mes', 'Se pagan los sueldos de tu gente y la sede.'],
    ['sobre', 'Semanas especiales', 'Feria, frío, calor, puente, fútbol o huelga de grúas cambian lo que ganas esa semana en el taller, en los actos o con tus marcas.']], 'Mirando dos o tres semanas por delante sabes cuándo toca ahorrar y cuándo preparar el coche.'],
  'c-temporada': ['Los 24 torneos', 'La temporada entera, con sus fechas, sus circuitos y tus resultados.', [
    ['copa', 'Los puntos caducan', 'Cada resultado cuenta 52 semanas. Al volver al mismo torneo un año después, el nuevo sustituye al viejo.'],
    ['meta', 'Lo que defiendes', 'Si pone «Defiendes», son los puntos que perderás esa semana si no los repites.']], ''],
  'c-gp': ['Un torneo oficial', 'Tres carreras y una clasificación general. Es lo que da puntos.', [
    ['gente', 'Tu cat', 'Se corre en grupos de doce, por orden de clasificación. La 1 cat es la de los mejores y la que más puntos reparte. También paga entero: la 2 paga un 12 % menos, y de la 3 para abajo, casi una cuarta parte menos. En Amateur, todas pagan igual.'],
    ['llave', 'Los daños siguen', 'Lo que se rompa en una carrera pasa a la siguiente. Entre ellas se arregla con tus recambios, que gastan horas, o pagando al taller del circuito.'],
    ['volante', 'El límite de potencia', 'Tu coche no puede pasar de los caballos de tu categoría. En Élite no hay límite.'],
    ['estrella', 'Abandonar', 'Lo que ya has corrido cuenta. En las carreras que te falten sumas cero puntos.']], 'Antes de apuntarte, mira los consejos de tu equipo: dicen qué ruedas llevar para el tiempo que va a hacer.'],
  'c-carreras': ['Carreras por dinero', 'Dan dinero y no puntos. Cambian cada semana, y también los coches que dejan entrar.', [
    ['moneda', 'Retos', 'En el duelo y en el «Todo al ganador» se apuesta, hasta 150 € en Amateur, 500 € en Turismos y 1.500 € en Élite. Si pierdes o te retiras, te quedas sin ello. En la eliminación no se apuesta.'],
    ['meta', 'Carreras sueltas', 'Una carrera y a cobrar. Gastan una acción, igual que los retos.'],
    ['copa', 'Torneos y copas', 'Dos o tres carreras con premio en cada una y otro en la general. Gastan dos acciones.'],
    ['estrella', 'Coche de premio', 'Cada tres semanas hay una carrera en la que el ganador se lleva un coche, de serie o tuneado. Si ya lo tienes, cobras.'],
    ['volante', 'Qué coches entran', 'Cada tarjeta lo dice: caballos, tracción, año, carrocería o tipo de motor.'],
    ['bajar', 'Ganar siempre abajo', 'Desde la séptima victoria del año por debajo de tu categoría, esas pruebas pagan un 6 % menos cada vez, hasta la mitad.']], 'Un segundo coche barato que cumpla otra limitación te abre muchas carreras.'],
  'c-copa': ['Antes de apuntarte', 'Los datos de la carrera: circuito, tiempo, coches que entran y lo que gasta.', [
    ['volante', 'Tu coche', 'En el siguiente paso eliges con cuál corres. Si ninguno cumple, te enseña los que se pueden comprar.'],
    ['ajustes', 'Dificultad', 'Con rivales más duros, los premios suben. Su coche da lo mismo que el tuyo con las mismas piezas. Si la dejaste fija al empezar, aquí no se cambia.'],
    ['moneda', 'Los premios', 'El último paso los enseña puesto a puesto, junto a los rivales.']], ''],
  'c-previa': ['Antes de cada carrera', 'Aquí decides qué hacer antes de salir a la pista.', [
    ['volante', 'Pruebas libres', 'Para aprender el circuito sin nada en juego: las vueltas que quieras y sin gastar el coche.'],
    ['meta', 'Clasificación', 'Una sola vez: tres vueltas y cuenta la mejor. Hay tráfico, y las gomas blandas duran poco. Si no la corres, deciden tu coche y tu ritmo.'],
    ['rueda', 'Neumáticos', 'Mira la previsión y monta los que tocan. Si puede llover y no tienes de lluvia, los compras aquí mismo.'],
    ['llave', 'Reparar el coche', 'Si está golpeado o gastado, arréglalo aquí antes de salir.'],
    ['lupa', 'Preguntar a tu equipo', 'Qué gomas llevar, dónde frenar y a quién vigilar en esta carrera.'],
    ['escudo', 'Lo que te piden', 'En los torneos oficiales, tu escudería dice qué puesto espera y cómo vas en el campeonato.']], ''],
  pista: ['En la pista', 'Lo básico para conducir. Vale para todas las carreras.', [
    ['mando', 'Los mandos', 'R2 acelera, L2 frena, Cuadrado es el freno de mano y Triángulo cambia la cámara. Con teclado: flechas o WASD, Espacio y C.'],
    ['ajustes', 'A tu manera', 'En Opciones, Mando y teclas, cambias los botones o un volante con pedales. Cuánta hierba se ve, en Imagen; si va a tirones, menos calidad.'],
    ['rueda', 'Tus neumáticos', 'Son los cuatro cuadros junto al cuentavueltas: azul, fríos; verde, en su punto; rojo, pasados. Fríos agarran poco.'],
    ['volante', 'El peso se nota', 'Frena en línea recta y suelta antes de girar. Si levantas el pie de golpe en plena curva, la trasera se va.'],
    ['sonido', 'La radio y la música', 'Tu ingeniero te canta distancias y gomas. La canción sale abajo, en el centro. En Opciones eliges la lista.'],
    ['escudo', 'Las ayudas', 'Frenos, tracción, estabilidad y volante. Se cambian en la pausa, cuando quieras, y a los rivales no les afecta.']], 'Pegado a la trasera de otro coche vas a rebufo y corres más en recta. En la pausa hay un modo foto y, al acabar, puedes ver tus mejores jugadas.'],
  normas: ['Las normas de la carrera', 'Son las mismas para ti y para los rivales.', [
    ['bandera', 'Bandera amarilla', 'Hay un accidente cerca y en esa zona no se adelanta. Si pasas a alguien, tienes 12 segundos para devolverle el puesto. Si no, 5 segundos de sanción.'],
    ['coche', 'Coche de seguridad', 'Sale si la pista queda cortada. Todos van en fila detrás, sin adelantar, y tu coche frena solo para no pasarle. Se vuelve a correr en la línea de meta.'],
    ['lupa', 'Los comisarios', 'Miran cada golpe fuerte. Si la culpa es tuya, son 5 segundos, o 10 si es serio. Los toques más leves son avisos: perdonan dos.'],
    ['meta', 'Zonas con conos', 'Mientras retiran un coche se cierra medio carril. Quien se mete dentro queda descalificado, salvo que le empujen.']], 'En el mapa, el triángulo amarillo es el peligro y el cuadrado amarillo, el coche de seguridad. Los segundos de sanción se suman al acabar.'],
  companeros: ['Tus compañeros en carrera', 'Hoy corres con gente de tu escudería. En la pista os ayudáis.', [
    ['gente', 'Se respetan', 'No se te tiran por dentro. Os seguís a rebufo, y el de atrás cubre al de delante si llega otro.'],
    ['mando', 'Hablar con uno', 'Con Círculo, o con Retroceso en el teclado. Si lo tienes delante, le pides paso. Si lo tienes detrás, que te cubra.'],
    ['escudo', 'Órdenes de equipo', 'A veces te pedirán que dejes pasar al que va más rápido. Hacer caso no da ni quita dinero, pero si no lo haces correrá por su cuenta hasta la meta.'],
    ['meta', 'La última vuelta', 'Ya no hay cambios: se mantienen los puestos.']], 'Con volante, es el botón de volver. Las demás escuderías hacen lo mismo.'],
  lluvia: ['Correr con lluvia', 'Hoy puede haber agua en la pista. Cambia cómo se conduce y qué gomas llevar.', [
    ['rueda', 'Qué gomas', 'Con la pista mojada, las de lluvia. Si solo caen cuatro gotas aguantan las de seco. En seco, las de lluvia se queman.'],
    ['reloj', 'La previsión', 'En el marcador, en «Previsión», pone lo que viene y cuándo. Cuanto más lejos, menos seguro.'],
    ['llave', 'Cambiarlas en carrera', 'Si hay agua ese día, los boxes están abiertos aunque la carrera sea corta. Si no llevas las que hacen falta, allí se compran.'],
    ['gota', 'Cómo se conduce', 'Frena antes, no pises los pianos y cruza los charcos recto. Cuando escampa, la trazada se seca primero.']], 'A los rivales les pasa lo mismo, y unos son mejores que otros en mojado.'],
  boxes: ['Parar en boxes', 'Para echar gasolina, cambiar gomas o arreglar el coche en plena carrera.', [
    ['reloj', 'Cuándo se puede', 'En las carreras largas, siempre: la gasolina no llega y hay que parar una vez. En las demás, con una avería seria o si hay agua.'],
    ['mando', 'El panel', 'L1 o la Q lo abren y bajan de línea; R1 o la E cambian lo elegido. Para parar, pon en «Sí» la línea «Entrar en esta vuelta».'],
    ['bidon', 'Lo que pides', 'Gasolina, neumáticos y reparaciones. Cuanto más pidas, más tiempo parado. Si no tocas nada, hacen lo que aconseja tu equipo.'],
    ['volante', 'El equipo conduce', 'En la calle de boxes el coche va solo hasta su plaza y vuelve a salir. Tú recuperas el volante en la pista.'],
    ['moneda', 'La factura', 'Lo que arreglan en boxes te sirve para acabar la carrera. El golpe sigue en el coche y se repara después.']], ''],
  'c-ascenso': ['Subir y bajar', 'Hay tres categorías: Amateur, Turismos y Élite. En cada una se corre con más potencia y se cobra más.', [
    ['copa', 'Clasificarte', 'En la última semana del año, los 24 primeros de la tabla van a la fase de ascenso y suben diez. El campeón del año sube solo con correrla.'],
    ['moneda', 'La licencia', 'Para subir hay que comprarla: 12.000 € la de Turismos y 45.000 € la de Élite. Vale para siempre, aunque bajes. Al subir recibes 3.000 € en Turismos y 12.000 € en Élite para el coche.'],
    ['meta', 'La fase final', 'Tres contrarrelojes. Se suma tu mejor vuelta de cada circuito y suben los más rápidos.'],
    ['bajar', 'El descenso', 'Los 24 últimos de Turismos y de Élite se juegan la permanencia igual, y bajan diez. Si te toca y no la corres, bajas.']], 'Empieza a ahorrar para la licencia a mitad de temporada.'],
  'c-marcas': ['El concesionario', 'Primero se elige la marca y después el coche.', [
    ['moneda', 'El precio', 'Con el dinero del principio llegan unos pocos coches. No hace falta gastarlo todo.'],
    ['volante', 'La potencia', 'Mira los caballos y hasta dónde llega con piezas: tiene que caber en tu categoría.'],
    ['rueda', 'La tracción', 'Delantera, fácil y segura. Trasera, más viva. Total, la mejor en mojado y al salir de las curvas.']], 'Guarda algo de dinero para neumáticos, recambios y la primera reparación.'],
  'c-modelos': ['Elegir un coche', 'Sus datos, comparados con los demás.', [
    ['estrella', 'Rendimiento (PR)', 'Una sola nota que junta motor, peso, frenos y agarre. Cuanto más alta, más rápido en un circuito.'],
    ['ajustes', 'La barra amarilla', 'Hasta dónde puede llegar con piezas sin salirse de tu categoría.'],
    ['meta', 'Verde y rojo', 'La diferencia con el coche que llevas ahora: verde si mejora, rojo si empeora.'],
    ['volante', 'La barra de potencia', 'Dónde está el coche y qué categorías alcanza.'],
    ['pincel', 'El color', 'Se elige antes de pagar. Después se cambia en el taller de tuning.']], 'Un coche ligero y con buenos frenos gana a menudo a otro con más caballos.'],
  'c-garaje': ['Tus coches', 'La ficha completa de cada coche tuyo.', [
    ['volante', 'Correr con él', 'El elegido es el que sale en las carreras. Puedes tener varios para distintas limitaciones.'],
    ['llave', 'Fiabilidad', 'Si baja, el coche puede dejarte tirado en plena carrera.'],
    ['moneda', 'Vender', 'Te dan menos de lo que costó. Las piezas y el buen estado cuentan.']], ''],
  'c-vender': ['Vender un coche', 'Dos formas de quitarte un coche: rápida o bien pagada.', [
    ['moneda', 'Ahora mismo', 'Cobras en el acto, pero menos. Se va con sus piezas, sus ruedas y sus recambios.'],
    ['sobre', 'Con un anuncio', 'Eliges entre tres precios y las ofertas llegan al correo. Tú decides cuál aceptas.'],
    ['meta', 'El precio', 'Uno alto da más dinero, pero tarda más en encontrar comprador.'],
    ['llave', 'Cómo está', 'Un coche golpeado o gastado vale menos. Arréglalo antes si compensa.']], 'Mientras está anunciado puedes seguir corriendo con él. El único que tienes no se puede vender.'],
  'c-asesor': ['Qué coche comprar', 'Tu equipo te dice qué coches te convienen ahora y por qué.', [
    ['volante', 'La lista', 'Mira tu dinero, tu categoría y las carreras que puedes correr. Pulsa uno para ver su ficha.'],
    ['gente', 'Un asesor de verdad', 'Tu familia sabe lo justo. Un asesor de coches contratado compara más y se equivoca menos.'],
    ['moneda', 'El que sobra', 'También te dice cuál de los tuyos conviene vender.']], ''],
  'c-taller': ['El taller', 'Piezas que cambian cómo corre el coche. Puedes probarlas todas: solo se paga lo que dejes puesto al salir.', [
    ['estrella', 'Lo que más cunde', 'La primera de la lista es la que más tiempo da por cada euro. En todas ves los PR que suman y lo que cambia el coche.'],
    ['ajustes', 'Los grupos', 'Motor, transmisión, chasis, y ruedas y frenos.'],
    ['llave', 'Reforzar el motor', 'Cada motor aguanta hasta un tope de caballos. Con el interior reforzado admite más.'],
    ['meta', 'El límite', 'Las piezas de motor suben los caballos. Si pasas del límite de tu categoría, el coche no puede puntuar.'],
    ['copa', 'Las piezas mejores', 'Se abren al acabar torneos oficiales de tu categoría, quedes como quedes. Las últimas, al subir.']], 'Con la potencia al límite se sigue ganando tiempo con frenos, suspensión, neumáticos y menos peso.'],
  'c-tuning': ['El taller de tuning', 'Para dejar el coche a tu gusto. Casi todo es solo aspecto.', [
    ['pincel', 'Los apartados', 'Pintar, Vinilos y dorsal, Piezas, Ruedas, y Luces y cristales. Se cambia con L1 y R1, o con Q y E. Las aletas de encima de las ruedas están en Piezas.'],
    ['volante', 'Lo que sí se nota', 'Alerones, delanteras, traseras, faldones, capós, techo, aletas y llantas cambian un poco el agarre, el peso o la velocidad punta. Faros extra, colas de escape y fibra de carbono, casi nada. Te lo dice antes de pagar.'],
    ['lupa', 'Lo que no encaja', 'Cada pieza se hace a la medida del coche. Si una no vale para el tuyo, lo dice. Las colas de escape valen para todos menos los eléctricos.'],
    ['estrella', 'Llamar la atención', 'Un coche vistoso da más fama en los actos con aficionados.'],
    ['moneda', 'Pagar', 'Se ve todo puesto antes de pagar.']], 'Los rivales también montan estas piezas, con las mismas cuentas.'],
  'c-cuidado': ['Reparar y revisar', 'Los golpes, las averías y el desgaste de cada parte del coche.', [
    ['llave', 'Golpes', 'Un coche golpeado corre, frena o gira peor. También se rompen lunas, faros y retrovisores. Aquí se ve qué parte es y cuánto cuesta.'],
    ['gota', 'Revisiones', 'Aceite, frenos y demás se gastan al correr. Los líquidos envejecen aunque el coche no salga.'],
    ['meta', 'Fiabilidad', 'Una nota de 0 a 100. Al 70 % de su vida, una pieza empieza a rendir menos y puede romperse en carrera. Rota, arreglarla cuesta más del doble.'],
    ['moneda', 'Con tus manos', 'En las tareas de la semana puedes arreglarlo tú. Sale más barato que el taller, y cuanto mejor lo hagas, más ahorras.']], ''],
  'c-almacen': ['El almacén', 'Los recambios y neumáticos que tienes guardados.', [
    ['almacen', 'Recambios', 'En un torneo, montarlos no cuesta dinero, solo horas. Sin ellos hay que pagar al taller del circuito, un 25 % más caro.'],
    ['volante', 'Para cada coche', 'Un recambio solo sirve para el coche del que es. Con un golpe fuerte pueden hacer falta dos o tres.'],
    ['rueda', 'Neumáticos', 'Cada juego se gasta y ocupa sitio. En tierra y en nieve los pone la organización, y los tuyos no se gastan.'],
    ['moneda', 'El espacio', 'Empiezas con 10 huecos y se puede ampliar hasta 24.']], 'Para un torneo, lleva uno de motor, otro de suspensión y un juego de lluvia si el cielo no está claro.'],
  'c-gomas': ['Tus neumáticos', 'Los juegos que tienes y cuál va montado.', [
    ['rueda', 'Desgaste', 'Un juego gastado agarra menos y se calienta antes.'],
    ['reloj', 'Fríos y pasados', 'La primera vuelta es para calentarlos: fríos agarran poco. Si los castigas se recalientan y también pierden.'],
    ['gota', 'Los de lluvia', 'Con la pista mojada de verdad son los mejores. En seco se queman y van despacio.'],
    ['moneda', 'Cuál comprar', 'De cada tipo ves el agarre, cómo va en frío, lo que dura y qué tal en mojado y en tierra. Cuanto más agarra, antes se gasta.']], ''],
  'c-vestir': ['Tu piloto', 'Su cara, el peinado, el casco, el mono y la ropa de calle. Es gratis y no cambia nada en la pista.', [
    ['casco', 'Diez apartados', 'Con L1 y R1, o con Q y E, pasas de la cabeza a los ojos, la nariz, el pelo, el casco o la ropa. Cada uno enseña de cerca lo que cambias, y con el stick derecho le das la vuelta.'],
    ['imagen', 'Se ve en todas partes', 'En el podio, en la firma y en tu ficha se le ve la cara. Dentro del coche lleva siempre el casco y el mono.'],
    ['escudo', 'El mono de tu escudería', 'Al firmar, tú y tus mecánicos lleváis sus colores. Para ponerte el tuyo: Mono de carreras, Tu mono.']], ''],
  'c-crono': ['Contra tu fantasma', 'Tú solo en el circuito, contra tu mejor vuelta.', [
    ['volante', 'Para entrenar', 'No gasta acciones ni estropea el coche.'],
    ['copa', 'Medallas', 'Cada circuito da una nota y medallas de bronce, plata y oro. Mil puntos es igualar el tiempo de referencia.']], 'Es la mejor forma de aprender un circuito antes de un torneo.'],
  'c-equipo': ['Personal y sueldos', 'Los puestos de tu equipo y quién los ocupa.', [
    ['gente', 'Los puestos', 'Son ocho, uno por persona. Cada uno mejora una cosa: reparaciones más baratas, mejores consejos, más avisos por la radio, más patrocinadores…'],
    ['estrella', 'El nivel', 'De Aprendiz a Leyenda. Cuanto más sabe, más se nota y más cobra. Aprenden trabajando y con cursos.'],
    ['casco', 'El ánimo', 'Sube si ganáis, si cobran a tiempo y con una cena al mes. Si se hunde, se van.'],
    ['moneda', 'Contratos', 'Duran 3, 6 o 12 meses y se renuevan en los dos últimos. Despedir antes cuesta uno o dos meses de sueldo.']], 'No hay límite: contrata a todos los que quieran venir y puedas pagar.'],
  'c-puesto': ['Fichar a alguien', 'Los que buscan trabajo este mes para ese puesto.', [
    ['estrella', 'Nivel', 'Cuanto mejor es, más cobra y más exige. Los buenos miran tu categoría y tu prestigio, y pueden decirte que no.'],
    ['moneda', 'Negociar', 'Con los expertos se habla de sueldo y de meses. Si aprietas demasiado, se levantan de la mesa.'],
    ['gente', 'Si ya tienes a alguien', 'Aquí le subes el sueldo, le pagas un curso, le renuevas o le despides.']], 'Cada mes cambian los candidatos.'],
  'c-auto': ['Encargos automáticos', 'Tu equipo repara y compra por su cuenta, al pasar de semana y antes de cada carrera.', [
    ['gente', 'Quién lo hace', 'Repara el jefe de mecánicos. Los recambios y los neumáticos los compra el jefe de compras. Sin ellos no hay encargos.'],
    ['moneda', 'Presupuesto', 'Tú dices cuánto pueden gastar a la semana y cuánto dinero no se toca nunca.'],
    ['almacen', 'Mínimos', 'Cuántos recambios de cada clase quieres tener siempre.'],
    ['rueda', 'Neumáticos', 'Con qué desgaste los cambian por unos nuevos.']], ''],
  'c-consejos': ['Los consejos', 'Lo que ve cada uno de tu equipo en la próxima carrera.', [
    ['rueda', 'Ruedas y tiempo', 'Qué montar según lo que vaya a llover.'],
    ['volante', 'Curvas y rivales', 'Dónde se gana tiempo y a quién hay que vigilar.'],
    ['estrella', 'Se equivocan', 'Cuanto más nivel tienen, más cuentan y menos fallan.']], ''],
  telefono: ['El teléfono', 'De vez en cuando te llaman: tu club de fans, un rival, una marca, tu jefe, un compañero o alguien que se equivoca de número.', [
    ['gente', 'Contestar', 'Eliges qué dices. Puede cambiar el dinero, la fama, el ánimo de tu equipo, el ambiente de la escudería o tus acciones.'],
    ['sobre', 'No cogerlo', 'También puedes dejarlo sonar. Si era importante, te escriben al correo.'],
    ['estrella', 'Lo que viene después', 'Algunas llamadas tienen continuación semanas más tarde. Acuérdate de lo que prometes.'],
    ['sonido', 'Las voces', 'Cada persona tiene la suya. Se apagan en Opciones, Sonido.']], ''],
  prensa: ['La prensa', 'De vez en cuando los periodistas quieren hablar contigo, sobre todo después de un torneo.', [
    ['sonido', 'Entrevista o sala', 'A veces es una pregunta suelta. Si acabas un torneo entre los tres primeros, lo normal es la rueda de prensa: tres preguntas seguidas.'],
    ['estrella', 'Lo que dices cuenta', 'Cambia tu fama, el trato con tus marcas, el ánimo de tu equipo y la tensión o el respeto de tu rival. Al salir de la sala ves cuánto.'],
    ['seguir', 'No contestar', 'Puedes pasar a la siguiente pregunta, pero callarse también quita un poco de fama.'],
    ['gente', 'Los rivales también hablan', 'Sus frases salen en las noticias, y a ellos también les cambian la fama.']], 'Picar a un rival da que hablar, pero luego irá a por ti en la pista.'],
  'c-correo': ['El correo', 'Aquí llega todo: patrocinadores, contratos, compras y cosas que pasan.', [
    ['sobre', 'Las que piden respuesta', 'Lo que contestes tiene consecuencias en el dinero, la fama o el ánimo.'],
    ['reloj', 'Tres semanas', 'Es lo que hay para contestar. Después, la carta se cierra sola.'],
    ['lupa', 'La bandeja', 'Con L1 y R1, o con Q y E, ves todo, lo que no has leído o lo que espera respuesta.']], 'Échale un ojo antes de pasar de semana.'],
  'c-escuderia': ['Tu escudería', 'Aquí se firma, se cobra y se responde ante el jefe.', [
    ['moneda', 'Dos pagos', 'El sueldo llega cada mes. El reparto, al acabar la temporada, si la escudería ha ganado dinero.'],
    ['meta', 'Tres objetivos', 'Cada temporada te piden tres cosas. Cada una que cumplas paga un tercio de la prima. Si no cumples ninguna, el jefe pierde la confianza.'],
    ['estrella', 'Los encargos', 'Algunas semanas el jefe te pide algo para el torneo. Es dinero extra, y casi no enfada si no sale.'],
    ['gente', 'Cómo te ve el jefe', 'Contento, te renueva. Si se harta, te echa antes de tiempo y te paga dos meses.'],
    ['gente', 'El ambiente', 'Cambia con lo que les contestas al teléfono. Si es bueno, te pasan notas del próximo torneo. Si es malo, el jefe se cansa.'],
    ['escudo', 'Acabar el contrato', 'En las últimas doce semanas del último año renuevas o firmas con otra. Romperlo antes cuesta cuatro meses de sueldo. Si subes de categoría se acaba, te despiden con dos sueldos y buscas otra.']], 'Faltar a un torneo oficial es lo que peor sienta.'],
  'c-elegir': ['Tus tres ofertas', 'Antes de empezar, tres escuderías te ponen un contrato delante.', [
    ['moneda', 'Lo que pagan', 'Un sueldo al mes y una prima por los tres objetivos. La ambiciosa paga más; la modesta, menos.'],
    ['meta', 'Lo que piden', 'Tres objetivos para el año, escritos en cada oferta. Cuanto más paga, más difíciles son.'],
    ['coche', 'El coche', 'Lo pones tú, elijas la que elijas. Esta primera oferta no se negocia y dura una temporada.'],
    ['volante', 'Por libre', 'También puedes no firmar. Más adelante podrás pedir plaza en otra.']], ''],
  'c-objetivos': ['Objetivos', 'Todo lo que te piden y lo que se prevé, en una sola página.', [
    ['copa', 'Lo que pide en cada torneo', 'Un puesto, según tu coche y tus últimos torneos. Lo ves antes de cada carrera, y cumplirlo contenta al jefe.'],
    ['escudo', 'De tu escudería', 'Sus tres objetivos del año, con lo que llevas, lo que te falta y lo que paga cada uno.'],
    ['moneda', 'De tus patrocinadores', 'El objetivo de cada marca, su premio y las semanas que quedan.'],
    ['coche', 'Según tu coche', 'Compara el tuyo con los que corren contigo y cuenta tus tres últimos torneos. De ahí sale dónde acabarías el próximo y la general.'],
    ['moneda', 'Dinero hasta fin de año', 'Sueldos, marcas, premios y gastos fijos que quedan. No cuenta piezas, reparaciones, carreras por dinero ni trabajos.']], 'Es una previsión, no una promesa: si cambias de coche o de resultados, cambia.'],
  'c-escuderias': ['Campeonato de escuderías', 'Todas las de tu categoría, y también las de las demás.', [
    ['lupa', 'Pedir plaza', 'Entra en la ficha de una y pide sitio. Gasta una acción y verás antes lo que piensan de ti.'],
    ['gente', 'Con cinco no caben más', 'Si están completos, tienes que rendir más que el peor de los suyos para ocupar su lugar.'],
    ['reloj', 'Si te dicen que no', 'Te explican qué falta. A esa no se le puede volver a pedir hasta cinco semanas después.'],
    ['estrella', 'Pasan cosas', 'A cualquiera le puede entrar un inversor, un robo o un jefe nuevo. El dinero que entra o sale cambia el reparto de fin de año.']], 'Empieza por las modestas: las grandes miran quién viene de su cantera.'],
  'c-libres': ['Mercado de pilotos', 'Quién está sin escudería y quién ha cambiado de sitio este año.', [
    ['gente', 'Los libres', 'Siguen corriendo por su cuenta. Las escuderías con un hueco llaman a los mejores de esta lista.'],
    ['reloj', 'Fin de año', 'Al acabar la temporada se renueva, se despide y se ficha. Los rivales también saben decir que no.'],
    ['moneda', 'El tope de Élite', 'En Élite hay tope de gasto: quien paga a una figura tiene menos para los demás. Por eso las mejores cambian a menudo de equipo.']], 'Si corres por libre, tú también sales aquí.'],
  'c-patro': ['Patrocinadores', 'Marcas que te pagan cada semana por llevar su pegatina en el coche.', [
    ['moneda', 'Negociar', 'Cambias el dinero, las semanas y los objetivos. Tienes cuatro argumentos, uno de cada, y el reloj corre. Pedir mucho puede acabar en nada.'],
    ['meta', 'Objetivos y actos', 'Si los cumples pagan un extra. Si fallas, o te saltas un torneo oficial, se enfadan y pueden marcharse.'],
    ['copa', 'La prima por ganar', 'Entera en los torneos oficiales. En las demás carreras, un tercio.'],
    ['estrella', 'De dos a ocho', 'Empiezas con dos huecos. Con más prestigio y más fama se abren hasta ocho, y vienen marcas mejores.']], 'Un contrato modesto que cumples vale más que uno grande que pierdes.'],
  'c-pegas': ['Pegatinas y vinilo', 'Cómo se ven tus patrocinadores en el coche.', [
    ['imagen', 'La pegatina es obligatoria', 'La lleva puesta mientras dura el contrato. El logotipo es suyo; tú decides en cuál de los diez sitios va.'],
    ['otra', 'Cambiar de sitio', 'Si en ese sitio ya hay otra, se cambian entre ellas.'],
    ['mando', 'Míralo por todos lados', 'El coche se gira hacia el sitio que eliges. Tú también puedes girarlo y acercarlo: con la palanca derecha, o arrastrando con el ratón y con la rueda. Si aún no tienes coche, las ves en uno de muestra.'],
    ['escudo', 'Las de tu escudería', 'Si tienes contrato, sus dos marcas van también en tu coche y se colocan igual.'],
    ['coche', 'Vestir el coche entero', 'Con los colores de una marca, esa marca te paga un 15 % más. Con los de tu escudería, el sueldo sube un 10 %.']], ''],
  'c-noticias': ['Las noticias', 'Lo último de tu categoría y de las demás.', [
    ['lupa', 'De quién hablan', 'Pulsa una noticia sobre un piloto para abrir su ficha.'],
    ['volante', 'Sirven para correr', 'Si un rival tiene el coche roto o viene en racha, sale aquí.']], ''],
  'c-ranking': ['La clasificación', 'Todos los pilotos de cada categoría, por puntos.', [
    ['coche', 'El coche de cada uno', 'Al señalar a un piloto salen a la derecha su coche y el logotipo de su escudería. Gíralo y acércalo con la palanca derecha, o arrastrando con el ratón y con la rueda.'],
    ['copa', 'La raya', 'Los que están por encima van a la fase de ascenso. Por debajo de la otra, a la de descenso.'],
    ['moneda', 'El premio del año', 'Al acabar cobran los diez primeros. El campeón, 1.000 € en Amateur, 5.000 € en Turismos y 30.000 € en Élite. Con la dificultad sube o baja.'],
    ['casco', 'Las fichas', 'Pulsa un piloto para ver su carácter, su coche y su historia.'],
    ['gente', 'Los más jóvenes', 'Hay otra tabla con los Sub-21 y los Sub-25 de todas las categorías. Es solo para mirar.']], ''],
  'c-rival': ['La ficha de un piloto', 'Cómo es, qué coche lleva y qué ha ganado.', [
    ['estrella', 'Las notas', 'Habilidad, experiencia, salida, rebufo y cómo va con lluvia. También su ánimo y su fama. En Élite hay años buenos y malos, y aquí lo pone.'],
    ['volante', 'El carácter', 'Un temerario se tira a todo y falla más. Un calculador espera su momento.'],
    ['meta', 'La tuya', 'Nueve notas que cambian poco a poco con cada torneo: salida, pelea, limpieza, frenada, neumáticos…'],
    ['copa', 'Retarle a un duelo', 'Si es tu rival y corre en tu categoría, desde su ficha te juegas el dinero con él.']], ''],
  'c-records': ['Los récords', 'La vuelta más rápida de cada circuito en cada categoría.', [
    ['meta', 'Batirlos', 'Vale cualquier carrera del modo carrera. Las vueltas contra tu fantasma no cuentan.']], ''],
  'c-datos': ['Estadísticas', 'Los números de tu carrera y los del resto.', [
    ['estrella', 'Qué ver', 'Con L1 y R1, o con Q y E: tu carrera, las carreras de la semana, la general y la forma, los mejores tiempos, el palmarés, los pilotos y los circuitos.']], ''],
  'c-informe': ['El informe', 'Lo que has averiguado del próximo torneo.', [
    ['meta', 'La vuelta para ganar', 'Compárala con la tuya en las pruebas libres para saber si hay que apretar.'],
    ['casco', 'Los rivales', 'Quién es la referencia, quién sale mejor y cuánto te saca su coche en cada circuito.']], ''],
  club: ['El club', 'Lo que construyes alrededor de las carreras, temporada a temporada.', [
    ['sede', 'La sede', 'De un garaje alquilado a una fábrica. Abarata el taller y ayuda a entrenar.'],
    ['coche', 'Segunda mano y clásicos', 'Coches baratos con historia, y viejas glorias que se arreglan pieza a pieza.'],
    ['pesa', 'Forma física', 'En las carreras largas, quien no entrena pierde agarre. A los rivales les pasa lo mismo.'],
    ['volante', 'Piques y fichajes', 'Los rivales con los que tienes historia, y la gente que puedes traerte de otros equipos.'],
    ['copa', 'Museo y relevo', 'Tus coches y trofeos, y quién seguirá cuando dejes el volante.']], 'Nada de esto es obligatorio. Lo primero sigue siendo tener un coche que corra.'],
  'c-sede': ['La sede', 'El sitio donde trabaja tu equipo.', [
    ['moneda', 'Lo que cuesta', 'La mudanza se paga una vez y el mantenimiento, cada mes. Si faltan dos pagos seguidos, toca mudarse.'],
    ['llave', 'Lo que da', 'Reparaciones y restauraciones más baratas, mejores entrenamientos y gente más contenta.'],
    ['estrella', 'La fama', 'Cada paso pide más: nadie alquila una fábrica a un desconocido.'],
    ['volante', 'Andar por dentro', 'Te mueves con el stick izquierdo o con WASD y miras con el derecho, las flechas o el ratón. Cada sitio abre lo suyo.']], ''],
  'c-segunda': ['Segunda mano', 'Coches usados que cambian cada semana. Algunos traen averías que nadie te cuenta.', [
    ['lupa', 'Mirarlo antes', 'Un vistazo por debajo cuesta poco. Un mecánico contratado ve más y no cobra aparte.'],
    ['moneda', 'Regatear', 'Solo una vez por coche. Con una avería a la vista es más fácil.'],
    ['llave', 'El motor cansado', 'Con muchos kilómetros se pierde algo de potencia. En «Reparar y revisar» se puede rehacer.']], 'Los rivales también compran aquí. Si te gusta uno, no te duermas.'],
  'c-clasico': ['Restaurar un clásico', 'Ocho partes, una a una.', [
    ['almacen', 'Las piezas', 'Originales, de ahora o lo que haya. Cambian el precio y la nota final.'],
    ['ajustes', 'El orden', 'El chasis va primero y la pintura, al final.'],
    ['reloj', 'El tiempo', 'Cada parte gasta una acción. Un mecánico experto adelanta trabajo él solo.'],
    ['copa', 'Al acabar', 'Te lo quedas, lo expones en el museo o se lo vendes a un coleccionista.']], ''],
  'c-fisico': ['Forma física', 'En las carreras largas, un piloto cansado lleva el coche con menos precisión.', [
    ['pesa', 'Entrenar', 'Hay tres planes y cada uno gasta una acción. El fuerte sube más, pero deja cansancio para el fin de semana.'],
    ['reloj', 'Descansar', 'El cansancio baja solo cada semana, y antes si te cuidas.'],
    ['casco', 'Los rivales', 'También se cansan, con la misma cuenta que tú.']], 'Llega descansado a los torneos importantes.'],
  'c-rivales': ['Piques y respeto', 'Los pilotos con los que tienes historia. La cuenta no se borra, aunque pasen temporadas.', [
    ['volante', 'En la pista', 'Pelear cerca y sin tocarse da respeto. Los golpes lo quitan.'],
    ['sonido', 'Fuera de la pista', 'Puedes felicitar a un rival, picarle en la prensa o entrenar con él si te respeta.'],
    ['estrella', 'El respeto', 'Quien te respeta deja de ir a por ti en las carreras.']], ''],
  'c-fichajes': ['Mercado de fichajes', 'La gente buena no está siempre en paro.', [
    ['gente', 'Traerte a alguien', 'Pagas su cláusula y el otro equipo se queda sin él. También puede decirte que no.'],
    ['sobre', 'Cuando te lo quitan', 'Te avisan por correo. Puedes igualar, dar una prima, cobrar la cláusula o recordarle el contrato.']], 'A quien le quitas un mecánico no se le olvida en unas cuantas carreras.'],
  'c-museo': ['El museo', 'Los coches con los que corriste y lo que ganaste con ellos.', [
    ['coche', 'Los coches', 'Dona uno de los tuyos o lleva un clásico restaurado. Se pueden volver a sacar.'],
    ['copa', 'La vitrina', 'Los tres primeros de cada torneo se guardan solos.'],
    ['moneda', 'Las visitas', 'Con un cuartel general se cobra entrada.']], ''],
  'c-legado': ['Retirada y relevo', 'Un día dejarás el volante, y el equipo seguirá.', [
    ['gente', 'Quedarte de jefe', 'Fichas a un piloto joven y sigues en tu categoría. Cobra cada mes.'],
    ['casco', 'La familia', 'Alguien con tu apellido empieza desde abajo, con tu garaje.']], 'Se puede a los 33 años, o con seis temporadas corridas. No tiene vuelta atrás.'],
  mapa: ['El mapamundi', 'Los países del campeonato, con sus circuitos.', [
    ['monte', 'Moverse', 'Elige un continente y luego un país.'],
    ['copa', 'En cada país', 'Su torneo, cuándo se corre, sus copas y la historia de sus circuitos.']], ''],
  workshop: ['El box del torneo', 'Entre una carrera y la siguiente se arregla el coche aquí.', [
    ['llave', 'Con lo que llevas', 'Los recambios que trajiste no cuestan dinero, pero montarlos gasta horas. Hay cuatro entre carreras, y más con un buen jefe de mecánicos.'],
    ['moneda', 'Pagando', 'El taller del circuito lo arregla sin gastar tus horas, un 25 % más caro que en la oficina.'],
    ['meta', 'El orden', 'Primero motor y suspensión, que es lo que quita tiempo. La chapa y los cristales pueden esperar.']], ''],
};
/** Los apartados de «Cómo se juega», donde se relee todo. Cada tema está en uno solo. */
export const GROUPS = [
  ['oficina', 'La oficina', ['resumen', 'c-tareas', 'c-calendario', 'telefono', 'c-correo', 'prensa', 'c-dorsal', 'c-vestir']],
  ['correr', 'Las carreras', ['semana', 'c-temporada', 'c-gp', 'c-carreras', 'c-copa', 'c-previa', 'workshop', 'c-informe', 'c-crono', 'c-ascenso']],
  ['pista', 'En la pista', ['pista', 'normas', 'companeros', 'lluvia', 'boxes', 'c-gomas']],
  ['coches', 'Los coches', ['garaje', 'c-marcas', 'c-modelos', 'c-asesor', 'c-segunda', 'c-garaje', 'c-vender', 'c-taller', 'c-tuning', 'c-cuidado', 'c-almacen', 'c-clasico']],
  ['rivales', 'Los demás', ['liga', 'c-ranking', 'c-rival', 'c-rivales', 'mundo', 'c-noticias', 'mapa', 'c-records', 'c-datos']],
  ['equipo', 'Tu equipo', ['equipo', 'c-equipo', 'c-puesto', 'c-auto', 'c-consejos', 'c-fichajes', 'c-patro', 'c-pegas']],
  ['escuderia', 'La escudería', ['escuderia', 'c-elegir', 'c-escuderia', 'c-objetivos', 'c-escuderias', 'c-libres']],
  ['club', 'El club', ['club', 'c-sede', 'c-fisico', 'c-museo', 'c-legado']],
];
/** Lo que se explica al salir a la pista: el primero que falte por ver y venga a cuento. `agua`: hoy puede llover; `larga`: hay que parar a repostar; `sola`: sin rivales o de eliminación, donde no hay ni normas ni boxes. */
export const trackTopic = (C, { agua, larga, sola, amigos } = {}) => ['pista', agua && 'lluvia', ...(sola ? [] : [larga && 'boxes', 'normas', amigos && 'companeros', 'boxes'])].find(k => k && unseen(C, k)) || '';
/** Páginas que se explican con el tema de otra. */
const SAME = { 'c-usado': 'c-segunda', 'c-pique': 'c-rivales', 'c-plantel': 'c-escuderias', 'c-carta': 'c-correo', 'c-jovenes': 'c-ranking', 'c-comprar': 'c-modelos', 'c-ficha': 'c-modelos', 'c-pais': 'mapa' };
/** Pasos sueltos que ya se explican en el paso anterior o antes de crear el piloto. */
export const PLAIN = ['c-deuda', 'c-piloto', 'c-duracion', 'c-reinicios', 'c-dificultad', 'c-candado', 'c-tutorial', 'c-gp-coche', 'c-gp-ajustes', 'c-gp-fin', 'c-copa-coche', 'c-copa-ajustes', 'c-copa-fin', 'c-crono-coche', 'c-crono-fin'];
/** Adónde lleva cada tarjeta de la oficina que no se llama igual que su página. */
export const TILES = { news: 'c-noticias', rank: 'c-ranking', work: 'c-tareas', spon: 'c-patro', metas: 'c-objetivos', cal: 'c-calendario', up: 'c-ascenso', car: 'c-garaje', races: 'c-carreras', team: 'c-consejos', crew: 'c-equipo', tips: 'c-consejos', jobs: 'c-auto', hire: 'c-puesto', pay: 'c-equipo', mail: 'c-correo', care: 'c-cuidado', box: 'c-almacen', parts: 'c-taller', tune: 'c-tuning', kit: 'c-vestir', buy: 'c-marcas', sell: 'c-vender', advice: 'c-asesor', crono: 'c-crono', rec: 'c-records', stat: 'c-datos', yo: 'c-rival', foe: 'c-rival', map: 'mapa', sede: 'c-sede', usados: 'c-segunda', fisico: 'c-fisico', clasico: 'c-clasico', piques: 'c-rivales', museo: 'c-museo', fichar: 'c-fichajes', legado: 'c-legado', esc: 'c-escuderia', esct: 'c-escuderias', escc: 'c-escuderia', escm: 'c-libres', escp: 'c-pegas', escr: 'c-ranking' };
/** El tema de una página; en la oficina, el del apartado abierto. */
export const topicOf = (page, tab) => page === 'c-hub' ? TOPICS[tab] ? tab : 'resumen' : TOPICS[SAME[page] || page] ? SAME[page] || page : '';
export const newTuto = (on = false) => ({ on: !!on, seen: [] });
/** Las partidas de antes no tienen tutorial: siguen como siempre. */
export const cleanTuto = raw => ({ on: raw?.on === true, seen: [...new Set((Array.isArray(raw?.seen) ? raw.seen : []).filter(k => TOPICS[k]))] });
/** ¿Falta por visitar? `k`: un tema o una página. */
export const unseen = (C, k) => { const t = topicOf(k) && k !== 'c-hub' ? topicOf(k) : k; return !!C.tuto?.on && !!C.pilot && !!TOPICS[t] && !C.tuto.seen.includes(t); };
export const see = (C, k) => { if (!unseen(C, k)) return false; C.tuto.seen.push(topicOf(k) || k); return true; };
/** Cuántos temas se han visto y cuántos hay. */
export const progress = C => [C.tuto.seen.length, Object.keys(TOPICS).length];
/** Encender, apagar o volver a empezar. */
export function setTuto(C, what) { if (what === 'otra') C.tuto = newTuto(true); else C.tuto.on = !!what; return true; }
