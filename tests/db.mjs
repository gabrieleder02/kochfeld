// Rechte, Schalter, Budget, Teilen, Kauf, Sicherung: gegen ein echtes Postgres mit unserem Schema. Start: bash tests/db.sh
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
let gut = 0; const fehler = [];
const sql = (q, uid, rolle = uid ? 'authenticated' : uid === null ? 'anon' : '') => new Promise((ok, no) => execFile('psql', ['-qtAX', '-v', 'ON_ERROR_STOP=1', '-c', (rolle ? `set role ${rolle}; set request.jwt.sub = '${uid || ''}'; ` : '') + q], { maxBuffer: 1e8 }, (e, o, err) => e ? no(new Error(err)) : ok(o.trim())));
const pruef = (name, ok, info = '') => { if (ok) gut++; else { fehler.push(name); console.log('FEHLER', name, info); } };
const nein = async (name, p, re = /./) => { try { const o = await p; pruef(name, false, 'ging durch: ' + o); } catch (e) { pruef(name, re.test(e.message), e.message); } };
const konto = async (name, meta = {}) => { const id = randomUUID(); await sql(`insert into auth.users(id, email, raw_user_meta_data) values ('${id}', '${name}@kochfeld.gabrieleder.workers.dev', '${JSON.stringify(meta)}')`); return id; };
const j = async (q, u) => JSON.parse(await sql(`select row_to_json(x) from (${q}) x`, u));
const PROFIL = "sex, birth_year, height_cm, weight_kg, goal, intolerances, notes", WERT = "'w', 1985, 160, 92, 'abnehmen', '{Erdnüsse}', 'geheim'";

// ---------- Zustand 1: geschlossen ----------
await nein('zu: Fremde können kein Konto anlegen', konto('fremd'), /öffnet bald/);
await sql('update app_settings set vertraege_ok = true'); const B = await konto('chef'); const HB = await sql(`select create_household('Betreiber')`, B); await sql(`update households set plan = 'betreiber' where id = '${HB}'`);
await sql(`insert into consents(user_id, kind) values (auth.uid(), 'gesundheit')`, B);
await sql(`insert into profiles(household_id, user_id, name, ${PROFIL}) values ('${HB}', '${B}', 'Chef', ${WERT})`, B);
await sql('update app_settings set vertraege_ok = false');
await nein('zu: falscher Einladungscode reicht nicht', konto('trick', { kueche: 'ABCDEF0123456789' }), /öffnet bald/);
const code = await sql(`select invite_code from households where id = '${HB}'`), E = await konto('partner', { kueche: code }); pruef('zu: echte Einladung geht', !!E);
await sql(`select join_household('${code}')`, E); await sql(`insert into consents(user_id, kind) values (auth.uid(), 'gesundheit')`, E);
await sql(`insert into profiles(household_id, user_id, name, ${PROFIL}) values ('${HB}', '${E}', 'Partner', ${WERT})`, E);
let p = await j(`select * from profiles where user_id = '${E}'`);
pruef('zu: Körperdaten und Allergien landen nicht auf dem Server', p.weight_kg == 72 && p.birth_year === 1990 && p.goal === 'halten' && !p.intolerances.length && p.notes === '' && p.lokal === true, JSON.stringify(p));
await sql(`update profiles set weight_kg = 95, intolerances = '{Soja}', likes = '{Käse}', lokal = false where user_id = '${E}'`, E); p = await j(`select * from profiles where user_id = '${E}'`);
pruef('zu: auch beim Ändern nicht', p.weight_kg == 72 && !p.intolerances.length && p.likes[0] === 'Käse');
await sql(`update profiles set weight_kg = 60, name = 'Chef 2' where user_id = '${B}'`, B); p = await j(`select * from profiles where user_id = '${B}'`); pruef('zu: Bestehendes bleibt erhalten', p.weight_kg == 92 && p.intolerances[0] === 'Erdnüsse' && p.name === 'Chef 2');
pruef('zu: Stand meldet geschlossen', await sql('select offen, ki, kauf from stand()', null) === 'f|f|f');
await sql('update app_settings set ki_ok = true, kauf_ok = true, abo_on = true'); pruef('zu: KI nur für den Betreiber, Kauf aus', await sql('select offen, ki, kauf from stand()', null) === 'f|f|f' && await sql('select ki from stand()', B) === 't');
await nein('Schalter: Fremde dürfen nicht', sql('select betreiber_schalter(true)', null), /permission denied/);
// ---------- Zustand 2: offen ----------
await sql('select betreiber_schalter(true)', B); pruef('offen: Schalter wirkt', await sql('select offen, ki, kauf from stand()', null) === 't|t|t');
const X = await konto('kueche_x'), Y = await konto('kueche_y'); const HX = await sql(`select create_household('X')`, X), HY = await sql(`select create_household('Y')`, Y);
await nein('offen: nur Nutzernamen, keine fremden Mails', sql(`insert into auth.users(email) values ('opfer@example.com')`), /Nutzernamen/);
await sql(`insert into profiles(household_id, user_id, name, ${PROFIL}) values ('${HX}', '${X}', 'Ix', ${WERT})`, X); p = await j(`select * from profiles where user_id = '${X}'`); pruef('offen ohne Zustimmung: nichts gespeichert', p.weight_kg == 72 && !p.intolerances.length && p.lokal);
await sql(`insert into consents(user_id, kind) values (auth.uid(), 'gesundheit')`, X); await sql(`update profiles set ${PROFIL.split(', ').map((k, i) => `${k} = ${WERT.split(', ')[i]}`).join(', ')}, lokal = false where user_id = '${X}'`, X);
p = await j(`select * from profiles where user_id = '${X}'`); pruef('offen mit Zustimmung: gespeichert', p.weight_kg == 92 && p.intolerances[0] === 'Erdnüsse' && !p.lokal);
await sql('select forget_body()', X); p = await j(`select * from profiles where user_id = '${X}'`); pruef('Widerruf löscht Angaben und Zustimmung', p.weight_kg == 72 && !p.intolerances.length && p.notes === '' && await sql(`select count(*) from consents where user_id = '${X}'`) === '0');
await nein('Zustimmung für andere geht nicht', sql(`insert into consents(user_id, kind) values ('${Y}', 'gesundheit')`, X), /row-level security/);

