/* Anleitungen zum Verbinden: Karte „So geht’s“ auf der passenden Seite und eine Übersicht */
'use strict';
const Guides = {
  /** Die aufgeklappte Anleitung (immer nur eine) und die, zu der die Seite rollen soll */
  open: sig(null), jump: null,
  show(g) { this.open(g.id); this.jump = g.id; Router.open(g.ziel); },
};
/** Zeile, die einen Bereich darunter auf- und zuklappt */
function Fold(box, cls, label, on, toggle, ...pre) {
  const b = h('button.' + cls, { type: 'button', onclick: toggle }, ...pre, h('b.grow', label), icon('chevron_right', 22));
  effect(() => { const o = on(); b.setAttribute('aria-expanded', o); box.classList.toggle('on', o); });
  return b;
}
function GuideCard(...ids) {
  return h('section.panel.guides', L2('So geht’s, Schritt für Schritt'), ids.map(id => GUIDES.find(g => g.id === id)).filter(Boolean).map(g => {
    const on = () => Guides.open() === g.id;
    const el = h('div.guide');
    _add(el, [Fold(el, 'ghead', g.titel, on, () => Guides.open(Guides.open.peek() === g.id ? null : g.id), h('i.gic', { style: 'background:' + DEST[g.ziel].color }, icon('help', 20))), () => on() ? untrack(() => GuideSteps(g)) : null]);
    if (Guides.jump === g.id) setTimeout(() => { Guides.jump = null; el.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 350);
    return el;
  }));
}
const GTick = (t, cls) => h('div.gtick', { class: cls || '' }, icon('check', 20), h('span', t));
function GuideSteps(g) {
  return h('div.gbody', h('p', g.kurz), h('h3', 'Das brauchst du'), g.brauchst.map(t => GTick(t)),
    h('ol.gsteps', g.schritte.map(s => h('li', h('b', s.t), s.d ? h('span', s.d) : null, s.wahl ? s.wahl.map(w => h('span.gway', h('b', w.n), w.s)) : null))),
    h('h3', 'Geschafft, wenn du das siehst'), GTick(g.fertig, 'green'),
    g.hilfe.length ? [h('h3', 'Klappt etwas nicht?'), g.hilfe.map(x => { const on = sig(false); const el = h('div.ghelp'); _add(el, [Fold(el, 'ghelpq', x.f, on, () => on(!on.peek())), () => on() ? P(x.a) : null]); return el; })] : null);
}
function GuidesPage() {
  return [h('p.gintro', 'Was möchtest du verbinden? Tippe es an. Du kommst auf die richtige Seite, und die Schritte sind dort schon offen.'),
    GUIDES.map(g => h('button.panel.glist', { type: 'button', onclick: () => Guides.show(g) }, h('i.gic', { style: 'background:' + DEST[g.ziel].color }, icon(DEST[g.ziel].icon, 20)), h('b.grow', g.titel), icon('chevron_right', 22))),
    P('Health Connect, Apple Health und Handy-Mitteilungen auf der Uhr gehen nur in der DigiFit-App für Android oder iPhone. Die Anleitungen dafür stehen dort.')];
}
