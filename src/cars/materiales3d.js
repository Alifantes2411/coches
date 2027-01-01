// Materiales de los coches modelados en Blender (tools/blender). Todos leen las mismas diez texturas; por coche solo cambian la pintura, la llanta y las luces.
// El daño viaja en el atributo de vértice `dano` (x rozado, y chapa arrugada, z golpe directo o cristal roto): sin él la tarjeta lee ceros, así que un coche
// nuevo y uno golpeado usan el mismo programa y no hay tirón de compilación al chocar.
import * as THREE from 'three';
import { BEADS, DRESS, H31, PIGMENT } from './paint.js';
import { WATER } from '../agua.js';

export const TEXTURAS = ['pintura_n', 'barniz_n', 'detalle_c', 'detalle_orm', 'detalle_n', 'cristal', 'neumatico_c', 'neumatico_n', 'lente_n', 'desgaste'];
const COLOR = new Set(['detalle_c', 'cristal', 'neumatico_c']);

/** Carga (una sola vez) las texturas comunes. `url(nombre)` da la dirección de cada una. */
export async function cargaTexturas(url, anis = 16) {
  const L = new THREE.TextureLoader(), T = {};
  await Promise.all(TEXTURAS.map(async n => {
    const t = T[n] = await L.loadAsync(url(n)); t.name = n; t.flipY = false; t.wrapS = THREE.RepeatWrapping; t.wrapT = n === 'cristal' ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    t.colorSpace = COLOR.has(n) ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = anis; t.needsUpdate = true;
  }));
  return T;
}

/** Lo que cambia de un coche a otro y no cabe en las propiedades del material: vinilo, capó y techo a contraste, lunas, luces, suciedad y agua. Todos los materiales de un coche comparten este objeto. */
export const uniformes = () => ({
  tWrap: { value: null }, uWrap: { value: 0 }, uPearl: { value: 0 }, uFin: { value: new THREE.Vector4(0, 0, 1, 1.3) }, uSkin: { value: new THREE.Vector4() }, uFit: { value: new THREE.Vector4(1, 0, 1, 1) }, uTonoC: { value: new THREE.Color() }, uTonoT: { value: new THREE.Color() }, uHd: { value: new THREE.Vector4() }, // los nombres y el significado de paint.js; uFin.x: 1, el metal lo pone el acabado (cromo, mate); uFin.w: desde qué altura es techo
  uDirt: { value: 0 }, uMojado: { value: 0 }, uWet: WATER.uWet, uTm: WATER.uTm,
  uLuna: { value: new THREE.Vector4(-1, 0, -1, 0) }, uFranja: { value: 9 }, uCol: { value: new THREE.Color(0, 0, 0) }, uEspejo: { value: 1.9 },       // lunas: opacidad (−1, la de serie) y lámina; parabrisas: lo mismo. Altura de la franja, color y cuánto reflejan
  uTras: { value: new THREE.Vector3() }, uHaz: { value: new THREE.Color(0, 0, 0) } });       // posición, freno y marcha atrás; tono de la tulipa de los faros
// `fab`: dónde estaba el vértice al salir de fábrica (ejes del coche, en 1/8000 m), para que el vinilo y la suciedad vayan pegados a la chapa aunque se arrugue; w: clase de pieza × 4096 + normal. Sin él, la tarjeta lee (0, 0, 0, 1)
const CABEZA_V = `attribute vec4 dano, fab; varying vec3 vDano, vObj, vON; varying float vMetal, vCls; varying vec3 vCoche;
  vec3 deFab(float c) { vec2 e = vec2(floor(c / 64.), mod(c, 64.)) / 31. - 1.; vec3 n = vec3(e, 1. - abs(e.x) - abs(e.y)); float t = max(-n.z, 0.); n.x += n.x >= 0. ? -t : t; n.y += n.y >= 0. ? -t : t; return normalize(n); }\n`;
const CUERPO_V = `#include <begin_vertex>
  vDano = dano.xyz; vMetal = dano.w; vCoche = position; vColor.rgb *= vColor.rgb; { bool nada = fab.w == 1. && fab.x == 0. && fab.y == 0. && fab.z == 0.; vec3 p = nada ? position : fab.xyz / 8000., n = nada ? normal : deFab(mod(fab.w, 4096.)); vCls = nada ? 0. : floor(fab.w / 4096.); vObj = vec3(p.z, p.y, -p.x); vON = vec3(n.z, n.y, -n.x); }`;      // el color de vértice viaja en raíz cuadrada para que lo oscuro no salga a escalones. vObj y vON, en los ejes del juego: x delante, z a la derecha
