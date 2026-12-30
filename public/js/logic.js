// Reine Rechenlogik (ohne UI), mit Node testbar.
import { canon, exact, ersatz, inStock, blocks, risiko, imText, roundGrams, same, stockIndex } from './foods.js';
import BUCH from './kochbuch-data.js';

const YEAR = new Date().getFullYear(), DAY = 864e5;
const GOAL = { halten: 1, aufbau: 1.1, abnehmen: 0.85 };

// ---------- Bedarf ----------
// Tagesbedarf (Mifflin-St Jeor) → Ziel pro Mahlzeit. Obergrenze: eine Portion muss auf einen Teller passen.
export const MEALS = { 'Frühstück': 0.25, 'Mittag': null, 'Abend': null, 'Snack': 0.12 };
const MAX = { 'Frühstück': 800, 'Snack': 450 };
export function mealTarget(p, o = {}) {
  const bmr = 10 * p.weight_kg + 6.25 * p.height_cm - 5 * (YEAR - p.birth_year) + (p.sex === 'w' ? -161 : 5);
  const s = p.satiety || 1, share = MEALS[o.meal] ?? p.meal_share, genuss = p.style === 'genuss';
  const kf = o.lowcal ? (genuss ? 0.9 : 0.75) : 1, pf = o.hp ? (genuss ? 1.05 : 1.2) : 1;
  // Kein Abnehmziel für Minderjährige und Untergewichtige
  const mager = YEAR - p.birth_year <= 18 || p.weight_kg / (p.height_cm / 100) ** 2 < 18.5;
  const day = bmr * p.activity * (p.goal === 'abnehmen' && mager ? 1 : GOAL[p.goal] || 1);
  return {
    kcal: Math.round(Math.min(MAX[o.meal] || 1100, Math.max(o.meal === 'Snack' ? 150 : 350, day * share * (1 + (s - 1) * 0.4))) * kf),
    protein: Math.round(Math.min(p.weight_kg * (o.meal === 'Snack' ? 0.4 : 1), p.weight_kg * p.protein_per_kg * share * s * pf)),
  };
}
// Neue Sättigung nach Rückmeldung: -1 zu wenig, 0 passt, +1 zu viel.
export function nextSatiety(s, fb) {
  return Math.round(Math.min(1.8, Math.max(0.6, fb < 0 ? s * 1.07 : fb > 0 ? s * 0.95 : s)) * 100) / 100;
}

// ---------- Rezeptform ----------
// Einheitlich: { key, id, title, emoji, min, tags, keep, ings: [{name, g, role, opt, n}], steps, src } – Mengen für EINE Portion.
const fix = n => n.map(v => +v || 0);
// So lange hält ein Rest gekühlt höchstens: Fisch 1 Tag, Reis 2 (Bacillus cereus), alles andere 3. Gilt für Kochbuch, KI und eigene Rezepte.
export const haltbar = (keep, ings) => Math.min(+keep || 0, ings.some(i => canon(i.name)?.groups.some(g => g === 'fisch' || g === 'meeresfruechte') || /fisch|lachs|garnel|muschel/i.test(i.name)) ? 1 : ings.some(i => /reis/i.test(i.name) && !/reis(essig|nudel|papier|wein)/i.test(i.name)) ? 2 : 3);
export const fromBook = ([key, title, emoji, min, tags, keep, ings, steps]) => ({ key, title, emoji, min, tags, keep: haltbar(keep, ings.map(i => ({ name: i[0] }))), src: 'buch', steps, ings: ings.map(([name, g, role, opt]) => ({ name, g, role, opt: !!opt, n: canon(name).n })) });
export const BOOK = BUCH.map(fromBook);
const guessRole = (name, n) => { const f = canon(name); const c = f?.cat;
  if (c === 'wuerz' || c === 'basis' && !/öl/i.test(name) || c === 'kraeuter') return 's';
  if (c === 'getreide' || /kartoffel/i.test(name)) return 'c';
  if (['fleisch', 'fisch', 'ei', 'huelse'].includes(c)) return 'p';
  if (c === 'gemuese' || c === 'obst') return 'v';
  return n[2] > 15 ? 'f' : n[1] > 8 ? 'p' : c === 'dose' ? 'v' : 'f'; };
