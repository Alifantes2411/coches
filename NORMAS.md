# Normas del juego

Las pidió Miguel el 30-12-2026. Valen para todo el que toque el juego y para todas las versiones, y ningún cambio se da por terminado sin cumplirlas.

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

## Antes de dar algo por terminado

1. ¿Lo hacen también los rivales? ¿Qué prueba lo demuestra?
2. ¿Qué ha cambiado en tiempos, puestos, golpes y dinero frente a la versión anterior?
3. ¿Se abre una partida vieja?
4. ¿Se maneja entero con el mando?
5. ¿Qué ha quedado sin medir o flojo?
