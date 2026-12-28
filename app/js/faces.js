/* Zifferblätter der FitCloud-Uhren lesen und umschalten. Gleiche Regeln wie Android (ble/WatchFaces.kt) und iPhone (BLE/WatchFaces.swift) */
'use strict';
const FACE_NOTES = {
  ASKING: ['Deine Uhr wird nach ihren Zifferblättern gefragt …', ''],
  NO_ANSWER: ['Deine Uhr hat auf die Frage nach den Zifferblättern nicht geantwortet. Umschalten geht dann nur direkt auf der Uhr.', 'amber'],
  SWITCHING: ['Wird umgeschaltet …', ''],
  DONE: ['✓ Zifferblatt ist an', 'green'],
  FAILED: ['Die Uhr hat nicht gewechselt. Schalte das Zifferblatt bitte direkt auf der Uhr um.', 'amber'],
};
const WatchFaces = {
  /** Funktionen aus der Geräte-Info: mehrere Plätze, Umschalten per App, neue Oberfläche, lange Nummern */
  MULTI: 284, SWITCH: 285, NEW_UI: 286, LONG_NO: 15,
  /** Antwort der Uhr (Schlüssel 83) lesen. current -1 = nicht bekannt, room = Bildschirmtyp und Platz für eigene Zifferblätter in KB. null = zu kurz */
  parse(d, { multi, sw, newUi, longNo }) {
    if (d.length < 11) return null;
    const w = i => d[i] << 8 | d[i + 1], faces = []; let no = w(4), x = w(6), o = 11, kb = 0;
    if (newUi || longNo) { no |= d[6] << 16; x = d[7]; }
    if (multi && d.length > o) for (let i = 0, n = d[o++]; i < n && o + 6 <= d.length; i++) {
      const type = d[o]; let f = w(o + 1), version = w(o + 3), empty = f === 0xFFFF;
      if (newUi) { empty &&= d[o + 3] === 0xFF; f |= d[o + 3] << 16; version = d[o + 4]; }
      if (type) kb = Math.max(kb, d[o + 5] * 32); // Typ 0 ist fest eingebaut, die anderen Plätze lassen sich füllen
      o += 6; if (!empty) faces.push({ slot: i, no: f, version, type });
      if (sw) { if (o >= d.length) break; o += 1 + d[o] * 7; }
    }
    // Mit Umschalten meldet die Uhr den Platz, sonst nur die Nummer
    const same = faces.filter(f => f.no === no), current = multi && sw ? (faces.some(f => f.slot === x) ? x : -1) : same.length === 1 ? same[0].slot : -1;
    return { current, currentNo: faces.find(f => f.slot === current)?.no ?? no, faces, canSwitch: !!(multi && sw) && faces.length > 1, room: { lcd: d[8], tool: `${d[9]}.${d[10]}`, kb } };
  },
  /** Der Name gehört zum Zifferblatt auf diesem Platz. Kommt dort ein anderes hin, gilt er nicht mehr. */
  key: f => `${f.slot}-${f.no}`,
  name(i, f, names) { return names[this.key(f)] || `Zifferblatt ${i.faces.indexOf(f) + 1}`; },
};
/** Fragt die Uhr, schaltet um und prüft danach, ob es geklappt hat. o: { online(), read(), change(slot), show({ info, note }), later? } */
class FaceControl {
  static READ_AFTER = 700; static TIMEOUT = 8000; static PUSH_WAIT = 1500; static MAX_TRIES = 3;
  constructor(o) { this.o = o; this.later = o.later || ((ms, f) => setTimeout(f, ms)); this.state = { info: null, note: null }; this.wanted = -1; this.tries = 0; this.asked = false; this.gen = 0; }
  put(info, note = null) { this.state = { info, note }; this.o.show(this.state); }
  plan(ms, f) { const g = ++this.gen; this.later(ms, () => { if (g === this.gen) f(); }); }
  ask() { if (!this.o.online() || this.wanted >= 0) return; this.asked = true; if (!this.state.info) this.put(null, 'ASKING'); this.o.read(); this.plan(FaceControl.TIMEOUT, () => { this.asked = false; if (!this.state.info) this.put(null, 'NO_ANSWER'); }); }
  /** Uhr meldet eine Änderung. Mehrere kurz nacheinander ergeben eine Frage. */
  changed() { if (this.wanted < 0 && !this.asked) this.plan(FaceControl.PUSH_WAIT, () => this.ask()); }
  offline() { this.gen++; this.wanted = -1; this.asked = false; this.put(null); }
  tap(slot) { const i = this.state.info; if (!i || !this.o.online() || !i.canSwitch || this.wanted >= 0 || slot === i.current || !i.faces.some(f => f.slot === slot)) return; this.wanted = slot; this.tries = 0; this.asked = false; this.put(i, 'SWITCHING'); this.o.change(slot); this.check(); }
  check() { this.plan(FaceControl.READ_AFTER, () => { this.tries++; this.o.read(); this.plan(FaceControl.TIMEOUT, () => { this.wanted = -1; this.put(this.state.info, 'FAILED'); }); }); }
  fromWatch(info) {
    this.asked = false; this.gen++; const s = this.state;
    if (this.wanted < 0) return this.put(info, s.note === 'DONE' && info.current === s.info?.current ? 'DONE' : null);
    if (info.current === this.wanted) { this.wanted = -1; this.put(info, 'DONE'); }
    else if (this.tries < FaceControl.MAX_TRIES) { this.put(info, 'SWITCHING'); this.check(); } // manche Uhren brauchen einen Moment
    else { this.wanted = -1; this.put(info, 'FAILED'); }
  }
}
