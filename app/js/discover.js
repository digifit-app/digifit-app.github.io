/* Entdecken: Suche in der Nähe und Merkliste (Android: fitness/Discover.kt, iPhone: Fitness/Discover.swift). Die Regeln der Suche (fold, find) müssen auf allen dreien gleich bleiben. */
'use strict';
const Discover = {
  /** Rubriken, Arten und Ideen aus data/entdecken.json, null = noch nicht geladen */
  cat: sig(null), plzs: null, tiles: new Map(),
  /** Zuletzt gewählter Ort und Umkreis */
  where: fileSig('discover.json', { plz: '', km: 5 }),
  async text(path) { const r = await fetch(path); if (r.status === 404) return ''; if (!r.ok) throw Error(r.status); return r.text(); },
  async load() { if (!this.cat.peek()) this.cat(JSON.parse(await this.text('data/entdecken.json'))); return this.cat.peek(); },
  /** Mitte des PLZ-Gebiets. Fehlt eine Nummer, zählt die nächste mit denselben ersten drei Ziffern. */
  async center(plz) {
    this.plzs ??= new Map((await this.text('data/plz.txt')).trim().split('\t').map(x => { const [p, a, b] = x.split(' '); return [p, { lat: +a, lon: +b }]; }));
    if (this.plzs.has(plz)) return this.plzs.get(plz); let best = null; for (const k of this.plzs.keys()) if (k.startsWith(plz.slice(0, 3)) && (!best || Math.abs(k - plz) < Math.abs(best - plz))) best = k; return best && this.plzs.get(best);
  },
  /** Eine Kachel ist etwa 35 mal 55 km groß. Nur daran könnte der Server die Gegend erkennen. */
  tile(n) { if (!this.tiles.has(n)) { const p = this.text(`orte/${n}.txt`).then(t => t.split('\n').filter(Boolean)); p.catch(() => this.tiles.delete(n)); this.tiles.set(n, p); } return this.tiles.get(n); },
  /** Alle Orte im Umkreis, der nächste zuerst */
  async near(lat, lon, km) {
    const kinds = (await this.load()).arten, f = Math.cos(lat * Math.PI / 180), da = km / 111.2, dl = da / f, cell = x => Math.floor(x * 2), jobs = [], out = [];
    for (let a = cell(lat - da); a <= cell(lat + da); a++) for (let b = cell(lon - dl); b <= cell(lon + dl); b++) jobs.push(this.tile(`${a}_${b}`).then(l => [a, b, l]));
    for (const [a, b, l] of await Promise.all(jobs)) for (const z of l) {
      const p = z.split('\t'); if (p.length < 6) continue; const la = a / 2 + p[4] / 1e4, lo = b / 2 + p[5] / 1e4, d = Math.hypot(la - lat, (lo - lon) * f) * 111.2; if (d > km) continue;
      const k = p[0].split(',').map(Number); out.push({ kinds: k, km: d, place: { name: p[1], kind: kinds[k[0]].titel, street: p[2], city: p[3], lat: la, lon: lo, phone: p[6] || '', web: p[7] || '', hours: p[8] || '' } });
    }
    return out.sort((x, y) => x.km - y.km);
  },
  /** Kleinbuchstaben ohne Umlaute, Bindestriche und Satzzeichen, damit „Yoga-Studio“ und „yoga studio“ gleich sind */
  fold: s => s.normalize('NFC').toLowerCase().replace(/[äöüéè]/g, c => ({ ä: 'a', ö: 'o', ü: 'u' })[c] || 'e').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, ' ').trim(),
  skip: new Set(['in', 'der', 'die', 'das', 'und', 'fur', 'bei', 'mir', 'nahe', 'ein', 'eine', 'einen', 'zum', 'zur']),
  /** „Zahnärztin“, „Zahnärzte“ und „Kardiologin“ finden dasselbe wie „Zahnarzt“ und „Kardiologe“ */
  stem: w => /(arztin|login|peutin)$/.test(w) ? w.slice(0, -2) : w.length > 5 && w.endsWith('arzte') ? w.slice(0, -1) : w,
  /** Jedes Wort der Suche muss passen: am Anfang eines Wortes der Art oder irgendwo in Name und Adresse */
  find(l, query, group = '', kind = -1) {
    const arten = this.cat.peek().arten, words = this.fold(query).split(' ').filter(w => w && !this.skip.has(w)).map(this.stem), byKind = arten.map(k => { const t = ' ' + this.fold(`${k.titel} ${k.worte}`); return words.map(w => t.includes(' ' + w)); });
    return l.filter(s => (!group || s.kinds.some(k => arten[k].gruppe === group)) && (kind < 0 || s.kinds.includes(kind)) && words.every((w, i) => s.kinds.some(k => byKind[k][i]) || (s.key ??= this.fold(`${s.place.name} ${s.place.street} ${s.place.city}`)).includes(w)));
  },
  km: k => k < 1 ? Math.max(1, Math.trunc(k * 20)) * 50 + ' m' : nf(k, 1) + ' km',
};
/** Ein Ort. Tischtennisplatten und Trimm-Pfade haben oft keinen Namen. */
const Place = {
  title: p => p.name || p.kind, address: p => [p.street, p.city].filter(Boolean).join(', '),
  url: p => !p.web ? '' : /^http:\/\//i.test(p.web) ? p.web : 'https://' + p.web, map: p => `https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lon}#map=18/${p.lat}/${p.lon}`,
};
/** Merkliste, das Neueste zuerst. Liegt nur in diesem Browser. */
const Wishes = {
  list: fileSig('wishes.json', []),
  of(p) { return this.list().find(w => w.place && Place.title(w.place) === Place.title(p) && w.place.lat === p.lat && w.place.lon === p.lon); }, idea(i) { return this.list().find(w => !w.place && w.title === i.titel); },
  add(o) { if (o.title.trim()) this.list([{ title: '', text: '', place: null, search: '', note: '', done: false, added: Date.now(), id: uuid(), ...o }, ...this.list.peek()]); },
  put(w) { this.list(this.list.peek().map(x => x.id === w.id ? w : x)); }, remove(w) { this.list(this.list.peek().filter(x => x.id !== w.id)); },
  drop(w) { const old = this.list.peek(); this.remove(w); undoable('Von der Merkliste genommen.', () => this.list(old)); },
};

