// El tutorial del modo carrera: qué explica cada panel la primera vez que se entra, cuáles faltan por ver y la bolita amarilla que los señala. Se elige al crear el piloto y se puede encender o apagar en Opciones. Sin dependencias.
/** Cada tema: título, para qué sirve, puntos [icono, qué, explicación] y un consejo. */
export const TOPICS = {
  resumen: ['Tu oficina', 'Desde aquí se lleva todo el modo carrera. Eres piloto y mánager a la vez: corres, cuidas el coche, ganas dinero y subes de categoría.', [
    ['meta', 'La tarjeta grande', 'Siempre es lo siguiente que te conviene hacer: comprar coche, apuntarte al torneo oficial o correr la fase de ascenso.'],
    ['estrella', 'Las acciones', 'Cada semana tienes tres. Un torneo o una copa gastan dos; una carrera suelta, un trabajo o un acto, una. Cuando se acaban, se pasa de semana.'],
    ['copa', 'Los apartados', 'Resumen, Correr, Garaje, Competición, Mundo y Equipo. Se cambia con L1 y R1, o con Q y E.'],
    ['moneda', 'Arriba a la derecha', 'Tu categoría, el límite de potencia de tu coche y el dinero que tienes.']], 'La bolita amarilla marca lo que todavía no has visitado. Al entrar te lo explico y se apaga.'],
  semana: ['Correr', 'Todo lo que se puede correr y cuándo.', [
    ['copa', 'Campeonato oficial', 'Los 24 torneos del año. Son los únicos que dan puntos para la clasificación y para subir de categoría.'],
    ['moneda', 'Carreras por dinero', 'Retos, sueltas, torneos de la semana y copas. No dan puntos, pero pagan las facturas.'],
    ['meta', 'Ascenso', 'A final de año, los mejores se juegan subir a la categoría siguiente.'],
    ['estrella', 'Calendario', 'Mira qué viene antes de gastar las acciones: un torneo necesita dos.']], 'Si esta semana hay torneo oficial, guárdate dos acciones para él.'],
  garaje: ['El garaje', 'Tus coches y todo lo que se les hace.', [
    ['volante', 'Tu coche', 'La ficha con sus datos. Si tienes varios, ahí eliges con cuál corres.'],
    ['llave', 'Reparar y revisar', 'Los golpes y el desgaste se quedan en el coche hasta que los arreglas.'],
    ['almacen', 'Almacén', 'Recambios y neumáticos que llevas a los torneos.'],
    ['ajustes', 'Taller y tuning', 'En el taller se gana rendimiento. En el tuning solo cambia el aspecto.'],
    ['moneda', 'Comprar y vender', 'El concesionario, la venta de los coches que ya no usas y el consejo de cuál comprar.']], 'Una admiración junto al nombre del apartado quiere decir que el coche necesita algo.'],
  liga: ['Competición', 'Cómo vas tú y cómo van los demás.', [
    ['copa', 'Clasificación', 'Los puntos de los torneos oficiales de las últimas 52 semanas.'],
    ['meta', 'Ascenso y descenso', 'Lo que te falta para subir y si corres peligro de bajar.'],
    ['casco', 'Tu ficha', 'Tus notas de piloto: salen de cómo corres de verdad.'],
    ['volante', 'Tu rival', 'Con el que más te peleas en la pista. Aparece solo, a base de carreras.']], ''],
  escuderia: ['Escudería', 'Cinco pilotos que corren para el mismo nombre. Puedes fichar por una y seguir llevando tu coche.', [
    ['escudo', 'Tu contrato', 'Sueldo cada mes, reparto a final de año y un objetivo con prima. Se negocia, y pueden decirte que no.'],
    ['copa', 'El campeonato', 'Cada escudería suma los puntos de sus cinco pilotos en los torneos oficiales.'],
    ['gente', 'Los cinco', 'También compites con tus compañeros: quien más puntos pone, más se lleva del reparto.'],
    ['moneda', 'Dos patrocinadores más', 'Son de la escudería y van cambiando. Sus pegatinas se suman a las tuyas, en el sitio que elijas.']], 'Para que te quieran cuentan tu coche, tus resultados en los torneos oficiales y tu prestigio.'],
  mundo: ['El mundo', 'Lo que pasa fuera de tu garaje.', [
    ['sobre', 'Noticias', 'Resultados, fichajes, averías y líos de los demás pilotos.'],
    ['monte', 'Mapamundi', 'Los países y sus circuitos.'],
    ['estrella', 'Estadísticas y récords', 'Tu evolución, los mejores de cada categoría y la vuelta rápida de cada circuito.']], ''],
  equipo: ['Tu equipo', 'La gente que trabaja contigo. Empiezas con alguien de tu familia, que no cobra.', [
    ['gente', 'Contratar', 'Mecánicos, ingenieros y demás profesionales. Cobran cada mes y cada uno mejora una cosa.'],
    ['lupa', 'Consejos', 'Qué ruedas llevar, cómo coger las curvas y a quién vigilar.'],
    ['almacen', 'Encargos', 'Que reparen y compren recambios sin pedírselo.'],
    ['moneda', 'Sueldos', 'Lo que se va cada mes. Si no te llega, tendrás que vender coches, recambios o licencias para pagar.']], 'No contrates a nadie hasta tener dinero para dos o tres meses de sueldo.'],
  'c-dorsal': ['Tu número', 'El dorsal es tuyo toda la temporada y sale en el coche, en la clasificación y en los resultados.', [
    ['casco', 'Los ocupados', 'Dos pilotos no pueden llevar el mismo. Los que ya tienen dueño salen marcados.'],
    ['estrella', 'Cambiarlo', 'Cada temporada nueva puedes elegir otro.']], ''],
  'c-tareas': ['Qué hacer esta semana', 'Aquí se gastan las acciones. Arriba están las carreras; abajo, lo que se hace fuera de la pista.', [
    ['estrella', 'Lo que cuesta', 'Cada tarjeta dice arriba cuántas acciones gasta. Las que ponen «Gratis» no gastan ninguna.'],
    ['llave', 'Trabajar en el taller', 'Dinero seguro. Cuanto mejor lo hagas, más cobras y mejores encargos te dan.'],
    ['casco', 'Actos y aficionados', 'Suben la fama. Con más fama llegan mejores patrocinadores.'],
    ['meta', 'Estudiar y clases', 'Preparan el próximo torneo: a quién vigilar y un reto que da premio.']], 'Si algo sale apagado, la propia tarjeta dice por qué no se puede.'],
  'c-calendario': ['El calendario', 'El año tiene 52 semanas y aquí se ve mes a mes.', [
    ['copa', 'Torneos oficiales', 'Hay 24 en el año, más o menos uno cada dos semanas.'],
    ['estrella', 'Pasar de semana', 'Las acciones que no gastes se pierden. Al pasar llegan ofertas, noticias, cobros y pagos.'],
    ['moneda', 'Los sueldos', 'Se pagan una vez al mes.'],
    ['sobre', 'Semanas especiales', 'Rebajas, feria, ola de calor o huelga cambian lo que se paga o se gana esa semana.']], 'Mirando dos o tres semanas por delante sabes cuándo toca ahorrar y cuándo preparar el coche.'],
  'c-temporada': ['Los 24 torneos', 'La temporada entera, con sus fechas, sus circuitos y tus resultados.', [
    ['copa', 'Los puntos caducan', 'Cada resultado cuenta 52 semanas. Al volver al mismo torneo un año después, el nuevo sustituye al viejo.'],
    ['meta', 'Lo que defiendes', 'Si pone «Defiendes», son los puntos que perderás esa semana si no los repites.']], ''],
  'c-gp': ['Un torneo oficial', 'Tres carreras y una clasificación general. Es lo que da puntos.', [
    ['gente', 'Tu cat', 'Corres con los once pilotos más cercanos a ti en la clasificación. La 1 cat es la de los mejores y la que más puntos reparte.'],
    ['llave', 'Los daños siguen', 'Lo que se rompa en una carrera pasa a la siguiente. Entre ellas se arregla con tus recambios o pagando al taller del circuito.'],
    ['volante', 'El límite de potencia', 'Tu coche no puede pasar de los caballos de tu categoría.'],
    ['estrella', 'Abandonar', 'En las carreras que dejes sin correr sumas cero puntos.']], 'Antes de apuntarte, mira los consejos de tu equipo: dicen qué ruedas llevar para el tiempo que va a hacer.'],
  'c-carreras': ['Carreras por dinero', 'Dan dinero y no puntos. Cambian cada semana, y también los coches que dejan entrar.', [
    ['moneda', 'Retos con apuesta', 'Pones dinero y, si ganas, te llevas más. Si pierdes, lo pierdes.'],
    ['meta', 'Carreras sueltas', 'Una carrera y a cobrar. Gastan una acción.'],
    ['estrella', 'Coche de premio', 'Cada tres semanas hay una carrera en la que el ganador se lleva un coche: unas veces de serie y otras tuneado. Si ya lo tienes, cobras.'],
    ['copa', 'Torneos y copas', 'Tres carreras con premio en cada una y otro en la general. Gastan dos.'],
    ['volante', 'Qué coches entran', 'Cada tarjeta lo dice: caballos, tracción o tipo de coche.']], 'Un segundo coche barato que cumpla otra limitación te abre muchas carreras.'],
  'c-copa': ['Antes de apuntarte', 'Los datos de la carrera: circuito, tiempo, coches que entran y lo que gasta.', [
    ['volante', 'Tu coche', 'En el siguiente paso eliges con cuál corres. Si ninguno cumple, te enseña los que se pueden comprar.'],
    ['ajustes', 'Dificultad', 'Con rivales más duros, los premios suben. Si la dejaste fija al empezar, aquí no se cambia.'],
    ['moneda', 'Los premios', 'El último paso los enseña puesto a puesto, junto a los rivales.']], ''],
  'c-previa': ['Entre carreras', 'La central del torneo: aquí decides qué hacer antes de cada carrera.', [
    ['volante', 'Pruebas libres', 'Para aprender el circuito sin nada en juego.'],
    ['meta', 'Clasificación', 'Tu mejor vuelta decide desde dónde sales. Si no la corres, la parrilla se calcula con tu coche y tu ritmo.'],
    ['rueda', 'Neumáticos', 'Mira el tiempo y monta los que tocan. Con lluvia, unos de seco no agarran.'],
    ['llave', 'Reparar el coche', 'Si está golpeado o gastado, arréglalo aquí antes de salir.']], ''],
  'c-ascenso': ['Subir y bajar', 'Hay tres categorías: Amateur, Turismos y Élite. En cada una se corre con más potencia y se cobra más.', [
    ['copa', 'Clasificarte', 'Al acabar la temporada, los primeros de la tabla van a la fase de ascenso.'],
    ['moneda', 'La licencia', 'Para subir hay que comprar la licencia de la categoría siguiente. Vale para siempre.'],
    ['meta', 'La fase final', 'Tres contrarrelojes. Se suma tu mejor vuelta de cada circuito y suben los más rápidos.'],
    ['bajar', 'El descenso', 'Los últimos de Turismos y de Élite se juegan la permanencia igual.']], 'Empieza a ahorrar para la licencia a mitad de temporada.'],
  'c-marcas': ['El concesionario', 'Primero se elige la marca y después el coche.', [
    ['moneda', 'El precio', 'Con el dinero del principio llegan unos pocos coches. No hace falta gastarlo todo.'],
    ['volante', 'La potencia', 'Mira los caballos y hasta dónde llega con piezas: tiene que caber en tu categoría.'],
    ['rueda', 'La tracción', 'Delantera, fácil y segura. Trasera, más viva. Total, la mejor en mojado y al salir de las curvas.']], 'Guarda algo de dinero para neumáticos, recambios y la primera reparación.'],
  'c-modelos': ['Elegir un coche', 'Sus datos, comparados con los demás.', [
    ['estrella', 'Rendimiento (PR)', 'Una sola nota que junta motor, peso, frenos y agarre. Cuanto más alta, más rápido en un circuito.'],
    ['ajustes', 'La barra amarilla', 'Hasta dónde puede llegar con piezas sin salirse de tu categoría.'],
    ['meta', 'Verde y rojo', 'La diferencia con el coche que llevas ahora: verde si mejora, rojo si empeora.'],
    ['volante', 'La barra de potencia', 'Dónde está el coche y qué categorías alcanza.'],
    ['casco', 'El color', 'Se elige antes de pagar. Después se cambia en el taller de tuning.']], 'Un coche ligero y con buenos frenos gana a menudo a otro con más caballos.'],
  'c-garaje': ['Tus coches', 'La ficha completa de cada coche tuyo.', [
    ['volante', 'Correr con él', 'El elegido es el que sale en las carreras. Puedes tener varios para distintas limitaciones.'],
    ['llave', 'Fiabilidad', 'Si baja, el coche puede dejarte tirado en plena carrera.'],
    ['moneda', 'Vender', 'Te dan menos de lo que costó. Las piezas y el buen estado cuentan.']], ''],
  'c-vender': ['Vender un coche', 'Dos formas de quitarte un coche: rápida o bien pagada.', [
    ['moneda', 'Ahora mismo', 'Cobras en el acto, pero menos. Se va con sus piezas, sus ruedas y sus recambios.'],
    ['sobre', 'Con un anuncio', 'Pones precio y las ofertas llegan al correo. Tú decides cuál aceptas.'],
    ['meta', 'El precio', 'Uno alto da más dinero, pero tarda más en encontrar comprador.'],
    ['llave', 'Cómo está', 'Un coche golpeado o gastado vale menos. Arréglalo antes si compensa.']], 'Mientras está anunciado puedes seguir corriendo con él.'],
  'c-asesor': ['Qué coche comprar', 'Tu equipo te dice qué coches te convienen ahora y por qué.', [
    ['volante', 'La lista', 'Mira tu dinero, tu categoría y las carreras que puedes correr. Pulsa uno para ver su ficha.'],
    ['gente', 'Un asesor de verdad', 'Tu familia sabe lo justo. Un asesor de coches contratado compara más y se equivoca menos.'],
    ['moneda', 'El que sobra', 'También te dice cuál de los tuyos conviene vender.']], ''],
  'c-taller': ['El taller', 'Piezas que cambian cómo corre el coche: motor, intercooler, embrague, cambio, frenos, suspensión, peso y ruedas.', [
    ['estrella', 'Qué mejora', 'Cada pieza dice cuántos PR suma, y al ponerte encima ves lo que cambia en potencia, frenada, agarre y peso.'],
    ['llave', 'Reforzar el motor', 'Cada motor aguanta hasta un tope de caballos. Con el interior reforzado admite más.'],
    ['meta', 'El límite', 'Las piezas de motor suben los caballos. Si pasas del límite de la categoría, el coche no puede puntuar.'],
    ['copa', 'Las piezas mejores', 'Se abren al ir subiendo y ganando.'],
    ['moneda', 'Pagar', 'Puedes probar varias y pagarlas juntas al salir.']], 'Con la potencia al límite se sigue ganando tiempo con frenos, suspensión, neumáticos y menos peso.'],
  'c-tuning': ['El taller de tuning', 'Aquí solo cambia el aspecto. Nada de lo que hagas lo vuelve más rápido.', [
    ['ajustes', 'Qué hay', 'Pintura, vinilos, llantas, faldones, alerones, capós, cristales, luces y dorsales.'],
    ['lupa', 'Lo que no encaja', 'Si una pieza no vale para tu coche, lo dice.'],
    ['moneda', 'Pagar', 'Se ve todo puesto antes de pagar.']], ''],
  'c-cuidado': ['Reparar y revisar', 'Los golpes, las averías y el desgaste de cada parte del coche.', [
    ['llave', 'Golpes', 'Un coche golpeado corre, frena o gira peor. Aquí se ve qué parte es y cuánto cuesta.'],
    ['gota', 'Revisiones', 'Aceite, frenos y demás se gastan con las carreras. Dejarlo sale más caro.'],
    ['meta', 'Fiabilidad', 'Es la probabilidad de acabar sin sustos. Antes de un torneo, mejor alta.']], 'Arreglarlo con tus manos, en las tareas de la semana, sale más barato que pagar al taller.'],
  'c-almacen': ['El almacén', 'Los recambios y neumáticos que tienes guardados.', [
    ['almacen', 'Recambios', 'En un torneo, montarlos sale gratis. Sin ellos, paga el taller del circuito, un 25 % más caro.'],
    ['rueda', 'Neumáticos', 'Cada juego se gasta y tiene su tiempo: seco, lluvia o nieve.'],
    ['moneda', 'El espacio', 'Al principio cabe poco. Se puede ampliar.']], 'Para un torneo, lleva al menos algo de carrocería y un juego de lluvia si el cielo no está claro.'],
  'c-gomas': ['Tus neumáticos', 'Los juegos que tienes y cuál va montado.', [
    ['rueda', 'Desgaste', 'Un juego gastado agarra menos y se calienta antes.'],
    ['gota', 'Temperatura', 'Cada compuesto trabaja bien entre unos grados. Muy blando en un día de calor se deshace.']], ''],
  'c-vestir': ['Tu piloto', 'Su cara, el peinado, el casco, el mono y la ropa de calle. Es gratis y no cambia nada en la pista.', [
    ['casco', 'Diez apartados', 'Con L1 y R1, o con Q y E, pasas de la cabeza a los ojos, la nariz, el pelo, el casco o la ropa. Cada uno enseña de cerca lo que cambias, y con el stick derecho le das la vuelta.'],
    ['casco', 'Se ve en todas partes', 'En el podio, en la firma y en tu ficha se le ve la cara. Dentro del coche lleva siempre el casco y el mono.']], ''],
  'c-crono': ['Contra tu fantasma', 'Tú solo en el circuito, contra tu mejor vuelta.', [
    ['volante', 'Para entrenar', 'No gasta acciones ni estropea el coche.'],
    ['copa', 'Medallas', 'Cada circuito da una nota y medallas de bronce, plata y oro.']], 'Es la mejor forma de aprender un circuito antes de un torneo.'],
  'c-equipo': ['Personal y sueldos', 'Los puestos de tu equipo y quién los ocupa.', [
    ['gente', 'Los puestos', 'Cada uno mejora una cosa: reparaciones más baratas, mejores consejos, más patrocinadores…'],
    ['estrella', 'El ánimo', 'Sube si ganáis y si cobran a tiempo. Si se hunde, se van.'],
    ['gente', 'Cuántos', 'No hay límite: contrata a todos los que quieran venir y puedas pagar.'],
    ['moneda', 'Contratos', 'Duran unos meses. Se pueden renovar o acabar antes, pagando.']], ''],
  'c-puesto': ['Fichar a alguien', 'Los que buscan trabajo este mes para ese puesto.', [
    ['estrella', 'Nivel', 'Cuanto mejor es, más cobra y más exige. Los buenos miran tu categoría y tu prestigio, y pueden decirte que no.'],
    ['moneda', 'Negociar', 'Con los expertos se habla de sueldo y de meses. Si aprietas demasiado, se levantan de la mesa.']], 'Cada mes cambian los candidatos.'],
  'c-auto': ['Encargos automáticos', 'Tu equipo repara y compra por su cuenta.', [
    ['moneda', 'Presupuesto', 'Tú dices cuánto pueden gastar al mes y no pasan de ahí.'],
    ['almacen', 'Mínimos', 'Cuántos recambios y juegos de ruedas quieres tener siempre.']], ''],
  'c-consejos': ['Los consejos', 'Lo que ve cada uno de tu equipo en la próxima carrera.', [
    ['rueda', 'Ruedas y tiempo', 'Qué montar según lo que vaya a llover.'],
    ['volante', 'Curvas y rivales', 'Dónde se gana tiempo y a quién hay que vigilar.'],
    ['estrella', 'Se equivocan', 'Cuanto más nivel tienen, más cuentan y menos fallan.']], ''],
  telefono: ['El teléfono', 'De vez en cuando te llaman: tu club de fans, un rival, una marca o alguien que se equivoca de número.', [
    ['gente', 'Contestar', 'Eliges qué dices. Puede cambiar el dinero, la fama, el ánimo de tu equipo o tus acciones.'],
    ['estrella', 'Lo que viene después', 'Algunas llamadas tienen continuación semanas más tarde. Acuérdate de lo que prometes.']], ''],
  'c-correo': ['El correo', 'Aquí llega todo: patrocinadores, contratos, compras y cosas que pasan.', [
    ['sobre', 'Las que piden respuesta', 'Lo que contestes tiene consecuencias en el dinero, la fama o el ánimo.'],
    ['estrella', 'Caducan', 'Algunas ofertas solo valen unas semanas.']], 'Échale un ojo antes de pasar de semana.'],
  'c-escuderia': ['Tu escudería', 'Aquí se firma, se cobra y se responde ante el jefe.', [
    ['moneda', 'Dos pagos', 'El sueldo llega cada mes. El reparto, al acabar la temporada, si la escudería ha ganado dinero.'],
    ['meta', 'El objetivo', 'Uno por temporada. Si lo cumples, cobras la prima. Si no, el jefe pierde la confianza.'],
    ['meta', 'Los encargos', 'Algunas semanas el jefe te pide algo para el torneo. Es dinero extra, y casi no enfada si no sale.'],
    ['gente', 'Compañeros en carrera', 'No se te tiran por dentro y te cubren si van detrás. Con Círculo, o Retroceso en el teclado, pides paso o que te cubran. Si te ordenan dejar pasar y no lo haces, tu compañero correrá por su cuenta.'],
    ['escudo', 'Acabar el contrato', 'En las últimas doce semanas del año puedes renovar o firmar con otra para el siguiente. Romperlo antes cuesta dinero.']], 'Faltar a un torneo oficial es lo que peor sienta.'],
  'c-escuderias': ['Campeonato de escuderías', 'Todas las de tu categoría, y también las de las demás.', [
    ['lupa', 'Pedir plaza', 'Entra en la ficha de una y pide sitio. Gasta una acción y verás antes lo que piensan de ti.'],
    ['gente', 'Con cinco no caben más', 'Si están completos, tienes que rendir más que el peor de los suyos para ocupar su lugar.']], 'Empieza por las modestas: las grandes miran quién viene de su cantera.'],
  'c-libres': ['Mercado de pilotos', 'Quién está sin escudería y quién ha cambiado de sitio este año.', [
    ['gente', 'Los libres', 'Siguen corriendo por su cuenta. Las escuderías con un hueco llaman a los mejores de esta lista.'],
    ['reloj', 'Fin de año', 'Al acabar la temporada se renueva, se despide y se ficha. Los rivales también saben decir que no.']], 'Si corres por libre, tú también sales aquí.'],
  'c-patro': ['Patrocinadores', 'Marcas que te pagan cada semana por llevar su pegatina en el coche.', [
    ['moneda', 'Negociar', 'Se habla de dinero, de semanas y de objetivos. Pedir mucho puede acabar en nada.'],
    ['meta', 'Objetivos', 'Si los cumples pagan un extra. Si no, se enfadan y pueden marcharse.'],
    ['estrella', 'De dos a ocho', 'Empiezas con dos huecos. Con más prestigio y más fama se abren hasta ocho, y vienen marcas mejores.']], 'Un contrato modesto que cumples vale más que uno grande que pierdes.'],
  'c-pegas': ['Pegatinas y vinilo', 'Cómo se ven tus patrocinadores en el coche.', [
    ['imagen', 'La pegatina es obligatoria', 'La lleva puesta mientras dura el contrato. El logotipo es suyo; tú decides en qué parte del coche va.'],
    ['otra', 'Cambiar de sitio', 'Si en ese sitio ya hay otra, se cambian entre ellas.'],
    ['coche', 'El vinilo de la marca', 'Puedes vestir el coche entero con los colores de uno de ellos. Esa marca te paga un 15 % más.']], ''],
  'c-noticias': ['Las noticias', 'Lo último de tu categoría y de las demás.', [
    ['lupa', 'De quién hablan', 'Pulsa una noticia sobre un piloto para abrir su ficha.'],
    ['volante', 'Sirven para correr', 'Si un rival tiene el coche roto o viene en racha, sale aquí.']], ''],
  'c-ranking': ['La clasificación', 'Todos los pilotos de cada categoría, por puntos.', [
    ['copa', 'La raya', 'Los que están por encima van a la fase de ascenso. Por debajo de la otra, a la de descenso.'],
    ['casco', 'Las fichas', 'Pulsa un piloto para ver su carácter, su coche y su historia.']], ''],
  'c-rival': ['La ficha de un piloto', 'Cómo es, qué coche lleva y qué ha ganado.', [
    ['estrella', 'Las notas', 'Habilidad, experiencia, salida, rebufo y cómo va con lluvia.'],
    ['volante', 'El carácter', 'Un temerario se tira a todo y falla más. Un calculador espera su momento.'],
    ['meta', 'La tuya', 'Tus notas cambian poco a poco con cada torneo.']], ''],
  'c-records': ['Los récords', 'La vuelta más rápida de cada circuito en cada categoría.', [
    ['meta', 'Batirlos', 'Vale cualquier carrera del modo carrera. Las vueltas contra tu fantasma no cuentan.']], ''],
  'c-datos': ['Estadísticas', 'Los números de tu carrera y los del resto.', [
    ['estrella', 'Qué ver', 'Cambia arriba entre tu evolución, las carreras de la última semana, los pilotos, los tiempos, los circuitos y el palmarés.']], ''],
  'c-informe': ['El informe', 'Lo que has averiguado del próximo torneo.', [
    ['meta', 'La vuelta para ganar', 'Compárala con la tuya en las pruebas libres para saber si hay que apretar.']], ''],
  club: ['El club', 'Lo que construyes alrededor de las carreras, temporada a temporada.', [
    ['sede', 'La sede', 'De un garaje alquilado a una fábrica. Abarata el taller y ayuda a entrenar.'],
    ['coche', 'Segunda mano y clásicos', 'Coches baratos con historia, y viejas glorias que se arreglan pieza a pieza.'],
    ['pesa', 'Forma física', 'En las carreras largas, quien no entrena pierde agarre. A los rivales les pasa lo mismo.'],
    ['copa', 'Museo y relevo', 'Tus coches y trofeos, y quién seguirá cuando dejes el volante.']], 'Nada de esto es obligatorio. Lo primero sigue siendo tener un coche que corra.'],
  'c-sede': ['La sede', 'El sitio donde trabaja tu equipo.', [
    ['moneda', 'Lo que cuesta', 'La mudanza se paga una vez y el mantenimiento, cada mes. Si faltan dos pagos seguidos, toca mudarse.'],
    ['llave', 'Lo que da', 'Reparaciones y restauraciones más baratas, mejores entrenamientos y gente más contenta.'],
    ['estrella', 'La fama', 'Cada paso pide más: nadie alquila una fábrica a un desconocido.']], ''],
  'c-segunda': ['Segunda mano', 'Coches usados que cambian cada semana. Algunos traen averías que nadie te cuenta.', [
    ['lupa', 'Mirarlo antes', 'Un vistazo por debajo cuesta poco. Un mecánico contratado ve más y no cobra aparte.'],
    ['moneda', 'Regatear', 'Solo una vez por coche. Con una avería a la vista es más fácil.'],
    ['llave', 'El motor cansado', 'Con muchos kilómetros se pierde algo de potencia. En «Reparar y revisar» se puede rehacer.']], 'Los rivales también compran aquí. Si te gusta uno, no te duermas.'],
  'c-clasico': ['Restaurar un clásico', 'Ocho partes, una a una.', [
    ['almacen', 'Las piezas', 'Originales, de ahora o lo que haya. Cambian el precio y la nota final.'],
    ['reloj', 'El tiempo', 'Cada parte gasta una acción. Un mecánico experto adelanta trabajo él solo.'],
    ['copa', 'Al acabar', 'Te lo quedas, lo expones en el museo o se lo vendes a un coleccionista.']], ''],
  'c-fisico': ['Forma física', 'En las carreras largas, un piloto cansado lleva el coche con menos precisión.', [
    ['pesa', 'Entrenar', 'Gasta acciones. Fuerte sube más, pero deja cansancio para el fin de semana.'],
    ['reloj', 'Descansar', 'El cansancio baja solo cada semana, y antes si te cuidas.'],
    ['casco', 'Los rivales', 'También se cansan, con la misma cuenta que tú.']], 'Llega descansado a los torneos importantes.'],
  'c-rivales': ['Piques y respeto', 'Los pilotos con los que tienes historia. La cuenta no se borra, aunque pasen temporadas.', [
    ['volante', 'En la pista', 'Pelear cerca y sin tocarse da respeto. Los golpes lo quitan.'],
    ['sonido', 'Fuera de la pista', 'Puedes felicitar a un rival, picarle en la prensa o entrenar con él si te respeta.'],
    ['estrella', 'El respeto', 'Quien te respeta deja de ir a por ti en las carreras.']], ''],
  'c-fichajes': ['Mercado de fichajes', 'La gente buena no está siempre en paro.', [
    ['gente', 'Traerte a alguien', 'Pagas su cláusula y el otro equipo se queda sin él.'],
    ['sobre', 'Cuando te lo quitan', 'Te avisan por correo. Puedes igualar, dar una prima, cobrar la cláusula o recordarle el contrato.']], 'A quien le quitas un mecánico no se le olvida en unas cuantas carreras.'],
  'c-museo': ['El museo', 'Los coches con los que corriste y lo que ganaste con ellos.', [
    ['coche', 'Los coches', 'Dona uno de los tuyos o lleva un clásico restaurado. Se pueden volver a sacar.'],
    ['copa', 'La vitrina', 'Los tres primeros de cada torneo se guardan solos.'],
    ['moneda', 'Las visitas', 'Con un cuartel general se cobra entrada.']], ''],
  'c-legado': ['Retirada y relevo', 'Un día dejarás el volante, y el equipo seguirá.', [
    ['gente', 'Quedarte de jefe', 'Fichas a un piloto joven y sigues en tu categoría. Cobra cada mes.'],
    ['casco', 'La familia', 'Alguien con tu apellido empieza desde abajo, con tu garaje.']], 'Se puede a los 33 años, o con seis temporadas corridas.'],
  mapa: ['El mapamundi', 'Los países del campeonato, con sus circuitos.', [
    ['monte', 'Moverse', 'Elige un continente y luego un país.'],
    ['copa', 'En cada país', 'Su torneo, cuándo se corre, sus copas y la historia de sus circuitos.']], ''],
  workshop: ['El box del torneo', 'Entre una carrera y la siguiente se arregla el coche aquí.', [
    ['llave', 'Con lo que llevas', 'Solo sirven los recambios que trajiste. Elige lo que más se note.'],
    ['meta', 'El orden', 'Primero ruedas, dirección y frenos. La chapa puede esperar.']], ''],
};
/** Páginas que se explican con el tema de otra. */
const SAME = { 'c-usado': 'c-segunda', 'c-pique': 'c-rivales', 'c-plantel': 'c-escuderias', 'c-carta': 'c-correo', 'c-jovenes': 'c-ranking', 'c-comprar': 'c-modelos', 'c-ficha': 'c-modelos', 'c-pais': 'mapa' };
/** Pasos sueltos que ya se explican en el paso anterior o antes de crear el piloto. */
export const PLAIN = ['c-deuda', 'c-piloto', 'c-duracion', 'c-reinicios', 'c-dificultad', 'c-candado', 'c-tutorial', 'c-gp-coche', 'c-gp-ajustes', 'c-gp-fin', 'c-copa-coche', 'c-copa-ajustes', 'c-copa-fin', 'c-crono-coche', 'c-crono-fin'];
/** Adónde lleva cada tarjeta de la oficina que no se llama igual que su página. */
export const TILES = { news: 'c-noticias', rank: 'c-ranking', work: 'c-tareas', spon: 'c-patro', cal: 'c-calendario', up: 'c-ascenso', car: 'c-garaje', races: 'c-carreras', team: 'c-consejos', crew: 'c-equipo', tips: 'c-consejos', jobs: 'c-auto', hire: 'c-puesto', pay: 'c-equipo', mail: 'c-correo', care: 'c-cuidado', box: 'c-almacen', parts: 'c-taller', tune: 'c-tuning', kit: 'c-vestir', buy: 'c-marcas', sell: 'c-vender', advice: 'c-asesor', crono: 'c-crono', rec: 'c-records', stat: 'c-datos', yo: 'c-rival', foe: 'c-rival', map: 'mapa', sede: 'c-sede', usados: 'c-segunda', fisico: 'c-fisico', clasico: 'c-clasico', piques: 'c-rivales', museo: 'c-museo', fichar: 'c-fichajes', legado: 'c-legado', esc: 'c-escuderia', esct: 'c-escuderias', escc: 'c-escuderia', escm: 'c-libres', escp: 'c-pegas', escr: 'c-ranking' };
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