export function fromDb(r) {
  const ings = (r.ingredients || []).map(i => { const n = canon(i.name)?.n || fix([i.kcal100, i.protein100, i.fat100, i.carbs100, i.fiber100]); return { name: i.name, g: +i.grams || 0, role: i.role || guessRole(i.name, n), opt: !!i.opt, n }; });
  const t = totals(ings), k = r.base_kcal ? 1 : 650 / (t.kcal || 650); // alte Einträge: Gesamtmenge → eine Portion
  return { key: r.catalog_key || r.id, id: r.id, title: r.title, emoji: r.emoji || '🍽️', min: r.time_min || 30, tags: r.tags || [], keep: haltbar(r.keep_days, ings), src: r.source === 'favorit' ? 'eigen' : r.source, quelle: r.quelle || '', fav: r.is_favorite, last: r.last_cooked_at, steps: r.steps || [], ings: ings.map(i => ({ ...i, g: i.g * k })) };
}
export const toDb = r => ({ title: r.title, emoji: r.emoji || '', source: r.src === 'eigen' ? 'favorit' : r.src, catalog_key: r.src === 'buch' ? r.key : null, time_min: r.min, tags: r.tags, keep_days: r.keep || 0, base_kcal: Math.round(totals(r.ings).kcal), steps: r.steps, quelle: r.quelle || '',
  ingredients: r.ings.map(i => ({ name: i.name, grams: Math.round(i.g * 10) / 10, role: i.role, opt: i.opt, kcal100: i.n[0], protein100: i.n[1], fat100: i.n[2], carbs100: i.n[3], fiber100: i.n[4] || 0 })) });

export function totals(ings) {
  const t = { kcal: 0, protein: 0, fat: 0, carbs: 0, fiber: 0, grams: 0 };
  for (const { g, n } of ings) { t.kcal += n[0] * g / 100; t.protein += n[1] * g / 100; t.fat += n[2] * g / 100; t.carbs += n[3] * g / 100; t.fiber += (n[4] || 0) * g / 100; t.grams += g; }
  return t;
}

// ---------- Portionen ----------
// Das Gericht bleibt erkennbar: Portionsgröße folgt dem Kalorienziel, Eiweißzutat darf bis 1,4× steigen, Beilage/Fett leicht sinken.
export function plate(r, people, o = {}) {
  const base = totals(r.ings), tg = people.map(p => mealTarget(p, o)), days = people.map(p => 1 + (o.prep?.[p.id] || 0));
  const need = tg.reduce((a, t) => a + t.kcal, 0) || 1, want = tg.reduce((a, t) => a + t.protein, 0) / need;
  const m = { p: 1, c: 1, f: 1, v: o.lowcal ? 1.3 : 1, s: 1 };
  if (o.lowcal) { m.c = 0.85; m.f = 0.75; }
  const mix = () => totals(r.ings.map(i => ({ ...i, g: i.g * m[i.role] })));
  for (let k = 0; k < 8 && mix().protein / mix().kcal < want; k++) { m.p += 0.05; m.c -= 0.025; m.f -= 0.02; }
  const kc = mix().kcal || 1;
  const factor = tg.map(t => Math.min(1.8, Math.max(0.5, t.kcal / kc)));
  const sum = factor.reduce((a, f, k) => a + f * days[k], 0) || 1;
  const ings = r.ings.map(i => ({ ...i, g: roundGrams(i.name, i.g * m[i.role] * (i.role === 's' ? Math.max(0.8, sum * 0.95) : sum)) }));
  const t = totals(ings);
  return { ings, total: t, base, servings: sum, per: people.map((p, k) => { const s = factor[k] / sum; return { id: p.id, name: p.name, days: days[k], share: s * days[k], kcal: Math.round(t.kcal * s), protein: Math.round(t.protein * s), fat: Math.round(t.fat * s), carbs: Math.round(t.carbs * s), fiber: Math.round(t.fiber * s), grams: Math.round(t.grams * s / 10) * 10, target: tg[k] }; }) };
}

