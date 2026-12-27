/* „Heute steht an“ auf „Mein Tag“ (Android: fitness/Today.kt, iPhone: Fitness/Today.swift). Alle drei bestehen dieselben Fälle, siehe tests/heute/faelle.json. */
'use strict';
const TodayRules = {
  /** Wie viele Minuten vorher etwas schon dasteht */
  EARLY: 60,
  /** So viele Tage steht eine verpasste Einheit noch da. Danach ist der Plan wohl zu Ende. */
  LATE: 7,
  /** Bis wann eine geplante Mahlzeit noch vorgeschlagen wird, in der Reihenfolge des Tages */
  UNTIL: [['breakfast', 'Frühstück', 660], ['lunch', 'Mittagessen', 900], ['snack', 'Snack', 1080], ['dinner', 'Abendessen', 1440]],
  /** Zu welcher Mahlzeit eine Zeile gehört */
  meal(i) { return this.UNTIL.find(u => i.sub.startsWith(u[1]))?.[0]; },
  clock: m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'),
  when(t, now) { return t <= now ? `Seit ${this.clock(t)} Uhr offen` : `Um ${this.clock(t)} Uhr`; },
  /** „A, B und C“, ab vier Namen „A, B und 2 weitere“ */
  names(l) { return l.length > 3 ? `${l[0]}, ${l[1]} und ${l.length - 2} weitere` : l.length > 1 ? l.slice(0, -1).join(', ') + ' und ' + l.at(-1) : l[0] || ''; },
  /** Was heute noch offen ist, das Dringende zuerst.
      now: Minuten seit Mitternacht
      meds: [{ name, dose, minute, taken }], bp: { minutes, done } mit den Uhrzeiten der heutigen Messungen oder null
      train: { title, late } mit Tagen Verspätung oder null, meals: [{ meal, title, eaten }], pantry: [{ name, left }] mit den Tagen, die es noch hält
      Ergebnis: [{ kind, title, sub, due, minute }], due = jetzt fällig */
  items({ now, meds = [], bp = null, train = null, meals = [], pantry = [] }) {
    const o = [], open = meds.filter(m => !m.taken && m.minute <= now + this.EARLY);
    for (const t of [...new Set(open.map(m => m.minute))].sort((a, b) => a - b)) { const l = open.filter(m => m.minute === t), dose = l.length === 1 && l[0].dose ? `, ${l[0].dose}` : ''; o.push({ kind: 'MED', title: this.names(l.map(m => m.name)) + dose, sub: this.when(t, now), due: t <= now, minute: t }); }
    /* Eine Messung bis zwei Stunden vorher zählt schon. Von mehreren verpassten Zeiten steht nur die letzte da. */
    const b = bp && [...bp.minutes].sort((a, b) => a - b).filter(t => t <= now + this.EARLY).at(-1);
    if (b != null && !bp.done.some(d => d >= b - 120)) o.push({ kind: 'BP', title: 'Blutdruck messen', sub: this.when(b, now), due: b <= now, minute: b });
    if (train && train.late <= this.LATE) o.push({ kind: 'TRAIN', title: train.title, sub: train.late <= 0 ? 'Heute im Trainingsplan' : train.late === 1 ? 'Seit gestern offen' : `Seit ${train.late} Tagen offen`, due: false, minute: -1 });
    for (const [k, label, until] of this.UNTIL) { const m = now < until && meals.find(x => x.meal === k && !x.eaten); if (m) { o.push({ kind: 'MEAL', title: m.title, sub: `${label} aus dem Essensplan`, due: false, minute: -1 }); break; } }
    const p = pantry.filter(x => x.left >= 0 && x.left <= 1).sort((a, b) => a.left - b.left);
    if (p.length) o.push({ kind: 'PANTRY', title: this.names(p.map(x => x.name)) + ' aufbrauchen', sub: 'Haltbar bis ' + (p[0].left === 1 ? 'morgen' : p.at(-1).left === 1 ? 'heute und morgen' : 'heute'), due: false, minute: -1 });
    return o;
  },
};
if (typeof module !== 'undefined') module.exports = TodayRules;
