// Kochfeld Plus. Kauf läuft über Apple (RevenueCat), ob Plus gilt, entscheidet allein der Server.
import { NATIVE } from './native.js';
import { sb, S, q } from './store.js';
import { RC_KEY } from './config.js';
import { Purchases, PURCHASES_ERROR_CODE } from '@revenuecat/purchases-capacitor';
export const A = { on: false, plus: false, own: null };
export const locked = () => A.on && !A.plus;
export const canBuy = () => NATIVE && !!RC_KEY;
export async function loadPlus() {
  const [r] = await q(sb.rpc('my_plus', { hid: S.H.id }));
  Object.assign(A, { on: !!r?.abo_on, plus: !!r?.plus, own: r?.own_until || null });
}
let ready;
const setup = () => ready ??= Purchases.configure({ apiKey: RC_KEY, appUserID: S.me.id }).catch(e => { ready = null; throw e; });
// Server neu fragen, z. B. nach Kauf oder wenn eine Verlängerung verpasst wurde
export async function syncPlus() {
  const { error } = await sb.functions.invoke('kochfeld-abo', { body: {} });
  if (error) throw new Error((await error.context?.json?.().catch(() => null))?.error || error.message);
  await loadPlus();
}
export async function offers() {
  await setup();
  const o = (await Purchases.getOfferings()).current;
  if (!o?.annual || !o?.monthly) throw new Error('Die Abos sind gerade nicht verfügbar.');
  return { jahr: o.annual, monat: o.monthly };
}
// Zählt in RevenueCat, wie oft die Bezahlseite gesehen wurde
export const seen = () => Purchases.trackCustomPaywallImpression({ paywallId: 'kochfeld_plus' }).catch(() => {});
// true: gekauft, false: abgebrochen, 'wartet': bezahlt, aber der Server weiß es noch nicht
export async function buy(pack) {
  try { await Purchases.purchasePackage({ aPackage: pack }); }
  catch (e) { if (e.code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR || e.userCancelled) return false; throw e; }
  for (const ms of [0, 2000, 5000]) { await new Promise(r => setTimeout(r, ms)); await syncPlus().catch(e => console.warn(e)); if (A.plus) return true; }
  return 'wartet'; // der Webhook holt es nach
}
export async function restore() { await setup(); await Purchases.restorePurchases(); await syncPlus(); return !!A.own && new Date(A.own) > new Date(); }
