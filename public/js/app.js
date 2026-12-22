import { $, esc, list, chip, toast, message, fail, sheet, close, isOpen, ACT, shrink } from './ui.js';
import { sb, S, D, q, load, loadAll, add, upd, del, live, ai } from './store.js';
import { FOODS, canon, same, blocks, amount, label, inStep, stockIndex } from './foods.js';
import { MEALS, mealTarget, nextSatiety, allRecipes, rank, check, plate, normalize, toDb, fromDb, totals, boost, learned, weekNotes, cookedTags } from './logic.js';

// ---------- Zustand ----------
const ls = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('kf2.' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('kf2.' + k, JSON.stringify(v)); } catch { /* voll/gesperrt */ } } };
const hr = new Date().getHours(), today = new Date().toISOString().slice(0, 10);
const F = { who: new Set(ls.get('who', [])), meal: hr < 10 ? 'Frühstück' : hr < 15 ? 'Mittag' : 'Abend', time: ls.get('time', 45), moods: new Set(), goals: new Set(ls.get('goals', [])), prep: {}, wish: '', seed: today, show: 6, more: false, ai: ls.get('ai', []), aiBusy: false, aiErr: '', missing: new Set() };
let view = 'kochen', ALL = [], CUR = new Map(), RQ = '', RT = 'alle', VT = 'immer', stale = false;

const GOALS = { kalorienarm: '🔥 Kalorienarm', high_protein: '💪 High Protein', low_carb: '🥩 Low Carb', ballaststoffreich: '🌾 Ballaststoffreich', vegetarisch: '🥕 Vegetarisch', vegan: '🌱 Vegan', leicht_verdaulich: '🍵 Leicht verdaulich', vor_dem_training: '⚡ Vor dem Training', nach_dem_training: '🏋️ Nach dem Training', guenstig: '💶 Günstig', wenig_abwasch: '🧽 Wenig Abwasch', comfort_food: '🛋️ Comfort Food' };
const MOODS = {
  Lust: ['🍖 Deftig', '🧈 Cremig', '🌿 Leicht', '🌶️ Scharf', '✨ Knusprig', '🍋 Frisch'],
  Art: ['🍝 Pasta', '🍚 Reis', '🥔 Kartoffeln', '🍛 Curry', '🌯 Wraps', '🥗 Salat', '🥣 Bowl', '🍲 Suppe/Eintopf', '🧀 Auflauf', '🍳 Pfanne', '🔥 Ofen', '💨 Airfryer', '🥪 Brot & Toast', '🥞 Süß'],
  Küche: ['🇮🇹 Italienisch', '🥨 Bayerisch', '🥢 Asiatisch', '🌮 Mexikanisch', '🥙 Türkisch', '🫒 Griechisch', '🍛 Indisch', '🌶️ Thai', '🍔 Amerikanisch'],
  Hauptzutat: ['🍗 Hähnchen', '🥩 Rind/Hack', '🥓 Schwein', '🐟 Fisch', '🥚 Ei', '🫘 Hülsenfrüchte', '🧆 Tofu'],
};
const word = m => m.replace(/^\S+\s/, '');
const DEVICES = ['Herd', 'Backofen', 'Airfryer', 'Mikrowelle', 'Mixer', 'Pfanne', 'Topf', 'Wasserkocher', 'Sandwichmaker', 'Reiskocher', 'Slow Cooker', 'Grill'];
const CATS = { getreide: 'Beilagen & Getreide', gemuese: 'Gemüse', obst: 'Obst', fleisch: 'Fleisch & Wurst', fisch: 'Fisch', ei: 'Eier', huelse: 'Hülsenfrüchte & Tofu', milch: 'Milch & Käse', dose: 'Dosen & Gläser', wuerz: 'Würzen & Soßen', basis: 'Öl & Basis', kraeuter: 'Kräuter', nuss: 'Nüsse & Samen', suess: 'Süßes & Backen' };
const REASONS = { zu_fade: 'Zu fade', zu_scharf: 'Zu scharf', zu_salzig: 'Zu salzig', zu_trocken: 'Zu trocken', konsistenz: 'Konsistenz', zu_schwer: 'Zu schwer/fettig', zu_aufwendig: 'Zu aufwendig' };
const AIM = { 'claude-haiku-5-5': ['Sparsam', 'ca. 0,2 Cent pro Idee'], 'claude-sonnet-5-5': ['Ausgewogen', 'ca. 3 Cent pro Idee'], 'claude-opus-5-5': ['Beste Qualität', 'ca. 6 Cent pro Idee'] };

const mine = () => D.profiles.find(p => p.user_id === S.me.id);
const isMe = p => p?.user_id === S.me.id;
const people = () => { const l = D.profiles.filter(p => F.who.has(p.id)); return l.length ? l : D.profiles.slice(0, 1); };
const opt = () => ({ meal: F.meal, lowcal: F.goals.has('kalorienarm'), hp: F.goals.has('high_protein'), prep: F.prep });
const soon = p => p.expires && new Date(p.expires) - Date.now() < 3 * 864e5;
const must = () => D.pantry.filter(p => p.must_go || soon(p));
const stock = () => [...D.staples, ...D.pantry].map(x => x.name).filter(n => ![...F.missing].some(m => same(m, n)));
const date = d => new Date(d).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' });
const cent = usd => (usd * 100).toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' Cent';
const minTxt = m => m >= 90 ? `${(m / 60).toLocaleString('de-DE', { maximumFractionDigits: 1 })} Std` : `${m} Min`;
const HUE = [18, 34, 48, 95, 140, 350, 200];
const hue = t => { let h = 0; for (const c of t) h = (h * 31 + c.charCodeAt(0)) >>> 0; return HUE[h % HUE.length]; };
const pic = (r, big) => `<span class="pic ${big ? 'big' : ''}" style="--h:${hue(r.title)}"><i>${esc(r.emoji)}</i></span>`;

// ---------- Start ----------
async function boot() {
  const { data } = await sb.auth.getSession();
  S.me = data.session?.user;
  sb.auth.onAuthStateChange((_e, s) => { if (s?.user?.id !== S.me?.id) location.reload(); });
  if (!S.me) return loginView();
  try {
    const m = await q(sb.from('household_members').select('household_id').eq('user_id', S.me.id).limit(1));
    if (!m.length) return householdView();
    S.H = await q(sb.from('households').select('*').eq('id', m[0].household_id).single());
    await loadAll();
    ls.set('snap', { u: S.me.id, H: S.H, D });
  } catch (e) { // offline: letzter Stand
    const c = ls.get('snap'); if (c?.u !== S.me.id) throw e;
    S.H = c.H; Object.assign(D, c.D); toast('Offline: Du siehst den letzten Stand.', 4000);
  }
  for (const id of [...F.who]) if (!D.profiles.some(p => p.id === id)) F.who.delete(id);
  if (!F.who.size && mine()) F.who.add(mine().id);
  ALL = allRecipes(D.recipes, D.feedback);
  live(refresh);
  $('#nav').hidden = false;
  render();
  if (!mine()) { const free = D.profiles.filter(p => !p.user_id); free.length ? claimSheet(free) : editProfile(null, true); }
  else if (ls.get('cook')) resumeNote();
}
const bootSafe = () => boot().catch(e => { $('#main').innerHTML = `<div class="card center"><h2>Das hat nicht geklappt</h2><p>${esc(message(e))}</p><button class="btn" data-act="reboot">Nochmal versuchen</button></div>`; });
ACT.reboot = bootSafe;

function loginView() {
  $('#main').innerHTML = `<div class="hello">${pic({ title: 'x', emoji: '🍳' }, true)}<h1>Kochfeld</h1><p>Sagt euch, was ihr aus dem kochen könnt, was da ist. Passend für jeden am Tisch.</p></div>
  <form class="card" id="lf"><label for="em">E-Mail</label><input id="em" type="email" autocomplete="email" required>
  <label for="pw">Passwort</label><input id="pw" type="password" autocomplete="current-password" minlength="6" required>
  <button class="btn">Anmelden</button><button type="button" class="btn sec" data-act="signup">Neu registrieren</button></form>`;
  const cred = () => ({ email: $('#em').value.trim(), password: $('#pw').value });
  $('#lf').onsubmit = async e => { e.preventDefault(); const r = await sb.auth.signInWithPassword(cred()); if (r.error) fail(r.error); };
  ACT.signup = async () => { if (!$('#lf').reportValidity()) return; const r = await sb.auth.signUp(cred()); if (r.error) throw r.error; if (!r.data.session) toast('Fast fertig: Bitte die Mail bestätigen.', 6000); };
}
function householdView() {
  $('#main').innerHTML = `<div class="card"><h2>Neue Küche anlegen</h2><label for="hn">Name</label><input id="hn" placeholder="z. B. Unsere Küche"><button class="btn" data-act="mkhh">Anlegen</button></div>
  <div class="card"><h2>Oder einer Küche beitreten</h2><label for="code">Einladungscode</label><input id="code" autocapitalize="characters" placeholder="z. B. 7F3K2A"><button class="btn sec" data-act="joinhh">Beitreten</button></div>`;
  ACT.mkhh = async () => { await q(sb.rpc('create_household', { hname: $('#hn').value.trim() })); location.reload(); };
  ACT.joinhh = async () => { await q(sb.rpc('join_household', { code: $('#code').value })); location.reload(); };
}
function claimSheet(free) {
  sheet(`<h2>Bist du schon dabei?</h2><p class="muted">Tippe auf dein Profil oder lege ein neues an.</p>${free.map(p => `<button class="btn sec" data-act="claim" data-id="${p.id}">${esc(p.name)}, das bin ich</button>`).join('')}<button class="btn" data-act="firstProfile">Neues Profil anlegen</button>`);
}
ACT.claim = async d => { await q(sb.rpc('claim_profile', { pid: d.id })); await load('profiles'); F.who.add(d.id); close(); render(); toast('Willkommen!'); };
ACT.firstProfile = () => editProfile(null, true);

