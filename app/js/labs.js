/* Laborwerte und Blutzucker (Android: fitness/LabParser.kt, LabStore.kt, Glucose.kt). Alles bleibt in diesem Browser.
   Bewusst ohne eigene Grenzwerte: Als „außerhalb“ gilt nur, was der Befund selbst so angibt. */
'use strict';
const LabCatalog = (() => {
  const Z = 'Zucker', B = 'Blutbild', F = 'Blutfette', N = 'Niere', L = 'Leber', S = 'Schilddrüse', E = 'Entzündung', M = 'Mineralstoffe', V = 'Eisen und Vitamine', G = 'Gerinnung', H = 'Herz und Muskeln', P = 'Eiweiß', O = 'Weitere Werte';
  const items = [
    ['leuko', 'Leukozyten', B, 'leukozyten|leukocyten|wbc|leukos'], ['ery', 'Erythrozyten', B, 'erythrozyten|erythrocyten|rbc|erys'], ['hb', 'Hämoglobin', B, 'hämoglobin|haemoglobin|hb|hgb'], ['hkt', 'Hämatokrit', B, 'hämatokrit|haematokrit|hkt|hct|hk'],
    ['mcv', 'MCV', B, 'mcv|mittleres zellvolumen'], ['mch', 'MCH', B, 'mch|hbe'], ['mchc', 'MCHC', B, 'mchc'], ['rdw', 'RDW', B, 'rdw|rdw cv|ery verteilungsbreite|erythrozytenverteilungsbreite'],
    ['thrombo', 'Thrombozyten', B, 'thrombozyten|thrombocyten|plt|thrombos'], ['mpv', 'MPV', B, 'mpv'], ['neutro', 'Neutrophile', B, 'neutrophile granulozyten|neutrophile|neutrophile gran|segmentkernige'], ['lympho', 'Lymphozyten', B, 'lymphozyten|lymphocyten'], ['mono', 'Monozyten', B, 'monozyten|monocyten'],
    ['eos', 'Eosinophile', B, 'eosinophile granulozyten|eosinophile|eosinophile gran'], ['baso', 'Basophile', B, 'basophile granulozyten|basophile|basophile gran'], ['reti', 'Retikulozyten', B, 'retikulozyten'],
    ['glukose', 'Glukose', Z, 'glukose|glucose|blutzucker|nüchternglukose|nüchternblutzucker|bz nüchtern'], ['hba1c', 'HbA1c', Z, 'hba1c|hb a1c|hbalc|hbaic|hb alc|hämoglobin a1c|glykohämoglobin'], ['insulin', 'Insulin', Z, 'insulin'], ['cpeptid', 'C-Peptid', Z, 'c peptid'],
    ['chol', 'Cholesterin gesamt', F, 'cholesterin gesamt|gesamtcholesterin|gesamt cholesterin|cholesterin|cholesterol'], ['hdl', 'HDL-Cholesterin', F, 'hdl cholesterin|hdl cholesterol|hdl chol|hdl|cholesterin hdl'], ['ldl', 'LDL-Cholesterin', F, 'ldl cholesterin|ldl cholesterol|ldl chol|ldl|cholesterin ldl'],
    ['nonhdl', 'Non-HDL-Cholesterin', F, 'non hdl cholesterin|non hdl chol|non hdl|nicht hdl cholesterin'], ['tg', 'Triglyzeride', F, 'triglyzeride|triglyceride|triglyc|neutralfette'], ['lpa', 'Lipoprotein(a)', F, 'lipoprotein a|lp a|lipoprotein'],
    ['krea', 'Kreatinin', N, 'kreatinin|creatinin|krea'], ['egfr', 'eGFR', N, 'egfr|gfr|glomeruläre filtrationsrate|gfr ckd epi|egfr ckd epi|gfr mdrd'], ['harnstoff', 'Harnstoff', N, 'harnstoff|urea'], ['harnsaeure', 'Harnsäure', N, 'harnsäure|harnsaeure|urat'], ['cystatin', 'Cystatin C', N, 'cystatin c'],
    ['got', 'GOT (AST)', L, 'got|ast|got ast|asat|got asat|ast got|asat got'], ['gpt', 'GPT (ALT)', L, 'gpt|alt|gpt alt|alat|gpt alat|alt gpt|alat gpt'], ['ggt', 'Gamma-GT', L, 'gamma gt|ggt|γ gt|y gt|g gt|gammagt|γgt'], ['ap', 'Alkalische Phosphatase', L, 'alkalische phosphatase|alk phosphatase|ap|alp'],
    ['bili', 'Bilirubin gesamt', L, 'bilirubin gesamt|bilirubin|gesamtbilirubin|bilirubin ges'], ['bilid', 'Bilirubin direkt', L, 'bilirubin direkt|direktes bilirubin|bilirubin dir'], ['lipase', 'Lipase', L, 'lipase'], ['amylase', 'Amylase', L, 'amylase|pankreas amylase'],
    ['tsh', 'TSH', S, 'tsh|tsh basal|thyreotropin'], ['ft3', 'fT3', S, 'ft3|freies t3|ft 3|freies trijodthyronin'], ['ft4', 'fT4', S, 'ft4|freies t4|ft 4|freies thyroxin'],
    ['crp', 'CRP', E, 'crp|c reaktives protein|crp hs|hs crp|crp sensitiv'], ['bsg', 'Blutsenkung', E, 'bsg|blutsenkung|bks'], ['pct', 'Procalcitonin', E, 'procalcitonin'],
    ['na', 'Natrium', M, 'natrium|na'], ['k', 'Kalium', M, 'kalium'], ['ca', 'Kalzium', M, 'kalzium|calcium'], ['mg', 'Magnesium', M, 'magnesium'], ['cl', 'Chlorid', M, 'chlorid'], ['phos', 'Phosphat', M, 'phosphat|phosphat anorganisch'], ['zink', 'Zink', M, 'zink'], ['selen', 'Selen', M, 'selen'],
    ['fe', 'Eisen', V, 'eisen'], ['ferritin', 'Ferritin', V, 'ferritin'], ['transferrin', 'Transferrin', V, 'transferrin'], ['tfs', 'Transferrinsättigung', V, 'transferrinsättigung|transferrin sättigung'], ['b12', 'Vitamin B12', V, 'vitamin b12|vit b12|b12|cobalamin'], ['holotc', 'Holotranscobalamin', V, 'holotranscobalamin|holo tc'], ['fol', 'Folsäure', V, 'folsäure|folat'],
    ['vitd', 'Vitamin D (25-OH)', V, 'vitamin d 25 oh|25 oh vitamin d|25 oh vitamin d3|vitamin d|vitamin d3|vit d|25 hydroxy vitamin d|vitamin d3 25 oh'],
    ['quick', 'Quick', G, 'quick|quick wert|thromboplastinzeit|tpz'], ['inr', 'INR', G, 'inr'], ['ptt', 'PTT', G, 'ptt|aptt'], ['ddimer', 'D-Dimere', G, 'd dimere|d dimer'],
    ['ck', 'CK', H, 'ck|creatinkinase|kreatinkinase|ck nac'], ['ldh', 'LDH', H, 'ldh|laktatdehydrogenase'], ['tropo', 'Troponin', H, 'troponin|troponin t|troponin i|troponin t hs'], ['bnp', 'NT-proBNP', H, 'nt probnp|nt pro bnp'],
    ['eiweiss', 'Gesamteiweiß', P, 'gesamteiweiß|gesamteiweiss|eiweiß gesamt|gesamtprotein|protein gesamt'], ['albumin', 'Albumin', P, 'albumin'], ['psa', 'PSA', O, 'psa|psa gesamt'], ['testo', 'Testosteron', O, 'testosteron'], ['cortisol', 'Cortisol', O, 'cortisol'], ['homocystein', 'Homocystein', O, 'homocystein'],
  ].map(([id, name, group, w]) => ({ id, name, group, words: w.split('|') }));
  const words = items.flatMap(i => i.words.map(w => [w.split(' '), i])).map(x => [...x, x[0].length * 100 + sum(x[0], w => w.length)]).sort((a, b) => b[2] - a[2]);
  /** Übliche Einheiten. Steht etwas anderes da, ist die Zeile vermutlich verlesen (µg/l und ng/l sehen ähnlich aus). */
  const usual = {}; Object.entries({ '/nl /µl': 'leuko thrombo', '/pl': 'ery', 'g/dl mmol/l g/l': 'hb', '% l/l': 'hkt', fl: 'mcv mpv', 'pg fmol': 'mch', 'g/dl g/l mmol/l': 'mchc', '% /nl /µl': 'neutro lympho mono eos baso', 'mg/dl mmol/l': 'glukose chol hdl ldl nonhdl tg harnstoff', '% mmol/mol': 'hba1c', 'mg/dl µmol/l': 'krea bili bilid harnsaeure', 'ml/min': 'egfr', 'U/l': 'got gpt ggt ap lipase amylase ck ldh', 'mU/l': 'tsh', 'pg/ml ng/l pmol/l': 'ft3', 'ng/dl ng/l pg/ml pmol/l': 'ft4', 'mg/l mg/dl': 'crp', 'mmol/l': 'na k cl', 'mmol/l mg/dl': 'ca mg phos', 'µg/dl µmol/l': 'fe', 'µg/l ng/ml': 'ferritin', 'mg/dl g/l': 'transferrin', '%': 'tfs quick', 'ng/l pg/ml pmol/l': 'b12', 'ng/ml µg/l nmol/l': 'fol vitd', s: 'ptt' }).forEach(([u, ids]) => ids.split(' ').forEach(i => { usual[i] = u.split(' '); }));
  /** Spannen, in denen ein Messwert überhaupt vorkommt. Nur gegen verlorene Kommas („59“ statt „5,9“), sagt nichts über gesund oder krank. */
  const possible = { 'glukose|mmol/l': [.5, 50], 'chol|mmol/l': [.8, 30], 'hdl|mmol/l': [.1, 6], 'ldl|mmol/l': [.1, 25], 'nonhdl|mmol/l': [.2, 30], 'hba1c|%': [3, 20], 'hba1c|mmol/mol': [8, 200], 'leuko|/nl': [.05, 600], 'ery|/pl': [.8, 11], 'hb|g/dl': [2, 27], 'hb|mmol/l': [1.2, 17], 'hkt|%': [6, 80], 'hkt|l/l': [.06, .8], 'mcv|fl': [45, 160], 'mch|pg': [10, 60], 'mchc|g/dl': [20, 45], 'krea|mg/dl': [.1, 30], 'krea|µmol/l': [8, 2700], 'harnsaeure|mg/dl': [.2, 30], 'harnsaeure|µmol/l': [12, 1800], 'na|mmol/l': [90, 200], 'k|mmol/l': [1, 12], 'ca|mmol/l': [.5, 6], 'mg|mmol/l': [.1, 5], 'phos|mmol/l': [.1, 6], 'cl|mmol/l': [60, 150], 'bili|mg/dl': [.05, 60], 'ft3|pg/ml': [.2, 35], 'ft4|ng/dl': [.05, 9], 'fol|ng/ml': [.2, 60], 'inr|': [.4, 15], 'quick|%': [3, 180], 'albumin|g/l': [8, 70], 'albumin|g/dl': [.8, 7] };
  const distance = (a, b) => { let p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; } return p[b.length]; };
  return {
    items, OTHER: O, groups: [Z, B, F, N, L, S, E, M, V, G, H, P, O], usual: id => usual[id],
    group: id => items.find(i => i.id === id)?.group || O, order: id => { const i = items.findIndex(x => x.id === id); return i < 0 ? 1e9 : i; },
    possible(v) { const p = possible[Labs.series1(v)]; return !p || (v.value >= p[0] && v.value <= p[1]); },
    /** Nur Buchstaben und Ziffern, klein, einzelne Leerzeichen */
    norm: s => s.toLowerCase().replace(/[^\p{L}\p{Nd}]/gu, ' ').trim().replace(/ +/g, ' '),
    /** Sucht den Wert am Anfang von t. Erst genau, dann mit einem Lesefehler, aber nur wenn das eindeutig ist (Kalium ist nicht Kalzium). */
    match(t) {
      const hits = same => words.filter(([w]) => w.length <= t.length && w.every((x, i) => same(x, t[i]))), e = hits((a, b) => a === b)[0]; if (e) return { item: e[1], used: e[0].length, fuzzy: false };
      const f = hits((a, b) => a === b || (a.length >= 7 && b.length >= 7 && Math.abs(a.length - b.length) <= 1 && distance(a, b) <= 1)); return f.length && f.every(x => x[1] === f[0][1]) ? { item: f[0][1], used: f[0][0].length, fuzzy: true } : null;
    },
    find(name) { const t = this.norm(name).split(' '), m = this.match(t); return m && m.used === t.length && !m.fuzzy ? m.item : null; },
  };
})();
/** Laborbefund: aus Text werden Werte, Einheiten und Referenzbereiche. Wert: {id, name, value, sign, unit, lo, hi, mark}, gelesen: {value, unsure} */
const LabParser = (() => {
  const NUM = '\\d+(?:[.,]\\d+)*', R = (p, f = 'u') => new RegExp(p, f), all = (re, s) => [...s.matchAll(re)], end = m => m.index + m[0].length;
  const number = R(`(?<![\\w.,])${NUM}(?![\\w])`, 'gu'), pair = R(`(?<![\\w.,])(${NUM})\\s*(?:-|–|—|bis)\\s*(${NUM})(?![\\w])`, 'gu'), oneSided = R(`(<=?|≤|>=?|≥|(?<![\\p{L}])(?:bis|unter|kleiner|ab|über|größer)(?![\\p{L}]))\\s*(${NUM})(?![\\w])`, 'gu');
  const previousHead = /vorwert|vorbefund|vorergebnis|letzter wert|früher/iu, refHead = /referenz|normal|norm-|richtwert|sollwert/iu, valueHead = /ergebnis|messwert|resultat|(?<!\p{L})werte?(?!\p{L})/iu;
  /** Lesart → Schreibweise. Reihenfolge: das Längste zuerst. @ steht für das kleine l, das gern als I, 1 oder | gelesen wird. */
  const units = [['m@/min(?:/1[.,]73\\s*(?:m\\S{0,3}|qm))?', 'ml/min'], ['mmol/mol(?:\\s*hb)?', 'mmol/mol'], ['(?:10\\^?9|10⁹|10\\*9)/@', '/nl'], ['(?:10\\^?12|10¹²|10\\*12)/@', '/pl'], ['tsd\\.?\\s*/[µμupM]@', '/nl'], ['(?:10\\^?3|10³|x10\\^?3)\\s*/[µμu]@', '/nl'], ['(?:10\\^?6|10⁶|mio\\.?|x10\\^?6)\\s*/[µμu]@', '/pl'], ['G/@', '/nl'], ['T/@', '/pl'], ['/n@', '/nl'], ['/p@', '/pl'], ['/[µμu]@', '/µl'], ['[I1|]?n@', '/nl'], ['[I1|]?p@', '/pl'],
    ['mgj?/d[lLI1|i]{1,2}', 'mg/dl'], ['g/d[lLI1|i]', 'g/dl'], ['[µμuH]g/d@', 'µg/dl'], ['ng/d@', 'ng/dl'], ['mg/@', 'mg/l'], ['[µμuHНнy]g/@', 'µg/l'], ['g/@', 'g/l'], ['ng/m@', 'ng/ml'], ['pg/m@', 'pg/ml'], ['[µμu]g/m@', 'µg/ml'], ['ng/@', 'ng/l'], ['pg/@', 'pg/l'], ['mmo@[/lI1|]@', 'mmol/l'], ['[µμuHA]mo@[/lI1|]@', 'µmol/l'], ['nmo@[/lI1|]@', 'nmol/l'], ['pmo@[/lI1|]@', 'pmol/l'],
    ['m(?:I?U|IE|E)/@', 'mU/l'], ['[µμu](?:I?U|IE|E)/m@', 'mU/l'], ['m(?:I?U|IE|E)/m@', 'U/l'], ['k(?:U|IE|E)/@', 'kU/l'], ['(?:IU|IE|U|E)/m@', 'U/ml'], ['(?:IU|IE|U|E)/@', 'U/l'], ['U[lI1|]@', 'U/l'], ['@/@', 'l/l'], ['mm/h', 'mm/h'], ['f@', 'fl'], ['pg', 'pg'], ['sek\\.?|sec\\.?', 's'], ['%', '%']]
    // Groß und klein zählt nur bei G/l (Giga) gegen g/l (Gramm)
    .map(([p, u]) => { const s = `(?<![\\p{L}/])(?:${p.replaceAll('@', '[lLI1|]')})(?![\\p{L}\\d/])`; return [R(s, /^[GgT]\//.test(p) ? 'gu' : 'giu'), u, R(s + '\\s*$')]; });
  const noise = /^(seite|tel|fax|datum|geb|patient|befund|auftrag|eingang|abnahme|entnahme|ausgang|straße|plz|labor|dr|arzt|kasse|versicher|uhrzeit|probe|tagebuch|nr)/, dateRe = /(?<!\d)(\d{1,2})\s?[.,/]\s?(\d{1,2})\s?[.,/]\s?(\d{4}|\d{2})(?!\d)/g;
  /** Deutsche und englische Schreibweise als [Zahl, zweideutig]: „4.500“ kann beides heißen. */
  function parse1(s) {
    const t = s.replace(/^[.,]+|[.,]+$/g, ''), dots = t.split('.').length - 1, commas = t.split(',').length - 1;
    if (/^\d{1,3}(\.\d{3})+$/.test(t)) return t[0] === '0' ? (dots === 1 ? [+t, false] : null) : [+t.replaceAll('.', ''), dots === 1];
    const x = commas === 1 && t.lastIndexOf(',') > t.lastIndexOf('.') ? t.replaceAll('.', '').replace(',', '.') : commas === 0 && dots <= 1 ? t : dots === 1 && commas > 0 ? t.replaceAll(',', '') : null; return x === null || x === '' || !isFinite(+x) ? null : [+x, false];
  }
  /** Buchstaben, die zwischen Ziffern sicher Ziffern sind */
  const fixDigits = t => !/\d/.test(t) || !/^[<>+*-]?[\dOoIl|.,]+[+*-]?$/.test(t) || !/[.,]|\d[OoIl|]|[OoIl|]\d/.test(t) ? t : t.replace(/[Oo]/g, '0').replace(/[Il|]/g, '1');
  const cut = (s, m, x = ' ¦ ') => s.slice(0, m.index) + x + s.slice(end(m));
  /** Steht der Referenzbereich vor dem Ergebnis? Erst die Spaltenköpfe fragen, sonst die Zeilen abstimmen lassen. */
  function refFirst(lines) {
    for (const l of lines) { const r = l.search(refHead), v = l.search(valueHead); if (r >= 0 && v >= 0) return r < v; }
    let before = 0, after = 0; for (const l of lines) { const m = all(pair, l); if (m.length !== 1) continue; const a = l.slice(0, m[0].index); if (all(number, a.slice(a.lastIndexOf(')') + 1)).length) before++; else if (all(number, l.slice(end(m[0]))).length) after++; } return after > before;
  }
  function row(line, urine = false, first = false) {
    const N = LabCatalog.norm, raw = line.trim().replaceAll('\u03BC', '\u00B5').replaceAll('‹', '<').replaceAll('›', '>').split(/\s+/).map(fixDigits).join(' ');
    // Name: bekannte Werte am Zeilenanfang (davor darf ein Zeichen wie „*“ stehen)
    const spans = all(/[\p{L}\d]+/gu, raw), toks = spans.map(m => m[0].toLowerCase()); let hit = null, skip = 0;
    while (skip < Math.min(2, toks.length)) { hit = LabCatalog.match(toks.slice(skip)); if (hit || toks[skip].length > 2 || /^\d+$/.test(toks[skip])) break; skip++; }
    let unsure = !!hit?.fuzzy, rest = hit ? raw.slice(end(spans[skip + hit.used - 1])) : raw;
    // Der Name kann mitten in einer Klammer enden: GFR (CKD-EPI 2009)
    const c = rest.indexOf(')'); if (hit && c >= 0 && !rest.slice(0, c).includes('(')) rest = rest.slice(c + 1);
    // Zusätze in Klammern ohne Zahlenbereich gehören zum Namen: (Hb), (photometrisch), (CKD-EPI 2009)
    rest = rest.replace(/\((?![^)]*(?:[<>≤≥]|\d\s*[-–]\s*\d))[^)]*\)/g, ' ').replace(/(?:bei\s*)?37\s*°\s*C?/gi, ' ').replace(/[()[\]]/g, ' ');
    let unit = ''; for (const [re, u] of units) if (rest.search(re) >= 0) { unit = u; rest = rest.replace(re, ' ¦ '); break; }
    // Referenzbereich: der letzte „von – bis“ der Zeile (bei „3,1 - 3,5-5,1“ gehört der erste Strich zum Wert)
    const pairs = []; pair.lastIndex = 0; for (let m; (m = pair.exec(rest));) { const a = parse1(m[1])?.[0], b = parse1(m[2])?.[0]; if (a != null && b != null && a < b) pairs.push(m); pair.lastIndex = end(m) - m[2].length; }
    let lo = null, hi = null, left = rest; const last = pairs.at(-1);
    if (last) {
      lo = parse1(last[1])[0]; hi = parse1(last[2])[0]; left = cut(rest, last);
      // Getrennte Bereiche, etwa für Frauen und Männer: nicht raten
      if (pairs.length > 1 && end(pairs.at(-2)) - 1 < last.index) { pairs.slice(0, -1).reverse().forEach(p => { left = cut(left, p); }); lo = hi = null; unsure = true; }
    }
    const inside = (n, l) => l.some(o => n.index >= o.index && n.index < end(o)); let ones = all(oneSided, left); const plain = all(number, left).filter(n => !inside(n, ones));
    if (lo === null && hi === null && ones.length && (plain.length || ones.length > 1)) { const m = first ? ones[0] : ones.at(-1), v = parse1(m[2])?.[0] ?? null; if (/<|≤|bis|unter|kleiner/.test(m[1])) hi = v; else lo = v; left = cut(left, m); ones = all(oneSided, left); }
    // Messwert: die erste Zahl, die übrig ist
    const nums = all(number, left), f = nums[0], p = f && parse1(f[0]); if (!p) return null; const v = p[0], q = ones.find(o => inside(f, [o])), sign = !q ? '' : /^(<=?|≤|unter|kleiner)$/.test(q[1]) ? '<' : /^(>=?|≥|über|größer)$/.test(q[1]) ? '>' : '';
    if (p[1] && unit !== '/µl') unsure = true; if (nums.length > 1) unsure = true; // Vorwerte oder etwas Unklares in der Zeile
    const before = left.slice(0, q ? q.index : f.index).trimEnd(), after = left.slice(end(f)).replaceAll('¦', ' '), markOf = s => { const x = (s || '').trim()[0]; return !x ? '' : '+↑H'.includes(x) ? '+' : '-–↓L'.includes(x) ? '-' : '*!'.includes(x) ? '!' : ''; };
    const mark = markOf(/^\s*(\++|[-–]+|↑+|↓+|[HL](?![\p{L}\d])|[*!]+)/u.exec(after)?.[0]) || markOf(/(?<![\p{L}\d])(\++|↑+|↓+|[HL]|[*!]+)$/u.exec(before)?.[0]);
    const inUrine = urine || /(?<!\p{L})(urin|i\.\s?u\.|stuhl|liquor)/iu.test(raw), item = hit && !inUrine && !/quotient|ratio|index|\/\s*hdl/i.test(before + raw.slice(0, 40)) ? hit.item : null; let id, name;
    if (item) {
      const us = LabCatalog.usual(item.id); id = item.id; name = item.name;
      // Steht hinter dem Wert noch Text, war das wohl eine Einheit, die nicht lesbar ist
      if (!unit) { unsure = unsure || !!us || (lo === null && hi === null) || /\p{L}{2,}/u.test(after); if (us?.length === 1) unit = us[0]; } else if (us && !us.includes(unit)) unsure = true;
    } else {
      // Unbekannter Name: nur übernehmen, wenn Einheit und Bereich dabeistehen
      if (!unit || (lo === null && hi === null)) return null; const s0 = spans.find(m => m[0].length > 1), from = s0 ? end(s0) - 1 : 0, at = raw.slice(from).search(/[<>]?\s*(?<![\w.,])\d/), trim = s => s.replace(/^[ :*+\-.<>|(]+|[ :*+\-.<>|(]+$/g, '');
      name = trim(raw.slice(0, at < 0 ? raw.length : from + at)); units.forEach(u => { name = name.replace(u[2], '').trim(); }); if ((name.match(/\p{L}/gu) || []).length < 2 || name.length > 48 || noise.test(name.toLowerCase())) return null;
      if (inUrine && !/urin/i.test(name)) name += ' (Urin)'; id = 'x:' + N(name); unsure = true;
    }
    const value = { id, name, value: v, sign, unit, lo, hi, mark }, place = Labs.place(value), dec = s => /[.,](\d+)$/.exec(s)?.[1].length || 0;
    // Verlorenes Komma: der Wert liegt um ein Vielfaches neben dem Bereich
    if ((hi !== null && hi > 0 && v > hi * 8) || (lo !== null && lo > 0 && v < lo / 8)) unsure = true;
    // Einmal mit, einmal ohne Komma („3,5 - 51“): vermutlich ging eins verloren
    if (lo !== null && hi !== null) { const a = dec(last[1]), b = dec(last[2]); if ((a !== b && lo !== 0) || (Math.min(a, b) > 0 && dec(f[0]) === 0)) unsure = true; }
    if (!LabCatalog.possible(value) || (sign && lo === null && hi === null)) unsure = true; // „< 150“ allein kann auch der Bereich sein
    // Zeichen und Bereich widersprechen sich: eins von beiden ist falsch gelesen
    if ((mark === '+' && place !== 'HIGH') || (mark === '-' && place !== 'LOW')) unsure = true; return { value, unsure };
  }
  /** Tag der Blutabnahme als JJJJ-MM-TT: „Entnahme“ vor „Eingang“ vor irgendeinem Datum. Geburtstage zählen nicht. */
  function date(lines, today = Iso.today()) {
    const l = [], back = n => `${+today.slice(0, 4) - n}${today.slice(4)}`;
    for (const s of lines) { let from = 0; for (const m of s.matchAll(dateRe)) { const label = LabCatalog.norm(s.slice(from, m.index)); from = end(m); if (/geb|geburt/.test(label)) continue; const d = `${m[3].length === 2 ? 2000 + +m[3] : m[3]}-${p2(+m[2])}-${p2(+m[1])}`; if (!Iso.ok(d) || d > today || d < back(40)) continue; l.push([d, /entnahme|abnahme|entnommen/.test(label) ? 0 : /eingang|material|probe/.test(label) ? 1 : /befund|ausgang|bericht|datum/.test(label) ? 2 : 3]); } }
    if (!l.length) return null; const best = Math.min(...l.map(x => x[1])), c = l.filter(x => x[1] === best).map(x => x[0]);
    // Ohne Beschriftung nur ein Datum der letzten zwei Jahre, sonst könnte es ein Geburtstag sein
    return best < 3 ? c[0] : c.filter(d => d > back(2)).sort().at(-1) || null;
  }
  return {
    row, date, number: parse1,
    /** lines: Tabellenzeilen des Befunds → {date, values} */
    parse(lines, today) {
      const out = [], first = refFirst(lines); let urine = false;
      for (const l of lines) { if (!/\d/.test(l)) { const n = LabCatalog.norm(l); if (/^(urin|harn)/.test(n)) urine = true; else if (/blutbild|klinische chemie|serum|plasma|gerinnung|hormone|schilddr|vitamine|elektrolyte|fettstoffwechsel|lipide|enzyme/.test(n)) urine = false; } const r = row(l, urine, first); if (r && !out.some(o => Labs.series1(o.value) === Labs.series1(r.value))) out.push(r); }
      // Markiert der Befund Auffälliges selbst, muss ein Wert außerhalb auch ein Zeichen tragen. Fehlt es, ist wohl eine Zahl falsch gelesen.
      const marks = out.filter(o => o.value.mark).length >= 2, previous = lines.some(l => previousHead.test(l) && (refHead.test(l) || valueHead.test(l))); // bei einer Spalte mit Vorwerten könnte der alte Wert als neuer dastehen
      return { date: date(lines, today), values: out.map(o => previous || (marks && Labs.outside(o.value) && !o.value.mark) ? { value: o.value, unsure: true } : o) };
    },
    /** Eingefügter Text: Aus einer Tabelle kopiert steht oft jede Zelle in einer eigenen Zeile, dann gehören sie bis zum nächsten bekannten Namen zusammen */
    text(t, today) {
      const lines = t.split(/\r?\n/).map(l => l.replace(/\t+/g, ' ').trim()).filter(Boolean), known = l => { const k = LabCatalog.norm(l).split(' '); return /\p{L}/u.test(l) && !!LabCatalog.match(k); }, a = this.parse(lines, today), join = []; let open = false;
      for (const l of lines) { if (known(l)) { join.push(l); open = true; } else if (open && l.length < 30 && !noise.test(l.toLowerCase())) join[join.length - 1] += ' ' + l; else { join.push(l); open = false; } }
      const b = this.parse(join, today), good = p => p.values.filter(v => !v.unsure).length * 2 + p.values.length; return good(b) > good(a) ? { ...b, date: a.date || b.date } : a;
    },
  };
})();
/** Gespeicherte Befunde: {id, date (0 Uhr), title, values} */
const Labs = {
  FILE: 'labs.json', reports: fileSig('labs.json', []),
  set(l) { this.reports([...l].sort((a, b) => a.date - b.date)); }, save(r) { this.set([...this.reports.peek().filter(x => x.id !== r.id), r]); }, remove(r) { this.set(this.reports.peek().filter(x => x.id !== r.id)); },
  /** Lage zum Bereich, der auf dem Befund steht. Ohne Bereich zählt das Zeichen vom Befund. */
  place({ value: v, sign, lo, hi, mark }) {
    if (lo != null && (v < lo || (sign === '<' && v <= lo))) return 'LOW'; if (hi != null && (v > hi || (sign === '>' && v >= hi))) return 'HIGH';
    // „< 5“ bei Bereich ab 3 oder „> 60“ bei Bereich bis 90 lässt sich nicht einordnen
    if ((sign === '<' && lo != null) || (sign === '>' && hi != null)) return 'UNKNOWN'; if (lo != null || hi != null) return mark === '!' ? 'MARKED' : 'IN'; return { '+': 'HIGH', '-': 'LOW', '!': 'MARKED' }[mark] || 'UNKNOWN';
  },
  outside(v) { return ['LOW', 'HIGH', 'MARKED'].includes(this.place(v)); },
  /** Nur Werte mit gleicher Einheit gehören in denselben Verlauf */
  series1: v => v.id + '|' + v.unit,
  /** Alle Verläufe: je Wert und Einheit eine Reihe {date, v}, in der Reihenfolge des Verzeichnisses */
  series(l) { const C = LabCatalog, k = s => { const v = s.at(-1).v; return [C.groups.indexOf(C.group(v.id)), C.order(v.id), v.name]; }; return [...by(l.flatMap(r => r.values.map(v => ({ date: r.date, v }))), p => this.series1(p.v)).values()].map(s => s.sort((a, b) => a.date - b.date)).sort((a, b) => { const x = k(a), y = k(b); return x[0] - y[0] || x[1] - y[1] || (x[2] < y[2] ? -1 : 1); }); },
  num: d => Number(d).toLocaleString('de-DE', { maximumFractionDigits: 3 }), text(v) { return (v.sign ? v.sign + ' ' : '') + this.num(v.value); },
  range(v) { return v.lo != null && v.hi != null ? `${this.num(v.lo)}–${this.num(v.hi)}` : v.hi != null ? 'bis ' + this.num(v.hi) : v.lo != null ? 'ab ' + this.num(v.lo) : ''; },
  placeText(v) { return { LOW: 'unter dem Bereich', HIGH: 'über dem Bereich', MARKED: 'auf dem Befund markiert', IN: 'im Bereich', UNKNOWN: '' }[this.place(v)]; },
  /** Tabelle zum Weitergeben, z. B. für die Arztpraxis */
  csv(l) { const q = s => `"${/^[=+\-@]/.test(s) ? "'" : ''}${s.replaceAll('"', '""').replaceAll('\n', ' ')}"`; return '\uFEFF' + ['Datum;Wert;Ergebnis;Einheit;Bereich laut Befund;Lage', ...l.flatMap(r => r.values.map(v => `${fDate(r.date)};${q(v.name)};${this.text(v).replaceAll('.', '')};${q(v.unit)};${q(this.range(v))};${this.placeText(v)}`))].join('\r\n'); },
};
/** Blutzucker aus einer Datei oder von Hand, gespeichert immer in mg/dl: {t, mg, src}. Ohne eigene Grenzwerte und ohne Alarme. */
const Glucose = {
  FILE: 'glucose.json', HAND: 0, CSV: 1, MMOL: 18.0156, MAX: 60000, own: sig([]), mmol: pref('glucose.mmol', false), /** Eigener Bereich in mg/dl als [von, bis] */ range: pref('glucose.range', null),
  /* In der Datei steht je Wert nur [Minute, mg/dl, Quelle], sonst wäre der Speicher des Browsers nach einem Jahr Sensor voll */
  reload() { this.own(Store.load(this.FILE, []).map(([m, mg, src]) => ({ t: m * 6e4, mg, src }))); },
  set(l) { this.own([...l].sort((a, b) => a.t - b.t).slice(-this.MAX)); Store.save(this.own.peek().map(g => [Math.floor(g.t / 6e4), +g.mg.toFixed(1), g.src]), this.FILE); },
  add(g) { this.set([...this.own.peek(), g]); }, remove(g) { this.set(this.own.peek().filter(x => x !== g)); }, removeFiles() { this.set(this.own.peek().filter(g => g.src !== this.CSV)); },
  /** Fügt Werte aus einer Datei hinzu, ohne Dubletten. Liefert die Zahl der neuen. */
  addFile(l) { const m = g => Math.floor(g.t / 6e4), have = new Set(this.own.peek().map(m)), n = l.filter(g => !have.has(m(g)) && have.add(m(g))); if (n.length) this.set([...this.own.peek(), ...n]); return n.length; },
  show(mg, mmol = this.mmol()) { return mmol ? nf(mg / this.MMOL, 1) : String(Math.round(mg)); }, unit(mmol = this.mmol()) { return mmol ? 'mmol/l' : 'mg/dl'; },
  stats(l, r) { if (!l.length) return null; let lo = Infinity, hi = -Infinity, s = 0, below = 0, above = 0; for (const { mg } of l) { s += mg; if (mg < lo) lo = mg; if (mg > hi) hi = mg; if (r && mg < r[0]) below++; if (r && mg > r[1]) above++; } return { count: l.length, avg: s / l.length, lo, hi, below, above }; },
};
Glucose.reload(); fileSig.all[Glucose.FILE] = Glucose;
/** Sensor-Dateien aus LibreView, Dexcom Clarity und eigene Tabellen */
const GlucoseFile = {
  /** null = keine Tabelle mit Zeit und Glukose gefunden */
  parse(text) {
    const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim()), short = this.SHORT;
    // Die Spaltennamen stehen in den ersten Zeilen (LibreView: zweite Zeile)
    for (let h = 0; h < Math.min(12, lines.length); h++) for (const sep of ',;\t') {
      const head = this.split(lines[h], sep).map(s => s.toLowerCase().trim()), time = head.findIndex(s => /zeitstempel|timestamp|datum|^date|zeit|^time/.test(s) && !/dauer|duration/.test(s)), cols = head.map((_, i) => i).filter(i => i !== time && /glu[ck]ose|blutzucker|^bz/.test(head[i]) && !/rate|änderung|change|ketone/.test(head[i])); if (time < 0 || !cols.length) continue;
      const cl = head.findIndex(s => s === 'uhrzeit' || s === 'time' || s === 'zeit'), clock = cl > time ? cl : -1, event = head.findIndex(s => s.startsWith('ereignistyp') || s.startsWith('event type')), unit = head.findIndex(s => s === 'einheit' || s === 'unit');
      const body = lines.slice(h + 1).map(l => this.split(l, sep)), cell = (r, i) => (r[i] || '').trim(), stamp = r => cell(r, time) + (clock >= 0 ? ' ' + cell(r, clock) : ''); let monthFirst = false; for (const r of body) { const m = short.exec(stamp(r)); if (!m) continue; if (+m[1] > 12) break; if (+m[2] > 12) { monthFirst = true; break; } }
      const values = []; let skipped = 0;
      for (const r of body) {
        if (event >= 0 && cell(r, event).toUpperCase() !== 'EGV') continue; // Dexcom schreibt auch Alarm-Einstellungen in dieselbe Spalte
        const i = cols.find(c => cell(r, c)); if (i === undefined) continue; const s = cell(r, i).replace(',', '.'), v = /^[+-]?(\d+\.?\d*|\.\d+)$/.test(s) ? +s : null, t = this.time(stamp(r), monthFirst), mm = head[i].includes('mmol') || /mmol/i.test(cell(r, unit)) || (v !== null && v < 25 && !head[i].includes('mg')), mg = v === null ? null : mm ? v * Glucose.MMOL : v;
        if (mg === null || t === null || mg < 10 || mg > 1000) skipped++; else values.push({ t, mg, src: Glucose.CSV });
      }
      if (values.length) return { values: values.sort((a, b) => a.t - b.t), skipped };
    }
    return null;
  },
  SHORT: /^(\d{1,2})[-./](\d{1,2})[-./](\d{4}|\d{2})[ T,]+(\d{1,2}):(\d{2})(?::\d{2})?\s*([AaPp][Mm])?/,
  time(s, monthFirst) {
    const at = (y, m, d, h, mi) => { const x = new Date(y, m - 1, d, h, mi); return x.getMonth() === m - 1 && x.getDate() === d && h < 24 && mi < 60 ? +x : null; }, i = /^(\d{4})[-./](\d{1,2})[-./](\d{1,2})[ T,]+(\d{1,2}):(\d{2})/.exec(s); if (i) return at(...i.slice(1).map(Number));
    const g = this.SHORT.exec(s); if (!g) return null; const [a, b, y0, h0, mi] = g.slice(1, 6).map(Number), y = y0 < 100 ? 2000 + y0 : y0, ap = (g[6] || '').toLowerCase(), h = ap === 'pm' ? h0 % 12 + 12 : ap === 'am' ? h0 % 12 : h0; return monthFirst ? at(y, a, b, h, mi) : at(y, b, a, h, mi);
  },
  /** Eine CSV-Zeile mit Anführungszeichen */
  split(l, sep) { if (!l.includes('"')) return l.split(sep); const o = []; let b = '', q = false; for (let i = 0; i < l.length; i++) { const c = l[i]; if (c === '"' && q && l[i + 1] === '"') { b += '"'; i++; } else if (c === '"') q = !q; else if (c === sep && !q) { o.push(b); b = ''; } else b += c; } o.push(b); return o; },
};
