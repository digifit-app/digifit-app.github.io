/* KI-Trainer: die vier Trainer mit ihren Sprüchen und der Ablauf vom Aufstellen bis zum letzten Satz.
   Reiner Ablauf ohne Kamera, Ton und Anzeige: Er bekommt Körperpunkte und eine Uhr und sagt, was zu sprechen und zu zeigen ist.
   Die Haltung selbst prüft ki-regeln.js. */
'use strict';
if (typeof KiRegeln === 'undefined' && typeof require !== 'undefined') globalThis.KiRegeln = require('./ki-regeln.js');

// ------------------------------------------------------------ Menü und Zeichen
if (typeof DEST !== 'undefined') {
  DEST.F_TRAINING.kids.splice(DEST.F_TRAINING.kids.indexOf('KIPLAN') + 1, 0, 'KAMERA');
  const l = Object.entries(DEST); l.splice(l.findIndex(([k]) => k === 'KIPLAN') + 1, 0, ['KAMERA', { id: 'KAMERA', title: 'KI-Trainer', icon: 'photo_camera', color: '#E8743B', kw: 'ki trainer kamera haltung kontrollieren übungen zählen wiederholungen form technik korrektur anweisungen motivation personal trainer mia ben robin fluselo', pro: false, kids: [] }]);
  l.forEach(([k, v]) => { delete DEST[k]; DEST[k] = v; });
  ICONS.cameraswitch = '<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11a8 8 0 0 1 14-4.6M20 13a8 8 0 0 1-14 4.6M18.5 2.8v4h-4M5.500 21.2v-4h4"/><circle cx="12" cy="12" r="2.6"/></g>';
}
/** ton: Höhe und Tempo der Stimme. Mia, Ben und Robin stammen aus der Fluselo-App. */
const KI_TRAINER = [
  { id: 'mia', name: 'Mia', art: 'Herzlich', text: 'Lobt viel und bleibt geduldig.', farbe: '#E8743B', stimme: ['katja', 'anna', 'petra', 'google', 'helena', 'hedda', 'seraphina'], ton: [1.12, 1.02],
    hallo: ['Hey, schön, dass du da bist! Wir machen das zusammen.', 'Hi! Ich freu mich auf dich. Ganz in Ruhe, Schritt für Schritt.'], los: ['Los geht’s!', 'Und los!'],
    lob: ['Sehr schön!', 'Genau so!', 'Das sieht richtig gut aus!', 'Super gemacht!', 'Wow, ganz sauber!'], besser: ['Ja, genau so!', 'Siehst du, viel besser!', 'Perfekt korrigiert!'],
    halb: ['Halbzeit, du machst das toll!', 'Die Hälfte hast du schon!'], schluss: ['Nur noch drei, das schaffst du!', 'Noch drei, ich glaub an dich!'], zeh: ['Noch zehn Sekunden, bleib dran!'],
    zieh: ['Du kannst das. Eine noch!', 'Atme durch, und weiter!'], mut: ['Du bist drangeblieben, das zählt.', 'Ganz ruhig, das wird mit jedem Satz besser.'], satz: ['Toller Satz!', 'Richtig stark, atme kurz durch.'], ende: ['Geschafft! Ich bin so stolz auf dich.', 'Fertig! Das war richtig schön.'] },
  { id: 'ben', name: 'Ben', art: 'Power', text: 'Laut, direkt und immer voller Energie.', farbe: '#2F6BFF', stimme: ['conrad', 'markus', 'stefan', 'martin', 'florian', 'killian', 'yannick'], ton: [.86, 1.1],
    hallo: ['Yes, da bist du ja! Heute geben wir Gas.', 'Bereit? Ich bin’s. Zeig mir, was du drauf hast!'], los: ['Auf geht’s!', 'Vollgas!'],
    lob: ['Stark!', 'Boom, sauber!', 'Genau so will ich das sehen!', 'Maschine!', 'Bärenstark!'], besser: ['Ja! Das ist es!', 'Da ist sie, die saubere Form!', 'Genau! Weiter so!'],
    halb: ['Halbzeit! Nicht nachlassen!', 'Hälfte ist drin, weiter!'], schluss: ['Letzte drei, gib alles!', 'Noch drei! Komm, komm!'], zeh: ['Zehn Sekunden, durchhalten!'],
    zieh: ['Komm schon, eine geht noch!', 'Jetzt nicht aufgeben!'], mut: ['Durchgezogen! Jetzt holen wir uns die saubere Form.', 'Kraft ist da, jetzt kommt die Technik.'], satz: ['Was für ein Satz!', 'Bäm! Kurz trinken, dann weiter.'], ende: ['Fertig! Das war Power pur!', 'Abgeliefert! Schlag ein!'] },
  { id: 'robin', name: 'Robin', art: 'Trocken', text: 'Ruhig, knapp und mit trockenem Humor.', farbe: '#2F9F8F', stimme: ['viktor', 'reed', 'christoph', 'jonas', 'amala', 'google'], ton: [.98, 1],
    hallo: ['Ach, doch kein Sofa heute. Gut, dann los.', 'Hallo. Ich schau zu, du schwitzt. Fairer Deal.'], los: ['Na dann.', 'Los.'],
    lob: ['Kann man so lassen.', 'Sauber. Ich hab nichts zu meckern.', 'Oha. Das war gut.', 'Na bitte.', 'Solide.'], besser: ['Geht doch.', 'Aha, du hast zugehört.', 'So ist es richtig.'],
    halb: ['Hälfte. Der Rest ist nur Mathe.', 'Halbzeit. Der Boden wartet noch.'], schluss: ['Noch drei. Dann darfst du jammern.', 'Drei noch, dann ist Ruhe.'], zeh: ['Zehn Sekunden. Die gehen auch vorbei.'],
    zieh: ['Ich hab Zeit. Du auch?', 'Eine noch. Merkt ja sonst keiner.'], mut: ['Nun ja. Da geht noch was.', 'Gezählt habe ich alle. Gefallen hat mir nicht jede.'], satz: ['Gut. Pause hast du dir verdient.', 'Ordentlich. Setz dich ruhig kurz.'], ende: ['Fertig. Gar nicht so schlecht.', 'Das war’s. Ich bin fast beeindruckt.'] },
  { id: 'fluselo', name: 'Fluselo', art: 'Flauschig', text: 'Dein Fluselo schwitzt mit und freut sich über alles.', farbe: '#9B6BFF', stimme: ['anna', 'petra', 'google', 'katja'], ton: [1.55, 1.06],
    hallo: ['Juhu, wir turnen zusammen!', 'Hallihallo! Mein Fell ist schon ganz aufgeregt.'], los: ['Hopp hopp!', 'Los, los!'],
    lob: ['Uiii, schön!', 'Fluselig gut!', 'Juhu!', 'Du bist super!', 'Hihi, das war toll!'], besser: ['Jaaa, so!', 'Flauschig korrigiert!', 'Das ist es!'],
    halb: ['Schon die Hälfte! Ich schwitze auch.', 'Halbzeit, juhu!'], schluss: ['Noch drei kleine!', 'Nur noch drei, dann kuscheln wir!'], zeh: ['Noch zehn Sekunden, ich halt mit!'],
    zieh: ['Eine schaffen wir noch!', 'Komm, wir zwei!'], mut: ['Nicht schlimm, wir üben ja noch!', 'Puh, das war schwer. Zusammen schaffen wir das!'], satz: ['Puh! Kurz ausfluseln.', 'Toll! Ich brauch auch eine Pause.'], ende: ['Geschafft! Gruppenkuscheln!', 'Juhu, fertig! Ich bin ganz stolz.'] },
];
/** Ansagen zu jedem Fehler: name fürs Ergebnis, ruf während der Übung (kurz!), tipp zum Nachlesen. Eigene Texte je Übung stehen in KI_ANDERS. */
const KI_FEHLER = {
  tiefe: ['Nicht tief genug', ['Etwas tiefer!', 'Geh noch ein Stück runter.'], 'Geh langsamer runter und halte unten kurz an. Lieber weniger Wiederholungen, dafür ganz.'],
  knieinnen: ['Knie fallen nach innen', ['Knie nach außen!', 'Drück die Knie über die Füße.'], 'Die Knie zeigen in dieselbe Richtung wie die Zehen. Stell dir vor, du schiebst den Boden mit den Füßen auseinander.'],
  stand: ['Füße zu eng', ['Füße weiter auseinander!', 'Stell dich etwas breiter hin.'], 'Stell die Füße etwa schulterbreit auf, die Zehen leicht nach außen.'],
  fersen: ['Fersen heben ab', ['Fersen am Boden lassen!', 'Gewicht auf die Fersen.'], 'Verteil dein Gewicht auf den ganzen Fuß. Hebt die Ferse trotzdem ab, stell sie auf ein dünnes Buch.'],
  vorgebeugt: ['Oberkörper zu weit vorn', ['Brust raus!', 'Richte den Oberkörper auf.'], 'Heb die Brust und schau geradeaus. Der Bauch bleibt fest.'],
  tempo: ['Zu schnell', ['Langsamer!', 'Nimm dir mehr Zeit.'], 'Zähl beim Runtergehen in Gedanken bis zwei. Langsam ist schwerer und bringt mehr.'],
  haengt: ['Hüfte hängt durch', ['Hüfte hoch!', 'Bauch fest, nicht durchhängen.'], 'Spann Bauch und Po an. Dein Körper ist von den Schultern bis zu den Füßen eine Linie.'],
  bock: ['Po zu hoch', ['Po runter!', 'Hüfte etwas tiefer.'], 'Senk die Hüfte, bis Schultern, Hüfte und Füße eine Linie bilden.'],
  zurueck: ['Nicht ganz zurück', ['Ganz zurück zum Anfang!', 'Mach den ganzen Weg.'], 'Geh nach jeder Wiederholung ganz in die Anfangsposition zurück.'],
  hoehe: ['Nicht hoch genug', ['Etwas höher!', 'Noch ein Stück hoch.'], 'Beweg dich bis ganz nach oben und halte dort kurz an.'],
  zuhoch: ['Arme zu hoch', ['Nur bis zur Schulter!', 'Nicht so hoch.'], 'Auf Schulterhöhe ist Schluss, sonst arbeitet der Nacken mit.'],
  ungleich: ['Arme ungleich', ['Beide Arme gleich hoch!', 'Links und rechts gleich.'], 'Beweg beide Arme gleichzeitig. Nimm weniger Gewicht, wenn eine Seite zurückbleibt.'],
  strecken: ['Arme nicht gestreckt', ['Arme ganz strecken!', 'Drück bis ganz oben.'], 'Drück nach oben, bis die Arme fast gestreckt sind.'],
  ellbogen: ['Ellbogen wandern', ['Ellbogen an den Körper!', 'Lass die Ellbogen ruhig.'], 'Die Ellbogen bleiben neben den Rippen. Nur der Unterarm bewegt sich.'],
  schwung: ['Schwung aus dem Rücken', ['Ohne Schwung!', 'Oberkörper ruhig halten.'], 'Steh fest und spann den Bauch an. Geht es nur mit Schwung, ist das Gewicht zu schwer.'],
  fuesse: ['Füße zu weit weg', ['Füße näher zum Po!', 'Stell die Füße dichter ran.'], 'Stell die Füße so, dass deine Unterschenkel oben senkrecht stehen.'],
  arme: ['Arme nicht ganz oben', ['Arme ganz hoch!', 'Hände über den Kopf.'], 'Führ die Hände bei jedem Sprung bis über den Kopf.'],
  beine: ['Beine zu eng', ['Beine weiter auseinander!', 'Spring breiter.'], 'Spring so weit, dass die Füße breiter stehen als die Schultern.'],
  kniehoch: ['Knie nicht hoch genug', ['Knie höher!', 'Zieh die Knie hoch.'], 'Zieh das Knie bis auf Hüfthöhe.'],
  sitztiefer: ['Zu hoch gesessen', ['Rutsch tiefer!', 'Oberschenkel waagerecht.'], 'Rutsch an der Wand runter, bis die Oberschenkel waagerecht sind.'],
  becken: ['Becken schief', ['Hüfte gerade halten!', 'Becken auf eine Höhe.'], 'Drück das Standbein in den Boden und zieh die Hüfte auf eine Höhe.'],
  kippt: ['Oberkörper kippt', ['Oberkörper aufrecht!', 'Werd ganz lang nach oben.'], 'Such dir einen festen Punkt zum Hinschauen und spann den Bauch an.'],
};
const KI_ANDERS = {
  pushup: { tiefe: ['Nicht tief genug', ['Brust tiefer!', 'Noch näher zum Boden.'], 'Senk die Brust, bis die Ellbogen etwa rechtwinklig sind. Ist das zu schwer, stütz die Hände auf eine Bank.'] }, lunge: { tiefe: ['Knie nicht tief genug', ['Hinteres Knie tiefer!', 'Noch etwas tiefer.'], 'Senk das hintere Knie, bis der vordere Oberschenkel waagerecht ist.'] },
  situp: { hoehe: ['Nicht weit genug hoch', ['Weiter hoch!', 'Komm bis zum Sitzen.'], 'Komm mit geradem Rücken bis fast zum Sitzen.'] }, glutebridge: { hoehe: ['Hüfte nicht hoch genug', ['Hüfte höher!', 'Drück den Po hoch.'], 'Drück die Hüfte hoch, bis Schultern, Hüfte und Knie eine Linie sind. Oben den Po anspannen.'] },
};
KI_ANDERS.closepush = KI_ANDERS.pushup; KI_ANDERS.reverselunge = KI_ANDERS.db_revlunge = KI_ANDERS.lunge;
const kiFehler = (ex, id) => KI_ANDERS[ex]?.[id] || KI_FEHLER[id] || [id, ['Achte auf die Haltung.'], ''];
const KI_TEILE = { schulter: 'deine Schultern', huefte: 'deine Hüfte', knie: 'deine Knie', fuss: 'deine Füße', ellbogen: 'deine Ellbogen', hand: 'deine Hände', koerper: 'dich' };
/** Übungen in der Auswahl, wie sie zu Hause gebraucht werden */
const KI_LISTE = [['Ohne Geräte', ['squat', 'pushup', 'lunge', 'plank', 'glutebridge', 'situp', 'jumpingjack', 'highknees', 'wallsit', 'tree', 'sumosquat', 'reverselunge', 'highplank', 'closepush', 'stepjack', 'march']], ['Mit Gewicht oder Band', ['db_curl', 'db_press', 'db_lateral', 'db_squat', 'db_goblet', 'kb_goblet', 'db_revlunge', 'band_curl', 'band_press', 'band_lateral']]];

