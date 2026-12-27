/* Rennen gegen sich selbst: findet beim Laufen die Strecke von früher wieder und misst, wie weit man vorn oder zurück liegt.
   Die Regeln müssen auf Android (fitness/Race.kt), iPhone (Fitness/Race.swift) und hier gleich bleiben, Testfälle: rennen/testfaelle.json. */
'use strict';
const RACE = { minLength: 500, step: 8, reach: 45, joinTrack: 500, joinLive: 1000, roll: 20, lock: 250, giveUp: 150, off: 60, goal: 25, near: 1600, most: 40 };

/** Eine frühere Strecke: Punkte mit Weg (m) und bewegter Zeit (s) ab dem Start */
class RaceTrack {
  /** route: [{ lat, lon, t (ms), s? (bewegte Sekunden) }]. null, wenn sie zu kurz ist oder keine Zeiten hat */
  static of(id, route) {
    if (route.length < 2) return null; const r = new RaceTrack(); r.id = id; r.lat0 = route[0].lat; r.lon0 = route[0].lon; r.kx = 111320 * Math.cos(r.lat0 * Math.PI / 180); r.ky = 110574;
    const pts = [{ x: 0, y: 0, m: 0, s: 0 }]; let sec = 0, m = 0, px = 0, py = 0;
    for (let i = 1; i < route.length; i++) {
      const a = route[i - 1], b = route[i], [x, y] = r.xy(b), raw = Math.hypot(x - px, y - py); px = x; py = y; let dt;
      if (a.s != null && b.s != null) dt = b.s - a.s; else { dt = (b.t - a.t) / 1000; if (dt > 60 && raw / dt < 0.5) dt = 0; } // ältere Läufe: langes Stehen ist eine Pause
      sec += Math.max(0, dt); const l = pts[pts.length - 1], d = Math.hypot(x - l.x, y - l.y); if (d >= RACE.step || i === route.length - 1) { m += d; pts.push({ x, y, m, s: sec }); }
    }
    if (m < RACE.minLength || sec <= 0) return null; r.pts = pts; r.length = m; r.seconds = sec; return r;
  }
  xy(p) { return [(p.lon - this.lon0) * this.kx, (p.lat - this.lat0) * this.ky]; }
  place(p) { return { lat: this.lat0 + p.y / this.ky, lon: this.lon0 + p.x / this.kx }; }
  /** Erstes Teilstück, das bis zur Stelle [v] reicht (key: 'm' oder 's') */
  seg(v, key) { let lo = 1, hi = this.pts.length - 1; while (lo < hi) { const k = (lo + hi) >> 1; if (this.pts[k][key] < v) lo = k + 1; else hi = k; } return lo; }
  mix(v, key, out) { const i = this.seg(v, key), a = this.pts[i - 1], b = this.pts[i], w = b[key] - a[key], f = w > 0 ? Math.min(1, Math.max(0, (v - a[key]) / w)) : 1; return a[out] + (b[out] - a[out]) * f; }
  /** Die Strecke für die Karte */
  get line() { return this.drawn ||= this.pts.map(p => this.place(p)); }
  secondsAt(m) { return this.mix(m, 'm', 's'); }
  metersAt(s) { return this.mix(s, 's', 'm'); }
  pointAt(m) { return this.place({ x: this.mix(m, 'm', 'x'), y: this.mix(m, 'm', 'y') }); }
  /** Beste Stelle zwischen lo und hi Metern, höchstens 45 m neben der Strecke; cost bewertet Abstand und Stelle */
  find(p, lo, hi, cost) {
    const [x, y] = this.xy(p); let best = null, bc = Infinity;
    for (let i = this.seg(lo, 'm'); i < this.pts.length; i++) {
      const a = this.pts[i - 1], b = this.pts[i]; if (a.m > hi) break; const dx = b.x - a.x, dy = b.y - a.y, w = dx * dx + dy * dy, f = w > 0 ? Math.min(1, Math.max(0, ((x - a.x) * dx + (y - a.y) * dy) / w)) : 0;
      const m = a.m + (b.m - a.m) * f, d = Math.hypot(x - a.x - dx * f, y - a.y - dy * f); if (d > RACE.reach || m < lo || m > hi) continue; const c = cost(d, m); if (c < bc) { bc = c; best = m; }
    }
    return best;
  }
}

