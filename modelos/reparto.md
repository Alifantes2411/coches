# Reparto de los 128 coches

Lo escribe `tools/blender/hace_reparto.py`. La forma sale del arquetipo, la clase, la década y la marca (`reparto.py`, `trazos.py`, `rostros.py`); la cara, la zaga, el color, la llanta y la matrícula, del coche que ya había en el juego (`identidad.py`).

Cada rasgo se cuenta al construir el coche y `comprueba.py` avisa si falta alguno. Los comunes a todos (faros, pilotos, intermitentes, emblemas, rótulo, matrículas, retrovisores, tiradores, limpias, depósito) no se repiten en la tabla.

## 1. Compacto urbano curvo (4)

| coche | marca | año | clase | rasgos propios que conserva |
|---|---|---|---|---|
| `praline` Praline | Clairval | 2003 | urbano | parrilla, boca, antinieblas |
| `mirabelle` Mirabelle | Clairval | 2004 | urbano | parrilla, parrilla_marco, boca, antinieblas, cromo de ventanillas |
| `libellule` Libellule | Clairval | 2010 | tres | parrilla, parrilla_marco, boca, antinieblas, luz diurna, techo de otro color, cromo de ventanillas |
| `brindille` Brindille | Clairval | 2021 | urbano | parrilla, parrilla_marco, boca, antinieblas, luz diurna, techo de otro color, cromo de ventanillas |

## 2. Berlina o familiar media europea (4)

| coche | marca | año | clase | rasgos propios que conserva |
|---|---|---|---|---|
| `kaede` Kaede | Takumori | 2006 | berlina | parrilla, boca, antinieblas |
| `sarriette` Sarriette | Clairval | 2009 | familiar | parrilla, parrilla_marco, boca, antinieblas, luz diurna, cromo de ventanillas |
| `holme` Holme | Nordhem | 2014 | berlina | parrilla, parrilla_marco, parrilla_partida, boca, tomas a los lados, luz diurna, led detrás, cromo de ventanillas |
| `javor` Javor | Moravik | 2015 | familiar | parrilla, parrilla_marco, boca, antinieblas, luz diurna, led detrás, cromo de ventanillas |

## 3. Utilitario ágil clásico (5)

| coche | marca | año | clase | rasgos propios que conserva |
|---|---|---|---|---|
| `akane` Akane | Kazeno | 1993 | kei | parrilla, parrilla_marco, boca, tomas a los lados, labio trasero, salidas de aleta |
| `kitsune` Kitsune | Kazeno | 1996 | tres | parrilla, parrilla_marco, boca, tomas a los lados, labio trasero, salidas de aleta |
| `farruca` Farruca | Zalmora | 1998 | urbano | parrilla, boca, boca_marco, tomas a los lados |
| `cabriole` Cabriole | Clairval | 1999 | tres | parrilla, boca, antinieblas, alerón |
| `dunlin` Dunlin | Wexcombe | 2016 | tres | parrilla, parrilla_marco, boca, antinieblas, aro del faro, labio trasero, techo de otro color, cromo de ventanillas |

## 4. Compacto moderno afilado (5)

| coche | marca | año | clase | rasgos propios que conserva |
|---|---|---|---|---|
| `falter` Falter | Kronwerk | 2013 | urbano | parrilla, parrilla_marco, parrilla_barra, boca, luz diurna, led detrás, cromo de ventanillas |
| `hinata` Hinata | Takumori | 2015 | urbano | parrilla, boca, antinieblas, luz diurna, led detrás |
| `zambra` Zambra | Zalmora | 2016 | compacto | parrilla, boca, boca_marco, tomas a los lados, luz diurna, led detrás, labio trasero |
| `nuri` Nuri | Sorabi | 2018 | urbano | boca, tomas a los lados, tira de luz, luz diurna, led detrás, marca en letras, techo de otro color |
| `byeol` Byeol | Sorabi | 2019 | compacto | boca, tomas a los lados, tira de luz, luz diurna, led detrás, marca en letras, techo de otro color |

## 5. SUV o crossover anguloso (21)