// ---------- Zwei fremde Küchen ----------
for (const t of ['staples', 'pantry']) await sql(`insert into ${t}(household_id, name) values ('${HX}', 'Reis')`, X);
await sql(`insert into recipes(household_id, title, source, quelle, steps) values ('${HX}', 'Eigenes', 'favorit', 'eigen', '["Kochen"]'), ('${HX}', 'Eingelesen', 'favorit', 'https://example.com/r', '["Fremder Text"]'), ('${HX}', 'Vom Freund', 'favorit', 'freund', '[]')`, X);
await sql(`insert into cooked(household_id, title, profile_ids) values ('${HX}', 'Eigenes', '{}')`, X); await sql(`insert into plans(household_id, recipe, eat_at, meal, profile_ids) values ('${HX}', '{}', now() + interval '1 day', 'Abend', '{}')`, X);
for (const t of ['households', 'household_members', 'profiles', 'staples', 'pantry', 'recipes', 'cooked', 'feedback', 'plans', 'ai_usage', 'consents', 'subscriptions']) {
  const k = t === 'households' ? 'id' : ['consents', 'subscriptions'].includes(t) ? 'user_id' : 'household_id', v = k === 'user_id' ? X : HX;
  pruef(`fremd lesen: ${t}`, await sql(`select count(*) from ${t} where ${k} = '${v}'`, Y) === '0');
  if (!['ai_usage', 'household_members', 'consents', 'subscriptions'].includes(t)) { const f = t === 'households' ? "name = 'gehackt'" : t === 'plans' ? "meal = 'x'" : ['recipes', 'cooked'].includes(t) ? "title = 'x'" : t === 'feedback' ? "note = 'x'" : "name = 'x'"; pruef(`fremd ändern: ${t}`, await sql(`with u as (update ${t} set ${f} where ${k} = '${v}' returning 1) select count(*) from u`, Y) === '0'); }
  if (!['households', 'household_members', 'ai_usage', 'subscriptions', 'consents'].includes(t)) pruef(`fremd löschen: ${t}`, await sql(`with u as (delete from ${t} where ${k} = '${v}' returning 1) select count(*) from u`, Y) === '0');
}
for (const t of ['staples', 'pantry']) await nein(`fremd anlegen: ${t}`, sql(`insert into ${t}(household_id, name) values ('${HX}', 'Gift')`, Y), /row-level security/);
await nein('fremder Küche ohne Code beitreten', sql(`insert into household_members values ('${HX}', '${Y}')`, Y), /permission denied/);
for (const t of ['accounts', 'friendships', 'shares', 'kontakt', 'app_settings', 'vertrag_antraege', 'zaehler', 'reports', 'ki_anschluss']) await nein(`gesperrt: ${t}`, sql(`select * from ${t}`, Y), /permission denied/);
for (const f of [`bump_ai_usage('${HX}', 1)`, `log_ai_cost('${HX}', 1, 1, -5, 1)`, 'sichern()', 'zurueckholen(1)', `zaehle_kauf('kauf')`, `has_plus('${HX}')`, `ki_schranke('x')`]) await nein(`Server-Funktion gesperrt: ${f}`, sql(`select ${f}`, Y), /permission denied/);
pruef('Betreiber-Zahlen für Fremde leer', await sql('select betreiber_zahlen()', Y) === ''); await nein('Betreiber-Schalter für Fremde zu', sql('select betreiber_schalter(false)', Y), /kein Zugriff/);
await nein('Plus lässt sich nicht selbst eintragen', sql(`insert into subscriptions(user_id, plus_until) values (auth.uid(), now() + interval '1 year')`, Y), /permission denied/); await nein('Tarif lässt sich nicht selbst ändern', sql(`update households set plan = 'betreiber' where id = '${HY}'`, Y), /permission denied/);

