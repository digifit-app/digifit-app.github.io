/* Übungs-Bibliothek mit Suche und Filter, eigene Änderungen am Trainingsplan. Texte wie in den Handy-Apps (ui/ExerciseLibraryScreens.kt, Fitness/ExerciseLibraryViews.swift). */
'use strict';
/** Suche und Filter bleiben stehen, wenn man eine Übung öffnet und zurückkommt */
const libState = (g = '') => ({ q: sig(''), g: sig(g), w: sig(''), n: sig(30) });
const LibAll = libState(), LibLift = libState();
/** Liste zum Suchen und Filtern. fits(id, Ort) sagt, was hineindarf; row(Übung, Ort) baut eine Zeile. */
function ExFinder(st, { fits = null, row }) {
  const box = SearchBox('Übung, Muskel oder Gerät suchen', v => { st.q(v); st.n(30); }); box.input.value = st.q.peek(); const where = ExLib.WHERE.filter(([w]) => ExLib.find('', '', w, fits).length), set = (s, v) => { s(v); st.n(30); };
  const sel = h('select.field', { 'aria-label': 'Gerät', onchange: e => set(st.w, e.target.value) }, h('option', { value: '' }, 'Mit und ohne Geräte'), where.map(([id, t]) => h('option', { value: id }, t))); sel.value = st.w.peek();
  return h('div.exfind', box, Picks('Muskelgruppe', [['', 'Alle'], ...EX_GRUPPEN], id => st.g() === id, id => set(st.g, st.g.peek() === id ? '' : id)), sel, () => {
    const l = ExLib.find(st.q(), st.g(), st.w(), fits), n = st.n(); if (!l.length) return P('Nichts gefunden. Nimm weniger Wörter oder einen anderen Filter.');
    return [h('small.dim', { role: 'status' }, l.length === 1 ? '1 Übung' : l.length + ' Übungen'), Card({ class: 'list' }, l.slice(0, n).map(x => row(x.ex, x.g))), l.length > n ? Btn('Mehr anzeigen', () => st.n(n + 60)) : null];
  });
}
const LibRow = tap => (e, g) => h('button.exrow', { onclick: () => tap(e.id), type: 'button' }, ExPic(e.id, true), h('div.grow', h('b', e.name), h('small', exUse(e)), g === 'body' || g === 'mob' ? null : h('small', ExLib.where(g))), icon('chevron_right', 20));
const ExercisesPage = () => [P(`${ExLib.all.length} Übungen, jede mit Bildern, Film und Anleitung.`), ExFinder(LibAll, { row: LibRow(id => Nav.open('UEBUNG', id)) })];
const ExercisePage = id => [TrainExercisePage(id), KiKnopf(id), Lifts.kind(id) === 'cardio' || ExInfo.groups(id).includes('kampf') || ExInfo.groups(id).includes('dehnen') || EX_MOB.some(e => e.id === id) || id === 'breath' ? null : () => Btn('Sätze eintragen', () => needPro('KRAFT', () => Nav.open('LIFT', id)), { active: true, icon: Pro.active() ? null : 'lock' }), id === 'breath' ? null : RecOf('lift:' + id + ':', id)];

