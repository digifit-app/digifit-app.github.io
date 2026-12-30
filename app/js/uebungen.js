/* Übungs-Bibliothek und eigene Änderungen am Trainingsplan. Reine Regeln, auf Android (fitness/ExerciseLibrary.kt, TrainEdit.kt), iPhone (Fitness/ExerciseLibrary.swift, TrainEdit.swift) und hier gleich,
   gemeinsame Fälle in uebungen-300/testfaelle.json. */
'use strict';
/** Art, Seiten und Muskelgruppen je Übung */
const ExInfo = {
  _: Object.fromEntries(EX_ART.split(/[,\n]+/).map(x => x.trim().split(' ')).filter(x => x[0]).map(([id, k, ...groups]) => [id, { kind: { g: 'kg', k: 'body', z: 'time', a: 'cardio' }[k[0]], side: k[1] === 's', groups }])),
  kind(id) { return this._[id]?.kind || 'kg'; }, side(id) { return !!this._[id]?.side; }, groups(id) { return this._[id]?.groups || []; },
};
// Die neuen Übungen einsortieren. „Pause“ muss in EX_BODY die letzte bleiben, darauf fällt exercise() zurück.
EX_MEHR.trim().split('\n').forEach(l => {
  const [g, id, name, muscles, purpose, how, tip, met] = l.split('|'), e = { id, name, muscles, purpose, how: how.split('~'), tip, met: +met };
  if (g === 'body') EX_BODY.splice(EX_BODY.findIndex(x => x.id === 'neckroll'), 0, e); else (g === 'mob' ? EX_MOB : EQUIPMENT.find(x => x.id === g).exercises).push(e);
});

// Häufiger Fehler, leichtere und schwerere Variante zu jeder Übung, dazu ausführlichere Schritte, wo die alten zu knapp waren
{
  const all = Object.fromEntries([...EX_BODY, ...EQUIPMENT.flatMap(q => q.exercises), ...EX_MOB].map(e => [e.id, e]));
  EX_DETAIL.trim().split('\n').forEach(l => { const [id, fault, easy, hard, how] = l.split('|'), e = all[id]; if (e) Object.assign(e, { fault, easy, hard }, how ? { how: how.split('~') } : null); });
}
Object.assign(ICONS, Object.fromEntries(Object.entries({
  warning: 'M1,21h22L12,2 1,21zM13,18h-2v-2h2v2zM13,14h-2v-4h2v4z', trending_up: 'M16,6l2.29,2.29 -4.88,4.88 -4,-4L2,16.59 3.41,18l6,-6 4,4 6.3,-6.29L22,12V6z', trending_down: 'M16,18l2.29,-2.29 -4.88,-4.88 -4,4L2,7.41 3.41,6l6,6 4,-4 6.3,6.29L22,12v6z',
  repeat: 'M7,7h10v3l4,-4 -4,-4v3H5v6h2V7zM17,17H7v-3l-4,4 4,4v-3h12v-6h-2v4z', volume_up: 'M3,9v6h4l5,5V4L7,9H3zM16.5,12c0,-1.77 -1.02,-3.29 -2.5,-4.03v8.05c1.48,-0.73 2.5,-2.25 2.5,-4.02z', volume_off: 'M3,9v6h4l5,5V4L7,9H3zM14.6,9.2l1.3,-1.3 2.1,2.1 2.1,-2.1 1.3,1.3 -2.1,2.1 2.1,2.1 -1.3,1.3 -2.1,-2.1 -2.1,2.1 -1.3,-1.3 2.1,-2.1z',
  skip_next: 'M6,18l8.5,-6L6,6v12zM16,6v12h2V6h-2z', skip_previous: 'M6,6h2v12H6zM9.5,12l8.5,6V6z',
}).map(([k, d]) => [k, `<path d="${d}"/>`])));
/** Kurz-Trainings: steps = [[Übung, Sekunden], …]. „rest“ ist die Pause, in der schon die nächste Übung zu sehen ist. */
const MINIS = MINI_DATEN.trim().split('\n').map(l => { const [id, name, minutes, place, goal, cat, cover, level, about, steps] = l.split('|'); return { id, name, minutes: +minutes, place, goal, cat, cover, level, about, steps: steps.split(',').map(x => { const [e, s] = x.split(' '); return [e, +s]; }) }; });

