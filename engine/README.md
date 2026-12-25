# Motor de física

Simulación de coches en TypeScript, sin dependencias y sin nada gráfico. El juego (`src/`) solo la usa a través de `engine/index.ts`.

```bash
npm run fisica            # RWD de ejemplo (300 CV, 52/48): aceleración, frenada y curva en consola
npm run fisica -- corsa   # lo mismo con cualquier coche de data/cars
npm test                  # tipos + 60 pruebas
```

## Convenios

- Todo en SI: m, kg, s, N, N·m, rad, rad/s. Temperatura en °C. Los JSON de coches usan rpm, grados o km/h a 1000 rpm donde es lo habitual en una ficha y `data/assembly.ts` los convierte (los firmes, `data/loader.ts`).
- Ejes del coche: X delante, Y arriba, Z derecha. Esquinas: 0 delantera izquierda, 1 delantera derecha, 2 trasera izquierda, 3 trasera derecha.
- Compresión de suspensión positiva = la rueda sube. Giro y guiñada positivos = derecha.

## Árbol

```
engine/
├── index.ts                    única puerta de entrada para el juego
├── physics/                    núcleo matemático: no sabe de pistas, archivos ni pantallas
│   ├── types.ts                contratos
│   ├── vehicle.ts              encadena los módulos en el orden del tick
│   ├── math/                   scalar · vec3 · quat · curve
│   ├── chassis/rigidBody.ts
│   ├── tyres/                  magicFormula · tyre
│   ├── suspension/axle.ts
│   ├── drivetrain/             engine · gearbox · driveline
│   ├── brakes/brakes.ts
│   ├── steering/ackermann.ts
│   ├── aero/aero.ts
│   ├── assists/                autoShift · steeringAssist · tractionBrake
│   └── damage/                 damage
├── data/                       esquemas y JSON
│   ├── schema.ts · validate.ts · loader.ts · catalog.ts
│   ├── components.ts · assembly.ts · rating.ts
│   ├── components/             components.json (piezas) · assembly.json (fórmulas y reglas)
│   ├── cars/                   chasis base: 10 coches del juego + rwd300 (ejemplo)
│   ├── tyres/ · surfaces/ · tracks/ · config/
├── simulation/                 tiempo, mundo, suelo y choques
│   ├── fixedLoop.ts · world.ts · transform.ts · bench.ts
│   ├── track/                  centreline · corridor · racingLine
│   ├── ground/                 flatGround · trackGround
│   └── collision/              types · wallStage · vehicleStage
├── telemetry/                  channels · recorder · metrics · export
├── adapters/                   contratos de render, audio y mando (vacíos)
└── tests/                      unit · scenarios · demo (consola)
```

## Quién puede importar a quién

| Carpeta | physics | data | simulation | telemetry | adapters |
|---|:-:|:-:|:-:|:-:|:-:|
| **physics** | sí | no | no | no | no |
| **data** | sí | sí | no | no | no |
| **simulation** | sí | sí | sí | no | no |
| **telemetry** | sí | no | no | sí | no |
| **adapters** | sí | no | sí | no | sí |

`tests/` puede importar todo. Nadie puede importar Three.js, DOM, WebGL ni `src/`. Lo comprueba `tests/unit/dependencies.test.ts`: si alguien rompe la matriz, `npm test` falla.

## Responsabilidades y contratos

Además de la matriz, la columna «No importa» marca las fronteras dentro de cada carpeta.

### physics

