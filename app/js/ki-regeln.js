/* KI-Trainer: Aus Körperpunkten werden Winkel, Wiederholungen und Haltungsfehler. Reine Regeln ohne Kamera und ohne Anzeige.
   Die Punkte kommen von der Haltungserkennung (33 Punkte wie bei MediaPipe Pose, x und y von 0 bis 1, dazu wie sicher der Punkt zu sehen ist).
   Android und iPhone müssen genauso rechnen, gemeinsame Fälle in ki-trainer/testfaelle.json.
   Grundsatz: Was aus dieser Richtung nicht sicher zu sehen ist, wird nicht bewertet, und das sagt die App auch. */
'use strict';
const KiRegeln = (() => {
  const L = { ohr: 7, schulter: 11, ellbogen: 13, hand: 15, huefte: 23, knie: 25, fuss: 27, ferse: 29, zeh: 31 }, GRAD = 180 / Math.PI;
  const mitte = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], weit = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), halt = (x, a, b) => Math.min(b, Math.max(a, x));
  /** Winkel bei b, 180 = gestreckt */
  const winkel = (a, b, c) => { const d = Math.abs(Math.atan2(a[1] - b[1], a[0] - b[0]) - Math.atan2(c[1] - b[1], c[0] - b[0])) * GRAD; return d > 180 ? 360 - d : d; };
  /** Neigung der Strecke unten→oben gegen die Senkrechte, 0 = aufrecht, 90 = waagerecht */
  const neigung = (unten, oben) => Math.abs(Math.atan2(oben[0] - unten[0], unten[1] - oben[1])) * GRAD;

  /** Glättet die Punkte, damit ein Zittern keine Fehler auslöst */
  class Glatt {
    constructor(ms = 70) { this.ms = ms; this.p = null; this.t = 0; }
    neu(roh, t) { const k = this.p && t - this.t < 600 ? 1 - Math.exp(-(t - this.t) / this.ms) : 1; this.t = t; this.p = roh.map((r, i) => k === 1 ? [...r] : r.map((v, j) => this.p[i][j] + (v - this.p[i][j]) * k)); return this.p; }
  }
  /** Merkt sich, wie lang der Oberschenkel im Bild ist, wenn er senkrecht steht. Daraus folgt die Tiefe auch von vorn, wo der Kniewinkel nicht zu sehen ist. */
  class Mass {
    constructor() { this.b = [0, 0]; this.a = [0, 0]; }
    merke(alt, neu) { return neu > alt ? alt + (neu - alt) * .5 : alt + (neu - alt) * .002; }
  }

  /** Alle Werte eines Bildes. p = Punkte, seite = Breite durch Höhe des Bildes */
  function werte(p, seite, mass) {
    const q = p.map(k => [k[0] * seite, k[1]]), v = i => p[i][2] ?? 1, S = s => Object.fromEntries(Object.entries(L).map(([n, i]) => [n, q[i + s]]));
    const li = S(0), re = S(1), sm = mitte(li.schulter, re.schulter), hm = mitte(li.huefte, re.huefte), fm = mitte(li.fuss, re.fuss), rumpf = Math.max(1e-6, weit(sm, hm));
    const sicht = s => ['schulter', 'huefte', 'knie', 'fuss', 'ellbogen'].reduce((a, n) => a + v(L[n] + s), 0), nah = sicht(0) >= sicht(1) ? 0 : 1;
    const o = { p, q, nah, rumpf, breite: weit(li.schulter, re.schulter) / rumpf, knie: [], ellbogen: [], schenkel: [], arm: [], hoch: [], huefte: [], fusshoch: [] };
    [li, re].forEach((k, s) => {
      o.knie[s] = winkel(k.huefte, k.knie, k.fuss); o.ellbogen[s] = winkel(k.schulter, k.ellbogen, k.hand); o.huefte[s] = winkel(k.schulter, k.huefte, k.knie); o.arm[s] = winkel(k.huefte, k.schulter, k.ellbogen);
      const l = weit(k.huefte, k.knie), arm = weit(k.schulter, k.ellbogen) + weit(k.ellbogen, k.hand); mass.b[s] = mass.b[s] ? mass.merke(mass.b[s], l) : l; mass.a[s] = mass.a[s] ? mass.merke(mass.a[s], arm) : arm;
      o.schenkel[s] = Math.acos(halt((k.knie[1] - k.huefte[1]) / Math.max(l, mass.b[s]), -1, 1)) * GRAD; o.hoch[s] = (k.schulter[1] - k.hand[1]) / Math.max(1e-6, mass.a[s]); o.fusshoch[s] = k.fuss[1];
    });
    const n = [li, re][nah]; o.n = n; o.kn = o.knie[nah]; o.en = o.ellbogen[nah]; o.hn = o.huefte[nah]; o.an = o.arm[nah]; o.neig = neigung(hm, sm);
    // Körperlinie Schulter–Fuß: liegt die Hüfte darunter (+) oder darüber (−), im Verhältnis zur Länge
    const dx = n.fuss[0] - n.schulter[0], lang = Math.max(1e-6, weit(n.schulter, n.fuss)), auf = Math.abs(dx) < 1e-6 ? n.huefte[1] : n.schulter[1] + (n.huefte[0] - n.schulter[0]) / dx * (n.fuss[1] - n.schulter[1]);
    o.durch = (n.huefte[1] - auf) / lang; o.liegt = neigung(n.fuss, n.schulter);
    o.kniebreite = weit(li.knie, re.knie) / Math.max(1e-6, weit(li.fuss, re.fuss)); o.stand = weit(li.fuss, re.fuss) / Math.max(1e-6, weit(li.schulter, re.schulter)); o.becken = Math.abs(Math.atan2(li.huefte[1] - re.huefte[1], Math.abs(li.huefte[0] - re.huefte[0]) + 1e-6)) * GRAD;
    o.ferse = (n.zeh[1] - n.ferse[1]) / Math.max(1e-6, weit(n.zeh, n.ferse)); o.standfuss = Math.abs(li.fuss[1] - re.fuss[1]) / rumpf; o.sicht = i => v(i); return o;
  }
  /** Woher die Kamera schaut */
  const richtung = m => m.breite > .55 ? 'vorn' : m.breite < .38 ? 'seite' : 'schraeg';
  const beide = l => (l[0] + l[1]) / 2, max = l => Math.max(l[0], l[1]);

  // ------------------------------------------------------------ Übungen
  /* wert: wie weit die Bewegung gerade ist. ab: Bewegung beginnt, zaehlt: ab hier eine Wiederholung, gut: voller Weg, zu: wieder am Anfang.
     Fehler: wann = gipfel (am tiefsten oder höchsten Punkt), immer (muss etwas andauern) oder ende. sicht = nur aus dieser Richtung bewertet.
     t = Spielraum in Grad: locker +8, normal 0, streng −6. */
  const F = {
    tiefe: (gut, was = 'schenkel') => ({ id: 'tiefe', wann: 'gipfel', teile: ['huefte', 'knie'], f: (m, t, r) => r.top < gut - t }),
    durch: { id: 'haengt', wann: 'immer', teile: ['schulter', 'huefte', 'fuss'], f: (m, t) => m.durch > .06 + t * .003 },
    bock: { id: 'bock', wann: 'immer', teile: ['schulter', 'huefte', 'fuss'], f: (m, t) => m.durch < -.12 - t * .003 },
    vor: (g, sicht = 'seite') => ({ id: 'vorgebeugt', wann: 'immer', teile: ['schulter', 'huefte'], sicht, f: (m, t) => m.neig > g + t }),
    schnell: ms => ({ id: 'tempo', wann: 'ende', teile: [], f: (m, t, r) => r.hin < ms - t * 15 }),
  };
  const BEINE = ['schulter', 'huefte', 'knie', 'fuss'], ARME = ['schulter', 'ellbogen', 'hand', 'huefte'];
  const hocke = (gut = 72) => ({ art: 'reps', sicht: 'egal', lage: 'steht', braucht: BEINE, wert: m => beide(m.schenkel), ab: 32, zaehlt: 48, gut, zu: 26, sport: 'CALISTHENICS', fehler: [F.tiefe(gut), { id: 'knieinnen', wann: 'gipfel', teile: ['knie'], sicht: 'vorn', f: (m, t, r) => m.stand > .75 && r.kn / r.k < .98 - t * .01 }, { id: 'stand', wann: 'gipfel', teile: ['fuss'], sicht: 'vorn', f: (m, t) => m.stand < .7 - t * .01 }, F.vor(52), { id: 'fersen', wann: 'immer', teile: ['fuss', 'ferse', 'zeh'], sicht: 'seite', f: (m, t) => m.ferse > .45 + t * .015 }, F.schnell(450)] });
  const stuetz = { art: 'zeit', sicht: 'seite', lage: 'liegt', braucht: BEINE, drin: m => m.liegt > 55 && m.kn > 135 && m.hn > 110, sport: 'CALISTHENICS', fehler: [F.durch, F.bock] };
  const drueck = { art: 'reps', sicht: 'seite', lage: 'liegt', braucht: ['schulter', 'ellbogen', 'hand', 'huefte', 'fuss'], bereit: m => m.liegt > 55, wert: m => 180 - m.en, ab: 42, zaehlt: 62, gut: 82, zu: 34, sport: 'CALISTHENICS', fehler: [{ id: 'tiefe', wann: 'gipfel', teile: ['ellbogen'], f: (m, t, r) => r.top < 82 - t }, F.durch, F.bock, F.schnell(350)] };
  const schritt = { art: 'reps', sicht: 'seite', lage: 'steht', braucht: BEINE, wert: m => max(m.schenkel), ab: 42, zaehlt: 56, gut: 70, zu: 38, sport: 'CALISTHENICS', fehler: [{ id: 'tiefe', wann: 'gipfel', teile: ['huefte', 'knie'], f: (m, t, r) => r.top < 70 - t }, F.vor(25), F.schnell(400)] };
  const heben = { art: 'reps', sicht: 'vorn', lage: 'steht', braucht: ['schulter', 'ellbogen', 'hand', 'huefte'], wert: m => beide(m.arm), ab: 32, zaehlt: 52, gut: 72, zu: 25, sport: 'GYM', kg: true, fehler: [{ id: 'hoehe', wann: 'gipfel', teile: ['schulter', 'ellbogen'], f: (m, t, r) => r.top < 72 - t }, { id: 'zuhoch', wann: 'gipfel', teile: ['schulter', 'ellbogen'], f: (m, t, r) => r.top > 112 + t }, { id: 'ungleich', wann: 'gipfel', teile: ['ellbogen'], f: (m, t) => Math.abs(m.arm[0] - m.arm[1]) > 20 + t }, F.schnell(400)] };
  const druecken = { art: 'reps', sicht: 'vorn', lage: 'steht', braucht: ARME, bereit: m => m.hoch[0] > -.25 && m.hoch[1] > -.25, wert: m => beide(m.hoch) * 100, ab: 48, zaehlt: 66, gut: 85, zu: 38, sport: 'GYM', kg: true, fehler: [{ id: 'strecken', wann: 'gipfel', teile: ['ellbogen'], f: (m, t, r) => r.top < 85 - t }, { id: 'ungleich', wann: 'gipfel', teile: ['ellbogen', 'hand'], f: (m, t) => Math.abs(m.hoch[0] - m.hoch[1]) > .2 + t * .01 }, F.schnell(350)] };
  const curl = { art: 'reps', sicht: 'egal', lage: 'steht', braucht: ARME, wert: m => 180 - (richtung(m) === 'vorn' ? Math.min(m.ellbogen[0], m.ellbogen[1]) : m.en), ab: 58, zaehlt: 85, gut: 105, zu: 45, sport: 'GYM', kg: true, fehler: [{ id: 'hoehe', wann: 'gipfel', teile: ['ellbogen', 'hand'], f: (m, t, r) => r.top < 105 - t }, { id: 'ellbogen', wann: 'immer', teile: ['schulter', 'ellbogen'], sicht: 'seite', f: (m, t) => m.an > 38 + t }, { id: 'schwung', wann: 'ende', teile: ['schulter', 'huefte'], sicht: 'seite', f: (m, t, r) => r.wippt > 13 + t * .6 }, F.schnell(350)] };
  const bruecke = { art: 'reps', sicht: 'seite', lage: 'liegt', braucht: ['schulter', 'huefte', 'knie', 'fuss'], bereit: m => m.neig > 50 && m.kn < 130, wert: m => m.hn - 100, ab: 45, zaehlt: 55, gut: 64, zu: 38, sport: 'CALISTHENICS', fehler: [{ id: 'hoehe', wann: 'gipfel', teile: ['huefte'], f: (m, t, r) => r.top < 64 - t * .8 }, { id: 'fuesse', wann: 'gipfel', teile: ['knie', 'fuss'], f: (m, t) => m.kn > 118 + t }, F.schnell(400)] };
  const aufsetzen = { art: 'reps', sicht: 'seite', lage: 'liegt', braucht: ['schulter', 'huefte', 'knie'], bereit: m => m.neig > 60, wert: m => 90 - m.neig, ab: 22, zaehlt: 42, gut: 60, zu: 16, sport: 'CALISTHENICS', fehler: [{ id: 'hoehe', wann: 'gipfel', teile: ['schulter', 'huefte'], f: (m, t, r) => r.top < 60 - t }, F.schnell(400)] };
  const hampel = { art: 'reps', sicht: 'vorn', lage: 'steht', braucht: [...BEINE, 'ellbogen', 'hand'], wert: m => beide(m.hoch) * 100, ab: -10, zaehlt: 40, gut: 72, zu: -35, sport: 'HIIT', flott: true, fehler: [{ id: 'arme', wann: 'gipfel', teile: ['schulter', 'ellbogen', 'hand'], f: (m, t, r) => r.top < 72 - t }, { id: 'beine', wann: 'gipfel', teile: ['knie', 'fuss'], f: (m, t, r) => r.stand < 1.45 - t * .02 }] };
  const knieheben = { art: 'reps', sicht: 'egal', lage: 'steht', braucht: ['schulter', 'huefte', 'knie'], einzeln: true, wert: (m, s) => m.schenkel[s], ab: 34, zaehlt: 48, gut: 68, zu: 24, sport: 'HIIT', flott: true, fehler: [{ id: 'kniehoch', wann: 'gipfel', teile: ['knie'], f: (m, t, r) => r.top < 68 - t }, F.vor(22, 'seite')] };
  const wand = { art: 'zeit', sicht: 'seite', lage: 'steht', braucht: BEINE, drin: m => beide(m.schenkel) > 45 && m.neig < 35, sport: 'CALISTHENICS', fehler: [{ id: 'sitztiefer', wann: 'immer', teile: ['huefte', 'knie'], f: (m, t) => beide(m.schenkel) < 72 - t }, F.vor(18)] };
  const baum = { art: 'zeit', sicht: 'vorn', lage: 'steht', braucht: ['schulter', 'huefte', 'knie', 'fuss'], drin: m => m.standfuss > .22 && m.neig < 30, sport: 'YOGA', fehler: [{ id: 'becken', wann: 'immer', teile: ['huefte'], f: (m, t) => m.becken > 14 + t }, { id: 'kippt', wann: 'immer', teile: ['schulter', 'huefte'], f: (m, t) => m.neig > 12 + t * .5 }] };
  /** Kennung wie in der Übungs-Bibliothek */
  const UEB = {
    squat: hocke(), pushup: drueck, lunge: schritt, plank: stuetz, glutebridge: bruecke, situp: aufsetzen, jumpingjack: hampel, highknees: knieheben, wallsit: wand, tree: baum,
    db_curl: curl, db_press: druecken, db_lateral: heben, sumosquat: hocke(66), reverselunge: schritt, highplank: stuetz, closepush: drueck, stepjack: { ...hampel, flott: false }, march: { ...knieheben, flott: false },
    db_squat: { ...hocke(), sport: 'GYM', kg: true }, db_goblet: { ...hocke(), sport: 'GYM', kg: true }, kb_goblet: { ...hocke(), sport: 'GYM', kg: true }, db_revlunge: { ...schritt, sport: 'GYM', kg: true }, band_lateral: { ...heben, kg: false }, band_press: { ...druecken, kg: false }, band_curl: { ...curl, kg: false },
  };
  const STRENGE = [['locker', 'Locker', 8], ['normal', 'Normal', 0], ['streng', 'Streng', -6]];

  /** Fehlende Punkte: null = alles da, sonst das erste Körperteil, das fehlt. Von der Seite genügt die Seite, die zur Kamera zeigt. */
  function fehlt(u, m, grenze = .5) {
    const eine = u.sicht === 'seite' || richtung(m) === 'seite'; const rand = i => { const k = m.p[i]; return k[0] < -.02 || k[0] > 1.02 || k[1] < -.02 || k[1] > 1.02; };
    return u.braucht.find(n => { const da = s => m.sicht(L[n] + s) >= grenze && !rand(L[n] + s); return eine ? !da(m.nah) : !(da(0) && da(1)); }) || null;
  }

  /** Ein Satz: bekommt Bild für Bild die Punkte und meldet, was passiert.
      Meldungen: {art:'rep', n, sauber, fehler:[…]}, {art:'halb'}, {art:'fehler', id, teile}, {art:'gut'} (Haltung wieder richtig), {art:'weg', teil}, {art:'da'} */
  class Satz {
    constructor(id, strenge = 'normal') {
      this.id = id; this.u = UEB[id]; this.t = STRENGE.find(s => s[0] === strenge)?.[2] ?? 0; this.glatt = new Glatt(this.u.flott ? 35 : 70); this.mass = new Mass(); this.n = 0; this.sauber = 0; this.zaehler = {}; this.ms = 0; this.msSauber = 0;
      this.l = this.u.einzeln ? [this.leer(0), this.leer(1)] : [this.leer(null)]; this.dauer = {}; this.jetzt = new Set(); this.gemeldet = new Set(); this.fort = 0; this.weg = null; this.vorher = 0; this.schwach = null; this.imHalten = false;
    }
    leer(s) { return { s, an: false }; }
    /** p = rohe Punkte, t = Millisekunden. Ohne `laeuft` wird nur gemessen (Aufstellen). */
    bild(roh, t, seite, laeuft = true) {
      const out = [], dt = this.vorher ? Math.min(250, t - this.vorher) : 0; this.vorher = t; let m = null, teil = 'koerper';
      if (roh) { m = this.m = werte(this.glatt.neu(roh, t), seite, this.mass); teil = fehlt(this.u, m, this.weg ? .55 : .4); }
      if (teil) { this.fort += dt; if (this.fort > 900 && this.weg !== teil) { if (!this.weg) out.push({ art: 'weg', teil }); this.weg = teil; } if (this.fort > 1500) { this.l = this.l.map(x => this.leer(x.s)); this.imHalten = false; } return out; }
      this.fort = 0; if (this.weg) { this.weg = null; out.push({ art: 'da' }); }
      if (!laeuft) return out; const sicht = richtung(m), gilt = f => !f.sicht || f.sicht === sicht;
      if (this.u.art === 'zeit') return this.halten(m, dt, gilt, out);
      this.l.forEach(l => this.zug(l, m, t, dt, gilt, out)); return out;
    }
    neu(l, w, m, t, start) { Object.assign(l, { an: true, r: { start, top: w, tal: w, gipfel: m, spaet: t, min: m.neig, max: m.neig, stand: m.stand, kn: 0, k: 0 }, f: new Set() }); }
    zug(l, m, t, dt, gilt, out) {
      const u = this.u, w = u.wert(m, l.s);
      if (!l.an) { if (l.ruhe && w > u.ab && (!u.bereit || u.bereit(m))) this.neu(l, w, m, t, l.ruhe); else if (w < u.zu + 6) { l.ruhe = t; this.ruhig(out); } if (!l.an) return; }
      const r = l.r; if (w > r.top) { r.top = w; r.gipfel = m; r.spaet = t; } r.min = Math.min(r.min, m.neig); r.max = Math.max(r.max, m.neig); r.stand = Math.max(r.stand, m.stand); if (w > u.zaehlt) { r.kn += m.kniebreite; r.k++; }
      u.fehler.forEach(f => { if (f.wann !== 'immer' || !gilt(f)) return; const da = f.f(m, this.t, r); this.dauer[f.id] = da ? (this.dauer[f.id] || 0) + dt : 0; if (this.dauer[f.id] > 260 && !l.f.has(f.id)) { l.f.add(f.id); this.jetzt.add(f.id); out.push({ art: 'fehler', id: f.id, teile: f.teile }); } });
      // Fertig ist die Wiederholung am Anfangspunkt, oder wenn der größte Teil des Rückwegs geschafft ist und es schon wieder losgeht
      r.tal = r.spaet === t ? w : Math.min(r.tal, w); const knapp = r.top >= u.zaehlt && r.tal < r.top - .45 * (r.top - u.zu) && w > r.tal + Math.max(8, .12 * (r.top - u.zu)); if (w > u.zu && !knapp) return;
      if (knapp && r.tal > u.zu + 8 && !u.flott) l.f.add('zurueck');
      l.an = false; l.ruhe = t; r.hin = r.spaet - r.start; r.wippt = r.max - r.min; if (r.top < u.zaehlt) { if (t - (this.letzte ?? -9e9) > 1200) out.push({ art: 'halb', top: r.top }); this.ruhig(out); return; } this.letzte = t;
      u.fehler.forEach(f => { if (f.wann !== 'immer' && gilt(f) && f.f(r.gipfel, this.t, r)) l.f.add(f.id); });
      const fehler = [...l.f]; this.n++; if (!fehler.length) this.sauber++; fehler.forEach(id => { this.zaehler[id] = (this.zaehler[id] || 0) + 1; });
      // Die schwächste Wiederholung merken, nur als Strichfigur
      if (fehler.length && (!this.schwach || fehler.length > this.schwach.fehler.length)) this.schwach = { n: this.n, fehler, p: r.gipfel.p.map(k => k.map(x => Math.round(x * 1e3) / 1e3)), teile: [...new Set(u.fehler.filter(f => l.f.has(f.id)).flatMap(f => f.teile))], nah: r.gipfel.nah };
      out.push({ art: 'rep', n: this.n, sauber: !fehler.length, fehler, top: r.top, ms: t - r.start }); this.ruhig(out); if (knapp) this.neu(l, w, m, t, t);
    }
    ruhig(out) { if (!this.jetzt.size) return; this.jetzt.clear(); this.dauer = {}; out.push({ art: 'gut' }); }
    halten(m, dt, gilt, out) {
      const drin = this.u.drin(m); this.raus = drin ? 0 : (this.raus || 0) + dt; if (drin && !this.imHalten) { this.imHalten = true; out.push({ art: 'drin' }); } if (!drin) { if (this.imHalten && this.raus > 700) { this.imHalten = false; this.ruhig(out); out.push({ art: 'raus' }); } return out; }
      const vor = this.jetzt.size; this.u.fehler.forEach(f => {
        if (!gilt(f)) return; const da = f.f(m, this.t), d = this.dauer[f.id] || 0; this.dauer[f.id] = da ? Math.min(900, d + dt) : Math.max(0, d - dt * 1.5);
        if (!this.jetzt.has(f.id) && this.dauer[f.id] > 700) { this.jetzt.add(f.id); this.zaehler[f.id] = (this.zaehler[f.id] || 0) + 1; out.push({ art: 'fehler', id: f.id, teile: f.teile }); if (!this.schwach) this.schwach = { n: 0, fehler: [f.id], p: m.p.map(k => k.map(x => Math.round(x * 1e3) / 1e3)), teile: f.teile, nah: m.nah }; } else if (this.jetzt.has(f.id) && this.dauer[f.id] === 0) this.jetzt.delete(f.id);
      }); if (vor && !this.jetzt.size) out.push({ art: 'gut' });
      this.ms += dt; if (!this.jetzt.size) this.msSauber += dt; return out;
    }
    /** Körperteile, die gerade falsch stehen */
    rot() { return this.u.fehler.filter(f => this.jetzt.has(f.id)).flatMap(f => f.teile); }
    /** Steht man richtig zum Loslegen? Sonst sagt es, was fehlt: weg | drehen | hinlegen | hinstellen | anfang */
    bereit() {
      const m = this.m, u = this.u; if (!m || this.weg || this.fort > 0) return 'weg'; const r = richtung(m); if (u.sicht === 'seite' && r === 'vorn' || u.sicht === 'vorn' && r === 'seite') return 'drehen';
      if (u.lage === 'liegt' && m.neig < 40) return 'hinlegen'; if (u.lage === 'steht' && m.neig > 60) return 'hinstellen'; if (u.art === 'reps' && (u.bereit && !u.bereit(m) || (u.einzeln ? Math.max(u.wert(m, 0), u.wert(m, 1)) : u.wert(m)) > u.ab)) return 'anfang'; return '';
    }
    /** 0 bis 1: wie weit die laufende Wiederholung ist */
    weite() { const u = this.u, m = this.m; if (!m || u.art === 'zeit') return 0; const w = u.einzeln ? Math.max(u.wert(m, 0), u.wert(m, 1)) : u.wert(m); return halt((w - u.zu) / (u.gut - u.zu), 0, 1); }
  }
  /** Hand über dem Kopf, der andere Arm unten: das Zeichen für „weiter“ oder „fertig“ */
  const zeichen = m => { const oben = s => m.q[L.hand + s][1] < m.q[L.ohr + s][1] - m.rumpf * .15 && m.sicht(L.hand + s) > .5; return m.neig < 30 && oben(0) !== oben(1) && m.hoch[oben(0) ? 1 : 0] < -.3; };
  /** Ziel für den nächsten Satz aus dem letzten: sauber heißt etwas mehr, wackelig etwas weniger */
  const ziel = (alt, geschafft, sauber, zeit) => { const q = geschafft ? sauber / geschafft : 0, s = zeit ? 5 : q > .9 && alt >= 15 ? 1 : 2, mn = zeit ? 10 : 4, mx = zeit ? 300 : 50; return halt(geschafft >= alt && q >= .8 ? alt + s : geschafft < alt * .6 || q < .4 ? alt - s : alt, mn, mx); };
  return { L, UEB, STRENGE, Satz, werte, Mass, Glatt, richtung, fehlt, zeichen, ziel, winkel };
})();
if (typeof module !== 'undefined') module.exports = KiRegeln;
