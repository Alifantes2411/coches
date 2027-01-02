# Sensaciones al volante

Todo lo que hace que se sienta el coche sin tocar la física: cámara, sonido, efectos, vibración del mando y vida de la carrocería. Cada pieza va por su lado y solo lee.

```
física (240 Hz) ──► VehicleFeedbackHub ──► DynamicChaseCamera        cámara
                    señales + avisos  ├──► ProceduralVehicleAudio    sonido
                                      ├──► WheelSurfaceVFX           humo, polvo, marcas, chispas
                                      ├──► ScreenFeedback            bordes y lente
                                      ├──► HapticFeedbackController  mando
                                      └──► BodyLife                  carrocería, luces, discos, escape
                    tuning.v (ajustes) ──► todos
```

| Archivo | Qué hace |
|---|---|
| `VehicleFeedbackHub.js` | El único que mira dentro de la física. Publica señales limpias (fuerzas G, régimen, deslizamiento y bloqueo de cada rueda, superficie, compresión, temperatura del disco…) y avisos sueltos |
| `DynamicChaseCamera.js` | Muelles con amortiguación: se queda atrás al acelerar, apenas se acerca al frenar, se inclina un poco con el apoyo y acompaña el giro. Campo de visión por velocidad y vibraciones por capas |
| `ProceduralVehicleAudio.js` | Seis capas de régimen con carga y seis en retención, escape, turbo, descarga, caja, neumáticos por eje, gravilla, golpes y viento. Todo sintetizado, sin grabaciones |
| `WheelSurfaceVFX.js` | Humo, polvo, piedras y marcas de cada rueda según lo que pisa y cuánto desliza; chispas cuando la suspensión hace tope |
| `ScreenFeedback.js` | Desenfoque en los bordes con la velocidad y aberración cromática en golpes |
| `HapticFeedbackController.js` | Motor izquierdo: motor, pianos, baches y tierra. Motor derecho: límite de agarre, patinazo, bloqueo y ABS. Con un DualSense decide además la dureza y el temblor de los gatillos |
| `DualSense.js` | Habla con el mando de PS5 por WebHID (USB y Bluetooth): resistencia por zonas, temblor y los dos motores. Si no puede, sigue la vibración normal |
| `BodyLife.js` | Cabeceo y balanceo de la carrocería (solo imagen), luces de freno y marcha atrás, discos al rojo, escape que tiembla y fogonazos |
| `traits.js` | Qué lleva montado el coche: turbo, escape y cambio salen de las piezas |
| `tuning.js` | Parámetros, rangos y perfiles |
| `motion.js` | Muelle exacto y ruido suave |

De serie, el Delta lleva turbo (silbido, descarga y petardeos) y el Mini, compresor (un gemido atado al régimen). Los otros ocho son atmosféricos: todo eso aparece al montar turbo o escape deportivo.

## Uso

```js
const tuning = new Tuning(guardado), hub = new VehicleFeedbackHub(vehiculo, traitsOf(modelo, piezas));
camara.attach(hub); sonido.attach(hub); mando.attach(hub);

hub.tick(1 / 240);   // tras cada paso de física: golpes, pianos y cortes que duran milésimas
hub.update(dt);      // una vez por imagen, antes que los demás
```

Para añadir una reacción nueva no hay que tocar nada más: `hub.on('kerb', (fuerza, rueda) => …)`. Avisos: `shift`, `limiter`, `lift`, `boost`, `blowoff`, `backfire`, `kerb`, `surface`, `bump`, `bottom`, `land` y `hit`.

## Parámetros

Se cambian en Opciones o en Pausa, en «Sensaciones», y se notan al momento. Se guardan en el navegador. También desde la consola con `#test` en la dirección: `__game.tuning().set('camInertia', 1.4)`.

100 % es la intensidad de referencia. Los tres perfiles son los valores recomendados. En la amortiguación, 100 % vuelve sin rebote y por debajo rebota.

**Cámara**

| Parámetro | En pantalla | Rango | Realista | Simcade | Arcade |
|---|---|--:|--:|--:|--:|
| `camHeight` | Altura de la cámara | 60–180 % | 100 % | 100 % | 100 % |
| `camInertia` | Inercia al acelerar | 0–250 % | 60 % | 100 % | 160 % |
| `camBrake` | Acercamiento al frenar | 0–400 % | 0 % | 100 % (10 cm) | 150 % |
| `camRoll` | Inclinación y balanceo en curva | 0–250 % | 50 % | 100 % | 160 % |
| `camLag` | Retraso al girar | 30–200 % | 80 % | 100 % | 130 % |
| `camDamping` | Amortiguación del muelle | 30–120 % | 95 % | 75 % | 55 % |
| `fovGain` | Campo de visión con la velocidad | 0–200 % | 60 % | 100 % | 150 % |
| `fovStart` | Velocidad a la que empieza a abrirse | 0–160 km/h | 90 km/h | 60 km/h | 40 km/h |
| `fovKick` | Golpe de visión al cambiar o soplar el turbo | 0–200 % | 40 % | 100 % | 180 % |
| `shakeEngine` | Vibración del motor | 0–200 % | 50 % | 100 % | 140 % |
| `shakeRoad` | Sacudidas de pianos, baches y tierra | 0–200 % | 70 % | 100 % | 150 % |
| `shakeLimit` | Temblor al límite de agarre | 0–200 % | 70 % | 100 % | 130 % |
| `shakeShop` | Temblor en los trabajos del taller | 0–200 % | 50 % | 100 % | 150 % |

