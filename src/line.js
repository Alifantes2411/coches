// Línea de ayuda sobre el asfalto: marca la trazada y se pone amarilla o roja donde toca levantar o frenar.
import * as THREE from 'three';
import { gripMap, speedProfile } from './trackdata.js';
export const LINE_MODES = [['off', 'No'], ['brake', 'Solo frenadas'], ['full', 'Completa']];
const GAP = 2.4, COUNT = 76, W = .74, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const GREEN = [.10, .95, .32], AMBER = [1, .70, .04], RED = [1, .02, .02];
export class GuideLine {
  constructor(scene) {
    const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(4, 6); g.lineTo(32, 30); g.lineTo(60, 6); g.lineTo(60, 34); g.lineTo(32, 58); g.lineTo(4, 34); g.closePath(); g.fill(); // punta de flecha hacia delante
    const tx = new THREE.CanvasTexture(c); tx.anisotropy = 8; const G = this.g = new THREE.BufferGeometry(), I = [], U = []; for (let i = 0; i < COUNT; i++) { const q = i * 4; I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); U.push(0, 1, 1, 1, 0, 0, 1, 0); }
    this.P = new THREE.BufferAttribute(new Float32Array(COUNT * 12), 3); this.C = new THREE.BufferAttribute(new Float32Array(COUNT * 16), 4); this.P.usage = this.C.usage = THREE.DynamicDrawUsage; G.setAttribute('position', this.P); G.setAttribute('color', this.C); G.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); G.setIndex(I);
    this.m = new THREE.Mesh(G, new THREE.MeshBasicMaterial({ map: tx, vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, fog: false })); this.m.frustumCulled = false; this.m.renderOrder = 3; this.m.visible = false; scene.add(this.m);
  }
  setTrack(T) { this.T = T; this.setCar(this.car); }
  /** `p`: gomas y frenos del coche; `w`: clima de la carrera. Se rehace cuando el suelo se moja o se seca. */
  setCar(p, w) { this.car = p; this.w = w; this.wet = w?.mark ?? 0; const map = p && w && (this.T.data.rally || w.mark > 0 || p.surfaceGrip?.asphalt) ? this.map = gripMap(this.T, p, w, this.map?.length === this.T.N ? this.map : undefined) : undefined; this.prof = speedProfile(this.T, .90 * (p?.grip ?? 1), .74 * (p?.stop ?? 1), 75, map); }
  hide() { this.m.visible = false; }
  // nivel 0..1 en un punto a `d` metros: 0 a fondo, ~0,5 levantar, 1 frenar
  level(i, d, v) { const arrive = Math.sqrt(v * v + 1.2 * d); return clamp((arrive / this.prof[i] - .97) / .10, 0, 1); }
  update(v, mode) {
    this.m.visible = mode !== 'off'; if (!this.m.visible) return; if (this.w && Math.abs(this.w.mark - this.wet) > .04) this.setCar(this.car, this.w); const T = this.T, P = this.P.array, C = this.C.array, s0 = Math.ceil((v.pr.s + 5) / GAP) * GAP, sp = Math.max(0, v.vx);
    for (let k = 0; k < COUNT; k++) {
      const s = s0 + k * GAP, d = s - v.pr.s, i = Math.floor(s / T.ds) % T.N, q = T.at(s, T.racing.off[i]), e = T.at(s + 1.5, T.racing.off[(i + 1) % T.N]), l = this.level(i, d, sp), o = k * 12; let dx = e.x - q.x, dz = e.z - q.z; const n = Math.hypot(dx, dz) || 1; dx /= n; dz /= n;
      const a = l < .5 ? GREEN : AMBER, b = l < .5 ? AMBER : RED, t = l < .5 ? l * 2 : l * 2 - 1, fade = clamp((d - 4) / 8, 0, 1) * clamp((COUNT * GAP - d) / 50, 0, 1), al = fade * (mode === 'brake' ? clamp((l - .15) / .3, 0, 1) : .62 + .3 * l);
      P.set([q.x + dz * W, q.y + .02, q.z - dx * W, q.x - dz * W, q.y + .02, q.z + dx * W, e.x + dz * W, e.y + .02, e.z - dx * W, e.x - dz * W, e.y + .02, e.z + dx * W], o); for (let j = 0; j < 4; j++) { C[k * 16 + j * 4] = a[0] + (b[0] - a[0]) * t; C[k * 16 + j * 4 + 1] = a[1] + (b[1] - a[1]) * t; C[k * 16 + j * 4 + 2] = a[2] + (b[2] - a[2]) * t; C[k * 16 + j * 4 + 3] = al; }
    }
    this.P.needsUpdate = this.C.needsUpdate = true;
  }
}
