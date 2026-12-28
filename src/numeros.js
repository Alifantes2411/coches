// Los números de tu carrera: podios, poles, rachas, remontadas, el cara a cara con cada rival y tu puesto semana a semana. Se guardan con la partida, en listas cortas, y son la base de la central de datos. Sin dependencias gráficas.
const KEEP = 104, FOES = 12, CLS = ['P', 'T', 'X'];
/** n: carreras contadas; w, p, pole: victorias, podios y poles; rw, rp: rachas de ahora; bw, bp: las mejores; up: tu mayor remontada {n, from, to, track, abs}; foes: {rival: [delante, cruces]}; h: [[semana, puesto, puntos, categoría]]. */
export const newStat = () => ({ n: 0, w: 0, p: 0, pole: 0, rw: 0, rp: 0, bw: 0, bp: 0, up: null, foes: {}, h: [] });
/** Una carrera terminada. `r`: {place, of, from, pole, foe: puesto del rival, id: número del rival, track, abs}. El podio solo cuenta si corren más de tres. */
export function race(S, r) {
  S.n++; const win = r.place === 1, pod = r.place < 4 && !(r.of < 4); if (win) S.w++; if (pod) S.p++; if (r.pole) S.pole++; S.rw = win ? S.rw + 1 : 0; S.rp = pod ? S.rp + 1 : 0; S.bw = Math.max(S.bw, S.rw); S.bp = Math.max(S.bp, S.rp);
  const n = (r.from || 0) - r.place; if (n > (S.up?.n || 0)) S.up = { n, from: r.from, to: r.place, track: r.track, abs: r.abs };
  if (r.id && r.foe) { const e = S.foes[r.id] || [0, 0]; delete S.foes[r.id]; S.foes[r.id] = [e[0] + (r.place < r.foe ? 1 : 0), e[1] + 1]; const K = Object.keys(S.foes); if (K.length > FOES) delete S.foes[K.sort((a, b) => S.foes[a][1] - S.foes[b][1]).find(k => +k !== r.id)]; }
}
/** Tu puesto y tus puntos al empezar una semana. */
export function week(S, abs, q, cls) { if (!q.pos || S.h.at(-1)?.[0] === abs) return; S.h.push([abs, q.pos, q.pts, cls]); S.h = S.h.slice(-KEEP); }
export function cleanStat(raw, tracks) {
  const S = newStat(), n = v => Number.isFinite(v) && v > 0 ? Math.min(1e6, Math.round(v)) : 0; if (!raw || typeof raw !== 'object') return S; for (const k of ['n', 'w', 'p', 'pole', 'rw', 'rp', 'bw', 'bp']) S[k] = n(raw[k]);
  const u = raw.up; if (u && n(u.n) && n(u.from) && n(u.to) && tracks[u.track]) S.up = { n: n(u.n), from: n(u.from), to: n(u.to), track: u.track, abs: n(u.abs) };
  for (const i of Object.keys(raw.foes || {}).slice(0, FOES)) { const e = raw.foes[i]; if (n(+i) && Array.isArray(e) && n(e[1])) S.foes[+i] = [Math.min(n(e[0]), n(e[1])), n(e[1])]; }
  S.h = (Array.isArray(raw.h) ? raw.h : []).filter(q => Array.isArray(q) && n(q[0]) && n(q[1]) && CLS.includes(q[3])).map(q => [n(q[0]), n(q[1]), n(q[2]), q[3]]).slice(-KEEP); return S;
}
/** Quién está en forma: la tabla de una categoría según lo sumado en las últimas `weeks` semanas. [{q: su fila de la general, pts, rank, up}]; `up`: cuántos puestos por encima de su sitio está corriendo. */
export function form(R, abs, cls, weeks = 10) { const sum = p => p.r.reduce((n, [w, v, c]) => w > abs - weeks && w <= abs && c === cls ? n + v : n, 0); return R.map(q => ({ q, pts: sum(q.p) })).filter(e => e.pts).sort((a, b) => b.pts - a.pts || a.q.pos - b.q.pos).map((e, i) => ({ ...e, rank: i + 1, up: e.q.pos - i - 1 })); }