const CABEZA_F = `varying vec3 vObj, vON; varying float vCls; uniform float uDirt, uMojado, uWet, uTm; float gDirt = 0.; ${H31} uniform vec4 uFit; ${BEADS}
  // polvo: bajos, detrás de las ruedas y la zaga
  float polvo(float k) { vec3 D = vec3((vObj.x - uFit.y) * uFit.x, vObj.y * uFit.z, vObj.z); float n = h31(floor(vObj * 700.)) * .12 + .5 * (sin(vObj.x * 9. + 2. * sin(vObj.y * 13.)) * sin(vObj.z * 8. + vObj.y * 17.) * .5 + .5), lo = smoothstep(.74, .16, D.y), sp = smoothstep(.34, .0, abs(abs(D.x + .10) - 1.22 + .28)) * smoothstep(.80, .30, D.y), bk = smoothstep(-1.55, -1.85, D.x) * .75; return clamp(uDirt * (.16 + 1.1 * lo + .9 * sp + bk) * (.45 + .8 * n), 0., .86) * k; }
  varying vec3 vDano; varying float vMetal; varying vec3 vCoche; uniform sampler2D tDesgaste; float gPelado = 0., gSucio = 0.;
  float gSol(vec3 c) { return smoothstep(0., .02, max(c.r, max(c.g, c.b))); }
  float h3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  // teselas irregulares: x = distancia a la grieta, y = número de la tesela
  vec2 teselas(vec2 u) { vec2 i = floor(u), f = fract(u); float a = 9., b = 9., id = 0.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y); vec3 c = vec3(i + g, 5.) + 64.; vec2 d = g + vec2(h3(c), h3(c + 17.)) - f; float r = dot(d, d); if (r < a) { b = a; a = r; id = h3(c + 31.); } else if (r < b) b = r; } return vec2(sqrt(b) - sqrt(a), id); }\n`;
// pintura: roces, desconchones con canto hasta la imprimación, chapa vista y polvo. Las coordenadas de la pintura van en metros / 0,12
// alfa del color de vértice en la pintura: 255, la del coche; 250, color propio (accesorios); 249, fibra
const PINTURA = `
  { float al = floor(vColor.a * 255. + .5), suya = step(abs(al - 250.), .5), fibra = step(abs(al - 249.), .5), nv = abs(dot(normalize(vNormal), normalize(vViewPosition))); vec3 n0 = normalize(vON), c = pigment(suya > .5 ? vColor.rgb : diffuse, nv); float resto = 1.;       // mismo pigmento que el coche actual: los colores vivos se oscurecen y el borde cae
    if (uPearl > 0.) c = mix(mix(c, c.gbr, .42) * 1.1 + .02, c, smoothstep(.10, .80, nv));
    if (suya + fibra < .5) { float h = uSkin.x > .5 ? step(abs(vCls - 1.), .5) : 0., r = uSkin.y > .5 ? roofAt(vObj, n0) * step(abs(vCls - 2.), .5) : 0., k = max(h, r), s = h > r ? uSkin.x : uSkin.y;
      if (k > 0.) { gCarb = s > 1.5 && s < 2.5 ? k : 0.; c = mix(c, s > 3.5 ? h > r ? uTonoC : uTonoT : s > 2.5 ? vec3(.80) : s > 1.5 ? weave(vObj, n0, gBend) : vec3(.010), k); resto = 1. - k; }
      #ifdef VINILO // tambien en las franjas y el segundo tono de serie: vinilo y dorsal van pegados encima
      { vec4 w = wrapAt(vObj, n0); c = c * (1. - w.a) + w.rgb; resto *= 1. - w.a; gCarb *= 1. - w.a; }
      #endif
    } else if (fibra > .5) { c = weave(vObj, n0, gBend); gCarb = 1.; resto = 0.; }
    diffuseColor.rgb = c * (suya + fibra > .5 ? vec3(1.) : vColor.rgb); if (uFin.x < .5) metalnessFactor *= resto; }
  if (uDirt > 0.) { gDirt = polvo(1.); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.215, .172, .125), gDirt); roughnessFactor = mix(roughnessFactor, .92, gDirt); metalnessFactor *= 1. - gDirt; }
  if (vDano.x + vDano.y + vDano.z > .004) {
    vec2 q = vNormalMapUv * .12; vec4 m = texture2D(tDesgaste, q / .60), k = texture2D(tDesgaste, q.yx / .23 + .37), l = texture2D(tDesgaste, q * vec2(.28, 3.1) + .21), l2 = texture2D(tDesgaste, q * vec2(.55, 8.3) + .63);
    float roce = clamp(vDano.x, 0., 1.), arruga = clamp(vDano.y, 0., 1.), golpe = clamp(vDano.z, 0., 1.);
    float raya = (l.g - .5) * .9 + (l2.g - .5) * .55, fino = smoothstep(.30, .85, roce + raya * .9) * smoothstep(.02, .20, roce); fino = max(fino, smoothstep(.12, .6, m.r) * smoothstep(.02, .35, roce));
    float r1 = smoothstep(.0, .07, roce * .80 + raya * .62 - .62), r2 = smoothstep(.0, .06, roce * .74 + raya * .66 - .78);       // rayas largas en el sentido de la marcha
    float racimo = texture2D(tDesgaste, q * .83 + .11).a, salta = max(golpe * .50, arruga * .56) + (k.g - .5) * .16 + (racimo - .5) * .42 + raya * .16 * golpe, a1 = smoothstep(0., .05, salta - (1.02 - m.g * .72)), a2 = smoothstep(0., .06, salta - (1.12 - m.b * .62)) * a1;
    a1 = max(a1, r1); a2 = max(a2, r2);
    vec3 imprima = mix(vec3(.030, .031, .034), vec3(.17, .175, .18), vMetal) * (.8 + .4 * k.g), chapa = mix(vec3(.022, .023, .025), vec3(.50, .49, .47), vMetal) * (.62 + .6 * k.b);
    float mate = smoothstep(.25, .9, max(roce, golpe * .5)) * m.a * .4;
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * .72 + .085, max(fino * .6, mate));
    diffuseColor.rgb = mix(mix(diffuseColor.rgb, imprima, a1), chapa, a2);
    metalnessFactor = mix(metalnessFactor * (1. - a1), .92 * vMetal, a2); roughnessFactor = mix(mix(max(roughnessFactor, .5 * fino), .82, a1), mix(.75, .40, vMetal), a2);
    gSucio = smoothstep(.35, 1., max(roce, max(arruga, golpe)) * .8 + m.a * .45 - .25) * .5; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.055, .047, .038), gSucio); roughnessFactor = mix(roughnessFactor, .9, gSucio);
    gPelado = clamp(max(max(a1, a2), max(fino * .8, max(mate, gSucio))), 0., 1.);
  }`;