/** Verfolgt eine frühere Strecke mit: warten, dabei, verloren, im Ziel */
class RaceFollower {
  constructor(track) { this.track = track; this.state = 'wait'; this.pos = 0; this.first = 0; this.from = 0; this.away = 0; this.sec0 = 0; this.raw = 0; this.hit = false; }
  get done() { return this.pos - this.from; }
  step(p, moved, total, sec) {
    const t = this.track; this.hit = false;
    if (this.state === 'wait') {
      if (total > RACE.joinLive) { this.state = 'lost'; return; }
      const m = t.find(p, 0, Math.min(RACE.joinTrack, t.length / 2), (d, m) => d + 0.1 * m); if (m == null) return;
      this.state = 'on'; this.pos = this.first = this.from = m; this.sec0 = sec; this.away = 0; this.raw = 0; this.hit = true; return;
    }
    if (this.state !== 'on') return; this.away += moved; const want = this.pos + this.away, m = t.find(p, this.pos - 30, this.pos + 40 + 2 * this.away, (d, m) => d + 0.25 * Math.abs(m - want));
    if (m == null) { if (this.away > RACE.giveUp) { this.state = this.done < RACE.lock ? 'wait' : 'lost'; this.away = 0; } return; }
    this.pos = Math.max(this.pos, m); this.away = 0; this.hit = true;
    if (this.pos - this.first < RACE.roll) { this.from = this.pos; this.sec0 = sec; } // fliegender Start: Stehen auf den ersten Metern zählt bei beiden nicht
    this.raw = (sec - this.sec0) - (t.secondsAt(this.pos) - t.secondsAt(this.from)); if (this.pos >= t.length - RACE.goal) this.state = 'done';
  }
}