// Beispiel für Besucher: dasselbe Gericht für zwei Leute mit verschiedenen Zielen, echt gerechnet
const ZWEI = [{ id: 'a', name: 'Muskelaufbau', c: 'var(--f0)', sex: 'm', birth_year: 1998, height_cm: 183, weight_kg: 80, activity: 1.55, goal: 'aufbau', protein_per_kg: 1.8 }, { id: 'b', name: 'Abnehmen', c: 'var(--f1)', sex: 'w', birth_year: 1999, height_cm: 168, weight_kg: 65, activity: 1.4, goal: 'abnehmen', protein_per_kg: 1.4 }].map(p => ({ ...p, meal_share: .4, satiety: 1, style: 'ausgewogen', intolerances: [], dislikes: [], likes: [] }));
export const beispiel = r => { const c = plate(r, ZWEI, { meal: 'Abend' }); return { ...c, per: c.per.map((p, i) => ({ ...p, c: ZWEI[i].c })) }; };

// ---------- Prüfung gegen Vorrat und Abneigungen ----------
const HARD = new Set(['Sojasoße', 'Currypaste', 'Curry', 'Döner-Gewürz', 'Brühe']);
// → { bad, missing, soft, drop, subs, uses, ings }: ings = tatsächliche Zutaten (ersetzt/weggelassen)
export function check(r, st, people, must = []) {
  const streng = people.flatMap(p => p.intolerances).filter(Boolean), mild = people.flatMap(p => p.dislikes).filter(Boolean);
  const res = { bad: null, unklar: false, allergie: false, missing: [], soft: [], drop: [], subs: [], uses: [], ings: [], tipps: [], plus: 0 };
  for (const i of r.ings) {
    const isNo = n => streng.some(t => risiko(t, n)) || mild.some(t => blocks(t, n));
    let name = i.name, n = i.n, g = i.g;
    // Muss etwas Gleichwertiges weg (z. B. Cheddar statt Reibekäse), wird das genommen
    const f0 = canon(name), mu = f0?.eq && must.map(x => canon(x.name)).find(x => x && x !== f0 && x.eq === f0.eq);
    let s = mu && !isNo(mu.name) ? { ok: true, via: mu } : inStock(name, st);
    if (s.via && isNo(s.via.name)) s = { ok: false }; // Ersatz im Haus, den jemand nicht essen darf, zählt nicht
    if (s.via) { res.subs.push([i.name, s.via.name]); name = s.via.name; n = s.via.n; }
    else if (streng.length && isNo(name) && ersatz(name, i.g, r.ings, x => !isNo(x))) { // geprüfter Ersatz, z. B. laktosefreie Sahne
      const e = ersatz(name, i.g, r.ings, x => !isNo(x)); res.subs.push([i.name, e.f.name]); if (e.tipp && !res.tipps.includes(e.tipp)) res.tipps.push(e.tipp); res.plus = Math.max(res.plus, e.plus);
      name = e.f.name; n = e.f.n; g = i.g * e.faktor; s = inStock(name, st);
      if (!s.ok || s.via) { s = { ok: false }; if (i.opt) { res.subs.pop(); res.drop.push(i.name); continue; } if (i.role === 's' && i.g < 12) res.soft.push(name); else if (!res.missing.includes(name)) res.missing.push(name); }
    }
    else if (isNo(name)) { if (i.opt || (i.role === 's' && i.g < 8)) { res.drop.push(i.name); continue; } res.bad = i.name; const s = streng.map(t => risiko(t, i.name)); res.allergie = s.some(Boolean); res.unklar = res.allergie && !s.includes('enthält'); return res; }
    else if (!s.ok) {
      if (i.opt) { res.drop.push(i.name); continue; }
      if (i.role === 's' && i.g < 12 && !HARD.has(name)) res.soft.push(name); else res.missing.push(name);
    }
    res.ings.push({ ...i, name, n, g, miss: !s.ok });
    const m = must.find(x => same(x.name, name) || (canon(x.name)?.eq && canon(x.name).eq === canon(name)?.eq));
    if (m && !res.uses.includes(m.name)) res.uses.push(m.name);
  }
  const t = streng.length && imText(streng, [r.title, ...(r.steps || [])], r.ings.map(i => i.name));
  if (t) { res.bad = `etwas mit ${t} (steht im Text, nicht bei den Zutaten)`; res.allergie = true; }
  return res;
}

