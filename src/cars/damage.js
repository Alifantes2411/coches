// Daños visibles. La deformación se calcula en la tarjeta gráfica a partir de los mismos números que usa la física
// (aplastamiento por zona, 0..1), así que un golpe no reconstruye mallas ni provoca tirones.
import { ZONES } from '../../engine/index.ts';
/** Piezas que se pueden soltar. */
export const PART = { body: 0, front: 1, rear: 2, hood: 3, left: 4, right: 5, wing: 6 };
const NOISE = `
  float dh(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float tri(vec3 i, vec3 f) { return mix(mix(mix(dh(i), dh(i + vec3(1,0,0)), f.x), mix(dh(i + vec3(0,1,0)), dh(i + vec3(1,1,0)), f.x), f.y), mix(mix(dh(i + vec3(0,0,1)), dh(i + vec3(1,0,1)), f.x), mix(dh(i + vec3(0,1,1)), dh(i + vec3(1,1,1)), f.x), f.y), f.z); }
  float dnz(vec3 p) { vec3 i = floor(p), f = fract(p); return tri(i + 64., f * f * (3. - 2. * f)); }
  float lnz(vec3 p) { return tri(floor(p) + 64., fract(p)); } // sin suavizar: caras casi planas con aristas vivas, como la chapa arrugada
  vec3 warp(vec3 p) { p = mat3(.77, .42, -.48, -.60, .70, -.38, .18, .58, .79) * p; return p + .050 * sin(p.yzx * 9. + 1.8 * sin(p.zxy * 6.)); } // rejilla girada y torcida: las aristas no siguen los ejes del coche
  uniform vec4 uReg, uHood; uniform vec3 uHoodX;
  // >0 dentro de la pieza k (1 paragolpes delantero, 2 trasero, 3 capó), en metros hasta su borde
  float region(vec3 p, int k) { if (k == 1) return min(p.x - uReg.x, mix(uHood.w + .012, uReg.y, smoothstep(.36, .44, abs(p.z))) - p.y); if (k == 2) return min(-uReg.z - p.x, uReg.w - p.y);
    float z = abs(p.z), h = p.x < uHoodX.y ? mix(uHood.x, uHood.y, clamp((p.x - uHoodX.x) / (uHoodX.y - uHoodX.x), 0., 1.)) : mix(uHood.y, uHood.z, clamp((p.x - uHoodX.y) / .33, 0., 1.)); return min(min(h - z, p.x - uHoodX.x + .33 * z * z), p.y - uHood.w); }`;
