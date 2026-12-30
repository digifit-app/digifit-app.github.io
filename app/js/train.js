/* KI-Trainingsplan: Regeln, Plan und geführtes Training. Gleiche Regeln wie Android (fitness/TrainPlan.kt, TrainRun.kt) und iPhone (Fitness/TrainRules.swift). */
'use strict';
EX_MOB.forEach(e => _ex[e.id] = e);

/** Aus einer Einheit werden einzelne Schritte. Alle drei Apps rechnen hier gleich. */
const TrainRules = {
  PYRAMID: [12, 10, 8, 6], SETS: ['sets', 'heavy', 'pyramid', 'superset', 'dropset', 'slow', 'iso'],
  /** Woche 0, 1, 2 steigern, jede vierte Woche entlastet */
  phase: (week, weeks) => weeks < 2 ? 0 : week % 4,
  easy(week, weeks, light) { return light || this.phase(week, weeks) === 3; },
  /** Woche A oder B; ohne B läuft A jede Woche */
  ab: (p, week) => p.sessions.some(s => s.ab === 1) ? week % 2 : 0,
  round5: x => Math.max(5, Math.round(x / 5) * 5),
  iv(s, week, weeks, adj, light) {
    const p = this.phase(week, weeks), easy = this.easy(week, weeks, light);
    return s.iv.map((x, i) => {
      if (s.iv.length < 3 || i === 0 || i === s.iv.length - 1) return x;
      if (easy) return { ...x, secs: this.round5(x.secs * .7) };
      return x.zone < 2 ? x : { ...x, secs: this.round5(x.secs * (1 + .1 * p) * (1 + .07 * adj)) };
    });
  },
  block(b, week, weeks, adj, light) {
    if (b.phase !== 'main') return b;
    const m = b.method, easy = this.easy(week, weeks, light), up = easy ? 0 : this.phase(week, weeks), a = 1 + .07 * (light ? Math.min(0, adj) : adj); let rounds = b.rounds;
    if (m === 'emom' || m === 'amrap') rounds = easy ? Math.max(4, Math.round(rounds * .7)) : rounds + up;
    else if (m === 'hiit') rounds = easy ? Math.max(1, rounds - 1) : rounds + (up === 2 ? 1 : 0);
    else if (easy && m !== 'tabata') rounds = Math.max(1, rounds - 1);
    const fixed = ['heavy', 'pyramid', 'dropset'].includes(m), grows = ['iso', 'circuit', 'pilates', 'balance'].includes(m);
    return { ...b, rounds, items: b.items.map(i => ({ ...i, reps: i.reps && !fixed ? Math.max(1, Math.round(i.reps * (1 + .08 * up) * a)) : i.reps, secs: i.secs && grows ? this.round5(i.secs * (1 + .1 * up) * a) : i.secs })) };
  },
  /** kind: work, rest oder cardio. secs = 0 heißt: nach Wiederholungen, weiter mit einem Tipp. */
  steps(s, week, weeks, adj = 0, light = false) {
    const out = this.iv(s, week, weeks, adj, light).map((x, i, l) => ({ kind: 'cardio', ex: '', label: x.label, secs: x.secs, reps: 0, side: 0, method: s.cardio, block: -1, round: i + 1, rounds: l.length, kg: false, hint: '', zone: x.zone }));
    s.blocks.forEach((raw, block) => {
      const b = this.block(raw, week, weeks, adj, light), m = b.method, n = b.items.length, start = out.length, sides = !['circuit', 'hiit', 'tabata', 'emom', 'amrap'].includes(m); if (!n) return;
      const work = (i, round, o) => (i.side && sides ? [1, 2] : [0]).forEach(side => out.push({ kind: 'work', ex: i.ex, label: '', secs: i.secs, reps: i.reps, side, method: m, block, round, rounds: b.rounds, kg: i.kg, hint: '', zone: 0, ...o }));
      const rest = (secs, label = 'Pause') => { if (secs > 0) out.push({ kind: 'rest', ex: '', label, secs, reps: 0, side: 0, method: m, block, round: 0, rounds: 0, kg: false, hint: '', zone: 0 }); };
      if (m === 'superset') for (let k = 0; k < n; k += 2) for (let r = 1; r <= b.rounds; r++) { b.items.slice(k, k + 2).forEach(i => work(i, r)); rest(b.rest); }
      else if (this.SETS.includes(m)) b.items.forEach(i => { for (let r = 1; r <= b.rounds; r++) { work(i, r, m === 'pyramid' ? { reps: this.PYRAMID[Math.min(r, 4) - 1] } : null); if (m === 'dropset' && r === b.rounds) work(i, r, { hint: 'drop' }); rest(b.rest); } });
      else if (m === 'tabata') for (let r = 1; r <= b.rounds; r++) { work(b.items[(r - 1) % n], r); rest(b.rest); }
      else if (m === 'emom') for (let r = 1; r <= b.rounds; r++) work(b.items[(r - 1) % n], r, { secs: 60 });
      else if (m === 'amrap') work(b.items[0], 1, { rounds: 1, secs: b.rounds * 60, reps: 0, kg: false, hint: 'amrap' });
      else for (let r = 1; r <= b.rounds; r++) { b.items.forEach(i => { work(i, r); rest(b.rest || 5, b.rest ? 'Pause' : 'Wechsel'); }); if (r < b.rounds && (m === 'circuit' || m === 'hiit')) { out.pop(); rest(60, 'Rundenpause'); } }
      // Nach dem letzten Satz eines Blocks nur kurz verschnaufen, am Ende gar nicht mehr
      const l = out.at(-1); if (out.length > start && l.kind === 'rest') { if (block === s.blocks.length - 1) out.pop(); else { l.secs = Math.min(l.secs, 30); l.label = 'Gleich geht’s weiter'; } }
    });
    return out;
  },
  secs: l => sum(l, x => x.secs || x.reps * (x.method === 'slow' ? 6 : 3.2)),
  minutes(l) { return Math.max(1, Math.round(this.secs(l) / 60)); },
  /** Vorschlag fürs Gewicht aus dem geschätzten Maximum, etwas darunter, auf 2,5 kg */
  weight: (best, reps) => best > 0 && reps > 0 ? Math.max(2.5, Math.round(best / (1 + reps / 30) * .93 / 2.5) * 2.5) : 0,
};

