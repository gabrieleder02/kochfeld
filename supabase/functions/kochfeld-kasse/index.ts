// Tellerpaar Kasse: Plus im Browser kaufen, kündigen und widerrufen (Stripe).
// Geheimnis: STRIPE_KEY (Supabase → Edge Functions → Secrets). Fehlt es, ist der Kauf aus.
// Preise, Rechte und Laufzeiten entscheidet nur diese Funktion. Meldungen von Stripe sagen nur, wessen Stand neu geholt werden soll.
import { createClient } from "npm:@supabase/supabase-js@2";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
const KEY = Deno.env.get("STRIPE_KEY") ?? "", URL_ = Deno.env.get("SUPABASE_URL")!, WEB = Deno.env.get("WEB_ADRESSE") ?? "https://kochfeld.gabrieleder.workers.dev";
const SECRET_KEY = (() => { try { return JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "").default; } catch { return null; } })() ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const admin = createClient(URL_, SECRET_KEY);
const TAG = 864e5, PRODUKT = "tellerpaar_plus", PROBE = 14;
const TARIF: Record<string, { cent: number; takt: string; text: string }> = { jahr: { cent: 2999, takt: "year", text: "29,99 € im Jahr" }, monat: { cent: 399, takt: "month", text: "3,99 € im Monat" } };
const EU = "AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE".split(" ");

class Hinweis extends Error {}
class Stripe extends Error { constructor(public code: string, public status: number, m: string) { super(m); } }
function flach(o: any, vor = "", p = new URLSearchParams()) {
  for (const [k, v] of Object.entries(o)) { const n = vor ? `${vor}[${k}]` : k; if (v === undefined) continue; if (v && typeof v === "object") flach(v, n, p); else p.append(n, String(v)); }
  return p;
}
async function stripe(art: string, pfad: string, daten: any = {}, einmal = "") {
  const f = flach(daten), get = art === "GET";
  const r = await fetch(`https://api.stripe.com/v1/${pfad}${get && f.size ? `?${f}` : ""}`, {
    method: art, body: get ? undefined : f, signal: AbortSignal.timeout(20000),
    headers: { Authorization: `Bearer ${KEY}`, "Stripe-Version": "2025-03-31.basil", "Content-Type": "application/x-www-form-urlencoded", ...(einmal ? { "Idempotency-Key": einmal } : {}) },
  });
  const b = await r.json(); if (!r.ok) throw new Stripe(b.error?.code ?? "", r.status, b.error?.message ?? "Stripe"); return b;
}
const gut = <T>(r: { data: T; error: any }) => { if (r.error) throw new Error(r.error.message); return r.data; };
const tag = (d: number | Date) => new Date(d).toLocaleDateString("de-DE", { timeZone: "Europe/Berlin", day: "numeric", month: "long", year: "numeric" });
const zeit = (d: Date) => d.toLocaleString("de-DE", { timeZone: "Europe/Berlin", dateStyle: "long", timeStyle: "short" }) + " Uhr";
const zeile = async (uid: string) => gut(await admin.from("subscriptions").select("web_abo, web_kunde, web_until, web_start, web_ende").eq("user_id", uid).maybeSingle()) as any;
const ende = (s: any) => ((s.items?.data?.[0]?.current_period_end ?? s.current_period_end) || 0) * 1000;
const beginn = (s: any) => ((s.items?.data?.[0]?.current_period_start ?? s.current_period_start) || 0) * 1000;