// zonas: 0 del. izq., 1 delante, 2 del. dcha., 3 y 4 lateral dcho., 5 tras. dcha., 6 detrás, 7 tras. izq., 8 y 9 lateral izq.
const VERT = `
  uniform float uCr[${ZONES}], uSc[${ZONES}], uOn; uniform vec4 uBox; uniform float uHalf; varying float vDm, vSc; ${NOISE}
  float ends(float a, float b, float c, float s) { return s < 0. ? mix(b, a, smoothstep(.0, .8, -s)) : mix(b, c, smoothstep(.0, .8, s)); }
  float flank(float f, float r, float x) { float k = max(1., uBox.z / 1.30), a = (x - .75 * k) / (.55 * k), b = (x + .75 * k) / (.55 * k); return min(1., f * exp(-a * a) + r * exp(-b * b)); }
  vec3 dmgAt(vec3 p, out float loc, out float sc) {
    float s = clamp(p.z / uHalf, -1., 1.), az = abs(p.z), sg = p.z < 0. ? -1. : 1., Y = p.y - uHoodX.z;
    float low = smoothstep(.42, .60, az) * (1. - smoothstep(.56, .76, Y)); // delante y detrás de la rueda solo cede el paragolpes
    float fd = ends(uCr[0], uCr[1], uCr[2], s), rd = ends(uCr[7], uCr[6], uCr[5], s), sd = p.z < 0. ? flank(uCr[9], uCr[8], p.x) : flank(uCr[3], uCr[4], p.x);
    float x0 = mix(uBox.z - .28, uBox.z + uBox.w + .04, low), u = clamp((p.x - x0) / (uBox.y - x0), 0., 1.);
    float x1 = -mix(uBox.z - .10, uBox.z + uBox.w + .04, low), w = clamp((x1 - p.x) / (x1 - uBox.x), 0., 1.) * (1. - .75 * smoothstep(.95, 1.30, Y));
    float a = (Y - .58) / .30, door = exp(-a * a) * smoothstep(.45, .72, az);
    vec3 q = p;
    q.x -= fd * mix(.38, .20, low) * u * sqrt(u); q.x += rd * mix(.26, .14, low) * w * sqrt(w);
    float hood = clamp((p.x - uBox.z + .28) / (uBox.y - uBox.z + .28), 0., 1.), keel = 1. - abs(hood * 2. - 1.); // el capó se dobla por el medio con un pliegue vivo
    q.y += fd * smoothstep(.62, .84, Y) * keel * (.6 + .4 * keel) * .21 * (1. - .5 * s * s) - fd * u * .05 * (1. - smoothstep(.30, .60, Y));
    q.y += rd * w * .05 * smoothstep(.5, .8, Y);
    float tuck = smoothstep(.35, .75, az); q.z -= sg * tuck * .10 * ((p.z < 0. ? uCr[0] : uCr[2]) * u + (p.z < 0. ? uCr[7] : uCr[5]) * w);
    q.z -= sg * sd * door * .10;
    loc = clamp(max(max(fd * smoothstep(0., .55, u), rd * smoothstep(0., .55, w)), sd * door), 0., 1.);
    // chapa arrugada: dos tamaños de cara plana con aristas vivas
    if (loc > .003) { float side = step(max(fd * u, rd * w), sd * door); vec3 k = warp(p); float fold = (lnz(k * 7.5) * .66 + lnz(k * 17. + 9.) * .34 - .52) * sqrt(loc) * (.35 + .65 * loc);
      vec3 push = mix(vec3(p.x > 0. ? -.55 : .55, smoothstep(.6, .85, Y) * .75 - .12, 0.), vec3(0., 0., -sg), side); q += push * fold * mix(.30, .17, side); }
    float fs = ends(uSc[0], uSc[1], uSc[2], s) * smoothstep(uBox.y - .62, uBox.y - .22, p.x) * (1. - .7 * smoothstep(.62, .80, Y)), rs = ends(uSc[7], uSc[6], uSc[5], s) * smoothstep(-uBox.x - .55, -uBox.x - .15, -p.x) * (1. - .7 * smoothstep(.70, .95, Y));
    sc = max(max(fs, rs), (p.z < 0. ? flank(uSc[9], uSc[8], p.x) : flank(uSc[3], uSc[4], p.x)) * smoothstep(.55, .72, az) * (1. - smoothstep(.75, .95, Y)));
    return q;
  }`;
const NORMAL = `
  if (uOn > 0.) { float a, b; const float e = .009; vec3 f = dmgAt(position, a, b), X = dmgAt(position + vec3(e, 0., 0.), a, b) - f, Y = dmgAt(position + vec3(0., e, 0.), a, b) - f, Z = dmgAt(position + vec3(0., 0., e), a, b) - f;
    objectNormal = normalize(cross(Y, Z) * objectNormal.x + cross(Z, X) * objectNormal.y + cross(X, Y) * objectNormal.z); }`;

/** Los números de daño de un coche, compartidos por todos sus materiales. */
export function damageUniforms(box, axle, wheelR, half, P) {
  const A = n => ({ value: new Float32Array(n) });
  return { uCr: A(ZONES), uSc: A(ZONES), uGl: A(ZONES), uOn: { value: 0 }, uLoose: { value: [0, 0, 0] }, uBox: { value: [box.min.x, box.max.x, axle, wheelR] }, uHalf: { value: half }, uReg: { value: P.reg }, uHood: { value: P.hood }, uHoodX: { value: P.hoodX } };
}
/** La misma división en piezas que hace la tarjeta gráfica, para repartir la geometría. */
export function regionOf(P) { const c = (v, a, b) => Math.max(a, Math.min(b, v)), [xf, yf, xr, yr] = P.reg, [h0, h1, h2, hy] = P.hood, [x0, xm] = P.hoodX; return (x, y, z, k) => { if (k === 1) { const t = c((Math.abs(z) - .36) / .08, 0, 1); return Math.min(x - xf, hy + .012 + (yf - hy - .012) * t * t * (3 - 2 * t) - y); } if (k === 2) return Math.min(-xr - x, yr - y); z = Math.abs(z); const h = x < xm ? h0 + (h1 - h0) * c((x - x0) / (xm - x0), 0, 1) : h1 + (h2 - h1) * c((x - xm) / .33, 0, 1); return Math.min(h - z, x - x0 + .33 * z * z, y - hy); }; }

