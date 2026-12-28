/* Essen als Satz eintragen: „Zwei Brötchen mit Käse und ein Kaffee“. Verstanden wird der Satz hier im Browser (food-speech.js).
   Ein eigenes Mikrofon hat die Web-Seite nicht: Die Spracherkennung der Browser läuft meist über fremde Server. Das Mikrofon der Handy-Tastatur geht trotzdem. */
'use strict';
const SENTENCE_FOOD = 'Zwei Brötchen mit Käse und ein Kaffee';
const FoodList = { rows: null, get() { return this.rows ??= fetch('data/lebensmittel.json').then(r => { if (!r.ok) throw Error(r.status); return r.json(); }).catch(e => { this.rows = null; throw e; }); } };
/** Schon Eingetragenes geht vor, mit seinen Nährwerten und der letzten Menge */
const ownFoods = () => { const s = new Set(); return [...Food.foods.peek()].sort((a, b) => b.date - a.date).filter(f => !s.has(f.name) && s.add(f.name)).slice(0, 300).map(f => ({ name: f.name, grams: f.grams, kcal: f.kcal100, protein: f.protein100, carbs: f.carbs100, fat: f.fat100, ...Nutri.of(f), barcode: f.barcode })); };
/** „2 Scheiben, 100 g“; krumme Zahlen nach einer Änderung in Gramm weglassen */
const spokenAmount = x => { const g = `${fmtGrams(x.grams)} ${x.drink ? 'ml' : 'g'}`, n = x.step > 0 ? Math.round(x.grams / x.step * 4) / 4 : 0; return x.unit && n > 0 && Math.abs(n * x.step - x.grams) <= .5 ? `${nf(n, n % 1 ? n * 2 % 1 ? 2 : 1 : 0)} ${FoodSpeech.unitName(x.unit, n)}, ${g}` : g; };