// ---------- Navigation und Neuzeichnen ----------
ACT.go = d => { view = d.go; close(); render(); scrollTo(0, 0); };
function render() {
  if (!S.H) return;
  stale = false; ALL = allRecipes(D.recipes, D.feedback);
  document.querySelectorAll('#nav button').forEach(b => { b.classList.toggle('on', b.dataset.go === view); b.setAttribute('aria-current', b.dataset.go === view ? 'page' : 'false'); });
  ({ kochen: kochenView, rezepte: rezepteView, vorrat: vorratView, profil: profilView })[view]();
}
// Live-Änderungen nie über eine Eingabe oder ein offenes Fenster zeichnen
const typing = () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '') && document.activeElement.type !== 'range';
function refresh() { if (isOpen() || typing()) stale = true; else render(); }
document.addEventListener('sheet-closed', () => stale && refresh());
document.addEventListener('focusout', () => setTimeout(() => stale && refresh(), 300));

// ---------- Kochen ----------
function results() {
  return rank({ people: people(), stock: stock(), must: must(), moods: [...F.moods], goals: [...F.goals], time: F.time >= 180 ? 999 : F.time, meal: F.meal, equipment: S.H.equipment, feedback: D.feedback, cooked: D.cooked.map(c => ({ ...c, main: (c.tags || []).find(t => t.startsWith('m:'))?.slice(2) })), recipes: ALL, seed: F.seed, prep: activePrep(), missing: [...F.missing] });
}
const activePrep = () => Object.fromEntries(people().map(p => [p.id, F.prep[p.id] || 0]));
function kochenView() {
  const pend = pending(), me = mine();
  $('#main').innerHTML = `<h1>${me ? `Hallo ${esc(me.name)}, ` : ''}was gibt’s heute?</h1>
  <div id="notes">${probeHtml()}${ls.get('cook') ? `<button class="note" data-act="resume">👩‍🍳 <b>${esc(ls.get('cook').r.title)}</b>: weiterkochen</button>` : ''}
  ${pend.length ? `<button class="note" data-act="pend">⭐ Wie war <b>${esc(pend[0].c.title)}</b>?${pend.length > 1 ? ` (+${pend.length - 1})` : ''}</button>` : ''}
  ${D.staples.length < 10 ? '<button class="note" data-act="go" data-go="vorrat">🧺 Trag kurz euren Grundvorrat ein, dann passen die Vorschläge richtig gut.</button>' : ''}</div>
  <div class="card tight">
  ${D.profiles.length > 1 ? `<div class="chips">${D.profiles.map(p => chip(p.name, F.who.has(p.id), 'who', { id: p.id })).join('')}</div>` : ''}
  <div class="seg">${Object.keys(MEALS).map(m => `<button data-act="meal" data-m="${m}" class="${F.meal === m ? 'on' : ''}">${m}</button>`).join('')}</div>
  <label class="time" for="tr"><span>Zeit</span><b id="tv"></b></label><input type="range" id="tr" min="5" max="180" step="5" value="${F.time}"></div>
  <div class="hs" id="moods"></div>
  <div id="flt"></div>
  <div class="must"><b>Muss weg</b>${must().map(p => `<span class="chip warn">${esc(p.name)}${p.expires ? ` <small>${date(p.expires)}</small>` : ''}<button data-act="unmust" data-id="${p.id}" aria-label="${esc(p.name)} entfernen">✕</button></span>`).join('')}${chip('+ Eintragen', undefined, 'mustAdd', {}, 'ghost')}</div>
  <div id="res"></div>`;
  drawMoods(); drawTime(); drawList();
  $('#tr').oninput = e => { F.time = +e.target.value; ls.set('time', F.time); drawTime(); clearTimeout(drawTime.t); drawTime.t = setTimeout(drawList, 120); };
}
const drawTime = () => $('#tv').textContent = F.time >= 180 ? 'egal' : `bis ${minTxt(F.time)}`;
function drawMoods() {
  const extra = [...F.goals].length + [...MOODS.Küche, ...MOODS.Hauptzutat].filter(m => F.moods.has(word(m))).length + Object.values(activePrep()).filter(Boolean).length;
  const x = $('#moods').scrollLeft;
  $('#moods').innerHTML = `${chip(`⚙︎ Filter${extra ? ` · ${extra}` : ''}`, extra > 0, 'filter')}${[...MOODS.Lust, ...MOODS.Art].map(m => chip(m, F.moods.has(word(m)), 'mood', { m: word(m) })).join('')}`;
  $('#moods').scrollLeft = x;
}
const kcalTxt = c => c.per.length > 1 ? c.per.map(p => `${esc(p.name)} ${p.kcal}`).join(' · ') + ' kcal' : `${c.per[0].kcal} kcal · ${c.per[0].protein} g Eiweiß`;
function badges(r, k) {
  const b = [];
  if (k.missing.length) b.push(`<span class="badge miss">fehlt: ${esc(k.missing.join(', '))}</span>`); else b.push('<span class="badge ok">alles da</span>');
  if (k.uses.length) b.push(`<span class="badge use">verbraucht ${esc(k.uses.join(', '))}</span>`);
  if (r.fav) b.push('<span class="badge fav">★ Favorit</span>');
  if (r.src === 'ki') b.push('<span class="badge">✨ KI</span>'); if (r.src === 'eigen') b.push('<span class="badge">euer Rezept</span>');
  return b.join('');
}
function dish(r, k, c = plate(r, people(), { ...opt(), prep: activePrep() })) {
  CUR.set(r.key, r);
  return `<button class="dish" data-act="open" data-key="${esc(r.key)}">${pic(r)}<span class="d"><b class="ttl">${esc(r.title)}</b><span class="meta">${minTxt(r.min)} · ${kcalTxt(c)}</span><span class="bd">${badges(r, k)}</span></span></button>`;
}
function drawList() {
  const el = $('#res'); if (!el) return;
  const l = results(), ps = people();
  const aiL = F.ai.map(r => ({ r, k: check(r, stockIndex(stock()), ps, must()) })).filter(x => !x.k.bad);
  const n = l.filter(x => !x.k.missing.length).length;
  const wk = weekNotes(D.cooked)[0];
  el.innerHTML = `${aiL.length ? `<div class="hd"><h2>Neue Ideen</h2><button class="link" data-act="aiClear">Ausblenden</button></div>${aiL.map(x => dish(x.r, x.k)).join('')}` : ''}
  <div class="hd"><h2>${l.length ? 'Passt heute' : 'Nichts gefunden'}</h2>${l.length > 3 ? '<button class="link" data-act="shuffle">🎲 Mischen</button>' : ''}</div>
  ${l.length ? `<p class="muted small lead">${n ? `${n} Gericht${n > 1 ? 'e' : ''}, für die alles da ist.` : 'Für diese Auswahl fehlt überall eine Kleinigkeit.'}${wk ? ' ' + esc(wk) : ''}</p>` : `<div class="card"><p>Mit dieser Auswahl passt kein Gericht aus dem Kochbuch. Nimm einen Filter weg, gib mehr Zeit oder frag die KI.</p><button class="btn sec" data-act="clear">Filter zurücksetzen</button></div>`}
  ${l.slice(0, F.show).map(x => dish(x.r, x.k)).join('')}
  ${l.length > F.show ? `<button class="btn sec" data-act="moreRes">Mehr zeigen (${l.length - F.show})</button>` : ''}
  <div class="card ai"><h2>✨ Lust auf was Neues?</h2><p class="muted small">Die KI erfindet zwei Gerichte passend zu Vorrat und Auswahl oben. Dauert etwa 30 Sekunden.</p>
  <input id="wish" placeholder="Wunsch, z. B. was mit Kartoffeln und Hack" value="${esc(F.wish)}" ${F.aiBusy ? 'disabled' : ''}>
  ${F.aiErr ? `<div class="note err">${esc(F.aiErr)}</div>` : ''}<button class="btn" data-act="aiGo" ${F.aiBusy ? 'disabled' : ''}>${F.aiBusy ? '<span class="spin"></span> Die KI kocht nach …' : 'Neue Ideen holen'}</button></div>`;
  $('#wish').oninput = e => F.wish = e.target.value;
}
const tog = (set, v) => set.has(v) ? set.delete(v) : set.add(v);
const again = () => { F.show = 6; drawMoods(); drawList(); };
Object.assign(ACT, {
  who: d => { if (F.who.has(d.id) && F.who.size === 1) return toast('Mindestens eine Person isst mit.'); tog(F.who, d.id); ls.set('who', [...F.who]); render(); },
  meal: d => { F.meal = d.m; F.show = 6; render(); },
  mood: d => { tog(F.moods, d.m); again(); if (isOpen()) filterSheet(); },
  goal: d => { tog(F.goals, d.k); ls.set('goals', [...F.goals]); again(); filterSheet(); },
  prep: d => { F.prep[d.id] = +d.d; again(); filterSheet(); },
  filter: () => filterSheet(),
  clear: () => { F.moods.clear(); F.goals.clear(); F.prep = {}; F.missing.clear(); F.time = Math.max(F.time, 45); ls.set('goals', []); close(); render(); },
  moreRes: () => { F.show += 10; drawList(); },
  shuffle: () => { F.seed = Math.random().toString(36); F.show = 6; drawList(); },
  unmust: async d => { const p = D.pantry.find(x => x.id === d.id); await upd('pantry', d.id, { must_go: false, ...(soon(p) ? { expires: null } : {}) }); await load('pantry'); render(); },
  mustAdd: () => mustSheet(),
  aiGo: () => { aiSuggest(); }, aiClear: () => { F.ai = []; ls.set('ai', []); drawList(); },
  open: d => { const r = CUR.get(d.key) || ALL.find(x => x.key === d.key); if (r) recipeSheet(r); },
  pend: () => { const x = pending()[0]; if (x) rateSheet({ pid: x.pid, cooked: x.c, r: ALL.find(r => r.id === x.c.recipe_id) }); },
  resume: () => cookMode(),
});
function filterSheet() {
  const grp = g => `<h3>${g}</h3><div class="chips">${MOODS[g].map(m => chip(m, F.moods.has(word(m)), 'mood', { m: word(m) })).join('')}</div>`;
  const sc = isOpen() ? $('#sheet .sheet-in').scrollTop : 0;
  sheet(`<h2>Filter</h2><h3>Ziele</h3><div class="chips">${Object.entries(GOALS).map(([k, v]) => chip(v, F.goals.has(k), 'goal', { k })).join('')}</div>${grp('Küche')}${grp('Hauptzutat')}
  <h3>Meal Prep</h3><p class="muted small">Für wie viele zusätzliche Tage soll es reichen?</p>${people().map(p => `<div class="pick"><b>${esc(p.name)}</b><div class="seg">${[0, 1, 2, 3, 4].map(d => `<button data-act="prep" data-id="${p.id}" data-d="${d}" class="${(F.prep[p.id] || 0) === d ? 'on' : ''}">${d ? '+' + d : 'nur heute'}</button>`).join('')}</div></div>`).join('')}
  <div class="foot"><button class="btn sec" data-act="clear">Zurücksetzen</button><button class="btn" data-act="close">${results().length} Gerichte zeigen</button></div>`, { keep: true });
  $('#sheet .sheet-in').scrollTop = sc;
}
function mustSheet() {
  const cand = D.pantry.filter(p => !p.must_go && !soon(p)).slice(0, 12);
  sheet(`<h2>Was muss weg?</h2><p class="muted small">Kommt bevorzugt in die Vorschläge, wenn es passt.</p><div class="row"><input id="mg" placeholder="z. B. Schinken, Sahne" enterkeyhint="done"><button class="btn small" data-act="mustSave">OK</button></div><div class="chips sug" id="mgs"></div>${cand.length ? `<h3>Schon im Vorrat</h3><div class="chips">${cand.map(p => chip(p.name, undefined, 'mustPick', { n: p.name })).join('')}</div>` : ''}`);
  suggestFoods($('#mg'), $('#mgs')); $('#mg').onkeydown = e => { if (e.key === 'Enter') ACT.mustSave().catch(fail); }; $('#mg').focus();
  ACT.mustSave = async () => { const v = list($('#mg').value); if (!v.length) return close(); await addPantry(v, { must_go: true }); close(); render(); };
  ACT.mustPick = async d => { await addPantry([d.n], { must_go: true }); close(); render(); };
}

