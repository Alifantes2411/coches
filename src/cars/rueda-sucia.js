// La tierra pegada a las ruedas de un coche: goma y llanta se tiñen cada una según lo que lleve esa rueda, con pegotes que giran con ella. Envuelve los materiales que ya hay sin tocar su código.
import * as THREE from 'three';
/** Datos de un coche: cuánto lleva cada rueda (del. izq., del. der., tras. izq., tras. der.), de qué color, y dónde está el coche, para saber cuál es cuál. */
export const barroU = R => ({ uBarro: { value: new THREE.Vector4() }, uBarroC: { value: new THREE.Color(0, 0, 0) }, uBCoche: { value: new THREE.Vector3() }, uBDel: { value: new THREE.Vector3(1, 0, 0) }, uBLado: { value: new THREE.Vector3(0, 0, 1) }, uBRadio: { value: R } });
/** Apunta lo que llevan las ruedas de `root`. */
export function pon(u, b, root) { u.uBarro.value.fromArray(b.q); u.uBarroC.value.setRGB(...b.c, THREE.LinearSRGBColorSpace); u.uBCoche.value.copy(root.position); u.uBDel.value.set(1, 0, 0).applyQuaternion(root.quaternion); u.uBLado.value.set(0, 0, 1).applyQuaternion(root.quaternion); }
/** Un material de rueda que se ensucia, copia de `m`. `eje`: por dónde pasa el eje de giro en su malla, 'x' o 'z'; `goma`: el neumático, que coge más que la llanta. */
export function sucia(m, u, eje, goma) {
  const o = m.clone(), de = m.onBeforeCompile, clave = m.customProgramCacheKey(); o.name = m.name; o.defines = { ...m.defines }; /* three no los copia al clonar, y sin ellos la goma se queda sin dibujar */
  o.onBeforeCompile = function (s, r) {
    de.call(m, s, r); Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 uBarro; uniform vec3 uBCoche, uBDel, uBLado; varying vec3 vBP; varying float vBq;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n  { vec3 wp = (modelMatrix * vec4(0., 0., 0., 1.)).xyz - uBCoche; vec2 par = dot(wp, uBDel) > 0. ? uBarro.xy : uBarro.zw; vBq = dot(wp, uBLado) > 0. ? par.y : par.x; vBP = transformed; }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec3 uBarroC; uniform float uBRadio; varying vec3 vBP; varying float vBq;
      float bh(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
      float bn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(bh(i), bh(i + vec3(1,0,0)), f.x), mix(bh(i + vec3(0,1,0)), bh(i + vec3(1,1,0)), f.x), f.y), mix(mix(bh(i + vec3(0,0,1)), bh(i + vec3(1,0,1)), f.x), mix(bh(i + vec3(0,1,1)), bh(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <lights_physical_fragment>', `
      if (vBq > .004) { float r = length(vBP.${eje === 'x' ? 'yz' : 'xy'}) / uBRadio, n = bn(vBP * 34.) * .6 + bn(vBP * 95.) * .4, cara = ${goma ? '.62 + .55 * smoothstep(.80, .99, r)' : '.38 + .40 * smoothstep(.25, .68, r)'};
        float b = smoothstep(.12, .62, vBq * cara * 1.30 - n * .62 + .08) * ${goma ? '.96' : '.85'}; diffuseColor.rgb = mix(diffuseColor.rgb, uBarroC * (.42 + .72 * n), b); roughnessFactor = mix(roughnessFactor, .95, b); metalnessFactor *= 1. - b; }
#include <lights_physical_fragment>`);
  };
  o.customProgramCacheKey = () => clave + '|barro' + eje + (goma ? 1 : 0); return o;
}
