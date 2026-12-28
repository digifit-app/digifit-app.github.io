/* Umzug der Webseite: Wer noch die alte Adresse öffnet, landet auf derselben Seite unter der neuen. Teile hinter ? und # bleiben erhalten.
   Dieselbe Datei liegt auf beiden Adressen und tut auf der neuen nichts. Die Web-App bewahrt ihre Daten im Browser je Adresse auf,
   deshalb geht es dort einmal über umzug.html, das sie mitnimmt. */
'use strict';
const UMZUG = { ALT: 'https://ericwarnken1-star.github.io', PFAD: '/zeus-ios/', NEU: 'https://digifit-app.github.io', FERTIG: 'df-umzug-fertig', SPAETER: 'df-umzug-spaeter' };
UMZUG.hier = location.origin === UMZUG.ALT && location.pathname.startsWith(UMZUG.PFAD);
/** Gibt es in diesem Browser etwas mitzunehmen? */
UMZUG.schluessel = () => { try { return Object.keys(localStorage).filter(k => k.startsWith('df:') || k.startsWith('zeus_')); } catch { return []; } };
UMZUG.lies = k => { try { return localStorage.getItem(k); } catch { return null; } };
if (UMZUG.hier && !location.pathname.endsWith('/umzug.html')) {
  const rest = location.pathname.slice(UMZUG.PFAD.length) + location.search + location.hash, app = rest.startsWith('app/') && !/(#|&)demo/.test(location.hash) && self === top;
  if (!app || UMZUG.lies(UMZUG.FERTIG) || !UMZUG.schluessel().length) location.replace(UMZUG.NEU + '/' + rest);
  else if (!(+UMZUG.lies(UMZUG.SPAETER) > Date.now())) location.replace(UMZUG.PFAD + 'umzug.html#' + encodeURIComponent(rest));
}