// ---------- KI ----------
const never = ps => [...new Set(ps.flatMap(p => [...p.intolerances, ...p.dislikes]))];
async function aiSuggest() {
  if (F.aiBusy) return;
  F.aiBusy = true; F.aiErr = ''; drawList();
  const ps = people();
  try {
    const data = await ai({ action: 'suggest', count: 2, input: {
      wunsch: F.wish, lust: [...F.moods], ziele: [...F.goals], mahlzeit: F.meal, zeit_min: F.time >= 180 ? 180 : F.time, geraete: S.H.equipment, meal_prep_tage: Math.max(0, ...Object.values(activePrep())),
      personen: ps.map(p => ({ name: p.name, stil: p.style, mag_gern: p.likes, notizen: p.notes, gelernt: learned(D.feedback, p.id, D.recipes) })), nie: never(ps),
      vorrat: [...D.staples.filter(s => s.level !== 'meistens'), ...D.pantry].map(s => s.name).filter(n => stock().includes(n)), vielleicht_da: D.staples.filter(s => s.level === 'meistens').map(s => s.name).filter(n => stock().includes(n)), muss_weg: must().map(p => p.name),
      nicht_vorschlagen: [...new Set([...F.ai.map(r => r.title), ...D.cooked.slice(0, 10).map(c => c.title), ...ALL.map(r => r.title)])].slice(0, 130) } });
    const st = stockIndex(stock()), neu = data.recipes.map(r => normalize(r, data.db, 'ki')), ok = neu.filter(r => !check(r, st, ps, []).bad);
    if (!ok.length) throw new Error('Die Ideen enthielten etwas, das ihr nicht esst. Bitte nochmal versuchen.');
    F.ai = [...ok, ...F.ai].slice(0, 6); ls.set('ai', F.ai);
    toast(`${ok.length} neue Idee${ok.length > 1 ? 'n' : ''} da`);
  } catch (e) { F.aiErr = message(e); }
  F.aiBusy = false;
  if (view === 'kochen' && !typing()) { drawList(); if (!F.aiErr && !isOpen()) $('#res').scrollIntoView({ behavior: 'smooth' }); }
}
async function aiModify(r, wish) {
  const ps = people();
  sheet(`<div class="center pad">${pic(r, true)}<h2>${esc(r.title)}</h2><p><span class="spin"></span> Die KI passt das Rezept an …</p></div>`, { lock: true });
  try {
    const data = await ai({ action: 'modify', input: { wunsch: wish, rezept: { title: r.title, zeit_min: r.min, servings: 2, ingredients: r.ings.map(i => `${i.name} ${Math.round(i.g * 2)} g${i.opt ? ' (optional)' : ''}`), steps: r.steps }, vorrat: stock(), nie: never(ps), geraete: S.H.equipment } });
    if (!data.recipes[0]) throw new Error('Das hat nicht geklappt. Bitte anders formulieren.');
    const n = normalize(data.recipes[0], data.db, 'ki'), bad = check(n, stockIndex(stock()), ps, []).bad;
    if (bad) throw new Error(`Die Anpassung enthielt ${bad}. Bitte nochmal versuchen.`);
    F.ai = [n, ...F.ai].slice(0, 6); ls.set('ai', F.ai); if (view === 'kochen') drawList();
    recipeSheet(n);
  } catch (e) { fail(e); recipeSheet(r); }
}

