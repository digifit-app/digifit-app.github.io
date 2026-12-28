/* Schuhe (Kilometer je Paar), Zeitprognose für Läufe und der Knopf „Als Datei teilen“. Regeln: lauf.js */
'use strict';
ICONS.sneaker = '<path d="M2 16.500h20v-1.200c0-1.700-1.100-2.700-2.700-3.100l-3.400-.8c-1-.3-1.800-.9-2.300-1.800L11.500 6 9.800 7.100c-1.300.8-2.900.8-4.200 0L4 6.100C2.700 7.500 2 9.500 2 11.500v5zm0 1.500v1.500h20V18H2z"/>';
const ShoeRack = {
  s: fileSig('shoes.json', { shoes: [], worn: {} }), runs: () => Workouts.list().map(w => ({ sport: Sports.ios(w.sport), start: w.start, meters: w.meters })),
  km() { return Shoes.km(this.s(), this.runs()); },
  now: (kind, s = ShoeRack.s()) => Shoes.at(s.shoes, kind, Date.now()),
  /** Paare, die gerade dran sind: beim Laufen, beim Gehen */
  current() { return [...new Set(['run', 'walk'].map(k => this.now(k)).filter(Boolean))]; },
  put(x) { const s = this.s.peek(), has = s.shoes.some(y => y.id === x.id); this.s({ ...s, shoes: has ? s.shoes.map(y => y.id === x.id ? x : y) : [...s.shoes, x] }); },
  /** Ab jetzt dieses Paar */
  use(x) { this.put({ ...x, gone: null, uses: [...x.uses, Date.now()].slice(-60) }); },
  wear(w, id) { const s = this.s.peek(); this.s({ ...s, worn: { ...s.worn, [Shoes.key(w.start)]: id } }); },
  onFoot: () => Workouts.list().some(w => w.meters > 0 && Shoes.FEET[Sports.ios(w.sport)]),
};
const shoeColor = (km, x) => ['var(--green)', 'var(--amber)', 'var(--red)'][Shoes.level(km, x.limit)], shoeKm = (km, x) => `${nf(km)} von ${nf(x.limit)} km`, shoeKind = x => ({ run: 'Zum Laufen', walk: 'Zum Gehen', all: 'Zum Laufen und Gehen' })[x.kind];
/** Im Reiter „Training“: eine Zeile, erst wenn es ein Training zu Fuß gibt */
function ShoeLine() {
  const s = ShoeRack.s(); if (!s.shoes.length) return ShoeRack.onFoot() ? AskCard('sneaker', Hue.distance, 'Kilometer je Schuhpaar zählen', () => Nav.open('SCHUHE')) : null;
  const km = ShoeRack.km(), l = ShoeRack.current();
  return Tap(() => Nav.open('SCHUHE'), l.length ? l.map(x => h('div.shoe', IconChip('sneaker', Hue.distance, 38), h('div.grow', h('b', x.name), h('small.dim', Shoes.note(km[x.id], x.limit)), Bar(km[x.id] / x.limit, shoeColor(km[x.id], x))), h('b.shoekm', nf(km[x.id]) + ' km'))) : Row(IconChip('sneaker', Hue.distance, 38), h('b.grow', 'Schuhe'), Go('Öffnen')));
}
function ShoesPage() {
  const card = (x, km, now) => Card({ class: 'shoecard' }, h('button.exrow', { type: 'button', onclick: () => ShoeEdit(x) }, IconChip('sneaker', x.gone ? Hue.battery : Hue.distance, 40), h('div.grow', h('b', x.name), h('small', x.gone ? 'Weggelegt am ' + fDate(x.gone) : shoeKind(x) + (now ? ' · gerade dran' : ''))), h('div.right', h('b', nf(km) + ' km'), h('small', 'von ' + nf(x.limit))), icon('chevron_right', 20)),
    x.gone ? null : [Bar(km / x.limit, shoeColor(km, x)), Row(h('small.grow', { style: { color: Shoes.level(km, x.limit) ? shoeColor(km, x) : 'var(--dim)' } }, Shoes.note(km, x.limit)), now ? null : h('button.link', { type: 'button', onclick: () => { ShoeRack.use(x); toast(`Ab jetzt zählt ${x.name}.`); } }, 'Ab jetzt tragen'))]);
  return [() => {
    const s = ShoeRack.s(), km = ShoeRack.km(), cur = ShoeRack.current(), on = s.shoes.filter(x => x.gone == null), off = s.shoes.filter(x => x.gone != null).sort((a, b) => b.gone - a.gone);
    return [on.length ? null : P('Trag ein, welche Schuhe du anhast. DigiFit zählt dann die Kilometer deiner Trainings mit und sagt dir, wann es Zeit für neue ist.'), [...on].sort((a, b) => cur.includes(b) - cur.includes(a)).map(x => card(x, km[x.id], cur.includes(x))),
      Btn('Schuhe hinzufügen', () => ShoeEdit(), { icon: 'add', filled: !on.length }), on.length > 1 ? P('Hattest du bei einem Training andere Schuhe an, änderst du das im Training selbst.') : null,
      off.length ? [Sect('Weggelegt'), off.map(x => card(x, km[x.id], false))] : null, P('Viele Laufschuhe halten etwa 500 bis 800 km. Danach dämpfen sie schlechter. Die Grenze stellst du bei jedem Paar selbst ein.')];
  }];
}
/** Paar anlegen oder ändern */
function ShoeEdit(x) {
  let name = x?.name || '', start = x?.start || 0, limit = x?.limit || Shoes.LIMIT; const kind = sig(x?.kind || (ShoeRack.now('run', ShoeRack.s.peek()) ? 'walk' : 'run'));
  dialog(x ? 'Schuhe ändern' : 'Neue Schuhe', close => {
    const save = () => { const n = { ...(x || { id: uuid(), uses: [Day.today()], gone: null }), name: name.trim() || (kind.peek() === 'walk' ? 'Schuhe' : 'Laufschuhe'), kind: kind.peek(), start, limit }; ShoeRack.put(n); close(); if (!x) toast('Gespeichert. Kilometer ab heute zählen mit.'); };
    return [Field('Name, z. B. Pegasus 40', { value: name, max: 40, label: 'Name der Schuhe', oninput: v => { name = v; }, ondone: save }), () => Segmented(Shoes.KINDS.map(k => k[1]), Shoes.KINDS.findIndex(k => k[0] === kind()), i => kind(Shoes.KINDS[i][0])),
      Stepper('Schon gelaufen', start, 'km', v => { start = v; }, { max: 3000, step: 10 }), Stepper('Neue Schuhe ab', limit, 'km', v => { limit = v; }, { min: Shoes.LIMITS[0], max: Shoes.LIMITS[1], step: 50 }), Btn('Speichern', save, { filled: true }),
      x ? Btns(Btn(x.gone ? 'Wieder tragen' : 'Weglegen', () => { close(); if (x.gone) { ShoeRack.use(x); toast(`Ab jetzt zählt ${x.name}.`); } else { ShoeRack.put({ ...x, gone: Date.now() }); undoable(`${x.name} weggelegt`, () => ShoeRack.put(x)); } }), Btn('Löschen', () => { const all = ShoeRack.s.peek(); close(); ShoeRack.s({ shoes: all.shoes.filter(y => y.id !== x.id), worn: Object.fromEntries(Object.entries(all.worn).filter(([, id]) => id !== x.id)) }); undoable(`${x.name} gelöscht`, () => ShoeRack.s(all)); })) : null];
  });
}
/** Auf der Seite eines Trainings: welche Schuhe dabei waren */
function ShoeOfWorkout(w) {
  const sp = Sports.ios(w.sport); if (!(w.meters > 0) || !Shoes.FEET[sp]) return null;
  return () => {
    const s = ShoeRack.s(); if (!s.shoes.length) return null; const x = Shoes.of(s, sp, w.start);
    const pick = () => dialog('Welche Schuhe?', close => { const go = id => { ShoeRack.wear(w, id); close(); }; return [...s.shoes.filter(y => y.gone == null || y === x || y.gone > w.start).map(y => Btn(y.name, () => go(y.id), { active: y === x })), Btn('Andere Schuhe', () => go(''), { active: !x })]; });
    return Panel(Row(IconChip('sneaker', Hue.distance, 34), h('div.grow', h('small.dim', 'Schuhe'), h('b.shoename', x ? x.name : 'Nicht gezählt')), h('button.link', { type: 'button', onclick: pick }, 'Ändern')));
  };
}
/** Datei für Strava und andere: GPX mit Strecke und Puls, ohne GPS TCX mit Puls */
function WorkoutFile(w) {
  const hr = (w.hr || []).filter(x => x.v > 0), kind = RunFile.kind(w.route?.length || 0, hr.length), sp = Sports.ios(w.sport); if (!kind) return null;
  const save = () => shareFile(`DigiFit-${Day.key(w.start)}-${fTime(w.start).replace(':', '')}.${kind}`, kind === 'gpx' ? RunFile.gpx(sport(w.sport).label, sp, w.route, hr) : RunFile.tcx(sp, w.start, workSecs(w), w.meters, w.kcal, hr), kind === 'gpx' ? 'application/gpx+xml' : 'application/vnd.garmin.tcx+xml');
  return [Btns(Btn('Als Datei teilen', save, { icon: 'share' }), kind === 'gpx' ? Btn('Als Route teilen', () => needPro('ROUTEN', () => ShareRoute(w.route, sp)), { icon: Pro.active() ? 'map' : 'lock' }) : null), h('small.fine', kind === 'gpx' ? 'Die Datei kannst du bei Strava, Komoot oder Garmin hochladen. Darin steht deine genaue Strecke mit Start und Ziel.' : 'Die Datei mit Zeit und Puls kannst du bei Strava oder Garmin hochladen.')];
}
/** In der Statistik: welche Zeit gerade drin ist */
function ForecastCard() {
  const all = Workouts.list().filter(w => Shoes.FEET[Sports.ios(w.sport)] === 'run' && w.meters > 0).map(w => ({ start: w.start, secs: workSecs(w), meters: w.meters })); if (!all.length) return null;
  const end = Date.now(), pro = Pro.active(), from = end - (pro ? RunForecast.DAYS : 7) * DAY, l = RunForecast.of(all, from, end), trend = pro && l.length ? RunForecast.trend(l, RunForecast.of(all, from - RunForecast.DAYS * DAY, from)) : null, free = pro ? null : P('Free rechnet mit den Läufen der letzten 7 Tage, Pro mit den letzten 90 Tagen.');
  if (!l.length) return Panel(Row(IconChip('timer', Hue.training), L2('Zeitprognose')), P('Lauf mindestens 3 km am Stück. Dann steht hier, welche Zeit du auf 5 km, 10 km und mehr schaffen kannst.'), free);
  return Panel(Row(IconChip('timer', Hue.training), L2('Zeitprognose')), h('div.forecast', l.map(p => h('div', h('div.grow', h('b', p.label.replace('Halbm', 'Halb\u00adm')), h('small', `aus ${nf(p.run.meters / 1000, 1)} km am ${dt(p.run.start, { day: 'numeric', month: 'numeric' })}`)), h('div.right', h('b', RunForecast.text(p.secs)), h('small', `${RunForecast.pace(p.pace)} pro km`))))), trend ? P(trend) : null,
    h('small.fine', `Hochgerechnet aus deinem besten Lauf (Formel von Riegel). Bist du im Training gemütlich unterwegs, geht im Wettkampf meist mehr.${l.some(p => p.goal === 3) ? ' Den Marathon laufen viele langsamer als berechnet, wenn lange Läufe im Training fehlen.' : ''}`), free);
}
