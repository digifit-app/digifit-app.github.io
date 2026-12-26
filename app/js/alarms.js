/* Wecker in App und Uhr gleich halten. Gleiche Regeln wie Android (ble/AlarmSync.kt) und iPhone (BLE/AlarmSync.swift) */
'use strict';
const ALARM_NOTES = {
  WAITING: ['Noch nicht auf der Uhr. DigiFit überträgt die Änderung, sobald die Uhr verbunden ist.', 'amber'],
  SENDING: ['Wird an die Uhr übertragen …', ''],
  SAVED: ['✓ Auf der Uhr gespeichert', 'green'],
  UNCONFIRMED: ['Die Uhr hat die Änderung nicht bestätigt. Bitte sieh auf der Uhr nach, ob der Wecker stimmt.', 'amber'],
  DIFFERENT: ['Die Uhr hat die Änderung nicht übernommen. Hier stehen die Wecker, die jetzt auf der Uhr sind.', 'amber'],
};
/**
 * Jede Änderung geht von selbst an die Uhr und wird danach zurückgelesen. Ohne Verbindung wartet sie.
 * Was inzwischen auf der Uhr geändert wurde, bleibt erhalten.
 * store: mine = zeigt die App, base = meldete die Uhr zuletzt, dirty = mine ist noch nicht bestätigt
 */
class AlarmSync {
  static MAX = 8; static DEBOUNCE = 800; static READ_AFTER = 700; static TIMEOUT = 8000; static MAX_TRIES = 3;
  /** o: { online(), send(list), read(), save(store), show(list, note) } */
  constructor(o) { this.o = o; this.store = { mine: [], base: [], dirty: false, changedAt: 0 }; this.note = null; this.awaiting = null; this.tries = 0; this.fresh = false; this.timers = []; }
  load(s) { this.store = s; this.note = s.dirty ? 'WAITING' : null; this.publish(); }
  publish() { this.o.show(this.store.mine, this.note); }
  put(s, note) { this.store = s; this.o.save(s); this.note = note; this.publish(); }
  /** Geplante Schritte verwerfen, weil etwas Neueres ansteht */
  clear() { this.timers.forEach(clearTimeout); this.timers = []; }
  plan(ms, f) { this.timers.push(setTimeout(f, ms)); }
  /** Änderung aus der Oberfläche */
  edit(list) {
    const on = this.o.online(); this.tries = 0;
    this.put({ ...this.store, mine: list.slice(0, AlarmSync.MAX), dirty: true, changedAt: Date.now() }, on ? 'SENDING' : 'WAITING');
    // Kurz warten, damit mehrere Tipps zusammen übertragen werden. Steht noch eine Antwort aus, geht es nach ihr weiter.
    if (on && !this.awaiting) { this.clear(); this.plan(AlarmSync.DEBOUNCE, () => this.push()); }
  }
  /** Uhr verbunden und angemeldet: erst lesen, dann übertragen, was gewartet hat */
  connected() { this.clear(); this.awaiting = null; this.tries = 0; this.fresh = false; this.store.dirty ? this.push() : this.o.read(); }
  offline() { this.clear(); this.awaiting = null; this.tries = 0; this.fresh = false; const n = this.store.dirty ? 'WAITING' : null; if (n !== this.note) this.put(this.store, n); }
  push() {
    if (!this.o.online() || !this.store.dirty) return; this.clear(); this.tries++;
    // Noch nichts von der Uhr gelesen: nichts senden, sonst gingen Änderungen auf der Uhr verloren
    if (!this.fresh) { this.put(this.store, 'SENDING'); this.o.read(); return this.plan(AlarmSync.TIMEOUT, () => this.retry()); }
    const list = AlarmSync.expire(this.store.mine, this.store.changedAt); this.put({ ...this.store, mine: list }, 'SENDING'); this.awaiting = list; this.o.send(list);
    this.plan(AlarmSync.READ_AFTER, () => this.o.read()); this.plan(AlarmSync.TIMEOUT, () => { this.awaiting = null; this.retry(); });
  }
  retry() { if (this.tries < AlarmSync.MAX_TRIES) this.push(); else { this.tries = 0; this.put(this.store, 'UNCONFIRMED'); } }
  /** Die Uhr meldet ihre Wecker (nach dem Verbinden, nach dem Senden oder weil dort etwas geändert wurde) */
  fromWatch(list) {
    const s = this.store, sent = this.awaiting, same = AlarmSync.same, clean = (mine, note) => this.put({ mine, base: list, dirty: false, changedAt: 0 }, note); this.fresh = true;
    if (!s.dirty) return same(s.mine, list) ? clean(s.mine, this.note) : clean(list, null);
    if (sent) {
      this.clear(); this.awaiting = null;
      if (same(list, sent)) { this.tries = 0; if (same(s.mine, sent)) return clean(s.mine, 'SAVED'); this.store = { ...s, base: list }; return this.push(); } // inzwischen weiter geändert
      if (this.tries < AlarmSync.MAX_TRIES) return this.push(); this.tries = 0; return clean(list, 'DIFFERENT');
    }
    const m = AlarmSync.merge(s.base, AlarmSync.expire(s.mine, s.changedAt), list); this.clear(); this.tries = 0;
    if (same(m, list)) return clean(m, 'SAVED'); this.put({ ...s, mine: m, base: list }, 'SENDING'); this.plan(AlarmSync.DEBOUNCE, () => this.push());
  }
  static key(a) { return `${a.hour}:${a.minute}:${a.repeatMask}`; }
  /** Gleiche Wecker, Reihenfolge egal */
  static same(a, b) { const s = l => l.map(x => AlarmSync.key(x) + !!x.enabled).sort().join(); return s(a) === s(b); }
  /** Eigene Änderungen gegenüber base auf den Stand der Uhr übertragen */
  static merge(base, mine, theirs) {
    const map = l => new Map(l.map(a => [AlarmSync.key(a), a])), b = map(base), m = map(mine), t = map(theirs), k = AlarmSync.key;
    const kept = theirs.flatMap(a => { const old = b.get(k(a)), my = m.get(k(a)); if (!my) return old ? [] : [a]; return [!old || my.enabled !== old.enabled ? my : { ...my, enabled: a.enabled }]; });
    return [...kept, ...mine.filter(a => !b.has(k(a)) && !t.has(k(a)))].slice(0, AlarmSync.MAX);
  }
  /** Einmalige Wecker, deren Zeit seit der Änderung verstrichen ist, nicht am nächsten Tag klingeln lassen */
  static expire(list, changedAt, now = Date.now()) {
    const next = a => { const d = new Date(changedAt); d.setHours(a.hour, a.minute, 0, 0); if (+d <= changedAt) d.setDate(d.getDate() + 1); return +d; };
    return list.map(a => a.enabled && !a.repeatMask && next(a) <= now ? { ...a, enabled: false } : a);
  }
}
