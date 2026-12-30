import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canon, inStock, stockIndex, blocks, amount, roundGrams, inStep } from '../public/js/foods.js';
import { BOOK, rank, plate, check, mealTarget, totals, fromDb, toDb, allRecipes, normalize, boost, meetsGoal, nextSatiety } from '../public/js/logic.js';

const G = { id: 'g', name: 'G', sex: 'm', birth_year: 2002, height_cm: 187, weight_kg: 80, activity: 1.7, goal: 'aufbau', style: 'ausgewogen', protein_per_kg: 2.2, meal_share: 0.4, satiety: 1.3, intolerances: [], dislikes: ['Oliven', 'Pilze', 'Schafskäse', 'Ziegenkäse'], likes: ['Cheddar', 'Pizza', 'Döner', 'Fleisch', 'Scampi', 'Käse', 'Eier'] };
const F = { ...G, id: 'f', name: 'F', sex: 'w', height_cm: 165, weight_kg: 58, activity: 1.45, goal: 'halten', style: 'genuss', protein_per_kg: 1.2, satiety: 0.85, dislikes: [], likes: ['Sahne'] };
const STOCK = 'Kidneybohnen,Brühe,Nudeln,Spaghetti,Reis,Kartoffeln,Süßkartoffeln,Couscous,Bulgur,Quinoa,Haferflocken,Semmelbrösel,Mehl,Gnocchi,Vollkornbrot,Toast,Wraps,Zwiebeln,Knoblauch,Karotten,Paprika,Zucchini,Brokkoli,Spinat,Tomaten,Gurke,Salat,Ingwer,Zitronen,Äpfel,Bananen,Beeren TK,TK-Gemüse,TK-Spinat,TK-Pommes,TK-Hähnchen,TK-Lachs,Eier,Hähnchenbrust,Hackfleisch,Putenbrust,Thunfisch Dose,Lachs,Milch,Butter,Magerquark,Griechischer Joghurt,Hüttenkäse,Frischkäse,Schmand,Käse gerieben,Mozzarella,Parmesan,Passierte Tomaten,Dosentomaten,Tomatenmark,Mais,Essiggurken,Pesto,Kokosmilch,Kichererbsen,Sojasoße,Senf,Ketchup,Honig,Essig,Olivenöl,Rapsöl,Paprikapulver,Curry,Oregano,Chiliflocken,Italienische Kräuter,Erdnussbutter,Zimt,Sriracha'.split(',');
const ctx = x => ({ people: [G], stock: STOCK, must: [], moods: [], goals: [], time: 60, meal: 'Abend', equipment: ['Herd', 'Backofen', 'Airfryer', 'Mixer'], feedback: [], cooked: [], recipes: BOOK, seed: '1', prep: {}, ...x });

