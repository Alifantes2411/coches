// Mando de PS5 (Gamepad API), volante con pedales (volante.js) y teclado, con vibración.
import { Volante } from './volante.js';
const KEYS = { up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'], left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], ok: ['Enter', 'NumpadEnter', 'Space'], back: ['Backspace'], cam: ['KeyC'], pause: ['Escape', 'KeyP'], start: ['KeyP'], /* `start`: Options en el mando o la P; Escape también es «atrás» en los menús */ prev: ['KeyQ', 'PageUp'], next: ['KeyE', 'PageDown'], undo: ['KeyZ'], luz: ['KeyL'], peek: ['KeyV'] /* deshacer y ver cómo estaba, en los talleres */ }, HELD = ['up', 'down', 'left', 'right'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), NOP = () => { };
export class Input {
  constructor() {
    this.k = {}; this.kp = {}; this.steer = 0; this.kThr = 0; this.kBrk = 0; this.pad = null; this.prev = []; this.ev = {}; this.lastV = 0; this.usingPad = false; this.rx = this.ry = 0; this.menus = false; this.volante = new Volante(); this.hold = {}; /* menus: hay un menú delante, y mantener pulsada una dirección la repite */ this.fx = { startDelay: 0, duration: 110, strongMagnitude: 0, weakMagnitude: 0, leftTrigger: 0, rightTrigger: 0 };
    addEventListener('keydown', e => { if (!e.repeat) this.kp[e.code] = 1; this.k[e.code] = 1; this.usingPad = false; if (/^Key[WASD]$/.test(e.code)) this.wasd = true; else if (['ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(e.code)) this.wasd = false; if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) e.preventDefault(); });
    addEventListener('keyup', e => { this.k[e.code] = 0; }); addEventListener('blur', () => { this.k = {}; });
  }
  poll(dt) {
    const V = this.volante; let g = null; try { const L = navigator.getGamepads?.() || []; V.mira(L); if (!V.ajustando) for (const p of L) if (p && p.connected && !V.suyo(p) && (!g || (p.mapping === 'standard' && g.mapping !== 'standard'))) g = p; } catch { }
    const K = this.k, P = this.kp, ev = this.ev = {}; this.pad = g; let st = 0, thr = 0, brk = 0, hand = false; this.rx = this.ry = 0;
    // teclado
    const kd = (K.ArrowRight || K.KeyD ? 1 : 0) - (K.ArrowLeft || K.KeyA ? 1 : 0), rate = kd === 0 ? 5 : (Math.sign(this.steer) !== kd && this.steer !== 0 ? 7 : 2.6); this.steer += clamp(kd - this.steer, -rate * dt, rate * dt); st = this.steer;
    this.kThr = clamp(this.kThr + (K.ArrowUp || K.KeyW ? 4.5 : -8) * dt, 0, 1); this.kBrk = clamp(this.kBrk + ((K.ArrowDown && !this.wasd) || K.KeyS ? 4.5 : -9) * dt, 0, 1); thr = this.kThr; brk = this.kBrk; hand = !!K.Space; let look = !!(K.KeyV || (this.wasd && K.ArrowDown)); // mirar atrás: con las flechas, abajo es el freno; con WASD queda libre
    for (const [e, ks] of Object.entries(KEYS)) if (ks.some(c => P[c])) ev[e] = true; if (P.Space) ev.esp = true; this.kp = {}; let mx = kd, my = (K.ArrowDown || K.KeyS ? 1 : 0) - (K.ArrowUp || K.KeyW ? 1 : 0), gat = K.Space ? 1 : 0;
    const w = V.lee(); if (w) { // volante y pedales: los pedales suman; el volante manda si no se toca el teclado, y la cruceta mueve los menús
      if (!kd && Math.abs(this.steer) < .01) st = w.st; thr = Math.max(thr, w.thr); brk = Math.max(brk, w.brk); hand ||= w.now.mano; look ||= w.now.mirar; gat = Math.max(gat, w.thr); mx = mx || (w.now.right ? 1 : 0) - (w.now.left ? 1 : 0); my = my || (w.now.down ? 1 : 0) - (w.now.up ? 1 : 0);
      for (const k in w.ev) if (k !== 'mano' && k !== 'mirar') ev[k === 'pausa' ? 'pause' : k] = true; if (w.ev.pausa) ev.start = true; if (w.ev.mano && w.boton) ev.del = ev.undo = true;
    }
    if (V.cayo && !this.menus) ev.pause = true; // se ha soltado el cable en plena carrera
    if (g) {
      const std = g.mapping === 'standard', B = i => g.buttons[i] ? (g.buttons[i].value || (g.buttons[i].pressed ? 1 : 0)) : 0, A = i => g.axes[i] || 0; let m;
      if (std) m = { l2: B(6), r2: B(7), x: B(0), o: B(1), sq: B(2), tri: B(3), l1: B(4), r1: B(5), opt: B(9), u: B(12), d: B(13), l: B(14), r: B(15), rx: A(2), ry: A(std ? 3 : 5) };
      else { // DualSense sin mapeo estándar (Firefox): cuadrado 0, cruz 1, círculo 2, triángulo 3
        const ax = i => (g.axes.length > i ? (A(i) + 1) / 2 : 0), hat = g.axes.length > 9 ? A(9) : 9, h = hat > 1.1 ? -1 : Math.round((hat + 1) * 3.5); m = { l2: Math.max(B(6) && ax(3) === .5 ? 1 : 0, B(6) ? ax(3) : 0), r2: Math.max(B(7) && ax(4) === .5 ? 1 : 0, B(7) ? ax(4) : 0), x: B(1), o: B(2), sq: B(0), tri: B(3), l1: B(4), r1: B(5), opt: B(9), u: B(12) || (h === 7 || h === 0 || h === 1 ? 1 : 0), d: B(13) || (h >= 3 && h <= 5 ? 1 : 0), l: B(14) || (h >= 5 && h <= 7 ? 1 : 0), r: B(15) || (h >= 1 && h <= 3 ? 1 : 0), rx: A(2), ry: A(std ? 3 : 5) }; }
      const lx = A(0), ly = A(1), dz = v => Math.abs(v) < .07 ? 0 : (v - Math.sign(v) * .07) / .93; const s = dz(lx); if (Math.abs(s) > .02 || m.l) st = Math.sign(s) * Math.pow(Math.abs(s), 1.6); if (m.l > .5 && !s) st = -1; if (m.r > .5 && !s) st = 1;
      thr = Math.max(thr, m.r2 < .03 ? 0 : m.r2); brk = Math.max(brk, m.l2 < .03 ? 0 : m.l2); hand = hand || m.sq > .5; look ||= m.d > .5; this.rx = dz(m.rx); this.ry = dz(m.ry); mx = mx || dz(lx) || (m.r > .5 ? 1 : 0) - (m.l > .5 ? 1 : 0); my = my || dz(ly) || (m.d > .5 ? 1 : 0) - (m.u > .5 ? 1 : 0); gat = Math.max(gat, m.r2 < .03 ? 0 : m.r2);
      const now = { up: m.u > .5 || ly < -.6, down: m.d > .5 || ly > .6, left: m.l > .5 || lx < -.6, right: m.r > .5 || lx > .6, ok: m.x > .5, back: m.o > .5, cam: m.tri > .5, pause: m.opt > .5, start: m.opt > .5, del: m.sq > .5, undo: m.sq > .5, peek: m.r2 > .5, prev: m.l1 > .5, next: m.r1 > .5 }; for (const k in now) if (now[k] && !this.prev[k]) ev[k] = true; this.prev = now;
      if (thr > .1 && !this.kThr || Object.values(now).some(Boolean) || Math.abs(s) > .1) this.usingPad = true;
    }
    for (const q of HELD) { // dejar pulsado: espera un poco, repite y cada vez va más deprisa. Lo que ya venía pulsado de conducir no cuenta
      if (!this.menus || !(KEYS[q].some(c => K[c]) || g && this.prev[q] || V.dir[q])) { this.hold[q] = null; continue; } if (ev[q]) { this.hold[q] = { t: 0, at: .34, n: 0 }; continue; }
      const h = this.hold[q]; if (h && (h.t += dt) >= h.at) { ev[q] = ev.rep = true; h.at = h.t + Math.max(.026, .12 * .88 ** h.n++); }
    }
    this.out = { throttle: thr, brake: brk, steer: clamp(st, -1, 1), hand, look, mx, my, gat }; // mx, my y gat: mover la mano en los dos ejes y el gatillo a secas, para los juegos de taller
  }
  // grave 0..1 (motor izquierdo, pesado), agudo 0..1 (motor derecho, ligero) y, si el mando los tiene, los gatillos de freno y gas
  rumble(strong, weak, now, brake = 0, gas = 0) {
    if (now - this.lastV < 48) return; /* veinte veces por segundo: menos no deja distinguir el piano de la grava */ if (strong < .02 && weak < .02) { if (!this.vib) return; this.vib = false; } else this.vib = true; this.lastV = now; const g = this.pad; if (!g) return; const a = g.vibrationActuator;
    const E = this.fx; E.strongMagnitude = clamp(strong, 0, 1); E.weakMagnitude = clamp(weak, 0, 1); E.leftTrigger = clamp(brake, 0, 1); E.rightTrigger = clamp(gas, 0, 1);
    try { if (a?.playEffect) a.playEffect(a.effects?.includes?.('trigger-rumble') ? 'trigger-rumble' : 'dual-rumble', E)?.catch?.(NOP); else (a || g.hapticActuators?.[0])?.pulse?.(clamp(Math.max(strong, weak), 0, 1), 110); } catch { }
  }
}
