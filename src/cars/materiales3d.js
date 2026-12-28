// Materiales de los coches modelados en Blender (tools/blender). Todos leen las mismas diez texturas; por coche solo cambian la pintura, la llanta y las luces.
// El daño viaja en el atributo de vértice `dano` (x rozado, y chapa arrugada, z golpe directo o cristal roto): sin él la tarjeta lee ceros, así que un coche
// nuevo y uno golpeado usan el mismo programa y no hay tirón de compilación al chocar.
import * as THREE from 'three';

export const TEXTURAS = ['pintura_n', 'barniz_n', 'detalle_c', 'detalle_orm', 'detalle_n', 'cristal', 'neumatico_c', 'neumatico_n', 'lente_n', 'desgaste'];
const COLOR = new Set(['detalle_c', 'cristal', 'neumatico_c']);

/** Carga (una sola vez) las texturas comunes. `url(nombre)` da la dirección de cada una. */
export async function cargaTexturas(url, anis = 8) {
  const L = new THREE.TextureLoader(), T = {};
  await Promise.all(TEXTURAS.map(async n => {
    const t = T[n] = await L.loadAsync(url(n)); t.name = n; t.flipY = false; t.wrapS = THREE.RepeatWrapping; t.wrapT = n === 'cristal' ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    t.colorSpace = COLOR.has(n) ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = anis; t.needsUpdate = true;
  }));
  return T;
}

const CABEZA_V = 'attribute vec4 dano; varying vec3 vDano; varying float vMetal; varying vec3 vCoche;\n';
const CUERPO_V = '#include <begin_vertex>\n  vDano = dano.xyz; vMetal = dano.w; vCoche = position;\n  vColor.rgb *= vColor.rgb;';      // el color de vértice viaja en raíz cuadrada para que lo oscuro no salga a escalones
const CABEZA_F = `varying vec3 vDano; varying float vMetal; varying vec3 vCoche; uniform sampler2D tDesgaste; float gPelado = 0., gSucio = 0.;
  float h3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  // teselas irregulares: x = distancia a la grieta, y = número de la tesela
  vec2 teselas(vec2 u) { vec2 i = floor(u), f = fract(u); float a = 9., b = 9., id = 0.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y); vec3 c = vec3(i + g, 5.) + 64.; vec2 d = g + vec2(h3(c), h3(c + 17.)) - f; float r = dot(d, d); if (r < a) { b = a; a = r; id = h3(c + 31.); } else if (r < b) b = r; } return vec2(sqrt(b) - sqrt(a), id); }\n`;
