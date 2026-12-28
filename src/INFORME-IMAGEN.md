# Informe de la mejora de imagen (1.12.0, 1.17.0 y 1.17.5)

## Lo que añade la 1.17.5

| Qué | Cómo | Dónde |
|---|---|---|
| Gráficos avanzados | Doce opciones sueltas por encima de la calidad: suavizado, resolución interna, límite de fotogramas, relieve, suelos, nitidez a lo lejos, sombras, hierba, objetos, reflejos y contador | `graficos.js`, página `o-graficos` |
| Reconstrucción de la imagen | La escena se dibuja más pequeña y el antialias temporal la devuelve a tamaño completo, con 32 posiciones por píxel | `taa` en `post.js`, `scale` en `QUALITY` |
| Suavizado a elegir | Apagado, FXAA, SMAA, MSAA 4x, TAA, o TAA, SMAA y MSAA 4x a la vez | `smaa.js`, `AA` en `graficos.js` |
| Texturas con relieve | Se sigue la mirada dentro de la textura hasta tocar fondo, en asfalto, tierra, hierba, grava, piedra y roca. Hasta 20 m (Normal) o 36 m (Alto) | `RELIEF` en `ground.js` |
| Pilotos de lejos | A más de 16 m, un cuerpo con muchos menos triángulos. Antes iban los doce completos: 668.000 triángulos | `lejos.js` |
| Tu coche, nítido en marcha | El antialias temporal solo seguía a ocho coches y a veces el tuyo se quedaba fuera; tampoco contaba el balanceo de la carrocería. Ahora van primero los más cercanos | `render` en `post.js` |

| Autódromo, recta, 1280 × 720 | 1.17.2 | Ahora |
|---|---|---|
| Media | 2.358 ms, 3,37 M de triángulos | 1.455 ms, 2,91 M |
| Baja | 1.140 ms, 2,79 M | 997 ms, 2,35 M |

Son tiempos por fotograma dibujando con el procesador, sin tarjeta gráfica: valen para comparar, no como fluidez real. De fábrica: relieve Alto en Ultra, Normal en Alta y apagado en Media y Baja. La tabla «Calidades» de más abajo es la de la 1.12.0: ahora Media y Baja llevan antialias temporal, sin MSAA, y dibujan al 77 % y al 70 %; Baja saca la imagen al 85 %, y las sombras de Media son de 3072.

## Lo que añade la 1.17.0

| Qué | Cómo | Dónde | Se quita en |
|---|---|---|---|
| Color de cine | Virado partido después de la curva fílmica: sombras hacia el azul, luces hacia el ámbar, sin cambiar el brillo. Con cielo cubierto se queda en un tercio | `TONES` y `split()` en `post.js` | Efectos → Color |
| Luz en el aire | Con el sol de cara, lo que está lejos se enciende hacia él, según la distancia | `veil` en `post.js` | Efectos → Luz en el aire |
| Aire caliente | Con sol y asfalto seco, lo que queda entre 60 y 900 m ondula un par de píxeles | `shimmer()` en `post.js` | Efectos → Aire caliente |
| Desenfoque según la velocidad | El obturador se abre hasta 1,9 veces entre 85 y 215 km/h | `shut` en `post.js` | Efectos → Desenfoque |
| Halo de las luces | 0,10 de noche, 0,07 con lluvia y 0,06 al sol; antes, 0,055 siempre | `setWorld` en `main.js` | Efectos → Resplandor |
| Humo y polvo | Nube con jirones que se hace sombra a sí misma; el polvo de la tierra dura más y tapa más | `textures.js`, `fx.js`, `WheelSurfaceVFX.js` | Opciones → Efectos en la pista |

Todo son cuentas dentro de pasadas que ya existían: no hay ninguna pasada nueva.

# Lo de la 1.12.0

Qué se ha cambiado, con qué valores, qué se ha descartado y cómo se deshace. La física, los controles, los trazados, los menús y la identidad del juego no se han tocado, salvo la página nueva de efectos y el botón de mirar atrás.

## Antes y después

Mismo circuito, punto de la vuelta, velocidad, cámara y calidad (Ultra). Se repiten con `node tools/imagen.mjs <carpeta>`.