| coche | marca | año | clase | rasgos propios que conserva |
|---|---|---|---|---|
| `springhaas` Springhaas | Veldrand | 1976 | todoterreno | parrilla, aro del faro, marca en letras, parachoques cromado, rueda de repuesto, baca |
| `duiker` Duiker | Veldrand | 1988 | todoterreno | parrilla, boca, antinieblas, aro del faro, marca en letras, rueda de repuesto, baca |
| `yamaji` Yamaji | Takumori | 1997 | todoterreno | parrilla, boca, antinieblas, rueda de repuesto |
| `biznaga` Biznaga | Colterra | 1999 | todoterreno | parrilla, parrilla_marco, parrilla_barra, boca, antinieblas |
| `koppie` Koppie | Veldrand | 2003 | todoterreno | parrilla, boca, antinieblas, aro del faro, marca en letras, rueda de repuesto, baca |
| `ironwood` Ironwood | Redmesa | 2004 | gransuv | parrilla, parrilla_marco, boca, cromo de ventanillas |
| `sandveld` Sandveld | Veldrand | 2010 | gransuv | parrilla, boca, antinieblas, aro del faro, luz diurna, marca en letras, baca |
| `sahuaro` Sahuaro | Colterra | 2012 | gransuv | parrilla, parrilla_marco, parrilla_barra, boca, antinieblas, luz diurna |
| `brocken` Brocken | Kronwerk | 2016 | gransuv | parrilla, parrilla_marco, parrilla_barra, boca, luz diurna, led detrás, cromo de ventanillas |
| `meerkat` Meerkat | Veldrand | 2016 | suv | parrilla, boca, antinieblas, aro del faro, luz diurna, marca en letras, baca |
| `skare` Skare | Nordhem | 2017 | gransuv | parrilla, parrilla_marco, parrilla_partida, boca, tomas a los lados, luz diurna, led detrás, cromo de ventanillas |
| `mapinguari` Mapinguari | Caipora | 2017 | suv | parrilla, boca, boca_marco, antinieblas, luz diurna |
| `smrk` Smrk | Moravik | 2018 | gransuv | parrilla, parrilla_marco, boca, antinieblas, luz diurna, led detrás, cromo de ventanillas |
| `giboulee` Giboulée | Clairval | 2019 | suv | parrilla, parrilla_marco, boca, antinieblas, luz diurna, techo de otro color, cromo de ventanillas |
| `petenera` Petenera | Zalmora | 2020 | suv | parrilla, boca, boca_marco, tomas a los lados, luz diurna, led detrás, labio trasero, techo de otro color |
| `mireu` Mireu | Sorabi | 2020 | suv | boca, tomas a los lados, tira de luz, luz diurna, led detrás, marca en letras, labio trasero, techo de otro color |
| `alva` Älva | Nordhem | 2021 | suv | parrilla, parrilla_marco, parrilla_partida, boca, tomas a los lados, luz diurna, led detrás, techo de otro color, cromo de ventanillas |
| `shizuku` Shizuku | Takumori | 2021 | suv | parrilla, boca, antinieblas, luz diurna, led detrás, techo de otro color |
| `sanmaru` Sanmaru | Sorabi | 2021 | gransuv | boca, tomas a los lados, tira de luz, luz diurna, led detrás, marca en letras, techo de otro color |
| `funke` Funke | Kronwerk | 2022 | suv | parrilla, parrilla_marco, parrilla_barra, boca, luz diurna, led detrás, techo de otro color, cromo de ventanillas |
| `haneul` Haneul | Sorabi | 2022 | suv | boca, tomas a los lados, tira de luz, luz diurna, led detrás, marca en letras, labio trasero, techo de otro color |

## 6. Compacto de corte deportivo (3)

| coche | marca | año | clase | rasgos propios que conserva |
|---|---|---|---|---|
| `kaminari` Arashi Kaminari | Kazeno | 2003 | berlina | parrilla, parrilla_marco, boca, antinieblas, toma en el capó, alerón, labio delantero, faldones, difusor, rejillas del capó, franjas |
| `loarre` Loarre | Cierzo | 2007 | compacto | parrilla, parrilla_marco, parrilla_barra, boca, tomas a los lados, faldones |
| `fura` Fura | Nordhem | 2008 | compacto | parrilla, parrilla_marco, parrilla_partida, boca, tomas a los lados, luz diurna, led detrás, cromo de ventanillas |

