/* Drei Ergänzungen: „Was tut mir gut?“, Allergie-Warnung beim Scannen und das Kalorienziel, das mitdenkt. Regeln in guttun.js, allergie.js und kalorienziel.js.
   Android: ui/NewCards.kt, iPhone: Fitness/NewCards.swift. Alles rechnet im Browser, nichts davon geht an die KI oder den Server. */
'use strict';
/** Fortlaufende Tagesnummer, auch über die Zeitumstellung hinweg */
const dayNumber = t => { const d = new Date(t); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY; };

// ------------------------------------------------------------ Was tut mir gut?
const GoodLog = {
  s: fileSig('habits.json', []),
  /** Der Abend, der gerade läuft */
  tonight: () => { const n = new Date(); return Good.day(dayNumber(n), n.getHours()); },
  /** null löscht den Eintrag, eine leere Liste heißt „Nichts davon“ */
  put(d, tags) { this.s([...this.s.peek().filter(e => e.d !== d), ...(tags ? [{ d, tags }] : [])].sort((a, b) => a.d - b.d).slice(-400)); },
  toggle(d, tag) { const old = this.s.peek().find(e => e.d === d)?.tags || [], n = old.includes(tag) ? old.filter(t => t !== tag) : [...old, tag]; this.put(d, n.length ? n : null); },
  /** Schlaf, Ruhepuls, Stimmung und Energie je Tag (Energie 0 = nicht angegeben). Eine Nacht zählt zu dem Tag, an dem man aufwacht. */
  next() {
    const o = {}, at = (t, v) => { const d = dayNumber(t); o[d] = { ...o[d], ...v }; };
    // Unter 2 Stunden fehlt meist der größte Teil der Nacht
    by(Watch.history().sleep.filter(s => s.stage !== 'AWAKE'), nightOf).forEach((l, n) => { const m = sum(l, s => s.end - s.start) / 6e4; if (m >= 120) at(+n, { sleep: m }); });
    Watch.liveLog().restingHR.forEach(r => { if (r.v > 0) at(r.t, { pulse: r.v }); }); Well.moods().forEach(m => at(m.date, { mood: m.mood, energy: m.energy || null })); return o;
  },
};
/** Auf der Seite Stimmung: antippen, was am Tag war, darunter die Ergebnisse */
function GoodBox() {
  const back = sig(0), found = () => Good.findings(GoodLog.s(), GoodLog.next());
  return [Panel(L2('Was tut mir gut?'), () => Segmented(['Heute', 'Gestern'], back(), back), () => h('p.text', back() ? 'Was war gestern?' : 'Was war heute?'),
    () => { const d = GoodLog.tonight() - back(), tags = GoodLog.s().find(e => e.d === d)?.tags; return ChipRow(Good.TAGS.map(([k, name]) => Chip(name, tags?.includes(k), () => GoodLog.toggle(d, k))), Chip('Nichts davon', tags?.length === 0, () => GoodLog.put(d, tags?.length === 0 ? null : []))); },
    () => found().length ? null : P(Good.status(GoodLog.s()))),
  () => { const l = found(); return !l.length ? null : Panel([[true, 'Das tut dir gut'], [false, 'Das tut dir eher nicht gut']].map(([good, title]) => { const x = l.filter(f => f.good === good); return x.length ? [L2(title), x.map(f => h('div.goodrow', { class: good ? 'green' : 'amber down' }, icon('thumb_up', 20), h('div', h('p.text', f.text), h('small.dim', f.days))))] : null; }),
    h('small.fine', 'Hinweise aus deinen Einträgen, kein Beweis und keine Diagnose. Alles bleibt in diesem Browser.')); }];
}

