// Luz: sol con dos mapas de sombra (uno nítido junto a la cámara y otro para todo el circuito), cielo fotográfico, bruma teñida por el sol y reflejos en vivo.
import * as THREE from 'three'; import { CAPA_TAPADO } from './oculta.js';
const C = THREE.ShaderChunk, swap = (k, a, b) => { const s = C[k].replace(a, b); if (s === C[k]) console.error('No encaja el cambio de ' + k); C[k] = s; };

// ---------- sombras: el segundo sol no ilumina, solo presta su mapa lejano ----------
swap('lights_fragment_begin', '#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )', `
#if defined( RE_Direct ) && defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
  { DirectionalLight dl = directionalLights[ 0 ]; getDirectionalLightInfo( dl, directLight );
    if ( receiveShadow && dot( geometryNormal, dl.direction ) > SHADOW_BACK ) { vec2 e = abs( vDirectionalShadowCoord[ 0 ].xy - .5 ) * 2.; float k = smoothstep( .84, .98, max( e.x, e.y ) ), s0 = 1., s1 = 1.; DirectionalLightShadow ds;
      if ( k < 1. ) { ds = directionalLightShadows[ 0 ]; s0 = getShadow( directionalShadowMap[ 0 ], ds.shadowMapSize, ds.shadowIntensity, ds.shadowBias, ds.shadowRadius, vDirectionalShadowCoord[ 0 ] ); }
      if ( k > 0. ) { ds = directionalLightShadows[ 1 ]; s1 = getShadow( directionalShadowMap[ 1 ], ds.shadowMapSize, ds.shadowIntensity, ds.shadowBias, ds.shadowRadius, vDirectionalShadowCoord[ 1 ] ); }
      gSunVis = mix( s0, s1, k ); directLight.color *= gSunVis; }
    RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight ); }
#elif ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )`);
C.shadowmap_pars_fragment = '#ifndef SHADOW_BACK\n#define SHADOW_BACK -.2\n#endif\nfloat gSunVis = 1.;\n' + C.shadowmap_pars_fragment;

// ---------- túneles: dentro no llega el cielo y el sol solo se asoma a la boca. Se sabe por la posición de cada punto, así que la calzada, los muros y los coches cambian de luz a la vez, y lo de fuera no se apaga cuando entras ----------
const TUN = new Float32Array(16), TUNU = { value: TUN }; // centro y rumbo · curva del eje · largo, ancho, altura y techo · pendiente, luz que entra, sol y focos
for (const k in THREE.ShaderLib) if (THREE.ShaderLib[k].uniforms.directionalLights) THREE.ShaderLib[k].uniforms.uTun = TUNU;
/** El túnel del circuito (`obras.luz`), o nada. */
export const setTunel = a => { TUN.fill(0); if (a) TUN.set(a); };
C.lights_pars_begin = `uniform vec4 uTun[ 4 ]; vec3 gTun = vec3( 1., 1., 0. );
vec3 tunel( vec3 P ) { if ( uTun[ 2 ].x <= 0. ) return vec3( 1., 1., 0. ); vec2 d = P.xz - uTun[ 0 ].xy; float s = dot( d, uTun[ 0 ].zw ), l = dot( d, vec2( - uTun[ 0 ].w, uTun[ 0 ].z ) ), m = uTun[ 2 ].x - abs( s ); if ( m <= 0. ) return vec3( 1., 1., 0. );
  l -= uTun[ 1 ].x + s * ( uTun[ 1 ].y + s * ( uTun[ 1 ].z + s * uTun[ 1 ].w ) ); float h = P.y - uTun[ 2 ].z - uTun[ 3 ].x * s; if ( abs( l ) > uTun[ 2 ].y || h > uTun[ 2 ].w || h < -2. ) return vec3( 1., 1., 0. );
  float k = exp( - m / 13. ); return vec3( mix( 1. - smoothstep( 1., 13., m ), 1., uTun[ 3 ].z ), mix( uTun[ 3 ].y, 1., k ), uTun[ 3 ].w * ( 1. - k ) * ( .74 + .26 * cos( s * .7854 ) ) ); }
` + C.lights_pars_begin;
C.lights_fragment_begin = C.lights_fragment_begin.replace(/directLight\.color \*= gSunVis; }/, 'directLight.color *= gSunVis; }\n directLight.color *= gTun.x; gSunVis *= gTun.x;');
C.lights_fragment_begin = 'gTun = tunel( cameraPosition - vViewPosition * mat3( viewMatrix ) );\n' + C.lights_fragment_begin;
C.lights_fragment_end = `#if defined( RE_IndirectDiffuse )
  irradiance = irradiance * gTun.y + vec3( 1., .86, .66 ) * gTun.z * ( .75 + .25 * geometryNormal.y );
#endif
#if defined( RE_IndirectSpecular )
  { float gr = max( gTun.y, .22 ); radiance = radiance * gr + vec3( 1., .86, .66 ) * gTun.z * .05; clearcoatRadiance *= gr; }
#endif
` + C.lights_fragment_end;

