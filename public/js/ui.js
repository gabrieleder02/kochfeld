// Kleine UI-Helfer: Escaping, Toast, Sheet, Klick-Verteiler
export const $ = (s, r = document) => r.querySelector(s);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const list = s => s.split(/[,;\n/+&]|\s(?:und|oder|sowie)\s/i).map(x => x.trim()).filter(Boolean);
export const chip = (label, on, act, data = {}, cls = '') => `<button type="button" class="chip ${on ? 'on' : ''} ${cls}" ${on === undefined ? '' : `aria-pressed="${!!on}"`} data-act="${act}" ${Object.entries(data).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}>${esc(label)}</button>`;

export const toast = (t, ms = 2800) => { const e = $('#toast'); e.textContent = t; e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => e.hidden = true, ms); };
const ERR = [[/invalid login/i, 'Nutzername oder Passwort stimmt nicht.'], [/already registered|database error saving/i, 'Dieser Nutzername ist vergeben oder nicht erlaubt.'], [/password should be/i, 'Das Passwort braucht mindestens 8 Zeichen.'], [/validate email|invalid.*email/i, 'Bitte eine gültige E-Mail eingeben.'], [/signups? not allowed|disabled/i, 'Neue Registrierungen sind gerade gesperrt.'], [/rate limit exceeded|only request this after/i, 'Gerade wurden zu viele Mails verschickt. Bitte versuch es später nochmal.'], [/failed to fetch|network|load failed|failed to send/i, 'Keine Verbindung. Bitte Internet prüfen.'], [/jwt|not authenticated/i, 'Sitzung abgelaufen. Bitte neu anmelden.'], [/overloaded|rate limit|529|429/i, 'Die KI ist gerade überlastet. Bitte gleich nochmal versuchen.']];
export const message = e => { const m = e?.message || String(e); return ERR.find(([r]) => r.test(m))?.[1] || m; };
export const fail = e => { console.warn(e); toast(message(e), 4000); };

let onClose = null, back = null;
export const isOpen = () => !$('#sheet').hidden;
export function sheet(html, opt = {}) {
  const box = $('#sheet .sheet-in');
  box.innerHTML = `${opt.lock ? '' : '<button type="button" class="sheet-x" data-act="close" aria-label="Schließen">✕</button>'}${html}`;
  if (!isOpen() && !history.state?.sheet) history.pushState({ sheet: 1 }, '');
  if (!isOpen()) back = document.activeElement;
  $('#sheet').hidden = false; $('#main').inert = $('#nav').inert = true; $('#sheet').classList.toggle('full', !!opt.full); document.body.classList.add('lock');
  if (!opt.keep) box.scrollTop = 0;
  onClose = opt.onClose || null;
  if (!box.contains(document.activeElement)) box.focus({ preventScroll: true }); // Bildschirmleser und Tastatur ins Fenster holen
}
export function close() {
  if (!isOpen()) return;
  $('#sheet').hidden = true; $('#main').inert = $('#nav').inert = false; if (back?.isConnected) back.focus({ preventScroll: true }); document.body.classList.remove('lock');
  const f = onClose; onClose = null; f?.(); document.dispatchEvent(new Event('sheet-closed'));
}
addEventListener('popstate', close);
addEventListener('keydown', e => e.key === 'Escape' && close());

// Ein Klick-Verteiler für alles. Läuft eine Aktion noch, wird ein zweiter Tipp ignoriert.
export const ACT = { close };
const busy = new Set();
document.addEventListener('click', async e => {
  if (e.target.id === 'sheet') return close();
  const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
  const f = ACT[b.dataset.act], key = b.dataset.act; if (!f || busy.has(key)) return;
  try { const r = f(b.dataset, b, e); if (r?.then) { busy.add(key); b.classList.add('wait'); await r; } } catch (x) { fail(x); } finally { busy.delete(key); b.classList.remove('wait'); }
});
export async function shrink(file, max = 1400) {
  const img = await createImageBitmap(file).catch(() => { throw new Error('Dieses Bildformat geht nicht. Bitte JPG oder PNG nehmen.'); });
  const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
  c.width = img.width * k; c.height = img.height * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return { media_type: 'image/jpeg', data: c.toDataURL('image/jpeg', 0.82).split(',')[1] };
}
