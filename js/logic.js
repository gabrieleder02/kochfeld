// Reine Rechenlogik (ohne UI), mit Node testbar.

const YEAR = new Date().getFullYear();
const GOAL = { halten: 1, aufbau: 1.1, abnehmen: 0.85 };

// Tagesbedarf (Mifflin-St Jeor) und Ziel pro Mahlzeit.
// Sättigungsfaktor wirkt stark auf Eiweiß, schwach auf Kalorien: satt über Eiweiß und Volumen, nicht über Fett.
// o: { share (Anteil am Tag), lowcal, hp, x (Portionen-Faktor, z. B. 2 = für morgen mit) }
export const MEALS = { 'Frühstück': 0.25, 'Mittag': null, 'Abend': null, 'Snack': 0.12 };
export function mealTarget(p, o = {}) {
  const age = YEAR - p.birth_year;
  const bmr = 10 * p.weight_kg + 6.25 * p.height_cm - 5 * age + (p.sex === 'w' ? -161 : 5);
  const day = bmr * p.activity * (GOAL[p.goal] || 1);
  const s = p.satiety || 1;
  const share = o.share ?? p.meal_share, x = o.x ?? 1;
  const genuss = p.style === 'genuss';
  const kf = o.lowcal ? (genuss ? 0.9 : 0.8) : 1, pf = o.hp ? (genuss ? 1.1 : 1.3) : 1;
  return {
    kcal: Math.round(day * share * (1 + (s - 1) * 0.4) * kf * x),
    protein: Math.round(p.weight_kg * p.protein_per_kg * share * s * pf * x),
  };
}

// Neue Sättigung nach Rückmeldung: -1 zu wenig, 0 passt, +1 zu viel.
export function nextSatiety(s, fb) {
  const v = fb < 0 ? s * 1.07 : fb > 0 ? s * 0.95 : s;
  return Math.round(Math.min(1.8, Math.max(0.6, v)) * 100) / 100;
}

export function totals(ings) {
  const t = { kcal: 0, protein: 0, fat: 0, carbs: 0, grams: 0 };
  for (const i of ings) {
    const f = i.grams / 100;
    t.kcal += i.kcal100 * f; t.protein += i.protein100 * f; t.fat += i.fat100 * f; t.carbs += i.carbs100 * f; t.grams += i.grams;
  }
  return t;
}

// Topf auf die Summe der Ziele skalieren und nach Kalorienbedarf aufteilen.
// opt.prep: { [profilId]: Anzahl zusätzlicher Tage } für Meal Prep
export const prepDays = (opt, id) => opt.prep?.[id] || 0;
export function portions(ings, people, scaleToTargets = false, opt = {}) {
  const tg = people.map(p => mealTarget(p, { ...opt, x: 1 + prepDays(opt, p.id) }));
  const need = tg.reduce((a, t) => a + t.kcal, 0);
  let t = totals(ings);
  let factor = scaleToTargets && t.kcal > 0 ? need / t.kcal : 1;
  if (Math.abs(factor - 1) < 0.15) factor = 1; // kleine Abweichung: Rezept nicht verbiegen
  const scaled = ings.map(i => ({ ...i, grams: Math.round(i.grams * factor / 5) * 5 || 1 }));
  t = totals(scaled);
  const per = people.map((p, k) => {
    const share = need ? tg[k].kcal / need : 1 / people.length;
    return {
      id: p.id, name: p.name, share,
      kcal: Math.round(t.kcal * share), protein: Math.round(t.protein * share),
      fat: Math.round(t.fat * share), carbs: Math.round(t.carbs * share),
      grams: Math.round(t.grams * share), target: tg[k], days: 1 + prepDays(opt, p.id),
    };
  });
  return { ingredients: scaled, total: t, per };
}

const BASICS = /^(salz|pfeffer|wasser|öl|olivenöl|rapsöl|zucker|paprikapulver|currypulver|oregano|chili|knoblauchpulver|muskat|brühe|gemüsebrühe|essig)/;
const norm = s => s.toLowerCase().replace(/\(.*?\)/g, '').replace(/\b(roh|frisch|gekocht|getrocknet|tk|tiefgekühlt|klein|groß)\b/g, '').replace(/\s+/g, ' ').trim();
const stem = s => norm(s).split(' ')[0].replace(/(n|en|e|s)$/, '');

export function have(name, stock) {
  const n = norm(name), s = stem(name);
  if (BASICS.test(n)) return true;
  return stock.some(x => { const m = norm(x); return m && (n.includes(m) || m.includes(n) || stem(x) === s); });
}

