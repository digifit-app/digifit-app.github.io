/* „Für den Arzttermin“: Fragen, Medikamente und die wichtigsten Werte auf einem Blatt (PDF, A4).
   Gleicher Aufbau wie auf Android (fitness/DoctorReport.kt) und dem iPhone (Fitness/DoctorReport.swift). Nur eigene Werte, ohne Bewertung. Entsteht im Browser. */
'use strict';
/** Eigene Fragen und welche Teile nicht mit aufs Blatt sollen */
const DoctorNotes = fileSig('arzttermin.json', { questions: '', off: [] });
const DoctorReport = {
  M: 42,
  /** Nur Abschnitte, zu denen es etwas gibt: { id, title, short, cols: [[Überschrift, Breite]], rows } */
  parts({ meds, bp, sugar, mmol, labs, resting, sleep, steps, weights }, now = Date.now()) {
    const n = (k, one, many) => `${k} ${k === 1 ? one : many}`, clock = x => `${p2(x / 60)}:${p2(x % 60)}`, from = Day.add(now, -29), out = [];
    if (meds.length) out.push({ id: 'medis', title: 'Medikamente und Nahrungsergänzung', short: n(meds.length, 'Eintrag', 'Einträge'), cols: [['Name', 4], ['Dosis', 3], ['Uhrzeiten', 3]], rows: [...meds].sort((a, b) => a.name.localeCompare(b.name, 'de')).map(m => [m.name, m.dose || '–', [...m.minutes].sort((a, b) => a - b).map(clock).join(', ')]) });
    const list = bp.filter(e => e.date >= from), all = Bp.stats(list), row = (t, l) => { const s = Bp.stats(l); return s && [t, String(s.count), `${s.sys}/${s.dia}`, String(s.pulse ?? '–')]; };
    if (all) out.push({ id: 'blutdruck', title: 'Blutdruck, letzte 30 Tage', short: n(all.count, 'Messung', 'Messungen'), cols: [['Durchschnitt', 4], ['Messungen', 2], ['mmHg', 2], ['Puls', 2]], rows: [row('Alle Messungen', list), row('Vormittags (vor 12 Uhr)', list.filter(e => Day.minute(e.date) < 720)), row('Nachmittags und abends', list.filter(e => Day.minute(e.date) >= 720)), ['Niedrigster bis höchster', '', `${all.sysR.join('–')} / ${all.diaR.join('–')}`, '']].filter(Boolean) });
    const s = Glucose.stats(sugar.filter(g => g.t >= from)), show = v => Glucose.show(v, mmol), unit = Glucose.unit(mmol);
    if (s) out.push({ id: 'zucker', title: 'Blutzucker, letzte 30 Tage', short: n(s.count, 'Wert', 'Werte'), cols: [['', 4], ['', 6]], rows: [['Durchschnitt', `${show(s.avg)} ${unit} aus ${n(s.count, 'Wert', 'Werten')}`], ['Niedrigster bis höchster', `${show(s.lo)}–${show(s.hi)} ${unit}`]] });
    const series = Labs.series(labs);
    if (series.length) out.push({ id: 'labor', title: 'Laborwerte, jeweils der neueste', short: n(series.length, 'Wert', 'Werte'), cols: [['Wert', 3.4], ['Ergebnis', 2.4], ['Bereich laut Befund', 2.2], ['Datum', 1.5], ['Davor', 1.5]], rows: series.map(l => { const { v, date } = l.at(-1), old = l.at(-2); return [v.name, `${Labs.text(v)} ${v.unit}`.trim(), Labs.range(v) || '–', fDate(date), old ? Labs.text(old.v) : '–']; }) });
    const mean = m => { const l = [...m].filter(([d, v]) => d >= from && d <= now && v > 0).map(x => x[1]); return l.length ? [avg(l), l.length] : null; }, kg = w => `${Labs.num(Math.round(w.kg * 10) / 10)} kg am ${fDate(w.date)}`, more = [];
    const w = [...weights].filter(x => x.date <= now).sort((a, b) => a.date - b.date), last = w.at(-1), before = last && w.findLast(x => x.date < Day.add(last.date, -20)), r = mean(resting), sl = mean(sleep), st = mean(steps);
    if (last) more.push(['Gewicht', kg(last) + (before ? ', davor ' + kg(before) : '')]);
    if (r) more.push(['Ruhepuls', `Ø ${Math.round(r[0])} pro Minute aus ${n(r[1], 'Tag', 'Tagen')}`]);
    if (sl) more.push(['Schlaf', `Ø ${fmtMin(sl[0] * 60).replaceAll('\u00a0', ' ')} pro Nacht aus ${n(sl[1], 'Nacht', 'Nächten')}`]);
    if (st) more.push(['Schritte', `Ø ${nf(st[0])} am Tag aus ${n(st[1], 'Tag', 'Tagen')}`]);
    if (more.length) out.push({ id: 'uhr', title: 'Weitere Werte, letzte 30 Tage', short: more.map(x => x[0]).join(', '), cols: [['', 4], ['', 6]], rows: more });
    return out;
  },
  /** Was gerade in diesem Browser steht */
  now() {
    const daily = (l, t, f) => new Map([...by(l, x => Day.start(t(x)))].map(([k, v]) => [k, f(v)])), hd = Watch.history.peek();
    return this.parts({ meds: Well.meds.peek(), bp: Bp.list.peek(), sugar: Glucose.own.peek(), mmol: Glucose.mmol.peek(), labs: Labs.reports.peek(), weights: Food.weights.peek(),
      resting: daily(Watch.liveLog.peek().restingHR, x => x.t, v => v.at(-1).v), sleep: daily(hd.sleep.filter(s => s.stage !== 'AWAKE'), nightOf, v => sum(v, s => (s.end - s.start) / H)), steps: daily(hd.steps, x => x.t, v => sum(v, x => x.steps)) });
  },
  /** Gibt die Bytes der Datei zurück */
  make({ name = '', birth = '', questions = '' }, parts, now = Date.now()) {
    const M = this.M, { W, H: HH } = PdfPen, LIMIT = HH - 48, GRAY = [95, 99, 108], LINE = [205, 208, 214], pen = new PdfPen(), T = (...a) => pen.text(...a), fit = (s, z) => BpReport.fit(s, z, W - 2 * M);
    const who = [name.trim(), birth.trim() && 'geboren am ' + birth.trim()].filter(Boolean).join(', '); let y = 0;
    const page = () => {
      pen.page(); if (pen.pages.length > 1) { T(fit(['Für den Arzttermin', who].filter(Boolean).join(' · '), 10), M, 46, 10, GRAY); y = 62; return; }
      const at = who ? 98 : 82; T('Für den Arzttermin', M, 62, 22, undefined, true); if (who) T(fit(who, 11), M, 82, 11); T('Zusammengestellt am ' + fDate(now), M, at, 11, GRAY); y = at + 26;
    }, need = k => { if (y + k > LIMIT) page(); };
    /** keep: so viel muss darunter noch auf die Seite passen, damit keine Überschrift allein steht */
    const title = (s, keep) => { need(24 + keep); T(s, M, y + 14, 14, undefined, true); y += 24; };
    page();
    if (questions.trim()) { title('Meine Fragen und Beschwerden', 16); for (const l of questions.trim().split('\n')) for (const s of l.trim() ? BpReport.wrap(l.trim(), 11, W - 2 * M) : ['']) { need(15); T(s, M, y + 11, 11); y += 15; } y += 14; }
    for (const t of parts) {
      const all = sum(t.cols, c => c[1]), x = [M]; t.cols.forEach(c => x.push(x.at(-1) + (W - 2 * M) * c[1] / all));
      const head = () => { if (t.cols.some(c => c[0])) { t.cols.forEach((c, i) => T(c[0], x[i], y + 10, 9, GRAY, true)); y += 16; } }, rule = () => pen.line(M, y, W - M, y, LINE, .6);
      title(t.title, 42); head();
      for (const r of t.rows) {
        const cells = r.map((s, i) => BpReport.wrap(s, i ? 10 : 10.6, x[i + 1] - x[i] - 8)), k = Math.max(1, ...cells.map(c => c.length)) * 12 + 7;
        if (y + k > LIMIT) { page(); title(t.title + ' (weiter)', 0); head(); }
        rule(); cells.forEach((c, i) => c.forEach((s, j) => T(s, x[i], y + 13 + j * 12, 10, undefined, !i))); y += k;
      }
      rule(); y += 20;
    }
    const total = pen.pages.length; pen.pages.forEach((o, i) => { pen.o = o; T('Eigene Angaben, abgelesene Laborwerte und eigene Messungen, ohne Bewertung. Erstellt mit DigiFit.', M, HH - 28, 8, GRAY); const s = `Seite ${i + 1} von ${total}`; T(s, W - M - PdfPen.width(s, 8), HH - 28, 8, GRAY); });
    return pen.bytes('Für den Arzttermin');
  },
};
/** Fragen aufschreiben und auswählen, was aufs Blatt kommt */
function DoctorDialog() {
  dialog('Für den Arzttermin', close => {
    const parts = DoctorReport.now(), info = BpPdfInfo.peek(), name = Field('Name (optional)', { value: info.name, max: 60 }), birth = Field('Geburtsdatum (optional)', { value: info.birth, max: 20 }), set = o => DoctorNotes({ ...DoctorNotes.peek(), ...o });
    /* Wird beim Tippen gespeichert: So lassen sich Fragen über Tage sammeln */
    const q = Field('Z. B. Seit wann, wie oft, was hilft', { area: true, max: 2000, label: 'Meine Fragen und Beschwerden', value: DoctorNotes.peek().questions, oninput: v => set({ questions: v }) }); q.rows = 4;
    const make = () => { const n = DoctorNotes.peek(), use = parts.filter(p => !n.off.includes(p.id)); if (!use.length && !n.questions.trim()) return toast('Schreib eine Frage auf oder wähle etwas aus.'); const o = { name: name.value.trim(), birth: birth.value.trim() }; BpPdfInfo({ ...BpPdfInfo.peek(), ...o }); shareFile('Arzttermin.pdf', new Blob([DoctorReport.make({ ...o, questions: n.questions }, use)], { type: 'application/pdf' }), 'application/pdf'); close(); };
    return [L2('Meine Fragen und Beschwerden'), q, parts.length ? L2('Kommt mit aufs Blatt') : P('Werte und Medikamente kommen dazu, sobald du welche eingetragen hast.'),
      parts.map(p => h('div.docpart', Switch(p.title.split(',')[0], !DoctorNotes.peek().off.includes(p.id), v => { const off = DoctorNotes.peek().off.filter(x => x !== p.id); set({ off: v ? off : [...off, p.id] }); }), h('small.dim', p.short))),
      name, birth, P('Das PDF entsteht in deinem Browser. Du entscheidest, an wen du es schickst.'), Btns(Btn('Schließen', close), Btn('Erstellen', make, { filled: true }))];
  });
}
