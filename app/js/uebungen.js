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