// Lieblingsrezepte, die mit dem Vorrat machbar sind; lange nicht gekochte zuerst.
export function feasibleFavorites(recipes, stock, blocked, maxMissing = 0) {
  const now = Date.now();
  return recipes.filter(r => r.is_favorite).map(r => {
    const missing = r.ingredients.filter(i => !have(i.name, stock)).map(i => i.name);
    const bad = r.ingredients.some(i => blocked.some(b => b && norm(i.name).includes(norm(b))));
    const days = r.last_cooked_at ? (now - new Date(r.last_cooked_at)) / 864e5 : 99;
    return { r, missing, bad, days };
  }).filter(x => !x.bad && x.missing.length <= maxMissing && x.days >= 5)
    .sort((a, b) => b.days - a.days);
}

const REASON = {
  zu_scharf: 'empfand es zu scharf', zu_fade: 'fand es zu fade', zu_salzig: 'fand es zu salzig',
  zu_trocken: 'fand es zu trocken', konsistenz: 'mochte die Konsistenz nicht', zu_schwer: 'fand es zu schwer/fettig',
  zu_aufwendig: 'fand es zu aufwendig', zu_wenig: 'wurde nicht satt', passte_nicht: 'hatte eigentlich Lust auf etwas anderes',
};

// Aus Einzelbewertungen Ursachen ableiten statt Rezepte zu streichen.
export function learned(feedback, profileId, recipes = []) {
  const fb = feedback.filter(f => f.profile_id === profileId);
  const reasons = {}, bad = {}, good = {};
  for (const f of fb) {
    for (const r of f.reasons) reasons[r] = (reasons[r] || 0) + 1;
    for (const i of f.ingredients) (f.rating >= 4 ? good : bad)[i] = ((f.rating >= 4 ? good : bad)[i] || 0) + 1;
  }
  const out = [];
  for (const [r, n] of Object.entries(reasons)) if (REASON[r]) out.push(`${REASON[r]} (${n}×)`);
  for (const [i, n] of Object.entries(bad)) out.push(`mag ${i} eher nicht (${n}×) – meiden oder klein schneiden/verstecken`);
  for (const [i, n] of Object.entries(good)) out.push(`mag ${i} besonders (${n}×)`);
  const title = id => recipes.find(r => r.id === id)?.title;
  const top = [...new Set(fb.filter(f => f.rating >= 4).map(f => title(f.recipe_id)).filter(Boolean))].slice(0, 8);
  const flop = [...new Set(fb.filter(f => f.rating <= 2).map(f => title(f.recipe_id)).filter(Boolean))].slice(0, 8);
  if (top.length) out.push('mochte: ' + top.join('; '));
  if (flop.length) out.push('mochte nicht: ' + flop.join('; ') + ' (Ursache siehe oben, Gerichte nicht wiederholen)');
  const unclear = fb.filter(f => f.rating <= 2 && !f.reasons.length && !f.ingredients.length).length;
  if (unclear) out.push(`${unclear}× schlecht bewertet ohne klaren Grund – variieren statt meiden`);
  return out;
}

// Wochenbilanz aus den letzten 7 Tagen.
export function weekNotes(cooked) {
  const since = Date.now() - 7 * 864e5;
  const w = cooked.filter(c => new Date(c.cooked_at) > since);
  const n = t => w.filter(c => c.tags.includes(t)).length;
  const notes = [];
  if (w.length >= 3 && n('gemuesereich') < w.length / 2) notes.push('Diese Woche eher wenig Gemüse – heute gemüsereich.');
  if (w.length >= 4 && !n('fisch')) notes.push('Seit einer Woche kein Fisch.');
  if (n('rotes_fleisch') >= 3) notes.push('Schon 3× rotes Fleisch – heute lieber Geflügel, Fisch oder vegetarisch.');
  if (n('frittiert') >= 2) notes.push('Schon 2× frittiert – heute leichter.');
  if (w.length >= 4 && !n('huelsenfruechte')) notes.push('Hülsenfrüchte würden gut tun.');
  return notes;
}

// Kostenlose Treffer aus der eigenen Rezept-Bibliothek: alles da, niemand mag es nicht, länger nicht gekocht.
export function libraryMatches(recipes, stock, people, feedback, maxTime, exclude = []) {
  const ids = new Set(people.map(p => p.id));
  const blocked = people.flatMap(p => [...p.intolerances, ...p.dislikes]);
  const disliked = new Set(feedback.filter(f => ids.has(f.profile_id) && (f.again === 'nein' || f.rating <= 2)).map(f => f.recipe_id));
  const score = id => { const f = feedback.filter(x => x.recipe_id === id && ids.has(x.profile_id)); return f.length ? f.reduce((a, x) => a + x.rating, 0) / f.length : 3.5; };
  return feasibleFavorites(recipes.map(r => ({ ...r, is_fav_orig: r.is_favorite, is_favorite: true })), stock, blocked)
    .filter(x => !disliked.has(x.r.id) && !exclude.includes(x.r.title) && (!x.r.time_min || x.r.time_min <= maxTime))
    .sort((a, b) => (b.r.is_fav_orig ? 1 : 0) - (a.r.is_fav_orig ? 1 : 0) || score(b.r.id) - score(a.r.id) || b.days - a.days)
    .map(x => x.r);
}