| Archivo | Responsabilidad | No importa | Entrada → salida |
|---|---|---|---|
| `types.ts` | Contratos del núcleo | Nada con lógica | `DriverInput`, `GroundQuery`, `VehicleParams`, `TyreParams`… |
| `vehicle.ts` | Un coche completo; ordena el tick | Pista, colisiones | `tick(dt s, DriverInput, GroundQuery, subpasos)` → estado del coche |
| `chassis/rigidBody.ts` | Sólido de 6 grados de libertad | Neumáticos, suspensión | fuerza N y par N·m → velocidad m/s, giro rad/s, posición m |
| `tyres/magicFormula.ts` | Curva de Pacejka normalizada | Todo lo demás | deslizamiento normalizado → 0..1 |
| `tyres/tyre.ts` | Fuerzas, temperatura y desgaste de una rueda | Chasis | velocidades m/s, giro rad/s, carga N, firme → `fx`, `fy` N, `mz` N·m, °C, desgaste 0..1 |
| `suspension/axle.ts` | Muelle, amortiguador, tope, barra y geometría de un eje | Neumáticos | recorrido m, velocidad m/s → fuerza N |
| `drivetrain/engine.ts` | Par según régimen, llenado con retardo (admisión o turbo), apoyo eléctrico, retención, ralentí, corte y consumo | Caja | gas 0..1, rad/s → N·m |
| `drivetrain/gearbox.ts` | Marchas y tiempo de cambio | Motor | marcha pedida → relación, acoplamiento 0..1 |
| `drivetrain/driveline.ts` | Embrague, diferenciales y giro de las ruedas | Chasis | par N·m, frenos N·m → giro rad/s |
| `brakes/brakes.ts` | Reparto de frenada, freno de mano, temperatura y pérdida de fuerza en caliente | Neumáticos | pedal 0..1 → N·m por rueda, °C por eje |
| `steering/ackermann.ts` | Ángulo de cada rueda delantera | Ayudas | rad → rad izquierda y derecha |
| `aero/aero.ts` | Resistencia y carga aerodinámica | Chasis | m/s → N |
| `assists/*` | Cambio automático, ABS, tracción, estabilidad y dirección con mando | Pista | Se apagan una a una con `AssistParams`; `vehicleAssists(id)` da las que ese coche llevaba de serie |
| `damage/damage.ts` | Aplastamiento por zona y su efecto en potencia, aire, alineación, amortiguación y agarre | Colisiones, render | ΔV en m/s → aplastamiento en m por zona y parte (motor, suspensión, chapa, cristales) |

### data

| Archivo | Responsabilidad | No importa | Entrada → salida |
|---|---|---|---|
| `schema.ts` | Forma de los JSON | Lógica | tipos |
| `validate.ts` | Rechaza datos imposibles con el nombre del campo | Simulación | JSON → JSON válido o error |
| `components.ts` | Catálogo de piezas, huecos y compatibilidad | Simulación | coche + montaje → piezas, opciones, incompatibilidades |
| `assembly.ts` | Combina chasis y piezas y convierte a SI | Simulación | `CarData` + `Build` → `VehicleParams` |
| `rating.ts` | Puntos de Rendimiento e igualado de rivales | Simulación | `VehicleParams` → PR; PR objetivo → `Build` |
| `loader.ts` | Convierte la tabla de firmes | Simulación | JSON → `SurfaceMaterial` |
| `catalog.ts` | Carga coches, firmes y pistas | Simulación | → `CARS`, `SURFACES`, pistas, `SIMULATION` |

### simulation

| Archivo | Responsabilidad | No importa | Entrada → salida |
|---|---|---|---|
| `fixedLoop.ts` | Acumulador de paso fijo | Coches | s de fotograma → n.º de ticks y `alpha` 0..1 |
| `world.ts` | Coches + suelo + choques, determinista | Render | `tick(dt s)` |
| `bench.ts` | Mide 0-100 y velocidad punta de un montaje | Render | `VehicleParams` → s, km/h |
| `transform.ts` | Dos últimos estados visibles e interpolación | Render | `alpha` → `VisualState` (m, cuaternión, rad) |
| `track/corridor.ts` | Circuito como pasillo: posición, firme y límites | Coches | x, z m → `Projection` |
| `track/racingLine.ts` | Trazada; la usan la IA y la línea de ayuda | Coches | pasillo → desplazamiento m |
| `ground/*` | Implementan `GroundQuery` | Coches | x, z m → altura m, normal, firme |
| `weather.ts` | Lluvia, suelo que se empapa, charcos y viento; adapta la tabla de firmes en el sitio | Coches | s → `wet` 0..1, `water` mm, `wind` m/s, `materials` |
| `collision/types.ts` | Contrato `CollisionStage` | Implementaciones | coches → impulsos N·s, `Contact` |
| `collision/wallStage.ts` · `vehicleStage.ts` | Muros y toques entre coches | Render | ídem |

### telemetry, adapters y tests