// ---------- Rezept ----------
let R = null; // offenes Rezept: { r, k, c, gone }
const bar = (l, v, t, u) => `<div class="bar"><span>${l}</span><i><b style="width:${Math.min(100, Math.round(v / Math.max(1, t) * 100))}%"></b></i><span>${v}${u}</span></div>`;
const ingRow = i => { const a = amount(i.name, i.g); return `<span class="am">${a.a}</span><span>${esc(label(i.name, i.g))}${a.b ? ` <small>${a.b}</small>` : ''}${i.opt ? ' <small>optional</small>' : ''}</span>`; };
function recipeSheet(r, keep) {
  const ps = people(), k = check(r, stockIndex(stock()), ps, must()), eff = { ...r, ings: k.ings.length && !k.bad ? k.ings : r.ings };
  const c = plate(eff, ps, { ...opt(), prep: activePrep() });
  R = { r, k, c, gone: new Set() };
  const hints = [];
  if (k.bad) hints.push(`⚠️ Enthält ${esc(k.bad)}, das jemand von euch nicht isst.`);
  for (const [a, b] of k.subs) hints.push(`${esc(b)} statt ${esc(a)}`);
  if (k.drop.length) hints.push(`ohne ${esc(k.drop.join(', '))}`);
  if (k.soft.length) hints.push(`${esc(k.soft.join(', '))} ${k.soft.length > 1 ? 'fehlen' : 'fehlt'}, geht auch ohne`);
  const tips = c.per.map(p => { const b = boost(p, stock(), ps.find(x => x.id === p.id)); return b ? `💪 <b>${esc(p.name)}:</b> Für dein Eiweißziel passen ${b.g} g ${esc(b.name)} ${b.how} (+${b.protein} g).` : ''; }).filter(Boolean);
  const v = myVote(r);
  sheet(`<div class="top">${pic(r, true)}<h2>${esc(r.title)}</h2><p class="meta">${minTxt(r.min)}${r.keep ? ` · hält ${r.keep} Tag${r.keep > 1 ? 'e' : ''}` : ''}${r.last ? ` · zuletzt ${date(r.last)}` : ''}</p><div class="bd">${badges(r, k)}</div>${r.why ? `<p class="muted">${esc(r.why)}</p>` : ''}
  <div class="rate">${[['up', '👍', 'Mag ich'], ['down', '👎', 'Nicht so meins'], ['star', '⭐', 'Favorit']].map(([x, e, t]) => `<button data-act="rate" data-v="${x}" class="${v === x ? 'on' : ''}" aria-label="${t}">${e}<small>${t}</small></button>`).join('')}</div></div>
  <div class="card tight">${c.per.map(p => `<div class="per"><div><b>${esc(p.name)}</b><span>${c.per.length > 1 || p.days > 1 ? `${Math.round(p.share * 100)} % · ` : ''}ca. ${p.grams} g${p.days > 1 ? ` × ${p.days} Portionen` : ''}</span></div>${bar('kcal', p.kcal, p.target.kcal, '')}${bar('Eiweiß', p.protein, p.target.protein, ' g')}<div class="muted small">Fett ${p.fat} g · KH ${p.carbs} g · Ballaststoffe ${p.fiber} g</div></div>`).join('')}${tips.map(t => `<p class="tip">${t}</p>`).join('')}</div>
  <h3>Zutaten</h3>${hints.length ? `<p class="small muted">${hints.join(' · ')}</p>` : ''}
  <ul class="ing" id="ings">${c.ings.map(i => `<li><button data-act="gone" data-n="${esc(i.name)}" class="${i.miss ? 'miss' : ''}">${ingRow(i)}<em>${i.miss ? 'fehlt' : 'nicht da?'}</em></button></li>`).join('')}<li class="muted small">dazu Salz und Pfeffer</li></ul>
  <div id="gonebox"></div>
  <h3>Zubereitung</h3><ol class="steps">${r.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
  <p class="muted small">Nährwerte berechnet aus Rohmengen (BLS und Standardwerte), ohne Gewähr.${allergy(ps) ? ' Bei Allergien bitte immer die Packungen prüfen.' : ''}</p>
  <button class="btn sec" data-act="tweak">✨ Rezept anpassen lassen</button>${r.src === 'eigen' ? '<button class="btn sec" data-act="rmRec">Rezept löschen</button>' : ''}
  <div class="foot"><button class="btn sec" data-act="done">Schon gekocht</button><button class="btn" data-act="cook">👩‍🍳 Jetzt kochen</button></div>`, { full: true, keep });
  drawGone();
}
const allergy = ps => ps.some(p => p.intolerances.length);
function drawGone() {
  const m = [...R.gone, ...R.k.missing];
  $('#gonebox').innerHTML = m.length ? `<div class="note"><b>${esc(m.join(', '))}</b> ${m.length > 1 ? 'sind' : 'ist'} nicht da?<div class="chips">${chip('Rezept anpassen', undefined, 'swap')}${chip('Andere Gerichte', undefined, 'other')}</div></div>` : '';
}
Object.assign(ACT, {
  gone: (d, b) => { if (b.classList.contains('miss')) return; tog(R.gone, d.n); b.classList.toggle('gone'); drawGone(); },
  swap: async () => { const m = [...R.gone, ...R.k.missing], r = R.r; await noteMissing([...R.gone]); await aiModify(r, `Nicht vorhanden: ${m.join(', ')}. Ersetze sinnvoll oder lass es weg.`); },
  other: async () => { const g = [...R.gone]; [...g, ...R.k.missing].forEach(n => F.missing.add(n)); await noteMissing(g); close(); view = 'kochen'; render(); $('#res').scrollIntoView(); },
  tweak: () => { const r = R.r; sheet(`<h2>Was soll anders sein?</h2><div class="chips">${['Schneller', 'Schärfer', 'Milder', 'Weniger Fett', 'Mehr Gemüse', 'Vegetarisch', 'Für den Airfryer', 'Cremiger'].map(x => chip(x, undefined, 'tw', { t: x })).join('')}</div><textarea id="tw" placeholder="z. B. ohne Zwiebeln, dafür mit Lauch"></textarea><button class="btn" data-act="twGo">Anpassen</button><p class="muted small center">Dauert etwa 20 Sekunden.</p>`); ACT.tw = d => { const t = $('#tw'); t.value = [t.value.trim(), d.t].filter(Boolean).join(', '); }; ACT.twGo = async () => { const t = $('#tw').value.trim(); if (!t) return toast('Sag kurz, was anders sein soll.'); await aiModify(r, t); }; },
  rmRec: async () => { if (!confirm('Dieses Rezept wirklich löschen?')) return; await del('recipes', R.r.id); await load('recipes'); close(); render(); toast('Gelöscht'); },
  cook: () => { ls.set('cook', { r: R.r, ings: R.c.ings, per: R.c.per, i: 0, timers: [], at: Date.now() }); cookMode(); },
  done: () => cookedIt(R.r, R.c.per),
});

async function saveRecipe(r) {
  if (r.id) return r.id;
  const ex = r.src === 'buch' && D.recipes.find(x => x.catalog_key === r.key);
  r.id = ex ? ex.id : (await add('recipes', toDb(r)))[0].id;
  await load('recipes');
  const row = D.recipes.find(x => x.id === r.id); // KI-Ideen behalten ihren Verweis nach dem Speichern
  if (r.src === 'ki' && row) { F.ai = F.ai.map(x => x.key === r.key ? { ...x, id: r.id } : x); ls.set('ai', F.ai); }
  return r.id;
}

// ---------- Kochmodus ----------
let tick, lock, audio;
const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
function beep() { try { for (let k = 0; k < 6; k++) { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = k % 2 ? 660 : 880; o.connect(g).connect(audio.destination); g.gain.value = 0.25; o.start(audio.currentTime + k * 0.3); o.stop(audio.currentTime + k * 0.3 + 0.2); } } catch { /* ohne Ton */ } navigator.vibrate?.([400, 200, 400, 200, 400]); }
const wake = async () => { try { lock = await navigator.wakeLock?.request('screen'); } catch { /* nicht unterstützt */ } };
document.addEventListener('visibilitychange', () => { if (!document.hidden && tick) wake(); });
function cookMode() {
  const C = ls.get('cook'); if (!C) return render();
  const n = C.r.steps.length, save = () => ls.set('cook', C);
  const timers = () => C.timers.map((t, x) => { const s = Math.max(0, Math.round((t.end - Date.now()) / 1000)); return `<button class="note timer ${s ? '' : 'ring'}" data-act="tOff" data-x="${x}">⏲ ${esc(t.l)} <b>${s ? fmt(s) : 'fertig!'}</b><small>${s ? 'abbrechen' : 'OK'}</small></button>`; }).join('');
  const draw = () => {
    const step = C.r.steps[C.i], used = inStep(step, C.ings.map(i => i.name));
    const mins = [...new Set([...step.matchAll(/(\d+)(?:\s*(?:[–-]|bis)\s*(\d+))?\s*Min/gi)].map(m => +(m[2] || m[1])))];
    sheet(`<div class="cook"><div class="dots">${C.r.steps.map((_, x) => `<i class="${x <= C.i ? 'on' : ''}"></i>`).join('')}</div><p class="muted small">${esc(C.r.title)} · Schritt ${C.i + 1} von ${n}</p>
    <p class="step">${esc(step)}</p>
    ${used.length ? `<ul class="ing mini">${C.ings.filter(i => used.includes(i.name)).map(i => `<li>${ingRow(i)}</li>`).join('')}</ul>` : ''}
    <div class="chips">${mins.map(m => chip(`⏲ ${m} Min starten`, undefined, 'tOn', { m })).join('')}</div><div id="tm">${timers()}</div>
    <details><summary>Alle Zutaten</summary><ul class="ing mini">${C.ings.map(i => `<li>${ingRow(i)}</li>`).join('')}</ul></details>
    <div class="foot"><button class="btn sec" data-act="sPrev" ${C.i ? '' : 'disabled'}>Zurück</button><button class="btn" data-act="sNext">${C.i < n - 1 ? 'Weiter' : 'Fertig gekocht ✓'}</button></div></div>`, { full: true, onClose: stop });
  };
  const stop = () => { clearInterval(tick); tick = null; lock?.release?.().catch(() => {}); lock = null; if (view === 'kochen') stale = true; };
  clearInterval(tick);
  tick = setInterval(() => { let ring = false; for (const t of C.timers) if (!t.rang && t.end <= Date.now()) { t.rang = ring = true; } if (ring) { beep(); save(); } const el = $('#tm'); if (el) el.innerHTML = timers(); }, 1000);
  Object.assign(ACT, {
    tOn: d => { audio ??= new (window.AudioContext || window.webkitAudioContext)(); audio.resume?.(); C.timers.push({ l: `Schritt ${C.i + 1}`, end: Date.now() + d.m * 60000 }); save(); $('#tm').innerHTML = timers(); },
    tOff: d => { C.timers.splice(+d.x, 1); save(); $('#tm').innerHTML = timers(); },
    sPrev: () => { C.i--; save(); draw(); },
    sNext: () => { if (C.i < n - 1) { C.i++; save(); draw(); } else { stop(); return cookedIt(C.r, C.per); } },
  });
  wake(); draw();
}
function resumeNote() { const C = ls.get('cook'); if (Date.now() - C.at > 5 * 36e5) { ls.set('cook', null); render(); } }