// Pintura en dos capas, como la de verdad: el pigmento va debajo del barniz, así que no tiene brillo propio de plástico (era un velo blanco que aclaraba el color); el brillo lo pone el barniz
const LACA = `
  #ifdef USE_CLEARCOAT
  material.clearcoat *= (1. - gPelado) * (1. - gDirt * .92); material.clearcoatF0 = vec3(.066);
  material.specularColor *= 1. - .88 * material.clearcoat; material.specularF90 = mix(1., .30 + .70 * material.metalness, material.clearcoat);
  #endif\n`;
// Escama metálica: laminillas sueltas que dan un destello al sol. Solo de cerca: de lejos cada punto de la pantalla abarca muchas y ya las suma la textura
const ESCAMA = `
  #if NUM_DIR_LIGHTS > 0 && defined(USE_NORMALMAP)
  { vec2 q = vNormalMapUv * 74.; float px = max(length(dFdx(q)), length(dFdy(q))), cerca = 1. - smoothstep(.35, 1.1, px), met = smoothstep(.08, .5, material.metalness) * material.clearcoat * (1. - gCarb);
    if (cerca * met > .01) { vec2 id = floor(q); vec3 c = vec3(id, 3.) + 300.; float a = h3(c) * 6.2831853, k = h3(c + 7.); vec3 H = normalize(directionalLights[0].direction + geometryViewDir); vec3 e1 = normalize(cross(geometryNormal, vec3(.31, .92, .22))), e2 = cross(geometryNormal, e1);
      vec3 nf = normalize(geometryNormal + (e1 * cos(a) + e2 * sin(a)) * k * .34); float d = length(fract(q) - .5); reflectedLight.directSpecular += directionalLights[0].color * gSol(reflectedLight.directDiffuse + reflectedLight.directSpecular) * material.diffuseColor * pow(max(dot(nf, H), 0.), 420.) * smoothstep(.5, .15, d) * (.25 + k) * .9 * cerca * met; } }
  #endif\n`;
// lo hundido (juntas, bajos, huecos) no ve el cielo: tampoco lo refleja. La oclusión viene en el color de los vértices
const HONDO = `
  { float al = floor(vColor.a * 255. + .5), ao = abs(al - 250.) < .5 || abs(al - 249.) < .5 ? 1. : clamp(max(vColor.r, max(vColor.g, vColor.b)), 0., 1.), nv = saturate(dot(geometryNormal, geometryViewDir));
    reflectedLight.indirectSpecular *= computeSpecularOcclusion(nv, ao, material.roughness);
    #ifdef USE_CLEARCOAT
    clearcoatSpecularIndirect *= mix(1., computeSpecularOcclusion(saturate(dot(geometryClearcoatNormal, geometryViewDir)), ao, .30), .85);
    #endif
  }\n`;
