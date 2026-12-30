/* Persönliche Rekorde für jede Übung, jede Sportart und alles, was man selbst messen will. Reine Regeln ohne Speicher und Netz,
   auf Android (fitness/RecordRules.kt), iPhone (Fitness/RecordRules.swift) und hier gleich, gemeinsame Fälle in rekorde/testfaelle.json.
   Jeder Rekord hat einen Schlüssel, der auf allen Geräten gleich heißt: lift:<Übung>:<Einheit>, sport:<Sportart>:<Was>, own:<Name>:<Einheit>. */
'use strict';
const RecRules = {
  /** Einheit: [Name zum Auswählen, Erklärung]. Nur bei „time“ gewinnt der kleinere Wert. */
  UNITS: { kg: ['Gewicht', 'Mehr ist besser'], reps: ['Wiederholungen', 'Mehr ist besser'], secs: ['Dauer', 'Länger ist besser'], m: ['Strecke', 'Weiter ist besser'], time: ['Zeit', 'Schneller ist besser'], count: ['Punkte oder Anzahl', 'Mehr ist besser'] },
  /** Feste Strecken je Sportart (m) und das Tempo (m/s), ab dem eine Messung nicht stimmen kann */
  DIST: { run: [1000, 5000, 10000, 21097.5, 42195], trail: [1000, 5000, 10000, 21097.5, 42195], walk: [1000, 5000, 10000], hike: [5000, 10000, 20000], wheelchair: [1000, 5000, 10000], cycle: [10000, 20000, 50000, 100000], mtb: [10000, 20000, 50000], ebike: [10000, 20000, 50000], indoorcycle: [10000, 20000, 50000], swimpool: [500, 1000, 1500], swimopen: [500, 1000, 1500], rowing: [1000, 2000, 5000], rowboat: [1000, 2000, 5000] },
  FAST: { run: 7.5, trail: 7.5, walk: 4, hike: 4, wheelchair: 10, cycle: 20, mtb: 20, ebike: 20, indoorcycle: 25, swimpool: 2.3, swimopen: 2.3, rowing: 7, rowboat: 7 },
  better: (unit, a, b) => unit === 'time' ? a < b - .01 : a > b + .01,
  distName: d => d === 21097.5 ? 'Halbmarathon' : d === 42195 ? 'Marathon' : d < 1000 ? `${d} m` : `${d / 1000} km`,
  fmt(unit, v) { return unit === 'kg' ? LiftRules.kg(v) : unit === 'reps' ? `${Math.round(v)} Wdh.` : unit === 'secs' ? v < 3600 ? LiftRules.secs(Math.round(v)) : hms(Math.round(v)) + ' h' : unit === 'm' ? v < 1000 ? `${nf(v)} m` : `${nf(v / 1000, 2)} km` : unit === 'time' ? hms(Math.round(v)) + (v < 3600 ? ' min' : ' h') : nf(v, v % 1 ? 1 : 0); },
  /** „Klimmzüge am Stück“ wird zu „klimmzuge-am-stuck“ */
  slug: s => s.normalize('NFC').toLowerCase().replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, ''),
  ownKey(name, unit) { const s = this.slug(name); return s ? `own:${s}:${unit}` : null; },
  parts: key => key.split(':'),
  /** Einheit eines Schlüssels, null bei fremden */
  unit(key) { const [a, id, w] = this.parts(key); return a === 'sport' ? w === 'far' ? 'm' : w === 'long' ? 'secs' : 'time' : a === 'route' ? 'time' : id && this.UNITS[w] ? w : null; },
  /** names: { ex(id), kind(id), sport(id) }; own: Titel aus dem eigenen Eintrag */
  title(key, names, own) {
    const [a, id, w] = this.parts(key); if (a === 'lift') return names.ex(id) + (w === 'kg' && names.kind(id) !== 'kg' ? ' mit Gewicht' : '');
    if (a === 'sport') return w === 'far' ? `${names.sport(id)}, längste Strecke` : w === 'long' ? `${names.sport(id)}, längste Zeit` : `${names.sport(id)}, ${this.distName(+w)}`; return own || id;
  },
  /** Ein Satz aus dem Kraft-Logbuch als Versuch. Mit Gewicht zählt das geschätzte Maximum. */
  lift(kind, s) { const unit = s.kg > 0 ? 'kg' : kind === 'time' ? 'secs' : 'reps'; return kind === 'cardio' || !(s.reps > 0) ? null : { key: `lift:${s.exercise}:${unit}`, unit, value: unit === 'kg' ? LiftRules.rm1(s) : s.reps, date: s.date, detail: unit === 'kg' ? LiftRules.set(kind, s) : null }; },
  /** Schnellste Zeit über d Meter irgendwo auf der Strecke, null wenn sie zu kurz ist. Pausen zählen nicht. */
  effort(track, d, meters, fast) {
    const q = meters > 0 ? track.length / meters : 1, D = d * (q > .9 && q < 1.1 ? q : 1); if (track.length < D - 1e-6) return null; let best = null;
    for (const p of track.pts) if (p.m >= D - 1e-6) { const s = p.s - track.secondsAt(Math.max(0, p.m - D)); if (s > 0 && d / s <= fast && (best == null || s < best)) best = s; } return best;
  },
  /** w: { sport (Kennung für alle Geräte), start, secs, meters, route } */
  workout(w) {
    const o = [], add = (what, unit, value) => o.push({ key: `sport:${w.sport}:${what}`, unit, value, date: w.start, detail: null }), fast = this.FAST[w.sport] || Infinity; if (w.sport === 'other' || !(w.secs >= 60)) return o;
    add('long', 'secs', w.secs); if (!(w.meters >= 100) || w.meters / w.secs > fast) return o; add('far', 'm', w.meters);
    const l = (this.DIST[w.sport] || []).filter(d => w.meters >= d - .5); if (!l.length) return o; const t = w.route?.length > 1 ? RaceTrack.of(0, w.route) : null;
    l.forEach(d => { const s = t ? this.effort(t, d, w.meters, fast) : w.meters <= d * 1.05 ? w.secs * d / w.meters : null; if (s != null) add(d, 'time', s); }); return o;
  },
  /** Alle Rekorde aus allen Versuchen, die neuesten zuerst. steps: wie der Rekord gewachsen ist, der letzte Schritt ist der Rekord. */
  board(tries) {
    const m = new Map(); [...tries].sort((a, b) => a.date - b.date).forEach(t => { const e = m.get(t.key); if (!e) m.set(t.key, { key: t.key, unit: t.unit, steps: [t] }); else if (this.better(t.unit, t.value, e.steps.at(-1).value)) e.steps.push(t); });
    return [...m.values()].map(e => ({ ...e, ...e.steps.at(-1) })).sort((a, b) => b.date - a.date || (a.key < b.key ? -1 : 1));
  },
  /** Bester Versuch für einen Schlüssel in einem Zeitraum, für Duelle */
  best(tries, key, from, to) { return this.board(tries.filter(t => t.key === key && t.date >= from && t.date < to))[0] || null; },
  /** Was hat der neue Versuch verbessert? Der allererste ist noch kein Rekord. */
  beaten(before, tries) { const b = new Map(before.map(e => [e.key, e])); return this.board(tries).filter(e => b.has(e.key) && this.better(e.unit, e.value, b.get(e.key).value)).map(e => ({ ...e, old: b.get(e.key).value })); },
  /** „2,5 kg mehr“, „12 s schneller“ */
  gain(unit, now, old) { const d = Math.abs(now - old); return unit === 'time' ? `${d < 60 ? Math.max(1, Math.round(d)) + ' s' : this.fmt('time', d)} schneller` : unit === 'secs' ? this.fmt(unit, Math.max(1, d)) + ' länger' : unit === 'm' ? this.fmt(unit, d) + ' weiter' : this.fmt(unit, d) + ' mehr'; },
  /** Eingabe „25:10“, „1:02:30“ oder „45“ (Sekunden) */
  seconds(text) { const p = String(text).trim().split(':'); if (!p.length || p.length > 3 || p.some(x => !/^\d{1,4}$/.test(x)) || p.slice(1).some(x => +x > 59)) return null; const s = p.reduce((a, x) => a * 60 + +x, 0); return s > 0 ? s : null; },
};