// ---------- bruma: más clara y cálida hacia el sol. La densidad lleva dentro el rumbo del sol (parte entera, 0..1023) ----------
C.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vFogV;\n#endif'; C.fog_vertex = '#ifdef USE_FOG\n vFogV = mvPosition.xyz * mat3( viewMatrix );\n#endif';
C.fog_pars_fragment = `#ifdef USE_FOG
  uniform vec3 fogColor; uniform float fogDensity; varying vec3 vFogV;
  vec3 aerial( vec3 c ) { float D = length( vFogV ), rho = fract( fogDensity ) * .01, az = floor( fogDensity ) * .00613592, s = max( dot( normalize( vFogV.xz + 1e-5 ), vec2( cos( az ), sin( az ) ) ), 0. ); vec3 v = vFogV / max( D, 1e-3 );
    // con el día claro el aire dispersa más el azul: los montes se van a azul antes que a gris; con niebla o lluvia, todo por igual
    float cl = 1. - smoothstep( .0006, .0016, rho ); vec3 f = 1. - exp( - pow( D * rho * mix( vec3( 1. ), vec3( .60, .76, 1.02 ), cl ), vec3( 1.3 ) ) ); s = pow( s, 5. ) * ( 1. - .6 * abs( v.y ) ); vec3 k = fogColor * mix( vec3( 1. ), mix( vec3( 1.10 ), vec3( 1.55, 1.38, 1.18 ), cl ), s ); return mix( c, k, f ); }
#endif`;
C.fog_fragment = '#ifdef USE_FOG\n gl_FragColor.rgb = aerial( gl_FragColor.rgb );\n#endif';
export const fogCode = (density, sun) => { const a = (Math.atan2(sun.z, sun.x) / (2 * Math.PI) + 1) % 1; return Math.min(1023, Math.floor(a * 1024)) + Math.min(.999, density * 100); };

// ---------- reflejo en vivo: un cubo alrededor del coche, una cara por fotograma ----------
// Se dibuja en `crudo` y se pasa limpio a `rt`, que es el que lee la chapa. Un solo punto sin valor (los da alguna fachada vista de canto) se extendía por todos los tamaños reducidos del cubo y salía en blanco en cada borde del coche, y el disco del sol, que ya da su brillo aparte, los quemaba
const LIMPIA = `varying vec2 u; uniform samplerCube t; uniform int f; uniform float tope; vec3 lee(vec2 p) { vec3 d = f == 0 ? vec3(1., -p.y, -p.x) : f == 1 ? vec3(-1., -p.y, p.x) : f == 2 ? vec3(p.x, 1., p.y) : f == 3 ? vec3(p.x, -1., -p.y) : f == 4 ? vec3(p.x, -p.y, 1.) : vec3(-p.x, -p.y, -1.); return textureLod(t, d, 0.).rgb; }
  bool vale(vec3 c) { return c.r >= 0. && c.g >= 0. && c.b >= 0. && c.r + c.g + c.b < 1.9e5; }
  void main() { vec2 p = u * 2. - 1.; vec3 c = lee(p); if (!vale(c)) { c = vec3(0.); float w = 0.; for (int i = 0; i < 8; i++) { float a = float(i) * .785398; vec3 q = lee(p + vec2(cos(a), sin(a)) * PASO); if (vale(q)) { c += q; w += 1.; } } c = w > 0. ? c / w : vec3(.2); } float m = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * min(1., tope / max(m, 1e-4)), 1.); }`;