// el techo en negro brillo también se pinta en el taller
const TECHO = `
  if (uSkin.y > .5 && abs(vCls - 2.) < .5 && abs(mod(floor(vColor.a * 255. + .5), 64.) - 2.) < .5) { float r = roofAt(vObj, normalize(vON)); vec3 b = vec3(0.); diffuseColor.rgb = mix(diffuseColor.rgb, uSkin.y > 3.5 ? uTonoT : uSkin.y > 2.5 ? vec3(.80) : uSkin.y > 1.5 ? weave(vObj, normalize(vON), b) : vec3(.010), r); }`;
const DETALLE = `
  if (uDirt > 0. && vCls < 6.5) { float d = polvo(.8) * smoothstep(1.1, .5, vObj.y); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.215, .172, .125) * .8, d); roughnessFactor = mix(roughnessFactor, .92, d); metalnessFactor *= 1. - d; }
  if (vDano.x + vDano.y + vDano.z > .004) { vec4 m = texture2D(tDesgaste, vCoche.zy * 1.6 + vCoche.x * .9); float g = clamp(max(vDano.x, max(vDano.y * .8, vDano.z)), 0., 1.), r = smoothstep(.12, .6, m.r) * g;
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * .55 + vec3(.10, .097, .092), r * .7); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.060, .052, .043), smoothstep(.35, 1., g * .8 + m.a * .4) * .5); roughnessFactor = mix(roughnessFactor, .85, max(r, g * .5)); }`;
// Una luna laminada se rompe en telaraña alrededor de cada golpe: el centro molido, rayos de distinto largo, anillos partidos entre rayo y rayo, y cada trozo refleja un poco torcido.
// d: metros desde el golpe, a lo largo del cristal; g: fuerza, que también es lo que han corrido las grietas. Devuelve lo blanco de la grieta, lo velado y lo que se tuerce el reflejo.
const TELARANA = `
  vec4 telarana(vec2 d, float g, float z) {
    float r = length(d), n = 13. + floor(h3(vec3(z, 1., 2.) + 9.) * 8.), a = (atan(d.y, d.x) / 6.2831853 + .5) * n, k = floor(a), fw = max(.0004, length(vec2(fwidth(d.x), fwidth(d.y)))), cerca = 1e3, largo = 0., pasa = 0., t0 = r * 15., q0 = floor(t0), f0 = t0 - q0;
    for (int i = -1; i <= 1; i++) { float s = mod(k + float(i) + n, n), h = h3(vec3(s, z, 7.) + 9.), l = g * (.10 + 1.30 * h * h) + .03, j = mix(h3(vec3(s, q0, z + 21.) + 9.), h3(vec3(s, q0 + 1., z + 21.) + 9.), f0) - .5;       // cada rayo va a quiebros
      float t = abs(a - (k + float(i) + .5 + (h3(vec3(s, z, 13.) + 9.) - .5) * .8 + j * .42 * min(1., r * 9.))) / n * 6.2831853 * r; if (t < cerca) { cerca = t; largo = l; } if (i == 0) pasa = l; }
    float w = .0006 + .0011 * exp(-r * 14.) + fw * .26, aa = fw * .5 + .0002, tenue = clamp(.0036 / fw, .35, 1.);
    float rayo = (1. - smoothstep(w, w + aa, cerca)) * (1. - smoothstep(largo * .80, largo, r)) * mix(.55, 1., exp(-r * 4.));
    float rp = r * cos((fract(a) - .5) * 6.2831853 / n), q = floor(log2(rp / .020) / .50 + .5), hr = h3(vec3(k, q, z) + 9.), R = .020 * exp2(.50 * (q + (hr - .5) * .34)), anillo = (1. - smoothstep(w, w + aa, abs(rp - R))) * step(.26 + .50 * r / (g + .05), h3(vec3(k, q, z + 11.) + 9.)) * (1. - smoothstep(pasa * .55, pasa * .85, r)) * .8;
    vec2 t = teselas(d * 120. + z); float nucleo = .014 + .045 * g, molido = 1. - smoothstep(nucleo * .5, nucleo, r + (t.y - .5) * nucleo * .7), polvo = (1. - smoothstep(.03, .18, t.x)) * molido;
    float dentro = 1. - smoothstep(g * .5, g * .95 + .04, r), blanco = max(max(rayo, anillo) * tenue, max(polvo * .9, molido * (.25 + .5 * t.y)));
    return vec4(blanco, exp(-r * r / (.006 + .035 * g * g)), (vec2(hr, h3(vec3(k, q, z + 5.) + 9.)) - .5) * .26 * dentro * min(1., g * 1.6)); }\n`;