**Sonido**

- En estéreo y con eco: el motor, el escape y los golpes vuelven de muros, árboles y gradas; el piano, la tierra y las piedras se oyen por el lado que pisa.
- La mezcla cambia con la vista: dentro mandan la caja y las piedras en los bajos; fuera, el escape.
- Un motor tocado ratea y la chapa suelta tabletea, más con baches y velocidad.

| Parámetro | En pantalla | Rango | Realista | Simcade | Arcade |
|---|---|--:|--:|--:|--:|
| `volEngine` | Motor | 0–150 % | 100 % | 100 % | 110 % |
| `volPops` | Petardeo del escape | 0–200 % | 60 % | 100 % | 160 % |
| `volTurbo` | Turbo y silbido de la caja | 0–200 % | 70 % | 100 % | 150 % |
| `volTyres` | Neumáticos | 0–200 % | 90 % | 100 % | 120 % |
| `volImpact` | Gravilla y golpes de suspensión | 0–200 % | 90 % | 100 % | 120 % |
| `volWind` | Viento y rodadura | 0–200 % | 100 % | 100 % | 130 % |
| `volShop` | Herramientas del taller | 0–150 % | 80 % | 100 % | 120 % |

**Efectos visuales**

| Parámetro | En pantalla | Rango | Realista | Simcade | Arcade |
|---|---|--:|--:|--:|--:|
| `smoke` | Humo de los neumáticos | 0–250 % | 70 % | 100 % | 170 % |
| `dust` | Polvo y tierra | 0–250 % | 80 % | 100 % | 150 % |
| `sparks` | Chispas de los bajos | 0–250 % | 60 % | 100 % | 180 % |
| `skid` | Marcas de goma | 0–200 % | 80 % | 100 % | 130 % |
| `brakeGlow` | Discos al rojo | 0–250 % | 80 % | 100 % | 150 % |
| `flames` | Fogonazos del escape | 0–200 % | 60 % | 100 % | 170 % |
| `edgeBlur` | Desenfoque en los bordes | 0–200 % | 50 % | 100 % | 160 % |
| `lensDrops` | Gotas de lluvia en la cámara | 0–200 % | 70 % | 100 % | 120 % |
| `aberration` | Aberración cromática | 0–200 % | 40 % | 100 % | 160 % |

**Mando y carrocería**

| Parámetro | En pantalla | Rango | Realista | Simcade | Arcade |
|---|---|--:|--:|--:|--:|
| `hapticLow` | Motor grave del mando | 0–150 % | 80 % | 100 % | 120 % |
| `hapticHigh` | Motor agudo del mando | 0–150 % | 80 % | 100 % | 120 % |
| `triggerBrake` | Dureza del gatillo de freno (PS5) | 0–150 % | 110 % | 100 % | 80 % |
| `triggerGas` | Dureza del gatillo de gas (PS5) | 0–150 % | 100 % | 100 % | 70 % |
| `triggerVib` | Vibración de los gatillos (PS5) | 0–150 % | 80 % | 100 % | 120 % |
| `bodyPitch` | Cabeceo de la carrocería | 0–300 % | 50 % | 100 % | 180 % |
| `bodyRoll` | Balanceo de la carrocería | 0–300 % | 50 % | 100 % | 180 % |
| `exhaustShake` | Vibración del escape | 0–200 % | 80 % | 100 % | 150 % |

## Rendimiento

- **Reservas fijas.** Nubes, chispas, piedras y marcas salen de listas de tamaño fijo que se reutilizan. Cuando se llenan, la más vieja deja sitio.
- **Nada nuevo en cada imagen.** Vectores, matrices y listas se crean una vez. Los avisos viajan como números, no como objetos. Hay que suscribirse al preparar la carrera, no en marcha.
- **Sonido.** Todos los nodos se crean al arrancar; conducir solo mueve sus parámetros. Los golpes y petardeos usan 10 voces secas y 4 graves en rotación.
- **Marcas y partículas.** Se sube a la tarjeta gráfica solo el tramo que ha cambiado.
- **Humo aparte.** Las nubes se pintan en una pasada propia, después del desenfoque, y se desvanecen al tocar la chapa o el suelo en vez de cortarlos.
- **Rivales lejanos.** A más de 85 m no levantan humo ni polvo, y solo suenan los tres más cercanos.
- **Independiente de las imágenes por segundo.** Los muelles se resuelven con su fórmula exacta, así que la cámara se mueve igual a 30 que a 144.

`npm test` comprueba las respuestas con la física del juego, que ese código no cree objetos, que no quede memoria retenida y lo que tarda. V8 empaqueta algunos decimales al pasarlos entre funciones: unos 2,5 KB por imagen, que se recogen solos.