async function cookedIt(r, per) {
  const id = await saveRecipe(r);
  await upd('recipes', id, { last_cooked_at: new Date().toISOString() });
  const k = check(r, stockIndex(stock()), people(), must()), ings = (k.ings.length ? k.ings : r.ings);
  const [row] = await add('cooked', { recipe_id: id, title: r.title, profile_ids: per.map(p => p.id), portions: Object.fromEntries(per.map(p => [p.id, { kcal: p.kcal, protein: p.protein, days: p.days }])), tags: cookedTags(r) });
  ls.set('cook', null); F.missing.clear(); F.ai = F.ai.filter(x => x.key !== r.key); ls.set('ai', F.ai);
  await load('recipes', 'cooked');
  const used = D.pantry.filter(p => ings.some(i => same(i.name, p.name)));
  const nd = new Set(), up = new Set();
  sheet(`<div class="center">${pic(r, true)}<h2>Guten Appetit!</h2></div>
  ${used.length ? `<h3>Aufgebraucht?</h3><div class="chips">${used.map(p => chip(p.name, false, 'up', { id: p.id })).join('')}</div>` : ''}
  <h3>War etwas doch nicht da?</h3><div class="chips">${ings.filter(i => i.role !== 's' || i.g >= 10).map(i => chip(i.name, false, 'nd', { n: i.name })).join('')}</div>
  <div class="foot"><button class="btn sec" data-act="later">Später bewerten</button><button class="btn" data-act="rateNow">Jetzt bewerten</button></div>`, { onClose: () => { stale = true; } });
  const flip = (set, v, b) => { tog(set, v); b.classList.toggle('on'); };
  const save = async () => { for (const x of up) await del('pantry', x); if (up.size) await load('pantry'); await noteMissing([...nd]); up.clear(); nd.clear(); };
  Object.assign(ACT, { up: (d, b) => flip(up, d.id, b), nd: (d, b) => flip(nd, d.n, b), later: async () => { await save(); close(); view = 'kochen'; render(); }, rateNow: async () => { await save(); const x = pending().find(p => p.c.id === row.id); x ? rateSheet({ pid: x.pid, cooked: x.c, r }) : (close(), render()); } });
}
// „War doch nicht da“: aus „Gerade da“ löschen, „Immer da“ wird „Meistens da“
async function noteMissing(names) {
  if (!names.length) return;
  const out = [];
  for (const n of names) {
    for (const p of D.pantry.filter(p => same(p.name, n))) { await del('pantry', p.id); out.push(`${p.name} entfernt`); }
    for (const s of D.staples.filter(s => same(s.name, n) && s.level !== 'meistens')) { await upd('staples', s.id, { level: 'meistens' }); out.push(`${s.name} ist jetzt „Meistens da“`); }
  }
  await load('pantry', 'staples'); if (out.length) toast('Vorrat: ' + out.slice(0, 2).join(', '));
}

// ---------- Bewerten ----------
const raters = () => D.profiles.filter(p => isMe(p) || !p.user_id);
const voteOf = f => !f ? '' : f.rating >= 5 ? 'star' : f.rating >= 4 ? 'up' : 'down';
const myVote = r => { const p = mine() || raters()[0]; return r.id && p ? voteOf(D.feedback.find(f => f.recipe_id === r.id && f.profile_id === p.id)) : ''; };
const skipped = () => ls.get('skip', []);
function pending() {
  const ids = new Set(raters().map(p => p.id)), out = [];
  for (const c of D.cooked) { if (Date.now() - new Date(c.cooked_at) > 4 * 864e5) continue; for (const pid of c.profile_ids) if (ids.has(pid) && !skipped().includes(c.id + pid) && !D.feedback.some(f => f.cooked_id === c.id && f.profile_id === pid)) out.push({ c, pid }); }
  return out;
}
ACT.rate = async d => {
  const r = R.r, rs = raters().filter(p => people().includes(p));
  const go = async pid => {
    if (d.v === 'down') return rateSheet({ pid, r, v: 'down' });
    const id = await saveRecipe(r), ex = D.feedback.find(f => f.recipe_id === id && f.profile_id === pid && f.kind === 'vorab');
    if (ex && voteOf(ex) === d.v) { await del('feedback', ex.id); if (d.v === 'star') await upd('recipes', id, { is_favorite: false }); }
    else { const row = { rating: d.v === 'star' ? 5 : 4, reasons: [], ingredients: [], again: 'ja' }; ex ? await upd('feedback', ex.id, row) : await add('feedback', { recipe_id: id, profile_id: pid, kind: 'vorab', ...row }); await upd('recipes', id, { is_favorite: d.v === 'star' || !!r.fav }); toast(d.v === 'star' ? '⭐ Kommt öfter, wenn alles da ist' : '👍 Gemerkt'); }
    await load('feedback', 'recipes'); ALL = allRecipes(D.recipes, D.feedback); stale = true;
    const nr = ALL.find(x => x.id === id) || r; recipeSheet({ ...r, ...nr, key: r.key, why: r.why }, true);
  };
  const me = mine(); if (me && (rs.length < 2)) return go(me.id); if (rs.length === 1) return go(rs[0].id);
  sheet(`<h2>Wer bewertet?</h2>${rs.map(p => `<button class="btn sec" data-act="rWho" data-id="${p.id}">${esc(p.name)}</button>`).join('')}`); ACT.rWho = x => go(x.id);
};
// Eine Bewertung für alles: vor dem Kochen (ohne cooked) oder danach (mit Sättigung)
function rateSheet({ pid, r, cooked, v = '' }) {
  const p = D.profiles.find(x => x.id === pid), T = { v, sat: 0, reasons: new Set(), ings: new Set(), again: 'ja' }, title = r?.title || cooked?.title;
  const ings = (r?.ings || []).filter(i => i.role !== 's' || i.g >= 5);
  const draw = () => { const note = $('#nt')?.value || ''; sheet(`<h2>${esc(title)}</h2><p class="muted">${isMe(p) ? (cooked ? 'Wie war’s?' : 'Was passt dir nicht?') : `Bewertung für ${esc(p.name)}`}</p>
  ${cooked ? `<div class="rate">${[['up', '👍', 'Gut'], ['down', '👎', 'Nicht so'], ['star', '⭐', 'Super']].map(([x, e, t]) => `<button data-act="rv" data-v="${x}" class="${T.v === x ? 'on' : ''}">${e}<small>${t}</small></button>`).join('')}</div>
  <h3>Satt geworden?</h3><div class="seg">${[[-1, 'Zu wenig'], [0, 'Genau richtig'], [1, 'Zu viel']].map(([x, t]) => `<button data-act="rs" data-v="${x}" class="${T.sat === x ? 'on' : ''}">${t}</button>`).join('')}</div>` : ''}
  ${T.v === 'down' ? `<h3>Woran liegt’s?</h3><div class="chips">${Object.entries(REASONS).map(([k, l]) => chip(l, T.reasons.has(k), 'rr', { k })).join('')}</div>` : ''}
  ${T.v && ings.length ? `<h3>${T.v === 'down' ? 'Liegt es an einer Zutat?' : 'Was war besonders gut?'}</h3><div class="chips">${ings.map(i => chip(i.name, T.ings.has(i.name), 'ri', { k: i.name })).join('')}</div>` : ''}
  ${T.v === 'down' ? `<div class="chips gap">${chip('Nie wieder vorschlagen', T.again === 'nein', 'rn')}</div>` : ''}
  ${T.v && cooked ? `<label for="nt">Notiz (merkt sich Kochfeld)</label><input id="nt" value="${esc(note)}" placeholder="z. B. nächstes Mal weniger Zwiebeln">` : ''}
  <div class="foot">${cooked ? '<button class="btn sec" data-act="rSkip">Überspringen</button>' : '<button class="btn sec" data-act="close">Abbrechen</button>'}<button class="btn" data-act="rOk" ${T.v ? '' : 'disabled'}>Speichern</button></div>`, { keep: true }); };
  const nxt = async () => { const x = pending()[0]; if (x && cooked && x.c.id === cooked.id) return rateSheet({ pid: x.pid, cooked: x.c, r }); close(); render(); };
  Object.assign(ACT, {
    rv: d => { T.v = d.v; T.ings.clear(); T.reasons.clear(); T.again = 'ja'; draw(); }, rs: d => { T.sat = +d.v; draw(); }, rr: d => { tog(T.reasons, d.k); draw(); }, ri: d => { tog(T.ings, d.k); draw(); }, rn: () => { T.again = T.again === 'nein' ? 'ja' : 'nein'; draw(); },
    rSkip: () => { ls.set('skip', [...skipped(), cooked.id + pid].slice(-60)); return nxt(); },
    rOk: async () => {
      const id = r ? await saveRecipe(r) : cooked.recipe_id, note = $('#nt')?.value.trim() || '';
      const row = { rating: { star: 5, up: 4, down: 2 }[T.v], satiety: T.sat, reasons: [...T.reasons], ingredients: [...T.ings], again: T.v === 'down' && T.again === 'ja' ? 'anders' : T.again, note };
      const ex = !cooked && D.feedback.find(f => f.recipe_id === id && f.profile_id === pid && f.kind === 'vorab');
      ex ? await upd('feedback', ex.id, row) : await add('feedback', { recipe_id: id, profile_id: pid, cooked_id: cooked?.id || null, kind: cooked ? 'gekocht' : 'vorab', ...row });
      if (T.v === 'star' && id) await upd('recipes', id, { is_favorite: true });
      if (T.sat || note) await upd('profiles', pid, { ...(T.sat ? { satiety: nextSatiety(+p.satiety, T.sat) } : {}), ...(note ? { notes: [p.notes, `${title}: ${note}`].filter(Boolean).join('; ').slice(-800) } : {}) });
      await load('feedback', 'recipes', 'profiles'); toast(T.v === 'down' ? 'Danke, das merke ich mir' : 'Danke, gemerkt'); await nxt();
    },
  });
  draw();
}
// Muster in 👎 ohne Begründung erkennen und gezielt nachfragen
function probe() {
  const asked = ls.get('asked', []);
  for (const p of raters()) {
    const un = D.feedback.filter(f => f.profile_id === p.id && f.rating <= 2 && !f.reasons.length && !f.ingredients.length), cnt = {};
    for (const id of new Set(un.map(f => f.recipe_id))) for (const i of D.recipes.find(r => r.id === id)?.ingredients || []) if (i.role !== 's' && canon(i.name)?.cat !== 'basis') cnt[i.name] = (cnt[i.name] || 0) + 1;
    const h = Object.entries(cnt).filter(([n, c]) => c >= 2 && !asked.includes(p.id + n) && ![...p.dislikes, ...p.likes].some(x => blocks(x, n))).sort((a, b) => b[1] - a[1])[0];
    if (h) return { p, n: h[0], c: h[1] };
  }
}
function probeHtml() { const x = probe(); return x ? `<div class="note">🤔 ${isMe(x.p) ? 'Dir haben' : esc(x.p.name) + ' haben'} ${x.c} Gerichte mit <b>${esc(x.n)}</b> nicht gefallen. Liegt es daran?<div class="chips">${chip('Ja, weglassen', undefined, 'probe', { pid: x.p.id, n: x.n, v: 1 })}${chip('Nein', undefined, 'probe', { pid: x.p.id, n: x.n, v: '' })}</div></div>` : ''; }
ACT.probe = async d => { if (d.v) { const p = D.profiles.find(x => x.id === d.pid); await upd('profiles', d.pid, { dislikes: [...p.dislikes, d.n] }); await load('profiles'); toast(`${d.n} kommt nicht mehr vor`); } ls.set('asked', [...ls.get('asked', []), d.pid + d.n]); render(); };

