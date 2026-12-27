/* Fluselo stupst an: höchstens eine Mitteilung am Tag, nur wenn sie gerade passt. Nie vorwurfsvoll, eine Pause ist immer in Ordnung.
   Regeln und Texte müssen auf Android (fitness/Nudge.kt), iPhone (Fitness/Nudge.swift) und hier gleich bleiben.
   Gemeinsame Testfälle: fluselo-anstupser/testfaelle.json im Projektordner. */
'use strict';
const Nudge = {
  /** Um diese Uhrzeit sieht Fluselo nach (einstellbar), um LATE noch einmal wegen des Schlafs */
  TIME: 1110, FIRST: 900, LAST: 1230, LATE: 1260, END: 1350,
  /**
   * Was passt gerade? null = Fluselo bleibt still.
   * d: minute (seit Mitternacht), steps (null = unbekannt), age (Minuten, die der Schrittstand alt ist), goal, train (Trainingsminuten heute),
   * streak (Tage in Folge mit Schrittziel, bis gestern), water und waterGoal (ml), sleep (Stunden oder null), week (Bewegung der letzten Tage, gestern zuerst, oder null),
   * training (läuft gerade), bedtime (Erinnerung an die Schlafenszeit ist an), day (Tag im Jahr), ago (je Art: Tage seit dem letzten Mal)
   */
  pick(d) {
    const ago = d.ago || {}, since = k => ago[k] ?? 999;
    if (d.training || Object.values(ago).some(n => n < 1)) return null;
    const short = d.sleep != null && d.sleep < 6;
    if (d.minute >= this.LATE && d.minute < this.END)
      return short && !d.bedtime && since('SCHLAF') >= 2 ? { kind: 'SCHLAF', page: 'BUDDY', title: 'Fluselo: Heute früher ins Bett?', body: `Letzte Nacht waren es nur ${nf(Math.floor(d.sleep * 10) / 10, 1)} Stunden. Ich mache auch bald die Augen zu.` } : null;
    if (d.minute < this.FIRST || d.minute >= this.LATE) return null;
    // Ein Schrittstand, der älter als 3 Stunden ist, sagt nichts mehr über heute
    const known = d.steps != null && d.steps > 0 && d.age != null && d.age <= 180, left = known ? d.goal - d.steps : 0;
    if (left > 0) {
      const s = Math.ceil(left / 100) * 100, n = nf(s), m = s / 100, walk = m < 5 ? 'keine 5 Minuten' : `etwa ${m} Minuten`, now = d.age <= 10, maybe = `Vorhin fehlten noch rund ${n} Schritte`;
      if (d.streak >= 3 && left * 2 <= d.goal && left <= 5000) {
        const rest = short || d.train >= 30 ? ' Brauchst du eine Pause, ist das auch in Ordnung.' : '';
        return now ? { kind: 'SERIE', page: 'BUDDY', title: `Fluselo: Noch ${n} Schritte`, body: `Dein Schrittziel hast du ${d.streak} Tage in Folge geschafft. ${walk[0].toUpperCase() + walk.slice(1)} gehen, und es sind ${d.streak + 1}.${rest}` }
          : { kind: 'SERIE', page: 'BUDDY', title: `Fluselo: ${d.streak} Tage in Folge`, body: `${maybe} bis zum Ziel. Vielleicht hast du sie schon? Sonst machen wir die ${d.streak + 1} zusammen voll.${rest}` };
      }
      // Wer schon trainiert hat, darf die Füße hochlegen
      if (left * 10 <= d.goal * 3 && left <= 3000 && d.train < 30)
        return now ? { kind: 'SCHRITTE', page: 'BUDDY', title: `Fluselo: Noch ${n} Schritte`, body: [`Das sind ${walk} zu Fuß, dann haben wir unser Ziel. Kommst du mit?`, `Eine Runde raus, ${walk}. Ich bin dabei!`, `Fast geschafft! Das sind ${walk}. Drehen wir noch eine kleine Runde?`][d.day % 3] }
          : { kind: 'SCHRITTE', page: 'BUDDY', title: 'Fluselo: Fast am Ziel', body: `${maybe}. Vielleicht hast du sie schon? Sonst drehen wir noch eine kleine Runde.` };
    }
    const ml = d.waterGoal - d.water;
    if (d.water > 0 && ml > 0 && ml <= 500)
      return { kind: 'WASSER', page: 'ERNAEHRUNG', title: ml <= 250 ? 'Fluselo: Noch ein Glas Wasser' : 'Fluselo: Noch zwei Gläser Wasser', body: 'Dann hast du dein Trinkziel für heute. Prost!' };
    // Mehrere gemütliche Tage: höchstens alle 3 Tage fragen und nicht nach einer kurzen Nacht. Tage ganz ohne Werte zählen nicht als gemütlich.
    const w = (d.week || []).slice(0, 3), calm = w.length === 3 && w.every(x => x < .3) && w.some(x => x > 0);
    if (known && d.age <= 120 && calm && !short && since('RUHIG') >= 3 && Math.max(d.steps / Math.max(1, d.goal), d.train / 30) < .3)
      return { kind: 'RUHIG', page: 'BUDDY', title: 'Fluselo: Nur 5 Minuten?', body: ['Ich würde mir gern kurz die Beine vertreten. Kommst du mit?', 'Die letzten Tage waren gemütlich. Eine kleine Runde tut uns beiden gut.', 'Einmal frische Luft schnappen? Danach machen wir es uns wieder gemütlich.'][d.day % 3] };
    return null;
  },
};

