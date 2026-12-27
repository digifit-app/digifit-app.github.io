/* Blutdruck-Tagebuch als PDF (A4) für die Arztpraxis: Durchschnitt, Verlauf und alle Messungen. Gleicher Aufbau wie auf Android (fitness/BpReport.kt). Ohne Bewertung der Werte, ohne fremde Bibliothek. */
'use strict';
/** Kleiner PDF-Schreiber: Helvetica ist in jedem PDF-Programm dabei. Zeichen, die es dort nicht gibt (Şahin, Łukasz), werden als Bild gesetzt. */
const PdfPen = (() => {
  const W = 595, H = 842, enc = new TextEncoder();
  // Breiten von Helvetica für die Zeichen 32 bis 126, in Tausendsteln
  const WIDTH = '278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584'.split(' ').map(Number);
  const EXTRA = { '€': 0x80, '„': 0x84, '…': 0x85, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97 }, code = c => { const n = c.codePointAt(0); return EXTRA[c] ?? (n > 31 && n < 127 || n > 159 && n < 256 ? n : -1); };
  const wide = c => { const n = c.charCodeAt(0); if (n > 31 && n < 127) return WIDTH[n - 32]; const b = c.normalize('NFD').charCodeAt(0); return b > 31 && b < 127 ? WIDTH[b - 32] : { '–': 556, '—': 1000, '…': 1000, '•': 350, '·': 278, 'ß': 611 }[c] || 600; };
  const width = (s, size) => { let w = 0; for (const c of s) w += wide(c); return w * size / 1000; }, n = x => +x.toFixed(2), rgb = c => c.map(v => n(v / 255)).join(' ');
  return class {
    static W = W; static H = H; static width = width;
    constructor() { this.pages = []; this.pics = []; }
    page() { this.o = []; this.pages.push(this.o); }
    text(s, x, y, size, color = [0, 0, 0], bold = false) {
      if (!s) return; const b = [...s].map(code); if (b.includes(-1)) return this.pic(s, x, y, size, color, bold);
      this.o.push(`BT /${bold ? 'B' : 'F'} ${size} Tf ${rgb(color)} rg ${n(x)} ${n(H - y)} Td <${b.map(v => v.toString(16).padStart(2, '0')).join('')}> Tj ET`);
    }
    pic(s, x, y, size, color, bold) {
      const k = 6, c = document.createElement('canvas'), g = c.getContext('2d'), f = `${bold ? 700 : 400} ${size * k}px Helvetica, Arial, sans-serif`; g.font = f; c.width = Math.ceil(g.measureText(s).width) + 4; c.height = Math.ceil(size * 1.5 * k);
      const q = c.getContext('2d'); q.font = f; q.fillStyle = '#fff'; q.fillRect(0, 0, c.width, c.height); q.fillStyle = `rgb(${color})`; q.fillText(s, 2, size * 1.1 * k); const d = q.getImageData(0, 0, c.width, c.height).data, a = new Uint8Array(c.width * c.height * 3); for (let i = 0, j = 0; i < d.length; i += 4) { a[j++] = d[i]; a[j++] = d[i + 1]; a[j++] = d[i + 2]; }
      this.pics.push({ w: c.width, h: c.height, a }); this.o.push(`q ${n(c.width / k)} 0 0 ${n(c.height / k)} ${n(x)} ${n(H - y - size * .4)} cm /P${this.pics.length} Do Q`);
    }
    line(x1, y1, x2, y2, color, w, dash = '') { this.o.push(`${dash ? `[${dash}] 0 d ` : ''}${rgb(color)} RG ${w} w ${n(x1)} ${n(H - y1)} m ${n(x2)} ${n(H - y2)} l S${dash ? ' [] 0 d' : ''}`); }
    rect(x, y, w, h, color) { this.o.push(`${rgb(color)} rg ${n(x)} ${n(H - y - h)} ${n(w)} ${n(h)} re f`); }
    circle(x, y, r, color) { y = H - y; const k = r * .5523, p = (...v) => v.map(n).join(' '); this.o.push(`${rgb(color)} rg ${p(x + r, y)} m ${p(x + r, y + k, x + k, y + r, x, y + r)} c ${p(x - k, y + r, x - r, y + k, x - r, y)} c ${p(x - r, y - k, x - k, y - r, x, y - r)} c ${p(x + k, y - r, x + r, y - k, x + r, y)} c f`); }
    /** Fertige Datei als Bytes */
    bytes(title) {
      const parts = [], at = []; let len = 0; const put = v => { const b = typeof v === 'string' ? enc.encode(v) : v; parts.push(b); len += b.length; }, P = this.pages.length, first = 6, img = first + P * 2;
      const obj = (i, head, body) => { at[i] = len; put(`${i} 0 obj\n${head}\n`); if (body) { put('stream\n'); put(body); put('\nendstream\n'); } put('endobj\n'); }, utf16 = s => '<FEFF' + [...Array(s.length).keys()].map(i => s.charCodeAt(i).toString(16).padStart(4, '0')).join('') + '>';
      put('%PDF-1.4\n'); put(new Uint8Array([37, 226, 227, 207, 211, 10])); obj(1, '<</Type/Catalog/Pages 2 0 R/Lang(de-DE)/ViewerPreferences<</DisplayDocTitle true>>>>'); obj(2, `<</Type/Pages/Count ${P}/Kids[${this.pages.map((_, i) => `${first + i * 2} 0 R`).join(' ')}]>>`);
      obj(3, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>'); obj(4, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold/Encoding/WinAnsiEncoding>>'); obj(5, `<</Title ${utf16(title)}/Producer(DigiFit)>>`);
      const xo = this.pics.map((_, i) => `/P${i + 1} ${img + i} 0 R`).join(''); this.pages.forEach((o, i) => { const b = enc.encode(o.join('\n')); obj(first + i * 2, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${H}]/Resources<</Font<</F 3 0 R/B 4 0 R>>${xo ? `/XObject<<${xo}>>` : ''}>>/Contents ${first + i * 2 + 1} 0 R>>`); obj(first + i * 2 + 1, `<</Length ${b.length}>>`, b); });
      this.pics.forEach((p, i) => obj(img + i, `<</Type/XObject/Subtype/Image/Width ${p.w}/Height ${p.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Length ${p.a.length}>>`, p.a));
      const size = img + this.pics.length, start = len; put(`xref\n0 ${size}\n0000000000 65535 f \n`); for (let i = 1; i < size; i++) put(String(at[i]).padStart(10, '0') + ' 00000 n \n'); put(`trailer\n<</Size ${size}/Root 1 0 R/Info 5 0 R>>\nstartxref\n${start}\n%%EOF\n`);
      const out = new Uint8Array(len); let p = 0; parts.forEach(b => { out.set(b, p); p += b.length; }); return out;
    }
  };
})();
const BpReport = {
  M: 42, HEAD: 18, NEXT: 60, X: { TIME: 128, SYS: 178, DIA: 238, PULSE: 304, NOTE: 346 },
  fit(s, size, w) { if (PdfPen.width(s, size) <= w) return s; const c = [...s]; while (c.length && PdfPen.width(c.join('') + '…', size) > w) c.pop(); return c.join('') + '…'; },
  /** Zeilenumbruch an Leerzeichen, überlange Wörter werden getrennt */
  wrap(s, size, w) { const out = []; let rest = s; while (rest) { let k = 0, sum = 0; const c = [...rest]; while (k < c.length && (sum += PdfPen.width(c[k], size)) <= w) k++; k = Math.max(1, c.slice(0, k).join('').length); if (k >= rest.length) { out.push(rest); break; } const i = rest.lastIndexOf(' ', k), cut = i > 0 ? i : k; out.push(rest.slice(0, cut).trim()); rest = rest.slice(cut).trim(); } return out; },
  /** entries: Messungen, o: { name, birth, notes }. Gibt die Bytes der Datei zurück. */
  make(entries, o = {}, now = Date.now()) {
    const { M, HEAD, NEXT, X } = this, { W, H } = PdfPen, GRAY = [95, 99, 108], BLUE = [20, 70, 160], ORANGE = [205, 85, 15], LINE = [205, 208, 214], pen = new PdfPen(), T = (...a) => pen.text(...a), rule = y => pen.line(M, y, W - M, y, LINE, .6);
    const list = [...entries].sort((a, b) => a.date - b.date), day = t => dt(t, { day: '2-digit', month: '2-digit', year: 'numeric' }), who = [(o.name || '').trim(), (o.birth || '').trim() && 'geboren am ' + o.birth.trim()].filter(Boolean).join(', '), notes = o.notes !== false && list.some(e => (e.note || '').trim()), first = list.length > 1 ? 392 : 214;
    const pages = [[]]; let y = first + HEAD; for (const e of list) { const n = notes ? this.wrap((e.note || '').replace(/\s+/g, ' ').trim(), 9, W - M - X.NOTE) : [], hh = Math.max(1, n.length) * 11 + 6; if (y + hh > H - 48) { pages.push([]); y = NEXT + HEAD; } pages.at(-1).push([e, n, hh]); y += hh; }
    pages.forEach((rows, page) => {
      pen.page(); if (!page) {
        T('Blutdruck-Tagebuch', M, 62, 22, undefined, true); if (who) T(this.fit(who, 11, W - 2 * M), M, 82, 11); const a = day(list[0].date), b = day(list.at(-1).date); T(a === b ? 'Messungen vom ' + a : `Messungen vom ${a} bis ${b}`, M, who ? 98 : 82, 11, GRAY); this.summary(pen, list, { GRAY, rule, T }); if (list.length > 1) this.chart(pen, list, { GRAY, BLUE, ORANGE, LINE, T, day }); y = first;
      } else { T(this.fit(['Blutdruck-Tagebuch', who].filter(Boolean).join(' · '), 10, W - 2 * M), M, 46, 10, GRAY); y = NEXT; }
      [['Datum', M], ['Uhrzeit', X.TIME], ['Systolisch', X.SYS], ['Diastolisch', X.DIA], ['Puls', X.PULSE], notes ? ['Notiz', X.NOTE] : null].forEach(k => k && T(k[0], k[1], y + 12, 9, GRAY, true)); y += HEAD;
      rows.forEach(([e, n, hh]) => { rule(y); T(`${WD[Day.wd(e.date)]} ${day(e.date)}`, M, y + 12, 10); T(fTime(e.date), X.TIME, y + 12, 10); T(String(e.sys), X.SYS, y + 12, 10, undefined, true); T(String(e.dia), X.DIA, y + 12, 10, undefined, true); T(e.pulse ? String(e.pulse) : '–', X.PULSE, y + 12, 10); n.forEach((s, i) => T(s, X.NOTE, y + 12 + i * 11, 9)); y += hh; });
      rule(y); T(`Selbst gemessene Werte, ohne Bewertung. Blutdruck in mmHg, Puls pro Minute. Erstellt mit DigiFit am ${day(now)}.`, M, H - 28, 8, GRAY); const s = `Seite ${page + 1} von ${pages.length}`; T(s, W - M - PdfPen.width(s, 8), H - 28, 8, GRAY);
    }); return pen.bytes('Blutdruck-Tagebuch');
  },
  summary(pen, list, { GRAY, rule, T }) {
    const x = [42, 200, 262, 372, 482]; ['Durchschnitt', 'Anzahl', 'Systolisch (von–bis)', 'Diastolisch (von–bis)', 'Puls'].forEach((t, i) => T(t, x[i], 126, 9, GRAY, true)); let y = 132;
    [['Alle Messungen', list], ['Vormittags (vor 12 Uhr)', list.filter(e => Day.minute(e.date) < 720)], ['Nachmittags und abends', list.filter(e => Day.minute(e.date) >= 720)]].forEach(([t, l]) => { rule(y); const s = Bp.stats(l); T(t, x[0], y + 15, 10); T(String(s ? s.count : 0), x[1], y + 15, 10); [[s?.sys, s?.sysR], [s?.dia, s?.diaR]].forEach(([v, r], i) => { const vs = String(v ?? '–'); T(vs, x[2 + i], y + 15, 12, undefined, true); if (r) T(`(${r[0]}–${r[1]})`, x[2 + i] + PdfPen.width(vs, 12) + 5, y + 15, 9, GRAY); }); T(String(s?.pulse ?? '–'), x[4], y + 15, 10); y += 22; }); rule(y);
  },
  /** Verlauf: oben systolisch (Kreise), unten diastolisch (Quadrate, gestrichelt), damit es auch schwarz-weiß lesbar bleibt */
  chart(pen, list, { GRAY, BLUE, ORANGE, LINE, T, day }) {
    const M = this.M, l = M + 26, r = PdfPen.W - M, top = 236, bottom = 354, lo = Math.trunc((Math.min(...list.map(e => e.dia)) - 5) / 10) * 10, hi = Math.trunc((Math.max(...list.map(e => e.sys)) + 14) / 10) * 10;
    pen.circle(l + 11, 220, 3, BLUE); T('Systolisch', l + 18, 223, 9); pen.rect(l + 79, 217, 6, 6, ORANGE); T('Diastolisch', l + 90, 223, 9); T('mmHg', M, 223, 8, GRAY);
    const step = hi - lo > 100 ? 40 : 20, py = v => bottom - (bottom - top) * (v - lo) / (hi - lo); for (let v = Math.trunc((lo + step - 1) / step) * step; v <= hi; v += step) { pen.line(l, py(v), r, py(v), LINE, .6); T(String(v), M, py(v) + 3, 8, GRAY); }
    const t0 = list[0].date, span = Math.max(1, list.at(-1).date - t0), px = e => l + 4 + (r - l - 8) * (e.date - t0) / span; list.forEach((b, i) => { const a = list[i - 1]; if (!a) return; pen.line(px(a), py(a.sys), px(b), py(b.sys), BLUE, 1.2); pen.line(px(a), py(a.dia), px(b), py(b.dia), ORANGE, 1.2, '4 2.5'); });
    const s = list.length > 80 ? 1.4 : 2.4; list.forEach(e => { pen.circle(px(e), py(e.sys), s, BLUE); pen.rect(px(e) - s, py(e.dia) - s, 2 * s, 2 * s, ORANGE); }); const a = day(t0), b = day(list.at(-1).date); T(a, l, bottom + 13, 8, GRAY); if (a !== b) T(b, r - PdfPen.width(b, 8), bottom + 13, 8, GRAY);
  },
};
/** Tägliche Erinnerung ans Messen, solange DigiFit offen ist. Bleibt nur in diesem Browser. */
const BpReminder = {
  DEFAULT: [480, 1200], MAX: 6, s: pref('bpRemind', { on: false, minutes: [480, 1200] }),
  /** Ohne Uhrzeit gibt es keine Erinnerung */
  set(on, minutes) { const m = [...new Set(minutes)].sort((a, b) => a - b).slice(0, this.MAX); this.s({ on: on && m.length > 0, minutes: m.length ? m : this.DEFAULT }); this.arm(); },
  arm() { for (let i = 0; i < this.MAX; i++) Timers.cancel('bp' + i); const s = this.s.peek(); if (s.on) s.minutes.forEach((x, i) => { let t = Day.at(Day.today(), Math.trunc(x / 60), x % 60); if (t <= Date.now()) t = Day.at(Day.add(Day.today(), 1), Math.trunc(x / 60), x % 60); Timers.at('bp' + i, t, () => { Notes.post('Blutdruck messen', 'Setz dich vorher ein paar Minuten ruhig hin. Trag die Werte danach in DigiFit ein.', 'bp' + i); setTimeout(() => this.arm(), 61000); }); }); },
};
const BpPdfInfo = pref('bpPdf', { name: '', birth: '', notes: true });
/** Angaben für das PDF. Name und Geburtsdatum bleiben in diesem Browser. */
function BpPdfDialog(list) {
  dialog('PDF für die Arztpraxis', close => { const p = BpPdfInfo.peek(), name = Field('Name (optional)', { value: p.name, max: 60 }), birth = Field('Geburtsdatum (optional)', { value: p.birth, max: 20 }); let notes = p.notes;
    return [P(`${list.length} ${list.length === 1 ? 'Messung' : 'Messungen'} aus dem gewählten Zeitraum, mit Durchschnitt, Verlauf und Tabelle.`), name, birth, Switch('Notizen mit aufnehmen', notes, v => { notes = v; }), P('Das PDF entsteht in deinem Browser. Du entscheidest, an wen du es schickst.'), Btns(Btn('Abbrechen', close), Btn('Erstellen', () => { const o = { name: name.value.trim(), birth: birth.value.trim(), notes }; BpPdfInfo(o); shareFile('Blutdruck-Tagebuch.pdf', new Blob([BpReport.make(list, o)], { type: 'application/pdf' }), 'application/pdf'); close(); }, { filled: true }))]; });
}
function BpRemindPanel() {
  return Panel(() => { const r = BpReminder.s(), tm = x => `${p2(x / 60)}:${p2(x % 60)}`; return [Switch('Ans Messen erinnern', r.on, v => { BpReminder.set(v, r.minutes); }), !r.on ? P('Jeden Tag zu deinen Uhrzeiten, zum Beispiel morgens und abends, solange DigiFit offen ist.') : [r.minutes.map(t => Row(h('b.t17.grow', tm(t) + ' Uhr'), r.minutes.length > 1 ? Btn('Entfernen', () => BpReminder.set(true, r.minutes.filter(x => x !== t)), { cls: 'slim', aria: tm(t) + ' Uhr entfernen' }) : null)), r.minutes.length < BpReminder.MAX ? h('div.inrow', (() => { const i = h('input.field', { type: 'time', value: '12:00', 'aria-label': 'Neue Uhrzeit' }); BpRemindPanel.t = i; return i; })(), Btn('Uhrzeit', () => { const [a, b] = BpRemindPanel.t.value.split(':').map(Number), v = a * 60 + b; if (!isNaN(v)) BpReminder.set(true, [...r.minutes, v]); }, { icon: 'add' })) : null, P('Die Erinnerung kommt nur, solange DigiFit offen ist.')]]; });
}
