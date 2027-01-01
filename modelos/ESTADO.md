# Coches 3D: dónde estamos

- Generador en `tools/blender/`, cargador en `src/cars/coche3d.js` y `formato3d.js`, destrucción en `destruccion.js`.
- `reparto.md` / `reparto.json`: qué es cada coche y qué rasgos conserva. `registro.json`: qué ha salido de cada uno (triángulos, bytes, avisos, fallos).
- Los `.glb.gz` de `modelos/coches/` están en git. Todos comparten `comun.glb.gz`; `npm run build` hace con ellos `dist/coches3d/`.

## Cómo se sigue

1. `python tools/blender/lote.py id… --tmp CARPETA` construye y comprueba (deja `<id>.pkl`; un fallo se apunta y no para el resto).
2. `python tools/blender/comun.py CARPETA id…` escribe los `.glb.gz`.
3. `node tools/blender/compara.mjs SALIDA "id…" f34,r34,abf34,abr34 760 actual,nuevo` fotografía el actual y el nuevo juntos.

## Hecho

- Piloto (praline, kaminari, correcaminos) aprobado y con los cinco retoques.
- Generador de los otros 125, con la cara, la zaga, los colores y los remates sacados del coche que ya había. Las 11 hojas, revisadas; los ocho arreglos de esa revisión, en el generador.
- Parrilla de 12 medida en las mismas condiciones: actual 2,13 M de triángulos, 453 llamadas y 688 ms por fotograma (dibujo por programa, sin tarjeta); nueva 2,04 M, 422 y 549 ms. Montarla: 4,9 s frente a 0,5 s.

- Los 128, construidos con la versión cerrada del generador, comparados con las fotos aprobadas (el que más cambia, un 3 %) y exportados juntos: 117 MB, media de 667.000 triángulos con todo el detalle.
- Dentro del juego desde la 1.17.0. La carrera de verdad está en `node tools/carrera3d.mjs` y las 821 opciones del taller, en `node tools/tienda3d.mjs`.

## Si hay que cambiar un coche

Un coche suelto o nuevo se exporta con `comun.py CARPETA id… --sueltos`, que no toca las piezas comunes (así entraron los seis de la 1.18.2 y los dos de la 1.19.3; ya son 136). Para rehacerlos todos:

Se construye con `lote.py`, se exportan **los 128** con `comun.py CARPETA id…` (comparten piezas; van cuatro a la vez) y se vuelven a subir solo los `.glb.gz` que hayan cambiado.

Desde la 1.22.4 la superficie se divide a tres niveles, salvo en los coches de `BASTAN2` (`piezas.py`): con tres, en esos se movía un canto y dejaba de encajar una pieza o se tapaba un faro. Después de exportarlos todos hay que pasar `node tools/encaje.mjs`, que rehace `src/encaje.js`.

# Integración: todo lo que el juego hace hoy con un coche

Plan: un archivo nuevo, `src/cars/coche-juego.js`, que envuelve `Coche3D`, `CocheLigero` y `Destruccion` y ofrece **el mismo objeto que hoy devuelve `createCar`** (mismos campos, mismos métodos, mismos ejes: x delante, y arriba, z derecha). `car.js` elige: los 128 van por ahí y los 10 reales siguen por el camino de siempre, sin cambios. Así `main.js`, `mirrors.js`, `escaparate.js`, `fantasma.js` y las cámaras no notan la diferencia.

Estado: **sí** = ya lo hace el coche nuevo · **adaptar** = el dato existe, falta la función · **falta** = hay que hacerlo.