/** Sieht nach, solange DigiFit im Browser offen ist: zur eingestellten Uhrzeit und um 21 Uhr */
const Nudges = {
  POSE: { SERIE: 'fit', SCHRITTE: 'fit', WASSER: 'normal', RUHIG: 'traege', SCHLAF: 'muede' },
  /** sent: Art → wann zuletzt, checked: wann er zuletzt zur eingestellten Uhrzeit nachgesehen hat */
  s: fileSig('nudge.json', { sent: {}, checked: 0 }),
  // Wer die Hinweise schon einmal geändert hat, bei dem fehlen die neuen Felder
  on: () => Notes.s().nudge !== false, minute: () => Notes.s().nudgeMinute ?? Nudge.TIME,
  set(o) { Notes.s({ ...Notes.s.peek(), ...o }); this.arm(); },
  /** start: DigiFit wurde gerade geöffnet und Fluselo hat heute noch nicht nachgesehen, dann holt er es gleich nach */
  arm(start = false) {
    Timers.cancel('nudge'); Timers.cancel('nudgeLate'); if (!untrack(this.on)) return; const now = Date.now(), m = untrack(this.minute);
    const next = (id, m, soon) => { const at = d => Day.at(d, Math.trunc(m / 60), m % 60); let t = at(Day.today()); if (t <= now + 1000) t = soon ? now + 60e3 : at(Day.add(Day.today(), 1)); Timers.at(id, t, () => { this.look(id === 'nudge'); this.arm(); }); };
    next('nudge', m, start && Day.minute(now) < Nudge.LATE && !Day.same(this.s.peek().checked, now)); next('nudgeLate', Nudge.LATE);
  },
  async look(main, now = Date.now()) {
    this.s.reload(); if (main) this.s({ ...this.s.peek(), checked: now }); if (Watch.ui.peek().demo) return;
    const d = untrack(() => this.day(now)), n = Nudge.pick(d); if (!n) return; this.s({ ...this.s.peek(), sent: { ...this.s.peek().sent, [n.kind]: now } });
    Notes.post(n.title, n.body, 'nudge', 0, { open: n.page, pic: await this.pic(this.POSE[n.kind], Fluselo.move(d.steps || 0, d.goal, d.train)) });
  },
  day(now = Date.now()) {
    const f = Fluselo.day(), t = Day.start(now), at = Math.max(Watch.stepsAt, ...Watch.history().steps.filter(b => b.t >= t).map(b => b.t + (b.seconds || 0) * 1000));
    return {
      minute: Day.minute(now), steps: f.steps, age: at < t ? null : Math.max(0, Math.trunc((now - at) / 60e3)), goal: f.goal,
      // Eingetragenes Krafttraining hat keine Dauer, zählt hier aber als Training
      train: f.min || (Badges.has('WORKOUT', now) ? 30 : 0), streak: Badges.streak('STEPS'), water: Food.ml(now), waterGoal: Food.goals().waterMl, sleep: f.sleep, week: f.week,
      training: Workouts.active() || Run.s().running, bedtime: BedNote() && Pro.active(), day: Day.between(new Date(new Date(now).getFullYear(), 0, 1), now) + 1,
      ago: Object.fromEntries(Object.entries(this.s.peek().sent).map(([k, x]) => [k, Day.between(x, now)])),
    };
  },
  /** Standbild von Fluselo für die Mitteilung, ohne Bild geht es auch */
  async pic(pose, full) { await loadFluselo(); const b = FluseloBook.peek(); if (!b) return null; const c = h('canvas', { 'aria-hidden': 'true' }); c.width = 192; c.height = Math.round(192 * b.h / b.w); malFluselo(c.getContext('2d'), b, pose, 1, full, untrack(() => Fluselo.worn()), 192, true); return c; },
};
/** Schalter mit Uhrzeit, steht in den Einstellungen und auf Fluselos Seite */
const NudgeSwitch = (more = '') => [
  Switch('Fluselo stupst dich an', untrack(Nudges.on), v => Nudges.set({ nudge: v })), setHint('Höchstens einmal am Tag und nur, wenn es passt, zum Beispiel wenn abends noch 1.000 Schritte fehlen.' + more),
  showIf(Nudges.on, () => Stepper('Ungefähr um', Nudges.minute(), 'Uhr', v => Nudges.set({ nudgeMinute: v }), { min: Nudge.FIRST, max: Nudge.LAST, step: 30, fmt: clockOf })),
];
