// Daten: Supabase-Zugriff, gemeinsamer Zustand, Live-Abgleich
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';
// Kommt jemand über den Link aus der Mail? Vor dem Anmelden merken, denn danach räumt Supabase die Adresse auf
export const LINK = { neu: /type=recovery/.test(location.hash), alt: /error_code=/.test(location.hash) };
export const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
export const S = { me: null, H: null };
export const D = { profiles: [], staples: [], pantry: [], recipes: [], cooked: [], feedback: [], plans: [] };
// Freunde und Post: unabhängig von der Küche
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