| Qué hace el juego | Con qué | Coche nuevo | Qué falta |
|---|---|---|---|
| Cargar, soltar y precargar | `loadModel`, `isLoaded`, `dropModel`, `adopt` | adaptar | `cargaCoche` ya lee el archivo; falta soltar mallas al quitarlo y un cargador por archivo suelto |
| Ficha para la física (batalla, vía, rueda, ojos, cámara de capó) | `car.spec`, `fichaOf` | sí | Se sigue usando la misma ficha; las medidas coinciden (lo comprueba el generador) |
| Colocar chasis y ruedas, balanceo, altura de suspensión | `chassis`, `wheels[i].pivot`, `drop` | adaptar | Colgar cada rueda de un pivote en los ejes del juego |
| Girar ruedas con velo de movimiento, dirección, volante | `spin`, `steer`, `blur` | adaptar | Giro y dirección ya están; falta el velo de los radios (se reutiliza el de `wheel.js`) |
| Discos al rojo, pinza | `setDiscHeat`, `cal` | falta | Corona luminosa sobre el disco nuevo; la pinza ya está modelada |
| Color de la carrocería y escama metálica | `setColor`, `flakeOf` | adaptar | `pinta` cambia el color; falta la escama y que el segundo color de fábrica (Paint2) se quite al poner vinilo |
| Acabados: brillo, satinado, mate, perlado, cromado | `setLook` → `uFin`, `uPearl` | falta | Llevar esos cinco ajustes a la pintura nueva (`materiales3d.js`) |
| 21 vinilos con sus colores c1–c4 y el dorsal | `wrapTexture`, `WRAP_PARTS`, `num`, `plate` | falta | La lámina vale tal cual; hay que proyectarla en la pintura nueva con las coordenadas de fábrica, para que no resbale al abollarse la chapa |
| Capó y techo a contraste o de carbono | `hoodSkin`, `roofSkin` | falta | Por pieza (`Hood`) y por altura en el techo |
| Kits: delantera, faldones, trasera, alerón, capó, techo, faros extra, aletas | `tuning.js` (`buildKit`, `measure`) | adaptar | Miden cualquier carrocería: se les da la nueva. Falta poder esconder el alerón y las colas de escape de fábrica (marca en los vértices, **hay que ponerla al exportar**) y repartir cada pieza entre paragolpes, puertas y portón para que se muevan con ellos |
| Llantas de catálogo, su color y el de las pinzas | `fitRim`, `rimPaint`, `calipers` | adaptar | Sustituir `Rim_*` y pintar llanta y pinza |
| Neumáticos por compuesto | `tyres.js`, solo física | sí | Hoy no cambia el dibujo; el nuevo tampoco lo pierde |
| Lunas tintadas, franja, espejo | `tint`, `wind`, `ct` | falta | Cuatro ajustes en el cristal nuevo; parabrisas y laterales ya son piezas separadas |
| Luces: posición, freno, marcha atrás, tono de los faros, intermitentes | `setLights`, `setBrake`, `setReverse`, `beam` | adaptar | `enciende` ya hace faros, freno e intermitentes; falta marcha atrás, tono y que se apague la que se rompe por separado |
| Neón en cinco formas y seis efectos | `neonLight`, `neonPath` | adaptar | Sale del mismo medidor que los kits |
| Escape: temblor, fogonazo, deportivo, colas | `shakeExhaust`, `setFlame`, `setPipe`, `tipsOf` | adaptar | El sitio de cada boca (**ancla al exportar**) y separar la boca del chasis |
| Matrícula | dibujada en el coche | sí | Modelada, con texto por país. No hay hoy opción de cambiarla |
| Suciedad, lluvia y gotas en la chapa | `setDirt`, `setWet`, `WATER` | falta | Llevar los dos efectos a la pintura, el cristal y los plásticos |
| Vista interior: volante, manos, cuadro con agujas vivas | `interior`, `steer`, `Driver`, `drawCluster`, `setCockpit` | adaptar | Los ojos del piloto son los de la ficha y el aro mide lo mismo, así que las manos encajan. Falta el lienzo vivo encima de los relojes y el pomo (**anclas al exportar**) |
| Tres retrovisores con imagen real | `mirPos`, `setMirrors` | adaptar | Dar material propio a los tres espejos (**ancla al exportar**) |
| Piloto con mono por país | `setKit`, `setDriver`, `dressSeat` | adaptar | Se sienta el mismo piloto en el asiento nuevo |
| Daños que se ven, piezas que cuelgan y vuelan | `setDamage`, `shake`, `release`, `recallAll`, `bend` | sí, y mejor | `Destruccion` ya deforma, abre, cuelga y suelta. Falta el sitio exacto del golpe: hoy el coche solo recibe diez números por zona |
| Restos del choque (chispas, cristales) | `crash` en `main.js` | sí | No cambia: lee la física, no el coche |
| Daños guardados de una carrera a otra (n.º 6) | `damage.save()`, `load()` | sí | `estado()`/`carga()` guardan golpes; las partidas viejas entran con `desdeZonas`. Para guardar el golpe exacto hace falta la física |
| Reparar por partes: motor, suspensión, chapa, cristales | `workshop.js`, `damage.repair` | adaptar | Chapa y cristales por separado: volver a aplicar los golpes sin la parte reparada |
| Fotos de la tienda y del concesionario | `shoot`, `glimpse`, `ownParts` | adaptar | Vestir y desvestir en un fotograma; las fotos usan el nivel completo |
| Fantasma | `fantasma.js` `shade(car)` | adaptar | Copia `car.body` y las caras de rueda: se le dan mallas del nivel 1 |
| Repeticiones | — | — | El juego no tiene repeticiones hoy |
| Distancia y sombra | `setFar(v)` a 15 m | adaptar | El nuevo tiene tres niveles; con un sí o no se quedan en dos. La sombra la da el nivel ligero |
| Reflejos en vivo | `mine` | adaptar | Fuerza del reflejo por coche en la pintura y el cristal |
| Tráfico, público y ciudades | no usan estos coches | sí | — |
| Emblemas de marca | `emblemas.js`, `mats.js` | sí | Modelados en el coche |