## 7. Monovolumen compacto modular (2)

| coche | marca | año | clase | rasgos propios que conserva |
|---|---|---|---|---|
| `packer` Packer | Kronwerk | 2010 | monovolumen | parrilla, parrilla_marco, parrilla_barra, boca, luz diurna, led detrás, cromo de ventanillas |
| `komichi` Komichi | Takumori | 2011 | kei | parrilla, boca, antinieblas, luz diurna, led detrás |

## 8. Compacto o berlina generalista (5)

| coche | marca | año | clase | rasgos propios que conserva |
|---|---|---|---|---|
| `lipka` Lipka | Moravik | 1999 | berlina | parrilla, parrilla_marco, boca, antinieblas, cromo de ventanillas |
| `dubek` Dubek | Moravik | 2007 | compacto | parrilla, parrilla_marco, boca, antinieblas, cromo de ventanillas |
| `kante` Kante | Kronwerk | 2009 | compacto | parrilla, parrilla_marco, parrilla_barra, boca, luz diurna, led detrás, cromo de ventanillas |
| `boitata` Boitatá | Caipora | 2009 | tres | parrilla, boca, boca_marco, antinieblas, luz diurna, labio trasero |
| `iara` Iara | Caipora | 2010 | berlina | parrilla, boca, boca_marco, antinieblas, luz diurna |

## 9. Compacto deportivo de tracción delantera (5)

| coche | marca | año | clase | rasgos propios que conserva |
|---|---|---|---|---|
| `solea` Soleá | Zalmora | 2001 | compacto | parrilla, parrilla_marco, boca, tomas a los lados, alerón, labio delantero, faldones, difusor |
| `buleria` Bulería | Zalmora | 2009 | tres | parrilla, boca, boca_marco, tomas a los lados, luz diurna, led detrás, labio trasero |
| `ventisca` Loarre Ventisca | Cierzo | 2010 | compacto | parrilla, parrilla_marco, parrilla_barra, boca, boca_marco, tomas a los lados, luz diurna, led detrás, alerón, labio delantero, faldones, difusor, rejillas del capó, techo de otro color |
| `kantesturm` Kante Sturm | Kronwerk | 2014 | tres | parrilla, parrilla_marco, parrilla_barra, boca, luz diurna, led detrás, labio trasero, cromo de ventanillas |
| `verdial` Verdial | Zalmora | 2019 | coupe | parrilla, boca, boca_marco, tomas a los lados, luz diurna, led detrás, labio trasero, techo de otro color |

## 10. Utilitario juvenil (5)

| coche | marca | año | clase | rasgos propios que conserva |
|---|---|---|---|---|
| `alegria` Alegría | Zalmora | 1996 | tres | parrilla, boca, antinieblas, alerón |
| `akebono` Akebono | Takumori | 2001 | tres | parrilla, boca, antinieblas, labio trasero |
| `saci` Saci | Caipora | 2001 | urbano | parrilla, boca, boca_marco, antinieblas |
| `jota` Jota | Cierzo | 2005 | tres | parrilla, parrilla_marco, parrilla_barra, boca, tomas a los lados, alerón, faldones |
| `zenzero` Zenzero | Aldori | 2012 | tres | boca, ollares, luz diurna, led detrás, labio trasero |

## 11. Berlina deportiva de tracción total (3)

| coche | marca | año | clase | rasgos propios que conserva |
|---|---|---|---|---|
| `halla` Halla | Ilmari | 1997 | berlina | parrilla, parrilla_marco, boca, tomas a los lados, aro del faro, salidas de aleta |
| `arashi` Arashi | Kazeno | 1999 | berlina | parrilla, parrilla_marco, boca, antinieblas |
| `akatsuki` Akatsuki | Kazeno | 2001 | berlina | parrilla, parrilla_marco, boca, tomas a los lados, labio trasero, salidas de aleta |

## 12. Familiar deportivo de calle (7)

