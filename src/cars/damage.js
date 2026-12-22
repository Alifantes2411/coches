// Daños visibles. La deformación se calcula en la tarjeta gráfica a partir de los mismos números que usa la física
// (aplastamiento por zona, 0..1), así que un golpe no reconstruye mallas ni provoca tirones.
import { ZONES } from '../../engine/index.ts';
const NOISE = `
  float dh(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float dnz(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); i += 64.;
    return mix(mix(mix(dh(i), dh(i + vec3(1,0,0)), f.x), mix(dh(i + vec3(0,1,0)), dh(i + vec3(1,1,0)), f.x), f.y), mix(mix(dh(i + vec3(0,0,1)), dh(i + vec3(1,0,1)), f.x), mix(dh(i + vec3(0,1,1)), dh(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
// zonas: 0 del. izq., 1 delante, 2 del. dcha., 3 y 4 lateral dcho., 5 tras. dcha., 6 detrás, 7 tras. izq., 8 y 9 lateral izq.
const VERT = `
  uniform float uCr[${ZONES}], uSc[${ZONES}], uOn; uniform vec4 uBox; uniform float uHalf; varying float vDm, vSc; ${NOISE}
  float ends(float a, float b, float c, float s) { return s < 0. ? mix(b, a, smoothstep(.0, .8, -s)) : mix(b, c, smoothstep(.0, .8, s)); }
  float flank(float f, float r, float x) { float a = (x - .75) / .55, b = (x + .75) / .55; return min(1., f * exp(-a * a) + r * exp(-b * b)); }
  vec3 dmgAt(vec3 p, out float loc, out float sc) {
    float s = clamp(p.z / uHalf, -1., 1.), az = abs(p.z), sg = p.z < 0. ? -1. : 1.;
    float low = smoothstep(.42, .60, az) * (1. - smoothstep(.56, .76, p.y)); // delante y detrás de la rueda solo cede el paragolpes
    float fd = ends(uCr[0], uCr[1], uCr[2], s), rd = ends(uCr[7], uCr[6], uCr[5], s), sd = p.z < 0. ? flank(uCr[9], uCr[8], p.x) : flank(uCr[3], uCr[4], p.x);
    float x0 = mix(uBox.z - .28, uBox.z + uBox.w + .04, low), u = clamp((p.x - x0) / (uBox.y - x0), 0., 1.);
    float x1 = -mix(uBox.z - .10, uBox.z + uBox.w + .04, low), w = clamp((x1 - p.x) / (x1 - uBox.x), 0., 1.) * (1. - .75 * smoothstep(.95, 1.30, p.y));
    float a = (p.y - .58) / .30, door = exp(-a * a) * smoothstep(.45, .72, az);
    vec3 q = p;
    q.x -= fd * mix(.38, .20, low) * u * sqrt(u); q.x += rd * mix(.26, .14, low) * w * sqrt(w);
    float hood = clamp((p.x - uBox.z + .28) / (uBox.y - uBox.z + .28), 0., 1.); // el capó se arruga hacia arriba
    q.y += fd * smoothstep(.62, .84, p.y) * pow(1. - abs(hood * 2. - 1.), 1.25) * .19 * (1. - .5 * s * s) - fd * u * .05 * (1. - smoothstep(.30, .60, p.y));
    q.y += rd * w * .05 * smoothstep(.5, .8, p.y);
    float tuck = smoothstep(.35, .75, az); q.z -= sg * tuck * .10 * ((p.z < 0. ? uCr[0] : uCr[2]) * u + (p.z < 0. ? uCr[7] : uCr[5]) * w);
    q.z -= sg * sd * door * .10;
    loc = clamp(max(max(fd * smoothstep(0., .55, u), rd * smoothstep(0., .55, w)), sd * door), 0., 1.);
    // pliegues: ruido en cresta, estirado a lo ancho del golpe, que hunde la chapa con aristas vivas
    float side = step(max(fd * u, rd * w), sd * door), r1 = 1. - abs(2. * dnz(mix(vec3(p.x * 9., p.y * 6. + p.x * 2., p.z * 3.2), vec3(p.x * 3.6 + p.y * 1.6, p.y * 7.5, p.z * 5.), side)) - 1.), r2 = 1. - abs(2. * dnz(p * vec3(15., 13., 11.) + 31.) - 1.);
    float fold = (r1 * r1 * .7 + r2 * r2 * .3 - .30) * loc; vec3 push = mix(vec3(p.x > 0. ? -.45 : .45, smoothstep(.6, .85, p.y) * .8 - .12, 0.), vec3(0., 0., -sg), side); q += push * fold * mix(.13, .085, side);
    float fs = ends(uSc[0], uSc[1], uSc[2], s) * smoothstep(uBox.y - .62, uBox.y - .22, p.x) * (1. - .7 * smoothstep(.62, .80, p.y)), rs = ends(uSc[7], uSc[6], uSc[5], s) * smoothstep(-uBox.x - .55, -uBox.x - .15, -p.x) * (1. - .7 * smoothstep(.70, .95, p.y));
    sc = max(max(fs, rs), (p.z < 0. ? flank(uSc[9], uSc[8], p.x) : flank(uSc[3], uSc[4], p.x)) * smoothstep(.55, .72, az) * (1. - smoothstep(.75, .95, p.y)));
    return q;
  }`;
const NORMAL = `
  if (uOn > 0.) { float a, b; const float e = .012; vec3 f = dmgAt(position, a, b), X = dmgAt(position + vec3(e, 0., 0.), a, b) - f, Y = dmgAt(position + vec3(0., e, 0.), a, b) - f, Z = dmgAt(position + vec3(0., 0., e), a, b) - f;
    objectNormal = normalize(cross(Y, Z) * objectNormal.x + cross(Z, X) * objectNormal.y + cross(X, Y) * objectNormal.z); }`;

/** Los números de daño de un coche, compartidos por todos sus materiales. */
export function damageUniforms(box, axle, wheelR, half) {
  return { uCr: { value: new Float32Array(ZONES) }, uSc: { value: new Float32Array(ZONES) }, uGl: { value: new Float32Array(ZONES) }, uOn: { value: 0 }, uBox: { value: [box.min.x, box.max.x, axle, wheelR] }, uHalf: { value: half } };
}
/** Hace que un material siga la deformación. `frag` añade cambios propios de pintura o cristal. */
export function damageable(m, U, kind = '') {
  m.userData.damage = U; const before = m.onBeforeCompile, key = m.customProgramCacheKey.call(m).slice(0, 40);
  m.onBeforeCompile = (s, r) => {
    before.call(m, s, r); Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + NORMAL)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDm = vSc = 0.; if (uOn > 0.) { transformed = dmgAt(position, vDm, vSc); }');
    if (kind) s.fragmentShader = FRAG[kind](s.fragmentShader);
    if (kind === 'glass' || kind === 'lens') s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj, vON;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position; vON = normal;');
  };
  m.customProgramCacheKey = () => key + '|golpe' + kind; return m;
}
const HEAD = `uniform float uGl[${ZONES}], uOn; varying float vDm, vSc; ${NOISE}`;
const FRAG = {
  // arañazos a lo largo del roce, imprimación y chapa donde se arruga; pilotos rotos
  paint: f => f.replace('#include <common>', '#include <common>\n' + HEAD + 'float gBare = 0., gDead = 0.;')
    .replace('float fl = h31(', `if (uOn > 0. && gl_FrontFacing) {
        float side = smoothstep(.55, .8, abs(vObj.z)) * step(abs(vObj.x), 1.55), line = mix(dnz(vObj * vec3(70., 110., 4.)), dnz(vObj * vec3(4., 110., 70.)), side), blot = dnz(vObj * 7.);
        float scr = smoothstep(.0, .10, line * .66 + blot * .34 - (.80 - .36 * vSc)) * step(.04, vSc), rg = 1. - abs(2. * dnz(vObj * vec3(15., 13., 11.) + 31.) - 1.), fold = smoothstep(.0, .12, rg * .75 + dnz(vObj * vec3(55., 70., 55.)) * .35 - (1.12 - .24 * vDm)) * step(.12, vDm);
        vec3 bare = vec3(.25, .25, .26) * (.55 + .8 * dnz(vObj * vec3(18., 30., 30.)));
        gBare = max(scr * .85, fold) * max(gPaint, .35); diffuseColor.rgb = mix(diffuseColor.rgb, bare, gBare); diffuseColor.rgb *= 1. - .45 * vDm * blot;
        if (gPaint < .5 && gAux.b > .02) { gDead = step(.30, vObj.z < 0. ? uGl[7] : uGl[5]) * step(vObj.x, 0.); diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb * .35, vec3(.015), step(.5, dnz(vObj * 34.))), gDead); }
      }
      float fl = h31(`)
    .replace('vec3 clearcoatNormal = normal;', 'roughnessFactor = mix(roughnessFactor, .72, gBare); vec3 clearcoatNormal = normal;')
    .replace('material.clearcoat *=', 'material.clearcoat *= 1. - gBare; material.clearcoat *=').replace('gAux.b * (uBrake', 'gAux.b * (1. - gDead) * (uBrake'),
  // el parabrisas es laminado y se agrieta; las lunas laterales y la trasera son templadas y saltan enteras
  glass: f => f.replace('#include <common>', '#include <common>\nvarying vec3 vObj, vON; ' + HEAD)
    .replace('gl_FragColor = vec4(min(outgoingLight * uSpec, vec3(6.0)), uTint);', `gl_FragColor = vec4(min(outgoingLight * uSpec, vec3(6.0)), uTint);
      if (uOn > 0.) { vec3 n = normalize(vON); float web = 0.;
        if (abs(n.z) > .62) { float g = vObj.z < 0. ? (vObj.x > -.15 ? uGl[9] : uGl[8]) : (vObj.x > -.15 ? uGl[3] : uGl[4]); if (g > .5) discard; }
        else if (vObj.x < 0.) { if (max(uGl[6], max(uGl[5], uGl[7]) * .8) > .55) discard; }
        else { float k = max(uGl[1], max(uGl[0], uGl[2])); if (k > .30) { vec2 c = vec2((uGl[2] - uGl[0]) * .35 + .22, 1.12), d = vec2(vObj.z, vObj.y * 1.35 - .4) - vec2(c.x, c.y); float r = length(d), a = atan(d.y, d.x), reach = (k - .30) * 1.5 + .10;
          float ray = abs(fract(a * 2.07 + dnz(vec3(r * 5., a * 2., 1.)) * .55) - .5) * r * 3., ring = abs(fract(r * 7. + dnz(vec3(a * 2.5, 3., r)) * .9) - .5) * .14; float px = fwidth(r) * .9 + .0012;
          web = max(1. - smoothstep(0., px * 1.9, ray), (1. - smoothstep(0., px, ring)) * step(.45, dnz(vec3(a * 5., r * 9., 7.)))) * (1. - smoothstep(reach * .6, reach, r)); web = max(web, 1. - smoothstep(.02, .05, r)); } }
        gl_FragColor.rgb += web * vec3(.42, .45, .48); gl_FragColor.a = max(gl_FragColor.a, web * .5); }`),
  lens: f => f.replace('#include <common>', '#include <common>\nvarying vec3 vObj, vON; ' + HEAD)
    .replace('#include <map_fragment>', `if (uOn > 0.) { float g = vObj.x > 0. ? (vObj.z < 0. ? uGl[0] : uGl[2]) : (vObj.z < 0. ? uGl[7] : uGl[5]); if (g > .22 && dnz(vObj * 26.) < .35 + g) discard; }
      #include <map_fragment>`),
};
