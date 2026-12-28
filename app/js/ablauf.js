/* Kürzere Abläufe: letztes Krafttraining wiederholen, Eingekauftes in den Vorrat, GPS-Training mit einem Tipp starten.
   FlowRules sind auf Android (fitness/FlowRules.kt), iPhone (Fitness/FlowRules.swift) und hier gleich, gemeinsame Testfälle: ablaeufe/testfaelle.json */
'use strict';
const FlowRules = {
  COUNT: 3,
  // ---- Krafttraining
  /** Das letzte Training vor heute, Übungen in der Reihenfolge von damals. sets: [{ exercise, day, kg, reps }], ältester zuerst, day = beliebige Zahl je Kalendertag */
  plan(sets, today) {
    const old = sets.filter(s => s.day < today); if (!old.length) return []; const day = Math.max(...old.map(s => s.day)), m = new Map();
    old.filter(s => s.day === day).forEach(s => m.set(s.exercise, [...m.get(s.exercise) || [], { kg: s.kg, reps: s.reps }])); return [...m].map(([exercise, sets]) => ({ exercise, sets }));
  },
  /** Was als Nächstes dran ist: { at, set } oder null, wenn alles geschafft ist. done: { Übung: gemachte Sätze } */
  step(plan, done, skip = []) { const at = plan.findIndex(p => !skip.includes(p.exercise) && (done[p.exercise] || 0) < p.sets.length); return at < 0 ? null : { at, set: done[plan[at].exercise] || 0 }; },
  /** Womit die Eingabe anfängt: wie letztes Mal. Wer heute mehr oder weniger auflegt, behält den Unterschied für die nächsten Sätze. */
  prefill(sets, done) { const n = done.length, s = sets[Math.min(n, sets.length - 1)], b = n ? sets[Math.min(n, sets.length) - 1] : null; return { kg: b ? Math.max(0, s.kg + done[n - 1].kg - b.kg) : s.kg, reps: s.reps }; },
  exercises: n => n === 1 ? '1 Übung' : n + ' Übungen', setCount: n => n === 1 ? '1 Satz' : n + ' Sätze',
  about(plan) { return `${this.exercises(plan.length)}, ${this.setCount(plan.reduce((a, p) => a + p.sets.length, 0))}`; },
  /** „Geschafft: 5 Übungen, 15 Sätze“ */
  finished(ex, sets) { return sets ? `Geschafft: ${this.exercises(ex)}, ${this.setCount(sets)}` : 'Beendet, ohne einen Satz.'; },
  // ---- Einkauf in den Vorrat
  /** Kommt das von selbst in den Vorrat? Klopapier nicht, Gewürze und Öl auch nicht. left: Tage, die derselbe Vorrat noch hält, null = keiner da */
  stocks: (aisle, cat, left) => aisle !== 'haus' && cat !== 'gewuerz' && !(left != null && left > 3),
  /** „In den Vorrat gelegt: Milch und Brot“ */
  stocked(names) { const n = names.length, l = n > 3 ? names.slice(0, 2).join(', ') + ` und ${n - 2} mehr` : n < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' und ' + names[n - 1]; return 'In den Vorrat gelegt: ' + l; },
};

