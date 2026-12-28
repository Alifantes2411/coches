# The Last Tenth: logo e icono

Un cronómetro en diez partes con la última décima encendida. Todo es propio; las letras son Barlow Condensed (OFL), ya convertidas en trazos. Se rehace con `python3 tools/recursos/marca.py`.

| Archivo | Para qué |
|---|---|
| `logo.svg` | Portada y README, en una línea |
| `logo-apilado.svg` | Sitios más cuadrados, como la pantalla de carga del arranque |
| `simbolo.svg` | El anillo solo |
| `icono.png`, `icono.ico` | Ventana, programa, instalador y accesos directos. El `.ico` lleva 16, 24, 32, 48, 64, 128 y 256 |
| `icono.svg`, `icono-pequeno.svg` | De dónde salen los dos anteriores; hasta 32 px se usa el simplificado |

Colores: `#f6f6f2` y `#ffc73a`, los mismos `--ink` y `--sel` de los menús. El logo es para fondo oscuro.

## Cómo ponerlo en el juego

**Cambia lo que se ve**

- `escritorio/icono.png` y `escritorio/icono.ico`: copiar encima los de esta carpeta. El icono anterior era la foto de un coche de una marca real: que no quede en ningún sitio.
- `src/index.html`: `<title>`, `#l-tit` y el `h1` de `#menu`. `src/ui-inicio.js`: título de la portada, con `logo.svg` en lugar del texto (conservar el nombre como texto accesible).
- `escritorio/principal.cjs`: `title` de la ventana.
- `tools/escritorio.mjs`: `ProductName` y `FileDescription` del ejecutable (es lo que enseña la barra de tareas).
- `escritorio/instalador.nsi`: `Name`, `BrandingText`, `ProductName`, `FileDescription`, `DisplayName`, el aviso de que está abierto y los accesos directos, que pasan a `The Last Tenth.lnk`. Al instalar encima hay que borrar los `Coches.lnk` antiguos, o quedan dos; al desinstalar, los dos nombres.
- `README.md`: título.
- Pruebas que miran el nombre: `tools/e2e.mjs` (`title() === 'Coches'`, dos sitios) y `tools/probar-instalador.mjs` (accesos directos). Conviene comprobar también que el acceso antiguo desaparece al actualizar.

**No cambies esto: rompería partidas o actualizaciones**

- `productName: "Coches"` y `name` de `escritorio/package.json`: de ahí sale la carpeta `%APPDATA%\Coches`, donde están las partidas y los ajustes.
- La clave `juego-carreras` de los ajustes y las de las partidas.
- `Coches.exe`, la carpeta `Programs\Coches` y las claves `Software\Coches` y `Uninstall\Coches`: así se instala encima y no al lado.
- `Coches-Instalador.exe` y el repositorio de `escritorio/actualizar.cjs`: las versiones ya instaladas, hasta la 1.16.4, buscan justo ese nombre. Desde la 1.17.0 vale también `The-Last-Tenth-<versión>-Instalador.exe`.
- La palabra «coches» cuando habla de coches («103 coches, 87 circuitos»): no vale un buscar y reemplazar.
