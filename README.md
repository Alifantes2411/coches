# Coches

Juego de carreras 3D para PC con mando de PS5 o teclado: 8 coches de calle, 3 circuitos y un trofeo.

![Frenada en el Circuito de la Costa](capturas/frenada-costa.jpg)

## Jugar

**Instalado en Windows (10 u 11, 64 bits):** descarga `Coches-Instalador.exe`, ábrelo y sigue los pasos. Ocupa unos 340 MB, no pide permisos de administrador y no necesita internet. Se abre a pantalla completa: F11 la quita y pone, y se sale desde «Salir del juego» en el menú.

**En el navegador, sin instalar:**

1. Descarga [`dist/coches.html`](dist/coches.html) (botón «Download raw file»).
2. Ábrelo con Chrome o Edge. No hay que instalar nada ni hace falta internet. Ocupa unos 34 MB: los coches van ya hechos dentro, así que no hay que esculpirlos en cada arranque.
3. Conecta el mando por USB o Bluetooth y pulsa cualquier botón.

| Acción | Mando PS5 | Teclado |
|---|---|---|
| Acelerar | R2 | ↑ / W |
| Frenar y marcha atrás | L2 | ↓ / S |
| Girar | Stick izquierdo | ← → / A D |
| Freno de mano | Cuadrado | Espacio |
| Cámara (cercana, lejana, capó, interior) | Triángulo | C |
| Pausa | Options | Esc |

## Qué hay

- **Trofeo:** tres carreras de 3 vueltas (Autódromo, Puerto de la Sierra y Circuito de la Costa). Puntos: 10, 8, 6, 5, 4, 3, 2, 1. Sales el último.
- **Carrera suelta:** en el circuito que elijas.
- **Dificultad:** fácil, normal o difícil, en Trofeo y en Carrera suelta. Solo cambia lo rápido que conducen los rivales: ni ellos tienen más potencia ni tú más ayudas.
- **Garaje:** ficha, color y piezas de cada coche.
- **Neumáticos:** siete tipos, gratis. Se eligen antes de correr, en Piezas y en el taller entre carreras. Cada uno tiene su agarre en seco, en frío, en hierba y en grava, y su desgaste. En carrera, cuatro indicadores enseñan la temperatura de cada rueda: azul, fría; verde, en su punto; rojo, pasada.
- **Pilotos:** cada coche lleva el suyo, que gira el volante con las ruedas, cambia de marcha y se inclina en las curvas. El nombre y la bandera de los rivales se sortean en cada trofeo o carrera. Los países son reales; las personas, inventadas.
- **Sensaciones al volante** (en Opciones y en Pausa): la cámara se queda atrás al acelerar, apenas se acerca al frenar para no taparte la curva y se inclina en las curvas; el motor, los neumáticos, el viento y la gravilla suenan según lo que hace el coche; los discos se ponen al rojo y el mando vibra distinto en un piano que en un bloqueo. Tres perfiles (Realista, Simcade y Arcade) y 30 ajustes sueltos.
- **Mapa:** el trazado del circuito, con un punto del color de cada coche en su sitio exacto y su número de puesto al lado. Arriba, el orden de carrera con bandera, nombre y distancia de cada piloto.
- **Piezas:** filtro, escape, centralita, turbo, peso, cambio, diferencial, suspensión, neumáticos y frenos, gratis. Cada una cambia la física de verdad, y la pantalla enseña al momento los PR (Puntos de Rendimiento), la potencia, el peso, el 0-100 y la punta. Solo salen las piezas compatibles con ese coche.
- **Rivales:** si tu coche va de serie, los demás también. Si le pones piezas, ellos montan las suyas hasta igualar tus PR.
- **Daños:** los golpes arrugan la chapa, saltan la pintura y rompen faros, pilotos y cristales. Los paragolpes y los espejos cuelgan, se sueltan y se quedan en la pista; el capó se abre y deja ver el motor. También quitan potencia, tuercen las ruedas, restan agarre y frenan al aire. Nadie abandona: siempre se puede terminar.
- **Taller:** en el trofeo los daños pasan de una carrera a otra. Cada piloto, tú y los rivales, tiene 3.000 € para todo el trofeo y no gana más. Entre carreras eliges qué reparar: motor, suspensión, chapa o cristales.
- **Línea de ayuda** (en Opciones y en Pausa): «No», «Solo frenadas» o «Completa». Verde, acelera; ámbar, levanta; rojo, frena. Depende de la velocidad a la que llegas.
- **Calidad de imagen** (en Opciones): «Automática», «Ultra», «Alta» o «Media». La automática empieza en Ultra y baja sola si el equipo no mantiene la fluidez.