// pintura: roces, desconchones con canto hasta la imprimación, chapa vista y polvo. Las coordenadas de la pintura van en metros / 0,12
const PINTURA = `
  { float mx = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), sat = mx > 0. ? 1. - min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)) / mx : 0., nv = abs(dot(normalize(vNormal), normalize(vViewPosition)));      // mismo pigmento que el coche actual: los colores vivos se oscurecen y el borde cae
    diffuseColor.rgb *= (1. - .36 * sat * smoothstep(.05, .4, mx)) * mix(.58, 1., smoothstep(0., .85, nv)); }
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
const DETALLE = `
  if (vDano.x + vDano.y + vDano.z > .004) { vec4 m = texture2D(tDesgaste, vCoche.zy * 1.6 + vCoche.x * .9); float g = clamp(max(vDano.x, max(vDano.y * .8, vDano.z)), 0., 1.), r = smoothstep(.12, .6, m.r) * g;
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * .55 + vec3(.10, .097, .092), r * .7); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.060, .052, .043), smoothstep(.35, 1., g * .8 + m.a * .4) * .5); roughnessFactor = mix(roughnessFactor, .85, max(r, g * .5)); }`;
// cristal: z > 0 = luna laminada (parabrisas) que se agrieta y se queda; x > 0 = templado, que se cuartea y salta dejando dientes en la goma. xy del centro del golpe en uGolpe
const CRISTAL = `
  { float g = vDano.z, s = vDano.x;
    if (g > .01) { vec2 d = vec2(vCoche.x, (vCoche.y - uGolpe.y) * 1.5) - vec2(uGolpe.x, 0.); float r = length(d), a = atan(d.y, d.x), fw = fwidth(r) + .0006;
      float alcance = g * 1.1 + .08, dentro = 1. - smoothstep(alcance * .55, alcance, r + (h3(vec3(floor(a * 6.), 1., 2.)) - .5) * .25);
      float rayo = abs(fract(a * 2.9 + sin(r * 9.) * .10 + h3(vec3(floor(a * 2.9), 3., 1.)) * .3) - .5) * r * 2.1, anillo = abs(fract(r * 6.5 + sin(a * 5.) * .22) - .5) * .30; vec2 t = teselas(d * 34.);
      float web = max((1. - smoothstep(fw, fw * 2.4 + .0015, rayo)) * .9, (1. - smoothstep(fw, fw * 2.4 + .001, anillo)) * step(.42, h3(vec3(floor(a * 3.), floor(r * 6.5), 4.))) * .8) * dentro;
      web = max(web, (1. - smoothstep(.02, .10, t.x)) * (1. - smoothstep(.10, .24 * g + .12, r))); web = max(web, .5 * (1. - smoothstep(.0, .09, r)));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.74, .80, .80), web); diffuseColor.a = max(diffuseColor.a, web * .72); roughnessFactor = mix(roughnessFactor, .7, web); }
    if (s > .01) { vec2 p = abs(vNormal.x) > 2. ? vCoche.xy : vec2(vCoche.x + vCoche.z, vCoche.y); vec2 t = teselas(p * 58.), b = teselas(p * 21. + 9.); float borde = vMapUv.y > .5 ? (vMapUv.y - .5) * 2. : vMapUv.y * 2.;
      if (s > .5 && borde > .34 + .5 * b.y * b.y - (s - .5) * .5) discard; float web = 1. - smoothstep(.03, .14, t.x); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.66, .74, .73), web * .85 + .1); diffuseColor.a = max(diffuseColor.a, .30 + .5 * web); roughnessFactor = .5; } }`;
// tulipas de faros y pilotos: grietas y trozos que faltan
const LENTE = `
  { float hi = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), lo = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)), tinte = smoothstep(.15, .5, hi - lo); diffuseColor.rgb *= mix(.12, .42, tinte); diffuseColor.a = mix(diffuseColor.a * .7, max(diffuseColor.a, .74), tinte); }
  if (vDano.z + vDano.y > .02) { float g = clamp(max(vDano.z, vDano.y * .8), 0., 1.); vec2 t = teselas(vec2(vCoche.x * 1.2 + vCoche.z, vCoche.y) * 26.); if (t.y < (g - .22) * 1.35) discard; float w = 1. - smoothstep(.02, .07, t.x); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.75), w * .6); diffuseColor.a = max(diffuseColor.a, w * .65); }`;
// atlas de detalle: el alfa del color de vértice dice qué dibujo toca (255 = las coordenadas ya son las buenas) y las coordenadas van en repeticiones de ese dibujo
const ATLAS = `
  vec2 gX = dFdx(vTes), gY = dFdy(vTes);
  { float d = floor(vColor.a * 255. + .5); vec2 q = vTes; if (d < 254.5) { vec2 t = 1. - abs(mod(vTes, 2.) - 1.); q = (vec2(mod(d, 8.), floor(d / 8.)) * 256. + 12. + vec2(t.x, 1. - t.y) * 232.) / 2048.; gX *= 232. / 2048.; gY *= 232. / 2048.; float g = 2048. * max(length(gX), length(gY)); if (g > 10.) { gX *= 10. / g; gY *= 10. / g; } } uvD = q; }`;
// el dibujo se repite en espejo: la nitidez se elige con las coordenadas sin doblar (si no, en cada doblez salen puntos brillantes) y sin pasar del margen de cada dibujo
const NITIDEZ = [['map_fragment', 'texture2D( map, vMapUv )', 'map'], ['roughnessmap_fragment', 'texture2D( roughnessMap, vRoughnessMapUv )', 'roughnessMap'], ['metalnessmap_fragment', 'texture2D( metalnessMap, vMetalnessMapUv )', 'metalnessMap'], ['normal_fragment_maps', 'texture2D( normalMap, vNormalMapUv )', 'normalMap']];
const LUZ = `\n  totalEmissiveRadiance *= 1. - smoothstep(.12, .30, max(vDano.z, vDano.y * .8));`;

function dañable(m, tipo, T, U = {}, atlas = false) {
  m.onBeforeCompile = s => {
    s.uniforms.tDesgaste = { value: T.desgaste }; Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + CABEZA_V).replace('#include <begin_vertex>', CUERPO_V);
    let f = s.fragmentShader.replace('#include <common>', '#include <common>\n' + (tipo === 'cristal' ? 'uniform vec2 uGolpe;\n' : '') + CABEZA_F);
    if (tipo === 'detalle' && atlas) { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n varying vec2 vTes;').replace('#include <begin_vertex>', '#include <begin_vertex>\n  vTes = uv;'); f = f.replace('#include <uv_pars_fragment>', '#include <uv_pars_fragment>\n varying vec2 vTes; vec2 uvD;\n#define vMapUv uvD\n#define vNormalMapUv uvD\n#define vRoughnessMapUv uvD\n#define vMetalnessMapUv uvD').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>' + ATLAS); }
    const tras = '#include <metalnessmap_fragment>';     // aquí ya existen color, rugosidad y metal
    f = f.replace(tras, tras + ({ pintura: PINTURA, detalle: DETALLE, cristal: CRISTAL, lente: LENTE, luz: '' }[tipo] ?? ''));
    if (tipo === 'detalle' && atlas) for (const [k, de, t] of NITIDEZ) f = f.replace(`#include <${k}>`, THREE.ShaderChunk[k].replace(de, `textureGrad( ${t}, uvD, gX, gY )`));
    if (tipo === 'luz') f = f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>' + LUZ);
    if (tipo === 'pintura') f = f.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n  #ifdef USE_CLEARCOAT\n material.clearcoat *= 1. - gPelado;\n #endif');
    // en lo transparente el reflejo no se apaga con la opacidad: el vidrio limpio refleja igual que el tintado
    if (tipo === 'cristal' || tipo === 'lente') f = f.replace('#include <opaque_fragment>', `{ vec3 espejo = totalSpecular * ${tipo === 'cristal' ? '1.9' : '1.35'}; float aR = clamp(max(espejo.r, max(espejo.g, espejo.b)), 0., 1.), aT = diffuseColor.a + (1. - diffuseColor.a) * aR; outgoingLight = (totalDiffuse * diffuseColor.a + espejo) / max(aT, .004); diffuseColor.a = aT; }\n#include <opaque_fragment>`);
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'coche3d-' + tipo + (atlas ? '-atlas' : ''); m.vertexColors = true; return m;
}