/** Ein Training vor der Kamera. o: {ex, trainer, ziel, saetze, pause, strenge, zaehlen}
    raus: {sag(text, wichtig), ton(art), zeig()} */
class KiAblauf {
  constructor(o, raus) {
    this.o = o; this.raus = raus; this.u = KiRegeln.UEB[o.ex]; this.zeit = this.u.art === 'zeit'; this.t = KI_TRAINER.find(x => x.id === o.trainer) || KI_TRAINER[0]; this.fertig = []; this.ziel = o.ziel; this.zuletzt = {}; this.rufe = {}; this.wechsel = {};
    this.phase = ''; this.text = ''; this.now = 0; this.laut = -1e9; this.hebt = 0; this.auf(true);
  }
  /** Reihum statt zufällig, so wiederholt sich nichts direkt */
  spruch(k) { const l = this.t[k], i = this.wechsel[k] ?? (this.fertig.length + this.o.ziel) % l.length; this.wechsel[k] = (i + 1) % l.length; return l[i]; }
  /** stufe 0 = nur wenn gerade Ruhe ist, 1 = Ansage zur Haltung, 2 = Ablauf, unterbricht alles */
  sag(text, stufe = 0, geste = '') { const frei = this.now - this.laut; if (stufe === 0 && frei < 500 || stufe === 1 && frei < 0) return false; this.laut = this.now + Math.min(7000, 250 + text.length * 62); this.text = text; this.raus.sag(text, stufe, geste); return true; }
  set(p) { this.phase = p; this.seit = this.now; }
  auf(erst) { this.satz = new KiRegeln.Satz(this.o.ex, this.o.strenge); this.set('aufbau'); this.steht = 0; this.hilfe = ''; this.hilfeAb = this.now; this.gesagt = erst ? -1e9 : this.now; this.erst = erst; }
  HILFE(b) {
    const s = this.satz, lieg = this.u.lage === 'liegt';
    return { weg: !s.m ? 'Stell dich so hin, dass ich dich ganz sehe.' : `Ich sehe ${KI_TEILE[s.weg || 'koerper'] || 'dich'} nicht. Geh etwas zurück.`, drehen: this.u.sicht === 'seite' ? 'Dreh dich zur Seite, dann sehe ich deine Haltung.' : 'Dreh dich mit dem Gesicht zu mir.', hinlegen: 'Geh runter auf den Boden, seitlich zur Kamera.', hinstellen: 'Stell dich aufrecht hin.', anfang: lieg ? 'Geh in die Anfangsposition.' : 'Stell dich locker hin, Arme und Beine in Ruhe.' }[b];
  }
  /** Ein Bild: Punkte oder null, Zeit in ms, Breite durch Höhe */
  bild(roh, t, seite) {
    if (!this.now) { this.now = t; this.seit = t; this.hilfeAb = t; this.sag(this.spruch('hallo'), 2, 'winken'); } this.now = t; const f = this[this.phase]; if (f) f.call(this, roh, t, seite); this.raus.zeig();
  }
  aufbau(roh, t, seite) {
    const s = this.satz; s.bild(roh, t, seite, false); let b = s.bereit(); if (b === 'drehen' && this.egal) b = '';
    if (!b) { this.hilfe = ''; this.steht ||= t; if (t - this.steht > 900 && t - this.laut > 0) this.starte(); return; } this.steht = 0;
    if (b !== this.hilfe) { this.hilfe = b; this.hilfeAb = t; } if (t - this.hilfeAb > 900 && (t - this.gesagt > 7000 || this.gesagtB !== b && t - this.gesagt > 2500) && t - this.laut > 0) { this.gesagt = t; this.gesagtB = b; this.sag(this.HILFE(b), 2); }
  }
  /** Auch per Knopf, wenn die Erkennung die Aufstellung nicht erkennt */
  starte() { this.set('start'); this.zahl = 4; this.sag(this.zeit ? `${this.ziel} Sekunden.` : `${this.ziel} Stück.`, 2); this.text = this.zeit ? `${this.ziel} Sekunden` : `${this.ziel} Wiederholungen`; }
  start(roh, t, seite) {
    this.satz.bild(roh, t, seite, false); const z = 4 - Math.floor(Math.max(0, t - this.seit - 500) / 1000); if (z === this.zahl) return; this.zahl = z; if (z > 0) { this.raus.ton('zahl'); this.sag(['', 'Eins', 'Zwei', 'Drei'][z], 2); this.text = String(z); }
    else { const m = this.satz.m, mass = this.satz.mass; this.satz = new KiRegeln.Satz(this.o.ex, this.o.strenge); if (m) this.satz.mass = mass; this.set('lauf'); this.raus.ton('los'); this.sag(this.spruch('los'), 2); this.reihe = 0; this.tat = t; this.sek = 0; this.warFehler = false; this.halbDa = false; }
  }
  zeichen(roh, t) { const m = this.satz.m, frei = this.u.lage === 'steht' && !(this.u.braucht.includes('hand') && !this.o.ex.includes('curl')) && !this.zeit; if (!roh || !m || this.phase === 'lauf' && !frei || !KiRegeln.zeichen(m)) { this.hebt = 0; return false; } this.hebt ||= t; return t - this.hebt > 1100; }
  ruf(id) { const l = kiFehler(this.o.ex, id)[1], i = this.rufe[id] = (this.rufe[id] ?? -1) + 1; return l[i % l.length]; }
  /** Sagt den wichtigsten Fehler an, denselben frühestens nach 5 Sekunden wieder */
  mecker(ids) { const id = ids.find(x => this.now - (this.zuletzt[x] ?? -1e9) > 5000); if (!id || !this.sag(this.ruf(id), 1)) return false; this.zuletzt[id] = this.now; this.warFehler = true; return true; }
  lauf(roh, t, seite) {
    const s = this.satz; for (const e of s.bild(roh, t, seite)) {
      if (e.art === 'fehler') this.mecker([e.id]);
      if (e.art === 'weg') this.sag(this.HILFE('weg'), 2); if (e.art === 'da') this.tat = t;
      if (e.art === 'halb') { this.tat = t; this.mecker([this.u.fehler.find(f => f.wann === 'gipfel')?.id || 'tiefe']); }
      if (e.art === 'drin') this.tat = t; if (e.art === 'rep') { this.tat = t; this.raus.ton(e.sauber ? 'gut' : 'naja'); this.gezaehlt(e); }
    }
    if (this.phase !== 'lauf') return; const n = this.zeit ? Math.floor(s.ms / 1000) : s.n;
    if (this.zeit) { if (s.imHalten) this.tat = t; if (n > this.sek) { this.sek = n; this.sekunde(n); } } if (this.phase !== 'lauf') return;
    const ruhe = t - this.tat; if (this.zeichen(roh, t) && n) return this.schluss();
    if (n && ruhe > (this.zeit ? 6000 : 20000)) return this.schluss(); if (n && ruhe > 9000 && !this.zeit && !this.gezogen) { this.gezogen = true; this.sag(this.spruch('zieh'), 1); } if (ruhe < 1000) this.gezogen = false;
  }
  gezaehlt(e) {
    const rest = this.ziel - e.n; this.reihe = e.sauber ? this.reihe + 1 : 0; if (rest <= 0) return this.schluss();
    if (e.fehler.length && this.mecker(e.fehler)) return; if (e.sauber && this.warFehler) { this.warFehler = false; if (this.sag(this.spruch('besser'), 1, 'high5')) return; }
    if (rest === 3 && this.ziel >= 6) { this.sag(this.spruch('schluss'), 1); return; } if (!this.halbDa && this.ziel >= 8 && e.n >= this.ziel / 2) { this.halbDa = true; this.sag(this.spruch('halb'), 1); return; }
    if (e.sauber && this.reihe % 4 === 0) { this.sag(this.spruch('lob'), 0, 'jubeln'); return; } if (this.o.zaehlen !== false && this.now > this.laut) { this.raus.sag(String(e.n), 0, ''); this.text = ''; }
  }
  sekunde(n) {
    const rest = this.ziel - n; if (rest <= 0) return this.schluss(); if (rest <= 3) { this.raus.ton('zahl'); this.sag(['', 'Eins', 'Zwei', 'Drei'][rest], 2); return; } if (rest === 10 && this.ziel >= 20) { this.sag(this.spruch('zeh'), 1); return; }
    if (!this.halbDa && this.ziel >= 30 && n >= this.ziel / 2) { this.halbDa = true; this.sag(this.spruch('halb'), 1); return; } if (this.satz.jetzt.size && n % 4 === 0) { this.mecker([...this.satz.jetzt]); return; }
    if (this.warFehler && !this.satz.jetzt.size) { this.warFehler = false; this.sag(this.spruch('besser'), 1, 'high5'); return; } if (n % 12 === 0 && !this.satz.jetzt.size) this.sag(this.spruch('lob'), 0);
  }
  werte() { const s = this.satz; return { n: this.zeit ? Math.round(s.ms / 1000) : s.n, sauber: this.zeit ? Math.min(Math.round(s.msSauber / 1000), Math.round(s.ms / 1000)) : s.sauber, ziel: this.ziel, fehler: { ...s.zaehler }, schwach: s.schwach && { ...s.schwach, seite: this.seite } }; }
  /** Häufigster Fehler */
  haupt(f) { return Object.entries(f).sort((a, b) => b[1] - a[1])[0]?.[0]; }
  schluss() {
    const w = this.werte(); if (w.n) this.fertig.push(w); this.raus.ton('fertig'); if (this.fertig.length >= this.o.saetze || !w.n && this.fertig.length) return this.ende();
    const h = this.haupt(w.fehler), e = w.sauber === w.n ? 'Alles sauber!' : this.zeit ? `${w.sauber} von ${w.n} Sekunden sauber.` : `${w.sauber} von ${w.n} sauber.`; this.ziel = KiRegeln.ziel(this.ziel, w.n, w.sauber, this.zeit); this.set('ruhe'); this.bis = this.now + this.o.pause * 1000; this.zehn = false; this.hebt = 0;
    this.sag(`${this.spruch(w.sauber < w.n / 2 ? 'mut' : 'satz')} ${e}` + (h ? ` Im nächsten Satz: ${this.ruf(h)}` : ''), 2, 'jubeln');
  }
  ruhe(roh, t, seite) {
    this.satz.bild(roh, t, seite, false); const rest = this.bis - t; if (rest <= 0 || t - this.seit > 2500 && this.zeichen(roh, t)) return this.weiter();
    if (rest < 10000 && !this.zehn && this.o.pause > 15) { this.zehn = true; this.sag(`Noch zehn Sekunden. Gleich ${this.zeit ? `${this.ziel} Sekunden` : `${this.ziel} Stück`}.`, 2); }
  }
  weiter() { this.auf(false); this.gesagt = -1e9; this.sag(`Satz ${this.fertig.length + 1}. Geh in Position.`, 2); }
  ende() { this.set('ende'); this.sag(this.spruch('ende'), 2, 'tanzen'); }
  /** Von Hand beendet: Was geschafft ist, zählt */
  abbruch() { if (this.phase === 'lauf') { const w = this.werte(); if (w.n) this.fertig.push(w); } if (this.phase !== 'ende') this.set('ende'); return this.fertig.length > 0; }
  /** Zusammenfassung für die Ergebnisseite und den Verlauf */
  ergebnis() {
    const l = this.fertig, sum = k => l.reduce((a, s) => a + s[k], 0), fehler = {}; l.forEach(s => Object.entries(s.fehler).forEach(([k, v]) => { fehler[k] = (fehler[k] || 0) + v; })); const schwach = l.map(s => s.schwach).filter(Boolean).sort((a, b) => b.fehler.length - a.fehler.length)[0] || null;
    return { ex: this.o.ex, trainer: this.t.id, zeit: this.zeit, n: sum('n'), sauber: sum('sauber'), saetze: l.map(({ n, sauber, ziel }) => ({ n, sauber, ziel })), fehler, schwach, naechstes: l.length ? KiRegeln.ziel(l[0].ziel, l[0].n, l[0].sauber, this.zeit) : this.o.ziel };
  }
}
if (typeof module !== 'undefined') module.exports = { KiAblauf, KI_TRAINER, KI_FEHLER, KI_ANDERS, KI_LISTE, kiFehler };