// ---------- Auswahl ----------
const MOOD = { 'Deftig': 'deftig', 'Leicht': 'leicht', 'Cremig': 'cremig', 'Scharf': 'scharf', 'Knusprig': 'knusprig', 'Frisch': 'frisch', 'Pasta': 'pasta', 'Reis': 'reis', 'Kartoffeln': 'kartoffeln', 'Salat': 'salat', 'Bowl': 'bowl', 'Suppe/Eintopf': 'suppe', 'Auflauf': 'auflauf', 'Curry': 'curry', 'Wraps': 'wraps', 'Pfanne': 'pfanne', 'Ofen': 'ofen', 'Airfryer': 'airfryer', 'Brot & Toast': 'brot', 'Süß': 'suess', 'Italienisch': 'italienisch', 'Asiatisch': 'asiatisch', 'Mexikanisch': 'mexikanisch', 'Bayerisch': 'bayerisch', 'Griechisch': 'griechisch', 'Indisch': 'indisch', 'Türkisch': 'tuerkisch', 'Thai': 'thai', 'Amerikanisch': 'amerikanisch' };
const MAIN = { 'Hähnchen': ['gefluegel'], 'Rind/Hack': ['rind'], 'Schwein': ['schwein'], 'Fisch': ['fisch', 'meeresfruechte'], 'Ei': ['ei'], 'Hülsenfrüchte': ['huelse'], 'Tofu': ['soja'] };
const groupsOf = r => new Set(r.ings.filter(i => i.role === 'p' || i.g >= 40).flatMap(i => canon(i.name)?.groups || []).filter(g => g[0] !== '~'));
const allGroups = r => new Set(r.ings.filter(i => !i.opt).flatMap(i => canon(i.name)?.groups || []));
export function moodHits(r, moods) {
  const g = groupsOf(r);
  return moods.filter(m => MAIN[m] ? MAIN[m].some(x => g.has(x)) : r.tags.includes(MOOD[m]) || r.tags.includes('lust:' + m)).length;
}
export function meetsGoal(r, goal) {
  const t = totals(r.ings), g = allGroups(r), k = t.kcal || 1, has = (...x) => x.some(y => g.has(y));
  switch (goal) {
    case 'vegetarisch': return !has('fleisch', 'fisch', 'meeresfruechte');
    case 'vegan': return !has('fleisch', 'fisch', 'meeresfruechte', 'laktose', 'milch', 'kaese', 'ei') && !r.ings.some(i => i.name === 'Honig');
    case 'kalorienarm': return k / Math.max(1, t.grams) < 1.25 || k < 520;
    case 'high_protein': return t.protein / k * 100 >= 5.8;
    case 'low_carb': return t.carbs * 4 / k < 0.26;
    case 'ballaststoffreich': return t.fiber >= 10;
    case 'vor_dem_training': return t.carbs * 4 / k > 0.48 && t.fat * 9 / k < 0.3;
    case 'nach_dem_training': return t.protein >= 32 && t.carbs >= 50;
    case 'leicht_verdaulich': return r.tags.includes('magen') || (t.fat * 9 / k < 0.3 && !has('huelse', 'scharf') && !r.ings.some(i => /kraut|kohl|lauch|bohnen/i.test(i.name)) && r.tags.includes('leicht'));
    case 'guenstig': return r.tags.includes('guenstig');
    case 'wenig_abwasch': return r.tags.includes('onepot') || r.tags.includes('blech');
    case 'comfort_food': return r.tags.includes('comfort');
  }
  return true;
}
export function deviceOk(r, eq) {
  if (r.tags.includes('mixer') && !eq.includes('Mixer')) return false;
  if (r.tags.includes('ofen') && !eq.includes('Backofen') && !(r.tags.includes('airfryer') && eq.includes('Airfryer'))) return false;
  return true;
}
export const isMeal = (r, meal) => meal === 'Frühstück' ? r.tags.includes('fr') : meal === 'Snack' ? r.tags.includes('sn') : !r.tags.includes('fr') && !r.tags.includes('sn');
const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) / 4294967295; };

