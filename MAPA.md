# Mapa del código

Lo hace `node tools/mapa.mjs` (y cada `npm run build`): no se edita a mano. Para no leerlo entero: mira la tabla y luego `grep` de lo que busques, o `node tools/busca.mjs texto`.

## Por dónde empezar

| Quiero cambiar… | Está en |
|---|---|
| Arranque, bucle del juego, cámaras, partida guardada | src/main.js, src/guardado.js, escritorio/guardado.cjs |
| Menús y marcador (qué se pinta y cómo se navega) | src/ui.js, src/ui-*.js, src/index.html (estilos), src/input.js (mando y teclado) |
| Portada, opciones, torneos sueltos, galería de circuitos | src/ui-inicio.js, src/ui-pasos.js, src/torneos.js |
| Modo carrera: reglas, dinero, licencias, semana | src/carrera.js, src/tareas.js, src/oficio.js, src/calendario.js, src/temporada.js |
| Modo carrera: pantallas | src/ui-hub.js, src/ui-carrera.js, src/ui-semana.js, src/ui-previa.js, src/ui-datos.js |
| Rivales, clasificación mundial, puntos | src/mundo.js, src/historia.js, src/enemigo.js, src/numeros.js, src/valoracion.js |
| Fama, prensa y patrocinadores | src/fama.js, src/entrevistas.js, src/patrocinio.js, src/ui-patro.js |
| Equipo contratado, consejos, radio y correo | src/plantilla.js (puestos y ventajas), src/personal.js, src/consejos.js, src/radio.js, src/correo.js, src/ui-equipo.js, src/ui-correo.js |
| Piezas, tuning, precios y grados | src/tienda.js, src/ui-taller.js, src/parts.js, src/aspecto.js, src/grados.js, src/escaparate.js |
| Averías, recambios y neumáticos | src/almacen.js, src/mantenimiento.js, src/workshop.js, src/ui-almacen.js, src/tyres.js |
| Carrera: parrilla, salida, IA, adelantamientos | src/race.js, src/line.js, src/drivers.js |
| Física del coche | engine/ (engine/README.md), src/vehicle.js, src/conduccion.js, src/feel/ |
| Imagen final: color, resplandor, desenfoque, calidades y opciones gráficas | src/post.js, src/graficos.js, src/INFORME-IMAGEN.md, src/light.js, src/themes.js |
| Efectos: humo, chispas, lluvia, rebufo | src/fx.js, src/rain.js, src/estela.js, src/agua.js |
| Coches de Blender: cargar, pintar, romper | src/cars/coche-juego.js, coche3d.js, destruccion.js, deforma3d.js, materiales3d.js, archivos3d.js |
| Coches de Blender: hacerlos | tools/blender/ (lote.py construye, comun.py exporta, comprueba.py revisa), modelos/ESTADO.md, modelos/registro.json |
| Coches de siempre y tuning en 3D | src/cars/car.js, src/cars/paint.js, src/cars/tuning.js, src/cars/vinilos.js, src/cars/inventados/ |
| Circuitos, paisajes y ciudades | src/trackdata.js, src/world.js, src/ground.js, src/paisaje.js, src/zonas.js, src/ciudad.js, src/ciudades.js, src/monumentos.js |
| Sonido y música | src/feel/, src/musica |
| Construir, instalador y versión | build.mjs, tools/version.mjs, tools/escritorio.mjs, escritorio/, .github/workflows/instalador.yml |
| Pruebas | package.json (npm test), tools/run.mjs, tools/e2e.mjs, tools/play.mjs, tools/probar-instalador.mjs |

## El juego (`src/`)

