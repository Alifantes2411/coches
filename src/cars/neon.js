// Neón bajo el coche: cuatro tubos y la mancha de luz que dejan en el suelo. No es una luz de verdad: suma color al asfalto.
import * as THREE from 'three';
export const NEON = { azul: '#1f6bff', verde: '#22ff5a', rojo: '#ff1c12', morado: '#a12bff', naranja: '#ff7a10', blanco: '#dfe9ff' };
/** Grupo listo para colgar de la raíz del coche; `tone(color)` lo enciende. */
export function neonLight(spec) {
  const g = new THREE.Group(), L = spec.length / 2 + .75, W = spec.halfWidth + .75, plane = new THREE.PlaneGeometry(L * 2, W * 2); plane.rotateX(-Math.PI / 2);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -7, uniforms: { c: { value: new THREE.Color() }, h: { value: new THREE.Vector2(L, W) }, s: { value: new THREE.Vector2(spec.length / 2 - .55, spec.halfWidth - .16) } },
    vertexShader: 'varying vec2 p; uniform vec2 h; void main() { p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 p; uniform vec3 c; uniform vec2 h, s; void main() { vec2 q = abs(p) - s; float d = abs(length(max(q, 0.)) + min(max(q.x, q.y), 0.)), e = smoothstep(0., .35, min(h.x - abs(p.x), h.y - abs(p.y))); float k = (.055 / (.03 + d * d * 2.2) * .55 + .35 * exp(-d * 2.4)) * e; gl_FragColor = vec4(c * k * 1.5, 1.); }' });
  const pool = new THREE.Mesh(plane, m); pool.position.y = .016; pool.renderOrder = 3; g.add(pool);
  const bar = new THREE.MeshBasicMaterial({ toneMapped: false, fog: false }), rod = (len, x, z, turn) => { const o = new THREE.Mesh(new THREE.CapsuleGeometry(.011, len, 4, 8), bar); o.rotation.set(0, turn ? Math.PI / 2 : 0, Math.PI / 2); o.position.set(x, .155, z); g.add(o); };
  for (const s of [1, -1]) { rod(spec.axle * 2 - .85, 0, s * (spec.halfWidth - .10), false); rod(spec.halfWidth, s * (spec.length / 2 - .42), 0, true); }
  g.traverse(o => { o.userData.near = true; o.frustumCulled = false; }); g.tone = c => { m.uniforms.c.value.set(c); bar.color.set(c).multiplyScalar(3); }; return g;
}
