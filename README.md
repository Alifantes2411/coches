# Coches

Juego de carreras 3D para PC con mando de PS5 o teclado: 8 coches de calle, 3 circuitos y un trofeo.

![Frenada en el Circuito de la Costa](capturas/frenada-costa.jpg)

## Jugar

1. Descarga [`dist/coches.html`](dist/coches.html) (botón «Download raw file»).
2. Ábrelo con Chrome o Edge. No hay que instalar nada ni hace falta internet.
3. Conecta el mando por USB o Bluetooth y pulsa cualquier botón.

| Acción | Mando PS5 | Teclado |
|---|---|---|
| Acelerar | R2 | ↑ / W |
| Frenar y marcha atrás | L2 | ↓ / S |
| Girar | Stick izquierdo | ← → / A D |
| Freno de mano | Cuadrado | Espacio |
| Cámara | Triángulo | C |
| Pausa | Options | Esc |

## Qué hay

- **Trofeo:** tres carreras de 3 vueltas (Autódromo, Puerto de la Sierra y Circuito de la Costa). Puntos: 10, 8, 6, 5, 4, 3, 2, 1. Sales el último.
- **Carrera suelta:** en el circuito que elijas.
- **Garaje:** ficha y color de cada coche.
- **Línea de ayuda** (en Opciones y en Pausa): «No», «Solo frenadas» o «Completa». Verde, acelera; ámbar, levanta; rojo, frena. Depende de la velocidad a la que llegas.

| Coche | Motor | CV | 0-100 | Máxima |
|---|---|--:|--:|--:|
| Citroën C3 (2007) | 1.6i 16v | 109 | 10,0 s | 192 km/h |
| Peugeot 206 (2007) | XS 1.6 16v | 109 | 9,5 s | 196 km/h |
| Ford Fiesta (2000) | Sport 1.6 16v | 103 | 10,2 s | 182 km/h |
| Seat Ibiza (2002) | 1.4 16v 100 | 101 | 11,2 s | 191 km/h |
| Renault Clio (2001) | 1.6 16v | 107 | 9,6 s | 193 km/h |
| Opel Corsa (2001) | GSi 1.8 16v | 125 | 9,0 s | 202 km/h |
| Volkswagen Polo (2002) | GT 1.4 16v | 101 | 10,9 s | 188 km/h |
| Fiat Punto (2000) | HGT 1.8 16v | 131 | 8,6 s | 205 km/h |

Los datos salen de fichas publicadas; cada JSON de `engine/data/cars` enlaza la suya. La zona roja y el corte de inyección son estimados.

## Código

- `engine/`: motor de física en TypeScript, separado del render. Diseño, contratos y notas en [`engine/README.md`](engine/README.md).
- `src/`: juego (Three.js, sonido, mando, menús, rivales).
- `tools/`: pruebas en navegador, simulaciones y capturas.

```bash
npm install
npm run build     # genera dist/coches.html
npm test          # tipos y pruebas del motor
npm run fisica    # simulación en consola con telemetría
```
