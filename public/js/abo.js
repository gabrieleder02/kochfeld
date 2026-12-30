// Tellerpaar Plus. Kauf läuft über Apple (RevenueCat), ob Plus gilt, entscheidet allein der Server.
import { NATIVE } from './native.js';
import { sb, S, q, ST } from './store.js';
import { RC_KEY } from './config.js';
import { Purchases, PURCHASES_ERROR_CODE } from '@revenuecat/purchases-capacitor';
export const A = { on: false, plus: false, own: null, web: false, ende: false, start: null };
export const locked = () => A.on && !A.plus;
export const canBuy = () => NATIVE ? !!RC_KEY : ST.kauf;
// Im Browser läuft der Kauf über unsere Kasse (Stripe). Preise stehen auch auf dem Server, dort zählen sie.
export const PREIS = { jahr: { cent: 2999, text: '29,99 €', je: 'Jahr' }, monat: { cent: 399, text: '3,99 €', je: 'Monat' } };
export async function kasse(action, body = {}) {
  const { data, error } = await Promise.race([sb.functions.invoke('kochfeld-kasse', { body: { action, ...body } }), new Promise(r => setTimeout(r, 60000, { error: {} }))]);
  // Ohne Antwort vom Server weiß die App nicht, was angekommen ist. Dann nichts behaupten.
  if (error) throw new Error((await error.context?.json?.().catch(() => null))?.error || (action === 'bestellen' ? 'Keine Antwort. Wir wissen nicht, ob deine Bestellung angekommen ist. Prüf dein Netz und tippe nochmal auf Bestellen, dabei entsteht kein zweites Abo.' : 'Keine Antwort von der Kasse. Prüf dein Netz und versuch es nochmal.'));
  return data;
}
export async function loadPlus() {
  const [r] = await q(sb.rpc('my_plus', { hid: S.H.id }));
  Object.assign(A, { on: !!r?.abo_on, plus: !!r?.plus, own: r?.own_until || null, web: !!r?.web, ende: !!r?.gekuendigt, start: r?.start || null });
}
let ready;
const setup = () => ready ??= Purchases.configure({ apiKey: RC_KEY, appUserID: S.me.id }).catch(e => { ready = null; throw e; });
// Server neu fragen, z. B. nach Kauf oder wenn eine Verlängerung verpasst wurde
export async function syncPlus() {
  if (!NATIVE) { await kasse('status'); return loadPlus(); }
  const { error } = await sb.functions.invoke('kochfeld-abo', { body: {} });
  if (error) throw new Error((await error.context?.json?.().catch(() => null))?.error || error.message);
  await loadPlus();
}
export async function offers() {
  await setup();
  const o = (await Purchases.getOfferings()).current;
  if (!o?.annual || !o?.monthly) throw new Error('Die Abos sind gerade nicht verfügbar.');
  // Probezeit nur nennen, wenn Apple sie diesem Konto auch wirklich gibt
  const ids = [o.annual, o.monthly].map(p => p.product.identifier), ok = await Purchases.checkTrialOrIntroductoryPriceEligibility({ productIdentifiers: ids }).catch(() => ({}));
  const TAGE = { DAY: 1, WEEK: 7, MONTH: 30 }, mit = p => { const i = p.product.introPrice; return { ...p, gratis: i && i.price === 0 && ok[p.product.identifier]?.status === 2 ? i.periodNumberOfUnits * i.cycles * (TAGE[i.periodUnit] || 0) : 0 }; };
  return { jahr: mit(o.annual), monat: mit(o.monthly) };
}
// Zählt in RevenueCat, wie oft die Bezahlseite gesehen wurde
export const seen = () => Purchases.trackCustomPaywallImpression({ paywallId: 'kochfeld_plus' }).catch(() => {});
// true: gekauft, false: abgebrochen, 'wartet': bezahlt, aber der Server weiß es noch nicht
export async function buy(pack) {
  const { gratis, ...roh } = pack;
  try { await Purchases.purchasePackage({ aPackage: roh }); }
  catch (e) { if (e.code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR || e.userCancelled) return false; throw e; }
  for (const ms of [0, 2000, 5000]) { await new Promise(r => setTimeout(r, ms)); await syncPlus().catch(e => console.warn(e)); if (A.plus) return true; }
  return 'wartet'; // der Webhook holt es nach
}
export async function restore() { await setup(); await Purchases.restorePurchases(); await syncPlus(); return !!A.own && new Date(A.own) > new Date(); }
