// Baut public/js/foods-data.js aus tools/foods.txt. Nährwerte aus dem BLS oder festen Standardwerten.
import fs from 'node:fs';
const root = new URL('..', import.meta.url).pathname;
const bls = JSON.parse(fs.readFileSync(root + 'public/js/bls.json'));
const out = [], seen = new Map();
for (const l of fs.readFileSync(root + 'tools/foods.txt', 'utf8').split('\n')) {
  if (!l || l[0] === '#') continue;
  const f = l.split('|'); if (f.length !== 7) throw new Error('Spalten: ' + l);
  const [name, cat, unit, groups, eq, src, alias] = f;
  let n;
  if (src[0] === '=') n = src.slice(1).split('/').map(Number);
  else { const e = bls.find(e => e[0].startsWith(src)); if (!e) throw new Error('BLS fehlt: ' + src); n = e.slice(1); if (process.argv[2]) console.log(name, '→', e.join(' ')); }
  if (n.some(Number.isNaN) || n.length !== 5) throw new Error('Werte: ' + l + n);
  const calc = n[1] * 4 + n[2] * 9 + n[3] * 4 + n[4] * 2;
  if (n[0] > 40 && Math.abs(calc / n[0] - 1) > 0.2) console.log('kcal prüfen:', name, n.join('/'), Math.round(calc));
  const als = alias.split(',').map(s => s.trim()).filter(Boolean);
  for (const a of [name.toLowerCase(), ...als]) { if (seen.has(a)) throw new Error(`doppelt: ${a} (${seen.get(a)}, ${name})`); seen.set(a, name); }
  out.push([name, cat, unit, groups ? groups.split(',') : [], eq, n, als]);
}
fs.writeFileSync(root + 'public/js/foods-data.js', '// erzeugt von tools/build-foods.mjs – nicht von Hand ändern\nexport default [\n' + out.map(x => JSON.stringify(x)).join(',\n') + '\n];\n');
console.log(out.length, 'Lebensmittel');
