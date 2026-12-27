// Luz de exterior hecha con código para mirar los coches: cielo con horizonte marcado, suelo oscuro y unas nubes suaves que dibujan la chapa.
import * as THREE from 'three';
export function entorno(r, noche = 0) {
  const e = new THREE.Scene(), pm = new THREE.PMREMGenerator(r), m = new THREE.ShaderMaterial({
    side: THREE.BackSide, uniforms: { uN: { value: noche } }, vertexShader: 'varying vec3 v; void main() { v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 v; uniform float uN; float h(vec2 p) { return fract(sin(dot(p, vec2(12.98, 78.2))) * 43758.5); } float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
    void main() { vec3 d = normalize(v); float y = d.y; vec3 c = mix(vec3(.62, .72, .82), vec3(.10, .22, .46), pow(clamp(y, 0., 1.), .55)); vec2 q = d.xz / (abs(y) + .18); float nu = smoothstep(.48, .86, n(q * 1.3 + 4.) * .6 + n(q * 3.1) * .3 + n(q * 7.) * .12); c = mix(c, vec3(1.15, 1.13, 1.1), nu * smoothstep(.02, .3, y) * .75);
      float a = atan(d.x, d.z), arbol = .035 + .05 * n(vec2(a * 5., 1.)) + .03 * n(vec2(a * 17., 3.)); c = mix(vec3(.030, .040, .032), c, smoothstep(arbol, arbol + .012, y)); c = mix(vec3(.085, .088, .094) * (.7 + .5 * smoothstep(-.6, -.02, y)), c, smoothstep(-.012, .0, y));
      vec3 s = normalize(vec3(3.5, 7., 5.)); float k = max(dot(d, s), 0.); c += vec3(1., .93, .80) * (pow(k, 900.) * 60. + pow(k, 40.) * .9 + pow(k, 6.) * .18);
      c = mix(c, c * vec3(.05, .07, .12) + vec3(1., .8, .55) * smoothstep(.985, .995, dot(d, normalize(vec3(-3., 2.2, 2.)))) * 6., uN); gl_FragColor = vec4(c, 1.); }` });
  const g = new THREE.Mesh(new THREE.SphereGeometry(50, 64, 48), m); e.add(g); const t = pm.fromScene(e, 0, .1, 100).texture; g.geometry.dispose(); m.dispose(); pm.dispose(); return t;
}
