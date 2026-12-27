/* Farben und gemeinsame Bausteine wie in Android (ui/Visuals.kt) */
'use strict';
/** Feste Farbe je Messwert: Schritte sind überall orange, Wasser überall blau. So erkennt man Werte, ohne zu lesen. */
const Hue = { pulse: '#FF375F', steps: '#FF6B3D', training: '#8B6CFF', water: '#22A7F2', food: '#34B84A', sleep: '#6E6BFF', calories: '#FF5E3A', oxygen: '#1FB3C9', pressure: '#E0457B', breath: '#1DB8A0', stress: '#B45CF0', distance: '#22B573', battery: '#34B84A', level: '#F2A81D', day: '#FF9F0A', weight: '#5B7BA6', protein: '#FF4F9A', carbs: '#FFB02E', fat: '#7C6BFF' };
const techy = () => Look.design.peek() === 'CYBER';
/** In Cyber trägt alles die Akzentfarbe */
const hue = c => techy() ? 'var(--accent)' : c, lighter = c => `color-mix(in srgb, ${c} 66%, #fff)`;
const MEAL_LOOK = { BREAKFAST: ['wb_sunny', '#FFA62B'], LUNCH: ['restaurant', Hue.food], DINNER: ['bedtime', Hue.sleep], SNACK: ['apple', Hue.pulse] };
function svgEl(tag, attrs = {}, ...kids) { const e = document.createElementNS(SVGNS, tag); for (const k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]); e.append(...kids.filter(Boolean)); return e; }
/** Kleines farbiges Symbol vor einem Wert oder Titel */
const IconChip = (ic, color, size = 30) => h('i.ichip', { style: { '--c': hue(color), width: size + 'px', height: size + 'px' } }, icon(ic, Math.round(size * .6)));
// ------------------------------------------------------------ Ringe
let _gid = 0;
const gradient = (color, attrs) => { const id = 'g' + ++_gid; return [id, svgEl('linearGradient', { id, ...attrs }, svgEl('stop', { offset: 0, style: `stop-color:${lighter(color)}` }), svgEl('stop', { offset: 1, style: `stop-color:${color}` }))]; };
/** Herz als offene Linie: beginnt in der Kerbe oben und läuft im Uhrzeigersinn. i = 0 außen, 1, 2 innen. */
function heartPath(i, s) { const k = 1 - .3 * i, top = .24 + .095 * i, p = (x, y) => `${(((x - .5) * k + .5) * s).toFixed(2)},${(((y - .24) * k + top) * s).toFixed(2)}`; return `M${p(.5, .24)}C${p(.58, .05)} ${p(.8, 0)} ${p(.91, .14)}C${p(1.04, .31)} ${p(.96, .5)} ${p(.5, .92)}C${p(.04, .5)} ${p(-.04, .31)} ${p(.09, .14)}C${p(.2, 0)} ${p(.42, .05)} ${p(.5, .24)}`; }
/** Das Zeichen von DigiFit als Tagesziel: bis zu drei Herzen ineinander, die sich mit Schritten, Training und Wasser füllen. goals: [Name, Wert, Anteil, Farbe] */
function HeartRings(goals, cls = '') {
  const s = 100, w = s * .068, line = (i, o) => svgEl('path', { d: heartPath(i, s), fill: 'none', 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', pathLength: 1, ...o }), out = svgEl('svg', { viewBox: '-5 -3 110 104', class: 'hrings ' + cls, role: 'img', 'aria-label': goals.map(g => `${g[0]} ${Math.trunc(g[2] * 100)} Prozent`).join(', ') });
  goals.slice(0, 3).forEach(([, , f, c], i) => { const [id, g] = gradient(c, { x1: .4, y1: 0, x2: .7, y2: 1 }), v = clamp(f || 0, 0, 1); out.append(svgEl('defs', {}, g), line(i, { style: `stroke:${c};opacity:.2` })); if (v > .005) out.append(line(i, { stroke: `url(#${id})`, class: 'draw', 'stroke-dasharray': `${v} 2` })); }); return out;
}
/** Zeile neben den Herz-Ringen: Farbpunkt, Name, Wert */
const GoalLine = ([label, value, , color]) => h('div.goalline', h('i', { style: { background: `linear-gradient(${lighter(color)},${color})` } }), h('span', h('small', label), h('b', value)));
/** Runder Fortschritt mit Farbverlauf, in der Mitte freier Inhalt */
function GradientRing(f, color, size = 112, width = 12, ...kids) {
  const r = (size - width) / 2, c = size / 2, [id, g] = gradient(color, { x1: 0, y1: 0, x2: 1, y2: 1 }), v = clamp(f || 0, 0, 1), o = { cx: c, cy: c, r, fill: 'none', 'stroke-width': width };
  return h('div.gring', { style: { width: size + 'px', height: size + 'px' } }, svgEl('svg', { viewBox: `0 0 ${size} ${size}`, 'aria-hidden': 'true' }, svgEl('defs', {}, g), svgEl('circle', { ...o, style: `stroke:${color};opacity:.18` }), v > .002 ? svgEl('circle', { ...o, stroke: `url(#${id})`, 'stroke-linecap': 'round', pathLength: 1, 'stroke-dasharray': `${v} 2`, transform: `rotate(-90 ${c} ${c})`, class: 'draw' }) : null), h('div', kids));
}
// ------------------------------------------------------------ Wasser, Balken, Auswahl
/** Wasserstand mit sanften Wellen; füllt die Fläche von unten */
function WaterWaves(f, color = Hue.water) {
  f = clamp(f || 0, 0, 1); if (f < .001) return h('i.waves'); const top = f > .985 ? 0 : 3.5, d = (() => { let s = 'M0,20'; for (let x = 0; x <= 400; x += 10) s += `L${x},${(top + top * Math.sin(x / 200 * 2 * Math.PI)).toFixed(2)}`; return s + 'L400,20Z'; })(), wave = cls => h('span', { class: cls }, svgEl('svg', { viewBox: '0 0 400 20', preserveAspectRatio: 'none' }, svgEl('path', { d })), h('u'));
  return h('i.waves', { style: { '--c': color, '--h': f * 100 + '%' }, 'aria-hidden': 'true' }, wave('back'), wave('front'));
}
/** Kleine Balken ohne Beschriftung: der letzte Tag leuchtet */
const MiniBars = (vals, color, goal = 0) => { const mx = Math.max(...vals, goal, 1); return h('span.minibars', { style: { '--c': color, '--l': lighter(color) }, 'aria-hidden': 'true' }, vals.map((v, i) => h('i', { style: { height: v / mx * 100 + '%', opacity: v <= 0 ? .18 : i === vals.length - 1 ? 1 : .42 } }))); };
/** Auswahl nebeneinander wie in iOS: eine Leiste, der gewählte Teil liegt als Kapsel darauf. In Cyber bleiben es einzelne Knöpfe. list: Texte, sel: Stelle, lock: Stelle mit Schloss */
function Segmented(list, sel, pick, lock = -1) {
  return h('div.seg', { role: 'group', class: list.length === 4 ? 'four' : '', style: { '--n': list.length, '--i': sel } }, sel >= 0 ? h('i') : null, list.map((t, i) => h('button', { type: 'button', class: i === sel ? 'on' : '', 'aria-pressed': String(i === sel), onclick: () => pick(i) }, h('span', t), i === lock ? icon('lock', 14) : null)));
}
/** Auswahl zum Ankreuzen; color für „Vertrage ich nicht“ in Rot */
const Chip = (t, on, onclick, color) => h('button.chip', { type: 'button', role: 'checkbox', 'aria-checked': String(!!on), onclick, class: on ? 'on' : '', style: color ? { '--c': color } : null }, t);
const ChipRow = (...k) => h('div.chiprow', ...k);
/** Zeile zum Abhaken. note: zweite, kleinere Zeile. strike: Erledigtes durchstreichen, bei einer Auswahl nicht. */
function CheckRow(name, amount, done, onclick, { note = '', strike = true, remove } = {}) {
  return h('div.checkrow', { class: done && strike ? 'struck' : '' }, h('button.cr', { type: 'button', role: 'checkbox', 'aria-checked': String(!!done), onclick }, h('i', { class: done ? 'on' : '' }, done ? icon('check', 16) : null), h('span.grow', h('span.crn', name), note ? h('small', note) : null), amount ? h('span.cra', amount) : null), remove ? h('button.x', { type: 'button', 'aria-label': name + ' entfernen', onclick: remove }, icon('close', 18)) : null);
}
/** Zeile, die auf- und zuklappt: Symbol, kleine Zeile, Titel, Pfeil */
const FoldHead = (ic, color, title, sub, open, onclick, subFirst) => h('button.foldhead', { type: 'button', 'aria-expanded': String(!!open), onclick }, ic ? IconChip(ic, color, 38) : null, h('span.grow', subFirst ? h('small', sub) : null, h('b', title), subFirst || !sub ? null : h('small', sub)), h('i.chev', { class: open ? 'open' : '' }, icon('chevron_right', 20)));
// ------------------------------------------------------------ Farbkarten
/** Große farbige Karte mit Lichtschein und durchscheinendem Symbol */
const HeroCard = (colors, ic, ...kids) => h('section.hero', { style: { '--a': colors[0], '--b': colors[1] } }, h('span.heroi', icon(ic, 190)), h('div.heroin', ...kids));
const HeroChip = (t, ic, onclick) => h('button.herochip', { type: 'button', onclick }, icon(ic, 16), t), HeroText = (t, cls = '') => h('p.herotext', { class: cls }, t);
/** Knopf auf einer Farbkarte: weiß gefüllt oder leise durchscheinend */
const HeroButton = (t, onclick, quiet) => h('button.herobtn', { type: 'button', class: quiet ? 'quiet' : '', onclick }, t);
const persons = n => n === 1 ? '1 Person' : n + ' Personen';
/** KI erst mit Anmeldung und Zustimmung */
const needAi = then => Cloud.me ? Consent.need('ai', then) : Router.open('KONTO');
/** Datum wählen: das Feld des Browsers als Knopf */
const DateBtn = (text, value, pick, o = {}) => { const i = h('input', { type: 'date', value, min: o.min, max: o.max, 'aria-label': o.label || text, oninput: () => Iso.ok(i.value) && pick(i.value) }); return h('label.btn.datebtn', { onclick: e => { if (e.target !== i) return; try { i.showPicker?.(); } catch { } } }, h('span', text), i); };
