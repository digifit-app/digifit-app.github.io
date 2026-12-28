/* Körpermaße: Umfang von Bauch, Hüfte, Brust, Oberarm und Oberschenkel in cm, höchstens ein Wert je Stelle und Tag.
   Reine Regeln ohne Speicher und ohne Netz. Vorlage für fitness/Measures.kt und Fitness/Measures.swift, gemeinsame Testfälle in koerper/testfaelle.json.
   Bleibt nur auf dem Gerät (measures.json, wie die Stimmung). */
'use strict';
const Measures = (() => {
  /** Schlüssel, Name, so misst man richtig */
  const PARTS = [
    ['waist', 'Bauch', 'auf Höhe des Bauchnabels, locker ausgeatmet'], ['hip', 'Hüfte', 'an der breitesten Stelle'], ['chest', 'Brust', 'an der breitesten Stelle, Arme hängen lassen'],
    ['arm', 'Oberarm', 'an der dicksten Stelle, Arm locker'], ['thigh', 'Oberschenkel', 'an der dicksten Stelle, im Stehen'],
  ];
  const MIN = 10, MAX = 250, MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  const round = x => Math.floor(x * 10 + .5) / 10, one = x => (Math.floor(x * 10 + .5) / 10).toFixed(1).replace('.', ',').replace(',0', '');
  /** Eingabe in cm mit einer Nachkommastelle, null wenn das kein glaubhafter Umfang ist */
  function parse(text) { const s = String(text).trim().replace(',', '.'); if (!/^\d{1,3}(\.\d*)?$/.test(s)) return null; const v = round(+s); return v >= MIN && v <= MAX ? v : null; }
  /** log: [{ d, v: { waist: 84.5 } }] nach Tagen. Neue Werte ersetzen die vom selben Tag, die übrigen Stellen bleiben. */
  function put(log, d, values) { const old = log.find(e => e.d === d)?.v; return [...log.filter(e => e.d !== d), { d, v: { ...old, ...values } }].sort((a, b) => a.d - b.d); }
  /** Einen Wert löschen, leere Tage verschwinden */
  function remove(log, d, part) { return log.map(e => { if (e.d !== d) return e; const v = { ...e.v }; delete v[part]; return { d, v }; }).filter(e => Object.keys(e.v).length); }
  const series = (log, part) => log.filter(e => e.v[part] != null).map(e => ({ d: e.d, v: e.v[part] }));
  const last = (log, part) => series(log, part).at(-1) || null;
  /** Fortlaufende Tagesnummer als „1. November 2026“ */
  const date = d => { const x = new Date(d * 864e5); return `${x.getUTCDate()}. ${MONTHS[x.getUTCMonth()]} ${x.getUTCFullYear()}`; };
  /** „3,5 cm weniger seit dem 1. November 2026“, null solange es nur einen Wert gibt */
  function change(log, part) {
    const s = series(log, part); if (s.length < 2) return null; const x = round(Math.abs(s.at(-1).v - s[0].v));
    return x < .1 ? `Unverändert seit dem ${date(s[0].d)}` : `${one(x)} cm ${s.at(-1).v < s[0].v ? 'weniger' : 'mehr'} seit dem ${date(s[0].d)}`;
  }
  /** Zeile unter dem Gewicht: der Bauch zuerst, sonst die erste gemessene Stelle. null ohne Werte */
  function summary(log) { const p = PARTS.find(([k]) => last(log, k)); return p ? `${p[1]} ${one(last(log, p[0]).v)} cm` + (change(log, p[0]) ? `, ${change(log, p[0]).replace('Unverändert', 'unverändert')}` : '') : null; }
  return { PARTS, parse, put, remove, series, last, date, change, summary, one };
})();