| coche | marca | año | clase | rasgos propios que conserva |
|---|---|---|---|---|
| `norrsken` Norrsken | Nordhem | 1996 | familiar | parrilla, parrilla_marco, parrilla_partida, boca, tomas a los lados, cromo de ventanillas |
| `routa` Routa | Ilmari | 1999 | familiar | parrilla, parrilla_marco, boca, tomas a los lados, aro del faro, salidas de aleta |
| `fieldfare` Fieldfare | Wexcombe | 2010 | familiar | parrilla, parrilla_marco, boca, antinieblas, aro del faro, cromo de ventanillas |
| `sardana` Sardana | Zalmora | 2012 | familiar | parrilla, boca, boca_marco, tomas a los lados, luz diurna, led detrás |
| `vinterled` Vinterled | Nordhem | 2012 | familiar | parrilla, parrilla_marco, parrilla_partida, boca, tomas a los lados, luz diurna, led detrás, cromo de ventanillas |
| `speicher` Speicher | Kronwerk | 2013 | familiar | parrilla, parrilla_marco, parrilla_barra, boca, luz diurna, led detrás, cromo de ventanillas |
| `itadori` Itadori | Takumori | 2018 | familiar | parrilla, boca, antinieblas, luz diurna, led detrás |

## 13. Coupé GT de motor delantero (10)

| coche | marca | año | clase | rasgos propios que conserva |
|---|---|---|---|---|
| `tobikage` Tobikage | Kazeno | 1998 | coupe | parrilla, parrilla_marco, boca, tomas a los lados, labio trasero, salidas de aleta |
| `winkel` Winkel | Kronwerk | 2007 | coupe | parrilla, parrilla_marco, parrilla_barra, boca, labio trasero, cromo de ventanillas |
| `shirogane` Shirogane | Kazeno | 2008 | coupe | parrilla, parrilla_marco, boca, tomas a los lados, luz diurna, led detrás, labio trasero, salidas de aleta |
| `falcata` Falcata | Aldori | 2010 | coupe | boca, ollares, luz diurna, led detrás, labio trasero |
| `zirkel` Zirkel | Kronwerk | 2012 | central | parrilla, parrilla_marco, parrilla_barra, boca, luz diurna, led detrás, labio trasero, cromo de ventanillas |
| `thunderhead` Thunderhead | Redmesa | 2015 | muscular | parrilla, parrilla_marco, boca, labio trasero, franjas, cromo de ventanillas |
| `peregrine` Peregrine | Wexcombe | 2015 | coupe | parrilla, parrilla_marco, boca, tomas a los lados, luz diurna, led detrás, alerón, labio delantero, faldones, difusor, rejillas del capó, salidas de aleta, cromo de ventanillas |
| `mudejar` Mudéjar | Cierzo | 2018 | coupe | parrilla, parrilla_marco, boca, tomas a los lados, luz diurna, led detrás, alerón, labio delantero, faldones, difusor, rejillas del capó |
| `suzaku` Suzaku | Takumori | 2019 | coupe | parrilla, boca, antinieblas, luz diurna, led detrás, labio trasero |
| `diamondback` Diamondback | Redmesa | 2021 | muscular | parrilla, boca, tomas a los lados, luz diurna, led detrás, toma en el capó, alerón, labio delantero, faldones, difusor, aletines, franjas, cromo de ventanillas |

## 14. Hot hatch ensanchado de rally (7)

| coche | marca | año | clase | rasgos propios que conserva |
|---|---|---|---|---|
| `salama` Salama | Ilmari | 1985 | central | parrilla, boca, tomas a los lados, aro del faro, alerón, labio delantero, faldones, aletines, toma de techo, rejillas del capó, faros auxiliares, salidas de aleta, franjas |
| `louhi` Louhi | Ilmari | 1986 | tres | parrilla, parrilla_marco, boca, tomas a los lados, aro del faro, labio trasero, salidas de aleta, franjas |
| `kaiku` Kaiku | Ilmari | 1992 | compacto | parrilla, parrilla_marco, boca, tomas a los lados, aro del faro, labio trasero, salidas de aleta |
| `cabriolers` Cabriole RS | Clairval | 2004 | tres | parrilla, boca, boca_marco, tomas a los lados, alerón, labio delantero, faldones, difusor, rejillas del capó |
| `tuisku` Tuisku | Ilmari | 2006 | compacto | parrilla, parrilla_marco, boca, tomas a los lados, aro del faro, labio trasero, salidas de aleta |
| `tsumuji` Tsumuji | Kazeno | 2020 | compacto | parrilla, parrilla_marco, boca, tomas a los lados, luz diurna, led detrás, labio trasero, salidas de aleta |
| `taepung` Taepung | Sorabi | 2023 | compacto | boca, tomas a los lados, tira de luz, luz diurna, led detrás, marca en letras, alerón, labio delantero, faldones, difusor, techo de otro color |

