/* Seite „Körpermaße und Fotos“, zu öffnen beim Gewicht. Regeln in koerpermasse.js. Android: ui/MeasuresScreen.kt, iPhone: Fitness/MeasuresView.swift.
   Maße (measures.json) und Fotos bleiben in diesem Browser. Fotos liegen in einer eigenen Datenbank, denn der normale Speicher ist dafür zu klein.
   Sie gehen nie auf den Server, nie an die KI und sind nicht in der Umzugsdatei. */
'use strict';
const MeasureLog = { s: fileSig('measures.json', []) };

const ProgressPhotos = {
  DB: 'digifit-fotos', MAX: 1400, list: sig(null), memory: null,
  /** what: all, put, delete. In der Vorführung nur im Arbeitsspeicher */
  db(what, v) {
    if (DEMO) { this.memory ||= new Map(); if (what === 'put') this.memory.set(v.id, v); if (what === 'delete') this.memory.delete(v); return Promise.resolve([...this.memory.values()]); }
    return new Promise((ok, no) => {
      const r = indexedDB.open(this.DB, 1); r.onupgradeneeded = () => r.result.createObjectStore('s', { keyPath: 'id' }); r.onerror = () => no(r.error);
      r.onsuccess = () => { const d = r.result, t = d.transaction('s', what === 'all' ? 'readonly' : 'readwrite'), s = t.objectStore('s'), q = what === 'put' ? s.put(v) : what === 'delete' ? s.delete(v) : s.getAll(); t.oncomplete = () => { d.close(); ok(q.result); }; t.onerror = t.onabort = () => { d.close(); no(t.error || q.error); }; };
    });
  },
  /** Liest neu ein: ältestes Foto zuerst. url zeigt auf das Bild im Speicher */
  async load() {
    const old = this.list.peek() || []; let l; try { l = await this.db('all'); } catch { this.list([]); return toast('Die Fotos ließen sich nicht öffnen. Im privaten Modus speichert der Browser keine Fotos.', 6000); }
    this.list(l.sort((a, b) => a.d - b.d || a.t - b.t).map(p => ({ ...p, url: old.find(o => o.id === p.id)?.url || URL.createObjectURL(p.blob) })));
    old.filter(o => !l.some(p => p.id === o.id)).forEach(o => URL.revokeObjectURL(o.url));
  },
  /** Verkleinert und ohne Metadaten wie den Aufnahmeort */
  async add(file, d) {
    const bin = atob(await jpegBase64(file, this.MAX, .85)), blob = new Blob([Uint8Array.from(bin, c => c.charCodeAt(0))], { type: 'image/jpeg' }), p = { id: uuid(), d, t: Date.now(), blob };
    await this.db('put', p); if (!DEMO) navigator.storage?.persist?.().catch(() => { }); await this.load(); return p.id;
  },
  async move(p, d) { await this.db('put', { id: p.id, d, t: p.t, blob: p.blob }); await this.load(); }, async remove(p) { await this.db('delete', p.id); await this.load(); },
  /** Beim Löschen aller Daten */
  wipe() { return new Promise(ok => { if (DEMO) return ok(); const r = indexedDB.deleteDatabase(this.DB); r.onsuccess = r.onerror = r.onblocked = () => ok(); }); },
};

const isoOf = d => new Date(d * DAY).toISOString().slice(0, 10), numberOf = iso => Date.parse(iso + 'T00:00:00Z') / DAY;

/** Beim Gewicht: letzter Wert und der Weg zur Seite */
const MeasureLink = () => [() => { const s = Measures.summary(MeasureLog.s()); return s ? P(s) : null; }, Btn('Körpermaße und Fotos', () => Nav.open('MASSE'))];

function MeasuresPage() { return [MeasureInput(), MeasureTrend(), PhotoBox()]; }

function MeasureInput() {
  const today = dayNumber(Date.now()), day = sig(today), how = sig(false);
  const fields = Measures.PARTS.map(([k, name]) => { const l = Measures.last(MeasureLog.s.peek(), k); return [k, name, Field(l ? `zuletzt ${Measures.one(l.v)}` : 'cm', { num: true, max: 5, label: name + ' in cm', ondone: () => save() })]; });
  const save = () => {
    const v = {}; for (const [k, name, f] of fields) { if (!f.value.trim()) continue; const x = Measures.parse(f.value); if (x == null) { f.focus(); return toast(`${name}: Bitte einen Umfang zwischen 10 und 250 cm eintragen.`); } v[k] = x; }
    const n = Object.keys(v).length; if (!n) return toast('Trag mindestens ein Maß ein.');
    const old = MeasureLog.s.peek(); MeasureLog.s(Measures.put(old, day.peek(), v)); fields.forEach(([k, , f]) => { f.value = ''; const l = Measures.last(MeasureLog.s.peek(), k); if (l) f.placeholder = `zuletzt ${Measures.one(l.v)}`; }); document.activeElement?.blur?.();
    undoable(n === 1 ? 'Maß eingetragen' : `${n} Maße eingetragen`, () => MeasureLog.s(old));
  };
  return Panel(L2('Körpermaße'), P('Miss alle zwei bis vier Wochen, am besten morgens. Du musst nicht alles ausfüllen.', 'text'),
    h('div.stack.tight', fields.map(([, name, f]) => h('label.measure', h('span', name), f, h('small.dim', 'cm')))),
    () => Btns(DateBtn(day() === today ? 'Heute' : Measures.date(day()), isoOf(day()), x => day(Math.min(today, numberOf(x))), { max: isoOf(today), label: 'Tag der Messung' }), Btn('Eintragen', save, { filled: true })),
    () => h('button.textlink', { type: 'button', 'aria-expanded': String(how()), onclick: () => how(!how()) }, 'So misst du richtig'),
    () => how() ? P('Leg das Maßband waagerecht an, ohne es festzuziehen. ' + Measures.PARTS.map(([, n, t]) => `${n}: ${t}.`).join(' ')) : null);
}

