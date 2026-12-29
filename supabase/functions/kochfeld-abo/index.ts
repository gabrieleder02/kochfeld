// Tellerpaar Plus: holt den Abo-Status direkt bei RevenueCat und speichert ihn.
// Aufruf durch die App (angemeldeter Nutzer, nur für sich selbst) oder durch RevenueCat (Webhook mit Geheimwort).
// Der Inhalt des Aufrufs wird nie geglaubt, er sagt nur, wessen Status neu geholt werden soll.
import { createClient } from "npm:@supabase/supabase-js@2";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
const KEY = Deno.env.get("REVENUECAT_SECRET_KEY") ?? "", HOOK = Deno.env.get("REVENUECAT_WEBHOOK_SECRET") ?? "";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SECRET_KEY = (() => { try { return JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "").default; } catch { return null; } })() ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const admin = createClient(Deno.env.get("SUPABASE_URL")!, SECRET_KEY);

async function same(a: string, b: string) {
  const h = async (s: string) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))), [x, y] = [await h(a), await h(b)];
  return x.reduce((d, v, i) => d | (v ^ y[i]), 0) === 0; // gleich lange Laufzeit, egal wo es abweicht
}
async function refresh(uid: string) {
  const t = new Date().toISOString();
  const r = await fetch(`https://api.revenuecat.com/v1/subscribers/${uid}`, { headers: { Authorization: `Bearer ${KEY}` }, signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error(`RevenueCat ${r.status}`);
  const e = (await r.json()).subscriber?.entitlements?.plus;
  // Kulanzfrist bei Zahlungsproblemen zählt mit
  const until = e ? [e.expires_date, e.grace_period_expires_date].filter(Boolean).sort().pop() ?? "2099-01-01T00:00:00Z" : null;
  // Zwei Abfragen gleichzeitig: Die später gestartete gewinnt, egal welche zuerst fertig ist
  const row = { user_id: uid, plus_until: until, product: e?.product_identifier ?? "", store: "app_store", updated_at: t };
  const { error } = await admin.from("subscriptions").upsert(row, { onConflict: "user_id", ignoreDuplicates: true });
  if (error?.code === "23503") return until; // Konto inzwischen gelöscht
  if (error) throw new Error(error.message);
  const u = await admin.from("subscriptions").update(row).eq("user_id", uid).lt("updated_at", t);
  if (u.error) throw new Error(u.error.message);
  return until;
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST" }, 405);
  try {
    if (!KEY) return json({ error: "Tellerpaar Plus ist noch nicht eingerichtet." }, 503);
    const auth = req.headers.get("Authorization") ?? "";
    if (HOOK.length >= 20 && await same(auth, `Bearer ${HOOK}`)) {
      const ev = (await req.json()).event ?? {};
      if (ev.type === "TEST") return json({ ok: true });
      const ids = [ev.app_user_id, ev.original_app_user_id, ...(ev.aliases ?? []), ...(ev.transferred_from ?? []), ...(ev.transferred_to ?? []), ...(ev.redeemed_by ?? [])];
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
