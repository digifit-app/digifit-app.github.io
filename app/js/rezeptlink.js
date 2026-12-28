/* Rezept aus einer Internetseite übernehmen. Viele Rezeptseiten legen Name, Zutaten und Schritte für Suchmaschinen maschinenlesbar ab (schema.org „Recipe“ als JSON-LD), nur das wird gelesen.
   Die Regeln müssen auf Android (fitness/RecipeLink.kt), iPhone (Fitness/RecipeLink.swift) und hier gleich bleiben, Testfälle: naehrwerte-rezeptlinks/testfaelle.json */
'use strict';
const RecipeLink = {
  /** Erste Adresse im Text, auch aus „Schau mal: https://…“. Immer https. '' = keine */
  url(text) {
    const t = String(text).trim(), m = /https?:\/\/[^\s<>"“”]+/i.exec(t)?.[0] || (/^(?:[a-z0-9äöüß-]+\.)+[a-z]{2,}(?:\/\S*)?$/i.test(t) ? 'https://' + t : ''), u = m.replace(/^http:/i, 'https:').replace(/^https:/i, 'https:').replace(/[.,;:!?)\]]+$/, '');
    return u.length <= 2000 && /^https:\/\/(?:[a-z0-9äöüß-]+\.)+[a-z]{2,}(?:[/?#]|$)/i.test(u) ? u : '';
  },
  /** „chefkoch.de“ */
  site: u => (/^https?:\/\/(?:www\.)?([^/?#:]+)/i.exec(u || '')?.[1] || '').toLowerCase(),
  ENTITIES: { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', auml: 'ä', ouml: 'ö', uuml: 'ü', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü', szlig: 'ß', eacute: 'é', egrave: 'è', frac12: '½', frac14: '¼', frac34: '¾', deg: '°', ndash: '–', mdash: '–', bull: '•', hellip: '…', rsquo: '’', lsquo: '‘', bdquo: '„', ldquo: '“', rdquo: '”' },
  entities(s) { return s.replace(/&(?:#x([0-9a-f]{1,6})|#(\d{1,7})|([a-z0-9]+));/gi, (m, x, d, n) => { if (n) return this.ENTITIES[n] ?? m; const c = parseInt(x || d, x ? 16 : 10); return c === 160 ? ' ' : c >= 32 && c < 0xD800 || c > 0xDFFF && c <= 0x10FFFF ? String.fromCodePoint(c) : ' '; }); },
  /** Text ohne HTML; manche Seiten verschlüsseln Zeichen doppelt */
  plain(v) { return this.entities(this.entities(String(v ?? '')).replace(/<(?:br|\/p|\/li|\/div)\b[^>]*>/gi, '\n').replace(/<\/?[a-z][^>]*>/gi, '')).replace(/[ \t\u00a0\r]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim(); },
  line(v) { return this.plain(v).replace(/\s+/g, ' ').trim(); },
  /** „PT1H30M“ → 90 */
  minutes(v) { const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:[\d.]+S)?)?$/i.exec(String(v ?? '').trim()); return m ? Math.min(6000, (+m[1] || 0) * 1440 + (+m[2] || 0) * 60 + (+m[3] || 0)) : 0; },
  /** Erste Zahl: „ca. 1.250 kcal“ → 1250, „12,5 g“ → 12.5 */
  number(v) { const m = /\d+(?:[.,]\d+)*/.exec(String(v ?? '')); if (!m) return null; const t = /^\d{1,3}(?:[.,]\d{3})+$/.test(m[0]) && !/^0/.test(m[0]) ? m[0].replace(/[.,]/g, '') : m[0].replace(',', '.'); const n = parseFloat(t); return isFinite(n) ? n : null; },
  /** Personen oder Stücke, 0 = steht nicht da */
  people(v) { for (const x of [v].flat()) { const n = Math.round(this.number(x) ?? 0); if (n >= 1 && n <= 50) return n; } return 0; },
  /** Gramm aus „12 g“, „300 mg“ oder 12 */
  grams(v) { const n = this.number(v); return n == null || n > 1000000 ? null : /\d\s*mg\b/i.test(String(v)) ? n / 1000 : n; },
  /** Nährwerte je Portion. Gelten sie für 100 g, passen sie nicht und bleiben weg. */
  nutrition(x) {
    const n = x && typeof x === 'object' && !Array.isArray(x) ? x : {}, out = { kcal: 0, protein: null, carbs: null, fat: null, fiber: null, sugar: null, salt: null };
    if (/^\s*(?:pro\s*)?100\s*(?:g|ml|gramm)\b/i.test(String(n.servingSize ?? ''))) return out;
    const c = this.number(n.calories), kj = /kj/i.test(String(n.calories)) && !/kcal/i.test(String(n.calories)), k = c == null ? 0 : Math.round(kj ? c / 4.184 : c); if (k < 10 || k > 5000) return out;
    const g = f => { const v = this.grams(n[f]); return v != null && v <= 500 ? v : null; }, na = g('sodiumContent');
    return { kcal: k, protein: g('proteinContent'), carbs: g('carbohydrateContent'), fat: g('fatContent'), fiber: g('fiberContent'), sugar: g('sugarContent'), salt: na == null ? null : na * 2.5 };
  },
  /** Zutat so, wie die App sie liest: „2 Zwiebel(n)“ → „2 Zwiebel“. Überschriften wie „Für den Teig:“ fallen weg. */
  ingredient(v) { const t = this.line(v).replace(/\((?:n|en|e|er|r|s)\)|\/(?:n|en|e|er)(?=\s|$)/g, '').replace(/^[-•*–\s]+/, '').trim(); return !t || t.endsWith(':') || !/\p{L}/u.test(t) ? '' : t.slice(0, 200); },
  /** Schritte, auch aus Abschnitten */
  steps(v, depth = 0) {
    if (v == null || depth > 4) return []; if (typeof v === 'string') return this.plain(v).split(/\n+/).map(s => s.trim()).filter(Boolean); if (Array.isArray(v)) return v.flatMap(x => this.steps(x, depth + 1)); if (typeof v !== 'object') return [];
    if (v.itemListElement) return [...(v.name ? [this.line(v.name)] : []), ...this.steps(v.itemListElement, depth + 1)]; return this.steps(typeof v.text === 'string' && v.text.trim() ? v.text : typeof v.name === 'string' ? v.name : null, depth + 1);
  },
  /** Sucht das Rezept, auch in @graph und verschachtelt */
  find(x, depth = 0) {
    if (!x || typeof x !== 'object' || depth > 6) return null; if (Array.isArray(x)) { for (const y of x) { const r = this.find(y, depth + 1); if (r) return r; } return null; }
    const is = [x['@type']].flat().some(t => typeof t === 'string' && /(?:^|[/:])Recipe$/.test(t)); if (is && this.lines(x).length) return x;
    for (const k of ['@graph', 'mainEntity', 'mainEntityOfPage', 'itemListElement', 'item', 'hasPart']) { const r = this.find(x[k], depth + 1); if (r) return r; } return null;
  },
  lines(x) { const l = x.recipeIngredient ?? x.ingredients; return (typeof l === 'string' ? this.plain(l).split('\n') : Array.isArray(l) ? l.filter(y => typeof y === 'string') : []).map(y => this.ingredient(y)).filter(Boolean).slice(0, 40); },
  /** Die Blöcke mit Daten für Suchmaschinen */
  blocks(html) { const out = [], re = /<script\b[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script\s*>/gi; for (let m; (m = re.exec(html)) && out.length < 30;) out.push(m[1]); return out; },
  /** Manche Seiten schreiben Zeilenumbrüche roh in den Text; das ist kein gültiges JSON */
  json(s) { const t = s.replace(/^\s*(?:<!--|\/\*\s*<!\[CDATA\[\s*\*\/|\/\/\s*<!\[CDATA\[|<!\[CDATA\[)/, '').replace(/(?:-->|\/\*\s*\]\]>\s*\*\/|\/\/\s*\]\]>|\]\]>)\s*;?\s*$/, '').replace(/[\u0000-\u001f]+/g, ' ').trim().replace(/;$/, ''); try { return JSON.parse(t); } catch { return null; } },
  /** Rezept aus dem Quelltext einer Seite oder null. ingredients: Zeilen Text, people 0 = steht nicht da, Nährwerte je Portion, null = steht nicht da */
  read(html) {
    for (const b of this.blocks(html)) {
      const x = this.find(this.json(b)); if (!x) continue; const both = this.minutes(x.prepTime) + this.minutes(x.cookTime);
      return { title: this.line(x.name).slice(0, 80).trim() || 'Rezept', people: this.people(x.recipeYield), minutes: this.minutes(x.totalTime) || both, ingredients: this.lines(x), steps: this.steps(x.recipeInstructions).join('\n').slice(0, 6000), ...this.nutrition(x.nutrition) };
    } return null;
  },
  /** Holt das Rezept. Ein Browser darf fremde Seiten nicht lesen, deshalb fragt hier der DigiFit-Server an und schickt nur die Rezeptdaten zurück. Android und iPhone rufen die Seite selbst auf. */
  async get(url) {
    if (!Cloud.me) throw new CloudError('Um eine Seite zu lesen, bitte zuerst anmelden. Ohne Konto kannst du die Zutaten kopieren und unten einfügen.');
    let o; try { o = await Cloud.request('/functions/v1/rezept', 'POST', { url }); } catch (e) { throw e.code === 404 ? new CloudError('Rezepte per Link gehen im Browser gerade nicht. Kopiere die Zutaten und füge sie unten ein.') : e; }
    return this.read((o?.blocks || []).map(b => `<script type="application/ld+json">${b}</script>`).join('\n'));
  },
};
