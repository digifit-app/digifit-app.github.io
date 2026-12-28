/* Uhr: Verbinden, Funktionen, Wecker, Erinnerungen */
'use strict';
const Install = { ev: null, ready: sig(false), standalone: matchMedia('(display-mode: standalone)').matches || navigator.standalone === true };
addEventListener('beforeinstallprompt', e => { e.preventDefault(); Install.ev = e; Install.ready(true); }); addEventListener('appinstalled', () => Install.ready(false));
const IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const NO_BT = IOS ? 'Safari und Chrome auf dem iPhone dürfen kein Bluetooth nutzen. Öffne diese Seite im kostenlosen Browser „Bluefy“ oder nimm die DigiFit-App.' : 'Dieser Browser kann keine Bluetooth-Geräte verbinden. Das geht in Chrome oder Edge am PC und auf Android.';
function ConnectBar() {
  return Panel(() => { const u = Watch.ui(), busy = u.status === 'CONNECTING', l = Watch.live(); return [Row(h('i.dot', { class: Watch.on(u) ? 'on' : '' }), h('div.grow', h('b.t17', u.demo ? 'Demo' : u.name || 'Keine Uhr'), h('small.dim', u.demo ? 'Zufallswerte zum Ausprobieren' : LINK[u.status] + (l.battery && Watch.linked(u) ? ` · Akku ${l.battery} %` : ''))), l.bpm ? h('b.t24.hot', l.bpm) : null), u.message ? P(u.message, u.status === 'CONFIRM' ? 'acc' : 'amber') : null, u.ringing ? Btn('Klingeln stoppen', () => Watch.phoneAlarm(false), { filled: true }) : null,
    Btns(Watch.linked(u) || busy ? Btn(busy ? 'Abbrechen' : 'Trennen', () => Watch.disconnect()) : Btn('Verbinden', () => Watch.connect(), { filled: true, disabled: !Watch.supported() }), DEMO || Watch.linked(u) || busy ? null : Btn(u.demo ? 'Demo aus' : 'Demo', () => Watch.demo(), { active: u.demo })), Watch.supported() ? null : P(NO_BT, 'amber')]; });
}
function WatchPage() {
  const log = sig(false), feats = sig(false);
  return [ConnectBar(), GuideCard('uhr', 'koppeln'), Sect('Uhr-Funktionen'), () => {
    const u = Watch.ui(), c = x => Watch.can(x, u), on = Watch.linked(u), ok = u.status === 'CONNECTED', d = Watch.driver, b = []; if (u.caps.includes('BIND') && on) b.push([Btn('Mit Uhr koppeln', async () => { if (await ask('Mit Uhr koppeln?', 'Damit holst du Schlaf und Verlauf und stellst Wecker. Bestätige gleich die Frage auf der Uhr. Nutzt du auch FitCloudPro oder die DigiFit-Handy-App, musst du die Uhr dort vielleicht neu koppeln.', 'Koppeln')) d?.bind(); }, { filled: true }), P('Für Schlaf, Verlauf und Wecker. Bestätige danach die Frage auf der Uhr. Nutzt du auch FitCloudPro, musst du die Uhr dort vielleicht neu koppeln.', 'amber')]);
    const f = [], A = (k, t, en, fn, act) => { if (c(k)) f.push(Btn(t, fn, { disabled: !en, active: act })); }; A('FIND', u.finding ? 'Suche stoppen' : 'Uhr finden', on, () => Watch.find(), u.finding); A('TIME', 'Zeit abgleichen', ok, () => { d.time(); toast('Zeit abgeglichen.'); }); A('LIVE_TOGGLE', 'Live-Messung: ' + (u.liveOn ? 'an' : 'aus'), on, () => Watch.toggleLive(), u.liveOn); A('WRIST', 'Anheben: ' + (u.wrist ? 'an' : 'aus'), ok, () => { Watch.up({ wrist: !u.wrist }); d.wrist(!u.wrist); }, u.wrist); A('DND', 'Nicht stören: ' + (u.dnd ? 'an' : 'aus'), ok, () => { Watch.up({ dnd: !u.dnd }); d.dnd(!u.dnd); }, u.dnd); A('STEPS', 'Werte holen', on, () => d?.refresh?.()); A('HISTORY', 'Verlauf holen', ok && !!d, () => d?.sync?.());
    return [b, f.length ? h('div.btns.wrap2', f) : null, on || u.demo ? null : P('Verbinde zuerst deine Uhr. Tippe dafür oben auf „Verbinden“.'), u.sync > 0 && u.sync < 1 ? Bar(u.sync) : null];
  }, AlarmBox(), FacesBox(), RemindBox(), Sect('Mitteilungen der App'), Panel(SetLink('Mitteilungen einstellen', 'Puls, Schlaf, Schrittziel, Uhr-Akku und mehr', () => openSet('HINWEISE'))),
  Sect('Auf dem Handy oder PC installieren'), Panel(InstallInfo()),
  Sect('Nur in der Handy-App'), Panel(P('Handy-Mitteilungen und Wetter auf der Uhr, Kamera und Musik über die Uhr, Health Connect oder Apple Health, GPS mit ausgeschaltetem Bildschirm und der Smart-Wecker, der dich im leichten Schlaf weckt, gehen nur in der App. Ein Browser darf das nicht.')),
  () => { const u = Watch.ui(), on = Watch.linked(u) && u.features; return on ? [Sect('Was deine Uhr meldet'), Panel(P('Diese Funktionen gibt die Uhr selbst an. DigiFit nutzt nicht alle davon.'), Btns(Btn(feats() ? 'Liste zu' : 'Liste zeigen', () => feats(!feats.peek()), { active: feats() })), feats() ? WatchFeatures.list.map(([n, c]) => { const a = WatchFeatures.answer(c, on); return Row(h('span', n), h('i.sp'), h(a === 'ja' ? 'b.acc' : 'span.dim', a)); }) : null)] : null; },
  Sect('System-Log'), Panel(() => Btns(Btn(log() ? 'Log zu' : 'Log zeigen', () => log(!log.peek()), { active: log() }), Btn('Log teilen', shareWatchLog)), () => log() ? h('pre.log', Watch.logs().slice(-120).join('\n') || 'Noch leer.') : null)];
}
function AlarmBox() {
  const show = sig(false); effect(() => { const u = Watch.ui(); show(Watch.can('ALARMS', u) || u.caps.includes('BIND') || u.alarms.length > 0); });
  return dyn(() => {
    if (!show()) return null; const al = sig(Watch.ui.peek().alarms), note = sig(null), now = sig(Date.now()); every(30e3, () => now(Date.now())); effect(() => { al(Watch.ui().alarms); note(Watch.ui().demo ? null : Watch.ui().alarmNote); });
    return untrack(() => [Sect('Wecker'), Panel(() => { const l = al(), t = AlarmTime.text(l, now()); return [t ? P(t, 'green') : null, l.length ? h('div', l.map(a => h('div.alarmrow', { class: a.enabled ? '' : 'off' }, h('button', { type: 'button', 'aria-label': `Wecker ${p2(a.hour)}:${p2(a.minute)} ändern`, onclick: () => AlarmEdit(a) }, h('b', `${p2(a.hour)}:${p2(a.minute)}`), h('small', AlarmTime.days(a.repeatMask))), h('button.switch', { role: 'switch', type: 'button', 'aria-checked': String(!!a.enabled), 'aria-label': `Wecker ${p2(a.hour)}:${p2(a.minute)}`, onclick: () => Watch.setAlarms(al.peek().map(x => x === a ? { ...x, enabled: !x.enabled } : x)) }, h('i'))))) : P('Keine Wecker. Nach dem Koppeln liest die App die Wecker der Uhr.')]; },
      Btn('Neuer Wecker', () => al.peek().length >= AlarmSync.MAX ? toast(`Die Uhr nimmt höchstens ${AlarmSync.MAX} Wecker.`) : AlarmEdit(), { icon: 'add', filled: true }), h('div', { role: 'status' }, () => note() ? P(...ALARM_NOTES[note()]) : null), P('Zum Ändern antippen. Jede Änderung geht von selbst an die Uhr.'))]);
  });
}
/** Wecker anlegen oder ändern */
function AlarmEdit(a) {
  const t = sig(a ? [a.hour, a.minute] : [7, 0]), mask = sig(a ? a.repeatMask : 0), at = () => Watch.ui.peek().alarms.findIndex(x => a && AlarmSync.key(x) === AlarmSync.key(a));
  dialog(a ? 'Wecker ändern' : 'Neuer Wecker', close => [h('input.field.bigtime', { type: 'time', value: `${p2(t.peek()[0])}:${p2(t.peek()[1])}`, 'aria-label': 'Uhrzeit', oninput: e => { const v = e.target.value.split(':').map(Number); t(v.length === 2 && !v.some(isNaN) ? v : null); } }),
    () => Segmented(AlarmTime.PRESETS.map(p => p[1]), AlarmTime.PRESETS.findIndex(p => p[0] === mask()), i => mask(AlarmTime.PRESETS[i][0])), () => h('div.btns.days', WD.map((d, i) => Btn(d, () => mask(mask.peek() ^ 1 << i), { active: !!(mask() >> i & 1) }))),
    () => t() ? P(AlarmTime.text([{ hour: t()[0], minute: t()[1], repeatMask: mask(), enabled: true }], Date.now()), 'center') : P('Bitte gib eine Uhrzeit ein.', 'amber center'),
    () => Btn('Speichern', () => { const n = { hour: t.peek()[0], minute: t.peek()[1], repeatMask: mask.peek() }, l = AlarmTime.put(Watch.ui.peek().alarms, at(), at() < 0 ? { ...n, id: uuid() } : n, AlarmSync.MAX); if (!l) return toast(`Die Uhr nimmt höchstens ${AlarmSync.MAX} Wecker.`); Watch.setAlarms(l); close(); }, { filled: true, disabled: !t() }),
    a ? Btn('Wecker löschen', () => { close(); Watch.setAlarms(Watch.ui.peek().alarms.filter(x => AlarmSync.key(x) !== AlarmSync.key(a))); undoable('Wecker gelöscht', () => { const l = Watch.ui.peek().alarms; if (l.length < AlarmSync.MAX && !l.some(x => AlarmSync.key(x) === AlarmSync.key(a))) Watch.setAlarms([...l, a]); }); }, { icon: 'delete_forever' }) : null]);
}
/** Zifferblätter der Uhr: „Zeigen“ schaltet um */
function FacesBox() {
  const show = sig(false); effect(() => { const u = Watch.ui(); show(Watch.can('FACES', u) || u.caps.includes('BIND')); });
  return dyn(() => show() ? [Sect('Zifferblätter'), Panel(() => {
    const u = Watch.ui(), { info: i, note } = u.faces, names = Watch.faceNames(); if (u.status !== 'CONNECTED' && !u.demo) return P('Kopple zuerst deine Uhr. Dann siehst du hier ihre Zifferblätter.', 'amber');
    return [!i ? note ? null : P(...FACE_NOTES.ASKING) : i.canSwitch ? h('div.stack', i.faces.map(f => { const on = f.slot === i.current, n = WatchFaces.name(i, f, names); return Row(h('b.grow', n), Btn('Name', () => FaceName(f), { cls: 'slim', aria: n + ' umbenennen' }), Btn(on ? 'Ist an' : 'Zeigen', () => on || Watch.switchFace(f.slot), { cls: 'slim', active: on, disabled: !on && note === 'SWITCHING', aria: n + (on ? ' ist an' : ' zeigen') })); })) : P('Deine Uhr erlaubt das Umschalten durch eine App nicht. Halte auf der Uhr das Zifferblatt gedrückt, um es dort zu wechseln.', 'amber'),
      h('div', { role: 'status' }, note ? P(...FACE_NOTES[note]) : null), note === 'NO_ANSWER' ? Btn('Noch einmal fragen', () => Watch.faces.ask()) : null,
      i?.canSwitch ? P('Die Uhr verrät nur die Nummern ihrer Zifferblätter, keine Bilder. Gib ihnen Namen, dann findest du sie schneller.') : null,
      i?.room ? P((i.room.kb ? `Deine Uhr hat Platz für eigene Zifferblätter bis ${i.room.kb} KB. Hochladen kann DigiFit sie noch nicht.` : 'Deine Uhr meldet keinen Platz für eigene Zifferblätter.') + ` Bildschirmtyp ${i.room.lcd}, Version ${i.room.tool}.`) : null];
  })] : null);
}
function FaceName(f) {
  const t = sig(Watch.faceNames.peek()[WatchFaces.key(f)] || ''); dialog('Name für das Zifferblatt', close => [h('input.field', { value: t.peek(), maxlength: 30, placeholder: 'z. B. Sport', 'aria-label': 'Name', oninput: e => t(e.target.value) }), Btn('Speichern', () => { Watch.nameFace(f, t.peek()); close(); }, { filled: true })]);
}
function RemindBox() {
  const show = sig(false); effect(() => { const u = Watch.ui(); show(Watch.can('REMINDERS', u) || u.caps.includes('BIND')); });
  return dyn(() => show() ? [Sect('Erinnerungen und Messung'), Panel([['move', 'Bewegungs-Erinnerung', [30, 60, 90, 120]], ['drink', 'Trink-Erinnerung', [30, 60, 90, 120]], ['hr', 'Automatische Pulsmessung', [5, 10, 30, 60]]].map(([k, t, o]) => () => { const u = Watch.ui(), s = u[k], ok = u.status === 'CONNECTED'; return [Switch(t, s.on, v => Watch.remind(k, v, s.interval), { disabled: !ok }), Btns(o.map(x => Btn(x + ' min', () => Watch.remind(k, s.on, x), { active: s.interval === x, disabled: !ok })))]; }), P('Aktiv von 8 bis 20 Uhr (Pulsmessung rund um die Uhr). Änderungen gehen sofort an die Uhr.'))] : null);
}
function DevicesPage() { return [P('Hier verbindest du Waagen und Pulsgurte mit Bluetooth. Schalte das Gerät ein und tippe auf „Gerät suchen“.'), Btn('Gerät suchen', () => Sensors.add(), { filled: true, disabled: !Watch.supported() }), Watch.supported() ? null : P(NO_BT, 'amber'), () => Sensors.info() ? P(Sensors.info(), 'acc') : null, () => Sensors.list().map(x => Panel(Row(h('div.grow', h('b', x.name), h('small.dim', x.kind + ' · verbunden')), Btn('Trennen', () => x.d.gatt.disconnect(), { cls: 'slim' })))), GuideCard('waage', 'gurt')]; }