/** Hace que un material siga la deformación. `kind` añade cambios propios de pintura o cristal. */
export function damageable(m, U, kind = '') {
  m.userData.damage = U; const before = m.onBeforeCompile, key = m.customProgramCacheKey.call(m).slice(0, 60);
  m.onBeforeCompile = (s, r) => {
    before.call(m, s, r); Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + NORMAL)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDm = vSc = 0.; if (uOn > 0.) { transformed = dmgAt(position, vDm, vSc); }');
    if (kind) s.fragmentShader = FRAG[kind](s.fragmentShader); if (kind === 'depth') s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
  };
  m.customProgramCacheKey = () => key + '|golpe3' + kind; return m;
}
const HEAD = `uniform float uGl[${ZONES}], uOn; uniform vec3 uLoose; varying float vDm, vSc; ${NOISE}
  // teselas irregulares: x = distancia a la grieta, y = número de la tesela
  vec2 vor(vec2 u) { vec2 i = floor(u), f = fract(u); float a = 9., b = 9., id = 0.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y); vec3 c = vec3(i + g, 5.) + 64.; vec2 d = g + vec2(dh(c), dh(c + 17.)) - f; float r = dot(d, d); if (r < a) { b = a; a = r; id = dh(c + 31.); } else if (r < b) b = r; } return vec2(sqrt(b) - sqrt(a), id); }`;