// cristal: z > 0 = luna laminada (parabrisas) que se agrieta y se queda; x > 0 = templado, que se cuartea y salta dejando dientes en la goma. Los golpes del parabrisas, en uGolpe: x hacia la izquierda, alto, fuerza y semilla
const CRISTAL = `
  { float q = vMapUv.y > .5 ? .80 : .30, ser = clamp((diffuseColor.a - q) / (1. - q), 0., 1.); gSer = ser; bool fr = abs(vCls - 3.) < .5; float op = fr ? uLuna.z : uLuna.x, film = fr ? uLuna.w : uLuna.y;       // láminas del taller: el borde serigrafiado se queda
    if (op >= 0.) { diffuseColor.rgb = mix(mix(diffuseColor.rgb, uCol, film), vec3(.008), ser); diffuseColor.a = mix(op, 1., ser); } if (fr) { float b = smoothstep(uFranja - .07, uFranja, vObj.y); diffuseColor.rgb = mix(diffuseColor.rgb, uCol, b * (1. - ser)); diffuseColor.a = max(diffuseColor.a, .86 * b); } }
  { float g = vDano.z, s = vDano.x;
    if (g > .01) { vec4 T = vec4(0.); for (int i = 0; i < 3; i++) { vec4 q = uGolpe[i]; if (q.z > .01) { vec4 w = telarana(vec2(-vObj.z - q.x, (vObj.y - q.y) * 1.9), q.z, q.w); T = vec4(max(T.xy, w.xy), T.zw + w.zw); } }
      gVidrio = vec3(T.z, T.w, 0.); float marco = 1. - smoothstep(0., .5, gSer); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.80, .86, .86), T.x * marco); diffuseColor.a = max(diffuseColor.a, max(T.x * .82, T.y * .30) * marco); roughnessFactor = mix(roughnessFactor, .65, max(T.x, T.y * .6)); }
    if (s > .01) { vec2 p = abs(vNormal.x) > 2. ? vCoche.xy : vec2(vCoche.x + vCoche.z, vCoche.y); vec2 t = teselas(p * 58.), b = teselas(p * 21. + 9.); float borde = vMapUv.y > .5 ? (vMapUv.y - .5) * 2. : vMapUv.y * 2.; if (vCls < .5 && borde > .757 && borde < .98) borde = (borde - .76) * 4.5;
      if (s > .5 && borde > .34 + .5 * b.y * b.y - (s - .5) * .5) discard; float web = 1. - smoothstep(.03, .14, t.x); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.66, .74, .73), web * .85 + .1); diffuseColor.a = max(diffuseColor.a, .30 + .5 * web); roughnessFactor = .5; } }`;
// tulipas de faros y pilotos: grietas y trozos que faltan
const LENTE = `
  { float hi = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), lo = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)), tinte = smoothstep(.15, .5, hi - lo); diffuseColor.rgb *= mix(.12, .42, tinte); diffuseColor.a = mix(diffuseColor.a * .7, max(diffuseColor.a, .74), tinte); { float t2 = smoothstep(.05, .18, hi - lo), atras = step(vObj.x, 0.); gClara = (1. - t2) * atras; gRoja = t2 * atras * step(diffuseColor.g, diffuseColor.r * .15); gCara = (1. - t2) * (1. - atras); } if (vObj.x > 0.) { float a = .45 * max(uHaz.r, max(uHaz.g, uHaz.b)); diffuseColor.rgb = mix(diffuseColor.rgb, uHaz, a); diffuseColor.a = max(diffuseColor.a, a); } }
  if (vDano.z + vDano.y > .02) { float g = clamp(max(vDano.z, vDano.y * .8), 0., 1.); vec2 t = teselas(vec2(vCoche.x * 1.2 + vCoche.z, vCoche.y) * 26.); if (t.y < (g - .22) * 1.35) discard; float w = 1. - smoothstep(.02, .07, t.x); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.75), w * .6); diffuseColor.a = max(diffuseColor.a, w * .65); }`;
// atlas de detalle: el alfa del color de vértice dice qué dibujo toca (255 = las coordenadas ya son las buenas) y las coordenadas van en repeticiones de ese dibujo
const ATLAS = `
  vec2 gX = dFdx(vTes), gY = dFdy(vTes);
  { float d = floor(vColor.a * 255. + .5); vec2 q = vTes; if (d < 254.5) { d = mod(d, 64.); vec2 t = 1. - abs(mod(vTes, 2.) - 1.); q = (vec2(mod(d, 8.), floor(d / 8.)) * 256. + 12. + vec2(t.x, 1. - t.y) * 232.) / 2048.; gX *= 232. / 2048.; gY *= 232. / 2048.; float g = 2048. * max(length(gX), length(gY)); if (g > 10.) { gX *= 10. / g; gY *= 10. / g; } } uvD = q; }`;
