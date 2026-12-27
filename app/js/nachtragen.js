/* Ein vergessenes Training von Hand nachtragen. Die Regeln in LateWorkout sind auf Android (fitness/LateWorkout.kt) und iPhone (Fitness/LateWorkout.swift) gleich. */
'use strict';
const LateWorkout = {
  /** Kürzer als eine Minute oder länger als ein Tag gibt es nicht */
  MINUTES: [1, 1440], KM: [0, 1000], KCAL: [1, 20000], PULSE: [30, 240],
  /** So alt darf ein Training sein, damit es noch in den Feed der Freunde kommt */
  FEED: 48 * H,
  /** Vorschlag für den Beginn: heute gerade fertig geworden, an anderen Tagen 18 Uhr */
  start(day, minutes, now) { if (!Day.same(day, now)) return Day.at(day, 18, 0); const five = 5 * 60000; return Math.max(Day.start(day), Math.floor((now - minutes * 60000) / five) * five); },
  /** Kalorien: mit Puls aus dem Puls, sonst über den MET-Wert der Sportart */
  kcal(id, minutes, p, pulse = null) { const k = pulse ? Prof.kcal(pulse, p) * minutes : 0; return Math.round(k > 0 ? k : sport(id).met * p.weightKg * minutes / 60); },
  /** Sportarten, bei denen eine Strecke Sinn ergibt */
  hasDistance: id => !!sport(id).gps || ['TREADMILL', 'ERGO', 'ROW_MACHINE', 'ELLIPTICAL', 'SWIM_POOL'].includes(id),
  /** Was noch nicht stimmt, oder null */
  problem(start, minutes, now) {
    if (minutes == null || !(minutes >= this.MINUTES[0] && minutes <= this.MINUTES[1])) return `Gib eine Dauer zwischen 1 und ${this.MINUTES[1]} Minuten ein.`;
    return start + minutes * 60000 > now ? 'Dann wäre das Training jetzt noch nicht zu Ende. Wähl einen früheren Beginn oder eine kürzere Dauer.' : null;
  },
  /** Training, das sich mit dieser Zeit überschneidet */
  overlap: (list, start, end) => list.find(w => w.start < end && start < w.end) || null,
  /** Zwei Trainings dürfen nicht in derselben Sekunde beginnen, daran erkennt die App sie */
  freeStart(list, start) { let t = start; while (list.some(w => Math.trunc(w.start / 1000) === Math.trunc(t / 1000))) t += 1000; return t; },
  /** „1 Std. 30 Min.“ */
  length(minutes) { const h1 = Math.trunc(minutes / 60), m = minutes % 60; return [h1 ? h1 + ' Std.' : '', m || !h1 ? m + ' Min.' : ''].filter(Boolean).join(' '); },
};
/** Tag in Worten: heute, gestern, sonst Wochentag mit Datum (und Jahr, wenn es ein anderes ist) */
const dayWords = (t, now = Date.now()) => { const n = Day.between(t, now); return n === 0 ? 'heute' : n === 1 ? 'gestern' : dt(t, { weekday: 'long', day: 'numeric', month: 'long', ...(new Date(t).getFullYear() === new Date(now).getFullYear() ? {} : { year: 'numeric' }) }); };

