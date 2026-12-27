/* Rechenregeln rund ums Training: einzelnes Training (Kilometerzeiten, Anstieg, Pulskurve, Vergleich mit früher), Kraft-Logbuch und Wecker.
   Müssen auf Android (fitness/TrainingRules.kt), iPhone (Fitness/TrainingRules.swift) und hier gleich bleiben, Testfälle: training/testfaelle.json. */
'use strict';
const Detail = {
  /** Zeit für jeden vollen Kilometer in Sekunden, dazu der Rest ab 100 m. meters: gespeicherte Strecke, damit 5,00 km auch fünf Zeiten ergeben. */
  splits(route, meters) {
    const t = RaceTrack.of(0, route || []); if (!t) return null; const q = meters > 0 ? t.length / meters : 1, f = q > .9 && q < 1.1 ? q : 1, all = t.length / f, n = Math.floor(all / 1000 + 1e-6), at = m => t.secondsAt(Math.min(t.length, m * f)), km = [];
    for (let k = 1; k <= n; k++) km.push(at(k * 1000) - at((k - 1) * 1000)); const left = all - n * 1000;
    return { km, rest: left >= 100 ? { m: left, s: t.seconds - at(n * 1000) } : null };
  },
  /** Kilometerzeiten für die Anzeige: ab 16 km je 5 km zusammen, ab 61 km je 10 km. s ist der Schnitt pro km, best die Stelle des schnellsten vollen Abschnitts. */
  rows(km) {
    const n = km.length > 60 ? 10 : km.length > 15 ? 5 : 1, rows = []; for (let i = 0; i < km.length; i += n) { const l = km.slice(i, i + n); rows.push({ from: i + 1, to: i + l.length, s: l.reduce((a, b) => a + b, 0) / l.length }); }
    const full = rows.filter(r => r.to - r.from + 1 === n), low = Math.min(...full.map(r => r.s)); return { rows, best: full.length > 1 ? rows.findIndex(r => r.s === low && r.to - r.from + 1 === n) : -1 };
  },
  /** Höhenmeter bergauf. GPS-Höhen schwanken: erst über 9 Punkte mitteln, dann zählt nur, was mindestens 3 m steigt. */
  climb(route) {
    const a = (route || []).filter(p => p.alt != null).map(p => p.alt); if (a.length < 9) return 0; let up = 0, ref = null;
    for (let i = 4; i < a.length - 4; i++) { let s = 0; for (let k = i - 4; k <= i + 4; k++) s += a[k]; const v = s / 9; if (ref == null) ref = v; else if (v - ref >= 3) { up += v - ref; ref = v; } else if (ref - v >= 3) ref = v; }
    return up;
  },
  /** Puls in n gleich langen Abschnitten: Mittelwert, null ohne Messung */
  curve(hr, start, end, n = 60) {
    const sum = Array(n).fill(0), cnt = Array(n).fill(0), len = end - start; if (len <= 0) return [];
    (hr || []).forEach(x => { if (x.t < start || x.t > end || !(x.v > 0)) return; const i = Math.min(n - 1, Math.floor((x.t - start) / len * n)); sum[i] += x.v; cnt[i]++; }); return sum.map((s, i) => cnt[i] ? s / cnt[i] : null);
  },
  dist: (a, b) => Math.hypot((b.lon - a.lon) * 111320 * Math.cos(a.lat * Math.PI / 180), (b.lat - a.lat) * 110574),
  /** Tempo jetzt: Sekunden pro km über die letzten 30 Sekunden in Bewegung. null im Stehen, kurz nach dem Start und nach einer Pause. */
  now(route, sec) {
    const n = route.length, l = route[n - 1]; if (n < 2 || l.s == null || sec - l.s > 10) return null; let m = 0, i = n - 1;
    for (; i > 0; i--) { const a = route[i - 1], b = route[i]; if (a.s == null || l.s - a.s > 30 || (b.t - a.t) / 1000 - (b.s - a.s) > 5) break; m += Detail.dist(a, b); }
    const t = l.s - route[i].s; return t >= 10 && m >= 10 ? t / m * 1000 : null;
  },
  /** Ein Satz zum Vergleich mit früher, null ohne Aussage. w und old: { secs, meters, hr }, old: dieselbe Sportart, ältestes zuerst. unit: 'pace' oder 'kmh' */
  compare(w, old, unit) {
    if (old.length < 3) return null; const avg = l => l.reduce((a, b) => a + b, 0) / l.length;
    if (w.meters >= 500) {
      const d = old.filter(e => e.meters >= 500 && e.secs > 0); if (d.length < 3 || !(w.secs > 0)) return null; if (w.meters > Math.max(...d.map(e => e.meters)) * 1.01) return 'Deine bisher längste Strecke in dieser Sportart.';
      const like = d.filter(e => e.meters >= w.meters * .7 && e.meters <= w.meters * 1.4); if (like.length < 3) return null; const last = like.slice(-5), p = e => e.secs / e.meters * 1000, mine = p(w), mean = avg(last.map(p)), q = (mean - mine) / mean, beats = last.filter(e => e.hr > 0), h = w.hr > 0 && beats.length >= 3 ? Math.round(w.hr - avg(beats.map(e => e.hr))) : 0;
      if (Math.abs(q) < .02) return 'Gleiches Tempo wie bei deinen letzten ähnlich langen Trainings' + (h <= -4 ? `, dabei ${-h} Schläge weniger Puls. Das spricht für bessere Ausdauer.` : h >= 4 ? `, heute mit ${h} Schlägen mehr Puls.` : '.');
      const gap = unit === 'pace' ? `${Math.max(1, Math.round(Math.abs(mean - mine)))} s pro km` : `${nf(Math.max(.1, Math.abs(3600 / mine - 3600 / mean)), 1)} km/h`;
      if (q > 0 && mine < Math.min(...like.map(p))) return `So schnell warst du auf dieser Länge noch nie: ${gap} schneller als zuletzt im Schnitt.`;
      return `${gap} ${q > 0 ? 'schneller' : 'langsamer'} als bei deinen letzten ähnlich langen Trainings` + (h <= -4 ? `, ${q > 0 ? 'und das' : 'dafür'} mit ${-h} Schlägen weniger Puls.` : '.');
    }
    const t = old.map(e => e.secs); if (w.secs > Math.max(...t) + 60) return 'Dein bisher längstes Training in dieser Sportart.'; const last = t.slice(-5), gap = w.secs - avg(last), m = Math.round(Math.abs(gap) / 60);
    return m >= 2 && Math.abs(gap) >= avg(last) * .1 ? `${m} Minuten ${gap > 0 ? 'länger' : 'kürzer'} als im Schnitt deiner letzten ${last.length} Trainings.` : null;
  },
  of: w => Detail.compare(Detail.short(w), Workouts.list.peek().filter(e => e.sport === w.sport && e.start < w.start).map(Detail.short), sport(w.sport).pace ? 'pace' : 'kmh'),
  short: w => ({ secs: workSecs(w), meters: w.meters || 0, hr: w.avgHr || 0 }),
};
/** Kraft-Logbuch. Übungen mit dem eigenen Körper zählen nach Wiederholungen, gehaltene nach Sekunden (stehen in reps), Ausdauergeräte gehören nicht hinein. */
const LiftRules = {
  timed: ['plank', 'wallsit', 'neckroll'],
  body: ['squat', 'pushup', 'lunge', 'jumpingjack', 'highknees', 'glutebridge', 'chairdip', 'calfraise', 'catcow', 'mountain', 'burpee', 'bench_dip', 'bench_step', 'pu_pull', 'pu_hang', 'dip_dip', 'band_pull', 'band_walk', 'mat_crunch', 'mat_superman', 'hy_ext'],
  cardio: ['tm_walk', 'tm_interval', 'bike_steady', 'bike_hiit', 'row_steady', 'ct_steady', 'st_climb'],
  kind(id) { return this.timed.includes(id) ? 'time' : this.body.includes(id) ? 'body' : this.cardio.includes(id) ? 'cardio' : 'kg'; },
  rm1: s => s.reps <= 1 ? s.kg : s.kg * (1 + s.reps / 30),
  kg: v => { const x = Math.round(v * 10) / 10; return nf(x, x % 1 ? 1 : 0) + ' kg'; },
  secs: s => s < 60 ? `${s} s` : `${mmss(s)} min`,
  /** „60 kg × 8“, „+10 kg × 8“, „12 Wdh.“ oder „45 s“ */
  set(kind, s) { return s.kg > 0 ? `${kind === 'body' ? '+' : ''}${this.kg(s.kg)} × ${s.reps}` : kind === 'time' ? this.secs(s.reps) : `${s.reps} Wdh.`; },
  /** Zählen die Wiederholungen (oder Sekunden) statt des Gewichts? */
  byReps(kind, l) { const zero = l.some(s => !(s.kg > 0)); return kind === 'kg' || kind === 'cardio' ? l.length > 0 && l.every(s => !(s.kg > 0)) : zero; },
  /** Bestwert: Wiederholungen, Sekunden oder geschätztes Maximum in kg. null ohne Sätze */
  best(kind, l) { if (!l.length) return null; return this.byReps(kind, l) ? Math.max(...l.filter(s => !(s.kg > 0)).map(s => s.reps)) : Math.max(...l.map(this.rm1)); },
  short(kind, l) { const b = this.best(kind, l); return b == null ? null : this.byReps(kind, l) ? kind === 'time' ? this.secs(b) : `${b} Wdh.` : Math.round(b) + ' kg'; },
  record(kind, l) { const b = this.best(kind, l); return b == null ? null : this.byReps(kind, l) ? 'Rekord: ' + (kind === 'time' ? this.secs(b) : b === 1 ? '1 Wiederholung' : b + ' Wiederholungen') : 'Rekord (geschätztes Maximum): ' + this.kg(b); },
  /** Schlägt der neue Satz alle früheren derselben Art? Der allererste ist noch kein Rekord. */
  beats(kind, old, s) { const l = old.filter(o => o.kg > 0 === s.kg > 0); return l.length > 0 && (s.kg > 0 ? this.rm1(s) > Math.max(...l.map(this.rm1)) + .01 : s.reps > Math.max(...l.map(o => o.reps))); },
  /** last: Sätze der letzten Einheit. Doppelte Progression: erst mehr Wiederholungen, dann mehr Gewicht. */
  suggestion(kind, last) {
    if (!last.length) return kind === 'time' ? 'Erstes Mal: halte, solange deine Haltung sauber bleibt.' : kind === 'body' ? 'Erstes Mal: mach so viele saubere Wiederholungen, wie du schaffst.' : 'Erstes Mal: wähle ein Gewicht, mit dem du 10 saubere Wiederholungen schaffst.';
    const top = Math.max(...last.map(s => s.kg)), a = last.filter(s => s.kg === top).map(s => s.reps), lo = Math.min(...a), hi = Math.max(...a), two = a.length >= 2;
    if (top > 0) return two && lo >= 12 ? `Steigern: ${this.kg(top + 2.5)} × 8–10 (letztes Mal ${this.kg(top)} × 12+)` : `Heute: ${this.kg(top)}, versuche ${Math.min(12, lo + 1)}+ Wiederholungen pro Satz`;
    if (kind === 'time') return two && lo >= 120 ? 'Zwei Minuten sitzen. Nimm heute eine schwerere Variante.' : `Letztes Mal bis ${this.secs(hi)}. Versuche heute in jedem Satz ${this.secs(Math.max(lo, Math.min(120, lo + 5)))}.`;
    return two && lo >= 20 ? '20 Wiederholungen sitzen. Nimm Zusatzgewicht oder mach die Bewegung langsamer.' : `Letztes Mal bis ${hi}. Versuche heute in jedem Satz ${Math.max(lo, Math.min(20, lo + 1))}+ Wiederholungen.`;
  },
  /** Womit die Eingabe anfängt: wie beim letzten Satz */
  start(kind, last) { return last ? { kg: last.kg, reps: last.reps } : kind === 'time' ? { kg: 0, reps: 30 } : kind === 'body' ? { kg: 0, reps: 10 } : { kg: 20, reps: 10 }; },
  /** Zuletzt gemachte Übungen, die neueste zuerst. sets: { exercise, date } */
  recent(sets, n = 5) { const m = new Map(); sets.forEach(s => { if (!(m.get(s.exercise) >= s.date)) m.set(s.exercise, s.date); }); return [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(x => x[0]); },
};
/** Wecker der Uhr: wann klingelt es das nächste Mal? repeatMask: Bit 0 = Montag, 0 = einmal */
const AlarmTime = {
  DAYS: ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'], PRESETS: [[0, 'Einmal'], [31, 'Mo–Fr'], [96, 'Sa, So'], [127, 'Täglich']],
  days(mask) { return this.PRESETS.find(p => p[0] === mask)?.[1].replace(/^[ET]/, c => c.toLowerCase()) ?? this.DAYS.filter((_, i) => mask >> i & 1).join(' '); },
  next(a, now) { for (let i = 0; i < 8; i++) { const d = new Date(now); d.setDate(d.getDate() + i); d.setHours(a.hour, a.minute, 0, 0); if (+d > now && (!a.repeatMask || a.repeatMask >> (d.getDay() + 6) % 7 & 1)) return +d; } return null; },
  /** Neuer oder geänderter Wecker (i: Stelle des alten, -1 = neu). Denselben gibt es nur einmal. null, wenn die Uhr voll ist. */
  put(list, i, a, max = 8) {
    const same = x => x.hour === a.hour && x.minute === a.minute && x.repeatMask === a.repeatMask, l = list.map((x, k) => k === i ? { ...x, ...a, enabled: true } : x).filter((x, k) => k === i || i < 0 || !same(x)); if (i >= 0) return l;
    const twin = l.findIndex(same); if (twin >= 0) return l.map((x, k) => k === twin ? { ...x, enabled: true } : x); return l.length >= max ? null : [...l, { ...a, enabled: true }];
  },
  /** „in 7 h 20 min“ bis zum nächsten eingeschalteten Wecker, null ohne */
  text(list, now) {
    const t = list.filter(a => a.enabled).map(a => this.next(a, now)).filter(x => x != null); if (!t.length) return null; const m = Math.ceil((Math.min(...t) - now) / 60000), d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60), r = m % 60;
    return 'Klingelt in ' + (d ? `${d} ${d === 1 ? 'Tag' : 'Tagen'}${h ? ` ${h} h` : ''}` : h ? `${h} h${r ? ` ${r} min` : ''}` : `${r} min`);
  },
};