## Lo que hay que añadir al exportar (antes de la exportación final)

- **Anclas** en la ficha de cada coche: ojos, eje y centro del volante, cuadro de relojes, pomo, los tres espejos, las dos matrículas, las bocas de escape, los faros y las cuatro ruedas.
- **Marcas** en los vértices del alerón y de las colas de escape de fábrica, para poder esconderlos.

## Lo que haría falta fuera de `src/cars/`, `tools/blender/` y `modelos/`

Pendiente de visto bueno; no hay nada tocado.

1. `build.mjs`: copiar los `.glb.gz` a `dist/coches3d/`, uno por archivo y leídos al necesitarlos, igual que la música. Como el juego se abre desde el disco, cada uno iría en un `.js` pequeño, como `ciudad.js`. Los coches antiguos solo se quitarían del paquete si lo decide el usuario.
2. `tools/escritorio.mjs`: llevar esa carpeta al instalador (dos líneas; hoy tiene una lista fija de archivos).
3. `src/main.js`: pasar la distancia en `c.car.setFar(lejos, d)` para usar los tres niveles, y llamar a `await preparaHilo()` en la carga. Dos líneas.
4. `engine/physics/damage/damage.ts`: apuntar en `hit` los últimos golpes (punto, dirección, velocidad) y añadirlos al final de `save()`; `load()` los acepta si están y las partidas viejas siguen valiendo. Sin esto funciona, pero la abolladura sale por zonas y no donde fue el golpe. Mejor que lo haga quien lleve el n.º 6.
5. `tools/kits.mjs` y `tools/huella.mjs`: que prueben los coches nuevos.

## Quién usa qué, para no pisarnos

| | Agente de tienda y tuning (n.º 7) | Agente de modelos |
|---|---|---|
| Archivos suyos | `src/ui-tienda.js`, `src/ui-vestir.js`, `src/escaparate.js`, `src/aspecto.js`, `src/tienda.js` | `src/cars/*` |
| Funciones que se mantienen con la misma firma | `car.setColor(color)`, `car.setLook(aspecto, lado)`, `car.glimpse(aspecto, color, dibuja)`, `car.setLights(v)`, `ownParts.rim(id)`, `ownParts.wing(id, w)`, `samplePart/sampleRim/sampleTip(id)`, `loadModel/isLoaded(id)`, `car.spec` | las cumple para los 138 coches |
| Datos | el formato del aspecto (`stockLook()`, `cleanLook()`, `WRAP_PARTS`, `TONE`) | solo lo lee |

- Si la tienda nueva añade un hueco, un vinilo, un acabado o un color, que avise: la forma se hace en `src/cars/` (`tuning.js`, `vinilos.js`, `materiales3d.js`).
- Funciones nuevas que la tienda podrá usar cuando estén: `car.abre(pieza, t)` para enseñar puertas, capó y portón abiertos, `car.explota(t)` para la vista por piezas y `car.piezas` con sus nombres.
- Desde fuera no hay que tocar `car.paint`, `car.body` ni los materiales: en los coches nuevos son otros.