## 15. Sedán ejecutivo afilado (5)

| coche | marca | año | clase | rasgos propios que conserva |
|---|---|---|---|---|
| `plover` Plover | Wexcombe | 2005 | berlina | parrilla, parrilla_marco, boca, antinieblas, aro del faro, cromo de ventanillas |
| `saltflat` Saltflat | Redmesa | 2008 | berlina | parrilla, parrilla_marco, boca, cromo de ventanillas |
| `anker` Anker | Kronwerk | 2011 | berlina | parrilla, parrilla_marco, parrilla_barra, boca, luz diurna, led detrás, cromo de ventanillas |
| `ankersturm` Anker Sturm | Kronwerk | 2019 | berlina | parrilla, parrilla_marco, boca, tomas a los lados, luz diurna, led detrás, alerón, labio delantero, faldones, difusor, rejillas del capó, salidas de aleta, cromo de ventanillas |
| `ardesia` Ardesia | Aldori | 2020 | berlina | boca, ollares, luz diurna, led detrás, labio trasero |

## 16. Liftback o fastback (3)

| coche | marca | año | clase | rasgos propios que conserva |
|---|---|---|---|---|
| `vantail` Vantail | Clairval | 2002 | berlina | parrilla, parrilla_marco, boca, antinieblas, cromo de ventanillas |
| `habr` Habr | Moravik | 2021 | berlina | parrilla, parrilla_marco, boca, antinieblas, luz diurna, led detrás, labio trasero, cromo de ventanillas |
| `barami` Barami | Sorabi | 2023 | berlina | boca, tomas a los lados, tira de luz, luz diurna, led detrás, marca en letras, labio trasero, techo de otro color |

## 17. Pickup doble cabina de asfalto (5)

| coche | marca | año | clase | rasgos propios que conserva |
|---|---|---|---|---|
| `mezquite` Mezquite | Colterra | 2008 | pickup | parrilla, parrilla_marco, parrilla_barra, boca, antinieblas, luz diurna |
| `hakobu` Hakobu | Takumori | 2013 | pickup | parrilla, boca, antinieblas, luz diurna, led detrás |
| `kokerboom` Kokerboom | Veldrand | 2015 | pickup | parrilla, boca, antinieblas, aro del faro, luz diurna, marca en letras |
| `cardon` Cardón | Colterra | 2019 | pickup | parrilla, parrilla_marco, parrilla_barra, boca, antinieblas, luz diurna |
| `correcaminos` Correcaminos | Colterra | 2020 | pickup | parrilla, parrilla_marco, parrilla_barra, boca, antinieblas, luz diurna, toma en el capó, aletines, faros auxiliares, franjas |

## 18. Pickup utilitaria ligera (3)

| coche | marca | año | clase | rasgos propios que conserva |
|---|---|---|---|---|
| `huizache` Huizache | Colterra | 1994 | pickup | parrilla, parrilla_marco, parrilla_barra, boca, antinieblas, parachoques cromado |
| `nopalera` Nopalera | Colterra | 2003 | camperita | parrilla, parrilla_marco, parrilla_barra, boca, antinieblas |
| `curupira` Curupira | Caipora | 2012 | camperita | parrilla, boca, boca_marco, antinieblas, luz diurna |

## 19. Monovolumen familiar clásico (2)

| coche | marca | año | clase | rasgos propios que conserva |
|---|---|---|---|---|
| `ombrelle` Ombrelle | Clairval | 2006 | monovolumen | parrilla, parrilla_marco, boca, antinieblas, cromo de ventanillas |
| `minato` Minato | Takumori | 2009 | monovolumen | parrilla, boca, antinieblas, luz diurna, led detrás |

