// Nachbau des Supabase-Clients für die Funktionstests: Tabellen liegen in globalThis.DB
const zeilen = t => (DB[t] ??= []);
export const createClient = (_u, k) => ({
  auth: { getUser: async t => ({ data: { user: t && DB.token?.[t] ? { id: DB.token[t] } : null } }) },
  rpc: async (n, a) => { (T.rpc ??= []).push([n, k, a]); if (n === 'bump_ai_usage' && T.limit) return { data: null, error: { message: 'Limit für heute erreicht.' } }; return { data: n === 'ki_schranke' ? !T.voll : null, error: null }; },
  from: t => {
    let filt = [], op = 'select', pl, eins = false; const c = {
      select: () => c, limit: () => c, order: () => c, eq: (a, b) => { filt.push(r => a.split('.').reduce((o, x) => o?.[x], r) === b); return c; }, is: (a, b) => { filt.push(r => (r[a] ?? null) === b); return c; }, gte: (a, b) => { filt.push(r => r[a] >= b); return c; }, lt: (a, b) => { filt.push(r => r[a] < b); return c; },
      single: () => { eins = 1; return c; }, maybeSingle: () => { eins = 1; return c; },
      insert: r => { op = 'insert'; pl = r; return c; }, update: r => { op = 'update'; pl = r; return c; }, upsert: r => { op = 'upsert'; pl = r; return c; },
      then: (ok, no) => Promise.resolve().then(() => {
        if (T.dbweg?.(t, op, pl)) return { data: null, error: { message: 'Datenbank weg' } };
        let d; if (op === 'insert') { d = [{ id: crypto.randomUUID(), created_at: new Date().toISOString(), ...pl }]; zeilen(t).push(...d); }
        else if (op === 'upsert') { const da = zeilen(t).find(r => r.user_id === pl.user_id); da ? Object.assign(da, pl) : zeilen(t).push({ ...pl }); d = [pl]; }
        else { d = zeilen(t).filter(r => filt.every(f => f(r))); if (op === 'update') d.forEach(r => Object.assign(r, pl)); }
        return { data: eins ? d[0] ?? null : d, error: null };
      }).then(ok, no) };
    return c;
  },
});
