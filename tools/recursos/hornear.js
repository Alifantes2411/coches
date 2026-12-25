// Página que «hornea» una planta escaneada: la dibuja desde varios lados y guarda color, normales y oclusión.
import * as THREE from 'three';
import { PLANTS, palette } from './plantas.js';
const TYPES = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array, 5121: Uint8Array }, NUM = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const img = u => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => no(new Error('imagen ' + u)); i.src = u; });
window.bake = async ({ base, model, node, views, size, dirs, alphas, up = 0 }) => {
  const own = PLANTS[model]?.(), g = own ? 0 : await (await fetch(`${base}/${model}/${model}.gltf`)).json(), bin = own ? 0 : await (await fetch(`${base}/${model}/${g.buffers[0].uri}`)).arrayBuffer();
  const acc = i => { const a = g.accessors[i], v = g.bufferViews[a.bufferView]; return new TYPES[a.componentType](bin, (v.byteOffset || 0) + (a.byteOffset || 0), a.count * NUM[a.type]); };
  const r = new THREE.WebGLRenderer({ antialias: false }); r.setPixelRatio(1); r.setSize(4, 4);
  const scene = new THREE.Scene(), n = own ? 0 : g.nodes.find(q => q.name === node), meshes = [], box = new THREE.Box3();
  const tex = async (u, srgb, linear) => { const t = new THREE.Texture(await img(u)); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.needsUpdate = true; return t; };
  const cache = {}, T = (u) => cache[u] ||= tex(u);
  if (own) { const o = new THREE.Mesh(own); o.frustumCulled = false; o.userData = { map: palette() }; meshes.push(o); scene.add(o); box.copy(own.boundingBox); } else for (const p of g.meshes[n.mesh].primitives) {
    const m = g.materials[p.material], geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(acc(p.attributes.POSITION), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(acc(p.attributes.NORMAL), 3)); geo.setAttribute('uv', new THREE.BufferAttribute(acc(p.attributes.TEXCOORD_0), 2)); geo.setIndex(new THREE.BufferAttribute(acc(p.indices), 1)); geo.computeBoundingBox(); box.union(geo.boundingBox);
    const map = await T(`${base}/${model}/` + g.images[g.textures[m.pbrMetallicRoughness.baseColorTexture.index].source].uri), al = alphas[m.name] ? await T(`${base}/${model}/textures/` + alphas[m.name]) : null;
    const o = new THREE.Mesh(geo); o.frustumCulled = false; o.userData = { map, al }; meshes.push(o); scene.add(o);
  }
  const H = box.max.y, R = Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z), S = Math.max(H - up, 2 * R) * 1.03, c = new THREE.Vector3(0, H / 2, 0), rad = Math.hypot(R, H / 2) * 1.05;
  const COMMON = 'uniform sampler2D map, al; uniform float hasA; varying vec2 vUv; varying vec3 vN, vP; void cut(){ if (hasA > .5 && texture2D(al, vUv).r < .42) discard; }';
  const mat = (frag, extra = {}) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { map: { value: null }, al: { value: null }, hasA: { value: 0 }, ...extra }, vertexShader: 'varying vec2 vUv; varying vec3 vN, vP; void main(){ vUv = uv; vN = normal; vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', fragmentShader: COMMON + frag });
  const draw = (m, cam, rt, clear = true) => { r.setRenderTarget(rt); r.setClearColor(0, 0); if (clear) r.clear(); r.autoClear = false; for (const o of meshes) o.material = o.userData.mats?.get(m) || (() => { const k = m.clone(); k.uniforms = { ...m.uniforms, map: { value: o.userData.map }, al: { value: o.userData.al }, hasA: { value: o.userData.al ? 1 : 0 } }; (o.userData.mats ||= new Map()).set(m, k); return k; })(); r.render(scene, cam); };
  // visibilidad del cielo: mapa de profundidad desde muchas direcciones
  const D = [], rnd = i => { const u = (i + .5) / dirs, a = i * 2.399963; const y = 1 - 1.25 * u, s = Math.sqrt(1 - y * y); return new THREE.Vector3(Math.cos(a) * s, y, Math.sin(a) * s); }, md = mat('void main(){ cut(); gl_FragColor = vec4(gl_FragCoord.z, 0., 0., 1.); }');
  for (let i = 0; i < dirs; i++) { const d = rnd(i), cam = new THREE.OrthographicCamera(-rad, rad, rad, -rad, 0, rad * 2); cam.position.copy(c).addScaledVector(d, rad); cam.up.set(Math.abs(d.y) > .9 ? 1 : 0, Math.abs(d.y) > .9 ? 0 : 1, 0); cam.lookAt(c); cam.updateMatrixWorld(); cam.updateProjectionMatrix(); const rt = new THREE.WebGLRenderTarget(1024, 1024, { type: THREE.FloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); draw(md, cam, rt); D.push({ rt, M: new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), w: .35 + .65 * Math.max(0, d.y) }); }
  const G = 8, mAO = mat(`uniform sampler2D D[${G}]; uniform mat4 M[${G}]; uniform float W[${G}]; void main(){ cut(); float s = 0.; vec3 q; ${Array.from({ length: G }, (_, i) => `q = (M[${i}] * vec4(vP, 1.)).xyz * .5 + .5; { float z = texture2D(D[${i}], q.xy).r; s += W[${i}] * (z == 0. ? 1. : smoothstep(-.012, -.004, z - q.z)); }`).join('')} gl_FragColor = vec4(s, 0., 0., 0.); }`, { D: { value: [] }, M: { value: [] }, W: { value: [] } }); mAO.blending = THREE.CustomBlending; mAO.blendSrc = mAO.blendDst = THREE.OneFactor; mAO.depthFunc = THREE.LessEqualDepth;
  const mA = mat('void main(){ cut(); gl_FragColor = vec4(texture2D(map, vUv).rgb, 1.); }'), mN = mat('uniform mat3 V; void main(){ cut(); vec3 q = normalize(vN); q = V * q; if (q.z < 0.) q = -q; gl_FragColor = vec4(q * .5 + .5, 1.); }', { V: { value: new THREE.Matrix3() } });
  const rtA = new THREE.WebGLRenderTarget(size, size), rtF = new THREE.WebGLRenderTarget(size, size, { type: THREE.FloatType }), out = []; let sumW = 0; D.forEach(d => sumW += d.w);
  const png = (rt, f) => { const b = new Uint8Array(size * size * 4); r.readRenderTargetPixels(rt, 0, 0, size, size, b); return b; };
  for (let v = 0; v < views; v++) {
    const a = v / views * Math.PI * 2, cam = new THREE.OrthographicCamera(-S / 2, S / 2, S * .995, -S * .005, .01, rad * 4); cam.position.set(Math.sin(a) * rad * 2, up, Math.cos(a) * rad * 2); cam.lookAt(0, up, 0); cam.updateMatrixWorld(); cam.updateProjectionMatrix(); mN.uniforms.V.value.setFromMatrix4(cam.matrixWorldInverse);
    draw(mA, cam, rtA); const A = png(rtA); draw(mN, cam, rtA); const Nn = png(rtA);
    draw(md, cam, rtF); for (let i = 0; i < dirs; i += G) { const s = D.slice(i, i + G); mAO.uniforms.D.value = s.map(q => q.rt.texture); mAO.uniforms.M.value = s.map(q => q.M); mAO.uniforms.W.value = s.map(q => q.w); for (const o of meshes) { const k = o.userData.mats?.get(mAO); if (k) for (const u of ['D', 'M', 'W']) k.uniforms[u] = mAO.uniforms[u]; }
      if (!i) { r.setRenderTarget(rtF); r.setClearColor(0, 0); r.clearColor(); } draw(mAO, cam, rtF, false); }
    const F = new Float32Array(size * size * 4); r.readRenderTargetPixels(rtF, 0, 0, size, size, F);
    const mk = f => { const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'), im = x.createImageData(size, size); for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) { const o = ((size - 1 - j) * size + i) * 4, q = (j * size + i) * 4, w = f(q); im.data[o] = w[0]; im.data[o + 1] = w[1]; im.data[o + 2] = w[2]; im.data[o + 3] = 255; } x.putImageData(im, 0, 0); return c.toDataURL('image/png'); };
    out.push({ color: mk(q => [A[q], A[q + 1], A[q + 2]]), extra: mk(q => [Nn[q], Nn[q + 1], Math.min(255, F[q] / sumW * 255)]), mask: mk(q => [A[q + 3], A[q + 3], A[q + 3]]) });
  }
  return { size: S, height: H, out };
};