test('Namen: ähnliche Wörter werden nicht verwechselt', () => {
  assert.equal(canon('Paprika edelsüß').name, 'Paprikapulver'); assert.equal(canon('Hackfleisch gemischt roh').name, 'Hackfleisch');
  assert.equal(canon('Kartoffeln festkochend roh').name, 'Kartoffeln'); assert.equal(canon('Hähnchenbrust roh').name, 'Hähnchenbrust');
  assert.notEqual(canon('Buttermilch')?.name, 'Butter'); assert.equal(canon('Scampi').name, 'Garnelen'); assert.equal(canon('Zwiebel').name, 'Zwiebeln');
  const st = stockIndex(['Paprika', 'Reis', 'Butter']);
  for (const n of ['Paprikapulver', 'Reisnudeln', 'Milch', 'Eier']) assert.equal(inStock(n, st).ok, false, n);
  for (const s of STOCK) assert.ok(canon(s), s);
});
test('Vorrat: gleichwertiger Ersatz', () => { assert.equal(inStock('Gouda', stockIndex(['Cheddar'])).via.name, 'Cheddar'); });
test('Abneigungen: Oliven sperren nicht Olivenöl', () => {
  assert.equal(blocks('Oliven', 'Olivenöl'), false); assert.ok(blocks('Oliven', 'Oliven')); assert.ok(blocks('Pilze', 'Champignons'));
  assert.ok(blocks('Schafskäse', 'Feta')); assert.ok(blocks('Laktose', 'Sahne')); assert.ok(blocks('Zwiebeln', 'Rote Zwiebeln')); assert.equal(blocks('Ei', 'Reis'), false); assert.ok(blocks('Nüsse', 'Erdnussbutter'));
});
test('Mengen lesbar', () => {
  assert.deepEqual(amount('Eier', 110), { a: '2', b: '110 g' }); assert.equal(amount('Zwiebeln', 135).a, '1½'); assert.equal(amount('Öl', 10).a, '1 EL'); assert.equal(amount('Knoblauch', 8).a, '2 Zehen');
  assert.equal(amount('Oregano', 1).a, '1 TL'); assert.equal(amount('Salz', 1).a, '1 Prise'); assert.equal(roundGrams('Eier', 90), 110); assert.equal(amount('Hackfleisch', 283).a, '280 g');
  for (const r of BOOK) for (const i of plate(r, [G, F]).ings) { const a = amount(i.name, i.g).a; assert.ok(a && !/NaN|undefined|^0/.test(a), `${r.title} ${i.name} ${i.g} → ${a}`); }
});
test('Jedes Gericht: tragende Zutaten kommen in den Schritten vor', () => {
  const all = { v: /gemüse|zutat|alles|füllen|belegen|salat|soße/i, c: /brot|teig|nudel|platten|brötchen|wrap/i, p: /fleisch|fisch|alles|käse|steak|würst|patties|pflanzerl/i, f: /soße|käse|alles|fett/i };
  const miss = [];
  for (const r of BOOK) { const t = r.steps.join(' '), hit = new Set(inStep(t, r.ings.map(i => i.name))); for (const i of r.ings) if (!i.opt && i.role !== 's' && i.g >= 40 && !hit.has(i.name) && !all[i.role].test(t)) miss.push(`${r.title}: ${i.name}`); }
  assert.deepEqual(miss, []);
});
test('Portionen: machbar und erkennbar', () => {
  assert.ok(mealTarget(G).kcal <= 1100);
  for (const r of BOOK.filter(r => !r.tags.includes('sn') && !r.tags.includes('fr'))) {
    const c = plate(r, [G]); assert.ok(c.per[0].kcal > 700 && c.per[0].kcal < 1350, `${r.title} ${c.per[0].kcal}`); assert.ok(c.per[0].grams < (r.tags.includes('suppe') ? 2100 : 1700), `${r.title} ${c.per[0].grams} g`);
    const both = plate(r, [G, F]); assert.ok(both.per[0].kcal > both.per[1].kcal); assert.ok(Math.abs(both.per[0].share + both.per[1].share - 1) < 0.01);
  }
  const p = plate(BOOK[0], [G], { prep: { g: 2 } }), one = plate(BOOK[0], [G]); assert.ok(p.total.kcal > one.total.kcal * 2.6);
});
test('Vorschläge aus dem echten Vorrat', () => {
  const l = rank(ctx()); assert.ok(l.length >= 25, 'nur ' + l.length); assert.ok(l.slice(0, 6).every(x => !x.k.missing.length), 'oben muss alles da sein');
  for (const x of l) for (const i of x.r.ings) assert.ok(!G.dislikes.some(d => blocks(d, i.name)), x.r.title + ' ' + i.name);
  assert.ok(new Set(l.slice(0, 5).map(x => x.r.key)).size === 5);
});
test('Muss weg: bevorzugt, aber nicht erzwungen', () => {
  const l = rank(ctx({ stock: [...STOCK, 'Schinken', 'Cheddar'], must: [{ name: 'Schinken' }, { name: 'Cheddar' }] }));
  assert.ok(l.slice(0, 5).filter(x => x.k.uses.length).length >= 2); assert.ok(l.some(x => !x.k.uses.length));
});
test('Filter: Lust, Zeit, Ziel, Geräte, Mahlzeit, Meal Prep', () => {
  assert.ok(rank(ctx({ moods: ['Pasta'] })).every(x => x.r.tags.includes('pasta'))); assert.ok(rank(ctx({ time: 20 })).every(x => x.r.min <= 20));
  assert.ok(rank(ctx({ goals: ['vegetarisch'] })).every(x => meetsGoal(x.r, 'vegetarisch'))); assert.ok(rank(ctx({ equipment: ['Herd'] })).every(x => !x.r.tags.includes('ofen')));
  assert.ok(rank(ctx({ meal: 'Frühstück' })).length >= 6); assert.ok(rank(ctx({ meal: 'Snack' })).length >= 4); assert.ok(rank(ctx({ prep: { g: 3 } })).every(x => x.r.keep >= 3));
});
test('Bewertungen und Verlauf wirken', () => {
  const top = rank(ctx())[0].r, own = [{ ...toDb(top), id: 'x', is_favorite: false, last_cooked_at: new Date().toISOString() }];
  const rs = allRecipes(own, []); assert.equal(rs.filter(r => r.key === top.key).length, 1); assert.notEqual(rank(ctx({ recipes: rs }))[0].r.key, top.key);
  assert.ok(!rank(ctx({ recipes: rs, feedback: [{ recipe_id: 'x', profile_id: 'g', rating: 2, again: 'nein', ingredients: [], reasons: [] }] })).some(x => x.r.key === top.key));
  assert.equal(allRecipes([{ id: 'alt', title: 'Nie gekocht', source: 'ki', ingredients: [], steps: [], tags: [] }], []).some(r => r.id === 'alt'), false);
});
test('Speichern und Laden ist verlustfrei', () => { const r = BOOK[3], b = fromDb({ ...toDb(r), id: '1' }); assert.ok(Math.abs(totals(b.ings).kcal - totals(r.ings).kcal) < 2); });
test('Import wird auf eine Portion umgerechnet', () => { const r = normalize({ title: 'X', servings: 4, steps: ['a'], ingredients: [{ name: 'Hackfleisch gemischt', grams: 500 }, { name: 'Fantasiewurzel', grams: 100, n100: '50/1/0/10' }] }, null, 'eigen'); assert.equal(r.ings[0].g, 125); assert.equal(r.ings[1].n[0], 50); });
test('Eiweiß-Tipp und Sättigung', () => { assert.ok(boost({ target: { protein: 80 }, protein: 50 }, ['Magerquark'], G)); assert.equal(boost({ target: { protein: 60 }, protein: 55 }, ['Magerquark'], G), null); assert.equal(nextSatiety(1.3, -1), 1.39); });

