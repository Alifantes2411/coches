// Materiales de la carrocería: pintura con escamas metálicas y barniz, cristales con serigrafía, faros, pilotos y piezas sueltas.
import * as THREE from 'three';
import { LIVE } from '../light.js';
import { PART } from './damage.js';
import { WATER } from '../agua.js';

// relieve a partir de un mapa de alturas; `s` = metros entre negro y blanco
export const RELIEF = `uniform sampler2D tH;
  vec3 relief(vec3 N, vec3 pos, vec2 uv, float s) { vec2 a = dFdx(uv), b = dFdy(uv); float h = texture2D(tH, uv).r, hx = texture2D(tH, uv + a).r - h, hy = texture2D(tH, uv + b).r - h; vec3 sx = dFdx(pos), sy = dFdy(pos), r1 = cross(sy, N), r2 = cross(N, sx); float d = dot(sx, r1); vec3 g = sign(d) * (hx * r1 + hy * r2) * s; return normalize(abs(d) * N - g + N * 1e-12); }`;
// pigmento: los colores vivos absorben más de lo que dice la muestra, y de canto la luz atraviesa más capa y sale más hondo
export const PIGMENT = 'vec3 pigment(vec3 c, float nv) { float mx = max(c.r, max(c.g, c.b)), sat = mx > 0. ? 1. - min(c.r, min(c.g, c.b)) / mx : 0.; return c * (1. - .36 * sat * smoothstep(.05, .4, mx)) * (1. - .07 * smoothstep(.05, .45, mx)) * mix(.58, 1., smoothstep(0., .85, nv)) * mix(.56, 1., smoothstep(.10, .90, nv)); }'; // el color se oscurece al ponerse de canto: es lo que da volumen a la chapa
// aspecto del taller de tuning: vinilo proyectado (tres tiras: costados y desarrollo de morro a zaga, medidas en vinilos.js), fibra de carbono, capó y techo de otro tono, y acabado
export const DRESS = `uniform sampler2D tWrap; uniform float uWrap, uPearl; uniform vec4 uFin, uHd, uSkin, uFit; uniform vec3 uTonoC, uTonoT;
  vec4 wrapAt(vec3 p, vec3 n) { if (uWrap < .5) return vec4(0.); p = vec3((p.x - uFit.y) * uFit.x, p.y * uFit.z, p.z * uFit.w); vec3 a = abs(n); float s = p.x + sign(p.x) * smoothstep(.9, 1.4, abs(p.x)) * (1. - p.y) * .9; vec2 q = vec2((s + 2.75) / 5.5, (.5 - p.z / 1.8) / 3.), c = vec2((p.x + 2.2) / 4.4, (n.z > 0. ? .6667 : .3333) + clamp(p.y / 1.5, .004, .996) / 3.), k = vec2(p.x / 4.4, p.y / 4.5), g = dFdx(q), h = dFdy(q), i = dFdx(k), j = dFdy(k); return a.z > max(a.x, a.y) * .92 ? textureGrad(tWrap, c, i, j) : textureGrad(tWrap, q, g, h); }
  // sarga 2x2 de mechones de 6 mm: cada mechón coge la luz según hacia dónde va
  vec3 weave(vec3 p, vec3 n, inout vec3 bend) { vec3 a = abs(n); vec2 q = (a.y > max(a.x, a.z) ? p.xz : a.z > a.x ? p.xy : p.zy) / .0060; vec2 i = floor(q), f = fract(q) - .5; float w = max(fwidth(q.x), fwidth(q.y)), k = 1. - smoothstep(.25, .9, w), o = step(1.5, mod(i.x + i.y, 4.)), c = o > .5 ? f.x : f.y; bend = (o > .5 ? vec3(c, 0., .10) : vec3(.10, 0., c)) * .55 * k; return vec3(.021, .022, .025) * mix(1.25, (.55 + 1.5 * o) * (1.15 - 1.6 * c * c), k); }
  float hoodAt(vec3 p) { float z = abs(p.z), x0 = uSkin.z, xm = uSkin.w, h = p.x < xm ? mix(uHd.x, uHd.y, clamp((p.x - x0) / (xm - x0), 0., 1.)) : mix(uHd.y, uHd.z, clamp((p.x - xm) / .33, 0., 1.)), e = min(min(h - z, p.x - x0 + .33 * z * z), p.y - uHd.w); return clamp(e / max(fwidth(e), 1e-4) + .5, 0., 1.); }
  float roofAt(vec3 p, vec3 n) { return smoothstep(.45, .60, n.y) * step(uFin.w, p.y); }`;
