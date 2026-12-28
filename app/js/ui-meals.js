/* Essensplan, Vorlieben, Einkaufsliste und Rezepte (Android: ui/MealPlanScreens.kt und ui/RecipeScreens.kt) */
'use strict';
const GREENS = ['#5FD068', '#16805A'], dMonth = t => dt(t, { day: 'numeric', month: 'long' }), dLong = t => dt(t, { weekday: 'long', day: 'numeric', month: 'long' });
/** Offene Einträge der Einkaufsliste, zeichnet sich mit */
const openItems = () => FamilyList.mine() ? FamilyList.open() : MealPlans.open(MealPlans.week(), MealPlans.shop(), MealPlans.recipes());
const listButton = filled => () => { const n = openItems(); return Btn(n ? `Einkaufsliste (${n} offen)` : 'Einkaufsliste', () => Router.open('EINKAUF'), { filled }); };
/** Karte auf der Seite „Ernährung“. Die Gerichte von heute stehen dort schon bei den Mahlzeiten. */
const MealPlanCard = () => dyn(() => {
  const w = MealPlans.week(), n = openItems(), i = w && MealPlans.todayIndex(w), T = HeroText;
  return HeroCard(GREENS, 'restaurant_menu', h('h2', 'Essensplan'),
    MealPlans.busy() === 'week' ? T('Die KI plant gerade deine Woche …') : !w ? T('Sag, was du magst und was nicht. Die KI plant deine Woche und schreibt die Einkaufsliste.') : i != null ? T(i < 6 ? `Deine Woche ist geplant, bis ${dLong(MealPlans.day(w, 6))}.` : 'Heute ist der letzte Tag deines Plans.') : w.start > Day.today() ? T(`Dein Plan startet am ${dLong(w.start)}.`) : T('Dein letzter Plan ist vorbei. Zeit für eine neue Woche.'),
    HeroButton(w ? 'Plan ansehen' : 'Woche planen', () => Router.open('ESSENSPLAN')), HeroButton(n ? `Einkaufsliste (${n} offen)` : 'Einkaufsliste', () => Router.open('EINKAUF'), true), HeroButton('Rezepte', () => Router.open('REZEPTE'), true));
});
const IngredientList = l => h('div.ingr', l.map(i => h('div', h('span', i.name), h('span', MealPlans.amount(i.amount, i.unit)))));
/** Beim Kochen bleibt der Bildschirm an, solange ein Rezept aufgeklappt ist, höchstens eine Stunde. more: { Schlüssel: offen } */
function cookingLight(more) { let on = false, t; const set = v => { clearTimeout(t); if (v) t = setTimeout(() => set(false), H); if (v === on) return; on = v; v ? Wake.on() : Wake.off(); }; effect(() => set(Object.values(more()).some(Boolean))); onOff(() => set(false)); }
// ------------------------------------------------------------ Plan
function MealPlanPage() {
  const has = sig(!!MealPlans.week.peek()); effect(() => has(!!MealPlans.week()));
  // Ohne Plan gleich zu den Vorlieben: dort steht auch der Knopf zum Planen
  return () => has() ? untrack(PlanBody) : untrack(MealPrefsPage);
}
function PlanBody() {
  const M = MealPlans, day = sig(0), more = sig({}); cookingLight(more); effect(() => { const s = M.week()?.start; if (s != null && s !== day.start) { day.start = s; day(M.todayIndex({ start: s }) ?? 0); } });
  const card = (w, m) => {
    const k = [w.start, m.day, m.meal, m.title].join('|'), [ic, c] = MEAL_LOOK[mealKind(m.meal)], open = more()[k], eaten = M.isEaten(m, Food.foods()), b = M.busy();
    return Panel(FoldHead(ic, c, m.title, `${MEALS[mealKind(m.meal)]} · ${m.minutes} min · ${Math.trunc(m.kcal)} kcal`, open, () => more({ ...more.peek(), [k]: !open }), true),
      open ? [h('div.macro3', [['Eiweiß', m.protein, Hue.protein], ['Kohlenhydrate', m.carbs, Hue.carbs], ['Fett', m.fat, Hue.fat]].map(([l, v, x]) => h('div', { style: { '--c': x } }, h('small', l), h('b', Math.trunc(v) + ' g')))), L2('Zutaten für ' + persons(w.people)), IngredientList(m.ingredients), L2('So geht’s'), P(m.steps, 'text'),
        eaten ? null : Btn('Auf einen anderen Tag legen', () => moveDialog(w, m), { disabled: !!b }),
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
/** Anderen Tag für ein Gericht wählen. Gegessenes bleibt, wo es ist. */
function moveDialog(w, m) {
  const M = MealPlans, foods = Food.foods.peek(), k = mealKind(m.meal);
  dialog('Auf welchen Tag?', close => [P(`${m.title} steht am ${dLong(M.day(w, m.day))}.`), h('div', Array.from({ length: 7 }, (_, d) => d).filter(d => d !== m.day).map(d => { const other = w.meals.find(x => x.day === d && mealKind(x.meal) === k); return other && (other.title === m.title || M.isEaten(other, foods)) ? null : h('button.exrow', { type: 'button', onclick: () => { const old = M.week.peek(); close(); M.move(m, d); undoable(`${m.title}: ${dt(M.day(w, d), { weekday: 'long' })}`, () => M.week(old)); } }, h('span.grow', dt(M.day(w, d), { weekday: 'long' }), h('small', other ? 'Tauscht mit ' + other.title : 'Noch frei'))); }))]);
}
// ------------------------------------------------------------ Vorlieben
/** Lebensmittel mit drei Stufen: egal, mag ich (grün, Herz), mag ich nicht (rot, durchgestrichen) */
const TasteChip = (f, t) => h('button.chip', { type: 'button', class: t ? 'on' + (t < 0 ? ' no' : '') : '', style: t ? { '--c': t > 0 ? 'var(--green)' : 'var(--red)' } : null, 'aria-label': `${f}: ${t > 0 ? 'mag ich' : t < 0 ? 'mag ich nicht' : 'egal'}`, onclick: () => MealPlans.nextTaste(f) }, t ? icon(t > 0 ? 'favorite' : 'close', 16) : null, f);
function MealPrefsPage() {
  const M = MealPlans, p = M.prefs, start = sig(0), typed = sig(''), own = Field('Etwas anderes, z. B. Rosenkohl', { max: 40, oninput: v => typed(v) }), add = t => { M.addFood(own.value, t); own.value = ''; typed(''); };
  const group = (t, l) => Panel(L2(t), ChipRow(l.map(f => dyn(() => TasteChip(f, M.taste(p(), f)))))), T = [15, 30, 45, 60], canAdd = () => typed().trim().length > 1;
  const go = () => { const t = Day.today(), s = [t, Day.add(t, 1), Day.add(t, 7 - Day.wd(t))][start.peek()]; needAi(() => M.planWeek(s, () => { if (Nav.cur.peek().stack.at(-1)?.id === 'MEALPREFS') Nav.back(); toast('Dein Plan ist fertig'); })); };
  return [Sect('Was magst du?'), P('Einmal tippen: mag ich. Zweimal: mag ich nicht. Dreimal: egal.'), M.FOODS.map(([t, l]) => group(t, l)), () => { const l = M.ownFoods(p()); return l.length ? group('Von dir ergänzt', l) : null; }, own, () => Btns(Btn('Mag ich', () => add(1), { disabled: !canAdd() }), Btn('Mag ich nicht', () => add(-1), { disabled: !canAdd() })),
    Sect('Ernährung'), Panel(() => ChipRow(M.DIETS.map(([k, l]) => Chip(l, p().diet === k, () => M.set({ diet: k })))), L2('Vertrage ich nicht'), () => ChipRow(M.ALLERGIES.map(([k, l]) => { const a = p().allergies, on = a.includes(k); return Chip(l, on, () => M.set({ allergies: on ? a.filter(x => x !== k) : [...a, k] }), 'var(--red)'); })), h('small.fine', 'Davor warnt DigiFit auch, wenn du Produkte scannst oder suchst.')),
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
const ShopMore = () => [() => { const n = bought().length; return n ? Btn(`Eingekauftes in den Vorrat (${n})`, () => Router.open('VORRAT'), { filled: true }) : null; }, () => Offers.list().length ? Btn('Wo was kaufen', () => Router.open('ANGEBOTE')) : null, Btn('Rezepte', () => Router.open('REZEPTE')), () => MealPlans.week() ? null : Btn('Woche planen', () => Router.open('ESSENSPLAN')), ShareToZentrale()];
/** Feld zum Dazuschreiben und darunter, was man oft kauft. add: Text eintragen, names: was offen auf der Liste steht */
function ShopAdd(hint, add, names) {
  // seen: Was beim Öffnen oder seitdem auf der Liste stand, wird erst beim nächsten Mal wieder vorgeschlagen, sonst rutscht beim Abhaken alles nach unten
  const M = MealPlans, seen = new Set(), put = t => { const s = Everyday.said(add(t)); if (s) toast(s); }, go = () => { if (f.value.trim()) put(f.value); f.value = ''; }, f = Field(hint, { label: 'Was fehlt?', max: 200, ondone: go });
  return Panel(h('div.inrow', f, AddBtn('Eintrag', go)), () => { names().forEach(n => seen.add(n)); const l = Everyday.suggest(M.often(), [...seen], Pantry.state().items.filter(i => !Pantry.gone(i)).map(i => i.name), Date.now()); return l.length ? [h('small.dim', 'Kaufst du oft'), ChipRow(l.map(n => h('button.chip', { type: 'button', 'aria-label': n + ' auf die Liste', onclick: () => put(n) }, icon('add', 16), n)))] : h('small.dim', 'Mehreres trennst du mit einem Komma.'); });
}
/** Offenes nach Regalen, darunter gesammelt, was schon im Wagen liegt. rows: [{ id, name, amount, done, cat, note, check, remove }], more: Knopf unter dem Abgehakten */
function ShopShelves(rows, more) {
  // Gerade Abgehaktes bleibt einen Moment stehen, damit beim schnellen Tippen nichts unter dem Finger wegrutscht
  const open = sig(false), fresh = sig(new Set()); let t; onOff(() => clearTimeout(t));
  const tick = r => { if (!r.done) { fresh(new Set([...fresh.peek(), r.id])); clearTimeout(t); t = setTimeout(() => fresh(new Set()), 1500); } r.check(); };
  const line = r => CheckRow(r.name, r.amount, r.done, () => tick(r), { note: r.note, remove: r.remove });
  return [() => { const f = fresh(); return Everyday.shelves(Everyday.lines(rows().filter(r => !r.done || f.has(r.id)))).map(([title, l]) => Panel(L2(title), h('div', l.map(line)))); },
    () => { const f = fresh(), l = rows().filter(r => r.done && !f.has(r.id)); if (!l.length) return null; const n = l.slice(0, 3).map(r => Everyday.entry(r.name).name).join(', ') + (l.length > 3 ? ` und ${l.length - 3} mehr` : ''); return Panel(FoldHead('shopping_cart', Hue.food, `Im Wagen (${l.length})`, n, open(), () => open(!open.peek())), open() ? [h('div', l.map(line)), more(l)] : null); }];
}
function OwnShopping() {
  const M = MealPlans, rows = () => M.rows(M.week(), M.shop(), M.recipes());
  const full = () => rows().map(x => ({ ...x, note: x.done ? '' : shopHint(Everyday.entry(x.name).name), check: () => { x.own ? M.checkOwn(x.own) : M.check(x.item); AutoStock.tick(x.own ? 'own:' + x.id : x.id, x, !x.done); }, remove: x.own ? () => { const s = M.shop.peek(), often = M.often.peek(); M.removeOwn(x.own); if (!x.done) M.often(Everyday.unbought(often, x.name)); undoable(x.name + ' entfernt', () => { M.own(() => s.own); M.often(often); }); } : null }));
  return [() => {
    const w = M.current(M.week()), l = rows(), all = l.length, open = l.filter(x => !x.done).length; if (!all) return P('Noch nichts auf der Liste. Plane eine Woche, hol dir ein Rezept oder schreib selbst etwas dazu.');
    return Panel(h('b.t20', open ? `Noch ${open} von ${all}` : 'Alles erledigt'), Bar((all - open) / all, hue(Hue.food), { h: 8 }), w ? P(`Mit den Zutaten für deinen Wochenplan (${persons(w.people)}, ${dMonth(w.start)} bis ${dMonth(M.day(w, 6))}). Hake auch ab, was du schon zu Hause hast.`) : null);
  }, ShopAdd('Milch, Brot, 6 Eier …', t => M.addText(t), () => rows().filter(x => !x.done).map(x => x.name)),
  ShopShelves(full, l => { const own = l.filter(x => x.own).length; return [own ? Btn(own === 1 ? 'Eigenen Eintrag entfernen' : `${own} eigene Einträge entfernen`, () => { const s = M.shop.peek(); M.own(x => x.filter(o => !o.done)); undoable('Entfernt', () => M.own(() => s.own)); }) : null, l.some(x => !x.own) ? h('small.dim', 'Zutaten aus Plan und Rezepten verschwinden mit dem Plan oder wenn du das Rezept von der Liste nimmst.') : null]; }),
  ListRecipes(),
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
  const M = MealPlans, own = sig(0), more = sig({}), added = r => { more({ ...more.peek(), [r.id]: true }); toast(r.onList ? 'Zutaten stehen auf der Einkaufsliste' : 'Rezept gespeichert'); }; cookingLight(more);
  const card = r => {
    const open = more()[r.id];
    return Panel(FoldHead('restaurant_menu', Hue.food, r.title, [persons(r.serves), r.minutes > 0 ? r.minutes + ' min' : '', r.kcal > 0 ? Math.trunc(r.kcal) + ' kcal je Person' : ''].filter(Boolean).join(' · '), open, () => more({ ...more.peek(), [r.id]: !open })),
      open ? [Stepper('Personen', r.serves, '', v => M.setRecipe({ ...r, serves: v }), { min: 1, max: Math.max(12, r.people) }), r.kcal > 0 ? h('small.dim', `Eine Portion: ${nf(r.kcal)} kcal · ${Nutri.text(r)}`) : null, L2('Zutaten'), IngredientList(Recipes.scaled(r)), r.steps ? [L2('So geht’s'), P(r.steps, 'text pre')] : null, RecipeLink.url(r.source || '') ? h('a.btn.aslink', { href: r.source, target: '_blank', rel: 'noopener noreferrer' }, `Auf ${RecipeLink.site(r.source)} ansehen`) : null, Btn('Rezept löschen', () => { const old = M.recipes.peek(); M.removeRecipe(r); undoable('Rezept gelöscht', () => M.recipes(old)); })] : null,
      Btns(Btn('Gegessen', () => eatDialog(r)), Btn(r.onList ? '✓ Auf der Liste' : 'Auf die Einkaufsliste', () => M.setRecipe({ ...r, onList: !r.onList }), { active: r.onList })));
  };
  return [() => Segmented(['Von der KI', 'Per Link', 'Selbst'], own(), own), () => untrack([() => AskRecipe(added), () => LinkRecipe(added), () => OwnRecipe(added)][own()]), () => openItems() ? listButton(false) : null, Sect('Deine Rezepte'),
    () => { const l = M.recipes(); return l.length ? [l.map(card), h('small.fine', 'Rezepte liegen nur in diesem Browser. Nährwerte und Vorschläge der KI sind geschätzt, bei Allergien bitte immer selbst auf die Packung schauen.')] : P('Noch keine Rezepte. Gerichte aus dem Essensplan kannst du dort mit „Rezept merken“ behalten.'); }];
}
/** Eine Portion ins Tagebuch. Ohne Kalorien fragt die App einmal danach und merkt sie sich beim Rezept. */
function eatDialog(r) {
  const M = MealPlans, eat = x => { const meal = mealNow(), f = M.eatRecipe(x, meal); undoable(`${x.title} eingetragen: ${MEALS[meal]}, ${nf(x.kcal)} kcal`, () => Food.remove(f)); }; if (r.kcal > 0) return eat(r);
  dialog(r.title, close => { const k = sig(0), ok = () => { const v = Math.round(k.peek()); if (v < 10 || v > 5000) return; close(); const x = { ...r, kcal: v }; M.setRecipe(x); eat(x); }; return [P('Wie viele Kalorien hat eine Portion ungefähr? DigiFit merkt sich die Zahl für dieses Rezept.'), h('div.inrow', Field('kcal je Person, z. B. 600', { num: true, max: 5, oninput: v => k(num(v) || 0), ondone: ok }), h('b.t18', 'kcal')), () => Btn('Eintragen', ok, { filled: true, disabled: !(k() >= 10 && k() <= 5000) })]; });
}
function AskRecipe(done) {
  const M = MealPlans, kind = sig(MEAL_KEYS.indexOf('DINNER')), wish = Field('Worauf hast du Lust? Z. B. Lasagne', { max: 200 }); let people = M.prefs.peek().people;
  return Panel(wish, () => Segmented(Object.values(MEALS), kind(), kind), Stepper('Personen', people, '', v => { people = v; }, { min: 1, max: 8 }), () => M.error() ? P(M.error(), 'amber') : null,
    () => !Cloud.loggedIn() ? Btn('Anmelden und Rezept holen', () => Router.open('KONTO'), { filled: true }) : Btn(M.busy() === 'recipe' ? 'Die KI sucht ein Rezept …' : 'Rezept vorschlagen', () => needAi(() => M.askRecipe(wish.value, MEAL_KEYS[kind.peek()], people, r => { wish.value = ''; done(r); })), { filled: true, disabled: !!M.busy() }), h('small.dim', 'Die KI beachtet deine Vorlieben und Unverträglichkeiten aus dem Essensplan.'));
}
/** Rezept von einer Internetseite: Link einfügen, prüfen, speichern */
function LinkRecipe(done) {
  const got = sig(null), note = sig(''), busy = sig(false), text = sig(''), ready = () => !!RecipeLink.url(text());
  const go = async () => { const url = RecipeLink.url(text.peek()); if (!url || busy.peek()) return; busy(true); note(''); got(null); let r = null; try { r = await RecipeLink.get(url); if (!r) note('Auf dieser Seite habe ich kein lesbares Rezept gefunden. Kopiere die Zutaten und füge sie unten ein.'); } catch (e) { note(e.message); } finally { busy(false); } got({ ...r, source: url }); };
  const field = Field('Link zum Rezept', { max: 2000, type: 'url', oninput: text, ondone: go }), paste = navigator.clipboard?.readText ? Btn('Einfügen', async () => { try { const t = await navigator.clipboard.readText(); field.value = RecipeLink.url(t) || t.trim().slice(0, 2000); text(field.value); if (ready()) go(); else toast('In der Zwischenablage ist kein Link.'); } catch { toast('Bitte halte das Feld gedrückt und wähle „Einfügen“.'); } }) : null;
  return [Panel(h('div.inrow', field, paste), () => Btn(busy() ? 'Die Seite wird gelesen …' : 'Rezept holen', go, { filled: !got(), disabled: !ready() || busy() }), () => note() ? h('p.body.amber', { role: 'status' }, note()) : null, h('small.dim', 'Die Seite liest der DigiFit-Server für dich und merkt sich den Link nicht. Das Rezept liegt danach nur in diesem Browser.')),
    () => { const r = got(); return r ? untrack(() => OwnRecipe(x => { got(null); field.value = ''; text(''); note(''); done(x); }, r)) : null; }];
}
/** Eigenes Rezept. from: von einer Internetseite übernommen, zum Prüfen schon ausgefüllt */
function OwnRecipe(done, from) {
  const ok = sig(false), check = () => ok(!!title.value.trim() && RecipeText.ingredients(text.value).length > 0), title = Field('Name, z. B. Omas Lasagne', { max: 80, value: from?.title, oninput: check }), text = Field('500 g Hackfleisch\n2 Zwiebeln\n1 EL Öl', { area: true, max: 8000, value: from?.ingredients?.join('\n'), oninput: check, label: 'Zutaten, eine je Zeile' }), steps = Field('Zubereitung (freiwillig)', { area: true, max: 6000, value: from?.steps }), kcal = Field('kcal je Person (freiwillig)', { num: true, max: 5, value: from?.kcal > 0 ? String(from.kcal) : '' }); text.rows = from?.ingredients ? 8 : 5; steps.rows = from?.steps ? 5 : 2; let people = from?.people || MealPlans.prefs.peek().people;
  const save = onList => { const k = clamp(Math.round(num(kcal.value) || 0), 0, 5000), same = from && k > 0 && k === from.kcal; // andere Kalorien heißen: Die übrigen Nährwerte der Seite stimmen auch nicht
    const r = Recipes.make({ title: title.value.trim(), people, ingredients: RecipeText.ingredients(text.value), steps: steps.value.trim(), kcal: k, minutes: from?.minutes || 0, onList, ...(same ? { protein: from.protein || 0, carbs: from.carbs || 0, fat: from.fat || 0, ...Nutri.part(from) } : {}), ...(from?.source ? { source: from.source } : {}) }); MealPlans.addRecipe(r);[title, text, steps, kcal].forEach(x => { x.value = ''; }); check(); done(r); };
  setTimeout(check);
  return Panel(from?.title ? h('b.t17', `Von ${RecipeLink.site(from.source)} übernommen, bitte kurz prüfen`) : null, title, L2('Zutaten, eine je Zeile'), text, Stepper('Für wie viele Personen?', people, '', v => { people = v; }, { min: 1, max: Math.max(12, people) }), from?.title && !from.people ? h('small.amber', 'Die Personenzahl steht nicht auf der Seite.') : null, steps, from ? h('div.inrow.namedrow', h('span', 'kcal je Person'), kcal) : kcal, () => Btn('Speichern und auf die Einkaufsliste', () => save(true), { filled: true, disabled: !ok() }), from ? () => Btn('Nur speichern', () => save(false), { disabled: !ok() }) : null);
}
