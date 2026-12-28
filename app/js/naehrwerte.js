/* Ballaststoffe, Zucker und Salz beim Lebensmittel und in der Tagessumme. Fehlt eine Angabe, ist sie null und das steht auch so da, nie als 0.
   Die Regeln müssen auf Android (fitness/Nutrients.kt), iPhone (Fitness/Nutrients.swift) und hier gleich bleiben, Testfälle: naehrwerte-rezeptlinks/testfaelle.json */
'use strict';
const Nutri = {
  /** Schlüssel, Name, Wort in der Mitte eines Satzes */
  KEYS: [['fiber', 'Ballaststoffe'], ['sugar', 'Zucker'], ['salt', 'Salz']],
  /** Richtwerte am Tag für Erwachsene: mindestens 30 g Ballaststoffe (DGE), höchstens 6 g Salz (gesund.bund.de). Für Zucker gibt es keinen, weil auf der Packung auch der aus Obst und Milch mitzählt. */
  FIBER: 30, SALT: 6,
  /** Gramm je 100 g; Unsinn zählt als unbekannt */
  value(v) { const n = num(v); return n != null && n >= 0 && n <= 100 ? n : null; },
  /** Aus Open Food Facts. Steht dort nur Natrium, wird es in Salz umgerechnet. */
  product(n) { const na = this.value(n.sodium_100g); return { fiber: this.value(n.fiber_100g), sugar: this.value(n.sugars_100g), salt: this.value(n.salt_100g) ?? (na == null ? null : this.value(na * 2.5)) }; },
  /** Nur die drei Werte, mal einem Faktor */
  part(x, f = 1) { return Object.fromEntries(this.KEYS.map(([k]) => [k, x[k] == null ? null : x[k] * f])); },
  /** Fürs Tagebuch: nur was bekannt ist */
  entry(x) { return Object.fromEntries(this.KEYS.filter(([k]) => x[k] != null).map(([k]) => [k + '100', x[k]])); },
  /** Aus dem Tagebuch */
  of(f) { return Object.fromEntries(this.KEYS.map(([k]) => [k, f[k + '100'] ?? null])); },
  none(x) { return this.KEYS.every(([k]) => x[k] == null); }, all(x) { return this.KEYS.every(([k]) => x[k] != null); },
  /** Gramm zum Lesen: „0,4“, „3,2“, „18“ */
  shown(v) { const r = v < 9.95 ? Math.round(v * 10) / 10 : Math.round(v); return String(r).replace('.', ','); },
  /** „Ballaststoffe 3,2 g · Zucker 4 g · Salz fehlt“ */
  text(x, f = 1) { return this.none(x) ? 'Ballaststoffe, Zucker, Salz: keine Angabe' : this.KEYS.map(([k, l]) => x[k] == null ? l + (k === 'fiber' ? ' fehlen' : ' fehlt') : `${l} ${this.shown(x[k] * f)} g`).join(' · '); },
  /** Summe eines Tages. items: [{ name, grams, fiber, sugar, salt }], Werte je 100 g. missing: bei so vielen Einträgen fehlt der Wert, names: was unvollständig ist, jedes nur einmal */
  total(items) {
    const t = { n: items.length, names: [...new Set(items.filter(x => !this.all(x)).map(x => x.name.split(' · ')[0]))] };
    for (const [k] of this.KEYS) t[k] = { sum: sum(items.filter(x => x[k] != null), x => x[k] * x.grams / 100), missing: items.filter(x => x[k] == null).length }; return t;
  },
  /** Kachel: { value, note, level }, level: good, warn, over oder leer. „2 ohne Angabe“ heißt, die Summe ist zu niedrig. */
  tile(k, t) {
    const x = t[k], value = t.n > 0 && x.missing === t.n ? '–' : this.shown(x.sum) + ' g';
    if (k === 'fiber' && x.sum >= this.FIBER) return { value, note: 'Ziel erreicht', level: 'good' };
    if (k === 'salt' && x.sum > this.SALT) return { value, note: `über ${this.SALT} g`, level: 'over' };
    if (x.missing) return { value, note: x.missing === t.n ? 'keine Angabe' : x.missing + ' ohne Angabe', level: 'warn' };
    return { value, note: k === 'fiber' ? `Ziel: ab ${this.FIBER} g` : k === 'salt' ? `höchstens ${this.SALT} g` : 'auch aus Obst', level: '' };
  },
  /** Satz unter den Kacheln, '' wenn alles bekannt ist */
  gap(t) { const l = t.names; return l.length ? `Unvollständig: ${l.slice(0, 3).join(', ')}${l.length > 3 ? ` und ${l.length - 3} mehr` : ''}. Die Summen sind deshalb zu niedrig.` : ''; },
};
