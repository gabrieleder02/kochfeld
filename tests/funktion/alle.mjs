// Prüft die drei Server-Funktionen ohne Netz: Datenbank, KI und Stripe sind nachgebaut. Start: npm run test:funktion
import { build } from 'esbuild';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
const ort = mkdtempSync(join(tmpdir(), 'tp-')), hier = resolve(import.meta.dirname), H = {};
const alias = { name: 'npm', setup(b) { b.onResolve({ filter: /^npm:/ }, a => ({ path: join(hier, a.path.includes('supabase') ? 'sb.js' : 'sdk.js') })); } };
const ENV = { SUPABASE_URL: 'http://db', SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'svc', STRIPE_KEY: 'sk_live_x' };
let jetzt; globalThis.Deno = { env: { get: k => ENV[k] }, serve: f => { H[jetzt] = f; } }; globalThis.DB = {}; globalThis.T = { calls: [], rpc: [] }; const laut = console.error; console.error = (...a) => T.laut && laut(...a);
export const lade = async (n, env = {}) => { Object.assign(ENV, env); jetzt = n + JSON.stringify(env); const out = join(ort, `${n}-${Math.random()}.mjs`); await build({ entryPoints: [join(hier, `../../supabase/functions/${n}/index.ts`)], bundle: true, format: 'esm', platform: 'neutral', outfile: out, plugins: [alias], logLevel: 'error' }); await import(out); return H[jetzt]; };
export const ruf = f => async (body, wer) => { const r = await f(new Request('http://f', { method: 'POST', body: JSON.stringify(body), headers: wer ? { Authorization: `Bearer ${wer}` } : {} })); return [r.status, await r.json()]; };
let gut = 0; const schlecht = [];
export const ok = (c, m, i = '') => { if (c) gut++; else { schlecht.push(m); console.log('FEHLER', m, i); } };
for (const t of ['koch', 'kasse']) await (await import(`./${t}.mjs`)).default({ lade, ruf, ok });
console.log(`Funktionen: ${gut} ok, ${schlecht.length} Fehler`); process.exit(schlecht.length ? 1 : 0);
