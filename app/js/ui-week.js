/* Wochen-Story: welche Woche gezeigt wird und woher ihre Werte kommen, die Seite „Deine Woche“, der Hinweis auf der Startseite und die Ansicht zum Durchtippen.
   Regeln und Bilder stehen in wochenstory.js. Auf Android dasselbe in fitness/WeekStories.kt und ui/WeekStoryScreen.kt. */
'use strict';
const WeekNote = pref('weekNote', true);
const WeekStories = {
  /** Sonntags ab dieser Stunde gibt es die neue Story. EARLIER: so viele frühere Wochen stehen auf der Seite. seen: Montag der zuletzt angesehenen oder weggetippten Story */
  HOUR: 19, EARLIER: 4, saved: fileSig('weekstory.json', { seen: '' }),
  monday: t => Day.add(t, -Day.wd(t)),
  release(monday) { return Day.at(Day.add(monday, 6), this.HOUR, 0); },
  /** Montag der neuesten Woche mit Story: am Sonntag ab 19 Uhr die laufende, sonst die letzte ganze */
  latest(now = Date.now()) { const m = this.monday(now); return now >= this.release(m) ? m : Day.add(m, -7); },
  /** Hinweis auf der Startseite: von Sonntag 19 Uhr bis Dienstagabend, bis die Story angesehen oder weggetippt ist */
  fresh(now = Date.now()) { const m = this.latest(now); return this.saved().seen < Day.key(m) && now < Day.add(m, 9); },
  /** Ältere Wochen ändern nichts daran, was schon gesehen ist */
  markSeen(key) { if (key > this.saved.peek().seen) this.saved({ seen: key }); },
  /** Alle Werte der Woche ab Montag `first`. Rechnet nur, liest nichts nach. today: Schritte, die die Uhr gerade anzeigt */
  data(first, { history, live, workouts, sets, water, goals, today = 0 }, now = Date.now()) {
    const days = Array.from({ length: 14 }, (_, i) => Day.add(first, i - 7)), before = days[0], end = Day.add(first, 7), t0 = Day.start(now);
    const week = (m, from) => days.slice(from, from + 7).map(d => m.get(d) || 0), index = t => days.indexOf(Day.start(t)) - 7, put = (m, k, v) => m.set(k, (m.get(k) || 0) + v), mean = l => avg(l) || 0;
    const steps = new Map(), sleep = new Map(), drunk = new Map();
    history.steps.forEach(b => put(steps, Day.start(b.t), b.steps)); if (today > (steps.get(t0) || 0)) steps.set(t0, today);
    history.sleep.forEach(s => { if (s.stage !== 'AWAKE') put(sleep, nightOf(s), (s.end - s.start) / H); });
    water.forEach(w => { if (w.t >= before && w.t < end) put(drunk, Day.start(w.t), w.v); });
    const resting = (a, b) => mean(live.restingHR.filter(x => x.t >= a && x.t < b).map(x => x.v));
    // Puls je Stunde mitteln, damit ein Training mit vielen Messungen nicht mehr zählt. Unter einem Tag Messzeit wäre es geraten.
    const hours = [...by([...history.hr, ...live.hr].filter(x => x.t >= first && x.t < end && x.v > 0), x => Math.floor(x.t / H)).values()].map(l => mean(l.map(x => x.v)));
    const done = workouts.filter(w => w.start >= first && w.start < end).sort((a, b) => a.start - b.start); let far = done.length ? 0 : -1; done.forEach((w, i) => { if ((w.meters || 0) > (done[far].meters || 0)) far = i; });
    const route = done[far]?.route || [];
    // Rekord wie im Kraft-Logbuch: besser als alles davor bei dieser Übung
    const best = new Map(), lifts = [];
    [...sets].sort((a, b) => a.date - b.date).forEach(s => { const old = best.get(s.exercise), v = rm1(s); if (s.date >= first && s.date < end) lifts.push({ day: index(s.date), name: exercise(s.exercise).name, kg: s.kg, reps: s.reps, record: old != null && v > old + .01 }); best.set(s.exercise, Math.max(old ?? 0, v)); });
    return {
      monday: Day.key(first), minutes: Math.max(0, Math.trunc((Math.min(now, end) - first) / 60000)),
      stepGoal: goals.steps, steps: week(steps, 7), stepsBefore: week(steps, 0), stepsBest: Math.max(0, ...[...steps].filter(([d]) => d < first).map(x => x[1])),
      sleep: week(sleep, 7), sleepBefore: week(sleep, 0), waterGoal: goals.waterMl, water: week(drunk, 7), waterBefore: week(drunk, 0),
      pulse: hours.length >= 24 ? mean(hours) : 0, resting: resting(first, end), restingBefore: resting(before, first),
      trainings: done.map(w => ({ day: index(w.start), minute: Day.minute(w.start), sport: sport(w.sport).label, min: durMin(w), meters: w.meters || 0 })),
      trainMinBefore: sum(workouts.filter(w => w.start >= before && w.start < first), durMin), farBefore: Math.max(0, ...workouts.filter(w => w.start < first).map(w => w.meters || 0)),
      lifts, routeOf: route.length >= 8 ? far : -1, route: route.length >= 8 ? route.map(p => [p.lat, p.lon]) : [],
    };
  },
};

