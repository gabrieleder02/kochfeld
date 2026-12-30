// Baut aus dem Kochbuch öffentliche Seiten für Google und zum Teilen: /rezepte/, /rezepte/<gericht>, /rezepte/mit-<zutat>
// Solange store/betreiber.json leer ist, stehen sie auf noindex: ohne Impressum keine Werbung über Google.
import { writeFileSync, rmSync, mkdirSync } from 'node:fs';
import { BOOK, totals, meetsGoal, beispiel } from '../public/js/logic.js';
import { canon, amount, label, roundGrams } from '../public/js/foods.js';
import { hinweise, QUELLEN } from '../public/js/sicher.js';
import { art } from '../public/js/art.js';
import { huelle, WEB, e } from './huelle.mjs';
import { TOP, mehr, themen } from './themen.mjs';
import LEGAL from '../public/js/legal-data.js';
const live = LEGAL.ready;
const slug = s => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const D = 'public/rezepte'; rmSync(D, { recursive: true, force: true }); mkdirSync(D + '/bilder', { recursive: true });
const urls = ['/', '/rezepte/'];
function page(name, title, desc, body, ld, img, suche = true) {
  const url = `/rezepte/${name === 'index' ? '' : name}`; if (name !== 'index' && suche) urls.push(url);
  writeFileSync(`${D}/${name}.html`, huelle({ title, desc, url, body, ld, img, index: live && suche, legal: live }));
}
const T = new Map(BOOK.map(r => [r.key, totals(r.ings)])), n0 = r => Math.round(T.get(r.key).kcal), p0 = r => Math.round(T.get(r.key).protein);
const img = (r, w, lazy) => `<img src="/rezepte/bilder/${r.key}.svg" width="${w}" height="${w}" alt=""${lazy ? ' loading="lazy"' : ''}>`;
const streifen = r => `<span class="web gross">${beispiel(r).per.map(p => `<span style="--a:${p.share.toFixed(3)};--c:${p.c}"><b>${p.name} ${Math.round(p.share * 100)} %</b><small>${Math.round(p.kcal / 10) * 10} kcal, ${p.protein} g Eiweiß</small></span>`).join('')}</span><p class="muted small">Beispiel für zwei Personen mit verschiedenen Zielen</p>`;
const veg = r => meetsGoal(r, 'vegetarisch'), badge = r => `${r.min} Min · ${p0(r)} g Eiweiß`;
const karte = r => `<li data-t="${e([r.title, ...r.ings.map(i => i.name)].join(' ').toLowerCase())}" data-f="${[r.min <= 20 && 'schnell', veg(r) && 'veg', p0(r) >= 35 && 'eiweiss', n0(r) <= 550 && 'leicht'].filter(Boolean).join(' ')}"><a href="/rezepte/${r.key}">${img(r, 132, true)}<b>${e(r.title)}</b><small>${badge(r)}</small></a></li>`;
const karten = l => `<ul class="karten">${l.map(karte).join('')}</ul>`;
const filter = `<div class="chips filter" role="group" aria-label="Filter" hidden>${[['schnell', 'bis 20 Min'], ['veg', 'Vegetarisch'], ['eiweiss', 'Viel Eiweiß'], ['leicht', 'Bis 550 kcal']].map(([k, l]) => `<button class="chip" data-f="${k}" aria-pressed="false">${l}</button>`).join('')}</div><p class="muted small" id="zahl" role="status"></p>`;
const main = r => r.ings.filter(i => i.role !== 's' && i.role !== 'f').sort((a, b) => b.g - a.g);

// Zutatenseiten: nur Zutaten mit genug Auswahl
const hubs = new Map();
for (const r of BOOK) for (const i of r.ings) { const f = canon(i.name); if (!f || i.opt || i.role === 's' || !['fleisch', 'fisch', 'gemuese', 'huelse', 'ei', 'milch', 'getreide', 'dose'].includes(f.cat) || ['Zwiebeln', 'Milch', 'Butter', 'Mehl'].includes(f.name)) continue; const l = hubs.get(f.name) || []; if (!l.includes(r)) l.push(r); hubs.set(f.name, l); }
for (const [k, l] of hubs) if (l.length < 6) hubs.delete(k);
const hub = [...hubs].sort((a, b) => a[0].localeCompare(b[0], 'de'));