// ---------- Rezepte ----------
function rezepteView() {
  $('#main').innerHTML = `<h1>Rezepte</h1><div class="row"><input id="fs" type="search" placeholder="Gericht oder Zutat suchen" value="${esc(RQ)}"><button class="btn small" data-act="imp">+ Eigenes</button></div>
  <div class="seg" style="margin-top:12px">${[['alle', 'Alle'], ['fav', 'Favoriten'], ['eigen', 'Eigene'], ['log', 'Verlauf']].map(([k, l]) => `<button data-act="rt" data-k="${k}" class="${RT === k ? 'on' : ''}">${l}</button>`).join('')}</div><div id="rl"></div>`;
  $('#fs').oninput = e => { RQ = e.target.value; if (RT === 'log') RT = 'alle'; drawRecipes(); };
  drawRecipes();
}
function drawRecipes() {
  const el = $('#rl');
  if (RT === 'log') { el.innerHTML = D.cooked.slice(0, 40).map(c => `<div class="item"><button class="link" data-act="openId" data-id="${c.recipe_id || ''}">${esc(c.title)}</button><span class="muted small">${date(c.cooked_at)}</span><button class="x" data-act="rmCook" data-id="${c.id}" aria-label="Eintrag löschen">✕</button></div>`).join('') || empty('Noch nichts gekocht.', 'Nach dem Kochen erscheint hier euer Verlauf.'); return; }
  const w = RQ.toLowerCase().trim().split(/\s+/).filter(Boolean), st = stockIndex(stock()), ps = people();
  const l = ALL.filter(r => (RT === 'fav' ? r.fav : RT === 'eigen' ? r.src !== 'buch' : true) && w.every(x => (r.title + ' ' + r.ings.map(i => i.name).join(' ') + ' ' + r.tags.join(' ')).toLowerCase().includes(x)));
  el.innerHTML = (RT === 'alle' ? `<p class="muted small lead">${l.length} Gerichte</p>` : '') + (l.sort((a, b) => (b.fav ? 1 : 0) - (a.fav ? 1 : 0) || a.title.localeCompare(b.title, 'de')).map(r => { const k = check(r, st, ps, must()); return dish(r, k.bad ? { ...k, missing: [], uses: [] } : k).replace('<span class="badge ok">alles da</span>', k.bad ? `<span class="badge miss">enthält ${esc(k.bad)}</span>` : '<span class="badge ok">alles da</span>'); }).join('')
    || (RT === 'fav' ? empty('Noch keine Favoriten.', 'Tippe bei einem Gericht auf ⭐. Favoriten kommen öfter, wenn alles da ist.') : RT === 'eigen' ? empty('Noch keine eigenen Rezepte.', 'Füge euer Lieblingsrezept als Text, Link oder Foto hinzu.') : empty('Nichts gefunden.', 'Versuch es mit einem anderen Wort.')));
}
const empty = (a, b) => `<div class="card center"><p><b>${a}</b></p><p class="muted">${b}</p></div>`;
Object.assign(ACT, {
  rt: d => { RT = d.k; if (RT === 'log') RQ = ''; render(); }, imp: () => importSheet(),
  openId: d => { const row = D.recipes.find(x => x.id === d.id), r = ALL.find(x => x.id === d.id) || (row && fromDb(row)); r ? recipeSheet(r) : toast('Dieses Rezept gibt es nicht mehr.'); },
  rmCook: async d => { if (!confirm('Eintrag aus dem Verlauf löschen?')) return; const c = D.cooked.find(x => x.id === d.id); await del('cooked', d.id); const rest = D.cooked.find(x => x.recipe_id === c.recipe_id && x.id !== c.id); if (c.recipe_id) await upd('recipes', c.recipe_id, { last_cooked_at: rest?.cooked_at || null }); await load('cooked', 'recipes', 'feedback'); render(); },
});
function importSheet() {
  sheet(`<h2>Eigenes Rezept</h2><p class="muted small">Link oder Text einfügen, oder ein Foto machen (z. B. Kochbuchseite).</p><textarea id="it" placeholder="https://… oder Rezepttext"></textarea><label for="if">Foto</label><input id="if" type="file" accept="image/*"><button class="btn" data-act="impGo">Einlesen</button><div id="ir"></div>`);
  ACT.impGo = async (_d, b) => {
    const file = $('#if').files[0], text = $('#it').value.trim(); if (!file && !text) return toast('Bitte Text, Link oder Foto angeben.');
    b.disabled = true; b.innerHTML = '<span class="spin"></span> Lese ein …';
    try {
      const data = await ai({ action: 'import', text, image: file ? await shrink(file) : undefined });
      if (!data.recipes[0]) throw new Error('Darin habe ich kein Rezept erkannt.');
      const r = normalize(data.recipes[0], data.db, 'eigen'); r.fav = true; if (!$('#ir')) return;
      $('#ir').innerHTML = `<div class="card"><h2>${esc(r.emoji)} ${esc(r.title)}</h2><p class="muted small">${minTxt(r.min)} · eine Portion ${Math.round(totals(r.ings).kcal)} kcal</p><ul class="ing mini">${r.ings.map(i => `<li>${ingRow(i)}</li>`).join('')}</ul><p class="small muted">Mengen für eine Portion, die App rechnet sie für euch hoch.</p></div><button class="btn" data-act="impSave">Speichern</button>`;
      ACT.impSave = async () => { await add('recipes', { ...toDb(r), is_favorite: true }); await load('recipes'); close(); RT = 'eigen'; view = 'rezepte'; render(); toast('Gespeichert'); };
      $('#ir').scrollIntoView({ behavior: 'smooth' });
    } finally { if (b.isConnected) { b.disabled = false; b.textContent = 'Nochmal einlesen'; } }
  };
}