// lo mismo para las tulipas y las luces: cuatro dibujos en `lente_n`; x lleva sumado el número de dibujo × 256 (−256: coordenadas ya buenas). Doblarlas vértice a vértice manchaba los triángulos que pisaban un doblez
const ATLAS_LENTE = `
  vec2 gX = dFdx(vTes), gY = dFdy(vTes);
  { float k = floor((vTes.x + 128.) / 256.); if (k < -.5) uvD = vec2(vTes.x + 256., vTes.y); else { vec2 t = .03 + (1. - abs(mod(vec2(vTes.x - 256. * k, vTes.y), 2.) - 1.)) * .94; uvD = .5 * (vec2(mod(k, 2.), floor(k / 2.)) + vec2(t.x, 1. - t.y)); gX *= .47; gY *= .47; } float g = 512. * max(length(gX), length(gY)); if (g > 7.) { gX *= 7. / g; gY *= 7. / g; } }`;
// el dibujo se repite en espejo: la nitidez se elige con las coordenadas sin doblar (si no, en cada doblez salen puntos brillantes) y sin pasar del margen de cada dibujo
const NITIDEZ = [['map_fragment', 'texture2D( map, vMapUv )', 'map'], ['roughnessmap_fragment', 'texture2D( roughnessMap, vRoughnessMapUv )', 'roughnessMap'], ['metalnessmap_fragment', 'texture2D( metalnessMap, vMetalnessMapUv )', 'metalnessMap'], ['normal_fragment_maps', 'texture2D( normalMap, vNormalMapUv )', 'normalMap']];
// una óptica tocada parpadea antes de apagarse del todo
const PARPADEO = `float parpadeo(float d) { float t = floor(uTm * 13.), h = fract(sin(t * 12.9898 + floor(vObj.z * 2.)) * 43758.5453), lento = fract(sin(floor(uTm * 1.7) * 78.233 + floor(vObj.z * 2.)) * 12543.123); return (1. - smoothstep(.24, .42, d)) * mix(1., step(.38, h) * step(.30, lento), smoothstep(.06, .12, d)); }\n`;
const LUZ = `\n  totalEmissiveRadiance *= parpadeo(max(vDano.z, vDano.y * .8));
  #ifdef PILOTO
  totalEmissiveRadiance *= vec3(1., .25, .30);
  totalEmissiveRadiance *= abs(vColor.a * 255. - 252.) < .6 ? uTras.y * 3.2 : max(uTras.x * .8, uTras.y * 3.2);       // la tercera luz solo con el freno
  #endif`;