export const LIVE = { uLive: { value: null }, uLiveK: { value: 0 } };
export class LiveCube {
  constructor(renderer, scene, n = 512) {
    this.r = renderer; this.s = scene; this.rt = new THREE.WebGLCubeRenderTarget(n, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false }); this.crudo = new THREE.WebGLCubeRenderTarget(n, { type: THREE.HalfFloatType, generateMipmaps: false, minFilter: THREE.LinearFilter });
    this.paso = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)).setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2)), new THREE.ShaderMaterial({ defines: { PASO: (5 / n).toFixed(5) }, uniforms: { t: { value: this.crudo.texture }, f: { value: 0 }, tope: { value: 14 } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: LIMPIA, depthTest: false, depthWrite: false, toneMapped: false })); this.paso.frustumCulled = false; this.ps = new THREE.Scene(); this.ps.add(this.paso); this.pc = new THREE.Camera(); this.pc._reversedDepth = !!renderer.state.buffers.depth.getReversed();
    this.cam = new THREE.CubeCamera(.4, 4000, this.crudo); this.cam.layers.enable(CAPA_TAPADO); this.f = 0; this.ready = false; LIVE.uLive.value = this.rt.texture; }
  /** Refresca la siguiente cara vista desde (x, y, z) sin dibujar `hide`. */
  update(x, y, z, hide, all = false) {
    const r = this.r, c = this.cam, t = this.rt.texture; if (c.coordinateSystem !== r.coordinateSystem) { c.coordinateSystem = r.coordinateSystem; c.updateCoordinateSystem(); } c.position.set(x, y, z); c.updateMatrixWorld(true);
    const tg = r.getRenderTarget(), sh = r.shadowMap.autoUpdate, v = hide.map(o => o.visible); LIVE.uLive.value = null; // nadie puede leer el cubo mientras se dibuja en él
    hide.forEach(o => o.visible = false); r.shadowMap.autoUpdate = false; for (let i = 0; i < (all || !this.ready ? 6 : 1); i++) { this.f = (this.f + 1) % 6; t.mipmapsAutoUpdate = this.f === 5 || this.f === 2; r.setRenderTarget(this.crudo, this.f); r.render(this.s, c.children[this.f]); this.paso.material.uniforms.f.value = this.f; r.setRenderTarget(this.rt, this.f); r.render(this.ps, this.pc); }
    r.setRenderTarget(tg); r.shadowMap.autoUpdate = sh; hide.forEach((o, i) => o.visible = v[i]); LIVE.uLive.value = t; this.ready = true;
  }
}

