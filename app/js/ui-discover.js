/* Entdecken: Suche in der Nähe, Ideen und Merkliste (Android: ui/DiscoverScreens.kt) */
'use strict';
const GROUP_LOOK = { arzt: ['monitor_heart', '#FF375F'], physio: ['self_improvement', '#1DB8A0'], fitness: ['fitness_center', '#8B6CFF'], sport: ['directions_run', '#FF6B3D'], ausflug: ['map', '#22B573'], hobby: ['palette', '#B45CF0'] };
/** Was gerade gesucht wird. Bleibt stehen, während ein Ort offen ist. */
const Disc = {
  tab: sig(0), q: sig(''), group: sig(''), kind: sig(-1), now: sig(false), shown: sig(20), plz: sig(null), center: sig(null), gps: sig(false), note: sig(''), spots: sig(null), mood: sig(''), run: 0,
  go(t) { this.tab(t); const v = $('#view .scroll'); if (v) v.scrollTop = 0; }, search(q) { this.q(q); this.pick(''); this.go(0); }, pick(g) { this.group(g); this.kind(-1); this.shown(20); },
  async look(plz) { this.gps(false); this.plz(plz); this.note(''); this.center(null); this.spots(null); const n = ++this.run; if (plz.length !== 5) return; try { const c = await Discover.center(plz); if (n !== this.run) return; if (!c) return this.note('Diese PLZ kenne ich nicht. Bitte prüfe die Zahl.'); Discover.where({ ...Discover.where.peek(), plz }); this.center(c); this.load(); } catch { if (n === this.run) this.note(OFFLINE); } },
  async locate() { this.note('Ich suche deinen Standort …'); const n = ++this.run; try { const p = await Geo.get(); if (n !== this.run) return; this.note(''); this.gps(true); this.center({ lat: p.lat, lon: p.lon }); this.load(); } catch (e) { if (n === this.run) this.note(e.message + ' Du kannst auch deine PLZ eingeben.'); } },
  km(km) { Discover.where({ ...Discover.where.peek(), km }); this.shown(20); if (this.center.peek()) this.load(); },
  async load() { const n = ++this.run, c = this.center.peek(); this.spots(null); this.note(''); try { const l = await Discover.near(c.lat, c.lon, Discover.where.peek().km); if (n === this.run) this.spots(l); } catch { if (n === this.run) this.note(OFFLINE); } },
};
const KMS = [5, 10, 25, 50];
const OFFLINE = 'Die Orte konnten nicht geladen werden. Bist du mit dem Internet verbunden?';
const HChips = (...k) => h('div.hchips', ...k), FilterChip = (t, on, f, color) => h('button.fchip', { class: on ? 'on' : '', 'aria-pressed': String(on), onclick: f, style: color ? { '--c': color } : null, type: 'button' }, t);
const Ext = (t, href, o = {}) => h('a.btn', { href, class: o.filled ? 'filled' : '', target: /^http/.test(href) ? '_blank' : null, rel: 'noopener noreferrer' }, t);
const Mark = (on, what, f) => h('button.mark', { class: on ? 'on' : '', 'aria-pressed': String(on), 'aria-label': what + ' merken', onclick: f, type: 'button' }, icon(on ? 'bookmark' : 'bookmark_border', 26));
const savePlace = p => { const w = untrack(() => Wishes.of(p)); if (w) return Wishes.drop(w); Wishes.add({ title: Place.title(p), text: p.kind, place: p }); toast('Steht auf deiner Merkliste.'); };
function DiscoverPage() {
  Discover.load().catch(() => Disc.note(OFFLINE)); if (Disc.plz.peek() === null) Disc.look(Discover.where.peek().plz);
  return [() => { const n = Wishes.list().filter(w => !w.done).length; return Segmented(['Suchen', 'Ideen', n ? `Merkliste (${n})` : 'Merkliste'], Disc.tab(), i => Disc.go(i)); }, () => { const t = Disc.tab(); return !Discover.cat() ? P(Disc.note() || 'Einen Moment …') : untrack([SearchTab, IdeasTab, WishTab][t]); }];
}
// ------------------------------------------------------------ Suchen
function SearchTab() {
  const q = Field('Was suchst du? Z. B. Zahnarzt', { value: Disc.q.peek(), max: 60, type: 'search', oninput: v => { Disc.q(v); Disc.shown(20); }, ondone: () => q.blur() });
  const plz = Field('Deine PLZ', { value: Disc.gps.peek() ? '' : Disc.plz.peek() || '', max: 5, oninput: v => { const p = v.replace(/\D/g, ''); if (p !== v) plz.value = p; Disc.look(p); } }); plz.inputMode = 'numeric'; effect(() => { const g = Disc.gps(); plz.placeholder = g ? 'Dein Standort' : 'Deine PLZ'; if (g) plz.value = ''; });
  return [Panel(q, h('div.inrow', plz, () => Btn('Standort', () => Disc.locate(), { active: Disc.gps() })), () => Segmented(KMS.map(k => k + ' km'), KMS.indexOf(Discover.where().km), i => Disc.km(KMS[i])), () => Disc.note() ? P(Disc.note(), 'amber') : P('Deine Suche bleibt in diesem Browser. Geladen werden nur die Listen für deine Gegend.')), dyn(Results)];
}
function Results() {
  const cat = Discover.cat(), g = Disc.group(), q = Disc.q(), c = Disc.center(), spots = Disc.spots(), km = Discover.where().km, look = GROUP_LOOK[g];
  if (!g && !q.trim()) return [h('div.grid2.tight', cat.gruppen.map(x => h('button.panel.tap.dgroup', { onclick: () => Disc.pick(x.id), type: 'button' }, icon(GROUP_LOOK[x.id][0], 28, GROUP_LOOK[x.id][1]), h('b', x.titel)))), !c ? (Disc.note() ? null : P('Gib deine PLZ ein oder tippe auf „Standort“, dann zeige ich dir, was es in der Nähe gibt.')) : [P(spots ? `${nf(spots.length)} Orte im Umkreis von ${km} km` : Disc.note() ? '' : 'Ich suche …'), SourceNote()]];
  const all = spots ? Discover.find(spots, q, g) : [], n = new Map(); if (g) all.forEach(s => s.kinds.forEach(k => { if (cat.arten[k].gruppe === g) n.set(k, (n.get(k) || 0) + 1); }));
  /* Nur Arten anbieten, die es hier gibt, die häufigsten zuerst */
  const kinds = [...n].sort((a, b) => b[1] - a[1]).map(x => x[0]), kind = Disc.kind(), open = Disc.now(), timed = open || all.some(s => s.place.hours), hits = all.filter(s => (kind < 0 || s.kinds.includes(kind)) && (!open || OpenHours.status(s.place.hours)?.open)), shown = Disc.shown();
  return [HChips(FilterChip('Alles', !g, () => Disc.pick('')), cat.gruppen.map(x => FilterChip(x.titel, x.id === g, () => Disc.pick(x.id === g ? '' : x.id), GROUP_LOOK[x.id][1]))), g === 'arzt' ? P('Im Notfall wähle die 112. Praxis zu? Dann hilft die 116117.', 'txt') : null,
    !c ? (Disc.note() ? null : P('Gib oben deine PLZ ein oder tippe auf „Standort“.', 'amber')) : [kinds.length > 1 || timed ? HChips(timed ? FilterChip('Jetzt geöffnet', open, () => { Disc.now(!open); Disc.shown(20); }, 'var(--green)') : null, (kinds.length > 1 ? kinds : []).map(k => FilterChip(cat.arten[k].titel, k === kind, () => { Disc.kind(k === kind ? -1 : k); Disc.shown(20); }, look[1]))) : null,
      !spots ? (Disc.note() ? null : P('Ich suche …')) : !hits.length ? [P(open ? `Im Umkreis von ${km} km hat dazu gerade nichts geöffnet, soweit Zeiten eingetragen sind.` : `Im Umkreis von ${km} km ist dazu nichts eingetragen.`), open ? Btn('Auch geschlossene zeigen', () => Disc.now(false)) : null, km < 50 ? Btn('Bis 50 km suchen', () => Disc.km(50)) : null] : [P((hits.length === 1 ? '1 Treffer' : nf(hits.length) + ' Treffer, der nächste zuerst') + (Disc.gps() ? '' : `. Gemessen ab der Mitte von ${Disc.plz()}.`)), open ? P('Orte ohne eingetragene Zeiten sind ausgeblendet.') : null, Card({ class: 'dlist' }, hits.slice(0, shown).map(s => SpotRow(s, cat, g, kind))), hits.length > shown ? Btn('Mehr zeigen', () => Disc.shown(shown + 20)) : null],
      g === 'arzt' ? Panel(P('Abends, nachts und am Wochenende hilft der ärztliche Bereitschaftsdienst unter 116117. Dort gibt es auch Termine bei Fachärzten.', 'txt'), h('div.grid2.tight', Ext('116117 anrufen', 'tel:116117'), Ext('Termin online', 'https://www.116117.de'))) : null, SourceNote()]];
}
const SourceNote = () => [P('Freiwillige tragen diese Orte ein, manches fehlt oder ist veraltet. Ruf am besten vorher an.'), h('a.fine.dsource', { href: 'https://www.openstreetmap.org/copyright', target: '_blank', rel: 'noopener noreferrer' }, `Stand ${Discover.cat.peek().stand.split('-').reverse().map(Number).join('.')}, © OpenStreetMap-Mitwirkende`)];
/** „Jetzt geöffnet bis 18:00“. Bleibt weg, wenn sich die Zeiten nicht sicher lesen lassen. */
const OpenLine = (p, tag) => { const s = p.hours ? OpenHours.status(p.hours) : null; return s ? h(tag, { class: s.open ? 'green' : 'dim' }, s.text) : null; };
function SpotRow(s, cat, group, kind) {
  /* Zuerst die Art nennen, nach der gerade gesucht wird */
  const p = s.place, first = k => k === kind || (kind < 0 && cat.arten[k].gruppe === group), names = [...s.kinds].sort((a, b) => first(b) - first(a)).map(k => cat.arten[k].titel), t = Place.title(p);
  return h('div.drow', h('button.grow', { onclick: () => Nav.open('ORT', p), type: 'button' }, h('b', t), h('span', [Discover.km(s.km), ...names.slice(0, 2).filter(x => x !== t)].join(' · ')), Place.address(p) ? h('small', Place.address(p)) : null, OpenLine(p, 'small')), dyn(() => Mark(!!Wishes.of(p), t, () => savePlace(p))));
}
// ------------------------------------------------------------ Ein Ort
function PlacePage(p) {
  const note = () => untrack(() => Wishes.of(p));
  return [Panel(h('b.t20', Place.title(p)), P(Place.address(p) || 'Keine Adresse eingetragen, die Karte zeigt die Stelle.', 'txt'), p.phone ? P(p.phone) : null), p.hours ? Panel(L2('Öffnungszeiten'), OpenLine(p, 'b.t17'), p.hours.split('; ').map(x => P(x, 'txt'))) : null,
    () => { const on = !!Wishes.of(p); return Btn(on ? 'Von der Merkliste nehmen' : 'Auf die Merkliste', () => savePlace(p), { filled: !on }); }, p.phone ? Ext('Anrufen', 'tel:' + p.phone.replace(/[^\d+]/g, '')) : null, Ext('Auf der Karte zeigen', Place.map(p)), Place.url(p) ? Ext('Webseite öffnen', Place.url(p)) : null,
    (() => { const on = sig(!!note()); effect(() => on(!!Wishes.of(p))); return dyn(() => on() ? Panel(L2('Deine Notiz'), Field('Z. B. Probestunde ausmachen', { area: true, max: 300, value: note().note, oninput: v => Wishes.put({ ...note(), note: v }) })) : null); })(), () => Discover.cat() ? SourceNote() : null];
}
// ------------------------------------------------------------ Ideen
function IdeasTab() {
  const cat = Discover.cat.peek();
  return dyn(() => { const m = Disc.mood(); return [HChips(FilterChip('Alle', !m, () => Disc.mood('')), cat.stimmung.map(x => FilterChip(x.titel, x.id === m, () => Disc.mood(x.id === m ? '' : x.id)))), cat.ideen.filter(i => !m || i.tags.includes(m)).map(i => Panel(h('div.row', h('div.grow', h('b.t17', i.titel), P(i.text)), dyn(() => { const w = Wishes.idea(i); return Mark(!!w, i.titel, () => { if (w) return Wishes.drop(w); Wishes.add({ title: i.titel, text: i.text, search: i.suche }); toast('Steht auf deiner Merkliste.'); }); })), i.suche ? h('button.dlink', { onclick: () => Disc.search(i.suche), type: 'button' }, 'In der Nähe suchen') : null))]; });
}
// ------------------------------------------------------------ Merkliste
function WishTab() {
  const f = Field('Was möchtest du machen?', { max: 80, ondone: () => add() }), add = () => { if (!f.value.trim()) return; Wishes.add({ title: f.value.trim() }); f.value = ''; };
  return [Panel(h('div.inrow', f, AddBtn('Eintrag', add))), () => { const l = Wishes.list(), S = (t, x) => x.length ? [Sect(t), Card({ class: 'dlist' }, x.map(WishRow))] : null; return !l.length ? [P('Hier sammelst du, was du machen möchtest. Merke dir Orte aus der Suche, nimm eine Idee oder schreib selbst etwas auf.'), Btns(Btn('Suchen', () => Disc.go(0)), Btn('Ideen', () => Disc.go(1)))] : [S('Möchte ich machen', l.filter(w => !w.done)), S('Schon gemacht', l.filter(w => w.done)), P('Deine Merkliste bleibt in diesem Browser. Löschst du die Browserdaten, ist sie weg.')]; }];
}
function WishRow(w) {
  const sub = (w.place ? [w.text === w.title ? '' : w.text, Place.address(w.place)] : [w.text]).filter(Boolean).join(' · ');
  return h('div.drow', { class: w.done ? 'did' : '' }, h('button.dcheck', { role: 'checkbox', 'aria-checked': String(w.done), 'aria-label': w.title + ' gemacht', onclick: () => { Wishes.put({ ...w, done: !w.done }); if (!w.done) undoable('Geschafft: ' + w.title, () => Wishes.put(w)); }, type: 'button' }, h('i', w.done ? icon('check', 17) : null)),
    h('button.grow', { onclick: () => w.place ? Nav.open('ORT', w.place) : WishEditor(w), type: 'button' }, h('b', w.title), sub ? h('span', sub) : null, w.note ? h('span.txt', w.note) : null), h('button.x', { 'aria-label': w.title + ' entfernen', onclick: () => Wishes.drop(w), type: 'button' }, icon('close', 18)));
}
/** Idee oder eigener Eintrag: Name und Notiz ändern, passende Orte suchen */
function WishEditor(w) {
  dialog('Eintrag ändern', close => { const t = Field('Was?', { value: w.title, max: 80 }), n = Field('Notiz, z. B. mit wem oder wann', { value: w.note, max: 300, area: true }), keep = () => { if (!t.value.trim()) { toast('Bitte schreib auf, was du machen möchtest.'); return false; } Wishes.put({ ...w, title: t.value.trim(), note: n.value.trim() }); close(); return true; };
    return [t, n, Btn('In der Nähe suchen', () => { if (keep()) Disc.search(w.search || t.value.trim()); }), Btn('Speichern', keep, { filled: true })]; });
}