const WeekUi = {
  SHOW: 6500, CHUNK: 10, ready: sig(false), cache: new Map(),
  /** Fluselo und die Schriften laden, die auf den Bildern stehen. Ohne Netz geht es auch ohne sie weiter. */
  load() { this.p ??= Promise.all([loadFluselo(), ...[500, 600, 700, 800].map(g => document.fonts.load(`${g} 40px Inter`))]).catch(() => { }).then(() => this.ready(true)); },
  /** Fertig gerechnete Story der Woche ab `first`, oder null, wenn es zu wenig Werte gibt. Rechnet nur neu, wenn sich Werte geändert haben. */
  story(first) {
    const src = { history: Watch.history(), live: Watch.liveLog(), workouts: Workouts.list(), sets: Lifts.sets(), water: Food.water(), goals: Food.goals(), today: Watch.live.peek().steps || 0 };
    const k = Object.values(src), old = this.cache.get(first); if (old && k.every((x, i) => x === old.k[i])) return old.s;
    const week = WeekStories.data(first, src), cards = WeekStory.cards(week), s = cards.length ? { monday: week.monday, week, cards, scenes: cards.map(c => WeekStory.scene(c, week.monday)) } : null; this.cache.set(first, { k, s }); return s;
  },
  /** Malt ein Bild in eine Zeichenfläche, so breit wie sie auf dem Bildschirm ist */
  paint(c, ops, o = {}) { const w = c.clientWidth; if (!w) return; const W = Math.min(WeekStory.W, Math.round(w * Math.min(3, devicePixelRatio || 1))), k = W / WeekStory.W; if (c.width !== W) { c.width = W; c.height = Math.round(WeekStory.H * k); } const g = c.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); this.draw(g, ops, o); },
  draw(g, ops, o) { WeekStory.draw(g, ops, { book: FluseloBook.peek(), dress: untrack(() => Fluselo.worn()), ...o }); },
  /** Fertiges Bild in voller Größe */
  file(s, i) { const c = h('canvas', { width: WeekStory.W, height: WeekStory.H }); this.draw(c.getContext('2d'), s.scenes[i], { still: true }); return new Promise((ok, no) => c.toBlob(b => b ? ok(new File([b], `digifit-woche-${s.monday}-${p2(i + 1)}.png`, { type: 'image/png' })) : no(Error('png')), 'image/png')); },
  /** Am Handy über das Teilen-Menü, am Computer als Dateien */
  sends: () => matchMedia('(pointer:coarse)').matches && !!navigator.canShare?.({ files: [new File(['x'], 'x.png', { type: 'image/png' })] }),
  show(s, at = 0, e) { WeekStories.markSeen(s.monday); this.load(); WeekViewer(s, at, e?.detail === 0); },
};
/** Sonntags um 19 Uhr Bescheid sagen, solange die Seite offen ist */
function armWeek() {
  Timers.cancel('week'); if (!WeekNote.peek()) return; const now = Date.now(), m = WeekStories.monday(now), at = WeekStories.release(m) > now ? WeekStories.release(m) : WeekStories.release(Day.add(m, 7));
  Timers.at('week', at, () => { const s = untrack(() => WeekUi.story(WeekStories.latest())), t = s && WeekStory.headline(s.week); if (t) Notes.post('Deine Woche ist da 🎉', t, 'week'); armWeek(); });
}
const setWeekNote = v => { WeekNote(v); armWeek(); };

