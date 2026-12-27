/* Erster Start, Körperdaten und Kalorienziel (Android: ui/Start.kt, iPhone: App/Start.swift) */
'use strict';
const BODY_PRIVATE = 'Größe, Bewegung und Ziel bleiben in diesem Browser. Alter, Geschlecht und Gewicht verlassen ihn nur, wenn du die Sicherung oder den Coach erlaubst.';
/** Eingaben, solange sie noch nicht gespeichert sind */
function BodyDraft() {
  const b = Body.info.peek(), p = profile.peek(), plain = v => v == null ? '' : String(Math.round(v * 10) / 10).replace('.', ','), kg = untrack(() => Food.kg()), known = b.asked || p.age !== 35, before = Food.goals.peek().kcal;
  const d = { age: sig(known ? plain(p.age) : ''), cm: sig(plain(b.cm)), kg: sig(plain(kg ?? (b.asked ? p.weightKg : null))), sex: sig(b.male === true ? 1 : b.male === false ? 0 : b.asked ? 2 : -1), activity: sig(b.activity ?? -1), aim: sig(b.aim ?? 2), before };
  const val = () => ({ age: num(d.age()), cm: num(d.cm()), kg: num(d.kg()), male: [false, true][d.sex()] ?? null, activity: d.activity() < 0 ? null : d.activity(), aim: d.aim() > 1 ? null : d.aim() }), off = (s, a, b) => s().trim() && !(num(s()) >= a && num(s()) <= b);
  /** Was nicht stimmen kann; leere Felder sind erlaubt */
  d.problem = () => off(d.age, 10, 99) ? 'Das Alter bitte zwischen 10 und 99 Jahren eingeben.' : off(d.cm, 100, 230) ? 'Die Größe bitte in Zentimetern eingeben, zum Beispiel 175.' : off(d.kg, 30, 250) ? 'Das Gewicht bitte zwischen 30 und 250 kg eingeben.' : null;
  d.goal = () => { const v = val(); return d.problem() || [v.age, v.cm, v.kg, v.activity, v.aim].includes(null) ? null : Body.goal(v.age, v.cm, v.kg, v.male, v.activity, v.aim); };
  /* Ein selbst eingestelltes Ziel wird nicht ungefragt ersetzt */
  d.own = before !== 2200 && before !== untrack(d.goal)?.kcal; d.take = sig(!d.own);
  d.save = () => untrack(() => { if (!d.problem()) Body.save(val(), d.take() ? d.goal()?.kcal : null); });
  return d;
}
function BodyAbout(d) {
  const R = (l, unit, hint, s, max, digits) => { const f = Field(hint, { num: true, label: `${l} in ${unit}`, value: s.peek(), max, oninput: v => { if (digits && /\D/.test(v)) f.value = v = v.replace(/\D/g, ''); s(v); } }); if (digits) f.inputMode = 'numeric'; return h('label.numrow', h('span', l), f, h('small', unit)); };
  return Panel(R('Alter', 'Jahre', 'z. B. 42', d.age, 2, true), R('Größe', 'cm', 'z. B. 175', d.cm, 3, true), R('Gewicht', 'kg', 'z. B. 78', d.kg, 5), () => Btns(['Frau', 'Mann', 'Keine Angabe'].map((t, i) => Btn(t, () => d.sex(i), { active: d.sex() === i }))), () => d.problem() ? P(d.problem(), 'amber') : null);
}
function BodyAim(d) {
  const L = [['Wenig', 'Ich sitze meistens.'], ['Mittel', 'Ich bin oft auf den Beinen oder treibe ab und zu Sport.'], ['Viel', 'Ich arbeite körperlich oder treibe fast jeden Tag Sport.']];
  return [Panel(L2('Was möchtest du?'), h('div.aim', () => Btns(['Abnehmen', 'Halten', 'Zunehmen'].map((t, i) => Btn(t, () => d.aim(i - 1), { active: d.aim() === i - 1 })))), L2('Wie viel bewegst du dich?'), () => h('div.stack', { role: 'radiogroup', 'aria-label': 'Bewegung' }, L.map(([t, s], i) => { const on = d.activity() === i; return h('button.choice', { class: on ? 'on' : '', role: 'radio', 'aria-checked': String(on), onclick: () => d.activity(i), type: 'button' }, h('span', h('b', t), h('small', s)), h('i', on ? icon('check', 16) : null)); }))),
    () => { const g = d.goal(); return !g ? null : g.kcal == null ? Panel(P('Unter 18 rechnet DigiFit kein Kalorienziel aus, weil dein Körper noch wächst.')) : Panel(L2('Dein Kalorienziel am Tag'), h('b.acc.goalnum', nf(g.kcal) + ' kcal'), g.note === 'LIGHT' ? P('Für deine Größe wiegst du schon wenig. Deshalb rechnet DigiFit hier ohne Abnehmen.', 'amber') : null, P('Das ist ein Richtwert und keine ärztliche Empfehlung. Du kannst ihn jederzeit unter Essen › Ziele einstellen ändern.'), d.own ? Switch(`Mein bisheriges Ziel (${nf(d.before)} kcal) ersetzen`, d.take.peek(), v => d.take(v)) : null); }];
}
/** Körperdaten später eintragen oder ändern (aus „Ziele“ und „Training“) */
function BodyPage() {
  const d = BodyDraft(); return [P('Damit rechnet DigiFit deine Pulszonen und deinen Kalorienbedarf aus. Du kannst jedes Feld leer lassen.'), BodyAbout(d), BodyAim(d), () => Btn('Speichern', () => { d.save(); Nav.back(); toast('Gespeichert.'); }, { filled: true, disabled: !!d.problem() }), P(BODY_PRIVATE, 'dim')];
}
/** Einführung beim ersten Start */
const introDone = pref('intro', false);
function Intro() {
  overlay('full intro', close => {
    const i = sig(0), d = BodyDraft(), bt = Watch.supported(), T = (a, b) => [h('h1', a), b ? h('p', b) : null], tip = (ic, a, b) => h('div.tip', h('i.gic', { style: 'background:var(--accent);color:var(--on)' }, icon(ic, 20)), h('span', h('b', a), h('small', b)));
    const go = n => { i(n); box.closest('.over')?.scrollTo(0, 0); };
    /* Angaben auch dann behalten, wenn jemand danach überspringt */
    onOff(() => { d.save(); introDone(true); });
    const PG = [
      () => [h('div.introheart', HeartView({ style: Look.heart.peek() })), T('Willkommen bei DigiFit', 'Puls, Schlaf, Training und Essen an einem Ort, jetzt auch im Browser. Ein paar kurze Fragen, dann passt die App zu dir.'), Transfer.can() ? h('button.link', { type: 'button', onclick: () => dialog('Daten zurückholen', () => TransferLoad()) }, 'Daten aus einem anderen Browser holen') : null],
      () => [T('Über dich', 'Damit rechnet DigiFit deine Pulszonen und Kalorien richtig aus. Du kannst Felder leer lassen.'), BodyAbout(d), P(BODY_PRIVATE, 'dim')],
      () => [T('Dein Ziel', d.goal() ? '' : 'Daraus wird dein Kalorienziel für den Tag.'), BodyAim(d)],
      () => [T('So findest du dich zurecht'), Panel(tip('favorite', 'Das Herz unten', 'Bringt dich immer zurück zur Startseite.'), tip('search', 'Die Lupe oben', 'Findet jede Funktion, zum Beispiel „Blutdruck“.'), tip('edit', 'Symbol lange halten', 'So änderst du deine Startseite. Oder tippe oben auf den Stift.'), tip('help', 'Mehr › Anleitungen', 'Zeigt Schritt für Schritt, wie du Geräte und Apps verbindest.'))],
      () => [T('Wie soll DigiFit aussehen?', 'Du kannst das jederzeit unter Mehr › Aussehen ändern.'), () => Object.entries(DESIGNS).map(([k, [l]]) => Pill(l + (Look.design() === k ? '  ✓' : ''), () => Look.design(k), { filled: Look.design() === k })), Panel(Switch('Größere Schrift', Look.big.peek(), v => Look.big(v)), Switch('Mehr Kontrast', Look.contrast.peek(), v => Look.contrast(v)))],
      () => [h('i.introdot', icon('watch', 40)), T('Uhr verbinden', bt ? 'Leg die Uhr neben dieses Gerät und schalte Bluetooth ein. Dann wählst du sie in der Liste vom Browser aus.' : NO_BT), h('p', 'Keine Uhr da? DigiFit geht auch ohne: Essen, Trinken, GPS-Training und Pläne funktionieren trotzdem.')],
    ], last = PG.length - 1, box = h('div.introbody', () => { const p = PG[i()]; return untrack(p); });
    return h('div.overin', h('div.ohead', () => i() ? RoundBtn('arrow_back', 'Zurück', () => go(i.peek() - 1)) : null, h('i.sp'), () => i() < last ? h('button.link', { onclick: close, type: 'button' }, 'Überspringen') : null), box, h('div.dots', () => PG.map((_, n) => h('i', { class: n === i() ? 'on' : '' }))),
      () => i() < last ? Btn('Weiter', () => go(i.peek() + 1), { filled: true, disabled: i() === 1 && !!d.problem() }) : h('div.stack', bt ? Btn('Uhr jetzt verbinden', () => { close(); Guides.open('uhr'); Router.open('UHR'); Watch.connect(); }, { filled: true }) : null, Btn(bt ? 'Später, zur Startseite' : 'Los geht’s', () => { close(); Router.home(); }, { filled: !bt })));
  });
}
