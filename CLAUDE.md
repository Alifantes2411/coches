# The Last Tenth: normas de trabajo

Juego de carreras en Three.js. El usuario escribe en español: respuestas, textos del juego, comentarios y commits en español corriente.

## Normas de Miguel, obligatorias

Están en `NORMAS.md`: léelo antes de tocar nada. En tres líneas:

1. **Todo lo que se cambie en la conducción o en las carreras lo hacen también los rivales.**
2. **Todo lo nuevo se prueba a fondo: tiene que funcionar perfectamente y no desequilibrar la conducción ni nada más.**
3. **Lo que se añada o cambie se actualiza también en el tutorial** (`src/tutorial.js`), con cifras y botones exactos. Lo vigila `tools/tutorial.mjs`.

## Encontrar las cosas sin gastar

Las líneas del código son muy largas (miles de letras). Leer un archivo entero o hacer `grep` a secas sale carísimo.

1. **Dónde está:** la tabla «Por dónde empezar» de `MAPA.md` (`sed -n 1,30p MAPA.md`). Para un archivo o función: `grep -i loquesea MAPA.md | cut -c1-300`. No leas `MAPA.md` entero.
2. **Buscar texto:** `node tools/busca.mjs texto [carpeta]` da archivo, línea, columna y solo lo de alrededor.
3. **Leer una función:** `node tools/busca.mjs -f nombre [carpeta]`.
4. Si hace falta una línea suelta: `sed -n 120p archivo | cut -c1-900`. Nunca un archivo de más de 150 líneas de golpe.
5. No abras `dist/`, `src/assets/`, `node_modules/` ni los `.glb.gz`.

## Gastar menos sin perder calidad

- Salidas cortas: `| tail -5`, `| cut -c1-300`, `grep -E "FALLO|TODO OK"`. El detalle, a un archivo, y se mira solo si falla.
- Lo independiente, en la misma tanda de órdenes. Lo que tarda más de un minuto, de fondo.
- Una foto por duda, no diez. Para comparar muchos coches o pantallas, una hoja con todas.
- Al cambiar algo se pasan sus pruebas; la tanda completa (`npm test` y las letras de `tools/e2e.mjs`), una sola vez, antes de publicar.
- No repitas en la respuesta lo que ya está en un archivo.
- Sin subagentes, salvo que el usuario los pida.
- **Lo que no se recorta:** mirar en el juego de verdad lo que cambia, pasar las pruebas, y decir lo que queda flojo.

## Cada cambio

- Conserva todo lo que ya funciona. Nunca se quita, salta ni ablanda una prueba para que pase.
- Cada archivo empieza con una línea de comentario que dice qué es: de ahí sale `MAPA.md`. `npm run build` lo rehace.
- Partidas guardadas: una partida vieja tiene que poder abrirse siempre (`cleanSaves` en `src/carrera.js`).
- Marcas, coches y logotipos, siempre inventados (los 10 coches reales son la excepción que ya existía).
- `dist/` no se guarda en git: son unos 95 MB por versión y sale entero de `npm run build`; GitHub lo construye al publicar. Los `.glb.gz` de `modelos/coches/` sí van en git, pero solo se suben si cambian. Ningún archivo puede pasar de 100 MiB.

## Pruebas

`node tools/run.mjs carrera` (o el nombre de cualquier `tools/*.mjs` que importe TypeScript) · `npm test`, todas · `npm run build` y luego `node tools/e2e.mjs h`, pantallas en un navegador, de la a la y · `node tools/tirones.mjs autodromo,urblisboa` y `node tools/ver-fluidez.mjs`, que nada se prepare tarde en carrera y que la calidad se ajuste sola · `tools/play.mjs` abre el juego para hacer fotos.

## Publicar una versión

1. `node tools/version.mjs 1.17.0`: el número sale en la portada del juego, en el programa, en el instalador, en el nombre del archivo, en la etiqueta y en la página de GitHub. **Siempre.**
2. Su apartado al principio de `NOVEDADES.md`; es el texto de la página de GitHub. Cada frase nueva se explica en el tutorial y se apunta en `CONTADO`, en `tools/tutorial.mjs`; si no hay nada que explicar, se dice por qué.
3. `npm run build`, `npm test` y todas las letras de `e2e`.
4. Commit «Versión 1.17.0: …» y push. Al cambiar el número de `package.json`, GitHub construye el juego, crea el instalador, lo prueba en Windows y, si pasa, publica en *Releases* el instalador y la versión para navegador.
5. Al usuario, el enlace de descarga, cuando ya se haya comprobado que está.

En GitHub tienen que quedar siempre al menos 5 GB libres: el propio proceso deja los instaladores de las tres últimas versiones y borra los demás. No subas instaladores como *artifact*.
