// SMAA: suaviza los bordes por su forma, sin emborronar. Busca los bordes, calcula cuánto tapa cada uno y mezcla. Los sombreadores y las dos láminas son los de Three.js (MIT).
import * as THREE from 'three';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { SMAABlendShader, SMAAEdgesShader, SMAAWeightsShader } from 'three/examples/jsm/shaders/SMAAShader.js';
const P = SMAAPass.prototype, sheet = (src, near) => { const i = new Image(), t = new THREE.Texture(i); t.generateMipmaps = false; t.flipY = false; t.minFilter = near ? THREE.NearestFilter : THREE.LinearFilter; if (near) t.magFilter = THREE.NearestFilter; i.onload = () => { t.needsUpdate = true; }; i.src = src; return t; };
export class Smaa {
  /** `post`: de él usa el cuadro que tapa la pantalla. */
  constructor(post) {
    this.p = post; const mk = S => new THREE.ShaderMaterial({ defines: { ...S.defines }, uniforms: THREE.UniformsUtils.clone(S.uniforms), vertexShader: S.vertexShader, fragmentShader: S.fragmentShader, depthTest: false, depthWrite: false, toneMapped: false }); this.m = [SMAAEdgesShader, SMAAWeightsShader, SMAABlendShader].map(mk);
    this.m[0].defines.SMAA_THRESHOLD = '0.07'; this.m[1].uniforms.tArea.value = sheet(P._getAreaTexture()); this.m[1].uniforms.tSearch.value = sheet(P._getSearchTexture(), true); this.col = new THREE.Color();
  }
  /** `src`: imagen ya revelada; `T`: bordes, pesos y resultado; `px`: tamaño de un píxel. Devuelve dónde queda la imagen. */
  run(src, T, px) {
    const { r, quad, qs, qc } = this.p, [E, W, B] = this.m, a = r.getClearAlpha(); r.getClearColor(this.col); for (const m of this.m) m.uniforms.resolution.value.copy(px); r.setClearColor(0, 0);
    E.uniforms.tDiffuse.value = src.texture; W.uniforms.tDiffuse.value = T[0].texture; B.uniforms.tDiffuse.value = T[1].texture; B.uniforms.tColor.value = src.texture;
    [E, W, B].forEach((m, i) => { quad.material = m; r.setRenderTarget(T[i]); if (!i) r.clear(true, false, false); r.render(qs, qc); }); r.setClearColor(this.col, a); return T[2];
  }
}