const FRAG = {
  // la sombra también pierde lo que se ha soltado
  depth: f => f.replace('#include <common>', '#include <common>\nuniform float uOn; uniform vec3 uLoose; varying float vDm, vSc; varying vec3 vObj; ' + NOISE).replace('#include <map_fragment>', '#include <map_fragment>\n if (uOn > 0. && max(max(region(vObj, 1) * uLoose.x, region(vObj, 2) * uLoose.y), region(vObj, 3) * uLoose.z) > 0.) discard;'),
  // pieza suelta: borde de rotura; arañazos en capas (barniz, imprimación, chapa), pliegues con la pintura saltada y pilotos rotos
  paint: f => f.replace('#include <common>', '#include <common>\n' + HEAD + 'float gBare = 0., gDead = 0., gDent = 0.;')
    .replace('//GOLPE-CORTE', `
        if (uOn > 0. && (uPart > .5 || uLoose.x + uLoose.y + uLoose.z > 0.)) { float j = (lnz(vObj * 31.) - .5) * .024 + (lnz(vObj * 90.) - .5) * .007; vec3 e = vec3(region(vObj, 1), region(vObj, 2), region(vObj, 3)) + vec3(j, j, j * .35);
          if (uPart < .5) { if (max(max(e.x * uLoose.x, e.y * uLoose.y), e.z * uLoose.z) > 0.) discard; } else if ((uPart < 1.5 ? e.x : uPart < 2.5 ? e.y : e.z) < 0.) discard; }`)
    .replace('//GOLPE-PINTURA', `
        if (uOn > 0. && gl_FrontFacing) {
          float side = smoothstep(.55, .8, abs(vObj.z)) * step(abs(vObj.x), 1.55), plast = step(0., max(region(vObj, 1), region(vObj, 2))); float px = fwidth(vObj.x) + fwidth(vObj.y) + fwidth(vObj.z);
          vec3 S = mix(vec3(70., 130., 2.4), vec3(2.4, 130., 70.), side), W = vObj + .012 * sin(vObj.zxy * 7.); { float t = vObj.x + vObj.z, q = dnz(vObj * vec3(1.9, 2.6, 1.9) + 70.) - .5; W.y += q * .16 * sin(t * 2.3) + (q > .06 ? .22 : q < -.10 ? -.13 : .03) * fract(t * .8); } // cada roce lleva su rumbo: nada de rayas paralelas
           float l = dnz(W * S) * .60 + dnz(W * S * 2.7 + 5.) * .40, ar = dnz(vObj * vec3(4.5, 7., 4.5) + 11.), lv = vSc * smoothstep(.34, .80, ar + vSc * .42);
          float haze = lv * smoothstep(.30, .60, l), a1 = smoothstep(0., .05, l + lv * .30 - .80) * step(.03, lv), a2 = smoothstep(0., .05, l + lv * .26 - .885) * step(.03, lv), fine = lv * smoothstep(.60, .70, dnz(W * S * vec3(1.3, 4.2, 4.2) + 90.)) * (1. - smoothstep(.0006, .0035, px)), mk = smoothstep(.58, .74, dnz(vObj * vec3(2.6, 11., 2.6) + 40.)) * lv;
          if (vDm > .05) { vec3 k = warp(vObj); float w1 = abs(dnz(k * 8.) - .5) / 13., w2 = abs(dnz(k * 19. + 9.) - .5) / 30.; // la pintura salta en las aristas de los pliegues
            float n = dnz(vObj * 34.) * .6 + dnz(vObj * 90.) * .4, cw = .0009 + .0026 * vDm, pa = dnz(vObj * 6.5 + 3.), pb = dnz(vObj * 8. + 60.); float ck = max((1. - smoothstep(cw * .3, cw, w1 + max(0., .62 - n) * .012)) * smoothstep(.56, .68, pa + vDm * .16), (1. - smoothstep(cw * .2, cw * .6, w2 + max(0., .62 - n) * .010)) * smoothstep(.66, .76, pb + vDm * .16)) * smoothstep(.10, .45, vDm);
            float fl = smoothstep(0., .03, n + dnz(vObj * 11.) * .5 - (1.24 - .36 * vDm)) * step(.12, vDm); a1 = max(a1, max(ck, fl)); a2 = max(a2, max(ck * smoothstep(.45, .6, n), fl * smoothstep(.50, .62, dnz(vObj * 46. + 7.)))); gDent += (lnz(k * 34.) * .0050 + lnz(k * 71.) * .0022) * smoothstep(.05, .6, vDm); }
          gDent -= (a1 * .55 + a2 * .45) * .0016; // el desconchón tiene canto: imprimación y chapa quedan más hondas que el barniz
          vec3 prim = mix(vec3(.15, .155, .16), vec3(.020, .021, .023), plast) * (.85 + .3 * dnz(vObj * 60.)), met = mix(vec3(.52, .51, .49) * (.62 + .7 * dnz(W * S * 3.3 + 30.)), vec3(.030, .031, .033), plast);
          float on = max(gPaint, .30); a1 *= on; a2 *= on; haze *= on * .55; diffuseColor.rgb += fine * on * (1. - plast * .6) * (.10 + .25 * diffuseColor.rgb); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * .75 + .075, haze); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.022, .021, .020), mk * .55 * on);
          diffuseColor.rgb = mix(mix(diffuseColor.rgb, prim, a1), met, a2); metalnessFactor = mix(metalnessFactor * (1. - a1), .96 * (1. - plast), a2); roughnessFactor = mix(mix(max(roughnessFactor, haze * .8), .78, a1), mix(.36 + .22 * dnz(vObj * 70.), .74, plast), a2);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.060, .048, .036), .55 * smoothstep(.1, 1., vDm) * smoothstep(.45, .85, dnz(vObj * 5. + 20.) * .7 + .3 * dnz(vObj * 23.))); gBare = clamp(max(max(a1, a2), max(haze * 1.6, mk * .8)), 0., 1.);
          if ((gLens > .01 || (gPaint < .5 && gAux.b > .02)) && vON.y < .8 /* un techo de cristal no es un faro */) { float g = vObj.z < 0. ? uGl[7] : uGl[5]; if (g > .16) { vec2 v = vor(vec2(vObj.z + vObj.x, vObj.y) * 21.); float gone = step(v.y, (g - .16) * 1.9), ln = 1. - smoothstep(.02, .06, v.x); gDead = step(vObj.x, 0.) * gone; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.55), ln * .35 * (1. - gDead) * step(vObj.x, 0.)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.16, .15, .145) * gRefl * 1.6, gDead); roughnessFactor = mix(roughnessFactor, .45, gDead); } }
        }`)
    .replace('//GOLPE-NORMAL', '\nif (abs(gDent) > 0. && gBare + vDm > .01) { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float d = dot(sx, r1); normal = normalize(abs(d) * normal - sign(d) * (dFdx(gDent) * r1 + dFdy(gDent) * r2)); }')
    .replace('//GOLPE-BARNIZ', '\nmaterial.clearcoat *= (1. - gBare) * (1. - gDead);').replace('//GOLPE-LUZ', '\ntotalEmissiveRadiance *= 1. - gDead;'),
  // el parabrisas es laminado y se agrieta; las lunas laterales y la trasera son templadas: se cuartean y saltan, y quedan dientes en la goma
  glass: f => f.replace('#include <common>', '#include <common>\n' + HEAD)
    .replace('gl_FragColor = vec4(gC + min(', `if (uOn > 0.) { vec3 n = normalize(vON); float g = 0., web = 0.; vec2 q = vec2(vObj.x, vObj.y);
          if (n.y > .95) g = 0.; /* el techo de cristal es laminado: aguanta */ else if (abs(n.z) > .62) g = vObj.z < 0. ? (vObj.x > -.15 ? uGl[9] : uGl[8]) : (vObj.x > -.15 ? uGl[3] : uGl[4]); else if (vObj.x < 0.) { g = max(uGl[6], max(uGl[5], uGl[7]) * .8); q = vec2(vObj.z, vObj.y * 1.2); }
          else { float k = max(uGl[1], max(uGl[0], uGl[2])); if (k > .30) { vec2 c = vec2((uGl[2] - uGl[0]) * .35 + .22, 1.12), d = vec2(vObj.z, (vObj.y - uHoodX.z) * 1.35 - .4) - vec2(c.x, c.y); float r = length(d), a = atan(d.y, d.x), reach = (k - .30) * 1.5 + .10, px = fwidth(r) * .9 + .0009;
            float ray = abs(fract(a * 2.07 + dnz(vec3(r * 5., a * 2., 1.)) * .55) - .5) * r * 3., ray2 = abs(fract(a * 5.1 + dnz(vec3(r * 9., a * 3., 4.)) * .8) - .5) * r * 1.2, ring = abs(fract(r * 7. + dnz(vec3(a * 2.5, 3., r)) * .9) - .5) * .14, in1 = 1. - smoothstep(reach * .6, reach, r);
            web = max(1. - smoothstep(0., px * 1.7, ray), (1. - smoothstep(0., px, ring)) * step(.45, dnz(vec3(a * 5., r * 9., 7.)))) * in1; web = max(web, (1. - smoothstep(0., px * 1.4, ray2)) * (1. - smoothstep(reach * .22, reach * .45, r)) * .8); vec2 v = vor(d * 95.); web = max(web, (1. - smoothstep(.02, .16, v.x)) * (1. - smoothstep(.05, .11 + k * .06, r))); web = max(web, .55 * (1. - smoothstep(.0, .05, r))); } }
          if (g > .30) { vec2 big = vor(q * 26.), sm = vor(q * 95.); if (g > .5 && gEdge > .74 + .20 * big.y * big.y - .10 * (g - .5)) discard; float fw = fwidth(q.x) + fwidth(q.y); web = max(mix((1. - smoothstep(.03, .14, sm.x)) * .75, .20, smoothstep(.0012, .0045, fw)), (1. - smoothstep(.02, .05 + fw * 20., big.x)) * clamp(.004 / (fw + .001), .25, 1.)) * smoothstep(.30, .40, g); gA = max(gA, .25 * web + .18); }
          gC += web * vec3(.36, .42, .42); gA = max(gA, web * .62); }
        gl_FragColor = vec4(gC + min(`),
  lens: f => f.replace('#include <common>', '#include <common>\n' + HEAD)
    .replace('#include <map_fragment>', `if (uOn > 0.) { float g = vObj.x > 0. ? (vObj.z < 0. ? uGl[0] : uGl[2]) : (vObj.z < 0. ? uGl[7] : uGl[5]); if (g > .16) { vec2 v = vor(vec2(vObj.z * 1.2 + vObj.x, vObj.y) * 17.); if (v.y < (g - .12) * 2.1) discard; gCrk = 1. - smoothstep(.015, .05, v.x); } }
      #include <map_fragment>`).replace('float gEdge;', 'float gEdge, gCrk = 0.;').replace('gl_FragColor = vec4(gC + min(', 'gC += gCrk * vec3(.40); gA = max(gA, gCrk * .6);\n        gl_FragColor = vec4(gC + min('),
};
