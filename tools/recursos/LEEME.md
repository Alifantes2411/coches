# Recursos gráficos

`src/assets/*.webp` sale de material CC0 (dominio público) tratado con estos guiones. Solo hacen falta para rehacer las imágenes; el juego no los usa.

| Imagen | Origen |
|---|---|
| Cielos | Poly Haven: `kloofendal_48d_partly_cloudy_puresky`, `table_mountain_1_puresky`, `qwantani_late_afternoon_puresky` (8K), `mud_road_puresky`, `overcast_soil_puresky` (4K, lluvia y tormenta) |
| Árboles y arbustos | Poly Haven: `jacaranda_tree`, `tree_small_02`, `island_tree_01`, `island_tree_02`, `fir_tree_01`, `fir_sapling_medium`, `searsia_lucida` |
| Hierba alta | Poly Haven: `grass_medium_01`, `grass_medium_02` |
| Suelos | ambientCG: `Asphalt015`, `Asphalt031`, `Asphalt026C` (manchas), `Grass004`, `Ground037`, `Gravel041`, `Rock030`, `Concrete034` (2K) |
| Tierra | Poly Haven: `rocky_trail_02` (1K, en `assets/ph/`) |
| Público | Propio: 64 figuras dibujadas por `publico.js` |
| Mapa del modo carrera | Natural Earth (dominio público): países a 1:50 m y provincias a 1:10 m, con `mapa.mjs` |
| Trazado de Alcañiz | © colaboradores de OpenStreetMap (ODbL) y alturas EU-DEM de Copernicus, con `trazado.py` |

Se ejecutan desde la raíz, con los originales en `assets/` y el resultado en `out/`:

1. `hornear.mjs` fotografía los modelos 3D (color, normales y transparencia) y los deja en `assets/bake/`.
2. `atlas.py`, `hierba.py` y `publico.py` montan las láminas con transparencia.
3. `suelos.py` prepara los suelos y `sky.py` los cielos.
