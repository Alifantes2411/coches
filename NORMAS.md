# Normas del juego

Las pidió Miguel el 30-12-2026, y la tercera se añadió el 1-1-2027. Valen para todo el que toque el juego y para todas las versiones, y ningún cambio se da por terminado sin cumplirlas.

## 1. Lo que cambie al conducir, también para los rivales

Todo lo que se modifique en la conducción o en las carreras lo tienen que hacer también los pilotos que lleva el ordenador. Si el jugador gana o pierde agarre, frenada, gomas, averías, castigos, paradas o piezas, ellos también, con las mismas cuentas.

- La física del coche del jugador y la de los rivales tiene que salir de las mismas cifras. Si algo solo se puede calcular entero para el jugador, el rival lleva su equivalente medido: mismo tiempo ganado o perdido por vuelta.
- El rival no solo lo sufre: también lo decide. Si se puede comprar, montar, reparar o cambiar algo, sus pilotos lo hacen cuando conviene, según su dinero, su categoría y su forma de ser.
- Las ayudas de conducción que elige el jugador no cambian a los rivales.

## 2. Todo lo nuevo se prueba, y no desequilibra nada

Lo que se incluya tiene que funcionar perfectamente y no descompensar la conducción ni el resto del juego.

- Cada cosa nueva lleva su prueba en `tools/`, y la prueba entra en `npm test`.
- Se mira en el juego de verdad, no solo en los números.
- Antes y después se comparan con la versión anterior, en varios circuitos y dificultades: tiempo por vuelta, puestos, golpes, abandonos y, si toca dinero, lo que se gana por temporada. Una diferencia que no se buscaba se corrige antes de publicar.
- Nunca se quita, se salta ni se ablanda una prueba para que pase.
- Lo que no se haya podido medir se dice claramente.

## 3. Lo que cambia se actualiza también en el tutorial

Si algo se añade o funciona de otra manera, el tutorial se corrige en el mismo cambio. Lo que dice tiene que ser exacto: cómo se hace, con qué botón, cuánto cuesta y qué pasa después.

- Los textos están en `src/tutorial.js`. Cada uno sale la primera vez que hace falta, y todos se pueden releer en «Cómo se juega», en Opciones y en la pausa.
- Lo nuevo entra en el tema que le toca o lleva uno propio, y cada tema va en un apartado de `GROUPS`.
- `tools/tutorial.mjs`, dentro de `npm test`, compara las cifras del tutorial con las del juego, mira que exista todo lo que nombra y falla si una frase de `NOVEDADES.md` no dice dónde se explica. Esa lista es `CONTADO`.
- También se corrigen los demás textos que lo explicaban: los consejos de la pantalla de carga, las notas de cada panel y el `README`.

## Antes de dar algo por terminado

1. ¿Lo hacen también los rivales? ¿Qué prueba lo demuestra?
2. ¿Qué ha cambiado en tiempos, puestos, golpes y dinero frente a la versión anterior?
3. ¿Se abre una partida vieja?
4. ¿Se maneja entero con el mando?
5. ¿En qué tema del tutorial se cuenta, y es exacto?
6. ¿Qué ha quedado sin medir o flojo?
