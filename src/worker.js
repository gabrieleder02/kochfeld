// Zwei Aufgaben: Datenbank jeden Tag wecken (Gratis-Projekte schlafen sonst ein) und nach einem Umzug alte Adressen weiterleiten.
// Die Seiten selbst liefert Cloudflare direkt aus public/.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../public/js/config.js';
const DOMAIN = ''; // setzt tools/domain.mjs, sonst nirgends
export const ziel = (url, domain = DOMAIN) => { const u = new URL(url); if (!domain || u.hostname === domain || u.hostname === 'localhost') return ''; u.protocol = 'https:'; u.hostname = domain; u.port = ''; return u.href; };
export async function wecken(f = fetch) {
  for (let i = 0; i < 3; i++) {
    try { const r = await f(`${SUPABASE_URL}/rest/v1/households?select=id&limit=1`, { headers: { apikey: SUPABASE_ANON_KEY }, signal: AbortSignal.timeout(20000) }); if (r.status < 500) return r.status; } catch (e) { console.error('Wecken', e.message); }
    if (i < 2) await new Promise(w => setTimeout(w, f === fetch ? 5000 : 0));
  }
  throw new Error('Datenbank antwortet nicht');
}
export default {
  fetch(req, env) { const z = ziel(req.url); return z ? Response.redirect(z, 301) : env.ASSETS.fetch(req); },
  scheduled(_, env, ctx) { ctx.waitUntil(wecken()); },
};
