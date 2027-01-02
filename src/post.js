// Imagen final: dibuja la escena en alto rango con antialias y le aplica lo que haría una cámara de verdad:
// antialias temporal, oclusión ambiental, desenfoque de movimiento, profundidad de campo, resplandor, rayos y destello de sol, exposición automática, curva fílmica y grano.
import * as THREE from 'three';
import { Smaa } from './smaa.js';

const VS = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const IGN = 'uniform float fr; float ign(vec2 p){ p += 5.588238 * fr; return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }';
const DEPTH = 'uniform highp sampler2D tDepth; uniform vec2 nf; float lin(float d){ return nf.x * nf.y / (nf.y - (nf.y - nf.x) * d); } float zAt(vec2 p){ return lin(textureLod(tDepth, p, 0.).r); }';
// profundidad invertida (REV): 1 junto a la cámara y 0 en el fondo, en coma flotante. Así sobra precisión a lo lejos y dos superficies casi pegadas no se pelean por salir. `lin` vale para las dos si `nf` llega del revés
const NDC = `
#ifdef REV
  #define FONDO 0.
  #define CERCA(a, b) (a > b)
  #define PUNTO(p, d) vec4((p) * 2. - 1., d, 1.)
#else
  #define FONDO 1.
  #define CERCA(a, b) (a < b)
  #define PUNTO(p, d) vec4(vec3(p, d) * 2. - 1., 1.)
#endif
`, CIELO = '4200.'; // más allá de estos metros, lo que hay es cielo
const LUM = 'float lum(vec3 c){ return dot(c, vec3(.2126, .7152, .0722)); }';
// mira en la profundidad, alrededor del sol, qué parte queda sin tapar: así el destello se apaga detrás de un árbol o de un muro y no se cuela
const VSUN = 'varying vec2 u; varying float vSun; uniform vec4 fl; uniform float aspect; uniform highp sampler2D tDepth; uniform vec2 nf; void main(){ u = uv; float s = 0.; if (fl.z > 0.) for (int i = 0; i < 16; i++) { float a = float(i) * 2.39996, r = sqrt((float(i) + .5) / 16.) * .012; vec2 p = clamp(fl.xy + vec2(cos(a) / aspect, sin(a)) * r, .001, .999); s += step(4200., nf.x * nf.y / (nf.y - (nf.y - nf.x) * textureLod(tDepth, p, 0.).r)); } vSun = s / 16.; gl_Position = vec4(position.xy, 0., 1.); }';
const HALFS = { type: THREE.HalfFloatType, depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter };
export const MOVERS = 12; // toda la parrilla: a los cuatro más lejanos se les suponía quietos y el suavizado los dejaba borrosos
export const QUALITY = { // `vinilo`: píxeles de la pintura de tu coche y de la de los rivales. Cada nivel quita primero lo más caro. `scale`: a qué parte de la resolución se dibuja la escena; el antialias temporal la reconstruye a tamaño completo. `plain`: lo mismo si está quitado
  ultra: { samples: 4, taa: 1, ao: 3, ssr: 26, blur: 14, dof: 1, rays: 1, live: 1, far: 1, grass: 1, aniso: 16, vinilo: [4096, 2048], ratio: 1.5, relief: 2, fine: 1 },
  alto: { samples: 2, ao: 2, ssr: 14, blur: 9, dof: 1, rays: 1, live: 0, far: 1, grass: .75, city: .85, aniso: 12, vinilo: [4096, 2048], ratio: 1.25, taa: 1, relief: 1, fine: 1 },
  medio: { samples: 0, taa: 1, scale: .77, plain: 1, ao: 0, ssr: 0, blur: 0, dof: 0, rays: 0, live: 0, far: 1, grass: .45, city: .65, aniso: 4, vinilo: [2048, 1024], ratio: 1, shadow: 3072 },
  bajo: { samples: 0, taa: 1, scale: .7, plain: .95, ao: 0, ssr: 0, blur: 0, dof: 0, rays: 0, live: 0, far: 0, grass: .18, city: .45, aniso: 2, vinilo: [1024, 512], ratio: .85, shadow: 2048, lean: 1 },
};
/** Efectos que se pueden quitar o poner uno a uno; el nivel de calidad manda si no llega. `blur`: parte del fotograma que el obturador está abierto (0,5 = 180°). */
export const EFFECTS = { taa: 1, blur: .32, ao: 1, ssr: 1, dof: 1, bloom: 1, rays: 1, flare: 1, adapt: 1, grain: 0, tono: 1, calor: 1, velo: 1 };
/** Cómo se revela el color: tinte de las sombras, tinte de las luces, saturación y contraste que se suman a los del circuito, y viñeta. */
export const TONES = [{ name: 'Natural', lo: [1, 1, 1], hi: [1, 1, 1], sat: 1, con: 1, vig: 0 }, { name: 'De cine', lo: [.86, .99, 1.13], hi: [1.065, 1, .90], sat: 1.05, con: 1.035, vig: .05 }, { name: 'Vivo', lo: [.97, 1, 1.03], hi: [1.02, 1, .98], sat: 1.20, con: 1.05, vig: 0 }];
/** Posiciones de la rejilla dentro del píxel: cada fotograma mira un punto distinto (Halton 2, 3). */
const HALTON = Array.from({ length: 32 }, (_, i) => { const h = b => { let f = 1, r = 0, n = i + 1; while (n > 0) { f /= b; r += f * (n % b); n = Math.floor(n / b); } return r - .5; }; return [h(2), h(3)]; });

