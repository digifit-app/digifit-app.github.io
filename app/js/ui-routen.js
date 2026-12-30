/* Routen aussuchen: Katalog aus OpenStreetMap und Routen anderer Nutzer, Bestenliste mit Freunde-Filter, Link zum Weitergeben.
   Gegenstücke: Android fitness/RouteFind.kt und ui/RoutesScreen.kt, iPhone Fitness/RouteFind.swift und Cloud/Routes.swift. Server: fertige-routen/server/021_fertige_routen.sql */
'use strict';
const RouteFind = {
  KINDS: [[null, 'Alle'], ['run', 'Laufen'], ['cycle', 'Rad'], ['hike', 'Wandern'], ['kayak', 'Paddeln']],
  /** Längen in km: [von, bis, Text]. Mit dem Rad ist man weiter unterwegs. */
  lengths: k => k === 'cycle' ? [[0, 20, 'bis 20 km'], [20, 40, '20–40 km'], [40, 80, '40–80 km'], [80, 1e5, 'über 80 km']] : [[0, 5, 'bis 5 km'], [5, 10, '5–10 km'], [10, 20, '10–20 km'], [20, 1e5, 'über 20 km']],
  FOOT: ['run', 'walk', 'hike', 'trail'], BIKE: ['cycle', 'mtb'],
  /** Zählt die Zeit mit dieser Sportart (iPhone-Kennung)? Zu Fuß gegen zu Fuß, Rad gegen Rad, E-Bike nicht gegen Rad. */
  fair(kind, sport) { const F = this.FOOT, B = this.BIKE; return F.includes(kind) ? F.includes(sport) : B.includes(kind) ? B.includes(sport) : true; },
  link: r => 'https://digifit-app.github.io/app/#route=' + r.id,
  text: r => `${r.title}, ${nf(r.distance_m / 1000, 1)} km${r.place ? ' bei ' + r.place : ''}. ${r.kind === 'cycle' ? 'Fährst' : r.kind === 'run' ? 'Läufst' : 'Kommst'} du mit?\n${RouteFind.link(r)}`,
};
const ROUTE_ID = /route=([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})/;
Object.assign(Routes, {
  /** null, wenn der Server nicht antwortet */
  async search(o) { try { const l = await Cloud.rpc('routes_search', o); return (l || []).filter(r => !Moderation.has(r.creator)); } catch { return null; } },
  async one(id) { return (await this.search({ rid: id }))?.[0] || null; },
  friends(id) { return Social.list(() => Cloud.rpc('route_leaderboard_friends', { r: id })); },
  /** Geteilter Link: die Route öffnen, ohne Konto erst zur Anmeldung */
  wanted: null,
  openLink() { const m = ROUTE_ID.exec(location.hash); if (m) { history.replaceState(history.state, '', location.pathname); this.wanted = m[1]; } if (!this.wanted) return; if (!Cloud.me) return m && Router.open('ROUTEN'); const id = this.wanted; this.wanted = null; this.one(id).then(r => r ? Nav.open('ROUTEINFO', r) : toast('Diese Route gibt es nicht mehr oder sie ist nur für Freunde sichtbar.')); },
});
const RouteRow = r => Tap(() => Nav.open('ROUTEINFO', r), Row(icon('route', 20), h('b.grow', r.title), h('b.acc', nf(r.distance_m / 1000, 1) + ' km')),
  h('small.dim', [routeKind(r.kind), r.loop ? 'Rundweg' : null, r.place, r.away_km != null ? nf(r.away_km, 1) + ' km entfernt' : null, r.visibility === 'friends' ? 'nur Freunde' : null].filter(Boolean).join(' · ')),
  r.rating || r.best_s ? h('small.dim', [r.rating ? `★ ${nf(r.rating, 1)} (${r.ratings || 0})` : null, r.best_s ? 'Rekord ' + hms(r.best_s) : null, r.my_best_s ? 'Du ' + hms(r.my_best_s) : null].filter(Boolean).join(' · ')) : null);