const comunes = new WeakMap();
/** Los materiales iguales para todos los coches (atlas, goma, lente). */
export function comun(T) {
  let C = comunes.get(T); if (C) return C;
  C = {
    Detail: dañable(new THREE.MeshStandardMaterial({ name: 'Detail', map: T.detalle_c, normalMap: T.detalle_n, roughnessMap: T.detalle_orm, metalnessMap: T.detalle_orm, roughness: 1, metalness: 1 }), 'detalle', T, {}, true),
    Tire: dañable(new THREE.MeshStandardMaterial({ name: 'Tire', map: T.neumatico_c, normalMap: T.neumatico_n, roughness: .88, metalness: 0 }), 'detalle', T),
  };
  C.Detail.normalScale.y = C.Tire.normalScale.y = -1; comunes.set(T, C); return C;
}

/** Material de un coche a partir de los datos del .glb ({ name, pbrMetallicRoughness, … }). */
export function material(def, T) {
  const c = comun(T)[def.name]; if (c) return c;
  const p = def.pbrMetallicRoughness, col = new THREE.Color().setRGB(...(p.baseColorFactor ?? [1, 1, 1]).slice(0, 3)), o = { name: def.name, color: col, roughness: p.roughnessFactor, metalness: p.metallicFactor };
  let m, tipo = 'detalle'; const n = def.name;
  if (n.startsWith('Paint') || n === 'Rim') {
    const cc = def.extensions?.KHR_materials_clearcoat; tipo = n === 'Rim' ? 'detalle' : 'pintura';
    m = new THREE.MeshPhysicalMaterial({ ...o, normalMap: n === 'Rim' ? T.barniz_n : T.pintura_n, clearcoat: cc?.clearcoatFactor ?? 0, clearcoatRoughness: cc?.clearcoatRoughnessFactor ?? 0, clearcoatNormalMap: cc ? T.barniz_n : null });
    if (cc) m.clearcoatNormalScale.set(.6, -.6);
  } else if (n === 'Glass') { m = new THREE.MeshStandardMaterial({ ...o, map: T.cristal, transparent: true, side: THREE.DoubleSide, depthWrite: false }); m.userData.golpe = { value: new THREE.Vector2(0, 1.1) }; return dañable(m, 'cristal', T, { uGolpe: m.userData.golpe }); }
  else if (n === 'Lens') { m = new THREE.MeshStandardMaterial({ ...o, normalMap: T.lente_n, transparent: true, depthWrite: false }); tipo = 'lente'; }
  else { m = new THREE.MeshStandardMaterial({ ...o, normalMap: T.lente_n, emissive: new THREE.Color().setRGB(...(def.extras?.emite ?? [0, 0, 0])), emissiveIntensity: 0 }); tipo = 'luz'; }
  const e = def.extras?.normal ?? 1; m.normalScale.set(e, -e); return dañable(m, tipo, T);
}
