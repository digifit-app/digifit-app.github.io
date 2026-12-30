/* KI-Trainer: Seite zum Einstellen, das Training vor der Kamera und das Ergebnis.
   Das Kamerabild wird nur auf dem Gerät ausgewertet, nicht gespeichert und nicht verschickt. */
'use strict';
const Ki = {
  o: pref('kiTrainer', { trainer: 'mia', strenge: 'normal', saetze: 2, pause: 45, stimme: true, zaehlen: true, kamera: 'user' }), ex: sig('squat'), log: fileSig('ki-trainer.json', []), fertig: sig(null), kg: {},
  set(x) { this.o({ ...this.o.peek(), ...x }); }, zeit: id => KiRegeln.UEB[id].art === 'zeit', kann: id => !!KiRegeln.UEB[id], letztes(id) { return this.log().filter(x => x.ex === id).at(-1); },
  ziel(id) { return this.letztes(id)?.naechstes || (this.zeit(id) ? 20 : KiRegeln.UEB[id].flott ? 20 : 10); }, trainer(id) { return KI_TRAINER.find(t => t.id === id) || KI_TRAINER[0]; }, geht: () => !!navigator.mediaDevices?.getUserMedia && typeof WebAssembly === 'object',
};
// ------------------------------------------------------------ Haltung erkennen
/** Lädt die Erkennung beim ersten Mal (rund 20 MB, danach aus dem Speicher) */
const KiAuge = {
  p: null, art: '',
  holen(fort) { return this.p ??= this.laden(fort).catch(e => { this.p = null; throw e; }); },
  async laden(fort) {
    const L = [['ki/vision_wasm_internal.wasm', 13831e3], ['ki/pose_landmarker_lite.task', 5777e3]], da = [0, 0], alle = L[0][1] + L[1][1];
    const lade = async ([u], i) => { const r = await fetch(u); if (!r.ok) throw Error(u + ' ' + r.status); const l = r.body.getReader(), t = []; for (; ;) { const { done, value } = await l.read(); if (done) break; if (i) t.push(value); da[i] += value.length; fort(Math.min(.99, (da[0] + da[1]) / alle)); } if (!i) return; const b = new Uint8Array(da[i]); let o = 0; t.forEach(x => { b.set(x, o); o += x.length; }); return b; };
    const [M, , modell] = await Promise.all([import('../ki/vision_bundle.mjs'), ...L.map(lade)]), W = { wasmLoaderPath: new URL('ki/vision_wasm_internal.js', document.baseURI).href, wasmBinaryPath: new URL('ki/vision_wasm_internal.wasm', document.baseURI).href };
    const neu = d => M.PoseLandmarker.createFromOptions(W, { baseOptions: { modelAssetBuffer: modell.slice(), delegate: d }, runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: .5, minPosePresenceConfidence: .5, minTrackingConfidence: .5 });
    // Der erste Durchlauf mit einem leeren Bild wärmt auf und zeigt, ob die Grafikkarte mitmacht
    const probe = x => { const c = h('canvas', { width: 256, height: 256 }); c.getContext('2d').fillRect(0, 0, 256, 256); this.t = performance.now(); x.detectForVideo(c, this.t); return x; };
    let f; for (const d of this.wege) try { const x = probe(await neu(d)); this.art = d; return x; } catch (e) { f = e; console.warn('KI-Trainer: ' + d + ' geht nicht', e); } throw f;
  },
  t: 0, wege: ['GPU', 'CPU'],
  /** 33 Punkte [x, y, sichtbar] oder null */
  finde(x, video, t) { this.t = Math.max(t, this.t + 1); const r = x.detectForVideo(video, this.t), l = r.landmarks?.[0]; const p = l ? l.map(k => [k.x, k.y, k.visibility ?? 1]) : null; r.close?.(); return p; },
};
// ------------------------------------------------------------ Stimme und Töne
class KiStimme {
  constructor(t, an) { this.t = t; this.an = an; this.s = 'speechSynthesis' in window ? speechSynthesis : null; try { this.a = KiStimme.a ??= new AudioContext(); this.a.resume(); } catch { } if (an && this.s) { try { this.s.cancel(); const u = new SpeechSynthesisUtterance(' '); u.volume = 0; this.s.speak(u); } catch { } } }
  waehle() { const l = this.s.getVoices().filter(v => /^de/i.test(v.lang)); for (const n of this.t.stimme) { const v = l.find(v => v.name.toLowerCase().includes(n)); if (v) return v; } return l[0] || null; }
  sag(text, stufe) { if (!this.an || !this.s) return; try { if (stufe === 0 && (this.s.speaking || this.s.pending)) return; if (stufe === 2 || this.s.pending) this.s.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'de-DE'; const v = this.waehle(); if (v) u.voice = v; [u.pitch, u.rate] = this.t.ton; if (stufe === 1) u.rate += .08; this.s.speak(u); } catch { } }
  ton(art) { const a = this.a; if (!a) return; const T = { gut: [[880, 0, .09]], naja: [[330, 0, .14]], zahl: [[600, 0, .08]], los: [[1050, 0, .28]], fertig: [[660, 0, .12], [880, .14, .12], [1175, .28, .25]] }[art] || []; try { T.forEach(([f, d, l]) => { const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + d; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.16, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + l); o.connect(g).connect(a.destination); o.start(t); o.stop(t + l + .02); }); } catch { } }
  weg() { try { this.s?.cancel(); } catch { } }
}
// ------------------------------------------------------------ Figur
const KI_KLEID = {
  mia: ['pony', '#e8743b', 'shorts', '#1f2027', 'runner'], ben: ['kurz', '#1f2027', 'jogger', '#8b8f9c', 'runner'], robin: ['kurz', '#2f7f79', 'weit', '#27365c', 'chucks'],
};
const ladePuppe = () => ladePuppe.p ??= typeof wuselPuppe === 'function' ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'trainer/puppe.js'; s.onload = ok; s.onerror = () => { ladePuppe.p = null; no(Error('puppe')); }; document.head.append(s); });
/** Der Trainer als bewegte Figur: {el, rede(Sekunden), geste(name)} */
function KiFigur(id) {
  if (id === 'fluselo') { const m = sig('training'); let t; onOff(() => clearTimeout(t)); return { el: h('div.kifig', FluseloFigure(m, () => 1, () => Fluselo.worn())), rede() { }, geste(g) { m('stolz'); clearTimeout(t); t = setTimeout(() => m('training'), g === 'tanzen' ? 6000 : 1800); } }; }
  const c = h('canvas', { width: 460, height: 600, 'aria-hidden': 'true' }), el = h('div.kifig', c), [haar, of, u, uf, s] = KI_KLEID[id], calm = matchMedia('(prefers-reduced-motion: reduce)').matches; let x = null, tot = false, raf = 0, last = 0, wartet = '';
  const nackt = { f: '', f2: '', m: '' }, look = { haut: '', basis: '', haar: { t: haar, f: '', f2: '' }, gesicht: { auge: '', lippe: '', gr: 1, sprossen: 0 }, oben: { ...nackt, t: 'tee', f: of }, jacke: { ...nackt, t: '' }, unten: { ...nackt, t: u, f: uf }, schuhe: { ...nackt, t: s }, koerper: {} };
  const bild = () => el.replaceChildren(h('img', { src: `trainer/${id}.webp`, alt: '' }));
  // 24 Bilder pro Sekunde: Die Rechenzeit braucht die Haltungserkennung
  const lauf = ms => { raf = requestAnimationFrame(lauf); if (ms - last < 40) return; const dt = Math.min(.1, (ms - last) / 1000); last = ms; x.step(dt); x.draw(); };
  ladePuppe().then(() => wuselPuppe(c, id, look)).then(p => { if (tot) return p?.weg(); if (!p) return bild(); x = p; x.size(460, 600, .29, 8); if (calm) x.calm(true); if (wartet) x.act(wartet); raf = requestAnimationFrame(lauf); }).catch(() => { if (!tot) bild(); });
  onOff(() => { tot = true; cancelAnimationFrame(raf); x?.weg(); });
  return { el, rede(s) { x?.talk(s); }, geste(g) { if (calm) return; if (x) x.act(g); else wartet = g; } };
}
// ------------------------------------------------------------ Strichfigur
const KI_LINIEN = [[11, 12], [23, 24], [11, 23], [12, 24], [11, 13], [13, 15], [12, 14], [14, 16], [23, 25], [25, 27], [24, 26], [26, 28], [27, 31], [28, 32]];
/** g = Zeichenfläche, x und y rechnen Bildpunkte um, rot = Körperteile mit Fehler */
function kiStriche(g, p, x, y, rot, r, farbe = '#6BF2A8') {
  const R = new Set(rot.flatMap(n => [KiRegeln.L[n], KiRegeln.L[n] + 1])), da = i => (p[i][2] ?? 1) > .35; g.lineCap = 'round';
  for (const [a, b] of KI_LINIEN) { if (!da(a) || !da(b)) continue; const f = R.has(a) && R.has(b); g.beginPath(); g.moveTo(x(p[a]), y(p[a])); g.lineTo(x(p[b]), y(p[b])); g.lineWidth = r * 1.5; g.strokeStyle = 'rgba(0,0,0,.35)'; g.stroke(); g.lineWidth = r * .9; g.strokeStyle = f ? '#FF5A5F' : farbe; g.stroke(); }
  for (const i of [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]) { if (!da(i)) continue; g.beginPath(); g.arc(x(p[i]), y(p[i]), R.has(i) ? r * 1.5 : r * .8, 0, 7); g.fillStyle = R.has(i) ? '#FF5A5F' : '#fff'; g.fill(); }
}
/** Die schwächste Wiederholung als Standbild, ohne Foto */
function KiStandbild(s) {
  return Canvas(220, (g, w, hh) => {
    const a = s.seite || .75, P = s.p, i = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28, 31, 32].filter(k => P[k][2] > .35), X = i.map(k => P[k][0] * a), Y = i.map(k => P[k][1]), x0 = Math.min(...X), y0 = Math.min(...Y), bw = Math.max(.05, Math.max(...X) - x0), bh = Math.max(.05, Math.max(...Y) - y0), z = Math.min((w - 40) / bw, (hh - 62) / bh), ox = (w - bw * z) / 2 - x0 * z, oy = hh - 18 - (y0 + bh) * z;
    const x = p => p[0] * a * z + ox, y = p => p[1] * z + oy; g.fillStyle = 'rgba(127,127,140,.25)'; g.fillRect(16, hh - 14, w - 32, 3); const k = [7, 8].filter(k => P[k][2] > .3), q = k.length ? [k.reduce((s, i) => s + P[i][0], 0) / k.length, k.reduce((s, i) => s + P[i][1], 0) / k.length] : null; if (q) { g.beginPath(); g.arc(x(q), y(q), 15, 0, 7); g.strokeStyle = '#8E96AD'; g.lineWidth = 6; g.stroke(); } kiStriche(g, P, x, y, s.teile, 7, '#8E96AD');
  });
}
// ------------------------------------------------------------ Training vor der Kamera
function KiLive(o) {
  const t = Ki.trainer(o.trainer), stimme = new KiStimme(t, o.stimme), back = document.activeElement; let off, n, tot = false;
  const zu = () => { if (tot) return; tot = true; off(); stimme.weg(); leave(wrap); removeEventListener('keydown', key, true); Dialogs.delete(beenden); back?.focus?.({ preventScroll: true }); };
  let lauf = null; const beenden = () => { if (tot) return; const ok = lauf?.abbruch(); if (ok) schluss(); else { stopWorkout(false); zu(); } };
  let eigen = null, kcal = 0; const startWorkout = () => { if (eigen || Workouts.active() || Run.s.peek().running) return; Workouts.start(KiRegeln.UEB[o.ex].sport); eigen = Workouts.run.peek().start; Workouts.busy(true); }, stopWorkout = save => { const r = Workouts.run.peek(); if (!eigen) return false; Workouts.busy(false); if (r?.start !== eigen) return false; Workouts.step(); const lang = Workouts.secs(Workouts.run.peek()) >= 60; Workouts.stop(save, kcal); return save && lang; };
  let ende = false; const schluss = () => {
    if (ende) return; ende = true; const e = lauf.ergebnis(), alt = Ki.letztes(o.ex), kg = o.kg || 0; let sets = 0; e.t = Date.now(); e.kg = kg; if (e.schwach) e.schwach.seite = seite; Ki.log([...Ki.log.peek(), { ...e, schwach: null }].slice(-300)); e.training = stopWorkout(true); e.alt = alt ? { n: alt.n, sauber: alt.sauber, t: alt.t } : null;
    if (Pro.active() && (KiRegeln.UEB[o.ex].kg ? kg > 0 : ['body', 'time'].includes(Lifts.kind(o.ex)))) { e.saetze.forEach(s => Lifts.add(o.ex, KiRegeln.UEB[o.ex].kg ? kg : 0, s.n)); sets = e.saetze.length; } e.sets = sets; Ki.fertig(e); setTimeout(() => { zu(); $('#view .scroll')?.scrollTo(0, 0); }, lauf.phase === 'ende' && e.saetze.length >= o.saetze ? 3200 : 0);
  };
  const key = e => { if (e.key === 'Escape') { e.stopPropagation(); beenden(); } }; let seite = .75, wechsel = null;
  const wrap = h('div.kilive', { 'data-trainer': t.id, style: { '--c': t.farbe } });
  [n, off] = scope(() => {
    const phase = sig('laden'), text = sig('Einen Moment, ich wärme mich auf.'), zahl = sig(''), fort = sig(0), fehler = sig(''), knapp = sig(false), wer = sig(o.kamera), rot = sig(''), restS = sig(0), stand = sig(''); let strom = null, raf = 0, auge = null, bereit = false, zuletztBild = -1, letzt = 0, takt = 0, punkte = null, wache = 0;
    const v = h('video', { playsinline: true, muted: true, autoplay: true }); v.muted = true; const c = h('canvas.kistrich', { 'aria-hidden': 'true' }), pegel = h('i'), figur = KiFigur(t.id), buehne = h('div.kibild', v, c), balken = KiRegeln.UEB[o.ex].art === 'reps' ? h('div.kipegel', { 'aria-hidden': 'true' }, h('u'), pegel) : null;
    const mach = () => {
      lauf = new KiAblauf(o, { sag: (x, stufe, geste) => { stimme.sag(x, stufe); figur.rede(Math.min(4, x.length * .06)); if (geste) figur.geste(geste); }, ton: a => stimme.ton(a), zeig: () => {
        phase(lauf.phase); if (lauf.text) text(lauf.text); const s = lauf.satz, zeit = lauf.zeit; if (lauf.phase === 'start') zahl(lauf.zahl > 0 && lauf.zahl < 4 ? String(lauf.zahl) : ''); if (lauf.phase === 'lauf') zahl(String(zeit ? Math.floor(s.ms / 1000) : s.n)); if (lauf.phase === 'ruhe') restS(Math.max(0, Math.ceil((lauf.bis - lauf.now) / 1000))); stand(`Satz ${Math.min(o.saetze, lauf.fertig.length + (lauf.phase === 'ruhe' || lauf.phase === 'ende' ? 0 : 1))} von ${o.saetze}`);
        knapp(lauf.phase === 'aufbau' && lauf.now - lauf.seit > 12000 && !!s.m && !s.weg); if (balken) pegel.style.height = Math.round(s.weite() * 100) + '%'; } });
    };
    const kamera = async w => {
      strom?.getTracks().forEach(x => x.stop()); strom = null; const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: w, width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } } }); if (tot) return s.getTracks().forEach(x => x.stop()); strom = s; const art = s.getVideoTracks()[0]?.getSettings?.().facingMode; buehne.classList.toggle('spiegel', (art || w) !== 'environment'); v.srcObject = s; await v.play().catch(() => { });
      s.getVideoTracks()[0]?.addEventListener('ended', () => { if (strom === s && !tot) fehler('Die Kamera wurde beendet.'); });
    };
    wechsel = async () => { const w = wer.peek() === 'user' ? 'environment' : 'user'; try { await kamera(w); wer(w); Ki.set({ kamera: w }); } catch { kamera(wer.peek()).catch(() => { }); toast('Diese Kamera lässt sich nicht öffnen.'); } };
    const zeichne = () => { const r = Math.min(2, devicePixelRatio || 1), w = Math.round(c.clientWidth * r), hh = Math.round(c.clientHeight * r); if (!w) return; if (c.width !== w || c.height !== hh) { c.width = w; c.height = hh; } const g = c.getContext('2d'); g.clearRect(0, 0, w, hh); if (!punkte) return; const z = Math.min(w / v.videoWidth, hh / v.videoHeight), bw = v.videoWidth * z, bh = v.videoHeight * z, ox = (w - bw) / 2, oy = (hh - bh) / 2; kiStriche(g, punkte, p => p[0] * bw + ox, p => p[1] * bh + oy, lauf.satz.rot(), Math.max(4, bh / 95)); };
    /* So viele Bilder, wie das Gerät schafft, höchstens 30 in der Sekunde. Auf langsamen Geräten bleibt immer Zeit für die Anzeige. */
    const bild = ms => {
      raf = requestAnimationFrame(bild); if (!bereit || tot || document.hidden || v.readyState < 2 || !v.videoWidth || v.currentTime === zuletztBild || ms - letzt < Math.max(32, takt * 1.4)) return; letzt = ms; zuletztBild = v.currentTime; seite = v.videoWidth / v.videoHeight;
      const a = performance.now(); let roh = null; try { roh = KiAuge.finde(auge, v, a); wache = 0; } catch (e) { if (++wache > 20) { bereit = false; console.error(e); KiAuge.p = null; return fehler('Die Haltungserkennung ist abgestürzt. Schließ das Fenster und starte noch einmal.'); } }
      punkte = roh; lauf.seite = seite; const vor = lauf.phase; lauf.bild(roh, a, seite); if (lauf.phase === 'lauf' && vor !== 'lauf') startWorkout(); if (eigen) kcal += (lauf.phase === 'lauf' ? exercise(o.ex).met || 5 : 1.8) * 3.5 * profile.peek().weightKg / 200 / 60 * Math.min(1, (a - (bild.t || a)) / 1000); bild.t = a;
      if (lauf.phase === 'ende') { schluss(); bereit = false; } const l = lauf.satz.rot().join(); rot(l); zeichne(); takt = takt * .8 + (performance.now() - a) * .2; KiLive.ms = takt;
    };
    const los = async () => {
      fehler(''); phase('laden'); fort(0); try { await kamera(wer.peek()); } catch (e) { return fehler(e?.name === 'NotAllowedError' ? 'DigiFit darf die Kamera nicht benutzen. Erlaube sie in den Einstellungen deines Browsers für diese Seite und versuch es noch einmal.' : e?.name === 'NotReadableError' ? 'Die Kamera wird gerade von einer anderen App benutzt.' : 'Ich finde keine Kamera an diesem Gerät.'); }
      try { auge = await KiAuge.holen(x => fort(x)); } catch (e) { console.error(e); return fehler(navigator.onLine === false ? 'Beim ersten Mal lädt der KI-Trainer rund 20 MB. Dafür brauchst du Internet.' : 'Der KI-Trainer konnte nicht geladen werden. Versuch es noch einmal.'); } if (tot) return; mach(); phase('aufbau'); bereit = true;
    };
    const sicht = () => { if (document.hidden) { stimme.weg(); strom?.getTracks().forEach(x => x.enabled = false); } else strom?.getTracks().forEach(x => x.enabled = true); }; document.addEventListener('visibilitychange', sicht);
    Wake.on(); onOff(() => { bereit = false; cancelAnimationFrame(raf); strom?.getTracks().forEach(x => x.stop()); v.srcObject = null; Wake.off(); document.removeEventListener('visibilitychange', sicht); }); raf = requestAnimationFrame(bild); los();
    effect(() => { const r = !!rot(); buehne.classList.toggle('falsch', r); });
    return h('div.kidlg', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'KI-Trainer: ' + exercise(o.ex).name, tabindex: '-1' }, buehne, balken,
      h('div.kikopf', RoundBtn('close', 'Beenden', beenden), h('div.grow', h('b', exercise(o.ex).name), h('small', stand)), RoundBtn('cameraswitch', 'Kamera wechseln', () => wechsel())),
      h('div.kizahl', () => { const p = phase(); if (p === 'lauf') return h('div', h('b', zahl), h('span', () => lauf.zeit ? `von ${lauf.ziel} s` : `von ${lauf.ziel}`)); if (p === 'start') return h('div.gross', h('b', zahl)); if (p === 'ruhe') return h('div', h('b', restS), h('span', 'Pause')); return null; }),
      h('div.kiunten', figur.el, h('div.kisagt', h('div.kiblase', { role: 'status', 'aria-live': o.stimme ? 'off' : 'polite' }, h('small', t.name), h('p', text)), () => {
        if (fehler()) return [h('p.kifehler', { role: 'alert' }, fehler()), Btns(Btn('Nochmal versuchen', los, { filled: true }), Btn('Schließen', beenden))]; const p = phase();
        if (p === 'laden') return h('div.kiladen', { role: 'status' }, () => { const f = fort(); return [h('small', f > 0 && f < .99 ? `Lädt, nur beim ersten Mal … ${Math.round(f * 100)} %` : 'Kamera und Trainer starten …'), Bar(f, t.farbe)]; });
        if (p === 'aufbau') return () => knapp() ? Btn('Trotzdem starten', () => { lauf.egal = true; lauf.starte(); }) : null; if (p === 'lauf') return Btn('Satz beenden', () => lauf.schluss()); if (p === 'ruhe') return Btns(Btn('Weiter', () => lauf.weiter(), { filled: true }), Btn('+ 20 s', () => { lauf.bis += 20000; lauf.zehn = false; })); return null;
      })));
  });
  wrap.append(n); $('#layers').append(wrap); addEventListener('keydown', key, true); Dialogs.add(beenden); n.focus({ preventScroll: true });
}
// ------------------------------------------------------------ Seite
const KiBild = (t, still = true) => t.id === 'fluselo' ? FluseloFigure(() => 'training', () => 1, () => Fluselo.worn(), still) : h('img', { src: `trainer/${t.id}.webp`, alt: '', loading: 'lazy' });
const KiHinweis = () => Panel(L2('So klappt es'), P('1. Stell das Handy hochkant hin, etwa auf Hüfthöhe. Für Übungen am Boden darf es tiefer stehen.'), P('2. Geh zwei bis drei Meter zurück, bis du von Kopf bis Fuß zu sehen bist.'), P('3. Dreh dich so, wie es bei der Übung steht. Dein Trainer sagt es dir auch.'), P('4. Heb in der Pause eine Hand über den Kopf, dann geht es sofort weiter.'), h('small.fine', 'Dein Kamerabild bleibt auf deinem Gerät. Es wird nicht gespeichert und nicht verschickt. Beim ersten Mal lädt der Trainer rund 20 MB. Er schätzt deine Haltung aus dem Bild und kann sich irren. Er ersetzt weder Arzt noch Physiotherapie. Tut etwas weh, hör auf.'));
const kiRichtung = id => ({ seite: 'Seitlich zur Kamera', vorn: 'Mit dem Gesicht zur Kamera', egal: id.includes('curl') ? 'Seitlich oder von vorn' : 'Am besten schräg oder von vorn' })[KiRegeln.UEB[id].sicht];
function KiErgebnis(e) {
  const t = Ki.trainer(e.trainer), q = e.n ? e.sauber / e.n : 0, F = Object.entries(e.fehler).sort((a, b) => b[1] - a[1]), eh = e.zeit ? 's' : 'Wdh.', d = e.alt ? e.sauber - e.alt.sauber : 0;
  const wort = q >= .9 ? 'Richtig sauber' : q >= .7 ? 'Gut gemacht' : q >= .4 ? 'Das wird' : 'Ein Anfang ist gemacht';
  return [HeroCard([t.farbe, '#5B2A86'], 'fitness_center', h('div.kierg', h('div.kikopfbild', KiBild(t)), h('div.grow', h('h2', wort), HeroText(`${exercise(e.ex).name} · ${e.saetze.length === 1 ? '1 Satz' : e.saetze.length + ' Sätze'}${e.kg ? ' · ' + LiftRules.kg(e.kg) : ''}`))), h('div.kidrei', [[e.n, e.zeit ? 'Sekunden' : 'Wiederholungen'], [e.sauber, 'davon sauber'], [Math.round(q * 100) + ' %', 'Haltung']].map(([a, b]) => h('div', h('b', a), h('span', b))))),
    e.alt ? P(d > 0 ? `${d} saubere ${e.zeit ? 'Sekunden' : d === 1 ? 'Wiederholung' : 'Wiederholungen'} mehr als beim letzten Mal.` : d === 0 ? 'Genauso viele saubere wie beim letzten Mal.' : `Beim letzten Mal waren es ${e.alt.sauber} saubere. Heute zählt, dass du da warst.`, d > 0 ? 'green' : '') : null,
    e.saetze.length > 1 ? Panel(L2('Deine Sätze'), e.saetze.map((s, i) => Row(h('span.grow', `Satz ${i + 1}`), h('span', `${s.sauber} von ${s.n} ${eh} sauber`)))) : null,
    F.length ? Panel(L2('Darauf achten'), F.slice(0, 3).map(([id, k]) => { const f = kiFehler(e.ex, id); return h('div.kitipp', Row(h('b.grow', f[0]), h('span.dim', k + ' Mal')), P(f[2])); })) : Panel(P('Keine Fehler erkannt. So darf es bleiben.', 'green')),
    e.schwach ? Panel(L2(e.zeit ? 'So sah der Fehler aus' : `Wiederholung ${e.schwach.n} als Strichfigur`), KiStandbild(e.schwach), h('small.fine', 'Nur die erkannten Gelenke, kein Foto. Rot ist, was nicht gepasst hat. Beim Schließen verschwindet das Bild.')) : null,
    P([`Nächstes Mal: ${e.naechstes} ${e.zeit ? 'Sekunden' : 'Wiederholungen'} je Satz.`, e.training ? 'Das Training ist gespeichert.' : '', e.sets ? 'Die Sätze stehen im Kraft-Logbuch.' : ''].filter(Boolean).join(' ')),
    Btns(Btn('Nochmal', () => { Ki.fertig(null); KiStart(); }, { filled: true }), Btn('Andere Übung', () => { Ki.fertig(null); KiWahl(); })), Btn('Fertig', () => Ki.fertig(null))];
}
function KiStart() {
  const o = Ki.o.peek(), id = Ki.ex.peek(), u = KiRegeln.UEB[id]; if (!Ki.geht()) return toast('Dieser Browser kann die Kamera nicht benutzen.'); if (Run.s.peek().running) return toast('Es läuft gerade ein GPS-Training. Beende es zuerst.');
  KiLive({ ...o, ex: id, ziel: Ki.zielJetzt ?? untrack(() => Ki.ziel(id)), kg: u.kg ? kiKg(id) : 0 });
}
const kiKg = id => Ki.kg[id] ?? untrack(() => Lifts.history(id).at(-1)?.kg) ?? 5;
function KiWahl() {
  dialog('Übung wählen', close => h('div.kiwahl', KI_LISTE.map(([t, l]) => [L2(t), l.map(id => { const e = exercise(id), z = untrack(() => Ki.letztes(id)); return h('button.exrow', { type: 'button', onclick: () => { Ki.ex(id); close(); } }, ExPic(id, true), h('div.grow', h('b', e.name), h('small', z ? `Zuletzt ${z.sauber} von ${z.n} sauber` : e.muscles)), icon('chevron_right', 20)); })])), { sheet: true });
}
function KiPage(id) {
  if (id && Ki.kann(id)) { Ki.ex(id); Ki.fertig(null); } onOff(() => Ki.fertig(null));
  return [dyn(() => { const e = Ki.fertig(); return e ? untrack(() => KiErgebnis(e)) : untrack(KiEinstellen); })];
}
function KiEinstellen() {
  const o = Ki.o, w = pick(() => o().trainer), ex = Ki.ex;
  return [() => { const t = Ki.trainer(w()); return HeroCard([t.farbe, '#5B2A86'], 'photo_camera', h('div.kierg', h('div.kikopfbild.gross', KiBild(t, false)), h('div.grow', h('h2', `Trainier mit ${t.name}`), HeroText('Deine Kamera schaut zu, zählt mit und sagt dir, wenn die Haltung nicht passt.'))), HeroButton('Los geht’s', KiStart)); },
    Ki.geht() ? null : P('Dieser Browser kann die Kamera nicht benutzen. Öffne DigiFit in Chrome, Edge oder Safari.', 'amber'),
    Sect('Dein Trainer'), h('div.kitrainer', { role: 'group', 'aria-label': 'Trainer' }, KI_TRAINER.map(t => { const b = h('button.panel', { type: 'button', onclick: () => Ki.set({ trainer: t.id }), style: { '--c': t.farbe } }, h('span', KiBild(t)), h('b', t.name), h('small', t.art)); effect(() => { const an = w() === t.id; b.classList.toggle('an', an); b.setAttribute('aria-pressed', String(an)); }); return b; })), () => P(Ki.trainer(w()).text),
    Sect('Übung'), () => { const id = ex(), e = exercise(id), z = Ki.zeit(id), u = KiRegeln.UEB[id]; Ki.zielJetzt = Ki.ziel(id); return Panel(h('button.exrow', { type: 'button', onclick: KiWahl }, ExPic(id, true), h('div.grow', h('b', e.name), h('small', kiRichtung(id))), h('span.link', 'Ändern')), Stepper(z ? 'Halten' : 'Wiederholungen', Ki.zielJetzt, z ? 's' : '', v => { Ki.zielJetzt = v; }, { min: z ? 10 : 4, max: z ? 300 : 50, step: z ? 5 : 1 }), u.kg ? Stepper('Gewicht', kiKg(id), 'kg', v => { Ki.kg[id] = v; }, { min: 0, max: 200, step: .5 }) : null); },
    Sect('Einstellungen'), Panel(Stepper('Sätze', o.peek().saetze, '', v => Ki.set({ saetze: v }), { min: 1, max: 8 }), Stepper('Pause', o.peek().pause, 's', v => Ki.set({ pause: v }), { min: 15, max: 180, step: 15 }), L2('Wie genau soll geprüft werden?'), OneOf('Strenge', KiRegeln.STRENGE, () => o().strenge, v => Ki.set({ strenge: v })), Switch('Stimme', o.peek().stimme, v => Ki.set({ stimme: v })), Switch('Wiederholungen laut mitzählen', o.peek().zaehlen, v => Ki.set({ zaehlen: v }))),
    KiHinweis(), () => { const l = Ki.log().slice(-5).reverse(); return l.length ? [Sect('Zuletzt mit dem KI-Trainer'), Panel(l.map(x => Row(h('div.grow', h('b', exercise(x.ex).name), h('small.dim', ` ${fDay(x.t)}`)), h('span', `${x.sauber} von ${x.n}${x.zeit ? ' s' : ''} sauber`))))] : null; }];
}
/** Auf der Seite einer Übung, wenn der KI-Trainer sie kennt */
const KiKnopf = id => Ki.kann(id) ? () => Areas.hidden('KAMERA') ? null : Btn('Mit KI-Trainer üben', () => Nav.open('KAMERA', id), { icon: 'photo_camera', filled: true }) : null;
/** Einstieg im Reiter Training */
const KiKarte = () => () => { const t = Ki.trainer(Ki.o().trainer); return Areas.hidden('KAMERA') ? null : h('button.panel.kikarte', { type: 'button', style: { '--c': t.farbe }, onclick: () => Router.open('KAMERA') }, h('span', KiBild(t)), h('div.grow', h('b.t17', 'KI-Trainer mit Kamera'), h('small', `${t.name} schaut auf deine Haltung, zählt mit und feuert dich an.`)), icon('chevron_right', 20)); };