// ------------------------------------------------------------ Ansicht zum Durchtippen
/** quiet: mit Tastatur oder Vorlesefunktion geöffnet, dann blättert nichts von selbst */
function WeekViewer(s, start, quiet) {
  const n = s.cards.length, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, at = sig(start), paused = sig(calm || quiet), busy = sig(''), part = sig(0), files = [], parts = Math.ceil(n / WeekUi.CHUNK), sends = WeekUi.sends();
  overlay('story', close => {
    // shown: Zeit seit dem Einblenden, ms: Zeit bis zum nächsten Bild. Beim Anhalten laufen die Einblendungen noch zu Ende.
    let ms = 0, shown = 0, sec = 1, hold = false, last = 0, painted = 0, raf = 0;
    const go = i => { if (i >= n) return close(); at(Math.max(0, i)); ms = shown = 0; if (calm) paint(); };
    const cv = h('canvas', { role: 'img' }), fill = s.cards.map(() => h('b')), paint = () => WeekUi.paint(cv, s.scenes[at.peek()], calm ? { still: true } : { ms: shown, sec });
    const bars = () => fill.forEach((b, i) => { b.style.transform = `scaleX(${i < at.peek() || i === at.peek() && (calm || paused.peek()) ? 1 : i > at.peek() ? 0 : Math.min(1, ms / WeekUi.SHOW)})`; });
    const loop = t => {
      const d = clamp(t - last, 0, 100); last = t; raf = requestAnimationFrame(loop); if (document.hidden) return; sec += d / 1000; if (!hold && !busy.peek()) { shown += d; if (!paused.peek()) ms += d; }
      if (ms >= WeekUi.SHOW && at.peek() < n - 1) go(at.peek() + 1);
      // Nach den Einblendungen bewegt sich nur noch Fluselo, dafür reichen 30 Bilder pro Sekunde
      if (shown < 3500 || t - painted > 30) { painted = t; paint(); } bars();
    };
    effect(() => { if (!WeekUi.ready()) return; if (calm) { const ro = new ResizeObserver(paint); ro.observe(cv); onOff(() => ro.disconnect()); } else { raf = requestAnimationFrame(t => { last = t; loop(t); }); onOff(() => cancelAnimationFrame(raf)); } });
    const label = () => `Bild ${at() + 1} von ${n}. ${WeekStory.alt(s.cards[at()])}`; effect(() => { cv.setAttribute('aria-label', label()); paused(); bars(); });

    let x0 = 0, y0 = 0, t0 = 0, pull = 0, id = null; const drag = p => { pull = p; box.style.transform = p ? `translateY(${p}px) scale(${1 - clamp(p / 800, 0, .3)})` : ''; }, up = () => { hold = false; id = null; const p = pull; drag(0); return p; };
    cv.addEventListener('pointerdown', e => { if (e.button || id != null) return; id = e.pointerId; cv.setPointerCapture(id); x0 = e.clientX; y0 = e.clientY; t0 = e.timeStamp; hold = true; });
    cv.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const dx = e.clientX - x0, dy = e.clientY - y0; if (pull || dy > 12 && dy > Math.abs(dx)) drag(Math.max(.1, dy - 12)); });
    cv.addEventListener('pointercancel', e => { if (e.pointerId === id) up(); });
    cv.addEventListener('pointerup', e => {
      if (e.pointerId !== id) return; const dx = e.clientX - x0, dy = e.clientY - y0, far = up(), r = cv.getBoundingClientRect(); if (far > 90) return close();
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) return go(at.peek() + (dx < 0 ? 1 : -1)); if (!far && Math.hypot(dx, dy) < 18 && e.timeStamp - t0 < 350) go(at.peek() + (x0 - r.left < r.width * .3 ? -1 : 1));
    });
    cv.addEventListener('contextmenu', e => e.preventDefault());
    const key = e => { if (e.altKey || e.ctrlKey || e.metaKey) return; const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (step) { e.preventDefault(); paused(true); go(at.peek() + step); } else if (e.key === ' ' && !e.target.closest('button')) { e.preventDefault(); paused(!paused.peek()); } else if (e.key === 'Tab') paused(true); };
    addEventListener('keydown', key); onOff(() => removeEventListener('keydown', key));

    const share = async (which, name) => {
      if (busy.peek()) return false;
      try {
        for (const [j, i] of which.entries()) if (!files[i]) { busy(which.length > 1 ? `Bild ${j + 1} von ${which.length} …` : 'Einen Moment …'); await new Promise(r => setTimeout(r)); files[i] = await WeekUi.file(s, i); }
        const l = which.map(i => files[i]); if (sends) await navigator.share({ files: l }); else for (const [j, f] of l.entries()) { if (j) await new Promise(r => setTimeout(r, 300)); download(f.name, f, f.type); }
        return true;
      } catch (e) {
        // Dauert das Malen zu lange, will der Browser einen neuen Fingertipp. Die Bilder sind dann schon fertig.
        if (e.name === 'NotAllowedError') toast(`Die Bilder sind fertig. Tippe noch einmal auf „${name}“.`, 5000); else if (e.name !== 'AbortError') toast('Das hat nicht geklappt. Bitte versuch es noch einmal.'); return false;
      } finally { busy(''); }
    };
    // Browser geben höchstens 10 Dateien auf einmal weiter, danach folgt der Rest mit einem zweiten Tipp
    const size = sends ? WeekUi.CHUNK : n, allName = () => sends ? parts < 2 ? 'Alle teilen' : part() ? `Restliche ${n - part() * size} teilen` : 'Alle teilen' : 'Alle speichern', oneName = sends ? 'Bild teilen' : 'Bild speichern';
    const all = async () => { const p = part.peek(), l = s.cards.map((_, i) => i).slice(p * size, (p + 1) * size); if (await share(l, untrack(allName)) && sends && parts > 1) { part((p + 1) % parts); if (part.peek()) toast(`${l.length} Bilder sind raus. Mehr gehen nicht auf einmal, die restlichen ${n - (p + 1) * size} kommen mit dem nächsten Tipp.`, 6000); } };
    const nav = (d, label) => h('button.snav', { class: d < 0 ? 'l flip' : 'r', type: 'button', 'aria-label': label, title: label, onclick: () => go(at.peek() + d) }, icon('chevron_right', 28));
    const box = h('div.sbox', cv, h('div.sbars', { 'aria-hidden': 'true' }, fill.map(b => h('i', b))),
      h('div.stop', calm ? null : () => h('button', { type: 'button', 'aria-label': paused() ? 'Weiterlaufen lassen' : 'Anhalten', title: paused() ? 'Weiterlaufen lassen' : 'Anhalten', onclick: () => { paused(!paused.peek()); ms = 0; } }, icon(paused() ? 'play' : 'pause', 24)), h('button', { type: 'button', 'aria-label': 'Schließen', title: 'Schließen', onclick: close }, icon('close', 26))));
    effect(() => { box.classList.toggle('ink', ['schritte', 'training', 'trinken', 'vergleich'].includes(s.cards[at()].id)); });
    const root = h('div.sroot', { tabindex: '-1', role: 'group', 'aria-label': 'Deine Woche als Story' }, h('div.sframe', nav(-1, 'Voriges Bild'), box, nav(1, 'Nächstes Bild')), h('p.sr', { 'aria-live': 'polite' }, () => paused() ? label() : ''),
      h('div.sbtns', h('button.sbtn.main', { type: 'button', onclick: () => share([at.peek()], oneName) }, icon(sends ? 'share' : 'file_download', 20), h('span', () => busy() || oneName)), h('button.sbtn', { type: 'button', onclick: all }, h('span', allName))));
    requestAnimationFrame(() => root.focus({ preventScroll: true })); return root;
  });
}