export const H31 = 'float h31(vec3 p){ p = fract(p * vec3(.1031,.1030,.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }';

// gotas sobre el barniz: perlas en lo alto, regueros que bajan en los costados; devuelve la inclinación de la superficie en ejes del coche
export const BEADS = `vec3 beads(float px) { vec3 n = normalize(vON), a = abs(n); bool top = a.y > .62; float cell = top ? .017 : .024, near = 1. - smoothstep(.10, .42, px / cell); if (near <= 0.) return vec3(0.);
          vec3 e1 = a.y > max(a.x, a.z) || a.z > a.x ? vec3(1., 0., 0.) : vec3(0., 0., 1.), e2 = top ? vec3(0., 0., 1.) : vec3(0., 1., 0.); if (top) e1 = vec3(1., 0., 0.); vec2 q = vec2(dot(vObj, e1), dot(vObj, e2)) / cell; if (!top) { float c = floor(q.x); q.y = q.y * .42 + uTm * (.25 + .9 * h31(vec3(c, 3., 1.))) * step(.62, h31(vec3(c, 9., 2.))); }
          vec2 id = floor(q), f = fract(q) - .5; float r = h31(vec3(id, 5.)); if (r < .34) return vec3(0.); vec2 j = (vec2(h31(vec3(id, 11.)), h31(vec3(id, 17.))) - .5) * .42; float R = .13 + .24 * fract(r * 7.3), d = length(f - j) / R; if (d > 1.) return vec3(0.); vec2 g = (f - j) / R * smoothstep(1., .72, d); return (e1 * g.x + e2 * g.y) * near; }`;

// ---------- reflejo en vivo: el coche enfocado sustituye el entorno fijo por el cubo que se refresca a cada fotograma ----------
const LIVEDEF = `uniform samplerCube uLive; uniform float uLiveK, uMine;
  vec3 liveRad(vec3 V, vec3 N, float lod, vec3 e) { if (uLiveK * uMine < .5) return e; vec3 r = inverseTransformDirection(reflect(-V, N), viewMatrix), a = dFdx(r), b = dFdy(r); float l = .5 * log2(max(dot(a, a), dot(b, b)) * 104000. + 1e-6); return textureLod(uLive, r, max(l, max(lod, 1.5))).rgb; }`;
/** El material refleja el cubo en vivo cuando su coche es el enfocado. `base`: también en la capa de debajo del barniz. */
export function lively(m, mine, base = true) {
  const before = m.onBeforeCompile, key = m.customProgramCacheKey.call(m); m.onBeforeCompile = (s, r) => {
    before.call(m, s, r); Object.assign(s.uniforms, LIVE, { uMine: mine }); let c = THREE.ShaderChunk.lights_fragment_maps.replace(/clearcoatRadiance \+= (getIBLRadiance\([^;]*\));/, 'clearcoatRadiance += liveRad(geometryViewDir, geometryClearcoatNormal, 0., $1);'); if (base) c = c.replace('radiance += iblRadiance;', 'radiance += material.roughness < .3 ? liveRad(geometryViewDir, geometryNormal, material.roughness * 14. + 1., iblRadiance) : iblRadiance;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + LIVEDEF).replace('#include <lights_fragment_maps>', c);
  }; m.customProgramCacheKey = () => key + 'viva' + base; return m;
}

/** Cuánto metal lleva la pintura: los rojos, amarillos, naranjas y blancos de utilitario son lisos; azules, verdes, grises y negros, metalizados. */
export function flakeOf(color) { const h = {}; new THREE.Color(color).getHSL(h, THREE.SRGBColorSpace); if (h.s < .14) return h.l > .82 ? .05 : h.l < .12 ? .35 : .85; const d = Math.abs(((h.h * 360 + 180) % 360) - 180); return h.l > .85 ? .05 : d < 62 ? .06 : d > 150 || (h.h > .25 && h.h < .75) ? .72 : .4; }

/** Fondo del faro. `clear`: 1, reflector claro de aluminio (el cristal liso lo enseña entero); 0, máscara oscura. */
export function bucketMaterial(maps, wall = '#d3d8dc', clear = 1) {
  const m = new THREE.MeshStandardMaterial({ color: '#fff', roughness: .3, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 1.25 }); m.defines = { USE_UV: '' };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, { tDetail: { value: maps.detail }, tAux: { value: maps.aux }, tH: { value: maps.height }, uWall: { value: new THREE.Color(wall) }, uClear: { value: clear } });
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uWall; uniform float uClear; uniform sampler2D tDetail, tAux; vec4 gDet, gAux; float gIn;' + RELIEF)
      .replace('#include <map_fragment>', 'gDet = texture2D(tDetail, vUv); gAux = texture2D(tAux, vUv); gIn = smoothstep(.3, .7, gAux.r); diffuseColor.rgb = mix(uWall, gDet.rgb, gIn);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(.4, .20, uClear), gAux.g, gIn);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(mix(.6, .88, uClear), gAux.a, gIn);')
      .replace('#include <normal_fragment_maps>', 'normal = relief(normal, -vViewPosition, vUv, .012);'); };
  m.customProgramCacheKey = () => 'bucket'; return m;
}

