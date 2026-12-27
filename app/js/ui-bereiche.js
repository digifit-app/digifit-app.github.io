/* „Meine Bereiche“ in der Oberfläche. Die Regeln stehen in bereiche.js. */
'use strict';
const Areas = {
  /** Schlüssel der ausgeblendeten Bereiche */
  off: pref('areas', []),
  set(k, on) { const l = this.off.peek().filter(x => x !== k); this.off(on ? l : [...l, k]); },
  hidden(d) { return AreaRules.hidden(d, this.off()); },
  menu(l) { return AreaRules.menu(l, this.off()); },
  home(pages) { return AreaRules.home(pages, this.off(), i => i.kind === 'widget' ? WIDGETS[i.widget]?.[2] : i.dest); },
  /** Hinweis in der Suche: wo die Seite steckt oder dass ihr Bereich ausgeblendet ist */
  note(d) { const m = AreaRules.main(d); return this.hidden(d) ? 'Ausgeblendet' : m !== d ? DEST[m].title : ''; },
};
/** Reiter unter der Überschrift einer zusammengelegten Seite. Ein Wechsel bleibt auf derselben Seite, „Zurück“ verlässt sie. */
const PageTabs = d => { const l = AreaRules.tabs(d); return l ? h('nav.ptabs', { 'aria-label': 'Ansichten' }, l.map(([id, t]) => h('button', { type: 'button', class: id === d ? 'on' : '', 'aria-current': id === d ? 'page' : null, onclick: () => { if (id !== d) Nav.swap(id); } }, t))) : null; };
/** Einstellungen › Meine Bereiche */
const AreaSwitches = () => AreaRules.LIST.map(([k, title, what, ic, dests]) => h('div.arearow', IconChip(ic, DEST[dests[0]].color, 36), h('div.grow', Switch(title, !Areas.off.peek().includes(k), v => Areas.set(k, v)), setHint(what))));
