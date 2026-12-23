// Suelos y obra: materiales fotográficos sin repetición visible, proyectados en coordenadas del mundo.
import * as THREE from 'three';
import { TEX } from './assets.js';
export const NOISE = `float h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
  // dos muestras giradas entre sí, mezcladas según el relieve: rompe la repetición. nh = normal (x, y) y altura
  void smp(sampler2D c, sampler2D n, vec2 p, float k, out vec3 col, out vec3 nh){ const mat2 M = mat2(.8, .6, -.6, .8); vec2 q = M * p * .77 + vec2(.31, .67); vec3 a = texture2D(n, p).rgb, b = texture2D(n, q).rgb; a.xy = a.xy * 2. - 1.; b.xy = (b.xy * 2. - 1.) * M; float w = smoothstep(.25, .75, k + (b.z - a.z) * .7); col = mix(texture2D(c, p).rgb, texture2D(c, q).rgb, w); nh = mix(a, b, w); }`;
/** Tono medio del césped en un punto: lo comparten el suelo y las matas. */
export const SOIL = `vec3 soil(vec2 P, float sec){ float dry = smoothstep(.42, .78, n2(P * .021 + 40.) * .75 + n2(P * .13) * .35 + sec); vec3 c = mix(vec3(.127, .164, .032), vec3(.337, .311, .11), dry) * (.72 + .56 * (n2(P * .035) * .55 + n2(P * .11 + 5.) * .45)); return mix(vec3(dot(c, vec3(.3, .6, .1))), c, .86) * vec3(.90, .98, .95) * uTint; }`;
/** Material cuyo color, relieve y rugosidad salen de `code`, que rellena col (rgb), nh (xy), rgh y, si quiere, met. */
function made(name, code, tex, o = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, ...o }); m.userData.u = {}; for (const k in tex) m.userData.u[k] = { value: tex[k]?.isTexture || typeof tex[k] !== 'string' ? tex[k] : TEX[tex[k]] };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, m.userData.u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW, vWN; varying vec2 vT;').replace('#include <begin_vertex>', `#include <begin_vertex>\n vT = uv; { vec4 w = vec4(position, 1.); vec3 n = normal;
      #ifdef USE_INSTANCING
        w = instanceMatrix * w; n = mat3(instanceMatrix) * n;
      #endif
      vW = (modelMatrix * w).xyz; vWN = mat3(modelMatrix) * n; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW, vWN; varying vec2 vT; ${Object.keys(tex).map(k => `uniform ${m.userData.u[k].value?.isTexture ? 'sampler2D' : m.userData.u[k].value?.isVector3 ? 'vec3' : 'float'} ${k};`).join(' ')} vec3 gNh; float gR; ${NOISE}`)
      .replace('#include <map_fragment>', `vec3 col = vec3(.5), nh = vec3(0.); float rgh = .9, cd = distance(vW, cameraPosition); { ${code} } diffuseColor.rgb *= col; gNh = nh; gR = rgh;`)
      .replace('#include <color_fragment>', '#ifdef USE_COLOR\n diffuseColor.rgb *= clamp(vColor.rgb, 0., 3.);\n#endif')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(gR, .05, 1.);')
      .replace('#include <normal_fragment_maps>', '{ vec3 N = normalize((vec4(normal, 0.) * viewMatrix).xyz), A = abs(N), T = A.y > .6 ? vec3(1., 0., 0.) : A.x > A.z ? vec3(0., 0., 1.) : vec3(1., 0., 0.), B = A.y > .6 ? vec3(0., 0., 1.) : vec3(0., 1., 0.); N = normalize(N + T * gNh.x + B * gNh.y); normal = normalize((viewMatrix * vec4(N, 0.)).xyz); }'); };
  m.customProgramCacheKey = () => 'suelo-' + name; return m;
}
const WALL = 'vec3 A = abs(vWN); vec2 p = A.y > .6 ? vW.xz : A.x > A.z ? vW.zy : vW.xy;'; // proyección según hacia dónde mira la cara

export function groundMats(TH) {
  const vc = { vertexColors: true }, off = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }, grass = (name, lawn) => made(name, `vec2 P = vW.xz; float far = smoothstep(18., 120., cd), a = n2(P * .021 + 40.), b = n2(P * .13), dry = smoothstep(.42, .78, a * .75 + b * .35 + SECO); vec3 c1, n1, c2, n2_;
      smp(tA, tAN, P / 1.9, n2(P * .31), c1, n1); smp(tB, tBN, P / 2.7, n2(P * .23 + 9.), c2, n2_); dry = smoothstep(.2, .8, dry + (n2_.z - n1.z) * .5); col = mix(c1, c2, dry); nh = mix(n1, n2_, dry); nh.xy *= 1. - .6 * far;
      vec3 g1 = texture2D(tA, P / 31.).rgb, g2 = texture2D(tB, P / 47.).rgb; col = mix(col, col * .45 + mix(g1, g2, dry) * .55, far); col *= .72 + .56 * (n2(P * .035) * .55 + n2(P * .11 + 5.) * .45);
      ${lawn ? '' : 'float sl = normalize(vWN).y, rk = smoothstep(.90, .80, sl + (n2(P * .09) - .5) * .16); if (rk > .01) { vec3 r1, m1; smp(tC, tCN, abs(vWN.x) > abs(vWN.z) ? vW.zy / 7. : vW.xy / 7., n2(P * .05), r1, m1); col = mix(col, r1, rk); nh = mix(nh, m1, rk); }'}
      rgh = .96; col *= mix(.62, 1., smoothstep(.1, .55, nh.z)); col = mix(vec3(dot(col, vec3(.3, .6, .1))), col, .86) * vec3(.90, .98, .95);`.replace('SECO', lawn ? '-.12' : '.02'), { tA: 'cesped', tAN: 'cespedN', tB: 'prado', tBN: 'pradoN', ...(lawn ? {} : { tC: 'roca', tCN: 'rocaN' }) }, vc);
  const M = {
    // asfalto: goma en la trazada, juntas selladas con alquitrán, parches y manchas
    road: made('asfalto', `vec2 P = vW.xz; float l = vT.x, s = vT.y, rub = clamp(1. - vColor.r, 0., 1.), far = smoothstep(30., 130., cd); vec3 c, n; smp(tA, tAN, P / 2.3, n2(P * .19), c, n); vec3 lo = texture2D(tA, P / 2.3, 5.).rgb; col = c * mix(vec3(1.), .20 / max(lo, .05), .8); nh = n * .75;
      float id = floor(s / 38.), r0 = h2(vec2(id, 3.)), lan = floor(h2(vec2(id, 9.)) * 4.) * 3.1 - 6.2, s0 = fract(s / 38.) * 38., len = 7. + 20. * h2(vec2(id, 5.)); vec2 e = vec2(min(l - lan, lan + 3.1 - l), min(s0 - 2., 2. + len - s0)) + (n2(P * 2.3) - .5) * .05; float ed = min(e.x, e.y), pa = r0 < .34 ? smoothstep(0., .03, ed) : 0.;
      if (pa > 0.) { vec3 c2, m2; smp(tB, tBN, P / 1.7, n2(P * .3), c2, m2); col = mix(col, c2 * .95, pa); nh = mix(nh, m2 * .6, pa); }
      float w = .012 + .014 * n2(P * 1.3), tar = r0 < .34 ? 1. - smoothstep(w, w + .015, abs(ed)) : 0.; float jw = (n2(vec2(s * .35, 2.)) - .5) * .06 + (n2(vec2(s * 2.1, 7.)) - .5) * .03;
      tar = max(tar, (1. - smoothstep(w, w + .02, abs(l - 3.1 * sign(l) - jw))) * step(.58, n2(vec2(s * .045, sign(l) * 5.)))); float it = floor(s / 11.), ct = (h2(vec2(it, 21.)) * .7 + .15) * 11. + (n2(vec2(l * .8, it)) - .5) * .5 + (n2(vec2(l * 4., it)) - .5) * .22; tar = max(tar, (1. - smoothstep(w, w + .02, abs(fract(s / 11.) * 11. - ct))) * step(.84, h2(vec2(it, 33.))) * step(-6.2 + 12.4 * h2(vec2(it, 35.)) * .5, l));
      tar *= .45 + .55 * n2(P * 3.1); col = mix(col, vec3(.028), tar * .8); nh *= 1. - .8 * tar; float st = .55 + .9 * n2(vec2(l * 7., s * .11)); rub = clamp(rub * st, 0., .85); col *= (1. - rub * .92) * (.84 + .34 * (n2(P * .045) * .6 + n2(P * .17) * .4)); col *= 1. - .30 * smoothstep(.72, .95, n2(P * .7 + 80.)) ;
      col = mix(col, col * vec3(1.10, 1.0, .84) * 1.08, smoothstep(5.1, 6.2, abs(l)) * .6); rgh = .93 - .30 * rub - .28 * tar - .06 * far - .10 * n.z;`, { tA: 'asfalto', tAN: 'asfaltoN', tB: 'asfalto2', tBN: 'asfalto2N' }, vc),
    lawn: grass('cesped', true), grass: grass('prado', false),
    gravel: made('grava', `vec2 P = vW.xz; vec3 c, n; smp(tA, tAN, P / 1.6, n2(P * .27), c, n); col = c * (.80 + .4 * n2(P * .12)) * 1.05; float r = vT.x * 6.2831 / .34 + (n2(P * .5) - .5) * 3., fd = 1. - smoothstep(18., 60., cd); nh = n * (1.2 - .7 * (1. - fd)); nh.x += cos(r) * .22 * fd; col *= .92 + .10 * sin(r) * fd; rgh = .95;`, { tA: 'grava', tAN: 'gravaN' }),
    // pianos y líneas: pintura gastada que deja ver el hormigón y el asfalto
    kerb: made('piano', `float s = vT.x, k = step(.5, fract(s / 1.9)); vec3 c, n; smp(tA, tAN, vW.xz / 1.4, n2(vW.xz * .4), c, n); vec3 pt = mix(vec3(.56, .022, .020), vec3(.70, .70, .67), k); float wear = smoothstep(.56, .80, n2(vW.xz * 5.) * .45 + n2(vW.xz * 23.) * .25 + n.z * .30 + .20 * smoothstep(.55, .1, vT.y)), rb = smoothstep(.52, .86, n2(vec2(vT.y * 9., s * .22)) * .7 + .4 * n2(vec2(vT.y * 23., s * 1.1)));
      col = mix(pt * (.86 + .28 * n2(vW.xz * 2.)), c * .8, wear * .8); col = mix(col, vec3(.035), rb * .55 * smoothstep(1.1, .3, vT.y)); float j = abs(fract(s / .95 + .5) - .5) * .95; col *= .55 + .45 * smoothstep(.004, .012, j); nh = n * .5; rgh = mix(.48, .85, max(wear, rb * .5));`, { tA: 'hormigon', tAN: 'hormigonN' }),
    line: made('linea', `vec3 c, n; smp(tA, tAN, vW.xz / 2.3, n2(vW.xz * .19), c, n); float wear = smoothstep(.55, .92, n2(vW.xz * 1.7) * .35 + n2(vW.xz * 9.) * .25 + (1. - n.z) * .42); if (wear > .62) discard; col = vec3(.68, .68, .655) * (.80 + .25 * n2(vW.xz * .8)); col = mix(col, c, wear * .8); nh = n * .5; rgh = .62;`, { tA: 'asfalto', tAN: 'asfaltoN' }, off),
    concrete: made('hormigon', `${WALL} vec3 c, n; smp(tA, tAN, p / 3.2, n2(p * .2), c, n); col = c * (.82 + .3 * n2(p * .35)) * 1.05; if (A.y < .6) { float q = n2(vec2(p.x * 3.7, p.y * .25)) * .6 + n2(vec2(p.x * 13., p.y * .7)) * .4; col *= 1. - .22 * smoothstep(.5, .9, q); } nh = n * .8; rgh = .88;`, { tA: 'hormigon', tAN: 'hormigonN' }),
    white: made('enlucido', `${WALL} vec3 c, n; smp(tA, tAN, p / 4., n2(p * .2), c, n); col = vec3(.78, .78, .765) * (.90 + .14 * n2(p * .4)); if (A.y < .6) { float q = n2(vec2(p.x * 2.3, p.y * .10)) * .7 + n2(vec2(p.x * 9., p.y * .3)) * .3; col *= 1. - .20 * smoothstep(.55, .85, q); } else col *= .8; nh = n * .25; rgh = .62;`, { tA: 'hormigon', tAN: 'hormigonN' }),
    steel: made('galvanizado', `float q = n2(vec2(vT.x * 1.4, vT.y * 3.)), g = h2(floor(vec2(vT.x * 34., vW.y * 34.) + n2(vW.xz * 20.) * 2.)); col = vec3(.52, .54, .56) * (.82 + .16 * q + .10 * g); float sc = smoothstep(.76, .92, n2(vec2(vT.x * .8, vW.y * 38.))); col = mix(col, vec3(.70, .70, .69), sc * .4); float ru = smoothstep(.72, .9, n2(vW.xz * .9 + vW.y * 3.)) * smoothstep(.75, .3, fract(vW.y)); col = mix(col, vec3(.20, .11, .06), ru * .35); float jt = abs(fract(vT.x / 4.) - .5) * 4.; col *= .6 + .4 * smoothstep(.0, .02, abs(jt - 1.9)); rgh = .46 + .2 * q - .15 * sc;`, { none: 0 }, { metalness: .72, side: THREE.DoubleSide }),
  };
  M.steel.color.set('#ffffff'); return M;
}
/** Pared con dibujo propio (rótulos, puertas) y suciedad suave. */
export const grime = (map, o = {}) => { const m = new THREE.MeshStandardMaterial({ map, roughness: .55, ...o }); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;' + NOISE).replace('#include <map_fragment>', '#include <map_fragment>\n{ float q = n2(vec2((vW.x + vW.z) * 2.1, vW.y * .35)) * .6 + n2((vW.xy + vW.z) * 1.3) * .4; diffuseColor.rgb *= 1.02 - .22 * smoothstep(.45, .85, q); }'); }; m.customProgramCacheKey = () => 'rotulo'; return m; };
/** Mar: dos trenes de olas cruzados, espuma en la orilla y destello del sol (la rugosidad crece con la distancia). */
export function seaMat(time) {
  const m = new THREE.MeshStandardMaterial({ color: '#04202b', roughness: .1, metalness: 0, envMapIntensity: 1.1 });
  m.onBeforeCompile = s => { s.uniforms.uTime = time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform float uTime; ${NOISE} float wv(vec2 p){ float t = uTime; vec2 q = p + vec2(n2(p * .05 + t * .05), n2(p * .05 + 9. - t * .04)) * 6.; return n2(q * vec2(.10, .22) + vec2(0., -t * .28)) * 1.0 + n2(q * vec2(.31, .62) + vec2(t * .2, -t * .5)) * .42 + n2(q * vec2(1.1, 1.7) + vec2(-t * .7, -t * .8)) * .13 + n2(q * 4.1 + t * 1.1) * .035; }`)
      .replace('#include <roughnessmap_fragment>', 'float sd = distance(vW, cameraPosition), roughnessFactor = mix(.07, .30, smoothstep(30., 900., sd));')
      .replace('#include <normal_fragment_maps>', '{ float e = max(.12, sd * .0012), h = wv(vW.xz), k = 1.15 / (1. + sd * .0022); vec3 N = normalize(vec3(-(wv(vW.xz + vec2(e, 0.)) - h) / e * k, 1., -(wv(vW.xz + vec2(0., e)) - h) / e * k)); normal = normalize((viewMatrix * vec4(N, 0.)).xyz); }'); };
  m.customProgramCacheKey = () => 'mar'; return m;
}