// Alle Rezepte (Kochbuch + eigene), eigene Version ersetzt Kochbuch-Eintrag
export function allRecipes(rows, feedback) {
  const good = r => r.is_favorite || r.last_cooked_at || r.source === 'favorit' || feedback.some(f => f.recipe_id === r.id && f.rating >= 4);
  const own = rows.filter(r => r.catalog_key || good(r)).map(fromDb), keys = new Set(own.map(r => r.key));
  const book = BOOK.filter(b => !keys.has(b.key));
  // Kochbuch-Gerichte immer mit aktuellem Text/Mengen, nur Status aus der Datenbank
  return [...book, ...own.map(o => { const b = BOOK.find(x => x.key === o.key); return b ? { ...b, id: o.id, fav: o.fav, last: o.last } : o; })];
}

// c: { people, stock[], must[], moods[], goals[], time, meal, equipment, feedback, cooked, recipes, seed, prep, missing[] }
export function rank(c) {
  const st = stockIndex(c.stock.filter(n => !c.missing?.some(m => same(m, n))));
  const ids = new Set(c.people.map(p => p.id)), moods = c.moods.filter(m => m !== 'Überrasch mich');
  const fb = c.feedback.filter(f => ids.has(f.profile_id));
  const good = {}, bad = {};
  for (const f of fb) for (const i of f.ingredients || []) { const n = canon(i)?.name || i, m = f.rating >= 4 ? good : bad; m[n] = (m[n] || 0) + 1; }
  const likes = c.people.flatMap(p => p.likes), week = c.cooked.filter(x => Date.now() - new Date(x.cooked_at) < 7 * DAY);
  const recent = week.filter(x => Date.now() - new Date(x.cooked_at) < 3 * DAY);
  const cnt = t => week.filter(x => (x.tags || []).includes(t)).length;
  const longPrep = Math.max(0, ...Object.values(c.prep || {}));
  const genuss = c.people.some(p => p.style === 'genuss'), sport = c.people.some(p => p.protein_per_kg >= 1.8);
  const out = [];
  for (const r of c.recipes) {
    if (!isMeal(r, c.meal) || r.min > c.time || !deviceOk(r, c.equipment) || !c.goals.every(g => meetsGoal(r, g))) continue;
    if (longPrep && r.keep < longPrep) continue;
    const hits = moodHits(r, moods);
    if (moods.length && !hits) continue;
    const rf = r.id ? fb.filter(f => f.recipe_id === r.id) : [];
    if (rf.some(f => f.again === 'nein' || f.rating <= 1)) continue;
    const k = check(r, st, c.people, c.must);
    if (k.bad || k.missing.length > 2 || r.min + k.plus > c.time) continue;
    const g = groupsOf(r), t = totals(r.ings);
    let s = hits * 25 - k.soft.length * 3 - k.subs.length;
    for (const m of k.missing) s -= r.ings.find(i => i.name === m)?.role === 'v' ? 18 : 30;
    s += k.uses.reduce((a, n, i) => { const e = c.must.find(x => x.name === n)?.expires; return a + [22, 12, 6][Math.min(i, 2)] + (e && new Date(e) - Date.now() < 2 * DAY ? 10 : 0); }, 0);
    if (rf.length) s += (rf.reduce((a, f) => a + f.rating, 0) / rf.length - 3.5) * 14;
    if (r.fav) s += 14; if (r.src === 'eigen') s += 6;
    const names = new Set(k.ings.map(i => i.name));
    for (const n of names) s += Math.min(8, (good[n] || 0) * 4) - Math.min(16, (bad[n] || 0) * 6);
    s += Math.min(12, likes.filter(l => r.title.toLowerCase().includes(l.toLowerCase()) || r.tags.includes(l.toLowerCase()) || [...names].some(n => same(n, l)) || (/^fleisch$/i.test(l) && g.has('fleisch'))).length * 4);
    const last = r.last ? (Date.now() - new Date(r.last)) / DAY : 99;
    if (last < 6) s -= 70; else if (last < 14) s -= 20;
    if (recent.some(x => x.main && g.has(x.main))) s -= 6;
    if (week.length >= 3) { if (!cnt('m:fisch') && g.has('fisch')) s += 8; if (cnt('m:rind') + cnt('m:schwein') >= 3 && (g.has('rind') || g.has('schwein'))) s -= 14; if (!cnt('m:huelse') && g.has('huelse')) s += 5; }
    if (sport) s += Math.min(14, (t.protein / t.kcal * 100 - 5) * 5);
    if (genuss && (r.tags.includes('comfort') || r.tags.includes('cremig'))) s += 8;
    if (!moods.includes('Süß') && r.tags.includes('suess') && c.meal !== 'Frühstück' && c.meal !== 'Snack') s -= 45;
    if (r.min >= 90) s -= 8;
    s += hash(r.key + c.seed) * 14;
    out.push({ r: { ...r, min: r.min + k.plus, ings: k.ings, orig: r.ings }, k, s }); // orig: damit Rezept und Kochmodus sagen können, was ersetzt oder weggelassen ist
  }
  out.sort((a, b) => b.s - a.s);
  // Abwechslung: gleiche Hauptzutat oder gleicher Typ direkt hintereinander wird nach hinten geschoben
  const list = [], pool = out.slice();
  const type = r => ['pasta', 'reis', 'kartoffeln', 'suppe', 'wraps', 'salat', 'brot'].find(t => r.tags.includes(t)) || '-';
  const main = r => ['fisch', 'meeresfruechte', 'gefluegel', 'rind', 'schwein', 'huelse', 'ei'].find(x => groupsOf(r).has(x)) || '-';
  while (pool.length) {
    const prev = list.slice(-3);
    let bi = 0, bs = -1e9;
    pool.slice(0, 25).forEach((x, i) => { const v = x.s - prev.filter(p => type(p.r) === type(x.r)).length * 9 - prev.filter(p => main(p.r) === main(x.r)).length * 9; if (v > bs) { bs = v; bi = i; } });
    list.push(pool.splice(bi, 1)[0]);
  }
  return list;
}
// Tags für die Wochenbilanz beim Kochen
export const cookedTags = r => [...r.tags.filter(t => !t.startsWith('lust:')), ...[...groupsOf(r)].map(g => 'm:' + g), ...(r.ings.filter(i => i.role === 'v').reduce((a, i) => a + i.g, 0) >= 180 ? ['gemuesereich'] : [])];

