// Stellt Tellerpaar auf eine eigene Domain um: node tools/domain.mjs kochfeld-beispiel.de && npm run build
// Die Domain muss vorher im selben Cloudflare-Konto liegen, dann verbindet der nächste Push sie von selbst.
// Unberührt bleibt die interne Anmelde-Endung in app.js und schema.sql: Daran hängen alle bestehenden Konten.
import { readFileSync, writeFileSync } from 'node:fs';
const neu = process.argv[2];
if (!/^(?=.{4,253}$)([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/.test(neu || '')) { console.error('Aufruf: node tools/domain.mjs meine-domain.de (ohne https://)'); process.exit(1); }
const alt = readFileSync('public/js/native.js', 'utf8').match(/WEB = 'https:\/\/(.+?)'/)[1];
const raus = (f, t) => { if (!process.argv.includes('--test')) writeFileSync(f, t); return t; }, les = f => readFileSync(f, 'utf8');
for (const f of ['public/js/native.js', 'public/index.html', 'store/eintrag.md', 'supabase/functions/kochfeld-kasse/index.ts']) raus(f, les(f).replaceAll(`https://${alt}`, `https://${neu}`));
// Ab jetzt läuft jede Anfrage durch den Worker: alte Adressen (auch workers.dev) leiten dauerhaft auf dieselbe Seite der neuen um
const wk = raus('src/worker.js', les('src/worker.js').replace(/const DOMAIN = '.*?'/, `const DOMAIN = '${neu}'`));
const wr = raus('wrangler.jsonc', les('wrangler.jsonc').replace(/,\s*"routes": \[.*?\]/s, '').replace(/, "run_worker_first": true/, '').replace(/("assets": \{.*?)( \})/s, `$1, "run_worker_first": true$2,\n  "routes": [{ "pattern": "${neu}", "custom_domain": true }, { "pattern": "www.${neu}", "custom_domain": true }]`));
if (!wk.includes(neu) || !wr.includes('run_worker_first') || !wr.includes(`www.${neu}`)) { console.error('Umstellung unvollständig'); process.exit(1); }
console.log(`${alt} → ${neu}. Jetzt: npm run build, Tests, Push, Funktion kochfeld-kasse neu ausrollen. Danach Adresse in Supabase (Authentication → URL Configuration) ergänzen.`);