// Der einzige Ort, der Plus für Browser-Käufe schreibt: immer aus dem echten Stand bei Stripe
const ECHT = /^(sk|rk)_live_/.test(KEY), weg = (e: unknown) => e instanceof Stripe && e.code === "resource_missing";
async function hole(abo: string) {
  let s: any;
  try { s = await stripe("GET", `subscriptions/${abo}`); }
  catch (e) {
    // Abo aus der Testzeit, das der echte Schlüssel nicht kennt: vergessen, sonst blockiert es Kauf und Löschen
    if (!weg(e) || !ECHT) throw e;
    gut(await admin.from("subscriptions").update({ web_abo: null, web_kunde: null, web_until: null, web_start: null, web_ende: false }).eq("web_abo", abo)); return null;
  }
  const uid = s.metadata?.uid;
  if (!uid) return null;
  const alt = await zeile(uid);
  // Ein altes, beendetes Abo überschreibt nie ein neueres
  if (alt?.web_abo && alt.web_abo !== s.id && new Date(alt.web_start) >= new Date(s.created * 1000)) return null;
  const bis = ["active", "trialing"].includes(s.status) ? (s.cancel_at ? Math.min(s.cancel_at * 1000, ende(s)) : s.cancel_at_period_end ? ende(s) : ende(s) + 2 * TAG) : s.status === "past_due" ? beginn(s) + 7 * TAG : 0;
  const row = { user_id: uid, web_until: bis ? new Date(bis).toISOString() : null, /* ein beendetes Abo verdrängt nie den gerade gemerkten Käufer */ web_kunde: ["active", "trialing"].includes(s.status) || !alt?.web_kunde ? s.customer : alt.web_kunde, web_abo: s.id, web_start: new Date(s.created * 1000).toISOString(), web_ende: !!s.cancel_at_period_end || !!s.cancel_at || !bis };
  const { error } = await admin.from("subscriptions").upsert(row, { onConflict: "user_id" });
  if (error && error.code !== "23503") throw new Error(error.message); // 23503: Konto inzwischen gelöscht
  return { ...row, status: s.status, laeuft: ende(s) };
}
// Alle noch laufenden Abos dieses Kontos bei Stripe, neuestes zuerst. So geht nach einem Ausfall mitten im Kauf keines verloren.
const FERTIG = ["canceled", "incomplete_expired"];
async function laufende(uid: string, kunden: (string | null | undefined)[]) {
  const l: any[] = [];
  for (const k of new Set(kunden.filter(Boolean))) try { l.push(...(await stripe("GET", "subscriptions", { customer: k, status: "all", limit: 20 })).data); } catch (e) { if (!weg(e) || !ECHT) throw e; }
  return l.filter((s) => s.metadata?.uid === uid && !FERTIG.includes(s.status)).sort((a, b) => b.created - a.created);
}
// Sofort beenden. Zuerst werden offene Rechnungen storniert (klemmt es dabei, holt der nächste Versuch beides nach), damit Stripe sie nicht doch noch einzieht.
async function beende(id: string) {
  for (const i of (await stripe("GET", "invoices", { subscription: id, status: "open", limit: 20 })).data) try { await stripe("POST", `invoices/${i.id}/void`); } catch (e) {
    // Gerade eben doch bezahlt? Dann ist das Abo wieder aktiv und der nächste Versuch nimmt den normalen Weg
    const st = (await stripe("GET", `invoices/${i.id}`)).status; if (st === "void") continue; // ein zweiter Tipp war schneller
    if (st === "paid") throw new Hinweis("Die offene Zahlung ist gerade doch durchgegangen. Bitte tippe noch einmal darauf.");
    throw e;
  }
  await stripe("DELETE", `subscriptions/${id}`);
}
const gekuendigt = (s: any) => !!s.cancel_at_period_end || !!s.cancel_at;
const nochDa = (bis: number) => new Hinweis(`Dein gekündigtes Plus läuft noch bis ${tag(bis)}. Danach kannst du neu kaufen.`);
// Stand des Kontos. Kennt die Datenbank zu einem Kunden kein laufendes Abo, wird bei Stripe nachgesehen.
async function aktuell(uid: string, frisch = false) {
  let a = await zeile(uid);
  if (frisch && KEY && a?.web_abo) { await hole(a.web_abo); a = await zeile(uid); }
  if (KEY && a?.web_kunde && (!a.web_abo || a.web_ende)) { const [s] = await laufende(uid, [a.web_kunde]); if (s && s.id !== a.web_abo) { await hole(s.id); return await zeile(uid); } }
  return a;
}
// Bestätigung auf einem dauerhaften Datenträger: Stripe verschickt den Text als Beleg (PDF) an die Mailadresse des Käufers
async function beleg(kunde: string, titel: string, text: string, einmal: string) {
  try {
    const r = await stripe("POST", "invoices", { customer: kunde, collection_method: "send_invoice", days_until_due: 1, auto_advance: false, pending_invoice_items_behavior: "exclude", description: titel, footer: text.slice(0, 4900) }, einmal);
    await stripe("POST", `invoices/${r.id}/finalize`, { auto_advance: false }, einmal + "f"); await stripe("POST", `invoices/${r.id}/send`, {}, einmal + "s"); return true;
  } catch (e) { console.error("Beleg", e); return false; }
}
// Die volle Widerrufsbelehrung samt Anschrift kommt von unserer eigenen Seite, damit sie nur an einer Stelle steht
async function belehrung() {
  try {
    const h = await (await fetch(`${WEB}/widerruf`, { signal: AbortSignal.timeout(8000) })).text(), t = h.match(/<div id="belehrung">([\s\S]*?)<\/div>/)?.[1];
    if (t) return t.replace(/<br>|<\/(p|h2)>/g, "\n").replace(/<.*?>/g, "").replace(/&#(\d+);/g, (_, c) => String.fromCodePoint(+c)).replace(/\n{2,}/g, "\n").trim();
  } catch (e) { console.error("Belehrung", e); }
  return `Widerruf: Du kannst den Vertrag 14 Tage lang ab Vertragsschluss ohne Grund widerrufen, über ${WEB}/widerruf oder per E-Mail an die Adresse auf ${WEB}/impressum.`;
}
const RECHT = `Freiwillig: Bis 14 Tage nach der ersten Abbuchung bekommst du im Browser den vollen Betrag zurück. Kündigen: jederzeit unter ${WEB}/kuendigen, Plus läuft dann bis zum Ende des bezahlten Zeitraums. Nutzungsbedingungen: ${WEB}/nutzung`;
const vertrag = async (t: string, probe: boolean, ab: number, am: Date) => `Bestätigung deines Vertrags\nTellerpaar Plus, geschlossen am ${zeit(am)}.\nLeistung: Wochenplan mit Einkaufsliste, zweites Ziel dauerhaft, Rezepte einlesen, KI-Ideen (bis 10 Anfragen am Tag), für alle in deiner Küche.\nPreis: ${TARIF[t].text}, Endpreis${probe ? `. ${PROBE} Tage gratis, erste Abbuchung am ${tag(ab)}` : ""}.\nLaufzeit: ${t === "jahr" ? "ein Jahr. Danach läuft der Vertrag weiter, bis du kündigst, dann jederzeit mit höchstens einem Monat Frist und anteiliger Erstattung" : "ein Monat, verlängert sich um je einen Monat, bis du kündigst"}.\n${RECHT}\n${await belehrung()}`;

// Jahresabo schon einmal verlängert? Dann gilt höchstens ein Monat Frist, der Rest geht zurück (§ 309 Nr. 9 BGB)
const verlaengertesJahr = (s: any) => s.items.data[0].price.recurring.interval === "year" && s.status === "active" && beginn(s) > ((s.trial_end ?? s.created) * 1000) + 2 * TAG;
const restgeld = (s: any, bis: number) => Math.floor(s.items.data[0].price.unit_amount * (ende(s) - bis) / (ende(s) - beginn(s)));
async function kuendige(uid: string) {
  const a = await aktuell(uid); if (!a?.web_abo) throw new Hinweis("Zu diesem Konto gibt es kein Abo aus dem Browser. Ein iPhone-Abo kündigst du in deinen Apple-Einstellungen.");
  const s = await stripe("GET", `subscriptions/${a.web_abo}`), jetzt = new Date();
  if (["canceled", "incomplete_expired"].includes(s.status)) { await hole(a.web_abo); return { bis: null, text: "Dein Abo ist schon beendet." }; }
  // Zahlung klemmt: sofort beenden, sonst zöge Stripe die offene Rechnung später noch ein
  if (["past_due", "unpaid", "incomplete", "paused"].includes(s.status)) {
    await beende(s.id); await hole(s.id);
    const text = `Deine Kündigung ist am ${zeit(jetzt)} eingegangen. Die letzte Zahlung hatte nicht geklappt, deshalb endet Plus sofort. Die offene Rechnung ist storniert, es wird nichts mehr abgebucht.`;
    await beleg(s.customer, "Bestätigung deiner Kündigung", text, `kb-${s.id}-${beginn(s)}`); return { bis: null, text };
  }
  if (verlaengertesJahr(s)) {
    // Schon gekündigt? Dann nur nachholen, was beim ersten Mal nicht mehr geklappt hat. Datum und Betrag bleiben gleich.
    const bis = s.cancel_at ? s.cancel_at * 1000 : Math.round(Math.min(+jetzt + 30 * TAG, ende(s)) / 1000) * 1000; if (!s.cancel_at) await stripe("POST", `subscriptions/${s.id}`, { cancel_at: Math.round(bis / 1000), proration_behavior: "none" });
    const rest = restgeld(s, bis);
    if (rest > 50) await erstatte(s, rest, `kuend-${s.id}-${beginn(s)}`);
    await hole(s.id);
    const text = `Deine Kündigung ist am ${zeit(jetzt)} eingegangen. Plus endet am ${tag(bis)}. Der Betrag für die Zeit danach geht zurück an dich.`;
    await beleg(s.customer, "Bestätigung deiner Kündigung", text, `kb-${s.id}-${beginn(s)}`); return { bis: new Date(bis).toISOString(), text };
  }
  if (!s.cancel_at_period_end && !s.cancel_at) await stripe("POST", `subscriptions/${s.id}`, { cancel_at_period_end: true });
  await hole(s.id);
  const text = `Deine Kündigung ist am ${zeit(jetzt)} eingegangen. Plus läuft noch bis ${tag(ende(s))} und endet dann. Es wird nichts mehr abgebucht.`;
  if (!s.cancel_at_period_end && !s.cancel_at) await beleg(s.customer, "Bestätigung deiner Kündigung", text, `kb-${s.id}-${beginn(s)}`);
  return { bis: new Date(ende(s)).toISOString(), text };
}
async function erstatte(s: any, cent: number | undefined, einmal: string) {
  const r = await stripe("GET", "invoices", { subscription: s.id, status: "paid", limit: 10, expand: ["data.payments"] });
  const x = r.data.find((i: any) => i.amount_paid > 0), pi = x?.payments?.data?.map((p: any) => p.payment?.payment_intent).find(Boolean) ?? x?.payment_intent;
  if (!pi) return 0;
  // Teilbetrag nur einmal, auch wenn Tage später nochmal gekündigt wird
  if (cent) { const da = (await stripe("GET", "refunds", { payment_intent: typeof pi === "string" ? pi : pi.id, limit: 10 })).data; if (da.length) return da.reduce((x: number, y: any) => x + y.amount, 0); }
  try { const e = await stripe("POST", "refunds", { payment_intent: typeof pi === "string" ? pi : pi.id, amount: cent, reason: "requested_by_customer" }, `${einmal}-${Math.floor(Date.now() / 6e5)}`); // Schlüssel gilt 10 Minuten: schützt vor Doppeltippen, blockiert aber keinen späteren Versuch
    await admin.rpc("zaehle_kauf", { w: "erstattung" }); return e.amount; }
  catch (e) { if (e instanceof Stripe && e.code === "charge_already_refunded") return x.amount_paid; throw e; }
}
async function widerrufe(uid: string, am = new Date()) {
  const a = await aktuell(uid); if (!a?.web_abo) throw new Hinweis("Zu diesem Konto gibt es kein Abo aus dem Browser. Bei einem iPhone-Abo hilft Apple unter reportaproblem.apple.com.");
  const s = await stripe("GET", `subscriptions/${a.web_abo}`), jetzt = am, erste = (s.trial_end ?? s.created) * 1000;
  if (+jetzt < s.created * 1000 - 6e4) throw new Hinweis("Dieser Widerruf gehört zu einem früheren Kauf. Das aktuelle Abo bleibt.");
  if (+jetzt > erste + 15 * TAG) throw new Hinweis("Die Widerrufsfrist ist vorbei. Du kannst jederzeit kündigen.");
  if (s.status !== "canceled") await beende(s.id);
  const cent = await erstatte(s, undefined, `wid-${s.id}`); await hole(s.id);
  const text = `Dein Widerruf ist am ${zeit(jetzt)} eingegangen. Der Vertrag über Tellerpaar Plus ist beendet.${cent ? ` ${(cent / 100).toFixed(2).replace(".", ",")} € gehen auf dein Zahlungsmittel zurück.` : " Es wurde nichts abgebucht."}`;
  await beleg(s.customer, "Bestätigung deines Widerrufs", text, `wb-${s.id}`); return { text };
}
async function bestelle(uid: string, plan: string, cs: string) {
  if (!TARIF[plan]) throw new Hinweis("Bitte wähle eine Laufzeit.");
  const { k, pm } = await kasse(uid, cs), alt = await zeile(uid);
  // Doppelt getippt, neu geladen oder nach einem Ausfall: dasselbe Abo, nie ein zweites. Klemmt die Zahlung beim alten, endet es vor dem neuen.
  for (const s of await laufende(uid, [k, alt?.web_kunde])) {
    if (["active", "trialing"].includes(s.status)) { if (gekuendigt(s)) throw nochDa(s.cancel_at ? s.cancel_at * 1000 : ende(s)); await hole(s.id); if (s.customer !== k) return { ok: true }; return fertig(s, k); /* gleicher Kauf, erste Antwort ging verloren: Vertrag nachreichen */ }
    await beende(s.id); await hole(s.id);
  }
  // Erst merken, wer kauft. Fällt danach etwas aus, findet sich das Abo über diesen Kunden wieder.
  gut(await admin.from("subscriptions").upsert({ user_id: uid, web_kunde: k }, { onConflict: "user_id" }));
  const probe = !alt?.web_start, neu = { customer: k, default_payment_method: pm.id, metadata: { uid }, trial_period_days: probe ? PROBE : undefined, payment_behavior: "error_if_incomplete", off_session: true, items: [{ price_data: { currency: "eur", product: PRODUKT, unit_amount: TARIF[plan].cent, recurring: { interval: TARIF[plan].takt } } }] };
  let s;
  try { s = await stripe("POST", "subscriptions", neu, `best-${cs}-${plan}`); }
  catch (e) { if (e instanceof Stripe && (e.status === 402 || e.code === "subscription_payment_intent_requires_action")) throw new Hinweis("Deine Bank hat die Zahlung abgelehnt. Es wurde nichts abgebucht. Versuch es mit einer anderen Zahlungsart."); if (e instanceof Stripe && e.status < 500) throw e; console.error(e);
    // Stripe hat eindeutig mit einem Fehler geantwortet: nachsehen, statt dieselbe gespeicherte Antwort immer wieder zu bekommen
    let da: any; const nachgesehen = e instanceof Stripe && await laufende(uid, [k]).then((l) => { da = l[0]; return true; }, () => false);
    if (da) s = da; else if (nachgesehen) throw new Hinweis("Der Zahlungsdienst hat gerade eine Störung. Es wurde kein Abo angelegt und nichts abgebucht. Bitte fang den Kauf in ein paar Minuten neu an.");
    else throw new Hinweis("Wir wissen gerade nicht, ob deine Bestellung angekommen ist. Tippe hier noch einmal auf Bestellen, dabei entsteht kein zweites Abo. Fang den Kauf bitte nicht neu an."); }
  try {
    // Zwei Käufe gleichzeitig in zwei Fenstern: Nur der zuletzt gemerkte bleibt
    if ((await zeile(uid))?.web_kunde !== k) { await stripe("DELETE", `subscriptions/${s.id}`); if (!s.trial_end) await erstatte(s, undefined, `wid-${s.id}`); throw new Hinweis("In einem anderen Fenster lief gleichzeitig ein Kauf. Dieser hier ist beendet und kostet nichts."); }
    await hole(s.id);
  } catch (e) { if (e instanceof Hinweis) throw e; console.error("Freischalten", e); throw new Hinweis("Deine Bestellung ist angekommen, die Freischaltung hakt gerade. Bitte kauf nicht noch einmal. Lade die App in ein paar Minuten neu, dann ist Plus da."); }
  await admin.rpc("zaehle_kauf", { w: "kauf" });
  return fertig(s, k);
}
async function fertig(s: any, k: string) {
  const text = await vertrag(s.items.data[0].price.recurring.interval === "year" ? "jahr" : "monat", !!s.trial_end, (s.trial_end ?? s.created) * 1000, new Date(s.created * 1000));
  return { ok: true, text, mail: await beleg(k, "Bestätigung deines Vertrags", text, `vb-${s.id}`) };
}
async function kasse(uid: string, cs: string) {
  if (!/^cs_[A-Za-z0-9_]{10,200}$/.test(cs ?? "")) throw new Hinweis("Bitte fang den Kauf nochmal an.");
  const c = await stripe("GET", `checkout/sessions/${cs}`, { expand: ["setup_intent.payment_method"] });
  if (c.client_reference_id !== uid || c.status !== "complete" || !c.customer || !c.setup_intent?.payment_method) throw new Hinweis("Die Zahlungsart fehlt noch. Bitte fang den Kauf nochmal an.");
  if (c.setup_intent.payment_method.type === "sepa_debit") throw new Hinweis("Lastschrift geht bei uns noch nicht. Bitte nimm Karte oder PayPal."); // ihre Bestätigung dauert Tage, ein Widerruf wäre dann nicht sofort möglich
  const land = c.customer_details?.address?.country; if (land && !EU.includes(land)) throw new Hinweis("Tellerpaar Plus gibt es im Browser gerade nur in der EU.");
  return { k: c.customer as string, pm: c.setup_intent.payment_method, mail: c.customer_details?.email ?? "" };
}
async function produkt() { try { await stripe("GET", `products/${PRODUKT}`); } catch (e) { if (!(e instanceof Stripe && e.status === 404)) throw e; await stripe("POST", "products", { id: PRODUKT, name: "Tellerpaar Plus" }); } }

const istChef = async (uid: string) => !!(gut(await admin.from("household_members").select("households!inner(plan)").eq("user_id", uid).eq("households.plan", "betreiber")) as any[]).length;

Deno.serve(async (req) => {
  let kauf = false;
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST" }, 405);
  try {
    const roh = await req.text(); if (roh.length > 300_000) return json({ error: "Zu groß." }, 413);
    let b: any; try { b = JSON.parse(roh); } catch { return json({ error: "Bitte die Seite neu laden." }, 400); }
    // Meldung von Stripe: Inhalt wird nicht geglaubt, nur der Stand dieses Kunden neu geholt
    if (b?.object === "event") {
      const o = b.data?.object ?? {}, k = o.object === "customer" ? o.id : o.customer;
      if (KEY && typeof k === "string" && /^cus_\w{6,60}$/.test(k)) { const r = gut(await admin.from("subscriptions").select("user_id, web_abo").eq("web_kunde", k).maybeSingle()) as any; if (r) await aktuell(r.user_id, true); }
      return json({ ok: true });
    }
    // Kündigen und widerrufen ohne Anmeldung (§ 312k, § 356a BGB)
    if (b?.action === "antrag") {
      const t = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n), art = b.art === "widerruf" ? "widerruf" : "kuendigung", name = t(b.name, 120), konto = t(b.konto, 60).toLowerCase().replace(/^@/, ""), mail = t(b.mail, 200).toLowerCase();
      if (!name || !konto || !/^\S+@\S+\.\S+$/.test(mail)) return json({ error: "Bitte Name, Nutzername und E-Mail angeben." }, 400);
      const ip = req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",").pop()?.trim() ?? "", h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`antrag|${new Date().toISOString().slice(0, 10)}|${ip}|${SECRET_KEY}`));
      if (gut(await admin.rpc("ki_schranke", { p: [...new Uint8Array(h)].map((x) => x.toString(16).padStart(2, "0")).join("") })) === false) return json({ error: "Von diesem Anschluss kamen heute sehr viele Anträge. Schreib uns bitte an die Adresse im Impressum." }, 429);
      const a = gut(await admin.from("vertrag_antraege").insert({ art, name, konto, mail, grund: t(b.grund, 1000) }).select("id, created_at").single()) as any;
      const am = new Date(a.created_at), nummer = a.id.slice(0, 8), wort = art === "widerruf" ? "Widerruf" : "Kündigung";
      let link = "", raus = false;
      // Passt die Mailadresse zum Käufer, wirkt eine normale Kündigung sofort. Ein Widerruf beendet Plus sofort, deshalb bestätigt ihn erst der Link in der Mail.
      // Alles andere erledigt der Betreiber. Nach außen sieht die Antwort immer gleich aus.
      try {
        const acc = gut(await admin.from("accounts").select("user_id").eq("username", konto).maybeSingle()) as any, abo = acc && await aktuell(acc.user_id);
        if (KEY && abo?.web_kunde && String((await stripe("GET", `customers/${abo.web_kunde}`)).email ?? "").toLowerCase() === mail) {
          if (art === "widerruf") link = `\nSofort ausführen: ${WEB}/widerruf#ok=${a.id}`;
          else if (!/^ausserordentlich/.test(t(b.grund, 20)) && !t(b.ende, 20)) { await kuendige(acc.user_id); await admin.from("vertrag_antraege").update({ erledigt: true }).eq("id", a.id); }
        }
      } catch (e) { console.error("Antrag", e); }
      // Eingangsbestätigung immer an die angegebene Adresse, höchstens zwei am Tag, damit niemand andere damit zuschüttet
      try {
        const heute = gut(await admin.from("vertrag_antraege").select("id").eq("mail", mail).gte("created_at", new Date(Date.now() - TAG).toISOString())) as any[];
        if (KEY && heute.length <= 2) { const c = await stripe("POST", "customers", { email: mail }); raus = await beleg(c.id, `Eingangsbestätigung ${wort}`, `Deine Angaben sind am ${zeit(am)} eingegangen: ${wort} für Tellerpaar Plus, Nutzername ${konto.replace(/[^a-z0-9._-]/g, "")}, Nummer ${nummer}.${link}\nEs zählt der Zeitpunkt des Eingangs. Warst du das nicht, brauchst du nichts zu tun oder schreib uns über ${WEB}/impressum.`, `an-${a.id}`); }
      } catch (e) { console.error("Eingang", e); }
      return json({ ok: true, am: zeit(am), nummer, mail: raus });
    }
    // Widerruf aus dem Link in der Mail (die volle Nummer kennt nur der Empfänger) oder Ausführen durch den Betreiber
    if (b?.action === "bestaetigen" && KEY) {
      const { data: { user: u } } = await admin.auth.getUser((req.headers.get("Authorization") ?? "").replace(/^Bearer /, "")), darf = !!u && await istChef(u.id);
      const a = /^[0-9a-f-]{36}$/.test(b.id ?? "") ? gut(await admin.from("vertrag_antraege").select("id, art, konto, mail, created_at, erledigt").eq("id", b.id).maybeSingle()) as any : null;
      if (!a || (a.art !== "widerruf" && !darf)) throw new Hinweis("Dieser Link gilt nicht.");
      if (a.erledigt) return json({ text: "Das ist schon erledigt." });
      const acc = gut(await admin.from("accounts").select("user_id").eq("username", a.konto).maybeSingle()) as any, abo = acc && await aktuell(acc.user_id);
      if (!abo?.web_kunde || (!darf && String((await stripe("GET", `customers/${abo.web_kunde}`)).email ?? "").toLowerCase() !== a.mail)) throw new Hinweis("Zu diesen Angaben gibt es keinen Kauf im Browser.");
      const e = await (a.art === "widerruf" ? widerrufe(acc.user_id, new Date(a.created_at)) : kuendige(acc.user_id)); await admin.from("vertrag_antraege").update({ erledigt: true }).eq("id", a.id);
      return json({ text: e.text });
    }
    if (!KEY) return json({ error: "Der Kauf im Browser startet in Kürze." }, 503);
    const { data: { user } } = await admin.auth.getUser((req.headers.get("Authorization") ?? "").replace(/^Bearer /, ""));
    if (!user) return json({ error: "Bitte melde dich zuerst an." }, 401);
    const chef = () => istChef(user.id);
    const set = gut(await admin.from("app_settings").select("vertraege_ok, kauf_ok, ki_ok").single()) as any;
    const kaufen = async () => { if (!(set.vertraege_ok && set.kauf_ok && set.ki_ok) && !await chef()) throw new Hinweis("Der Kauf im Browser startet in Kürze."); };
    switch (b?.action) {
      case "start": {
        await kaufen(); if (!TARIF[b.plan]) throw new Hinweis("Bitte wähle eine Laufzeit.");
        const acc = gut(await admin.from("accounts").select("username").eq("user_id", user.id).maybeSingle()) as any;
        if (!acc || acc.username.startsWith("gast.")) throw new Hinweis("Bitte sichere zuerst dein Konto. Sonst wäre Plus bei einem Handywechsel weg.");
        const alt = await aktuell(user.id, true); if (alt?.web_abo && new Date(alt.web_until ?? 0) > new Date()) throw alt.web_ende ? nochDa(+new Date(alt.web_until)) : new Hinweis("Du hast schon Plus.");
        const c = await stripe("POST", "checkout/sessions", { mode: "setup", currency: "eur", locale: "de", customer_creation: "always", billing_address_collection: "required", client_reference_id: user.id, success_url: `${WEB}/?kasse={CHECKOUT_SESSION_ID}&plan=${b.plan}`, cancel_url: `${WEB}/?kasse=ab`, custom_text: { submit: { message: "Noch kein Kauf. Du siehst danach alles im Überblick und bestellst dann erst." } } });
        return json({ url: c.url });
      }
      case "pruefen": { kauf = true;
        await kaufen(); if (!TARIF[b.plan]) throw new Hinweis("Bitte wähle eine Laufzeit.");
        const { pm, mail } = await kasse(user.id, b.cs), alt = await aktuell(user.id), probe = !alt?.web_start;
        if (alt?.web_abo && new Date(alt.web_until ?? 0) > new Date()) return json({ schon: true });
        const art = pm.card ? `${pm.card.brand} ••${pm.card.last4}` : pm.sepa_debit ? `Lastschrift ••${pm.sepa_debit.last4}` : pm.type === "paypal" ? "PayPal" : pm.type;
        return json({ art, mail, preis: TARIF[b.plan].text, probe: probe ? PROBE : 0, ab: tag(Date.now() + (probe ? PROBE * TAG : 0)) });
      }
      case "bestellen": kauf = true; await kaufen(); return json(await bestelle(user.id, b.plan, b.cs));
      case "status": { await aktuell(user.id, true); return json({ ok: true }); }
      case "kuendigen": return json(await kuendige(user.id));
      case "widerrufen": return json(await widerrufe(user.id));
      case "loeschen": { // vor dem Löschen des Kontos: sofort beenden, damit nie wieder abgebucht wird
        const a = await zeile(user.id);
        for (const s of await laufende(user.id, [a?.web_kunde])) {
          // Innerhalb der Frist geht das Geld zurück, nach einer Verlängerung der Rest ab einem Monat
          const erste = (s.trial_end ?? s.created) * 1000;
          if (Date.now() <= erste + 15 * TAG) await erstatte(s, undefined, `wid-${s.id}`); else if (verlaengertesJahr(s)) { const rest = restgeld(s, s.cancel_at ? s.cancel_at * 1000 : Math.min(Date.now() + 30 * TAG, ende(s))); if (rest > 50) await erstatte(s, rest, `kuend-${s.id}-${beginn(s)}`); }
          await beende(s.id); await hole(s.id);
        }
        if (a?.web_abo) await hole(a.web_abo).catch((e) => { if (!(e instanceof Stripe && e.status === 404)) throw e; }); // verpasste Meldung nachholen, sonst bliebe das Löschen gesperrt
        if (a && !a.web_abo) await admin.from("subscriptions").update({ web_kunde: null }).eq("user_id", user.id).is("web_abo", null);
        return json({ ok: true });
      }
      case "einrichten": { // nur Betreiber: Schlüssel prüfen, Produkt anlegen, Meldungen abonnieren, nach dem Testkauf öffnen
        if (!await chef()) return json({ error: "kein Zugriff" }, 403);
        const echt = ECHT, konto = await stripe("GET", "account"); await produkt();
        const ziel = `${URL_}/functions/v1/kochfeld-kasse`, da = (await stripe("GET", "webhook_endpoints", { limit: 100 })).data.some((x: any) => x.url === ziel && x.status === "enabled");
        if (!da) await stripe("POST", "webhook_endpoints", { url: ziel, enabled_events: ["customer.subscription.updated", "customer.subscription.deleted", "invoice.paid", "invoice.payment_failed", "charge.refunded"] });
        const getestet = !!(await aktuell(user.id, true))?.web_start, fertig = echt && konto.charges_enabled && getestet && set.ki_ok;
        if (b.oeffnen && fertig) gut(await admin.from("app_settings").update({ kauf_ok: true }).eq("id", true));
        if (b.oeffnen === false) gut(await admin.from("app_settings").update({ kauf_ok: false }).eq("id", true));
        return json({ echt, konto: !!konto.charges_enabled, getestet, ki: !!set.ki_ok, offen: (b.oeffnen && fertig) || (b.oeffnen !== false && set.kauf_ok) });
      }
    }
    return json({ error: "Bitte die Seite neu laden." }, 400);
  } catch (e) {
    if (e instanceof Hinweis) return json({ error: e.message }, 422);
    console.error(e);
    return json({ error: `Die Kasse ist gerade nicht erreichbar. ${kauf ? "Es wurde nichts abgebucht. " : ""}Bitte versuch es gleich nochmal.` }, 500);
  }
});
