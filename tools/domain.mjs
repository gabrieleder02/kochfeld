// Stellt Tellerpaar auf eine eigene Domain um: node tools/domain.mjs kochfeld-beispiel.de && npm run build
// Die Domain muss vorher im selben Cloudflare-Konto liegen, dann verbindet der nächste Push sie von selbst.
// Unberührt bleibt die interne Anmelde-Endung in app.js und schema.sql: Daran hängen alle bestehenden Konten.
import { readFileSync, writeFileSync } from 'node:fs';
const neu = process.argv[2];
if (!/^(?=.{4,253}$)([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/.test(neu || '')) { console.error('Aufruf: node tools/domain.mjs meine-domain.de (ohne https://)'); process.exit(1); }
const alt = readFileSync('public/js/native.js', 'utf8').match(/WEB = 'https:\/\/(.+?)'/)[1];
for (const f of ['public/js/native.js', 'public/index.html', 'store/eintrag.md']) writeFileSync(f, readFileSync(f, 'utf8').replaceAll(`https://${alt}`, `https://${neu}`));
const w = readFileSync('wrangler.jsonc', 'utf8').replace(/,\s*"routes": \[.*?\]/s, '');
writeFileSync('wrangler.jsonc', w.replace(/("assets": \{.*?\})/s, `$1,\n  "routes": [{ "pattern": "${neu}", "custom_domain": true }]`));
console.log(`${alt} → ${neu}. Jetzt: npm run build, Tests, Push. Danach Adresse in Supabase (Authentication → URL Configuration) ergänzen.`);