![Choque en la recta del Autódromo](capturas/golpe.jpg)

| Coche | Motor | CV | PR | 0-100 | Máxima | Ayudas de serie |
|---|---|--:|--:|--:|--:|---|
| Citroën C3 (2007) | 1.6i 16v | 109 | 300 | 10,0 s | 192 km/h | ABS |
| Peugeot 206 (2007) | XS 1.6 16v | 109 | 309 | 9,5 s | 196 km/h | ABS |
| Ford Fiesta (2000) | Sport 1.6 16v | 103 | 294 | 10,2 s | 182 km/h | Ninguna |
| Seat Ibiza (2002) | 1.4 16v 100 | 101 | 293 | 11,2 s | 191 km/h | ABS |
| Renault Clio (2001) | 1.6 16v | 107 | 303 | 9,6 s | 193 km/h | ABS |
| Opel Corsa (2001) | GSi 1.8 16v | 125 | 327 | 9,0 s | 202 km/h | Ninguna |
| Volkswagen Polo (2002) | GT 1.4 16v | 101 | 290 | 10,9 s | 188 km/h | ABS |
| Fiat Punto (2000) | HGT 1.8 16v | 131 | 324 | 8,6 s | 205 km/h | ABS y control de tracción |

Los ocho son de tracción delantera y llevan solo las ayudas que traía su versión de serie. En el Fiesta y el Corsa, L2 a fondo bloquea las ruedas.

Los datos salen de fichas publicadas; cada JSON de `engine/data/cars` enlaza la suya. Con piezas, el 0-100 y la punta son calculados: el dato real multiplicado por lo que cambia en el simulador. Las mejoras de cada pieza están en `engine/data/components/components.json`. La zona roja, el corte de inyección, la resistencia de la carrocería a los golpes y los precios del taller son estimados.

| Neumático | Para qué sirve |
|---|---|
| Económica | Dura y con poco agarre. Avisa mucho antes de deslizar y casi no se gasta |
| 4 estaciones | Agarra desde la salida, incluso en la hierba. En asfalto se queda corta |
| Calle | La de serie: equilibrada y previsible |
| Deportiva | Más agarre y dirección más directa, con poco desgaste |
| Semi-slick | Mucho agarre en asfalto. Rinde a tope tras media vuelta y se gasta |
| Slick | La más rápida en caliente. Sale fría, se gasta deprisa y fuera del asfalto no agarra |
| Rally | Para hierba y grava. En asfalto desliza y se recalienta |

![Derrape con el freno de mano: humo, marcas de goma y la carrocería inclinada](capturas/derrape.jpg)

![Ajustes de las sensaciones, sobre la carrera en pausa](capturas/sensaciones.jpg)

![Vista interior del Punto, con las manos del piloto en el volante](capturas/interior-punto.jpg)

![Pantalla de piezas de un C3](capturas/piezas.jpg)

![Un C3 golpeado en el taller](capturas/taller.jpg)

## Código

- `engine/`: motor de física en TypeScript, separado del render. Diseño, contratos y notas en [`engine/README.md`](engine/README.md).
- `src/`: juego (Three.js, mando, menús, rivales).
- `src/feel/`: sensaciones al volante, en módulos sueltos que solo leen la física. Arquitectura, parámetros y rendimiento en [`src/feel/README.md`](src/feel/README.md).
- `escritorio/`: el programa de Windows (Electron) y su instalador (NSIS). GitHub lo crea y lo prueba en un Windows real cuando cambia.
- `tools/`: pruebas en navegador, simulaciones, capturas y preparación de las texturas.

```bash
npm install
npm run build     # genera dist/coches.html
npm run hornear   # solo si cambias la forma de un coche: los esculpe y los guarda en src/assets/coches (unos 25 s); build avisa si hace falta
npm test          # tipos, pruebas del motor y de las sensaciones
npm run instalador  # genera dist/instalador/Coches-Instalador.exe (necesita makensis, unos 5 min)
npm run fisica    # simulación en consola con telemetría
```

## Créditos

Cielos, árboles y hierba de [Poly Haven](https://polyhaven.com) y suelos de [ambientCG](https://ambientcg.com), con licencia CC0. La lista completa está en [`tools/recursos/LEEME.md`](tools/recursos/LEEME.md).
