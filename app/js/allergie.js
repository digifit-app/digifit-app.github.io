/* Allergie-Warnung beim Scannen: vergleicht die Allergene aus Open Food Facts mit „Vertrage ich nicht“ aus den Essens-Vorlieben.
   Reine Regeln ohne Speicher und ohne Netz. Vorlage für fitness/Allergy.kt und Fitness/Allergy.swift, gemeinsame Testfälle in testfaelle.json.
   DigiFit sagt nie „sicher“: Die Angaben stammen von Freiwilligen, im Zweifel zählt die Packung. */
'use strict';
const Allergy = (() => {
  /** Felder, die bei Open Food Facts zusätzlich abgefragt werden. Für alle gleich, die eigenen Unverträglichkeiten gehen nie hinaus. */
  const FIELDS = 'allergens_tags,traces_tags,states_tags,labels_tags';
  /** Eigener Schlüssel: Marken bei Open Food Facts, Name nach „Enthält“, Name nach „Spuren von“ */
  const LIST = [
    ['gluten', ['en:gluten'], 'Gluten', 'Gluten'], ['lactose', ['en:milk'], 'Milch', 'Milch'], ['nuts', ['en:nuts'], 'Nüsse', 'Nüssen'], ['peanuts', ['en:peanuts'], 'Erdnüsse', 'Erdnüssen'],
    ['egg', ['en:eggs'], 'Ei', 'Ei'], ['fish', ['en:fish', 'en:red-caviar'], 'Fisch', 'Fisch'], ['shellfish', ['en:crustaceans', 'en:molluscs'], 'Krebs- oder Weichtiere', 'Krebs- oder Weichtieren'],
    ['soy', ['en:soybeans'], 'Soja', 'Soja'], ['celery', ['en:celery'], 'Sellerie', 'Sellerie'], ['mustard', ['en:mustard'], 'Senf', 'Senf'], ['sesame', ['en:sesame-seeds'], 'Sesam', 'Sesam'],
  ];
  /** Bekannte Marken ohne eigenen Schlüssel. Alles andere (z. B. „de:nussmischung“) hat Open Food Facts nicht erkannt. */
  const OTHER = ['en:none', 'en:sulphur-dioxide-and-sulphites', 'en:lupin', 'en:orange', 'en:kiwi', 'en:banana', 'en:peach', 'en:apple', 'en:beef', 'en:pork', 'en:chicken', 'en:yamaimo', 'en:gelatin', 'en:matsutake'];
  const KNOWN = new Set([...LIST.flatMap(l => l[1]), ...OTHER]);
  const join = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} und ${l[l.length - 1]}`;

  /** Aus der Antwort von Open Food Facts. known: Die Zutaten sind eingetragen und alle Allergene erkannt, nur dann heißt „steht nicht da“ auch etwas. */
  function facts(p) {
    const tags = k => Array.isArray(p[k]) ? p[k].filter(t => typeof t === 'string') : [], a = tags('allergens_tags'), t = tags('traces_tags');
    const own = l => LIST.filter(x => x[1].some(m => l.includes(m))).map(x => x[0]);
    return { has: own(a), traces: own(t), known: (tags('states_tags').includes('en:ingredients-completed') || a.includes('en:none')) && [...a, ...t].every(m => KNOWN.has(m)), lactoseFree: tags('labels_tags').includes('en:no-lactose') };
  }

  /** Hinweis zum Produkt, null ohne eigene Unverträglichkeiten. level: has, traces, unknown oder none. facts null: Produkt ohne Angaben. */
  function check(f, mine) {
    const names = (l, i) => join(LIST.filter(x => l.includes(x[0])).map(x => x[i]));
    if (!LIST.some(x => mine.includes(x[0]))) return null;
    const has = f ? f.has.filter(k => mine.includes(k)) : [], traces = f ? f.traces.filter(k => mine.includes(k) && !has.includes(k)) : [];
    const own = 'Du hast eingetragen, dass du das nicht verträgst.', gap = f && !f.known ? ' Die Angaben sind nicht vollständig.' : '';
    if (has.length) {
      const free = f.lactoseFree && has.includes('lactose'), more = traces.length ? ` Auch Spuren von ${names(traces, 3)} sind möglich.` : '';
      return { level: 'has', title: `Enthält ${names(has, 2)}`, text: own + more + (free ? ' Das Produkt ist als laktosefrei eingetragen, schau zur Sicherheit auf die Packung.' : '') + gap };
    }
    if (traces.length) return { level: 'traces', title: `Kann Spuren von ${names(traces, 3)} enthalten`, text: own + gap };
    if (!f || !f.known) return { level: 'unknown', title: 'Allergene unbekannt', text: 'Zu diesem Produkt fehlen Angaben. Schau auf die Packung, ob etwas drin ist, das du nicht verträgst.' };
    return { level: 'none', title: 'Nichts von deiner Liste gefunden', text: 'Die Angaben stammen von Freiwilligen und können falsch sein. Im Zweifel zählt die Packung.' };
  }
  return { FIELDS, LIST, facts, check };
})();
