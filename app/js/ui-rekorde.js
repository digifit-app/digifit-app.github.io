/* Rekorde: eigene Liste, eintragen, mit Freunden teilen und Rekord-Duelle. Regeln in rekorde.js, Texte wie auf Android (ui/RecordScreens.kt) und iPhone (Fitness/RecordViews.swift). */
'use strict';
const RecNames = { ex: id => exercise(id).name, kind: id => ExInfo.kind(id), sport: id => Sports.label(id) };
const Rec = {
  own: fileSig('record-own.json', []), cache: new WeakMap(),
  ofWorkout(w) { let r = this.cache.get(w); if (!r) this.cache.set(w, r = RecRules.workout({ sport: Sports.ios(w.sport), start: w.start, secs: workSecs(w), meters: w.meters || 0, route: w.route })); return r; },
  ofOwn: o => ({ key: o.key, unit: o.unit, value: o.value, date: o.date, detail: o.detail || null }),
  tries() { return [...Lifts.sets().map(s => RecRules.lift(ExInfo.kind(s.exercise), s)).filter(Boolean), ...Workouts.list().flatMap(w => this.ofWorkout(w)), ...this.own().map(this.ofOwn)]; },
  board() { return RecRules.board(this.tries()); },
  title(key) { return RecRules.title(key, RecNames, this.own().find(o => o.key === key)?.title); },
  /** Was groß dasteht: beim Gewicht der Satz selbst, sonst der Wert */
  value: e => e.detail || RecRules.fmt(e.unit, e.value),
  sub: e => e.unit === 'kg' && e.detail ? 'Geschätztes Maximum ' + RecRules.fmt('kg', e.value) : null,
  look(key) { const [a, id] = RecRules.parts(key); if (a === 'sport') { const s = Sports.from(id) || 'OTHER'; return [sportIcon(s), sportColors(s)[1]]; } return a === 'lift' ? ['fitness_center', Hue.calories] : a === 'route' ? ['route', DEST.ROUTEN.color] : ['emoji_events', Hue.level]; },
  add(o) {
    const before = untrack(() => this.board()), n = { id: uuid(), ...o }; this.own([...this.own.peek(), n]);
    const e = RecRules.beaten(before, untrack(() => this.tries())).find(x => x.key === o.key); if (e) this.cheer([e]); else toast(before.some(x => x.key === o.key) ? 'Eingetragen. Dein Rekord steht noch.' : 'Eingetragen. Das ist jetzt dein Rekord.'); return n;
  },
  remove(o) { this.own(this.own.peek().filter(x => x.id !== o.id)); undoable('Eintrag entfernt.', () => this.own([...this.own.peek(), o])); },
  cheer(l) { const e = l[0]; Notes.post('🏆 Neuer Rekord: ' + untrack(() => this.title(e.key)), `${this.value(e)}, ${RecRules.gain(e.unit, e.value, e.old)}` + (l.length > 1 ? `. Dazu ${l.length === 2 ? 'ein weiterer Rekord' : `${l.length - 1} weitere Rekorde`}.` : ''), 'pr', 0, { open: 'REKORDE' }); },
  /** Nach dem Speichern eines Trainings: feste Strecken zuerst, dann Weite, dann Dauer */
  onWorkout(w, before) { const o = { time: 0, m: 1, secs: 2 }, l = RecRules.beaten(before, untrack(() => this.tries())).filter(e => e.date === w.start).sort((a, b) => o[a.unit] - o[b.unit] || b.key.length - a.key.length); if (l.length) this.cheer(l); },
};
/** Geteilte Rekorde und Duelle auf dem Server aktuell halten */
const RecCloud = {
  all: pref('recShareAll', false), keys: pref('recShareKeys', []), duels: sig(null), failed: sig(false), timer: null, busy: false, again: false,
  /** Was zuletzt auf dem Server ankam, je Konto: { s: { Schlüssel: Stand }, d: { Duell: Stand }, seen: [Duell] } */
  get m() { const x = Store.load('p.recSent', {}); return x.me === Cloud.me ? { s: {}, d: {}, seen: [], ...x } : { me: Cloud.me, s: {}, d: {}, seen: [] }; }, put(o) { Store.save({ ...this.m, ...o }, 'p.recSent'); },
  can: () => !DEMO && !!Cloud.me && untrack(() => Pro.active()) && Consent.health.peek(),
  shares(k) { return !k.startsWith('route:') && (this.all() || this.keys().includes(k)); },
  stamp: e => e ? `${Math.round(e.value * 100)}|${e.date}` : '-',
  /** Der Wert aus einem Stand. Der Server ersetzt nur Schlechteres oder genau das, was dieses Gerät geschickt hat, damit sich zwei Geräte nicht stören. */
  old: s => s && s !== '-' ? +s.split('|')[0] / 100 : null,
  share(k, on) { this.keys(on ? [...new Set([...this.keys.peek(), k])] : this.keys.peek().filter(x => x !== k)); this.soon(0); },
  soon(ms = 2500) { clearTimeout(this.timer); this.timer = setTimeout(() => this.sync(), ms); },
  init() { effect(() => { Lifts.sets(); Workouts.list(); Rec.own(); this.all(); this.keys(); Cloud.session(); Pro.active(); Consent.health(); untrack(() => this.soon()); }); document.addEventListener('visibilitychange', () => { if (!document.hidden) this.soon(); }); },
  async sync() {
    if (DEMO || !Cloud.me) return; if (this.busy) { this.again = true; return; } this.busy = true;
    try { await this.pushShares(); if (this.can()) { await this.load(); await this.pushDuels(); } } catch { /* beim nächsten Mal */ } finally { this.busy = false; if (this.again) { this.again = false; this.soon(); } }
  },
  async pushShares() {
    // Ohne Einwilligung kommt nichts Neues dazu, und schon Geteiltes verschwindet
    if (this.can() && !this.m.known) { const l = (await Cloud.rpc('friend_records', {})).filter(r => r.user_id === Cloud.me).map(r => r.key); if (l.length) this.keys([...new Set([...this.keys.peek(), ...l])]); this.put({ known: true }); } // auf einem anderen Gerät schon geteilt
    const board = this.can() ? untrack(() => Rec.board()).filter(e => untrack(() => this.shares(e.key))) : Consent.health.peek() ? null : []; if (!board) return; const sent = { ...this.m.s }, now = new Set(board.map(e => e.key));
    for (const k of Object.keys(sent)) if (!now.has(k)) { await Cloud.rpc('unshare_record', { p_key: k, p_old: this.can() && untrack(() => this.shares(k)) ? this.old(sent[k]) : null }); delete sent[k]; this.put({ s: sent }); }
    for (const e of board.slice(0, 500)) if (sent[e.key] !== this.stamp(e)) { await Cloud.rpc('share_record', { p_key: e.key, p_title: untrack(() => Rec.title(e.key)).slice(0, 60), p_unit: e.unit, p_value: e.value, p_detail: e.detail?.slice(0, 60) ?? null, p_at: iso(e.date), p_old: this.old(sent[e.key]) }); sent[e.key] = this.stamp(e); this.put({ s: sent }); }
  },
  async load() {
    try { const l = (await Cloud.rpc('my_record_duels', {})).filter(d => !Moderation.has(d.creator)); this.duels(l); this.failed(false); const m = this.m, fresh = l.filter(d => !d.joined && new Date(d.ends_at) > Date.now() && !m.seen.includes(d.id)); if (fresh.length) { const d = fresh[0]; Notes.post(`${d.creator_name} fordert dich heraus`, d.title + (fresh.length > 1 ? ` und ${fresh.length - 1} weitere Duelle` : ''), 'duel', 0, { open: 'REKORDE' }); this.put({ seen: [...m.seen, ...fresh.map(d => d.id)].slice(-200) }); } }
    catch (e) { this.failed(true); if (!this.duels.peek()) this.duels([]); throw e; }
  },
  mine: d => RecRules.best(untrack(() => Rec.tries()), d.key, +new Date(d.starts_at), +new Date(d.ends_at)),
  async pushDuels() {
    const sent = { ...this.m.d }; for (const d of this.duels.peek() || []) {
      if (!d.joined || d.key.startsWith('route:') || Date.now() > +new Date(d.ends_at) + 2 * DAY) continue; const e = this.mine(d), s = this.stamp(e); if ((sent[d.id] ?? '-') === s) continue;
      await Cloud.rpc('submit_record_duel', { p_duel: d.id, p_value: e?.value ?? null, p_detail: e?.detail?.slice(0, 60) ?? null, p_at: e ? iso(e.date) : null, p_old: this.old(sent[d.id]) }); sent[d.id] = s; this.put({ d: sent });
    }
  },
  async act(f) { try { await f(); return null; } catch (e) { return e.message; } },
  create(key, title, unit, days, friends) { return this.act(async () => { await Cloud.rpc('create_record_duel', { p_key: key, p_title: title.slice(0, 60), p_unit: unit, p_days: days, p_friends: friends }); await this.load().catch(() => { }); }); },
  join(d) { return this.act(async () => { await Cloud.rpc('join_record_duel', { p_duel: d.id }); await this.load(); await this.pushDuels(); }); }, leave(d) { return this.act(async () => { await Cloud.rpc('leave_record_duel', { p_duel: d.id }); await this.load(); }); },
  async list(name, arg) { try { const l = (await Cloud.rpc(name, arg)).filter(x => !Moderation.has(x.user_id)); this.failed(false); return l; } catch { this.failed(true); return []; } },
  /** Einmal in den Feed, unabhängig vom Schalter für alle Trainings */
  feed(e) { return this.act(() => Cloud.request('/rest/v1/feed_posts?on_conflict=user_id,client_id', 'POST', [{ client_id: `pr-${e.key}-${Math.trunc(e.date / 1000)}`, sport: e.key.startsWith('sport:') ? RecRules.parts(e.key)[1] : e.key.startsWith('lift:') ? 'strength' : 'other', title: `🏆 Rekord: ${untrack(() => Rec.title(e.key))} ${Rec.value(e)}`.slice(0, 80) }], { headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' } })); },
};
/** Teilen und Duelle brauchen Konto, Pro und die Einwilligung */
const recGate = (f, no) => { if (!Cloud.me) { no?.(); return Router.open('KONTO'); } if (!untrack(() => Pro.active())) { no?.(); return Nav.pro('FREUNDE'); } Consent.need('health', f, no); };
const recDay = t => dt(t, { day: 'numeric', month: 'short', year: 'numeric' });
const RecRow = e => h('button.exrow', { onclick: () => Nav.open('REKORD', e.key), type: 'button' }, IconChip(...Rec.look(e.key), 36), h('div.grow', h('b', Rec.title(e.key)), h('small', recDay(e.date) + (e.steps.length > 1 && Date.now() - e.date < 7 * DAY ? ' · neu' : ''))), h('b.acc', Rec.value(e)), icon('chevron_right', 20));
/** Auf der Seite einer Übung: ihre Rekorde und der Weg zum nächsten */
const RecOf = (pre, ex) => () => { const l = Rec.board().filter(e => e.key.startsWith(pre)); return [l.length ? Card({ class: 'list' }, l.map(RecRow)) : null, ex ? Btn('Rekord eintragen', () => recUnits(ex, (key, title, unit) => Nav.open('REKORDNEU', { key, title, unit })), { icon: 'emoji_events' }) : null]; };
/** Was bei einer Übung zählen kann, das Übliche zuerst */
const recUnitsOf = id => ({ time: ['secs', 'kg'], body: ['reps', 'kg', 'secs'], cardio: ['time', 'm', 'secs'] })[ExInfo.kind(id)] || ['kg', 'reps', 'secs'];
const recChoose = (title, l) => dialog(title, close => [P('Was zählt?'), ...l.map(([t, f, hint]) => Btn(hint ? `${t} · ${hint}` : t, () => { close(); f(); }))]);
const recUnits = (id, done) => recChoose(exercise(id).name, recUnitsOf(id).map(u => { const k = `lift:${id}:${u}`; return [RecRules.UNITS[u][0], () => done(k, untrack(() => Rec.title(k)), u), RecRules.UNITS[u][1]]; }));

function RecordsPage(o) {
  const t = sig(o?.tab ?? 0); return [() => Segmented(['Meine', 'Freunde', 'Duelle'], t(), t), () => untrack([MyRecords, FriendRecords, DuelBox][t()])];
}
function MyRecords() {
  const q = sig(''), n = sig(30), GROUPS = [['lift', 'Übungen'], ['sport', 'Sportarten'], ['own', 'Eigene Rekorde']], g = sig('');
  return [Btn('Rekord eintragen', () => Nav.open('REKORDNEU'), { filled: true, icon: 'add' }), P('Rekorde aus dem Kraft-Logbuch und deinen Trainings stehen von selbst hier. Alles andere trägst du ein.'), () => {
    const all = Rec.board(); if (!all.length) return Empty('Noch keine Rekorde. Trag deinen ersten ein oder starte ein Training.'); const box = SearchBox('Rekord suchen', v => { q(v); n(30); });
    return [all.length > 8 ? box : null, Picks('Bereich', [['', 'Alle'], ...GROUPS.filter(([k]) => all.some(e => e.key.startsWith(k)))], id => g() === id, id => { g(id); n(30); }), () => { const w = ExLib.fold(q().trim()), l = all.filter(e => e.key.startsWith(g()) && ExLib.fold(Rec.title(e.key)).includes(w)); return l.length ? [Card({ class: 'list' }, l.slice(0, n()).map(RecRow)), l.length > n() ? Btn('Mehr anzeigen', () => n(n.peek() + 60)) : null] : P('Nichts gefunden.'); }];
  }, Sect('Im Alltag'), () => { const r = Records.day(Watch.history(), Watch.liveLog()); return Panel(r.length ? r.map(([t, v, d]) => Row(h('span.grow', t), h('b', v), h('small.dim', dt(d, { day: '2-digit', month: '2-digit' })))) : P('Schritte, Ruhepuls und Schlaf erscheinen hier, sobald deine Uhr sie gemessen hat.')); }];
}
/** Ein Rekord mit Verlauf, Teilen und Herausfordern */
function RecordPage(key) {
  return () => {
    const e = Rec.board().find(x => x.key === key); if (!e) return Empty('Für diesen Rekord gibt es keinen Eintrag mehr.'); const title = Rec.title(key), own = Rec.own().filter(o => o.key === key).sort((a, b) => b.date - a.date), [a, id] = RecRules.parts(key), old = e.steps.at(-2);
    return [Panel(Row(IconChip(...Rec.look(key), 48), h('div.grow', h('b.t26', Rec.value(e)), Rec.sub(e) ? h('div.dim', Rec.sub(e)) : null, h('small.dim', recDay(e.date) + (old ? `, ${RecRules.gain(e.unit, e.value, old.value)} als davor` : ''))))),
      Btn('Freunde herausfordern', () => recGate(() => Nav.open('NEWDUEL', { key, title, unit: e.unit })), { filled: true, icon: 'groups' }), Btns(Btn('Als Bild teilen', () => shareRecord(e, title), { icon: 'share' }), Btn('In den Feed', () => recGate(async () => { const x = await RecCloud.feed(e); toast(x || 'Deine Freunde sehen den Rekord jetzt im Feed.'); }), { icon: 'forum' })),
      Panel(() => RecCloud.all() ? P('Freunde sehen alle deine Rekorde. Ändern kannst du das unter „Freunde“.') : GateSwitch('Freunde sehen diesen Rekord', Object.assign(v => v === undefined ? RecCloud.keys().includes(key) : RecCloud.share(key, v), { peek: () => RecCloud.keys.peek().includes(key) }), recGate)),
      e.steps.length > 1 ? [Sect('So ist er gewachsen'), e.steps.length > 2 ? Panel(LineChart(e.steps.map(s => s.value), 110, { pad: (Math.max(...e.steps.map(s => s.value)) - Math.min(...e.steps.map(s => s.value))) * .15 })) : null, Panel([...e.steps].reverse().slice(0, 12).map(s => Row(h('span.grow', recDay(s.date)), h('b', Rec.value(s)))))] : null,
      a === 'lift' && ExInfo.kind(id) !== 'cardio' && !EX_MOB.some(x => x.id === id) ? Btn('Zum Logbuch der Übung', () => needPro('KRAFT', () => Nav.open('LIFT', id))) : null, Btn('Neuen Versuch eintragen', () => Nav.open('REKORDNEU', { key }), { icon: 'add' }),
      own.length ? [Sect('Von Hand eingetragen'), Panel(own.map(o => Row(h('span.grow', recDay(o.date)), h('b', Rec.value(o)), h('button.x', { 'aria-label': 'Eintrag löschen', type: 'button', onclick: () => Rec.remove(o) }, icon('close', 18)))))] : null];
  };
}
/** Woran gemessen wird: Übung, Sportart oder ein eigener Name. done(Schlüssel, Titel, Einheit) */
function RecPick(done) {
  const tab = sig(0), st = libState(), sp = sig('');
  const Exercise = () => ExFinder(st, { fits: id => id !== 'breath', row: LibRow(id => recUnits(id, done)) });
  const Sport = () => { const seen = new Set(), l = Workouts.recent(99).concat(Object.keys(SPORTS)).filter(s => { const k = Sports.ios(s); return k !== 'other' && !seen.has(k) && seen.add(k); }).map(s => Sports.ios(s)); return [SearchBox('Sportart suchen', sp), () => { const w = ExLib.fold(sp().trim()); return Card({ class: 'list' }, l.filter(k => ExLib.fold(Sports.label(k)).includes(w)).map(k => h('button.exrow', { type: 'button', onclick: () => recChoose(Sports.label(k), [...(RecRules.DIST[k] || []).map(d => [RecRules.distName(d), d, 'time']), ...(RecRules.DIST[k] || SPORTS[Sports.from(k)]?.gps ? [['Längste Strecke', 'far', 'm']] : []), ['Längste Zeit', 'long', 'secs']].map(([t, x, u]) => { const key = `sport:${k}:${x}`; return [t, () => done(key, Rec.title(key), u)]; })) }, IconChip(sportIcon(Sports.from(k)), sportColors(Sports.from(k))[1], 36), h('b.grow', Sports.label(k)), icon('chevron_right', 20)))); }]; };
  const Own = () => { const t = Field('Name, z. B. Boxsack, Treffer in 3 Minuten', { max: 40 }), u = sig('count'), err = sig(''); return [t, L2('Gemessen wird'), () => Card({ class: 'list' }, Object.entries(RecRules.UNITS).map(([k, [n, x]]) => h('button.exrow', { type: 'button', 'aria-pressed': String(u() === k), onclick: () => u(k) }, h('div.grow', h('b', n), h('small', x)), u() === k ? icon('check', 20) : null))), () => err() ? P(err(), 'amber') : null, Btn('Weiter', () => { const k = RecRules.ownKey(t.value, u.peek()); k ? done(k, t.value.trim(), u.peek()) : err('Gib dem Rekord einen Namen mit Buchstaben oder Zahlen.'); }, { filled: true })]; };
  return [() => Segmented(['Übung', 'Sportart', 'Eigenes'], tab(), tab), () => untrack([Exercise, Sport, Own][tab()])];
}
function NewRecord(o) {
  const cur = sig(null); if (o?.key) cur({ key: o.key, title: o.title || untrack(() => Rec.title(o.key)), unit: RecRules.unit(o.key) });
  return () => { const c = cur(); return c ? untrack(() => RecForm(c, o?.key ? null : () => cur(null))) : untrack(() => RecPick((key, title, unit) => { cur({ key, title, unit }); $('#view .scroll')?.scrollTo(0, 0); })); };
}
function RecForm({ key, title, unit }, again) {
  const [a, id] = RecRules.parts(key), lift = a === 'lift' && unit === 'kg', kind = a === 'lift' ? ExInfo.kind(id) : '', err = sig(''), day = Field('Datum', { type: 'date', value: Day.key(Date.now()), maxv: Day.key(Date.now()) });
  const kg = Field(kind === 'kg' ? 'Gewicht in kg' : 'Zusatzgewicht in kg', { num: true }), reps = Field('Wiederholungen', { num: true, value: '1' }), val = Field({ kg: 'Gewicht in kg', reps: 'Wiederholungen', secs: 'Dauer, z. B. 1:30 oder 45', m: 'Strecke in km', time: 'Zeit, z. B. 25:10 oder 1:02:30', count: 'Punkte oder Anzahl' }[unit], { num: !['secs', 'time'].includes(unit) }); if (['secs', 'time'].includes(unit)) val.inputMode = 'text';
  const save = () => {
    const [y, mo, d] = day.value.split('-').map(Number), t0 = +new Date(y, mo - 1, d), date = Day.isToday(t0) ? Date.now() : t0 + 12 * H; if (!y || !isFinite(t0) || t0 > Date.now()) return err('Wähl ein Datum bis heute.'); let v, detail = null;
    if (lift) { const k = num(kg.value), r = num(reps.value); if (!(k > 0 && k <= 1000) || !(r >= 1 && r <= 200) || r % 1) return err('Gib Gewicht und Wiederholungen ein.'); v = LiftRules.rm1({ kg: k, reps: r }); detail = LiftRules.set(kind, { kg: k, reps: r }); }
    else { v = unit === 'secs' || unit === 'time' ? RecRules.seconds(val.value) : num(val.value); if (unit === 'm' && v) v *= 1000; if (!(v > 0 && v < 1e6) || unit === 'reps' && v % 1) return err(unit === 'secs' || unit === 'time' ? 'Gib die Zeit als Minuten:Sekunden ein, zum Beispiel 25:10. Eine Zahl allein sind Sekunden.' : 'Gib eine Zahl größer als 0 ein.'); }
    Rec.add({ key, title, unit, value: v, detail, date }); Nav.back();
  };
  return [Panel(Row(IconChip(...Rec.look(key), 40), h('div.grow', h('b.t17', title), h('small.dim', RecRules.UNITS[unit][1])), again ? h('button.link', { onclick: again, type: 'button' }, 'Ändern') : null)), lift ? [L2(kg.placeholder), kg, L2('Wiederholungen'), reps] : [L2(val.placeholder), val], L2('Wann'), day, () => err() ? P(err(), 'amber') : null, Btn('Speichern', save, { filled: true })];
}
// ------------------------------------------------------------ Freunde
const RecNeed = f => [() => !Cloud.loggedIn() ? SignIn('emoji_events', Hue.level, 'Wer ist besser?', 'Vergleich deine Rekorde mit Freunden und fordere sie heraus. Dafür brauchst du ein DigiFit-Konto.') : !Pro.active() ? ProLock('Rekorde teilen und Duelle', 'FREUNDE') : untrack(f)];
const recNone = text => RecCloud.failed() ? P('Der Server ist gerade nicht erreichbar. Prüf deine Internetverbindung und öffne die Seite noch einmal.', 'amber') : P(text);
function FriendRecords() {
  return RecNeed(() => { const [l] = Loader(() => RecCloud.list('friend_records', {})), open = sig(null); return [Panel(GateSwitch('Freunde sehen alle meine Rekorde', RecCloud.all, recGate), P('Geteilt werden Name, Wert und Datum des Rekords. Ausgeschaltet entscheidest du bei jedem Rekord einzeln.')), () => {
    const x = l(); if (!x) return P('Lade …'); const f = x.filter(r => r.user_id !== Cloud.me); if (!f.length) return [recNone('Noch keine Rekorde von Freunden. Sobald jemand einen teilt, steht er hier.'), InviteBtn()];
    const mine = new Map(Rec.board().map(e => [e.key, e])); return [...by(f, r => r.key)].sort((a, b) => b[1].length - a[1].length || (a[1][0].title < b[1][0].title ? -1 : 1)).map(([k, r]) => {
      const e = mine.get(k), all = [...r, ...(e ? [{ user_id: Cloud.me, name: 'Du', value: e.value, detail: e.detail }] : [])].sort((a, b) => r[0].unit === 'time' ? a.value - b.value : b.value - a.value), rank = i => i && all[i].value === all[i - 1].value ? rank(i - 1) : i + 1;
      return Panel(Row(IconChip(...Rec.look(k), 34), h('b.t17.grow', r[0].title)), all.slice(0, open() === k ? 99 : 5).map((y, i) => RankRow(rank(i), y.user_id, y.name, y.detail || RecRules.fmt(r[0].unit, y.value))), all.length > 5 && open() !== k ? Btn('Alle zeigen', () => open(k)) : null, Btns(Btn('Herausfordern', () => Nav.open('NEWDUEL', { key: k, title: r[0].title, unit: r[0].unit }), { icon: 'groups' }), Btn('Eintragen', () => Nav.open('REKORDNEU', { key: k, title: r[0].title }), { icon: 'add' })));
    });
  }]; });
}
const duelLeft = t => { const h0 = (new Date(t) - Date.now()) / H; return h0 <= 0 ? 'Vorbei' : h0 < 1 ? 'Endet gleich' : h0 < 48 ? `Noch ${Math.round(h0)} h` : `Noch ${Math.floor(h0 / 24)} Tage`; };
function DuelBox() {
  return RecNeed(() => {
    RecCloud.load().then(() => RecCloud.pushDuels()).catch(() => { }); const busy = sig(''), go = async (d, f) => { busy(d.id); const e = await f(); busy(''); if (e) toast(e); };
    const One = d => { const on = new Date(d.ends_at) > Date.now(), rk = sig(null), open = sig(false), load = () => RecCloud.list('record_duel_standings', { p_duel: d.id }).then(rk), mine = d.creator === Cloud.me, flip = () => { open(!open.peek()); if (open.peek()) load(); };
      if (!d.joined) return on ? Panel(Row(IconChip(...Rec.look(d.key), 40), h('div.grow', h('b.t17', d.title), h('small.dim', `${d.creator_name} fordert dich heraus · ${duelLeft(d.ends_at)}`))), P('Wenn du mitmachst, sehen die anderen im Duell deinen besten Wert aus diesem Zeitraum.'), Btns(Btn('Mitmachen', () => recGate(() => go(d, () => RecCloud.join(d))), { filled: true, disabled: busy() === d.id }), Btn('Ablehnen', () => go(d, () => RecCloud.leave(d)), { disabled: busy() === d.id })), flagRow(d)) : null;
      return Panel(h('button.chal', { type: 'button', 'aria-expanded': () => String(open()), onclick: flip }, IconChip(...Rec.look(d.key), 36), h('div.grow', h('b', d.title), h('small.dim', RecRules.UNITS[d.unit][1])), h('small', { class: on ? 'green' : 'dim' }, duelLeft(d.ends_at))), () => { if (!open()) return h('small.dim', 'Antippen für den Stand'); const s = rk(); if (!s) return P('Lade Stand …'); return [s.map(r => r.value != null ? RankRow(r.rank, r.user_id, r.user_id === Cloud.me ? 'Du' : r.name, r.detail || RecRules.fmt(d.unit, r.value)) : Row(h('span.medal', '–'), h('span.grow', r.user_id === Cloud.me ? 'Du' : r.name), h('small.dim', r.joined ? 'noch kein Versuch' : 'eingeladen'))),
        on ? d.key.startsWith('route:') ? P('Es zählt deine schnellste Zeit auf dieser Route bis zum Ende.') : P('Dein bester Wert zählt automatisch, sobald du ihn trainierst oder einträgst.') : null, on && !d.key.startsWith('route:') ? Btn('Versuch eintragen', () => Nav.open('REKORDNEU', { key: d.key, title: d.title }), { icon: 'add' }) : null, Btn(mine ? 'Duell löschen' : 'Aussteigen', async () => { if (await ask(mine ? 'Duell löschen?' : 'Aus dem Duell aussteigen?', mine ? 'Es verschwindet für alle, die mitmachen.' : 'Dein Wert verschwindet aus der Rangliste.', mine ? 'Löschen' : 'Aussteigen', { danger: true })) go(d, () => RecCloud.leave(d)); }), mine ? null : flagRow(d)]; }); };
    const flagRow = d => Btn('Melden oder blockieren', () => ReportDialog('user', d.creator, d.creator, d.creator_name, () => RecCloud.load().catch(() => { })));
    return [Btn('Neues Duell', () => Nav.open('NEWDUEL'), { filled: true, icon: 'add' }), () => { const l = RecCloud.duels(); if (!l) return P('Lade …'); const o = d => new Date(d.ends_at) < Date.now() ? 2 : d.joined ? 1 : 0; return l.length ? [...l].sort((a, b) => o(a) - o(b)).map(One) : recNone('Noch keine Duelle. Such dir etwas aus und fordere Freunde heraus.'); }];
  });
}
/** o: { key, title, unit } wählt vor, wofür das Duell gilt */
function NewDuel(o) {
  return RecNeed(() => {
    Cloud.loadFriends(); const c = sig(o?.key ? o : null), d = sig(7), pick = new Set(), err = sig(''), busy = sig(false); return () => { const x = c(); if (!x) return [P('Worum geht es? Jede Übung, jede Sportart oder etwas Eigenes.'), untrack(() => RecPick((key, title, unit) => c({ key, title, unit })))];
      return untrack(() => [Panel(Row(IconChip(...Rec.look(x.key), 40), h('div.grow', h('b.t17', x.title), h('small.dim', RecRules.UNITS[x.unit][1])), o?.key ? null : h('button.link', { onclick: () => c(null), type: 'button' }, 'Ändern'))), L2('Dauer'), () => Segmented([3, 7, 14, 30].map(n => n + ' Tage'), [3, 7, 14, 30].indexOf(d()), i => d([3, 7, 14, 30][i])),
        L2('Wen forderst du heraus?'), () => { const f = Cloud.friends().filter(y => !y.pending); return f.length ? Panel(f.map(y => Switch(y.name, pick.has(y.id), v => v ? pick.add(y.id) : pick.delete(y.id)))) : [P('Noch keine Freunde.'), InviteBtn()]; }, P('Es zählt nur, was ab jetzt bis zum Ende passiert. Alle im Duell sehen deinen besten Wert aus dieser Zeit.'), () => err() ? P(err(), 'amber') : null,
        () => Btn('Duell starten', () => { if (!pick.size) return err('Wähl mindestens einen Freund aus.'); recGate(async () => { busy(true); err(''); const e = await RecCloud.create(x.key, x.title, x.unit, d.peek(), [...pick]); busy(false); if (e) return err(e); toast('Duell gestartet.'); Nav.back(); }); }, { filled: true, disabled: busy() })]); };
  });
}
// ------------------------------------------------------------ Bild zum Verschicken
async function shareRecord(e, title) {
  await Promise.all(['800 60px Inter', '500 30px Inter'].map(f => document.fonts.load(f))).catch(() => { }); const c = h('canvas'), g = c.getContext('2d'), W = 1080; c.width = c.height = W; const bg = g.createLinearGradient(0, 0, W, W); bg.addColorStop(0, '#8A5200'); bg.addColorStop(1, '#1B0E02'); g.fillStyle = bg; g.fillRect(0, 0, W, W); g.textAlign = 'center';
  const T = (t, y, z, w, col) => { do g.font = `${w} ${z}px Inter, sans-serif`; while (g.measureText(t).width > W - 140 && (z -= 4) > 20); g.fillStyle = col; g.fillText(t, W / 2, y); }; T('🏆', 330, 200, 400, '#fff'); T('Neuer persönlicher Rekord', 440, 40, 600, '#FFC93C'); T(title, 540, 64, 700, '#fff'); T(Rec.value(e), 720, 150, 800, '#fff'); if (Rec.sub(e)) T(Rec.sub(e), 790, 36, 500, '#FFE9B0'); T(recDay(e.date), 870, 36, 500, '#FFE9B0'); T('DigiFit', 990, 44, 800, '#FFC93C');
  c.toBlob(b => b && shareFile(`DigiFit-Rekord-${RecRules.slug(title)}.png`, b, 'image/png'), 'image/png');
}
