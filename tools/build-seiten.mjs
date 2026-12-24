// Baut aus dem Kochbuch öffentliche Seiten für Google und zum Teilen: /rezepte/, /rezepte/<gericht>, /rezepte/mit-<zutat>
// Solange store/betreiber.json leer ist, stehen sie auf noindex: ohne Impressum keine Werbung über Google.
import { readFileSync, writeFileSync, rmSync, mkdirSync } from 'node:fs';
import { BOOK, totals } from '../public/js/logic.js';
import { canon, amount, label, roundGrams, doneHint } from '../public/js/foods.js';
import { art } from '../public/js/art.js';
import LEGAL from '../public/js/legal-data.js';
const WEB = readFileSync('public/js/native.js', 'utf8').match(/WEB = '(.+?)'/)[1], live = LEGAL.ready;
const e = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), slug = s => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const D = 'public/rezepte'; rmSync(D, { recursive: true, force: true }); mkdirSync(D + '/bilder', { recursive: true });
const urls = ['/', '/rezepte/'];
const cut = s => s.length <= 158 ? s : s.slice(0, 155).replace(/\s\S*$/, '') + ' …';
function page(name, title, desc, body, ld) {
  const url = `${WEB}/rezepte/${name === 'index' ? '' : name}`; if (name !== 'index') urls.push('/rezepte/' + name);
  writeFileSync(`${D}/${name}.html`, `<!DOCTYPE html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${e(title)}</title><meta name="description" content="${e(cut(desc))}">${live ? '' : '<meta name="robots" content="noindex">'}<link rel="canonical" href="${url}">
<meta property="og:title" content="${e(title)}"><meta property="og:description" content="${e(cut(desc))}"><meta property="og:url" content="${url}"><meta property="og:image" content="${WEB}/icons/teilen.png"><meta property="og:locale" content="de_DE">
<link rel="icon" href="/icons/icon.svg" type="image/svg+xml"><link rel="stylesheet" href="/css/app.css">${ld ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` : ''}</head>
<body class="seite"><main><p class="crumb"><a href="/">🍳 Kochfeld</a> · <a href="/rezepte/">Alle Rezepte</a></p>${body}${live ? '<p class="small center"><a href="/impressum">Impressum</a> · <a href="/datenschutz">Datenschutz</a></p>' : ''}</main></body></html>
`);
}
const T = new Map(BOOK.map(r => [r.key, totals(r.ings)])), n0 = r => Math.round(T.get(r.key).kcal), p0 = r => Math.round(T.get(r.key).protein);
const img = (r, w) => `<img src="/rezepte/bilder/${r.key}.svg" width="${w}" height="${w}" alt=""${w < 100 ? ' loading="lazy"' : ''}>`;
const row = r => `<li><a href="/rezepte/${r.key}">${img(r, 56)}<span>${e(r.title)}</span><small>${r.min} Min</small></a></li>`;
const main = r => r.ings.filter(i => i.role !== 's' && i.role !== 'f').sort((a, b) => b.g - a.g);

// Zutatenseiten: nur Zutaten mit genug Auswahl
const hubs = new Map();
for (const r of BOOK) for (const i of r.ings) { const f = canon(i.name); if (!f || i.opt || i.role === 's' || !['fleisch', 'fisch', 'gemuese', 'huelse', 'ei', 'milch', 'getreide', 'dose'].includes(f.cat) || ['Zwiebeln', 'Milch', 'Butter', 'Mehl'].includes(f.name)) continue; const l = hubs.get(f.name) || []; if (!l.includes(r)) l.push(r); hubs.set(f.name, l); }
for (const [k, l] of hubs) if (l.length < 6) hubs.delete(k);
const hub = [...hubs].sort((a, b) => a[0].localeCompare(b[0], 'de'));

for (const r of BOOK) {
  writeFileSync(`${D}/bilder/${r.key}.svg`, art(r));
  const t = T.get(r.key), m = main(r).map(i => i.name), hint = doneHint(r.ings.map(i => i.name));
  const near = BOOK.filter(x => x !== r).map(x => [x, main(x).filter(i => m.slice(0, 3).includes(i.name)).length + x.tags.filter(y => r.tags.includes(y)).length * .4]).sort((a, b) => b[1] - a[1]).slice(0, 4).map(x => x[0]);
  const li = r.ings.map(i => { const g = roundGrams(i.name, i.g * 2), a = amount(i.name, g); return { a: a.a, b: a.b, l: label(i.name, g), o: i.opt }; });
  page(r.key, `${r.title}: Rezept in ${r.min} Minuten – Kochfeld`, `${r.title} mit ${m.slice(0, 3).join(', ')}: fertig in ${r.min} Minuten, ${n0(r)} kcal und ${p0(r)} g Eiweiß pro Portion. Mit genauen Mengen und einfachen Schritten.`,
    `<div class="kopf">${img(r, 240)}</div><h1>${e(r.title)}</h1><p class="muted">${r.min} Minuten · 2 Portionen · pro Portion ${n0(r)} kcal, ${p0(r)} g Eiweiß, ${Math.round(t.carbs)} g Kohlenhydrate, ${Math.round(t.fat)} g Fett</p>
<h2>Zutaten für 2 Portionen</h2><ul class="ing">${li.map(i => `<li><span class="am">${i.a}</span><span>${e(i.l)}${i.b ? ` <small>${i.b}</small>` : ''}${i.o ? ' <small>optional</small>' : ''}</span></li>`).join('')}<li class="muted small">dazu Salz und Pfeffer</li></ul>
<h2>Zubereitung</h2><ol class="steps">${r.steps.map(s => `<li>${e(s)}</li>`).join('')}</ol>${hint ? `<p class="note">🌡️ ${e(hint)}</p>` : ''}${r.keep ? `<p class="muted small">Hält im Kühlschrank ${r.keep} Tag${r.keep > 1 ? 'e' : ''}.</p>` : ''}
<div class="card"><h2>Passt das zu dir?</h2><p>Kochfeld rechnet die Portion für jeden am Tisch aus und zeigt, was du mit deinem Vorrat noch kochen kannst.</p><a class="btn" href="/#gericht=${r.key}">In Kochfeld öffnen</a></div>
<h2>Ähnliche Gerichte</h2><ul class="links">${near.map(row).join('')}</ul>${m.some(x => hubs.has(x)) ? `<h2>Mehr mit diesen Zutaten</h2><ul class="links">${[...new Set(m)].filter(x => hubs.has(x)).slice(0, 4).map(x => `<li><a href="/rezepte/mit-${slug(x)}">Rezepte mit ${e(x)}<small>${hubs.get(x).length}</small></a></li>`).join('')}</ul>` : ''}<p class="muted small">Nährwerte berechnet aus Rohmengen, ohne Gewähr.</p>`,
    { '@context': 'https://schema.org', '@type': 'Recipe', name: r.title, image: `${WEB}/rezepte/bilder/${r.key}.svg`, inLanguage: 'de', author: { '@type': 'Organization', name: 'Kochfeld' }, totalTime: `PT${r.min}M`, recipeYield: '2 Portionen', recipeIngredient: li.map(i => `${i.a} ${i.l}`.trim()), recipeInstructions: r.steps.map(text => ({ '@type': 'HowToStep', text })), nutrition: { '@type': 'NutritionInformation', calories: `${n0(r)} kcal`, proteinContent: `${p0(r)} g`, carbohydrateContent: `${Math.round(t.carbs)} g`, fatContent: `${Math.round(t.fat)} g` } });
}
for (const [n, l] of hub) {
  const fast = [...l].sort((a, b) => a.min - b.min), prot = [...l].sort((a, b) => p0(b) - p0(a))[0];
  page('mit-' + slug(n), `${l.length} Rezepte mit ${n}: schnell und einfach – Kochfeld`, `Was kochen mit ${n}? ${l.length} Rezepte, das schnellste in ${fast[0].min} Minuten. Mit Mengen, Nährwerten und einfachen Schritten.`,
    `<h1>Was kochen mit ${e(n)}?</h1><p class="lead">${l.length} Gerichte. Am schnellsten geht „${e(fast[0].title)}“ in ${fast[0].min} Minuten, am meisten Eiweiß hat „${e(prot.title)}“ mit ${p0(prot)} g pro Portion.</p><ul class="links">${fast.map(row).join('')}</ul>
<div class="card"><h2>Was hast du noch da?</h2><p>Tippe deine Zutaten an und sieh sofort, was daraus wird.</p><a class="btn" href="/">Zutaten eingeben</a></div>`);
}
page('index', `${BOOK.length} einfache Rezepte nach Zutaten – Kochfeld`, `${BOOK.length} einfache Rezepte mit Nährwerten, sortiert nach Zutaten. Finde heraus, was du aus dem kochen kannst, was da ist.`,
  `<h1>${BOOK.length} einfache Rezepte</h1><a class="btn" href="/">Was kann ich mit meinen Zutaten kochen?</a><h2>Nach Zutat</h2><ul class="links">${hub.map(([n, l]) => `<li><a href="/rezepte/mit-${slug(n)}">${e(n)}<small>${l.length}</small></a></li>`).join('')}</ul><h2>Alle Gerichte</h2><ul class="links">${[...BOOK].sort((a, b) => a.title.localeCompare(b.title, 'de')).map(row).join('')}</ul>`);
if (live) { writeFileSync('public/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(u => `<url><loc>${WEB}${u}</loc></url>`).join('')}</urlset>\n`); writeFileSync('public/robots.txt', `User-agent: *\nAllow: /\nSitemap: ${WEB}/sitemap.xml\n`); }
else { rmSync('public/sitemap.xml', { force: true }); rmSync('public/robots.txt', { force: true }); }
console.log(BOOK.length, 'Rezeptseiten,', hub.length, 'Zutatenseiten,', live ? 'für Google offen' : 'noch auf noindex');