// ---------- sol ----------
const F0 = new THREE.Frustum().intersectsObject, PARTES = 6;
export class Sun {
  constructor(scene, dir, test, renderer) {
    this.rev = !!renderer?.state.buffers.depth.getReversed(); this.dir = dir; this.R = 0; const mk = (n, near, far) => { const l = new THREE.DirectionalLight('#ffffff', 0); l.castShadow = true; l.shadow.mapSize.set(n, n); l.shadow.camera.near = near; l.shadow.camera.far = far; l.shadow.camera.layers.enable(CAPA_TAPADO); /* lo que la cámara no ve sigue dando sombra */ l.shadow.camera._reversedDepth = this.rev; l.shadow.camera.updateProjectionMatrix(); this.mapa(l.shadow); scene.add(l, l.target); return l; };
    this.near = mk(test ? 2048 : 4096, 10, 420); this.far = mk(test ? 2048 : 4096, 10, 1300); this.near.shadow.bias = -.00025; this.near.shadow.radius = 1.6; const s = this.far.shadow; s.autoUpdate = false; s.bias = -.0006; s.normalBias = .12; s.radius = 1.2; this.setFar(260); this.at = new THREE.Vector3(1e9);
    // el mapa lejano se rehace por partes en otro aparte (`otro`) mientras se usa el de antes, y se cambian al acabar: dibujarlo de golpe era un tirón cada 50 metros
    const o = this.otro = new THREE.DirectionalLight('#ffffff', 0); o.shadow.mapSize.copy(s.mapSize); Object.assign(o.shadow.camera, { near: 10, far: 1300 }); o.shadow.camera.layers.enable(CAPA_TAPADO); o.shadow.camera._reversedDepth = this.rev; o.shadow.autoUpdate = false; this.parte = -1; this.setFar(260);
    const sol = this; s.getFrustum().intersectsObject = function (o) { return !o.userData.near && F0.call(this, o); }; this.range(62); // lo que se mueve no entra en el mapa lejano
    o.shadow.getFrustum().intersectsObject = function (q) { return q.id % PARTES === sol.parte && !q.userData.near && F0.call(this, q); };
    if (renderer) this.reparte(renderer);
  }
  /** Mapa de sombra con la textura de color más pequeña que se puede: solo se usa la profundidad, y la normal ocupa otro tanto. */
  mapa(s) { const n = s.mapSize.x, t = s.map = new THREE.WebGLRenderTarget(n, n, { format: THREE.RedFormat, type: THREE.UnsignedByteType, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), d = t.depthTexture = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); d.format = THREE.DepthFormat; d.compareFunction = this.rev ? THREE.GreaterEqualCompare : THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; d.name = 'sol'; }
  /** Engancha el dibujo por partes al de las sombras de siempre: cada fotograma en que toque, una parte más. */
  reparte(r) {
    const M = r.shadowMap, pinta = M.render; M.render = (L, scene, cam) => {
      if (this.parte >= 0 && M.autoUpdate && L.includes(this.near)) {
        const o = this.otro, s = o.shadow, limpia = r.clear; if (!s.map) this.mapa(s); s.needsUpdate = true; if (this.parte) r.clear = () => { }; // solo la primera parte borra lo que había
        try { pinta.call(M, [o], scene, cam); } finally { r.clear = limpia; }
        if (++this.parte >= PARTES) { this.parte = -1; const f = this.far.shadow; [f.map, s.map] = [s.map, f.map]; f.matrix.copy(s.matrix); this.far.position.copy(o.position); this.far.target.position.copy(o.target.position); this.far.target.updateMatrixWorld(); this.far.updateMatrixWorld(); }
      }
      pinta.call(M, L, scene, cam);
    };
  }
  /** Lado de los mapas de sombra: la calidad Baja los hace a la mitad. */
  size(n) { for (const l of [this.near, this.far, this.otro]) if (l.shadow.mapSize.x !== n) { l.shadow.mapSize.set(n, n); if (l.shadow.map) { l.shadow.map.depthTexture.dispose(); l.shadow.map.dispose(); this.mapa(l.shadow); } } this.parte = -1; this.far.shadow.needsUpdate = true; }
  setFar(R) { this.farR = R; this.parte = -1; for (const l of [this.far, this.otro]) if (l) { Object.assign(l.shadow.camera, { left: -R, right: R, top: R, bottom: -R }); l.shadow.camera.updateProjectionMatrix(); } }
  range(R) { if (this.R === R) return; this.R = R; const s = this.near.shadow, cerca = R < 10; Object.assign(s.camera, { left: -R, right: R, top: R, bottom: -R, near: cerca ? 196 : 10, far: cerca ? 206 : 420 }); s.camera.updateProjectionMatrix(); s.normalBias = cerca ? .003 : R < 50 ? .012 : .035; s.bias = cerca ? -.0006 : -.00025; /* en los retratos solo da sombra lo que está a un paso: a la sombra de un árbol, la cara no se veía; de cerca, cada punto del mapa mide un par de milímetros: una cara no aguanta los de siempre, de centímetro y medio */ }
  light(irr) { const m = Math.max(...irr); this.near.color.setRGB(irr[0] / m, irr[1] / m, irr[2] / m, THREE.LinearSRGBColorSpace); this.near.intensity = m; }
  put(l, R, x, y, z, dist) { const t = 2 * R / l.shadow.mapSize.x, d = this.dir, r = new THREE.Vector3(0, 1, 0).cross(d).normalize(), u = d.clone().cross(r), p = new THREE.Vector3(x, y, z), a = Math.round(p.dot(r) / t) * t, b = Math.round(p.dot(u) / t) * t, c = p.dot(d); p.set(0, 0, 0).addScaledVector(r, a).addScaledVector(u, b).addScaledVector(d, c); l.target.position.copy(p); l.position.copy(p).addScaledVector(d, dist); l.target.updateMatrixWorld(); l.updateMatrixWorld(); }
  /** Sigue a la cámara; ajusta a la rejilla de la sombra para que no tiemble. */
  place(x, y, z) { this.put(this.near, this.R, x, y, z, 200); const d = (this.at.x - x) ** 2 + (this.at.z - z) ** 2; if (d > 130 * 130) this.refresh(x, y, z); else if (d > 45 * 45 && this.parte < 0) { this.at.set(x, y, z); this.put(this.otro, this.farR, x, y, z, 600); this.parte = 0; } }
  /** El mapa lejano entero ahora mismo: al empezar y cuando la cámara salta a otro sitio. */
  refresh(x, y, z) { this.parte = -1; this.at.set(x, y, z); this.put(this.far, this.farR, x, y, z, 600); this.far.shadow.needsUpdate = true; }
}