// ---------- Vorrat ----------
const VTARGET = { immer: 'Immer da', meistens: 'Meistens da', da: 'Gerade da', weg: 'Muss weg' };
function suggestFoods(inp, box) {
  const draw = () => { const w = inp.value.split(',').pop().trim().toLowerCase(); box.innerHTML = w.length < 2 ? '' : FOODS.filter(f => f.cat !== 'basis' && [f.name.toLowerCase(), ...f.alias].some(a => a.startsWith(w))).slice(0, 6).map(f => `<button type="button" class="chip" data-n="${esc(f.name)}">${esc(f.name)}</button>`).join(''); };
  inp.oninput = draw;
  box.onclick = e => { const b = e.target.closest('[data-n]'); if (!b) return; const p = inp.value.split(','); p[p.length - 1] = (p.length > 1 ? ' ' : '') + b.dataset.n; inp.value = p.join(',') + ', '; box.innerHTML = ''; inp.focus(); };
}
const cap = n => { const f = canon(n); return f && f.name.toLowerCase() === n.toLowerCase() ? f.name : n.charAt(0).toUpperCase() + n.slice(1); };
async function addPantry(names, row = {}) {
  const neu = [];
  for (const n of names.map(cap)) { const ex = D.pantry.find(p => same(p.name, n)); if (ex) await upd('pantry', ex.id, row); else if (!neu.some(x => same(x.name, n))) neu.push({ name: n, ...row }); }
  if (neu.length) await add('pantry', neu); await load('pantry');
}
async function addStaples(names, level) {
  const neu = [];
  for (const n of names.map(cap)) { const ex = D.staples.find(p => same(p.name, n)); if (ex) { if (ex.level !== level) await upd('staples', ex.id, { level }); } else if (!neu.some(x => same(x.name, n))) neu.push({ name: n, level }); }
  if (neu.length) await add('staples', neu); await load('staples');
}
const putFood = (names, t) => t === 'immer' || t === 'meistens' ? addStaples(names, t) : addPantry(names, { must_go: t === 'weg' });
function vorratView() {
  const open = new Set([...document.querySelectorAll('#main details[open]')].map(d => d.dataset.k));
  const byCat = l => { const g = {}; for (const s of l) (g[canon(s.name)?.cat || 'x'] ??= []).push(s); return [...Object.keys(CATS), 'x'].filter(c => g[c]).map(c => `<div class="catrow"><small>${CATS[c] || 'Sonstiges'}</small><div class="chips">${g[c].sort((a, b) => a.name.localeCompare(b.name, 'de')).map(s => chip(s.name, undefined, 'item', { t: 'staples', id: s.id })).join('')}</div></div>`).join(''); };
  const im = D.staples.filter(s => s.level !== 'meistens'), me = D.staples.filter(s => s.level === 'meistens'), have = new Set([...D.staples, ...D.pantry].map(s => canon(s.name)?.name).filter(Boolean));
  $('#main').innerHTML = `<h1>Vorrat</h1><div class="card tight"><div class="seg">${Object.entries(VTARGET).map(([k, l]) => `<button data-act="vt" data-k="${k}" class="${VT === k ? 'on' : ''}">${l}</button>`).join('')}</div>
  <div class="row"><input id="vn" placeholder="${VT === 'immer' ? 'z. B. Nudeln, Eier, Zwiebeln' : VT === 'weg' ? 'z. B. Schinken, Sahne' : 'Lebensmittel'}" enterkeyhint="done" autocomplete="off"><button class="btn small" data-act="vadd">Dazu</button></div><div class="chips sug" id="vs"></div></div>
  ${D.pantry.length ? `<h2>Gerade da</h2><div class="chips">${D.pantry.map(p => `<button class="chip ${p.must_go || soon(p) ? 'warn' : ''}" data-act="item" data-t="pantry" data-id="${p.id}">${esc(p.name)}${p.expires ? ` <small>${date(p.expires)}</small>` : ''}</button>`).join('')}</div><p class="muted small">Rot umrandet = muss bald weg. Antippen zum Ändern.</p>` : ''}
  <h2>Immer da <small class="muted">${im.length}</small></h2>${im.length ? byCat(im) : '<p class="muted small">Was ihr praktisch immer habt. Unten könnt ihr schnell auswählen.</p>'}
  ${me.length ? `<h2>Meistens da <small class="muted">${me.length}</small></h2>${byCat(me)}` : ''}
  <h2>Schnell auswählen</h2><p class="muted small">Antippen fügt bei „${VTARGET[VT]}“ hinzu.</p>
  ${Object.entries(CATS).filter(([c]) => c !== 'basis').map(([c, l]) => { const r = FOODS.filter(f => f.cat === c && !have.has(f.name)); return r.length ? `<details data-k="${c}" ${open.has(c) ? 'open' : ''}><summary>${l} <small class="muted">${r.length}</small></summary><div class="chips">${r.map(f => chip('+ ' + f.name, undefined, 'quick', { n: f.name })).join('')}</div></details>` : ''; }).join('')}`;
  suggestFoods($('#vn'), $('#vs')); $('#vn').onkeydown = e => { if (e.key === 'Enter') ACT.vadd().catch(fail); };
}
Object.assign(ACT, {
  vt: d => { VT = d.k; const v = $('#vn').value; vorratView(); $('#vn').value = v; },
  vadd: async () => { const v = list($('#vn').value); if (!v.length) return; await putFood(v, VT); render(); toast(`${v.length > 1 ? v.length + ' Sachen' : cap(v[0])} bei „${VTARGET[VT]}“`); },
  quick: async d => { await putFood([d.n], VT); vorratView(); },
  item: d => { const x = D[d.t].find(i => i.id === d.id); if (!x) return; const cur = d.t === 'staples' ? (x.level === 'meistens' ? 'meistens' : 'immer') : x.must_go ? 'weg' : 'da';
    sheet(`<h2>${esc(x.name)}</h2><div class="chips">${Object.entries(VTARGET).map(([k, l]) => chip(l, k === cur, 'mv', { k })).join('')}</div>${d.t === 'pantry' ? `<label for="ex">Haltbar bis (optional)</label><input id="ex" type="date" value="${x.expires || ''}">` : ''}<button class="btn sec" data-act="rmItem">Aus dem Vorrat löschen</button>`);
    if ($('#ex')) $('#ex').onchange = async e => { try { await upd('pantry', x.id, { expires: e.target.value || null }); await load('pantry'); stale = true; toast('Gemerkt'); } catch (er) { fail(er); } };
    ACT.mv = async m => { const toS = m.k === 'immer' || m.k === 'meistens'; if (toS !== (d.t === 'staples')) { await putFood([x.name], m.k); await del(d.t, x.id); await load(d.t); } else await putFood([x.name], m.k); close(); render(); };
    ACT.rmItem = async () => { await del(d.t, x.id); await load(d.t); close(); render(); }; },
});

