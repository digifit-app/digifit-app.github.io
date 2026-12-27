/* Supermarkt-Angebote und Vorrat. Regeln, Tabellen und Texte wie in Android: Offers.kt und Pantry.kt */
'use strict';
/** Tage als JJJJ-MM-TT, wie in den Dateien */
const Iso = {
  today: () => Day.key(Date.now()), at(s) { const [y, m, d] = s.split('-').map(Number); return +new Date(y, m - 1, d); }, ok: s => /^\d{4}-\d\d-\d\d$/.test(s) && Day.key(Iso.at(s)) === s, add: (s, n) => Day.key(Day.add(Iso.at(s), n)), between: (a, b) => Day.between(Iso.at(a), Iso.at(b)),
  /** null, wenn es den Tag nicht gibt */
  of(y, m, d) { const s = `${y < 100 ? 2000 + y : y}-${p2(m)}-${p2(d)}`; return Iso.ok(s) ? s : null; },
};
/** Vergleicht Lebensmittel auf dem Einkaufszettel mit Angeboten und Vorrat */
const FoodWords = {
  /** Wörter ohne ä, ö, ü und ß, die nichts daran ändern, was man kauft */
  SKIP: new Set('bio frisch frische frischer frisches rot rote roter grun grune gruner gelb gelbe weiss weisse gross grosse klein kleine reif reife mager magerer fettarm fettarme natur deutsche deutscher junge junger junges griechischer und oder mit ohne der die das vom von g ml kg l fett tk'.split(' ')),
  /** Davor gesetzt ändern sie es auch nicht: Magerquark ist Quark, Basmatireis ist Reis */
  BEFORE: ['mager', 'natur', 'vollkorn', 'basmati', 'jasmin', 'langkorn', 'speise', 'bio', 'weizen'],
  SAME: { mohr: 'karott', pasta: 'nudel', hack: 'hackfleisch', rinderhack: 'rinderhackfleisch', jogurt: 'joghurt', huhnch: 'hahnch', schlagsahn: 'sahn', semmel: 'brotch', hahnchenbrustfilet: 'hahnchenbrust', hmilch: 'milch', vollmilch: 'milch', frischmilch: 'milch', salatgurk: 'gurk', babyspinat: 'spinat', blattspinat: 'spinat', cherrytomat: 'tomat', kirschtomat: 'tomat', rispentomat: 'tomat', strauchtomat: 'tomat', cocktailtomat: 'tomat' },
  /** Grundform eines Wortes: „Tomaten“ und „Tomate“, „Äpfel“ und „Apfel“ werden gleich */
  word(w) { const p = this.BEFORE.find(x => w.startsWith(x) && w.length > x.length + 3), b = p ? w.slice(p.length) : w; if (b === 'eier') return 'ei'; const s = b.length > 4 ? b.endsWith('en') ? b.slice(0, -2) : /[nes]$/.test(b) ? b.slice(0, -1) : b : b; return this.SAME[s] || s; },
  /** Schlüssel zum Vergleichen, '' = nichts Brauchbares */
  key(name) {
    const raw = name.toLowerCase().replace(/\(.*?\)/g, ' ').split(',')[0].replace(/[äöüßéè-]/g, c => ({ ä: 'a', ö: 'o', ü: 'u', ß: 'ss', é: 'e', è: 'e', '-': '' }[c])).split(/[^a-z]+/).filter(Boolean), w = raw.filter(x => !this.SKIP.has(x));
    return [...new Set((w.length ? w : raw).map(x => this.word(x)).filter(x => x.length > 1))].sort().join(' ');
  },
};
/** Alle Märkte und PLZ in Deutschland. Die PLZ verlässt das Gerät nicht. Daten: OpenStreetMap (ODbL). */
class MarketMap {
  constructor(text) {
    const l = text.split(/\r?\n/); this.date = l[0]; this.chains = l[1].split('\t'); this.centers = new Map(l[2].split('\t').map(x => { const [p, a, b] = x.split(' '); return [p, [+a, +b]]; }));
    this.rows = l.slice(3).filter(Boolean).map(r => { const b = r.lastIndexOf('\t'), a = r.lastIndexOf('\t', b - 1); return [+r.slice(a + 1, b), +r.slice(b + 1), r.slice(0, a)]; });
  }
  /** Postfächer und einzelne neue PLZ fehlen in der Karte. Dann zählt die nächste Nummer mit denselben ersten drei Ziffern, die liegt gleich daneben. */
  center(plz) { if (this.centers.has(plz)) return this.centers.get(plz); if (!/^\d{5}$/.test(plz)) return null; const c = [...this.centers.keys()].filter(k => k.startsWith(plz.slice(0, 3))); return c.length ? this.centers.get(c.reduce((a, b) => Math.abs(b - plz) < Math.abs(a - plz) ? b : a)) : null; }
  knows(plz) { return !!this.center(plz); }
  /** [Markt, km] nach Entfernung von der Mitte des PLZ-Gebiets. Auf dem Land wird weiter gesucht. */
  near(plz) {
    const c = this.center(plz); if (!c) return []; const f = Math.cos(c[0] * Math.PI / 180);
    return this.rows.map(r => [r, Math.hypot(r[0] - c[0], (r[1] - c[1]) * f) * 111.2]).filter(r => r[1] <= 25).sort((a, b) => a[1] - b[1]).filter((r, i) => i < 15 || r[1] <= 8).slice(0, 200)
      .map(([[lat, lon, line], km]) => { const p = line.split('\t'); return [{ chain: (p[0] && this.chains[+p[0]]) || '', name: p[1], street: p[2], city: p[3], lat, lon }, km]; });
  }
}
/** Ein Markt ohne Kette steht mit seinem eigenen Namen auf dem Prospekt */
const Market = { brand: m => m.chain || m.name, title: m => m.name || m.chain, address: m => [m.street, m.city].filter(Boolean).join(', '), key: m => [m.chain, m.name, m.street, m.city, m.lat, m.lon].join('|') };
const Offers = {
  /** Offizielle Seiten der Märkte mit ihrem Prospekt */
  PAGES: { 'Aldi Nord': 'https://www.aldi-nord.de/angebote.html', 'Aldi Süd': 'https://www.aldi-sued.de/angebote', Edeka: 'https://www.edeka.de/', 'Netto Marken-Discount': 'https://www.netto-online.de/ueber-netto/Online-Prospekte.chtm', Norma: 'https://www.norma-online.de/de/angebote/onlineprospekt/', Penny: 'https://www.penny.de/angebote', Rewe: 'https://www.rewe.de/angebote/nationale-angebote/' },
  prefs: fileSig('markets.json', { plz: '', markets: [] }), list: fileSig('offers.json', []), draft: sig(null), busy: sig(false), error: sig(''), loaded: null,
  map() { return this.loaded ||= fetch('data/maerkte.txt').then(r => { if (!r.ok) throw Error('maerkte.txt ' + r.status); return r.text(); }).then(t => new MarketMap(t)).catch(e => { this.loaded = null; throw e; }); },
  setPlz(plz) { this.prefs({ ...this.prefs.peek(), plz }); },
  toggle(m) { const p = this.prefs.peek(), k = Market.key(m), l = p.markets.filter(x => Market.key(x) !== k); this.prefs({ ...p, markets: l.length < p.markets.length ? l : [...l, m] }); },
  brands: p => [...new Set(p.markets.map(Market.brand))],
  /** Abgelaufene Angebote verschwinden von selbst */
  prune(today = Iso.today()) { const l = this.list.peek().filter(o => o.until >= today); if (l.length !== this.list.peek().length) this.list(l); },
  /** Dasselbe Angebot noch einmal ersetzt das alte, z. B. wenn eine Seite zweimal fotografiert wurde */
  add(l) { const id = o => [o.market, o.name.toLowerCase(), o.from].join('|'), n = new Set(l.map(id)); this.list([...this.list.peek().filter(o => !n.has(id(o))), ...l]); },
  remove(market) { this.list(this.list.peek().filter(o => o.market !== market)); },
  // ---- Prospekt lesen
  offer: o => ({ name: '', keys: [], price: 0, old: 0, amount: 0, unit: '', app: false, market: '', from: '', until: '', source: 'foto', id: uuid(), ...o }),
  async read(file) {
    if (this.busy.peek()) return; this.busy(true); this.error('');
    try {
      if (!Cloud.me) throw new CloudError('Zum Lesen von Prospekten bitte zuerst anmelden.');
      const names = this.brands(this.prefs.peek()), r = await Cloud.request('/functions/v1/angebote', 'POST', { image: await jpegBase64(file, 2200, .8), chains: names }), l = (r.offers || []).filter(o => typeof o.name === 'string' && o.price > 0).map(o => this.offer({ name: o.name, keys: (o.keys || []).map(String), price: +o.price, old: +o.old || 0, amount: +o.amount || 0, unit: String(o.unit || ''), app: !!o.app }));
      if (!l.length) this.error('Auf dem Foto waren keine Angebote zu erkennen. Geh näher ran oder nimm nur eine halbe Seite.'); else this.draft(this.draftOf(r.chain || '', Iso.ok(r.from || '') ? r.from : '', Iso.ok(r.until || '') ? r.until : '', l, names));
    } catch (e) { this.error(e instanceof CloudError ? e.code === 429 ? '' : e.message : 'Der Prospekt ließ sich nicht lesen. Bitte noch einmal versuchen.'); } finally { this.busy(false); }
  },
  /** Fehlt das Datum im Bild, gilt der Prospekt bis Samstag. Das sagt die App dazu. */
  draftOf(chain, from, until, offers, mine, today = Iso.today()) {
    let start = from || today; if (until && start > until) start = until; const b = start > today ? start : today;
    return { market: chain || (mine.length === 1 ? mine[0] : ''), from: start, until: until || Iso.add(b, (5 - Day.wd(Iso.at(b)) + 7) % 7), guessed: !until, offers, off: [] };
  },
  take(d) { this.add(d.offers.filter(o => !d.off.includes(o.id)).map(o => ({ ...o, market: d.market, from: d.from, until: d.until }))); this.draft(null); this.prune(); },
  // ---- Zuordnen
  /** Preis je kg, Liter oder Stück, null ohne Mengenangabe */
  per: o => o.amount <= 0 || !o.unit ? null : o.unit === 'Stück' ? o.price / o.amount : o.price / o.amount * 1000,
  /** Alle Angebote zu einem Lebensmittel, die jetzt oder in den nächsten 7 Tagen gelten */
  forItem(name, l, today = Iso.today()) { const k = FoodWords.key(name), last = Iso.add(today, 7); return k ? l.filter(o => o.until >= today && o.from <= last && (o.keys.some(x => FoodWords.key(x) === k) || FoodWords.key(o.name) === k)) : []; },
  /** Das beste davon: was schon gilt vor dem, was noch kommt, dann der kleinste Grundpreis, ohne vergleichbare Mengen der kleinste Preis */
  best(name, l, today = Iso.today()) {
    const a = this.forItem(name, l, today), now = a.filter(o => o.from <= today && today <= o.until), c = now.length ? now : a; if (!c.length) return null;
    const v = new Set(c.map(o => o.unit)).size === 1 && c.every(o => this.per(o) != null) ? o => this.per(o) : o => o.price; return c.reduce((x, y) => v(y) < v(x) || (v(y) === v(x) && x.app && !y.app) ? y : x);
  },
  /** Einkauf nach Märkten: wo am meisten von der Liste im Angebot ist, steht oben */
  plan(names, l, today = Iso.today()) { return [...by([...new Set(names)].map(n => [n, this.best(n, l, today)]).filter(x => x[1]), x => x[1].market)].map(([market, items]) => ({ market, items })).sort((a, b) => b.items.length - a.items.length || (a.market < b.market ? -1 : 1)); },
  // ---- Texte
  euro: v => nf(v, 2) + ' €',
  /** „heute“, „morgen“, „Donnerstag“ oder „12.1.“ */
  day(s, today = Iso.today()) { if (!Iso.ok(s)) return s; const n = Iso.between(today, s), [y, m, d] = s.split('-').map(Number); return n === 0 ? 'heute' : n === 1 ? 'morgen' : n > 1 && n < 7 ? dt(Iso.at(s), { weekday: 'long' }) : `${d}.${m}.` + (Math.abs(n) > 300 ? y : ''); },
  price(o) { return this.euro(o.price) + (o.old > 0 ? ' statt ' + this.euro(o.old) : ''); },
  size: o => o.amount > 0 ? MealPlans.amount(o.amount, o.unit) : '',
  perText(o) { const p = this.per(o); return p == null || (o.amount === 1000 && o.unit !== 'Stück') || (o.amount === 1 && o.unit === 'Stück') ? '' : this.euro(p) + ({ g: ' je kg', ml: ' je Liter' }[o.unit] || ' je Stück'); },
  time(o, today = Iso.today()) { return o.from > today ? 'ab ' + this.day(o.from, today) : 'bis ' + this.day(o.until, today); },
  /** Kurze Zeile für den Einkaufszettel */
  line(o, today = Iso.today()) { const s = this.size(o); return [o.market, this.price(o) + (s ? ' für ' + s : ''), this.time(o, today), o.app ? 'nur mit App oder Karte' : ''].filter(Boolean).join(' · '); },
};
/**
 * Vorrat mit Mindesthaltbarkeit. until ist der letzte gute Tag.
 * useBy: Verbrauchsdatum statt MHD (Hackfleisch, Geflügel, frischer Fisch), danach nicht mehr essen. guessed: nur geschätzt, auf der Packung steht das richtige.
 */