// ---------- Freunde und Teilen ----------
const rid = async t => sql(`select id from recipes where title = '${t}' and household_id = '${HX}'`); const teile = (fid, r) => sql(`select share_recipe('${fid}', '${JSON.stringify(r)}')`, X);
await sql(`select friend_add('kueche_y')`, X); const fid = await sql(`select id from friendships`);
await nein('Teilen vor der Annahme geht nicht', teile(fid, { id: await rid('Eigenes') }), /nicht befreundet/); await nein('Fremde können Anfrage nicht für andere annehmen', (async () => { await sql(`select friend_accept('${fid}')`, B); if (await sql('select accepted from friendships') === 'f') throw new Error('zu'); })());
await sql(`select friend_accept('${fid}')`, Y); await teile(fid, { id: await rid('Eigenes') }); pruef('eigenes Rezept kommt an', (await sql('select recipe from inbox()', Y)).includes('Kochen')); pruef('Freund sieht Küche trotzdem nicht', await sql(`select count(*) from recipes where household_id = '${HX}'`, Y) === '0');
for (const t of ['Eingelesen', 'Vom Freund']) await nein(`${t} lässt sich nicht teilen`, teile(fid, { id: await rid(t) }), /bleiben in eurer Küche/);
await nein('Umgehung mit frei erfundenem Inhalt', teile(fid, { title: 'Kopie', steps: ['Fremder Text'], quelle: 'eigen' }), /neu laden/);
await sql(`update recipes set quelle = 'eigen' where title = 'Eingelesen'`, X); await nein('Umgehung: Quelle nachträglich ändern', teile(fid, { id: await rid('Eingelesen') }), /bleiben in eurer Küche/);
await nein('fremdes Rezept teilen', sql(`select share_recipe('${fid}', '{"id":"${await rid('Eigenes')}"}')`, Y), /gibt es nicht mehr/);
await teile(fid, { catalog_key: 'chili-con-carne', title: 'Chili', steps: ['eingeschmuggelt'] }); pruef('Kochbuch: nur der Schlüssel geht raus', !(await sql('select recipe from inbox()', Y)).includes('eingeschmuggelt'));