## 20. Deportivo clásico o neoclásico (24)

| coche | marca | año | clase | rasgos propios que conserva |
|---|---|---|---|---|
| `pipit` Pipit | Wexcombe | 1962 | clasico | parrilla, parrilla_marco, aro del faro, parachoques cromado, cromo de ventanillas |
| `hyrske` Hyrske | Ilmari | 1965 | clasico | parrilla, parrilla_marco, tomas a los lados, aro del faro, salidas de aleta, parachoques cromado |
| `linnet` Linnet | Wexcombe | 1967 | coupe | parrilla, parrilla_marco, aro del faro, parachoques cromado, cromo de ventanillas |
| `ritournelle` Ritournelle | Clairval | 1969 | clasico | parrilla, parrilla_marco, parachoques cromado, cromo de ventanillas |
| `drywash` Drywash | Redmesa | 1969 | muscular | parrilla, parrilla_marco, parachoques cromado, franjas, cromo de ventanillas |
| `vrba` Vrba | Moravik | 1974 | clasico | parrilla, parrilla_marco, parachoques cromado, cromo de ventanillas |
| `onca` Onça | Caipora | 1974 | coupe | parrilla, parrilla_marco, aro del faro, alerón, persiana, parachoques cromado, franjas, cromo de ventanillas |
| `cuca` Cuca | Caipora | 1978 | clasico | parrilla, aro del faro, parachoques cromado |
| `tumbleweed` Tumbleweed | Redmesa | 1982 | muscular | parrilla, parrilla_marco, franjas, cromo de ventanillas |
| `tsubame` Tsubame | Takumori | 1986 | coupe | parrilla, boca, antinieblas, alerón, labio delantero, persiana, dos tonos |
| `saetta` Saetta | Aldori | 1988 | central | boca, toma en el capó, alerón, labio delantero, faldones, difusor, persiana, tomas de costado |
| `lucciola` Lucciola | Aldori | 1989 | central | boca, ollares, tomas de costado |
| `oboro` Oboro | Kazeno | 1991 | coupe | parrilla, parrilla_marco, boca, tomas a los lados, salidas de aleta |
| `suzume` Suzume | Takumori | 1992 | central | boca, antinieblas, alerón, tomas de costado |
| `kagero` Kagero | Kazeno | 1995 | central | parrilla, parrilla_marco, boca, tomas a los lados, labio trasero, salidas de aleta |
| `stampeder` Stampeder | Redmesa | 1998 | muscular | parrilla, parrilla_marco, boca, labio trasero, cromo de ventanillas |
| `curlew` Curlew | Wexcombe | 1999 | coupe | parrilla, parrilla_marco, boca, antinieblas, aro del faro, cromo de ventanillas |
| `vespro` Vespro | Aldori | 2003 | central | boca, ollares, tomas de costado |
| `wren` Wren | Wexcombe | 2004 | central | boca, tomas a los lados, ollares, alerón, labio delantero, faldones, difusor, tomas de costado, cromo de ventanillas |
| `whinchat` Whinchat | Wexcombe | 2009 | central | parrilla, parrilla_marco, boca, antinieblas, aro del faro, labio trasero, cromo de ventanillas |
| `rovente` Rovente | Aldori | 2018 | central | boca, ollares, luz diurna, led detrás, labio trasero, tomas de costado |
| `revontuli` Revontuli | Ilmari | 2020 | coupe | parrilla, parrilla_marco, boca, tomas a los lados, aro del faro, led detrás, labio trasero, salidas de aleta, franjas |
| `fulmine` Fulmine | Aldori | 2022 | central | boca, tomas a los lados, ollares, luz diurna, led detrás, alerón, labio delantero, faldones, difusor, aletas de paragolpes, toma de techo, tomas de costado, techo de otro color |
| `bochorno` Bochorno | Cierzo | 2023 | central | boca, tomas a los lados, ollares, luz diurna, led detrás, alerón, labio delantero, faldones, difusor, aletas de paragolpes, toma de techo, tomas de costado |
