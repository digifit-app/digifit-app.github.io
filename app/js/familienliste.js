/* Gemeinsame Einkaufsliste: Regeln, Abgleich mit dem Server und Speicher (Android: fitness/FamilyList.kt).
   Jede Änderung wartet hier als „op“, bis der Server sie hat. So geht Abhaken auch ohne Netz.
   Die Regeln sind auf allen drei Plattformen gleich, gemeinsame Testfälle: familienliste/testfaelle.json */
'use strict';
const FamilyRules = {
  MAX_OPS: 200,
  /** Stand vom Server mit den Änderungen, die noch nicht dort sind */
  apply(items, ops, me) {
    let l = items; for (const o of ops) {
      const it = l.find(x => x.id === o.id);
      if (o.op === 'add' && !it) l = [...l, { id: o.id, name: o.name, amount: o.amount, cat: o.cat, done: false, by: me, done_by: null }];
      else if (o.op === 'done' && it && it.done !== o.done) l = l.map(x => x === it ? { ...x, done: o.done, done_by: o.done ? me : null } : x);
      else if (o.op === 'del' && it) l = l.filter(x => x !== it);
    } return l;
  },
  /** Gleicht die eigene Einkaufsliste mit der gemeinsamen ab.
      local: [{key, name, amount, cat, done}], Schlüssel „e:…“ sind selbst eingetragen, alles andere kommt aus Plan und Rezepten.
      links: Schlüssel → {id, done}: der Eintrag auf der gemeinsamen Liste und der Haken beim letzten Abgleich. id '' heißt: dort gelöscht, nicht noch einmal eintragen.
      mine: ob die eigene Liste dazugelegt wird. Ergebnis: neue links, ops, done (hier den Haken setzen) und drop (hier löschen). */
  merge(local, links, view, me, mine, newId) {
    const out = { links: {}, ops: [], done: {}, drop: [] }, at = new Map(view.map(x => [x.id, x])), linked = Object.keys(links).sort(), del = id => { const it = at.get(id); if (it && !it.done) out.ops.push({ op: 'del', id }); };
    if (!mine) { linked.forEach(k => del(links[k].id)); return out; }
    const keys = new Set(local.map(x => x.key)), taken = new Set(linked.filter(k => keys.has(k)).map(k => links[k].id));
    for (const x of local) {
      const l = links[x.key];
      if (!l) {
        if (x.done) continue;
        // Steht es von mir schon da, zum Beispiel vom anderen Gerät oder aus dem alten Plan, gilt diese Zeile weiter
        const twin = view.find(v => v.by === me && !v.done && !taken.has(v.id) && v.name.toLowerCase() === x.name.toLowerCase() && v.amount === x.amount), id = twin ? twin.id : newId();
        taken.add(id); out.links[x.key] = { id, done: false }; if (!twin) out.ops.push({ op: 'add', id, name: x.name, amount: x.amount, cat: x.cat });
      } else if (!l.id) out.links[x.key] = l;
      else {
        const it = at.get(l.id);
        if (!it) { if (x.done) continue; if (x.key.startsWith('e:')) out.drop.push(x.key); else out.links[x.key] = { id: '', done: false }; }
        else if (x.done !== l.done) { if (it.done !== x.done) out.ops.push({ op: 'done', id: l.id, done: x.done }); out.links[x.key] = { id: l.id, done: x.done }; }
        else { if (it.done !== l.done) out.done[x.key] = it.done; out.links[x.key] = { id: l.id, done: it.done }; }
      }
    }
    linked.filter(k => !keys.has(k) && !taken.has(links[k].id)).forEach(k => del(links[k].id));
    return out;
  },
  /** „Anna, Ben und Carla“ */
  names: l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' und ' + l.at(-1),
  /** Code aus dem, was jemand einfügt: der Code allein, die ganze Nachricht oder der Link. '' wenn keiner drin ist. */
  code(text) { const s = String(text), m = /liste=([a-z0-9]{8})\b/i.exec(s) || /\b([a-z0-9]{4}-[a-z0-9]{4})\b/i.exec(s), c = (m ? m[1] : s).replace(/[^a-z0-9]/gi, '').toUpperCase(); return c.length === 8 ? c : ''; },
  showCode: c => c.slice(0, 4) + '-' + c.slice(4),
};
const FamilyList = {
  FILE: 'family-list.json', NONE: { uid: null, list: null, since: 0, rev: 0, code: null, until: null, members: [], items: [], ops: [], links: {}, mine: false },
  s: fileSig('family-list.json', null), seen: null, queue: Promise.resolve(), waiting: null,
  /** Wechseln nur, wenn sich wirklich etwas ändert, damit die Seite beim Tippen nicht neu gezeichnet wird */
  on: sig(false), mine: sig(false),
  /** null: noch nicht gefragt, false: der Server kann es noch nicht */
  ready: sig(null), failed: sig(false), busy: sig(false), msg: sig(''), invite: sig(''),
  /** Nur der Stand des angemeldeten Kontos zählt */
  pick(s, uid) { return s && uid && s.uid === uid ? s : this.NONE; },
  cur() { return this.pick(this.s(), Cloud.session()?.userId); }, peek() { return this.pick(this.s.peek(), Cloud.me); },
  put(o) { const s = { ...this.peek(), uid: Cloud.me, ...o }; this.s(s); this.seen = Store.raw(this.FILE); this.on(!!s.list); this.mine(!!s.list && s.mine); },
  view() { const s = this.cur(); return FamilyRules.apply(s.items, s.ops, s.uid); },
  open() { return this.view().filter(x => !x.done).length; },
  me() { const s = this.cur(); return s.members.find(m => m.id === s.uid); }, others() { const s = this.cur(); return s.members.filter(m => m.id !== s.uid); },
  init() {
    if (DEMO) return; let t;
    effect(() => { const s = this.cur(); this.on(!!s.list); this.mine(!!s.list && s.mine); });
    // Konto gewechselt oder neu geladen: gleich einmal nachsehen, ob es eine Liste gibt
    effect(() => { const u = Cloud.session()?.userId; if (u) setTimeout(() => { if (this.on.peek()) this.sync(); }, 1500); });
    // Mehrere Änderungen kurz hintereinander gehen zusammen hinaus
    effect(() => { MealPlans.week(); MealPlans.shop(); MealPlans.recipes(); this.on(); this.mine(); clearTimeout(t); t = setTimeout(() => { if (this.on.peek() && !document.hidden) this.sync(); }, 1500); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && this.on.peek()) this.sync(); });
    const m = /liste=([\w-]+)/.exec(location.hash); if (m) this.open_(m[1]); addEventListener('hashchange', () => { const x = /liste=([\w-]+)/.exec(location.hash); if (x) this.open_(x[1]); });
  },
  /** Einladungs-Link geöffnet: Code merken und zur Seite gehen */
  open_(code) { this.invite(FamilyRules.code(code)); history.replaceState(history.state, '', location.pathname); setTimeout(() => Nav.open('FAMILIE')); },
  /** Nacheinander, auch über mehrere offene Tabs hinweg. Vorher den Stand lesen, den der andere Tab geschrieben hat. */
  lock(f) { const run = () => { if (Store.raw(this.FILE) !== this.seen) { this.s.reload(); this.seen = Store.raw(this.FILE); } return f(); }, p = this.queue.then(() => navigator.locks ? navigator.locks.request('df-familie', run) : run()); this.queue = p.catch(() => { }); return p; },
  // ---- Abgleich
  /** Eigene Einkaufsliste in der Form für den Abgleich */
  local() {
    const w = MealPlans.current(MealPlans.week.peek()), s = MealPlans.shop.peek(), from = `z:${w?.start || 0}:`;
    return [...MealPlans.items(w, MealPlans.recipes.peek()).map(i => ({ key: from + MealPlans.key(i), name: i.name, amount: i.amount, cat: i.cat, done: s.checked.includes(MealPlans.key(i)) })), ...s.own.map(o => ({ key: 'e:' + o.id, name: o.name, amount: '', cat: this.shelf(o.name), done: o.done }))];
  },
  shelf: name => RecipeText.shelf(RecipeText.ingredient(name)?.name || name),
  add_(ops) { return [...this.peek().ops, ...ops.map(o => ({ ...o, k: uuid().slice(0, 8) }))]; },
  /** Eigene und gemeinsame Liste angleichen, noch ohne Server */
  merge() {
    const s = this.peek(); if (!s.list) return; const r = FamilyRules.merge(this.local(), s.links, FamilyRules.apply(s.items, s.ops, s.uid), s.uid, s.mine, uuid);
    if (r.ops.length || JSON.stringify(r.links) !== JSON.stringify(s.links)) this.put({ links: r.links, ops: this.add_(r.ops) });
    const set = Object.entries(r.done); if (!set.length && !r.drop.length) return;
    const shop = MealPlans.shop.peek(), checked = new Set(shop.checked), own = new Map(set.filter(([k]) => k.startsWith('e:')).map(([k, v]) => [k.slice(2), v])), drop = new Set(r.drop.map(k => k.slice(2)));
    set.filter(([k]) => k.startsWith('z:')).forEach(([k, v]) => { const key = k.slice(k.indexOf(':', 2) + 1); v ? checked.add(key) : checked.delete(key); });
    MealPlans.shop({ ...shop, checked: [...checked], own: shop.own.filter(o => !drop.has(o.id)).map(o => own.has(o.id) ? { ...o, done: own.get(o.id) } : o) });
  },
  /** Mehrere Rufe während eines laufenden Abgleichs werden zu einem */
  sync() { return this.waiting ||= this.lock(() => { this.waiting = null; return this.pass(); }).catch(e => { this.error(e); }); },
  /** Fragt regelmäßig nach, solange die Ansicht offen ist */
  watch(ms) { let t, off = false; const run = async () => { if (this.on.peek() && !document.hidden) await this.sync(); if (!off) t = setTimeout(run, this.failed.peek() ? 10000 : ms); }; t = setTimeout(run); onOff(() => { off = true; clearTimeout(t); }); },
  /** Kann der Server gemeinsame Listen schon? Ohne Anmeldung sagt er nur „erst anmelden“, das heißt ja. */
  probe() { if (DEMO || this.ready.peek()) return; if (Cloud.me) this.sync(); else Cloud.send('/rest/v1/rpc/shopping_sync', 'POST', {}, { auth: false }).catch(e => { if (e.code === 401) this.ready(true); else if (Cloud.gone(e)) this.ready(false); }); },
  error(e) { if (Cloud.gone(e)) this.ready(false); else if (e instanceof CloudError && Cloud.me) this.failed(true); else if (!(e instanceof CloudError)) console.error(e); },
  async pass() {
    const uid = Cloud.me; if (!uid || DEMO) return;
    for (let i = 0; i < 5; i++) {
      this.merge(); const s = this.peek(), send = s.ops.slice(0, FamilyRules.MAX_OPS), r = await Cloud.rpc('shopping_sync', { p_list: s.list, p_rev: s.rev, p_ops: send });
      if (Cloud.me !== uid) return; this.ready(true); this.failed(false); this.take(r, send); this.merge(); if (!this.peek().ops.length) return;
    }
  },
  /** Antwort des Servers übernehmen. sent: Änderungen, die er jetzt hat */
  take(r, sent = []) {
    const s = this.peek(), had = new Set(sent.map(o => o.k)), ops = s.ops.filter(o => !had.has(o.k));
    if (!r?.list) { if (s.list) { this.forget(); toast('Du bist nicht mehr in der gemeinsamen Liste.', 5000); } return; }
    if (r.same) { if (sent.length) this.put({ ops }); return; }
    // Andere Liste oder neu dazugekommen: alte Verbindungen gelten nicht mehr
    const same = r.list === s.list && r.since === s.since, links = same ? { ...s.links } : {}, full = new Set(r.full || []); for (const k in links) if (full.has(links[k].id)) links[k] = { id: '', done: links[k].done };
    this.put({ list: r.list, since: r.since, rev: r.rev, code: r.code, until: r.until, members: r.members, items: r.items, ops: same ? ops : [], links }); if (full.size) toast('Die gemeinsame Liste ist voll. Entferne erst Erledigtes.', 5000);
  },
  /** Raus aus der Liste. Was ich dort direkt eingetragen habe und noch fehlt, kommt auf meine eigene Liste. */
  forget() {
    const s = this.peek(), linked = new Set(Object.values(s.links).map(l => l.id)), keep = FamilyRules.apply(s.items, s.ops, s.uid).filter(x => x.by === s.uid && !x.done && !linked.has(x.id));
    this.put({ ...this.NONE, uid: s.uid }); if (keep.length) MealPlans.own(l => [...l, ...keep.map(x => ({ id: uuid(), name: x.name, done: false }))]);
  },
  // ---- Einträge auf der gemeinsamen Liste
  change(...ops) { this.put({ ops: this.add_(ops) }); this.merge(); this.sync(); },
  /** Getipptes auf die Liste, auch mehreres auf einmal, ohne Doppeltes. Liefert, was passiert ist (alltag.js). */
  add(text) {
    const s = this.peek(), t = Everyday.take(text, FamilyRules.apply(s.items, s.ops, s.uid).map(x => ({ id: x.id, name: x.name, amount: x.amount, done: x.done, own: !x.amount })));
    const ops = [...t.drop.map(id => ({ op: 'del', id })), ...t.open.map(id => ({ op: 'done', id, done: false })), ...t.add.map(name => ({ op: 'add', id: uuid(), name, amount: '', cat: this.shelf(name) }))];
    if (ops.length) this.change(...ops); if (t.add.length) MealPlans.often(Everyday.bought(MealPlans.often.peek(), t.add, Date.now())); return t;
  },
  check(x) { this.change({ op: 'done', id: x.id, done: !x.done }); },
  /** Schlüssel für den Vorrat: der eigene Eintrag dahinter, sonst der gemeinsame selbst */
  stockKey(id) { const k = Object.entries(this.peek().links).find(([, l]) => l.id === id)?.[0]; return !k ? 'fam:' + id : k.startsWith('e:') ? 'own:' + k.slice(2) : k.slice(k.indexOf(':', 2) + 1); },
  /** Von der gemeinsamen Liste nehmen; liefert, wie es zurückgeht */
  remove(l) {
    const s = this.peek(), ids = new Set(l.map(x => x.id)), links = Object.entries(s.links).filter(([, v]) => ids.has(v.id)), own = MealPlans.shop.peek().own; this.change(...l.map(x => ({ op: 'del', id: x.id })));
    return () => {
      if (this.peek().list !== s.list) return; const have = new Set(MealPlans.shop.peek().own.map(o => o.id)), back = own.filter(o => !have.has(o.id) && links.some(([k]) => k === 'e:' + o.id)); this.put({ links: { ...this.peek().links, ...Object.fromEntries(links) }, ops: this.add_(l.flatMap(x => [{ op: 'add', id: x.id, name: x.name, amount: x.amount, cat: x.cat }, ...(x.done ? [{ op: 'done', id: x.id, done: true }] : [])])) });
      if (back.length) MealPlans.own(o => [...o, ...back]); this.merge(); this.sync();
    };
  },
  setMine(v) { this.put({ mine: v }); this.merge(); this.sync(); },
  // ---- Liste anlegen, einladen, beitreten, gehen
  async act(f) { if (this.busy.peek()) return; this.busy(true); this.msg(''); try { return await this.lock(f); } catch (e) { this.msg(Cloud.gone(e) ? 'Gemeinsame Listen sind auf dem Server gerade noch nicht freigeschaltet. Bitte versuch es später noch einmal.' : e.message); } finally { this.busy(false); } },
  start(name, mine) { return this.act(async () => { this.take(await Cloud.rpc('shopping_start', { p_name: name })); this.put({ mine }); if (this.me()?.owner) this.take(await Cloud.rpc('shopping_code', { p_new: false })); await this.pass(); return true; }); },
  newCode(fresh) { return this.act(async () => { this.take(await Cloud.rpc('shopping_code', { p_new: fresh })); return true; }); },
  SAY: { invalid: 'Dieser Code stimmt nicht oder ist abgelaufen. Lass dir einen neuen schicken.', full: 'In dieser Liste sind schon 8 Personen.', slow_down: 'Das waren zu viele Versuche. Bitte probier es in einer Stunde noch einmal.', already: 'Du bist schon in einer gemeinsamen Liste.' },
  /** Nachsehen, wessen Liste es ist: die Namen oder null */
  look(code) { return this.act(async () => { const r = await Cloud.rpc('shopping_join', { p_code: code, p_name: '', p_ok: false }); if (r.s === 'already') await this.pass(); if (r.s !== 'found') { this.msg(this.SAY[r.s] || 'Das hat nicht geklappt.'); return null; } return r.names; }); },
  join(code, name, mine) { return this.act(async () => { const r = await Cloud.rpc('shopping_join', { p_code: code, p_name: name, p_ok: true }); if (r.s !== 'joined') { this.msg(this.SAY[r.s] || 'Das hat nicht geklappt.'); return false; } this.take(r); this.put({ mine }); this.invite(''); await this.pass(); return true; }); },
  leave() { return this.act(async () => { await Cloud.rpc('shopping_leave', {}); this.forget(); return true; }); },
  kick(id) { return this.act(async () => { await Cloud.rpc('shopping_leave', { p_user: id }); await this.pass(); return true; }); },
  inviteText() { const s = this.peek(); return `Komm in meine Einkaufsliste bei DigiFit.\nCode: ${FamilyRules.showCode(s.code)} (gilt bis ${dMonth(+new Date(s.until))})\nIn der App: Einkaufen › Gemeinsame Liste\nOhne App im Browser: ${SITE}/app/#liste=${s.code}`; },
};