function RoutesPage() {
  const kind = sig(null), len = sig(null), loop = sig(false), list = sig(null), more = sig(false), err = sig(''), busy = sig(false); let here = null, turn = 0, timer = 0;
  const load = async (next = false) => {
    if (!Cloud.me) return; const t = ++turn, q = find.value.trim(), text = q.length >= 2; if (!next) list(null); err(''); busy(true);
    if (!here && !text) { try { here = await Geo.get(); } catch { if (t === turn) { list([]); busy(false); err('Dein Standort ist nicht verfügbar. Erlaube ihn im Browser oder such oben nach einem Ort.'); } return; } }
    const L = len.peek() == null ? null : RouteFind.lengths(kind.peek())[len.peek()], old = next ? list.peek() : [];
    const r = await Routes.search({ ...(here ? { lat: here.lat, lon: here.lon } : {}), ...(kind.peek() ? { k: kind.peek() } : {}), ...(text ? { q } : {}), ...(L ? { min_km: L[0], max_km: L[1] } : {}), only_loop: loop.peek(), skip: old.length });
    if (t !== turn) return; busy(false); if (!r) { if (!next) list([]); return err('Der Server ist gerade nicht erreichbar. Prüf deine Internetverbindung und versuch es noch einmal.'); }
    list([...old, ...r]); more(r.length >= 40);
  };
  const find = Field('Ort oder Name, z. B. Goslar', { max: 60, oninput: () => { clearTimeout(timer); timer = setTimeout(load, 500); }, ondone: () => { clearTimeout(timer); load(); } }); onOff(() => { clearTimeout(timer); turn++; });
  if (Cloud.me && untrack(() => Pro.active())) load();
  const set = f => () => { f(); load(); };
  return [OwnRoutesCard, () => !Cloud.loggedIn() ? SignIn('route', DEST.ROUTEN.color, 'Strecken in deiner Nähe', 'Melde dich an, um Routen zu sehen, zu teilen und Rekorde aufzustellen.') : !Pro.active() ? ProLock('Routen-Verzeichnis, Bestenlisten und Nachlaufen', 'ROUTEN') : untrack(() => [find,
    () => h('div.pills', RouteFind.KINDS.map(([k, t]) => Pill(t, set(() => { kind(k); len(null); }), { filled: kind() === k }))),
    () => h('div.pills', Pill('Nur Rundwege', set(() => loop(!loop.peek())), { filled: loop() }), RouteFind.lengths(kind()).map(([, , t], i) => Pill(t, set(() => len(len.peek() === i ? null : i)), { filled: len() === i }))),
    () => err() ? P(err(), 'amber') : null, () => !list() ? P('Suche Routen …') : list().length ? list().map(RouteRow) : err() ? null : P('Dazu gibt es hier keine Route. Nimm eine andere Länge oder Sportart, such nach einem Ort oder zeichne deine eigene Strecke.'),
    () => list()?.length && more() ? Btn(busy() ? 'Einen Moment …' : 'Mehr Routen', () => load(true), { disabled: busy() }) : null, () => err() ? Btn('Neu laden', () => load()) : null]),
  h('small.fine', 'Die meisten Strecken kommen von ', h('a', { href: 'https://www.openstreetmap.org/copyright', target: '_blank', rel: 'noopener' }, 'OpenStreetMap'), ', dazu Routen anderer DigiFit-Nutzer. Beim Teilen eigener Routen werden Start und Ziel standardmäßig um 200 m gekürzt, damit deine Adresse geschützt bleibt.')];
}
function RouteInfo(r) {
  const osm = r.source === 'osm', pts = sig([]), tab = sig(0), board = sig(null), stars = sig(0), mine = r.creator === Cloud.me, foot = RouteFind.FOOT.includes(r.kind);
  const rank = i => { tab(i); board(null); (i ? Routes.friends(r.id) : Routes.board(r.id)).then(l => tab.peek() === i && board(l)); }; Routes.points(r.id).then(pts); rank(0); Routes.myRating(r.id).then(stars);
  const start = k => needPro('ROUTEN', () => { if (Run.s.peek().running) return toast('Es läuft schon ein Training. Beende es zuerst.'); Run.follow({ ...r, kind: k }, RouteDraw.dense(pts.peek()).map(p => ({ ...p, t: 0 }))); Nav.open('GPS', { keep: true }); }), go = (t, k, o) => () => Btn(t, () => start(k), { ...o, disabled: pts().length < 2 });
  return [RouteMap(() => [], { guide: pts, height: 280, empty: 'Lade Strecke …' }),
    Row(h('small.dim.grow', [routeKind(r.kind), nf(r.distance_m / 1000, 2) + ' km', r.place, !osm && r.creator_name ? 'von ' + r.creator_name : null].filter(Boolean).join(' · ')), mine ? null : flagBtn(() => osm ? RouteReport(r) : ReportDialog('route', r.id, r.creator, r.creator_name || 'Person'))),
    r.description ? h('p', r.description) : null,
    foot && r.source ? Btns(go('Laufen', 'run', { filled: true, icon: 'play' }), go('Wandern', 'hike', { filled: r.kind === 'hike', icon: 'play' })) : go('Diese Route starten', r.kind, { filled: true, icon: 'play' }),
    Btns(Btn('An Freunde schicken', () => shareText(r.title, RouteFind.text(r), 'Link kopiert. Du kannst ihn jetzt einfügen.', 'Route.txt'), { icon: 'share' }), r.visibility === 'public' && typeof NewDuel === 'function' ? Btn('Freunde herausfordern', () => recGate(() => Nav.open('NEWDUEL', { key: 'route:' + r.id, title: r.title, unit: 'time' })), { icon: 'groups' }) : null, h('a.btn', { href: `https://www.openstreetmap.org/?mlat=${r.start_lat}&mlon=${r.start_lon}#map=16/${r.start_lat}/${r.start_lon}`, target: '_blank', rel: 'noopener' }, 'Startpunkt ansehen')),
    P('Los geht es am grünen Punkt. Gewertet wird die Zeit vom Start bis zum Ziel, wenn du mindestens 80 % der Strecke geschafft hast.' + (RouteFind.BIKE.includes(r.kind) ? ' E-Bike-Fahrten zählen nicht für die Bestenliste.' : '')),
    Sect('Bestenliste'), () => Segmented(['Alle', 'Freunde'], tab(), rank), () => !board() ? P('Lade …') : board().length ? Panel(board().map(x => RankRow(x.rank, x.user_id, x.display_name || x.username || x.name || '?', hms(x.best_s), x.attempts + '×'))) : P(tab() ? 'Von dir und deinen Freunden gibt es hier noch keine Zeit.' : 'Noch keine Zeiten. Hol dir den Rekord!'),
    Sect('Bewerten'), () => h('div.stars', [1, 2, 3, 4, 5].map(s => h('button', { 'aria-label': s + ' Sterne', onclick: () => { stars(s); Routes.rate(r.id, s); }, type: 'button' }, icon(s <= stars() ? 'star' : 'star_border', 36))), r.rating ? h('small.dim', 'Ø ' + nf(r.rating, 1)) : null),
    osm ? h('small.fine', 'Strecke: ', h('a', { href: 'https://www.openstreetmap.org/copyright', target: '_blank', rel: 'noopener' }, '© OpenStreetMap-Mitwirkende'), ' (ODbL). Wege können gesperrt oder geändert sein. Achte auf Schilder und den Verkehr.') : null,
    mine ? Btn('Meine Route löschen', async () => { if (await ask('Route löschen?', `„${r.title}“ verschwindet aus dem Verzeichnis, mit Bewertungen und Bestenliste.`, 'Löschen', { danger: true }) && await Routes.remove(r.id)) Nav.back(); }) : null];
}
/** Katalog-Route melden: hier geht es um den Weg, nicht um eine Person */
function RouteReport(r) {
  dialog('Stimmt etwas nicht?', close => { const why = sig(''), msg = sig(''), busy = sig(false); return () => msg() ? [P(msg()), Btn('OK', close, { filled: true })] : [P(`„${r.title}“`), ['Weg gesperrt', 'Strecke falsch eingezeichnet', 'Zu gefährlich', 'Falsche Angaben'].map(t => Pill(t + (why() === t ? '  ✓' : ''), () => why(t), { filled: why() === t })), Btns(Btn('Abbrechen', close), Btn('Melden', async () => { busy(true); msg(await Moderation.report('route', r.id, why.peek())); busy(false); }, { filled: true, disabled: !why() || busy() }))]; });
}
