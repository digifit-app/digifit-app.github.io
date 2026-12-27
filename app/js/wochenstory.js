/* Wochen-Story: Sonntags kommen die besten Momente der Woche als bunte Bilder zum Durchtippen und Teilen.
   Alles wird in diesem Browser aus vorhandenen Werten berechnet, verschickt wird nichts, außer man teilt ein Bild selbst.
   Regeln, Texte und Bildaufbau müssen auf Android (fitness/WeekStory.kt), iPhone (Fitness/WeekStory.swift) und Web gleich bleiben,
   gemeinsame Testfälle: wochenstory/testfaelle.json.
   Die Story lobt nur: Was schlechter lief als letzte Woche, kommt nicht vor. Gewicht, Kalorien, Blutdruck, Zyklus, Medikamente und Laborwerte nie. */
'use strict';
const WeekStory = (() => {
  const W = 1080, H = 1920, DAYS = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'], SHORT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
  const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  const round = v => Math.floor(v + .5), r1 = v => Math.floor(v * 10 + .5) / 10, total = l => l.reduce((a, b) => a + b, 0), mean = l => l.length ? total(l) / l.length : 0;
  /** 12345.6 → „12.345,6“ */
  const num = (v, d = 0) => { const p = 10 ** d, n = round(v * p), g = String(Math.floor(n / p)).replace(/\B(?=(\d{3})+$)/g, '.'); return d ? g + ',' + String(n % p).padStart(d, '0') : g; };
  const clock = hours => { const m = round(hours * 60); return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'); };
  /** Zahl und Wort mit festem Leerzeichen, damit „7 Sätze“ nie getrennt wird */
  const many = (n, one, more) => `${num(n)}\u00a0${n === 1 ? one : more}`;
  const dateOf = k => { const [y, m, d] = k.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
  const plus = (d, n) => new Date(d.getTime() + n * 864e5);
  /** „21. bis 27. Dezember“ */
  const range = monday => {
    const a = dateOf(monday), b = plus(a, 6), m = d => MONTHS[d.getUTCMonth()];
    return `${a.getUTCDate()}.${a.getUTCMonth() === b.getUTCMonth() ? '' : ' ' + m(a)} bis ${b.getUTCDate()}. ${m(b)}`;
  };
  /** Kalenderwoche nach ISO: Der Donnerstag entscheidet, zu welchem Jahr sie zählt */
  const weekNo = monday => { const t = plus(dateOf(monday), 3), j = Date.UTC(t.getUTCFullYear(), 0, 1); return Math.floor((t.getTime() - j) / 864e5 / 7) + 1; };

  // ------------------------------------------------------------ Auswertung
  const TRAIN = 30, STEP_M = .7, GLASS = 250;
  /** Alles, was mehrere Karten brauchen */
  function facts(w) {
    const f = {};
    f.steps = total(w.steps); f.stepDays = w.steps.filter(s => s > 0).length; f.goalDays = w.steps.filter(s => s >= w.stepGoal).length;
    f.trainMin = total(w.trainings.map(t => t.min)); f.trainDays = new Set(w.trainings.map(t => t.day)).size;
    f.meters = total(w.trainings.map(t => t.meters)); f.nights = w.sleep.filter(s => s > 0); f.sleep = mean(f.nights);
    f.water = total(w.water); f.drinkDays = w.water.filter(v => v > 0).length; f.waterDays = w.water.filter(v => v >= w.waterGoal).length;
    f.lifted = total(w.lifts.map(l => l.kg * l.reps)); f.liftDays = new Set(w.lifts.map(l => l.day)).size;
    const sports = new Map(); for (const t of w.trainings) sports.set(t.sport, (sports.get(t.sport) || 0) + t.min);
    f.sports = [...sports].map(([name, min]) => ({ name, min })).sort((a, b) => b.min - a.min);
    // Bester Tag: Schritte und Training zählen beide, je Tagesziel ein Punkt
    const day = w.steps.map((s, i) => s / Math.max(1, w.stepGoal) + total(w.trainings.filter(t => t.day === i).map(t => t.min)) / TRAIN);
    f.best = day.indexOf(Math.max(...day)); f.activeDays = day.filter(v => v > 0).length;
    return f;
  }
  const HEAVY = [[150000, 'ein Blauwal', 'Blauwale'], [40000, 'ein voller Lkw', 'volle Lkw'], [12000, 'ein Linienbus', 'Linienbusse'], [5000, 'ein Elefant', 'Elefanten'], [1500, 'ein Auto', 'Autos'], [500, 'ein Pferd', 'Pferde'], [200, 'ein Motorrad', 'Motorräder']];
  const heavy = kg => { const h = HEAVY.find(x => kg >= x[0]); if (!h) return ''; const n = Math.floor(kg / h[0]); return n === 1 ? `Das ist so schwer wie ${h[1]}.` : `Das ist so schwer wie ${num(n)} ${h[2]}.`; };
  function walked(steps) {
    const km = steps * STEP_M / 1000, m = Math.floor(km / 42.195), t = `Das sind ungefähr ${num(km)} km`;
    return m >= 2 ? `${t}, also ${num(m)} Marathons.` : m === 1 ? `${t}, mehr als ein Marathon.` : km >= 21.0975 ? `${t}, mehr als ein Halbmarathon.` : `${t}.`;
  }
  /** Was sich gegenüber der Vorwoche verbessert hat. Tage ohne Uhr verfälschen nichts: verglichen werden nur Tage mit Werten. */
  function better(w) {
    const out = [], on = l => l.filter(s => s >= 500), a = on(w.steps), b = on(w.stepsBefore);
    if (a.length >= 4 && b.length >= 4) { const p = round((mean(a) / mean(b) - 1) * 100); if (p >= 3) out.push(['Schritte am Tag', `+${num(p)} %`]); }
    const m = total(w.trainings.map(t => t.min)) - w.trainMinBefore; if (w.trainMinBefore > 0 && m >= 10) out.push(['Training', `+${num(m)} Min.`]);
    const s = w.sleep.filter(x => x > 0), t = w.sleepBefore.filter(x => x > 0);
    if (s.length >= 3 && t.length >= 3) { const d = round((mean(s) - mean(t)) * 60); if (d >= 10) out.push(['Schlaf pro Nacht', `+${num(d)} Min.`]); }
    if (w.resting > 0 && w.restingBefore > 0) { const d = round(w.restingBefore) - round(w.resting); if (d >= 1) out.push(['Ruhepuls', `${num(d)} tiefer`]); }
    const x = w.water.filter(v => v > 0), y = w.waterBefore.filter(v => v > 0);
    if (x.length >= 3 && y.length >= 3) { const p = round((mean(x) / mean(y) - 1) * 100); if (p >= 5) out.push(['Trinken am Tag', `+${num(p)} %`]); }
    return out.slice(0, 4);
  }
  function records(w) {
    const out = [], top = Math.max(...w.steps), far = Math.max(0, ...w.trainings.map(t => t.meters));
    if (w.stepsBest > 0 && top > w.stepsBest) out.push(['Schritte an einem Tag', num(top)]);
    if (w.farBefore > 0 && far > w.farBefore) out.push(['Längste Strecke', `${num(far / 1000, 2)} km`]);
    const seen = new Set();
    for (const l of w.lifts.filter(x => x.record).sort((a, b) => b.kg - a.kg)) { if (seen.has(l.name) || out.length >= 4) continue; seen.add(l.name); out.push([l.name, `${num(l.kg, l.kg % 1 ? 1 : 0)} kg × ${l.reps}`]); }
    return out;
  }
  /** Wochentyp: der erste, der passt */
  function kind(w, f) {
    const n = w.trainings.length;
    if (f.liftDays >= 3) return ['Kraftpaket', `An ${f.liftDays} Tagen hast du Gewichte bewegt.`];
    if (f.meters >= 25000) return ['Dauerbrenner', `${num(f.meters / 1000)} km hast du beim Training zurückgelegt.`];
    if (f.trainDays >= 5) return ['Dauerbrenner', `An ${f.trainDays} Tagen hast du trainiert.`];
    if (f.goalDays >= 5) return ['Energiebündel', `An ${f.goalDays} Tagen hast du dein Schrittziel geschafft.`];
    if (f.sports.length >= 3) return ['Multitalent', `${f.sports.length} verschiedene Sportarten in einer Woche.`];
    if (n >= 2 && w.trainings.every(t => t.minute < 540)) return ['Früher Vogel', 'Alle deine Trainings waren vor 9 Uhr.'];
    if (n >= 2 && w.trainings.every(t => t.minute >= 1200)) return ['Nachteule', 'Alle deine Trainings waren nach 20 Uhr.'];
    if (f.waterDays >= 5) return ['Wasserratte', `An ${f.waterDays} Tagen hast du dein Wasserziel geschafft.`];
    if (f.nights.length >= 4 && f.sleep >= 8) return ['Murmeltier', `${clock(f.sleep)} Stunden Schlaf pro Nacht.`];
    if (n >= 2 || (f.stepDays >= 4 && f.steps / f.stepDays >= 7000)) return ['Wirbelwind', 'Du warst diese Woche viel in Bewegung.'];
    return ['Ruhepol', 'Eine ruhige Woche tut auch mal gut.'];
  }

  /** Inhalt aller Karten; leer, wenn die Woche zu wenig hergibt */
  function cards(w) {
    const f = facts(w), out = [], add = (id, o) => out.push({ id, ...o });
    if (f.steps > 0 && f.stepDays >= 2) add('schritte', { top: 'Deine Schritte', big: num(f.steps), value: f.steps, unit: 'Schritte', text: walked(f.steps) + (f.goalDays ? ` An ${many(f.goalDays, 'Tag', 'Tagen')} hast du dein Ziel geschafft.` : ''), bars: w.steps, goal: w.stepGoal });
    if (f.activeDays >= 3) {
      const min = total(w.trainings.filter(t => t.day === f.best).map(t => t.min)), rows = [];
      if (w.steps[f.best] > 0) rows.push(['Schritte', num(w.steps[f.best])]); if (min > 0) rows.push(['Training', `${num(min)} Min.`]); if (w.sleep[f.best] > 0) rows.push(['Schlaf davor', `${clock(w.sleep[f.best])} Std.`]);
      add('tag', { top: 'Dein bester Tag', big: DAYS[f.best], rows });
    }
    if (f.trainMin >= 5) {
      const l = f.sports, rows = (l.length > 3 ? [...l.slice(0, 2), { name: 'Weitere', min: total(l.slice(2).map(s => s.min)) }] : l).map(s => [s.name, `${num(s.min)} Min.`, s.min]);
      add('training', { top: 'Dein Training', big: num(f.trainMin), value: f.trainMin, unit: f.trainMin === 1 ? 'Minute trainiert' : 'Minuten trainiert', text: `${many(w.trainings.length, 'Training', 'Trainings')} an ${many(f.trainDays, 'Tag', 'Tagen')}.`, rows });
    }
    const far = w.trainings[w.routeOf];
    if (far && w.route.length >= 8 && far.meters >= 500) add('strecke', { top: 'Deine längste Strecke', big: num(far.meters / 1000, 2), value: far.meters / 1000, digits: 2, unit: 'km', text: `${far.sport} am ${DAYS[far.day]}, ${many(far.min, 'Minute', 'Minuten')}.`, route: w.route });
    if (f.lifted >= 200) add('kraft', { top: 'Deine Kraft', big: num(f.lifted), value: f.lifted, unit: 'kg bewegt', text: `${heavy(f.lifted)} ${many(w.lifts.length, 'Satz', 'Sätze')} an ${many(f.liftDays, 'Tag', 'Tagen')}.` });
    if (f.nights.length >= 2) { const b = w.sleep.indexOf(Math.max(...w.sleep)); add('schlaf', { top: 'Dein Schlaf', big: clock(f.sleep), unit: 'Stunden pro Nacht', text: `Am längsten in der Nacht auf ${DAYS[b]}: ${clock(w.sleep[b])} Stunden.`, bars: w.sleep }); }
    if (f.drinkDays >= 2) add('trinken', { top: 'Getrunken', big: num(f.water / 1000, 1), value: f.water / 1000, digits: 1, unit: 'Liter', text: `Das sind ungefähr ${num(f.water / GLASS)} Gläser.` + (f.waterDays ? ` An ${many(f.waterDays, 'Tag', 'Tagen')} hast du dein Ziel geschafft.` : ''), level: Math.min(1, f.water / Math.max(1, w.waterGoal * 7)) });
    if (w.pulse > 0) { const beats = round(w.pulse * w.minutes / 1000) * 1000; add('herz', { top: 'Dein Herz', big: num(beats), value: beats, unit: 'Herzschläge', text: 'So oft hat dein Herz diese Woche ungefähr geschlagen.' + (w.resting > 0 ? ` In Ruhe waren es ${num(w.resting)} pro Minute.` : '') }); }
    const rec = records(w); if (rec.length) add('rekorde', { top: 'Neue Bestwerte', big: num(rec.length), unit: rec.length === 1 ? 'neuer Rekord' : 'neue Rekorde', rows: rec });
    const up = better(w); if (up.length) add('vergleich', { top: 'Im Vergleich zur letzten Woche', big: 'Es geht bergauf', rows: up });
    if (out.length < 2) return [];
    const [name, why] = kind(w, f), tiles = [];
    if (f.steps > 0) tiles.push(['Schritte', num(f.steps)]); if (f.trainMin >= 5) tiles.push(['Min. Training', num(f.trainMin)]); if (f.nights.length) tiles.push(['Schlaf pro Nacht', clock(f.sleep)]);
    if (f.water > 0) tiles.push(['Liter getrunken', num(f.water / 1000, 1)]); if (f.meters >= 500) tiles.push(['km beim Training', num(f.meters / 1000, 1)]); if (f.lifted >= 200) tiles.push(['kg bewegt', num(f.lifted)]);
    out.unshift({ id: 'start', top: `KW ${weekNo(w.monday)}`, big: 'Deine Woche', text: range(w.monday) });
    add('typ', { top: 'Dein Wochentyp', big: name, text: why }); add('finale', { top: range(w.monday), big: 'Meine Woche', rows: tiles });
    return out;
  }
  /** Zum Vorlesen und als Text neben dem Bild */
  const alt = c => [c.top, c.big + (c.unit ? ' ' + c.unit : ''), c.text, ...(c.rows || []).map(r => `${r[0]}: ${r[1]}`)].filter(Boolean).map(s => s.replace(/\.$/, '')).join('. ') + '.';
  /** Eine Zeile für die Mitteilung */
  function headline(w) {
    const f = facts(w), p = []; if (!cards(w).length) return '';
    if (f.steps > 0) p.push(`${num(f.steps)} Schritte`); if (w.trainings.length) p.push(many(w.trainings.length, 'Training', 'Trainings')); if (f.activeDays >= 3) p.push(`bester Tag: ${DAYS[f.best]}`);
    if (!p.length && f.nights.length) p.push(`${clock(f.sleep)} Stunden Schlaf pro Nacht`); if (!p.length) p.push('deine besten Momente');
    return p.join(', ') + '. Tippe für deine Story.';
  }

  // ------------------------------------------------------------ Bildaufbau
  /* Ein Bild ist eine Liste einfacher Zeichenschritte in 1080 × 1920 Punkten:
     bg Verlauf, c Kreis, r Rechteck, p Pfad, t Text (y = Oberkante), f Fluselo (x Mitte, y Boden, h Höhe).
     i = Reihenfolge beim Einblenden (fehlt: gleich da), m = Bewegung: pop, grow (wächst nach oben), wide (nach rechts), draw (Linie zeichnen), sonst aufsteigen. */
  const LOOK = { // Verlauf oben links, unten rechts, Schrift, Schmuck
    start: ['#3A17C9', '#8A3FFC', '#FFFFFF', '#FFD23F'], schritte: ['#FFD83D', '#FFAE1F', '#2B1800', '#F0403A'], tag: ['#0055CC', '#0F84E0', '#FFFFFF', '#FFE05C'], training: ['#C6F750', '#6FD63A', '#0F2B05', '#0F2B05'],
    strecke: ['#0A0F2C', '#1F2E78', '#FFFFFF', '#4DFFB4'], kraft: ['#005F63', '#008574', '#FFFFFF', '#FFD23F'], schlaf: ['#120C44', '#4430A8', '#FFFFFF', '#FFE9A8'], trinken: ['#D9F7FF', '#8ADFFF', '#04294A', '#1177DE'],
    herz: ['#6A0838', '#D01C56', '#FFFFFF', '#FFFFFF'], rekorde: ['#2B1703', '#8A5200', '#FFE9B0', '#FFC93C'], vergleich: ['#E6FFF1', '#9CF0C4', '#04331F', '#00894F'], typ: ['#C81E4A', '#F0502B', '#FFFFFF', '#FFF3E0'], finale: ['#180B3D', '#5A2BE8', '#FFFFFF', '#FFD23F'],
  };
  const HEART = 'M540 1590C540 1590 140 1340 140 1090C140 950 245 860 355 860C440 860 505 905 540 970C575 905 640 860 725 860C835 860 940 950 940 1090C940 1340 540 1590 540 1590Z';
  const ray = (x, y, r, a, b) => `M${x} ${y}L${r1(x + r * Math.cos(a))} ${r1(y + r * Math.sin(a))}L${r1(x + r * Math.cos(b))} ${r1(y + r * Math.sin(b))}Z`;
  const rays = (x, y, r, n) => Array.from({ length: n }, (_, i) => ray(x, y, r, (i - .25) * 2 * Math.PI / n, (i + .25) * 2 * Math.PI / n)).join('');
  const wave = (y, h, len, off) => { let d = `M${-len + off} ${y}`; for (let x = -len + off; x < W + len; x += len) d += `Q${x + len / 4} ${y - h} ${x + len / 2} ${y}Q${x + len * 3 / 4} ${y + h} ${x + len} ${y}`; return `${d}L${W + len} ${H + 10}L${-len} ${H + 10}Z`; };
  /** Strecke ohne Karte: nur die Form, eingepasst in ein Feld, höchstens 160 Punkte */
  function routePath(pts, x0, y0, w, h) {
    const n = Math.max(1, Math.ceil(pts.length / 160)), l = pts.filter((_, i) => i % n === 0 || i === pts.length - 1), k = Math.cos(l[0][0] * Math.PI / 180);
    const xs = l.map(p => p[1] * k), ys = l.map(p => -p[0]), ax = Math.min(...xs), ay = Math.min(...ys), bw = Math.max(...xs) - ax, bh = Math.max(...ys) - ay, s = Math.min(w / Math.max(bw, 1e-9), h / Math.max(bh, 1e-9));
    const at = i => [r1(x0 + (w - bw * s) / 2 + (xs[i] - ax) * s), r1(y0 + (h - bh * s) / 2 + (ys[i] - ay) * s)];
    return { d: l.map((_, i) => (i ? 'L' : 'M') + at(i).join(' ')).join(''), from: at(0), to: at(l.length - 1) };
  }
  function scene(c, week) {
    const [c1, c2, ink, pop] = LOOK[c.id], o = [{ k: 'bg', c1, c2 }], rows = c.rows || [];
    const circle = (x, y, r, f, a, i, m) => o.push({ k: 'c', x, y, r, f, a, i, m }), rect = (x, y, w, h, r, f, a, i, m) => o.push({ k: 'r', x: r1(x), y: r1(y), w: r1(w), h: r1(h), r, f, a, i, m });
    const fill = (d, f, a, i, m) => o.push({ k: 'p', d, f, a, i, m }), line = (d, s, w, a, i, m) => o.push({ k: 'p', d, s, w, a, i, m });
    const text = (t, x, y, w, s, g, i, e = {}) => o.push({ k: 't', t, x, y, w, s, g, f: ink, a: 1, al: 'l', n: 1, i, ...e }), flu = (pose, x, y, h, i, m = 'pop') => o.push({ k: 'f', pose, x: r1(x), y: r1(y), h, i, m });
    // Zwei große Flächen, damit der Verlauf nicht leer wirkt
    if (c.id !== 'tag' && c.id !== 'typ') { circle(1010, 210, 380, '#FFFFFF', .09); circle(20, 1560, 460, '#FFFFFF', .08); }
    const head = (unit = c.unit) => {
      text(c.top, 90, 196, 900, 48, 700, 0, { a: .88 }); text(c.big, 90, 268, 900, 220, 800, 1, { v: c.value, d: c.digits || 0 });
      if (unit) text(unit, 90, 528, 900, 72, 700, 2); if (c.text) text(c.text, 90, unit ? 634 : 528, 900, 48, 500, 3, { n: 3, a: .92 });
    };
    const bars = (max, y, h, f, hi) => c.bars.forEach((v, i) => {
      const x = 96 + i * 132, b = v > 0 ? Math.max(24, h * v / max) : 12, best = i === c.bars.indexOf(Math.max(...c.bars));
      rect(x, y - b, 96, b, 28, best ? hi : f, best ? 1 : f === '#FFFFFF' ? .5 : .22, 4 + i, 'grow'); text(SHORT[i], x, y + 24, 96, 40, 700, 4, { al: 'c', a: .85 });
    });
    if (c.id === 'start') {
      const F = ['#FFD23F', '#4DFFB4', '#FF7AB8', '#6FD3FF'];
      [[130, 930, 20], [250, 1120, -30], [110, 1330, 60], [240, 1560, 15], [330, 880, 40], [540, 830, -15], [740, 890, 25], [860, 1080, -45], [970, 930, 10], [980, 1290, 35], [860, 1500, -20], [945, 1640, 50]].forEach(([x, y, g], i) => {
        const a = g * Math.PI / 180, q = (u, v) => `${r1(x + u * Math.cos(a) - v * Math.sin(a))} ${r1(y + u * Math.sin(a) + v * Math.cos(a))}`; fill(`M${q(-26, -11)}L${q(26, -11)}L${q(26, 11)}L${q(-26, 11)}Z`, F[i % 4], 1, 4 + i % 5, 'pop');
      });
      text(c.top, 90, 196, 900, 54, 700, 0, { f: pop }); text('Deine\nWoche', 90, 276, 900, 230, 800, 1, { n: 2 }); text(c.text, 90, 752, 900, 56, 600, 2, { a: .92 });
      circle(540, 1330, 400, '#FFFFFF', .14, 3, 'pop'); flu('jubel', 540, 1700, 860, 4);
    } else if (c.id === 'schritte') {
      head(); const max = Math.max(...c.bars), y = 1690, h = 500, b = c.bars.indexOf(max); bars(max, y, h, ink, pop);
      if (c.goal > 0 && c.goal < max) { const g = r1(y - h * c.goal / max); let d = ''; for (let x = 90; x < 990; x += 36) d += `M${x} ${g}L${x + 18} ${g}`; line(d, ink, 5, .55, 11); text('Ziel', 90, g - 52, 200, 34, 700, 11, { a: .75 }); }
      flu('training', 144 + b * 132, y - h + 8, 300, 12);
    } else if (c.id === 'tag') {
      fill(rays(540, 1300, 1500, 14), '#FFFFFF', .09); circle(540, 1300, 400, '#FFFFFF', .16, 3, 'pop'); text(c.top, 90, 196, 900, 48, 700, 0, { a: .92 }); text(c.big, 90, 268, 900, 200, 800, 1, { f: pop });
      rows.forEach((r, i) => { const w = 900 / rows.length, x = 90 + i * w; text(r[1], x, 528, w - 24, 64, 800, 3 + i); text(r[0], x, 612, w - 24, 38, 600, 3 + i, { a: .92 }); }); flu('stolz', 540, 1700, 860, 5);
    } else if (c.id === 'training') {
      head(); const max = Math.max(...rows.map(r => r[2]));
      rows.forEach((r, i) => { const y = 840 + i * 176; text(r[0], 90, y, 620, 48, 700, 4 + i); text(r[1], 690, y, 300, 48, 800, 4 + i, { al: 'r' }); rect(90, y + 72, 900, 44, 22, ink, .14, 4 + i); rect(90, y + 72, Math.max(44, 900 * r[2] / max), 44, 22, ink, 1, 5 + i, 'wide'); });
      flu('training', 760, 1760, 400, 8);
    } else if (c.id === 'strecke') {
      head(); const r = routePath(c.route, 150, 850, 780, 560);
      [[34, .12], [22, .22], [11, 1]].forEach(([w, a]) => line(r.d, pop, w, a, 4, 'draw')); circle(...r.from, 24, '#FFFFFF', 1, 4, 'pop'); circle(...r.to, 24, '#FF5A4D', 1, 12, 'pop'); flu('fit', 830, 1780, 300, 9);
    } else if (c.id === 'kraft') {
      head(); circle(540, 1380, 380, '#FFFFFF', .12, 3, 'pop');
      // Die Hantel balanciert er auf dem Kopf, sein Schopf steht davor
      [[130, 1168, 820, 24, 12, '#E8EEF2'], [204, 1038, 60, 284, 24, '#0E2B33'], [138, 1088, 52, 184, 20, pop], [816, 1038, 60, 284, 24, '#0E2B33'], [890, 1088, 52, 184, 20, pop]].forEach(([x, y, w, h, r, f]) => rect(x, y, w, h, r, f, 1, 5, 'pop'));
      flu('stolz', 540, 1740, 660, 4);
    } else if (c.id === 'schlaf') {
      fill('M930 214A130 130 0 1 0 1010 400A106 106 0 0 1 930 214Z', pop, 1, 0, 'pop');
      [[640, 170, 7], [760, 330, 5], [1010, 560, 6], [700, 840, 6], [950, 900, 8], [110, 880, 5], [420, 930, 6]].forEach(([x, y, r], i) => circle(x, y, r, '#FFFFFF', .85, i % 4, 'pop'));
      head(); bars(Math.max(...c.bars), 1690, 400, '#FFFFFF', pop); flu('schlaeft', 144 + c.bars.indexOf(Math.max(...c.bars)) * 132, 1298, 300, 12);
    } else if (c.id === 'trinken') {
      head(); const y = r1(1560 - 480 * c.level); fill(wave(y - 26, 30, 540, 120), pop, .35, 4, 'grow'); flu('fit', 540, y + 222, 640, 5); fill(wave(y, 34, 620, 0), pop, .86, 4, 'grow');
      // Schwimmring
      const ring = `M318 ${r1(y - 34)}C330 ${r1(y + 92)} 750 ${r1(y + 92)} 762 ${r1(y - 34)}`; line(ring, '#FFD23F', 74, 1, 5, 'pop');
      [[352, 28, 392, 46], [516, 60, 564, 60], [688, 46, 728, 28]].forEach(([x1, d1, x2, d2]) => line(`M${x1} ${r1(y + d1 - 18)}L${x2} ${r1(y + d2 - 18)}`, '#FFFFFF', 70, 1, 5, 'pop'));
      [[200, 180, 18], [860, 250, 26], [310, 360, 12], [760, 410, 16]].forEach(([x, dy, r], i) => { if (y + dy < 1790) circle(x, r1(y + dy), r, '#FFFFFF', .35, 6 + i, 'pop'); });
    } else if (c.id === 'herz') {
      head(); fill(HEART, '#FFFFFF', .14, 3, 'pop'); fill('M540 1510C540 1510 220 1305 220 1100C220 995 295 930 375 930C445 930 505 975 540 1045C575 975 635 930 705 930C785 930 860 995 860 1100C860 1305 540 1510 540 1510Z', '#FF4D74', 1, 4, 'pop');
      line('M60 1200L380 1200L425 1075L490 1335L550 1140L590 1200L1020 1200', '#FFFFFF', 16, 1, 5, 'draw');
    } else if (c.id === 'rekorde') {
      head(); rows.forEach((r, i) => { const y = 690 + i * 148; rect(90, y, 900, 124, 36, '#FFFFFF', .12, 3 + i); text(r[0], 126, y + 38, 520, 44, 600, 3 + i); text(r[1], 640, y + 34, 314, 50, 800, 3 + i, { al: 'r', f: pop }); });
      circle(540, 1460, 330, pop, .12, 5, 'pop'); flu('jubel', 540, 1790, 480, 8);
    } else if (c.id === 'vergleich') {
      text(c.top, 90, 196, 900, 48, 700, 0, { a: .88 }); text('Es geht\nbergauf', 90, 268, 900, 180, 800, 1, { n: 2 });
      rows.forEach((r, i) => { const y = 720 + i * 134; rect(90, y, 900, 112, 34, '#FFFFFF', .75, 3 + i); text(r[0], 126, y + 33, 500, 44, 600, 3 + i); text(r[1], 620, y + 28, 334, 52, 800, 3 + i, { al: 'r', f: pop }); });
      fill('M-10 1930L-10 1800L300 1690L560 1740L820 1560L1090 1420L1090 1930Z', pop, .9, 2, 'grow'); flu('stolz', 925, 1514, 300, 8);
    } else if (c.id === 'typ') {
      fill(rays(540, 1300, 1500, 18), '#FFFFFF', .07); circle(540, 1290, 440, pop, 1, 2, 'pop'); text(c.top, 90, 196, 900, 48, 700, 0, { a: .95 }); text(c.big, 90, 268, 900, 190, 800, 1); text(c.text, 90, 520, 900, 52, 600, 3, { n: 2 }); flu('jubel', 540, 1680, 800, 4);
    } else if (c.id === 'finale') {
      text(c.top, 90, 196, 900, 48, 700, 0, { f: pop }); text(c.big, 90, 262, 900, 170, 800, 1);
      rows.forEach((r, i) => { const x = 90 + i % 2 * 462, y = 512 + Math.floor(i / 2) * 236; rect(x, y, 438, 212, 44, '#FFFFFF', .14, 2 + i); text(r[1], x + 36, y + 36, 366, 84, 800, 2 + i); text(r[0], x + 36, y + 136, 366, 38, 600, 2 + i, { a: .92 }); });
      circle(540, 1520, 300, '#FFFFFF', .12, 8, 'pop'); flu('fit', 540, 1780, 540, 8);
    }
    // Fußzeile: Name und Woche, damit ein geteiltes Bild für sich steht
    const under = c.id === 'trinken' || c.id === 'vergleich' ? '#FFFFFF' : ink;
    fill('M108 1862C108 1862 90 1850 90 1838C90 1831 95 1827 100 1827C104 1827 107 1829 108 1832C109 1829 112 1827 116 1827C121 1827 126 1831 126 1838C126 1850 108 1862 108 1862Z', under, .95); text('DigiFit', 140, 1822, 400, 40, 800, undefined, { f: under, a: .95 }); if (c.id !== 'start' && c.id !== 'finale') text(range(week), 490, 1824, 500, 36, 600, undefined, { al: 'r', f: under, a: .85 });
    return o;
  }

  // ------------------------------------------------------------ Zeichnen
  const FONT = (g, s) => `${g} ${s}px Inter, system-ui, sans-serif`;
  /** Zeilen umbrechen und die Schrift verkleinern, bis alles passt. Rechenweg überall gleich. */
  function fit(o, measure) {
    let s = o.s;
    for (; ;) {
      const lines = []; let wide = 0;
      for (const p of o.t.split('\n')) { let l = ''; for (const word of p.split(' ')) { const t = l ? l + ' ' + word : word; if (l && measure(t, o.g, s) > o.w) { lines.push(l); l = word; } else l = t; } lines.push(l); }
      for (const l of lines) wide = Math.max(wide, measure(l, o.g, s));
      if ((lines.length <= o.n && wide <= o.w) || s <= o.s * .4) return { s, lines }; s *= .95;
    }
  }
  const ease = x => 1 - (1 - x) ** 3, back = x => 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2, clamp01 = x => Math.min(1, Math.max(0, x));
  const paths = new Map(), pathOf = d => { let p = paths.get(d); if (!p) { if (paths.size > 200) paths.clear(); paths.set(d, p = new Path2D(d)); } return p; };
  /** Zeichnet ein Bild. ms = Zeit seit dem Einblenden (Infinity = fertig, für das geteilte Bild), sec = Zeit für Fluselos Bewegung, dress = angezogene Outfits */
  function draw(g, ops, { ms = Infinity, sec = 1, book = null, dress = [], full = 1, still = false } = {}) {
    const measure = (t, w, s) => { g.font = FONT(w, s); return g.measureText(t).width; };
    for (const o of ops) {
      const p = o.i == null || ms === Infinity ? 1 : clamp01((ms - 120 - o.i * 90) / 520); if (p <= 0) continue; g.save();
      if (o.k === 'bg') { const l = g.createLinearGradient(0, 0, W, H); l.addColorStop(0, o.c1); l.addColorStop(1, o.c2); g.fillStyle = l; g.fillRect(0, 0, W, H); g.restore(); continue; }
      g.globalAlpha = (o.a ?? 1) * (o.m === 'draw' ? 1 : Math.min(1, p * 2));
      if (o.m === 'pop') { const z = Math.max(0, back(p)), [x, y] = o.k === 'r' ? [540, o.y + o.h / 2] : o.k === 'p' ? [540, 1200] : [o.x, o.y]; g.translate(x, y); g.scale(z, z); g.translate(-x, -y); }
      else if (o.m === 'grow') { const y = o.k === 'r' ? o.y + o.h : H; g.translate(0, y); g.scale(1, ease(p)); g.translate(0, -y); }
      else if (!o.m && p < 1) g.translate(0, 46 * (1 - ease(p)));
      if (o.k === 'c') { g.fillStyle = o.f; g.beginPath(); g.arc(o.x, o.y, o.r, 0, 2 * Math.PI); g.fill(); }
      else if (o.k === 'r') { const w = o.m === 'wide' ? Math.max(o.h, o.w * ease(p)) : o.w; g.fillStyle = o.f; g.beginPath(); g.roundRect(o.x, o.y, w, o.h, Math.min(o.r, o.h / 2, w / 2)); g.fill(); }
      else if (o.k === 'p') {
        const d = pathOf(o.d); if (o.f) { g.fillStyle = o.f; g.fill(d); }
        if (o.s) { g.strokeStyle = o.s; g.lineWidth = o.w; g.lineCap = g.lineJoin = 'round'; if (o.m === 'draw' && ms !== Infinity) { const q = clamp01((ms - 120 - o.i * 90) / 1400); if (q < 1) g.setLineDash([9000 * ease(q) * .7, 20000]); } g.stroke(d); }
      } else if (o.k === 't') {
        const { s, lines } = fit(o, measure), t = o.v != null && p < 1 ? [num(o.v * ease(p), o.d)] : lines; g.font = FONT(o.g, s); g.fillStyle = o.f; g.textAlign = { l: 'left', c: 'center', r: 'right' }[o.al]; const x = o.al === 'l' ? o.x : o.al === 'c' ? o.x + o.w / 2 : o.x + o.w;
        // Kleiner gerechnete Zeilen sitzen auf derselben Grundlinie wie große
        t.forEach((l, i) => g.fillText(l, x, o.y + (o.n === 1 ? o.s : s) * .95 + i * s * (s > 100 ? 1 : 1.28)));
      } else if (o.k === 'f' && book) { const w = o.h * book.w / book.h; g.translate(o.x - w / 2, o.y - o.h * (book.oben + book.boden) / book.h); malFluselo(g, book, o.pose, sec, full, dress, w, still); }
      g.restore();
    }
  }
  return { W, H, cards, scene, alt, headline, draw, range, weekNo, facts, num };
})();
