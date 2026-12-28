/* Eigene Routen: auf der Karte zeichnen, speichern, nachlaufen. Regeln: routenbau.js. Bleibt nur auf dem Gerät (own-routes.json), bis man eine Route selbst teilt. */
'use strict';
const OwnRoutes = {
  /** Jede Route: { id, name, kind, created, pts: [[lat, lon], …] } */
  s: fileSig('own-routes.json', []),
  /** Was gerade gezeichnet wird. Bleibt liegen, wenn man die Seite kurz verlässt. */
  draft: sig(null),
  KINDS: [['run', 'Laufen'], ['cycle', 'Rad'], ['hike', 'Wandern'], ['kayak', 'Paddeln']],
  get(id) { return this.s().find(r => r.id === id); },
  line: r => r.pts.map(([lat, lon]) => ({ lat, lon })), km: r => nf(RouteDraw.length(OwnRoutes.line(r)) / 1000, 1) + ' km',
  put(r) { const l = this.s.peek(); this.s(l.some(x => x.id === r.id) ? l.map(x => x.id === r.id ? r : x) : [r, ...l]); },
  drop(id) { this.s(this.s.peek().filter(r => r.id !== id)); },
  edit(r) { this.draft(r ? { id: r.id, name: r.name, kind: r.kind, steps: RouteDraw.split(this.line(r)) } : { id: null, name: '', kind: 'run', steps: [] }); Nav.open('ROUTEDRAW'); },
  /** Beim Nachlaufen und Teilen mit Zwischenpunkten */
  dense: r => RouteDraw.dense(OwnRoutes.line(r)).map(p => ({ ...p, t: 0 })),
};
const OwnRoutesCard = () => { const n = OwnRoutes.s().length; return AskCard('route', DEST.ROUTEN.color, n ? `Eigene Routen (${n})` : 'Eigene Route auf der Karte zeichnen', () => n || OwnRoutes.draft.peek()?.steps.length ? Nav.open('OWNROUTES') : OwnRoutes.edit(null)); };
function OwnRoutesPage() {
  return [() => { const d = OwnRoutes.draft(), busy = d?.steps.length; return [busy ? AskCard('edit', 'var(--amber)', 'Angefangene Route weiterzeichnen', () => Nav.open('ROUTEDRAW')) : null,
    Btn('Route zeichnen', async () => { if (busy && !await ask('Neue Route zeichnen?', 'Deine angefangene Route geht dabei verloren.', 'Neu zeichnen')) return; OwnRoutes.edit(null); }, { filled: true, icon: 'edit' })]; },
  () => { const l = OwnRoutes.s(); return l.length ? Panel({ class: 'list' }, l.map(r => h('button.exrow', { type: 'button', onclick: () => Nav.open('OWNROUTE', r.id) }, IconChip('route', DEST.ROUTEN.color, 38), h('div.grow', h('b', r.name), h('small', routeKind(r.kind))), h('b', OwnRoutes.km(r)), icon('chevron_right', 20)))) : P('Noch keine eigenen Routen. Zeichne deine Runde auf der Karte, dann weißt du vorher, wie lang sie ist.'); },
  h('small.fine', 'Deine Routen bleiben auf diesem Gerät, bis du eine davon teilst.')];
}
function OwnRoutePage(id) {
  return [() => {
    const r = OwnRoutes.get(id); if (!r) return P('Diese Route gibt es nicht mehr.'); const line = OwnRoutes.line(r), pro = Pro.active();
    return [RouteMap(() => line, { height: 300 }), Row(h('b.t20.grow', OwnRoutes.km(r)), h('span.dim', routeKind(r.kind))),
      Btn('Diese Route starten', () => needPro('ROUTEN', () => { if (Run.s.peek().running) return toast('Es läuft schon ein Training. Beende es zuerst.'); Run.follow({ own: true, id: r.id, title: r.name, kind: r.kind }, OwnRoutes.dense(r)); Nav.open('GPS', { keep: true }); }), { filled: true, icon: pro ? 'play' : 'lock' }),
      Btns(Btn('Bearbeiten', async () => { if (OwnRoutes.draft.peek()?.steps.length && !await ask('Diese Route bearbeiten?', 'Deine angefangene Route geht dabei verloren.', 'Bearbeiten')) return; OwnRoutes.edit(r); }, { icon: 'edit' }), Btn('Teilen', () => needPro('ROUTEN', () => ShareRoute(OwnRoutes.dense(r), r.kind, r.name)), { icon: pro ? 'share' : 'lock' })),
      Btn('Richtung umdrehen', () => { OwnRoutes.put({ ...r, pts: [...r.pts].reverse() }); toast('Start und Ziel sind getauscht.'); }),
      Btn('Route löschen', () => { const all = OwnRoutes.s.peek(); Nav.back(); OwnRoutes.drop(id); undoable(r.name + ' gelöscht', () => OwnRoutes.s(all)); })];
  }];
}
function RouteDrawPage() {
  const O = OwnRoutes, d = O.draft; if (!d.peek()) d({ id: null, name: '', kind: 'run', steps: [] });
  const steps = sig(d.peek().steps), paint = sig(false), place = sig(Geo.last), err = sig(''), kind = sig(d.peek().kind), full = sig(false);
  const set = (n, tried) => { if (tried && n === steps.peek() && RouteDraw.line(n).length > RouteDraw.MAX - 300) full(true); else full(false); steps(n); d({ ...d.peek(), steps: n }); };
  const find = () => Geo.get().then(p => { err(''); place(p); }).catch(e => err(e.message + ' Du kannst die Karte auch selbst dorthin schieben.')); if (Geo.allowed() || DEMO) find();
  const line = () => RouteDraw.line(steps()), last = () => { const w = Workouts.list.peek().find(x => x.route?.length > 1); return w ? w.route[0] : null; };
  const name = Field('Name, z. B. Seerunde', { max: 60, value: d.peek().name, oninput: v => d({ ...d.peek(), name: v }) });
  const save = () => { const x = d.peek(), l = RouteDraw.line(x.steps), old = x.id && untrack(() => O.get(x.id)), r = { id: old ? x.id : uuid(), name: x.name.trim() || 'Meine Route', kind: x.kind, created: old ? old.created : Date.now(), pts: l.map(p => [p.lat, p.lon]) }; O.put(r); d(null); toast('Route gespeichert'); old ? Nav.back() : Nav.swap('OWNROUTE', r.id); };
  return [() => Segmented(['Punkte tippen', 'Weg malen'], paint() ? 1 : 0, i => paint(i === 1)),
    () => P(paint() ? 'Fahr mit dem Finger den Weg entlang, auch in mehreren Stücken. Zum Verschieben der Karte wechsle zu „Punkte tippen“.' : 'Tippe auf den Start und dann auf jede Abzweigung und Kurve. Dazwischen geht die Linie geradeaus.'),
    RouteMap(line, { height: Math.max(320, Math.min(520, Math.round(innerHeight * .5))), edit: { paint: () => paint.peek(), tap: p => set(RouteDraw.tap(steps.peek(), p), true), stroke: (l, m) => set(RouteDraw.stroke(steps.peek(), l, m * 2), true), center: () => place() || last() } }),
    () => place() || steps().length ? null : Btn('Zu meinem Standort', find, { icon: 'center_focus_strong' }), () => err() ? P(err(), 'amber') : null, () => full() ? P('Mehr Punkte passen nicht in eine Route.', 'amber') : null,
    () => { const l = line(), n = steps(), can = RouteDraw.open(n); return [Row(h('div.grow', Big(nf(RouteDraw.length(l) / 1000, 2), 'km', 30)), Btn('Rückgängig', () => set(RouteDraw.undo(n)), { disabled: !n.length })),
      Btns(Btn('Zurück zum Start', () => set(RouteDraw.close(n), true), { disabled: !can }), Btn('Gleicher Weg zurück', () => set(RouteDraw.back(n), true), { disabled: !can }))]; },
    name, () => h('div.pills', O.KINDS.map(([k, t]) => Pill(t, () => { kind(k); d({ ...d.peek(), kind: k }); }, { filled: kind() === k }))),
    () => Btn('Speichern', save, { filled: true, disabled: line().length < 2 }),
    () => steps().length ? h('button.link', { type: 'button', onclick: async () => { const old = steps.peek(); set([]); undoable('Zeichnung gelöscht', () => { if (d.peek()) set(old); }); } }, 'Alles löschen und neu anfangen') : null,
    h('small.fine', 'DigiFit prüft nicht, ob ein Weg erlaubt oder begehbar ist. Schau unterwegs auf Schilder und den Verkehr.')];
}
