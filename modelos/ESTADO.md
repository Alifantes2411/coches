# Coches 3D: dónde estamos

- Rama `agente/modelos`. Generador en `tools/blender/`, cargador en `src/cars/coche3d.js` y `formato3d.js`, destrucción en `destruccion.js`.
- `reparto.md` / `reparto.json`: qué es cada coche y qué rasgos conserva. `registro.json`: qué ha salido de cada uno (triángulos, bytes, avisos, fallos).
- Los `.glb.gz` de `modelos/coches/` no se guardan en git hasta el final: se escriben todos a la vez porque comparten `comun.glb.gz`.

## Cómo se sigue

1. `python tools/blender/lote.py id… --tmp CARPETA` construye y comprueba (deja `<id>.pkl`; un fallo se apunta y no para el resto).
2. `python tools/blender/comun.py CARPETA id…` escribe los `.glb.gz`.
3. `node tools/blender/compara.mjs SALIDA "id…" f34,r34,abf34,abr34 760 actual,nuevo` fotografía el actual y el nuevo juntos.

## Hecho

- Piloto (praline, kaminari, correcaminos) aprobado y con los cinco retoques.
- Generador de los otros 125 con la cara, la zaga, los colores y los remates sacados del coche que ya había.

## Toca

- Lotes de los 125: construir, mirar la hoja, corregir y cerrar.
- Medir la parrilla de 12 actual y nueva en las mismas condiciones.
- Exportar los 128 juntos y guardar los `.glb.gz` una sola vez.
- Integrar en el juego (consultar antes de tocar fuera de `src/cars/`, `tools/blender/` y `modelos/`).
