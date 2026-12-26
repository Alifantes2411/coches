# Recursos gráficos

`src/assets/*.webp` sale de material CC0 (dominio público) tratado con estos guiones. Solo hacen falta para rehacer las imágenes; el juego no los usa.

| Imagen | Origen |
|---|---|
| Cielos | Poly Haven: `kloofendal_48d_partly_cloudy_puresky`, `table_mountain_1_puresky`, `qwantani_late_afternoon_puresky` (8K), `mud_road_puresky`, `overcast_soil_puresky` (4K, lluvia y tormenta) |
| Árboles y arbustos | Poly Haven: `jacaranda_tree`, `tree_small_02`, `island_tree_01`, `island_tree_02`, `fir_tree_01`, `fir_sapling_medium`, `searsia_lucida` |
| Hierba alta | Poly Haven: `grass_medium_01`, `grass_medium_02` |
| Suelos | ambientCG: `Asphalt015`, `Asphalt031`, `Asphalt026C` (manchas), `Grass004`, `Ground037`, `Gravel041`, `Rock030`, `Concrete034` (2K) |
| Ciudades: muros, tejados, pavimentos y edificios lejanos | ambientCG (2K): `PaintedPlaster017`, `Plaster007`, `Concrete048`, `Bricks101`, `Bricks059`, `Bricks105`, `Bricks060`, `Tiles141`, `Tiles143`, `Concrete031`, `Bricks066`, `Marble016`, `RoofingTiles012A`, `RoofingTiles013A`, `PavingStones136`, `PavingStones057`, `PavingStones130`, `PavingStones105`, `Concrete034`, `Bricks113A`, `Facade018A`, `Facade020A`, `Facade006`, `Facade021A`, `Facade001` (en `assets/ciudad/`, con `ciudad.py`) |
| Ciudades: mobiliario | Poly Haven: `street_lamp_01`, `street_lamp_02`, `fire_hydrant`, `metal_trash_can`, `utility_box_01`, `utility_box_02`, `planter_box_01`, `planter_box_02`, `exterior_aircon_unit`, `rollershutter_door`, `concrete_road_barrier`, `concrete_road_barrier_02`, `covered_car`, `water_manhole_cover`, `outdoor_table_chair_set_01`, `modular_fire_escape`, `modular_street_seating`, `security_camera_01` (con `ciudad.mjs`) |
| Países: cielos | Poly Haven: `kloofendal_43d_clear_puresky`, `rustig_koppie_puresky` (4K), `sunflowers_puresky`, `kloofendal_38d_partly_cloudy_puresky`, `wasteland_clouds_puresky` (8K), con `sky.py` |
| Países: suelos, rocas y obra | Poly Haven, la lista está al principio de `zonas.py` |
| Países: rocas, acantilados, fuerte, muelle, barco, boya, troncos y barriles | Poly Haven: `boulder_01`, `namaqualand_boulder_02`, `namaqualand_boulder_04`, `namaqualand_cliff_01`, `rock_face_01`, `coastal_cliff_01`, `rock_moss_set_01`, `quiver_tree_01`, `dead_tree_trunk_02`, `tree_stump_01`, `wine_barrel_01`, `wooden_crate_02`, `dutch_ship_large_01`, `ocean_buoy`, `lateral_sea_marker`, `modular_wooden_pier`, `modular_fort_01`. Se bajan con `bajar.py` y se preparan con `ciudad.mjs <carpeta> zonas` y `zonas.py <carpeta> src/assets/zonas modelos` |
| Países: palmera, ciprés, acacia, cactus, pino, abedul, cerezo y platanera | Propias: esculpidas por `plantas.js` y montadas con `atlas.py … zonas` |
| Países: casas, monumentos y rótulos | Propios, levantados por el juego (`src/zonas.js`) a partir de los datos de `src/paisaje.js` |
| Tierra | Poly Haven: `rocky_trail_02` (1K, en `assets/ph/`) |
| Suelos finos (2K, calidades Alta y Ultra) | ambientCG: `Grass004`, `Ground037`, `Rock030`, `Gravel041`; Poly Haven: `asphalt_pit_lane`, `rocky_trail_02`, con `finos.py` |
| Material de boxes, asistencia y acampadas | Poly Haven: `portable_generator`, `tool_cart`, `metal_tool_chest`, `hand_truck`, `metal_jerrycan`, `old_tyre`, `plastic_crate_02`, `portable_welding_cart`, `industrial_storage_cart`, `old_military_compressor`, `barrel_03`, `metal_toolbox`, `wooden_picnic_table`. Se bajan con `bajar.py` y se preparan con `ciudad.mjs <carpeta> pista` y `zonas.py <carpeta> <salida> pista` |
| Camiones, garajes, pantallas, noria, globos, torres, tiendas y demás | Propios, levantados por el juego en `src/circo.js`; equipos y marcas inventados |
| Público | Propio: 64 figuras dibujadas por `publico.js` |
| Mapa del modo carrera | Natural Earth (dominio público): países a 1:50 m y provincias a 1:10 m, con `mapa.mjs` |
| Calles, edificios, árboles y vías del tranvía de Zaragoza | © colaboradores de OpenStreetMap (ODbL), con `zaragoza.py`; monumentos y suelos, propios, en `src/zaragoza.js` y `src/ground.js` |
| Datos sobre Aragón | Textos propios, en `src/sabias.js` |
| Trazado de Alcañiz | © colaboradores de OpenStreetMap (ODbL) y alturas EU-DEM de Copernicus, con `trazado.py` |

Se ejecutan desde la raíz, con los originales en `assets/` y el resultado en `out/`:

1. `hornear.mjs` fotografía los modelos 3D (color, normales y transparencia) y los deja en `assets/bake/`.
2. `atlas.py`, `hierba.py` y `publico.py` montan las láminas con transparencia.
3. `suelos.py` prepara los suelos y `sky.py` los cielos.