const Pantry = {
  PLACES: [['kuehl', 'Kühlschrank'], ['vorrat', 'Vorratsschrank'], ['tk', 'Tiefkühler']],
  /** stocked: abgehakte Zeilen der Einkaufsliste, die schon übernommen oder abgelehnt sind */
  state: fileSig('pantry.json', { items: [], stocked: [] }), remind: pref('pantry', { on: true, minute: 17 * 60 }),
  put(i) { const s = this.state.peek(); this.state({ ...s, items: s.items.some(x => x.id === i.id) ? s.items.map(x => x.id === i.id ? i : x) : [...s.items, i] }); },
  remove(i) { const s = this.state.peek(); this.state({ ...s, items: s.items.filter(x => x.id !== i.id) }); },
  /** Einfrieren geht nur, solange es noch gut ist. Danach etwa drei Monate. */
  freeze(i, today = Iso.today()) { this.put({ ...i, place: 'tk', until: Iso.add(today, 90), useBy: false, guessed: true }); },
  // ---- Vom Einkaufszettel
  /** Abgehakt, aber noch nicht im Vorrat: [Schlüssel, Vorschlag] */
  fresh(items, shop, s, today = Iso.today()) {
    return [...items.filter(i => shop.checked.includes(MealPlans.key(i))).map(i => [MealPlans.key(i), this.suggest(i.name, i.amount, i.cat, today)]),
      ...shop.own.filter(o => o.done).map(o => { const i = RecipeText.ingredient(o.name); return ['own:' + o.id, this.suggest(i?.name || o.name, i ? MealPlans.amount(i.amount, i.unit) : '', RecipeText.shelf(o.name), today)]; })].filter(x => !s.stocked.includes(x[0]));
  },
  /** take kommt in den Vorrat, all wird nicht noch einmal angeboten */
  stock(take, all) { const s = this.state.peek(); this.state({ items: [...s.items, ...take], stocked: [...new Set([...s.stocked, ...all])] }); },
  /** Wer etwas wieder von der Liste nimmt und später neu abhakt, hat es neu gekauft */
  forget(shop) { const now = new Set([...shop.checked, ...shop.own.filter(o => o.done).map(o => 'own:' + o.id)]), s = this.state.peek(), l = s.stocked.filter(k => now.has(k)); if (l.length !== s.stocked.length) this.state({ ...s, stocked: l }); },
  /** Was davon noch da ist, auch als Hinweis auf der Einkaufsliste */
  has(name, s, today = Iso.today()) { const k = FoodWords.key(name); return k ? s.items.find(i => FoodWords.key(i.name) === k && !this.gone(i, today)) : undefined; },
  // ---- Haltbarkeit
  // Vorsichtige Richtwerte ab dem Einkauf, in Tagen. Reihenfolge zählt: „Buttermilch“ steht vor „Butter“.
  LIVES: [
    ['hackfleisch gehacktes rinderhack mett tatar', 1, 'kuehl', true], ['räucherlachs geräuchert', 7, 'kuehl', true], ['wurst würst salami schinken speck aufschnitt', 7], ['lachs fisch kabeljau garnele forelle seelachs', 1, 'kuehl', true], ['hähnchen huhn pute geflügel', 2, 'kuehl', true], ['rindfleisch schweinefleisch steak schnitzel gulasch filet braten fleisch', 3, 'kuehl', true],
    ['h-milch haltbare', 60, 'vorrat'], ['kokosmilch erdnussbutter', 180, 'vorrat'], ['buttermilch', 10], ['milch', 6], ['frischkäse mozzarella ricotta', 10], ['feta parmesan', 30], ['joghurt quark skyr sahne schmand crème creme', 14], ['käse', 14], ['butter', 30], ['eier', 18], ['tofu hefe pizzateig', 14],
    ['brötchen baguette', 1, 'vorrat'], ['toast', 7, 'vorrat'], ['wrap tortilla', 30, 'vorrat'], ['brot', 5, 'vorrat'], ['erdbeere himbeere heidelbeere beere', 2], ['salat rucola spinat', 3], ['petersilie basilikum schnittlauch koriander dill minze', 4], ['pilz champignon', 4],
    ['brokkoli blumenkohl spargel', 4], ['banane avocado', 4, 'vorrat'], ['tomate', 6, 'vorrat'], ['gurke zucchini aubergine paprika lauch', 6], ['zwiebel knoblauch kürbis süßkartoffel kartoffel', 21, 'vorrat'], ['karotte möhre sellerie kohl ingwer apfel äpfel zitrone limette orange', 14],
  ].map(([w, days, place = 'kuehl', useBy = false]) => ({ words: w.split(' '), days, place, useBy })),
  /** Vorschlag nach dem Einkaufen. Steht auf der Packung ein Datum, zählt das. */
  suggest(name, amount, cat, today = Iso.today()) {
    const item = (days, place, useBy = false) => ({ id: uuid(), name: name.trim(), amount, cat, place, until: Iso.add(today, days), useBy, guessed: true, bought: today }), n = name.toLowerCase();
    // Dosen, Trockenes und Gewürze halten lange, auch wenn „Tomaten“ oder „Fisch“ im Namen steht
    if (cat === 'tk') return item(90, 'tk'); if (cat === 'gewuerz') return item(365, 'vorrat');
    const l = this.LIVES.find(x => x.words.some(w => n.includes(w)) || (x.words.includes('eier') && FoodWords.key(name) === 'ei')); if (cat === 'vorrat') return item(l?.place === 'vorrat' && l.days > 30 ? l.days : 180, 'vorrat');
    return l ? item(l.days, l.place, l.useBy) : item(...({ obst: [5, 'kuehl'], kuehl: [7, 'kuehl'], fleisch: [2, 'kuehl', true], brot: [4, 'vorrat'] }[cat] || [90, 'vorrat']));
  },
  left: (i, today = Iso.today()) => Iso.ok(i.until) ? Iso.between(today, i.until) : 0,
  /** Verbrauchsdatum vorbei: nicht mehr essen */
  gone(i, today) { return i.useBy && this.left(i, today) < 0; },
  /** Läuft in den nächsten 3 Tagen ab oder ist darüber */
  soon(l, today) { return l.filter(i => this.left(i, today) <= 3).sort((a, b) => a.until === b.until ? b.useBy - a.useBy : a.until < b.until ? -1 : 1); },
  /** Was davon noch in den Topf darf */
  useUp(l, today) { return this.soon(l, today).filter(i => !this.gone(i, today) && this.left(i, today) >= -7); },
  dueText(i, today = Iso.today()) {
    const n = this.left(i, today), day = () => Offers.day(i.until, today);
    if (n >= 0) return `${i.useBy ? 'Verbrauchen' : 'Haltbar'} bis ${day()}` + (i.guessed ? ' (geschätzt)' : '');
    return i.guessed ? 'Könnte abgelaufen sein. Schau bitte auf der Packung nach' : i.useBy ? `Verbrauchsdatum war ${n === -1 ? 'gestern' : day()}, nicht mehr essen` : `MHD war ${n === -1 ? 'gestern' : 'am ' + day().replace(/\.$/, '')}. Oft noch gut: ansehen, riechen, probieren`;
  },
  // ---- Erinnerung, im Browser nur solange DigiFit offen ist
  /** [Überschrift, Text] oder null, wenn heute und morgen nichts fällig ist */
  message(l, today = Iso.today()) {
    const due = d => l.filter(i => this.left(i, today) === d), names = x => x.slice(0, 4).map(i => i.name).join(', ') + (x.length > 4 ? ` und ${x.length - 4} mehr` : ''), a = due(0), b = due(1);
    return a.length || b.length ? ['Bald aufbrauchen', [a.length ? 'Heute: ' + names(a) : '', b.length ? 'Morgen: ' + names(b) : ''].filter(Boolean).join('. ') + '.'] : null;
  },
  arm() { effect(() => { const r = this.remind(), any = this.state().items.length; Timers.cancel('pantry'); if (r.on && any) untrack(() => this.next(r.minute)); }); },
  next(minute) { let t = Day.at(Day.today(), 0, 0) + 0; t = Day.at(t, Math.trunc(minute / 60), minute % 60); if (t <= Date.now()) t = Day.at(Day.add(t, 1), Math.trunc(minute / 60), minute % 60); Timers.at('pantry', t, () => { const m = this.message(this.state.peek().items); if (m) Notes.once(m[0], m[1], 'pantry'); this.next(minute); }); },
};
/** Findet das Haltbarkeitsdatum in einem Text: „12.01.27“, „12 01 2027“, „01/2027“, „12 JAN 2027“ */
const BestBefore = {
  MONTHS: { jan: 1, feb: 2, mar: 3, mär: 3, mrz: 3, apr: 4, mai: 5, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, dez: 12, dec: 12 },
  /** Stehen mehrere Daten da, zählt das späteste: Das andere ist meist der Tag der Herstellung. */
  find(text, today = Iso.today()) {
    // Der Nadeldruck macht aus Nullen gern ein O
    const t = text.toLowerCase().replace(/(?<=[\d./ -])o(?=[\d./ -])/g, '0'), out = [], end = (y, m) => { const f = Iso.of(y, m, 1); return f && Day.key(Day.add(+new Date(+f.slice(0, 4), m, 1), -1)); };
    t.split(/\r?\n/).forEach(l => {
      const full = [...l.matchAll(/(?<!\d)(\d{1,2})\s*[./\-, ]\s*(\d{1,2})\s*[./\-, ]\s*(\d{4}|\d{2})(?!\d)/g)];
      for (const m of l.matchAll(/(?<!\d)(20\d{2})[./-](\d{1,2})[./-](\d{1,2})(?!\d)/g)) out.push(Iso.of(+m[1], +m[2], +m[3]));
      full.forEach(m => out.push(Iso.of(+m[3], +m[2], +m[1])));
      for (const m of l.matchAll(/(?<![\d])(?:(\d{1,2})\s*[./\- ]?\s*)?([a-zä]{3})[a-zä]*\s*[./\- ]?\s*(\d{4}|\d{2})(?!\d)/g)) { const i = this.MONTHS[m[2]]; if (i) out.push(m[1] ? Iso.of(+m[3], i, +m[1]) : end(+m[3], i)); }
      if (!full.length) for (const m of l.matchAll(/(?<![\d./-])(\d{1,2})\s*[./-]\s*(20\d{2})(?!\d)/g)) out.push(end(+m[2], +m[1]));
    });
    const lo = Iso.add(today, -60), hi = `${+today.slice(0, 4) + 6}${today.slice(4)}`; return out.filter(d => d && d >= lo && d <= hi).sort().at(-1) || null;
  },
};