/** Ansagen im Kurz-Training. Reine Regeln, auf Android (MiniRules.kt) und iPhone (MiniRules.swift) gleich. */
const MiniRules = {
  calls: Object.fromEntries(MINI_RUFE.trim().split('\n').map(l => { const [id, c] = l.split('|'); return [id, c.split('~')]; })),
  /** Welche Seite gerade dran ist: 0 = ohne Seiten, 1 = erste, 2 = zweite Seite */
  side(step, left) { return !ExInfo.side(step[0]) ? 0 : left > Math.floor(step[1] / 2) ? 1 : 2; },
  /** Der Rat aus „Häufiger Fehler“, ohne den Fehler selbst */
  advice(e) { const f = e?.fault || '', i = f.indexOf('. '); return i < 0 ? '' : f.slice(i + 2); },
  /** Was bei dieser Restzeit gesagt wird. left = volle Dauer heißt: Der Schritt beginnt gerade. find(id) liefert die Übung. */
  cue(steps, i, left, find) {
    const [ex, secs] = steps[i], next = steps[i + 1], gone = secs - left, e = find(ex);
    if (ex === 'rest') { if (gone || !next) return ''; const n = find(next[0]).name; return i === 0 ? `Mach dich bereit. Erste Übung: ${n}` : secs >= 20 ? `Pause. Danach: ${n}` : `Gleich: ${n}`; }
    if (!gone) return steps[i - 1]?.[0] === 'rest' ? 'Los' : e.name;
    const half = Math.floor(secs / 2), side = ExInfo.side(ex), calls = this.calls[ex]; if (side && left === half) return 'Seite wechseln';
    if (calls && !side) return gone % 5 === 3 && left > 4 ? calls[Math.floor(gone / 5) % calls.length] : '';
    if (secs >= 25 && gone === 8 && left !== half) return this.advice(e); if (secs >= 35 && left === 10) return 'Noch zehn Sekunden'; return '';
  },
};

const ExLib = {
  /** Wo eine Übung hingehört: ohne Geräte, Beweglichkeit oder ein Gerät */
  WHERE: [['body', 'Ohne Geräte'], ['mob', 'Beweglichkeit'], ...EQUIPMENT.map(e => [e.id, e.name])],
  all: [...EX_BODY.filter(e => e.id !== 'rest').map(ex => ({ g: 'body', ex })), ...EQUIPMENT.flatMap(q => q.exercises.map(ex => ({ g: q.id, ex }))), ...EX_MOB.map(ex => ({ g: 'mob', ex }))],
  where(g) { return this.WHERE.find(x => x[0] === g)?.[1] || ''; },
  /** Umlaute zählen gleich, egal ob „Rücken“, „Ruecken“ oder „rucken“ getippt wird */
  fold: s => s.toLowerCase().replace(/ä|ae/g, 'a').replace(/ö|oe/g, 'o').replace(/ü|ue/g, 'u').replace(/ß/g, 'ss'),
  /** Alle Wörter müssen in Name, Muskeln, Gerät oder Muskelgruppe vorkommen. Treffer im Namen stehen vorn. */
  find(q = '', group = '', where = '', fits = null) {
    const words = this.fold(q).split(/\s+/).filter(Boolean), hit = [], rest = [];
    this.all.forEach(x => {
      if (group && !ExInfo.groups(x.ex.id).includes(group) || where && x.g !== where || fits && !fits(x.ex.id, x.g)) return;
      const name = this.fold(x.ex.name), text = this.fold([x.ex.name, x.ex.muscles, this.where(x.g), ...ExInfo.groups(x.ex.id).map(g => EX_GRUPPEN.find(y => y[0] === g)[1])].join(' '));
      if (words.every(w => text.includes(w))) (words.every(w => name.includes(w)) ? hit : rest).push(x);
    });
    return [...hit, ...rest];
  },
};