function dañable(m, tipo, T, U = {}, atlas = false) {
  m.onBeforeCompile = s => {
    s.uniforms.tDesgaste = { value: T.desgaste }; Object.assign(s.uniforms, U, m.userData.golpe ? { uGolpe: m.userData.golpe } : null);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + CABEZA_V).replace('#include <begin_vertex>', CUERPO_V);
    let f = s.fragmentShader.replace('#include <common>', '#include <common>\n' + ({ cristal: 'uniform vec4 uGolpe[3]; uniform vec4 uLuna; uniform float uFranja, uEspejo; uniform vec3 uCol;\n', lente: 'uniform vec3 uTras, uHaz; float gClara = 0., gRoja = 0., gCara = 0.;\n', luz: 'uniform vec3 uTras;\n' }[tipo] ?? '') + (tipo === 'pintura' ? `${CABEZA_F.replace(' uniform vec4 uFit;', '')} ${PIGMENT} float gCarb = 0.; vec3 gBend = vec3(0.);`.replace('// polvo:', () => DRESS + '\n  // polvo:') : tipo === 'detalle' && atlas ? CABEZA_F.replace(' uniform vec4 uFit;', '').replace('// polvo:', () => DRESS + '\n  // polvo:') : CABEZA_F) + (tipo === 'cristal' ? 'vec3 gVidrio = vec3(0.); float gSer = 0.;' + TELARANA : tipo === 'lente' || tipo === 'luz' ? PARPADEO : ''));
    if (tipo === 'detalle' && atlas) { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n varying vec2 vTes;').replace('#include <begin_vertex>', '#include <begin_vertex>\n  vTes = uv;'); f = f.replace('#include <uv_pars_fragment>', '#include <uv_pars_fragment>\n varying vec2 vTes; vec2 uvD;\n#define vMapUv uvD\n#define vNormalMapUv uvD\n#define vRoughnessMapUv uvD\n#define vMetalnessMapUv uvD').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>' + ATLAS); }
    if (tipo === 'lente' || tipo === 'luz') { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n varying vec2 vTes;').replace('#include <begin_vertex>', '#include <begin_vertex>\n  vTes = uv;'); f = f.replace('#include <uv_pars_fragment>', '#include <uv_pars_fragment>\n varying vec2 vTes; vec2 uvD;\n#define vNormalMapUv uvD').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>' + ATLAS_LENTE).replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace(NITIDEZ[3][1], 'textureGrad( normalMap, uvD, gX, gY )')); }
    const tras = '#include <metalnessmap_fragment>';     // aquí ya existen color, rugosidad y metal
    f = f.replace(tras, tras + ({ pintura: PINTURA, detalle: atlas ? TECHO + DETALLE : DETALLE, cristal: CRISTAL, lente: LENTE, luz: '' }[tipo] ?? ''));
    if (tipo === 'detalle' && atlas) for (const [k, de, t] of NITIDEZ) f = f.replace(`#include <${k}>`, THREE.ShaderChunk[k].replace(de, `textureGrad( ${t}, uvD, gX, gY )`));
    if (tipo === 'cristal') f = f.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  if (gVidrio.x != 0. || gVidrio.y != 0.) normal = normalize(normal + (viewMatrix * vec4(0., gVidrio.y, gVidrio.x, 0.)).xyz);');
    if (tipo === 'luz') f = f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>' + LUZ);
    if (tipo === 'pintura') f = f.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n' + LACA).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + ESCAMA).replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + HONDO).replace('#include <clearcoat_normal_fragment_maps>', `#include <clearcoat_normal_fragment_maps>
      #ifdef USE_CLEARCOAT
      if (uWet > .3 && uMojado > .5) { vec3 fw = fwidth(vObj); clearcoatNormal = normalize(clearcoatNormal + (viewMatrix * vec4(beads(max(fw.x, max(fw.y, fw.z))), 0.)).xyz * 1.05 * smoothstep(.3, .7, uWet) * (1. - gDirt)); }
      #endif
      if (gCarb > .01) normal = normalize(normal + (viewMatrix * vec4(gBend, 0.)).xyz * gCarb);`);
    if (tipo === 'lente') f = f.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n  float viva = parpadeo(max(vDano.z, vDano.y * .8)), cara = pow(clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.);      // la tulipa entera se enciende, más vista de frente
    vec2 celda = vec2(vObj.z, vObj.y) * 62.; float fino = clamp(1.4 - 2.2 * max(fwidth(celda.x), fwidth(celda.y)), 0., 1.); celda = abs(fract(celda) - .5) * 2.; float prisma = mix(1., .45 + 1.25 * (1. - celda.x * celda.x) * (1. - celda.y * celda.y), fino);
    totalEmissiveRadiance += viva * (vec3(1., .95, .86) * uTras.z * 1.6 * gClara + vec3(1., .012, .010) * gRoja * prisma * (.55 + .45 * cara) * max(uTras.x * .10, uTras.y * .62) + (max(uHaz.r, uHaz.b) > 0. ? normalize(uHaz) * 1.4 : vec3(1., .97, .90)) * uTras.x * gCara * (.55 + 2.4 * cara * cara));
    diffuseColor.a = max(diffuseColor.a, .75 * min(1., uTras.z) * gClara);`);
    // en lo transparente el reflejo no se apaga con la opacidad: el vidrio limpio refleja igual que el tintado
    if (tipo === 'cristal' || tipo === 'lente') f = f.replace('#include <opaque_fragment>', `{ vec3 espejo = totalSpecular * ${tipo === 'cristal' ? 'uEspejo' : '1.35'}; float aR = clamp(max(espejo.r, max(espejo.g, espejo.b)), 0., 1.), aT = diffuseColor.a + (1. - diffuseColor.a) * aR; outgoingLight = (totalDiffuse * diffuseColor.a + espejo${tipo === 'lente' ? ' + totalEmissiveRadiance' : ''}) / max(aT, .004); diffuseColor.a = aT; }\n#include <opaque_fragment>`);
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'coche3d-' + tipo + (atlas ? '-atlas' : '') + Object.keys(m.defines ?? {}); m.vertexColors = true; return m;
}

const deTodos = new WeakMap();
/** Los materiales iguales para todos los coches: plásticos, telas y metales, y la goma. Con `U`, un juego propio: la suciedad va por coche. */
export function comun(T, U) {
  let C = U ? U.C : deTodos.get(T); if (C) return C; const u = U ?? uniformes();
  C = {
    Detail: dañable(new THREE.MeshStandardMaterial({ name: 'Detail', map: T.detalle_c, normalMap: T.detalle_n, roughnessMap: T.detalle_orm, metalnessMap: T.detalle_orm, roughness: 1, metalness: 1 }), 'detalle', T, u, true),
    Tire: dañable(new THREE.MeshStandardMaterial({ name: 'Tire', map: T.neumatico_c, normalMap: T.neumatico_n, roughness: .88, metalness: 0 }), 'detalle', T, u),
  };
  C.Detail.normalScale.y = C.Tire.normalScale.y = -1; if (U) Object.defineProperty(U, 'C', { value: C }); else deTodos.set(T, C); return C;
}

/** El espejo de un retrovisor rajado: grietas desde un canto y trozos que miran cada uno a un sitio. `m`: su material sano, con o sin imagen. */
export function rajado(m) {
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vEsp;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vEsp = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n varying vec3 vEsp;\n ${CABEZA_F.slice(CABEZA_F.indexOf('float h3('))} float gRaja = 0.; vec2 gTuerce = vec2(0.);`)
      .replace('#include <map_fragment>', `{ vec2 p = vEsp.xy * 13. + 40.; vec2 t = teselas(p + vec2(sin(p.y * 1.3), sin(p.x * 1.1)) * .5), f = teselas(p * 3.7); gRaja = max(1. - smoothstep(.02, .02 + fwidth(p.x) * 1.6 + .02, t.x), (1. - smoothstep(.02, .10, f.x)) * step(.72, t.y)); gTuerce = (vec2(t.y, fract(t.y * 7.3)) - .5) * .16; }\n${THREE.ShaderChunk.map_fragment.replace('texture2D( map, vMapUv )', 'texture2D( map, clamp(vMapUv + gTuerce, .01, .99) )')}\n diffuseColor.rgb = mix(diffuseColor.rgb * .92, vec3(.62, .68, .70), gRaja * .85);`);
  }; m.customProgramCacheKey = () => 'rajado'; return m;
}
let unRajado = null; export const espejoRoto = () => unRajado ||= rajado(new THREE.MeshStandardMaterial({ color: '#aab4b8', metalness: 1, roughness: .10 }));
/** Pintura y plásticos para las piezas del taller, que se hacen al vuelo y pueden tener la cara vuelta: se ven por los dos lados. La pintura comparte el color del coche. */
export function delTaller(paint, def, T, U) {
  const Paint = material(def, T, U), Detail = dañable(new THREE.MeshStandardMaterial({ name: 'Detail', map: T.detalle_c, normalMap: T.detalle_n, roughnessMap: T.detalle_orm, metalnessMap: T.detalle_orm, roughness: 1, metalness: 1 }), 'detalle', T, U, true); Detail.normalScale.y = -1; Paint.side = Detail.side = THREE.DoubleSide; Paint.color = paint.color; return { Paint, Detail };
}
/** Material de un coche a partir de los datos del .glb ({ name, pbrMetallicRoughness, … }). `U`: uniformes del coche. */
export function material(def, T, U) {
  const c = comun(T, U)[def.name]; if (c) return c; U ??= uniformes();
  const p = def.pbrMetallicRoughness, col = new THREE.Color().setRGB(...(p.baseColorFactor ?? [1, 1, 1]).slice(0, 3)), o = { name: def.name, color: col, roughness: p.roughnessFactor, metalness: p.metallicFactor };
  let m, tipo = 'detalle'; const n = def.name;
  if (n.startsWith('Paint') || n === 'Rim') {
    const cc = def.extensions?.KHR_materials_clearcoat ?? (n === 'Rim' ? { clearcoatFactor: .8, clearcoatRoughnessFactor: .07 } : null); tipo = n === 'Rim' ? 'detalle' : 'pintura';
    m = new THREE.MeshPhysicalMaterial({ ...o, normalMap: n === 'Rim' ? T.barniz_n : T.pintura_n, clearcoat: cc?.clearcoatFactor ?? 0, clearcoatRoughness: cc?.clearcoatRoughnessFactor ?? 0, clearcoatNormalMap: cc ? T.barniz_n : null });
    if (cc) m.clearcoatNormalScale.set(.38, -.38); if (cc && m.clearcoatRoughness < .1) m.clearcoatRoughness = n === 'Rim' ? .07 : .035;
  } else if (n === 'Glass') { m = new THREE.MeshStandardMaterial({ ...o, map: T.cristal, transparent: true, side: THREE.DoubleSide, depthWrite: false }); m.userData.golpe = { value: [0, 1, 2].map(() => new THREE.Vector4()) }; return dañable(m, 'cristal', T, U); }
  else if (n === 'Lens') { m = new THREE.MeshStandardMaterial({ ...o, normalMap: T.lente_n, transparent: true, depthWrite: false }); tipo = 'lente'; }
  else { m = new THREE.MeshStandardMaterial({ ...o, normalMap: T.lente_n, emissive: new THREE.Color().setRGB(...(def.extras?.emite ?? [0, 0, 0])), emissiveIntensity: 0 }); tipo = 'luz'; if (n === 'Emissive_Tail') { m.defines = { ...m.defines, PILOTO: 1 }; m.emissiveIntensity = 1; } }
  if (n.startsWith('Paint')) m.defines = { ...m.defines, VINILO: 1 }; const e = def.extras?.normal ?? 1; m.normalScale.set(e, -e); return dañable(m, tipo, T, U);
}