/** Läuft Übung für Übung durch das letzte Krafttraining und zeichnet dabei Puls und Zeit auf */
const LiftFlow = {
  s: sig(null), result: sig(null),
  dayed: l => l.map(s => ({ ...s, day: Day.start(s.date) })),
  /** Was sich wiederholen lässt. Übungen, die es nicht mehr gibt, fallen weg. */
  last() { const l = Lifts.sets().filter(s => exercise(s.exercise).id === s.exercise), plan = FlowRules.plan(this.dayed(l), Day.today()); return plan.length ? { plan, date: Math.max(...l.filter(s => s.date < Day.today()).map(s => s.date)) } : null; },
  sets(s = this.s()) { return Lifts.sets().filter(x => x.date >= s.since); },
  done(s = this.s()) { const d = {}; this.sets(s).forEach(x => d[x.exercise] = (d[x.exercise] || 0) + 1); return d; },
  step() { const s = this.s(); return s && FlowRules.step(s.plan, this.done(s), s.skip); },
  start() {
    if (this.s.peek()) return; if (TrainRun.s.peek()?.started) return toast('Es läuft schon ein Training. Beende es zuerst.'); const p = untrack(() => this.last()); if (!p) return;
    // Heute schon angefangen? Dann geht es dort weiter.
    let since = Day.today(); if (!untrack(() => FlowRules.step(p.plan, this.done({ since })))) since = Date.now();
    let own = null; if (!Workouts.active()) { Workouts.start('GYM'); own = Workouts.run.peek().start; } this.result(null); this.s({ plan: p.plan, since, begun: Date.now(), skip: [], own });
  },
  save(e, kg, reps) { Lifts.add(e, kg, reps); const x = Lifts.sets.peek().at(-1); if (untrack(() => this.step())) { Rest.start(); undoable('Satz gespeichert.', () => Lifts.remove(x)); } else this.finish(); },
  skip(e) { const s = this.s.peek(); this.s({ ...s, skip: [...s.skip, e] }); Rest.stop(); if (!untrack(() => this.step())) this.finish(); },
  /** Beendet auch das Training, aber nur das selbst gestartete */
  finish() {
    const s = this.s.peek(); if (!s) return; const l = untrack(() => this.sets(s)).filter(x => x.date >= s.begun), r = Workouts.run.peek(), mine = r && r.start === s.own; Rest.stop(); this.s(null); let start = null;
    if (mine) { const n = Workouts.list.peek().length; Workouts.stop(!!l.length); if (Workouts.list.peek().length > n) start = r.start; } this.result({ text: FlowRules.finished(new Set(l.map(x => x.exercise)).size, l.length), start, short: mine && l.length > 0 && !start });
  },
};

/** Abgehakt auf der Einkaufsliste kommt von selbst in den Vorrat, kurz nach dem letzten Haken */
const AutoStock = {
  on: pref('pantryAuto', true), wait: new Map(), put: new Map(), t: 0,
  /** key wie in Pantry.fresh, bei fremden Einträgen der gemeinsamen Liste „fam:…“. row: { name, amount, cat } */
  tick(key, row, done) {
    if (!done) { this.wait.delete(key); const id = this.put.get(key); if (id) { this.put.delete(key); Pantry.state({ ...Pantry.state.peek(), items: Pantry.state.peek().items.filter(i => i.id !== id) }); } return; }
    if (!this.on.peek()) return; this.wait.set(key, row); clearTimeout(this.t); this.t = setTimeout(() => this.run(), 1500);
  },
  item(row) { const i = row.amount ? null : RecipeText.ingredient(row.name); return Pantry.suggest(i?.name || row.name, i ? MealPlans.amount(i.amount, i.unit) : row.amount, row.cat); },
  run() {
    const l = [...this.wait].map(([k, r]) => [k, this.item(r)]); this.wait.clear(); if (!l.length) return;
    const have = i => { const k = FoodWords.key(i.name), n = Pantry.state.peek().items.filter(x => k && FoodWords.key(x.name) === k).map(x => Pantry.left(x)); return n.length ? Math.max(...n) : null; };
    const take = l.filter(([, i]) => FlowRules.stocks(Everyday.aisle(i.name, i.cat), i.cat, have(i))), keys = l.map(x => x[0]); Pantry.stock(take.map(x => x[1]), keys); if (!take.length) return; take.forEach(([k, i]) => this.put.set(k, i.id));
    undoable(FlowRules.stocked(take.map(x => x[1].name)), () => { const ids = new Set(take.map(x => x[1].id)), gone = new Set(keys), s = Pantry.state.peek(); take.forEach(([k]) => this.put.delete(k)); Pantry.state({ items: s.items.filter(i => !ids.has(i.id)), stocked: s.stocked.filter(k => !gone.has(k)) }); });
  },
};

/** Drei Sekunden bis zum Start, damit das Handy noch in die Tasche passt */
const Countdown = {
  left: sig(0), t: 0,
  go() { if (this.t || Run.s.peek().running) return; if (TrainRun.s.peek()?.started || !navigator.geolocation && !DEMO) return Run.begin(); this.left(FlowRules.COUNT); this.t = setInterval(() => { const n = this.left.peek() - 1; if (n > 0) return this.left(n); this.now(); }, 1000); },
  now() { this.stop(); Run.begin(); }, stop() { clearInterval(this.t); this.t = 0; this.left(0); },
};
