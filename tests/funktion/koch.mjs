export default async ({ lade, ruf, ok }) => {
  const f = await lade('kochfeld-koch'), go = b => ruf(f)({ household_id: 'h', ...b }, 'a');
  const res = { model: 'claude-haiku-5-5', stop_reason: 'end_turn', usage: { input_tokens: 1000, output_tokens: 1000 }, content: [{ type: 'text', text: '{"recipes":[{"title":"A"}]}' }] };
  const neu = (o = {}) => { globalThis.T = { calls: [], rpc: [], res, ...o }; globalThis.DB = { consents: o.ohne ? [] : [{ kind: 'ki' }], households: [{ id: 'h', plan: 'frei', ai_model: 'claude-opus-5-5' }], app_settings: [{ id: true, ki_ok: true, ki_at: '2000-01-01' }] }; };
  const sum = () => T.rpc.filter(x => x[0] === 'log_ai_cost').reduce((a, x) => a + x[2].cost, 0.02); let r;
  neu(); r = await go({ action: 'suggest', input: {} }); ok(r[0] === 200 && r[1].recipes.length === 1 && Math.abs(sum() - .0006) < 1e-9, 'Vorschlag, Kosten einmal gezählt'); ok(T.calls[0].model === 'claude-haiku-5-5', 'fremde Küche nutzt das günstige Modell'); ok(T.rpc.findIndex(x => x[0] === 'bump_ai_usage') < T.rpc.findIndex(x => x[0] === 'log_ai_cost'), 'Kosten vorher reserviert');
  neu({ ohne: 1 }); r = await go({ action: 'suggest', input: {} }); ok(r[0] === 403 && !T.calls.length && !T.rpc.length, 'ohne Zustimmung kein Aufruf');
  neu({ limit: 1 }); r = await go({ action: 'suggest', input: {} }); ok(r[0] === 429 && !T.calls.length, 'Tageslimit stoppt vor der KI');
  for (const s of ['refusal', 'max_tokens']) { neu({ res: { ...res, stop_reason: s } }); r = await go({ action: 'modify', input: {} }); ok(r[0] === 422 && sum() > 0, s + ': Kosten gezählt'); }
  neu({ res: { ...res, content: [{ type: 'text', text: '{kaputt' }] } }); r = await go({ action: 'suggest', input: {} }); ok(r[0] === 500 && sum() > 0 && /später/.test(r[1].error), 'kaputte Antwort: klare Meldung');
  neu({ boom: 500 }); r = await go({ action: 'suggest', input: {} }); ok(r[0] === 500 && !/intern/.test(JSON.stringify(r)) && Math.abs(sum()) < 1e-9 && DB.app_settings[0].ki_ok, 'Ausfall verrät nichts und gibt das Geld frei');
  neu({ boom: 401 }); await go({ action: 'suggest', input: {} }); ok(DB.app_settings[0].ki_ok === false, 'toter Schlüssel schaltet die KI ab');
  neu({ tot: 401 }); r = await go({ action: 'status' }); ok(r[1].ki === false && !DB.app_settings[0].ki_ok, 'Prüfung: Schlüssel tot'); r = await go({ action: 'status' }); ok(r[1].ki === null && T.liste === 1, 'Prüfung höchstens alle 10 Minuten');
  neu(); DB.app_settings[0].ki_ok = false; r = await go({ action: 'status' }); ok(r[1].ki === true && DB.app_settings[0].ki_ok, 'Prüfung: Schlüssel geht wieder, KI schaltet sich ein');
  for (const u of ['http://localhost/x', 'http://169.254.169.254/latest', 'http://[::1]/', 'https://x.internal/a', 'http://a.de:8080/', 'file:///etc/passwd']) { neu(); globalThis.fetch = async () => { T.net = 1; return new Response(''); }; await go({ action: 'import', text: u }); ok(!T.net, 'intern gesperrt: ' + u); }
  neu(); globalThis.fetch = async () => new Response('', { status: 302, headers: { location: 'http://localhost/' } }); r = await go({ action: 'import', text: 'https://a.de/r' }); ok(r[0] === 422 && !T.calls.length, 'Weiterleitung nach innen gesperrt');
  neu(); globalThis.fetch = async () => new Response('<script type="application/ld+json">{"@type":"Recipe","name":"Suppe"}</script>'); r = await go({ action: 'import', text: 'https://a.de/r' }); ok(r[0] === 200 && /Suppe/.test(JSON.stringify(T.calls[0].messages)), 'Rezeptseite gelesen');
  r = await go({ action: 'quatsch' }); ok(r[0] === 400, 'unbekannte Aktion');
};
