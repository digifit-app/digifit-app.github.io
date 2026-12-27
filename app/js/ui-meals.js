/* Essensplan, Vorlieben, Einkaufsliste und Rezepte (Android: ui/MealPlanScreens.kt und ui/RecipeScreens.kt) */
'use strict';
const GREENS = ['#5FD068', '#16805A'], dMonth = t => dt(t, { day: 'numeric', month: 'long' }), dLong = t => dt(t, { weekday: 'long', day: 'numeric', month: 'long' });
/** Offene Einträge der Einkaufsliste, zeichnet sich mit */
const openItems = () => FamilyList.mine() ? FamilyList.open() : MealPlans.open(MealPlans.week(), MealPlans.shop(), MealPlans.recipes());
const listButton = filled => () => { const n = openItems(); return Btn(n ? `Einkaufsliste (${n} offen)` : 'Einkaufsliste', () => Router.open('EINKAUF'), { filled }); };
/** Karte auf der Seite „Ernährung“ */
const MealPlanCard = () => dyn(() => {
  const w = MealPlans.week(), n = openItems(), i = w && MealPlans.todayIndex(w), T = HeroText;
  return HeroCard(GREENS, 'restaurant_menu', h('h2', 'Essensplan'),
    MealPlans.busy() === 'week' ? T('Die KI plant gerade deine Woche …') : !w ? T('Sag, was du magst und was nicht. Die KI plant deine Woche und schreibt die Einkaufsliste.') : i != null ? w.meals.filter(m => m.day === i).map(m => h('div.herorow', T(MEALS[mealKind(m.meal)]), T(m.title))) : w.start > Day.today() ? T(`Dein Plan startet am ${dLong(w.start)}.`) : T('Dein letzter Plan ist vorbei. Zeit für eine neue Woche.'),
    HeroButton(w ? 'Plan ansehen' : 'Woche planen', () => Router.open('ESSENSPLAN')), n ? HeroButton(`Einkaufsliste (${n} offen)`, () => Router.open('EINKAUF'), true) : null, HeroButton('Rezepte', () => Router.open('REZEPTE'), true));
});
const IngredientList = l => h('div.ingr', l.map(i => h('div', h('span', i.name), h('span', MealPlans.amount(i.amount, i.unit)))));
// ------------------------------------------------------------ Plan
function MealPlanPage() {
  const has = sig(!!MealPlans.week.peek()); effect(() => has(!!MealPlans.week()));
  // Ohne Plan gleich zu den Vorlieben: dort steht auch der Knopf zum Planen
  return () => has() ? untrack(PlanBody) : untrack(MealPrefsPage);
}
function PlanBody() {
  const M = MealPlans, day = sig(0), more = sig({}); effect(() => { const s = M.week()?.start; if (s != null && s !== day.start) { day.start = s; day(M.todayIndex({ start: s }) ?? 0); } });
  const card = (w, m) => {
    const k = [w.start, m.day, m.meal, m.title].join('|'), [ic, c] = MEAL_LOOK[mealKind(m.meal)], open = more()[k], eaten = M.isEaten(m, Food.foods()), b = M.busy();
    return Panel(FoldHead(ic, c, m.title, `${MEALS[mealKind(m.meal)]} · ${m.minutes} min · ${Math.trunc(m.kcal)} kcal`, open, () => more({ ...more.peek(), [k]: !open }), true),
      open ? [h('div.macro3', [['Eiweiß', m.protein, Hue.protein], ['Kohlenhydrate', m.carbs, Hue.carbs], ['Fett', m.fat, Hue.fat]].map(([l, v, x]) => h('div', { style: { '--c': x } }, h('small', l), h('b', Math.trunc(v) + ' g')))), L2('Zutaten für ' + persons(w.people)), IngredientList(m.ingredients), L2('So geht’s'), P(m.steps, 'text'),
        () => { const kept = M.recipes().some(r => r.title === m.title); return Btn(kept ? '✓ Bei deinen Rezepten' : 'Rezept merken', () => { M.keep(m, w.people); toast('Bei deinen Rezepten gemerkt'); }, { active: kept, disabled: kept }); }] : null,
      Btns(M.day(w, m.day) <= Day.today() ? Btn(eaten ? '✓ Im Tagebuch' : 'Gegessen', () => M.toggleEaten(m), { active: eaten }) : null, eaten ? null : Btn(b === `${m.day}.${m.meal}` ? 'Sucht …' : 'Anderer Vorschlag', () => needAi(() => M.swap(m.day, mealKind(m.meal), m.kcal)), { disabled: !!b })));
  };
  return [() => M.busy() === 'week' ? Panel(h('b.t17', 'Die KI plant deine Woche …'), P('Das dauert ein bis zwei Minuten. Lass DigiFit solange offen, du kannst die App weiter benutzen.')) : null, () => M.error() ? P(M.error(), 'amber') : null,
    () => { const w = M.week(); return w && h('div.daystrip', Array.from({ length: 7 }, (_, i) => { const d = M.day(w, i); return h('button', { type: 'button', class: (i === day() ? 'on ' : '') + (Day.isToday(d) ? 'now' : ''), 'aria-label': dLong(d), 'aria-pressed': String(i === day()), onclick: () => day(i) }, h('small', WD[Day.wd(d)]), String(new Date(d).getDate())); })); },
    () => {
      const w = M.week(), i = day(); if (!w) return null; const l = w.meals.filter(m => m.day === i);
      return [h('div.dayhead', h('b', dLong(M.day(w, i))), h('span.dim', `etwa ${nf(sum(l, m => m.kcal))} kcal`)), Day.isToday(M.day(w, i)) ? untrack(AfterTrainingCard) : null, l.map(m => card(w, m)), M.prefs().meals.filter(k => !l.some(m => mealKind(m.meal) === k)).map(k => Btn(M.busy() === `${i}.${k.toLowerCase()}` ? 'Sucht …' : MEALS[k] + ': Vorschlag holen', () => needAi(() => M.swap(i, k)), { disabled: !!M.busy() }))];
    }, listButton(true), Btn('Vorlieben und neue Woche', () => Nav.open('MEALPREFS')), () => M.week()?.note ? P(M.week().note) : null, h('small.fine', 'Von der KI erstellt, Nährwerte geschätzt und je Person. Bei Allergien bitte immer selbst auf die Packung schauen.')];
}
// ------------------------------------------------------------ Vorlieben
/** Lebensmittel mit drei Stufen: egal, mag ich (grün, Herz), mag ich nicht (rot, durchgestrichen) */
const TasteChip = (f, t) => h('button.chip', { type: 'button', class: t ? 'on' + (t < 0 ? ' no' : '') : '', style: t ? { '--c': t > 0 ? 'var(--green)' : 'var(--red)' } : null, 'aria-label': `${f}: ${t > 0 ? 'mag ich' : t < 0 ? 'mag ich nicht' : 'egal'}`, onclick: () => MealPlans.nextTaste(f) }, t ? icon(t > 0 ? 'favorite' : 'close', 16) : null, f);
function MealPrefsPage() {
  const M = MealPlans, p = M.prefs, start = sig(0), typed = sig(''), own = Field('Etwas anderes, z. B. Rosenkohl', { max: 40, oninput: v => typed(v) }), add = t => { M.addFood(own.value, t); own.value = ''; typed(''); };
  const group = (t, l) => Panel(L2(t), ChipRow(l.map(f => dyn(() => TasteChip(f, M.taste(p(), f)))))), T = [15, 30, 45, 60], canAdd = () => typed().trim().length > 1;
  const go = () => { const t = Day.today(), s = [t, Day.add(t, 1), Day.add(t, 7 - Day.wd(t))][start.peek()]; needAi(() => M.planWeek(s, () => { if (Nav.cur.peek().stack.at(-1)?.id === 'MEALPREFS') Nav.back(); toast('Dein Plan ist fertig'); })); };
  return [Sect('Was magst du?'), P('Einmal tippen: mag ich. Zweimal: mag ich nicht. Dreimal: egal.'), M.FOODS.map(([t, l]) => group(t, l)), () => { const l = M.ownFoods(p()); return l.length ? group('Von dir ergänzt', l) : null; }, own, () => Btns(Btn('Mag ich', () => add(1), { disabled: !canAdd() }), Btn('Mag ich nicht', () => add(-1), { disabled: !canAdd() })),
    Sect('Ernährung'), Panel(() => ChipRow(M.DIETS.map(([k, l]) => Chip(l, p().diet === k, () => M.set({ diet: k })))), L2('Vertrage ich nicht'), () => ChipRow(M.ALLERGIES.map(([k, l]) => { const a = p().allergies, on = a.includes(k); return Chip(l, on, () => M.set({ allergies: on ? a.filter(x => x !== k) : [...a, k] }), 'var(--red)'); }))),
    Sect('Deine Woche'), Panel(L2('Welche Mahlzeiten?'), () => ChipRow(MEAL_KEYS.map(k => { const on = p().meals.includes(k); return Chip(MEALS[k], on, () => { const l = MEAL_KEYS.filter(x => x === k ? !on : p.peek().meals.includes(x)); if (l.length) M.set({ meals: l }); }); })), Stepper('Personen', p.peek().people, '', v => M.set({ people: v }), { min: 1, max: 8 }),
      L2('Zeit zum Kochen höchstens'), () => Segmented(T.map(t => t + ' min'), Math.max(0, T.indexOf(p().minutes)), i => M.set({ minutes: T[i] })), Switch('Günstig einkaufen', p.peek().cheap, v => M.set({ cheap: v })), Switch('Vorkochen für zwei Tage', p.peek().repeat, v => M.set({ repeat: v })), Field('Noch ein Wunsch? Z. B. freitags Pizza', { max: 200, value: p.peek().note, oninput: v => M.set({ note: v }) }), L2('Start'), () => Segmented(['Heute', 'Morgen', 'Montag'], start(), start)),
    () => P(`Geplant wird mit deinen Zielen: ${nf(Food.goals().kcal)} kcal und ${Math.trunc(Food.proteinGoal())} g Eiweiß am Tag.`), () => M.error() ? P(M.error(), 'amber') : null,
    () => !Cloud.loggedIn() ? Btn('Anmelden und Woche planen', () => Router.open('KONTO'), { filled: true }) : [Btn(M.busy() === 'week' ? 'Die KI plant deine Woche …' : M.week() ? 'Neue Woche planen' : 'Woche planen', go, { filled: true, disabled: !!M.busy() }), M.busy() === 'week' ? P('Das dauert ein bis zwei Minuten. Lass DigiFit solange offen, du kannst die App weiter benutzen.') : null],
    () => M.week() ? P('Der neue Plan ersetzt den jetzigen. Eigene Einträge auf der Einkaufsliste bleiben.') : null, h('small.fine', 'Beim Planen gehen diese Angaben, auch Unverträglichkeiten, und deine Ziele über den DigiFit-Server an Claude (Anthropic, USA). Gespeichert sind sie bei DigiFit nur in diesem Browser. Die Zutaten kannst du auf der Einkaufsliste für die Zentrale freigeben.')];
}
// ------------------------------------------------------------ Einkaufsliste
function ShoppingPage() {
  FamilyList.probe(); const both = sig(0);
  // Liegt die eigene Liste dabei, reicht die gemeinsame. Sonst lässt sich umschalten.
  return () => { const F = FamilyList, on = F.on(), mine = F.mine(), t = both(); return untrack(() => !on ? OwnShopping() : [mine ? null : Segmented(['Gemeinsam', 'Nur meine'], t, both), mine || !t ? [FamilyShopping(), mine ? ListRecipes() : null, ShopMore()] : OwnShopping()]); };
}
/** Rezepte, deren Zutaten auf der Liste stehen */
const ListRecipes = () => dyn(() => { const M = MealPlans, l = M.recipes().filter(r => r.onList); return l.length ? Panel(L2('Rezepte auf der Liste'), h('div', l.map(r => h('div.checkrow', h('span.cr', h('span.grow.crn', r.title), h('span.cra', persons(r.serves))), h('button.x', { type: 'button', 'aria-label': r.title + ' von der Liste nehmen', onclick: () => { M.setRecipe({ ...r, onList: false }); undoable('Von der Liste genommen', () => M.setRecipe(r)); } }, icon('close', 18)))))) : null; });
/** Knöpfe unter der Liste */
const ShopMore = () => [() => { const n = bought().length; return n ? Btn(`Eingekauftes in den Vorrat (${n})`, () => Router.open('VORRAT'), { filled: true }) : null; }, () => Btn(Offers.list().length ? 'Wo was kaufen' : 'Angebote aus deinen Märkten', () => Router.open('ANGEBOTE')), Btn('Rezepte', () => Router.open('REZEPTE')), () => MealPlans.week() ? null : Btn('Woche planen', () => Router.open('ESSENSPLAN')), ShareToZentrale()];
function OwnShopping() {
  const M = MealPlans, f = Field('Selbst etwas hinzufügen', { max: 80, ondone: () => add() }), add = () => { M.addOwn(f.value); f.value = ''; };
  return [() => {
    const w = M.week(), s = M.shop(), r = M.recipes(), all = M.items(w, r).length + s.own.length, open = M.open(w, s, r); if (!all) return P('Noch nichts auf der Liste. Plane eine Woche, hol dir ein Rezept oder schreib selbst etwas dazu.');
    return Panel(h('b.t20', open ? `Noch ${open} von ${all}` : 'Alles erledigt'), Bar((all - open) / all, hue(Hue.food), { h: 8 }), w ? P(`Wochenplan für ${persons(w.people)}, ${dMonth(w.start)} bis ${dMonth(M.day(w, 6))}. Hake auch ab, was du schon zu Hause hast.`) : null);
  }, h('div.inrow', f, AddBtn('Eintrag', add)),
  ListRecipes(),
  () => { const s = M.shop(); return s.own.length ? Panel(L2('Von dir'), h('div', s.own.map(o => CheckRow(o.name, '', o.done, () => M.checkOwn(o), { note: o.done ? '' : shopHint(RecipeText.ingredient(o.name)?.name || o.name), remove: () => { M.removeOwn(o); undoable(o.name + ' entfernt', () => M.own(() => s.own)); } })))) : null; },
  () => { const l = M.items(M.week(), M.recipes()), s = M.shop(); return M.CATS.map(([id, name]) => { const g = l.filter(i => i.cat === id); return g.length ? Panel(L2(name), h('div', g.map(i => { const on = s.checked.includes(M.key(i)); return CheckRow(i.name, i.amount, on, () => M.check(i), { note: on ? '' : shopHint(i.name) }); }))) : null; }); },
  () => FamilyList.on() || !FamilyList.ready() ? null : Btn('Mit der Familie teilen', () => Nav.open('FAMILIE'), { filled: true }),
  () => M.open(M.week(), M.shop(), M.recipes()) ? Btn('Als Text verschicken', async () => { const t = M.shareText(M.week.peek(), M.shop.peek(), M.recipes.peek()); try { if (navigator.share) return await navigator.share({ title: 'Einkaufsliste', text: t }); } catch (e) { if (e.name === 'AbortError') return; } navigator.clipboard.writeText(t).then(() => toast('Liste kopiert. Du kannst sie jetzt einfügen.'), () => download('Einkaufsliste.txt', t)); }) : null,
  ShopMore()];
}
/** Schalter: Zutaten des Wochenplans für die Einkaufsliste der Zentrale hochladen */
function ShareToZentrale() {
  Cloud.loadFluselo(); return dyn(() => { const on = MealShare.on(), me = Cloud.loggedIn(); return Panel(Switch('Zutaten an die Einkaufsliste der Zentrale geben', on, v => v ? MealShare.set(true) : MealShare.stop().catch(() => { }), { disabled: !me }), h('small.dim', 'Zutat, Menge und Tag liegen dann auf dem DigiFit-Server. Wer deinen Verknüpfungs-Code hat, kann sie lesen. Rezepte und eigene Einträge gehen nicht mit.'), !me ? Btn('Anmelden', () => Router.open('KONTO')) : on && !Cloud.fluselo() ? Btn('Verknüpfungs-Code erstellen', () => Router.open('WUSEL')) : null); });
}
// ------------------------------------------------------------ Rezepte
function RecipesPage() {
  const M = MealPlans, own = sig(false), more = sig({}), added = r => { more({ ...more.peek(), [r.id]: true }); toast('Zutaten stehen auf der Einkaufsliste'); };
  const card = r => {
    const open = more()[r.id];
    return Panel(FoldHead('restaurant_menu', Hue.food, r.title, [persons(r.serves), r.minutes > 0 ? r.minutes + ' min' : '', r.kcal > 0 ? Math.trunc(r.kcal) + ' kcal je Person' : ''].filter(Boolean).join(' · '), open, () => more({ ...more.peek(), [r.id]: !open })),
      open ? [Stepper('Personen', r.serves, '', v => M.setRecipe({ ...r, serves: v }), { min: 1, max: 12 }), L2('Zutaten'), IngredientList(Recipes.scaled(r)), r.steps ? [L2('So geht’s'), P(r.steps, 'text pre')] : null, Btn('Rezept löschen', () => { const old = M.recipes.peek(); M.removeRecipe(r); undoable('Rezept gelöscht', () => M.recipes(old)); })] : null,
      Btn(r.onList ? '✓ Auf der Einkaufsliste' : 'Auf die Einkaufsliste', () => M.setRecipe({ ...r, onList: !r.onList }), { active: r.onList }));
  };
  return [() => Segmented(['Von der KI', 'Selbst eintragen'], own() ? 1 : 0, i => own(i === 1)), () => own() ? untrack(() => OwnRecipe(added)) : untrack(() => AskRecipe(added)), () => openItems() ? listButton(false) : null, Sect('Deine Rezepte'),
    () => { const l = M.recipes(); return l.length ? [l.map(card), h('small.fine', 'Rezepte liegen nur in diesem Browser. Nährwerte und Vorschläge der KI sind geschätzt, bei Allergien bitte immer selbst auf die Packung schauen.')] : P('Noch keine Rezepte. Gerichte aus dem Essensplan kannst du dort mit „Rezept merken“ behalten.'); }];
}
function AskRecipe(done) {
  const M = MealPlans, kind = sig(MEAL_KEYS.indexOf('DINNER')), wish = Field('Worauf hast du Lust? Z. B. Lasagne', { max: 200 }); let people = M.prefs.peek().people;
  return Panel(wish, () => Segmented(Object.values(MEALS), kind(), kind), Stepper('Personen', people, '', v => { people = v; }, { min: 1, max: 8 }), () => M.error() ? P(M.error(), 'amber') : null,
    () => !Cloud.loggedIn() ? Btn('Anmelden und Rezept holen', () => Router.open('KONTO'), { filled: true }) : Btn(M.busy() === 'recipe' ? 'Die KI sucht ein Rezept …' : 'Rezept vorschlagen', () => needAi(() => M.askRecipe(wish.value, MEAL_KEYS[kind.peek()], people, r => { wish.value = ''; done(r); })), { filled: true, disabled: !!M.busy() }), h('small.dim', 'Die KI beachtet deine Vorlieben und Unverträglichkeiten aus dem Essensplan.'));
}
function OwnRecipe(done) {
  const ok = sig(false), check = () => ok(!!title.value.trim() && RecipeText.ingredients(text.value).length > 0), title = Field('Name, z. B. Omas Lasagne', { max: 80, oninput: check }), text = Field('500 g Hackfleisch\n2 Zwiebeln\n1 EL Öl', { area: true, max: 3000, oninput: check, label: 'Zutaten, eine je Zeile' }), steps = Field('Zubereitung (freiwillig)', { area: true, max: 3000 }); text.rows = 5; steps.rows = 2; let people = MealPlans.prefs.peek().people;
  return Panel(title, L2('Zutaten, eine je Zeile'), text, Stepper('Für wie viele Personen?', people, '', v => { people = v; }, { min: 1, max: 12 }), steps, () => Btn('Speichern und auf die Einkaufsliste', () => { const r = Recipes.make({ title: title.value.trim(), people, ingredients: RecipeText.ingredients(text.value), steps: steps.value.trim() }); MealPlans.addRecipe(r);[title, text, steps].forEach(x => { x.value = ''; }); check(); done(r); }, { filled: true, disabled: !ok() }));
}
