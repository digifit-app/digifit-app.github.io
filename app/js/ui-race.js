/* Rennen gegen sich selbst: vor dem Start die Auswahl, unterwegs der Stand. Gerechnet wird in race.js */
'use strict';
const RACE_MODES = [['off', 'Aus'], ['last', 'Letztes Mal'], ['best', 'Bestzeit']];
const raceEven = gap => Math.abs(gap) < 3;
/** „12 s vorn“ */
const raceShort = v => raceEven(v.gap) ? 'gleichauf' : raceTime(Math.round(Math.abs(v.gap))) + (v.gap < 0 ? ' vorn' : ' zurück');
function RaceSetup() {
  const mode = Run.raceMode(), i = Math.max(0, RACE_MODES.findIndex(m => m[0] === mode));
  return Panel(Row(IconChip('timer', Hue.level, 36), h('b.t17.grow', 'Rennen gegen dich selbst')), Segmented(RACE_MODES.map(m => m[1]), i, n => Run.raceMode(RACE_MODES[n][0])),
    P(mode === 'off' ? 'Du trainierst ohne Vergleich mit früher.' : `Lauf oder fahr einfach los. Erkennt DigiFit eine Strecke von früher, siehst und hörst du, ob du vor oder hinter ${mode === 'best' ? 'deiner Bestzeit' : 'deinem letzten Mal'} liegst.`));
}
/** v: Stand aus RaceEngine.view, dazu mode */
function RaceLive(v) {
  if (!v.track) return Panel(L2('Rennen gegen dich selbst'), P({ none: 'Diese Strecke ist neu. Beim nächsten Mal trittst du hier gegen heute an.', lost: 'Du bist auf einer anderen Strecke, das Rennen ist zu Ende.' }[v.state] || 'Strecke wird erkannt. Das dauert etwa 250 Meter.'));
  const done = v.state === 'done', off = v.state === 'off', even = raceEven(v.gap), ahead = v.gap < 0, col = off ? 'dim' : even ? '' : ahead ? 'green' : 'amber', time = raceTime(Math.round(Math.abs(v.gap)));
  const head = h('b.racegap', { class: col }, even ? (done ? 'Genauso schnell' : 'Gleichauf') : time + (done ? (ahead ? ' schneller' : ' langsamer') : ahead ? ' vorn' : ' zurück'));
  if (done) return Panel(L2('Im Ziel'), head, P(`als am ${raceDay(v.day)}, auf ${nf(v.length / 1000, 2)} km`));
  const d = new Date(v.day), p2 = n => String(n).padStart(2, '0');
  return Panel(L2(`Gegen dich selbst vom ${p2(d.getDate())}.${p2(d.getMonth() + 1)}.`), head, RaceLane(v.meters, col, v.mode === 'best' ? 'Bestzeit' : 'Letztes Mal'),
    P(off ? 'Du bist neben der Strecke von damals.' : `${even ? '' : `${nf(Math.round(Math.abs(v.meters)))} Meter ${ahead ? 'Vorsprung' : 'Rückstand'}, `}noch ${nf((v.length - v.pos) / 1000, 1)} km bis ins Ziel`, 'dim'));
}
/** Zwei Punkte auf einer Bahn: du und dein früheres Ich. Rechts ist vorn, große Abstände werden gestaucht. */
function RaceLane(meters, col, rival) {
  const f = Math.sqrt(Math.min(400, Math.abs(meters)) / 400) * (meters < 0 ? 1 : -1), me = 50 + 44 * f, it = 50 - 44 * f, l = meters < 0 ? [rival, 'Du'] : ['Du', rival];
  return h('div.lane', { 'aria-hidden': 'true' }, h('div', h('s', { class: col, style: { left: Math.min(me, it) + '%', width: Math.abs(me - it) + '%' } }), h('i', { style: { left: it + '%' } }), h('i.me', { style: { left: me + '%' } })), h('p', l.map(t => h('span', { class: t === 'Du' ? 'acc' : '' }, t))));
}
/** Bei Intervallen gibt der Plan das Tempo vor, dann gibt es kein Rennen */
const RaceCard = (on, plan) => () => plan()?.iv?.length ? null : !on() ? RaceSetup() : Run.s().race ? RaceLive(Run.s().race) : null;