- `src/actos.js` 76 l. Los actos con público: qué pasa en una tarde de firmas y en una exhibición, con su reloj y su nota, y qué te pregunta la gente. Sin pantalla ni sonido; ui-actos.js lo pinta. **Tiene:** ACTS, CROWD, crowdOf, actVerdict, actMult, actJobs, asksOf, SPOTS, Fans, Show, playAct
- `src/agua.js` 3 l. Estado del agua que leen los suelos y la chapa: mojado, película, lluvia, nieve y reloj. En archivo aparte para que los coches no arrastren las láminas del suelo. **Tiene:** WATER
- `src/almacen.js` 106 l. El almacén del modo carrera: lo que lleva roto cada coche, los recambios que tienes y los juegos de neumáticos. Los golpes se quedan hasta que los arreglas, y entre las carreras de una… **Tiene:** FIX, HOURS, SHELVES, LIFE, rateOf, damageOf, setDamage, parts, partOf, hurt, loss, repair, repairAllPrice, repairAll, fit, roomOf, usedOf, freeOf, stock, grow, carried, warnings, setsOf, mounted, tyreText, mount, turn, junk, bestSet, buySet, swapTo, roll,…
- `src/anuncios.js` 111 l. Publicidad de marcas inventadas: cada una con su dibujo, sus letras con volumen y su emblema, pintados aquí mismo en un lienzo; y las pantallas led que van cambiando de anuncio. **Tiene:** MARCAS, anuncio, lamina, liston, cartelera, grande, led, conLed, enCelda, bulto
- `src/aragon.js` 84 l. Paisajes de Aragón: los Mallos de Riglos con su pueblo, el Gállego y los buitres, y Alcañiz con su castillo, los campos y los olivares. **Tiene:** RIVER, RELIEF, carve, KEEP, town, ashlar, landmarks, groves, field, senyera
- `src/aspecto.js` 83 l. Catálogo del taller de tuning: qué se puede poner en cada hueco, cómo se llama y cuánto cuesta. Sin dependencias gráficas. **Tiene:** LOOK, SLOTS, WRAP_PARTS, OWN_TONE, TONE, TONES, stockLook, cleanLook, fitsCar, fitLook, plain, option, kitOf, styleOf, turnLook, rivalLook
- `src/assets.js` 32 l. Recursos fotográficos (CC0, de Poly Haven y ambientCG) incrustados en el propio juego. Se preparan con tools/recursos. **Tiene:** TEX, loadSky
- `src/calendario.js` 16 l. El año del modo carrera: 52 semanas que empiezan en lunes, repartidas en meses de cuatro o cinco como en un calendario de verdad (el de 2026). Sin dependencias. **Tiene:** YEAR, dateOf, monthStart, weekText, daysText, EVENTS, from48
- `src/cantera.js` 33 l. Herramientas de obra para levantar monumentos sobre las mallas de ciudad.js: prismas, cuerpos de revolución, huecos con jambas, linternas, estatuas y estanques. **Tiene:** PI, inside, grey, obra, verde
- `src/carga.js` 39 l. Pantallas de carga: al abrir el juego y al cambiar de circuito. El trazado se dibuja a medida que avanza la carga. **Tiene:** first, card, progress
- `src/carrera.js` 295 l. Modo carrera: partida con dinero, coches comprados, precios, límites de cada motor, licencias y torneos. Sin dependencias gráficas. **Tiene:** START, partPrice, priceOf, gradeNow, gradeText, NEEDS, arrivals, lockOf, LICENSE, powerOf, fitting, roomOf, arcadeIn, newCareer, cleanCareer, garage, SAVES, inUse, cleanSaves, listSaves, pickSave, dropSave, settle, buyCar, resale, sellCar, ORIGINS, AGES,…
- `src/cars/archivos3d.js` 15 l. De dónde salen los coches de Blender: un guion por coche en la carpeta coches3d, al lado de coches.html (los hace tools/coches3d.mjs). Cargados como guiones valen igual desde el disco que… **Tiene:** abre3d
- `src/cars/atlas.js` 52 l. Atlas de detalles de la carrocería: cuatro vistas (costado, techo, frente y zaga) dibujadas en un lienzo por capas. **Tiene:** S, viewsOf, atlasUV, Sketch, paintAtlas, atlasMaps, paintAside, NAMES
- `src/cars/body.js` 251 l. Carrocería: superficie implícita (siluetas lateral, en planta y frontal fundidas) -> malla lisa **Tiene:** smooth, lerp, curve, table, archD, makeField, meshField, buildBody
- `src/cars/c3.js` 74 l. Citroën C3 (1.ª generación, restyling 2005-2009), 5 puertas (medidas calcadas de fotos reales) **Tiene:** C3
- `src/cars/car.js` 185 l. Monta un coche completo: carrocería, cristales, faros, ruedas, interior y luces. Las mallas llegan hechas (horno.js); aquí se visten. **Tiene:** loadModel, fallos, isLoaded, dropModel, adopt, modelOf, ownParts, createCar, drawCluster, MODELS
- `src/cars/clio.js` 63 l. Renault Clio II fase 2 (2001), 3 puertas. Contornos leídos sobre fotos reales proyectadas en el volumen (vistas en metros; 'fan' y 'fanR' en ángulo, altura). **Tiene:** CLIO
- `src/cars/coche-juego.js` 238 l. Los coches de Blender dentro del juego. Da lo mismo que `createCar` de car.js (color, taller, ruedas, luces, daños…) montado sobre Coche3D (nivel 0) y CocheLigero (1 y 2). **Tiene:** modelo3d, sueltaModelo, crearCoche
- `src/cars/coche3d.js` 114 l. Coches modelados en Blender: monta en Three.js lo que lee `formato3d.js` y da funciones sencillas para abrir puertas, capó y portón, girar ruedas y **Tiene:** geometria, refleja, mediaVuelta, aparta, mallas0, mallasN, variante, sueltaMallas, Coche3D, CocheLigero, cargaCoche, cargaNiveles, abreCoche, abreComun
- `src/cars/common.js` 46 l. Estilos de acabado compartidos por el atlas (h = relieve en metros) **Tiene:** ST, circle, bump, archPath, widthOf, windowCut, tailLamp, LENS, headLamp, mirrorZ, fan, fanR, Z0, rectP
- `src/cars/comunes.js` 22 l. Lo que comparten los coches de siempre (car.js) y los de Blender (coche-juego.js): acabados del taller, corona del disco al rojo y fogonazo del escape. **Tiene:** FINISH, CAL, GILT, SHADE, glowRing, flameGeo, flameMaterial
- `src/cars/corsa.js` 61 l. Opel Corsa C (2001), 3 puertas. Contornos leídos sobre fotos reales proyectadas en el volumen. **Tiene:** CORSA
- `src/cars/damage.js` 109 l. Daños visibles. La deformación se calcula en la tarjeta gráfica a partir de los mismos números que usa la física **Tiene:** PART, damageUniforms, regionOf, damageable
- `src/cars/deforma3d.js` 171 l. Cálculo de la deformación de los coches 3D. `nucleo` es una función cerrada, sin nada de fuera, para poder ejecutarla en un Worker (se le pasa su propio texto): el hilo del juego **Tiene:** nucleo, puertoAqui, preparaHilo
- `src/cars/delta.js` 89 l. Lancia Delta HF Integrale Evoluzione (1991-1992), 5 puertas. Contornos leídos sobre fotos reales (medidas en metros). **Tiene:** DELTA
- `src/cars/destruccion.js` 195 l. Destrucción de los coches 3D: mueve los vértices de verdad a partir de cada golpe (punto, dirección, fuerza y forma de lo golpeado) y los va acumulando. **Tiene:** FORMAS, CUPO, Destruccion, desdeZonas, preparaHilo
- `src/cars/driver.js` 95 l. Piloto sentado: mono, arnés, guantes y casco integral. Una sola malla con huesos: los brazos siguen al volante, la mano derecha va a la palanca al cambiar y la cabeza mira hacia la curva. **Tiene:** driverTemplate, Driver
- `src/cars/encaja.js` 36 l. Comprueba si una pieza del taller de tuning encaja en un coche: que toque la chapa, que no la atraviese y que no tape matrícula, luces, escape ni ruedas. Solo lo usa tools/encaje.mjs, que… **Tiene:** encaja
- `src/cars/espejo.js` 29 l. Los coches de medidas libres se guardan a medias: solo el lado derecho (z > 0). Aquí se separa esa mitad al hornear y se rehace la otra al cargar. **Tiene:** flip, both, merge, pairs
- `src/cars/externo.js` 37 l. Coches cuya carrocería es de un artista 3D (créditos en el README). tools/coche3d.mjs deja el modelo en src/assets/modelos3d; **Tiene:** supply, dress
- `src/cars/fiesta.js` 68 l. Ford Fiesta Mk4 restyling (2000), 3 puertas (medidas calcadas de fotos reales) **Tiene:** FIESTA
- `src/cars/formato3d.js` 127 l. Lectura de los coches modelados en Blender (modelos/coches/*.glb.gz, los escribe tools/blender/empaqueta.mjs). Aquí solo hay datos: nada de Three.js, así que vale también en un Worker o en… **Tiene:** abre, abreComun, CLASE, cifra, cifraEspejo, neumatico, cuentaNeumatico, Archivo, marcaDe, abreCoche
- `src/cars/guts.js` 35 l. Lo que hay debajo de la chapa: radiador, traviesas, motor y escape (se ven al soltarse piezas). **Tiene:** buildGuts, buildUnder
- `src/cars/hornear.js` 67 l. Guarda la plantilla de un coche en el formato que lee horno.js. Solo lo usa tools/hornear.mjs. **Tiene:** IDS, ALL, bake, write, THREE
- `src/cars/horno.js` 38 l. Lee los coches horneados: mallas, atlas y árbol de piezas que tools/hornear.mjs dejó en src/assets/coches. **Tiene:** unpack, read
- `src/cars/ibiza.js` 63 l. Seat Ibiza 6K2 (1999), 3 puertas. La carrocería es de un artista (externo); el interior y los bajos se hicieron sobre el Ibiza siguiente **Tiene:** IBIZA
- `src/cars/interior.js` 232 l. Interiores propios de cada modelo: salpicadero, cuadro, volante, consola, puertas, asientos y techo. **Tiene:** clusterOf, buildInterior, drawCluster
- `src/cars/inventados/aderezos.js` 50 l. Aderezos de los coches con carácter: alerones de verdad, tomas y rejillas de capó, faldones, difusores y aletas ensanchadas. **Tiene:** adorn
- `src/cars/inventados/cabinas.js` 23 l. Interiores de los coches inventados: diez cabinas que se comparten entre todos. Cada coche coloca la suya, la estira a su ancho y la tapiza con los colores de su marca. **Tiene:** CABINS, cabinOf, lookOf, TRIM
- `src/cars/inventados/caras.js` 153 l. Rasgos de cada marca inventada: faros, parrilla, tomas, pilotos, nervios y remates. Todo en medidas relativas al coche, para que la **Tiene:** FACE, RIMS
- `src/cars/inventados/comun.js` 26 l. Lo que comparten todos los coches inventados: cabinas, piloto, llantas y mecánica a la vista. Solo lo usa tools/hornear.mjs; montar.js lo coloca en cada coche. **Tiene:** bakeCabin, SUIT, bakeCommon, THREE
- `src/cars/inventados/cuerpos.js` 96 l. Cuerpos de los coches inventados: silueta, planta, sección, cristales y juntas de cada tipo de carrocería, con medidas libres. **Tiene:** BODY, COWL, frame, silhouette, volume, soften, clip, sideGlass
- `src/cars/inventados/datos.js` 128 l. Catálogo de coches inventados: carrocería, medidas propias, color, motor y precio. De aquí salen la forma (fabrica.js), la física (tools/fisica.mjs) y el concesionario. **Tiene:** CARS, byId
- `src/cars/inventados/fabrica.js` 138 l. Convierte un coche del catálogo inventado en una ficha como las de los coches dibujados a mano: medidas, dibujo del atlas y piezas en relieve. **Tiene:** makeSpec
- `src/cars/inventados/marcas.js` 21 l. Las dieciséis marcas inventadas: de dónde son, a qué se dedican y sus colores. Nada de esto existe: nombres, emblemas e historias son del juego. **Tiene:** BRANDS, BRAND_IDS
- `src/cars/inventados/montar.js` 50 l. Arma un coche inventado al cargarlo: refleja la mitad guardada y le pone cabina, piloto, ruedas y mecánica de las que comparten todos. **Tiene:** specFor, cabinFor, sinIndice, pilot, assemble
- `src/cars/inventados/nuevos.js` 75 l. Los veinticinco coches de la versión 1.15: cada uno con su silueta, su cara, su zaga y sus aderezos. Inspirados en épocas y estilos, no en ningún modelo real. **Tiene:** more
- `src/cars/materiales3d.js` 163 l. Materiales de los coches modelados en Blender (tools/blender). Todos leen las mismas diez texturas; por coche solo cambian la pintura, la llanta y las luces. **Tiene:** TEXTURAS, cargaTexturas, uniformes, comun, delTaller, material
- `src/cars/mats.js` 46 l. Materiales con nombre: la malla horneada guarda solo [nombre, datos] y el juego lo vuelve a crear al cargar. **Tiene:** define, mat, cv, SHEET, crestMat
- `src/cars/mini.js` 91 l. Mini Cooper S R53 (2002), 3 puertas. Contornos leídos sobre fotos reales (medidas en metros). **Tiene:** MINI
- `src/cars/modelos.js` 13 l. Fichas de los diez modelos. **Tiene:** MODELS
- `src/cars/neon.js` 49 l. Neón: tubos bajo el coche, aros en las ruedas y luz en la cabina, con un color por zona. La luz del suelo se calcula tubo a tubo, con la sombra de las ruedas. **Tiene:** neonLight
- `src/cars/p206.js` 70 l. Peugeot 206, 3 puertas (medidas calcadas de fotos reales: metros, x adelante, y arriba) **Tiene:** P206
- `src/cars/paint.js` 157 l. Materiales de la carrocería: pintura con escamas metálicas y barniz, cristales con serigrafía, faros, pilotos y piezas sueltas. **Tiene:** RELIEF, PIGMENT, DRESS, H31, BEADS, lively, flakeOf, bucketMaterial, paintUniforms, paintMaterial, cutDepth, glassMaterial, pack, slice, coarse, packMaterial, PART
- `src/cars/piezas.js` 41 l. Llantas, alerones, colas de escape y muestras de mecánica de otros autores (créditos en el README). Los prepara tools/piezas.mjs; aquí se ajustan a la medida de cada coche. **Tiene:** fitRim, fitWing, pipesOf, fitTips, samplePart, sampleRim
- `src/cars/plantilla.js` 151 l. Esculpe un coche a partir de su ficha: carrocería, piezas en relieve, faros, espejos, interior, ruedas y piloto. **Tiene:** sculpt
- `src/cars/polo.js` 58 l. Volkswagen Polo IV (2002), 3 puertas. Contornos leídos sobre fotos reales proyectadas en el volumen. **Tiene:** POLO
- `src/cars/punto.js` 56 l. Fiat Punto HGT (1999-2001), 3 puertas. Contornos leídos sobre fotos reales proyectadas en el volumen. **Tiene:** PUNTO
- `src/cars/tuning-mas.js` 132 l. Más piezas del taller de tuning: frontales y zagas completas pegadas a la chapa, faldones, alerones, capós, techos, aletas y faros. Se generan a la medida de cada coche con las herramientas… **Tiene:** masPiezas
- `src/cars/tuning.js` 227 l. Piezas del taller de tuning. No hay una por coche: se mide la carrocería de cada modelo y se generan encima, así encajan en todos. **Tiene:** ownPaint, PARTS3D, tipsOf, neonPath, buildKit, TALLER
- `src/cars/vinilos.js` 81 l. Vinilos: se dibujan en un lienzo con tres tiras (costado derecho, costado izquierdo y desarrollo de morro a zaga) que la pintura proyecta sobre el coche. **Tiene:** wrapTexture
- `src/cars/wheel.js` 91 l. Ruedas: neumático con dibujo y flanco rotulado, llanta por campo implícito, disco ventilado y pinza. Eje = Z, cara exterior +Z. **Tiene:** rimMaterial, rimPaint, REF, buildWheel
- `src/catalogo.js` 32 l. Los coches del juego: los diez de marcas reales y los de las dieciséis marcas inventadas. Opciones, «Marcas reales», decide cuáles salen. Sin dependencias gráficas. **Tiene:** SHOP, REAL_IDS, COLORS, NAMES, useReal, ids, known, brands, crestOf, modelOf
- `src/circo.js` 211 l. Lo que rodea a una carrera y no es del país: camiones de equipo, pantalla gigante, torres de televisión, puestos de comisarios, arco hinchable, **Tiene:** planCirco, shut, gearOf, buildCirco
- `src/ciudad.js` 191 l. Ciudad de un circuito urbano: manzanas a los lados del trazado, calles que desembocan, fachadas montadas pieza a pieza, mobiliario, terrazas, arbolado y la ciudad lejana. **Tiene:** isCity, bytes, openFurniture, propMat, loadCity, buildCity
- `src/ciudades.js` 79 l. Las ciudades calcadas de la realidad: plano de OpenStreetMap (© sus colaboradores, ODbL) y relieve de los Terrain Tiles, que prepara tools/recursos/ciudades.py. Aquí se levantan el terreno,… **Tiene:** cercano, terreno, levantar
- `src/clima.js` 32 l. El clima de cada circuito según la época del año: temperatura y lluvia de enero y de julio en su sitio de verdad, y de ahí el cielo de cada semana. Con frío, la lluvia cae en forma de… **Tiene:** tempOf, oddsOf, skyOf, seasonOf
- `src/conduccion.js` 15 l. Los dos tipos de conducción, iguales en todo el juego: con el mismo coche se conduce lo mismo en una carrera suelta que en el modo carrera. En el juego libre se cambia en Opciones; en el… **Tiene:** DRIVES, cleanDrive, DRIVE_NOTE, FAIR, PUSH, PREP, arcadeFrom, RIVAL
- `src/consejos.js` 71 l. Lo que aconseja el personal contratado antes de correr: el tiempo, las ruedas, los recambios, el coche, las curvas, los rivales y las marcas. Cuanto más nivel, más cosas cuenta y con menos… **Tiene:** ERR, corners, howTo, track, cornerName, cornerText, BEAT, HOLD, rivals, bestParts, report
- `src/correo.js` 62 l. El correo del modo carrera: una sola bandeja donde entra todo. Patrocinadores, fama, contratos del equipo, compras y sucesos con respuesta, que tienen consecuencias. Sin dependencias… **Tiene:** KINDS, MOST, newMail, post, waiting, find, drop, readAll, EVENTS, answers, answer, happen, welcome, eventDone, season, week, clean
- `src/dorsales.js` 25 l. Dorsales del campeonato: cada piloto lleva el suyo, del 1 al 999, y no hay dos iguales. Cada temporada se elige entre los que quedan libres. **Tiene:** LAST, owners, deal, shuffle, pending, isFree, take
- `src/drivers.js` 61 l. Pilotos inventados: nombre y apellido al azar según el país, y su bandera dibujada. Sin dependencias gráficas. **Tiene:** NATIONS, flag, makeDrivers
- `src/duracion.js` 7 l. Lo que duran las carreras. Fuera del modo carrera se elige antes de correr; dentro, al crear el piloto y para siempre. Sin dependencias. **Tiene:** LENGTHS, LENGTH_NEW, cleanLength
- `src/emblemas.js` 13 l. Emblemas de las marcas inventadas, en relieve: los mismos en los menús y en los coches. Las reales no llevan: no se dibuja ningún logotipo ajeno. **Tiene:** emblem
- `src/encaje.js` 108 l. Piezas de tuning que no encajan bien en cada coche, medidas una a una. Lo hace `node tools/encaje.mjs`: no se edita a mano. **Tiene:** NO_ENCAJA
- `src/enemigo.js` 46 l. El rival personal: alguien que va a tu altura en la clasificación y con quien has tenido más que palabras en la pista. Nace de los toques y de las llegadas apretadas, lleva la cuenta de… **Tiene:** NEAR, foeOf, speak, apart, rub, spark, met, week, cleanFoe, cleanRub, mood
- `src/entrevistas.js` 78 l. Las preguntas de la prensa. Cada una: [cuándo, pregunta, [tono, respuesta], …]. Los números no se guardan: se guarda el lugar en la lista, así que las nuevas van siempre al final. **Tiene:** ASK
- `src/equipacion.js` 34 l. Cómo va vestido un piloto: hombre o mujer, pelo, casco y su dibujo, mono y colores. Datos sueltos, sin gráficos; la figura la hace piloto.js. **Tiene:** KIT, kitOf, GARB, HAIRS, TINTS, garbOf, cleanGarb, garbCode, womanName, garbFor
- `src/escaparate.js` 84 l. Escaparate de la tienda: las fotos pequeñas de cada pieza, y la de la pieza señalada, que gira. Una pieza suelta se ilumina en un estudio; las que solo se entienden puestas se fotografían… **Tiene:** EYE, Showcase
- `src/estela.js` 15 l. Rebufo a la vista: nada dibujado encima. El aire revuelto que deja el coche de delante hace temblar un poco lo que se ve a través de él, y arrastra el humo, el polvo y el agua (fx.js). **Tiene:** Slipstream
- `src/fama.js` 60 l. Tu fama en el modo carrera, de 0 a 100: se gana muy poco a poco corriendo, cuesta más cuanta más tienes y se enfría si no corres. Y las entrevistas, que la suben o la bajan según lo que… **Tiene:** FAME, gain, earn, promoOf, promo, week, newTalk, cleanTalk, press, moods, talk, answer, silent, ASK
- `src/familia.js` 64 l. Tu equipo del modo carrera: tres de la familia que te aconsejan. Uno mira las ruedas, otro los recambios y otro lleva el equipo. Los consejos salen de las mismas cuentas que hace el juego… **Tiene:** FAMILY, JOBS, newTeam, cleanTeam, turnTeam, nameOf, holdOf, bestFor, advice
- `src/fantasma.js` 37 l. Prueba contra tu fantasma: guarda por dónde pasó tu mejor vuelta de cada circuito y la vuelve a correr delante de ti. La parte de dibujo solo toca Three al crear el coche transparente. **Tiene:** score, MEDALS, medalOf, ghostKey, Tape, Lap, ghosts, keep, shade
- `src/feel/BodyLife.js` 26 l. El coche está vivo: la carrocería cabecea y se balancea sobre las ruedas, las luces responden al pedal, los discos se encienden y el escape tiembla y escupe fuego. **Tiene:** BodyLife
- `src/feel/DualSense.js` 57 l. Mando de PS5 a fondo (WebHID): dureza de los gatillos adaptativos y los dos motores, que la Gamepad API no deja tocar juntos. **Tiene:** BRAKE, DualSense
- `src/feel/DynamicChaseCamera.js` 82 l. Cámara con masa. Persecución: el coche tira de ella con un muelle, así que se queda atrás al acelerar, apenas se acerca al frenar (para no perder de vista la curva) y se inclina con el… **Tiene:** VIEW, DynamicChaseCamera
- `src/feel/HapticFeedbackController.js` 37 l. Vibración del mando. Motor izquierdo (grave, pesado): lo que hace el coche contra el suelo. Motor derecho (agudo, ligero): lo que hacen los neumáticos. **Tiene:** HapticFeedbackController
- `src/feel/motion.js` 24 l. Movimiento con masa: muelle amortiguado exacto (igual a 30 que a 144 imágenes por segundo) y ruido suave para vibraciones. **Tiene:** clamp, smooth, ease, Spring, noise
- `src/feel/musica.js` 48 l. Música y sonidos de la interfaz. Las canciones son de dominio público (CC0) o propias (las de la lista urbana, hechas con tools/recursos/musica): van en la carpeta musica/, junto a… **Tiene:** LISTS, inList, Music, SONGS
- `src/feel/ProceduralVehicleAudio.js` 153 l. Sonido del coche, sintetizado entero (sin grabaciones): motor por capas de régimen y de carga, escape, turbo, caja, neumáticos, firme, viento y golpes. **Tiene:** ProceduralVehicleAudio
- `src/feel/ScreenFeedback.js` 10 l. Lo que la velocidad y los golpes le hacen a la lente: bordes que se arrastran hacia fuera y una pizca de aberración cromática. Nada en el centro, donde se mira. **Tiene:** ScreenFeedback
- `src/feel/traits.js` 11 l. Qué lleva montado el coche, en lo que se oye y se ve: turbo, escape, petardeo y silbido de la caja. **Tiene:** traitsOf
- `src/feel/tuning.js` 81 l. Ajustes de las sensaciones al volante: el equivalente al Inspector de un motor comercial. **Tiene:** PROFILES, CUSTOM, ARC_GROUP, GROUPS, PARAMS, Tuning
- `src/feel/VehicleFeedbackHub.js` 104 l. Centro de sensaciones: el ÚNICO módulo que mira dentro de la física. Lee el coche en cada tick, limpia las señales y avisa de lo que pasa. **Tiene:** EVENTS, VehicleFeedbackHub
- `src/feel/WheelSurfaceVFX.js` 53 l. Lo que hace cada rueda con el suelo que pisa: humo, polvo, piedras, marcas y chispas de los bajos. Y los golpes y averías que echan algo. **Tiene:** WheelSurfaceVFX
- `src/fx.js` 81 l. Humo, polvo, chispas, restos de los golpes, piezas desprendidas y marcas de neumático. **Tiene:** PUFF, MARK, FX
- `src/grados.js` 24 l. Grados de las piezas: qué se puede montar en cada categoría y cuándo. Vale para ti y para los rivales. Sin dependencias gráficas. **Tiene:** GRADES, gradeOf, RISE, topGrade, gradeAt, needFor, partNeed
- `src/graficos.js` 32 l. Opciones gráficas sueltas: antialias, resolución interna, relieve, sombras, hierba… Lo que está en automático lo decide la calidad de imagen. **Tiene:** GRAFICOS, GRAF0, cleanGraf, mezcla, ritmo
- `src/ground.js` 137 l. Suelos y obra: materiales fotográficos sin repetición visible, proyectados en coordenadas del mundo. **Tiene:** NOISE, SOIL, made, WALL, dryOf, groundMats, grime, seaMat, WATER
- `src/guardado.js` 4 l. Dónde se guarda. En el navegador, en su almacén; en el programa instalado, además en un archivo (escritorio/guardado.cjs), que es el que manda: el almacén a veces se lee vacío al arrancar **Tiene:** load, store
- `src/historia.js` 50 l. Archivo del mundo de los pilotos: quién gana cada torneo, qué récords caen y cómo acaba cada uno la temporada. Se guarda con la partida, en listas cortas. Sin dependencias gráficas. **Tiene:** newBook, yearOf, logRecord, logSeason, trim, cleanBook, years, winners, tally, records, story, podium, career, seasons, stars, personIn, champions, machines
- `src/iconos.js` 33 l. Dibujos pequeños de los menús y las pantallas de carga: trazo de 24×24, sin relleno. **Tiene:** weatherIcon, icon
- `src/input.js` 40 l. Mando de PS5 (Gamepad API) y teclado, con vibración. **Tiene:** Input
- `src/lejos.js` 23 l. Pilotos vistos de lejos: el mismo cuerpo con la décima parte de triángulos. De cerca se usa siempre el completo. **Tiene:** ligera, pilotoLejos, preparaLejos
- `src/light.js` 78 l. Luz: sol con dos mapas de sombra (uno nítido junto a la cámara y otro para todo el circuito), cielo fotográfico, bruma teñida por el sol y reflejos en vivo. **Tiene:** fogCode, LIVE, LiveCube, Sun, makeSky, ambient, horizon
- `src/line.js` 30 l. Línea de ayuda sobre el asfalto: marca la trazada y se pone amarilla o roja donde toca levantar o frenar. **Tiene:** LINE_MODES, GuideLine
- `src/main.js` 404 l. El juego: arranque y carga, partida y opciones guardadas, garaje, bucle de cada fotograma, cámaras de menú y paso entre menú, carrera, taller y podio. **Tiene:** useDrive, V, need, look, ahead, carFor, wound, tint, fit, refreshCars, setWorld, water, init, poster, setReal, resize, setGfx, Q, tier, setGraf, sharpness, setFx, setLine, career, quiet, toMenu, offTrack, fieldNow, prep, session, endSession, lapRecords, showCard, crono, unghost, summon, haunt, startRace, wear, leaveCup, retire, finishCup, toStandings, podiumOf, toWorkshop, nextTyre, fix, pause, poseCar, crash, park, showroom, podium, reflect, loop, adapt, frame, finishRoll, shoot
- `src/mantenimiento.js` 51 l. Mantenimiento de los coches del modo carrera: el aceite, los frenos y lo demás se gastan con los kilómetros de carrera. Pasarse de la revisión quita fiabilidad, y con ella potencia, frenada… **Tiene:** CARE, nameOf, careOf, wear, isBad, reliability, grade, stateOf, due, servicePrice, service, overhaul, serviceAll, drive, age, condition, risk, riskAll, breakdown, breakPart, cleanCare
- `src/mapa.js` 62 l. Mapa del modo carrera: mundo → continente → país. Se maneja igual con ratón, teclado y mando. El dibujo sale de tools/recursos/mapa.mjs. **Tiene:** placeName, WorldMap
- `src/marcas.js` 22 l. De dónde es cada marca del concesionario: país, ciudad en el mapa, año y una línea de historia. **Tiene:** ORIGIN, origins, homeland
- `src/mirrors.js` 18 l. Retrovisores: cada espejo muestra lo que ve una cámara que mira hacia atrás desde su sitio. **Tiene:** Mirrors
- `src/monumentos.js` 209 l. Monumentos de las ciudades reales, levantados aquí a mano sobre su planta y con sus medidas de verdad. Cada función recibe su marco: `a` a la derecha y `b` hacia el frente, en metros desde… **Tiene:** monumentos
- `src/mundo.js` 306 l. El mundo de los pilotos: más de trescientos, cien o más en cada categoría, creados al azar, con su edad, su carácter y su coche. Entrenan, ganan dinero, mejoran el coche, se retiran y dejan… **Tiene:** GRID, CLASSES, catOf, classOf, CUT, SCALE, pointsFor, TEMPERS, placeOf, GAINS, ladder, carOf, rigOf, CLUBS, clubbed, clubCar, lookFor, seq, nameOf, recast, eventOf, eventFrom, countryEvent, trialOf, looseOf, looseName, LOOSE, sumOf, fading, yearAgo, placeFor,…
- `src/numeros.js` 21 l. Los números de tu carrera: podios, poles, rachas, remontadas, el cara a cara con cada rival y tu puesto semana a semana. Se guardan con la partida, en listas cortas, y son la base de la… **Tiene:** newStat, race, week, cleanStat, form
- `src/obra.js` 157 l. Obra de las ciudades: el material de las fachadas y las piezas con relieve (ventanas, balcones, tiendas, portales, cornisas) que ciudad.js repite por las calles. **Tiene:** P, CITY, Bag, cityMat, windowPiece, shopPiece, doorPiece, topPiece, dormer, curtain, porchPiece, PIECES, MADE
- `src/oficio.js` 113 l. El trabajo en el taller: encargos de la semana y los seis oficios que hay detrás, cada uno con su reloj y su nota. Aquí solo está el juego, sin pantalla ni sonido; ui-oficio.js lo pinta. **Tiene:** clamp, TRADES, LEVELS, payFor, offers, verdict, GOOD, Torque, DIRS, Wheels, FAULTS, Fault, Weld, SCREWS, Tune, Build, play
- `src/paisaje.js` 71 l. Qué tiene de propio cada país: suelo, roca, plantas, cielo, casas, monumentos, pianos y rótulos. Solo datos; lo levanta src/zonas.js. **Tiene:** TONE, OBRA, zoneOf
- `src/paises.js` 84 l. Los 24 países del campeonato, en el orden de la temporada: uno cada dos semanas, con tres circuitos cada uno. Sin dependencias. **Tiene:** COUNTRIES, NEW, URBAN, URBS, landOf, PINS, homeOf, countryOf, mapX, boxOf
- `src/parts.js` 50 l. Piezas del garaje: qué hay montado en cada coche, qué cambia y con qué salen los rivales. Sin dependencias gráficas. **Tiene:** ROWS, SETTINGS, cleanBuild, choices, withPart, knobs, turnKnob, changes, sheetOf, roadOf, stockRivals, rivalBuild, shuffle, rivalsFor, withTyres, dropOf
- `src/patrocinio.js` 139 l. Los patrocinadores del modo carrera: marcas con su carácter, la negociación por turnos y el contrato, con su objetivo y lo contentas que están contigo. Sin dependencias gráficas. **Tiene:** BRANDS, NAMES, GOALS, goalFor, progress, mood, wageOf, raced, eventDone, appear, week, renew, fit, terms, open, pitch, sign, ARGS, Deal, clean
- `src/personal.js` 125 l. El personal contratado del modo carrera: quién busca trabajo cada mes, si quiere venir contigo, la negociación, los contratos, los sueldos, el ánimo, los cursos y las compras y reparaciones… **Tiene:** PAY, needOf, TRAITS, MONTHS, newStaff, people, payroll, market, worth, interest, asks, hire, severance, fire, moodText, raised, raise, renewal, renew, partyPrice, party, XP, course, train, ARGS, Trato, tyrePrice, auto, runAuto, eventDone, raced, week, clean,…
- `src/personalidad.js` 24 l. Personalidad de cada piloto: junta su carácter (TEMPERS, en mundo.js) con su habilidad, su experiencia y sus manías, y dice en qué circuitos se crece. Sin dependencias gráficas. **Tiene:** PLACES, placeKind, tasteOf, fitOf, moodOf, towMark
- `src/piloto.js` 156 l. Pilotos de pie: mono ignífugo con pliegues, cinturón, botas, guantes y casco integral con visera de espejo. Cada país tiene su equipación, que también llevan puesta dentro del coche. **Tiene:** Pilot, flagReady, POSE_IDS, dressSeat
- `src/plantilla.js` 25 l. Los puestos del equipo contratado del modo carrera y lo que da cada nivel: descuentos, horas de taller, fama y dinero de las marcas. Son solo tablas y no importa nada, para que lo puedan… **Tiene:** ROLES, KEYS, PERK, LEVELS, SLOTS, manIn, skill, perk
- `src/post.js` 206 l. Imagen final: dibuja la escena en alto rango con antialias y le aplica lo que haría una cámara de verdad: **Tiene:** MOVERS, QUALITY, EFFECTS, TONES, Post
- `src/race.js` 153 l. Carrera: parrilla, semáforo, vueltas, posiciones e IA. **Tiene:** lapsOf, lapsFor, KNOCK, FULL, spotOf, SKILL, skillOf, LEVELS, Race, LENGTHS, cleanLength
- `src/radio.js` 27 l. La radio de la carrera: lo que te dicen los contratados mientras conduces. Las curvas, el ingeniero de pista; los rivales, el analista; el puesto y las vueltas, el jefe; las ruedas y la… **Tiene:** Radio
- `src/rain.js` 26 l. Lluvia y nieve: gotas o copos estirados alrededor de la cámara. Todo se mueve en la tarjeta gráfica; aquí solo se acumula lo que han caído y hacia dónde van. **Tiene:** Rain
- `src/sabias.js` 59 l. Aragón en dos líneas: lo que cuentan las pantallas de carga de sus tres circuitos y la guía. Textos propios sobre hechos conocidos, sin copiar de ninguna parte. **Tiene:** TEMAS, FACTS
- `src/smaa.js` 19 l. SMAA: suaviza los bordes por su forma, sin emborronar. Busca los bordes, calcula cuánto tapa cada uno y mezcla. Los sombreadores y las dos láminas son los de Three.js (MIT). **Tiene:** Smaa
- `src/tareas.js` 96 l. Lo que se puede hacer en una semana del modo carrera, además de correr: unas cosas están siempre y otras solo algunas semanas. Sin dependencias gráficas. **Tiene:** newPrep, cleanPrep, wage, jobs, startJob, endJob, actGain, scout, scouted, aimName, lesson, VALE, valeOff, TASKS, TRADE_OF, costOf, tasksNow, taskBlocked, act
- `src/teclado.js` 48 l. Teclado en pantalla para escribir sin teclado: se maneja con el mando, con las flechas o con el ratón, y mientras está abierto se puede seguir tecleando en uno de verdad. **Tiene:** Keyboard
- `src/temporada.js` 23 l. Los circuitos de cada torneo según la categoría. En Amateur, los trazados más fáciles del país y de los vecinos; en Turismos entran las calles de la zona y las carreteras; en Élite, lo más… **Tiene:** hardOf, planOf, TITLES
- `src/textures.js` 15 l. Texturas pequeñas dibujadas al arrancar; las fotográficas están en assets.js. **Tiene:** rng, canvasTex, makeTextures
- `src/themes.js` 87 l. Ambiente de cada circuito: luz, cielo, relieve, vegetación y gradas (posición en fracción de vuelta, lado -1 izquierda, longitud, filas). **Tiene:** THEMES, themeFor
- `src/tienda.js` 148 l. Tienda de piezas: qué hay en cada estante, qué se prueba al mirar cada pieza y qué cambia en el coche. Sin dependencias gráficas. **Tiene:** goods, wearing, worn, effects, classMove, photo, nowName, PAINTS, tinted, paintNow, ROOMS, places, bay, ways, clashes, nowOf, carBars, notable, perLap, SLIPPY, bestBuy, alike, quote
- `src/torneos.js` 31 l. Torneos que se pueden correr cuando se quiera, fuera del modo carrera: los clásicos, uno por país, los de rally y los de ciudad. Solo datos. **Tiene:** KINDS, CUPS, cupOf
- `src/trackdata.js` 16 l. Circuitos y clima: datos del motor de física. `HALF` es la media anchura del asfalto en los de velocidad; cada circuito lleva la suya en `half`. **Tiene:** HALF, TRACK_IDS, trackInfo, WEATHERS, makeWeather, dirtShare, makeTrack
- `src/trophy.js` 19 l. Torneos: tres carreras con puntos, cada una con su circuito y su clima. Sin dependencias gráficas. **Tiene:** POINTS, ROUNDS, Trophy
- `src/tyres.js` 20 l. Neumáticos: qué se cuenta de cada tipo en los menús y cómo se pinta su estado en carrera. Los números salen del catálogo de piezas. **Tiene:** NOTE, SHORT, tyreCard, tyreShort, tyreName, turnTyre, heatColor
- `src/ui-actos.js` 51 l. Los actos con público por dentro: la valla con la gente que espera y la exhibición con tu coche. Las reglas están en actos.js y la pantalla que los rodea, en ui-faena.js. **Tiene:** stageDoor
- `src/ui-almacen.js` 63 l. Pantallas de lo que se rompe y se gasta en el modo carrera: reparar y revisar, el almacén de recambios, los neumáticos y el taller entre carreras. Todas enseñan lo mismo: qué está mal, qué… **Tiene:** hurtNote, depart, storePages, paddock
- `src/ui-avisos.js` 57 l. Lo que se pone por encima del menú y espera respuesta: una pregunta de sí o no, y el resumen de la semana, que se ve como una pantalla de carga. Mientras hay uno abierto (ui.modal), el… **Tiene:** lay, ask, weekly, weekButton, endWeek, passWeek, pressRoom, weekScreen
- `src/ui-carrera.js` 107 l. Páginas del modo carrera: comprar, carreras, garaje, tienda, taller y tuning. Usan las mismas filas que el resto del menú (ui.js). **Tiene:** eur, cupOf, careNote, teamNote, careerPages, enterCareer
- `src/ui-color.js` 21 l. El color a medida: las tres barras (tono, intensidad y claridad) y la ventana que se abre con «Otro color» en las filas de colores del garaje y del vestuario. Va igual con mando, teclado y… **Tiene:** BARS, hex, hsv, bars, wireBars, moveBars, pickColor
- `src/ui-correo.js` 21 l. El correo del modo carrera: una sola bandeja con todo lo que llega, la carta en grande y las respuestas a los sucesos. Las reglas están en correo.js. **Tiene:** mailNote, mailPages
- `src/ui-datos.js` 95 l. Calendario de pared, central de estadísticas y prueba contra el fantasma. Las tres comparten la forma: los mandos a la izquierda y el lienzo a la derecha. **Tiene:** calendar, LINES, evolution, trend, times, guidePages, placeRow, dataPages, chronoPages, lengthRow, eur
- `src/ui-dorsal.js` 19 l. Página para elegir el dorsal al empezar cada temporada: cien números por pestaña, los ocupados con el nombre de quien los lleva. **Tiene:** dorsalPage
- `src/ui-equipo.js` 109 l. La sección «Equipo» del modo carrera: el control de todo el personal, la ficha y el contrato de cada puesto, la mesa donde se negocia un fichaje, los encargos automáticos y los consejos… **Tiene:** pips, holder, askTeam, tipsRow, staffPages, deal
- `src/ui-faena.js` 45 l. La pantalla de lo que se juega fuera de la pista (el taller y los actos): se elige qué hacer, se juega, se puede dejar a medias y al final se cuenta cómo ha ido. Qué se pinta en cada juego… **Tiene:** eur, ARC, ARROW, faena
- `src/ui-hub.js` 216 l. Central del modo carrera: mosaico con fotos, próxima prueba, noticias y clasificación; y las páginas de la clasificación, los pilotos, los torneos de la temporada y el ascenso. **Tiene:** wetNote, carShot, photoOf, myShot, soloOf, frame, develop, hubPages, pilotCard, pilotSheet, rivals, diffText, yearNote, yearGap, byRank, final, visit, leave, tableRow, tiles, flip, hop, trialSheet, resultOf
- `src/ui-inicio.js` 108 l. Portada, torneos, galería de circuitos y opciones por apartados: los mismos mosaicos con fotos del modo carrera. **Tiene:** gallery, startPages
- `src/ui-mando.js` 38 l. Todo con el mando, sin ratón: pasar a lo que se puede pulsar en la parte derecha de la pantalla (pilotos de una tabla) y subir y bajar cualquier página con el stick derecho. **Tiene:** beside, leaveSide, enterSide, sideNav, scroll
- `src/ui-marcas.js` 48 l. Concesionario: se elige la marca en una tira y el mapa del mundo vuela al país del que es. A la izquierda, sus coches. **Tiene:** brandsPage, brands, pickBrand, modelsPage, models, pickModel, turnColor
- `src/ui-oficio.js` 81 l. El taller por dentro: cómo se pinta cada oficio y qué hace cada botón (con mando, teclado o ratón). Los juegos están en oficio.js y la pantalla que los rodea, en ui-faena.js. **Tiene:** shopFloor
- `src/ui-pasos.js` 22 l. Preparar una carrera por pasos: qué se corre, con qué coche, cómo y, al final, un resumen con todos los datos antes de salir. Lo usan todas las carreras, dentro y fuera del modo carrera. **Tiene:** flowOf, before, onward, steps, chosen, facts, strip, summary
- `src/ui-patro.js` 69 l. El despacho de los patrocinadores: contratos con su objetivo y lo contentos que están, marcas que te recibirían y la mesa de negociación. Las reglas están en patrocinio.js. **Tiene:** logo, stateOf, sponsorPages, table
- `src/ui-pilotos.js` 26 l. Las fichas de los pilotos de una prueba, por encima de cualquier pantalla: a la izquierda la lista y a la derecha la ficha del elegido. Al cerrar sigues justo donde estabas. Se abre desde… **Tiene:** shotsOf, ahead, people, peopleRow, wirePeople
- `src/ui-previa.js` 55 l. El menú de antes de cada carrera del modo carrera: pruebas libres, clasificación (una sola vez), cómo va la prueba, la previsión según los coches y el botón de empezar. **Tiene:** outlook, previa, report, gridSheet, quit
- `src/ui-semana.js` 32 l. La semana en tarjetas: arriba, las carreras que hay; abajo, lo demás que se puede hacer. Cada tarjeta dice qué es, cuántas acciones gasta, qué ganas y, si no se puede, por qué. **Tiene:** weekPage
- `src/ui-taller.js` 171 l. Taller y taller de tuning, en el modo carrera y en el garaje libre. Una sola pantalla: a la izquierda, qué parte del coche; abajo, cómo la quieres; a la derecha, qué cambia y la cuenta. El… **Tiene:** shopPages, paintShop, pending, leaving, foot, shopNav
- `src/ui-valor.js` 20 l. Tu valoración como piloto: la tarjeta de tu ficha, con las mismas notas que las de los rivales, y la pantalla que sale al acabar cada torneo con lo que ha subido, lo que ha bajado y por qué. **Tiene:** rainText, myMarks, temperBox, lastTable, valueScreen
- `src/ui-vestir.js` 19 l. Vestuario: hombre o mujer, casco, mono y colores del piloto. Se abre al crearlo y, más tarde, desde la central. **Tiene:** wornBy, sexRow, vestir
- `src/ui.js` 244 l. Menús, marcador y cuentavueltas. **Tiene:** PALETTE, fmt, UI
- `src/urbes.js` 65 l. Cómo es cada ciudad: recetas de fachada, calle, luz y arbolado. Son inventadas a partir de la arquitectura corriente de cada sitio; ningún edificio copia uno real. **Tiene:** CITIES, recipe
- `src/valoracion.js` 89 l. Lo que vales como piloto, medido por cómo corres: un ojo que mira cada carrera de los torneos (ritmo, salidas, adelantamientos, golpes, frenadas, lluvia, gomas) y las notas de tu ficha, con… **Tiene:** MARKS, newForm, Eye, temperFrom, RECENT, note, judge, cleanForm
- `src/veg.js` 59 l. Árboles, matas, hierba y público: figuras fotográficas en láminas que giran con la cámara, dibujadas por tandas. **Tiene:** KIND, VEG, plant, grow, crowd
- `src/vehicle.js` 68 l. Puente entre el juego y el motor de física (engine/): traduce mandos a DriverInput y el estado SI a lo que usan IA, HUD, sonido y render. **Tiene:** specOf, SPECS, paceOf, neutral, GREEN, launchOf, Vehicle
- `src/vida.js` 53 l. La vida de las ciudades reales: coches, taxis, autobuses y tranvías por las calles que la carrera no corta, y gente andando por las aceras. **Tiene:** vida
- `src/workshop.js` 18 l. Taller del trofeo: cuánto cuesta cada parte según lo rota que esté y cómo reparan los rivales. Sin dependencias gráficas. **Tiene:** BUDGET, JOBS, price, damageOf, repair, autoRepair
- `src/world.js` 236 l. Escenario de un circuito: trazado, barreras, terreno, vegetación, gradas con público, boxes, publicidad y cielo. **Tiene:** SUN, buildWorld
- `src/zaragoza.js` 132 l. Zaragoza calcada de la realidad: plantas y alturas de los edificios, árboles y riberas de OpenStreetMap (© sus colaboradores, ODbL; los prepara tools/recursos/zaragoza.py) y los monumentos… **Tiene:** WATER_Y, ebro, plan, buildReal
- `src/zonas.js` 189 l. Levanta lo propio de cada zona del mundo: carga sus láminas, y pone casas, monumentos, rocas, barcos, globos y montañas alrededor del circuito. **Tiene:** plainGround, zoneSky, loadZone, trimZone, dress, obraMat, MARKS, buildZone, planZone

## Motor de física (`engine/`)

- `engine/adapters/audio.ts` 5 l. Contrato con el audio: solo recibe magnitudes físicas. **Tiene:** AudioFrame, AudioAdapter, nullAudio
- `engine/adapters/input.ts` 5 l. Contrato con el mando, teclado o volante. Rellena `out` con valores ya normalizados. **Tiene:** InputAdapter, nullInput
- `engine/adapters/render.ts` 8 l. Contrato con el render. El motor no sabe qué hay al otro lado (Three.js, WebGPU, consola…). **Tiene:** RenderAdapter, nullRender
- `engine/data/assembly.ts` 148 l. **Tiene:** K, EngineSpec, engineSpec, gearRatios, toTyre, massOf, assemble
- `engine/data/catalog.ts` 56 l. Índice de datos: coches, firmes y pistas. El núcleo recibe parámetros ya montados y en SI. **Tiene:** CARS, TRACKS, SIMULATION, materials, SOAKED, WEATHER, vehicleParams, vehicleAssists
- `engine/data/components.ts` 99 l. Catálogo de piezas y reglas de montaje. Los datos están en JSON; aquí solo se tipan, se buscan y se comprueban. **Tiene:** SLOTS, Slot, Tier, Aspiration, Points, Adjustment, Setting, EnginePart, PowerPart, TurboPart, WeightPart, GearboxPart, DiffPart, SuspensionPart, TyrePart, BrakePart, PartSet, PartIds, BodyKit, Build, COMPONENTS, RULES, partIds, partSet, conflicts, optionsFor,…
- `engine/data/loader.ts` 6 l. Convierte la tabla de firmes en parámetros del núcleo. Los coches los monta `assembly.ts`. **Tiene:** toMaterials
- `engine/data/rating.ts` 75 l. Puntos de Rendimiento: resumen de un montaje en un número, calculado solo con los parámetros ya ensamblados. **Tiene:** Factor, ratingFactors, ratingOf, buildRating, matchBuild
- `engine/data/schema.ts` 71 l. Forma de los JSON de datos, en unidades cómodas para editar (rpm, grados). El cargador los pasa a SI. **Tiene:** TyreModelData, AxleData, CarData, SurfaceTable, SoakTable, WeatherSpec, TrackData, SimulationData
- `engine/data/validate.ts` 34 l. Comprobación de los datos al cargar: mejor un error claro aquí que un NaN dentro del tick. **Tiene:** validateCar, validateTyre, validateTrack
- `engine/index.ts` 35 l. Fachada pública del motor.
- `engine/physics/aero/aero.ts` 15 l. Aerodinámica: resistencia y carga por eje, proporcionales a v². **Tiene:** AeroForces, aeroForces
- `engine/physics/assists/arcade.ts` 142 l. **Tiene:** ArcadeInput, arcadeLimit, Arcade
- `engine/physics/assists/autoShift.ts` 25 l. Cambio automático de carreras: sube cerca del corte, reduce frenando y recuerda si vas a ritmo. **Tiene:** AutoShift
- `engine/physics/assists/steeringAssist.ts` 60 l. **Tiene:** SteerState, steerLimit, assistSteering, stabilityMoment, slideMoment, slideCut
- `engine/physics/assists/tractionBrake.ts` 21 l. ABS y control de tracción: solo modulan mando y freno a partir del deslizamiento medido. **Tiene:** absFactor, tractionFactor
- `engine/physics/brakes/brakes.ts` 32 l. Frenos: reparto entre ejes, calentamiento y pérdida de fuerza por temperatura. El límite de adherencia lo pone el neumático. **Tiene:** Brakes
- `engine/physics/chassis/hull.ts` 48 l. Carrocería contra el suelo cuando el coche vuelca: ocho esquinas (bajos y techo) que golpean, rozan y lo dejan parado de lado, boca arriba o de pie. **Tiene:** Hull
- `engine/physics/chassis/rigidBody.ts` 62 l. Sólido rígido de 6 grados de libertad. Acumula fuerzas en ejes mundo e integra con Euler semiimplícito. **Tiene:** RigidBody
- `engine/physics/damage/damage.ts` 192 l. **Tiene:** ZONE, ZONES, ZONE_AT, MAX_HITS, Hit, Part, PARTS, Damage, SAVED
- `engine/physics/drivetrain/driveline.ts` 90 l. **Tiene:** Driveline
- `engine/physics/drivetrain/engine.ts` 31 l. Motor: par por interpolación de régimen, llenado con retardo (admisión o turbo), apoyo eléctrico, retención, ralentí y corte. **Tiene:** Engine
- `engine/physics/drivetrain/gearbox.ts` 38 l. Caja de cambios manual pilotada: corte de par, cambio de relación y reenganche del embrague. **Tiene:** Gearbox
- `engine/physics/math/curve.ts` 32 l. Curva por puntos con interpolación cúbica monótona (Fritsch-Carlson): no inventa picos entre muestras. **Tiene:** Curve
- `engine/physics/math/quat.ts` 57 l. Cuaterniones unitarios (x, y, z, w). Ejes del cuerpo: X delante, Y arriba, Z derecha (dextrógiro). **Tiene:** Quat, quat, copyQuat, normalizeQuat, integrateQuat, axesFromQuat, quatFromAxes, nlerp
- `engine/physics/math/scalar.ts` 18 l. Utilidades escalares puras. Sin estado ni asignaciones de memoria. **Tiene:** GRAVITY, AIR_DENSITY, RAD_TO_RPM, RPM_TO_RAD, DEG, clamp, lerp, smoothstep, lowPass, approach
- `engine/physics/math/vec3.ts` 13 l. Vectores 3D mutables. Todas las operaciones escriben en `out`: el tick no reserva memoria. **Tiene:** Vec3, vec3, set, copy, dot, addScaled, cross, length, normalize
- `engine/physics/steering/ackermann.ts` 10 l. Geometría de Ackermann: la rueda interior gira más. `angle` es el ángulo medio (rad, + derecha). **Tiene:** wheelAngles
- `engine/physics/suspension/axle.ts` 48 l. **Tiene:** CornerState, solveAxle, solveLinks, integrateCorner
- `engine/physics/types.ts` 128 l. **Tiene:** CORNERS, Drive, DiffType, DriverInput, SurfaceMaterial, GroundSample, GroundQuery, TyreParams, AxleParams, DiffParams, VehicleParams, CrashParams, ArcadeParams, AssistParams
- `engine/physics/tyres/magicFormula.ts` 21 l. **Tiene:** magic, solveStiffness
- `engine/physics/tyres/tyre.ts` 119 l. **Tiene:** biteOn, Tyre
- `engine/physics/vehicle.ts` 407 l. **Tiene:** Vehicle
- `engine/simulation/bench.ts` 52 l. Banco de prestaciones: mide un montaje con el mismo motor de física que la carrera. **Tiene:** zeroToHundred, topSpeed, brakingDistance, lateralGrip
- `engine/simulation/collision/types.ts` 13 l. **Tiene:** Contact, CollisionStage
- `engine/simulation/collision/vehicleStage.ts` 85 l. **Tiene:** outline, VehicleStage
- `engine/simulation/collision/wallStage.ts` 39 l. Barreras del pasillo contra las cuatro esquinas de la carrocería. Impulso con rebote y rozamiento. **Tiene:** WallStage
- `engine/simulation/fixedLoop.ts` 22 l. Bucle de paso fijo con acumulador: la física corre siempre a la misma frecuencia, sea cual sea el FPS. **Tiene:** FixedLoop
- `engine/simulation/ground/flatGround.ts` 11 l. Plano infinito con zonas de firme opcionales. Para pruebas y para medir coches sin circuito. **Tiene:** FlatGround
- `engine/simulation/ground/trackGround.ts` 38 l. Suelo de un circuito: altura y pendiente del pasillo más el relieve fino de cada firme. **Tiene:** KERB_PROFILE, relief, TrackGround
- `engine/simulation/track/centreline.ts` 90 l. Eje del circuito: vértices con radio → rectas y arcos → muestreo uniforme con transiciones suaves. **Tiene:** SAMPLE_STEP, wrap, blur, buildCentreline, buildElevation
- `engine/simulation/track/corridor.ts` 145 l. Circuito como pasillo: proyección rápida de puntos, zonas de firme (piano, grava, hierba) y límites. **Tiene:** Projection, newProjection, SURFACE, Corridor
- `engine/simulation/track/racingLine.ts` 39 l. Trazada ideal (mínima curvatura dentro del asfalto) y perfil de velocidad para un agarre dado. **Tiene:** RacingLine, racingLine, speedProfile
- `engine/simulation/transform.ts` 41 l. Estado visible de un coche en dos ticks consecutivos. El render solo lee de aquí. **Tiene:** VisualState, newVisualState, TransformBuffer
- `engine/simulation/weather.ts` 70 l. Clima: lluvia, suelo que se empapa o se seca, charcos y viento con rachas. Determinista: solo depende del tiempo de carrera. **Tiene:** puddle, Weather, gripOn, gripMap
- `engine/simulation/world.ts` 32 l. Mundo: coches, suelo y etapas de colisión. Un `tick` avanza todo exactamente `dt` y es determinista. **Tiene:** neutralInput, World
- `engine/telemetry/channels.ts` 38 l. Canales de telemetría: nombre, unidad y cómo se leen del coche. Añadir un canal es añadir una línea. **Tiene:** Channel, CHANNELS
- `engine/telemetry/export.ts` 13 l. Vuelca y recupera grabaciones en CSV. **Tiene:** toCsv, parseCsv
- `engine/telemetry/metrics.ts` 32 l. Resumen de una grabación: aceleración, frenada y fuerzas máximas. **Tiene:** timeBetween, distance, peak, average
- `engine/telemetry/recorder.ts` 31 l. Grabador en anillo sobre un único Float32Array: grabar un tick no reserva memoria. **Tiene:** Recorder
- `engine/tests/all.ts` 14 l.
- `engine/tests/demo.ts` 38 l.
- `engine/tests/harness.ts` 15 l. Mini banco de pruebas: sin dependencias, para que corra en cualquier Node. **Tiene:** test, near, ok, finish
- `engine/tests/rig.ts` 25 l. Montaje común: un coche en una explanada infinita con grabador. **Tiene:** RAW, AIDED, rig, SAMPLE
- `engine/tests/run.mjs` 8 l. Compila y ejecuta una entrada del motor:  node engine/tests/run.mjs [tests|demo] [argumentos]
- `engine/tests/scenarios/determinism.test.ts` 30 l.
- `engine/tests/scenarios/handling.test.ts` 31 l.
- `engine/tests/scenarios/parts.test.ts` 59 l. Piezas en marcha: comprueba que cada una se nota como debe en la pista de pruebas.
- `engine/tests/scenarios/weather.test.ts` 56 l. Clima y firmes: tierra, agua, viento y rebufo sobre coches de verdad.
- `engine/tests/unit/chassis.test.ts` 36 l.
- `engine/tests/unit/components.test.ts` 86 l.
- `engine/tests/unit/damage.test.ts` 61 l.
- `engine/tests/unit/dependencies.test.ts` 26 l. Hace cumplir la matriz de dependencias del README: cada carpeta solo importa lo permitido.
- `engine/tests/unit/drivetrain.test.ts` 36 l.
- `engine/tests/unit/math.test.ts` 16 l.
- `engine/tests/unit/tyre.test.ts` 61 l.

## Programa de Windows (`escritorio/`)

- `escritorio/actualizar.cjs` 47 l. Actualiza el programa desde las versiones publicadas en GitHub: mira cuál es la última, la baja, comprueba que es el archivo original y abre su instalador
- `escritorio/guardado.cjs` 23 l. Lo guardado (partidas, ajustes y vueltas fantasma) va a un archivo del usuario. El almacén de Chromium no basta: medido con este mismo Electron, a veces se lee vacío al arrancar aunque esté…
- `escritorio/principal.cjs` 32 l. Programa de escritorio: una ventana a pantalla completa con el juego, sin navegador. Internet solo se usa para buscar actualizaciones, desde Opciones
- `escritorio/puente.cjs` 5 l. Lo único que el juego puede pedirle al programa: guardar la partida, cerrarse y actualizarse. Qué se descarga y de dónde lo decide el programa, no el juego

## Herramientas y pruebas (`tools/`)

- `tools/actos.mjs` 21 l. Pruebas de los actos con público: que atender bien se note, que no baste con un botón, que lo que preguntan salga de tu carrera y que la fama y el dinero vayan con la nota. node…
- `tools/actualizar.mjs` 19 l. Prueba la descarga de actualizaciones contra un servidor de mentira: node tools/actualizar.mjs
- `tools/arcade.mjs` 33 l. Conducción arcade: node tools/run.mjs arcade. Comprueba que se maneja como debe, que es igual para todos y que la realista no la nota.
- `tools/balance.mjs` 9 l. recuperación: choca contra el muro y sale marcha atrás
- `tools/blender/acabados.py` 592 l. Texturas propias, generadas por código y compartidas por todos los coches. **Tiene:** rgb, lin, fuente, ruido, celdas, norm, _liso, _grano, _cuero, _tela, _moqueta, _bajos, _cepillado, _fundido, _carbono, _malla, _panal, _radiador, _estrias, _prismas, _disco, _etiqueta, _perf, tesela, recorte, doblar, en_tesela, _u8, _srgb, atlas, _relojes,…
- `tools/blender/aderezos.py` 458 l. Remates con nombre propio que llevaban los coches del juego: alerones, viseras, tomas, ollares, bacas, rueda de repuesto, parachoques cromados, barras de luz… **Tiene:** cerrado, ala, Aderezos, prepara
- `tools/blender/aprobado.py` 37 l. Compara los coches con las fotos de las hojas aprobadas: misma cámara, misma luz. **Tiene:** lee, cambio
- `tools/blender/banco.js` 24 l. Banco de pruebas de los coches 3D en Three.js: lo usan `banco.mjs` (comprobaciones y fotos) y la demostración.
- `tools/blender/banco.mjs` 13 l. Abre los coches exportados en un Chromium de verdad. Se usa como biblioteca: `import { abre } from './banco.mjs'`. **Tiene:** abre
- `tools/blender/cajas.py` 94 l. Cada pieza que se suelta, en su sitio: que su caja no se salga de lo razonable, que no invada la de la vecina y que el lado derecho sea el espejo del izquierdo. **Tiene:** cajas, invade, clase, medidas, revisa
- `tools/blender/cara.py` 829 l. Cara y zaga: faros, pilotos, parrillas y tomas, antinieblas, matrículas, emblema y rótulos. **Tiene:** dentro, cruces, base, coloca, cuenco, bola, Cara
- `tools/blender/caras.py` 162 l. Dibujo de la cara, la zaga y el costado de los 125 coches que salen del generador. Una entrada por coche; las formas y coordenadas se explican en rostros.py. **Tiene:** C, alas, ancha, barras2, ranuras, onda
- `tools/blender/chapa.py` 665 l. Chapa: convierte cada zona recortada de la superficie en una pieza con junta, canto redondeado, vuelta y cara interior, **Tiene:** tira, alisa, tubo, bajo_chapa, aligera, justos, Chapa
- `tools/blender/coche.py` 175 l. Un coche entero: junta la chapa, la cara, las ruedas, los remates, el interior y la mecánica a partir de su ficha. **Tiene:** Coche
- `tools/blender/compara.js` 15 l. El coche actual y el nuevo en la misma escena, con la misma luz, la misma cámara y el mismo golpe.
- `tools/blender/compara.mjs` 18 l. Coche ACTUAL y NUEVO juntos, con la misma cámara y la misma luz: `node tools/blender/compara.mjs salida "id id…" [vistas] [ancho]`. Escribe <salida>/<id>_<vista>_{actual,nuevo}.png y cuenta…
- `tools/blender/comprueba.py` 330 l. Comprobaciones de un coche ya construido: despiece completo, medidas de la ficha, mallas sanas y piezas que se abren sin atravesar nada. **Tiene:** junta, choca, lejos, aperturas, mallas, medidas, fuera, faros_tapados, asoma, hundido, rotulos, _borde, tapados, forro, reves, rasgos, todo
- `tools/blender/comun.py` 247 l. Prepara los coches para el juego. Lo que se repite de unos a otros (asientos, volante, motor, llantas, frenos, muelles, bisagras, tornillos…) se guarda una sola vez en **Tiene:** nivel, marca, Comunes, abre_ejes, simetria, Escribe, malla_gl, crudo, crudo_comun, node, main
- `tools/blender/demo/demo.js` 40 l. Demostración del piloto: página suelta, sin servidor. La monta `demo.mjs` con los tres coches y las texturas dentro.
- `tools/blender/demo/demo.mjs` 8 l. Monta la demostración en un solo archivo HTML: `node tools/blender/demo/demo.mjs praline,kaminari,correcaminos modelos/piloto/demostracion.html`
- `tools/blender/empaqueta.mjs` 84 l. Escribe el .glb de un coche (o el de las piezas comunes) a partir de lo que deja comun.py. glTF 2.0 con EXT_meshopt_compression y todo el archivo en gzip.
- `tools/blender/equipo.py` 52 l. Equipamiento y juntas de cada coche: puertas, cara, zaga, llantas y remates. Medidas en metros. **Tiene:** O
- `tools/blender/escena.py` 141 l. Lleva un coche montado a Blender: mismos materiales que saldrán en el .glb, con la misma jerarquía de pivotes. **Tiene:** _img, _normal, _por, material, materiales, malla, suelta
- `tools/blender/estudio.py` 155 l. Plató fotográfico: luz de estudio propia (cajas de luz calculadas, sin HDRI ajeno) y cámaras fijas para comparar coches. **Tiene:** to_bl, softboxes, scene, bsdf, floor, add, shoot, hoja
- `tools/blender/exporta.py` 219 l. Árbol de nodos, ficha y .blend de trabajo de un coche. Los datos para el juego los prepara `comun.py` y los escribe `empaqueta.mjs`. **Tiene:** arbol, masa, ojos, anclas, ficha, _mats, copias, blend
- `tools/blender/fichas.py` 52 l. Fichas de forma de los coches: líneas de diseño, sección, caras y equipamiento. Medidas en metros.
- `tools/blender/forma.py` 277 l. Superficie de la carrocería: una jaula de cuadros sacada de las líneas del coche (capó, cintura, techo, planta y sección) y subdividida. **Tiene:** desdobla, Shape
- `tools/blender/genera.py` 131 l. Junta forma, puertas, cristales, cara y remates de un coche a partir de su clase, su marca, su año y sus decisiones de dibujo. **Tiene:** llanta, ficha, equipo, juntas
- `tools/blender/habitaculo.py` 532 l. Interior: suelo, salpicadero, relojes, volante, asientos, consola, paneles de puerta y bandeja o caja de carga. **Tiene:** cojin, hacia, Habitaculo, _inward_plano
- `tools/blender/hace_reparto.py` 31 l. Escribe modelos/reparto.json y modelos/reparto.md: qué arquetipo lleva cada uno de los 128 coches y qué rasgos conserva del coche que ya había en el juego.
- `tools/blender/hojas.py` 28 l. Hojas de imágenes rotuladas: `hoja(ruta, filas, titulo)` con filas = [[(archivo, rótulo), …], …]. **Tiene:** hoja
- `tools/blender/identidad.py` 607 l. Identidad de cada coche: lee en la ficha del catálogo (la misma con la que se dibuja el coche actual del juego) la cara, la zaga y los remates, los pasa a **Tiene:** cabina, anillo, Viejo, media, Nuevo, libra_rueda, aplica, _area, _libra_toma, rasgos
- `tools/blender/juego.js` 26 l. Los coches tal como los usa el juego (createCar de car.js), en la escena de pruebas. Con `window.SIN_COCHES3D`, los de siempre.
- `tools/blender/juego.mjs` 10 l. Fotos de los coches con la interfaz del juego: `COCHES=carpeta node tools/blender/juego.mjs salida casos.json [ancho] [nuevo,actual]`. Casos: [{ n: nombre, id, v: vista | "puesto" | [ojo,…
- `tools/blender/lote.py` 99 l. Genera coches por lotes. Cada coche va por pasos (construir, comprobar y, si se pide, dibujar) y un fallo se apunta en el registro sin parar el resto. **Tiene:** apunta, guarda, carga, coche
- `tools/blender/luz.js` 13 l. Luz de exterior hecha con código para mirar los coches: cielo con horizonte marcado, suelo oscuro y unas nubes suaves que dibujan la chapa. **Tiene:** entorno
- `tools/blender/malla.py` 646 l. Núcleo de malla: subdivisión con pliegues, cortes por contorno y acabado de piezas (junta, canto, grosor). **Tiene:** unit, smooth, lerp, curve, _edges, catmull, subdivide, fit, Mesh, join, from_quads, _mid, _split, _tri_edges, refine, imprint, soften, sdf, offset_poly, loops, _inward, ribbon, inset, panel, sheet, grid, orient, box, rot, turn, lathe, sweep, orient_local,…
- `tools/blender/materiales.py` 167 l. Materiales compartidos. Casi todo lo que no es pintura, cristal ni luz va en un solo material, `Detail`, con una paleta en textura: **Tiene:** casilla, recorte, rgb, lin, fuente, atlas, neumatico
- `tools/blender/mecanica.py` 342 l. Lo que hay debajo de la chapa: motor, radiador, traviesas, suspensión y transmisión. Formas sencillas pero en su sitio. **Tiene:** Mecanica
- `tools/blender/montaje.py` 274 l. Junta todo lo que forma un coche en piezas con pocos materiales: reparte coordenadas de textura en metros, tintes y oclusión ambiental. **Tiene:** eje_caras, caja_uv, cuadricula, junta, suelda, voltea, Montaje, luz
- `tools/blender/nervios.py` 165 l. Relieve de la chapa: líneas de carácter, hombros, conchas, domos del capó y labios de los pasos de rueda. **Tiene:** desplaza, afina, polilinea, cresta, Nervios
- `tools/blender/parrilla.mjs` 22 l. Parrilla de 12 con los coches ACTUALES y con los NUEVOS en las mismas condiciones (misma escena, luz, cámara de carrera y reparto de detalle): triángulos, llamadas y tiempo por fotograma.
- `tools/blender/piezas.py` 444 l. Despiece de la carrocería: corta la superficie por sus juntas y da a cada pieza canto, grosor y fondo. **Tiene:** contorno, Patch, Car
- `tools/blender/piloto.py` 22 l. Renders finales y `.blend` del piloto a partir de los coches ya generados: python piloto.py <carpeta con los .pkl> <salida> id…
- `tools/blender/prueba.mjs` 46 l. Prueba automática de los coches 3D exportados, en Chromium con Three.js: `node tools/blender/prueba.mjs praline,kaminari,…`. Sale con error si algo falla.
- `tools/blender/remates.py` 996 l. Remates exteriores: retrovisores, tiradores, limpias, escape, molduras, alerón, tomas del capó, faldones, aletines, antena y bajos vistos. **Tiene:** concha, perfil_ala, Remates
- `tools/blender/reparto.py` 157 l. Reparto de los 128 coches: arquetipo de cada uno y las decisiones de dibujo que lo hacen distinto de los demás. **Tiene:** C
- `tools/blender/rostros.py` 154 l. Cara, zaga y costado de cada coche: rasgos de su marca, hechos como los haría su época y colocados sobre su propia forma. **Tiene:** rect, Lienzo, trap, hexa, oval, bigote, sube, escudo, corazon, T, lateral, niebla, costado, capo
- `tools/blender/ruedas.py` 347 l. Ruedas: neumático, llanta de radios o tapacubos, disco y pinza. Se dibujan con el buje en el origen, el eje en y y la cara de fuera hacia +y. **Tiene:** sm, neumatico, gira_y, llanta, base, freno, banda, Ruedas
- `tools/blender/siluetas.py` 110 l. Hoja de siluetas: perfil en negro y a escala de cada coche, sacado de su ficha sin construir el modelo, y medida de parecido entre todos. **Tiene:** perfil, dibuja, medida, fichas, principal
- `tools/blender/trazos.py` 274 l. De unas pocas decisiones de diseño (altura, capó, luna, caída del techo, zaga, cintura, morro…) a la ficha de forma y a los cortes de puertas y cristales. **Tiene:** forma, cristales, _atras, ventanas
- `tools/blender/ver.py` 81 l. Vista rápida: python ver.py <coche,…> [vistas] [carpeta] **Tiene:** to_bl, scene, add, mat, floor, shoot
- `tools/busca.mjs` 10 l. Busca en el código sin soltar líneas enteras (las hay de miles de letras): node tools/busca.mjs texto [archivo o carpeta] [letras alrededor]. Con -f nombre enseña la función o constante…
- `tools/calibrar-nota.mjs` 8 l. Calibra la nota de ritmo en difícil (SCALE, en src/valoracion.js): el coche del jugador lo llevan pilotos de nivel conocido y se mira cuánto le sacan al de referencia. Hay que repetirlo si…
- `tools/capturas.mjs` 58 l. Capturas para el repositorio: node tools/capturas.mjs <carpeta> menus | podio | zaragoza | aragon | copa <alcaniz|riglos> | carga | pista | taller | golpe <circuito> <coche> | rally…
- `tools/carrera.mjs` 130 l. Pruebas del modo carrera: partida, tiendas, límites, categorías y premios. node tools/run.mjs carrera
- `tools/carrera3d.mjs` 60 l. Una carrera de verdad con los coches de Blender: cargar, correr, chocar fuerte, piezas sueltas, puertas y capó, cámara interior, fantasma, taller, menú y memoria.
- `tools/carteles.mjs` 13 l. Fotos del concesionario, hechas con el propio juego: node tools/carteles.mjs [ids…]. Guarda src/assets/carteles.json. Antes hay que tener dist/coches.html montado.
- `tools/choques.mjs` 31 l. Banco de choques en las dos conducciones: node tools/run.mjs choques. Que nadie se atraviese, que un roce no haga trompo, que un golpe en la zaga sí, y que volcar sea posible, raro y con…
- `tools/circuitos.mjs` 61 l. Dibuja los circuitos nuevos del campeonato (src/paises.js) → engine/data/tracks/mundo.json. Cada uno sale siempre igual de su nombre.
- `tools/clima.mjs` 25 l. Pruebas del clima según la época del año, de la nieve y del equipo de la familia: que nieve donde y cuando toca, que la nieve frene más que la lluvia y que los consejos no se equivoquen.…
- `tools/coche3d.mjs` 130 l. Convierte un coche hecho por un artista 3D (GLB de Sketchfab) en la carrocería de un coche del juego y la guarda en src/assets/modelos3d.
- `tools/coches3d.mjs` 16 l. Hace dist/coches3d: un guion por coche de Blender (modelos/coches/*.glb.gz) y otro con las piezas y las texturas comunes. La carpeta no se guarda en git: la generan `npm run build` y el… **Tiene:** hazCoches3d
- `tools/derrapes.mjs` 16 l. Carrera en arcade con siete rivales y sus toques, llevada como con teclado (todo o nada) y como con mando: nadie debe dar la vuelta sin tirar del freno de mano. node tools/run.mjs derrapes…
- `tools/dificultad.mjs` 14 l. Mide lo difícil que es cada circuito, de 0 a 100, y lo guarda en src/assets/dificultad.json: con eso se reparten los torneos por categorías (src/mundo.js). node tools/run.mjs dificultad
- `tools/dorsales.mjs` 21 l. Pruebas de los dorsales por temporada y de lo que no encaja en cada coche: node tools/run.mjs dorsales
- `tools/e2e.mjs` 390 l. Prueba del juego con un mando de PS5 simulado: node tools/e2e.mjs a (menús y mando) | t (música y sonidos) | b [circuito] [easy|normal|hard] [clima] (carrera completa con gatillos y stick)…
- `tools/economia.mjs` 40 l. Equilibrio del modo carrera: jugadores que conducen siempre a un nivel fijo viven varias temporadas con las reglas de verdad (tienda, grados, almacén, neumáticos, golpes, torneos y premios). **Tiene:** life
- `tools/eje.mjs` 4 l. node tools/run.mjs eje <pista.json>: el eje que de verdad traza el motor con esa pista, un punto cada dos metros. Lo usa recursos/zaragoza.py para medir los anchos donde caen y no donde los…
- `tools/encaje-pagina.js` 6 l. La página de tools/encaje.mjs: carga un coche como el juego y prueba en él cada pieza.
- `tools/encaje.mjs` 12 l. Prueba cada pieza de tuning en cada coche y guarda en src/encaje.js las que no encajan: node tools/encaje.mjs [coche,…: solo enseña] [--comprueba: falla si el archivo no está al día]
- `tools/equipo.mjs` 58 l. Pruebas del personal contratado y del correo: requisitos por categoría, negociación, sueldos, descuentos, compras automáticas, consejos y sucesos, y que las partidas de antes se abran…
- `tools/escritorio.mjs` 28 l. Prepara el programa para Windows: node tools/escritorio.mjs → dist/instalador/The-Last-Tenth-<versión>-Instalador.exe. Necesita makensis (paquete nsis). Con «linux» deja solo la carpeta…
- `tools/fama.mjs` 27 l. Tu fama: cuánto se tarda en ganarla según cómo corras, los actos con aficionados y las entrevistas.   node tools/run.mjs fama
- `tools/feel.mjs` 111 l. Pruebas de las sensaciones al volante, sin navegador: npm test, o suelto con
- `tools/fisica.mjs` 32 l. Fichas de física de los coches inventados, sacadas de su forma y de su motor (inventados/datos.js y cuerpos.js):  node tools/run.mjs fisica
- `tools/fondos.mjs` 19 l. Fotos de los circuitos para las pantallas de carga y los menús, sacadas del propio juego: node tools/fondos.mjs <carpeta> <circuito> [<circuito>…]
- `tools/freno.mjs` 14 l. Frenar a fondo girando no puede dejar sin dirección a ningún coche, y cada uno se conduce a su manera: node tools/run.mjs freno
- `tools/graficos.mjs` 17 l. Opciones gráficas: lo guardado se limpia, cada una cambia lo suyo, el límite de fotogramas reparte bien y el piloto de lejos pesa poco sin deformarse.
- `tools/guardado.mjs` 15 l. Prueba del guardado en archivo del programa instalado: node tools/run.mjs guardado
- `tools/hoja-encaje.mjs` 8 l. Hoja con todos los coches y piezas al azar de las que dice src/encaje.js que encajan: node tools/hoja-encaje.mjs salida.jpg [semilla] [f|r|a] [trozo de] [cuántos]
- `tools/hoja-piezas.mjs` 8 l. Hoja de contactos de piezas de tuning puestas en los coches de Blender: node tools/hoja-piezas.mjs salida.jpg coche,coche… hueco:id,id…|hueco:* [vista] [ancho de cada foto]. Una fila por…
- `tools/hornear.mjs` 13 l. Esculpe los coches y los guarda en src/assets/coches. Hay que repetirlo al tocar su forma (build.mjs avisa):
- `tools/huella-fisica.mjs` 10 l. Huella de la conducción realista: mismas carreras, mismas cifras hasta el último decimal. node tools/run.mjs huella-fisica
- `tools/huella.mjs` 6 l. Huella de los archivos que dan forma a los coches: si cambia, hay que volver a hornearlos. **Tiene:** DIR, fingerprint
- `tools/imagen.mjs` 40 l. Banco de pruebas de la imagen: siempre los mismos puntos, para comparar antes y después. **Tiene:** SCENES
- `tools/kits.mjs` 7 l. Monta en los 128 coches cada pieza de carrocería (alerones, faldones, capós…) y comprueba que ninguna falla: node tools/kits.mjs [trozo] [de cuántos]
- `tools/lista.mjs` 4 l. Todos los coches con su color y su aspecto de fábrica, para tools/carteles.mjs
- `tools/mapa.mjs` 38 l. Hace MAPA.md, el índice del código: qué es cada archivo y qué exporta. Lo rehace `npm run build`; con --comprueba solo avisa si está viejo (lo usa npm test) **Tiene:** mapa
- `tools/medir-parrilla.mjs` 10 l. Mide una parrilla de verdad del modo carrera (doce pilotos inventados, siempre los mismos, con el mismo coche, los rápidos detrás): adelantamientos, golpes, salidas de pista y si ganan los…
- `tools/medir-personalidad.mjs` 14 l. Mide cómo corre cada carácter en carreras de verdad: rebufo, adelantamientos, fallos, golpes y puesto. node tools/run.mjs medir-personalidad [circuitos] [nivel] [modelo]
- `tools/muestra.js` 22 l. Banco de coches ya horneados (solo desarrollo): los carga como el juego y los retrata con el aspecto que se pida. **Tiene:** load, look, driver, shot, CARS, MODELS
- `tools/muestra.mjs` 10 l. node tools/muestra.mjs <salida.png> <id,…|marca|todos> <vista,…> [ancho] [aspecto JSON o lista de aspectos]: hoja de coches horneados tal como salen en el juego
- `tools/mundo.mjs` 69 l. Pruebas del mundo de pilotos: clasificación de un año, categorías, torneos por países, fase de ascenso, jóvenes, retiradas y carácter en pista. node tools/run.mjs mundo [reales]
- `tools/neumaticos.mjs` 9 l. Compara neumáticos dando vueltas en solitario:  node tools/run.mjs neumaticos <circuito> [coche] [ritmo 0..1] [vueltas]
- `tools/niveles.mjs` 16 l. Lo que corren los rivales en cada dificultad: node tools/run.mjs niveles [arcade] [circuitos] [clima] [=hard]. A solas, la mejor vuelta; y en carrera de doce, la vuelta media, los golpes,…
- `tools/oficio.mjs` 25 l. Pruebas de los trabajos del taller: que se puedan hacer bien, que hacerlo mal pague menos y que cada avería tenga solución. node tools/run.mjs oficio
- `tools/parrilla.mjs` 14 l. Parrilla de doce (y de quince, la más larga que puede salir en un torneo): que quepa en todos los circuitos, que la salida no sea un accidente y lo que cuesta calcularla.
- `tools/patrocinio.mjs` 31 l. Patrocinadores: marcas, objetivos, contentos o no, y la mesa de negociación.   node tools/run.mjs patrocinio
- `tools/pelea.mjs` 22 l. Pruebas de la pelea en pista: presión, defensa, revancha, que nadie corra más de la cuenta, eliminación, duelos y duración. node tools/run.mjs pelea
- `tools/piezas.mjs` 99 l. Prepara las llantas, los alerones, las colas de escape y las muestras de mecánica hechas por otros autores (Sketchfab, CC BY 4.0) y los guarda en src/assets/piezas.bin. **Tiene:** FILES
- `tools/pistas.mjs` 11 l. Corre en todos los circuitos con ocho rivales y comprueba que nadie se atasca, vuela, se cae del mapa ni rompe la física: node tools/run.mjs pistas [circuito…]
- `tools/play.mjs` 5 l. **Tiene:** open
- `tools/pr.mjs` 14 l. Mide vueltas en solitario con muchas combinaciones de piezas para calibrar los PR:  node tools/run.mjs pr <circuito> <n.º de grupo> <grupos>
- `tools/probar-instalador.mjs` 40 l. Prueba en Windows lo mismo que hará quien lo descargue: node tools/probar-instalador.mjs The-Last-Tenth-<versión>-Instalador.exe. SOLO=actualizar prueba nada más que la actualización. Con…
- `tools/real.mjs` 3 l. bucle real (sin modo prueba): comprueba que arranca, suena y avanza sin errores
- `tools/retos.mjs` 37 l. Pruebas de lo que rodea a las carreras: rivales a tu altura, coches acoplados al tuyo, retos con apuesta, rival personal, archivo por años y duración. node tools/run.mjs retos
- `tools/ritmo.mjs` 5 l. Ritmo de la IA según las manos que se le dan: node tools/run.mjs ritmo [arcade]. Sirve para saber hasta dónde se puede apretar sin que se salgan.
- `tools/rodar.mjs` 5 l. Todos los coches, uno a uno, dando vueltas con la IA:  node tools/run.mjs rodar <circuito> <parte> <partes> [reales]. Dice la vuelta, lo que se salen y si vuelcan
- `tools/run.mjs` 6 l. Ejecuta una herramienta de Node que use el juego o el motor:  node tools/run.mjs sim [argumentos]
- `tools/salida.mjs` 23 l. La salida: alto de vueltas sin tocar el rojo se sale del tirón; en el rojo o corto de vueltas, no. node tools/run.mjs salida
- `tools/shotcar.mjs` 15 l.
- `tools/sim.mjs` 8 l. Carrera completa solo de IA:  node tools/run.mjs sim [circuito] [vueltas] [clima]   (GOMA=Tire_... pone esas gomas a todos)
- `tools/tacto.mjs` 22 l. Mide el tacto de conducción en una explanada: node tools/run.mjs tacto [coches]
- `tools/taller.js` 34 l. Banco de pruebas de los coches inventados (solo desarrollo): esculpe, monta y retrata. **Tiene:** ready, size, build, shot, D
- `tools/taller.mjs` 10 l. node tools/taller.mjs <salida.png> <id,id…|marca> <vista,vista…> [ancho]: hoja de contactos de los coches inventados, sin hornear
- `tools/tienda3d.mjs` 27 l. Pasa por todas las opciones del taller y de Personalizar con un coche de Blender: ninguna falla y las que se ven, se ven.
- `tools/trackcheck.mjs` 6 l. Resumen de un circuito y sus coordenadas:  node tools/run.mjs trackcheck <circuito> [salida.json]
- `tools/trompos.mjs` 11 l. Conduce como una persona con mando (gas a tope o nada, frena tarde, corrige con retraso) y cuenta derrapes y trompos: node tools/run.mjs trompos [circuito] [coche…]   (AL: cuánto apura, 1… **Tiene:** pilota
- `tools/urbanos.mjs` 38 l. node tools/run.mjs urbanos medir <trozo> <de cuántos> <carpeta>: da vueltas de verdad con la IA en los dos tipos de conducción; urbanos unir <carpeta>: las apunta en src/assets/tiempos*.json **Tiene:** trace
- `tools/valoracion.mjs` 20 l. Pruebas de la valoración de tu piloto: que el ojo mida lo que se corre y que las notas y el carácter se muevan con sentido. node tools/run.mjs valoracion
- `tools/version.mjs` 7 l. El número de versión, en un solo sitio: node tools/version.mjs 1.17.0 lo pone en el juego, en el programa y en el instalador. Sin número, comprueba que todos dicen lo mismo y que…
- `tools/viewer.js` 30 l.
- `tools/vistas.mjs` 12 l. Vistas fijas sin marcador para comparar la imagen antes y después: node tools/vistas.mjs <carpeta> <vista,vista…> [calidad]