// ------------------------------------------------------------ Einheit anpassen
/** Knöpfe ändern den Plan sofort. Neu gebaut wird die Seite nur, wenn sich die Übungen ändern, sonst verlöre der Finger seinen Knopf. */
function TrainEditPage({ week, day }) {
  const p0 = TrainPlans.peek(), s0 = p0 && TrainPlans.session(p0, week, day); if (!s0) return P('Diese Einheit gibt es im neuen Plan nicht mehr.');
  const find = p => p?.id === p0.id ? p.sessions.find(x => x.ab === s0.ab && x.day === day) : null, now = () => find(TrainPlans.plan()), peek = () => untrack(now), open = sig(''), edit = f => TrainPlans.edit(s0.ab, day, f);
  const shape = pick(() => { const s = now(); return s ? JSON.stringify(s.blocks.map(b => [b.method, ...b.items.map(i => i.ex)])) : ''; });
  const value = (bi, ii) => { const b = now()?.blocks[bi], i = b?.items[ii]; if (!i) return ''; const a = TrainEdit.amount(b, i); return a === 'reps' ? `${i.reps} ×` : a === 'secs' ? `${i.secs} s` : b.method === 'pyramid' ? '12, 10, 8, 6' : `${i.secs} s`; };
  const Item = (b, bi, i, ii) => {
    const e = exercise(i.ex), key = bi + '.' + ii, a = TrainEdit.amount(b, i); return [h('button.exrow', { onclick: () => open(open.peek() === key ? '' : key), type: 'button', 'aria-expanded': () => String(open() === key) }, ExPic(e.id, true), h('div.grow', h('b', e.name), h('small', exUse(e))), h('span.amt', () => value(bi, ii)), icon('chevron_right', 20)),
      () => open() !== key ? null : untrack(() => { const c = peek().blocks[bi].items[ii]; return h('div.exedit', a === 'reps' ? Stepper('Wiederholungen', c.reps, '', v => edit(s => TrainEdit.setAmount(s, bi, ii, v)), { min: 1, max: 50 }) : a === 'secs' ? Stepper('Dauer', c.secs, 's', v => edit(s => TrainEdit.setAmount(s, bi, ii, v)), { min: 5, max: 600, step: 5 }) : null,
        Btns(Btn('Tauschen', () => Nav.open('TRAINPICK', { week, day, bi, ii })), Btn('So geht’s', () => Nav.open('TRAINEX', e.id))), Btns(ii ? Btn('Nach oben', () => { open(bi + '.' + (ii - 1)); edit(s => TrainEdit.up(s, bi, ii)); }) : null, TrainEdit.canRemove(peek()) ? Btn('Entfernen', () => { const old = peek(); open(''); edit(s => TrainEdit.remove(s, bi, ii)); undoable(`${e.name} entfernt.`, () => edit(() => old)); }) : null)); })];
  };
  const Block = (b, bi) => { const r = TrainEdit.rounds(b); return Panel(h('b.t17', TrainPlans.methodName(b)), r ? Stepper(r[0], b.rounds, '', v => edit(s => TrainEdit.setRounds(s, bi, v)), { min: r[1], max: r[2] }) : null, TrainEdit.hasRest(b) ? Stepper('Pause', b.rest, 's', v => edit(s => TrainEdit.setRest(s, bi, v)), { max: 300, step: 15 }) : null, h('div', b.items.map((i, ii) => Item(b, bi, i, ii))), b.items.length < TrainEdit.MAX ? Btn('Übung hinzufügen', () => Nav.open('TRAINPICK', { week, day, bi }), { icon: 'add' }) : null); };
  return [h('h2', s0.title), P(p0.weeks > 1 ? 'Deine Änderungen gelten sofort und in allen Wochen mit dieser Einheit. Die Zahlen sind der Ausgangswert, die App steigert sie von Woche zu Woche.' : 'Deine Änderungen gelten sofort.'), () => shape() ? untrack(() => peek().blocks.map(Block)) : P('Diese Einheit gibt es im neuen Plan nicht mehr.')];
}
/** Übung für den Plan aussuchen: ii = tauschen, ohne ii = dazunehmen */
function TrainPickPage({ week, day, bi, ii }) {
  const p = TrainPlans.peek(), s = p && TrainPlans.session(p, week, day), b = s?.blocks[bi]; if (!b || ii != null && !b.items[ii]) return P('Diese Einheit gibt es im neuen Plan nicht mehr.');
  const old = ii == null ? null : b.items[ii].ex, have = b.items.map(i => i.ex), st = libState(old ? ExInfo.groups(old)[0] || '' : '');
  return [old ? P(`Statt ${exercise(old).name}. Vorgewählt sind Übungen für dieselben Muskeln.`) : null, ExFinder(st, { fits: id => TrainEdit.fits(b, id) && !have.includes(id), row: LibRow(id => { TrainPlans.edit(s.ab, day, x => ii == null ? TrainEdit.add(x, bi, id) : TrainEdit.replace(x, bi, ii, id)); toast(old ? 'Übung getauscht.' : 'Übung hinzugefügt.'); Nav.back(); }) })];
}