const chipL = n => `<a class="chip" href="/rezepte/mit-${slug(n)}">${e(n)} <small>${hubs.get(n).length}</small></a>`;
for (const r of BOOK) {
  writeFileSync(`${D}/bilder/${r.key}.svg`, art(r));
  const top = TOP.includes(r.key), t = T.get(r.key), m = main(r).map(i => i.name), hint = hinweise(r);
  const near = BOOK.filter(x => x !== r).map(x => [x, main(x).filter(i => m.slice(0, 3).includes(i.name)).length + x.tags.filter(y => r.tags.includes(y)).length * .4]).sort((a, b) => b[1] - a[1]).slice(0, 4).map(x => x[0]);
  const N = [1, 2, 3, 4, 6], teil = (i, n) => { const g = roundGrams(i.name, i.g * n), a = amount(i.name, g); return [a.a, `${e(label(i.name, g))}${a.b ? ` <small>${a.b}</small>` : ''}${i.opt ? ' <small>optional</small>' : ''}`]; };
  const li = r.ings.map(i => N.map(n => teil(i, n))), wert = [[n0(r), 'kcal'], [`${p0(r)} g`, 'Eiweiß'], [`${Math.round(t.carbs)} g`, 'Kohlenhydrate'], [`${Math.round(t.fat)} g`, 'Fett']];
  page(r.key, `${r.title}: Rezept in ${r.min} Minuten – Tellerpaar`, `${r.title} mit ${m.slice(0, 3).join(', ')}: fertig in ${r.min} Minuten, ${n0(r)} kcal und ${p0(r)} g Eiweiß pro Portion. Mit genauen Mengen und einfachen Schritten.`,
    `<p class="crumb"><a href="/rezepte/">Rezepte</a> › ${e(r.title)}</p><div class="kopf"><div class="bild">${img(r, 300)}</div><div><h1>${e(r.title)}</h1><p class="lead muted">${r.min} Minuten${veg(r) ? ' · vegetarisch' : ''}${r.keep ? ` · hält ${r.keep} Tag${r.keep > 1 ? 'e' : ''}` : ''}</p><dl class="werte">${wert.map(([a, b]) => `<div><dd>${a}</dd><dt>${b}</dt></div>`).join('')}</dl><p class="muted small">pro Portion</p><div class="tun"><a class="btn" href="/#gericht=${r.key}">In Tellerpaar öffnen</a><button class="btn sec" id="teilen" hidden>Teilen</button><button class="btn sec" id="druck" hidden>Drucken</button></div></div></div>
<div class="zwei"><section><div class="port"><h2>Zutaten</h2><div class="seg" role="group" aria-label="Portionen" hidden>${N.map((n, i) => `<button data-i="${i}" class="${n === 2 ? 'on' : ''}" aria-pressed="${n === 2}" aria-label="${n} ${n > 1 ? 'Portionen' : 'Portion'}">${n}</button>`).join('')}</div></div><p class="muted small" id="fuer">für 2 Portionen</p><ul class="ing">${li.map(x => `<li data-m="${e(JSON.stringify(x))}"><span class="am">${x[1][0]}</span><span>${x[1][1]}</span></li>`).join('')}</ul><p class="muted small">dazu Salz und Pfeffer</p></section>
<section><h2>Zubereitung</h2><ol class="steps">${r.steps.map(s => `<li>${e(s)}</li>`).join('')}</ol>${hint.length ? `<h2>Sicher kochen</h2><ul class="sicher">${hint.map(h => `<li>${e(h.t)} <a href="${QUELLEN[h.k][1]}" rel="noopener">Quelle: ${e(QUELLEN[h.k][0].split(':')[0])}</a></li>`).join('')}</ul>` : ''}</section></div>
<div class="card ruf"><div><h2>Passt das zu dir?</h2><p>Tellerpaar rechnet die Portion für jeden am Tisch aus und zeigt, was du mit deinem Vorrat noch kochen kannst.</p>${streifen(r)}</div><a class="btn" href="/">Gratis ausprobieren</a></div>
${top ? mehr(r) : ''}<h2>Ähnliche Gerichte</h2>${karten(near)}${m.some(x => hubs.has(x)) ? `<h2>Mehr mit diesen Zutaten</h2><div class="chips">${[...new Set(m)].filter(x => hubs.has(x)).slice(0, 5).map(chipL).join('')}</div>` : ''}<p class="muted small">Nährwerte berechnet aus Rohmengen, ohne Gewähr.</p>`,
    { '@context': 'https://schema.org', '@graph': [{ '@type': 'Recipe', name: r.title, image: `${WEB}/teilen/${r.key}.jpg`, inLanguage: 'de', author: { '@type': 'Organization', name: 'Tellerpaar' }, totalTime: `PT${r.min}M`, recipeYield: '2 Portionen', recipeIngredient: li.map(x => x[1].join(' ').replace(/<.*?>/g, '').replace(/&#(\d+);/g, (_, c) => String.fromCharCode(c)).trim()), recipeInstructions: r.steps.map(text => ({ '@type': 'HowToStep', text })), nutrition: { '@type': 'NutritionInformation', calories: `${n0(r)} kcal`, proteinContent: `${p0(r)} g`, carbohydrateContent: `${Math.round(t.carbs)} g`, fatContent: `${Math.round(t.fat)} g` } },
      { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Rezepte', item: `${WEB}/rezepte/` }, { '@type': 'ListItem', position: 2, name: r.title }] }] }, `/teilen/${r.key}.jpg`, top);
}
for (const [n, l] of hub) {
  const fast = [...l].sort((a, b) => a.min - b.min), prot = [...l].sort((a, b) => p0(b) - p0(a))[0];
  page('mit-' + slug(n), `${l.length} Rezepte mit ${n}: schnell und einfach – Tellerpaar`, `Was kochen mit ${n}? ${l.length} Rezepte, das schnellste in ${fast[0].min} Minuten. Mit Mengen, Nährwerten und einfachen Schritten.`,
    `<p class="crumb"><a href="/rezepte/">Rezepte</a> › ${e(n)}</p><h1>Was kochen mit ${e(n)}?</h1><p class="lead">${l.length} Gerichte. Am schnellsten geht „${e(fast[0].title)}“ in ${fast[0].min} Minuten, am meisten Eiweiß hat „${e(prot.title)}“ mit ${p0(prot)} g pro Portion.</p>${filter}${karten(fast)}
<div class="card ruf"><div><h2>Was hast du noch da?</h2><p>Tippe deine Zutaten an und sieh sofort, was daraus wird.</p></div><a class="btn" href="/">Zutaten eingeben</a></div>`);
}
page('index', `${BOOK.length} einfache Rezepte nach Zutaten – Tellerpaar`, `${BOOK.length} einfache Rezepte mit Nährwerten, sortiert nach Zutaten. Finde heraus, was du aus dem kochen kannst, was da ist.`,
  `<h1>${BOOK.length} einfache Rezepte</h1><p class="lead">Such nach einem Gericht oder nach dem, was du da hast.</p><input id="suche" type="search" placeholder="z. B. Hackfleisch Paprika" aria-label="Rezepte suchen" autocomplete="off" hidden>${filter}<details class="zut"><summary>Nach Zutat stöbern</summary><div class="chips">${hub.map(([n]) => chipL(n)).join('')}</div></details>${karten([...BOOK].sort((a, b) => a.title.localeCompare(b.title, 'de')))}<p class="note" id="leer" hidden>Nichts gefunden. Probier weniger Wörter oder nimm einen Filter raus.</p>`);
const bolo = BOOK.find(r => r.key === 'spaghetti-bolognese'), motiv = `<div class="held">${streifen(bolo)}</div>`;
for (const x of themen(motiv)) { urls.push(x.url); writeFileSync(`public${x.url}.html`, huelle({ ...x, title: `${x.title} – Tellerpaar`, body: `<article class="thema">${x.body}</article>`, index: live, legal: live })); }
writeFileSync('public/404.html', huelle({ title: 'Seite nicht gefunden – Tellerpaar', index: false, legal: live, body: `<div class="leer">${art(BOOK.find(r => r.key === 'spaghetti-bolognese'))}<h1>Der Teller ist leer</h1><p class="muted">Diese Seite gibt es nicht (mehr).</p><a class="btn" href="/rezepte/">Zu den Rezepten</a></div>` }));
if (live) { writeFileSync('public/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(u => `<url><loc>${WEB}${u}</loc></url>`).join('')}</urlset>\n`); writeFileSync('public/robots.txt', `User-agent: *\nAllow: /\nSitemap: ${WEB}/sitemap.xml\n`); }
else { rmSync('public/sitemap.xml', { force: true }); rmSync('public/robots.txt', { force: true }); }
console.log(BOOK.length, 'Rezeptseiten,', hub.length, 'Zutatenseiten,', live ? 'für Google offen' : 'noch auf noindex');