// ---------- Eiweiß-Tipp ----------
const BOOST = [['Magerquark', 250, 'als Nachtisch, z. B. mit Beeren'], ['Skyr', 250, 'als Nachtisch'], ['Hüttenkäse', 200, 'dazu'], ['Eier', 110, 'hart gekocht dazu'], ['Thunfisch Dose', 140, 'dazu']];
export function boost(per, stockNames, person) {
  const gap = per.target.protein - per.protein;
  if (gap < 12) return null;
  const st = stockIndex(stockNames);
  const b = BOOST.find(([n]) => st.foods.has(canon(n)) && !person.dislikes.some(t => blocks(t, n)) && !person.intolerances.some(t => risiko(t, n)));
  return b ? { name: b[0], g: b[1], how: b[2], protein: Math.round(canon(b[0]).n[1] * b[1] / 100) } : null;
}

// ---------- Lernen ----------
const REASON = { zu_scharf: 'empfand es zu scharf', zu_fade: 'fand es zu fade', zu_salzig: 'fand es zu salzig', zu_trocken: 'fand es zu trocken', konsistenz: 'mochte die Konsistenz nicht', zu_schwer: 'fand es zu schwer/fettig', zu_aufwendig: 'fand es zu aufwendig' };
export function learned(feedback, profileId, recipes = []) {
  const fb = feedback.filter(f => f.profile_id === profileId), reasons = {}, bad = {}, good = {}, out = [];
  for (const f of fb) {
    for (const r of f.reasons || []) reasons[r] = (reasons[r] || 0) + 1;
    for (const i of f.ingredients || []) { const m = f.rating >= 4 ? good : bad; m[i] = (m[i] || 0) + 1; }
  }
  for (const [r, n] of Object.entries(reasons)) if (REASON[r]) out.push(`${REASON[r]} (${n}×)`);
  for (const [i, n] of Object.entries(bad)) out.push(`mag ${i} eher nicht (${n}×)`);
  for (const [i, n] of Object.entries(good)) out.push(`mag ${i} besonders (${n}×)`);
  const t = ok => [...new Set(fb.filter(ok).map(f => recipes.find(r => r.id === f.recipe_id)?.title).filter(Boolean))].slice(0, 8).join('; ');
  const top = t(f => f.rating >= 4), flop = t(f => f.rating <= 2);
  if (top) out.push('mochte: ' + top);
  if (flop) out.push('mochte nicht: ' + flop);
  return out;
}
export function weekNotes(cooked) {
  const w = cooked.filter(c => Date.now() - new Date(c.cooked_at) < 7 * DAY), n = t => w.filter(c => (c.tags || []).includes(t)).length, out = [];
  if (w.length >= 3 && n('gemuesereich') < w.length / 2) out.push('Diese Woche gab es eher wenig Gemüse.');
  if (w.length >= 4 && !n('m:fisch') && !n('fisch')) out.push('Seit einer Woche kein Fisch.');
  if (n('m:rind') + n('m:schwein') + n('rotes_fleisch') >= 3) out.push('Schon mehrmals rotes Fleisch, heute gern etwas anderes.');
  return out;
}