// ------------------------------------------------------------ Plan
/** Was jemand will und kann. Leere Listen heißen: passend zum Ziel. Tage: 0 = Montag. goal ist das erste Ziel, denn ältere Fassungen kennen nur eins. */
const TRAIN_PREFS = { goal: 'fit', goals: [], areas: [], focus: [], split: 'auto', methods: [], place: 'zuhause', gear: [], sports: [], level: 1, days: [0, 2, 4], minutes: 30, weeks: 4, avoid: [], note: '' };
/** Fehlende Angaben ergänzen: die Handy-Apps und der Server lassen Standardwerte weg */
const trainSession = s => ({ ab: 0, day: 0, title: '', area: 'kraft', sport: '', cardio: '', hard: 'mittel', minutes: 0, why: '', ...s, iv: (s.iv || []).map(x => ({ label: '', secs: 60, zone: 2, ...x })), blocks: (s.blocks || []).map(b => ({ method: 'sets', phase: 'main', rounds: 1, rest: 0, ...b, items: (b.items || []).map(i => ({ ex: 'rest', reps: 0, secs: 0, side: false, kg: false, ...i })) })) });
const trainPlan = p => Array.isArray(p?.sessions) ? { id: 0, start: 0, weeks: 1, note: '', adj: {}, ...p, sessions: p.sessions.map(trainSession) } : null;

/** Auswahl der Ziele, gleich in allen Apps: bis zu drei, auch aus verschiedenen Gruppen. s = { goals, auto: vom Tipp auf die Gruppe gewählt, open: Gruppen, die auch ohne Ziel offen bleiben }. null heißt: Es sind schon drei. */
const GoalPick = {
  MAX: 3,
  group: id => TRAIN_GOALS.findIndex(g => g[1].some(x => x[0] === id)),
  /** Eine Gruppe geht mit ihrem ersten Ziel an und mit allen ihren Zielen aus */
  theme(s, i) {
    const mine = s.goals.filter(x => this.group(x) === i); if (mine.length) return { goals: s.goals.filter(x => !mine.includes(x)), auto: s.auto.filter(x => !mine.includes(x)), open: [] };
    const id = TRAIN_GOALS[i][1][0][0]; return s.goals.length >= this.MAX ? null : { goals: [...s.goals, id], auto: [...s.auto, id], open: [i] };
  },
  /** Ein Ziel an- oder abwählen. Das erste ausdrücklich gewählte löst das automatische seiner Gruppe ab. */
  goal(s, id) {
    const i = this.group(id), open = [...new Set([...s.open, i])], old = s.auto.find(x => this.group(x) === i);
    if (s.goals.includes(id)) return { goals: s.goals.filter(x => x !== id), auto: s.auto.filter(x => x !== id), open };
    if (old) return { goals: s.goals.map(x => x === old ? id : x), auto: s.auto.filter(x => x !== old), open };
    return s.goals.length >= this.MAX ? null : { goals: [...s.goals, id], auto: s.auto, open };
  },
};

