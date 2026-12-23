// Kochfeld Plus: holt den Abo-Status direkt bei RevenueCat und speichert ihn.
// Aufruf durch die App (angemeldeter Nutzer, nur für sich selbst) oder durch RevenueCat (Webhook mit Geheimwort).
// Der Inhalt des Aufrufs wird nie geglaubt, er sagt nur, wessen Status neu geholt werden soll.
import { createClient } from "npm:@supabase/supabase-js@2";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
const KEY = Deno.env.get("REVENUECAT_SECRET_KEY") ?? "", HOOK = Deno.env.get("REVENUECAT_WEBHOOK_SECRET") ?? "";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

async function refresh(uid: string) {
  const r = await fetch(`https://api.revenuecat.com/v1/subscribers/${uid}`, { headers: { Authorization: `Bearer ${KEY}` }, signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error(`RevenueCat ${r.status}`);
  const e = (await r.json()).subscriber?.entitlements?.plus;
  // Kulanzfrist bei Zahlungsproblemen zählt mit
  const until = e ? [e.expires_date, e.grace_period_expires_date].filter(Boolean).sort().pop() ?? "2099-01-01T00:00:00Z" : null;
  const { error } = await admin.from("subscriptions").upsert({ user_id: uid, plus_until: until, product: e?.product_identifier ?? "", store: "app_store", updated_at: new Date().toISOString() });
  if (error && error.code !== "23503") throw new Error(error.message); // 23503: Konto inzwischen gelöscht
  return until;
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST" }, 405);
  try {
    if (!KEY) return json({ error: "Kochfeld Plus ist noch nicht eingerichtet." }, 503);
    const auth = req.headers.get("Authorization") ?? "";
    if (HOOK.length >= 20 && auth === `Bearer ${HOOK}`) {
      const ev = (await req.json()).event ?? {};
      const ids = [ev.app_user_id, ev.original_app_user_id, ...(ev.aliases ?? []), ...(ev.transferred_from ?? []), ...(ev.transferred_to ?? [])];
      for (const id of new Set(ids.filter((x: unknown) => typeof x === "string" && UUID.test(x)))) await refresh(id as string);
      return json({ ok: true });
    }
    const { data } = await admin.auth.getUser(auth.replace(/^Bearer /, ""));
    if (!data.user) return json({ error: "Nicht angemeldet." }, 401);
    return json({ plus_until: await refresh(data.user.id) });
  } catch (e) {
    console.error(e);
    return json({ error: "Der Abo-Status ließ sich gerade nicht prüfen. Bitte gleich nochmal versuchen." }, 500);
  }
});
