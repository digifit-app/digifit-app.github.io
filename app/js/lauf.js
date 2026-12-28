/* Training als Datei (GPX oder TCX), Kilometer je Schuhpaar und Zeitprognose für Läufe.
   Müssen auf Android (fitness/RunRules.kt), iPhone (Fitness/RunRules.swift) und hier gleich bleiben, Testfälle: training/lauf-testfaelle.json.
   Sportarten stehen hier überall mit ihrer iPhone-Kennung („run“, „walk“ …). */
'use strict';
const RunFile = {
  /** Mit Strecke wird es GPX, ohne Strecke, aber mit Puls TCX. Sonst gibt es nichts zu teilen. */
  kind: (points, beats) => points > 10 ? 'gpx' : beats > 5 ? 'tcx' : null,
  TYPES: { run: 'running', trail: 'running', track: 'running', cycle: 'cycling', mtb: 'cycling', ebike: 'cycling', handcycle: 'cycling', indoorcycle: 'cycling', walk: 'walking', hike: 'hiking', swimopen: 'swimming', swimpool: 'swimming' },
  esc: s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'),
  iso: t => new Date(t).toISOString(),
  /** Nach einer Pause beginnt ein neuer Abschnitt: Es ist mehr Uhrzeit vergangen als Zeit in Bewegung */
  segments(route) {
    const out = []; route.forEach((p, i) => { const a = route[i - 1]; if (!a || (a.s != null && p.s != null && (p.t - a.t) / 1000 - (p.s - a.s) > 5)) out.push([]); out.at(-1).push(p); }); return out;
  },
  /** Puls zum Streckenpunkt: der zeitlich nächste Wert, höchstens 15 Sekunden entfernt */
  beat(hr, t) { let best = null, d = 15001; for (const x of hr) { const e = Math.abs(x.t - t); if (x.v > 0 && e < d) { best = Math.round(x.v); d = e; } } return best; },
  gpx(name, sport, route, hr) {
    const type = this.TYPES[sport], l = [...(hr || [])].sort((a, b) => a.t - b.t); let from = 0;
    const point = p => {
      while (from < l.length && l[from].t < p.t - 15000) from++; let to = from; while (to < l.length && l[to].t <= p.t + 15000) to++; const v = this.beat(l.slice(from, to), p.t);
      return `<trkpt lat="${p.lat.toFixed(6)}" lon="${p.lon.toFixed(6)}">${p.alt != null ? `<ele>${p.alt.toFixed(1)}</ele>` : ''}<time>${this.iso(p.t)}</time>${v ? `<extensions><gpxtpx:TrackPointExtension><gpxtpx:hr>${v}</gpxtpx:hr></gpxtpx:TrackPointExtension></extensions>` : ''}</trkpt>`;
    };
    return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="DigiFit" xmlns="http://www.topografix.com/GPX/1/1" xmlns:gpxtpx="http://www.garmin.com/xmlschemas/TrackPointExtension/v1">\n<metadata><time>${this.iso(route[0].t)}</time></metadata>\n<trk><name>${this.esc(name)}</name>${type ? `<type>${type}</type>` : ''}\n${this.segments(route).map(s => `<trkseg>\n${s.map(point).join('\n')}\n</trkseg>`).join('\n')}\n</trk>\n</gpx>\n`;
  },
  tcx(sport, start, secs, meters, kcal, hr) {
    const type = { running: 'Running', cycling: 'Biking' }[this.TYPES[sport]] || 'Other', l = hr.filter(x => x.v > 0).sort((a, b) => a.t - b.t), v = l.map(x => Math.round(x.v)), beats = (tag, n) => `<${tag}><Value>${n}</Value></${tag}>`;
    return `<?xml version="1.0" encoding="UTF-8"?>\n<TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2">\n<Activities><Activity Sport="${type}"><Id>${this.iso(start)}</Id>\n<Lap StartTime="${this.iso(start)}"><TotalTimeSeconds>${Math.round(secs)}</TotalTimeSeconds><DistanceMeters>${Math.round(meters || 0)}</DistanceMeters><Calories>${Math.round(kcal)}</Calories>${beats('AverageHeartRateBpm', Math.round(v.reduce((a, b) => a + b, 0) / v.length))}${beats('MaximumHeartRateBpm', Math.max(...v))}<Intensity>Active</Intensity><TriggerMethod>Manual</TriggerMethod>\n<Track>\n${l.map((x, i) => `<Trackpoint><Time>${this.iso(x.t)}</Time>${beats('HeartRateBpm', v[i])}</Trackpoint>`).join('\n')}\n</Track></Lap>\n</Activity></Activities>\n</TrainingCenterDatabase>\n`;
  },
};
/* Ein Paar: { id, name, kind: 'run' | 'walk' | 'all', start: km beim Eintragen, limit: km, uses: [ab wann es getragen wird], gone: weggelegt am oder null }.
   Dazu worn: { Startsekunde des Trainings: Kennung des Paars, leer = keines }, wenn jemand bei einem Training etwas anderes ausgewählt hat. */
