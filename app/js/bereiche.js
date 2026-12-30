/* „Meine Bereiche“ und zusammengelegte Seiten: Was steht im Menü, was liegt als Reiter auf einer anderen Seite, was ist ausgeblendet?
   Reine Regeln, auf Android (ui/Areas.kt), iPhone (App/Areas.swift) und hier gleich, gemeinsame Fälle in tests/bereiche/testfaelle.json.
   Ausgeblendet heißt nur: nicht im Menü und nicht auf der Startseite. Die Seite selbst, die Daten und die Suche bleiben. */
'use strict';
const AreaRules = {
  /** [Schlüssel, Name, was dazugehört, Symbol, Seiten]. Die erste Seite gibt die Farbe. */
  LIST: [
    ['training', 'Training', 'Trainingsplan, KI-Trainer, GPS, Kraft, Rekorde, Geräte-Scan, Routen', 'directions_run', ['TRAINING', 'KIPLAN', 'KAMERA', 'PLAN', 'GPS', 'NACHTRAGEN', 'KRAFT', 'REKORDE', 'GERAETE', 'ROUTEN']],
    ['food', 'Essen und Einkaufen', 'Ernährung, Wasser, Essensplan, Rezepte, Einkaufsliste, Vorrat', 'restaurant', ['ERNAEHRUNG', 'ESSEN', 'ESSEN_SPRACHE', 'FOTO_ESSEN', 'WASSER', 'ZIELE', 'ESSENSPLAN', 'REZEPTE', 'EINKAUF', 'ANGEBOTE', 'VORRAT']],
    ['coach', 'Coach', 'Fragen an die KI', 'auto_awesome', ['COACH']],
    ['values', 'Blutdruck und Werte', 'Blutdruck, Laborwerte, Blutzucker', 'labor', ['WERTE', 'BLUTDRUCK']],
    ['mood', 'Stimmung und Atmen', 'Stimmung, Was tut mir gut, Atemübungen', 'sentiment_satisfied', ['STIMMUNG', 'ATMEN']],
    ['meds', 'Medikamente', 'Einnahme und Vorrat im Blick', 'medication', ['MEDIS']],
    ['cycle', 'Zyklus', 'Periode und Vorhersage', 'donut_large', ['ZYKLUS']],
    ['friends', 'Freunde', 'Feed, Duelle und Challenges', 'groups', ['FREUNDE']],
    ['buddy', 'Mein Fluselo', 'Deine Figur und ihr Kleiderschrank', 'fluselo', ['BUDDY']],
  ],
  /** Zusammengelegte Seiten: Reiter von links nach rechts, der erste steht im Menü */
  TABS: [
    [['TAGESFORM', 'Heute'], ['WOCHE', 'Woche'], ['STATISTIK', 'Verlauf'], ['BERICHT', 'Bericht']],
    [['EINKAUF', 'Liste'], ['ANGEBOTE', 'Angebote'], ['VORRAT', 'Vorrat']],
    [['KIPLAN', 'Mein Plan'], ['PLAN', 'Fertige Pläne']],
  ],
  /** Steckt schon in einer anderen Seite, ohne Reiter */
  INSIDE: { ESSEN_SPRACHE: 'ESSEN', FOTO_ESSEN: 'ESSEN', WUSEL: 'KONTO' },
  /** Das Konto steht immer oben auf der Startseite und hält keinen Ordner am Leben */
  ALWAYS: ['KONTO'],

  tabs(d) { return this.TABS.find(t => t.some(x => x[0] === d)); },
  /** Seite, unter der d im Menü steht */
  main(d) { return this.INSIDE[d] || this.tabs(d)?.[0][0] || d; },
  hidden(d, off) { return this.LIST.some(a => off.includes(a[0]) && a[4].includes(d)); },
  /** Was von einer Liste ins Menü gehört */
  menu(list, off) { return list.filter(d => this.main(d) === d && !this.hidden(d, off)); },
  /** Startseite ohne Ausgeblendetes. dest(i) nennt die Seite eines Widgets. Gespeichert bleibt alles, damit es beim Einblenden wieder an seinem Platz steht.
      Ein Ordner verschwindet mit, wenn der Rest darin auch an anderer Stelle steht. */
  home(pages, off, dest) {
    if (!off.length) return pages; const rest = i => i.apps.filter(d => !this.hidden(d, off)), all = pages.flat(), folders = all.filter(i => i.kind === 'folder'), cut = i => rest(i).length < i.apps.length;
    const seen = new Set([...this.ALWAYS, ...all.filter(i => i.kind === 'app').map(i => i.dest), ...folders.filter(i => !cut(i)).flatMap(i => i.apps)]), gone = new Set();
    folders.filter(cut).sort((a, b) => rest(b).length - rest(a).length).forEach(i => { const r = rest(i); if (r.every(d => seen.has(d))) gone.add(i); else r.forEach(d => seen.add(d)); });
    return pages.map(l => l.filter(i => i.kind === 'folder' ? !gone.has(i) : i.kind === 'coach' ? !this.hidden('COACH', off) : i.kind === 'app' || i.kind === 'widget' ? !this.hidden(dest(i), off) : true).map(i => i.kind === 'folder' && cut(i) ? { ...i, apps: rest(i) } : i));
  },
  /** Einmal nach dem Zusammenlegen: In Ordnern steht statt der Reiter nur noch ihre Seite. Eigene Symbole auf der Startseite bleiben. */
  tidy(pages) { return pages.map(l => l.map(i => i.kind === 'folder' ? { ...i, apps: [...new Set(i.apps.map(d => this.main(d)))] } : i)); },
};
