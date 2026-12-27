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