// ------------------------------------------------------------ Vorschau, Startseite und Seite
/** Ein Bild der Story als stehende Vorschau */
function WeekThumb(ops, width) { const c = h('canvas.wthumb', { 'aria-hidden': 'true', style: { width: width + 'px' } }); effect(() => { if (WeekUi.ready()) requestAnimationFrame(() => WeekUi.paint(c, ops, { still: true })); }); return c; }
/** Ab Sonntag 19 Uhr über der Startseite, bis man die Story ansieht, das Kreuz antippt oder es Mittwoch wird */
function WeekBanner() {
  const on = sig(false), look = () => on(WeekStories.fresh()); every(30e3, () => untrack(look)); effect(look);
  return () => {
    if (!on() || HomeUi.editing()) return null; const s = WeekUi.story(WeekStories.latest()); if (!s) return null; WeekUi.load();
    return h('div.weekban', h('button.wbgo', { type: 'button', onclick: e => WeekUi.show(s, 0, e) }, WeekThumb(s.scenes[0], 36), h('span', h('b', 'Deine Woche ist da'), h('small', `${s.cards.length} Bilder zum Ansehen und Teilen`))), h('button.wbx', { type: 'button', 'aria-label': 'Hinweis ausblenden', title: 'Hinweis ausblenden', onclick: () => WeekStories.markSeen(s.monday) }, icon('close', 20)));
  };
}
function WeekPage() {
  const latest = sig(WeekStories.latest()); every(30e3, () => latest(WeekStories.latest())); WeekUi.load();
  return [() => {
    const s = WeekUi.story(latest()); return Panel(L2(WeekStory.range(Day.key(latest()))), !s ? P('Für diese Woche gibt es noch zu wenig Werte. Trag deine Uhr, starte ein Training oder trag dein Wasser ein, dann malt Fluselo dir am Sonntag deine Story.') : [
      h('b.t20', `${s.cards.length} Bilder mit deinen besten Momenten`), h('div.wstrip', s.cards.map((c, i) => h('button', { type: 'button', 'aria-label': `Ab hier ansehen: ${WeekStory.alt(c)}`, onclick: e => WeekUi.show(s, i, e) }, WeekThumb(s.scenes[i], 112)))), Btn('Story ansehen', e => WeekUi.show(s, 0, e), { filled: true, icon: 'play' })]);
  }, () => {
    const l = Array.from({ length: WeekStories.EARLIER }, (_, i) => WeekUi.story(Day.add(latest(), -7 * (i + 1)))).filter(Boolean), pro = Pro.active(); if (!l.length) return null;
    return [Sect('Frühere Wochen'), Panel(l.map(s => h('button.wrow', { type: 'button', onclick: e => pro ? WeekUi.show(s, 0, e) : Nav.pro('WOCHE') }, WeekThumb(s.scenes[0], 30), h('span.grow', h('b', WeekStory.range(s.monday)), h('small.dim', `${s.cards.length} Bilder${pro ? '' : ' · mit Pro'}`)), icon(pro ? 'chevron_right' : 'lock', 20))))];
  }, Panel(Switch('Sonntags um 19 Uhr Bescheid sagen (solange DigiFit offen ist)', WeekNote.peek(), setWeekNote), P('Alles wird in deinem Browser gerechnet. Raus geht nur, was du selbst teilst. Gewicht, Kalorien, Blutdruck, Zyklus, Medikamente und Laborwerte kommen nie auf ein Bild. Von einer Strecke siehst du nur die Form, keine Karte.'))];
}
