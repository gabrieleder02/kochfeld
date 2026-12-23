// Alles, was nur in der App aus dem Store geht. Im Browser passiert hier nichts oder ein einfacher Ersatz.
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Share } from '@capacitor/share';
export const NATIVE = Capacitor.isNativePlatform();
export const WEB = 'https://kochfeld.gabrieleder.workers.dev';

// Zahl aus Text, weil iOS feste Zahlen als Kennung will
const nid = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h) || 1; };
async function allowed(ask) {
  if (!NATIVE) return false;
  let p = await LocalNotifications.checkPermissions();
  if (p.display === 'prompt' && ask) p = await LocalNotifications.requestPermissions();
  return p.display === 'granted';
}
export async function remind(key, title, body, at, ask = false) {
  try { if (new Date(at) <= new Date() || !await allowed(ask)) return; await LocalNotifications.schedule({ notifications: [{ id: nid(key), title, body, schedule: { at: new Date(at) }, extra: { key } }] }); } catch (e) { console.warn(e); }
}
export async function forget(key) { if (NATIVE) await LocalNotifications.cancel({ notifications: [{ id: nid(key) }] }).catch(() => {}); }
// Setzt alle Erinnerungen mit diesem Anfang neu: [{ key, title, body, at }]
export async function syncReminders(prefix, list, ask = false) {
  try {
    if (!await allowed(ask && list.length > 0)) return;
    const old = (await LocalNotifications.getPending()).notifications.filter(n => n.extra?.key?.startsWith(prefix));
    if (old.length) await LocalNotifications.cancel({ notifications: old.map(n => ({ id: n.id })) });
    for (const n of list) await remind(n.key, n.title, n.body, n.at);
  } catch (e) { console.warn(e); }
}
export async function shareText(text) {
  if (NATIVE) return Share.share({ text }).then(() => true, () => true);
  if (navigator.share) return navigator.share({ text }).then(() => true, () => true);
  await navigator.clipboard.writeText(text); return false;
}