const TrainPlans = {
  file: fileSig('train-plan.json', null), wishes: fileSig('train-prefs.json', null),
  /** '' = nichts, 'plan' = ganzer Plan, sonst 'ab.tag' */
  busy: sig(''), error: sig(''),
  plan() { const f = this.file(); if (f !== this._f) { this._f = f; this._p = trainPlan(f); } return this._p || null; },
  peek() { return untrack(() => this.plan()); },
  prefs() { return { ...TRAIN_PREFS, ...this.wishes() }; },
  set(o) { this.wishes({ ...TRAIN_PREFS, ...this.wishes.peek(), ...o }); },
  flip(k, x) { const l = untrack(() => this.prefs())[k]; this.set({ [k]: l.includes(x) ? l.filter(y => y !== x) : [...l, x] }); },

  goal(id) { const l = TRAIN_GOALS.flatMap(g => g[1]); return l.find(g => g[0] === id) || l[0]; },
  /** Gewählte Ziele, leer heißt: von allem etwas. Hat eine ältere Fassung nur goal geändert, zählt das. */
  goals(p = this.prefs(), age = profile.peek().age) {
    const ok = id => TRAIN_GOALS.some(g => g[1].some(x => x[0] === id && age >= (x[3] || 0))), l = [...new Set(Array.isArray(p.goals) ? p.goals : [])];
    return (l.length && l[0] === p.goal ? l : p.goal === 'fit' ? [] : [p.goal]).filter(ok).slice(0, GoalPick.MAX);
  },
  setGoals(l) { this.set({ goal: l[0] || 'fit', goals: l }); },
  goalNames() { return this.goals().map(id => this.goal(id)[1]).join(' + ') || 'Von allem etwas'; },
  method: id => TRAIN_METHODS.find(m => m[0] === id),
  name: (list, id) => TRAIN[list].find(x => x[0] === id)?.[1] || '',
  methodName(b) { return { warm: 'Aufwärmen', cool: 'Ausklang' }[b.phase] || this.method(b.method)?.[1] || ''; },
  methodAbout(b) { return b.phase === 'warm' ? 'Locker starten, Puls und Gelenke wecken.' : this.method(b.method)?.[2] || ''; },
  /** Draußen mit GPS statt geführt in der App */
  gps: s => ['run', 'walk', 'bike'].includes(s.sport),
  methods: s => [...new Set([s.cardio, ...s.blocks.filter(b => b.phase === 'main').map(b => b.method)])].filter(Boolean),

  // ---- KI (Server-Funktion „coach-training“, nur angemeldet und mit Zustimmung)
  async ask(mode, o) {
    if (!Cloud.me) throw new CloudError('Für den KI-Trainingsplan bitte zuerst unter Mehr › Konto anmelden.');
    const r = await Cloud.request('/functions/v1/coach-training', 'POST', { mode, prefs: untrack(() => { const p = this.prefs(), goals = this.goals(p); return { ...p, goal: goals[0] || 'fit', goals, age: profile.peek().age }; }), ...o }); if (r?.error) throw new CloudError(typeof r.error === 'string' ? r.error : 'Keine Antwort'); return r || {};
  },
  /** Löst mit true auf, wenn es geklappt hat. Das Tageslimit zeigt schon ein eigenes Fenster. */
  async run(what, f) { if (this.busy.peek()) return false; this.busy(what); this.error(''); try { await f(); return true; } catch (e) { this.error(!(e instanceof CloudError) ? 'Der Plan ließ sich nicht lesen. Bitte noch einmal versuchen.' : e.code === 429 ? '' : e.message); return false; } finally { this.busy(''); } },
  /** Neuer Plan ab `start`. Der alte bleibt stehen, bis der neue da ist. */
  create(start) {
    return this.run('plan', async () => {
      const weeks = untrack(() => this.prefs()).weeks, last = [...new Set((this.peek()?.sessions || []).map(s => s.title))].slice(0, 14), r = await this.ask('plan', { context: coachContext(), last });
      if (!r.sessions?.length) throw new CloudError('Die KI hat keinen Plan geliefert. Bitte noch einmal versuchen.');
      // Wie anstrengend es sein darf, weiß die App schon vom letzten Plan
      this.file({ id: Math.trunc(Date.now() / 1000), start: Day.start(start), weeks, note: r.note || '', sessions: r.sessions.map(trainSession), adj: this.peek()?.adj || {} }); Plans.start(untrack(() => this.training()));
    });
  },
  /** Eine Einheit gegen eine andere tauschen, sie gilt in allen Wochen mit demselben Buchstaben */
  swap(s) {
    const same = x => x.ab === s.ab && x.day === s.day;
    return this.run(`${s.ab}.${s.day}`, async () => {
      const p = this.peek(), r = await this.ask('swap', { day: s.day, old: s.title, have: p.sessions.filter(x => x.ab === s.ab && x.day !== s.day).map(x => x.title) }), now = this.peek();
      if (!r.session?.title) throw new CloudError('Die KI hat keine Einheit geliefert. Bitte noch einmal versuchen.'); if (now?.id === p.id) this.file({ ...now, sessions: now.sessions.map(x => same(x) ? { ...trainSession(r.session), ab: s.ab, day: s.day } : x) });
    });
  },

  /** Eigene Änderung: f macht aus der alten Einheit eine neue, sie gilt in allen Wochen mit demselben Buchstaben */
  edit(ab, day, f) { const p = this.peek(); if (p) this.file({ ...p, sessions: p.sessions.map(x => x.ab === ab && x.day === day ? f(x) : x) }); },

  // ---- Kalender: Woche 1 beginnt am Starttag, egal an welchem Wochentag
  date: (p, week, day) => Day.add(p.start, week * 7 + (day - Day.wd(p.start) + 7) % 7),
  over: (p, now = Date.now()) => Day.start(now) > Day.add(p.start, p.weeks * 7 - 1),
  /** Laufende Woche, vor dem Start die erste, danach die letzte */
  weekNow: (p, now = Date.now()) => clamp(Math.floor(Day.between(p.start, now) / 7), 0, p.weeks - 1),
  sessions(p, week) { const ab = TrainRules.ab(p, week); return p.sessions.filter(s => s.ab === ab).sort((a, b) => this.date(p, week, a.day) - this.date(p, week, b.day)); },
  session(p, week, day) { return this.sessions(p, week).find(s => s.day === day) || null; },
  key: (p, week, day) => `kt${p.id}.${week}.${day}`,
  adj: (p, s) => p.adj[s.area] || 0,
  /** Rückmeldung nach der Einheit merken: -3 viel leichter bis 3 viel schwerer, je Bereich */
  rate(s, v) { const p = this.peek(); if (p) this.file({ ...p, adj: { ...p.adj, [s.area]: clamp(v, -3, 3) } }); },
  steps(p, s, week, light = false) { return TrainRules.steps(s, week, p.weeks, this.adj(p, s), light); },
  iv(p, s, week, light = false) { return TrainRules.iv(s, week, p.weeks, this.adj(p, s), light); },
  /** Dauer; draußen zählt nur die Ausdauer, das Dehnen danach kommt extra */
  minutes(p, s, week, light) { return TrainRules.minutes(this.steps(p, s, week, light).filter(x => !this.gps(s) || x.kind === 'cardio')); },
  /** Gewählte Methoden, die in keiner Einheit vorkommen */
  missing(p, q) { const have = new Set(p.sessions.flatMap(s => this.methods(s))); return TRAIN_METHODS.filter(m => q.methods.includes(m[0]) && !have.has(m[0])).map(m => m[1]); },

  // ---- Als normaler Plan für Startseite, Coach und Menü
  training() { const p = this.plan(); if (!p) return null; if (this._for !== p) { this._for = p; this._t = { id: 'kt', name: 'KI-Trainingsplan', goal: p.note, weeks: p.weeks, sessions: Array.from({ length: p.weeks }, (_, w) => this.sessions(p, w).map(s => this.planSession(p, s, w))).flat() }; } return this._t; },
  planSession(p, s, week, light = false) { return { id: this.key(p, week, s.day), week: week + 1, title: s.title, detail: s.why, kind: 'guided', at: week, day: s.day, date: this.date(p, week, s.day), ...(this.gps(s) ? { sport: this.sport(s), iv: this.iv(p, s, week, light).map(x => [x.label, x.secs]) } : {}) }; },
  /** Heute dran, sonst die nächste. Sind nur noch alte offen, die erste davon. */
  next(l, done, now = Date.now()) { const open = l.filter(x => !done.includes(x.id)); return open.find(x => x.date >= Day.start(now)) || open[0] || null; },
  /** Sportart, unter der die Einheit in den Trainings steht */
  sport(s) {
    const c = { run: 'RUN', walk: 'WALK', bike: 'BIKE', swim: 'SWIM_POOL', treadmill: 'TREADMILL', ergo: 'ERGO', rower: 'ROW_MACHINE', cross: 'ELLIPTICAL', stepper: 'STEPPER' }[s.sport]; if (c) return c;
    const m = s.blocks.filter(b => b.phase === 'main').map(b => b.method), any = (...l) => m.some(x => l.includes(x));
    return any('sets', 'heavy', 'pyramid', 'superset', 'dropset', 'slow') ? 'GYM' : any('hiit', 'tabata', 'amrap', 'emom', 'circuit') ? 'HIIT' : any('yoga') ? 'YOGA' : any('pilates') ? 'PILATES' : any('iso') ? 'CALISTHENICS' : 'STRETCH';
  },
  /** Beispielplan für die Vorführung, wird nicht gespeichert */
  async demo() { try { const o = await (await fetch('data/trainingsplan-beispiel.json')).json(), t = Day.today(); if (this.peek()) return; this.wishes({ ...TRAIN_PREFS, ...o.prefs }); this.file({ ...o.plan, id: 1, start: Day.add(t, -7 - Day.wd(t)), adj: {} }); const p = this.training(); Plans.start(p); p.sessions.filter(x => x.date < t).forEach(x => Plans.complete(x)); } catch (e) { console.warn(e); } },
};

