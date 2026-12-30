// Daten: Supabase-Zugriff, gemeinsamer Zustand, Live-Abgleich
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';
import { mische, geklaert } from './logic.js';
// Kommt jemand über den Link aus der Mail? Vor dem Anmelden merken, denn danach räumt Supabase die Adresse auf
export const LINK = { neu: /type=recovery/.test(location.hash), alt: /error_code=/.test(location.hash) };
export const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
export const S = { me: null, H: null };
export const D = { profiles: [], staples: [], pantry: [], recipes: [], cooked: [], feedback: [], plans: [] };
// Freunde und Post: unabhängig von der Küche
// Was ist offen? Bis der Server antwortet, gilt der vorsichtige Stand: nichts Persönliches hochladen, keine KI, kein Kauf
export const ST = { da: false, offen: false, ki: false, kauf: false };
export async function loadStand() {
  const [r] = await q(sb.rpc('stand')); Object.assign(ST, { da: true, offen: !!r?.offen, ki: !!r?.ki, kauf: !!r?.kauf });
  if (r?.ki_alt && S.me) sb.functions.invoke('kochfeld-koch', { body: { action: 'status' } }).then(({ data }) => { if (data?.ki) return loadStand(); }).catch(() => {});
}
// Körperdaten, Ziele, Allergien und Notizen: auf dem Server nur nach Eröffnung und Zustimmung, sonst nur auf diesem Gerät
const KOERPER = ['sex', 'birth_year', 'height_cm', 'weight_kg', 'activity', 'goal', 'protein_per_kg', 'meal_share', 'satiety', 'intolerances', 'notes'];
const hier = { get: () => { try { return JSON.parse(localStorage.getItem('kf2.koerper')) || {}; } catch { return {}; } }, set: o => localStorage.setItem('kf2.koerper', JSON.stringify(o)) };
const nimm = o => Object.fromEntries(KOERPER.filter(k => k in o).map(k => [k, o[k]]));
export const hoch = () => ST.offen && !!P.consents?.has('gesundheit');
export const nurHier = () => hier.get();
// Was davon darf und kann hochgeladen werden?
export const wartet = () => Object.entries(hier.get()).filter(([id, k]) => { const p = D.profiles.find(x => x.id === id); return p && !k.fehlt && (!p.user_id || p.user_id === S.me?.id); }).length;
export const vergiss = id => { const h = hier.get(); if (id) delete h[id]; id && Object.keys(h).length ? hier.set(h) : localStorage.removeItem('kf2.koerper'); };
export async function saveProfile(id, row, sicher) {
  const k = nimm(row), alt = D.profiles.find(p => p.id === id), neuAll = alt && k.intolerances && k.intolerances.join() !== alt.intolerances.join();
  const rest = hoch() ? { ...row, ...(geklaert(alt, k, sicher) ? { lokal: false } : {}) } : { ...Object.fromEntries(Object.entries(row).filter(([x]) => !(x in k))), ...(!id || neuAll ? { lokal: true } : {}) };
  if (!hoch() && k.intolerances && !k.intolerances.length) rest.intolerances = []; // Löschen geht auch auf dem Server immer
  // Erst wenn der Server die Angaben wirklich genommen hat, verschwindet die Kopie auf diesem Gerät
  const [neu] = !id ? await add('profiles', rest) : Object.keys(rest).length ? await q(sb.from('profiles').update(rest).eq('id', id).select()) : []; id ||= neu.id;
  const h = hier.get(), offen = alt?.fehlt && !geklaert(alt, k, sicher);
  if (hoch() && neu && !neu.lokal) delete h[id]; else if (Object.keys(k).length) h[id] = { ...(alt ? nimm(alt) : {}), ...h[id], ...k, ...(offen ? { fehlt: true } : { fehlt: undefined }) }; hier.set(h);
  return id;
}
// Nach der Eröffnung: was bisher nur hier lag, nach ausdrücklicher Zustimmung speichern
export async function hochladen() {
  for (const [id, { fehlt, ...k }] of Object.entries(hier.get())) {
    const p = D.profiles.find(x => x.id === id);
    // Wer ein eigenes Konto hat, entscheidet selbst. Ungeklärte Allergien bleiben eine Warnung, statt als „keine“ hochzugehen.
    const fremd = p?.user_id && p.user_id !== S.me.id; if (!p || (fremd && !p.lokal)) vergiss(id); else if (!fremd && !fehlt) await saveProfile(id, k);
  }
}
export const P = { name: '', code: true, friends: [], inbox: [], consents: null };
export async function loadSocial() {
  const [a, f, i, c] = await Promise.all([q(sb.rpc('my_account')), q(sb.rpc('friends_list')), q(sb.rpc('inbox')), q(sb.from('consents').select('kind'))]);
  P.name = a[0]?.username || ''; P.code = !!a[0]?.has_recovery; P.friends = f; P.inbox = i; P.consents = new Set(c.map(x => x.kind));
}
export const agree = async kind => { await q(sb.from('consents').upsert({ kind }, { onConflict: 'user_id,kind', ignoreDuplicates: true })); (P.consents ??= new Set()).add(kind); };
export const q = async p => { const { data, error } = await p; if (error) throw new Error(error.message); return data; };

export async function load(...ts) {
  await Promise.all(ts.map(async t => {
    let r = sb.from(t).select('*').eq('household_id', S.H.id);
    r = t === 'cooked' || t === 'feedback' ? r.order(t === 'cooked' ? 'cooked_at' : 'created_at', { ascending: false }).limit(400) : r.order('created_at');
    D[t] = await q(r);
    if (t === 'profiles') { const h = hier.get(); D.profiles = D.profiles.map(p => mische(p, h[p.id], S.me?.id, hoch())); }
  }));
}
export const loadAll = () => load(...Object.keys(D));
export const add = (t, rows) => q(sb.from(t).insert((Array.isArray(rows) ? rows : [rows]).map(r => ({ household_id: S.H.id, ...r }))).select());
export const upd = (t, id, row) => q(sb.from(t).update(row).eq('id', id));
export const del = (t, id) => q(sb.from(t).delete().eq('id', id));

export function live(changed) {
  let timer; const dirty = new Set();
  const flush = async () => { const ts = [...dirty]; dirty.clear(); try { await load(...ts); changed(); } catch { /* nächster Abgleich holt es nach */ } };
  const ch = sb.channel('hh-' + S.H.id);
  for (const t of Object.keys(D)) ch.on('postgres_changes', { event: '*', schema: 'public', table: t, filter: `household_id=eq.${S.H.id}` }, () => { dirty.add(t); clearTimeout(timer); timer = setTimeout(flush, 500); });
  ch.subscribe();
  // Nach längerer Pause (Handy gesperrt) alles frisch holen
  let hidden = 0;
  document.addEventListener('visibilitychange', () => { if (document.hidden) hidden = Date.now(); else if (Date.now() - hidden > 60000) { Object.keys(D).forEach(t => dirty.add(t)); flush(); } });
}

let BLS = null;
export const bls = () => BLS ??= fetch('js/bls.json').then(r => r.json()).catch(() => { BLS = null; return null; });
export async function ai(body) {
  if (!navigator.onLine) throw new Error('Keine Verbindung. Das Kochbuch geht auch offline, die KI nicht.');
  const { data, error } = await sb.functions.invoke('kochfeld-koch', { body: { household_id: S.H.id, ...body } });
  if (error) throw new Error((await error.context?.json?.().catch(() => null))?.error || error.message);
  if (data.error) throw new Error(data.error);
  return { ...data, db: await bls() };
}
