/* Macht aus einem Satz Einträge: „zwei Brötchen mit Käse und ein Kaffee“. Ohne Server, ohne KI, die Liste liegt in data/lebensmittel.json.
   Die Regeln müssen auf Android (fitness/FoodSpeech.kt), iPhone (Fitness/FoodSpeech.swift) und hier gleich bleiben, Testfälle: essen-sprache/testfaelle.json. */
'use strict';
const FoodSpeech = (() => {
  const ACCENTS = { ä: 'a', ö: 'o', ü: 'u', ß: 'ss', é: 'e', è: 'e', ê: 'e', à: 'a', â: 'a', ç: 'c', î: 'i', ô: 'o' };
  const fold = s => s.toLowerCase().replace(/[äöüßéèêàâçîô]/g, c => ACCENTS[c]);
  /** Grundform: „Tomaten“ und „Tomate“ werden gleich */
  const stem = w => { if (w.length > 4) for (const e of ['en', 'er', 'es', 'em', 'e', 'n', 's']) if (w.endsWith(e) && w.length - e.length >= 3) return w.slice(0, -e.length); return w; };
  const key = s => stem(fold(s.replace(/\(.*?\)/g, '')).replace(/[^a-z0-9]/g, ''));
  /** „Reis (gekocht)“ → „Reis“ */
  const plain = s => s.split(' (')[0];
  /** Auf ganze Gramm, unter 10 g auf Zehntel */
  const round = v => v < 10 ? Math.round(v * 10) / 10 : Math.round(v);
  const title = s => s.charAt(0).toUpperCase() + s.slice(1), hasUpper = s => /\p{Lu}/u.test(s), isUpper = c => /\p{Lu}/u.test(c);

  const PIECES = /\d{1,2}:\d{2}|\d+\s*\/\s*\d+|\d{1,3}(?:\.\d{3})+(?!\d)|\d+(?:[.,]\d+)?|[½¼¾⅓⅔⅛]|[A-Za-zÄÖÜäöüßéèêçàâîôÉÈ]+(?:-[A-Za-zÄÖÜäöüßéèêçàâîôÉÈ]+)*|[.,;!?+&%]/g;
  const TAILS = ['halften', 'halfte', 'scheiben', 'scheibe', 'stucke', 'stuck', 'kugeln', 'kugel', 'tafel', 'liter'];
  const VULGAR = { '½': .5, '¼': .25, '¾': .75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': .125 };
  const set = s => new Set(s.split(' ')), table = o => new Map(Object.entries(o).flatMap(([w, v]) => w.split(' ').map(x => [x, v])));
  const ARTICLE = set('ein eine einen einem einer eines ne nen n');
  const ONES = new Map('null ein zwei drei vier funf sechs sieben acht neun zehn elf zwolf dreizehn vierzehn funfzehn sechzehn siebzehn achtzehn neunzehn'.split(' ').map((w, i) => [w, i])); ONES.set('eins', 1); ONES.set('zwo', 2);
  const TENS = new Map('zwanzig dreissig vierzig funfzig sechzig siebzig achtzig neunzig'.split(' ').map((w, i) => [w, 20 + i * 10]));
  /** Zahlwort bis 9999: „zwei“, „zweihundertfünfzig“, „anderthalb“, „zweieinhalb“ */
  const word = w => {
    if (ARTICLE.has(w) || w === 'eins') return 1; if (['anderthalb', 'anderthalbe', 'eineinhalb', 'einundhalb'].includes(w)) return 1.5; if (w === 'dutzend') return 12;
    if (w.endsWith('einhalb')) { const v = ONES.get(w.slice(0, -7)); return v == null ? null : v + .5; } return whole(w);
  };
  const whole = w => {
    if (ONES.has(w)) return ONES.get(w); if (TENS.has(w)) return TENS.get(w);
    for (const [name, v] of [['tausend', 1000], ['hundert', 100]]) { const at = w.indexOf(name); if (at < 0) continue; const before = at === 0 ? 1 : whole(w.slice(0, at)); if (before == null) return null; const rest = w.slice(at + name.length).replace(/^und/, ''), r = rest ? whole(rest) : 0; return r == null ? null : before * v + r; }
    for (const [t, v] of TENS) if (w.endsWith('und' + t)) { const o = ONES.get(w.slice(0, -(t.length + 3))); return o == null ? null : o + v; } return null;
  };
  const UNITS = table({
    'g gr gramm ml milliliter': ['g', 1], 'kg kilo kilogramm l liter mass': ['g', 1000], pfund: ['g', 500], 'cl zentiliter': ['g', 10], 'dl deziliter': ['g', 100],
    'stuck stucke stucken stuckchen stk wurfel': ['st', 1], 'scheibe scheiben scheibchen': ['sc', 1], 'tasse tassen tasschen': ['ta', 1], 'glas glaser glasern glaschen': ['gl', 1], 'becher bechern pott potte': ['be', 1],
    'el essloffel loffel': ['el', 1], 'tl teeloffel kaffeeloffel': ['tl', 1], 'dose dosen buchse': ['do', 1], 'flasche flaschen flaschchen': ['fl', 1], 'teller tellern': ['te', 1], 'schussel schusseln schale schalchen schalen': ['sl', 1],
    'handvoll hand handevoll': ['hv', 1], 'riegel rippe rippen': ['ri', 1], 'kugel kugeln': ['ku', 1], 'tafel tafeln': ['tf', 1], 'packung packungen packchen tute tuten beutel paket box': ['pk', 1], 'halfte halften': ['hf', 1],
    'portion portionen': ['po', 1], 'prise prisen messerspitze spritzer': ['pr', 1], 'schluck schlucke': ['sk', 1], 'schuss bissen': ['sh', 1],
  });
  const NAMES = { st: ['Stück', 'Stück'], sc: ['Scheibe', 'Scheiben'], ta: ['Tasse', 'Tassen'], gl: ['Glas', 'Gläser'], be: ['Becher', 'Becher'], el: ['Esslöffel', 'Esslöffel'], tl: ['Teelöffel', 'Teelöffel'], do: ['Dose', 'Dosen'], fl: ['Flasche', 'Flaschen'], te: ['Teller', 'Teller'], sl: ['Schüssel', 'Schüsseln'], hv: ['Handvoll', 'Handvoll'], ri: ['Riegel', 'Riegel'], ku: ['Kugel', 'Kugeln'], tf: ['Tafel', 'Tafeln'], pk: ['Packung', 'Packungen'], hf: ['Hälfte', 'Hälften'], po: ['Portion', 'Portionen'], sk: ['Schluck', 'Schluck'], sh: ['Schuss', 'Schuss'] };
  const SIZES = table({ 'gross grosse grosser grosses grossen grossem riesig riesige riesiger riesiges riesigen xxl xl': 1, 'klein kleine kleiner kleines kleinen kleinem mini winzige winziges': -1 });
  const HALF = set('halb halbe halber halbes halben halbem'), LITTLE = set('etwas bisschen bissel bissl wenig'), MUCH = set('viel viele extra reichlich'), SEVERAL = set('einige mehrere mehreren');
  const WITHOUT = set('ohne kein keine keinen keinem keiner statt'), EACH = set('je jeweils jedes'), AND = set('und sowie plus oder dann danach dazu ausserdem anschliessend spater'), LINK = set('mit im in ohne und con al a');
  const OTHER = set('andere anderes anderen eins eine einen zweite');
  /** Zahlen davor meinen keine Lebensmittel: „um 8 Uhr“, „vor zwei Stunden“ */
  const RESET = set('uhr stunde stunden minute minuten tag tage tagen woche wochen kalorien kcal euro');
  const PLURAL = /(eier|en|kse|ies)$/, PAIRED = new Set(['Wiener Würstchen', 'Weißwurst', 'Bratwurst']);
  const DAYS = table({ heute: 0, gestern: 1, vorgestern: 2 }), MORNING = set('morgen fruh fruhe'), BEFORE_MORNING = set('heute gestern vorgestern am der');
  const MEAL = table({ 'fruhstuck gefruhstuckt morgens fruhmorgens': 'BREAKFAST', 'mittag mittags mittagessen mittagspause': 'LUNCH', 'abend abends abendessen abendbrot nachts': 'DINNER', 'snack snacks zwischendurch zwischenmahlzeit nachmittag nachmittags vormittag vormittags': 'SNACK' });
  const FILLER = set('ich hab habe hatte haben gegessen getrunken gehabt esse trinke trank ass gonnt gegonnt mir uns wir noch auch nur so da das der die den dem des es war waren gab gabs gibt ist bitte ' +
    'trag trage eintragen eingetragen hinzufugen fuge fug hinzu schreib schreibe auf zum zur zu am im in von vom bei beim aus an als nach vor nachtisch dessert essen trinken frisch frische frischer frisches frischen ' +
    'lecker leckere leckerer leckeres warm warme warmer warmes warmen kalt kalte kalter kaltes kalten normal normale normales normaler normalen selbstgemachte selbstgemachter selbstgemachtes ' +
    'nichts nix ahm ahh aeh oh ja also na okay ok digifit hallo hey hi guten nun jetzt gerade eben vorhin erst zuerst zuletzt schon mein meine meinen meiner meinem sein ihr mal wieder circa ca ungefahr etwa fast rund knapp uber ' +
    'insgesamt gut gute guter gutes schnell schnelle danke stopp fertig voll volle volles voller bestrichen belegt belegtes belegte belegten beide beiden dabei davon darauf drauf drin darin damit weil wie was ' +
    'gebraten gebratene gebratener gebratenes gekocht gekochte gekochten gebacken gebackene gegrillt gegrillte gegrilltes gegrillter gedunstet gedunstete roh rohe rohes prozent fett kuche morgen fruh fruhe nacht');
  const KNOWN = new Set([...FILLER, ...ARTICLE, ...LINK, ...AND, ...HALF, ...LITTLE, ...MUCH, ...SEVERAL, ...WITHOUT, ...EACH, ...OTHER, ...RESET, ...MORNING, ...SIZES.keys(), ...UNITS.keys(), ...MEAL.keys(), ...DAYS.keys(), ...'mal x paar viertel achtel dreiviertel doppelt doppelte doppelter doppeltes doppelten'.split(' ')]);

  /** Ein Lebensmittel aus der Liste. Werte pro 100 g, Portion in Gramm, Zusätze siehe essen-sprache/werkzeug/liste.txt */
  const food = ([name, words, kcal, protein, carbs, fat, portion, tags, fiber = null, sugar = null, salt = null]) => {
    const l = tags.split(' ').filter(Boolean), n = {}; for (const t of l) { const m = /^([a-z]+)(\d+(?:\.\d+)?)$/.exec(t); if (m) n[m[1]] = +m[2]; }
    return { name, words: words.split(',').filter(Boolean), kcal, protein, carbs, fat, fiber, sugar, salt, portion, n, piece: n.st ?? portion, ends: l.filter(t => t[0] === 'X').map(t => t.length > 1 ? t.slice(1) : name), carries: l.includes('B'), drink: l.includes('G'), hot: l.includes('H'), water: l.includes('W') };
  };
  const amount = () => ({ num: null, times: 1, part: 1, unit: '', size: 0, vague: 1, each: false, pair: false });
  const given = a => a.num != null || a.unit !== '' || a.times !== 1, blank = a => !given(a) && a.part === 1 && a.size === 0 && a.vague === 1, count = a => a.times * (a.num ?? 1);
  /** So viele Brötchen oder Tassen bekommen Belag oder Zucker; ein halbes Brötchen nur halb so viel */
  const headsOf = a => a.unit === 'g' ? 1 : count(a) * a.part * (a.unit === 'hf' ? .5 : 1);

  /** „zum Frühstück“ oder „gestern“: Wer damit anfängt, nennt es immer zuerst („Frühstück Müsli Mittagessen Schnitzel“).
   *  Sonst gilt es für das, was davor steht („zwei Brötchen zum Frühstück und einen Salat zum Mittagessen“). */
  class Mark {
    constructor(field) { this.field = field; this.now = null; this.from = 0; this.late = null; }
    put(hits, v) { for (let j = this.from; j < hits.length; j++) hits[j].item[this.field] = v; }
    set(v, hits, fresh) { if (!hits.length || this.now != null || (fresh && this.late != null)) { this.now = v; this.from = hits.length; return; } this.put(hits, v); this.late = v; this.from = hits.length; }
    /** Was nach dem letzten nachgestellten „zum Frühstück“ noch kam, gehört dazu */
    finish(hits) { if (this.late != null && this.now == null) this.put(hits, this.late); }
  }

  const FoodSpeech = class {
    static fold = fold; static key = key; static plain = plain; static round = round;
    /** Älteren Einträgen aus der Liste fehlen Ballaststoffe, Zucker und Salz. Stimmen Name und Kalorien noch, gelten die Werte der Liste. */
    static fill(o, f) { return f && f.name === o.name && f.kcal === o.kcal && o.fiber == null && o.sugar == null && o.salt == null ? { ...o, fiber: f.fiber, sugar: f.sugar, salt: f.salt } : o; }
    /** „Scheiben“ zu 2 und „sc“ */
    static unitName(u, n) { return NAMES[u]?.[n <= 1 ? 0 : 1] || ''; }

    /** rows: data/lebensmittel.json; own: schon Eingetragenes [{ name, grams, kcal, protein, carbs, fat, barcode }], geht vor */
    constructor(rows, own = []) {
      this.foods = rows.map(food); this.index = new Map(); this.mine = new Map();
      for (const f of this.foods) for (const w of [f.name, ...f.words]) { const k = key(w); if (!this.index.has(k)) this.index.set(k, f); }
      this.endings = this.foods.flatMap(f => f.ends.map(e => [key(e), f])).sort((a, b) => b[0].length - a[0].length);
      for (const x of own) { const o = FoodSpeech.fill(x, this.index.get(key(x.name))); for (const n of [o.name, o.name.split(' · ')[0]]) { const k = key(n.replace(/[\d.,]+\s*%/g, ' ')); if (k.length > 2 && !this.mine.has(k)) this.mine.set(k, o); } }
    }
    /** Suche in der Liste, für „anderes Lebensmittel“ */
    find(text, max = 12) {
      const flat = s => fold(s).replace(/[^\p{L}\p{N}]/gu, ''), q = flat(text); if (q.length < 2) return [];
      const rank = f => { const w = [f.name, ...f.words].map(flat); return w[0].startsWith(q) ? 0 : w.some(x => x.startsWith(q)) ? 1 : q.length > 2 && w.some(x => x.includes(q)) ? 2 : 9; };
      return this.foods.map(f => [f, rank(f)]).filter(x => x[1] < 9).sort((a, b) => a[1] - b[1]).slice(0, max).map(x => x[0]);
    }
    /** Ein Lebensmittel aus der Liste mit seiner üblichen Portion */
    item(f) { return { ...this.resolve(f, null, amount(), false, '', 1), name: f.name }; }

    parse(text) {
      const tk = this.tokens(text), cased = hasUpper([...text.trim()].slice(1).join('')), hits = [], unknown = [], meal = new Mark('meal'), ago = new Mark('daysAgo'), last = () => hits[hits.length - 1];
      let a = amount(), head = null, heads = 1, withOn = false, joined = false, without = false, segment = 0, odd = [];
      // „Haferflocken 50 Gramm Milch 200 Milliliter“: Mengen stehen immer dahinter
      const first = tk.findIndex((x, i) => x.num != null || this.match(tk, i)), behind = tk.length > 2 && UNITS.get(tk[tk.length - 1].t)?.[0] === 'g' && tk[tk.length - 2].num != null && (first < 0 || tk[first].num == null);
      const cut = () => {
        // Groß geschrieben sind es Namen, klein nur Füllwörter
        const names = cased ? odd.filter(w => isUpper(w[0])) : odd;
        if (names.length && last()?.segment !== segment) unknown.push({ name: title(names.join(' ')), grams: a.unit === 'g' ? count(a) * a.part : 0, count: a.unit !== 'g' && a.num != null ? a.num * a.times : 0, meal: meal.now, daysAgo: ago.now });
        if (names.length) a = amount(); odd = []; segment++;
      };
      for (let i = 0; i < tk.length;) {
        const x = tk[i];
        if (x.sep) { if (this.late(hits, a, segment)) a = amount(); cut(); joined = true; if (x.t === '.') withOn = without = false; i++; continue; }
        const m = this.mealWord(tk, i), d = DAYS.get(x.t);
        if (m != null || d != null) {
          // „Müsli zum Frühstück, mittags Schnitzel“: Steht nach dem Komma eine neue Mahlzeit und dahinter Essen, gilt sie dafür
          let fresh = last()?.segment !== segment; if (fresh) { fresh = false; for (let j = i + 1; j < tk.length && !tk[j].sep; j++) if (this.match(tk, j)) { fresh = true; break; } }
          if (m != null) meal.set(m, hits, fresh); else ago.set(d, hits, fresh);
          // „gestern Abend“ steht zusammen: der zweite Teil gilt für dasselbe
          const next = tk[i + 1]; if (!next || next.sep || (this.mealWord(tk, i + 1) == null && !DAYS.has(next.t))) { cut(); withOn = without = false; }
          i++; continue;
        }
        // „200 Gramm Nudeln mit Pesto“, „drei Kartoffeln mit Quark“: Die Menge gilt nur für das erste
        const hit = this.match(tk, i, a.num != null && (a.unit === 'g' || (count(a) > 1 && this.index.get(stem(x.t))?.n.st != null))), asUnit = UNITS.get(x.t);
        if (hit && !(asUnit && hit.size === 1 && this.unitHere(tk, i))) {
          const f = hit.food, own = hit.own;
          if (without && !(joined && (given(a) || (f?.n.b == null && f?.n.k == null)))) { a = amount(); joined = false; odd = []; segment++; i += hit.size; continue; } // „ohne Zucker und Milch“
          without = false;
          // „Rührei aus drei Eiern“ ist kein zweiter Eintrag, sagt aber, wie viel es ist
          if ((tk[i - 2]?.t === 'aus' && a.num != null) || tk[i - 1]?.t === 'aus') { const l = last(); if (l && l.segment === segment) { if (given(a)) { const r = this.resolve(f, own, a, hit.many, '', 1); Object.assign(l.item, { grams: r.grams, step: r.step, unit: r.unit }); } a = amount(); i += hit.size; continue; } }
          // „mit …“: Belag und Zucker gelten je Brötchen und je Tasse, eine Beilage gibt es einmal
          let add = '';
          if (withOn && head) { const kind = head.food?.carries ? 'b' : head.food?.hot ? 'k' : '', fits = !kind || f?.n[kind] != null; if (joined && (!fits || given(a))) withOn = false; else if (fits) add = kind; }
          const spoken = tk.slice(i, i + hit.size).map(t => t.raw).join(' '), said = cased ? odd.filter(w => isUpper(w[0]) || /\d/.test(w[0])) : odd;
          const item = { ...this.resolve(f, own, a, hit.many, add, heads), name: own?.name ?? this.display(f, spoken, hit), likeName: hit.guess ? plain(f.name) : '', heard: said.length ? [...odd, spoken].join(' ') : '', meal: meal.now, daysAgo: ago.now };
          odd = []; if (segment === last()?.segment) segment++; // „Banane Apfel“ ohne „und“
          const now = { item, food: f, topping: !!add, counted: given(a), weighed: a.unit !== '' || hit.bread, sized: a.size !== 0, segment }; hits.push(now);
          if (!add) { head = now; heads = headsOf(a); }
          for (const t of hit.tops) hits.push({ item: { ...this.resolve(t, null, amount(), false, 'b', heads), name: plain(t.name), meal: meal.now, daysAgo: ago.now }, food: t, topping: true, counted: true, weighed: true, sized: false, segment });
          a = amount(); joined = false; i += hit.size; continue;
        }
        if (x.num != null) a = this.number(a, x.num, tk, i);
        else if (x.t === 'mit') {
          if (this.late(hits, a, segment)) a = amount();
          if (head && a.num != null) { heads = headsOf(a); a = amount(); } // „zwei Brötchen, eins mit Käse, das andere mit Marmelade“
          cut(); withOn = !!head; joined = without = false;
        } else if (OTHER.has(x.t) && tk[i + 1]?.t === 'mit') a.num = 1;
        else if (WITHOUT.has(x.t)) { without = true; joined = false; a = amount(); }
        else if (EACH.has(x.t)) a.each = true;
        else if (x.t === 'mal' || x.t === 'x') { a.times *= a.num ?? 1; a.num = null; }
        else if (x.t.endsWith('mal') && word(x.t.slice(0, -3)) != null) a.times = word(x.t.slice(0, -3));
        else if (HALF.has(x.t)) a.part *= .5;
        else if (x.t === 'viertel') a.part *= .25;
        else if (x.t === 'achtel') a.part *= .125;
        else if (x.t === 'dreiviertel') a.part *= .75;
        else if (asUnit) { if (!a.unit) { a.unit = asUnit[0]; if (a.unit === 'g') a.num = (a.num ?? 1) * asUnit[1]; } if (behind && this.late(hits, a, segment)) a = amount(); }
        else if (SIZES.has(x.t)) {
          const l = last(), size = SIZES.get(x.t), next = tk[i + 1];
          // „eine Cola groß“
          if (l && l.segment === segment && !l.sized && blank(a) && (!next || next.sep || next.t === 'mit')) Object.assign(l.item, { grams: round(l.item.grams * this.sizeFactor(l.food, size)), step: 0, unit: '' }); else a.size = size;
        } else if (LITTLE.has(x.t)) { a.num = null; a.vague = .5; }
        else if (MUCH.has(x.t)) a.vague = 1.5;
        else if (x.t === 'paar' || SEVERAL.has(x.t)) { a.num = 3; a.pair = true; }
        else if (x.t.startsWith('doppelt')) a.times *= 2;
        else if (RESET.has(x.t)) a = amount();
        else if (!FILLER.has(x.t) && !without) odd.push(x.raw);
        i++;
      }
      if (this.late(hits, a, segment)) a = amount();
      cut(); meal.finish(hits); ago.finish(hits); return { items: hits.map(x => x.item).filter(x => x.grams > 0), unknown };
    }

    // ------------------------------------------------------------ Wörter und Zahlen
    tokens(text) {
      const out = [], tok = (raw, t, num = null, sep = false) => ({ raw, t, num, sep }), prevNum = () => out[out.length - 1]?.num;
      for (const [s] of text.matchAll(PIECES)) {
        const v = VULGAR[s[0]];
        if (s.includes(':')) continue;
        if (v != null) { const p = prevNum(); if (p != null && p === Math.floor(p)) { out.pop(); out.push(tok(s, s, p + v)); } else out.push(tok(s, s, v)); }
        else if (s.includes('/')) { const [x, y] = s.split('/').map(Number); if (y > 0) { const p = prevNum(); if (p != null && x < y) { out.pop(); out.push(tok(s, s, p + x / y)); } else out.push(tok(s, s, x / y)); } }
        else if (/\d/.test(s[0])) out.push(tok(s, s, +(/^\d{1,3}(\.\d{3})+$/.test(s) ? s.replaceAll('.', '') : s.replace(',', '.'))));
        else if (/\p{L}/u.test(s[0])) { const t = fold(s).replaceAll('-', ''); out.push(AND.has(t) ? tok(s, t, null, true) : tok(s, t, word(t))); }
        else if (s === '%') out.push(tok(s, 'prozent'));
        else out.push(tok(s, '.!?'.includes(s) ? '.' : ',', null, true));
      }
      // „Brötchenhälften“, „Käsescheiben“, „Apfelstücke“: Einheit nach vorn
      for (let j = out.length - 1; j >= 0; j--) {
        const t = out[j].t; if (this.index.has(stem(t))) continue; const u = TAILS.find(e => t.endsWith(e) && t.length > e.length + 1); if (!u) continue; const rest = t.slice(0, -u.length);
        if (u === 'liter') { if (['viertel', 'halb', 'halbe', 'dreiviertel'].includes(rest)) out.splice(j, 1, tok(rest, rest), tok('Liter', 'liter')); }
        else if (this.index.has(stem(rest))) out.splice(j, 1, tok(u, u), tok(out[j].raw.slice(0, rest.length), rest));
      }
      // „1,5 Prozent Fett“ gehört zum Lebensmittel, nicht zur Menge
      for (let i = 1; i < out.length; i++) if (out[i].t === 'prozent' && out[i - 1].num != null) { out.splice(i - 1, 2); if (out[i - 1]?.t === 'fett') out.splice(i - 1, 1); i = Math.max(0, i - 2); }
      return out;
    }
    number(a, n, tk, i) {
      // „zwei 200 Gramm Steaks“, „2 mal 3“; sonst gilt die letzte Zahl („zwei, drei Eier“)
      if (a.num != null && !a.unit && !ARTICLE.has(tk[i].t) && UNITS.get(tk[i + 1]?.t)?.[0] === 'g') { a.times *= a.num; a.num = n; return a; }
      if (a.unit && a.num != null) a = amount(); a.num = n; return a;
    }
    /** Einheit oder Lebensmittel? „Riegel Schokolade“ ist eine Einheit, „ein Riegel“ ein Lebensmittel. */
    unitHere(tk, i) { let j = i + 1; while (j < tk.length && (FILLER.has(tk[j].t) || SIZES.has(tk[j].t))) j++; return j < tk.length && !tk[j].sep && tk[j].num == null && !!this.match(tk, j); }
    /** „Haferflocken 50 Gramm“: trägt die Menge beim letzten Lebensmittel nach */
    late(hits, a, segment) {
      const l = hits[hits.length - 1]; if (!l?.food || l.weighed || l.segment !== segment || (a.num == null && !a.unit) || (l.topping && a.unit !== 'g')) return false;
      // „ein Bier 0,33“ sind Liter
      if (!a.unit && l.food.drink && count(a) < 1) { const one = count(a) * 1000, n = l.item.step > 0 ? l.item.grams / l.item.step : 0; Object.assign(l.item, { grams: round(one * Math.max(1, n)), step: one, unit: '' }); return true; }
      if (l.counted) return false; const r = this.resolve(l.food, null, a, false, '', 1); Object.assign(l.item, { grams: r.grams, step: r.step, unit: r.unit }); return true;
    }
    mealWord(tk, i) { const t = tk[i].t; return MEAL.get(t) ?? (MORNING.has(t) && BEFORE_MORNING.has(tk[i - 1]?.t) ? 'BREAKFAST' : null); }

    // ------------------------------------------------------------ Lebensmittel erkennen
    match(tk, from, noWith = false) {
      const x = tk[from]; if (x.sep || (x.num != null && ARTICLE.has(x.t)) || x.t === 'mit') return null; let end = from; while (end < tk.length && end - from < 5 && !tk[end].sep) end++;
      for (let n = end - from; n >= 1; n--) {
        const part = tk.slice(from, from + n), z = part[n - 1]; if ((noWith && part.some(t => t.t === 'mit')) || LINK.has(z.t)) continue; if (n === 1 && (x.num != null || FILLER.has(x.t) || LITTLE.has(x.t))) continue;
        const k = stem(part.map(t => t.t.replace(/[^\p{L}\p{N}]/gu, '')).join('')), f = this.index.get(k) ?? null, o = this.mine.get(k); if (o || f) return { food: f, own: o && (!f || key(o.name) !== key(f.name)) ? o : null, size: n, guess: false, many: PLURAL.test(z.t), tops: [], bread: false };
      }
      // Zusammengesetzte Wörter, auch wenn die Spracherkennung sie trennt („Käse Brot“)
      for (let n = Math.min(2, end - from); n >= 1; n--) { const part = tk.slice(from, from + n); if (part.some(t => t.num != null || FILLER.has(t.t) || LINK.has(t.t) || SIZES.has(t.t) || HALF.has(t.t) || t.t.length < 2)) continue; const c = this.compound(part.map(t => t.t).join(''), n); if (c) return c; }
      return x.num == null && !KNOWN.has(x.t) ? this.fuzzy(x.t) : null;
    }
    compound(w, n) {
      const s = stem(w);
      for (const [e, f] of this.endings) {
        if (!s.endsWith(e) || s.length - e.length < 2) continue; const rest = s.slice(0, -e.length); if (e === 'eis' && 'rpmw'.includes(rest.at(-1))) continue; // Reis, Speis, Mais, Beweis
        if (f.carries) { const t = this.tops(rest); if (t) return { food: f, own: null, size: n, guess: false, many: false, tops: t, bread: true }; }
        if (n === 1 && rest.length >= 3) return { food: f, own: null, size: 1, guess: true, many: false, tops: [], bread: false };
      } return null;
    }
    /** „kaseschinken“ → Käse, Schinken; null, wenn etwas übrig bleibt */
    tops(rest) { if (!rest) return []; for (let len = rest.length; len >= 2; len--) { const f = this.index.get(stem(rest.slice(0, len))); if (f?.n.b == null) continue; const t = this.tops(rest.slice(len)); if (t) return [f, ...t]; } return null; }
    /** Verhörer und Tippfehler: ein falscher Buchstabe, bei langen Wörtern zwei */
    fuzzy(w) {
      const k = stem(w); if (k.length < 5) return null; const allowed = k.length > 8 ? 2 : 1; let best = allowed + 1, found = new Set();
      for (const [q, f] of this.index) { if (q[0] !== k[0] || Math.abs(q.length - k.length) > allowed) continue; const d = this.distance(q, k); if (d < best) { best = d; found = new Set([f]); } else if (d === best && d <= allowed) found.add(f); }
      return found.size === 1 ? { food: [...found][0], own: null, size: 1, guess: true, many: false, tops: [], bread: false } : null;
    }
    distance(a, b) { let row = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); row = next; } return row[b.length]; }

    // ------------------------------------------------------------ Menge in Gramm
    /** add: 'b' = Belag auf einem Brot, 'k' = in einer Tasse Kaffee, '' = für sich */
    resolve(f, own, a, many, add, heads) {
      const drink = !!f?.drink, portion = f ? f.portion : own.grams, n = count(a), mult = a.each ? heads : 1;
      // „große Portion“ wird geschätzt, also auf glatte Zehner
      const tens = v => a.size !== 0 && v >= 100 ? Math.round(v / 10) * 10 : v, size = box => a.size === 0 ? 1 : a.unit === 'fl' && a.size > 0 ? 2 : this.sizeFactor(box ? null : f, a.size); let step = 0, unit = '', grams;
      if (a.unit === 'g') grams = n * a.part * mult;
      else if (a.unit) { const g = tens(this.weight(f, own, a.unit) * size(a.unit !== 'po' && a.unit !== 'st')); if (a.unit !== 'pr') { step = g; unit = a.unit; } grams = g * n * a.part * mult; }
      else if (drink && (a.part === .25 || a.part === .125)) grams = n * a.part * 1000; // „ein Viertel Rotwein“, „ein Achtel Weißwein“
      else if (a.pair && f && f.piece < 10) grams = f.n.hv ?? portion; // „ein paar Mandeln“ sind eine Handvoll
      else if (a.num != null || a.times !== 1) {
        const one = tens((a.pair && PAIRED.has(f?.name) ? f.piece * 2 / 3 : f?.piece ?? portion) * size(false));
        // „200 Nudeln“, „250 Milch“: so viele Stück isst niemand, gemeint sind Gramm
        if (n >= 20 && n * one > 1500) grams = n * mult; else { if (f?.n.st != null || n !== 1) { step = one; unit = drink ? '' : 'st'; } grams = one * n * a.part * mult; }
      } else if (add && f?.n[add] != null) grams = f.n[add] * heads * a.vague * a.part;
      else { const some = many && blank(a) ? f?.n.pl : null; if (f && f.n.st === f.portion) { step = f.piece * size(false); unit = drink ? '' : 'st'; } grams = (some ?? tens(portion * size(false))) * a.vague * a.part; }
      const v = own || f; return { grams: round(Math.min(9999, grams)), kcal: v.kcal, protein: v.protein, carbs: v.carbs, fat: v.fat, fiber: v.fiber ?? null, sugar: v.sugar ?? null, salt: v.salt ?? null, barcode: own?.barcode || null, drink, water: !!f?.water && !own, step, unit, likeName: '', heard: '' };
    }
    sizeFactor(f, size) { const to = f?.n[size > 0 ? 'gr' : 'kl']; return to != null ? to / f.piece : size > 0 ? 1.35 : .7; }
    weight(f, own, u) {
      if (f?.n[u] != null) return f.n[u]; const p = f?.portion ?? own.grams, drink = !!f?.drink;
      switch (u) { case 'st': return f?.n.xs ?? f?.piece ?? p; case 'sc': return f?.n.st ?? 30; case 'hf': return (f?.piece ?? p) / 2; case 'ta': return drink ? 200 : 150; case 'do': return drink ? 330 : 240; case 'pk': return Math.max(p, 150); }
      return { gl: 200, be: 200, fl: 500, te: 300, sl: 250, el: 15, tl: 5, hv: 30, ri: 40, ku: 50, tf: 100, pr: 1, sk: 30, sh: 20 }[u] ?? p;
    }
    /** So steht es im Tagebuch: wie gesagt, bei bloßer Mehrzahl wie in der Liste */
    display(f, spoken, m) { if (m.bread) return plain(f.name); if (key(spoken) === key(f.name) || UNITS.has(fold(spoken.split(' ')[0]))) return f.name; const lower = !hasUpper(spoken); return spoken.split(' ').map((w, i) => i === 0 || (lower && !LINK.has(fold(w))) ? title(w) : w).join(' '); }
  };
  return FoodSpeech;
})();
if (typeof module !== 'undefined') module.exports = FoodSpeech;
