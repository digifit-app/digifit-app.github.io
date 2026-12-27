/* Schlaf, Training und Essen gehören zusammen: Nach einer schlechten Nacht wird das Training leichter, nach einem harten Training steht mehr Essen im Plan.
   Reine Rechenregeln ohne Speicher und ohne Netz. Vorlage für fitness/Tune.kt und Fitness/Tune.swift, gemeinsame Testfälle in zusammenspiel/testfaelle.json. */
'use strict';
const Tune = (() => {
  const round = x => Math.floor(x + .5), step = (x, n) => round(x / n) * n, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  /** 310 wird zu „5 Std. 10 Min.“ */
  const length = min => min < 60 ? `${min} Min.` : min % 60 ? `${Math.floor(min / 60)} Std. ${min % 60} Min.` : `${min / 60} Std.`;

  // ---------------------------------------------------------- Schlaf und Training
  /** Übliche Schlafdauer aus den Nächten der letzten zwei Wochen, ohne die letzte. Unter drei Nächten ist noch nichts üblich. */
  function usual(nights) { const l = nights.filter(h => h >= 1); return l.length < 3 ? null : l.reduce((a, b) => a + b, 0) / l.length; }
  /** Soll das Training heute leichter sein? hours: Schlaf der letzten Nacht, score: Schlafnote, readiness: Tagesform, sick: Ruhepuls und Atmung deutlich erhöht. Fehlende Werte sind null. */
  function training({ hours = null, usual = null, score = null, readiness = null, sick = false }) {
    const r = (kind, title, why, rest = false) => ({ kind, title, why, rest });
    if (sick) return r('sick', 'Zeit für Ruhe', 'Ruhepuls und Atmung sind höher als sonst.', true);
    // Bis 6 Stunden sinkt die Leistung im Schnitt spürbar. Wer immer so schläft, bekommt nicht jeden Tag die leichte Fassung.
    if (hours != null && (hours < 5 || hours <= 6 && (usual == null || usual - hours >= 1))) return r('short', 'Kurze Nacht', `Du hast nur ${length(round(hours * 60))} geschlafen.`, hours < 4);
    if (score != null && score < 50) return r('restless', 'Unruhige Nacht', 'Du hast heute Nacht unruhig geschlafen.');
    if (readiness != null && readiness < 34) return r('form', 'Niedrige Tagesform', `Deine Tagesform ist heute niedrig (${readiness}).`);
    return null;
  }
  /** Satz über der Einheit im Trainingsplan. easy: Die Einheit ist ohnehin leicht. */
  const planHint = (t, easy) => `${t.why} ${easy ? 'Die Einheit heute ist ohnehin locker, das passt gut.' : 'Die leichte Fassung ist schon eingestellt.'}${t.rest ? ' Pause machen ist auch gut.' : ''}`;
  /** Kurz auf der Karte im Training-Reiter */
  const cardHint = (t, easy) => `${t.title}: ${easy ? 'Die Einheit heute ist ohnehin locker.' : 'heute in der leichten Fassung.'}`;
  /** Satz bei den fertigen Plänen. kind: run, mini oder gym */
  const fixedHint = (t, kind) => `${t.why} ${{ run: 'Leichter heißt heute: kürzer laufen, gleich lange gehen.', mini: 'Mach heute nur so viele Übungen, wie sich gut anfühlt.', gym: 'Mach heute einen Satz weniger je Übung und nimm etwa 10 % weniger Gewicht.' }[kind] || 'Mach es heute ruhiger.'}${t.rest ? ' Pause machen ist auch gut.' : ''}`;
  /** Lauf-Intervalle (Gehen, Laufen, Gehen …) mit kürzeren Laufstücken */
  const easier = iv => iv.map((s, i) => i % 2 ? Math.min(s, Math.max(20, step(s * .7, 5))) : s);

  // ---------------------------------------------------------- Training und Essen
  /** Trainings eines Tages ohne doppelte: Überschneiden sich zwei (Uhr und Handy), zählt das mit mehr Kalorien. */
  function single(list) { const o = []; [...list].sort((a, b) => b.kcal - a.kcal || a.start - b.start).forEach(w => { if (!o.some(x => w.start < x.end && x.start < w.end)) o.push(w); }); return o; }
  /** Was ein hartes Training am selben Tag mehr braucht, sonst null.
      list: {start, end in Millisekunden, minutes ohne Pausen, kcal, avgHr oder 0, met der Sportart}; activity: 2 heißt, das Tagesziel rechnet schon mit viel Sport. */
  function food(list, kg, perKg, activity, age) {
    const l = single(list), minutes = l.reduce((a, w) => a + w.minutes, 0), kcal = l.reduce((a, w) => a + w.kcal, 0), strong = l.reduce((a, w) => a + (w.met >= 5 ? w.kcal : 0), 0);
    const pulse = l.some(w => w.minutes >= 15 && w.avgHr >= .8 * (220 - age)); if (!pulse && !(minutes >= 20 && (strong >= 5 * kg || kcal >= 8 * kg))) return null;
    const more = clamp(step(kcal * (activity === 2 ? .3 : .5), 50), 100, 800), protein = Math.min(30, step(clamp(2 - perKg, 0, .25) * kg, 5), Math.floor(more * .075 / 5) * 5); // höchstens 30 % der Kalorien, der Rest sind Kohlenhydrate
    return { minutes, kcal: more, protein, carbs: step((more - 4 * protein) / 4, 5), water: clamp(step(minutes / 60 * 500, 250), 250, 1000) };
  }
  const foodText = f => `Du hast heute ${length(f.minutes)} trainiert. Dafür sind heute etwa ${f.kcal} kcal mehr eingeplant, ${f.protein ? `das sind ${f.carbs} g Kohlenhydrate und ${f.protein} g Eiweiß` : 'am besten als Kohlenhydrate'}. Trink auch etwa ${f.water} ml mehr als sonst.`;

  // ---------------------------------------------------------- Vorschlag für nach dem Training
  const stem = n => { const s = n.trim().toLowerCase(); return s.length > 4 ? s.replace(/n$/, '') : s === 'eier' ? 'ei' : s; };
  const names = s => [...s.foods, ...s.items.map(i => i.name)].map(stem), same = (s, f) => { const t = stem(f); return names(s).some(n => n === t || t.length > 3 && n.includes(t)); };
  const DIET = { all: ['all', 'pescetarian', 'vegetarian', 'vegan'], pescetarian: ['pescetarian', 'vegetarian', 'vegan'], vegetarian: ['vegetarian', 'vegan'], vegan: ['vegan'] };
  /** Passende Vorschläge. Was man mag, kommt zuerst. */
  function snacks(list, p) { const l = list.filter(s => (DIET[p.diet] || DIET.all).includes(s.diet) && !s.has.some(a => p.allergies.includes(a)) && !p.dislikes.some(f => same(s, f))), like = s => p.likes.some(f => same(s, f)); return [...l.filter(like), ...l.filter(s => !like(s))]; }
  /** Vorschlag des Tages in passender Menge. day: Tage seit 1970, turn: wie oft „Anderer Vorschlag“ getippt wurde */
  function snack(list, p, day, turn, kcal) {
    const l = snacks(list, p); if (!l.length) return null; const liked = l.filter(s => p.likes.some(f => same(s, f))).length, s = l[(day % (liked || l.length) + turn) % l.length], f = clamp(step(kcal / s.kcal, .25), .75, 1.75);
    return { ...s, grams: round(s.grams * f), kcal: round(s.kcal * f), protein: round(s.protein * f), carbs: round(s.carbs * f), fat: round(s.fat * f), items: s.items.map(i => ({ ...i, amount: i.unit === 'g' ? Math.max(5, step(i.amount * f, 5)) : Math.max(1, round(i.amount * f)) })) };
  }
  const SNACKS = /* Vorschläge Anfang */ [
    {"id": "quark-banane", "title": "Quark mit Banane und Haferflocken", "diet": "vegetarian", "has": ["lactose", "gluten"], "foods": ["Bananen", "Haferflocken", "Honig", "Quark"], "grams": 350, "kcal": 350, "protein": 28, "carbs": 51, "fat": 2, "items": [{"name": "Magerquark", "amount": 200, "unit": "g", "cat": "kuehl"}, {"name": "Bananen", "amount": 120, "unit": "g", "cat": "obst"}, {"name": "Haferflocken", "amount": 20, "unit": "g", "cat": "vorrat"}, {"name": "Honig", "amount": 10, "unit": "g", "cat": "vorrat"}], "steps": "Banane in Scheiben schneiden, mit Haferflocken und Honig auf den Quark geben."},
    {"id": "reis-haehnchen", "title": "Reis mit Hähnchen und Erbsen", "diet": "all", "has": [], "foods": ["Hähnchen", "Reis"], "grams": 230, "kcal": 348, "protein": 31, "carbs": 48, "fat": 2, "items": [{"name": "Reis", "amount": 50, "unit": "g", "cat": "vorrat"}, {"name": "Hähnchenbrust", "amount": 100, "unit": "g", "cat": "fleisch"}, {"name": "Erbsen", "amount": 80, "unit": "g", "cat": "tk"}], "steps": "Reis kochen. Hähnchen in Streifen gut durchbraten, Erbsen kurz mitgaren, würzen."},
    {"id": "linsen-reis", "title": "Rote Linsen mit Reis und Tomaten", "diet": "vegan", "has": [], "foods": ["Linsen", "Reis", "Tomaten"], "grams": 230, "kcal": 300, "protein": 15, "carbs": 54, "fat": 1, "items": [{"name": "Rote Linsen", "amount": 45, "unit": "g", "cat": "vorrat"}, {"name": "Reis", "amount": 35, "unit": "g", "cat": "vorrat"}, {"name": "Tomaten", "amount": 150, "unit": "g", "cat": "obst"}], "steps": "Linsen, Reis und gewürfelte Tomaten mit 300 ml Wasser etwa 15 Minuten köcheln, würzen."},
    {"id": "brot-ei", "title": "Vollkornbrot mit Ei und Tomate", "diet": "vegetarian", "has": ["gluten", "egg", "sesame"], "foods": ["Eier", "Tomaten", "Vollkornbrot"], "grams": 290, "kcal": 342, "protein": 20, "carbs": 36, "fat": 11, "items": [{"name": "Vollkornbrot", "amount": 80, "unit": "g", "cat": "brot"}, {"name": "Eier", "amount": 2, "unit": "Stück", "cat": "kuehl"}, {"name": "Tomaten", "amount": 100, "unit": "g", "cat": "obst"}], "steps": "Eier hart kochen oder braten, mit Tomatenscheiben aufs Brot legen, leicht salzen."},
    {"id": "kartoffel-quark", "title": "Pellkartoffeln mit Quark", "diet": "vegetarian", "has": ["lactose"], "foods": ["Kartoffeln", "Quark"], "grams": 400, "kcal": 288, "protein": 23, "carbs": 45, "fat": 1, "items": [{"name": "Kartoffeln", "amount": 250, "unit": "g", "cat": "obst"}, {"name": "Magerquark", "amount": 150, "unit": "g", "cat": "kuehl"}], "steps": "Kartoffeln mit Schale etwa 25 Minuten kochen. Quark mit Salz und Kräutern verrühren."},
    {"id": "nudeln-tofu", "title": "Nudeln mit Tofu und Tomaten", "diet": "vegan", "has": ["gluten", "soy"], "foods": ["Nudeln", "Tofu", "Tomaten"], "grams": 290, "kcal": 318, "protein": 19, "carbs": 41, "fat": 8, "items": [{"name": "Nudeln", "amount": 50, "unit": "g", "cat": "vorrat"}, {"name": "Tofu", "amount": 90, "unit": "g", "cat": "kuehl"}, {"name": "Tomaten", "amount": 150, "unit": "g", "cat": "obst"}], "steps": "Nudeln kochen. Tofu zerbröseln und anbraten, Tomaten dazugeben, würzen und mischen."},
    {"id": "skyr-beeren", "title": "Skyr mit Beeren und Haferflocken", "diet": "vegetarian", "has": ["lactose", "gluten"], "foods": ["Beeren", "Haferflocken", "Honig", "Joghurt"], "grams": 360, "kcal": 322, "protein": 27, "carbs": 42, "fat": 3, "items": [{"name": "Skyr", "amount": 200, "unit": "g", "cat": "kuehl"}, {"name": "Beeren", "amount": 120, "unit": "g", "cat": "tk"}, {"name": "Haferflocken", "amount": 30, "unit": "g", "cat": "vorrat"}, {"name": "Honig", "amount": 10, "unit": "g", "cat": "vorrat"}], "steps": "Beeren auftauen lassen und mit Haferflocken und Honig auf den Skyr geben."},
    {"id": "reis-thunfisch", "title": "Reis mit Thunfisch und Paprika", "diet": "pescetarian", "has": ["fish"], "foods": ["Paprika", "Reis", "Thunfisch"], "grams": 230, "kcal": 293, "protein": 24, "carbs": 44, "fat": 1, "items": [{"name": "Reis", "amount": 50, "unit": "g", "cat": "vorrat"}, {"name": "Thunfisch im eigenen Saft", "amount": 80, "unit": "g", "cat": "vorrat"}, {"name": "Paprika", "amount": 100, "unit": "g", "cat": "obst"}], "steps": "Reis kochen. Thunfisch abgießen, mit Paprikawürfeln unterheben, würzen."},
    {"id": "hafer-soja", "title": "Haferflocken mit Sojajoghurt und Beeren", "diet": "vegan", "has": ["gluten", "soy"], "foods": ["Beeren", "Haferflocken", "Joghurt"], "grams": 390, "kcal": 318, "protein": 16, "carbs": 37, "fat": 9, "items": [{"name": "Haferflocken", "amount": 40, "unit": "g", "cat": "vorrat"}, {"name": "Sojajoghurt", "amount": 250, "unit": "g", "cat": "kuehl"}, {"name": "Beeren", "amount": 100, "unit": "g", "cat": "tk"}], "steps": "Alles verrühren und kurz ziehen lassen."},
    {"id": "brot-frischkaese", "title": "Vollkornbrot mit körnigem Frischkäse", "diet": "vegetarian", "has": ["gluten", "lactose", "sesame"], "foods": ["Käse", "Paprika", "Vollkornbrot"], "grams": 280, "kcal": 314, "protein": 21, "carbs": 40, "fat": 6, "items": [{"name": "Vollkornbrot", "amount": 80, "unit": "g", "cat": "brot"}, {"name": "Körniger Frischkäse", "amount": 120, "unit": "g", "cat": "kuehl"}, {"name": "Paprika", "amount": 80, "unit": "g", "cat": "obst"}], "steps": "Frischkäse aufs Brot geben, Paprika dazu, mit Pfeffer würzen."},
    {"id": "kartoffel-kichererbsen", "title": "Ofenkartoffeln mit Kichererbsen", "diet": "vegan", "has": [], "foods": ["Kartoffeln", "Kichererbsen", "Paprika"], "grams": 400, "kcal": 318, "protein": 13, "carbs": 56, "fat": 3, "items": [{"name": "Kartoffeln", "amount": 200, "unit": "g", "cat": "obst"}, {"name": "Kichererbsen aus der Dose", "amount": 120, "unit": "g", "cat": "vorrat"}, {"name": "Paprika", "amount": 80, "unit": "g", "cat": "obst"}], "steps": "Alles würfeln, würzen und bei 200 Grad etwa 30 Minuten backen."},
    {"id": "brot-erdnuss", "title": "Vollkornbrot mit Erdnussbutter und Banane", "diet": "vegan", "has": ["gluten", "peanuts", "nuts", "sesame"], "foods": ["Bananen", "Erdnussbutter", "Vollkornbrot"], "grams": 165, "kcal": 316, "protein": 10, "carbs": 46, "fat": 9, "items": [{"name": "Vollkornbrot", "amount": 70, "unit": "g", "cat": "brot"}, {"name": "Erdnussbutter", "amount": 15, "unit": "g", "cat": "vorrat"}, {"name": "Bananen", "amount": 80, "unit": "g", "cat": "obst"}], "steps": "Brot mit Erdnussbutter bestreichen, Bananenscheiben darauflegen."},
  /* Vorschläge Ende */];
  return { round, length, usual, training, planHint, cardHint, fixedHint, easier, single, food, foodText, stem, snacks, snack, SNACKS };
})();