| Archivo | Responsabilidad | No importa | Entrada → salida |
|---|---|---|---|
| `telemetry/channels.ts` | Lista de canales: nombre, unidad y lectura | Simulación | `Vehicle` → número |
| `telemetry/recorder.ts` | Grabador circular sin reservar memoria | Archivos | tick → muestra |
| `telemetry/metrics.ts` · `export.ts` | 0-100, frenada, máximos; CSV | Archivos, DOM | grabación → s, m, texto |
| `adapters/render.ts` · `audio.ts` · `input.ts` | Contratos con el exterior | Three.js, Web Audio, Gamepad | `draw(coche, VisualState)`, `update(coche, AudioFrame)`, `read(dt, DriverInput)` |
| `tests/unit` · `tests/scenarios` · `tests/demo.ts` | Piezas sueltas, maniobras completas y consola | `src/` | — |

## Orden del tick

240 Hz (`data/config/simulation.json`) y 2 subpasos, es decir, integra a 480 Hz.

```
FixedLoop.advance(segundos del fotograma)
└─ por cada tick de 1/240 s · World.tick
   ├─ TransformBuffer.shift            el estado actual pasa a ser el anterior
   ├─ por cada coche · Vehicle.tick
   │  ├─ 1. Input                      dirección, ABS, tracción y cambio
   │  └─ por cada subpaso
   │     ├─ 2. Superficie              altura, normal, firme → carga vertical
   │     ├─ 3. Suspensión              muelle, amortiguador, tope y barra
   │     ├─ 4. Neumáticos              fuerzas de la huella, calor y desgaste
   │     ├─ 3b. Transferencia          la parte que va por los brazos
   │     ├─ 5. Tren motriz y aero      motor, embrague, diferencial, frenos, aire
   │     └─ 6. Integración             chasis y masas no suspendidas
   ├─ CollisionStage.solve             muros y coches
   ├─ TransformBuffer.capture
   └─ 7. Telemetría                    World.onVehicleTick
```

La transferencia tiene dos partes. La elástica sale sola de los muelles (paso 3). La geométrica (centro de balanceo y antihundimiento) necesita las fuerzas de la huella del mismo subpaso, por eso va detrás de los neumáticos: ponerla delante la retrasaría un paso y restaría estabilidad.

### Contrato con el fotograma

```ts
loop.advance(segundosReales);                       // 0..n ticks
world.transforms[i].interpolate(loop.alpha, out);   // out: VisualState reutilizado
render.draw(i, out);
```

- El render solo lee `VisualState`: posición del centro de gravedad, orientación, ángulo de cada rueda, recorrido y giro.
- Va hasta un tick por detrás (4,2 ms) a cambio de no dar tirones a ningún FPS.
- Tras recolocar un coche hay que llamar a `snap()`; si no, se vería cruzar la pista.
- El render nunca escribe en la física.

## Estabilidad numérica

- **Subpasos.** La rueda sobre la goma es lo más rígido del coche; con 480 Hz queda dentro del margen. Una prueba compara 240×2 con 360×4 y acaban casi en el mismo sitio.
- **Integración.** Euler semiimplícito en chasis y suspensión. El giro de las ruedas es implícito: suma a la inercia la rigidez secante del neumático, que nunca es negativa.
- **Velocidad cero.** El deslizamiento no se divide por la velocidad: se integra la deformación de la goma con su solución exacta, y así un coche parado se queda quieto.
- **Topes.** Deslizamiento normalizado ≤ 8, velocidad de deformación ±8 m/s, carga nunca negativa, recorrido entre topes, temperatura de −30 a 260 °C.
- **Espiral de la muerte.** 24 ticks por fotograma como máximo; lo que sobra se descarta y se apunta en `dropped`.
- **Memoria.** Vectores y muestras se crean al construir el coche y se reutilizan. La telemetría es un `Float32Array` circular.
- **Determinismo.** Mismas entradas, mismo resultado; ni reloj ni azar dentro del motor.
- **Vuelcos.** A más de 35° de inclinación se frena el balanceo, así que un bache no tumba el coche. Un golpe fuerte o clavarse de lado en la grava sí: `Vehicle.tumbling` pasa el mando a `chassis/hull.ts`, ocho esquinas de chapa contra el suelo, hasta que el coche queda asentado. Cuánto gira y se levanta con los golpes cada conducción está en `CRASH`, en `vehicle.ts`. Lo comprueba `node tools/run.mjs choques`.
- **Aviso.** Si la posición deja de ser un número razonable, `Vehicle.tick` lanza un error con el coche.

