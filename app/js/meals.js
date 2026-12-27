/* Essensplan mit Vorlieben, Einkaufsliste und Rezepte. Regeln wie in Android: MealPlan.kt, Recipes.kt, MealShare.kt */
'use strict';
// ------------------------------------------------------------ Rezepte und Zutaten lesen
const RecipeText = {
  UNITS: { g: 'g', gr: 'g', gramm: 'g', kg: 'kg', kilo: 'kg', ml: 'ml', cl: 'cl', l: 'l', liter: 'l', el: 'EL', esslöffel: 'EL', tl: 'TL', teelöffel: 'TL', stück: 'Stück', stk: 'Stück', st: 'Stück', prise: 'Prise', prisen: 'Prise', dose: 'Dose', dosen: 'Dose', bund: 'Bund', packung: 'Packung', packungen: 'Packung', pck: 'Packung', pkg: 'Packung', päckchen: 'Packung', zehe: 'Zehe', zehen: 'Zehe', scheibe: 'Scheibe', scheiben: 'Scheibe', becher: 'Becher', glas: 'Glas', gläser: 'Glas', tasse: 'Tasse', tassen: 'Tasse' },
  PLURAL: { Prise: 'Prisen', Dose: 'Dosen', Packung: 'Packungen', Zehe: 'Zehen', Scheibe: 'Scheiben', Glas: 'Gläser', Tasse: 'Tassen' },
  /** Was man nur ganz kaufen kann */
  WHOLE: new Set(['Stück', 'Dose', 'Bund', 'Packung', 'Zehe', 'Scheibe', 'Becher', 'Glas']),
  HALVES: { '½': .5, '¼': .25, '¾': .75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': .125 },
  LINE: /^(?:ca\.?\s*)?(\d+\s+\d\/\d|\d+\/\d+|\d*\s*[½¼¾⅓⅔⅛]|\d+(?:[.,]\d+)?)(?:\s*[-–]\s*\d+(?:[.,]\d+)?)?\s*(.*)$/i,
  unit(u, v) { return v > 1 ? this.PLURAL[u] || u : u; },
  number(s) {
    const t = s.trim(), half = this.HALVES[t.at(-1)], n = x => { const v = parseFloat(x.trim().replace(',', '.')); return isFinite(v) ? v : 0; };
    if (half) return half + n(t.slice(0, -1));
    if (t.includes('/')) { const p = t.split(/\s+/), [a, b] = p.at(-1).split('/').map(n); return (p.length > 1 ? n(p[0]) : 0) + (b > 0 ? a / b : 0); }
    return n(t);
  },
  /** „200 g Reis“, „2 Eier“, „½ Bund Petersilie“ oder nur „Salz“ (Menge 0 = ohne Angabe) */
  ingredient(text) {
    const letter = /\p{L}/u, t = text.trim().replace(/^[-•*– ]+/, '').trim(); if (!letter.test(t)) return null;
    const m = this.LINE.exec(t); let amount = 0, unit = 'Stück', name = t;
    if (m) {
      amount = this.number(m[1]); name = m[2].trim();
      const u = this.UNITS[name.split(' ')[0].toLowerCase().replace(/\.+$/, '')];
      if (u && name.includes(' ')) { unit = u; name = name.slice(name.indexOf(' ') + 1).trim(); }
      if (unit === 'kg') { amount *= 1000; unit = 'g'; } else if (unit === 'l') { amount *= 1000; unit = 'ml'; } else if (unit === 'cl') { amount *= 10; unit = 'ml'; }
    }
    name = name.slice(0, 60).trim().replace(/[,.]+$/, ''); if (!letter.test(name)) return null;
    return { name: cap1(name), amount: Math.min(amount, 100000), unit, cat: this.shelf(name) };
  },
  /** Eine Zutat je Zeile. Steht alles in einer Zeile, trennen Kommas. */
  ingredients(text) { const l = text.split(/\r?\n/).filter(x => x.trim()); return (l.length === 1 ? l[0].split(/,\s+|;/) : l).map(x => this.ingredient(x)).filter(Boolean).slice(0, 40); },
  // Reihenfolge zählt: „Tomatenmark“ ist Vorrat, „Tomaten“ sind Gemüse
  SHELVES: [
    ['tk', 'tiefkühl tk- blätterteig'],
    ['vorrat', 'backpulver vanillezucker kokosmilch passierte gehackte tomatenmark lasagneplatten nudel spaghetti penne pasta reis mehl zucker linsen bohnen kichererbsen haferflocken nüsse walnuss mandel honig schokolade kakao speisestärke couscous bulgur quinoa mais thunfisch erdnuss müsli wein'],
    ['gewuerz', 'pulver gewürz brühe öl essig senf ketchup salz pfeffer zimt curry kümmel oregano muskat sojasauce sojasoße chili lorbeer'],
    ['brot', 'brot brötchen toast baguette wrap tortilla'],
    ['fleisch', 'fleisch hähnchen huhn pute hack rind schwein speck schinken wurst würst salami lachs fisch garnele kabeljau'],
    ['kuehl', 'milch sahne käse butter joghurt quark ei eier mozzarella parmesan schmand crème creme feta tofu hefe pizzateig skyr'],
    ['obst', 'tomate paprika zwiebel knoblauch gurke karotte möhre kartoffel brokkoli spinat salat zucchini aubergine pilz champignon apfel äpfel banane zitrone limette beere orange lauch sellerie ingwer petersilie basilikum schnittlauch koriander kürbis kohl avocado dill rucola minze rosmarin thymian'],
  ].map(([c, w]) => [c, w.split(' ')]),
  shelf(name) {
    const n = name.toLowerCase(), words = n.split(/[^a-zäöüßèé-]+/).filter(Boolean);
    const hit = w => w.length <= 2 ? words.some(x => x === w || (w === 'öl' && x.endsWith(w))) : w.length <= 4 ? words.some(x => x.startsWith(w) || x.endsWith(w)) : n.includes(w);
    return this.SHELVES.find(([, l]) => l.some(hit))?.[0] || 'sonst';
  },
};
/** Zutaten gelten für `people` Personen, gekocht wird für `serves` */
const Recipes = {
  make: o => ({ id: uuid(), steps: '', minutes: 0, kcal: 0, protein: 0, carbs: 0, fat: 0, grams: 0, serves: o.people, onList: true, ...o }),
  /** Aus einem Gericht der KI, mit Nährwerten und Gewicht einer Portion */
  of: (m, people, onList) => Recipes.make({ title: m.title, people, ingredients: m.ingredients, steps: m.steps, minutes: m.minutes, kcal: m.kcal, protein: m.protein, carbs: m.carbs, fat: m.fat, grams: m.grams, onList }),
  scaled: r => r.serves === r.people ? r.ingredients : r.ingredients.map(i => ({ ...i, amount: i.amount * r.serves / Math.max(1, r.people) })),
};
// ------------------------------------------------------------ Wochenplan und Einkaufsliste
const MEAL_KEYS = Object.keys(MEALS), mealKind = m => MEAL_KEYS.includes(String(m).toUpperCase()) ? String(m).toUpperCase() : 'SNACK';
const MealPlans = {
  DIETS: [['all', 'Alles'], ['vegetarian', 'Vegetarisch'], ['vegan', 'Vegan'], ['pescetarian', 'Fisch, kein Fleisch']],
  ALLERGIES: [['gluten', 'Gluten'], ['lactose', 'Laktose'], ['nuts', 'Nüsse'], ['peanuts', 'Erdnüsse'], ['egg', 'Ei'], ['fish', 'Fisch'], ['shellfish', 'Meeresfrüchte'], ['soy', 'Soja'], ['celery', 'Sellerie'], ['mustard', 'Senf'], ['sesame', 'Sesam']],
  FOODS: [
    ['Gemüse', ['Brokkoli', 'Tomaten', 'Paprika', 'Karotten', 'Spinat', 'Zucchini', 'Pilze', 'Zwiebeln', 'Gurke', 'Blumenkohl', 'Avocado', 'Süßkartoffeln']],
    ['Fleisch und Fisch', ['Hähnchen', 'Pute', 'Rind', 'Schwein', 'Lachs', 'Thunfisch', 'Garnelen']],
    ['Beilagen', ['Reis', 'Nudeln', 'Kartoffeln', 'Vollkornbrot', 'Haferflocken', 'Linsen', 'Kichererbsen', 'Bohnen', 'Quinoa']],
    ['Milch, Ei und Tofu', ['Eier', 'Quark', 'Joghurt', 'Käse', 'Feta', 'Mozzarella', 'Tofu']],
    ['Obst und Nüsse', ['Bananen', 'Äpfel', 'Beeren', 'Orangen', 'Nüsse', 'Erdnussbutter']],
    ['Geschmack', ['Curry', 'Knoblauch', 'Koriander', 'Oliven', 'Chili', 'Honig']],
  ],
  CATS: [['obst', 'Obst und Gemüse'], ['kuehl', 'Kühlregal'], ['fleisch', 'Fleisch und Fisch'], ['brot', 'Brot'], ['vorrat', 'Nudeln, Reis, Vorrat'], ['tk', 'Tiefkühl'], ['gewuerz', 'Öl, Gewürze, Soßen'], ['sonst', 'Sonstiges']],
  prefs: fileSig('meal-prefs.json', { diet: 'all', allergies: [], likes: [], dislikes: [], people: 1, minutes: 30, meals: ['BREAKFAST', 'LUNCH', 'DINNER'], cheap: false, repeat: false, note: '' }),
  week: fileSig('meal-plan.json', null), shop: fileSig('shopping.json', { checked: [], own: [] }), recipes: fileSig('recipes.json', []),
  /** Was oft von Hand auf die Liste kommt: [{ name, n, last }], siehe alltag.js */
  often: fileSig('shop-often.json', []),
  /** Was gerade geplant wird: '' nichts, 'week' die Woche, 'recipe' ein Rezept, sonst „Tag.Mahlzeit“ */
  busy: sig(''), error: sig(''),
  set(o) { this.prefs({ ...this.prefs.peek(), ...o }); },
  /** 1 mag ich, -1 mag ich nicht, 0 egal */
  taste: (p, f) => p.likes.includes(f) ? 1 : p.dislikes.includes(f) ? -1 : 0,
  /** Antippen wechselt: egal, mag ich, mag ich nicht, egal */
  nextTaste(f) { this.setTaste(f, { 0: 1, 1: -1, '-1': 0 }[this.taste(this.prefs.peek(), f)]); },
  setTaste(f, t) { const p = this.prefs.peek(), l = p.likes.filter(x => x !== f), d = p.dislikes.filter(x => x !== f); this.set({ likes: t > 0 ? [...l, f] : l, dislikes: t < 0 ? [...d, f] : d }); },
  /** Selbst eingetragene Lebensmittel, die nicht in der Auswahl stehen */
  ownFoods(p) { const k = new Set(this.FOODS.flatMap(x => x[1])); return [...p.likes, ...p.dislikes].filter(x => !k.has(x)); },
  /** Eigenes Lebensmittel; steht es schon in der Auswahl, wird dieses markiert */
  addFood(text, t) { const s = text.trim().slice(0, 40); if (s.length < 2) return; this.setTaste([...this.FOODS.flatMap(x => x[1]), ...this.ownFoods(this.prefs.peek())].find(x => x.toLowerCase() === s.toLowerCase()) || cap1(s), t); },
  // ---- KI
  common(p) { return { kcal: Math.trunc(Food.goals.peek().kcal), protein: Math.trunc(untrack(() => Food.proteinGoal())), prefs: { diet: p.diet, people: p.people, minutes: p.minutes, cheap: p.cheap, repeat: p.repeat, note: p.note, allergies: p.allergies, likes: p.likes, dislikes: p.dislikes, meals: p.meals.map(m => m.toLowerCase()) } }; },
  async ask(body) { if (!Cloud.me) throw new CloudError('Für die KI-Vorschläge bitte zuerst anmelden.'); return Cloud.request('/functions/v1/coach-essen', 'POST', body); },
  async run(what, work) {
    if (this.busy.peek()) return; this.busy(what); this.error('');
    // Das Tageslimit zeigt schon ein eigenes Fenster
    try { await work(); } catch (e) { this.error(e instanceof CloudError ? e.code === 429 ? '' : e.message : 'Der Plan ließ sich nicht lesen. Bitte noch einmal versuchen.'); } finally { this.busy(''); }
  },
  /** Antwort des Servers prüfen, damit ein halbes Gericht nie im Plan landet */
  meal(m) {
    const n = v => { if (typeof v !== 'number' || !isFinite(v)) throw Error('Gericht unvollständig'); return v; }, s = v => { if (typeof v !== 'string') throw Error('Gericht unvollständig'); return v; };
    return { day: n(m.day), meal: s(m.meal), title: s(m.title), minutes: n(m.minutes), grams: n(m.grams), kcal: n(m.kcal), protein: n(m.protein), carbs: n(m.carbs), fat: n(m.fat), steps: s(m.steps), eaten: null, ingredients: m.ingredients.map(i => ({ name: s(i.name), amount: n(i.amount), unit: s(i.unit), cat: s(i.cat) })) };
  },
  /** Was im Vorrat bald weg muss, soll zuerst auf den Tisch. Der Server liest höchstens 300 Zeichen. */
  withPantry(note) { const l = [...new Set(Pantry.useUp(Pantry.state.peek().items).map(i => i.name))].slice(0, 8); return l.length ? (`Bald aufbrauchen, am besten in den ersten Tagen: ${l.join(', ')}. `.slice(0, 150) + note).slice(0, 300) : note; },
  /** Neue Woche ab `start`. Der alte Plan bleibt stehen, bis der neue da ist. */
  planWeek(start, done) {
    return this.run('week', async () => {
      const p = this.prefs.peek(), r = await this.ask({ mode: 'plan', start: Day.key(start), ...this.common({ ...p, note: this.withPantry(p.note) }), avoid: [...new Set((this.week.peek()?.meals || []).map(m => m.title))].slice(0, 40) });
      const meals = r.meals.map(m => this.meal(m)); this.week({ start, people: p.people, note: typeof r.note === 'string' ? r.note : '', meals });
      // Gleiche Mengen in der neuen Woche sollen nicht schon abgehakt sein
      this.shop({ ...this.shop.peek(), checked: [] }); done?.();
    });
  },
  /** Eine Mahlzeit gegen einen anderen Vorschlag tauschen oder eine Lücke im Plan füllen */
  swap(day, kind, kcal = null) {
    return this.run(`${day}.${kind.toLowerCase()}`, async () => {
      const w = this.week.peek(); if (!w) return;
      const r = await this.ask({ mode: 'swap', day, meal: kind.toLowerCase(), ...(kcal == null ? {} : { target: Math.trunc(kcal) }), ...this.common({ ...this.prefs.peek(), people: w.people }), have: [...new Set(w.meals.map(m => m.title))], pantry: this.items(w, this.recipes.peek()).map(i => i.name) });
      const m = this.meal(r.meal), now = this.week.peek(); if (now?.start !== w.start) return;
      this.week({ ...now, meals: [...now.meals.filter(x => !(x.day === m.day && x.meal === m.meal)), m].sort((a, b) => a.day - b.day || MEAL_KEYS.indexOf(mealKind(a.meal)) - MEAL_KEYS.indexOf(mealKind(b.meal))) });
    });
  },
  // ---- Rezepte
  /** Neues Rezept: Die Zutaten stehen gleich auf der Einkaufsliste */
  addRecipe(r) { this.recipes([r, ...this.recipes.peek()]); if (r.onList) this.uncheck(r); },
  setRecipe(r) { const l = this.recipes.peek(), old = l.find(x => x.id === r.id); if (!old) return; this.recipes(l.map(x => x.id === r.id ? r : x)); if (r.onList && !old.onList) this.uncheck(r); },
  removeRecipe(r) { this.recipes(this.recipes.peek().filter(x => x.id !== r.id)); },
  /** Kommt ein Rezept auf die Liste, braucht man seine Zutaten wieder, auch wenn sie schon einmal abgehakt waren */
  uncheck(r) { const n = new Set(r.ingredients.map(i => this.stem(i.name))), s = this.shop.peek(); this.shop({ ...s, checked: s.checked.filter(k => !n.has(this.stem(k.split('|')[0]))) }); },
  /** Rezept aus dem Wochenplan behalten. Auf der Liste stehen die Zutaten dort schon. */
  keep(m, people) { this.addRecipe(Recipes.of(m, people, false)); },
  /** Ein einzelnes Rezept nach Wunsch von der KI, mit den eingestellten Vorlieben */
  askRecipe(wish, kind, people, done) {
    return this.run('recipe', async () => {
      const p = this.prefs.peek(), r = await this.ask({ mode: 'swap', day: 0, meal: kind.toLowerCase(), ...this.common({ ...p, people, note: (wish.trim() || p.note).slice(0, 300) }), have: [...new Set(this.recipes.peek().map(x => x.title))].slice(0, 40), pantry: this.items(this.week.peek(), this.recipes.peek()).slice(0, 80).map(i => i.name) });
      const m = this.meal(r.meal), n = Recipes.of(m, people, true); this.addRecipe(n); done?.(n);
    });
  },
  // ---- Tagebuch
  day: (w, i) => Day.add(w.start, i),
  /** Heutiger Tag im Plan oder null, wenn der Plan heute nicht gilt */
  todayIndex(w) { const i = Day.between(w.start, Date.now()); return i >= 0 && i < 7 ? i : null; },
  /** Als gegessen ins Ernährungstagebuch eintragen oder wieder herausnehmen */
  toggleEaten(m) {
    const w = this.week.peek(); if (!w) return; const old = m.eaten && Food.foods.peek().find(f => f.id === m.eaten); let id = null;
    if (old) Food.remove(old); else { const d = this.day(w, m.day), f = 100 / Math.max(1, m.grams), k = mealKind(m.meal); id = uuid(); Food.add({ id, date: Day.isToday(d) ? Date.now() : Day.at(d, { BREAKFAST: 8, LUNCH: 12, DINNER: 19, SNACK: 16 }[k], 0), meal: k, name: m.title, grams: m.grams, kcal100: m.kcal * f, protein100: m.protein * f, carbs100: m.carbs * f, fat100: m.fat * f }); }
    this.week({ ...w, meals: w.meals.map(x => x.day === m.day && x.meal === m.meal ? { ...x, eaten: id } : x) });
  },
  /** Gericht auf einen anderen Tag legen; steht dort schon eins zur selben Mahlzeit, tauschen beide. Die Einkaufsliste bleibt gleich. */
  move(m, day) { const w = this.week.peek(); if (!w || m.day === day) return; const is = (x, d) => x.day === d && mealKind(x.meal) === mealKind(m.meal); this.week({ ...w, meals: w.meals.map(x => is(x, m.day) ? { ...x, day } : is(x, day) ? { ...x, day: m.day } : x).sort((a, b) => a.day - b.day || MEAL_KEYS.indexOf(mealKind(a.meal)) - MEAL_KEYS.indexOf(mealKind(b.meal))) }); },
  /** Eine Portion eines Rezepts ins Tagebuch; liefert den Eintrag */
  eatRecipe(r, meal) { const p = Everyday.portion(r); Food.addProduct(p, p.grams, meal, Date.now()); return Food.foods.peek().at(-1); },
  /** Im Tagebuch gelöscht zählt nicht mehr als gegessen */
  isEaten: (m, foods) => m.eaten != null && foods.some(f => f.id === m.eaten),
  // ---- Einkaufsliste
  /** Ist die Woche vorbei, kauft niemand mehr dafür ein */
  current: (w, today = Day.today()) => w && today <= Day.add(w.start, 6) ? w : null,
  num(v) { const r = Math.round(v * 10) / 10; return r % 1 ? r.toFixed(1).replace('.', ',') : String(r); },
  amount(v, unit) { return v <= 0 ? '' /* ohne Angabe, z. B. Salz */ : unit === 'g' && v >= 1000 ? this.num(v / 1000) + ' kg' : unit === 'ml' && v >= 1000 ? this.num(v / 1000) + ' l' : unit === 'g' || unit === 'ml' ? `${Math.max(1, Math.round(v))} ${unit}` : `${this.num(v)} ${RecipeText.unit(unit, v)}`; },
  /** „Zwiebeln“ und „Zwiebel“ gehören in eine Zeile */
  stem(name) { const s = name.trim().toLowerCase(); return s.length > 4 ? s.replace(/n$/, '') : s === 'eier' ? 'ei' : s; },
  key: i => `${i.name.toLowerCase()}|${i.amount}`,
  /** Alle Zutaten des Plans und der Rezepte auf der Liste zusammengezählt, sortiert nach Regal */
  items(w, r = []) {
    const cat = c => this.CATS.findIndex(x => x[0] === c);
    return [...by([...(w?.meals || []).flatMap(m => m.ingredients), ...r.filter(x => x.onList).flatMap(Recipes.scaled)], i => this.stem(i.name)).values()].map(l => {
      const parts = [...by(l, i => i.unit)].map(([u, x]) => { const v = sum(x, i => i.amount); return this.amount(RecipeText.WHOLE.has(u) ? Math.ceil(v - .01) : v, u); }).filter(Boolean);
      return { name: l[0].name.trim(), amount: parts.join(' + '), cat: cat(l[0].cat) >= 0 ? l[0].cat : 'sonst' };
    }).sort((a, b) => cat(a.cat) - cat(b.cat) || (a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1));
  },
  open(w, s, r) { return this.rows(w, s, r).filter(x => !x.done).length; },
  check(i) { const s = this.shop.peek(), k = this.key(i); this.shop({ ...s, checked: s.checked.includes(k) ? s.checked.filter(x => x !== k) : [...s.checked, k] }); },
  own(f) { const s = this.shop.peek(); this.shop({ ...s, own: f(s.own) }); },
  checkOwn(o) { this.own(l => l.map(x => x.id === o.id ? { ...x, done: !x.done } : x)); },
  addOwn(t) { const s = t.trim().slice(0, 80); if (s) this.own(l => [...l, { id: uuid(), name: s, done: false }]); },
  removeOwn(o) { this.own(l => l.filter(x => x.id !== o.id)); },
  /** Eigene Liste als Zeilen: erst die Zutaten aus Plan und Rezepten, dann von Hand Geschriebenes. item und own sagen, woher die Zeile kommt. */
  rows(w, s, r) { return [...this.items(this.current(w), r).map(i => ({ id: this.key(i), name: i.name, amount: i.amount, done: s.checked.includes(this.key(i)), cat: i.cat, item: i })), ...s.own.map(o => ({ id: o.id, name: o.name, amount: '', done: o.done, cat: RecipeText.shelf(Everyday.entry(o.name).name), own: o }))]; },
  /** Getipptes auf die Liste, auch mehreres auf einmal. Doppeltes kommt nicht dazu, Abgehaktes ist wieder offen. Liefert, was passiert ist (alltag.js). */
  addText(text) {
    const t = Everyday.take(text, this.rows(this.week.peek(), this.shop.peek(), this.recipes.peek()).map(x => ({ ...x, own: !!x.own })));
    if (t.add.length || t.open.length) this.own(l => [...l.filter(o => !t.drop.includes(o.id)).map(o => t.open.includes(o.id) ? { ...o, done: false } : o), ...t.add.map(name => ({ id: uuid(), name, done: false }))]);
    if (t.add.length) this.often(Everyday.bought(this.often.peek(), t.add, Date.now())); return t;
  },
  /** Was noch offen ist, als Text zum Verschicken, nach Regalen wie auf der Seite */
  shareText(w, s, r) { return ['Einkaufsliste', ...Everyday.shelves(Everyday.lines(this.rows(w, s, r).filter(x => !x.done))).flatMap(([title, l]) => ['\n' + title, ...l.map(x => `- ${x.name}${x.amount ? ', ' + x.amount : ''}`)])].join('\n'); },
};
// ------------------------------------------------------------ Zutaten für die Zentrale
/** Hochgeladen werden nur Zutat, Menge und Tag, und nur mit eingeschaltetem Schalter. Die Zentrale liest die Zeile mit dem Verknüpfungs-Code. */
const MealShare = {
  TABLE: '/rest/v1/meal_shopping', UNITS: new Set(['g', 'ml', 'Stück', 'EL', 'TL']), m: pref('mealshare', {}), queue: Promise.resolve(),
  put(k, v) { const m = { ...this.m.peek() }; if (v === undefined) delete m[k]; else m[k] = v; this.m(m); },
  /** Schalter, gilt je Konto */
  on() { const s = Cloud.session(); return !!s && !!this.m()['on_' + s.userId]; },
  set(v) { if (Cloud.me) this.put('on_' + Cloud.me, v); },
  init() { if (DEMO) return; let t; onOff(() => clearTimeout(t)); effect(() => { MealPlans.week(); MealPlans.shop(); MealPlans.recipes(); this.on(); clearTimeout(t); t = setTimeout(() => this.sync(), 2000); /* mehrere Haken kurz hintereinander gehen zusammen raus */ }); },
  lock(f) { const p = this.queue.then(f, f); this.queue = p.catch(() => { }); return p; },
  /** Den Stand auf dem Server angleichen. Was nicht klappt, holt der nächste Aufruf nach. */
  sync() {
    return this.lock(async () => {
      const uid = Cloud.me; if (!uid || DEMO) return; const m = this.m.peek(), sent = m['sent_' + uid], w = MealPlans.week.peek(), want = w && m['on_' + uid] ? this.payload(w, MealPlans.shop.peek(), MealPlans.recipes.peek()) : undefined, text = want && JSON.stringify(want);
      if (text === sent) return;
      try {
        if (!want) return await this.remove(uid);
        // Vor dem Senden merken, dass dort etwas liegen kann: Geht nur die Antwort verloren, wird später trotzdem gelöscht
        if (sent === undefined) this.put('sent_' + uid, '');
        await Cloud.request(this.TABLE + '?on_conflict=user_id', 'POST', want, { headers: UPSERT }); this.put('sent_' + uid, text);
      } catch { }
    });
  },
  /** Schalter aus und Zeile sofort löschen, auch wenn sie von einem anderen Gerät stammt. Ohne Netz wird das Löschen nachgeholt. */
  stop() { const uid = Cloud.me; if (!uid) return Promise.resolve(); this.set(false); return this.lock(async () => { if (this.m.peek()['sent_' + uid] === undefined) this.put('sent_' + uid, ''); await this.remove(uid); }); },
  async remove(uid) { await Cloud.request(`${this.TABLE}?user_id=eq.${uid}`, 'DELETE'); this.put('sent_' + uid, undefined); },
  /** Eine Zeile je Zutat und Mahlzeit. Was auf der Einkaufsliste abgehakt ist, fehlt. */
  payload(w, s, r) {
    const done = new Set(MealPlans.items(w, r).filter(i => s.checked.includes(MealPlans.key(i))).map(i => MealPlans.stem(i.name)));
    return { von: Day.key(w.start), tage: 7, items: w.meals.flatMap(m => m.ingredients.map(i => [m.day, i])).filter(([, i]) => i.amount > 0 && this.UNITS.has(i.unit) && !done.has(MealPlans.stem(i.name))).slice(0, 600).map(([d, i]) => ({ tag: Day.key(MealPlans.day(w, d)), name: i.name.trim(), amount: Math.round(i.amount * 100) / 100, unit: i.unit })) };
  },
};
