// Baut Datenschutz, Impressum und Hilfe, sobald store/betreiber.json ausgefüllt ist. Vorher wird nichts veröffentlicht.
import { readFileSync, writeFileSync } from 'node:fs';
const b = JSON.parse(readFileSync('store/betreiber.json', 'utf8')), ready = !!(b.name && b.strasse && b.ort && b.email);
writeFileSync('public/js/legal-data.js', `export default ${JSON.stringify({ ready })};\n`);
if (!ready) { console.log('Rechtsseiten: store/betreiber.json ist noch leer, Seiten werden nicht gebaut.'); process.exit(); }
const e = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), who = `${e(b.name)}<br>${e(b.strasse)}<br>${e(b.ort)}<br>E-Mail: <a href="mailto:${e(b.email)}">${e(b.email)}</a>`;
const page = (f, t, h) => writeFileSync(`public/${f}.html`, `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${t} – Kochfeld</title><link rel="icon" href="icons/icon.svg"><link rel="stylesheet" href="css/app.css"></head><body><main><p><a href="./">← Kochfeld</a></p><h1>${t}</h1>${h}</main></body></html>\n`);
const md = s => s.trim().split(/\n\n+/).map(p => p.startsWith('## ') ? `<h2>${p.slice(3)}</h2>` : p.startsWith('- ') ? `<ul>${p.split('\n').map(l => `<li>${l.slice(2)}</li>`).join('')}</ul>` : `<p>${p}</p>`).join('\n').replaceAll('{{WER}}', who).replaceAll('{{MAIL}}', e(b.email));
for (const [f, t] of [['datenschutz', 'Datenschutz'], ['impressum', 'Impressum'], ['hilfe', 'Hilfe']]) page(f, t, md(readFileSync(`store/${f}.md`, 'utf8')));
console.log('Rechtsseiten gebaut.');