const SH = {
  // oclusión ambiental a media resolución: horizonte por cortes, con la normal sacada de la profundidad
  ao: `varying vec2 u; uniform vec4 pj; uniform vec2 px; uniform float aspect; uniform vec3 sunV; ${DEPTH} ${IGN}
    vec3 vp(ivec2 c){ c = clamp(c, ivec2(0), textureSize(tDepth, 0) - 1); float z = lin(texelFetch(tDepth, c, 0).r); return vec3(((vec2(c) + .5) * px * 2. - 1. + pj.zw) / pj.xy * z, -z); } // lectura exacta de texel: a medias, un plano sale ondulado
    void main(){ ivec2 b = clamp(ivec2(gl_FragCoord.xy) * 2, ivec2(1), textureSize(tDepth, 0) - 2); vec3 P = vp(b); float z = -P.z; if (z > 170.) { gl_FragColor = vec4(1.); return; }
      vec3 l = P - vp(b - ivec2(1, 0)), r = vp(b + ivec2(1, 0)) - P, d = P - vp(b - ivec2(0, 1)), t = vp(b + ivec2(0, 1)) - P;
      vec3 N = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(d.z) < abs(t.z) ? d : t)), V = normalize(-P);
      // sombra de contacto: camino corto hacia el sol; coge lo que el mapa de sombras no ve (hierba, retrovisores, piedras, juntas)
      float ct = 1.; if (z < 45. && dot(N, sunV) > .05) { float len = .10 + .022 * z, j = ign(gl_FragCoord.xy + 17.); vec3 o = P + N * (.004 + .0022 * z); for (int i = 0; i < CS; i++) { vec3 q = o + sunV * len * (float(i) + j) / float(CS); vec2 h = (q.xy * pj.xy / -q.z - pj.zw * vec2(1.)) * .5 + .5; if (h.x < 0. || h.y < 0. || h.x > 1. || h.y > 1.) break; float dz = -q.z - lin(texelFetch(tDepth, ivec2(h / px), 0).r); if (dz > .003 + .0012 * z && dz < len * .9) { ct = (float(i) + j) / float(CS) * .6; break; } } ct = mix(ct, 1., smoothstep(28., 45., z)); }
      const float RAD = 1.15; float rs = min(RAD * pj.y / z * .5, .13), nz = ign(gl_FragCoord.xy), n2 = fract(nz * 7.13 + .37), occ = 0.;
      if (rs < px.y * 1.5) { gl_FragColor = vec4(1., ct, 0., 1.); return; }
      for (int s = 0; s < SL; s++) { float a = (float(s) + nz) * 3.14159265 / float(SL); vec2 w = vec2(cos(a), sin(a)); vec3 D = vec3(w, 0.), oD = D - dot(D, V) * V, ax = cross(D, V), pN = N - ax * dot(N, ax); float pl = length(pN), cn = clamp(dot(pN, V) / max(pl, 1e-4), -1., 1.), n = sign(dot(oD, pN)) * acos(cn);
        for (int k = 0; k < 2; k++) { float sg = k == 0 ? -1. : 1., low = cos(n + sg * 1.5707963), h = low;
          for (int i = 0; i < ST; i++) { float f = (float(i) + n2) / float(ST); f = f * f * rs + px.y * 1.2; vec3 S = vp(b + ivec2(round(sg * w * f / px.y))) - P; float L = length(S), c = dot(S / L, V); c = mix(low, c, clamp(2. - 2. * L / RAD, 0., 1.)); h = max(h, c); }
          float hh = n + clamp(sg * acos(clamp(h, -1., 1.)) - n, -1.5707963, 1.5707963); occ += pl * (cn + 2. * hh * sin(n) - cos(2. * hh - n)) * .25; } }
      occ = clamp(occ / float(SL), 0., 1.); gl_FragColor = vec4(mix(occ, 1., smoothstep(110., 170., z)), ct, 0., 1.); }`,
  // suaviza la oclusión sin pasar por encima de los bordes
  aoBlur: `varying vec2 u; uniform sampler2D t; uniform vec2 px; ${DEPTH}
    void main(){ float z = zAt(u), w = 0.; vec2 s = vec2(0.); for (int i = 0; i < 4; i++) for (int j = 0; j < 4; j++) { vec2 q = u + (vec2(i, j) - 1.5) * px; float k = exp(-abs(zAt(q) - z) / (.02 * z + .02)) + 1e-4; s += texture2D(t, q).rg * k; w += k; } gl_FragColor = vec4(s / w, 0., 1.); }`,
  // reflejo en el suelo: los materiales de suelo dejan en el canal alfa cuánto espejan (1 - 2,5·a); aquí se sigue el rayo por la propia imagen
  ssr: `varying vec2 u; uniform sampler2D t; uniform vec4 pj; uniform vec2 px; uniform vec3 up; ${DEPTH} ${IGN}
    vec3 vp(ivec2 c){ float z = lin(texelFetch(tDepth, c, 0).r); return vec3(((vec2(c) + .5) * px * 2. - 1. + pj.zw) / pj.xy * z, -z); }
    vec2 uvOf(vec3 q){ return (q.xy * pj.xy / -q.z - pj.zw) * .5 + .5; }
    void main(){ ivec2 b = min(ivec2(gl_FragCoord.xy) * 2, textureSize(tDepth, 0) - 1); float k = 1. - texelFetch(t, b, 0).a * 2.5; gl_FragColor = vec4(0.); if (k < .012) return; vec3 P = vp(b); if (-P.z > 220.) return;
      vec3 V = normalize(P); float F = .04 + .96 * pow(1. - clamp(-dot(V, up), 0., 1.), 5.), gloss = clamp(k / F, 0., 1.), n1 = ign(gl_FragCoord.xy), n2 = fract(n1 * 7.13 + .37), n3 = fract(n1 * 13.7 + .71), rg = mix(.085, .004, smoothstep(.1, .8, gloss));
      vec3 R = reflect(V, normalize(up + (vec3(n1, n2, n3) - .5) * rg)); if (dot(R, up) < .01) R = normalize(R + up * (.02 - dot(R, up))); float a = .12, s = .12 + .01 * -P.z, g = 1.24 + 6.5 / float(SR) * .1; vec3 o = P + up * .02;
      for (int i = 0; i < SR; i++) { float d = a + s * n2; vec3 q = o + R * d; if (q.z > -.2) break; vec2 h = uvOf(q); if (h.x <= 0. || h.y <= 0. || h.x >= 1. || h.y >= 1.) break; float dz = -q.z - zAt(h);
        if (dz > 0. && dz < s * 1.3 + .25) { float lo = max(0., d - s), hi = d; for (int j = 0; j < 5; j++) { float m = (lo + hi) * .5; vec3 w = o + R * m; if (-w.z > zAt(uvOf(w))) hi = m; else lo = m; } vec2 e = uvOf(o + R * hi); vec2 f = smoothstep(vec2(0.), vec2(.10), e) * smoothstep(vec2(0.), vec2(.10), 1. - e); float w = f.x * f.y * smoothstep(0., .06, gloss) * (1. - smoothstep(120., 220., -P.z)); vec4 c = textureLod(t, e, 0.); gl_FragColor = vec4(min(c.rgb, vec3(12.)) * w, w); return; }
        a += s; s *= g; } }`,
  ssrBlur: `varying vec2 u; uniform sampler2D t; uniform vec2 px; ${DEPTH} void main(){ float z = zAt(u), w = 0.; vec4 s = vec4(0.); for (int i = 0; i < 4; i++) for (int j = 0; j < 4; j++) { vec2 q = u + (vec2(i, j) - 1.5) * px; float k = exp(-abs(zAt(q) - z) / (.05 * z + .02)) + 1e-4; s += texture2D(t, q) * k; w += k; } gl_FragColor = s / w; }`,
  // movimiento aparente de cada punto; los coches llevan el suyo
  vel: `varying vec2 u; uniform mat4 inv, prev, mI[${MOVERS}], mD[${MOVERS}]; uniform int mN; uniform float shut, rush; uniform vec2 jit; ${DEPTH} ${NDC}
    void main(){ float d = texture2D(tDepth, u).r; vec4 w = inv * PUNTO(u, d); vec3 p = w.xyz / w.w, q = p; float own = 0.;
      for (int i = 0; i < ${MOVERS}; i++) { if (i >= mN) break; vec3 l = (mI[i] * vec4(p, 1.)).xyz; if (abs(l.x) < 2.25 && abs(l.z) < 1.12 && l.y > .035 && l.y < 1.75) { q = (mD[i] * vec4(p, 1.)).xyz; own = 1.; break; } }
      vec4 c = prev * vec4(q, 1.); vec2 v = (u - jit - (c.xy / c.w * .5 + .5)) * shut; if (c.w <= 0.) v = vec2(0.);
      vec2 e = u - vec2(.5, .53); if (rush > 0. && own < .5) v += e * rush * smoothstep(.17, .60, length(e * vec2(1., .8))); // a mucha velocidad, los bordes se arrastran hacia fuera
      float L = length(v); v *= min(1., .046 / max(L, 1e-6)); gl_FragColor = vec4(v, min(lin(d), 6e4), own); }`,
  // el reflejo de cada fotograma sale de un sorteo distinto: se suma al de los anteriores, que se buscan donde estaba ese mismo trozo de suelo, para que los focos no tiemblen en el asfalto mojado
  ssrAcum: `varying vec2 u; uniform sampler2D t, tOld; uniform mat4 inv, prev; uniform vec2 px, jit; uniform float keep; ${DEPTH} ${NDC}
    vec4 sq(vec4 c){ return c / (1. + max(c.r, max(c.g, c.b))); }
    void main(){ vec4 s = textureLod(t, u, 0.), m1 = vec4(0.), m2 = vec4(0.); gl_FragColor = s; if (keep < .01) return; float zn = textureLod(tDepth, u, 0.).r; vec4 q = inv * PUNTO(u, zn), c = prev * vec4(q.xyz / q.w, 1.); vec2 v = u - jit - (c.xy / c.w * .5 + .5), h = u - v; if (c.w <= 0. || h.x < 0. || h.y < 0. || h.x > 1. || h.y > 1.) return;
      for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) { vec4 e = sq(textureLod(t, u + vec2(i, j) * px * 2., 0.)); m1 += e; m2 += e * e; } m1 /= 9.; float L = length(v / px), rapido = smoothstep(.7, 12., L); vec4 dv = sqrt(max(m2 / 9. - m1 * m1, 0.)) * mix(2.6, 1.3, rapido) + .004;
      vec4 g = clamp(sq(textureLod(tOld, h, 0.)), m1 - dv, m1 + dv), r = mix(g, sq(s), 1. - keep * mix(1., .72, rapido)); gl_FragColor = r / max(1. - max(r.r, max(r.g, r.b)), 1e-3); }`,
  // junta la escena con su oclusión y sus reflejos en el suelo
  mix: `varying vec2 u; uniform sampler2D t, tAO, tSSR; uniform vec3 sky; uniform float aoK, conK; ${LUM}
    void main(){ vec4 c4 = texture2D(t, u); vec3 c = c4.rgb;
      #ifdef SSR
        float rk = clamp(1. - c4.a * 2.5, 0., 1.); if (rk > .01) { vec4 rf = texture2D(tSSR, u); c = max(c + rk * (rf.rgb - sky * rf.a), c * .12); }
      #endif
      if (!(c.r + c.g + c.b < 6e4)) c = vec3(.2); // un valor imposible no debe contagiar al resplandor
      #ifdef AO
        vec2 ac = texture2D(tAO, u).rg; float a = ac.r; c *= 1. - conK * (1. - ac.g); a = mix(a, 1., .55 * smoothstep(.5, 2.2, lum(c))); vec3 k = max(vec3(a), ((a * .55 - .45) * a + .90) * a); c *= mix(vec3(1.), k, aoK);
      #endif
      gl_FragColor = vec4(clamp(c, 0., 400.), 1.); }`,
  // antialias temporal: suma lo que se vio en los fotogramas anteriores, llevado a donde está ahora. El pasado se recorta a los colores
  // que hay alrededor de cada píxel, para que lo que se mueve o aparece no deje estela
  taa: `varying vec2 u; uniform sampler2D t, tOld; uniform mat4 inv, prev, mI[${MOVERS}], mD[${MOVERS}]; uniform int mN; uniform vec2 px, po, jit; uniform float keep, uCalma; ${DEPTH} ${LUM} ${NDC} // px: píxel de lo que se ha dibujado; po: píxel de la imagen final, igual o más pequeño
    vec3 yc(vec3 c){ return vec3(dot(c, vec3(.25, .5, .25)), dot(c, vec3(.5, 0., -.5)), dot(c, vec3(-.25, .5, -.25))); } vec3 cy(vec3 c){ float q = c.x - c.z; return vec3(q + c.y, c.x + c.z, q - c.y); }
    vec3 sq(vec3 c){ return c / (1. + max(c.r, max(c.g, c.b))); } vec3 un(vec3 c){ return c / max(1. - max(c.r, max(c.g, c.b)), 1e-3); } // un destello suelto no puede dominar la suma
    vec3 old(vec2 p){ vec2 s = p / po, c = floor(s - .5) + .5, f = s - c, w0 = f * (-.5 + f * (1. - .5 * f)), w1 = 1. + f * f * (-2.5 + 1.5 * f), w2 = f * (.5 + f * (2. - 1.5 * f)), w3 = f * f * (-.5 + .5 * f), w = w1 + w2, m = (c + w2 / w) * po, a = (c - 1.) * po, b = (c + 2.) * po;
      vec4 r = vec4(texture2D(tOld, m).rgb, 1.) * w.x * w.y + vec4(texture2D(tOld, vec2(m.x, a.y)).rgb, 1.) * w.x * w0.y + vec4(texture2D(tOld, vec2(a.x, m.y)).rgb, 1.) * w0.x * w.y + vec4(texture2D(tOld, vec2(b.x, m.y)).rgb, 1.) * w3.x * w.y + vec4(texture2D(tOld, vec2(m.x, b.y)).rgb, 1.) * w.x * w3.y; return max(r.rgb / r.a, 0.); }
    void main(){ vec3 s = vec3(0.), m1 = vec3(0.), m2 = vec3(0.); float w = 0., zn = FONDO; vec2 at = u; vec2 jp = jit / px, k2 = px / po, c0 = u; float rr = dot(k2, k2) * .5, up = step(1.02, rr); vec3 sh = vec3(0.); float wh = 0.; if (up > .5) { c0 = (floor((u + jit) / px) + .5) * px; jp += (u - c0) / px; }
      for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) { vec2 o = vec2(i, j), p = c0 + o * px; vec3 c = yc(sq(texture2D(t, p).rgb)); vec2 e = o - jp; float k = exp(-2.2 * dot(e, e)); s += c * k; w += k; if (up > .5) { k = exp(-2.2 * dot(e, e) * rr); sh += c * k; wh += k; } m1 += c; m2 += c * c; float d = textureLod(tDepth, p, 0.).r; if (CERCA(d, zn)) { zn = d; at = p; } }
      s /= w; m1 /= 9.; vec3 dv = sqrt(max(m2 / 9. - m1 * m1, 0.)) * mix(1.15, 1.3, up); float sure = 1.; if (up > .5) { sure = clamp(wh, .12, 1.); sh /= max(wh, 1e-4); } // al ampliar, cada píxel final solo se fía de este fotograma si una muestra le ha caído cerca
      vec4 q = inv * PUNTO(at, zn); vec3 p = q.xyz / q.w, b = p; float own = 0.; for (int i = 0; i < ${MOVERS}; i++) { if (i >= mN) break; vec3 l = (mI[i] * vec4(p, 1.)).xyz; if (abs(l.x) < 2.25 && abs(l.z) < 1.12 && l.y > .02 && l.y < 1.75) { b = (mD[i] * vec4(p, 1.)).xyz; own = 1.; break; } }
      vec4 c = prev * vec4(b, 1.); vec2 v = at - jit - (c.xy / c.w * .5 + .5), h = u - v; if (c.w <= 0. || keep < .01 || h.x < 0. || h.y < 0. || h.x > 1. || h.y > 1.) { gl_FragColor = vec4(un(max(cy(s), 0.)), 1.); return; }
      float L = length(v / po), calma = (1. - own) * (1. - smoothstep(1.5, 9., L)) * uCalma; dv *= mix(1., 1.8, calma); // lo que apenas se mueve en pantalla y no es un coche: las rayas, los focos y las letras más finas que un píxel entran y salen con cada desplazamiento de la cámara y temblaban; aquí se fía más de lo que ya sabía
      vec3 g = yc(sq(old(h))), d = g - m1, r = abs(d / max(dv, 1e-4)); float mx = max(r.x, max(r.y, r.z)); if (mx > 1.) g = m1 + d / mx; float a = (1. - keep * mix(1., .90, smoothstep(2., 40., L))) * mix(1., .5, calma) * mix(sure, 1., smoothstep(6., 30., L)); a = mix(a, .5, clamp((mx - 3.) * .06, 0., 1.)); // si el pasado no se parece nada, cuenta menos
      gl_FragColor = vec4(un(max(cy(mix(g, up > .5 ? mix(sh, s, max(clamp((mx - 1.5) * .5, 0., 1.), smoothstep(6., 30., L))) : s, a)), 0.)), 1.); }`,
  // desenfoque de movimiento sobre la imagen ya limpia
  blur: `varying vec2 u; uniform sampler2D t, tVel; uniform vec2 px, jit; ${IGN}
    void main(){ vec3 c = texture2D(t, u).rgb, c0 = c; vec4 v = texture2D(tVel, u + jit); float L = length(v.xy / px); if (L > .7) { float j = ign(gl_FragCoord.xy) - .5, w = 1.; for (int i = 0; i < BLUR; i++) { float f = (float(i) + .5 + j) / float(BLUR) - .5; vec2 p = clamp(u + v.xy * f, px, 1. - px); vec4 s = texture2D(tVel, p); float k = s.z < v.z - .04 * v.z - .3 ? clamp(length(s.xy / px) / L * 1.5 - .5, 0., 1.) : 1.; if (s.w > .5 && v.w < .5) k *= clamp(length(s.xy) / length(v.xy), 0., 1.); c += texture2D(t, p).rgb * k; w += k; } c /= w;
      if (v.w < .5) { float a = 0.; for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) a += texture2D(tVel, u + jit + vec2(i, j) * px).w * (i == 0 ? 2. : 1.) * (j == 0 ? 2. : 1.); c = mix(c, c0, a / 16.); } } gl_FragColor = vec4(c, 1.); }`, // en el contorno de un coche, el punto lleva parte de chapa y esa parte no se arrastra: si no, el borde salía en escalera
  // profundidad de campo: reúne en espiral lo que cae dentro del círculo de confusión
  dofPre: `varying vec2 u; uniform sampler2D t; uniform vec4 foc; ${DEPTH} ${LUM} float coc(float z){ float f = z - foc.x; f = sign(f) * max(0., abs(f) - foc.y); return clamp(f / z * foc.z, -foc.w, foc.w); }
    void main(){ vec3 c = min(texture2D(t, u).rgb, vec3(30.)); gl_FragColor = vec4(c, coc(zAt(u))); }`,
  dof: `varying vec2 u; uniform sampler2D t; uniform vec2 px; uniform float maxR; ${IGN}
    void main(){ vec4 c0 = texture2D(t, u); vec3 s = c0.rgb; float w = 1., cs = abs(c0.a), r = .6, a = ign(gl_FragCoord.xy) * 6.283; for (int i = 0; i < 72; i++) { a += 2.39996323; r += 1.1 * maxR * maxR * .5 / 72. / r; if (r > maxR) break; vec4 q = texture2D(t, u + vec2(cos(a), sin(a)) * px * r); float cq = abs(q.a); if (q.a > c0.a) cq = clamp(cq, 0., abs(c0.a) * 2.); float m = smoothstep(r - .6, r + .6, cq); s += mix(s / w, q.rgb, m); w += 1.; } gl_FragColor = vec4(s / w, c0.a); }`,
  // la mezcla se promedia con los puntos de al lado: con uno solo, el contorno del coche salía a puntos sobre el fondo desenfocado
  dofMix: `varying vec2 u; uniform sampler2D t, tDof; uniform vec4 foc; uniform vec2 px, jit; ${DEPTH} void main(){ float m = 0.; for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) { float z = zAt(u + jit + vec2(i, j) * px), f = max(0., abs(z - foc.x) - foc.y) / z * foc.z; m += smoothstep(.5, 1.6, f) * (i == 0 ? 2. : 1.) * (j == 0 ? 2. : 1.); } vec3 b = texture2D(tDof, u).rgb; gl_FragColor = vec4(mix(texture2D(t, u).rgb, b, m / 16.), 1.); }`,
  // resplandor: baja en pirámide y vuelve a subir
  down: `varying vec2 u; uniform sampler2D t; uniform vec2 px; uniform float first; ${LUM} vec3 g(float x, float y){ return texture2D(t, u + vec2(x, y) * px).rgb; } vec4 k(vec3 a, vec3 b, vec3 c, vec3 d){ vec3 m = (a + b + c + d) * .25; float w = first > .5 ? 1. / (1. + lum(m) * .35) : 1.; return vec4(m * w, w); }
    void main(){ vec3 a = g(-2., 2.), b = g(0., 2.), c = g(2., 2.), d = g(-2., 0.), e = g(0., 0.), f = g(2., 0.), h = g(-2., -2.), i = g(0., -2.), j = g(2., -2.), l = g(-1., 1.), m = g(1., 1.), n = g(-1., -1.), o = g(1., -1.); vec4 s = k(l, m, n, o) * .5 + (k(a, b, d, e) + k(b, c, e, f) + k(d, e, h, i) + k(e, f, i, j)) * .125; gl_FragColor = vec4(max(s.rgb / s.a, vec3(0.)), 1.); }`,
  up: `varying vec2 u; uniform sampler2D t, tHi; uniform vec2 px; uniform float k; vec3 g(float x, float y){ return texture2D(t, u + vec2(x, y) * px).rgb; } void main(){ vec3 b = (g(-1., 1.) + g(1., 1.) + g(-1., -1.) + g(1., -1.)) + 2. * (g(0., 1.) + g(-1., 0.) + g(1., 0.) + g(0., -1.)) + 4. * g(0., 0.); gl_FragColor = vec4(mix(texture2D(tHi, u).rgb, b / 16., k), 1.); }`,
  // rayos: el cielo que se ve alrededor del sol, arrastrado hacia fuera
  rays: `varying vec2 u; uniform sampler2D t; uniform vec3 sp; uniform float aspect; ${DEPTH} ${IGN} ${LUM}
    void main(){ vec2 d = (sp.xy - u); float j = ign(gl_FragCoord.xy); vec3 s = vec3(0.); float w = 0.; for (int i = 0; i < 20; i++) { float f = (float(i) + j) / 20.; vec2 p = u + d * f * .92; if (p.x < 0. || p.y < 0. || p.x > 1. || p.y > 1.) continue; float e = 1. - .7 * f, sk = zAt(p) > ${CIELO} ? 1. : 0.; vec2 q = (p - sp.xy) * vec2(aspect, 1.); s += min(texture2D(t, p).rgb, vec3(12.)) * sk * exp(-dot(q, q) * 14.) * e; w += e; } vec2 q = d * vec2(aspect, 1.); gl_FragColor = vec4(s / max(w, 5.) * sp.z * exp(-dot(q, q) * 1.6), 1.); }`,
  // luz media de la escena, con más peso en el centro y adaptación lenta
  expo: `uniform sampler2D t, tOld; uniform float k, kd; ${LUM} void main(){ float s = 0., w = 0.; for (int i = 0; i < 12; i++) for (int j = 0; j < 8; j++) { vec2 p = (vec2(i, j) + .5) / vec2(12., 8.); vec2 q = p * 2. - 1.; float g = exp(-dot(q, q) * 1.1); s += log(clamp(lum(textureLod(t, p, 0.).rgb), .004, 12.)) * g; w += g; } float n = s / w, o = texture2D(tOld, vec2(.5)).r; gl_FragColor = vec4(k >= 1. || !(abs(o) < 20.) ? n : mix(o, n, n > o ? k : kd), 0., 0., 1.); }`,
  // revelado: exposición, viñeta, curva fílmica y color del circuito
  tone: `varying vec2 u; varying float vSun; uniform sampler2D t, tBloom, tRays, tExpo; uniform float expo, key, ev, bloom, aspect, vig, ca, raysK, drops, tm; uniform vec4 fl; uniform vec3 lift, gain; uniform vec2 sc; uniform vec4 wk[2]; uniform vec2 wz; uniform vec3 tLo, tHi, veil; uniform float hot; ${DEPTH} ${LUM}
    // curva fílmica con pie y hombro suaves (Uchimura): por canal da el virado del negativo y por brillo conserva el tono; se mezclan
    float gt(float x){ const float P = 1., a = 1., m = .22, l = .40, c = 1.33; float l0 = (P - m) * l / a, S0 = m + l0, S1 = m + a * l0, C2 = a * P / (P - S1), w0 = 1. - smoothstep(0., m, x), w2 = step(m + l0, x), w1 = 1. - w0 - w2; return m * pow(x / m, c) * w0 + (m + a * (x - m)) * w1 + (P - (P - S1) * exp(-C2 * (x - S0) / P)) * w2; }
    vec3 film(vec3 c){ c = mat3(.955, .018, .016, .035, .955, .034, .010, .027, .950) * c; vec3 a = vec3(gt(c.r), gt(c.g), gt(c.b)); float m = max(c.r, max(c.g, c.b)), t = gt(m); vec3 b = c * (t / max(m, 1e-5)); b = mix(b, vec3(t), .55 * smoothstep(.75, 1., t)); c = mix(a, b, .45); c = max(c * gain + lift, 0.); c = pow(c / .22, vec3(sc.y)) * .22 * step(c, vec3(.22)) + c * step(vec3(.22), c); return clamp(max(vec3(0.), lum(c) + (c - lum(c)) * sc.x), 0., 1.); }
    float h1(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    // gotas en la lente: cada casilla tiene la suya, que aparece, resbala un poco y se seca; dentro, la imagen se ve del revés
    vec2 lens(vec2 p, float n, float seed){ vec2 g = p * vec2(aspect, 1.) * n, i = floor(g); float a = h1(i + seed), T = tm * (.10 + .12 * a) + a * 9., k = fract(T), b = h1(i + seed + floor(T) * 3.7); if (b > drops * .55) return vec2(0.); vec2 c = vec2(.3 + .4 * h1(i + seed + b), .35 + .4 * h1(i + seed + 5. + b) - k * k * .22), e = fract(g) - c; e.y *= .8; float r = (.07 + .15 * h1(i + b * 7.)) * smoothstep(0., .04, k) * (1. - .6 * k), m = smoothstep(r, r * .72, length(e)); return -e * m * 1.9 / n * vec2(1. / aspect, 1.); }
    // aire revuelto detrás de un coche: lo que se ve a través tiembla un pelo, como el calor sobre el asfalto
    float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1., 0.)), f.x), mix(h1(i + vec2(0., 1.)), h1(i + 1.), f.x), f.y) - .5; }
    vec2 air(vec2 p){ vec2 o = vec2(0.); for (int i = 0; i < 2; i++) { if (wk[i].w < .004) continue; vec2 e = (p - wk[i].xy) * vec2(aspect, 1.) / wk[i].z; float r = dot(e, e); if (r > 5.) continue; float m = wk[i].w * exp(-r * 1.1) * smoothstep(wz[i] - 1.6, wz[i] - .2, zAt(p)); if (m < .01) continue; vec2 q = e * 3.4 + vec2(float(i) * 7.3, 0.), v = vec2(tm * 1.1, -tm * 4.2); o += m * (vec2(vn(q + v), vn(q + v + 31.7)) + .5 * vec2(vn(q * 2.3 + v * 1.9), vn(q * 2.3 + v * 1.9 + 11.3))) * min(1., wk[i].z * 9.); } return o * .0026 * vec2(1. / aspect, 1.); }
    // aire caliente sobre el asfalto al sol: lo que está lejos y pegado al suelo ondula
    vec2 shimmer(vec2 p){ float z = zAt(p), m = hot * smoothstep(60., 240., z) * (1. - smoothstep(420., 900., z)); if (m < .02) return vec2(0.); vec2 q = p * vec2(aspect, 1.) * vec2(70., 170.) + vec2(0., -tm * 2.6); return vec2(vn(q), .6 * vn(q + 19.3)) * m * .0024 * vec2(1. / aspect, 1.); }
    // virado partido: las sombras hacia un color y las luces hacia otro, sin cambiar el brillo
    vec3 split(vec3 c){ float l = lum(c); vec3 k = mix(tLo, tHi, smoothstep(.02, .55, l)); vec3 o = c * k; return clamp(o * (l / max(lum(o), 1e-4)), 0., 1.); }
    // destello del sol en la lente: halo pegado al sol y tres reflejos tenues en la línea que pasa por el centro. vSun (sombreador de vértices): cuánto sol queda a la vista
    float spot(vec2 p, vec2 c, float r, float s){ return 1. - smoothstep(r * (1. - s), r, length((p - c) * vec2(aspect, 1.))); }
    vec3 flare(vec2 p){ vec2 s = fl.xy, a = vec2(.5) - s, e = (p - s) * vec2(aspect, 1.); float q = dot(e, e), g = atan(e.y, e.x); vec3 o = vec3(1., .90, .74) * (.10 * exp(-q * 26.) + .05 * exp(-q * 420.) + .022 * exp(-abs(e.y) * 95.) * exp(-abs(e.x) * 3.2)) * (1. + .16 * sin(g * 11.) * exp(-q * 8.));
      o += vec3(.35, .75, .55) * .016 * spot(p, s + a * 1.36, .055, .22) + vec3(.55, .60, 1.) * .012 * spot(p, s + a * 1.72, .115, .12) + vec3(1., .62, .36) * .018 * spot(p, s + a * .62, .026, .35); return o; }
    void main(){ vec2 d = u - .5; float r2 = dot(d * vec2(aspect, 1.), d * vec2(aspect, 1.)); vec2 o = d * r2 * ca, w = u + air(u); if (hot > .01) w += shimmer(w); if (drops > .01) w = clamp(w + (lens(u, 9., 1.) + lens(u + .37, 17., 11.)) * smoothstep(.015, .16, r2), 0., 1.); vec3 c = vec3(texture2D(t, w - o).r, texture2D(t, w).g, texture2D(t, w + o).b); vec3 b = texture2D(tBloom, u).rgb; c = mix(c, b, bloom);
      c += texture2D(tRays, u).rgb * raysK; if (veil.r > .001) { vec2 e = (u - fl.xy) * vec2(aspect, 1.); c += veil * (exp(-dot(e, e) * 2.4) + .25 * exp(-dot(e, e) * .5)) * (1. - exp(-zAt(u) / 420.)) * (.3 + .7 * vSun); } /* velo de luz: el aire entre la cámara y lo lejano se enciende hacia el sol */ if (vSun > .004) c += flare(u) * vSun * fl.z; float a = texture2D(tExpo, vec2(.5)).r; c *= expo * exp2(clamp((log(key) - a) / .6931 * .55, -ev, ev * .45)); /* cierra más de lo que abre: los coches no se queman desde un habitáculo oscuro */ c *= 1. - vig * smoothstep(.12, 1.15, r2);
      c = split(film(max(c, 0.))); gl_FragColor = vec4(mix(c * 12.92, 1.055 * pow(max(c, 1e-6), vec3(1. / 2.4)) - .055, step(.0031308, c)), 1.); }`,
  // último repaso: bordes suaves, nitidez y grano de película
  last: `varying vec2 u; uniform sampler2D t; uniform vec2 px; uniform float seed, grain, sharp; const vec3 L = vec3(.299, .587, .114); float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    void main(){ vec3 m = texture2D(t, u).rgb, n = texture2D(t, u + vec2(0., px.y)).rgb, s = texture2D(t, u - vec2(0., px.y)).rgb, e = texture2D(t, u + vec2(px.x, 0.)).rgb, w = texture2D(t, u - vec2(px.x, 0.)).rgb;
      float a = dot(texture2D(t, u + px * vec2(-.5, .5)).rgb, L), b = dot(texture2D(t, u + px * vec2(.5, .5)).rgb, L), c = dot(texture2D(t, u + px * vec2(-.5, -.5)).rgb, L), d = dot(texture2D(t, u + px * vec2(.5, -.5)).rgb, L), lm = dot(m, L), lo = min(lm, min(min(a, b), min(c, d))), hi = max(lm, max(max(a, b), max(c, d))); vec3 o;
      if (FXAA > 0 && hi - lo > max(.045, hi * .14)) { vec2 g = vec2(-((a + b) - (c + d)), (a + c) - (b + d)); float k = 1. / (min(abs(g.x), abs(g.y)) + max((a + b + c + d) * .03125, .0078125)); g = clamp(g * k, -8., 8.) * px; vec3 A = .5 * (texture2D(t, u + g * -.1666667).rgb + texture2D(t, u + g * .1666667).rgb), B = A * .5 + .25 * (texture2D(t, u - g * .5).rgb + texture2D(t, u + g * .5).rgb); float lb = dot(B, L); o = lb < lo || lb > hi ? A : B; }
      else { vec3 mn = min(m, min(min(n, s), min(e, w))), mx = max(m, max(max(n, s), max(e, w))), am = sqrt(clamp(min(mn, 1. - mx) / max(mx, 1e-4), 0., 1.)) * -sharp; o = clamp((m + (n + s + e + w) * am) / (1. + 4. * am), 0., 1.); }
      vec2 q = gl_FragCoord.xy + seed; float z = h(q) + h(q + 17.31) - 1.; o += z * (grain * (1. - .6 * dot(o, L)) + .0025); gl_FragColor = vec4(o, 1.); }`,
};