/** Was schon eingetippt ist. Bleibt eine halbe Stunde, damit nichts weg ist, wenn man zwischendurch eine Sportart sucht. */
const LateDraft = {
  d: null, at: 0,
  get() {
    if (!this.d || Date.now() - this.at > 30 * 60000) { const recent = untrack(() => Workouts.recent(4)); this.d = { recent, sport: sig(recent[0]), day: sig(Day.today()), clock: sig(null), length: sig('45'), km: sig(''), pulse: sig(''), kcal: sig('') }; }
    this.at = Date.now(); return this.d;
  },
  clear() { this.d = null; },
};
function LatePage() {
  const d = LateDraft.get(), now = sig(Date.now()), other = sig(Day.between(d.day.peek(), Date.now()) > 1), whole = v => { const s = String(v).trim(); return /^\d+$/.test(s) ? +s : null; };
  const today = sig(Day.today()); every(30000, () => { now(Date.now()); today(Day.today()); }); effect(() => { Object.values(d).forEach(s => typeof s === 'function' && s()); LateDraft.at = Date.now(); });
  /** Alles zusammen: Zeiten, Schätzung und was noch fehlt */
  const all = () => {
    const id = d.sport(), day = d.day(), t = now(), minutes = whole(d.length()), clock = d.clock(), start = clock == null ? LateWorkout.start(day, clamp(minutes ?? 45, ...LateWorkout.MINUTES), t) : Day.at(day, Math.trunc(clock / 60), clock % 60);
    const far = LateWorkout.hasDistance(id) ? d.km().trim() : '', km = /^\d+([.,]\d+)?$/.test(far) ? num(far) : null, pulse = whole(d.pulse()), kcal = whole(d.kcal()), out = (v, [a, b]) => v == null || v < a || v > b;
    const problem = LateWorkout.problem(start, minutes, t) || (far && out(km, LateWorkout.KM) ? 'Die Strecke passt nicht. Beispiel: 7,5' : d.kcal().trim() && out(kcal, LateWorkout.KCAL) ? 'Die Kalorien passen nicht. Beispiel: 320' : d.pulse().trim() && out(pulse, LateWorkout.PULSE) ? `Der Puls passt nicht. Er liegt zwischen ${LateWorkout.PULSE.join(' und ')}.` : null);
    return { id, day, minutes, start, end: start + (minutes || 0) * 60000, km, pulse, kcal, problem, guess: LateWorkout.kcal(id, clamp(minutes || 0, 0, LateWorkout.MINUTES[1]), profile(), out(pulse, LateWorkout.PULSE) ? null : pulse) };
  };
  const save = a => {
    const w = { ...Workouts.make(LateWorkout.freeStart(Workouts.list.peek(), a.start), 0, a.id, a.kcal ?? a.guess, [], [0, 0, 0, 0, 0], [], (a.km || 0) * 1000), avgHr: a.pulse || 0, manual: true }; w.end = w.start + a.minutes * 60000;
    Workouts.addLate(w); LateDraft.clear(); Nav.back(); undoable(`Eingetragen: ${sport(a.id).label}, ${dayWords(a.day)}, ${LateWorkout.length(a.minutes)}`, () => Workouts.remove(w));
  };
  const go = async () => {
    now(Date.now()); const a = untrack(all); if (a.problem) return; const twin = LateWorkout.overlap(Workouts.list.peek(), a.start, a.end);
    if (!twin || await ask('Hier steht schon ein Training', `${sport(twin.sport).label}, ${dayWords(twin.start)} um ${fTime(twin.start)} Uhr, ${LateWorkout.length(Math.max(1, durMin(twin)))}. Soll das neue trotzdem dazu?`, 'Trotzdem eintragen')) save(a);
  };
  const digits = (s, max, comma) => e => { const v = e.target.value.replace(comma ? /[^\d.,]/g : /\D/g, '').slice(0, max); if (v !== e.target.value) e.target.value = v; s(v); };
  const minutes = h('input.field', { type: 'text', inputmode: 'numeric', 'aria-label': 'Dauer in Minuten', placeholder: '45', oninput: digits(d.length, 4) }); effect(() => { if (minutes.value !== d.length()) minutes.value = d.length(); });
  const begin = h('input.field', { type: 'time', 'aria-label': 'Beginn', oninput: () => { const [a, b] = begin.value.split(':').map(Number); if (begin.value && isFinite(a) && isFinite(b)) d.clock(a * 60 + b); } }); effect(() => { const v = fTime(all().start); if (begin.value !== v && begin !== document.activeElement) begin.value = v; });
  const step = n => d.length(String(clamp((whole(d.length.peek()) || 0) + n, 5, LateWorkout.MINUTES[1])));
  const extra = (title, s, unit, hint, max, comma) => { const i = h('input.field', { type: 'text', inputmode: comma ? 'decimal' : 'numeric', 'aria-label': `${title} in ${unit}`, value: s.peek(), oninput: digits(s, max, comma) }); effect(() => i.setAttribute('placeholder', hint())); return h('div.numrow', h('span', title), i, h('small', unit)); };
  return [P('Uhr vergessen oder ohne Handy trainiert? Sportart, Tag und Dauer reichen, dann zählt das Training überall mit.'),
    Sect('Was hast du gemacht?'), () => { const id = d.sport(), l = d.recent.includes(id) ? d.recent : [id, ...d.recent.slice(0, -1)]; return h('div.stiles', l.map(x => SportIconTile(x, x === id, d.sport))); }, Btn(`Alle ${Object.keys(SPORTS).length} Sportarten`, () => Nav.open('SPORTPICK', { late: d.sport }), { icon: 'grid_view' }),
    Sect('Wann?'), Panel(() => { const n = Day.between(d.day(), today()); return [Segmented(['Heute', 'Gestern', 'Anderer Tag'], other() || n > 1 ? 2 : n, i => { other(i === 2); if (i < 2) d.day(Day.add(Day.today(), -i)); else if (Day.between(d.day.peek(), Date.now()) < 2) d.day(Day.add(Day.today(), -2)); }), other() || n > 1 ? DateBtn(cap1(dayWords(d.day())), Day.key(d.day()), v => { const t = Day.start(new Date(v + 'T00:00')); if (t <= Date.now()) d.day(t); }, { max: Day.key(today()), label: 'Tag wählen' }) : null]; },
      Row(h('div.grow', h('b', 'Beginn'), h('small.dim', 'Ungefähr reicht')), begin)),
    Sect('Wie lange?'), Panel(h('div.latelen', h('button.btn', { type: 'button', 'aria-label': '5 Minuten weniger', onclick: () => step(-5) }, '−'), minutes, h('span', 'Minuten'), h('button.btn', { type: 'button', 'aria-label': '5 Minuten mehr', onclick: () => step(5) }, '+')), () => Btns([20, 30, 45, 60, 90].map(m => Btn(String(m), () => d.length(String(m)), { active: d.length() === String(m), aria: m + ' Minuten' })))),
    Sect('Weißt du noch mehr?'), Panel(P('Alles freiwillig. Ohne Angabe schätzt die App die Kalorien.', 'dim'), () => LateWorkout.hasDistance(d.sport()) ? untrack(() => extra('Strecke', d.km, 'km', () => '–', 6, true)) : null, extra('Ø\u00a0Puls', d.pulse, 'BPM', () => '–', 3), extra('Kalorien', d.kcal, 'kcal', () => String(all().guess), 5)),
    h('div.latesum', { role: 'status' }, () => { const a = all(); return a.problem ? P(a.problem, 'amber') : [h('b', `${sport(a.id).label}, ${dayWords(a.start, now())} von ${fTime(a.start)} bis ${fTime(a.end)} Uhr`), P(`${LateWorkout.length(a.minutes)}, ${a.kcal == null ? 'etwa ' : ''}${nf(a.kcal ?? a.guess)} kcal`), !Pro.active() && a.start < now() - Pro.DAYS * DAY ? P(`Das Training liegt mehr als ${Pro.DAYS} Tage zurück. Es zählt mit, in der Liste siehst du es nur mit Pro.`, 'dim') : null]; }),
    () => Btn('Eintragen', go, { filled: true, disabled: !!all().problem })];
}
