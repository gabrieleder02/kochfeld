// Betreiberdaten fürs Impressum ändern: node tools/betreiber.mjs "Name" "Straße 1" "12345 Ort" "mail@…", danach npm run build
import { writeFileSync } from 'node:fs';
const [name, strasse, ort, email] = process.argv.slice(2);
if (!email) { console.error('Aufruf: node tools/betreiber.mjs "Name" "Straße 1" "12345 Ort" "mail@…"'); process.exit(1); }
writeFileSync('store/betreiber.json', JSON.stringify({ daten: Buffer.from(JSON.stringify({ name, strasse, ort, email })).toString('base64') }) + '\n');
