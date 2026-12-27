/* Schlaf, Training und Essen verbinden: Zustand, Hinweise und die Karte „Nach deinem Training“. Regeln in zusammenspiel.js. Alles rechnet im Browser, nichts davon geht an die KI oder den Server. */
'use strict';
const Tuning = {
  /** turn und eaten (Eintrag im Tagebuch) gelten nur an day */
  s: fileSig('tune.json', { training: true, food: true, day: '', turn: 0, eaten: null }), set(o) { this.s({ ...this.now(this.s.peek()), ...o }); },
  /** Der Stand für heute, morgen fängt alles neu an */
  now: s => { const day = Day.key(Day.today()); return s.day === day ? s : { ...s, day, turn: 0, eaten: null }; },
  /** Soll das Training heute leichter sein? null auch, wenn das ausgeschaltet ist */
  training() {
    if (!this.s().training) return null; const d = Recovery.scores(), t = Day.today(), n = by(Watch.history().sleep.filter(s => s.stage !== 'AWAKE' && nightOf(s) < t && nightOf(s) >= Day.add(t, -14)), nightOf);
    return Tune.training({ hours: d.sleepHours, usual: Tune.usual([...n.values()].map(l => sum(l, s => s.end - s.start) / H)), score: d.sleepScore, readiness: d.readiness, sick: d.sick });
  },
  /** Was am Tag d wegen harten Trainings dazukommt */
  food(d) { return this.s().food ? Tune.food(Workouts.list().filter(w => Day.same(w.start, d)).map(w => ({ start: w.start, end: w.end, minutes: durMin(w), kcal: w.kcal, avgHr: w.avgHr, met: sport(w.sport).met })), Food.kg() ?? profile().weightKg, Food.goals().proteinPerKg, Body.info().activity, profile().age) : null; },
  /** Tagesziele samt dem, was das Training dazugibt */
  goals(d) { const g = Food.goals(), x = this.food(d); return { base: g.kcal, extra: x, kcal: g.kcal + (x?.kcal || 0), protein: Food.proteinGoal() + (x?.protein || 0), carbs: g.kcal * .45 / 4 + (x?.carbs || 0), fat: g.kcal * .3 / 9 }; },
  snack(x) { const t = new Date(); return Tune.snack(Tune.SNACKS, MealPlans.prefs(), Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) / DAY, this.now(this.s()).turn, x.kcal); },
  /** Als gegessen ins Ernährungstagebuch eintragen oder wieder herausnehmen */
  toggleEaten(n) {
    const old = Food.foods.peek().find(f => f.id === this.now(this.s.peek()).eaten); if (old) { Food.remove(old); return this.set({ eaten: null }); }
    const id = uuid(), f = 100 / n.grams; Food.add({ id, date: Date.now(), meal: mealNow(), name: n.title, grams: n.grams, kcal100: n.kcal * f, protein100: n.protein * f, carbs100: n.carbs * f, fat100: n.fat * f }); this.set({ eaten: id });
  },
  /** Zutaten auf die Einkaufsliste. Was dort schon offen steht, kommt nicht doppelt dazu. */
  shop(n) {
    const M = MealPlans, s = M.shop.peek(), have = new Set([...s.own.filter(o => !o.done).map(o => o.name.split(',')[0]), ...M.items(M.current(M.week.peek()), M.recipes.peek()).filter(i => !s.checked.includes(M.key(i))).map(i => i.name)].map(x => M.stem(x))), l = n.items.filter(i => !have.has(M.stem(i.name)));
    if (!l.length) return toast('Steht schon alles auf der Einkaufsliste'); l.forEach(i => M.addOwn(`${i.name}, ${M.amount(i.amount, i.unit)}`)); undoable('Steht auf der Einkaufsliste', () => M.own(() => s.own));
  },
};
/** Hinweis über einer Einheit, warum sie heute leichter ist */
const TuneLine = (title, text) => Row(IconChip('bedtime', Hue.sleep, 38), h('div.grow', h('b.t17', title), P(text))), TuneNote = (title, text) => Panel(TuneLine(title, text));
/** Im Training-Reiter: kurzer Weg zum Vorschlag */
function AfterTrainingLink() { const x = Tuning.food(Day.today()); return x && Tap(() => Router.open('ERNAEHRUNG'), Row(IconChip('restaurant', Hue.food, 38), h('div.grow', h('b.t17', 'Nach deinem Training'), P(`Heute etwa ${x.kcal} kcal mehr, mit Vorschlag fürs Essen`)), icon('chevron_right', 20))); }
/** Bei Ernährung und im Essensplan, wenn heute hart trainiert wurde */
function AfterTrainingCard() {
  const more = sig(false); return dyn(() => {
    const x = Tuning.food(Day.today()); if (!x) return null; const n = Tuning.snack(x), id = Tuning.now(Tuning.s()).eaten, eaten = id && Food.foods().find(f => f.id === id);
    return Panel(Row(IconChip('restaurant', Hue.food, 38), h('b.t17.grow', 'Nach deinem Training'), h('span.green', `+${x.kcal} kcal`)), P(Tune.foodText(x), 'text'), () => Fasting.s().start ? P('Du fastest gerade. Iss danach in Ruhe.', 'amber') : null,
      eaten ? [P(`Gegessen: ${eaten.name}, ${nf(foodVal(eaten, 'kcal'))} kcal`, 'green'), n ? Btn('✓ Im Tagebuch', () => Tuning.toggleEaten(n), { active: true }) : null]
        : n ? [FoldHead(null, null, n.title, `Vorschlag · ${n.kcal} kcal · ${n.protein} g Eiweiß`, more(), () => more(!more.peek()), true), more() ? [L2('Zutaten für 1 Person'), IngredientList(n.items), L2('So geht’s'), P(n.steps, 'text'), Btn('Auf die Einkaufsliste', () => Tuning.shop(n), { icon: 'shopping_cart' })] : null, Btns(Btn('Gegessen', () => Tuning.toggleEaten(n), { filled: true }), Btn('Anderer Vorschlag', () => Tuning.set({ turn: Tuning.now(Tuning.s.peek()).turn + 1 })))]
          : P('Zu deinen Vorlieben passt keiner unserer Vorschläge. Iss einfach etwas mehr von dem, was du magst.'),
      h('small.fine', 'Richtwerte, im Browser berechnet. Bei Allergien bitte immer selbst auf die Packung schauen.'));
  });
}