/** Ein Rennen. tracks: neueste zuerst, mode: 'last' oder 'best'. Zeiten in bewegten Sekunden, gap > 0 heißt zurück. */
class RaceEngine {
  constructor(tracks, mode) { this.mode = mode; this.all = tracks.map(t => new RaceFollower(t)); this.rival = null; this.state = tracks.length ? 'search' : 'none'; this.total = 0; this.last = null; this.gap = 0; this.fix = 0; this.lead = 0; this.saidAt = -1e9; this.half = 0; this.final = false; }
  /** Neuer GPS-Punkt. Gibt den Satz zurück, der jetzt angesagt werden soll, sonst null */
  point(p, sec, meters) {
    let moved = 0; if (this.last) { const k = Math.cos(p.lat * Math.PI / 180) * 111320; moved = Math.hypot((p.lon - this.last.lon) * k, (p.lat - this.last.lat) * 110574); } this.last = p; this.total += moved;
    if (this.state === 'done') return null; this.all.forEach(f => f.step(p, moved, this.total, sec)); let say = null; const r = this.rival;
    if (r && r.state === 'lost') { const n = this.pick(); if (n) { this.take(n, sec); say = `Andere Strecke. Du trittst jetzt gegen dich selbst vom ${raceDay(n.track.id)} an.`; } else { this.rival = null; this.state = 'lost'; say = 'Andere Strecke. Das Rennen ist zu Ende.'; } }
    else if (r) {
      if (r.hit) { this.gap += 0.25 * (r.raw - this.gap); this.fix = sec; }
      if (r.state === 'done') { this.state = 'done'; return this.tell(sec, `Ziel erreicht. ${this.status()}${this.gap <= -3 ? ' Stark!' : ''}`); }
      this.state = r.away > RACE.off ? 'off' : 'race'; const side = this.gap <= -5 ? -1 : this.gap >= 5 ? 1 : 0, half = Math.trunc(meters / 500), left = r.track.length - r.pos;
      if (this.state === 'race') {
        if (!this.final && left <= 200 && r.track.length >= 1000) { this.final = true; say = `Noch ${Math.max(50, Math.round(left / 50) * 50)} Meter. ${this.status()}`; }
        else if (!this.final && half > this.half && half % 2 === 1) say = this.status();
        else if (side && this.lead && side !== this.lead && sec - this.saidAt >= 60) say = side < 0 ? 'Du liegst jetzt vorn.' : this.mode === 'best' ? 'Deine Bestzeit zieht vorbei.' : 'Dein letztes Mal zieht vorbei.';
      }
      if (side) this.lead = side; this.half = Math.max(this.half, half);
    } else {
      const n = this.pick(); if (n) { this.take(n, sec); this.half = Math.trunc(meters / 500); say = `Strecke erkannt. Du trittst gegen dich selbst vom ${raceDay(n.track.id)} an. ${this.status()}`; }
      else if (this.state === 'search' && !this.all.some(f => f.state === 'wait' || f.state === 'on')) this.state = 'none';
    }
    return say ? this.tell(sec, say) : null;
  }
  tell(sec, t) { this.saidAt = sec; return t; }
  take(f, sec) { this.rival = f; this.state = 'race'; this.gap = f.raw; this.fix = sec; this.lead = this.gap <= -5 ? -1 : this.gap >= 5 ? 1 : 0; this.final = false; }
  /** Gegner: der jüngste passende Lauf. Bei „best“ der schnellste, der ähnlich lang ist wie der jüngste */
  pick() {
    const on = this.all.filter(f => f.state === 'on' && f.done >= RACE.lock); if (!on.length) return null; const a = on[0]; if (this.mode !== 'best') return a; const pace = f => f.track.seconds / f.track.length;
    return on.filter(f => f.track.length >= 0.8 * a.track.length && f.track.length <= 1.25 * a.track.length).reduce((b, f) => pace(f) < pace(b) ? f : b, a);
  }
  /** Abstand in Sekunden, auch wenn man gerade steht und keine Punkte mehr kommen */
  gapAt(sec) { return this.gap + (this.state === 'race' ? Math.max(0, sec - this.fix - 4) : 0); }
  /** Stand für die Anzeige */
  view(sec) {
    const r = this.rival; if (!r) return { state: this.state }; const t = r.track, gap = this.gapAt(sec), at = t.metersAt(Math.max(0, t.secondsAt(r.pos) + gap));
    return { state: this.state, gap, day: t.id, meters: at - r.pos, pos: r.pos, length: t.length, track: t, ghost: t.pointAt(at) };
  }
  status(sec = null) { return raceSpoken(sec == null ? this.gap : this.gapAt(sec), this.mode); }
  /** Für die Kilometer-Ansage: der Stand, wenn gerade ein Rennen läuft */
  extra(sec) { if (this.state !== 'race') return ''; this.saidAt = sec; return ' ' + this.status(sec); }
  /** Zeile fürs Ergebnis nach dem Training */
  summary() {
    const r = this.rival; if (!r || (this.state !== 'done' && r.done < RACE.minLength)) return null; const n = Math.round(Math.abs(this.gap)), d = new Date(r.track.id), day = `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.`;
    const km = (Math.round((this.state === 'done' ? r.track.length : r.pos) / 10) / 100).toFixed(2).replace('.', ','); const how = n === 0 ? 'genauso schnell wie' : `${raceTime(n)} ${this.gap < 0 ? 'schneller' : 'langsamer'} als`;
    return this.state === 'done' ? `Rennen: ${how} am ${day} (${km} km)` : `Rennen: nach ${km} km ${how} am ${day}`;
  }
}
/** „12 s“ oder „1:05 min“ */
function raceTime(n) { return n < 60 ? `${n} s` : `${Math.trunc(n / 60)}:${String(n % 60).padStart(2, '0')} min`; }
/** Zum Vorlesen */
function raceSpoken(gap, mode) {
  const than = mode === 'best' ? 'bei deiner Bestzeit' : 'beim letzten Mal', n = Math.round(Math.abs(gap)); if (Math.abs(gap) < 3) return `Du bist genauso schnell wie ${than}.`;
  const m = Math.trunc(n / 60), s = n % 60, t = [m ? (m === 1 ? '1 Minute' : `${m} Minuten`) : '', s ? (s === 1 ? '1 Sekunde' : `${s} Sekunden`) : ''].filter(Boolean).join(' '); return `${t} ${gap < 0 ? 'schneller' : 'langsamer'} als ${than}.`;
}
const RACE_MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
function raceDay(ms) { const d = new Date(ms); return `${d.getDate()}. ${RACE_MONTHS[d.getMonth()]}`; }
/** Passende frühere Trainings: gleiche Sportart, Start in der Nähe, neueste zuerst. list: [{ start, sport, route }] */
function raceTracks(list, sport, p) {
  const out = [], k = Math.cos(p.lat * Math.PI / 180) * 111320;
  for (const w of [...list].sort((a, b) => b.start - a.start)) { if (out.length >= RACE.most) break; const a = w.route?.[0]; if (w.sport !== sport || !a || Math.hypot((a.lon - p.lon) * k, (a.lat - p.lat) * 110574) > RACE.near) continue; const t = RaceTrack.of(w.start, w.route); if (t) out.push(t); }
  return out;
}
if (typeof module !== 'undefined') module.exports = { RACE, RaceTrack, RaceFollower, RaceEngine, raceTime, raceSpoken, raceDay, raceTracks };