// ---------- BLS-Suche für Zutaten außerhalb der Stammdaten ----------
const nz = s => s.toLowerCase().replace(/ß/g, 'ss').replace(/[^a-zäöü0-9]/g, '');
const PROC = /trocken|pulver|instant|chips|konserve|getrocknet|frittiert|paniert|zubereitet|gegart|gekocht|gebraten|gebacken|gedünstet|geschmort|mariniert|salat|suppe|sauce|füllung|kuchen|mit /i;
export function blsFind(name, db) {
  const raw = nz(name.replace(/\(.*?\)/g, '').replace(/\broh\b/i, ''));
  const vars = [raw, raw.replace(/(en|n|s|e)$/, '')].filter(v => v.length >= 4);
  let best = null, bs = -10;
  for (const e of db) {
    const k = nz(e[0]); if (!vars.some(v => k.startsWith(v))) continue;
    const s = (vars.includes(nz(e[0].split(/[ ,]/)[0])) ? 50 : 0) + (/\broh\b/.test(e[0]) ? 30 : 0) - (PROC.test(e[0]) ? 40 : 0) - k.length * 0.5;
    if (s > bs) { bs = s; best = e; }
  }
  return best;
}
// Selbst getippte Zutat: „200 g Nudeln“, „2 Eier“, „1 EL Öl“, „½ Bund Petersilie“ → { name, grams }
const BRUCH = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 };
export function zeile(t) {
  const m = String(t).trim().replace(/^[-•*]\s*/, '').replace(/(\d)\s*([½¼¾⅓⅔])/, (_, a, b) => String(+a + BRUCH[b])).replace(/[½¼¾⅓⅔]/, x => String(BRUCH[x])).replace(/^(\d+)\/(\d+)/, (_, a, b) => String(a / b)).replace(/^(\d+(?:[.,]\d+)?)\s*(?:-|–|bis)\s*\d+(?:[.,]\d+)?/, '$1')
    .match(/^(?:ca\.?\s*|etwa\s+)?(?:(\d+(?:[.,]\d+)?)\s*)?(?:(kg|g|ml|cl|l|liter|gramm|el|tl|essl\S*|teel\S*|prisen?|dosen?|stücke?|stk\.?|zehen?|scheiben?|bund|becher|päckchen|pck\.?|tassen?|kugeln?|stangen?|handvoll)\b\.?\s*)?(.+)$/i);
  if (!m) return null;
  const name = m[3].trim(), f = canon(name), q = m[1] ? +m[1].replace(',', '.') : 1, u = (m[2] || '').toLowerCase(), stk = f?.per > 0 ? f.per : 100;
  const g = /^(g|gramm|ml)$/.test(u) ? q : /^(kg|l|liter)$/.test(u) ? q * 1000 : u === 'cl' ? q * 10 : /^(el|essl)/.test(u) ? q * (f?.label === 'EL' ? f.per : f?.label === 'TL' ? f.per * 3 : 12) : /^(tl|teel)/.test(u) ? q * (f?.label === 'TL' ? f.per : f?.label === 'EL' ? f.per / 3 : 4) : /^pris/.test(u) ? q : /^bund/.test(u) ? q * 30 : /^becher/.test(u) ? q * 200 : /^tasse/.test(u) ? q * 200 : /^(päck|pck)/.test(u) ? q * (f?.cat === 'wuerz' ? 10 : 200) : /^dose/.test(u) && !f?.per ? q * 240 : /^handv/.test(u) ? q * 30 : !m[1] && !u && f && ['wuerz', 'kraeuter', 'basis'].includes(f.cat) ? (f.per || 1) : q * stk;
  return name.length > 1 ? { name: name.slice(0, 60), grams: Math.round(g * 10) / 10 } : null;
}
// KI-/Import-Rezept → einheitliche Form (Mengen/servings), Nährwerte: Stammdaten → BLS → Angabe der KI
export function normalize(d, db, src) {
  const div = Math.max(1, d.servings || 2);
  const ings = d.ingredients.filter(i => i.grams > 0 && !/^wasser$/i.test(i.name)).map(i => {
    const est = fix(String(i.n100 || '').split('/')); while (est.length < 5) est.push(0);
    let n = canon(i.name)?.n;
    if (!n) { const e = db && blsFind(i.name, db), r = e && est[0] > 20 ? e[1] / est[0] : 1; n = e && r < 2 && r > 0.5 ? e.slice(1) : est; }
    return { name: exact(i.name)?.name || i.name, g: i.grams / div, role: i.role || guessRole(i.name, n), opt: !!i.optional, n };
  });
  return { key: 'neu-' + Math.random().toString(36).slice(2), title: d.title, emoji: d.emoji || '🍽️', min: d.time_min || 30, tags: d.tags || [], keep: haltbar(d.keep_days, ings), src, why: d.why || '', steps: d.steps, ings };
}