## Piezas

Ningún coche lleva escritos su curva de par, su agarre ni su frenada. Un JSON de `cars/` es solo el chasis (masas, medidas, desarrollos, potencia, par y regímenes homologados) y la lista `stock` de piezas de fábrica. Lo demás sale de sumar piezas:

```ts
const p = vehicleParams('c3', { parts: { turbo: 'Turbo_Kit_LowBoost', tyres: 'Tire_Sport_Street' } });
ratingOf(p);                                  // PR
optionsFor(CARS.c3, build, 'differential');   // ids que se pueden montar
```

- **`components.json`** (`components_db`): 9 arquetipos de motor, mejoras de potencia, cambios, diferenciales, suspensiones, compuestos y frenos.
- **`assembly.json`** (`assembly_formulas`): `FinalCarPhysics`, `DynamicPR_Calculator`, constantes y reglas de compatibilidad. Las fórmulas son expresiones JavaScript que se evalúan en orden. `components.test.ts` las ejecuta y las compara con `assembly.ts` y `rating.ts`: si se cambia un lado y no el otro, `npm test` falla.
- **Curva de par.** La forma del arquetipo se estira para pasar por el par y la potencia máximos del coche a sus regímenes reales. Las mejoras mueven esos puntos; un kit de turbo cambia la forma entera.
- **Coche nuevo.** Copia un JSON de `cars/`, elige sus piezas de serie y añádelo a `catalog.ts`. Sin regímenes propios usa los del arquetipo.

### Puntos de Rendimiento

`PR = 300 · exp(Σ peso · ln(factor / referencia) − patinaje)`; el C3 de serie vale 300. Los pesos salen de ajustar la fórmula a los tiempos de 140 montajes en los tres circuitos (420 simulaciones, `tools/pr.mjs`), con chasis de propulsión, 4x4, diésel, híbridos y eléctricos incluidos. El error medio es del 0,45 % del tiempo de vuelta y el máximo del 1,5 %. A frenada y tracción se les pone un peso mínimo a mano, porque la IA las aprovecha menos que una persona.

## Dónde enganchar choques

`World` recibe una lista de `CollisionStage` y las llama tras integrar los coches:

```ts
interface CollisionStage { solve(vehicles, dt, report): void }
```

1. **Chasis.** Corrige `body.position` y llama a `vehicle.takeHit(J en N·s, brazo en m, escala angular)`: aplica el impulso y apunta el daño.
2. **Muros.** Ahora son los límites del `Corridor`. Para mallas, escribe otra etapa y pásala en su lugar.
3. **Jolt o Rapier.** Una etapa que copie los chasis como cuerpos cinemáticos, lea los contactos y devuelva impulsos. El resto del motor no cambia.
4. **Daños, sonido o vibración.** Escucha `World.onContact`: da los coches, el lado y la velocidad del golpe en m/s.

## Qué es dato y qué es estimación

De ficha: potencia, par y sus regímenes, cilindrada, tipo de freno trasero, peso, medidas, desarrollos, neumáticos, 0-100 y velocidad máxima.

Estimado, porque no se encontró publicado: forma de la curva de par entre los puntos oficiales, zona roja y corte, muelles y amortiguadores, inercias, altura del centro de gravedad y el Cx del Fiesta. Las pruebas exigen que cada coche quede cerca de su 0-100 y su velocidad punta reales.

Piezas: los porcentajes, regímenes de corte y agarres principales son los del encargo. Son estimados el peso de cada pieza, los desarrollos de los cambios de 6 marchas y doble embrague, el bloqueo de los diferenciales, las temperaturas y el calentamiento de los frenos, los tiempos de respuesta y el agarre longitudinal.

Daños: el aplastamiento sigue el modelo lineal de Campbell (ΔV = b0 + b1·C) y los golpes repetidos en una zona suman energía, no centímetros. Las rigideces y cuánto pierde el coche con cada daño son estimados.