/** Uniformes de pintura de un coche: los comparten la carrocería y las piezas que se le sueltan. */
export const paintUniforms = maps => ({ tDetail: { value: maps.detail }, tAux: { value: maps.aux }, tH: { value: maps.height }, uBrake: { value: 0 }, uRev: { value: 0 }, uPos: { value: 0 }, uFlake: { value: 0 }, uInside: { value: .35 }, uRoof: { value: new THREE.Vector3(.4, .4, .4) }, uBelt: { value: 1 }, uDirt: { value: 0 }, uMojado: { value: 0 }, uAla: { value: 0 }, ...dressUniforms() });
// uFin: rugosidad y metal de la pintura (negativo, los suyos), barniz y altura desde la que es techo. uSkin: capó y techo (0 pintura, 1 negro, 2 carbono, 3 blanco) y dónde empieza el capó
const dressUniforms = () => ({ tWrap: { value: null }, uWrap: { value: 0 }, uPearl: { value: 0 }, uFin: { value: new THREE.Vector4(-1, -1, 1, 1.3) }, uSkin: { value: new THREE.Vector4(0, 0, .9, 1.35) }, uFit: { value: new THREE.Vector4(1, 0, 1, 1) }, uTonoC: { value: new THREE.Color() }, uTonoT: { value: new THREE.Color() }, uHd: { value: new THREE.Vector4(.6, .6, .5, .7) } });
// en las carrocerías de artista cada vértice trae su color, su acabado y su pieza: se leen de ahí y no del atlas, y las piezas se sueltan por sus juntas
const EXT = [['texture2D(tDetail, vUv)', 'vec4(vC, vM.z)'], ['texture2D(tAux, vUv)', 'vec4(0., vM.x, vM.w, vM.y)'], ['if (gl_FrontFacing) normal = relief(normal, -vViewPosition, vUv, .012);', ''], ['hoodAt(vObj) : 0.', 'step(abs(vP - 3.), .5) : 0.'],
  ['//GOLPE-CORTE', 'if (uAla > .5 && vP > 5.5) discard; if (uOn > 0.) { if (uPart > .5) { if (abs(vP - uPart) > .5) discard; } else if (vP > .5 && vP < 3.5 && (vP < 1.5 ? uLoose.x : vP < 2.5 ? uLoose.y : uLoose.z) > 0.) discard; }']];