/** Öffnungszeiten lesen: „Jetzt geöffnet bis 18:00“. Was sich nicht sicher lesen lässt, bleibt ohne Hinweis.
 *  Gleiche Regeln in Android (fitness/OpenHours.kt) und auf dem iPhone (Fitness/OpenHours.swift), gemeinsame Testfälle: gesundheit/testfaelle.json */
const OpenHours = (() => {
  const DAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So', 'Feiertag'], NAMES = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'], DAY = 1440;
  const minute = s => { const m = /^(\d{1,2}):(\d{2})$/.exec(s), v = m ? m[1] * 60 + +m[2] : -1; return v <= DAY ? v : -1; };
  /** „Mo“, „Mo–Fr“ oder „Feiertag“ als Nummern (0 = Montag, 7 = Feiertag), sonst null */
  const days = w => { const [a, b = a, c] = w.split('–').map(x => DAYS.indexOf(x)); if (a < 0 || b < 0 || c !== undefined) return null; if (a === b) return [a]; if (a > 6 || b > 6) return null; const out = []; for (let i = a; ; i = (i + 1) % 7) { out.push(i); if (i === b) return out; } };
  /** Je Tag die Zeiten in Minuten, `holiday`: steht etwas zu Feiertagen da? null = nicht sicher lesbar */
  function parse(text) {
    if (text.trim() === 'Immer offen') return { week: DAYS.map(() => [[0, DAY]]), holiday: true };
    const week = DAYS.map(() => []); let known = false, holiday = false;
    for (const rule of text.split(';')) {
      const day = DAYS.map(() => null); let set = [], used = false;
      for (const raw of rule.split(',')) {
        let rest = raw.trim(); const w = rest.split(' ')[0], d = days(w);
        if (d) { if (used) { set = []; used = false; } set.push(...d); rest = rest.slice(w.length).trim(); if (!rest) continue; }
        const [a, b, c] = rest.split('–').map(minute), time = c === undefined && a >= 0 && b >= 0, wish = /vereinbarung|absprache|anfrage/i.test(rest);
        if (!time && !wish && rest !== 'zu') return null;
        // Ohne Tag davor gilt die Zeit für alle Tage, „nach Vereinbarung“ allein sagt nichts
        if (!set.length) { if (wish) continue; set = DAYS.map((_, i) => i); }
        used = true; if (time) known = true;
        for (const i of set) { day[i] ||= []; if (time) day[i].push([a, b > a ? b : b + DAY]); else if (rest === 'zu') day[i] = []; }
      }
      if (set.length && !used) return null;
      day.forEach((l, i) => { if (l) { week[i] = l.sort((x, y) => x[0] - y[0]); if (i === 7) holiday = true; } });
    }
    return known ? { week, holiday } : null;
  }
  const date = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n), easter = y => { const a = y % 19, b = Math.floor(y / 100), c = y % 100, h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30, l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - c % 4) % 7, m = h + l - 7 * Math.floor((a + 11 * h + 22 * l) / 451) + 114; return new Date(y, Math.floor(m / 31) - 1, m % 31 + 1); };
  /** 0 = gewöhnlicher Tag, 1 = Feiertag in ganz Deutschland, 2 = nur in manchen Ländern oder Heiligabend und Silvester */
  function kind(d) {
    const k = d.getDate() + '.' + (d.getMonth() + 1), e = Math.round((date(d, 0) - easter(d.getFullYear())) / 864e5);
    if (['1.1', '1.5', '3.10', '25.12', '26.12'].includes(k) || [-2, 0, 1, 39, 49, 50].includes(e)) return 1;
    return ['6.1', '8.3', '15.8', '20.9', '31.10', '1.11', '24.12', '31.12'].includes(k) || e === 60 || (d.getMonth() === 10 && d.getDay() === 3 && d.getDate() > 15 && d.getDate() < 23) ? 2 : 0;
  }
  const clock = m => { const t = m === DAY ? DAY : m % DAY; return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
  /** { open, text } oder null, wenn die Zeiten nicht sicher zu lesen sind */
  function status(text, now = new Date()) {
    const x = parse(text); if (!x) return null;
    if (x.week.slice(0, 7).every(l => l.some(([a, b]) => a === 0 && b === DAY))) return { open: true, text: 'Rund um die Uhr geöffnet' };
    const day = n => { const d = date(now, n), k = kind(d); return k === 0 ? x.week[(d.getDay() + 6) % 7] : k === 1 && x.holiday ? x.week[7] : null; };
    const min = now.getHours() * 60 + now.getMinutes(); let end = -1;
    // Auch die Zeiten von gestern, die über Mitternacht gehen, und Zeiten, die aneinander anschließen
    const grow = (n, at) => { for (const [a, b] of day(n) || []) if (a + n * DAY <= at && b + n * DAY > Math.max(at, end)) end = b + n * DAY; };
    grow(-1, min); grow(0, min);
    if (end >= 0) { for (let i = 0; i < 20; i++) { const was = end, n = Math.floor(end / DAY); grow(n - 1, was); grow(n, was); if (end === was) break; } return { open: true, text: end - min > DAY ? 'Jetzt geöffnet' : 'Jetzt geöffnet bis ' + clock(end) }; }
    if (!day(0)) return null;
    for (let n = 0; n < 8; n++) {
      const l = day(n); if (!l) break;
      const t = l.find(([a]) => n > 0 || a > min); if (!t) continue;
      return { open: false, text: 'Geschlossen, öffnet ' + (n === 0 ? '' : n === 1 ? 'morgen ' : (n === 7 ? 'nächsten ' : '') + NAMES[(date(now, n).getDay() + 6) % 7] + ' ') + 'um ' + clock(t[0]) };
    }
    return { open: false, text: 'Gerade geschlossen' };
  }
  return { parse, status, kind };
})();