// ------------------------------------------------------------ Geführtes Training; läuft weiter, wenn man die Seite wechselt
/** Gezählt wird nach der Uhr, damit ein verspäteter Takt keine Sekunden verliert */
const TrainRun = {
  s: sig(null), t: null, last: 0, ms: 0, total: 0, kcal: 0, used: {},
  set(o) { this.s({ ...this.s.peek(), ...o }); },
  on() { return !!this.s()?.started; },
  is(k, extra = false) { const s = this.s(); return !!s?.started && s.key === k && s.extra === extra; },
  /** Beim Öffnen: läuft schon ein Training, geht dieses weiter, sonst neu vorbereiten. extra = nur das Dehnen nach dem GPS-Training. */
  prepare({ week, day, light = false, extra = false }) {
    const p = TrainPlans.peek(), s = this.s.peek(); if (s?.started || !p) return; const key = TrainPlans.key(p, week, day); if (s?.finished && s.key === key && s.extra === extra) return;
    const session = TrainPlans.session(p, week, day), steps = session ? TrainPlans.steps(p, session, week, light).filter(x => !extra || x.kind !== 'cardio') : []; Object.assign(this, { ms: 0, total: 0, kcal: 0, used: {} });
    this.s(steps.length ? { key, week, day, light, extra, plan: p, session, steps, i: 0, left: 0, kg: 0, laps: 0, sets: 0, running: false, started: false, finished: false, tooShort: false } : null); if (steps.length) this.enter(0);
  },
  enter(i, o) { const x = this.s.peek().steps[i]; this.ms = x.secs * 1000; this.set({ ...o, i, left: x.secs, kg: x.kg ? this.suggest(x) : 0, laps: 0 }); },
  suggest(x) {
    const before = this.used[x.ex], best = untrack(() => Lifts.best(x.ex)) || 0;
    if (x.hint === 'drop' && before != null) return Math.max(2.5, Math.round(before * .75 / 2.5) * 2.5); if (x.method !== 'pyramid' && before != null) return before;
    return best > 0 ? TrainRules.weight(best, x.reps) : before > 0 ? before + 2.5 : 0;
  },
  tick(now = Date.now()) {
    const s = this.s.peek(); if (!s?.running) return; const x = s.steps[s.i], dt = Math.max(0, now - this.last), spent = Math.min(dt, x.secs ? this.ms : 120e3); this.last = now;
    // War die Seite im Hintergrund, endet höchstens der laufende Schritt. Die übrige Zeit gilt als Pause.
    this.burn(x, spent); this.total += spent; if (dt - spent > 2000) { const r = Workouts.run.peek(); if (r) Workouts.run({ ...r, pausedMs: r.pausedMs + dt - spent }); }
    if (!x.secs) return; this.ms -= dt; if (this.ms <= 0) { const over = dt < 2000 ? -this.ms : 0, n = this.next(false, now); if (n?.secs) this.ms = Math.max(1000, this.ms - over); return; }
    const l = Math.ceil(this.ms / 1000); if (l !== s.left) { this.set({ left: l }); if (l === 3 && x.secs >= 15) say('Drei, zwei, eins'); }
  },
  burn(x, ms) { const met = x.kind === 'rest' ? 1.8 : x.kind === 'cardio' ? sport(TrainPlans.sport(this.s.peek().session)).met * (.6 + .13 * x.zone) : exercise(x.ex).met; this.kcal += met * 3.5 * profile.peek().weightKg / 200 / 60 * ms / 1000; },
  weigh(kg) { this.set({ kg }); }, lap(laps) { this.set({ laps }); },
  toggle(now = Date.now()) {
    const s = this.s.peek(), r = Workouts.run.peek(); if (!s || s.finished) return; clearInterval(this.t);
    if (s.running) { this.tick(now); if (!this.s.peek()?.running) return; this.set({ running: false }); Workouts.pause(true); return; }
    if (!s.started) { if (r || Run.s.peek().running) return toast('Es läuft schon ein Training. Beende es zuerst.'); Workouts.start(s.extra ? 'STRETCH' : TrainPlans.sport(s.session)); Workouts.busy(true); this.set({ started: true }); this.announce(); } else Workouts.pause(false);
    this.last = now; this.set({ running: true }); this.t = setInterval(() => this.tick(), 250);
  },
  /** Weiter zum nächsten Schritt, liefert ihn zurück. Ein geschaffter Satz mit Gewicht kommt ins Logbuch. */
  next(skip = false, now = Date.now()) {
    const s = this.s.peek(), x = s?.steps[s.i]; if (!x || s.finished) return null; let sets = s.sets; if (!skip && s.started && x.kg) { this.used[x.ex] = s.kg; if (s.kg > 0) { Lifts.add(x.ex, s.kg, x.reps); sets++; } }
    if (s.i + 1 >= s.steps.length) { this.set({ sets }); if (s.started) this.stop(true); return null; } this.last = now; this.enter(s.i + 1, { sets }); if (s.started) this.announce(); return this.s.peek().steps[s.i + 1];
  },
  title: x => x.hint === 'amrap' ? 'So viele Runden wie möglich' : x.kind === 'work' ? exercise(x.ex).name : x.label,
  /** Der nächste Schritt, der keine Pause ist */
  then(s) { return s.steps.slice(s.i + 1).find(x => x.kind !== 'rest') || null; },
  announce() {
    const s = this.s.peek(), x = s.steps[s.i], before = s.steps[s.i - 1], then = this.then(s), name = y => this.title(y) + ['', ', links', ', rechts'][y.side], amount = x.reps ? `${x.reps} Wiederholungen` : spokenTime(x.secs);
    try { if (speechSynthesis.pending) speechSynthesis.cancel(); } catch { } // wer schnell überspringt, hört nur den letzten Schritt
    // Beim kurzen Wechsel nur die nächste Übung nennen, sonst überholt die Stimme das Training
    if (x.kind === 'rest') { if (x.secs > 5) say(`Pause, ${amount}.` + (then ? ` Danach ${name(then)}.` : '')); else if (then) say(name(then)); } else say(before?.kind === 'rest' && before.secs <= 5 ? amount : `${name(x)}, ${amount}`);
  },
  stop(save) {
    clearInterval(this.t); const s = this.s.peek(); if (!s?.started) return; Workouts.busy(false); Workouts.step(); const r = Workouts.run.peek(), short = save && (this.total < 60e3 || !r || Workouts.secs(r) < 60);
    if (save && !short) { say('Geschafft. Stark!'); Workouts.stop(true, this.kcal); if (!s.extra) Plans.complete(TrainPlans.planSession(s.plan, s.session, s.week)); } else Workouts.stop(false); this.set({ running: false, started: false, finished: !!save, tooShort: short });
  },
  /** Fertig-Anzeige verlassen */
  close() { if (!this.s.peek()?.started) this.s(null); },
};