function FoodSentence(o) {
  const day = o?.day ?? Day.today(), fs = sig(null), err = sig(''), hint = sig(''), said = sig(''), items = sig([]), lost = sig([]); let nr = 0;
  FoodList.get().then(r => fs(new FoodSpeech(r, ownFoods())), () => err('Die Lebensmittelliste konnte nicht geladen werden. Prüfe die Internetverbindung und öffne die Seite noch einmal.'));
  const dayOf = x => x.daysAgo == null ? Day.start(day) : Day.add(Day.today(), -x.daysAgo), change = (x, v) => items(items.peek().flatMap(y => y === x ? v ? [v] : [] : [y]));
  const add = () => {
    const t = field.value.trim(); if (!t || !fs.peek()) return; const r = fs.peek().parse(t); if (!r.items.length && !r.unknown.length) return hint('Darin habe ich kein Lebensmittel gefunden.');
    // Ohne Angabe im Satz: die Mahlzeit, die schon auf der Liste steht, sonst die geöffnete oder die passende zur Uhrzeit
    const have = [...new Set(items.peek().map(x => x.meal))], meal = have.length === 1 ? have[0] : o?.meal || mealNow(), full = x => ({ ...x, id: ++nr, meal: x.meal || meal });
    items([...items.peek(), ...r.items.map(full)]); lost([...lost.peek(), ...r.unknown.map(full)]); said(t); hint(''); field.value = ''; ready(false);
  };
  const ready = sig(false), field = Field(SENTENCE_FOOD, { label: 'Was hast du gegessen?', area: true, max: 1000, oninput: v => { ready(!!v.trim()); hint(''); } });
  field.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); add(); } });
  const save = () => {
    const l = items.peek(), foods = Food.foods.peek(), water = Food.water.peek(); for (const x of l) x.water ? Food.addWater(x.grams, dayOf(x)) : Food.addProduct(x, x.grams, x.meal, dayOf(x));
    const mine = new Set(Food.foods.peek().filter(f => !foods.includes(f)).map(f => f.id)), drunk = new Set(Food.water.peek().filter(w => !water.includes(w)));
    FoodUi.day(dayOf(l[0])); Nav.back(); undoable(l.length === 1 ? FoodSpeech.plain(l[0].name) + ' eingetragen' : `${l.length} Einträge gespeichert`, () => { Food.foods(Food.foods.peek().filter(f => !mine.has(f.id))); Food.water(Food.water.peek().filter(w => !drunk.has(w))); });
  };
  const line = x => {
    // Schrittweite: ein Stück, eine Scheibe …, sonst glatte Gramm
    const step = x.step > 0 ? x.step : x.grams < 30 ? 5 : x.grams < 100 ? 10 : 50, last = x.grams - step < .5, set = g => change(x, { ...x, grams: FoodSpeech.round(Math.min(9999, g)) });
    return h('div.spoken', h('button', { 'aria-label': `${x.name}, ${spokenAmount(x)}, ändern`, onclick: () => spokenDialog(x, v => change(x, v), () => pickFood(FoodSpeech.plain(x.name), fs.peek(), v => change(x, { ...v, id: x.id, meal: x.meal, daysAgo: x.daysAgo, ...(x.drink === v.drink ? { grams: x.grams, step: x.unit === v.unit ? x.step : 0, unit: x.unit === v.unit ? x.unit : '' } : {}) }))), type: 'button' },
      h('b', x.name), h('small.dim', spokenAmount(x) + (x.water ? ', zählt zur Trinkmenge' : ` · ${nf(x.kcal * x.grams / 100)} kcal`)), x.likeName ? h('small.amber', 'Gerechnet wie ' + x.likeName) : null, x.heard ? h('small.amber', `Geschrieben: „${x.heard}“`) : null),
      h('button.addbtn.quiet', { 'aria-label': x.name + (last ? ' entfernen' : ': weniger'), onclick: () => last ? change(x, null) : set(x.grams - step), type: 'button' }, icon(last ? 'close' : 'remove', 22)), h('button.addbtn.quiet', { 'aria-label': x.name + ': mehr', onclick: () => set(x.grams + step), type: 'button' }, icon('add', 22)));
  };
  const groups = () => {
    const g = new Map(); for (const x of items()) { const k = dayOf(x) + x.meal; g.set(k, [...(g.get(k) || []), x]); } const all = [...g.values()], dated = all.some(l => !Day.isToday(dayOf(l[0])));
    return all.map(l => { const d = dayOf(l[0]), eat = l.filter(x => !x.water), m = Object.keys(MEALS); return [dated ? Sect(Day.isToday(d) ? 'Heute' : Day.same(d, Day.add(Day.today(), -1)) ? 'Gestern' : fDay(d)) : null, eat.length ? Segmented(Object.values(MEALS), m.indexOf(l[0].meal), i => items(items.peek().map(x => l.includes(x) ? { ...x, meal: m[i] } : x))) : null,
      Panel(l.map(line), eat.length > 1 ? Row(h('span.dim.grow', 'Zusammen'), h('b.t17', nf(sum(eat, x => x.kcal * x.grams / 100)) + ' kcal')) : null)]; });
  };
  // Der Satz kommt schon aus der Suche
  if (o?.text) { field.value = o.text; ready(true); effect(() => { if (fs() && field.value === o.text) untrack(add); }); }
  setTimeout(() => { if (field.isConnected && matchMedia('(pointer:fine)').matches) field.focus({ preventScroll: true }); }, 60);
  return [Panel(h('b.t17', 'Schreib einfach, was du gegessen hast'), field, () => Btn(items().length || lost().length ? 'Dazu nehmen' : 'Weiter', add, { filled: !items().length && !lost().length, disabled: !ready() || !fs() }), () => err() || hint() ? h('p.body.amber', { role: 'status' }, err() || hint()) : said() ? h('p.body', { role: 'status' }, `Verstanden: „${said()}“`) : P('Tipp: Auf dem Handy kannst du auch das Mikrofon deiner Tastatur benutzen.')),
    groups, () => lost().map(u => Panel(Row(h('span.grow', h('b.t17', `„${u.name}“`), h('small.amber', { style: 'display:block' }, 'Kenne ich nicht, wird nicht eingetragen')), h('div.inrow', Btn('Suchen', () => pickFood(u.name, fs.peek(), v => { lost(lost.peek().filter(y => y !== u)); items([...items.peek(), { ...v, id: ++nr, meal: u.meal, daysAgo: u.daysAgo, grams: u.grams > 0 ? u.grams : v.grams * (u.count || 1) }]); }), { active: true })), h('button.x', { 'aria-label': u.name + ' weglassen', onclick: () => lost(lost.peek().filter(y => y !== u)), type: 'button', style: 'margin:0' }, icon('close', 18))))),
    () => { const n = items().length; return [n ? Btn(n === 1 ? 'Eintragen' : `Alle ${n} eintragen`, save, { filled: true }) : null, n || lost().length ? Btn('Liste leeren', () => { const a = items.peek(), b = lost.peek(); items([]); lost([]); said(''); undoable('Liste geleert', () => { items(a); lost(b); }); }) : null]; },
    P('Der Satz bleibt in diesem Browser. Gespeichert wird nur, was du einträgst. Nährwerte und Portionen sind Durchschnittswerte.')];
}
/** Menge genau eingeben, anderes Lebensmittel nehmen oder entfernen */
function spokenDialog(x, done, other) {
  dialog(FoodSpeech.plain(x.name), close => {
    const ml = x.drink ? 'ml' : 'g', g = sig(x.grams), ok = () => { if (okGrams(g.peek())) { close(); done({ ...x, grams: g.peek() }); } }, gi = Field(x.drink ? 'Milliliter' : 'Gramm', { num: true, value: String(x.grams).replace('.', ','), oninput: v => g(num(v) || 0), ondone: ok });
    return [x.water ? null : h('small.dim', `Pro 100 ${ml}: ${nf(x.kcal)} kcal`), h('div.inrow', gi, h('b.t18', () => ml + (x.water ? '' : ` = ${nf(x.kcal * g() / 100)} kcal`))), Btn('Anderes Lebensmittel', () => { close(); other(); }, { icon: 'search' }), Btn('Entfernen', () => { close(); done(null); }), () => Btn('Übernehmen', ok, { filled: true, disabled: !okGrams(g()) })];
  });
}
/** Sucht erst in der Liste im Browser, auf Wunsch auch bei Open Food Facts */
function pickFood(start, fs, pick) {
  dialog('Lebensmittel suchen', close => {
    const q = sig(start), web = sig(null), busy = sig(false), note = sig(''), row = (name, kcal, v) => h('button.exrow', { onclick: () => { close(); pick(v); }, type: 'button' }, h('span.grow', name), h('small.dim', nf(kcal) + ' kcal'));
    const go = async () => { const t = q.peek().trim(); if (t.length < 2 || busy.peek()) return; busy(true); note(''); try { const l = await Food.search(t); web(l); if (!l.length) note('Nichts gefunden.'); } catch (e) { note(navigator.onLine === false ? 'Keine Internetverbindung.' : e.name === 'TypeError' ? 'Open Food Facts ist gerade nicht erreichbar.' : e.message); } finally { busy(false); } };
    return [Field('Name', { value: start, max: 80, oninput: v => { q(v); web(null); note(''); } }), () => { const l = fs.find(q(), 8); return h('div.picklist', l.map(f => row(f.name, f.kcal, fs.item(f))), !l.length && !web() && q().trim() ? P('In der eigenen Liste steht das nicht.') : null, web()?.length ? [L2('Aus dem Internet'), web().map(p => row(p.name, p.kcal, { ...p, grams: 100, drink: false, water: false, step: 0, unit: '', likeName: '', heard: '' }))] : null); },
      () => note() ? P(note(), 'amber') : null, () => Btn(busy() ? 'Suche läuft …' : 'Im Internet suchen', go, { icon: 'search', disabled: busy() || q().trim().length < 2 }), P('Dabei geht nur dieses Suchwort an Open Food Facts.')];
  });
}