test('Kochmodus: jede Zutat taucht in genau einem passenden Schritt oder dort auf, wo sie genannt wird', async () => {
  const { stepIngs } = await import('../public/js/foods.js'), { BOOK } = await import('../public/js/logic.js');
  for (const r of BOOK) { const n = r.ings.map(i => i.name), s = stepIngs(r.steps, n).flat(); for (const x of n) assert.ok(s.includes(x), `${r.title}: ${x}`); }
});
test('Garhinweis bei Geflügel und Hack, sonst nicht', async () => {
  const { doneHint } = await import('../public/js/foods.js');
  assert.match(doneHint(['Hähnchenbrust', 'Reis']), /Geflügel/); assert.match(doneHint(['Rinderhack']), /Hackfleisch/); assert.equal(doneHint(['Lachs', 'Nudeln']), '');
});
test('Kochbuch deckt auch die kleinen Wünsche ab', async () => {
  const { BOOK, meetsGoal } = await import('../public/js/logic.js'), M = BOOK.filter(r => !r.tags.includes('fr') && !r.tags.includes('sn'));
  for (const [g, n] of [['low_carb', 25], ['vegan', 22], ['leicht_verdaulich', 10]]) assert.ok(M.filter(r => meetsGoal(r, g)).length >= n, g);
  assert.ok(M.filter(r => r.min <= 15).length >= 22, 'schnelle Gerichte');
});

test('kein Abnehmziel für Minderjährige und Untergewichtige (mager)', async () => {
  const { mealTarget } = await import('../public/js/logic.js'), y = new Date().getFullYear();
  const p = { sex: 'w', birth_year: y - 30, height_cm: 170, weight_kg: 65, activity: 1.4, meal_share: 0.4, protein_per_kg: 1.6, satiety: 1 };
  const k = (o, goal) => mealTarget({ ...p, ...o, goal }).kcal;
  assert.ok(k({}, 'abnehmen') < k({}, 'halten'));
  for (const o of [{ birth_year: y - 15 }, { weight_kg: 50 }]) assert.equal(k(o, 'abnehmen'), k(o, 'halten'));
});

