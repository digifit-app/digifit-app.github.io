/* Fluselo lebt mit: Bewegung macht ihn fit, schlechter Schlaf müde, erreichte Ziele bringen Outfits.
   Alles wird in diesem Browser aus vorhandenen Werten berechnet. Die Regeln müssen auf Android, iPhone und Web gleich bleiben.
   Er wird nie krank, traurig oder böse: Ein Ruhetag ist in Ordnung. */
'use strict';
// ------------------------------------------------------------ Zeichnen
/* Liest data/fluselo.json, dieselbe Datei wie auf Android und iPhone, erzeugt mit fluselo/werkzeug/figur.py. Rechenweg überall gleich. */
const malFluselo = (() => {
  const cache=new Map(),pfad=d=>{let p=cache.get(d);if(!p)cache.set(d,p=new Path2D(d));return p};
  const TAU=Math.PI*2,rad=g=>g*Math.PI/180;
  /** b Buch, mood Haltung, t Sekunden, voll 0…1 (Bauch-Scheibe), an Liste von Outfit-Kennungen; zeichnet in ein Feld von w Pixeln Breite */
  function mal(c,b,mood,t,voll,an,w,still=false){
    const q=b.posen[mood]||b.posen.normal,k=w/b.w,p=still?0:TAU*t/q.dauer,sn=Math.sin(p);
    const hub=still?0:-q.hub*Math.abs(Math.sin(p/2)),sy=q.hoch*(1+q.atem*sn),sx=q.breit*(1-q.atem*.6*sn);
    const zu=!still&&t%4.3<.13&&q.augen!=='froh',auge=zu?'zu':q.augen,o=an.map(i=>b.outfits.find(x=>x.id===i)).filter(Boolean),ohne=new Set(o.map(x=>x.ohne).filter(Boolean));
    const brille=o.some(x=>x.platz==='gesicht'),alle=[...b.teile.filter(x=>!(brille&&(x.g==='blick'||(x.n||'').startsWith('auge:')))),...o.flatMap(x=>x.teile)];
    const zeigt=x=>{if(!x.n)return true;if(ohne.has(x.n))return false;const[a,l]=x.n.split(':');return!l||l.split(',').includes(a==='auge'?auge:q.mund)};
    const teil=(x,a=1)=>{const d=pfad(x.d);c.globalAlpha=(x.a??1)*a;
      if(x.f){if(x.f2){const g=c.createLinearGradient(0,x.y0,0,x.y1);g.addColorStop(0,x.f);g.addColorStop(1,x.f2);c.fillStyle=g}else c.fillStyle=x.f;c.fill(d)}
      if(x.s){c.strokeStyle=x.s;c.lineWidth=x.w;c.lineCap=c.lineJoin='round';c.stroke(d)}c.globalAlpha=1};
    const rumpf=()=>{c.translate(b.w/2,b.boden+hub);c.rotate(rad(q.neig+q.schwank*sn));c.scale(sx,sy);c.translate(-b.w/2,-b.boden)};
    const arm=(s,g)=>{const[x,y]=s;c.translate(x,y);c.rotate(rad(g));c.translate(-x,-y)};
    c.save();c.scale(k,k);c.translate(0,b.oben);
    for(const g of b.ebenen){
      if(g==='schatten'){const r=52*(1+hub/60);c.fillStyle='rgba(0,0,0,.22)';c.beginPath();c.ellipse(b.w/2,b.boden+2,r,6.5,0,0,TAU);c.fill();continue}
      if('zfs'.includes(g[0])&&g.length===2){if(g[0]!==q.extra)continue;const i=+g[1],f=still?.45:(t/(g[0]==='z'?3.2:1.5)+i*.31)%1,a=Math.sin(Math.PI*f);
        c.save();c.translate(0,g[0]==='z'?-10*f:g[0]==='s'?16*f:0);for(const x of alle)if(x.g===g)teil(x,a);c.restore();continue}
      c.save();
      if(g==='beinL'||g==='beinR')c.translate(0,hub-q.schritt*Math.max(0,g==='beinL'?sn:-sn));else rumpf();
      if(g==='armL')arm(b.schulterL,q.armL+q.schwung*sn);if(g==='armR'||g==='hand')arm(b.schulterR,-(q.armR-q.schwung*sn));
      if(g==='bauch'){const s=b.bauch;c.fillStyle=s.grund;c.beginPath();c.arc(s.x,s.y,s.r,0,TAU);c.fill();const v=Math.min(1,Math.max(0,voll));
        if(v>0){c.fillStyle=s.fuellung;c.beginPath();if(v<1)c.moveTo(s.x,s.y);c.arc(s.x,s.y,s.r-2.5,-Math.PI/2,-Math.PI/2+TAU*v);c.closePath();c.fill()}
        c.strokeStyle=s.rand;c.lineWidth=2.2;c.beginPath();c.arc(s.x,s.y,s.r,0,TAU);c.stroke()}
      else{if(g==='blick'&&!still)c.translate(1.6*Math.sin(t*.7),0);for(const x of alle)if(x.g===g&&zeigt(x))teil(x)}
      c.restore();
    }
    c.restore();
  }
  return mal;
})();
// ------------------------------------------------------------ Regeln
const FLUSELO_MOODS = { training: 'Trainiert mit dir', schlaeft: 'Schläft', stolz: 'Stolz auf dich', muede: 'Müde', fit: 'Topfit', normal: 'Gut drauf', traege: 'Gemütlich' };
/** Kennung, Name, Ziel, nötig, Stand jetzt */
const FLUSELO_OUTFITS = [
  ['stirnband', 'Stirnband', 'Dein erstes Training', 1, () => Fluselo.total('WORKOUT')], ['turnschuhe', 'Turnschuhe', 'Schrittziel einmal schaffen', 1, () => Fluselo.total('STEPS')],
  ['flasche', 'Trinkflasche', 'Wasserziel an 3 Tagen', 3, () => Fluselo.total('WATER')], ['schlafmuetze', 'Schlafmütze', '3 Nächte mit 7 Stunden Schlaf', 3, () => Fluselo.total('SLEEP')],
  ['kopfhoerer', 'Kopfhörer', 'Level 5 erreichen', 5, () => XP.level()], ['sonnenbrille', 'Sonnenbrille', 'Schrittziel 7 Tage in Folge', 7, () => Badges.best('STEPS')],
  ['schal', 'Schal', 'Wasserziel 7 Tage in Folge', 7, () => Badges.best('WATER')], ['hantel', 'Hantel', 'An 10 Tagen trainieren', 10, () => Fluselo.total('WORKOUT')],
  ['wanderhut', 'Wanderhut', 'Eine virtuelle Strecke schaffen', 1, () => (Adv.s().done || []).length], ['medaille', 'Medaille', 'An 25 Tagen trainieren', 25, () => Fluselo.total('WORKOUT')],
  ['krone', 'Krone', 'Level 10 erreichen', 10, () => XP.level()], ['umhang', 'Umhang', 'Schrittziel 30 Tage in Folge', 30, () => Badges.best('STEPS')],
].map(([id, name, goal, need, have]) => ({ id, name, goal, need, have, earned: () => have() >= need }));
const Fluselo = {
  /** Bewegungsziel in Minuten, wie bei den Herz-Ringen */
  TRAIN: 30,
  /** worn: Platz → Outfit, seen: schon gezeigte Outfits, home: auf der Startseite neben dem Herz */
  s: fileSig('fluselo.json', {}), saved() { return { worn: {}, seen: [], home: true, ...this.s() }; }, set(o) { this.s({ ...untrack(() => this.saved()), ...o }); },
  total: k => (Badges.days()[k] || []).length,
  move(steps, goal, min) { return clamp(Math.max(steps / Math.max(1, goal), min / this.TRAIN), 0, 1); },
  /** Tag aus Rohwerten: week = Bewegung der letzten 7 Tage vor heute (gestern zuerst) oder null ohne Daten */
  make(o) {
    const d = { minute: 720, steps: 0, goal: 10000, min: 0, sleep: null, week: null, training: false, ...o }, w = d.week;
    d.today = this.move(d.steps, d.goal, d.min);
    // Heute zählt nur mit, wenn es die Kondition hebt, sonst wäre Fluselo jeden Morgen schlapp
    d.form = w ? Math.max(avg(w), (sum(w.slice(0, 6)) + d.today) / 7) : d.today > 0 ? d.today : null;
    d.energy = d.sleep == null ? null : clamp(d.sleep / 8, 0, 1); d.mood = this.mood(d); return d;
  },
  mood({ training, minute, today, sleep, form }) {
    if (training) return 'training'; if (minute >= 1350 || minute < 330) return 'schlaeft'; if (today >= 1) return 'stolz';
    // Bewegung macht munter: ab gut der Hälfte des Tagesziels ist die kurze Nacht vergessen
    if (sleep != null && sleep < 6 && today < .6) return 'muede'; if (form == null) return 'normal';
    if (form >= .65 || (form >= .35 && today >= .6)) return 'fit'; return form >= .35 || today >= .3 ? 'normal' : 'traege';
  },
  /** Die 7 Tage vor heute, gestern zuerst. Eingetragenes Krafttraining ohne Dauer zählt als gut halber Tag. */
  week(steps, workouts, goal, now = Date.now()) {
    const t = Day.start(now), days = [1, 2, 3, 4, 5, 6, 7].map(n => Day.add(t, -n)), s = {}, m = {}, inside = x => x >= days[6] && x < t, trained = d => Badges.has('WORKOUT', d);
    steps.forEach(b => { if (inside(b.t)) { const d = Day.start(b.t); s[d] = (s[d] || 0) + b.steps; } }); workouts.forEach(w => { if (inside(w.start)) { const d = Day.start(w.start); m[d] = (m[d] || 0) + durMin(w); } });
    if (!Object.keys(s).length && !Object.keys(m).length && !days.some(trained)) return null;
    return days.map(d => Math.max(this.move(s[d] || 0, goal, m[d] || 0), trained(d) ? .6 : 0));
  },
  /** Fluselos Tag aus Uhr, Trainings und Schlaf */
  day() {
    const now = Date.now(), t = Day.start(now), hist = Watch.history().steps, list = Workouts.list(), goal = Food.goals().steps, run = Workouts.run(), gps = Run.s(), k = [hist, list, goal, Badges.days(), t];
    if (!this.wk || k.some((x, i) => x !== this.wk[i])) { this.wk = k; this.w = this.week(hist, list, goal, now); }
    let sec = 0; if (run) sec += Workouts.secs(run); if (gps.running) sec += gps.elapsed;
    return this.make({ minute: Day.minute(now), steps: Math.max(Watch.live().steps || 0, sum(hist.filter(b => b.t >= t), b => b.steps)), goal, min: sum(list.filter(w => w.start >= t), durMin) + Math.trunc(sec / 60), sleep: Recovery.scores().sleepHours, week: this.w, training: !!(run && !run.paused) || !!(gps.running && !gps.paused) });
  },
  /** Freigeschaltet, aber noch nicht angesehen */
  fresh() { const s = this.saved().seen; return FLUSELO_OUTFITS.filter(o => !s.includes(o.id) && o.earned()); },
  markSeen() { untrack(() => { const f = this.fresh(); if (f.length) this.set({ seen: [...this.saved().seen, ...f.map(o => o.id)] }); }); },
  worn() { return Object.values(this.saved().worn); },
  /** An- oder ausziehen, je Platz ein Teil */
  wear(place, id) { const w = { ...untrack(() => this.saved()).worn }; if (w[place] === id) delete w[place]; else w[place] = id; this.set({ worn: w }); },
  SAY: {
    training: ['Los, weiter!', 'Wir schaffen das!', 'Stark, bleib dran!'], schlaeft: ['Chrrr …', 'Gute Nacht!', 'Psst …'], stolz: ['Ziel geschafft!', 'Wir sind spitze!', 'Was für ein Tag!'], muede: ['Uaaah, müde …', 'Kurze Nacht, oder?', 'Heute mal ruhig.'],
    fit: ['Ich bin topfit!', 'Lust auf mehr?', 'Läuft bei uns!'], normal: ['Schön, dich zu sehen!', 'Kleine Runde?', 'Alles gut bei mir!'], traege: ['Gehen wir raus?', 'Runde um den Block?', 'Nur 5 Minuten?'],
  },
  /** Kurzer Spruch, wechselt täglich und mit der Laune */
  say(m, t = Date.now()) { const l = this.SAY[m]; return l[(Day.between(new Date(new Date(t).getFullYear(), 0, 1), t) + 1) % l.length]; },
  /** Warum er so drauf ist und was hilft */
  explain(d) {
    switch (d.mood) {
      case 'training': return 'Du trainierst gerade, also schwitzt Fluselo mit.';
      case 'schlaeft': return 'Fluselo schläft schon. Guter Schlaf macht euch beide morgen fit.';
      case 'stolz': return 'Du hast dein Bewegungsziel für heute geschafft. Fluselo platzt fast vor Stolz.';
      case 'muede': return `Du hast nur ${nf(d.sleep, 1)} Stunden geschlafen, das merkt auch Fluselo. ${this.left(d, .6)} machen ihn wieder munter. Eine Pause ist heute aber genauso gut.`;
      case 'fit': return 'Du warst in den letzten Tagen viel in Bewegung. Das hält Fluselo topfit.';
      case 'normal': return d.form == null ? 'Fluselo lernt dich gerade erst kennen. Mit deinen Schritten, Trainings und deinem Schlaf wird er lebendig.' : `Fluselo geht es gut. ${this.left(d, 1)}, und ihr habt euer Ziel für heute.`;
      default: return `Fluselo hat es sich gemütlich gemacht. ${this.left(d, .3)} bringen ihn wieder in Schwung.`;
    }
  },
  /** „Noch 1.200 Schritte oder 8 Minuten Training“ bis zum Anteil f des Tagesziels, Schritte auf 100 gerundet */
  left(d, f) { const s = Math.ceil(Math.max(0, d.goal * f - d.steps) / 100) * 100, m = Math.max(1, Math.ceil(Math.max(0, this.TRAIN * f - d.min))); return `Noch ${nf(Math.max(100, s))} Schritte oder ${m} ${m === 1 ? 'Minute' : 'Minuten'} Training`; },
};
// ------------------------------------------------------------ Bausteine
const FluseloBook = sig(null);
const loadFluselo = () => loadFluselo.p ??= fetch('data/fluselo.json').then(r => { if (!r.ok) throw Error(r.status); return r.json(); }).then(b => FluseloBook(b)).catch(() => { loadFluselo.p = null; });
/** Sein Tag als Signal: ändert sich nur, wenn sich wirklich etwas tut, und rechnet jede Minute nach */
function useFluselo() {
  const s = sig(null), tick = sig(0); let last = ''; every(60e3, () => tick.up(n => n + 1));
  effect(() => { tick(); const d = Fluselo.day(), k = JSON.stringify(d); if (k !== last) { last = k; s(d); } });
  effect(() => { if (!DEMO && (Recovery.scores().sleepHours || 0) >= 7) untrack(() => Badges.record('SLEEP')); });
  return s;
}
/** Zeichenfläche: pose, full und worn sind Funktionen. still oder „Bewegung reduzieren“: Standbild. */
function FluseloFigure(pose, full, worn, still = false) {
  const c = h('canvas.flu', { 'aria-hidden': 'true' }), calm = still || matchMedia('(prefers-reduced-motion: reduce)').matches; let id = 0, last = 0, vis = true; loadFluselo();
  const paint = ms => { const b = FluseloBook.peek(), w = c.clientWidth; if (!b || !w) return; const r = Math.min(2, devicePixelRatio || 1), W = Math.round(w * r), HH = Math.round(W * b.h / b.w); if (c.width !== W || c.height !== HH) { c.width = W; c.height = HH; } const g = c.getContext('2d'); g.clearRect(0, 0, W, HH); untrack(() => malFluselo(g, b, pose(), ms / 1000, full(), worn(), W, calm)); };
  if (calm) { const ro = new ResizeObserver(() => paint(1000)); ro.observe(c); onOff(() => ro.disconnect()); effect(() => { FluseloBook(); pose(); full(); worn(); paint(1000); }); return c; }
  // 30 Bilder pro Sekunde reichen für ihn und schonen den Akku
  const loop = ms => { if (vis && !document.hidden && ms - last > 30) { last = ms; paint(ms); } id = requestAnimationFrame(loop); }, io = new IntersectionObserver(e => { vis = e.at(-1).isIntersecting; }); io.observe(c); id = requestAnimationFrame(loop);
  onOff(() => { cancelAnimationFrame(id); io.disconnect(); }); return c;
}
const FluseloOf = d => FluseloFigure(() => d()?.mood || 'normal', () => d()?.today || 0, () => Fluselo.worn());
/** Kleiner Fluselo neben dem Herz: sagt, wie es ihm geht. Ein Tipp öffnet seine Seite. */
function FluseloAtHeart(ed, bubble) {
  return () => { if (!Fluselo.saved().home || Areas.hidden('BUDDY')) return null; return untrack(() => { const d = useFluselo(), b = h('button.flubtn', { type: 'button', onclick: e => { if (ed) return; e.stopPropagation(); Router.open('BUDDY'); }, onkeydown: e => e.stopPropagation() }, bubble ? h('span.flusay', () => { const f = Fluselo.fresh().length; return f > 1 ? 'Neue Outfits!' : f ? 'Neues Outfit!' : Fluselo.say(d().mood); }) : null, FluseloOf(d)); effect(() => b.setAttribute('aria-label', 'Fluselo: ' + FLUSELO_MOODS[d().mood])); return b; }); };
}
function FluseloWidget(size) { const d = useFluselo(), T = () => FLUSELO_MOODS[d().mood], S = () => `„${Fluselo.say(d().mood)}“`; return h('span.fluw', { class: 'g' + size }, FluseloOf(d), size > 1 ? h('span.flut', h('b', T), h('span', S)) : null); }
// ------------------------------------------------------------ Seite „Mein Fluselo“
function FluseloPage() {
  const d = useFluselo(), happy = sig(false), CHEER = ['Hihi, das kitzelt!', 'Juhu!', 'Nochmal!', 'Du bist super!']; let taps = 0, tm; onOff(() => { clearTimeout(tm); Fluselo.markSeen(); });
  const poke = () => { taps++; happy(taps); clearTimeout(tm); tm = setTimeout(() => happy(false), 2200); navigator.vibrate?.(15); };
  const M = (t, info, f, c) => h('div.flum', () => [Row(h('b.grow', t), h('b', f() == null ? '--' : Math.round(f() * 100) + ' %')), Bar(f(), Look.design() === 'CYBER' ? null : c, { h: 9 }), h('small.dim', typeof info === 'function' ? info() : info)]);
  const tile = o => () => {
    const b = FluseloBook(), place = b?.outfits.find(x => x.id === o.id)?.platz || 'kopf', on = Fluselo.saved().worn[place] === o.id, ok = o.earned(), have = Math.min(o.have(), o.need), neu = Fluselo.fresh().includes(o);
    return h('button.panel.flutile', { class: (on ? 'on ' : '') + (ok ? '' : 'zu'), type: 'button', disabled: !ok, 'aria-pressed': String(on), 'aria-label': `${o.name}, ${on ? 'angezogen' : ok ? 'freigeschaltet' : `noch gesperrt, ${o.goal}, ${have} von ${o.need}`}`, onclick: () => Fluselo.wear(place, o.id) },
      FluseloFigure(() => 'normal', () => 0, () => [o.id], true), on || !ok ? h('i.flub', icon(on ? 'check' : 'lock', 14)) : null, h('b', o.name), neu ? h('span.fluneu', 'Neu') : h('small', on ? 'Angezogen' : o.goal), ok ? null : [h('i.sp'), Bar(have / o.need), h('small', `${have} von ${o.need}`)]);
  };
  return [
    Panel(h('button.flustage', { type: 'button', onclick: poke, 'aria-label': 'Fluselo knuddeln' }, h('span.flusay', () => !happy() ? Fluselo.say(d().mood) : d().mood === 'schlaeft' ? 'Hm? Oh, hallo!' : CHEER[(happy() - 1) % CHEER.length]), FluseloFigure(() => happy() ? 'jubel' : d().mood, () => d().today, () => Fluselo.worn())), h('b.t24.fluc', () => FLUSELO_MOODS[d().mood]), h('p.fluc', () => Fluselo.explain(d()))),
    Panel(M('Heute', 'Schritte oder Training, füllt die Scheibe auf seinem Bauch', () => d().today, '#FF6B3D'), M('Kondition', 'Deine Bewegung der letzten 7 Tage', () => d().form, '#8B6CFF'), M('Energie', () => d().sleep != null ? `Letzte Nacht ${nf(d().sleep, 1)} Stunden geschlafen` : 'Kommt mit deinem Schlaf von der Uhr', () => d().energy, '#6E6BFF')),
    Sect('Kleiderschrank'), h('p.body', () => { const f = Fluselo.fresh(); return f.length > 1 ? `${f.length} neue Outfits freigeschaltet. Tipp eins an, dann zieht Fluselo es an.` : f.length ? `Neu freigeschaltet: ${f[0].name}. Tipp darauf, dann zieht Fluselo es an.` : `${FLUSELO_OUTFITS.filter(o => o.earned()).length} von ${FLUSELO_OUTFITS.length} freigeschaltet. Für jedes erreichte Ziel bekommt Fluselo etwas Neues.`; }),
    h('div.flugrid', FLUSELO_OUTFITS.map(tile)), Panel(Switch('Auf der Startseite neben dem Herz zeigen', untrack(() => Fluselo.saved()).home, v => Fluselo.set({ home: v }))), Panel(NudgeSwitch(' Im Browser geht das nur, solange DigiFit offen ist.')),
    h('small.fine', 'Fluselos Laune wird nur in deinem Browser berechnet. Er ist zum Spaß da und kein Urteil über deine Gesundheit: Bist du krank oder brauchst eine Pause, ruh dich aus.'),
  ];
}
