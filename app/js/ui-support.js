/* Support: erst die KI-Hilfe, was sie nicht löst, geht als Ticket mit Bildern und Videos ans Team (Android: ui/SupportScreen.kt, iPhone: Cloud/SupportView.swift).
   Das Gespräch mit der KI bleibt im Arbeitsspeicher. Auf den Server kommt es nur, wenn man es einem Ticket beilegt. */
'use strict';
const SUPPORT_KINDS = [['uhr', 'Uhr und Geräte'], ['konto', 'Konto'], ['abo', 'Abo und Bezahlen'], ['fehler', 'Fehler in der App'], ['frage', 'Frage'], ['idee', 'Idee']];
const SUPPORT_STATUS = { open: ['Wir kümmern uns', 'amber'], answered: ['Beantwortet', 'green'], closed: ['Erledigt', 'dim'] };
const SUPPORT_AI = 'Deine Fragen und Bilder hier beantwortet die KI Claude. Sie gehen dafür an Anthropic in den USA und können dort bis zu 30 Tage gespeichert werden, bei Verdacht auf Missbrauch auch länger. Deine Messwerte schicken wir nicht mit. Schreib bitte keine Passwörter und nur das über deine Gesundheit, was für die Frage nötig ist. Mit gehen auch die Version der App, dein Gerät oder dein Browser und ob du Pro hast. Mit „Einverstanden, KI fragen“ willigst du ein, dass DigiFit das alles an Anthropic in den USA übermittelt, auch Angaben zu deiner Gesundheit, die du schreibst oder zeigst. Du kannst die KI-Hilfe hier jederzeit wieder ausschalten. Antworten können falsch sein.';
/** Einwilligung im Formular. Ändert sich der Text, bekommt er überall eine neue Fassung (Android: Support.CONSENT, iPhone: SupportRules.consent) */
const SUPPORT_CONSENT = ['2026-12-28', 'Ich willige ein, dass DigiFit meine Nachrichten und Anhänge in diesem Ticket speichert und liest, um mir zu helfen, auch wenn darin Angaben zu meiner Gesundheit stehen. Ich kann das Ticket jederzeit löschen.'];
const SupportFiles = {
  MAX: 6, BYTES: 50 * 1024 * 1024, VIDEO: { 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm', 'video/3gpp': '3gp' },
  /** Auswahl prüfen: Bilder verkleinern (ohne Aufnahmeort), Videos bleiben, wie sie sind */
  async read(file) {
    if (file.type.startsWith('video/')) { const ext = this.VIDEO[file.type]; if (!ext) throw Error('Dieses Video-Format geht leider nicht. Nimm bitte MP4 oder MOV.'); if (file.size > this.BYTES) throw Error(`Das Video hat ${nf(file.size / 1048576)} MB, höchstens 50 MB gehen. Nimm bitte ein kürzeres auf.`); return { id: uuid(), name: file.name, blob: file, type: file.type, ext, video: true }; }
    let b64; try { b64 = await jpegBase64(file, 1600, .82); } catch { throw Error('Dieses Bild lässt sich hier nicht öffnen. Nimm bitte JPG oder PNG.'); }
    return { id: uuid(), name: file.name.replace(/\.\w+$/, '') + '.jpg', blob: new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], { type: 'image/jpeg' }), type: 'image/jpeg', ext: 'jpg' };
  },
  async pick(list, only = '') { const files = await pickFiles(only || 'image/*,video/mp4,video/quicktime,video/webm,video/3gpp', { multiple: true }); for (const f of files) { if (list.peek().length >= this.MAX) { toast(`Höchstens ${this.MAX} Anhänge.`, 4000); break; } try { list([...list.peek(), await this.read(f)]); } catch (e) { toast(e.message, 5000); } } },
  /** Lädt hoch, was noch nicht oben ist. progress(Anteil 0 bis 1 über alles) */
  async upload(list, ticket, progress) {
    const total = list.reduce((a, f) => a + f.blob.size, 0) || 1; let done = 0;
    for (const f of list) {
      const path = `${Cloud.me}/${ticket}/${f.id}.${f.ext}`;
      if (f.path !== path) { await Cloud.refresh(); await new Promise((ok, no) => { const x = new XMLHttpRequest(); x.open('POST', `${API}/storage/v1/object/support/${path}`); x.setRequestHeader('apikey', API_KEY); x.setRequestHeader('Authorization', 'Bearer ' + Cloud.session.peek().access); x.setRequestHeader('Content-Type', f.type); x.timeout = 15 * 60e3; x.upload.onprogress = e => progress((done + e.loaded) / total);
        /* Schon da: Der letzte Versuch kam an, nur die Antwort nicht */
        x.onload = () => x.status < 300 || /exists|Duplicate/i.test(x.responseText) ? ok() : no(Error(/row-level/.test(x.responseText) ? 'Für heute sind genug Anhänge angekommen. Schick das Ticket ohne diesen Anhang.' : 'Ein Anhang ließ sich nicht hochladen. Bitte versuch es noch einmal.')); x.onerror = x.ontimeout = () => no(Error('Die Verbindung ist abgebrochen. Bitte versuch es noch einmal.')); x.send(f.blob); }); f.path = path; }
      done += f.blob.size; progress(done / total);
    }
    return list.map(f => ({ path: f.path, name: f.name }));
  },
  async load(path) { const r = await Cloud.request('/storage/v1/object/authenticated/support/' + path, 'GET', null, { blob: true }); if (!r.ok) throw Error('Der Anhang ist gerade nicht erreichbar.'); return r.blob(); },
};
const Support = {
  ai: Consent.support_ai, tickets: sig(null), error: sig(''), unread: sig(0), chat: sig([]), files: sig([]), busy: sig(false), offer: sig(null), draft: null,
  info: () => ({ platform: 'web', version: 'Web ' + (document.lastModified ? new Date(document.lastModified).toISOString().slice(0, 10) : ''), device: navigator.userAgent }),
  /** Der Server sagt, welche Tickets es gibt; ohne Netz bleibt der letzte Stand stehen */
  async load() { if (!Cloud.me || DEMO) return; const me = Cloud.me; try { const l = await Cloud.rpc('support_mine', {}); if (Cloud.me !== me) return; this.tickets(l); this.unread(l.filter(t => t.unread).length); this.error(''); } catch (e) { this.error(e.message); } },
  async check() { if (!Cloud.me || DEMO) return; try { const n = await Cloud.rpc('support_unread', {}); if (n > this.unread.peek()) toast('Der Support hat dir geantwortet. Du findest es unter Mehr › Support.', 6000); this.unread(n); } catch { /* beim nächsten Öffnen */ } },
  put(t) { this.tickets([t, ...(this.tickets.peek() || []).filter(x => x.id !== t.id)]); this.unread(this.tickets.peek().filter(x => x.unread).length); },
  drop(id) { this.tickets((this.tickets.peek() || []).filter(x => x.id !== id)); this.unread(this.tickets.peek().filter(x => x.unread).length); },
  clear() { this.chat([]); this.files([]); this.offer(null); },
  reset() { this.clear(); this.tickets(null); this.unread(0); this.draft = null; },
  async send(text) {
    const t = text.trim(), pics = this.files.peek().filter(f => !f.video); if (this.busy.peek() || !t && !pics.length) return false;
    this.chat([...this.chat.peek(), { role: 'user', text: t, files: this.files.peek() }]); this.files([]); this.offer(null); this.busy(true); const mine = this.chat.peek();
    try {
      await Consent.report(); const last = mine.slice(-12), images = await Promise.all(last.map(m => Promise.all((m.files || []).filter(f => !f.video).map(f => f.b64 ??= jpegBase64(f.blob, 1200, .75)))));
      const r = await Cloud.request('/functions/v1/support', 'POST', { mode: 'ask', info: this.info(), messages: last.map((m, i) => ({ role: m.role, content: m.text, images: images[i].length ? images[i] : undefined })) });
      if (this.chat.peek() !== mine) return true; this.chat([...mine, { role: 'assistant', text: r.reply }]); if (r.ticket) this.offer(r);
    } catch (e) { if (this.chat.peek() === mine) this.offer({ error: e.message || 'Die KI-Hilfe ist gerade nicht erreichbar.' }); } finally { this.busy(false); }
    return true;
  },
  /** Gespräch als Text fürs Ticket, das Ende ist wichtiger als der Anfang */
  chatText() { return this.chat.peek().map(m => `${m.role === 'user' ? 'Ich' : 'KI'}: ${m.text || '(Anhang)'}`).join('\n\n').slice(-11000); },
  newTicket() {
    const o = this.offer.peek() || {}, mine = this.chat.peek().filter(m => m.role === 'user'), files = [...mine.flatMap(m => m.files || []), ...this.files.peek()].slice(-SupportFiles.MAX);
    this.draft = { id: uuid(), kind: sig(o.category || 'frage'), subject: o.subject || '', body: o.summary || mine.map(m => m.text).filter(Boolean).join('\n').slice(0, 4000), files: sig(files), chat: false, consent: false }; Nav.open('TICKETNEU');
  },
};
/** Bild oder Video: erst eine Kachel, Tippen zeigt es groß. Eigene Dateien liegen als blob vor, die vom Server werden geholt. */
function SupportFile(f, o = {}) {
  const video = f.video || f.type?.startsWith('video/'), url = sig(''), err = sig(false); let made = ''; const show = b => { made = URL.createObjectURL(b); url(made); return made; }; onOff(() => made && URL.revokeObjectURL(made));
  const get = () => f.blob ? Promise.resolve(f.blob) : SupportFiles.load(f.path); if (!video) get().then(show, () => err(true));
  const open = async () => { if (!url.peek()) { toast('Einen Moment …'); try { show(await get()); } catch (e) { return toast(e.message, 4000); } } dialog(video ? 'Video' : 'Bild', () => video ? h('video', { src: url.peek(), controls: true, playsinline: true, class: 'supbig' }) : h('img', { src: url.peek(), alt: f.name || 'Bild', class: 'supbig' })); };
  return h('div.supfile', h('button', { type: 'button', onclick: open, 'aria-label': (video ? 'Video ansehen: ' : 'Bild ansehen: ') + (f.name || '') }, () => video || err() ? icon(video ? 'play' : 'photo_camera', 26) : url() ? h('img', { src: url(), alt: '' }) : null), o.remove ? h('button.x', { type: 'button', 'aria-label': 'Anhang entfernen', onclick: o.remove }, icon('close', 16)) : null);
}
const SupportTray = list => () => list().length ? h('div.supfiles', list().map(f => SupportFile(f, { remove: () => list(list.peek().filter(x => x !== f)) }))) : null;
const SupportBadge = s => { const [t, c] = SUPPORT_STATUS[s] || SUPPORT_STATUS.open; return h('span', { class: c }, t); };
const TicketRow = t => h('button.setlink', { type: 'button', onclick: () => Nav.open('TICKET', t.id) }, h('span.grow', h('b', t.subject), h('small', `#${t.nr} · ${fDT(t.updated_at)} · `, SupportBadge(t.status))), t.unread ? h('i.supdot', { role: 'img', 'aria-label': 'Neue Antwort' }) : null, icon('chevron_right', 22));
function SupportPage() {
  Support.load();
  return [() => {
    if (!Cloud.loggedIn()) return Panel(h('b.t20', 'Wie können wir helfen?'), P('Mit einem kostenlosen Konto hilft dir hier zuerst eine KI. Was sie nicht löst, schickst du uns als Ticket, auch mit Bildern und Videos. Unsere Antwort findest du dann hier.'), Btn('Anmelden oder Konto erstellen', () => Router.open('KONTO'), { filled: true }), P('Du kannst dich nicht anmelden? Dann schreib uns eine E-Mail.'), h('a.btn.ib', { href: `mailto:${LEGAL.MAIL}?subject=DigiFit` }, icon('mail', 20), LEGAL.MAIL));
    return [() => { const l = Support.tickets(); return l?.length ? [L2('Deine Tickets'), Panel(l.filter(t => t.status !== 'closed' || t.unread).concat(l.filter(t => t.status === 'closed' && !t.unread).slice(0, 5)).map(TicketRow))] : Support.error() ? P(Support.error(), 'amber') : null; },
      () => Support.ai() ? untrack(SupportChat) : Panel(h('b.t20', 'Wie können wir helfen?'), P('Frag zuerst die KI-Hilfe, sie antwortet sofort. Klappt es damit nicht, schickst du uns ein Ticket.'), P(SUPPORT_AI, 'dim'), Btn('Einverstanden, KI fragen', () => Consent.set('support_ai', true), { filled: true, icon: 'auto_awesome' }), Btn('Ohne KI ein Ticket schreiben', () => Support.newTicket(), { icon: 'edit' }), LegalLinks())];
  }, P('Anleitungen Schritt für Schritt findest du auch ohne Support.'), Btn('Anleitungen ansehen', () => Router.open('ANLEITUNG'), { icon: 'help' })];
}
function SupportChat() {
  const i = h('input', { placeholder: 'Was klappt nicht?', 'aria-label': 'Frage an die KI-Hilfe', enterkeyhint: 'send', maxlength: 2000 }), go = async t => { if (Support.busy.peek() || !t.trim() && !Support.files.peek().some(f => !f.video)) { if (Support.files.peek().length) toast('Videos kann die KI nicht ansehen. Schreib deine Frage dazu, im Ticket geht das Video mit.', 5000); return; } if (t === i.value) i.value = ''; await Support.send(t); };
  const box = h('div.supchat', { 'aria-live': 'polite' });
  effect(() => { const l = Support.chat(), b = Support.busy(), o = Support.offer(); untrack(() => { box.replaceChildren(); _add(box, [
    l.length ? null : [P('Beschreib dein Problem oder wähle eine Frage. Ein Bild vom Bildschirm hilft oft.'), ...['Meine Uhr verbindet sich nicht', 'Ich habe Pro gekauft, es ist aber nicht aktiv', 'Wie nehme ich meine Daten auf ein neues Handy mit?'].map(q => AskCard('help', DEST.SUPPORT.color, q, () => go(q)))],
    l.map(m => h('div.msg', { class: m.role === 'user' ? 'mine' : 'glass' }, m.role === 'user' ? m.text ? h('p', m.text) : null : RichText(m.text), m.files?.length ? h('div.supfiles', m.files.map(f => SupportFile(f))) : null)),
    b ? P('Die KI-Hilfe denkt nach …', 'acc') : null,
    o ? h('div.supoffer', o.error ? P(o.error, 'amber') : null, Btn('Ticket ans Team schicken', () => Support.newTicket(), { filled: true, icon: 'mail' })) : null]); }); if (l.length) requestAnimationFrame(() => (box.querySelector('.supoffer') || box.lastElementChild)?.scrollIntoView({ block: 'nearest' })); });
  return [L2('KI-Hilfe'), Panel(box, SupportTray(Support.files), h('form.coachbar.glass.supbar', { onsubmit: e => { e.preventDefault(); go(i.value); } }, h('button.att', { type: 'button', 'aria-label': 'Bild oder Video anhängen', title: 'Bild oder Video anhängen', onclick: () => SupportFiles.pick(Support.files) }, icon('photo_camera', 20)), i, h('button', { 'aria-label': 'Senden', type: 'submit' }, icon('arrow_upward', 20))),
    h('small.fine', 'Antworten von Claude, einer KI. Sie können falsch sein.')),
    () => Support.offer() ? null : Btn('Lieber gleich ein Ticket schreiben', () => Support.newTicket(), { icon: 'edit' }),
    () => Support.chat().length ? Btn('Gespräch löschen', () => Support.clear()) : null, Btn('KI-Hilfe ausschalten', () => { Support.clear(); Consent.set('support_ai', false); })];
}
function NewTicketPage() {
  const d = Support.draft; if (!d) return [P('Dieser Entwurf ist nicht mehr da.'), Btn('Zum Support', () => Nav.swap('SUPPORT'), { filled: true })];
  const busy = sig(''), err = sig(''), subject = Field('Worum geht es? (kurz)', { value: d.subject, max: 120, oninput: v => { d.subject = v; } }), body = Field('Was ist passiert? Was hast du schon versucht?', { area: true, value: d.body, max: 4000, oninput: v => { d.body = v; } }); body.rows = 6;
  const send = async () => {
    if (busy.peek()) return; if (!d.body.trim()) { err('Bitte beschreib kurz dein Problem.'); return body.focus(); } if (!d.consent) return err('Bitte stimme zuerst der Einwilligung zu.'); err(''); busy('Wird gesendet …');
    try {
      const files = await SupportFiles.upload(d.files.peek(), d.id, p => busy(`Anhänge werden geladen … ${Math.round(p * 100)} %`)); busy('Wird gesendet …');
      const t = await Cloud.request('/functions/v1/support', 'POST', { mode: 'create', id: d.id, category: d.kind.peek(), subject: d.subject, body: d.body, chat: d.chat ? Support.chatText() : null, info: Support.info(), files, consent: SUPPORT_CONSENT[0] }); Support.put(t); Support.draft = null; Support.clear(); toast(`Ticket #${t.nr} ist angekommen.`, 4000); if (Nav.cur.peek().stack.at(-1)?.id === 'TICKETNEU') Nav.swap('TICKET', t.id);
    } catch (e) { err(e.message || 'Das hat nicht geklappt.'); } finally { busy(''); }
  };
  return [L2('Art'), () => ChipRow(SUPPORT_KINDS.map(([k, t]) => Chip(t, d.kind() === k, () => d.kind(k)))), Panel(subject, body, SupportTray(d.files), Btn('Bilder oder Videos anhängen', () => SupportFiles.pick(d.files), { icon: 'photo_camera' }), h('small.fine', 'Bis zu 6 Anhänge, je Video höchstens 50 MB. Schau vorher, ob etwas zu sehen ist, das wir nicht sehen sollen. Videos können den Aufnahmeort enthalten.'), Support.chat.peek().length ? Switch('Gespräch mit der KI mitschicken', d.chat, v => { d.chat = v; }) : null),
    Panel(h('label.supok', h('input', { type: 'checkbox', checked: d.consent, onchange: e => { d.consent = e.target.checked; if (d.consent) err(''); } }), h('span', SUPPORT_CONSENT[1])), LegalLinks()),
    () => err() ? P(err(), 'amber') : null, () => Btn(busy() || 'Ticket abschicken', send, { filled: true, disabled: !!busy() }), P('Wir sehen dazu deinen Namen, deine E-Mail-Adresse, ob du Pro hast, deinen Browser und die Version der App. Messwerte hängen wir nicht an. Unsere Antwort steht hier unter Support, einen Hinweis bekommst du per E-Mail.', 'dim')];
}
function TicketPage(id) {
  const files = sig([]), busy = sig(''), err = sig(''), text = Field('Deine Antwort', { area: true, max: 4000 }), find = () => Support.tickets()?.find(t => t.id === id);
  const seen = () => { const t = Support.tickets.peek()?.find(x => x.id === id); if (t?.unread) { Cloud.rpc('support_seen', { p_ticket: id }).catch(() => { }); Support.put({ ...t, unread: false }); } };
  Support.load().then(seen); queueMicrotask(seen);
  const send = async () => { if (busy.peek()) return; if (!text.value.trim() && !files.peek().length) return text.focus(); err(''); busy('Wird gesendet …'); try { const f = await SupportFiles.upload(files.peek(), id, p => busy(`Anhänge werden geladen … ${Math.round(p * 100)} %`)); Support.put(await Cloud.request('/functions/v1/support', 'POST', { mode: 'reply', id, body: text.value, files: f })); text.value = ''; files([]); } catch (e) { err(e.message); } finally { busy(''); } };
  const close = async () => { try { await Cloud.rpc('support_seen', { p_ticket: id, p_close: true }); await Support.load(); toast('Danke, das Ticket ist erledigt.'); } catch (e) { toast(e.message, 4000); } };
  const del = async () => { if (!await ask('Ticket löschen?', 'Alle Nachrichten, Bilder und Videos darin werden gelöscht. Das lässt sich nicht rückgängig machen.', 'Ticket löschen', { danger: true })) return; try { await Cloud.rpc('support_delete', { p_ticket: id }); Support.drop(id); toast('Das Ticket ist gelöscht.'); Nav.back(); } catch (e) { toast(e.message, 4000); } };
  return [() => { const t = find(); if (!t) return P(Support.tickets() ? 'Dieses Ticket gibt es nicht mehr.' : Support.error() || 'Wird geladen …'); return untrack(() => [Panel(h('b.t20', t.subject), P([`#${t.nr} · ${SUPPORT_KINDS.find(k => k[0] === t.category)?.[1]} · `, SupportBadge(t.status)])), h('div.supchat', t.messages.map(m => m.author === 'chat' ? h('details.supold', h('summary', 'Gespräch mit der KI'), h('p', m.body)) : h('div.msg', { class: m.author === 'user' ? 'mine' : 'glass' }, m.author === 'team' ? h('small', h('b', 'DigiFit-Team')) : null, h('p', { class: 'pre' }, m.body), m.files?.length ? h('div.supfiles', m.files.map(f => SupportFile(f))) : null, h('small', fDT(m.at)))))]); },
    () => find() ? untrack(() => [Panel(text, SupportTray(files), Btn('Bilder oder Videos anhängen', () => SupportFiles.pick(files), { icon: 'photo_camera' }), () => err() ? P(err(), 'amber') : null, () => Btn(busy() || 'Antworten', send, { filled: true, disabled: !!busy() })), () => find()?.status !== 'closed' ? Btn('Hat sich erledigt', close, { icon: 'check' }) : P('Dieses Ticket ist erledigt. Mit einer neuen Antwort öffnest du es wieder.', 'dim'), Btn('Ticket löschen', del, { icon: 'delete' })]) : null];
}
