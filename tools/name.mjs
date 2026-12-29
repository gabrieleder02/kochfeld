// Gibt der App einen neuen Namen: node tools/name.mjs Tellerpaar && npm run build
// Danach Bilder neu machen: node tools/symbole.cjs && node tools/teilen-bilder.cjs && node tools/store-bilder.cjs
// Unberührt bleiben technische Kennungen in Kleinschrift (Datenbank, Konten, Bundle-ID, Adresse): Die sieht niemand, und an ihnen hängen Anmeldungen.
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const neu = process.argv[2], LISTE = 'public/manifest.webmanifest';
if (!/^\p{Lu}[\p{L}\d]{2,17}$/u.test(neu || '')) { console.error('Aufruf: node tools/name.mjs Tellerpaar (ein Wort, großer Anfangsbuchstabe, höchstens 18 Zeichen)'); process.exit(1); }
const alt = JSON.parse(readFileSync(LISTE, 'utf8')).short_name, re = new RegExp(`(?<![\\w/])(?!(?<=\`)${alt}\`)${alt}(?![\\w/])`, 'g');
const files = execFileSync('git', ['ls-files'], { encoding: 'utf8' }).split('\n').filter(f => /\.(js|mjs|cjs|ts|html|json|webmanifest|plist|md|sql)$/.test(f) && !/^public\/(rezepte|vendor)\/|bundle\.js$|-data\.js$|package-lock|^tools\/name\.mjs$|^PLAN\.md$/.test(f));
let n = 0;
for (const f of files) { const s = readFileSync(f, 'utf8'), t = s.replace(re, () => (n++, neu)); if (t !== s) writeFileSync(f, t); }
// Apple erlaubt 30 Zeichen für den Namen
const E = 'store/eintrag.md', zeile = ['Was koche ich heute', 'Was koche ich?', 'Kochen'].map(x => `${neu}: ${x}`).find(x => x.length <= 30);
writeFileSync(E, readFileSync(E, 'utf8').replace(/\*\*Name:\*\* .*/, `**Name:** ${zeile}`));
console.log(`${alt} → ${neu}: ${n} Stellen. Name im Store: „${zeile}“ (${zeile.length} Zeichen). Danach die geänderten Meldungen aus supabase/schema.sql einspielen und die KI-Funktion neu ausliefern.`);