test('Allergien: freie Angaben wirken, versteckte Zutaten sind gesperrt', async () => {
  const { allergens, knows, canon, FOODS } = await import('../public/js/foods.js');
  const paare = { 'Nussallergie': 'Nüsse', 'Haselnüsse': 'Pesto', 'Erdnussallergie': 'Erdnussbutter', 'glutenfrei': 'Nudeln', 'Glutenunverträglichkeit': 'Sojasoße', 'Lactose': 'Milch', 'laktosefrei': 'Sahne', 'Kuhmilcheiweiß': 'Skyr', 'Eiallergie': 'Mayonnaise', 'Hühnereiweiß': 'Eier', 'Krebstiere': 'Garnelen', 'Schalenfrüchte': 'Müsli', 'Sellerie': 'Brühe', 'Senf': 'Curry', 'Soja': 'Schokolade', 'Sulfite': 'Weißwein', 'Tomate': 'Tomatenmark', 'Tomaten': 'Ketchup', 'kein Schwein': 'Speck', 'halal': 'Schinken', 'Fischallergie': 'Currypaste' };
  for (const [t, z] of Object.entries(paare)) assert.ok(blocks(t, z, true), `${t} muss ${z} sperren`);
  for (const [t, z] of [['Nüsse', 'Kokosmilch'], ['Nüsse', 'Muskat'], ['Ei', 'Reis'], ['Weizen', 'Reis'], ['Fisch', 'Hähnchenbrust']]) assert.equal(blocks(t, z, true), false, `${t} ${z}`);
  assert.ok(blocks('Nüsse', 'Cashewmus', true)); assert.ok(blocks('Laktose', 'Buttermilch', true)); assert.equal(blocks('Laktose', 'Hafermilch', true), false); assert.ok(blocks('Gluten', 'Hafermilch', true));
  assert.equal(blocks('Sellerie', 'Brühe'), false); // bloße Abneigung sperrt keine Fertigprodukte
  for (const t of ['Histamin', 'Fruktose']) assert.equal(knows(t), false); assert.ok(knows('Nussallergie'));
  // Kein Vorschlag mit gesperrter Gruppe, für alle Hauptallergene
  for (const t of ['Gluten', 'Laktose', 'Nüsse', 'Erdnüsse', 'Ei', 'Soja', 'Fisch', 'Krebstiere', 'Sellerie', 'Senf', 'Sesam', 'Sulfite']) {
    const g = allergens(t), p = { ...G, dislikes: [], intolerances: [t] }; assert.ok(g.length, t);
    for (const x of rank(ctx({ people: [p], stock: FOODS.map(f => f.name) }))) for (const i of x.r.ings) assert.ok(!(canon(i.name).groups.some(y => g.includes(y.replace('~', '')))), `${t}: ${x.r.title} mit ${i.name}`);
  }
});
test('Ersatz, den jemand nicht essen darf, zählt nicht als vorhanden', () => {
  const r = BOOK.find(r => r.ings.some(i => i.name === 'Quinoa')) || { ings: [{ name: 'Quinoa', g: 80, role: 'c', n: [355, 14, 6, 58, 7] }] };
  assert.ok(check({ ...r, ings: r.ings.filter(i => i.name === 'Quinoa') }, stockIndex(['Bulgur']), [{ ...G, dislikes: [], intolerances: ['Gluten'] }]).missing.includes('Quinoa'));
});
test('Schritte nennen kein Allergen, das nicht in der Zutatenliste steht', async () => {
  const { FOODS, canon } = await import('../public/js/foods.js'), out = [], EU = ['gluten', 'laktose', 'nuss', 'erdnuss', 'ei', 'soja', 'fisch', 'meeresfruechte', 'sellerie', 'senf', 'sesam', 'sulfite'];
  const w = FOODS.filter(f => f.groups.some(g => EU.includes(g))).flatMap(f => [f.name, ...f.alias].filter(a => a.length > 4).map(a => [new RegExp('(^|[^a-zäöüß])' + a.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![a-zäöüß])'), f]));
  for (const r of BOOK) { const have = new Set(r.ings.flatMap(i => canon(i.name).groups)); r.steps.forEach(s => w.forEach(([re, f]) => { if (re.test(s.toLowerCase()) && !f.groups.every(g => have.has(g) || !EU.includes(g))) out.push(`${r.title}: ${f.name}`); })); }
  assert.deepEqual([...new Set(out)], []);
});
test('Haltbarkeit: Fisch 1, Reis 2, sonst höchstens 3 Tage, auch bei KI-Rezepten', async () => {
  const { haltbar, normalize } = await import('../public/js/logic.js');
  for (const r of BOOK) { const n = r.ings.map(i => i.name).join(); assert.ok(r.keep <= (/lachs|fisch|garnele|forelle/i.test(n) ? 1 : /(^|,)reis(,|$)/i.test(n) ? 2 : 3), r.title); }
  assert.equal(haltbar(4, [{ name: 'Basmatireis' }]), 2); assert.equal(haltbar(4, [{ name: 'Reisessig' }]), 3); assert.equal(haltbar(null, []), 0);
  assert.equal(normalize({ title: 'x', servings: 2, keep_days: 4, steps: [], ingredients: [{ name: 'Garnelen', grams: 300, role: 'p' }] }, null, 'ki').keep, 1);
});

test('Allergien: Unbekanntes ist gesperrt, bekannte Fertigprodukte werden benannt', async () => {
  const { risiko, imText } = await import('../public/js/foods.js'), { check: ck } = await import('../public/js/logic.js');
  const enthaelt = { Laktose: ['Mascarpone', 'Ricotta', 'Tiramisu Mascarpone', 'Tzatziki', 'Ghee', 'Rahmspinat Sahne', 'Nudeln mit Mascarpone', 'Crème double', 'Vollmilchschokolade', 'Kefir'], Fisch: ['Sardellen', 'Sardellenpaste', 'Worcestersoße', 'Surimi', 'Matjes', 'Makrele', 'Fischsoße', 'Thunfischsalat'], 'Erdnüsse': ['Satésoße', 'Sate-Spieße', 'Erdnussöl', 'Erdnussflips'],
    Krebstiere: ['Krabben', 'Garnelenpaste', 'Flusskrebse', 'Languste', 'Surimi', 'Brot mit Krabben'], Gluten: ['Seitan', 'Ramen', 'Bier', 'Panko', 'Grünkern', 'Knäckebrot', 'Gyozateig', 'Dinkelmehl', 'Teriyakisoße', 'Malz', 'Filoteig'], Ei: ['Aioli', 'Remoulade', 'Hollandaise', 'Eierlikör', 'Eigelb', 'Mayonnaise light'], Sesam: ['Hummus', 'Tahini', 'Halva', 'Zaatar'], Soja: ['Miso', 'Misopaste', 'Tempeh', 'Hoisinsoße', 'Tamari'], 'Nüsse': ['Marzipan', 'Nutella', 'Pistazien', 'Mandelblättchen', 'Käse (mit Walnüssen)', 'Pesto Genovese'], Sellerie: ['Suppengrün', 'Fond', 'Bouillon'], Senf: ['Remoulade', 'Vinaigrette'], Sulfite: ['Rotwein', 'Trockenobst'], Lupine: ['Lupinenmehl'] };
  for (const [t, l] of Object.entries(enthaelt)) for (const z of l) assert.ok(risiko(t, z), `${t}: ${z} ging durch`);
  for (const z of ['Gewürzmischung Spezial', 'Zauberpulver', 'Nudeln Fantasia', 'Fertigsoße']) for (const t of Object.keys(enthaelt)) assert.ok(risiko(t, z), `${t}: ${z} ist unbekannt und muss gesperrt sein`);
  for (const [t, z] of [['Gluten', 'Reis'], ['Laktose', 'Hähnchenbrust'], ['Nüsse', 'Pak Choi'], ['Ei', 'Zwiebeln (rot)'.replace(' (rot)', '')], ['Gluten', 'Buchweizen'], ['Laktose', 'Kokosöl'], ['Fisch', 'Paprika, gewürfelt']]) assert.equal(risiko(t, z), '', `${t}: ${z}`);
  const n = [100, 5, 5, 5, 1], rez = (name, steps = []) => ({ title: 'Test', steps, ings: [{ name: 'Reis', g: 80, role: 'c', n }, { name, g: 50, role: 'f', n }] }), wer = t => [{ intolerances: [t], dislikes: [] }], leer = stockIndex([]);
  assert.equal(ck(rez('Mascarpone'), leer, wer('Laktose')).unklar, false); assert.equal(ck(rez('Zauberpulver'), leer, wer('Laktose')).unklar, true);
  assert.equal(ck(rez('Zauberpulver'), leer, [{ intolerances: [], dislikes: ['Pilze'] }]).bad, null); // ohne Allergie bleibt Unbekanntes erlaubt
  assert.ok(ck(rez('Zucchini', ['Mit gehackten Erdnüssen bestreuen.']), leer, wer('Erdnüsse')).bad); assert.equal(imText(['Laktose'], ['Reis kochen.'], ['Reis']), '');
  // Fremde Namen dürfen beim Einlesen nicht auf ein harmloses Grundwort gekürzt werden
  const { normalize: nz } = await import('../public/js/logic.js'); assert.equal(nz({ title: 'x', servings: 1, steps: [], ingredients: [{ name: 'Brot mit Krabben', grams: 90 }] }, null, 'ki').ings[0].name, 'Brot mit Krabben');
  // Im Kochbuch steht in keinem Schritt ein Allergen, das in der Zutatenliste fehlt
  for (const t of ['Gluten', 'Laktose', 'Nüsse', 'Erdnüsse', 'Ei', 'Soja', 'Fisch', 'Krebstiere', 'Sellerie', 'Senf']) for (const r of BOOK) { const bad = ck(r, leer, wer(t)).bad; assert.ok(!/steht im Text/.test(bad || ''), `${t}: ${r.title}: ${bad}`); assert.ok(!ck(r, leer, wer(t)).unklar, r.title); }
});

// K1: Prüfliste mit über 300 Paaren aus tools/allergie.txt, dazu alle Wege, auf denen ein Gericht in die App kommt
const fs = await import('node:fs'), F1 = await import('../public/js/foods.js');
const LISTE = fs.readFileSync(new URL('./allergie.txt', import.meta.url), 'utf8').split('\n').filter(l => l && l[0] !== '#').map(l => { const i = l.indexOf(':'); return [l.slice(0, i), l.slice(i + 1).split(',').map(x => x.trim()).filter(Boolean)]; });
test('Allergie-Prüfliste: alle 14 Allergene, nichts rutscht durch', () => {
  const paare = LISTE.flatMap(([a, z]) => z.map(x => [a, x])), durch = paare.filter(([a, z]) => !F1.risiko(a, z));
  assert.ok(LISTE.length >= 15 && paare.length >= 300, `nur ${paare.length}`); assert.deepEqual(durch, []);
  // bekannte Namen heißen „enthält“, nicht bloß „unklar“
  const unklar = paare.filter(([a, z]) => F1.risiko(a, z) === 'unklar'); assert.ok(unklar.length / paare.length < 0.05, JSON.stringify(unklar));
});
test('Allergie: verschiedene Schreibweisen der Angabe selbst', () => {
  for (const [z, l] of Object.entries({ Sahne: ['Laktose', 'laktoseintolerant', 'Lactose', 'Laktoseintoleranz', 'Milch', 'Milchallergie', 'Kuhmilcheiweiß', 'Milcheiweiß', 'keine Milchprodukte', 'Casein', 'dairy', 'vegan'], Nudeln: ['Gluten', 'glutenfrei', 'Zöliakie', 'Zoeliakie', 'Weizenallergie', 'Weizen', 'Sprue', 'coeliac', 'Glutenunverträglichkeit', 'Glutten'], Garnelen: ['Krebstiere', 'Schalentiere', 'Krustentiere', 'Meeresfrüchte', 'Shrimps', 'shellfish'], Eier: ['Ei', 'Eier', 'Hühnerei', 'Hühnereiweiß', 'eggs', 'Eiallergie'], 'Erdnussbutter': ['Erdnuss', 'Erdnüsse', 'Erdnußallergie', 'Nüsse', 'Nussallergie', 'Schalenfrüchte', 'peanuts'], Lachs: ['Fisch', 'Fischallergie', 'fish'], Tofu: ['Soja', 'Sojaallergie', 'Soya', 'soy'], Sellerie: ['Sellerie', 'Selerie', 'celery'], Senf: ['Senf', 'mustard', 'Senfallergie'], Sesam: ['Sesam', 'sesame'], Rosinen: ['Sulfite', 'Sulfit', 'Schwefeldioxid'], Bratwurst: ['Schweinefleisch', 'halal', 'vegetarisch'] }))
    for (const t of l) { assert.ok(F1.risiko(t, z), `${t}: ${z}`); assert.ok(F1.knows(t), t); }
});
test('Allergie: Harmloses bleibt erlaubt', () => {
  for (const [t, l] of Object.entries({ Milch: ['Kokosmilch', 'Sojadrink', 'Reis', 'Hähnchenbrust', 'Olivenöl', 'Milchreis'], Laktose: ['Laktosefreie Milch', 'laktosefreie Sahne', 'Lactosefreier Joghurt', 'Kokosmilch', 'Kartoffeln'], Gluten: ['Glutenfreie Nudeln', 'Reis', 'Quinoa', 'Polenta', 'Speisestärke', 'Glutenfreie Sojasoße', 'Buchweizen', 'Kartoffeln'], Nüsse: ['Muskat', 'Kokosmilch', 'Kürbis', 'Sonnenblumenkerne'], Ei: ['Reis', 'Nudeln'], Fisch: ['Hähnchenbrust', 'Garnelen'], Sellerie: ['Karotten', 'Brühe ohne Allergene'] })) for (const z of l) assert.equal(F1.risiko(t, z), '', `${t}: ${z}`);
});
const A15 = ['Gluten', 'Krebstiere', 'Ei', 'Fisch', 'Erdnüsse', 'Soja', 'Milch', 'Laktose', 'Nüsse', 'Sellerie', 'Senf', 'Sesam', 'Sulfite', 'Lupine', 'Weichtiere'], wen = (...t) => [{ ...G, dislikes: [], intolerances: t }];
test('Allergie: alle Wege (Kochbuch, Auswahl, Ersatz, KI, Einlesen, Freunde, eigene, Wochenplan)', () => {
  const st = stockIndex(STOCK);
  for (const t of A15) {
    for (const r of BOOK) { const k = check(r, st, wen(t)); if (!k.bad) for (const i of k.ings) assert.equal(F1.risiko(t, i.name), '', `${t}: ${r.title}: ${i.name}`); }
    for (const x of rank(ctx({ people: wen(t), time: 180 }))) for (const i of x.r.ings) assert.equal(F1.risiko(t, i.name), '', `Auswahl ${t}: ${x.r.title}: ${i.name}`);
  }
  const roh = { title: 'Pfanne', servings: 2, time_min: 20, steps: ['Alles braten.'], ingredients: [{ name: 'Reis', grams: 160 }, { name: 'Satésoße', grams: 60 }] };
  for (const src of ['ki', 'eigen']) { const n = normalize(roh, null, src); assert.ok(check(n, st, wen('Erdnüsse')).bad, src); const z = fromDb({ ...toDb(n), id: '1' }); assert.ok(check(z, st, wen('Erdnüsse')).bad, 'gespeichert ' + src); }
  // Rezept war erlaubt, die Allergie kam später dazu
  const plan = rank(ctx({ people: wen(), time: 180 })).find(x => x.r.ings.some(i => i.name === 'Eier' && i.g > 60)).r; assert.equal(check(plan, st, wen()).bad, null); assert.ok(check(plan, st, wen('Ei')).bad);
  // Allergen nur im Text versteckt
  assert.ok(check({ ...normalize({ ...roh, ingredients: [{ name: 'Reis', grams: 160 }] }, null, 'eigen'), steps: ['Mit Erdnüssen bestreuen.'] }, st, wen('Erdnüsse')).bad);
});
test('Ersatz: genug passende Gerichte bei Laktose und Gluten, Mengen und Nährwerte angepasst', () => {
  for (const t of ['Laktose', 'Gluten']) assert.ok(BOOK.filter(r => !check(r, stockIndex([]), wen(t)).bad).length >= 120, t);
  for (const [a, l] of Object.entries(F1.ERSATZ)) { assert.ok(F1.byName.has(a), a); for (const [b, f] of l) { assert.ok(F1.byName.has(b), b); assert.ok(f > 0 && f <= 2); } }
  const r = BOOK.find(r => r.ings.some(i => i.name === 'Sahne' && !i.opt)), k = check(r, stockIndex([]), wen('Laktose')), n = k.ings.find(i => i.name === 'Laktosefreie Sahne'); assert.ok(n && n.n[1] > 0 && k.subs.some(s => s[0] === 'Sahne'));
  assert.ok(!check(r, stockIndex([]), wen('Milch')).ings.some(i => /Laktosefrei/.test(i.name)), 'Milchallergie bekommt keine laktosefreie Milch');
  assert.ok(!check(r, stockIndex([]), wen('Laktose', 'Gluten', 'Soja')).ings.some(i => F1.risiko('Soja', i.name)));
});

test('Lebensmittelsicherheit: jede Regel hat eine Quelle und gilt für alle Gerichte', async () => {
  const { hinweise, QUELLEN } = await import('../public/js/sicher.js');
  for (const [, [n, u]] of Object.entries(QUELLEN)) assert.match(u, /^https:\/\/www\.(bfr\.bund|verbraucherzentrale)\.de\//, n);
  for (const r of BOOK) {
    const h = hinweise(r), t = h.map(x => x.t).join(' '), hat = re => r.ings.some(i => re.test(i.name)), s = r.steps.join(' ');
    for (const x of h) assert.ok(QUELLEN[x.k], r.title);
    if (hat(/hähnchen|pute|hack/i)) assert.match(t, /70 °C im Kern/, r.title);
    if (hat(/^Honig$/)) assert.match(t, /Babys/, r.title); if (hat(/^Nüsse$/)) assert.match(t, /unter 4/, r.title); if (hat(/^Räucherlachs$/)) assert.match(t, /Schwangere/, r.title); if (r.keep) assert.match(t, /abkühlen/, r.title);
    if (hat(/^Eier$/) && /spiegelei|halb roh|wachsweich/i.test(s + r.title)) assert.match(t, /Weiches Ei/, r.title);
    if (hat(/^Grüne Bohnen$/)) { const m = [...s.matchAll(/[Bb]ohnen[^.]*?(\d+) Min/g)].map(x => +x[1]); assert.ok(m.some(x => x >= 10) || /schmor|köchel/i.test(s), `${r.title} ${m}`); }
    if (hat(/^Beeren TK$/)) assert.match(s, /Beeren[^.]*(koch|köchel)|back/i, r.title);
    assert.ok(r.keep <= 3); if (hat(/reis$/i)) assert.ok(r.keep <= 2, r.title); if (hat(/lachs|fisch|garnelen|forelle/i)) assert.ok(r.keep <= 1, r.title);
    assert.doesNotMatch(s + r.title, /geprüft|getestet|garantiert|heilt|entgift/i, r.title);
  }
});

// Aus der unabhängigen Prüfung (MAENGEL.md)
test('Allergie: die Angabe des Partners geht nie still verloren', async () => {
  const { mische } = await import('../public/js/logic.js'), kim = { id: 'k', user_id: 'kim', intolerances: ['Erdnüsse'], weight_kg: 60, lokal: false };
  assert.deepEqual(mische(kim, { intolerances: [], weight_kg: 99 }, 'ich', false).intolerances, ['Erdnüsse']); assert.equal(mische(kim, { intolerances: [], weight_kg: 99 }, 'ich', true).weight_kg, 60);
  assert.ok(mische({ ...kim, intolerances: [], lokal: true }, { intolerances: [] }, 'ich', false).fehlt, 'Partner trägt nur auf seinem Handy ein: hier muss gewarnt werden');
  assert.ok(mische({ ...kim, lokal: true }, null, 'ich', false).fehlt); assert.ok(!mische({ ...kim, user_id: 'ich', lokal: true }, { intolerances: ['Ei'] }, 'ich', false).fehlt);
  assert.deepEqual(mische({ ...kim, user_id: 'ich', lokal: true }, { intolerances: ['Ei'] }, 'ich', false).intolerances, ['Ei'], 'eigene Änderung auf dem eigenen Gerät gilt');
  assert.ok(mische({ ...kim, user_id: null, lokal: true }, { intolerances: [], fehlt: true }, 'ich', false).fehlt);
});
test('Allergie: Reis, Mais, Hülsenfrüchte sperren alles, was dazugehört', () => {
  for (const [a, l] of Object.entries({ Reis: ['Risottoreis', 'Milchreis', 'Reisnudeln', 'Reisdrink', 'Reismehl', 'Basmatireis', 'Glutenfreie Nudeln'], Mais: ['Polenta', 'Speisestärke', 'Maistortillas', 'Maismehl', 'Popcorn', 'Cornflakes', 'Backpulver'], Hülsenfrüchte: ['Tofu', 'Edamame', 'Grüne Bohnen', 'Erdnussbutter', 'Linsen', 'Erbsen', 'Kichererbsen'], Kartoffeln: ['Speisestärke', 'Glutenfreies Mehl', 'Glutenfreie Nudeln', 'Glutenfreies Brot', 'Gnocchi', 'TK-Pommes', 'Süßkartoffeln', 'Kartoffelknödel'], Knoblauch: ['Pesto', 'Currypaste', 'Brühe'], Pilze: ['Pfifferlinge', 'Shiitake', 'Kräuterseitlinge', 'Champignons', 'Steinpilze'], Rindfleisch: ['Rouladen', 'Rinderbraten', 'Suppenfleisch'], Milch: ['Laktosefreier Schinken', 'Kakao', 'Knödel', 'Tomatensoße'], Gluten: ['TK-Knödel', 'TK-Schnitzel', 'Knödel', 'Klöße', 'Kloßteig', 'Schnitzel', 'Tomatensoße'], Ei: ['Knödel', 'Schnitzel'], Fisch: ['Ravioli'], Soja: ['Ravioli'] }))
    for (const z of l) assert.ok(F1.risiko(a, z), `${a}: ${z}`);
});
test('Allergie: „und“, „/“ und „&“ trennen Angaben, jeder Teil zählt', () => {
  for (const [t, z] of [['Nüsse und Kiwi', 'Kiwi'], ['Eier und Erdbeeren', 'Erdbeeren'], ['Milch und Karotten', 'Karotten'], ['Zwiebeln und Knoblauch', 'Knoblauch'], ['Nüsse/Äpfel', 'Äpfel'], ['Ei & Senf', 'Senf']]) { assert.ok(F1.risiko(t, z), `${t}: ${z}`); assert.ok(F1.risiko(t, t.split(/ und |\/| & /)[0]), t); }
  assert.ok(F1.risiko('Hülsen- und Schalenfrüchte', 'Linsen') && F1.risiko('Hülsen- und Schalenfrüchte', 'Walnüsse')); for (const [t, a, b] of [['Kartoffel- und Nussallergie', 'Kartoffeln', 'Walnüsse'], ['Milch- und Tomatenallergie', 'Milch', 'Tomaten'], ['Fisch- und Knoblauchallergie', 'Lachs', 'Knoblauch'], ['huelsen- und Schalenfrüchte', 'Linsen', 'Mandeln'], ['Schalen- und Hülsenfrüchte', 'Mandeln', 'Linsen'], ['Nüsse - und Milch', 'Walnüsse', 'Milch']]) { assert.ok(F1.risiko(t, a) && F1.risiko(t, b) && F1.knows(t), t); }
  for (const [t, z] of [['Tomatenallergie', 'Tomaten'], ['Zwiebelunverträglichkeit', 'Zwiebeln'], ['allergisch auf Kiwi', 'Kiwi'], ['keine Paprika', 'Paprika'], ['Ei-Allergie', 'Eier'], ['Histaminintoleranz und Milch', 'Milch']]) assert.ok(F1.risiko(t, z), t);
  assert.ok(!F1.teile('rote und gelbe Paprika').some(t => F1.blocks(t, 'Rote Linsen'))); assert.ok(F1.teile('rote und gelbe Paprika').some(t => F1.blocks(t, 'Paprika'))); assert.deepEqual(F1.teile('Allergie'), ['Allergie']); assert.ok(!F1.knows('Allergie'));
  assert.deepEqual(F1.sachen('Milch und Eier, 1/2 Zwiebel; rote und gelbe Paprika'), ['Milch', 'Eier', '1/2 Zwiebel', 'rote und gelbe Paprika']);
  assert.ok(F1.knows('Eier und Erdbeeren')); assert.ok(!F1.knows('Milch und Xyzbeere'), 'unbekannter Teil muss gemeldet werden');
});
test('Allergie: Bewerten oder leeres Formular löscht nie die Warnung „nicht geprüft“', async () => {
  const { geklaert } = await import('../public/js/logic.js'), kind = { id: 'x', fehlt: true, intolerances: [] };
  assert.ok(!geklaert(kind, { satiety: 1.1 })); assert.ok(!geklaert(kind, { intolerances: [] })); assert.ok(!geklaert({ ...kind, intolerances: ['Nüsse'] }, { intolerances: ['Nüsse'] }), 'alte Liste reicht nicht'); assert.ok(geklaert(kind, { intolerances: [] }, true)); assert.ok(geklaert({ id: 'y', intolerances: [] }, { intolerances: [] })); assert.ok(geklaert(undefined, { intolerances: [] }));
});