![Recta](../capturas/imagen/recta.jpg)
![Curva](../capturas/imagen/curva.jpg)
![Contraluz](../capturas/imagen/contraluz.jpg)
![Costa](../capturas/imagen/costa.jpg)
![Tierra](../capturas/imagen/tierra.jpg)
![Lluvia en el bosque](../capturas/imagen/lluvia.jpg)
![Lluvia en el autódromo](../capturas/imagen/mojado.jpg)
![Noche](../capturas/imagen/noche.jpg)
![Interior](../capturas/imagen/interior.jpg)

## Medidas

1280 × 720, calidad Ultra, 1.11.0 → 1.12.0. «Parpadeo» es cuánto tiembla cada píxel cuando la cámara gira muy despacio; «píxeles que saltan», los que cambian más de 12 niveles de 255.

| Escena | Parpadeo | Píxeles que saltan | Llamadas de dibujo | Triángulos | CPU por fotograma |
|---|---|---|---|---|---|
| recta | 5,66 → 1,72 | 10,4 % → 0,9 % | 916 → 986 | 2,6 → 3,7 M | 10 → 15 ms |
| curva | 4,87 → 1,72 | 7,4 % → 0,9 % | 861 → 922 | 2,7 → 2,9 M | 16 → 12 ms |
| contraluz | 4,69 → 1,91 | 5,7 % → 1,2 % | 640 → 664 | 2,7 → 2,7 M | 9 → 14 ms |
| costa | 5,04 → 1,88 | 8,4 % → 1,3 % | 702 → 726 | 2,4 → 2,4 M | 12 → 12 ms |
| lluvia | 5,16 → 2,08 | 8,5 % → 1,5 % | 634 → 674 | 2,5 → 2,5 M | 18 → 18 ms |
| tierra | 3,96 → 1,53 | 3,7 % → 0,5 % | 659 → 703 | 2,5 → 2,5 M | 11 → 13 ms |
| noche | 5,40 → 1,82 | 8,2 % → 1,3 % | 852 → 853 | 3,5 → 3,5 M | 22 → 12 ms |
| ciudad | 3,96 → 1,35 | 2,7 % → 0,2 % | 540 → 541 | 3,2 → 3,2 M | 11 → 13 ms |
| interior | 4,34 → 1,35 | 3,9 % → 0,9 % | 1121 → 1297 | 3,3 → 4,3 M | 15 → 20 ms |
| mojado | 4,56 → 1,60 | 5,9 % → 0,8 % | 907 → 987 | 2,6 → 3,8 M | 11 → 13 ms |
| garaje | 3,78 → 1,75 | 2,5 % → 1,0 % | 339 → 265 | 1,1 → 1,8 M | 7 → 6 ms |

En la recta del autódromo, por calidad: Ultra 3,7 M de triángulos; Alta 3,7 M; Media 3,7 M; Baja 3,1 M. Lo que más separa las calidades no son los triángulos sino la resolución interna, las sombras y los efectos, y eso lo paga la tarjeta gráfica.

**Lo que no se ha podido medir:** los fotogramas por segundo en una tarjeta gráfica de verdad. Las pruebas se hacen en un servidor sin ella, que dibuja con el procesador, así que aquí no se promete ninguna cifra. El tiempo de CPU sí vale para comparar, con unos milisegundos de vaivén entre pasadas. La calidad Automática mide la fluidez en marcha y baja sola. Cargar un circuito tarda alrededor de un 12 % más.

## Valores

