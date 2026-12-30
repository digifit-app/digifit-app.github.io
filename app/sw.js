/* Offline-Betrieb: nur die eigenen Dateien der App. Server-Antworten, Karten und Fotos werden nie gespeichert. */
/* Haltungserkennung des KI-Trainers (rund 20 MB): kommt erst beim ersten Benutzen und bleibt bei neuen Versionen liegen. Zahl erhöhen, wenn sich etwas in ki/ ändert. */
const KI = 'ki-trainer-1', KI_PFAD = /\/ki\/[^/]+\.(wasm|task|mjs|js)$/;
const V = 'digifit-41';
const FILES = ['./', 'css/app.css', 'css/train.css', 'css/ki.css', '../fonts.css', 'manifest.webmanifest', 'icons/icon-192.png', 'bilder/start.webp', 'data/fluselo.json', 'data/lebensmittel.json', 'data/maerkte.txt', 'data/entdecken.json', 'data/plz.txt', ...['mech', 'circuit', 'real', 'shatter', 'holo', 'neon', 'grid', 'classic'].map(x => `bilder/herz-${x}.webp`), ...['training', 'essen', 'wohl', 'freunde', 'tag', 'coach', 'entdecken', 'uhr'].map(x => `bilder/seite-${x}.webp`), ...['boot', 'data', 'train-daten', 'ki-regeln', 'ki-trainer', 'core', 'visuals', 'race', 'training-regeln', 'lauf', 'rekorde', 'routenbau', 'uebungen-daten', 'uebungen', 'logic', 'cloud', 'train', 'meals', 'offers', 'familienliste', 'pdf', 'labs', 'transfer', 'alarms', 'faces', 'watch', 'heart', 'map', 'fluselo', 'anstupser', 'finder', 'today', 'bereiche', 'ui-bereiche', 'ui-home', 'anleitungen', 'ui-guides', 'ui-wheel', 'ui-race', 'ablauf', 'ui-training', 'ui-mini', 'ui-workout', 'ui-lauf', 'ui-routenbau', 'ui-train', 'ui-uebungen', 'ui-ki', 'food-speech', 'naehrwerte', 'rezeptlink', 'alltag', 'allergie', 'ui-food', 'ui-food-speech', 'ui-meals', 'zusammenspiel', 'ui-zusammenspiel', 'kalorienziel', 'guttun', 'ui-neues', 'koerpermasse', 'ui-koerpermasse', 'ui-pantry', 'ui-familie', 'ui-values', 'ui-transfer', 'ui-coach', 'ui-support', 'bp-report', 'arzttermin', 'ui-wellness', 'discover', 'ui-discover', 'nachtragen', 'ui-watch', 'ui-today', 'ui-stats', 'wochenstory', 'ui-week', 'ui-account', 'ui-rekorde', 'ui-routen', 'ui-start', 'ui-einstellungen', 'app', 'bp-reader'].map(x => `js/${x}.js`), ...['regular', 'medium', 'semibold', 'bold', 'extrabold'].map(x => `fonts/inter_${x}.ttf`)];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('digifit-') && x !== V || x.startsWith('ki-trainer-') && x !== KI).map(x => caches.delete(x)))).then(() => self.clients.claim())));
/* Zuerst das Netz, damit neue Versionen sofort ankommen; ohne Netz die gespeicherte Fassung */
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), root = new URL('./', self.registration.scope), base = new URL('../', root).pathname; if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(base) || u.pathname.endsWith('/alt.html')) return; const app = u.pathname.startsWith(root.pathname), shared = u.pathname === base + 'fonts.css' || u.pathname.startsWith(base + 'fonts/'); if (!app && !shared) return;
  if (app && KI_PFAD.test(u.pathname)) return e.respondWith(caches.open(KI).then(async c => { const hit = await c.match(e.request, { ignoreSearch: true }); if (hit) return hit; const r = await fetch(e.request); if (r.ok) await c.put(e.request, r.clone()).catch(() => { }); return r; }));
  if (app && u.pathname.startsWith(root.pathname + 'uebungen/')) return e.respondWith(medium(e.request));
  const nav = e.request.mode === 'navigate', key = nav ? './' : e.request, big = /\.(ttf|woff2|bin|png|webp)$/.test(u.pathname);
  e.respondWith((async () => { const c = await caches.open(V), hit = await c.match(key, { ignoreSearch: true }); if (big && hit) return hit; try { const r = await fetch(e.request, big || nav ? {} : { cache: 'no-cache' }); if (r.ok) c.put(key, r.clone()); return r; } catch (x) { if (hit) return hit; throw x; } })());
});
/* Fotos und Filme der Übungen: kommen beim ersten Ansehen und bleiben über neue Versionen hinweg liegen. Filme fragt der Browser stückweise ab. */
const MEDIEN = 'medien-1';
async function medium(req) {
  const c = await caches.open(MEDIEN), key = req.url.split('?')[0]; let r = await c.match(key); if (!r) { r = await fetch(key); if (!r.ok) return r; await c.put(key, r.clone()).catch(() => { }); }
  const m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.get('range') || ''); if (!m) return r; const b = await r.arrayBuffer(), from = +m[1], to = Math.min(m[2] ? +m[2] : b.byteLength - 1, b.byteLength - 1); if (from > to) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${b.byteLength}` } });
  return new Response(b.slice(from, to + 1), { status: 206, headers: { 'Content-Type': r.headers.get('Content-Type') || 'video/mp4', 'Content-Range': `bytes ${from}-${to}/${b.byteLength}`, 'Content-Length': String(to - from + 1), 'Accept-Ranges': 'bytes' } });
}
/* Tipp auf eine Mitteilung: DigiFit nach vorne holen und die passende Seite zeigen */
self.addEventListener('notificationclick', e => {
  const open = e.notification.data?.open; e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => { const c = l.find(x => x.url.startsWith(self.registration.scope)); if (!c) return self.clients.openWindow(open ? `./#open=${open}` : './'); if (open) c.postMessage({ open }); return c.focus(); }));
});