// ---------- Plus und KI-Budget ----------
await nein('Gratis: zweites geplantes Gericht', sql(`insert into plans(household_id, recipe, eat_at, meal, profile_ids) values ('${HX}', '{}', now() + interval '2 day', 'Abend', '{}')`, X), /Tellerpaar Plus/);
await nein('Gratis: KI gehört zu Plus', sql(`select bump_ai_usage('${HX}', 40)`, X, 'service_role'), /Tellerpaar Plus/);
await sql(`insert into subscriptions(user_id, web_until, web_abo) values ('${X}', now() + interval '1 month', 'sub_1')`); await sql(`insert into plans(household_id, recipe, eat_at, meal, profile_ids) values ('${HX}', '{}', now() + interval '2 day', 'Abend', '{}')`, X); pruef('Plus nach Kauf sofort da', (await sql(`select plus, web from my_plus('${HX}')`, X)) === 't|t');
await sql(`update subscriptions set web_until = now() - interval '1 minute'`); pruef('Plus endet mit dem Abo', (await sql(`select plus from my_plus('${HX}')`, X)) === 'f'); await sql(`update subscriptions set web_until = now() + interval '1 month'`);
await sql('update app_settings set abo_on = false'); await sql(`insert into ai_usage(household_id, day, cost_usd) values ('${HY}', date_trunc('month', current_date), 2.89)`);
const viele = await Promise.allSettled([...Array(50)].map((_, i) => sql(`select bump_ai_usage('${HY}', 40)`, Y, 'service_role'))); const sum = +await sql(`select sum(cost_usd) from ai_usage where household_id = '${HY}'`), durch = viele.filter(x => x.status === 'fulfilled').length;
pruef('50 gleichzeitige Anfragen sprengen das Budget nicht', sum <= 3 && durch >= 1 && durch <= 5, `${sum} $ ${durch}`);
await sql(`delete from ai_usage where household_id = '${HX}'`); pruef('Zahlende werden nie von Gratis-Küchen blockiert', await sql(`select bump_ai_usage('${HX}', 40)`, X, 'service_role') === '1');
await sql(`update ai_usage set count = 0, cost_usd = 0.75 where household_id = '${HX}'`); await Promise.allSettled([...Array(50)].map(() => sql(`select bump_ai_usage('${HX}', 40)`, X, 'service_role'))); pruef('auch Plus-Küchen bleiben im Budget', +await sql(`select cost_usd from ai_usage where household_id = '${HX}'`) <= 0.8);
const ip = await Promise.all([...Array(25)].map(() => sql(`select ki_schranke('gleich')`, '', 'service_role'))); pruef('Grenze je Anschluss', ip.filter(x => x === 't').length === 20);

