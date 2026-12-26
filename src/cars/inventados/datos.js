// Catálogo de coches inventados: carrocería, medidas propias, color, motor y precio. De aquí salen la forma (fabrica.js), la física (tools/fisica.mjs) y el concesionario.
import { BRANDS } from './marcas.js';
import { more } from './nuevos.js';
const L = [];
/** motor: letra del tipo (a normal, v de altas vueltas, m grande de 6 u 8, t turbo, o turbo de los de antes, d diésel, h híbrido, e eléctrico, E eléctrico de dos motores), litros, CV, tracción y marchas */
const add = (brand, id, model, year, body, color, motor, price, o = {}) => { const [k, l, hp, drive = 'FWD', gears = 5] = motor.split(' ').map(v => isNaN(v) ? v : +v); L.push({ id, brand, maker: BRANDS[brand].name, model, name: BRANDS[brand].name + ' ' + model, year, body, color, motor: { k, l, hp, drive, gears }, price, ...o }); };
// ---- Zalmora
add('zalmora', 'farruca', 'Farruca', 1998, 'urbano', '#e2b007', 'a 1.2 75', 2100, { rim: ['zal2', .182], g: { doors: 3, sq: .15 }, plate: 'V 4812 GH' });
add('zalmora', 'zambra', 'Zambra', 2016, 'compacto', '#d8431a', 't 1.2 125 FWD 6', 7800, { rim: ['zal1'], lip: 1, plate: '4821 KLM', g: { W: .885 } });
add('zalmora', 'buleria', 'Bulería', 2009, 'tres', '#b5121b', 't 1.8 180 FWD 6', 8900, { rim: ['zal2', .222], lip: 1, pipes: 2, plate: '7734 GTR', g: { W: .875, cy: -.035, R: .316, tw: .225 } });
add('zalmora', 'sardana', 'Sardana', 2012, 'familiar', '#8b9198', 't 1.4 140 FWD 6', 7400, { rim: ['zal1'], plate: '2290 HXB' });
add('zalmora', 'petenera', 'Petenera', 2020, 'suv', '#2f6f8f', 't 1.5 150 FWD 6', 15800, { rim: ['zal1', .232], lip: 1, roof: 1, plate: '6107 LMN' });
add('zalmora', 'verdial', 'Verdial', 2019, 'coupe', '#f05a14', 't 2.0 245 FWD 6', 24500, { rim: ['zal2', .240], lip: 2, pipes: 4, roof: 1, plate: '9015 KZZ', g: { yd: .02, W: .91 } });
// ---- Clairval
add('clairval', 'mirabelle', 'Mirabelle', 2004, 'urbano', '#e8c23a', 'a 1.1 68', 1900, { rim: ['cla1', .180], roof: 0, plate: '482 QRT 44' });
add('clairval', 'brindille', 'Brindille', 2021, 'urbano', '#7fc4b8', 'e 0 82', 12900, { rim: ['cla2', .200], plate: 'GB-314-KM', g: { len: 3.42, cy: .07, fo: .62 } });
add('clairval', 'libellule', 'Libellule', 2010, 'tres', '#3b62b0', 'a 1.6 112', 4600, { rim: ['cla2'], plate: 'BD-920-LV', g: { cy: .0 } });
add('clairval', 'sarriette', 'Sarriette', 2009, 'familiar', '#5b6a58', 'd 2.0 136 FWD 6', 6200, { rim: ['cla1'], roof: 0, plate: 'AR-118-WF' });
add('clairval', 'ombrelle', 'Ombrelle', 2006, 'monovolumen', '#7c2f45', 'a 1.8 120', 3900, { rim: ['cla2', .205], roof: 0, plate: '771 BKD 44' });
add('clairval', 'giboulee', 'Giboulée', 2019, 'suv', '#e4e0d4', 't 1.2 130 FWD 6', 13800, { rim: ['cla1', .232], plate: 'FK-552-NB' });
add('clairval', 'ritournelle', 'Ritournelle', 1969, 'clasico', '#9fb7c4', 'a 1.1 54 FWD 4', 6800, { rim: ['cla1', .172], roof: 0, plate: '3108 HN 44', g: { tail: 'hatch', te: .55, tg: .22, doors: 5, len: 3.86, soft: 1.3, cy: .03 } });
// ---- Moravik
add('moravik', 'vrba', 'Vrba', 1974, 'clasico', '#c76b1e', 'a 1.2 62 RWD 4', 3600, { rim: ['mor2', .172], plate: 'BM 41-72', g: { doors: 5, len: 4.12, sq: .6, cy: .0 } });
add('moravik', 'lipka', 'Lipka', 1999, 'berlina', '#6d7f3a', 'a 1.6 101', 2300, { rim: ['mor2', .190], plate: 'BMA 83-14', g: { len: 4.36, wb: 2.52, W: .865, R: .306, tw: .195 } });
add('moravik', 'dubek', 'Dubek', 2007, 'compacto', '#1f7a4d', 'a 1.6 105', 3500, { rim: ['mor1'], plate: '4B2 7715' });
add('moravik', 'javor', 'Javor', 2015, 'familiar', '#7a8794', 'd 2.0 150 FWD 6', 9600, { rim: ['mor1', .222], plate: '6B8 1042', g: { len: 4.74, sq: .4 } });
add('moravik', 'smrk', 'Smrk', 2018, 'gransuv', '#24483a', 'd 2.0 190 AWD 7', 21500, { rim: ['mor1', .250], plate: '1BN 3390' });
add('moravik', 'habr', 'Habr', 2021, 'berlina', '#e6e7e6', 't 2.0 245 AWD 7', 27500, { rim: ['mor1', .240], lip: 2, pipes: 4, plate: '2BC 5561', g: { len: 4.76, wb: 2.80, R: .336, tw: .235 } });
// ---- Kronwerk
add('kronwerk', 'falter', 'Falter', 2013, 'urbano', '#d5d8da', 'a 1.0 60', 4100, { rim: ['kro2', .185], plate: 'KS KW 613', g: { sq: .5 } });
add('kronwerk', 'kante', 'Kante', 2009, 'compacto', '#5a6b80', 't 1.4 122 FWD 6', 5900, { rim: ['kro1'], plate: 'KS LA 209', g: { sq: .4 } });
add('kronwerk', 'kantesturm', 'Kante Sturm', 2014, 'tres', '#1d5fae', 't 2.0 230 FWD 6', 16900, { rim: ['kro2', .236], lip: 2, pipes: 4, plate: 'KS ST 230', g: { sq: .4, W: .885, R: .318, tw: .235, len: 4.08, wb: 2.56, te: .47 } });
add('kronwerk', 'anker', 'Anker', 2011, 'berlina', '#2b2e33', 'd 2.0 170 RWD 6', 11800, { rim: ['kro1', .226], plate: 'KS AN 170' });
add('kronwerk', 'speicher', 'Speicher', 2013, 'familiar', '#8f9ba6', 't 2.0 211 RWD 6', 15900, { rim: ['kro2', .232], pipes: 2, plate: 'KS SP 211', g: { len: 4.80, wb: 2.82 } });
add('kronwerk', 'packer', 'Packer', 2010, 'monovolumen', '#a8432a', 'd 2.0 140 FWD 6', 7200, { rim: ['kro1', .212], plate: 'KS PK 140', g: { sq: .6, len: 4.42 } });
add('kronwerk', 'winkel', 'Winkel', 2007, 'coupe', '#b8bcc0', 'm 3.0 265 RWD 6', 17800, { rim: ['kro2', .242], lip: 1, pipes: 2, plate: 'KS WI 265', g: { len: 4.52, wb: 2.70, sq: .3, tail: 'sedan', cy: -.07 } });
add('kronwerk', 'brocken', 'Brocken', 2016, 'gransuv', '#3a3f45', 'd 3.0 258 AWD 8', 32500, { rim: ['kro1', .262], pipes: 2, plate: 'KS BR 258', g: { len: 4.86, wb: 2.92, R: .388 } });
add('kronwerk', 'funke', 'Funke', 2022, 'suv', '#43a0b5', 'e 0 204 RWD', 29500, { rim: ['kro1', .250], roof: 1, plate: 'KS FU 204E', g: { fo: .78, wb: 2.76, len: 4.30 } });
add('kronwerk', 'zirkel', 'Zirkel', 2012, 'central', '#c9a21a', 'm 3.6 300 RWD 7', 47500, { rim: ['kro2', .248], lip: 1, pipes: 4, plate: 'KS ZI 300', g: { sq: .2 } });
// ---- Nordhem
add('nordhem', 'norrsken', 'Norrsken', 1996, 'familiar', '#6a1f24', 'o 2.3 170 RWD 5', 4800, { rim: ['nor2', .198], plate: 'KRS 217', g: { sq: .85, R: .315, tw: .205, len: 4.72, tg: .10, te: .22, yN: .82, nl: .14 } });
add('nordhem', 'fura', 'Fura', 2008, 'compacto', '#c8c2ae', 'a 2.0 128', 4900, { rim: ['nor2', .210], plate: 'FUR 408', g: { sq: .45, te: .34, tg: .14 } });
add('nordhem', 'vinterled', 'Vinterled', 2012, 'familiar', '#4f5a4c', 't 2.0 200 AWD 6', 14500, { rim: ['nor1', .230], pipes: 2, plate: 'VTL 812', g: { cy: .07, clad: 1, g: .25, R: .345, tw: .225, sq: .45 } });
add('nordhem', 'holme', 'Holme', 2014, 'berlina', '#1c3a5c', 't 2.0 180 FWD 6', 12600, { rim: ['nor1', .226], plate: 'HTR 482', g: { sq: .4 } });
add('nordhem', 'skare', 'Skare', 2017, 'gransuv', '#dfe3e6', 'd 2.0 235 AWD 8', 33500, { rim: ['nor1', .262], pipes: 2, plate: 'SKR 735' });
add('nordhem', 'alva', 'Älva', 2021, 'suv', '#6f8fa8', 'h 1.5 190 FWD 7', 26500, { rim: ['nor2', .245], roof: 1, plate: 'ALV 21K', g: { sq: .6 } });
// ---- Wexcombe
add('wexcombe', 'pipit', 'Pipit', 1962, 'clasico', '#7fa08c', 'a 1.0 48 RWD 4', 7200, { rim: ['wex2', .165], plate: 'PVJ 62', g: { len: 3.52, wb: 2.14, W: .755, R: .282, cy: .0, tw: .155, doors: 2 } });
add('wexcombe', 'linnet', 'Linnet', 1967, 'coupe', '#7a1420', 'a 1.8 98 RWD 4', 15500, { rim: ['wex1', .185], pipes: 2, plate: 'LNT 67E', g: { len: 4.02, wb: 2.34, W: .80, R: .312, tw: .175, cy: -.10, yN: .78, nl: .16, np: 2, sq: .15, bump: 1, soft: 1.3, fe: 1.45, hip: .03 } });
add('wexcombe', 'curlew', 'Curlew', 1999, 'coupe', '#0f3d2e', 'v 1.8 150 RWD', 9800, { rim: ['wex1', .200], pipes: 2, plate: 'S471 CRW', g: { len: 4.00, wb: 2.34, W: .845, R: .308, tw: .205, cy: -.13, soft: 1.2 } });
add('wexcombe', 'plover', 'Plover', 2005, 'berlina', '#2a2438', 'm 3.0 238 RWD 6', 9400, { rim: ['wex1', .218], pipes: 2, plate: 'PL05 VER', g: { len: 4.88, wb: 2.88, soft: 1.2, yN: .80 } });
add('wexcombe', 'fieldfare', 'Fieldfare', 2010, 'familiar', '#6c5a44', 'd 2.2 163 FWD 6', 8800, { rim: ['wex1', .214], plate: 'FF10 WEX', g: { soft: 1.15 } });
add('wexcombe', 'dunlin', 'Dunlin', 2016, 'tres', '#c9c3b2', 't 1.5 165 FWD 6', 13900, { rim: ['wex1', .222], lip: 1, pipes: 2, roof: 1, plate: 'DN66 LIN', g: { len: 3.82, sq: .3, cy: -.02 } });
add('wexcombe', 'whinchat', 'Whinchat', 2009, 'central', '#d9a514', 'v 1.8 189 RWD 6', 25500, { rim: ['wex1', .218], lip: 1, pipes: 2, plate: 'WH09 CHT', g: { len: 3.84, wb: 2.32, W: .86, R: .305, tw: .215, cy: -.14 } });
// ---- Aldori
add('aldori', 'lucciola', 'Lucciola', 1989, 'central', '#d11a22', 'v 1.6 130 RWD', 9200, { rim: ['ald2', .190], pipes: 2, plate: 'BG 8K4712', g: { len: 3.92, wb: 2.36, W: .845, R: .300, tw: .205, cy: -.135, sq: .4 } });
add('aldori', 'zenzero', 'Zenzero', 2012, 'tres', '#e0dcc8', 't 1.4 160 FWD 6', 9700, { rim: ['ald1', .216], lip: 1, pipes: 2, plate: 'EM 512 ZR' });
add('aldori', 'vespro', 'Vespro', 2003, 'central', '#4a1a66', 'm 3.0 240 RWD 6', 24800, { rim: ['ald2', .228], pipes: 4, plate: 'CH 240 VS' });
add('aldori', 'falcata', 'Falcata', 2010, 'coupe', '#7d0c18', 'm 3.2 280 RWD 6', 28500, { rim: ['ald1', .246], lip: 1, pipes: 4, plate: 'EA 280 FL', g: { len: 4.44, wb: 2.60, W: .925, R: .335 } });
add('aldori', 'ardesia', 'Ardesia', 2020, 'berlina', '#5c6670', 't 2.0 280 RWD 8', 36500, { rim: ['ald1', .244], lip: 2, pipes: 2, plate: 'GA 280 AR', g: { cy: -.03, R: .338, tw: .235 } });
add('aldori', 'rovente', 'Rovente', 2018, 'central', '#f0a800', 't 2.0 300 RWD 7', 58000, { rim: ['ald2', .252], lip: 2, pipes: 2, plate: 'FT 300 RV', g: { W: .965, len: 4.36, R: .340, tw: .275 } });
// ---- Takumori
add('takumori', 'komichi', 'Komichi', 2011, 'kei', '#b9d2c4', 't 0.66 58', 3700, { rim: ['tak2', .176], plate: '58 KO 21-40' });
add('takumori', 'akebono', 'Akebono', 2001, 'tres', '#e8e9e6', 'v 1.8 190 FWD 6', 7600, { rim: ['tak1', .202], lip: 1, pipes: 2, plate: '33 AK 19-01', g: { sq: .35, tg: .20, te: .42 } });
add('takumori', 'kaede', 'Kaede', 2006, 'berlina', '#9aa3a8', 'a 2.4 152', 4300, { rim: ['tak1', .212], plate: '52 KA 08-06' });
add('takumori', 'minato', 'Minato', 2009, 'monovolumen', '#506b8c', 'a 2.0 147 FWD 6', 5200, { rim: ['tak1', .208], plate: '50 MI 73-09', g: { len: 4.52, wb: 2.80 } });
add('takumori', 'yamaji', 'Yamaji', 1997, 'todoterreno', '#4d6a55', 'd 3.0 145 AWD 5', 9900, { rim: ['tak1', .215], plate: '88 YA 30-97', g: { len: 4.58, wb: 2.70, sq: .75, spare: 1 } });
add('takumori', 'hinata', 'Hinata', 2015, 'urbano', '#d06a7a', 'h 1.5 99', 8400, { rim: ['tak2', .195], plate: '51 HI 15-15', g: { len: 3.90, wb: 2.50, cy: .06, d: .10 } });
add('takumori', 'hakobu', 'Hakobu', 2013, 'pickup', '#c4c7c6', 'd 2.8 171 AWD 6', 14800, { rim: ['tak1', .225], plate: '11 HA 28-13' });
add('takumori', 'itadori', 'Itadori', 2018, 'familiar', '#27506b', 'h 2.0 178 FWD 6', 18900, { rim: ['tak1', .224], plate: '30 IT 20-18', g: { fall: .02 } });
add('takumori', 'suzaku', 'Suzaku', 2019, 'coupe', '#c2141c', 'v 2.4 228 RWD 6', 25800, { rim: ['tak1', .236], lip: 2, pipes: 2, plate: '86 SU 24-19', g: { len: 4.26, W: .895 } });
add('takumori', 'shizuku', 'Shizuku', 2021, 'suv', '#8a9a3a', 'h 2.5 222 AWD 6', 30500, { rim: ['tak1', .245], roof: 1, plate: '32 SH 25-21', g: { len: 4.56, wb: 2.70 } });
// ---- Kazeno
add('kazeno', 'akane', 'Akane', 1993, 'kei', '#d3222a', 'v 0.66 64', 2600, { rim: ['kaz2', .180], lip: 1, plate: '58 AK 64-93', g: { doors: 3, cy: .02, yN: .82, nl: .20, np: 1.6, sq: .5, cab: 'normal', d: .10, fo: .62 } });
add('kazeno', 'oboro', 'Oboro', 1991, 'coupe', '#e9e6da', 'v 1.6 128 RWD', 5900, { rim: ['kaz1', .186], pipes: 1, plate: '57 OB 16-91', g: { len: 4.18, wb: 2.42, W: .845, R: .300, tw: .195, sq: .5, cy: -.07, yN: .74, nl: .22 } });
add('kazeno', 'kitsune', 'Kitsune', 1996, 'tres', '#e58a10', 'v 1.6 160', 5400, { rim: ['kaz2', .192], lip: 1, pipes: 1, plate: '55 KI 16-96', g: { cy: -.05, sq: .3, R: .298, tw: .195, W: .85 } });
add('kazeno', 'kagero', 'Kagero', 1995, 'central', '#1f9e8a', 'v 2.0 182 RWD', 10500, { rim: ['kaz1', .198], lip: 1, pipes: 2, plate: '33 KG 20-95', g: { len: 4.08, wb: 2.42, W: .865, R: .306, tw: .215, cy: -.13 } });
add('kazeno', 'tobikage', 'Tobikage', 1998, 'coupe', '#20489c', 'o 2.0 250 RWD 6', 19500, { rim: ['kaz1', .218], lip: 2, pipes: 1, plate: '33 TB 25-98', g: { len: 4.46, wb: 2.54, sq: .35, tail: 'sedan', cy: -.08 } });
add('kazeno', 'akatsuki', 'Akatsuki', 2001, 'berlina', '#f2f2ee', 'o 2.0 280 AWD 6', 26500, { rim: ['kaz2', .220], lip: 2, pipes: 1, plate: '34 AT 28-01', g: { len: 4.44, wb: 2.62, sq: .5, W: .895, tw: .235, scoop: 1 } });
add('kazeno', 'tsumuji', 'Tsumuji', 2020, 'compacto', '#7d8c98', 't 1.6 272 AWD 6', 31500, { rim: ['kaz1', .238], lip: 2, pipes: 3, plate: '35 TS 27-20', g: { doors: 3, W: .905, tw: .235, cy: .0, R: .320, len: 4.00 } });
add('kazeno', 'shirogane', 'Shirogane', 2008, 'coupe', '#c3c8cc', 'm 3.7 300 RWD 6', 27800, { rim: ['kaz2', .246], lip: 1, pipes: 2, plate: '37 SR 30-08', g: { W: .925, tw: .255, R: .335, len: 4.28 } });
// ---- Sorabi
add('sorabi', 'nuri', 'Nuri', 2018, 'urbano', '#e06a4c', 'a 1.2 84', 6900, { rim: ['sor2', .198], plate: '184 NU 2018', g: { sq: .4, cy: .06 } });
add('sorabi', 'byeol', 'Byeol', 2019, 'compacto', '#3f6fa0', 'h 1.6 141 FWD 6', 14500, { rim: ['sor1', .225], plate: '141 BY 2019', g: { yd: .02, sq: .3 } });
add('sorabi', 'mireu', 'Mireu', 2020, 'suv', '#5d6b52', 't 1.6 177 FWD 7', 19800, { rim: ['sor1', .245], lip: 1, plate: '177 MI 2020' });
add('sorabi', 'haneul', 'Haneul', 2022, 'suv', '#c9dbe4', 'e 0 218 RWD', 33800, { rim: ['sor1', .258], lip: 1, plate: '218 HA 2022', g: { fo: .80, wb: 2.86, len: 4.46, R: .365, cy: .13, clad: 0 } });
add('sorabi', 'sanmaru', 'Sanmaru', 2021, 'gransuv', '#2f3338', 'd 2.2 202 AWD 8', 31500, { rim: ['sor2', .262], plate: '202 SA 2021', g: { sq: .65, len: 4.84, wb: 2.86 } });
add('sorabi', 'barami', 'Barami', 2023, 'berlina', '#b7bcc2', 'E 0 300 AWD', 45500, { rim: ['sor1', .256], lip: 1, plate: '300 BA 2023', g: { tail: 'fast', fo: .84, wb: 2.92, len: 4.80, cy: .0, yd: .05, R: .350, tw: .245, sq: .15, fe: 1.6, soft: 1.15, W: .94 } });
// ---- Redmesa
add('redmesa', 'drywash', 'Drywash', 1969, 'muscular', '#1d4f3a', 'm 5.7 300 RWD 4', 42500, { rim: ['red1', .190], pipes: 2, stripe: '#e8e4d8', plate: 'AZ 69 DRY', g: { bump: 1, cy: -.04, R: .340 } });
add('redmesa', 'tumbleweed', 'Tumbleweed', 1982, 'muscular', '#c8a24a', 'm 5.0 165 RWD 4', 6900, { rim: ['red2', .195], pipes: 2, stripe: '#5a1d12', plate: 'AZ 82 TMB', g: { yN: .80, nl: .22, len: 4.86, sq: .6, tail: 'fast' } });
add('redmesa', 'stampeder', 'Stampeder', 1998, 'muscular', '#a3141a', 'm 4.6 260 RWD 5', 13500, { rim: ['red1', .212], lip: 1, pipes: 2, plate: 'AZ 98 STP', g: { sq: .3 } });
add('redmesa', 'ironwood', 'Ironwood', 2004, 'gransuv', '#3b2f2a', 'm 5.3 290 AWD 5', 15500, { rim: ['red1', .235], plate: 'AZ 04 IRN', g: { sq: .8, len: 5.02, wb: 2.96, W: .985, R: .392, yN: 1.06, nl: .10 } });
add('redmesa', 'saltflat', 'Saltflat', 2008, 'berlina', '#e9e9e4', 'm 3.5 250 RWD 5', 9200, { rim: ['red1', .238], pipes: 2, plate: 'AZ 08 SLT', g: { sq: .65, len: 4.96, wb: 3.00, W: .94, R: .355, tw: .235, yN: .88, nl: .12, np: 2.2, cy: .0, dlo: .085 } });
add('redmesa', 'thunderhead', 'Thunderhead', 2015, 'muscular', '#e06a10', 'm 3.7 300 RWD 6', 29500, { rim: ['red1', .250], lip: 2, pipes: 4, stripe: '#101113', plate: 'AZ 15 THD', g: { R: .355, tw: .275, W: .96, yd: .05 } });
// ---- Colterra
add('colterra', 'huizache', 'Huizache', 1994, 'pickup', '#b03a24', 'a 2.4 120 RWD', 5200, { rim: ['col2', .200], plate: 'CHH-94-HZ', g: { doors: 3, len: 4.86, wb: 2.96, sq: .8, W: .895, cy: .16, R: .358, bump: 1, clad: 0 } });
add('colterra', 'biznaga', 'Biznaga', 1999, 'todoterreno', '#d1b98a', 'd 2.8 125 AWD', 7900, { rim: ['col1', .212], plate: 'CHH-99-BZ', g: { sq: .8, len: 4.30 } });
add('colterra', 'nopalera', 'Nopalera', 2003, 'camperita', '#3f7d4a', 'a 1.8 98', 3300, { rim: ['col2', .188], plate: 'CHH-03-NP' });
add('colterra', 'mezquite', 'Mezquite', 2008, 'pickup', '#6d7276', 'd 2.5 165 AWD 5', 10800, { rim: ['col1', .222], plate: 'CHH-08-MZ' });
add('colterra', 'sahuaro', 'Sahuaro', 2012, 'gransuv', '#5b1f1a', 'm 4.0 275 AWD 6', 18500, { rim: ['col1', .248], pipes: 2, plate: 'CHH-12-SH', g: { sq: .7, len: 4.92, wb: 2.90, R: .394, yN: 1.06 } });
add('colterra', 'cardon', 'Cardón', 2019, 'pickup', '#1c2f4a', 't 3.0 300 AWD 8', 39500, { rim: ['col1', .262], pipes: 2, plate: 'CHH-19-CD', g: { len: 5.20, wb: 3.16, W: .985, R: .412, tw: .275, yN: 1.12, cy: .27 } });
// ---- Veldrand
add('veldrand', 'springhaas', 'Springhaas', 1976, 'todoterreno', '#a89a6a', 'a 2.2 72 AWD 4', 8600, { rim: ['vel1', .205], plate: 'BFN 1976 FS', g: { doors: 3, len: 3.70, wb: 2.26, W: .82, R: .372, tw: .205, bump: 1, cy: .28 } });
add('veldrand', 'duiker', 'Duiker', 1988, 'todoterreno', '#6f3b22', 'a 2.6 108 AWD 5', 7200, { rim: ['vel1', .205], plate: 'BFN 1988 FS', g: { doors: 3, len: 3.86, wb: 2.36 } });
add('veldrand', 'koppie', 'Koppie', 2003, 'todoterreno', '#5c6440', 'd 2.8 163 AWD 5', 11500, { rim: ['vel2', .225], plate: 'CKP 203 FS', g: { len: 4.52, wb: 2.78 } });
add('veldrand', 'sandveld', 'Sandveld', 2010, 'gransuv', '#c7a468', 'm 4.0 245 AWD 6', 19500, { rim: ['vel2', .245], plate: 'DSV 210 FS', g: { sq: .85, yN: 1.08, nl: .08, R: .392, g: .33 } });
add('veldrand', 'kokerboom', 'Kokerboom', 2015, 'pickup', '#8c2f22', 'd 3.0 200 AWD 6', 23500, { rim: ['vel2', .240], plate: 'FKB 815 FS', g: { sq: .85, R: .400, g: .35 } });
add('veldrand', 'meerkat', 'Meerkat', 2016, 'suv', '#d98a2b', 't 1.2 120 AWD 6', 11900, { rim: ['vel2', .225], plate: 'GMK 416 FS', g: { sq: .8, len: 4.02, wb: 2.50, yN: 1.00, spare: 1 } });
// ---- Caipora
add('caipora', 'cuca', 'Cuca', 1978, 'clasico', '#e3d23c', 'a 1.3 52 RWD 4', 2900, { rim: ['cai2', .168], plate: 'CW 1978', g: { tail: 'hatch', te: .52, tg: .20, len: 3.62, wb: 2.22, W: .77, soft: 1.35, cy: .02, R: .290 } });
add('caipora', 'saci', 'Saci', 2001, 'urbano', '#c21f26', 'a 1.0 70', 1800, { rim: ['cai1', .176], plate: 'AXT 2001', g: { doors: 3 } });
add('caipora', 'boitata', 'Boitatá', 2009, 'tres', '#f07a12', 'a 1.8 122', 4400, { rim: ['cai1', .204], lip: 1, plate: 'BTA 2009' });
add('caipora', 'iara', 'Iara', 2010, 'berlina', '#2c8f86', 'a 1.6 110', 3800, { rim: ['cai1', .200], plate: 'IAR 2010', g: { len: 4.28, wb: 2.50, W: .86, R: .304, tw: .185, cy: .03 } });
add('caipora', 'curupira', 'Curupira', 2012, 'camperita', '#1f8a3e', 'a 1.6 103', 4700, { rim: ['cai1', .204], plate: 'CRP 2012', g: { clad: 1, g: .27, R: .330, cy: .12 } });
add('caipora', 'mapinguari', 'Mapinguari', 2017, 'suv', '#5a3a24', 'a 1.8 139 FWD 6', 9900, { rim: ['cai2', .230], plate: 'MPG 2017' });
// ---- Ilmari
add('ilmari', 'hyrske', 'Hyrske', 1965, 'clasico', '#2f6f9f', 'a 1.6 88 RWD 4', 8900, { rim: ['ilm2', .176], plate: 'OUL-65', g: { doors: 2, len: 4.02, sq: .4 } });
add('ilmari', 'louhi', 'Louhi', 1986, 'tres', '#e8ebec', 'o 1.8 200 AWD', 21500, { rim: ['ilm1', .194], lip: 1, pipes: 1, stripe: '#1f5fa8', plate: 'OLU-186', g: { sq: .85, cy: .0, R: .306, tw: .205, len: 3.94, fo: .76, tg: .20, te: .42 } });
add('ilmari', 'kaiku', 'Kaiku', 1992, 'compacto', '#b21d22', 'o 2.0 220 AWD', 23500, { rim: ['ilm1', .200], lip: 2, pipes: 1, plate: 'KAI-292', g: { sq: .75, len: 3.98, R: .310 } });
add('ilmari', 'halla', 'Halla', 1997, 'berlina', '#56707c', 'a 2.0 150 AWD', 5300, { rim: ['ilm2', .200], pipes: 1, plate: 'HAL-397', g: { sq: .55, len: 4.46, wb: 2.60, W: .87, R: .312, tw: .205 } });
add('ilmari', 'routa', 'Routa', 1999, 'familiar', '#1f4c86', 'o 2.0 218 AWD 5', 13900, { rim: ['ilm1', .212], pipes: 1, plate: 'ROU-499', g: { sq: .55, len: 4.52, wb: 2.62, W: .885 } });
add('ilmari', 'tuisku', 'Tuisku', 2006, 'compacto', '#e9c814', 't 2.0 270 AWD 6', 24800, { rim: ['ilm1', .226], lip: 2, pipes: 4, plate: 'TUI-606', g: { W: .90, tw: .235, R: .322, sq: .4 } });
add('ilmari', 'revontuli', 'Revontuli', 2020, 'coupe', '#2a9a78', 't 2.3 300 AWD 7', 41500, { rim: ['ilm2', .250], lip: 2, pipes: 4, stripe: '#0f1012', plate: 'REV-320', g: { W: .935, tw: .255, R: .340, sq: .3, len: 4.36 } });
more(add);
export const CARS = L;
export const byId = Object.fromEntries(L.map(c => [c.id, c]));