// Angaben vom Server (p) und von diesem Gerät (l) zusammenführen. „p.lokal“ heißt: Der Server kennt die Allergien nicht vollständig.
// Allergien werden im Zweifel vereinigt, nie still weggelassen. ich: eigenes Konto, server: Server ist für mich maßgeblich
export function mische(p, l, ich, server) {
  const fremd = !!p.user_id && p.user_id !== ich, fehlt = !!p.lokal && (!l || fremd || !!l.fehlt);
  if (!l) return fehlt ? { ...p, fehlt } : p;
  const { fehlt: _, ...x } = l, gilt = !p.lokal && (fremd || server), alle = [...new Set([...(p.intolerances || []), ...(x.intolerances || [])])];
  return { ...p, ...(gilt ? {} : x), intolerances: p.lokal && !fremd ? x.intolerances || p.intolerances : alle, ...(gilt ? {} : { hier: true }), ...(fehlt ? { fehlt } : {}) };
}
// Gelten die Allergien nach dem Speichern als bekannt? Nicht, wenn sie gar nicht im Formular standen oder unbekannt waren und leer geblieben sind.
export const geklaert = (alt, neu, ich) => Array.isArray(neu.intolerances) && !(alt?.fehlt && !neu.intolerances.length && !(ich && alt.user_id === ich)); // über sich selbst darf man „keine“ sagen