const Shoes = {
  LIMIT: 700, LIMITS: [300, 1500], KINDS: [['run', 'Laufen'], ['walk', 'Gehen'], ['all', 'Beides']],
  FEET: { run: 'run', trail: 'run', track: 'run', walk: 'walk', hike: 'walk', snowshoe: 'walk' },
  key: start => String(Math.floor(start / 1000)),
  fits: (shoe, kind) => shoe.kind === 'all' || shoe.kind === kind,
  /** Das Paar, das zu dieser Zeit dran war: das zuletzt ausgewählte, das passt und noch nicht weggelegt war */
  at(shoes, kind, t) {
    let best = null, at = -Infinity; for (const x of shoes) { if (!this.fits(x, kind) || (x.gone != null && x.gone <= t)) continue; for (const u of x.uses) if (u <= t && u > at) { best = x; at = u; } } return best;
  },
  of(state, sport, start) {
    const kind = this.FEET[sport]; if (!kind) return null; const k = state.worn[this.key(start)]; if (k != null) return state.shoes.find(x => x.id === k) || null; return this.at(state.shoes, kind, start);
  },
  /** Kilometer je Paar; workouts: [{ sport, start, meters }] */
  km(state, workouts) {
    const m = {}; state.shoes.forEach(x => { m[x.id] = x.start; }); workouts.forEach(w => { if (!(w.meters > 0)) return; const x = this.of(state, w.sport, w.start); if (x) m[x.id] += w.meters / 1000; }); return m;
  },
  /** 0 = gut, 1 = bald durch (ab 80 %), 2 = Zeit für neue */
  level: (km, limit) => km >= limit ? 2 : km >= limit * .8 ? 1 : 0,
  note(km, limit) { const l = this.level(km, limit); if (l === 2) return 'Zeit für neue Schuhe'; const n = Math.max(10, Math.round((limit - km) / 10) * 10); return l ? `Bald durch, noch etwa ${n} km` : `Noch etwa ${n} km`; },
};
const RunForecast = {
  GOALS: [[5000, '5 km'], [10000, '10 km'], [21097.5, 'Halbmarathon'], [42195, 'Marathon']], DAYS: 90, EXP: 1.06,
  /** Welche Läufe zählen: ab 3 km, Tempo zwischen 2:30 und 12:00 min pro km */
  counts(r) { const p = r.secs / (r.meters / 1000); return r.meters >= 3000 && p >= 150 && p <= 720; },
  /** Formel von Riegel, je Strecke der beste Lauf. Ein Lauf darf höchstens auf das Fünffache hochgerechnet werden. runs: [{ start, secs, meters }] */
  of(runs, from, to) {
    const l = runs.filter(r => r.start >= from && r.start < to && this.counts(r)), out = [];
    this.GOALS.forEach(([m, label], goal) => { let best = null; l.forEach(r => { if (r.meters * 5 < m) return; const secs = r.secs * (m / r.meters) ** this.EXP; if (!best || secs < best.secs) best = { goal, label, secs, pace: secs / (m / 1000), run: r }; }); if (best) out.push(best); });
    return out;
  },
  /** Unter einer Stunde auf 10 Sekunden, darüber auf Minuten gerundet: genauer ist eine Prognose nicht */
  text(secs) { const s = Math.round(secs / 10) * 10; if (s < 3600) return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} min`; const m = Math.round(secs / 60); return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`; },
  pace(s) { const n = Math.round(s); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; },
  /** Vergleich mit den drei Monaten davor auf der kürzesten gemeinsamen Strecke, ab 1 % Unterschied */
  trend(now, before) {
    for (const n of now) { const b = before.find(x => x.goal === n.goal); if (!b) continue; const d = b.secs - n.secs; if (Math.abs(d) < b.secs * .01) return `Auf ${n.label} bist du so schnell wie in den drei Monaten davor.`; const s = Math.max(10, Math.round(Math.abs(d) / 10) * 10), t = s < 60 ? `${s} Sekunden` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} min`; return `Auf ${n.label} bist du etwa ${t} ${d > 0 ? 'schneller' : 'langsamer'} als in den drei Monaten davor.`; }
    return null;
  },
};