// ---------- Aus der unabhängigen Prüfung (MAENGEL.md) ----------
await sql('update app_settings set abo_on = true');
await sql(`delete from ai_usage where household_id = '${HX}'; update ai_usage set cost_usd = 0`); const dreissig = await Promise.allSettled([...Array(30)].map(() => sql(`select bump_ai_usage('${HX}', 40)`, undefined, 'service_role'))); pruef('Tageslimit greift auch beim Aufruf durch den Server', dreissig.filter(x => x.status === 'fulfilled').length === 10, String(dreissig.filter(x => x.status === 'fulfilled').length)); await sql(`delete from ai_usage where household_id = '${HX}'`);
await nein('ai_limit ist gesperrt', sql(`select ai_limit('${HX}')`, X), /permission denied/);
const Z = await konto('kim_z'); await sql(`insert into household_members values ('${HX}', '${Z}')`); await sql(`insert into profiles(household_id, user_id, name) values ('${HX}', '${Z}', 'Kim')`, X);
await sql(`update profiles set intolerances = '{Erdnüsse}', lokal = false where user_id = '${Z}'`, X); p = await j(`select * from profiles where user_id = '${Z}'`); pruef('abgelehnte Allergie bleibt als Warnung sichtbar', p.lokal && !p.intolerances.length, JSON.stringify(p)); await sql(`delete from auth.users where id = '${Z}'; delete from profiles where name = 'Kim'`);
await sql(`delete from plans where household_id = '${HY}'`); for (const t of ['-3', '-4']) await sql(`insert into plans(household_id, recipe, eat_at, meal, profile_ids) values ('${HY}', '{}', now() + interval '${t} day', 'Abend', '{}')`, Y); await sql(`update plans set eat_at = now() + interval '1 day' where id = (select id from plans where household_id = '${HY}' limit 1)`, Y); await nein('Plus-Grenze gilt auch beim Verschieben', sql(`update plans set eat_at = now() + interval '1 day' where household_id = '${HY}' and eat_at < now()`, Y), /Tellerpaar Plus/); await sql(`delete from plans where household_id = '${HY}'`);
await sql('update app_settings set vertraege_ok = false'); const einl = await sql(`select invite_code from households where id = '${HB}'`), gast = await sql(`insert into auth.users(email, raw_user_meta_data) values ('eingeladen@kochfeld.gabrieleder.workers.dev', '{"kueche":"${einl}"}') returning id`); await nein('zu: Eingeladene bekommen keine eigene Küche', sql(`select create_household('Z')`, gast), /öffnet bald/); await nein('zu: Code einer anderen Küche öffnet nichts', sql(`insert into auth.users(email, raw_user_meta_data) select 'fremd@kochfeld.gabrieleder.workers.dev', jsonb_build_object('kueche', invite_code) from households where id = '${HX}'`), /öffnet bald/); pruef('zu: Beitreten geht', await sql(`select join_household('${einl}')`, gast) === HB); await sql(`delete from auth.users where id = '${gast}'; update app_settings set vertraege_ok = true`);

// ---------- Sicherung wirklich zurückspielen ----------
const T = +await sql('select extract(isodow from now())'), stand = async () => sql(`select (select count(*) from households) || '|' || (select count(*) from recipes) || '|' || (select count(*) from plans) || '|' || (select md5(string_agg(p::text, '' order by id)) from profiles p) || '|' || (select md5(string_agg(r::text, '' order by id)) from recipes r)`);
await sql(`update recipes set created_at = created_at`); await sql('select sichern()'); const vorher = await stand(); await nein('Sicherung ist für niemanden lesbar', sql(`select * from sicherung.profiles_${T}`, X), /permission denied/);
await sql('delete from households'); pruef('Totalverlust nachgestellt', (await sql('select count(*) from recipes')) === '0'); await sql(`select zurueckholen(${T})`); pruef('Wiederherstellung ist Zeile für Zeile gleich', await stand() === vorher, `${vorher}\n${await stand()}`);

// ---------- Konto löschen ----------
await sql(`insert into subscriptions(user_id, web_until, web_abo) values ('${X}', now() + interval '1 month', 'sub_1') on conflict (user_id) do update set web_abo = 'sub_1', web_until = excluded.web_until, web_ende = false`); await nein('Löschen mit laufendem Abo erst nach Kündigung', sql('select delete_account()', X), /zuerst das Abo/); await sql('update subscriptions set web_ende = true');
await sql(`update subscriptions set web_abo = null, web_kunde = 'cus_1' where user_id = '${X}'`); await nein('Löschen mit ungeklärtem Kauf wartet', sql('select delete_account()', X), /zuerst das Abo/); await sql('update subscriptions set web_kunde = null');
await sql('select delete_account()', X); pruef('Löschen entfernt alles von X', await sql(`select (select count(*) from auth.users where id = '${X}') + (select count(*) from households where id = '${HX}') + (select count(*) from recipes where household_id = '${HX}') + (select count(*) from profiles where user_id = '${X}') + (select count(*) from subscriptions where user_id = '${X}') + (select count(*) from friendships) + (select count(*) from shares)`) === '0'); pruef('Y bleibt unberührt', await sql(`select count(*) from households where id = '${HY}'`) === '1');
await sql(`select zaehle('besuch'); select zaehle('quatsch')`, null); pruef('Zähler ohne Personen', await sql('select was || n from zaehler') === 'besuch1');
await sql('select aufraeumen()');
console.log(`Datenbank: ${gut} ok, ${fehler.length} Fehler`); process.exit(fehler.length ? 1 : 0);