/** Eigene Änderungen an einer Einheit. Jede Funktion liefert eine neue Einheit und lässt die alte, wie sie ist. */
const TrainEdit = {
  WEIGHT: ['sets', 'heavy', 'pyramid', 'superset', 'dropset', 'slow'], MAX: 12,
  main: b => b.phase === 'main',
  /** Wird nach Wiederholungen gezählt (sonst nach Sekunden) */
  counts(b) { return this.main(b) && [...this.WEIGHT, 'emom', 'amrap'].includes(b.method); },
  /** Darf die Übung in diesen Block? Gehaltene Übungen passen bei Wiederholungen nur in normale Sätze. */
  fits(b, id) { const k = ExInfo.kind(id); return id !== 'rest' && k !== 'cardio' && !(k === 'time' && this.counts(b) && b.method !== 'sets'); },
  /** Sätze, Runden oder Minuten: [Name, kleinster, größter Wert], null = fest */
  rounds(b) { const m = b.method; return !this.main(b) ? null : m === 'emom' || m === 'amrap' ? ['Minuten', 4, 30] : m === 'tabata' ? ['Runden', 4, 24] : m === 'pyramid' ? ['Sätze', 1, 4] : m === 'iso' || this.WEIGHT.includes(m) ? ['Sätze', 1, 8] : ['Runden', 1, 8]; },
  hasRest(b) { return this.main(b) && [...this.WEIGHT, 'iso', 'circuit', 'hiit'].includes(b.method); },
  /** Was sich an der Übung einstellen lässt: 'reps', 'secs' oder '' (Pyramide und Tabata geben die Zahlen vor) */
  amount(b, i) { return this.main(b) && (b.method === 'pyramid' || b.method === 'tabata') ? '' : i.reps > 0 || !(i.secs > 0) && this.counts(b) ? 'reps' : 'secs'; },
  item(b, id, old) {
    const kind = ExInfo.kind(id), reps = this.counts(b) && kind !== 'time', side = ExInfo.side(id);
    return { ex: id, reps: reps ? old?.reps || (b.method === 'heavy' ? 5 : 10) : 0, secs: reps ? 0 : old?.secs || b.items.find(i => i.secs > 0)?.secs || 30, side, kg: reps && kind === 'kg' && this.WEIGHT.includes(b.method) };
  },
  _block(s, bi, f) { return { ...s, blocks: s.blocks.map((b, i) => i === bi ? f(b) : b) }; },
  _item(s, bi, ii, f) { return this._block(s, bi, b => ({ ...b, items: b.items.map((x, i) => i === ii ? f(x, b) : x) })); },
  setRounds(s, bi, v) { return this._block(s, bi, b => { const r = this.rounds(b); return r ? { ...b, rounds: clamp(v, r[1], r[2]) } : b; }); },
  setRest(s, bi, v) { return this._block(s, bi, b => this.hasRest(b) ? { ...b, rest: clamp(v, 0, 300) } : b); },
  setAmount(s, bi, ii, v) { return this._item(s, bi, ii, (i, b) => { const a = this.amount(b, i); return a === 'reps' ? { ...i, reps: clamp(v, 1, 50) } : a === 'secs' ? { ...i, secs: clamp(v, 5, 600) } : i; }); },
  replace(s, bi, ii, id) { return this._item(s, bi, ii, (i, b) => this.fits(b, id) ? this.item(b, id, i) : i); },
  add(s, bi, id) { return this._block(s, bi, b => b.items.length < this.MAX && this.fits(b, id) ? { ...b, items: [...b.items, this.item(b, id)] } : b); },
  /** Eine Einheit braucht mindestens eine Übung oder einen Ausdauerteil */
  canRemove: s => s.iv.length > 0 || sum(s.blocks, b => b.items.length) > 1,
  /** Ein leerer Block verschwindet */
  remove(s, bi, ii) { if (!this.canRemove(s)) return s; const n = this._block(s, bi, b => ({ ...b, items: b.items.filter((_, i) => i !== ii) })); return { ...n, blocks: n.blocks.filter(b => b.items.length) }; },
  up(s, bi, ii) { return ii < 1 ? s : this._block(s, bi, b => { const l = [...b.items]; if (l[ii]) [l[ii - 1], l[ii]] = [l[ii], l[ii - 1]]; return { ...b, items: l }; }); },
};
