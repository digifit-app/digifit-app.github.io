/* Supermarkt-Angebote und Vorrat (Android: ui/PantryScreens.kt) */
'use strict';
/** Was offen auf dem Einkaufszettel steht, Name ohne Menge */
const openNames = () => { const s = MealPlans.shop(); return [...new Set([...MealPlans.items(MealPlans.current(MealPlans.week()), MealPlans.recipes()).filter(i => !s.checked.includes(MealPlans.key(i))).map(i => i.name), ...s.own.filter(o => !o.done).map(o => Everyday.entry(o.name).name)])]; };
/** Abgehakte Zeilen, die noch nicht im Vorrat sind. Klopapier und Spülmittel gehören nicht dorthin. */
const bought = () => { const s = MealPlans.shop(); untrack(() => Pantry.forget(s)); return Pantry.fresh(MealPlans.items(MealPlans.current(MealPlans.week()), MealPlans.recipes()), s, Pantry.state()).filter(x => Everyday.aisle(x[1].name, x[1].cat) !== 'haus'); };
/** Auf die Liste, die auch beim Einkaufen zuerst aufgeht: die gemeinsame, sonst die eigene */
const shopFor = t => { const r = FamilyList.on.peek() ? FamilyList.add(t) : MealPlans.addText(t); toast(Everyday.said(r) || t + ' steht auf der Einkaufsliste'); };
const dots = (...l) => l.filter(Boolean).join(' · '), APP_ONLY = 'nur mit App oder Karte';
// ------------------------------------------------------------ Angebote
function OffersPage() {
  Offers.prune(); const choose = sig(!Offers.prefs.peek().markets.length), mode = sig('');
  // Nur beim Wechsel neu zeichnen, sonst schlösse sich beim Tippen das PLZ-Feld
  effect(() => mode(choose() || !Offers.prefs().markets.length ? 'pick' : Offers.draft() ? 'draft' : 'list'));
  return () => { const m = mode(); return untrack(() => m === 'pick' ? MarketPicker(() => choose(false)) : m === 'draft' ? DraftPanel() : OfferList(() => choose(true))); };
}
const PriceText = o => h('span.price', h('b', Offers.euro(o.price)), o.old > 0 ? h('small', 'statt ' + Offers.euro(o.old)) : null);
function OfferList(change) {
  const open = sig({}), O = Offers, read = async cam => { const [f] = await pickFiles('image/*', { camera: cam }); if (f) O.read(f); };
  return [() => {
    const l = O.list(), names = openNames(), stops = O.plan(names, l); if (!l.length) return null;
    return [Sect('Wo was kaufen'), stops.length ? null : P(names.length ? 'Von deiner Einkaufsliste ist gerade nichts im Angebot.' : 'Deine Einkaufsliste ist leer.'),
      stops.map(s => Panel(h('b.t18', s.market), h('small.dim', `${s.items.length} von ${names.length} auf deiner Liste sind hier im Angebot`), s.items.map(([n, o]) => Row(h('div.grow', h('b.w5', n), h('small.dim', dots(o.name.toLowerCase() !== n.toLowerCase() ? o.name : '', O.size(o), O.time(o), o.app ? APP_ONLY : ''))), PriceText(o)))))];
  }, () => Panel(L2('Deine Märkte'), h('div.stack.tight', O.prefs().markets.map(m => h('span', [Market.title(m), Market.address(m)].filter(Boolean).join(', ')))), Btn('Märkte ändern', change)),
  Panel(h('b.t20', 'Prospekt einlesen'), P('Fotografiere eine Prospektseite oder nimm ein Bildschirmfoto vom Online-Prospekt. Die KI liest die Preise ab, und auf deiner Einkaufsliste steht dann, wo es was günstiger gibt.'), () => O.busy() ? P('Die KI liest den Prospekt …', 'acc') : null, () => O.error() ? P(O.error(), 'amber') : null,
    () => [Btn('Prospekt fotografieren', () => needAi(() => read(true)), { filled: true, disabled: O.busy() }), Btn('Bild auswählen', () => needAi(() => read(false)), { disabled: O.busy() })], () => O.brands(O.prefs()).filter(b => O.PAGES[b]).map(b => Btn(`Prospekt von ${b} öffnen`, () => goURL(O.PAGES[b])))),
  () => {
    const l = O.list(); if (!l.length) return null;
    return [Sect('Alle Angebote'), [...by(l, o => o.market)].sort((a, b) => a[0] < b[0] ? -1 : 1).map(([m, x]) => { const on = open()[m]; return Panel(h('button.foldhead', { type: 'button', 'aria-expanded': String(!!on), onclick: () => open({ ...open.peek(), [m]: !on }) }, h('span.grow', h('b', m), h('small', `${x.length} ${x.length === 1 ? 'Angebot' : 'Angebote'}, bis ${O.day(x.map(o => o.until).sort().at(-1))}`)), h('i.chev', { class: on ? 'open' : '' }, icon('chevron_right', 20))),
      on ? [[...x].sort((a, b) => a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1).map(o => Row(h('div.grow', h('span.crn', o.name), h('small.dim', { style: 'display:block' }, dots(O.size(o), O.perText(o), O.time(o), o.app ? APP_ONLY : ''))), PriceText(o), AddBtn((o.keys[0] || o.name) + ' zur Einkaufsliste', () => { const n = o.keys[0] || o.name; MealPlans.addOwn(n); toast(n + ' steht auf der Einkaufsliste'); }))), Btn(`Angebote von ${m} löschen`, () => { const old = O.list.peek(); O.remove(m); undoable('Angebote gelöscht', () => O.list(old)); })] : null); }),
      h('small.fine', 'Die KI hat die Preise von deinem Foto abgelesen. Es gilt immer der Preis im Markt.')];
  }];
}
/** Was die KI gelesen hat, vor dem Übernehmen */
function DraftPanel() {
  const O = Offers, set = o => O.draft({ ...O.draft.peek(), ...o }), max = (a, b) => a > b ? a : b, min = (a, b) => a < b ? a : b;
  return () => {
    const d = O.draft(); if (!d) return null; const n = d.offers.filter(o => !d.off.includes(o.id)).length;
    return [Sect('Stimmt das so?'), Panel(L2('Welcher Markt?'), ChipRow([...new Set([...O.brands(O.prefs()), d.market])].filter(Boolean).map(b => Chip(b, b === d.market, () => set({ market: b })))), L2('Gültig'), Btns(DateBtn('Von ' + O.day(d.from), d.from, v => set({ from: v, until: max(v, d.until) })), DateBtn('Bis ' + O.day(d.until), d.until, v => set({ until: v, from: min(v, d.from), guessed: false }))), d.guessed ? P('Auf dem Foto stand kein Enddatum. Schau bitte kurz auf den Prospekt.', 'amber') : null),
      Panel(L2('Gelesen, tippe an, was nicht stimmt'), h('div', d.offers.map(o => { const on = !d.off.includes(o.id); return CheckRow(o.name, O.euro(o.price), on, () => set({ off: on ? [...d.off, o.id] : d.off.filter(x => x !== o.id) }), { strike: false, note: dots(o.old > 0 ? 'statt ' + O.euro(o.old) : '', O.size(o), o.app ? APP_ONLY : '') }); }))),
      Btn(!d.market ? 'Bitte den Markt wählen' : n === 1 ? '1 Angebot übernehmen' : n + ' Angebote übernehmen', () => { O.take(d); toast('Angebote übernommen'); }, { filled: true, disabled: !n || !d.market }), Btn('Verwerfen', () => O.draft(null))];
  };
}
function MarketPicker(done) {
  const O = Offers, near = sig([]), note = sig(''), find = sig(''), plz = Field('Deine PLZ', { num: true, max: 5, value: O.prefs.peek().plz, oninput: () => go() }), search = Field('Suchen, z. B. Lidl oder Straße', { oninput: v => find(v) });
  const go = async () => {
    const p = plz.value = plz.value.replace(/\D/g, '').slice(0, 5); near([]); note(''); if (p.length !== 5) return;
    try { const m = await O.map(); if (plz.value !== p) return; if (!m.knows(p)) return note('Diese PLZ kenne ich nicht. Bitte prüfe die Zahl.'); const l = m.near(p); near(l); O.setPlz(p); if (!l.length) note('Im Umkreis von 25 km ist kein Supermarkt eingetragen.'); } catch { note('Die Liste der Märkte ließ sich nicht laden. Ist Internet an?'); }
  }; go();
  const has = m => O.prefs().markets.some(x => Market.key(x) === Market.key(m)), row = (m, km) => CheckRow(Market.title(m), km == null ? m.city : nf(km, 1) + ' km', has(m), () => O.toggle(m), { strike: false, note: km == null ? '' : Market.address(m) });
  return [Panel(h('b.t20', 'Wo kaufst du ein?'), plz, () => note() ? P(note(), 'amber') : h('small.dim', 'Deine PLZ bleibt auf diesem Gerät.')),
    // Gewählte bleiben sichtbar, auch wenn sie woanders liegen, z. B. bei der Arbeit
    () => { const k = new Set(near().map(x => Market.key(x[0]))), l = O.prefs().markets.filter(m => !k.has(Market.key(m))); return l.length ? Panel(L2('Schon gewählt'), h('div', l.map(m => row(m)))) : null; },
    () => { const l = near(); return l.length ? Panel(L2('Märkte in der Nähe'), l.length > 20 ? search : null, () => { const w = find().trim().toLowerCase().split(/\s+/), r = l.filter(([m]) => { const t = `${Market.title(m)} ${m.chain} ${Market.address(m)}`.toLowerCase(); return w.every(x => t.includes(x)); }); return [r.length ? h('div', r.slice(0, 25).map(([m, km]) => row(m, km))) : P('Dazu ist in der Nähe nichts eingetragen.'), r.length > 25 ? h('small.dim', `Weitere ${r.length - 25} findest du über die Suche.`) : null]; }) : null; },
    () => { const n = O.prefs().markets.length; return Btn(!n ? 'Bitte mindestens einen Markt wählen' : n === 1 ? 'Mit 1 Markt weiter' : `Mit ${n} Märkten weiter`, done, { filled: true, disabled: !n }); }, () => near().length ? A('Märkte: © OpenStreetMap-Mitwirkende', 'https://www.openstreetmap.org/copyright', 'fine') : null];
}
// ------------------------------------------------------------ Vorrat
function PantryPage() {
  const S = Pantry.state, f = Field('Was hast du da? Z. B. 1 l Milch', { max: 80, ondone: () => add(f.value) }), add = t => { if (!t.trim()) return; const i = RecipeText.ingredient(t); f.value = ''; PantryDialog(Pantry.suggest((i?.name || t).slice(0, 60), i ? MealPlans.amount(i.amount, i.unit) : '', RecipeText.shelf(t))); };
  // Was gerade weg ist, bleibt bis zum Verlassen der Seite stehen: zum Nachkaufen oder Zurückholen
  const gone = sig([]), all = () => [...S().items, ...gone().filter(g => !S().items.some(i => i.id === g.id))], isGone = i => !S().items.some(x => x.id === i.id), forget = i => gone(gone.peek().filter(x => x.id !== i.id));
  const row = i => { if (isGone(i)) return h('div.row', h('div.pitem.grow.dim', h('span.crn', { style: 'text-decoration:line-through' }, i.name), h('small', 'Ist weg')), Btn('Zurück', () => { Pantry.put(i); forget(i); }, { cls: 'slim', aria: i.name + ' zurück in den Vorrat' }), Btn('Nachkaufen', () => { forget(i); shopFor(i.name); }, { cls: 'slim', active: true, aria: i.name + ' nachkaufen' })); const n = Pantry.left(i); return Row(h('button.pitem.grow', { type: 'button', 'aria-label': i.name + ' ändern', onclick: () => PantryDialog(i) }, h('span.crn', i.name + (i.amount ? ', ' + i.amount : '')), h('small', { class: n < 0 ? 'red' : n <= 1 ? 'amber' : 'dim' }, Pantry.dueText(i))), Btn('Ist weg', () => { gone([...gone.peek(), i]); Pantry.remove(i); }, { cls: 'slim', aria: i.name + ' ist weg' })); };
  return [BoughtPanel(), Panel(h('div.inrow', f, AddBtn('Lebensmittel', () => add(f.value))), canScan ? Btn('Barcode scannen', () => scanBarcode(async c => { const p = await Food.lookup(c).catch(() => null); if (p) { add(p.name); const x = Allergy.check(p.allergy, MealPlans.prefs.peek().allergies); if (x?.level === 'has' || x?.level === 'traces') toast(`${p.name.split(' · ')[0]}: ${x.title}`); } else toast('Barcode nicht gefunden. Bitte den Namen eintippen.', 4000); })) : null),
    () => all().length ? null : P('Noch nichts im Vorrat. Hake auf der Einkaufsliste ab, was du gekauft hast, dann steht es hier mit geschätzter Haltbarkeit.'),
    () => { const l = Pantry.soon(all()), use = [...new Set(Pantry.useUp(S().items).map(i => i.name))].slice(0, 6), b = MealPlans.busy(); return l.length ? [Sect('Zuerst essen'), Panel(l.map(row)), use.length ? [MealPlans.error() ? P(MealPlans.error(), 'amber') : null, Btn(b === 'recipe' ? 'Die KI sucht ein Rezept …' : 'Rezept damit vorschlagen', () => needAi(() => MealPlans.askRecipe('Bitte aufbrauchen: ' + use.join(', '), 'DINNER', MealPlans.prefs.peek().people, () => { Router.open('REZEPTE'); toast('Rezept ist da, was fehlt, steht auf der Einkaufsliste', 5000); })), { filled: true, disabled: !!b })] : null] : null; },
    () => { const s = new Set(Pantry.soon(all())); return Pantry.PLACES.map(([id, name]) => { const l = all().filter(i => !s.has(i) && i.place === id).sort((a, b) => a.until < b.until ? -1 : 1); return l.length ? [Sect(name), Panel(l.map(row))] : null; }); },
    Panel(Switch('Eingekauftes kommt von selbst in den Vorrat', AutoStock.on.peek(), AutoStock.on), h('small.dim', 'Sobald du es auf der Einkaufsliste abhakst. Gewürze und Haushaltssachen bleiben draußen.')),
    Panel(Switch('Erinnern, bevor etwas abläuft', Pantry.remind.peek().on, v => Pantry.remind({ ...Pantry.remind.peek(), on: v })), h('small.dim', 'Du bekommst nur eine Mitteilung, wenn heute oder morgen etwas weg muss. Im Browser geht das nur, solange DigiFit offen ist.'), () => { const r = Pantry.remind(); return r.on ? TimeBtn(r.minute, m => Pantry.remind({ ...Pantry.remind.peek(), minute: m })) : null; }),
    h('small.fine', 'Geschätzte Daten sind nur ein grober Richtwert. Es zählt, was auf der Packung steht. Nach dem Mindesthaltbarkeitsdatum ist vieles noch gut, nach dem Verbrauchsdatum bitte nicht mehr essen. Dein Vorrat bleibt in diesem Browser.')];
}
/** Abgehakt auf der Einkaufsliste: mit geschätzter Haltbarkeit übernehmen */
function BoughtPanel() {
  const off = sig(null); return dyn(() => {
    const l = bought(); if (!l.length) return null;
    // Gewürze und Öl stehen meist schon da und werden nicht einzeln verfolgt
    const o = off() || l.filter(x => x[1].cat === 'gewuerz').map(x => x[0]), take = l.filter(x => !o.includes(x[0])).map(x => x[1]);
    return Panel(h('b.t20', 'Frisch eingekauft'), P('Das hast du auf der Einkaufsliste abgehakt. Was davon soll in den Vorrat? Das Datum von der Packung kannst du danach eintragen.'), h('div', l.map(([k, i]) => CheckRow(i.name, i.amount, !o.includes(k), () => off(o.includes(k) ? o.filter(x => x !== k) : [...o, k]), { strike: false, note: Pantry.dueText(i) }))),
      Btn(take.length ? take.length + ' in den Vorrat' : 'Nichts davon übernehmen', () => { const old = Pantry.state.peek(); Pantry.stock(take, l.map(x => x[0])); off(null); undoable(take.length ? 'In den Vorrat gelegt' : 'Erledigt', () => Pantry.state(old)); }, { filled: true }));
  });
}
/** Uhrzeit wählen; m = Minuten seit Mitternacht */
const TimeBtn = (m, pick, text = t => `Um ${t} Uhr`) => { const v = `${p2(Math.trunc(m / 60))}:${p2(m % 60)}`, i = h('input', { type: 'time', value: v, 'aria-label': 'Uhrzeit', onchange: () => { const [a, b] = i.value.split(':').map(Number); if (isFinite(a) && isFinite(b)) pick(a * 60 + b); } }); return h('label.btn.datebtn', { onclick: e => { if (e.target !== i) return; try { i.showPicker?.(); } catch { } } }, h('span', text(v)), i); };
function PantryDialog(item) {
  const isNew = !Pantry.state.peek().items.some(x => x.id === item.id);
  dialog(isNew ? 'In den Vorrat' : item.name, close => {
    const s = sig(item), set = o => s({ ...s.peek(), ...o }), note = sig(''), name = Field('Name', { max: 60, value: item.name, oninput: v => set({ name: v }) }), typed = Field('Datum eintippen, z. B. 12.01.27', { label: 'Datum von der Packung', oninput: v => { if (v.replace(/\D/g, '').length < 4) return note(''); const d = BestBefore.find(v); if (d) { set({ until: d, guessed: false }); note(''); } else note('Dieses Datum verstehe ich nicht. Bitte so wie auf der Packung eintippen.'); } });
    return [name, () => h('b', Pantry.dueText(s())), typed, () => note() ? P(note(), 'amber') : null, () => DateBtn('Datum im Kalender wählen', s().until, v => { set({ until: v, guessed: false }); typed.value = ''; note(''); }), L2('Auf der Packung steht'), () => Segmented(['Mindestens haltbar', 'Zu verbrauchen'], s().useBy ? 1 : 0, i => set({ useBy: i === 1 })), L2('Wo liegt es?'), () => Segmented(['Kühl', 'Schrank', 'Gefroren'], Math.max(0, Pantry.PLACES.findIndex(p => p[0] === s().place)), i => set({ place: Pantry.PLACES[i][0] })),
      () => !isNew && s().place !== 'tk' && Pantry.left(s()) >= 0 ? Btn('Einfrieren, dann etwa 3 Monate haltbar', () => { Pantry.freeze(s.peek()); close(); undoable(item.name + ' eingefroren', () => Pantry.put(item)); }) : null, () => Btns(Btn('Abbrechen', close), Btn('Speichern', () => { const i = s.peek(); Pantry.put({ ...i, name: i.name.trim() }); close(); }, { filled: true, disabled: !s().name.trim() }))];
  });
}