export function paintMaterial(u, color, part = 0, ext = 0) {
  const m = new THREE.MeshPhysicalMaterial({ color, metalness: 0, roughness: .42, clearcoat: 1, clearcoatRoughness: .02, specularIntensity: .35, side: THREE.DoubleSide, alphaTest: .5, alphaToCoverage: true });
  m.userData.u = u; m.defines = { ...m.defines, USE_UV: '' };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u, { uPart: { value: part }, uWet: WATER.uWet, uTm: WATER.uTm });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj, vON, vEye;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position; vON = normal;').replace('#include <project_vertex>', '#include <project_vertex>\nvEye = - mvPosition.xyz * mat3( modelViewMatrix );');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D tDetail, tAux; uniform float uBrake, uRev, uPos, uFlake, uInside, uBelt, uDirt, uPart; uniform vec3 uRoof; uniform float uWet, uTm, uMojado; varying vec3 vObj, vON, vEye; vec4 gDet, gAux; float gPaint, gLens = 0., gRefl = 0., gDirt = 0., gFlake, gCarb = 0.; vec3 gBend = vec3(0.); ${H31} ${PIGMENT} ${DRESS} ${RELIEF}
        ${BEADS}
        // fondo del piloto visto a través de la tulipa: rejilla de prismas a 3 cm de profundidad, con el paralaje de la refracción
        float prism(vec3 V, vec3 n) { vec3 r = refract(-V, n, .67); vec3 q = vObj + r * (.028 / max(.38, -dot(r, n))); vec2 u = vec2(q.z * 1.0 - sign(vObj.z) * q.x * .85, q.y) / .0082, f = fract(u) - .5; vec2 id = floor(u); float e = max(abs(f.x), abs(f.y)), w = max(fwidth(u.x), fwidth(u.y)), k = 1. - smoothstep(.25, .7, w);
          float b = .13 + 1.25 * pow(clamp(.50 + f.y * .95 + f.x * .45 * sin(id.x * 2.1 + id.y) + r.y * .35, 0., 1.), 2.4); b *= mix(1., smoothstep(.50, .42, e) * .45 + .55, k); return mix(.46, b, k); }`)
      .replace('#include <map_fragment>', `gDet = texture2D(tDetail, vUv); gAux = texture2D(tAux, vUv); gPaint = gDet.a; if (!gl_FrontFacing) gPaint = 0.;
        gFlake = uFlake; { vec3 n = normalize(vON); float nv = abs(dot(normalize(vEye), n)); vec3 c = pigment(diffuseColor.rgb, nv); if (uPearl > 0.) { c = mix(mix(c, c.gbr, .42) * 1.1 + .02, c, smoothstep(.10, .80, nv)); gFlake = 1.; }
          if (gPaint > .01) { float h = uSkin.x > .5 ? hoodAt(vObj) : 0., r = uSkin.y > .5 ? roofAt(vObj, n) : 0., k = max(h, r), s = h > r ? uSkin.x : uSkin.y; if (k > 0.) { gCarb = s > 1.5 && s < 2.5 ? k : 0.; c = mix(c, s > 3.5 ? h > r ? uTonoC : uTonoT : s > 2.5 ? vec3(.80) : s > 1.5 ? weave(vObj, n, gBend) : vec3(.010), k); gFlake *= 1. - k; } vec4 w = wrapAt(vObj, n); c = c * (1. - w.a) + w.rgb; gFlake *= 1. - w.a; gCarb *= 1. - w.a; } diffuseColor.rgb = mix(gDet.rgb, c, gPaint); }
        diffuseColor.a = 1. - gAux.r; //GOLPE-CORTE
        if (gl_FrontFacing) { gLens = (1. - gPaint) * (1. - smoothstep(.085, .15, gAux.g)) * (1. - gAux.r) * step(vObj.x, 0.); if (gLens > .01) { gRefl = prism(normalize(vEye), normalize(vON)); diffuseColor.rgb *= mix(1., gRefl * 1.9, gLens); } }
        else diffuseColor.rgb = mix(vec3(.030, .032, .036), uRoof * (.93 + .14 * h31(floor(vObj * 1400.))), smoothstep(uBelt, uBelt + .05, vObj.y)) * mix(.5, 1., uInside);`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = gl_FrontFacing ? mix(gAux.g, uFin.x < 0. ? mix(.46, .34, gFlake) : uFin.x, gPaint) : .95;`)
      .replace('#include <metalnessmap_fragment>', `float metalnessFactor = gl_FrontFacing ? mix(gAux.a, uFin.y < 0. ? .78 * gFlake : uFin.y, gPaint) : 0.;
        //GOLPE-PINTURA
        if (gl_FrontFacing && uDirt > 0.) { // polvo: bajos, detrás de las ruedas y la zaga
          vec3 D = vec3((vObj.x - uFit.y) * uFit.x, vObj.y * uFit.z, vObj.z); float n = h31(floor(vObj * 700.)) * .12 + .5 * (sin(vObj.x * 9. + 2. * sin(vObj.y * 13.)) * sin(vObj.z * 8. + vObj.y * 17.) * .5 + .5), lo = smoothstep(.74, .16, D.y), sp = smoothstep(.34, .0, abs(abs(D.x + .10) - 1.22 + .28)) * smoothstep(.80, .30, D.y), bk = smoothstep(-1.55, -1.85, D.x) * .75;
          gDirt = clamp(uDirt * (.16 + 1.1 * lo + .9 * sp + bk) * (.45 + .8 * n), 0., .86); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.215, .172, .125), gDirt); roughnessFactor = mix(roughnessFactor, .92, gDirt); metalnessFactor *= 1. - gDirt; }`)
      .replace('#include <normal_fragment_maps>', 'if (gl_FrontFacing) normal = relief(normal, -vViewPosition, vUv, .012); //GOLPE-NORMAL')
      .replace('#include <clearcoat_normal_fragment_begin>', `vec3 clearcoatNormal = normal;
        { vec3 fw = fwidth(vObj); float px = max(fw.x, max(fw.y, fw.z)); float op = clamp(1.5 - px * 900., 0., 1.) * gPaint; // piel de naranja del barniz
          if (op > 0.) clearcoatNormal = normalize(clearcoatNormal + (viewMatrix * vec4(sin(vObj.yzx * 640. + 2.6 * sin(vObj.zxy * 230.)), 0.)).xyz * .0020 * op);
          if (uWet > .3 && uMojado > .5 && gl_FrontFacing) clearcoatNormal = normalize(clearcoatNormal + (viewMatrix * vec4(beads(px), 0.)).xyz * 1.05 * smoothstep(.3, .7, uWet) * (1. - gDirt));
          if (gCarb > .01) normal = normalize(normal + (viewMatrix * vec4(gBend, 0.)).xyz * gCarb); if (gPaint * gFlake > .02 && uFin.y < .5 && gl_FrontFacing) { float lod = max(0., ceil(log2(px * 1.25 / .0004))), c = .0004 * exp2(lod); vec3 id = floor(vObj / c); normal = normalize(normal + (vec3(h31(id), h31(id + 7.1), h31(id + 13.7)) - .5) * .46 * exp2(-lod * .72) * gFlake * gPaint); } }`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        material.clearcoatF0 = vec3(.066); material.clearcoat *= gl_FrontFacing ? max(gPaint * uFin.z, 1. - smoothstep(.10, .16, gAux.g)) * (1. - gDirt * .92) : 0.; material.specularColor *= 1. - .88 * material.clearcoat; material.specularF90 = mix(1., .30 + .70 * material.metalness, material.clearcoat); // el pigmento va debajo del barniz y no tiene brillo de plástico propio
        { float v = sin(vObj.x * 5.3 + 2.1 * sin(vObj.z * 4.1 + vObj.y * 3.)) * sin(vObj.y * 7.7 + 1.7 * sin(vObj.x * 3.3)) * .5 + .5; material.clearcoatRoughness = clamp(material.clearcoatRoughness + .045 * v * v * (1. - .8 * uWet * uMojado), .02, 1.); } /* el barniz no brilla igual en toda la chapa: lavados y ceras */ //GOLPE-BARNIZ`)
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += gDet.rgb * gAux.b * (uBrake * 5.2 + uPos * .85 + .02) * (.10 + 2.1 * gRefl * gRefl) * (gl_FrontFacing ? 1. : 0.) + vec3(1., .95, .86) * uRev * 4.5 * gLens * smoothstep(.30, .55, min(gDet.r, min(gDet.g, gDet.b))) * (.35 + gRefl * 1.7); /* la luz de marcha atrás es la tulipa blanca */ //GOLPE-LUZ`)
      .replace('#include <opaque_fragment>', `if (!gl_FrontFacing) outgoingLight = min(outgoingLight * .62, vec3(.75));
        #include <opaque_fragment>`);
  };
  if (ext) { const b = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { b(s, r); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aC; attribute vec4 aM; attribute float aP; varying vec3 vC; varying vec4 vM; varying float vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvC = aC * aC; vM = aM; vP = aP;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vC; varying vec4 vM; varying float vP; uniform float uAla;'); for (const [a, c] of EXT) s.fragmentShader = s.fragmentShader.replace(a, c); }; }
  m.customProgramCacheKey = () => 'paint13' + (ext ? 'x' : ''); return m;
}
// sombra con los huecos de los cristales
// Desde fuera, los cristales dejan pasar la mitad del sol (trama fina que la sombra suaviza); desde dentro, todo.
export function cutDepth(maps) { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), clear = m.userData.clear = { value: 0 }; m.defines = { USE_UV: '' }; m.onBeforeCompile = s => { s.uniforms.tAux = { value: maps.aux }; s.uniforms.uClear = clear; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tAux; uniform float uClear;').replace('#include <map_fragment>', '#include <map_fragment>\n if (texture2D(tAux, vUv).r > .5 && (uClear > .5 || fract(dot(floor(gl_FragCoord.xy), vec2(.5))) < .25)) discard;'); }; m.customProgramCacheKey = () => 'cutdepth'; return m; }

/** Cristal: borde negro cerámico con puntos en parabrisas y luneta, goma en los laterales e hilos térmicos detrás. `lamp`: tulipa del faro. */
export function glassMaterial(maps, tint, k = 1, lamp = 0, mid = [0, -.9]) { // mid: delante de aquí es parabrisas; detrás de lo segundo, luneta
  const m = new THREE.MeshPhysicalMaterial({ color: '#000', roughness: .02, metalness: 0, specularIntensity: 1, ior: 1.55, alphaTest: .03, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  m.userData.u = { tAux: { value: maps.aux }, uTint: { value: tint }, uSpec: { value: k }, uLamp: { value: lamp }, uMid: { value: mid }, uCol: { value: new THREE.Color(0, 0, 0) }, uWi: { value: new THREE.Vector4(tint, 0, 9, 0) } }; /* uWi, parabrisas: opacidad, cuánto lleva del tinte, altura de la franja y si las otras lunas van teñidas */ m.defines = { ...m.defines, USE_UV: '' };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, m.userData.u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj, vON;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position; vON = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tAux; uniform float uTint, uSpec, uLamp; uniform vec4 uWi; uniform vec2 uMid; uniform vec3 uCol; varying vec3 vObj, vON; float gEdge;')
      .replace('#include <map_fragment>', `diffuseColor.a = texture2D(tAux, vUv).r; { vec2 e = vUv * 4.1, o = vec2(.0013); if (e.y > 1.6 && e.y < 2.5) e.y = max(e.y, 1.73); else if (e.y > 2.5) e.x = max(e.x, e.x > 1. ? 1.13 : .13); e /= 4.1; /* el atlas guarda media luna: junto al eje se lee un poco más afuera */ gEdge = .25 * (textureLod(tAux, e + o, 3.4).r + textureLod(tAux, e - o, 3.4).r + textureLod(tAux, e + vec2(o.x, -o.y), 3.4).r + textureLod(tAux, e - vec2(o.x, -o.y), 3.4).r); }`)
      .replace('#include <opaque_fragment>', `float gA = uTint; vec3 gC = vec3(0.);
        if (uLamp < .5) { vec3 n = normalize(vON); bool fr = vObj.x > uMid.x && abs(n.z) < .62, rr = vObj.x < uMid.y && n.x < -.30; float film = fr ? uWi.y : uWi.w; if (fr) { gA = uWi.x; float b = smoothstep(uWi.z - .07, uWi.z, vObj.y); gA = mix(gA, .86, b); film = max(film, b); } gC = uCol * irradiance * .50 * gA * film; float px = fwidth(vObj.y) + fwidth(vObj.z);
          if ((fr || rr) && uSpec < .5) gA = max(gA, 1. - smoothstep(.775, .775 + .05, gEdge)); else if (fr || rr) { vec2 g = vec2(vObj.z, vObj.y * (fr ? 1.75 : 1.15)) / .0046; g.x += .5 * step(.5, fract(g.y * .5)); float far = smoothstep(.0034, .0013, px), r = mix(.62, .12, smoothstep(.80, .985, gEdge)), dot = smoothstep(r + .08, r - .08, length(fract(g) - .5)); gA = max(gA, max(1. - smoothstep(.775, .795, gEdge), mix(1. - smoothstep(.78, .98, gEdge), dot, far) * (1. - smoothstep(.975, .985, gEdge)))); }
          else gA = max(gA, 1. - smoothstep(.60, .68, gEdge));
          if (rr && gEdge > .97) { float y = vObj.y / .031, w = abs(fract(y) - .5) * .031, a = 1. - smoothstep(.0004, .0004 + px * .6 + .0002, w); a *= clamp(.0010 / (px + .0006), 0., 1.); gA = max(gA, a * .75); gC += vec3(.030, .014, .008) * a; } }
        else gA = max(gA, .85 * (1. - smoothstep(.54, .62, gEdge)));
        gl_FragColor = vec4(gC + min(outgoingLight * uSpec, vec3(9.)), gA);`);
  };
  m.customProgramCacheKey = () => 'glass5'; return m;
}

// ---------- piezas sueltas de un coche: una sola malla; color, brillo y metal van en cada vértice ----------
/** Junta geometrías `[geo, {color, rough, metal, paint, part}]` ordenadas por pieza y devuelve {geo, range(parte)}. */
export function pack(list) {
  const L = list.map(([g, o]) => { g = g.index ? g.toNonIndexed() : g; if (!g.attributes.normal) g.computeVertexNormals(); return [g, o]; }).sort((a, b) => (a[1].part || 0) - (b[1].part || 0)); let n = 0; for (const [g] of L) n += g.attributes.position.count;
  const P = new Float32Array(n * 3), N = new Int8Array(n * 3), C = new Uint8Array(n * 3), M = new Uint8Array(n * 4), range = {}; let i = 0; const c = new THREE.Color();
  for (const [g, o] of L) { const k = g.attributes.position.count, na = g.attributes.normal; P.set(g.attributes.position.array, i * 3); for (let q = 0; q < k * 3; q++) N[i * 3 + q] = Math.round(Math.max(-1, Math.min(1, na.array[q])) * 127); c.set(o.color || '#000'); const r = [c.r, c.g, c.b].map(v => Math.round(Math.sqrt(v) * 255)), a = [o.rough ?? .6, o.metal || 0, o.paint ? 1 : 0, o.carbon ? 1 : 0].map(v => Math.round(v * 255)); for (let q = 0; q < k; q++) { C.set(r, (i + q) * 3); M.set(a, (i + q) * 4); } const p = o.part || 0; (range[p] ||= [i, 0])[1] += k; i += k; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3, true)); geo.setAttribute('aC', new THREE.BufferAttribute(C, 3, true)); geo.setAttribute('aM', new THREE.BufferAttribute(M, 4, true));
  return { geo, range };
}
/** Trozo [inicio, cuántos] de una malla, compartiendo sus datos. */
export function slice(geo, range) { if (!range) return null; const g = new THREE.BufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setIndex(geo.index); g.setDrawRange(...range); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 3); return g; }
/** Versión de lejos: funde los vértices vecinos de igual color y orientación en celdas de `cell` metros y comparte los datos con la original. */
export function coarse(geo, cell) {
  const P = geo.attributes.position.array, N = geo.attributes.normal.array, C = geo.attributes.aC.array, n = P.length / 3, seen = new Map(), id = new Uint32Array(n), I = [], q = v => Math.round(v / cell) + 512;
  for (let i = 0; i < n; i++) { const j = i * 3, k = ((q(P[j]) * 1024 + q(P[j + 1])) * 1024 + q(P[j + 2])) * 128 + (N[j] > 0 ? 1 : 0) + (N[j + 1] > 0 ? 2 : 0) + (N[j + 2] > 0 ? 4 : 0) + (C[j] * 7 + C[j + 1] * 3 + C[j + 2] & 15) * 8; let r = seen.get(k); if (r === undefined) seen.set(k, r = i); id[i] = r; }
  for (let i = 0; i < n; i += 3) { const a = id[i], b = id[i + 1], c = id[i + 2]; if (a !== b && b !== c && a !== c) I.push(a, b, c); }
  const g = new THREE.BufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setIndex(I); return g;
}
const NODRESS = dressUniforms();
/** Material de esas mallas. `u`: uniformes de pintura del coche (color, suciedad); `extra`: código tras calcular el color. */
export function packMaterial(u, extra = '') {
  const m = new THREE.MeshPhysicalMaterial({ color: '#fff', roughness: .5, clearcoat: 1, clearcoatRoughness: .03, side: THREE.DoubleSide });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u.uFin ? u : { ...NODRESS, ...u });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aC; attribute vec4 aM; varying vec3 vC, vObj, vPN; varying vec4 vM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvC = aC * aC; vM = aM; vObj = position; vPN = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uFlake, uDirt; varying vec3 vC, vObj, vPN; varying vec4 vM; vec3 gBend = vec3(0.); ${H31} ${PIGMENT} ${DRESS}`)
      .replace('#include <map_fragment>', `float pk = step(.5, vM.z); float fk = uFlake, cb = ${extra ? '0.' : 'step(.5, vM.w)'}; { vec3 pc = vec3(0.), pn = normalize(vPN); if (pk > .5) { float nv = abs(dot(normalize(vViewPosition), normalize(vNormal))); pc = pigment(diffuseColor.rgb, nv); if (uPearl > 0.) { pc = mix(mix(pc, pc.gbr, .42) * 1.1 + .02, pc, smoothstep(.10, .80, nv)); fk = 1.; } if (uSkin.x > .5) { float h = hoodAt(vObj); pc = mix(pc, uSkin.x > 1.5 ? weave(vObj, pn, gBend) : vec3(.010), h); fk *= 1. - h; } vec4 w = wrapAt(vObj, pn); pc = pc * (1. - w.a) + w.rgb; fk *= 1. - w.a; } if (cb > .5) pc = weave(vObj, pn, gBend); diffuseColor.rgb = mix(clamp(vC, 0., 1.), pc, max(pk, cb)); } float rough = (1. - pk) * smoothstep(.38, .6, vM.x) * (1. - step(.5, vM.y)), gpx = max(length(dFdx(vObj)), length(dFdy(vObj))), gk = rough * clamp(1.6 - gpx * 900., 0., 1.);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(clamp(vM.x, 0., 1.), uFin.x < 0. ? .42 : uFin.x, pk);').replace('#include <metalnessmap_fragment>', `float metalnessFactor = mix(clamp(vM.y, 0., 1.), uFin.y < 0. ? .78 * fk : uFin.y, pk); ${extra}
        { float d = clamp(uDirt * smoothstep(.95, .15, vObj.y) * (.6 + .5 * h31(floor(vObj * 700.))), 0., .75); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.215, .172, .125), d); roughnessFactor = mix(roughnessFactor, .92, d); metalnessFactor *= 1. - d; }`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nif (gk > .01) material.roughness = clamp(material.roughness * (.86 + .28 * h31(floor(vObj * 1100.))), .05, 1.); material.clearcoat *= max(max(pk * uFin.z, cb), (1. - smoothstep(.10, .16, vM.x)) * (1. - step(.5, vM.y))); material.clearcoatF0 = vec3(.066); material.specularColor *= 1. - .88 * material.clearcoat * pk;'); };
  // plásticos, goma y telas: granulado fino que coge la luz de lado
  { const b = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { b(s, r); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (dot(gBend, gBend) > 0.) normal = normalize(normal + (viewMatrix * vec4(gBend, 0.)).xyz); if (gk > .01) { vec3 q = vObj * 760. + 1.7 * sin(vObj.zxy * 1130.); normal = normalize(normal + (viewMatrix * vec4(sin(q.yzx) * cos(q.zxy * 1.31), 0.)).xyz * .11 * gk); }'); }; }
  m.customProgramCacheKey = () => 'pack3' + extra.length; return m;
}
export { PART };
