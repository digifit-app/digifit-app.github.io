/* Essen eintragen und Einkaufen im Alltag: eine Suche für alles, übliche Portionen, Regale, doppelte Einträge, was man oft kauft.
   Die Regeln müssen auf Android (fitness/Everyday.kt), iPhone (Fitness/Everyday.swift) und hier gleich bleiben, Testfälle: essen-einkauf/testfaelle.json */
'use strict';
const Everyday = {
  // ------------------------------------------------------------ Einkaufsliste: schreiben
  /** „Milch, Brot, 2 Eier“ sind drei Einträge. Ein „und“ trennt nur einfache Wörter: „Brot und Butter“, aber nicht „Eis mit Sahne und Soße“. „Reis, 80 g“ ist einer. */
  split(text) {
    const simple = p => (RecipeText.ingredient(p)?.name || p).split(' ').length === 1, out = [];
    for (const raw of String(text).split(/[;\n]|,(?!\d)/)) { const t = raw.replace(/^[-•*–\s]+/, '').trim(); if (!t) continue; const p = t.split(/\s+und\s+/i).filter(Boolean); if (out.length && this.isAmount(t)) out.push(`${t} ${out.pop()}`); else out.push(...(p.length > 1 && p.every(simple) ? p : [t])); }
    return out.map(t => cap1(t.trim().slice(0, 80).trim())).filter(t => /[\p{L}\p{N}]/u.test(t)).slice(0, 30);
  },
  /** Nur eine Menge, zum Beispiel „80 g“ oder „2“ */
  isAmount(t) { const m = /^[\d.,½¼¾]+\s*(\p{L}*)\.?$/u.exec(t); return !!m && (!m[1] || !!RecipeText.UNITS[m[1].toLowerCase()]); },
  /** „2 l Milch“ und „Milch, 2 l“ → Milch und „2 l“, „Milch“ → Milch und '' */
  entry(text) { const at = text.lastIndexOf(', '), t = at > 0 && this.isAmount(text.slice(at + 2).trim()) ? `${text.slice(at + 2).trim()} ${text.slice(0, at)}` : text, i = RecipeText.ingredient(t); return i ? { name: i.name, amount: MealPlans.amount(i.amount, i.unit) } : { name: text.trim(), amount: '' }; },
  /** Wie der getippte Text auf die Liste kommt. rows: [{ id, name, amount, done, own }], own = von Hand geschrieben, der Rest kommt aus Plan und Rezepten.
      add: neu dazu, open: war abgehakt und wird wieder gebraucht, drop: alte Zeile mit anderer Menge, have: steht schon da */
  take(text, rows) {
    const out = { add: [], open: [], drop: [], have: [] }, all = rows.map(r => ({ ...r, ...(r.own ? this.entry(r.name) : { name: r.name, amount: r.amount }) })).map(r => ({ ...r, stem: MealPlans.stem(r.name) }));
    for (const t of this.split(text)) {
      const e = this.entry(t), stem = MealPlans.stem(e.name), same = all.filter(r => r.stem === stem), own = same.filter(r => r.own), live = own.find(r => !r.done);
      if ((live && (!e.amount || live.amount === e.amount)) || (!e.amount && same.some(r => !r.done))) { if (!out.add.includes(t)) out.have.push(e.name); continue; }
      const old = own.find(r => r.done && r.amount === e.amount); if (!live && old) { old.done = false; out.open.push(old.id); continue; }
      if (live) { all.splice(all.indexOf(live), 1); if (live.fresh) out.add.splice(out.add.indexOf(live.text), 1); else out.drop.push(live.id); }
      out.add.push(t); all.push({ ...e, stem, own: true, done: false, fresh: true, text: t });
    } return out;
  },
  /** Kurze Antwort, wenn etwas schon draufstand. '' = nichts zu sagen */
  said: r => r.have.length ? 'Schon auf der Liste: ' + FamilyRules.names([...new Set(r.have)]) : '',
  // ------------------------------------------------------------ Einkaufsliste: Regale
  /** Reihenfolge wie beim Gang durch den Markt */
  AISLES: [['obst', 'Obst und Gemüse'], ['brot', 'Brot'], ['kuehl', 'Kühlregal'], ['fleisch', 'Fleisch und Fisch'], ['vorrat', 'Nudeln, Reis, Vorrat'], ['gewuerz', 'Öl, Gewürze, Soßen'], ['tk', 'Tiefkühl'], ['getr', 'Getränke'], ['haus', 'Haushalt und Drogerie'], ['sonst', 'Sonstiges']],
  HOUSE: 'klopapier toilettenpapier küchenrolle küchenpapier küchentücher haushaltsrolle taschentuch taschentücher serviette spülmittel spülmaschine spültab spülung geschirrspül waschmittel weichspüler müllbeutel müllsack müllsäcke mülltüte gefrierbeutel frischhaltefolie alufolie backpapier schwamm schwämme shampoo duschgel seife zahnpasta zahncreme zahnbürste zahnseide mundwasser deoroller deospray rasierer rasierklingen rasierschaum windel feuchttücher tampon slipeinlage wattepad wattestäbchen batterie glühbirne kerze teelicht streichhölzer putzmittel putzlappen reiniger entkalker katzenfutter hundefutter tierfutter katzenstreu pflaster sonnencreme handcreme bodylotion haargel haarspray blumenerde geschenkpapier'.split(' '),
  HOUSE_WORDS: new Set('deo binden damenbinden watte tempos zewa kaffeefilter'.split(' ')),
  DRINKS: new Set('wasser sprudel selters mineralwasser saft limo limonade cola fanta sprite spezi bier biere radler wein weine sekt prosecco champagner schorle tee kaffee espresso cappuccino smoothie smoothies eistee kakaogetränk energydrink tonic ale rum gin wodka whisky likör säfte getränke teebeutel kaffeebohnen kaffeepulver kaffeepads kaffeekapseln'.split(' ')),
  DRINK_ENDS: ['wasser', 'saft', 'säfte', 'schorle', 'limonade', 'limo', 'cola', 'bier', 'wein', 'sekt', 'tee', 'kaffee', 'nektar', 'drink', 'drinks', 'smoothie', 'likör', 'espresso'],
  /** Enden so, stehen aber nicht bei den Getränken */
  NO_DRINK: new Set('zitronensaft limettensaft rosenwasser schwein kochwein kokoswasser'.split(' ')),
  /** Hier führt das Regal der Zutat in die Irre: „Weintrauben“ sind kein Wein, „Fischstäbchen“ liegen im Tiefkühler */
  FIRST: [['obst', ['weintraube']], ['tk', ['fischstäbchen', 'tiefkühl', 'tk-']], ['vorrat', ['chips', 'kartoffelpüree', 'marmelade', 'konfitüre']], ['fleisch', ['schwein']]],
  /** Was in den Zutaten-Regalen fehlt, weil es kaum in Rezepten steht: Wortanfänge */
  MORE: [['tk', 'eiscreme speiseeis vanilleeis schokoeis pommes pizza'], ['vorrat', 'keks cornflakes nutella gummibär bonbon kaugummi zwieback cracker popcorn salzstangen süßigkeit dose puddingpulver'], ['obst', 'birne traube kiwi mango ananas melone wassermelone pfirsich nektarine aprikose pflaume kirsche mandarine clementine radieschen fenchel rote gemüse obst kresse rosenkohl mangold rettich feige granatapfel papaya'], ['kuehl', 'pudding hummus aufstrich margarine'], ['fleisch', 'aufschnitt frikadelle bratwürst mett steak schnitzel'], ['brot', 'croissant kuchen brezel laugen semmel']].map(([c, w]) => [c, w.split(' ')]),
  /** Regal zum Anzeigen. cat ist das Regal der Zutat, wie es Plan, Rezepte und die Familienliste kennen. */
  aisle(name, cat) {
    const n = name.toLowerCase(), words = l => l.split(/[^a-zäöüßéè]+/).filter(Boolean), w = words(n), head = words(n.split(/\s(?:in|im|mit|aus|ohne|zum|zur|für|von|vom)\s/)[0]);
    if (this.HOUSE.some(x => n.includes(x)) || w.some(x => this.HOUSE_WORDS.has(x))) return 'haus';
    if (head.some(x => !this.NO_DRINK.has(x) && (this.DRINKS.has(x) || this.DRINK_ENDS.some(e => x.endsWith(e))))) return 'getr';
    const first = this.FIRST.find(([, l]) => l.some(x => n.includes(x))); if (first) return first[0];
    if (cat !== 'sonst' && this.AISLES.some(a => a[0] === cat)) return cat;
    if (w.includes('eis')) return 'tk'; return this.MORE.find(([, l]) => l.some(p => w.some(x => x.startsWith(p))))?.[0] || 'sonst';
  },
  /** Zeilen mit Regal und Name zum Sortieren: rows [{ id, name, amount, cat }] */
  lines(rows) { return rows.map(r => { const n = r.amount ? r.name : this.entry(r.name).name; return { ...r, sort: n, aisle: this.aisle(n, r.cat) }; }); },
  /** In Regale sortiert, leere fallen weg: [[Name des Regals, Zeilen]] */
  shelves(lines) { return this.AISLES.map(([id, title]) => [title, lines.filter(r => r.aisle === id).sort((a, b) => a.sort.localeCompare(b.sort, 'de') || (a.id < b.id ? -1 : 1))]).filter(x => x[1].length); },
  // ------------------------------------------------------------ Kaufst du oft
  /** often: [{ name, n, last }], last = Zeitpunkt. names: was gerade von Hand auf die Liste kam */
  bought(often, names, now) {
    let l = often; for (const t of names) { const { name } = this.entry(t), k = MealPlans.stem(name), old = l.find(x => MealPlans.stem(x.name) === k); l = old ? l.map(x => x === old ? { ...x, n: x.n + 1, last: now } : x) : [...l, { name, n: 1, last: now }]; }
    return l.length > 200 ? [...l].sort((a, b) => b.last - a.last).slice(0, 200) : l;
  },
  /** Doch nicht gebraucht, zum Beispiel vertippt: zählt nicht */
  unbought(often, text) { const k = MealPlans.stem(this.entry(text).name); return often.map(x => MealPlans.stem(x.name) === k ? { ...x, n: x.n - 1 } : x).filter(x => x.n > 0); },
  /** Mindestens zweimal gekauft, in den letzten vier Monaten, steht nicht auf der Liste und ist nicht mehr im Vorrat */
  suggest(often, onList, atHome, now, max = 8) {
    const no = new Set([...onList, ...atHome].map(x => MealPlans.stem(this.entry(x).name)));
    return often.filter(x => x.n >= 2 && now - x.last < 120 * DAY && !no.has(MealPlans.stem(x.name))).sort((a, b) => b.n - a.n || b.last - a.last).slice(0, max).map(x => x.name);
  },
  // ------------------------------------------------------------ Essen: eine Suche für alles
  flat: s => FoodSpeech.fold(s).replace(/[^\p{L}\p{N}]/gu, ''),
  /** Wie gut ein Name passt: 0 fängt so an, 1 ein Wort fängt so an, 2 steckt drin, 9 gar nicht */
  rank(name, q) { return this.flat(name).startsWith(q) ? 0 : FoodSpeech.fold(name).split(/[^\p{L}\p{N}]+/u).some(w => w.startsWith(q)) ? 1 : q.length > 2 && this.flat(name).includes(q) ? 2 : 9; },
  /** Barcode, wenn nur Ziffern dastehen: 8 bis 14 Stück */
  code(q) { const c = q.replace(/[\s-]/g, ''); return /^\d{8,14}$/.test(c) ? c : ''; },
  /** Treffer beim Tippen: erst was man schon gegessen hat, dann die Liste, das genaue Wort zuerst. Steht nichts davon da, aber der Text nennt ein Lebensmittel mit Menge („zwei Eier“), kommt das.
      own: [{ name, grams, kcal, … }], fs: FoodSpeech. Ergebnis: { rows, sentence }; sentence = der Text nennt mehrere Sachen, zum Beispiel „Käsebrot und Kaffee“ */
  search(text, own, fs, max = 12) {
    const q = this.flat(text), k = FoodSpeech.key(text); if (q.length < 2 || this.code(text)) return { rows: [], sentence: false };
    const mine = own.map(f => [f, this.rank(f.name, q)]).filter(x => x[1] < 9).sort((a, b) => a[1] - b[1]).slice(0, 5).map(x => ({ ...this.item(x[0], fs), own: true })), have = new Set(mine.map(f => FoodSpeech.key(f.name)));
    const exact = fs.index.get(k), list = [...(exact ? [exact] : []), ...fs.find(text, max).filter(f => f !== exact)].filter(f => !have.has(FoodSpeech.key(f.name)));
    const rows = [...mine, ...list.map(f => ({ ...this.slice(fs.item(f)), own: false }))].slice(0, max), said = fs.parse(text).items;
    return said.length > 1 ? { rows, sentence: true } : { rows: rows.length ? rows : said.map(x => ({ ...x, own: false })), sentence: false };
  },
  /** Von Brot isst man Scheiben, keine Stücke */
  slice(x) { return x.unit === 'st' && /(brot|toast)$/.test(FoodSpeech.fold(FoodSpeech.plain(x.name))) && !/(fladen|franz)brot$/.test(FoodSpeech.fold(FoodSpeech.plain(x.name))) ? { ...x, unit: 'sc' } : x; },
  /** Schon Gegessenes mit der letzten Menge; steht es in der Liste, kennt die App auch Stück und Scheibe */
  item(o, fs) { const k = FoodSpeech.key(o.name), x = fs?.foods.find(y => FoodSpeech.key(y.name) === k), i = x && fs.item(x), f = FoodSpeech.fill(o, x); return this.slice({ name: f.name, grams: f.grams, kcal: f.kcal, protein: f.protein, carbs: f.carbs, fat: f.fat, ...Nutri.part(f), barcode: f.barcode || null, serving: f.serving || 0, pack: f.pack || 0, drink: !!i?.drink, water: false, step: f.step || i?.step || 0, unit: f.unit || i?.unit || '', likeName: '', heard: '' }); },
  // ------------------------------------------------------------ Essen: übliche Mengen
  /** Vorschläge zum Antippen: [[Text, Menge]], höchstens vier. Stück und Scheibe aus der Liste, sonst Portion und Packung vom Produkt, sonst glatte Mengen ohne Text */
  portions(f) {
    const out = [], put = (t, v) => { v = FoodSpeech.round(v); if (v > 0 && v < 5000 && out.length < 4 && !out.some(x => x[1] === v)) out.push([t, v]); };
    if (f.step > 0 && f.unit) for (const n of f.step < 100 ? [1, 2, 3, 4] : [.5, 1, 2, 3]) put(`${n === .5 ? '½' : n} ${FoodSpeech.unitName(f.unit, n)}`, f.step * n);
    else if (f.step > 0) for (const n of [1, 2]) put('', f.step * n);
    if (f.serving > 0) { put('1 Portion', f.serving); put('2 Portionen', f.serving * 2); }
    if (f.pack > f.serving && f.pack <= 1500) { put('Ganze Packung', f.pack); put('Halbe Packung', f.pack / 2); }
    for (const v of f.drink ? [200, 250, 330, 500] : [50, 100, 150, 250]) put('', v); return out;
  },
  /** Portion und Packung von Open Food Facts, in Gramm oder Milliliter; Unsinn zählt als unbekannt */
  size(v, min, max) { const n = num(v); return n != null && n >= min && n <= max ? n : 0; },
  // ------------------------------------------------------------ Essen: wie beim letzten Mal
  /** Der letzte Tag vor `day` mit dieser Mahlzeit, höchstens eine Woche her: { day, items } oder null */
  lastMeal(foods, meal, day) { const l = foods.filter(f => f.meal === meal); for (let n = 1; n <= 7; n++) { const d = Day.add(Day.start(day), -n), e = Day.add(d, 1), items = l.filter(f => f.date >= d && f.date < e); if (items.length) return { day: d, items }; } return null; },
  /** „Wie gestern“ oder „Wie Freitag“ */
  like: d => Day.same(d, Day.add(Day.today(), -1)) ? 'Wie gestern' : 'Wie ' + dt(d, { weekday: 'long' }),
  /** Eigene Trinkmenge vom letzten Mal, die nicht schon als Knopf da ist; 0 = keine */
  ownWater(water, now) { const l = water.filter(w => now - w.t < 30 * DAY && ![150, 250, 330, 500].includes(w.v) && w.v >= 50 && w.v <= 2000); return l.length ? l.reduce((a, b) => b.t >= a.t ? b : a).v : 0; },
  // ------------------------------------------------------------ Rezepte
  /** Grob in Gramm, damit eine Portion ein glaubhaftes Gewicht hat */
  WEIGHTS: { g: 1, ml: 1, Stück: 80, Dose: 300, Packung: 250, Becher: 200, Glas: 200, Tasse: 150, Bund: 30, Scheibe: 30, EL: 12, TL: 4, Zehe: 3 },
  /** Gramm einer Portion: aus dem Rezept oder aus den Zutaten geschätzt, auf Zehner, zwischen 150 und 800 */
  portionGrams(r) { return r.grams > 0 ? r.grams : clamp(Math.round(sum(r.ingredients, i => i.amount * (this.WEIGHTS[i.unit] || 0)) / Math.max(1, r.people) / 10) * 10, 150, 800); },
  /** Eine Portion als Eintrag fürs Tagebuch */
  portion(r) { const grams = this.portionGrams(r), f = 100 / grams; return { name: r.title, kcal: r.kcal * f, protein: (r.protein || 0) * f, carbs: (r.carbs || 0) * f, fat: (r.fat || 0) * f, ...Nutri.part(r, f), grams, step: grams, unit: 'po' }; },
};