function MeasureTrend() {
  const part = sig(null), all = sig(false);
  return () => {
    const log = MeasureLog.s(), have = Measures.PARTS.filter(([k]) => Measures.last(log, k)); if (!have.length) return null;
    const [key, name] = have.find(([k]) => k === part()) || have[0], s = Measures.series(log, key), rows = [...s].reverse(), ch = Measures.change(log, key);
    return Panel(L2('Verlauf'), have.length > 1 ? ChipRow(have.map(([k, n]) => Chip(n, k === key, () => { part(k); all(false); }))) : h('b.t17', name),
      Big(Measures.one(s.at(-1).v), 'cm', 28), P(ch || 'Ab der zweiten Messung siehst du hier, was sich verändert.', 'text'),
      s.length > 1 ? LineChart(s.slice(-60).map(x => x.v), 90, { pad: 1, color: techy() ? null : Hue.water }) : null,
      rows.slice(0, all() ? 400 : 5).map(x => Row(h('span.grow', Measures.date(x.d)), h('b', Measures.one(x.v) + ' cm'), h('button.x', { type: 'button', 'aria-label': `${name} vom ${Measures.date(x.d)} löschen`, onclick: () => { MeasureLog.s(Measures.remove(log, x.d, key)); undoable('Maß gelöscht', () => MeasureLog.s(log)); } }, icon('close', 18)))),
      rows.length > 5 ? Btn(all() ? 'Weniger zeigen' : `Alle ${rows.length} zeigen`, () => all(!all())) : null);
  };
}

function PhotoBox() {
  // pick: Fotos links und rechts, side: welche Seite ein Tipp auf die Reihe darunter wechselt
  const L = ProgressPhotos.list, pick = sig([null, null]), side = sig(1), busy = sig(false), today = dayNumber(Date.now()); ProgressPhotos.load();
  const add = async camera => { const [f] = await pickFiles('image/*', { camera }); if (!f) return; busy(true); try { const id = await ProgressPhotos.add(f, today); pick([pick.peek()[0] === id ? null : pick.peek()[0], id]); side(1); } catch { toast('Das Foto ließ sich nicht speichern. Vielleicht ist im Browser kein Platz mehr.', 6000); } busy(false); };
  const pic = (p, cls, on, label, tap) => h('button.' + cls, { type: 'button', class: on ? 'on' : '', 'aria-pressed': String(on), 'aria-label': label, onclick: tap }, h('img', { src: p.url, alt: '' }), h('small', Measures.date(p.d)));
  return Panel(L2('Fortschrittsfotos'), () => {
    const l = L(); if (!l) return P('Einen Moment …'); const buttons = Btns(Btn(busy() ? 'Einen Moment …' : 'Foto machen', () => add(true), { filled: true, icon: 'photo_camera', disabled: busy() }), Btn('Aus Fotos', () => add(false), { disabled: busy() }));
    if (!l.length) return [P('Mach ein Foto von dir, immer am selben Platz und im selben Licht. Nach ein paar Wochen siehst du hier vorher und nachher nebeneinander.', 'text'), buttons];
    const get = i => l.find(p => p.id === pick()[i]), right = get(1) || l.findLast(p => p !== get(0)), left = get(0) || l.find(p => p !== right), two = left && left !== right, now = two && side() === 0 ? left : right;
    const choose = p => { if (p === left || p === right) return side(p === left && two ? 0 : 1); pick(side.peek() === 0 && two ? [p.id, right.id] : [left?.id ?? null, p.id]); };
    return [h('div.compare', two ? pic(left, 'shot', now === left, `Links: Foto vom ${Measures.date(left.d)}`, () => side(0)) : null, pic(right, 'shot', two && now === right, `${two ? 'Rechts: ' : ''}Foto vom ${Measures.date(right.d)}`, () => side(1))),
      l.length > 2 ? [P(`Tipp unten auf ein Foto, um es ${now === left ? 'links' : 'rechts'} zu zeigen.`), h('div.shots', l.map(p => pic(p, 'thumb', p === left || p === right, `Foto vom ${Measures.date(p.d)} zeigen`, () => choose(p))))] : null,
      L2(`Foto vom ${Measures.date(now.d)}`),
      Btns(DateBtn('Datum ändern', isoOf(now.d), async x => { pick([left?.id ?? null, right.id]); await ProgressPhotos.move(now, Math.min(today, numberOf(x))); }, { max: isoOf(today), label: 'Datum des Fotos' }), Btn('Teilen', () => shareFile(`DigiFit-Foto-${isoOf(now.d)}.jpg`, now.blob, 'image/jpeg')), Btn('Löschen', async () => { if (await ask('Foto löschen?', `Das Foto vom ${Measures.date(now.d)} wird endgültig gelöscht.`, 'Löschen', { danger: true })) { await ProgressPhotos.remove(now); toast('Foto gelöscht'); } })),
      buttons];
  }, h('small.fine', 'Maße und Fotos bleiben in diesem Browser. Fotos sind in keiner Sicherung und auch nicht in der Umzugsdatei. Willst du sie behalten, sichere sie vor einem Wechsel über „Teilen“. Löschst du die Browserdaten, sind sie weg.'));
}