// ------------------------------------------------------------ Allergie-Warnung
/** Unter dem Namen eines gescannten oder gesuchten Produkts. Ohne facts ist es kein Produkt aus Open Food Facts, dann steht hier nichts. */
const AllergyNote = facts => !facts ? null : dyn(() => {
  const x = Allergy.check(facts, MealPlans.prefs().allergies); if (!x) return h('button.textlink', { type: 'button', onclick: () => Nav.open('MEALPREFS') }, 'Allergien eintragen und gewarnt werden');
  return h('div.goodrow', { class: { has: 'red', traces: 'amber', unknown: 'amber', none: '' }[x.level], role: x.level === 'has' ? 'alert' : null }, icon({ has: 'block', none: 'check' }[x.level] || 'help', 22), h('div', h('b.t17', x.title), P(x.text)));
});

// ------------------------------------------------------------ Kalorienziel, das mitdenkt
const KcalGoal = {
  /** last: Tag der letzten Antwort oder der letzten eigenen Änderung am Kalorienziel */
  s: fileSig('kcal-check.json', { on: true, last: null }), seen: Food.goals.peek().kcal,
  result() {
    const g = Food.goals(), b = Body.info(), p = profile(), today = dayNumber(Date.now()), from = Day.add(Day.today(), -28), days = [];
    by(Food.foods().filter(f => f.date >= from), f => Day.start(f.date)).forEach((l, d) => days.push({ d: dayNumber(+d), kcal: sum(l, f => foodVal(f, 'kcal')), extra: Tuning.food(+d)?.kcal || 0 }));
    return KcalCheck.check({ days, weights: Food.weights().map(w => ({ d: dayNumber(w.date), kg: w.kg })), today, goal: g.kcal, age: p.age, cm: b.cm, male: b.male ?? p.male, activity: b.activity, aim: b.aim, target: g.targetKg });
  },
  pause() { return KcalCheck.pause(this.s().last, dayNumber(Day.today())); },
  /** Eine Woche Ruhe: nach einer Antwort und wenn man das Ziel selbst ändert */
  answered() { this.s({ ...this.s.peek(), last: dayNumber(Date.now()) }); },
  set(kcal, s) { this.seen = kcal; Food.goals({ ...Food.goals.peek(), kcal }); if (s) this.s(s); else this.answered(); },
  answer(kcal) { const old = Food.goals.peek().kcal, s = this.s.peek(); this.set(kcal); undoable(kcal === old ? `Dein Ziel bleibt bei ${nf(old)} kcal` : `Neues Ziel: ${nf(kcal)} kcal`, () => this.set(old, s)); },
};
effect(() => { const k = Food.goals().kcal; if (k !== KcalGoal.seen) { KcalGoal.seen = k; KcalGoal.answered(); } });
const KcalOffer = r => { const old = Food.goals().kcal; return [Row(IconChip('track_changes', Hue.food, 38), h('div.grow', h('b.t17', r.title), P(`Bisher ${nf(old)} kcal am Tag`))), P(r.text, 'text'), Btns(Btn('Übernehmen', () => KcalGoal.answer(r.kcal), { filled: true }), Btn('So lassen', () => KcalGoal.answer(old))), h('small.fine', 'Schätzung aus deinen Einträgen, kein ärztlicher Rat.')]; };
/** Bei Ernährung: höchstens einmal in der Woche und nur, wenn sich das Ziel ändern sollte */
const KcalCard = () => dyn(() => { if (!KcalGoal.s().on || KcalGoal.pause()) return null; const r = KcalGoal.result(); return r.kind === 'new' ? Panel(KcalOffer(r)) : null; });
/** Bei den Zielen: Schalter und wie es gerade steht */
const KcalStatus = () => dyn(() => {
  const r = KcalGoal.result(), pause = KcalGoal.pause(), on = KcalGoal.s().on; if (r.kind === 'young') return null;
  return Panel(Switch('Kalorienziel jede Woche prüfen', on, v => KcalGoal.s({ ...KcalGoal.s.peek(), on: v })),
    !on ? P('DigiFit schlägt dann kein neues Ziel vor.') : r.kind === 'new' ? pause ? P(pause) : KcalOffer(r) : P(r.kind === 'wait' ? `DigiFit rechnet aus Essen und Gewicht nach, ob dein Ziel noch passt. ${r.text}` : r.text));
});
