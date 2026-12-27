/* „Heute steht an“: sammelt, was heute noch offen ist, und zeigt es auf „Mein Tag“. Die Regeln stehen in today.js. */
'use strict';
const TodayList = {
  clock: sig(Day.minute(Date.now())),
  items() {
    const now = this.clock(), w = MealPlans.week(), i = w && MealPlans.todayIndex(w), foods = Food.foods(), n = Plans.visibleNext(), bp = BpReminder.s(), today = Day.today();
    return TodayRules.items({
      now, meds: Well.meds().filter(m => m.on).flatMap(m => m.minutes.map(t => ({ name: m.name, dose: m.dose, minute: t, taken: Well.isTaken(m, t) }))),
      bp: bp.on ? { minutes: bp.minutes, done: Bp.list().filter(e => Day.isToday(e.date)).map(e => Day.minute(e.date)) } : null,
      train: n?.date && Day.start(n.date) <= today && !Areas.hidden('KIPLAN') ? { title: n.title, late: Day.between(n.date, today) } : null,
      meals: i == null || Areas.hidden('ESSENSPLAN') ? [] : w.meals.filter(m => m.day === i).map(m => ({ meal: mealKind(m.meal).toLowerCase(), title: m.title, eaten: MealPlans.isEaten(m, foods) })),
      pantry: Areas.hidden('VORRAT') ? [] : Pantry.state().items.map(x => ({ name: x.name, left: Pantry.left(x) })),
    });
  },
  /** Alle Medikamente dieser Uhrzeit als genommen eintragen */
  take(i) { const l = Well.meds.peek().filter(m => m.on && m.minutes.includes(i.minute) && !untrack(() => Well.isTaken(m, i.minute))); l.forEach(m => Well.mark(m, i.minute)); undoable(i.title + ': genommen', () => l.forEach(m => { if (untrack(() => Well.isTaken(m, i.minute))) Well.mark(m, i.minute); })); },
  /** Die geplante Mahlzeit ins Tagebuch. Das gleiche Gericht kann am selben Tag zweimal im Plan stehen, deshalb zählt die Mahlzeit. */
  eat(i) {
    const M = MealPlans, w = M.week.peek(), d = w && M.todayIndex(w), has = m => M.isEaten(m, Food.foods.peek()), k = TodayRules.meal(i), m = d == null ? null : w.meals.find(m => m.day === d && m.title === i.title && mealKind(m.meal).toLowerCase() === k && !has(m)); if (!m) return;
    M.toggleEaten(m); undoable(m.title + ' steht im Tagebuch', () => { const x = M.week.peek()?.meals.find(x => x.day === m.day && x.meal === m.meal); if (x && has(x)) M.toggleEaten(x); });
  },
  open(i) { if (i.kind === 'TRAIN') { const n = Plans.next(); if (n) return openSession(n); } Router.open({ MED: 'MEDIS', BP: 'BLUTDRUCK', TRAIN: 'KIPLAN', MEAL: 'ESSENSPLAN', PANTRY: 'VORRAT' }[i.kind]); },
};
setInterval(() => TodayList.clock(Day.minute(Date.now())), 15000); document.addEventListener('visibilitychange', () => TodayList.clock(Day.minute(Date.now())));
const TODAY_LOOK = { MED: ['medication', Hue.training], BP: ['monitor_heart', Hue.pressure], TRAIN: ['fitness_center', Hue.steps], MEAL: ['restaurant', Hue.food], PANTRY: ['kitchen', Hue.food] };
/** Nur was wirklich offen ist. Ist nichts offen, fehlt die Karte. */
const TodayCard = () => () => {
  const l = TodayList.items(); if (!l.length) return null; const Check = (label, f) => RoundBtn('check', label, f, 22);
  return [Sect('Heute steht an'), Panel(l.map(i => { const [ic, c] = TODAY_LOOK[i.kind]; return h('div.row.todayrow', h('button.setlink.area.grow', { type: 'button', onclick: () => TodayList.open(i) }, IconChip(ic, c, 36), h('span.grow', h('b', i.title), h('small', { class: i.due ? 'amber' : '' }, i.sub)), i.kind === 'MED' || i.kind === 'MEAL' ? null : icon('chevron_right', 22)), i.kind === 'MED' ? Check(i.title + ' als genommen eintragen', () => TodayList.take(i)) : i.kind === 'MEAL' ? Check(i.title + ' als gegessen eintragen', () => TodayList.eat(i)) : null); }))];
};
/** Rote Zahl am Symbol „Mein Tag“: Medikamente und Blutdruck, die jetzt dran sind */
const DueBadge = () => { const n = TodayList.items().filter(i => i.due).length; return n ? h('i.due', { 'aria-label': n === 1 ? '1 Sache ist jetzt dran' : n + ' Sachen sind jetzt dran' }, n) : null; };