// ---------- cielo: panorama real en 8 bits que se alisa al pasarlo a un cubo de media precisión ----------
export function makeSky(renderer, tex, sun, size = 1536) {
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { t: { value: tex }, sun: { value: sun.clone() }, disc: { value: 1 }, sunC: { value: new THREE.Color(1, 1, 1) } }, vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec3 v; uniform sampler2D t; uniform vec3 sun, sunC; uniform float disc;
    vec3 raw(vec2 p){ return textureLod(t, vec2(p.x, clamp(p.y, .001, .999)), 0.).rgb; } vec3 dec(vec3 c){ c = pow(c, vec3(2.2)); return c / max(1. - c, vec3(.02)); }
    void main(){ vec3 d = normalize(v); vec2 p = vec2(.5 + (atan(d.z, d.x) - atan(sun.z, sun.x)) / 6.28318531, asin(clamp(d.y, 0., 1.)) / 1.57079633); vec3 c = raw(p), s = c; float w = 1.;
      for (int i = 0; i < 20; i++) { float a = float(i) * 2.399963, r = sqrt(float(i) + .5) * 3.2; vec3 q = raw(p + vec2(cos(a) / max(cos(asin(clamp(d.y, 0., .98))), .2), sin(a)) * r / vec2(8192., 2048.)); vec3 e = abs(q - c); float k = 1. - smoothstep(.006, .016, max(e.r, max(e.g, e.b))); s += q * k; w += k; } c = dec(s / w);
      float cs = dot(d, sun); c += sunC * disc * smoothstep(.999985, .99999, cs) * 90.; gl_FragColor = vec4(c, 1.); }` });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(100, 64, 32), mat), scene = new THREE.Scene(); scene.add(mesh); const rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: false }); new THREE.CubeCamera(.1, 200, rt).update(renderer, scene);
  return { cube: rt.texture, mat, scene, dispose() { rt.dispose(); mat.dispose(); mesh.geometry.dispose(); tex.dispose(); } };
}
/** Luz ambiente vista desde un punto. Un destello del sol en una pieza metálica puede valer miles de veces más que el cielo y, él solo, quemaría todo el circuito: se recorta al brillo máximo del cielo. */
export function ambient(renderer, scene, at, pm, top = 50, viveza = 1) { // viveza: lo más saturado que puede salir un verde; los tonos cálidos llegan a .55, que un atardecer también lo es, y los azules se quedan como están
  const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: false, minFilter: THREE.LinearFilter }), cam = new THREE.CubeCamera(.3, 4000, rt); cam.position.copy(at); cam.updateMatrixWorld(true); cam.update(renderer, scene);
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, toneMapped: false, uniforms: { t: { value: rt.texture } }, vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec3 v; uniform samplerCube t; void main(){ vec3 c = max(textureCube(t, v).rgb, vec3(0.)); float m = max(c.r, max(c.g, c.b)), s = 1. - min(c.r, min(c.g, c.b)) / max(m, 1e-4), l = c.b >= max(c.r, c.g) ? 1. : mix(${viveza.toFixed(2)}, max(.55, ${viveza.toFixed(2)}), smoothstep(-.1, .1, (c.r - c.g) / max(m, 1e-4))); c = mix(vec3(dot(c, vec3(.2126, .7152, .0722))), c, min(1., l / max(s, 1e-4))); gl_FragColor = vec4(m < ${top.toFixed(1)} ? c : m < 1e9 ? c * ${top.toFixed(1)} / m : vec3(.3), 1.); }` });
  const box = new THREE.Mesh(new THREE.SphereGeometry(10, 64, 32), mat), S = new THREE.Scene(); S.add(box); const env = pm.fromScene(S, 0, .1, 100); mat.dispose(); box.geometry.dispose(); if (ambient.look) ambient.look(rt); rt.dispose(); return env;
}
/** Color medio del horizonte lejos del sol (para la bruma). */
export function horizon(tex) { const c = document.createElement('canvas'); c.width = 64; c.height = 32; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(tex.image, 0, 0, 64, 32); const d = g.getImageData(0, 0, 64, 32).data, s = [0, 0, 0]; let n = 0; for (let y = 29; y < 32; y++) for (let x = 0; x < 64; x++) { if (Math.abs(x - 32) < 9) continue; n++; for (let k = 0; k < 3; k++) { const v = Math.pow(d[(y * 64 + x) * 4 + k] / 255, 2.2); s[k] += v / Math.max(.02, 1 - v); } } return s.map(v => v / n); }
