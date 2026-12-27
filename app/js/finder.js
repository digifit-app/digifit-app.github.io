/* Suche über Funktionen und Einstellungen (Android: ui/Finder.kt, iPhone: App/Finder.swift). Alle drei bestehen dieselben Fälle, siehe tests/suche/faelle.json. */
'use strict';
const Finder = {
  /** Füllwörter zählen nur, wenn sonst nichts dasteht */
  FILL: new Set('in im der die das den dem des und oder fur bei mir mich mein meine meinen meinem meiner ein eine einen einem einer zu zum zur von vom mit auf an am wie wo was ich kann man du ist sind geht es'.split(' ')),
  /** Kleinbuchstaben ohne Umlaute und Satzzeichen, damit „Blut-Druck“ und „ärzte“ auch als „blut druck“ und „arzte“ gefunden werden */
  fold: s => s.normalize('NFC').toLowerCase().replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 'ss').replace(/[éè]/g, 'e').replace(/[^a-z0-9]+/g, ' ').trim(),
  words(q) { const l = this.fold(q).split(' ').filter(Boolean), k = l.filter(w => !this.FILL.has(w)); return k.length ? k : l; },
  /** „messen“ findet „Messgerät“: Endung weg, mindestens vier Buchstaben bleiben */
  stem(w) { for (const e of ['en', 'er', 'em', 'es', 'n', 'e', 's']) if (w.length - e.length >= 4 && w.endsWith(e)) return w.slice(0, -e.length); return w; },
  /** Tippfehler: fehlende, doppelte, falsche oder vertauschte Buchstaben */
  typos(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 9;
    let p2 = [], p = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) { c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], p2[j - 2] + 1); } p2 = p; p = c; }
    return p[b.length];
  },
  /** Wie gut ein Wort passt: 0 = genau der Titel, größer = schlechter, 99 = gar nicht */
  exact(w, title, more) {
    const s = this.stem(w), n = w.length;
    if (title.includes(w)) return 0;
    if (title.some(t => t.startsWith(w))) return 1;
    if (title.some(t => t.startsWith(s) || n > 2 && t.indexOf(w) > 2)) return 2;
    if (more.includes(w)) return 3;
    if (more.some(t => t.startsWith(w))) return 4;
    if (more.some(t => t.startsWith(s) || n > 2 && t.indexOf(w) > 2)) return 5;
    return 99;
  },
  loose(w, title, more) {
    const e = this.exact(w, title, more); if (e < 99) return e;
    const n = w.length, max = n >= 8 ? 2 : n >= 4 ? 1 : 0, near = t => max > 0 && t.length >= 4 && (this.typos(w, t) <= max || n >= 5 && t.length > n && this.typos(w, t.slice(0, n)) <= max), part = t => t.length >= 4 && n > t.length && (w.startsWith(t) || w.endsWith(t));
    return title.some(near) ? 8 : more.some(near) ? 9 : title.some(part) ? 10 : more.some(part) ? 11 : 99;
  },
  /** list: [Titel, Suchwörter]. Liefert die Stellen der Treffer, die besten zuerst.
      Erst müssen alle Wörter passen. Sonst dürfen sie Tippfehler haben, und zuletzt zählt, wo die meisten Wörter passen. */
  find(q, list) {
    const w = this.words(q); if (!w.length) return [];
    const L = list.map(([t, k]) => [this.fold(t).split(' '), this.fold(k).split(' ')]), whole = this.fold(q).replace(/ /g, '');
    const rank = f => L.map(([t, k], i) => { const s = w.map(x => f.call(this, x, t, k)), hit = s.filter(x => x < 99); return { i, hits: hit.length, sum: hit.reduce((a, b) => a + b, 0) }; }), sort = l => l.sort((a, b) => a.sum - b.sum || a.i - b.i).map(x => x.i);
    const joined = w.length > 1 ? L.flatMap(([t, k], i) => t.some(x => x.startsWith(whole)) ? [{ i, sum: 1 }] : k.some(x => x.startsWith(whole)) ? [{ i, sum: 4 }] : []) : [];
    /* „Training“ steht vor „GPS-Training“ */
    const all = rank(this.exact).filter(x => x.hits === w.length && !joined.some(j => j.i === x.i)).map(x => { const t = L[x.i][0].join(' '); return t === this.fold(q) ? { ...x, sum: -2 } : t === w.join(' ') ? { ...x, sum: -1 } : x; }); if (all.length + joined.length) return sort([...joined, ...all]);
    const l = rank(this.loose), best = Math.max(...l.map(x => x.hits), 0); return best ? sort(l.filter(x => x.hits === best)) : [];
  },
};
if (typeof module !== 'undefined') module.exports = Finder;
