// Baut Datenschutz, Impressum und Hilfe, sobald store/betreiber.json ausgefüllt ist. Vorher wird nichts veröffentlicht.
// Name und Adresse stehen nur im Impressum: im Code nur verschleiert, unsichtbar für Suchmaschinen, für Besucher normal lesbar.
// Ändern: node tools/betreiber.mjs "Name" "Straße 1" "12345 Ort" "mail@…"
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { huelle, WEB } from './huelle.mjs';
const { daten } = JSON.parse(readFileSync('store/betreiber.json', 'utf8')), b = daten ? JSON.parse(Buffer.from(daten, 'base64').toString('utf8')) : {}, ready = !!(b.name && b.strasse && b.ort && b.email);
writeFileSync('public/js/legal-data.js', `export default ${JSON.stringify({ ready })};\n`);
if (!ready) { console.log('Rechtsseiten: store/betreiber.json ist noch leer, Seiten werden nicht gebaut.'); process.exit(); }
const z = s => [...s].map(c => `&#${c.codePointAt(0)};`).join('');
const wer = `<span id="kontakt">${z(b.name)}<br>${z(b.strasse)}<br>${z(b.ort)}<br>${z('E-Mail: ')}<a href="${z('mailto:' + b.email)}">${z(b.email)}</a></span>`;
const formular = `<h2>Schnell schreiben</h2><form id="kform"><label for="k_t">Nachricht</label><textarea id="k_t" rows="5" required minlength="5" maxlength="4000"></textarea><label for="k_m">Deine E-Mail für die Antwort</label><input id="k_m" type="email" required maxlength="200" autocomplete="email"><input id="k_x" class="skip" aria-label="Bitte frei lassen" tabindex="-1" autocomplete="off" aria-hidden="true"><button class="btn">Abschicken</button><p id="k_o" role="status"></p><p class="muted small">Wir nutzen beides nur für die Antwort. Mehr in der <a href="/datenschutz">Datenschutzerklärung</a>.</p></form><noscript><p>Das Formular braucht JavaScript. Schreib sonst eine E-Mail.</p></noscript>`;
const link = s => s.replace(/\[(.+?)\]\((.+?)\)/g, '<a href="$2">$1</a>');
const md = s => link(s.trim().split(/\n\n+/).map(p => p.startsWith('## ') ? `<h2>${p.slice(3)}</h2>` : p.startsWith('- ') ? `<ul>${p.split('\n').map(l => `<li>${l.slice(2)}</li>`).join('')}</ul>` : `<p>${p}</p>`).join('\n')).replaceAll('{{WER}}', wer).replace('<p>{{FORMULAR}}</p>', formular);
for (const [f, t] of [['datenschutz', 'Datenschutz'], ['impressum', 'Impressum'], ['hilfe', 'Hilfe'], ['nutzung', 'Nutzungsbedingungen']])
  writeFileSync(`public/${f}.html`, huelle({ title: `${t} – Tellerpaar`, index: false, body: `<article class="text"><h1>${t}</h1>${md(readFileSync(`store/${f}.md`, 'utf8'))}</article>` }));
mkdirSync('public/.well-known', { recursive: true });
writeFileSync('public/.well-known/security.txt', `Contact: ${WEB}/impressum\nPreferred-Languages: de, en\nExpires: ${new Date().getFullYear() + 1}-12-31T00:00:00Z\n`);
const cap = readFileSync('node_modules/@capacitor/core/LICENSE', 'utf8');
writeFileSync('public/lizenzen.txt', `Fremde Bausteine in dieser App\n\nSchrift Sofia Sans: SIL Open Font License, siehe /fonts/LIZENZ-sofia-sans.txt\nNährwerte: Bundeslebensmittelschlüssel (BLS) 4.0, Max Rubner-Institut, CC BY 4.0, ergänzt und gerundet\n\n=== Capacitor ===\n${cap}\n=== supabase-js ===\nCopyright (c) 2020 Supabase\n${cap.slice(cap.indexOf('Permission is'))}`);
console.log('Rechtsseiten gebaut.');
