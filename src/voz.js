// La voz de quien llama: cada persona, siempre la suya. Usa las voces en español del equipo y, si no hay ninguna, un murmullo sintetizado con el mismo tono y el mismo ritmo que lo escrito.
import { womanName } from './equipacion.js';
const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h ^ h >>> 13; }, frac = (s, k) => ((hash(s + '·' + k) >>> 0) % 997) / 997, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ELLA = /(?<!\p{L})(madre|hermana|tía|abuela|prima|doña|señora|vecina|directora|sobrina|hija|niña|comisaria|inspectora|presidenta|(tri)?campeona|productora)(?!\p{L})/iu, EL = /(?<!\p{L})(padre|hermano|tío|abuelo|primo|don|señor|vecino|director|sobrino|hijo|niño|vigilante|el|amigo)(?!\p{L})/iu, MAYOR = /(?<!\p{L})(abuel[oa]|don|doña|padre|madre)(?!\p{L})/iu, JOVEN = /(?<!\p{L})(niñ[oa]|chaval|sobrin[oa]|hij[oa])(?!\p{L})/iu, OCULTO = /oculto|desconocido/i;
/** Cómo habla alguien: {w: mujer, tone: tono de 0.6 a 1.5, rate: ritmo, pick: qué voz del equipo le toca, hz: altura del murmullo, gruff: carraspeo}. `sex`: «m» mujer, «h» hombre, si se sabe; `age`: su edad. */
export function vozDe(name, { sex, age, role = '' } = {}) {
  const all = `${name}, ${role}`, first = name.replace(/^(Tu|Don|Doña) /i, '').split(' ')[0], w = sex ? sex === 'm' : womanName(first) || ELLA.test(all) || !EL.test(all) && /^[A-ZÁÉÍÓÚ]\p{L}+[aá]$/u.test(first) && !/^(Luca|Nikita|Sasha|Misha|Borja|Joshua)$/.test(first), old = clamp(((age ?? (MAYOR.test(all) ? 66 : JOVEN.test(all) ? 17 : 24 + frac(name, 'edad') * 34)) - 20) / 50, -.1, 1), v = frac(name, 'tono'), hid = OCULTO.test(name);
  return { w, tone: +clamp(hid ? .55 : (w ? 1.02 : .72) + v * .36 - old * .10, .5, 1.6).toFixed(3), rate: +clamp(.94 + frac(name, 'ritmo') * .24 - old * .10, .8, 1.25).toFixed(3), pick: hash(name) >>> 0, hz: Math.round((w ? 178 : 98) * (hid ? .8 : 1) * (.88 + v * .34) * (1 - old * .08)), gruff: +(old * .5 + frac(name, 'ronco') * .4).toFixed(3) };
}
const MUJERES = /helena|laura|elvira|m[oó]nica|paulina|luc[ií]a|sabina|dalia|marisol|conchita|penelope|female|mujer|ximena|salom[eé]|abril|elena|camila|soledad|angelica|isabela/i, HOMBRES = /pablo|[aá]lvaro|jorge|juan|diego|enrique|ra[uú]l|carlos|andr[eé]s|male|hombre|tom[aá]s|gonzalo|miguel|sergio|alonso|gerardo|rocko|reed|eddy/i;
/** De las voces del equipo, la de esta persona: en español y, si se sabe, de hombre o de mujer. */
export function elige(voices, q) { const es = voices.filter(v => /^es/i.test(v.lang)); if (!es.length) return null; const sexo = v => /female|mujer/i.test(v.name) || MUJERES.test(v.name) && !/\bmale\b/i.test(v.name) ? true : HOMBRES.test(v.name) ? false : null, same = es.filter(v => sexo(v) === q.w), any = es.filter(v => sexo(v) === null), L = same.length ? same : any.length ? any : es; return L[q.pick % L.length]; }
/** Trozos cortos: los navegadores se callan a media frase si el texto es largo. */
export function trozos(text) { const L = String(text).replace(/<[^>]*>/g, ' ').replace(/[«»"]/g, '').replace(/\s+/g, ' ').trim().match(/[^.!?…]+[.!?…]*/g) || [], out = []; for (const s of L.map(s => s.trim()).filter(s => /[\p{L}\d]/u.test(s))) { if (s.length < 170) { out.push(s); continue; } let a = ''; for (const p of s.split(/(?<=[,;:]) /)) if ((a + p).length > 160 && a) { out.push(a.trim()); a = p + ' '; } else a += p + ' '; if (a.trim()) out.push(a.trim()); } return out; }
/** El murmullo, sílaba a sílaba: [cuándo, cuánto dura, altura, vocal]. Las preguntas acaban arriba. */
export function silabas(text, q) {
  const out = []; let t = 0; for (const s of trozos(text)) { const V = [...s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').matchAll(/[aeiou]+|[ ,]/g)], n = V.filter(v => /[aeiou]/.test(v[0])).length, ask = /\?$/.test(s); let k = 0; for (const v of V) { if (v[0] === ' ') { t += .03; continue; } if (v[0] === ',') { t += .16; continue; } const p = k++ / Math.max(1, n - 1), d = (.105 + (hash(s + k) >>> 0) % 40 / 1000) / q.rate, up = ask ? p > .75 ? 1 + (p - .75) * 1.5 : .97 : 1.08 - p * .18; out.push([t, d * .86, q.hz * up * (1 + ((hash(k + s) >>> 0) % 100 / 100 - .5) * .12), v[0][0]]); t += d; } t += .28; } return out;
}
const FORM = { a: [760, 1300], e: [480, 1950], i: [300, 2350], o: [480, 900], u: [330, 780] };
export class Voz {
  /** `vol`: los volúmenes (cfg.vol), con `voz` de 0 a 10; `audio`: función que da {ctx, out} del sonido del juego. */
  constructor(vol, audio) { this.vol = vol; this.audio = audio; this.live = []; this.turn = 0; this.S = globalThis.speechSynthesis || null; try { this.S?.getVoices(); } catch { this.S = null; } }
  /** ¿Hay voces en español en este equipo? */
  real() { try { return !!this.S && this.S.getVoices().some(v => /^es/i.test(v.lang)); } catch { return false; } }
  /** Dice una frase con la voz de `name`. Lo que se estuviera diciendo se corta. */
  di(text, name, who) {
    this.calla(); const g = this.vol.voz / 10; if (!(g > 0) || !text) return false; const q = vozDe(name, who), n = ++this.turn; if (this.real()) try { const v = elige(this.S.getVoices(), q); for (const s of trozos(text)) { const u = new SpeechSynthesisUtterance(s); u.voice = v; u.lang = v.lang; u.pitch = q.tone; u.rate = q.rate; u.volume = g; this.S.speak(u); } return 'voz'; } catch { /* sin voces: murmullo */ }
    return n === this.turn && this.murmura(silabas(text, q).slice(0, 70), q, g) ? 'murmullo' : false;
  }
  murmura(L, q, g) {
    const { ctx: c, out } = this.audio() || {}; if (!c || !out || !L.length) return false; const t0 = c.currentTime + .05, end = L.at(-1)[0] + .4, master = c.createGain(), o = c.createOscillator(), F = [0, 1].map(i => { const f = c.createBiquadFilter(), k = c.createGain(); f.type = 'bandpass'; f.Q.value = i ? 9 : 6; k.gain.value = i ? .55 : 1; f.connect(k); k.connect(master); return f; }), env = c.createGain(); o.type = 'sawtooth'; env.gain.value = 0; o.connect(env); F.forEach(f => env.connect(f)); master.gain.value = g * .9; master.connect(out);
    if (q.gruff > .3) { const l = c.createOscillator(), a = c.createGain(); l.type = 'square'; l.frequency.value = 23 + q.gruff * 12; a.gain.value = q.hz * .07 * q.gruff; l.connect(a); a.connect(o.frequency); l.start(t0); l.stop(t0 + end); }
    for (const [t, d, hz, v] of L) { const a = t0 + t, f = FORM[v]; o.frequency.setValueAtTime(hz * .97, a); o.frequency.linearRampToValueAtTime(hz * 1.03, a + d); F.forEach((b, i) => b.frequency.setTargetAtTime(f[i] * (q.w ? 1.14 : 1), a, .018)); env.gain.setTargetAtTime(.8, a, .012); env.gain.setTargetAtTime(0, a + d * .72, .02); }
    o.start(t0); o.stop(t0 + end); this.live.push([o, master]); o.onended = () => { try { master.disconnect(); } catch { } }; return true;
  }
  calla() { this.turn++; try { this.S?.cancel(); } catch { } for (const [o, m] of this.live) try { m.gain.setTargetAtTime(0, this.audio().ctx.currentTime, .02); o.stop(this.audio().ctx.currentTime + .1); } catch { } this.live = []; }
}