| Qué | Antes | Ahora | Archivo |
|---|---|---|---|
| Antialias | 4 muestras por píxel | 4 muestras (Ultra) o 2 (Alta) y además temporal, 16 posiciones | `post.js` |
| Desenfoque de movimiento | 0,81 del fotograma a 60 por segundo | 0,32, y se elige: apagado, suave, normal o fuerte | `post.js` |
| Desenfoque de los bordes a alta velocidad | 0,040 | 0,024 | `feel/ScreenFeedback.js` |
| Profundidad de campo | garaje y podio | igual | `post.js` |
| Exposición automática | 1,6 en los dos sentidos | 2,6 hacia la luz y 1,0 hacia la sombra | `post.js` |
| Aberración cromática | 0,0022 fija | 0; solo un instante en los golpes | `post.js` |
| Viñeta | 0,34 | 0,16 (0,20 con lluvia) | `post.js`, `themes.js` |
| Grano | 0,016 | 0; se puede poner | `post.js` |
| Nitidez | 0,085 | 0,15 con el antialias temporal | `post.js` |
| Destello del sol | no había | tenue; desaparece si algo tapa el sol o está nublado | `post.js` |
| Contraste con lluvia | 1,04 | 1,14 | `themes.js` |
| Bruma con el día claro | gris por igual | dispersa más el azul (0,60 / 0,76 / 1,02) | `light.js` |
| Bruma con lluvia, hacia el sol | cálida (1,75 / 1,50 / 1,22) | neutra (1,10) | `light.js` |
| Asfalto | tono 0,70 | 0,60, goma más marcada y rugosidad variable | `ground.js` |
| Suelos | 1024 × 1024 | 2048 × 2048 en Alta y Ultra; 1024 en Media, Baja y ciudades | `zonas.js` |
| Árboles | ganancia 1,42, a la sombra casi negros | 1,50, con más luz en la sombra; abetos con su verde | `veg.js` |
| Barniz del coche | rugosidad uniforme de 0,02 | entre 0,02 y 0,065 según la zona; con lluvia, gotas y regueros | `cars/paint.js` |
| Luces de posición | 0,40 | 0,85 | `cars/paint.js` |

## Calidades

| | Ultra | Alta | Media | Baja |
|---|---|---|---|---|
| Resolución interna máxima | 1,5 | 1,25 | 1 | 0,8 |
| Muestras por píxel | 4 | 2 | 2 | ninguna |
| Antialias temporal | sí | sí | no | no |
| Sombras de contacto | 3 cortes | 2 cortes | no | no |
| Reflejos en el suelo mojado | 26 pasos | 14 pasos | no | no |
| Desenfoque de movimiento | 14 pasos | 9 pasos | no | no |
| Reflejos en vivo sobre tu coche | sí | no | no | no |
| Rayos y destello del sol | sí | sí | no | no |
| Filtrado del suelo a lo lejos | 16 | 8 | 4 | 2 |
| Suelos a 2K | sí | sí | no | no |
| Mapas de sombra | 4096 | 4096 | 4096 | 2048 |
| Coches aparcados y sombra de lo que rodea la pista | sí | sí | sí | no |

## Modelos nuevos

En `circo.js`, todos propios y con marcas inventadas: camión de equipo con carpa, garaje de boxes por dentro (con y sin coche), ambulancia, coche de asistencia, grúa, autocaravana, tres coches aparcados, tienda, puesto de comisarios, torre de televisión, pantalla gigante con la clasificación en directo, arco hinchable, noria que gira, helicóptero, globos, dirigible y aerogeneradores. Escaneados y de dominio público (Poly Haven, CC0): generador, carro, cajonera, carretilla, bidón, neumático, caja, equipo de soldar, armario, compresor, barril, maletín y mesa.

## Descartado

- **Grano y aberración fijos:** ensuciaban la imagen sin aportar nada. El grano queda como opción.
- **Profundidad de campo en carrera:** esconde lo que hay que ver para conducir.
- **Asfalto `asphalt_track`:** demasiado liso y negro; se queda `asphalt_pit_lane`.
- **Aclarar todos los árboles por igual:** a contraluz los abetos salían verde limón. Se corrigió por especie.
- **Coches aparcados con todo el detalle:** eran un millón de triángulos en la recta. Llevan una versión ligera.
- **Suelos a 2K en las ciudades:** su asfalto va aparte y no compensa la memoria.

## Límites

- Al 50 % de resolución interna, lo fino (rótulos, retrovisores) pierde detalle en marcha.
- El relieve no cambia la silueta: el borde de la pista sigue siendo recto.
- Los reflejos del suelo mojado solo enseñan lo que está en pantalla.
- Los coches aparcados y las autocaravanas son sencillos: están hechos para verse desde la pista.
- `dist/zonas.js` pasa de 25 a 48 MB.

## Cómo quitarlo

- **Un efecto:** Opciones → Imagen → Efectos de imagen. «Dejarlo como venía» recupera los de fábrica.
- **De fábrica:** `EFFECTS` y `QUALITY`, al principio de `post.js`.
- **Suelos a 2K:** pasar `false` como segundo parámetro de `loadZone` en `main.js`.
- **Lo que rodea la pista:** que `planCirco` devuelva una lista vacía.
- **Todo:** la versión anterior es la entrega `54d5dfd`.