const ONE = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0), aoDefs = q => ({ CS: q.ao > 2 ? 10 : 6, SL: q.ao > 2 ? 3 : 2, ST: q.ao > 2 ? 5 : 4 });
export class Post {
  constructor(renderer, scene, cam) {
    this.r = renderer; this.s = scene; this.c = cam; this.pr = this.dyn = 1; this.w = this.h = 4; this.q = QUALITY.ultra; this.level = 'ultra';
    this.focus = null; this.sun = new THREE.Vector3(0, 1, 0); this.movers = []; this.fx = { ...EFFECTS }; this.look = { exposure: 1, key: .3, ev: .6, sat: 1.12, con: 1.07, lift: [0, 0, 0], gain: [1, 1, 1], rays: .5, vig: .16 }; this.fresh = 2; this.sky = new THREE.Color(.5, .6, .7); this.frame = 0; this.haze = null; this.ca = 0; this.jit = new THREE.Vector2(); this.flare = 0; /* cuánto deslumbra el sol en este circuito */ this.hot = 0; /* aire caliente sobre el asfalto, 0..1 */ this.rush = 0; this.wake = [0, 0].map(() => new THREE.Vector4(0, 0, 1, 0)); this.wakeZ = new THREE.Vector2(); /* aire revuelto a la vista: centro y radio en pantalla, fuerza, y a qué distancia empieza (estela.js) */ this.drops = 0; /* lluvia en la lente, 0..1 */ this.tm = 0; // aberración de la lente y arrastre de los bordes: los mueve ScreenFeedback
    this.quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)).setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2)), null); this.quad.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.quad); this.qc = new THREE.Camera(); this.rev = !!renderer.state.buffers.depth.getReversed(); this.qc._reversedDepth = this.rev; /* el cuadro no usa la profundidad: que no intente cambiarle la proyección */ this.m = {};
    const e = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter }; this.expo = [new THREE.WebGLRenderTarget(1, 1, e), new THREE.WebGLRenderTarget(1, 1, e)];
    this.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.black.needsUpdate = true; this.pvp = new THREE.Matrix4(); this.last = new THREE.Vector3(1e9); this.mI = Array.from({ length: MOVERS }, () => new THREE.Matrix4()); this.mD = Array.from({ length: MOVERS }, () => new THREE.Matrix4());
  }
  mat(n, u, defs = {}) { if (this.rev && (n === 'vel' || n === 'taa' || n === 'ssrAcum')) defs = { ...defs, REV: 1 }; const k = n + JSON.stringify(defs); let m = this.m[k]; if (!m) { m = this.m[k] = new THREE.ShaderMaterial({ vertexShader: n === 'tone' ? VSUN : VS, fragmentShader: SH[n], uniforms: {}, defines: defs, depthTest: false, depthWrite: false, toneMapped: false }); for (const [, l] of (SH[n] + (n === 'tone' ? VSUN : '')).matchAll(/uniform (?:highp |mediump |lowp )?\w+ ([^;]+);/g)) for (const q of l.split(',')) m.uniforms[q.replace(/\[.*/, '').trim()] = { value: null }; } for (const q in u) (m.uniforms[q] ||= { value: null }).value = u[q]; return m; }
  pass(n, u, to, defs) { this.quad.material = this.mat(n, u, defs); this.r.setRenderTarget(to); this.r.render(this.qs, this.qc); }
  setQuality(k, q = QUALITY[k], dyn = this.dyn, pr = this.pr) { const id = k + JSON.stringify(q); if (id === this.id && this.main) return; this.dyn = dyn; this.pr = pr; this.id = id; this.level = k; this.q = q; this.build(); }
  /** ¿Antialias temporal? Lo elige la calidad y se puede quitar en los efectos, salvo que se haya pedido por su nombre. */
  temporal() { return !!(this.q.taa && (this.q.aa || this.fx.taa)); }
  /** Parte de la resolución a la que se dibuja la escena, con lo que haya bajado por falta de fluidez. */
  get scale() { return Math.max(.33, (this.temporal() ? this.q.scale : this.q.plain) || 1) * this.dyn; }
  setDyn(v) { if (v === this.dyn) return; this.dyn = v; this.build(); }
  setPixelRatio(r) { if (r === this.pr) return; this.pr = r; this.build(); }
  setSize(w, h) { if (w === this.w && h === this.h && this.main) return; this.w = w; this.h = h; this.build(); }
  build() {
    this.free(); const q = this.q, T = this.isT = this.temporal(), k = this.scale, W = Math.max(2, Math.round(this.w * this.pr * k)), H = Math.max(2, Math.round(this.h * this.pr * k)), OW = T ? Math.max(2, Math.round(this.w * this.pr)) : W, OH = T ? Math.max(2, Math.round(this.h * this.pr)) : H, rt = (w, h, o) => { const t = new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), { ...HALFS, ...o }); this.all.push(t); return t; }; this.W = W; this.H = H; this.px = new THREE.Vector2(1 / W, 1 / H); this.OW = OW; this.OH = OH; this.po = new THREE.Vector2(1 / OW, 1 / OH); /* W, H: lo que se dibuja; OW, OH: la imagen después del antialias temporal */ const w2 = W + 1 >> 1, h2 = H + 1 >> 1;
    const d = new THREE.DepthTexture(W, H, this.rev ? THREE.FloatType : THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter; this.main = rt(W, H, { depthBuffer: true, depthTexture: d, samples: q.samples }); this.a = rt(W, H); this.b = rt(OW, OH); this.c2 = W === OW && H === OH ? this.a : q.blur || q.dof ? rt(OW, OH) : this.b; if (T) this.hist = [rt(OW, OH), rt(OW, OH)]; this.ldr = rt(OW, OH, { type: THREE.UnsignedByteType }); if (q.smaa) { this.smaa ||= new Smaa(this); this.smaaT = [rt(OW, OH, { type: THREE.UnsignedByteType }), rt(OW, OH, { type: THREE.UnsignedByteType }), rt(OW, OH, { type: THREE.UnsignedByteType })]; }
    if (q.ao) { this.ao = [0, 0].map(() => rt(w2, h2, { type: THREE.UnsignedByteType, format: THREE.RGFormat })); } if (q.ssr) this.ssr = [0, 0, 0].map(() => rt(w2, h2)); if (q.blur) this.vel = rt(W, H, { magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter }); if (q.dof) this.dof = [rt(w2, h2), rt(w2, h2)]; if (q.rays) this.rays = [rt(W >> 2, H >> 2), rt(W >> 2, H >> 2)];
    this.mips = []; for (let i = 1, w = OW, h = OH; i <= 7; i++) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); this.mips.push([rt(w, h), i < 7 ? rt(w, h) : null]); if (h < 12) break; } this.fresh = 2;
  }
  free() { this.all?.forEach(t => { t.depthTexture?.dispose(); t.dispose(); }); this.all = []; }
  /** Prepara de una vez todos los sombreadores del revelado para una calidad (la actual, si no se dice), sin bloquear. */
  async warm(q = this.q) {
    const r = this.r, tg = r.getRenderTarget(), group = L => { const s = new THREE.Scene(); for (const [n, d] of L) s.add(new THREE.Mesh(this.quad.geometry, this.mat(n, {}, d))); return s; }, AO = q.ao ? { AO: 1 } : {};
    if (q.ssr) AO.SSR = 1; const L = [['mix', AO], ['down'], ['up'], ['expo'], ['tone']]; if (q.taa) L.push(['taa']); if (q.ao) L.push(['ao', aoDefs(q)], ['aoBlur']); if (q.ssr) L.push(['ssr', { SR: q.ssr }], ['ssrBlur'], ['ssrAcum']); if (q.blur) L.push(['vel'], ['blur', { BLUR: q.blur }]); if (q.dof) L.push(['dofPre'], ['dof'], ['dofMix']); if (q.rays) L.push(['rays']);
    r.setRenderTarget(this.main); const a = r.compileAsync(group(L), this.qc); r.setRenderTarget(null); const b = r.compileAsync(group([['last', { FXAA: this.fxaa(q) }]]), this.qc); r.setRenderTarget(tg); await Promise.all([a, b]);
  }
  fxaa(q = this.q) { return q.taa && (q.aa || this.fx.taa) ? 0 : q.fxaa ?? 1; }
  /** Olvida el fotograma anterior (cambios de cámara y de circuito). */
  cut() { this.fresh = 2; }
  /** Un fotograma; `pre` son dibujos en otras texturas que hacen falta antes. */
  render(dt = 1 / 60, pre = []) {
    for (const f of pre) f(); if (this.temporal() !== this.isT) this.build();
    const r = this.r, c = this.c, q = this.q, X = this.fx, L = this.look, ac = r.autoClear, half = new THREE.Vector2(1 / (this.W + 1 >> 1), 1 / (this.H + 1 >> 1)), asp = this.W / this.H, taa = this.isT, ao = q.ao && X.ao, ssr = q.ssr && X.ssr;
    if (c.position.distanceToSquared(this.last) > 60) this.fresh = Math.max(this.fresh, 1); this.last.copy(c.position); this.frame = (this.frame + 1) % 64;
    // la cámara se desplaza una fracción de píxel por fotograma; `flat` es la proyección sin ese temblor
    const PM = c.projectionMatrix, P = PM.elements, flat = new THREE.Matrix4().copy(PM), J = this.jit.set(0, 0); if (taa) { const h = HALTON[this.frame % (this.scale < .9 ? 32 : 16)]; J.set(h[0] / this.W, h[1] / this.H); P[8] -= 2 * J.x; P[9] -= 2 * J.y; c.projectionMatrixInverse.copy(PM).invert(); }
    this.oculta?.antes(this.movers.filter(o => o.visible), this.fresh > 0 || !!this.focus); const Z = this.haze?.visible ? this.haze : null; if (Z) Z.visible = false; r.autoClear = true; r.setRenderTarget(this.main); r.render(this.s, c); r.autoClear = false; const D = this.main.depthTexture, nf = this.rev ? new THREE.Vector2(c.far, c.near) : new THREE.Vector2(c.near, c.far), dep = { tDepth: D, nf }, fr = taa ? this.frame % 16 : 0;
    const pj = new THREE.Vector4(P[0], P[5], P[8], P[9]), toV = v => v.clone().transformDirection(c.matrixWorldInverse); if (ao) { this.pass('ao', { ...dep, pj, px: this.px, aspect: asp, sunV: toV(this.sun), fr }, this.ao[0], aoDefs(q)); this.pass('aoBlur', { ...dep, t: this.ao[0].texture, px: half }, this.ao[1]); }
    if (ssr) { this.pass('ssr', { ...dep, t: this.main.texture, pj, px: this.px, up: toV(UP), fr }, this.ssr[0], { SR: q.ssr }); this.pass('ssrBlur', { ...dep, t: this.ssr[0].texture, px: half }, this.ssr[1]); }
    // movimiento desde el fotograma anterior
    const vp = new THREE.Matrix4().multiplyMatrices(PM, c.matrixWorldInverse), mb = q.blur && X.blur > 0 && !this.fresh && !this.focus; let n = 0; const move = {}; if (q.blur || taa) {
      const near = o => o.userData.lejos = o.position.distanceToSquared(c.position); // los más cercanos primero: si hay más coches que sitio, el tuyo nunca se queda fuera
      for (const o of this.movers.filter(o => o.visible).sort((a, b) => near(a) - near(b))) { o.updateMatrixWorld(); const B = o.userData.body || o, P0 = o.userData.prevM ||= new THREE.Matrix4().copy(B.matrixWorld); if (n < MOVERS) { this.mI[n].copy(o.matrixWorld).invert(); this.mD[n].copy(B.matrixWorld).invert().premultiply(P0); n++; } P0.copy(B.matrixWorld); } this.nMov = n; // `body`: la carrocería, que además sube, baja y cabecea sobre las ruedas
      Object.assign(move, { inv: vp.clone().invert(), prev: this.pvp.clone(), mI: this.mI, mD: this.mD, mN: n, jit: J });
      if (mb) this.pass('vel', { ...dep, ...move, rush: this.rush * Math.min(1, X.blur * 1.6), shut: Math.min(1, X.blur * (1 + .9 * Math.min(1, this.rush / .024)) / 60 / Math.max(dt, .001)) /* cuanto más deprisa, más abierto */ }, this.vel); }
    if (ssr && taa) { this.pass('ssrAcum', { ...dep, inv: move.inv, prev: move.prev, jit: J, t: this.ssr[1].texture, tOld: this.ssr[2].texture, px: half, keep: this.fresh ? 0 : .88 }, this.ssr[0]); this.ssr.push(this.ssr.shift()); } // el recién hecho queda el último: es el que se pinta y el pasado del siguiente
    this.pass('mix', { t: this.main.texture, tAO: ao ? this.ao[1].texture : null, tSSR: ssr ? this.ssr[taa ? 2 : 1].texture : null, sky: this.sky, aoK: 1, conK: L.contact ?? .62 }, this.a, { ...(ao ? { AO: 1 } : {}), ...(ssr ? { SSR: 1 } : {}) }); let hdr = this.a;
    if (Z) { const h = Z.material.uniforms; Z.visible = true; h.tDepth.value = D; h.nf.value.copy(nf); h.px.value.copy(this.px); h.soft.value = 1; r.setRenderTarget(hdr); r.render(Z, c); h.soft.value = 0; h.tDepth.value = null; } // humo: cada bocanada es una esfera y tapa según lo que cabe de ella delante de la chapa o del suelo, sin cortes
    if (taa) { this.pass('taa', { ...dep, ...move, t: hdr.texture, tOld: this.hist[0].texture, px: this.px, po: this.po, keep: this.fresh ? 0 : .92, uCalma: this.calma ?? 1 }, this.hist[1]); this.hist.reverse(); hdr = this.hist[0]; PM.copy(flat); c.projectionMatrixInverse.copy(PM).invert(); }
    this.pvp.multiplyMatrices(PM, c.matrixWorldInverse); const free = () => hdr === this.c2 ? this.b : this.c2;
    if (mb) { const to = free(); this.pass('blur', { t: hdr.texture, tVel: this.vel.texture, px: this.po, jit: J, fr }, to, { BLUR: q.blur }); hdr = to; }
    if (this.focus && q.dof && X.dof) { const R = this.H * .0125, f = this.focus, foc = new THREE.Vector4(f.d, f.range, R * (f.k || 1), R * 1.0), to = free(); this.pass('dofPre', { ...dep, t: hdr.texture, foc }, this.dof[0]); this.pass('dof', { t: this.dof[0].texture, px: half, maxR: R, fr }, this.dof[1]); this.pass('dofMix', { ...dep, t: hdr.texture, tDof: this.dof[1].texture, px: this.px, jit: J, foc: new THREE.Vector4(f.d, f.range, R * (f.k || 1), R) }, to); hdr = to; }
    // resplandor
    const M = this.mips; let src = hdr.texture, sp = this.po; M.forEach(([d], i) => { this.pass('down', { t: src, px: sp, first: i ? 0 : 1 }, d); src = d.texture; sp = new THREE.Vector2(1 / d.width, 1 / d.height); });
    this.pass('expo', { t: src, tOld: this.expo[0].texture, k: this.fresh ? 1 : 1 - Math.exp(-dt * 2.6), kd: this.fresh ? 1 : 1 - Math.exp(-dt * 1.0) }, this.expo[1]); this.expo.reverse(); // a la luz el ojo se hace enseguida; a la sombra, despacio
    for (let i = M.length - 2; i >= 0; i--) { const lo = i === M.length - 2 ? M[i + 1][0] : M[i + 1][1]; this.pass('up', { t: lo.texture, tHi: M[i][0].texture, px: new THREE.Vector2(1 / lo.width, 1 / lo.height), k: .62 }, M[i][1]); }
    let rays = null, glare = 0; const s = this.sun.clone().multiplyScalar(4000).add(c.position).project(c), f = c.getWorldDirection(new THREE.Vector3()).dot(this.sun), sx = s.x * .5 + .5, sy = s.y * .5 + .5;
    if (q.rays && X.rays && L.rays > 0 && f > .15 && Math.abs(s.x) < 2.2 && Math.abs(s.y) < 2.2) { this.pass('rays', { ...dep, t: hdr.texture, sp: new THREE.Vector3(sx, sy, Math.min(1, (f - .15) * 2.5)), aspect: asp, fr }, this.rays[0]); this.pass('up', { t: this.rays[0].texture, tHi: this.black, px: new THREE.Vector2(1.6 / this.rays[0].width, 1.6 / this.rays[0].height), k: 1 }, this.rays[1]); rays = this.rays[1].texture; }
    if (X.flare && q.rays && f > .2) glare = this.flare * Math.max(0, 1 - Math.max(0, Math.abs(s.x) - .92) * 9) * Math.max(0, 1 - Math.max(0, Math.abs(s.y) - .92) * 9);
    const T = TONES[X.tono] || TONES[0]; this.pass('tone', { t: hdr.texture, tBloom: M[0][1].texture, tRays: rays || this.black, tExpo: this.expo[0].texture, expo: L.exposure * (this.focus ? 1.16 : 1.04), key: L.key, ev: X.adapt ? L.ev : 0, bloom: X.bloom ? L.bloom ?? .055 : 0, aspect: asp, vig: L.vig + T.vig, tLo: new THREE.Vector3(...T.lo).lerp(ONE, .6 * (1 - (L.warm ?? 1))), tHi: new THREE.Vector3(...T.hi).lerp(ONE, 1 - (L.warm ?? 1)), hot: X.calor ? this.hot : 0, veil: new THREE.Vector3(1, .80, .52).multiplyScalar(X.velo && q.rays && f > 0 && !this.focus ? .15 * (L.veil ?? 1) * this.flare * Math.min(1, f * 2) : 0), drops: this.drops, tm: this.tm = (this.tm + dt) % 900, ...dep, wk: this.wake, wz: this.wakeZ, ca: this.ca, fl: new THREE.Vector4(sx, sy, glare, 0), raysK: rays ? L.rays : 0, lift: new THREE.Vector3(...L.lift), gain: new THREE.Vector3(...L.gain), sc: new THREE.Vector2(L.sat * T.sat, L.con * T.con) }, this.ldr); let done = this.ldr; if (q.smaa) done = this.smaa.run(done, this.smaaT, this.po);
    this.pass('last', { t: done.texture, px: this.po, seed: this.frame * 7.31, grain: X.grain ? .016 : 0, sharp: taa ? .15 + .03 * Math.min(1, (1 - this.scale) * 2) : .085 }, null, { FXAA: this.fxaa() }); r.autoClear = ac; if (this.fresh) this.fresh--;
  }
}
