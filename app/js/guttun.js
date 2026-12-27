/* „Was tut mir gut?“: Abends antippen, was am Tag war. Nach ein paar Wochen zeigt DigiFit, was Schlaf, Ruhepuls, Stimmung und Energie verändert.
   Reine Regeln ohne Speicher und ohne Netz. Vorlage für fitness/Good.kt und Fitness/Good.swift, gemeinsame Testfälle in testfaelle.json.
   Bleibt nur auf dem Gerät (habits.json, wie die Stimmung). */
'use strict';
const Good = (() => {
  const round = x => Math.floor(x + .5);
  /** Schlüssel, Name zum Antippen, Name nach „Nach …“ */
  const TAGS = [
    ['alcohol', 'Alkohol', 'Alkohol'], ['coffee', 'Kaffee nach 15 Uhr', 'Kaffee am Nachmittag'], ['late', 'Spät gegessen', 'spätem Essen'], ['stress', 'Stress', 'einem stressigen Tag'],
    ['screen', 'Handy im Bett', 'Handy im Bett'], ['sport', 'Abends Sport', 'Sport am Abend'], ['out', 'Viel draußen', 'viel Zeit draußen'], ['people', 'Zeit mit anderen', 'Zeit mit anderen'],
  ];
  /** Werte vom Tag danach: kleinster Unterschied, der zählt, und ob mehr besser ist */
  const VALUES = [['sleep', 20, true], ['pulse', 2, false], ['mood', .4, true], ['energy', .4, true]];
  const MIN = 5, SURE = 3.5;

  /** Bis 4 Uhr früh gehört ein Eintrag noch zum Vortag. */
  const day = (number, hour) => hour < 4 ? number - 1 : number;

  /** Mittelwerte zweier Gruppen, null wenn zu wenige Tage oder zu viel Streuung */
  function compare(a, b, least) {
    if (a.length < MIN || b.length < MIN) return null;
    const avg = l => l.reduce((x, y) => x + y, 0) / l.length, ma = avg(a), mb = avg(b), v = (l, m) => l.reduce((x, y) => x + (y - m) ** 2, 0) / (l.length - 1);
    // Bei wenigen Tagen sieht die Streuung oft zu klein aus, darum mindestens der kleinste Unterschied, der zählt
    const err = Math.sqrt(Math.max(v(a, ma), least ** 2) / a.length + Math.max(v(b, mb), least ** 2) / b.length), diff = ma - mb;
    return Math.abs(diff) >= least && Math.abs(diff) / err >= SURE ? { diff, sure: Math.abs(diff) / err } : null;
  }
  const one = x => (round(x * 10) / 10).toFixed(1).replace('.', ',');
  const length = m => m < 60 ? `${m} Min.` : m % 60 ? `${Math.floor(m / 60)} Std. ${m % 60} Min.` : `${m / 60} Std.`;
  function sentence(after, key, diff) {
    const x = Math.abs(diff), up = diff > 0;
    if (key === 'sleep') return `Nach ${after} schläfst du im Schnitt ${length(round(x / 5) * 5)} ${up ? 'länger' : 'kürzer'}.`;
    if (key === 'pulse') return `Nach ${after} ist dein Ruhepuls im Schnitt ${round(x)} Schläge ${up ? 'höher' : 'niedriger'}.`;
    return `Nach ${after} ist deine ${key === 'mood' ? 'Stimmung' : 'Energie'} am nächsten Tag im Schnitt ${one(x)} Punkte ${up ? 'besser' : 'schlechter'}.`.replace(/(Energie.*) besser/, '$1 höher').replace(/(Energie.*) schlechter/, '$1 niedriger');
  }

  /** log: [{ d, tags }] je Abend, auch leer bei „Nichts davon“. next: Tagesnummer → { sleep in Minuten, pulse, mood, energy } vom Tag danach. */
  function findings(log, next) {
    const out = [];
    for (const [tag, , after] of TAGS) for (const [key, least, more] of VALUES) {
      const val = l => l.map(e => next[e.d + 1]?.[key]).filter(v => v != null);
      const a = val(log.filter(e => e.tags.includes(tag))), b = val(log.filter(e => !e.tags.includes(tag))), c = compare(a, b, least);
      // Für Alkohol wirbt DigiFit nicht
      if (c && !(tag === 'alcohol' && c.diff > 0 === more)) out.push({ tag, key, good: c.diff > 0 === more, sure: c.sure, text: sentence(after, key, c.diff), days: `${a.length} Tage mit, ${b.length} Tage ohne` });
    }
    return out.sort((a, b) => b.sure - a.sure).map(({ sure, ...x }) => x);
  }
  /** Satz, solange es noch keine Ergebnisse gibt */
  function status(log) {
    if (!log.length) return 'Tipp abends an, was heute war. Nach ein paar Wochen siehst du hier, was deinen Schlaf, deinen Ruhepuls und deine Stimmung verändert.';
    const left = Math.min(...TAGS.map(([t]) => { const a = log.filter(e => e.tags.includes(t)).length; return Math.max(0, MIN - a) + Math.max(0, MIN - (log.length - a)); }));
    if (left) return left === 1 ? 'Noch mindestens ein Abend, dann kann DigiFit vergleichen.' : `Noch mindestens ${left} Abende, dann kann DigiFit vergleichen.`;
    return 'Bisher gibt es keinen deutlichen Unterschied. Trag weiter ein, dann wird der Vergleich genauer.';
  }
  return { TAGS, day, compare, findings, status };
})();
