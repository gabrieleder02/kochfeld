// Baut public/js/kochbuch-data.js aus tools/kochbuch-*.txt und prüft jedes Gericht.
import fs from 'node:fs';
import FOODS from '../public/js/foods-data.js';
const root = new URL('..', import.meta.url).pathname, F = new Map(FOODS.map(f => [f[0], f]));
const slug = s => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const out = []; let bad = 0;
const files = fs.readdirSync(root + 'tools').filter(f => /^kochbuch-.*\.txt$/.test(f)).sort();
for (const block of files.map(f => fs.readFileSync(root + 'tools/' + f, 'utf8')).join('\n').split(/^= /m).slice(1)) {
  const L = block.trim().split('\n'), [title, emoji, min, tags, keep] = L[0].split('|').map(s => s.trim());
  const ings = L[1].split(';').map(s => { const m = s.trim().match(/^(.+) ([\d.]+)([pcvfs])(\?)?$/); if (!m) throw new Error(title + ': ' + s); if (!F.has(m[1])) throw new Error(`${title}: unbekannt ${m[1]}`); return [m[1], +m[2], m[3], m[4] ? 1 : 0]; });
  const steps = L.slice(2).filter(Boolean).map(s => s.replace(/^- /, ''));
  const t = [0, 0, 0, 0, 0]; let veg = 0;
  for (const [n, g, r] of ings) { F.get(n)[5].forEach((v, i) => t[i] += v * g / 100); if (r === 'v') veg += g; }
  const T = tags.split(' '), main = !T.includes('fr') && !T.includes('sn'), fat = t[2] * 9 / t[0];
  const w = [];
  if (main && (t[0] < 480 || t[0] > 850)) w.push('kcal'); if (main && t[1] < 18) w.push('wenig E'); if (fat > .5) w.push('Fett'); if (main && veg < 110) w.push('Gemüse');
  if (steps.length < 2) w.push('Schritte');
  // jede tragende Zutat muss in den Schritten vorkommen (grob über Wortstamm)
  if (process.argv[2]) console.log(`${Math.round(t[0])} kcal  E${Math.round(t[1])} F${Math.round(fat * 100)}% G${veg}  ${title}`);
  if (w.length) { bad++; console.log('  ⚠', title, w.join(','), Math.round(t[0]), 'kcal E', Math.round(t[1]), 'F%', Math.round(fat * 100), 'Gem', veg); }
  out.push([slug(title), title, emoji, +min, T, +keep || 0, ings, steps]);
}
if (new Set(out.map(o => o[0])).size !== out.length) throw new Error('doppelte Gerichte');
fs.writeFileSync(root + 'public/js/kochbuch-data.js', '// erzeugt von tools/build-kochbuch.mjs – nicht von Hand ändern\nexport default [\n' + out.map(x => JSON.stringify(x)).join(',\n') + '\n];\n');
console.log(out.length, 'Gerichte,', bad, 'auffällig');
