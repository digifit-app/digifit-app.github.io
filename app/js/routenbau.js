/* Eigene Routen zeichnen: Punkte tippen oder mit dem Finger malen. Reine Regeln ohne Karte, Speicher und Netz.
   Vorlage für fitness/RouteDraw.kt und Fitness/RouteDraw.swift, gemeinsame Testfälle in routen-zeichnen/testfaelle.json.
   Punkte sind { lat, lon }. Gezeichnet wird in Schritten, damit „Rückgängig“ immer das Letzte zurücknimmt. */
'use strict';
const RouteDraw = (() => {
  const MAX = 3000, r6 = v => Math.floor(v * 1e6 + .5) / 1e6, pt = p => ({ lat: r6(p.lat), lon: r6(p.lon) });
  const dist = (a, b) => { const r = Math.PI / 180, x = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lon - a.lon) * r / 2) ** 2; return 2 * 6371008.8 * Math.asin(Math.min(1, Math.sqrt(x))); };
  const length = l => { let m = 0; for (let i = 1; i < l.length; i++) m += dist(l[i - 1], l[i]); return m; };
  const line = steps => steps.flat();
  /** Neuer Schritt, solange die Route nicht zu viele Punkte hat */
  const add = (steps, pts) => !pts.length || line(steps).length + pts.length > MAX ? steps : [...steps, pts];
  /** Ein Tipp auf die Karte. Zweimal fast dieselbe Stelle zählt einmal. */
  function tap(steps, p) { const last = line(steps).at(-1); return last && dist(last, p) < 2 ? steps : add(steps, [pt(p)]); }
  /** Abstand von p zur Strecke a-b in Metern, auf kurzen Wegen genau genug */
  function off(p, a, b) {
    const k = Math.PI / 180 * 6371008.8, c = Math.cos(a.lat * Math.PI / 180), bx = (b.lon - a.lon) * k * c, by = (b.lat - a.lat) * k, px = (p.lon - a.lon) * k * c, py = (p.lat - a.lat) * k, q = bx * bx + by * by;
    const t = q ? Math.min(1, Math.max(0, (px * bx + py * by) / q)) : 0; return Math.hypot(px - t * bx, py - t * by);
  }
  /** Gemalte Linie ausdünnen: Punkte weglassen, die weniger als tol Meter neben der Linie liegen (Douglas-Peucker) */
  function thin(l, tol) {
    if (l.length < 3) return l; const keep = new Set([0, l.length - 1]), todo = [[0, l.length - 1]];
    while (todo.length) { const [a, b] = todo.pop(); let at = -1, far = tol; for (let i = a + 1; i < b; i++) { const d = off(l[i], l[a], l[b]); if (d > far) { far = d; at = i; } } if (at > 0) { keep.add(at); todo.push([a, at], [at, b]); } }
    return l.filter((_, i) => keep.has(i));
  }
  /** Mit dem Finger gemalt. tol: wie viele Meter ein Finger ungenau ist, je nach Kartenausschnitt */
  function stroke(steps, pts, tol) { if (pts.length < 2 || length(pts) < 10) return steps; return add(steps, thin(pts, Math.min(25, Math.max(3, tol))).map(pt)); }
  const undo = steps => steps.slice(0, -1);
  /** Geht es noch „Zurück zum Start“ oder „Gleicher Weg zurück“? */
  const open = steps => { const l = line(steps); return l.length > 1 && dist(l[0], l.at(-1)) >= 20; };
  const close = steps => open(steps) ? add(steps, [line(steps)[0]]) : steps;
  const back = steps => open(steps) ? add(steps, line(steps).slice(0, -1).reverse()) : steps;
  /** Gespeicherte Route weiter bearbeiten: „Rückgängig“ nimmt Punkt für Punkt weg */
  const split = l => l.map(p => [p]);
  /** Zwischenpunkte einfügen, höchstens 25 m auseinander. Ohne sie ließe sich eine getippte Route weder werten noch am Anfang und Ende kürzen. */
  function dense(l) {
    const step = Math.max(25, length(l) / 900), o = [];
    l.forEach((p, i) => { if (i) { const a = l[i - 1], n = Math.ceil(dist(a, p) / step); for (let k = 1; k < n; k++) o.push({ lat: a.lat + (p.lat - a.lat) * k / n, lon: a.lon + (p.lon - a.lon) * k / n }); } o.push(p); });
    return o;
  }
  /** Zeit auf einer Route: vom Start bis zum Ziel, wenn mindestens 80 % abgedeckt sind. path mit t in ms, Ergebnis [Start, Sekunden] oder null.
      Bei Rundwegen liegt das Ziel am Start, deshalb zählt das Ziel erst, wenn genug abgelaufen ist. */
  function attempt(route, path) {
    if (!route.length || path.length <= 5) return null; const end = route.at(-1), si = path.findIndex(p => dist(p, route[0]) < 40); if (si < 0) return null;
    const st = Math.max(1, Math.trunc(route.length / 40)), checks = route.filter((_, i) => i % st === 0), half = length(route) / 2; let left = checks, way = 0;
    for (let i = si; i < path.length; i++) {
      const p = path[i]; if (i > si) way += dist(path[i - 1], p); left = left.filter(c => dist(c, p) >= 60);
      if (i >= si + 6 && way >= half && left.length <= checks.length * .2 + 1e-9 && dist(p, end) < 40) { const s = Math.trunc((p.t - path[si].t) / 1000); return s > 0 ? [path[si].t, s] : null; }
    }
    return null;
  }
  return { MAX, dist, length, line, tap, thin, stroke, undo, open, close, back, split, dense, attempt };
})();