// ---------- Profile ----------
function profilView() {
  const me = mine();
  $('#main').innerHTML = `<h1>Profile</h1>${D.profiles.map(p => { const t = mealTarget(p); return `<button class="card pers" data-act="ed" data-id="${p.id}"><span class="av">${esc(p.name.charAt(0).toUpperCase())}</span><span><b>${esc(p.name)}</b> ${isMe(p) ? '<span class="badge">du</span>' : !p.user_id ? '<span class="badge">ohne Konto</span>' : ''}<small>Hauptmahlzeit ca. ${t.kcal} kcal · ${t.protein} g Eiweiß${p.dislikes.length ? ` · mag nicht: ${esc(p.dislikes.join(', '))}` : ''}</small></span></button>${!me && !p.user_id ? `<button class="btn sec" data-act="claim" data-id="${p.id}">${esc(p.name)}, das bin ich</button>` : ''}`; }).join('')}
  <button class="btn sec" data-act="newP">+ Person hinzufügen</button>
  <h2>Küche</h2><div class="card"><label for="hn">Name</label><input id="hn" value="${esc(S.H.name)}"><h3>Geräte</h3><div class="chips">${DEVICES.map(d => chip(d, S.H.equipment.includes(d), 'dev', { d })).join('')}</div>
  <h3>Einladen</h3><p class="muted small">Registrieren, Code eingeben und das eigene Profil antippen.</p><div class="row"><input readonly value="${esc(S.H.invite_code)}" aria-label="Einladungscode"><button class="btn small sec" data-act="copy">Teilen</button></div></div>
  <h2>KI</h2><div class="card"><p class="muted small">Das Kochbuch ist immer kostenlos. Die KI kostet nur bei neuen Ideen, Anpassungen und beim Einlesen.</p><div class="chips">${Object.entries(AIM).map(([k, v]) => chip(v[0], S.H.ai_model === k, 'aim', { k })).join('')}</div><p class="small muted">${esc(AIM[S.H.ai_model]?.[1] || '')}</p><p id="aic" class="small"></p></div>
  <h2>Konto</h2><div class="card"><p class="small muted">${esc(S.me.email || '')}</p><button class="btn sec" data-act="pw">Passwort ändern</button><button class="btn sec" data-act="out">Abmelden</button></div>
  <p class="muted small center">Nährwerte: Bundeslebensmittelschlüssel (BLS) 4.0, Max Rubner-Institut, CC BY 4.0, ergänzt um übliche Standardwerte. Keine medizinische Beratung.</p>`;
  $('#hn').onchange = async e => { try { const name = e.target.value.trim() || 'Unsere Küche'; await upd('households', S.H.id, { name }); S.H.name = name; toast('Gespeichert'); } catch (x) { fail(x); } };
  sb.from('ai_usage').select('*').eq('household_id', S.H.id).gte('day', today.slice(0, 8) + '01').then(({ data }) => { const el = $('#aic'); if (el && data) { const c = data.reduce((a, d) => a + +d.cost_usd, 0), n = data.reduce((a, d) => a + d.count, 0); el.innerHTML = `Diesen Monat: <b>${cent(c)}</b> für ${n} Anfrage${n === 1 ? '' : 'n'}`; } });
}
Object.assign(ACT, {
  ed: d => editProfile(D.profiles.find(p => p.id === d.id)), newP: () => editProfile(null),
  dev: async d => { const e = S.H.equipment.includes(d.d) ? S.H.equipment.filter(x => x !== d.d) : [...S.H.equipment, d.d]; await upd('households', S.H.id, { equipment: e }); S.H.equipment = e; render(); },
  copy: async () => { const t = `Komm in unsere Küche bei Kochfeld: ${location.origin}${location.pathname} – Code ${S.H.invite_code}`; if (navigator.share) await navigator.share({ text: t }).catch(() => {}); else { await navigator.clipboard.writeText(t); toast('Kopiert'); } },
  aim: async d => { await upd('households', S.H.id, { ai_model: d.k }); S.H.ai_model = d.k; render(); },
  out: async () => { ['snap', 'ai', 'cook', 'who'].forEach(k => localStorage.removeItem('kf2.' + k)); await sb.auth.signOut({ scope: 'local' }); },
  pw: () => { sheet('<h2>Neues Passwort</h2><input id="np" type="password" autocomplete="new-password" placeholder="mindestens 8 Zeichen"><button class="btn" data-act="pwOk">Speichern</button>'); ACT.pwOk = async () => { const v = $('#np').value; if (v.length < 8) return toast('Bitte mindestens 8 Zeichen.'); const { error } = await sb.auth.updateUser({ password: v }); if (error) throw error; close(); toast('Passwort geändert'); }; },
});
function editProfile(p, first = false) {
  const d = p || { name: '', sex: 'm', birth_year: 1998, height_cm: 175, weight_kg: 75, activity: 1.55, goal: 'halten', style: 'ausgewogen', protein_per_kg: 1.6, meal_share: 0.4, satiety: 1, intolerances: [], dislikes: [], likes: [], notes: '' };
  const near = (v, a) => a.reduce((x, y) => Math.abs(y - v) < Math.abs(x - v) ? y : x);
  const sel = (id, l, cur, opts) => `<div><label for="${id}">${l}</label><select id="${id}">${opts.map(([v, t]) => `<option value="${v}" ${String(v) === String(cur) ? 'selected' : ''}>${t}</option>`).join('')}</select></div>`;
  const num = (id, l, v, a, b) => `<div><label for="${id}">${l}</label><input id="${id}" type="number" inputmode="numeric" min="${a}" max="${b}" value="${v}" required></div>`;
  sheet(`<form id="pf"><h2>${first ? 'Dein Profil' : p ? esc(p.name) : 'Neue Person'}</h2><p class="muted small">Daraus berechnet Kochfeld die passenden Portionen.</p>
  <label for="f_name">Name</label><input id="f_name" value="${esc(d.name)}" required maxlength="40">
  <div class="row">${sel('f_sex', 'Geschlecht', d.sex, [['m', 'männlich'], ['w', 'weiblich']])}${num('f_by', 'Geburtsjahr', d.birth_year, 1920, 2022)}</div><div class="row">${num('f_h', 'Größe (cm)', d.height_cm, 100, 230)}${num('f_w', 'Gewicht (kg)', d.weight_kg, 25, 250)}</div>
  ${sel('f_act', 'Alltag und Sport', near(d.activity, [1.3, 1.45, 1.55, 1.7, 1.85]), [[1.3, 'wenig Bewegung'], [1.45, 'leicht aktiv (1–2× Sport)'], [1.55, 'aktiv (3–4× Sport)'], [1.7, 'sehr aktiv (5+× Sport)'], [1.85, 'extrem (2× täglich)']])}
  <div class="row">${sel('f_goal', 'Ziel', d.goal, [['halten', 'Gewicht halten'], ['aufbau', 'Muskelaufbau'], ['abnehmen', 'Abnehmen']])}${sel('f_style', 'Essstil', d.style, [['sportlich', 'sportlich'], ['ausgewogen', 'ausgewogen'], ['genuss', 'Genuss']])}</div>
  ${sel('f_sat', 'Wie viel isst die Person?', near(d.satiety, [0.85, 1, 1.15, 1.3]), [[0.85, 'eher wenig'], [1, 'normal'], [1.15, 'viel'], [1.3, 'sehr viel']])}<p class="muted small">Passt sich über „Satt geworden?“ von selbst an.</p>
  <label for="f_int">Allergien und Unverträglichkeiten</label><input id="f_int" value="${esc(d.intolerances.join(', '))}" placeholder="z. B. Laktose, Nüsse"><label for="f_dis">Mag nicht (kommt nie vor)</label><input id="f_dis" value="${esc(d.dislikes.join(', '))}" placeholder="z. B. Pilze, Oliven, Koriander"><label for="f_lik">Mag besonders</label><input id="f_lik" value="${esc(d.likes.join(', '))}" placeholder="z. B. Sahne, Käse, Pasta">
  <details><summary>Feineinstellung</summary><div class="row">${sel('f_pk', 'Eiweiß pro kg', near(d.protein_per_kg, [1, 1.2, 1.4, 1.6, 1.8, 2, 2.2]), [1, 1.2, 1.4, 1.6, 1.8, 2, 2.2].map(v => [v, `${String(v).replace('.', ',')} g`]))}${sel('f_ms', 'Hauptmahlzeit', near(d.meal_share, [0.3, 0.35, 0.4, 0.45, 0.5]), [0.3, 0.35, 0.4, 0.45, 0.5].map(v => [v, `${Math.round(v * 100)} % vom Tag`]))}</div><label for="f_nt">Notizen für die KI</label><textarea id="f_nt">${esc(d.notes)}</textarea></details>
  <button class="btn">Speichern</button>${p && !p.user_id ? '<button type="button" class="btn sec" data-act="delP">Person löschen</button>' : ''}</form>`);
  $('#pf').onsubmit = async e => {
    e.preventDefault(); const btn = e.submitter; if (btn) btn.disabled = true;
    const sat = +$('#f_sat').value, row = { name: $('#f_name').value.trim(), sex: $('#f_sex').value, birth_year: +$('#f_by').value, height_cm: +$('#f_h').value, weight_kg: +$('#f_w').value, activity: +$('#f_act').value, goal: $('#f_goal').value, style: $('#f_style').value, protein_per_kg: +$('#f_pk').value, meal_share: +$('#f_ms').value, satiety: p && near(p.satiety, [0.85, 1, 1.15, 1.3]) === sat ? p.satiety : sat, intolerances: list($('#f_int').value), dislikes: list($('#f_dis').value), likes: list($('#f_lik').value), notes: $('#f_nt').value.trim() };
    try { if (p) await upd('profiles', p.id, row); else { const [r] = await add('profiles', { ...row, user_id: first ? S.me.id : null }); F.who.add(r.id); ls.set('who', [...F.who]); } await load('profiles'); close(); render(); } catch (x) { fail(x); if (btn) btn.disabled = false; }
  };
  ACT.delP = async () => { if (!confirm(`${p.name} wirklich löschen? Bewertungen gehen verloren.`)) return; await del('profiles', p.id); F.who.delete(p.id); await load('profiles', 'feedback'); close(); render(); };
}

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
bootSafe();
