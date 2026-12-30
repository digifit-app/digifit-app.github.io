/* Kurz-Trainings: Auswahl mit Fotos, Übersicht vor dem Start, Ablauf mit Film, Ansagen und Signaltönen. Regeln in uebungen.js (MiniRules).
   Läuft weiter, wenn man die Seite wechselt. Texte wie auf Android (ui/MiniScreens.kt) und iPhone (Fitness/MiniViews.swift). */
'use strict';
const MiniVoice = pref('miniVoice', true);
/** Kurzer Signalton. hoch = Start oder Ende eines Abschnitts */
const Beep = {
  c: null, on() { try { this.c ??= new (window.AudioContext || window.webkitAudioContext)(); this.c.resume?.(); } catch { } },
  play(high) { const c = this.c; if (!c) return; try { const o = c.createOscillator(), g = c.createGain(), t = c.currentTime, d = high ? .32 : .12; o.frequency.value = high ? 1175 : 784; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.32, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(c.destination); o.start(t); o.stop(t + d + .02); } catch { } },
};
const MiniRun = {
  /** own: falsch, wenn schon ein anderes Training läuft. Das wird vom Kurz-Training weder angehalten noch beendet. */
  s: sig(null), said: sig(''), t: null, own: false, ms: 0, last: 0, set(o) { this.s({ ...this.s.peek(), ...o }); }, sport: w => ({ dehnen: 'STRETCH', boxen: 'BOXING' })[w.cat] || (w.id === 'calm' ? 'STRETCH' : 'HIIT'),
  prepare(id) { const s = this.s.peek(); if (s?.id === id && (s.started || s.finished)) return; if (s?.started) this.stop(false); this.said(''); this.s({ id, i: 0, left: mini(id).steps[0][1], running: false, started: false, finished: false, kcal: 0 }); },
  speak(text) { if (!text) return; this.said(text); if (!MiniVoice.peek()) return; try { speechSynthesis.cancel(); } catch { } say(text); },
  cue() { const s = this.s.peek(); this.speak(MiniRules.cue(mini(s.id).steps, s.i, s.left, exercise)); },
  toggle(now = Date.now()) {
    const s = this.s.peek(); clearInterval(this.t); if (s.running) { this.set({ running: false }); if (this.own) Workouts.pause(true); return; } Beep.on();
    if (!s.started) { this.own = !Workouts.run.peek() && !Run.s.peek().running; if (this.own) Workouts.start(this.sport(mini(s.id))); Workouts.busy(true); this.ms = s.left * 1000; this.set({ running: true, started: true }); this.cue(); } else { if (this.own) Workouts.pause(false); this.set({ running: true }); }
    this.last = now; this.t = setInterval(() => this.tick(), 200);
  },
  tick(now = Date.now()) {
    const s = this.s.peek(); if (!s?.running) return; const w = mini(s.id), dt = Math.min(Math.max(0, now - this.last), Math.max(1000, this.ms)); this.last = now; this.ms -= dt;
    const kcal = s.kcal + exercise(w.steps[s.i][0]).met * 3.5 * profile.peek().weightKg / 200 / 60 * dt / 1000; if (this.ms <= 0) { this.set({ kcal }); return this.next(); }
    const left = Math.ceil(this.ms / 1000); if (left === s.left) return void (s.kcal = kcal); this.set({ left, kcal }); if (left <= 3 && MiniVoice.peek()) Beep.play(false); this.cue();
  },
  go(i) { const s = this.s.peek(), w = mini(s.id); this.ms = w.steps[i][1] * 1000; this.last = Date.now(); this.set({ i, left: w.steps[i][1] }); if (s.started) { if (MiniVoice.peek()) Beep.play(true); this.cue(); } },
  next() { const s = this.s.peek(); s.i + 1 >= mini(s.id).steps.length ? this.stop(true) : this.go(s.i + 1); },
  /** Zurück: erst an den Anfang der Übung, kurz nach dem Start zur Übung davor */
  back() { const s = this.s.peek(), w = mini(s.id); let i = s.i; if (w.steps[i][1] - s.left < 4 || w.steps[i][0] === 'rest') { i--; while (i > 0 && w.steps[i][0] === 'rest') i--; } this.go(Math.max(0, i)); },
  /** Überspringen: in der Pause geht es sofort los, sonst weiter zur nächsten Pause */
  skip() { this.next(); },
  /** done: bis zum Ende durchgezogen. Vorher beendet zählt nur die Zeit bis dahin (ab einer Minute). */
  stop(done) { clearInterval(this.t); const s = this.s.peek(); if (!s) return; if (!s.started) return this.set({ running: false }); Workouts.busy(Run.s.peek().running); this.set({ running: false, started: false, finished: done }); if (this.own) Workouts.stop(true, s.kcal); if (done) { this.speak('Geschafft. Stark!'); Plans.miniDone(s.id); } else try { speechSynthesis.cancel(); } catch { } }, close() { if (!this.s.peek()?.started) this.s(null); },
};
/** Kurz-Training als Karte mit Foto zum seitlichen Wischen */
const MiniCard = (m, onclick) => h('button.minicard', { type: 'button', onclick, 'aria-label': `${m.name}, ${m.minutes} Minuten, ${m.level}` }, ExPhoto(m.cover), h('span.mtags', h('i', m.minutes + ' min'), h('i', m.level)), h('b', m.name), h('small', m.goal));
const MiniCat = sig('');
/** Reihe mit allen Kurz-Trainings, oben nach Bereich gefiltert */
const MiniShelf = () => [h('div.chipscroll', { role: 'group', 'aria-label': 'Bereich' }, [['', 'Alle'], ...MINI_BEREICHE].map(([id, t]) => Toggle(t, () => MiniCat() === id, () => MiniCat(id)))), () => h('div.minirow', MINIS.filter(m => !MiniCat() || m.cat === MiniCat()).map(m => MiniCard(m, () => Nav.open('MINI', m.id))))];
function MiniPage(id) {
  const w = mini(id); if (!w) return P('Dieses Training gibt es nicht mehr.'); MiniRun.prepare(id); onOff(() => { if (MiniRun.s.peek()?.finished) MiniRun.close(); }); const S = MiniRun.s, mode = pick(() => S()?.finished ? 'fertig' : S()?.started ? 'los' : 'vor'), work = w.steps.filter(x => x[0] !== 'rest');
  const Intro = () => [h('div.minihero', ExPhoto(w.cover), h('div', h('h2', w.name), h('span.mtags', h('i', w.minutes + ' min'), h('i', w.level), h('i', w.place)))), P(w.about), Btn('Start', () => MiniRun.toggle(), { filled: true, icon: 'play' }), Switch('Ansagen und Töne', MiniVoice.peek(), v => MiniVoice(v)), Sect(`${work.length} Übungen`),
    Card({ class: 'list' }, work.map(([e, s]) => h('button.exrow', { type: 'button', onclick: () => Nav.open('UEBUNG', e) }, ExPic(e, true), h('div.grow', h('b', exercise(e).name), h('small', ExInfo.side(e) ? `${Math.floor(s / 2)} Sekunden je Seite` : `${s} Sekunden`)), icon('chevron_right', 20))))];
  const Live = () => {
    const at = pick(() => S()?.i ?? 0), sec = pick(() => S()?.left ?? 0), busy = pick(() => !!S()?.running);
    const Stage = () => { const i = at(), [ex, secs] = w.steps[i], rest = ex === 'rest', show = rest ? w.steps[i + 1]?.[0] || ex : ex, e = exercise(show); return untrack(() => {
      const second = pick(() => !rest && MiniRules.side([ex, secs], sec()) === 2); return [h('div.ministage', () => { const d = second(); return h('span.badge', rest ? (i ? 'Gleich' : 'Mach dich bereit') : ExInfo.side(ex) ? (d ? 'Zweite Seite' : 'Erste Seite') : `Übung ${w.steps.slice(0, i + 1).filter(x => x[0] !== 'rest').length} von ${work.length}`); }, rest ? h('div.exstage', ExPhoto(show)) : ExFilm(show, { mirror: second }), () => h('div.ring', GradientRing(sec() / secs, rest ? Hue.breath : Hue.steps, 92, 7, h('b', { 'aria-live': 'off' }, sec())))),
        h('div.center', h('h2', e.name), h('p.minicall.dim', () => { const t = MiniRun.said(); return t && t !== e.name && t !== 'Los' && !t.endsWith(': ' + e.name) ? t : rest ? e.how[0] : e.how[1] || e.how[0]; }))]; }); };
    return [h('div.minisegs', { 'aria-hidden': 'true' }, w.steps.map(([ex, s], n) => ex === 'rest' ? null : h('i', { style: { flex: s } }, null)).filter(Boolean)), Stage, () => Watch.live().bpm ? h('div.center', h('b.hot', Watch.live().bpm + ' BPM')) : null,
      h('div.minictl', h('button.round', { type: 'button', 'aria-label': 'Zurück', onclick: () => MiniRun.back() }, icon('skip_previous', 28)), () => Btn(busy() ? 'Pause' : 'Weiter', () => MiniRun.toggle(), { filled: true, icon: busy() ? 'pause' : 'play' }), h('button.round', { type: 'button', 'aria-label': 'Überspringen', onclick: () => MiniRun.skip() }, icon('skip_next', 28))),
      () => { const n = w.steps.slice(at() + (w.steps[at()][0] === 'rest' ? 2 : 1)).find(x => x[0] !== 'rest'); return n ? h('p.dim.center', 'Danach: ' + exercise(n[0]).name) : null; }, Switch('Ansagen und Töne', MiniVoice.peek(), v => { MiniVoice(v); if (!v) try { speechSynthesis.cancel(); } catch { } }),
      Btn('Beenden', async () => { if (!await ask('Training beenden?', 'Was du bis jetzt geschafft hast, wird gespeichert.', 'Beenden', { no: 'Weitermachen' })) return; MiniRun.stop(false); MiniRun.close(); Nav.back(); })];
  };
  const Done = () => { const more = MINIS.filter(m => m.id !== id && m.cat === (w.cat === 'dehnen' ? 'alltag' : 'dehnen')).slice(0, 3); return [h('div.center.done', h('h2.green', 'Geschafft!'), P(MiniRun.own && Workouts.info() || `${Math.trunc(S.peek().kcal)} kcal`), h('small.dim', `${work.length} Übungen in ${w.minutes} Minuten`), Btn('Fertig', () => Nav.back(), { filled: true })), Sect(w.cat === 'dehnen' ? 'Passt dazu' : 'Jetzt noch dehnen'), h('div.minirow', more.map(m => MiniCard(m, () => Nav.swap('MINI', m.id))))]; };
  const box = h('div.minipage', () => { const m = mode(); return untrack(m === 'fertig' ? Done : m === 'los' ? Live : Intro); });
  effect(() => { const s = S(); if (!s) return; const seg = box.querySelectorAll('.minisegs i'); let n = 0; w.steps.forEach(([ex, secs], i) => { if (ex === 'rest') return; seg[n++]?.style.setProperty('--f', i < s.i ? 1 : i > s.i ? 0 : 1 - s.left / secs); }); }); return box;
}
