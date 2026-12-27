/* Kalorienziel, das mitdenkt: rechnet einmal in der Woche aus Gewicht und Essen nach, ob das Tagesziel noch passt. Geändert wird nur, was man annimmt.
   Reine Regeln ohne Speicher und ohne Netz. Vorlage für fitness/KcalCheck.kt und Fitness/KcalCheck.swift, gemeinsame Testfälle in testfaelle.json. */
'use strict';
const KcalCheck = (() => {
  const round = x => Math.floor(x + .5), step = (x, n) => round(x / n) * n;
  const DAYS = 28, MEALS = 10, WEIGHTS = 6, SPAN = 13;
  const num = n => String(n).replace(/\B(?=(\d{3})+$)/g, '.');
  const times = (n, one, many) => n === 1 ? one : many.replace('#', n);

  /** Nächste Prüfung frühestens 7 Tage nach der letzten Antwort. Tage sind fortlaufende Tagesnummern. */
  const due = (last, today) => last == null || today - last >= 7 || today < last;

  /** Satz für die Tage, an denen noch keine neue Prüfung fällig ist */
  const pause = (last, today) => due(last, today) ? null : times(7 - (today - last), 'Morgen rechnet DigiFit wieder nach.', 'In # Tagen rechnet DigiFit wieder nach.');

  /** days: [{ d, kcal, extra }] gegessen und Zuschlag nach hartem Training, weights: [{ d, kg }], today: heutige Tagesnummer.
      aim -1 abnehmen, 0 halten, 1 zunehmen. Ergebnis kind: young, body (Angaben fehlen), wait (zu wenig Einträge), ok oder new. */
  function check({ days, weights, today, goal, age, cm, male, activity, aim, target }) {
    if (age < 18) return { kind: 'young', text: 'Unter 18 rechnet DigiFit kein Kalorienziel aus, weil dein Körper noch wächst.' };
    if (cm == null || aim == null || activity == null) return { kind: 'body', text: 'Trag Größe, Bewegung und Ziel ein, dann rechnet DigiFit dein Kalorienziel jede Woche nach.' };
    // Mehrere Wiegungen am Tag zählen als eine
    const byDay = new Map(); for (const w of weights) if (w.d > today - DAYS && w.d <= today) byDay.set(w.d, [...(byDay.get(w.d) || []), w.kg]);
    const ws = [...byDay].map(([d, l]) => ({ d, kg: l.reduce((a, b) => a + b, 0) / l.length })).sort((a, b) => a.d - b.d);
    const from = ws.length ? ws[0].d : today, span = ws.length ? ws[ws.length - 1].d - from : 0;
    // Halb eingetragene Tage würden den Schnitt drücken
    const eaten = days.filter(x => x.d > today - DAYS && x.d < today && x.kcal >= Math.max(800, goal / 2));
    const inside = eaten.filter(x => x.d >= from);
    const food = Math.max(MEALS - inside.length, Math.ceil((today - from) * .6) - inside.length, 0), scale = Math.max(0, WEIGHTS - ws.length), wait = Math.max(0, SPAN - span);
    if (food || scale || wait) {
      const l = [food ? times(food, 'an einem weiteren Tag dein Essen eintragen', 'an # weiteren Tagen dein Essen eintragen') : '', scale ? times(scale, 'dich noch an einem Tag wiegen', 'dich noch an # Tagen wiegen') : ''].filter(Boolean);
      return { kind: 'wait', text: l.length ? `Dafür musst du ${l.join(' und ')}.` : times(wait, 'Noch ein Tag, dann rechnet DigiFit nach.', 'Noch etwa # Tage, dann rechnet DigiFit nach.') };
    }
    // Gewichtsverlauf als Gerade, damit einzelne Tage nicht zählen
    const n = ws.length, md = ws.reduce((a, w) => a + w.d, 0) / n, mk = ws.reduce((a, w) => a + w.kg, 0) / n;
    const sxx = ws.reduce((a, w) => a + (w.d - md) ** 2, 0), slope = ws.reduce((a, w) => a + (w.d - md) * (w.kg - mk), 0) / sxx;
    const noise = Math.max(.4, Math.sqrt(ws.reduce((a, w) => a + (w.kg - mk - slope * (w.d - md)) ** 2, 0) / (n - 2)));
    const kg = mk + slope * (today - md), avg = l => l.reduce((a, b) => a + b, 0) / l.length;
    const kcal = avg(inside.map(x => x.kcal)), extra = avg(inside.map(x => x.extra || 0));
    // 1 kg Körpergewicht entspricht etwa 7.700 kcal. Je unruhiger das Gewicht, desto mehr zählt die Formel aus den Körperdaten.
    const rest = 10 * kg + 6.25 * cm - 5 * age + (male == null ? -78 : male ? 5 : -161), formula = rest * [1.4, 1.6, 1.8][Math.min(2, Math.max(0, activity))];
    const measured = kcal - slope * 7700, unsure = (7700 * noise / Math.sqrt(sxx)) ** 2 + 100 ** 2, need = formula + (measured - formula) * 300 ** 2 / (300 ** 2 + unsure);
    // Ziel erreicht, Untergewicht oder schon sehr schnelles Abnehmen: nicht weiter kürzen
    const light = kg / (cm / 100) ** 2 < 18.5, reached = target != null && (aim < 0 ? kg <= target : kg >= target);
    const way = aim < 0 ? (light || reached ? 0 : -400) : aim > 0 ? (reached ? 0 : 300) : 0;
    let to = Math.min(4500, Math.max(need + way - extra, rest, 1200)); const week = slope * 7;
    if (to < goal && (light || week < -kg * .01)) to = goal;
    const wish = step(to, 50), next = Math.min(goal + 200, Math.max(goal - 200, wish)), use = step(need, 50);
    const trend = Math.abs(week) < .1 ? 'dein Gewicht ist gleich geblieben' : `du hast pro Woche etwa ${(round(Math.abs(week) * 10) / 10).toFixed(1).replace('.', ',')} kg ${week < 0 ? 'abgenommen' : 'zugenommen'}`;
    const why = `Du hast im Schnitt ${num(step(kcal, 10))} kcal am Tag eingetragen, und ${trend}. Zusammen mit deinen Körperdaten ergibt das einen Verbrauch von etwa ${num(use)} kcal am Tag.`;
    if (Math.abs(wish - goal) < 100) return { kind: 'ok', need: use, text: `Dein Kalorienziel passt. ${why}` };
    return { kind: 'new', need: use, kcal: step(next, 10), title: `Neues Kalorienziel: ${num(step(next, 10))} kcal`, text: why + (next !== wish ? ' Geändert wird in kleinen Schritten, nächste Woche geht es weiter.' : '') };
  }
  return { due, pause, check };
})();
