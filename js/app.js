import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';
import { mealTarget, nextSatiety, portions, learned, weekNotes, have, MEALS, totals, libraryMatches, applyBls } from './logic.js';
let BLS = null;
const blsLoad = () => BLS ? Promise.resolve(BLS) : fetch('js/bls.json').then(r => r.json()).then(d => BLS = d).catch(() => null);

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const list = s => s.split(',').map(x => x.trim()).filter(Boolean);
const DEVICES = ['Herd', 'Backofen', 'Airfryer', 'Mikrowelle', 'Mixer', 'Pfanne', 'Topf', 'Wasserkocher', 'Sandwichmaker', 'Reiskocher', 'Slow Cooker', 'Grill'];
const STAPLE_IDEAS = {
  'Beilagen & Getreide': ['Nudeln', 'Vollkornnudeln', 'Spaghetti', 'Reis', 'Basmatireis', 'Kartoffeln', 'Süßkartoffeln', 'Couscous', 'Bulgur', 'Quinoa', 'Haferflocken', 'Mehl', 'Semmelbrösel', 'Gnocchi', 'Toast', 'Vollkornbrot', 'Wraps', 'Reisnudeln'],
  'Gemüse & Obst': ['Zwiebeln', 'Knoblauch', 'Karotten', 'Paprika', 'Zucchini', 'Brokkoli', 'Blumenkohl', 'Champignons', 'Spinat', 'Tomaten', 'Gurke', 'Salat', 'Lauch', 'Frühlingszwiebeln', 'Ingwer', 'Zitronen', 'Äpfel', 'Bananen', 'Beeren TK'],
  'Tiefkühl': ['TK-Gemüse', 'TK-Spinat', 'TK-Brokkoli', 'TK-Erbsen', 'TK-Kräuter', 'TK-Lachs', 'TK-Hähnchen', 'TK-Pommes'],
  'Eiweiß': ['Eier', 'Hähnchenbrust', 'Hackfleisch', 'Putenbrust', 'Thunfisch Dose', 'Lachs', 'Tofu', 'Kidneybohnen', 'Kichererbsen', 'Linsen', 'Weiße Bohnen', 'Edamame'],
  'Milchprodukte': ['Milch', 'Butter', 'Magerquark', 'Skyr', 'Griechischer Joghurt', 'Naturjoghurt', 'Hüttenkäse', 'Frischkäse', 'Sahne', 'Schmand', 'Käse gerieben', 'Mozzarella', 'Feta', 'Parmesan'],
  'Dosen & Gläser': ['Passierte Tomaten', 'Dosentomaten', 'Tomatenmark', 'Kokosmilch', 'Mais', 'Essiggurken', 'Pesto', 'Oliven'],
  'Würzen & Soßen': ['Brühe', 'Sojasoße', 'Senf', 'Ketchup', 'Honig', 'Essig', 'Olivenöl', 'Rapsöl', 'Paprikapulver', 'Curry', 'Kreuzkümmel', 'Oregano', 'Chiliflocken', 'Italienische Kräuter', 'Zimt', 'Erdnussbutter', 'Sriracha'],
};
const AIM = {
  'claude-opus-5-5': ['Beste Qualität', 'Claude Opus: ca. 4 Cent pro Rezept, ca. 45 s.'],
  'claude-sonnet-5-5': ['Ausgewogen', 'Claude Sonnet: ca. 1,7 Cent pro Rezept, ca. 40 s.'],
  'claude-haiku-5-5': ['Sparsam', 'Claude Haiku: ca. 0,1 Cent pro Rezept, ca. 30 s. Einfachere Rezepte.'],
};
const REASONS = { zu_scharf: 'Zu scharf', zu_fade: 'Zu fade', zu_salzig: 'Zu salzig', zu_trocken: 'Zu trocken', konsistenz: 'Konsistenz', zu_schwer: 'Zu schwer/fettig', zu_aufwendig: 'Zu aufwendig', passte_nicht: 'Lust auf anderes' };

let sb, me, H, D = { profiles: [], staples: [], pantry: [], recipes: [], cooked: [], feedback: [] };
let view = 'kochen', RQ = '';
const hr = new Date().getHours();
const F = { who: new Set(), mood: new Set(), moodText: '', time: +localStorage.kfTime || 30, extras: false, results: null, loading: false, err: '', cost: 0,
  meal: hr < 10 ? 'Frühstück' : hr < 15 ? 'Mittag' : 'Abend', goals: new Set((localStorage.kfGoals || '').split(',').filter(Boolean)), prep: {}, similar: new Set(), missing: new Set() };

const toast = t => { const e = $('#toast'); e.textContent = t; e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => e.hidden = true, 2600); };
const sheet = html => { $('#sheet .sheet-in').innerHTML = html; $('#sheet').hidden = false; };
const close = () => { $('#sheet').hidden = true; $('#sheet .sheet-in').onclick = null; };
$('#sheet').onclick = e => { if (e.target.id === 'sheet') close(); };
const fail = e => { toast(e.message || String(e)); console.error(e); };
const q = async p => { const { data, error } = await p; if (error) throw error; return data; };

// ---------- Start ----------
async function boot() {
  if (!SUPABASE_URL || !window.supabase) {
    $('#main').innerHTML = `<div class="card"><h2>Fast fertig</h2><p>Trage in <code>js/config.js</code> die Supabase-URL und den anon-Key ein (siehe README).</p></div>`;
    return;
  }
  sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  const { data } = await sb.auth.getSession();
  me = data.session?.user;
  sb.auth.onAuthStateChange((_e, s) => { if ((s?.user?.id) !== me?.id) location.reload(); });
  if (!me) return loginView();
  const m = await q(sb.from('household_members').select('household_id').eq('user_id', me.id).limit(1));
  if (!m.length) return householdView();
  H = await q(sb.from('households').select('*').eq('id', m[0].household_id).single());
  $('#hh').textContent = H.name;
  await loadAll();
  live();
  $('#nav').hidden = false;
  if (!D.profiles.length) editProfile(null, true);
  render();
}

async function loadAll() {
  const t = ['profiles', 'staples', 'pantry', 'recipes', 'cooked', 'feedback'];
  await Promise.all(t.map(load));
  const mine = D.profiles.find(p => p.user_id === me.id);
  if (!F.who.size && mine) F.who.add(mine.id);
}
async function load(t) {
  let r = sb.from(t).select('*').eq('household_id', H.id);
  if (t === 'cooked' || t === 'feedback') r = r.order(t === 'cooked' ? 'cooked_at' : 'created_at', { ascending: false }).limit(300);
  else r = r.order('created_at');
  D[t] = await q(r);
}
function live() {
  let timer, dirty = new Set();
  const ch = sb.channel('hh-' + H.id);
  for (const t of Object.keys(D)) ch.on('postgres_changes', { event: '*', schema: 'public', table: t, filter: `household_id=eq.${H.id}` }, () => {
    dirty.add(t); clearTimeout(timer);
    timer = setTimeout(async () => { const ts = [...dirty]; dirty.clear(); await Promise.all(ts.map(load)); render(); }, 400);
  });
  ch.subscribe();
}

function loginView() {
  $('#main').innerHTML = `<div class="card"><h2>Willkommen bei Kochfeld</h2>
  <p class="muted">Kochen aus dem, was da ist, passend für jeden am Tisch.</p>
  <label>E-Mail</label><input id="em" type="email" autocomplete="email">
  <label>Passwort</label><input id="pw" type="password" autocomplete="current-password">
  <button class="btn" id="in">Anmelden</button><button class="btn sec" id="up">Neu registrieren</button></div>`;
  const cred = () => ({ email: $('#em').value.trim(), password: $('#pw').value });
  $('#in').onclick = () => sb.auth.signInWithPassword(cred()).then(r => r.error && fail(r.error));
  $('#up').onclick = () => sb.auth.signUp(cred()).then(r => r.error ? fail(r.error) : !r.data.session && toast('Bestätigungs-Mail verschickt.'));
}

function householdView() {
  $('#main').innerHTML = `<div class="card"><h2>Eure Küche</h2>
  <label>Name</label><input id="hn" value="Kirchfeld">
  <button class="btn" id="mk">Küche anlegen</button></div>
  <div class="card"><h2>Oder beitreten</h2><label>Einladungscode</label><input id="code" placeholder="z. B. 7F3K2A">
  <button class="btn sec" id="jn">Beitreten</button></div>`;
  $('#mk').onclick = () => sb.rpc('create_household', { hname: $('#hn').value }).then(r => r.error ? fail(r.error) : location.reload());
  $('#jn').onclick = () => sb.rpc('join_household', { code: $('#code').value }).then(r => r.error ? fail(r.error) : location.reload());
}

// ---------- Navigation ----------
document.querySelectorAll('#nav button').forEach(b => b.onclick = () => { view = b.dataset.go; render(); scrollTo(0, 0); });
function render() {
  if (!H) return;
  document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b.dataset.go === view));
  ({ kochen: kochenView, rezepte: rezepteView, vorrat: vorratView, profil: profilView })[view]();
}
const chip = (label, on, act, extra = '') => `<button class="chip ${on ? 'on' : ''}" data-act="${act}" ${extra}>${esc(label)}</button>`;
function bind(root, handlers) {
  root.onclick = e => { const b = e.target.closest('[data-act]'); if (b && handlers[b.dataset.act]) handlers[b.dataset.act](b, e); };
}
const people = () => D.profiles.filter(p => F.who.has(p.id));

// ---------- Kochen ----------
const GOALS = { kalorienarm: '🔥 Kalorienarm', high_protein: '💪 High Protein', low_carb: '🥩 Low Carb', ballaststoffreich: '🌾 Ballaststoffreich', vegetarisch: '🥕 Vegetarisch', vegan: '🌱 Vegan', leicht_verdaulich: '🍵 Leicht verdaulich', vor_dem_training: '⚡ Vor dem Training', nach_dem_training: '🏋️ Nach dem Training', guenstig: '💶 Günstig', wenig_abwasch: '🧽 Wenig Abwasch', comfort_food: '🛋️ Comfort Food' };
const MOOD_GROUPS = {
  'Gefühl': ['🍖 Deftig', '🌿 Leicht', '🧈 Cremig', '🌶️ Scharf', '✨ Knusprig', '🍋 Frisch', '🎲 Überrasch mich'],
  'Art': ['🍝 Pasta', '🍚 Reis', '🥔 Kartoffeln', '🥗 Salat', '🥣 Bowl', '🍲 Suppe/Eintopf', '🧀 Auflauf', '🍛 Curry', '🌯 Wraps', '🍳 Pfanne', '🔥 Ofen', '💨 Airfryer', '🥪 Brot & Toast', '🥞 Süß'],
  'Küche': ['🇮🇹 Italienisch', '🥢 Asiatisch', '🌮 Mexikanisch', '🥨 Bayerisch', '🫒 Griechisch', '🍛 Indisch', '🥙 Türkisch', '🌶️ Thai', '🍔 Amerikanisch', '🥘 Spanisch'],
  'Hauptzutat': ['🍗 Hähnchen', '🥩 Rind/Hack', '🥓 Schwein', '🐟 Fisch', '🥚 Ei', '🫘 Hülsenfrüchte', '🧆 Tofu'],
};
const word = m => m.replace(/^\S+\s/, '');
const opt = () => ({ share: MEALS[F.meal], lowcal: F.goals.has('kalorienarm'), hp: F.goals.has('high_protein'), prep: F.prep });
const cent = usd => (usd * 100).toLocaleString('de-DE', { maximumFractionDigits: 2 }) + ' Cent';
const HUES = [[255, 214, 186], [255, 232, 170], [214, 236, 190], [255, 205, 205], [222, 214, 255], [196, 232, 236]];
const hero = r => { let h = 0; for (const ch of r.title) h = (h * 31 + ch.charCodeAt(0)) >>> 0; const [x, y, z] = HUES[h % HUES.length]; return `background:linear-gradient(135deg,rgb(${x},${y},${z}),rgb(${x - 25},${y - 30},${z - 30}))`; };
const pastDishes = () => { const seen = new Set(), out = []; for (const r of [...D.recipes.filter(r => r.is_favorite), ...D.cooked.map(c => D.recipes.find(r => r.id === c.recipe_id)).filter(Boolean)]) if (!seen.has(r.title)) { seen.add(r.title); out.push(r); } return out.slice(0, 12); };
const libGoalsOk = (r, goals) => [...goals].every(g => g === 'kalorienarm' || (g === 'high_protein' ? (() => { const t = totals(r.ingredients); return t.protein / Math.max(1, t.kcal) * 100 >= 7; })() : r.tags.includes(g) || (g === 'vegetarisch' && r.tags.includes('vegan'))));

function kochenView() {
  const must = D.pantry.filter(p => p.must_go);
  const notes = weekNotes(D.cooked);
  const pend = pending();
  const ppl = people();
  const genuss = ppl.filter(p => p.style === 'genuss').map(p => p.name);
  const past = pastDishes();
  const moodChips = g => MOOD_GROUPS[g].map(m => chip(m, F.mood.has(word(m)), 'mood', `data-m="${esc(word(m))}"`)).join('');
  $('#main').innerHTML = `
  ${probeHtml()}
  ${D.staples.length < 8 ? `<div class="note" data-act="gostock">🧺 Euer Grundvorrat ist fast leer – dann kann die KI kaum ausgewogen kochen. <b>Jetzt füllen →</b></div>` : ''}
  ${pend.length ? `<div class="note" data-act="pend">⭐ ${pend.length} Bewertung${pend.length > 1 ? 'en' : ''} offen – kurz antippen</div>` : ''}
  <div class="panel"><h2>Für wen kochst du?</h2>
  <div class="chips">${D.profiles.map(p => chip(p.name, F.who.has(p.id), 'who', `data-id="${p.id}"`)).join('')}</div>
  <h3>Mahlzeit</h3><div class="chips">${Object.keys(MEALS).map(m => chip(m, F.meal === m, 'meal', `data-m="${m}"`)).join('')}</div>
  ${ppl.length ? `<h3>🥡 Meal Prep – zusätzliche Tage</h3>${ppl.map(p => `<div class="pick"><b>${esc(p.name)}</b>${[0, 1, 2, 3, 4].map(d => chip(d ? '+' + d : 'nur heute', (F.prep[p.id] || 0) === d, 'prep', `data-id="${p.id}" data-d="${d}"`)).join('')}</div>`).join('')}` : ''}
  </div>
  <div class="panel"><h2>Ziele</h2>
  <div class="chips">${Object.entries(GOALS).map(([k, v]) => chip(v, F.goals.has(k), 'goal', `data-k="${k}"`)).join('')}</div>
  ${F.goals.size && genuss.length ? `<p class="muted small">Für ${esc(genuss.join(', '))} wird das unauffällig umgesetzt – kein Fitness-Essen.</p>` : ''}
  </div>
  <div class="panel"><h2>Worauf habt ihr Lust?</h2>
  <div class="chips">${moodChips('Gefühl')}</div><h3>Art</h3><div class="chips">${moodChips('Art')}</div>
  <details ${[...MOOD_GROUPS['Küche'], ...MOOD_GROUPS['Hauptzutat']].some(m => F.mood.has(word(m))) ? 'open' : ''}><summary>+ Küche & Hauptzutat</summary>
  <h3>Küche</h3><div class="chips">${moodChips('Küche')}</div><h3>Hauptzutat</h3><div class="chips">${moodChips('Hauptzutat')}</div></details>
  ${past.length ? `<h3>Von früher</h3><div class="chips">${past.map(r => chip((r.emoji || '🍽️') + ' ' + r.title, F.similar.has(r.title), 'past', `data-id="${r.id}"`)).join('')}</div>` : ''}
  <input id="mt" placeholder="Freitext: z. B. was mit Hackfleisch, Kartoffeln …" value="${esc(F.moodText)}" style="margin-top:10px">
  </div>
  <div class="panel"><h2>Zeit: <span class="big" id="tv">${F.time >= 180 ? '180+' : F.time} Min</span></h2>
  <input type="range" id="tr" min="5" max="180" step="5" value="${F.time}">
  <div class="row small muted"><span>5 Min</span><span style="text-align:right">3 Std</span></div></div>
  <div class="panel"><h2>Was muss weg?</h2>
  <div class="chips">${must.map(p => `<span class="chip warn">${esc(p.name)}${p.amount ? ' · ' + esc(p.amount) : ''}<button class="x" data-act="rmmust" data-id="${p.id}" aria-label="entfernen">✕</button></span>`).join('') || '<span class="muted small">Nichts eingetragen.</span>'}</div>
  <div class="row" style="margin-top:10px"><input id="mg" placeholder="Hinzufügen (Komma trennt)"><button class="btn small sec" data-act="addmust" style="flex:0">+</button></div>
  <label class="row small" style="margin-top:14px"><input type="checkbox" id="ex" ${F.extras ? 'checked' : ''} style="width:auto;flex:0"> <span>Getrennte Extras pro Person erlaubt</span></label>
  </div>
  ${notes.map(n => `<div class="note">${esc(n)}</div>`).join('')}
  <button class="btn" data-act="go" ${F.who.size && !F.loading ? '' : 'disabled'}>${F.loading ? 'Kocht nach …' : '🍳 Rezepte vorschlagen'}</button>
  <div id="res">${resultsHtml()}</div>`;
  $('#mt').oninput = e => F.moodText = e.target.value;
  $('#ex').onchange = e => F.extras = e.target.checked;
  $('#tr').oninput = e => { F.time = +e.target.value; $('#tv').textContent = (F.time >= 180 ? '180+' : F.time) + ' Min'; localStorage.kfTime = F.time; };
  const tog = (set, v) => set.has(v) ? set.delete(v) : set.add(v);
  bind($('#main'), {
    who: b => { tog(F.who, b.dataset.id); delete F.prep[b.dataset.id]; render(); },
    prep: b => { F.prep[b.dataset.id] = +b.dataset.d; render(); },
    meal: b => { F.meal = b.dataset.m; render(); },
    goal: b => { tog(F.goals, b.dataset.k); localStorage.kfGoals = [...F.goals].join(','); render(); },
    mood: b => { tog(F.mood, b.dataset.m); render(); },
    past: b => pastSheet(D.recipes.find(r => r.id === b.dataset.id)),
    rmmust: async b => { await q(sb.from('pantry').delete().eq('id', b.dataset.id)); await load('pantry'); render(); },
    addmust: async () => { await addPantry(list($('#mg').value), true); render(); },
    go: () => suggest(),
    lib: () => suggest(undefined, true),
    res: (b, e) => { if (!e.target.closest('[data-act="re"],[data-act="rate"]')) recipeSheet(F.results[+b.dataset.i]); },
    rate: b => rateQuick(F.results[+b.dataset.i], b.dataset.v),
    gostock: () => { view = 'vorrat'; render(); scrollTo(0, 0); },
    probe: async b => { await answerProbe(b.dataset.pid, b.dataset.n, b.dataset.v === 'ja'); },
    re: b => suggest(+b.dataset.i),
    pend: () => feedbackSheet(pend[0]),
  });
}

// Neue Vorräte ohne Dubletten (Groß-/Kleinschreibung egal)
async function addPantry(names, mustGo) {
  const cap = n => n.charAt(0).toUpperCase() + n.slice(1);
  const rows = [];
  for (const n of names.map(cap)) {
    const ex = D.pantry.find(p => p.name.toLowerCase() === n.toLowerCase());
    if (ex) { if (mustGo && !ex.must_go) await q(sb.from('pantry').update({ must_go: true }).eq('id', ex.id)); }
    else if (!rows.some(r => r.name.toLowerCase() === n.toLowerCase())) rows.push({ household_id: H.id, name: n, must_go: mustGo });
  }
  if (rows.length) await q(sb.from('pantry').insert(rows));
  await load('pantry');
}

function pastSheet(r) {
  if (!r) return;
  sheet(`<div class="hero" style="${hero(r)};border-radius:18px">${r.emoji || '🍽️'}</div>
  <h2>${esc(r.title)}</h2>
  <button class="btn green" id="again">Genau das nochmal kochen · kostenlos</button>
  <button class="btn sec" id="sim">${F.similar.has(r.title) ? 'Nicht mehr als Vorlage nutzen' : 'Etwas Ähnliches vorschlagen'}</button>
  <button class="btn sec" id="cl">Abbrechen</button>`);
  $('#cl').onclick = close;
  $('#again').onclick = () => { close(); recipeSheet({ ...r, calc: null }); };
  $('#sim').onclick = () => { F.similar.has(r.title) ? F.similar.delete(r.title) : F.similar.add(r.title); close(); render(); };
}

const bar = (v, t) => `<div class="bar"><i style="width:${Math.min(100, Math.round(v / Math.max(1, t) * 100))}%" class="${v < t * 0.85 ? 'lo' : v > t * 1.15 ? 'hi' : ''}"></i></div>`;
const perHtml = c => `<div class="pp">${c.per.map(p => `<div><span>${esc(p.name)}${p.days > 1 ? ` · 🥡 ${p.days} Tage` : ''} · ${Math.round(p.share * 100)} %</span><span><b>${Math.round(p.kcal / p.days)}</b> kcal · <b>${Math.round(p.protein / p.days)}</b> g E${p.days > 1 ? '/Tag' : ''}</span></div>
  <div class="bars">${bar(p.kcal, p.target.kcal)}${bar(p.protein, p.target.protein)}</div>`).join('')}</div>`;

function resultsHtml() {
  if (F.loading && !F.results) return '<div class="spin"></div><p class="center muted small">Die KI stellt passende Gerichte zusammen (ca. 20–30 s) …</p>';
  if (F.err) return `<div class="note">${esc(F.err)}</div>`;
  if (!F.results) {
    const n = F.who.size ? libraryNow().length : 0;
    return n ? `<button class="btn sec" data-act="lib">📚 Nur aus eurer Bibliothek (${n} passend · kostenlos)</button>` : '';
  }
  return `<h2>Vorschläge</h2>` + F.results.map((r, i) => r.busy ? '<div class="card"><div class="spin"></div></div>' : `<div class="card rc" data-act="res" data-i="${i}">
    <div class="hero" style="${hero(r)}">${esc(r.emoji || '🍽️')}<span class="t">⏱ ${r.time_min ?? '?'} Min</span></div>
    <div class="body"><div>${r.src === 'lib' ? `<span class="badge lib">📚 ${r.is_favorite ? '❤ Favorit' : 'Bibliothek'} · kostenlos</span>` : ''}${r.ingredients.some(x => x.source === 'muss_weg') ? '<span class="badge go">nutzt Muss-weg</span>' : ''}</div>
    <div class="title">${esc(r.title)}</div>${warnHtml(r)}
    ${r.why ? `<div class="muted small">${esc(r.why)}</div>` : ''}
    ${perHtml(r.calc)}
    <div class="row" style="margin-top:8px;gap:6px">${rateBtns(r, i)}<button class="btn small sec" data-act="re" data-i="${i}" style="flex:0;white-space:nowrap">🎲 Anderes</button></div></div>
  </div>`).join('') + `<p class="center muted small">${F.cost ? `KI-Kosten dieser Anfrage: ${cent(F.cost)}` : 'Komplett aus der Bibliothek – 0 Cent.'}</p>`;
}

function stockNow() { return [...D.staples.map(s => s.name), ...D.pantry.map(p => p.name)].filter(n => !F.missing.has(n)); }
function libraryNow(exclude = []) {
  const moods = [...F.mood].filter(m => m !== 'Überrasch mich');
  return libraryMatches(D.recipes, stockNow(), people(), D.feedback, F.time >= 180 ? 999 : F.time, exclude)
    .filter(r => libGoalsOk(r, F.goals) && (!moods.length || moods.some(m => r.tags.includes('lust:' + m))));
}

function buildInput(extra = {}) {
  const ppl = people();
  const o = opt();
  return {
    personen: ppl.map(p => ({
      name: p.name, stil: p.style, ziel: p.goal, ziel_pro_mahlzeit: mealTarget(p, { ...o, x: 1 + (F.prep[p.id] || 0) }),
      isst: p.satiety >= 1.15 ? 'viel – Sättigung über Eiweiß und Volumen' : p.satiety <= 0.85 ? 'wenig' : 'normal',
      unvertraeglich: p.intolerances, mag_nicht: p.dislikes, mag_gern: p.likes, notizen: p.notes, gelernt: learned(D.feedback, p.id, D.recipes),
    })),
    mahlzeit: F.meal,
    ziele: [...F.goals],
    meal_prep: ppl.filter(p => F.prep[p.id]).map(p => ({ name: p.name, zusaetzliche_tage: F.prep[p.id] })),
    lust: [...F.mood, F.moodText].filter(Boolean),
    so_aehnlich_wie: [...F.similar],
    zeit_min: F.time >= 180 ? 240 : F.time, geraete: H.equipment, extras_erlaubt: F.extras ? 'ja' : 'nein',
    immer_da: D.staples.filter(s => s.level !== 'meistens').map(s => s.name).filter(n => !F.missing.has(n)),
    meistens_da: D.staples.filter(s => s.level === 'meistens').map(s => s.name).filter(n => !F.missing.has(n)),
    vorrat: D.pantry.filter(p => !p.must_go && !F.missing.has(p.name)).map(p => p.name + (p.amount ? ` (${p.amount})` : '')),
    muss_weg: D.pantry.filter(p => p.must_go && !F.missing.has(p.name)).map(p => p.name + (p.amount ? ` (${p.amount})` : '') + (p.expires ? ` bis ${p.expires}` : '')),
    fehlt_gerade: [...F.missing],
    wochenhinweise: weekNotes(D.cooked),
    lieblingsgerichte_als_inspiration: D.recipes.filter(r => r.is_favorite).slice(0, 15).map(r => r.title),
    zuletzt_gekocht_nicht_wiederholen: D.cooked.slice(0, 7).map(c => c.title),
    ...extra,
  };
}

async function ai(body) {
  const { data, error } = await sb.functions.invoke('kochfeld-ai', { body: { household_id: H.id, ...body } });
  if (error) throw new Error((await error.context?.json?.().catch(() => null))?.error || error.message);
  if (data.error) throw new Error(data.error);
  const db = await blsLoad();
  for (const r of data.recipes || []) applyBls(r.ingredients, db);
  if (data.ingredients) applyBls(data.ingredients, db);
  if (data.recipe?.ingredients) applyBls(data.recipe.ingredients, db);
  return data;
}

// KI-Rezepte sofort in die Bibliothek, mit Zielen und Lust als Tags (für spätere kostenlose Treffer)
async function storeAll(list) {
  const extraTags = [...F.goals, ...[...F.mood].map(m => 'lust:' + m)];
  const rows = await q(sb.from('recipes').insert(list.map(r => ({
    household_id: H.id, title: r.title, emoji: r.emoji || '', source: 'ki', time_min: r.time_min, tags: [...new Set([...(r.tags || []), ...extraTags])],
    ingredients: r.ingredients.map(({ name, grams, kcal100, protein100, fat100, carbs100 }) => ({ name, grams, kcal100, protein100, fat100, carbs100 })),
    steps: r.steps,
  }))).select());
  list.forEach((r, i) => r.id = rows[i]?.id);
  load('recipes');
}

// idx gesetzt: nur dieses Rezept neu würfeln. libOnly: ohne KI.
async function suggest(idx, libOnly = false) {
  const ppl = people();
  if (!ppl.length) return;
  const o = opt();
  const fromLib = r => ({ ...r, src: 'lib', why: '', calc: portions(r.ingredients, ppl, true, o) });
  F.loading = true; F.err = '';
  try {
    if (idx === undefined) {
      const lib = libraryNow().slice(0, libOnly ? 3 : 2);
      F.results = null; F.cost = 0; render();
      let res = lib.map(fromLib);
      if (!libOnly) {
        const data = await ai({ action: 'suggest', count: 3 - lib.length, input: buildInput({ anders_als: lib.map(r => r.title) }) });
        const fresh = data.recipes.map(r => ({ ...r, src: 'ki', calc: portions(r.ingredients, ppl, true, o) }));
        await storeAll(fresh).catch(console.error);
        res = [...res, ...fresh]; F.cost = data.usage?.cost || 0;
      }
      F.results = res;
    } else {
      F.results[idx] = { ...F.results[idx], busy: true }; render();
      const titles = F.results.map(r => r.title);
      const lib = libraryNow(titles)[0];
      if (lib) F.results[idx] = fromLib(lib);
      else {
        const data = await ai({ action: 'suggest', count: 1, input: buildInput({ anders_als: titles }) });
        const r = { ...data.recipes[0], src: 'ki', calc: portions(data.recipes[0].ingredients, ppl, true, o) };
        await storeAll([r]).catch(console.error);
        F.results[idx] = r; F.cost += data.usage?.cost || 0;
      }
    }
  } catch (e) {
    if (idx === undefined) F.err = e.message; else { F.results[idx].busy = false; toast(e.message); }
  }
  F.loading = false; if (view === 'kochen') render();
}

function recipeSheet(r, idx) {
  const ppl = people().length ? people() : D.profiles.slice(0, 1);
  const c = r.calc || portions(r.ingredients, ppl, true, opt());
  const i0 = F.results ? F.results.indexOf(r) : -1;
  const miss = new Set();
  const mark = s => s === 'muss_weg' ? ' <span class="badge go">muss weg</span>' : s === 'fehlt' ? ' <span class="badge fav">fehlt</span>' : '';
  sheet(`<div class="hero" style="${hero(r)};border-radius:18px">${esc(r.emoji || '🍽️')}</div><h2>${esc(r.title)}</h2>
  ${warnHtml(r)}${r.storage ? `<div class="note">🥡 ${esc(r.storage)}</div>` : ''}
  <div class="row" style="gap:6px" id="rq">${rateBtns(r, -1)}</div>
  <div class="macro"><span>⏱ ${r.time_min ?? '?'} Min</span><span>Gesamt <b>${Math.round(c.total.kcal)}</b> kcal</span><span>E <b>${Math.round(c.total.protein)}</b> g</span><span>F <b>${Math.round(c.total.fat)}</b> g</span><span>KH <b>${Math.round(c.total.carbs)}</b> g</span></div>
  <div class="pp">${c.per.map(p => `<div><span><b>${esc(p.name)}</b>${p.days > 1 ? ` 🥡 ${p.days} Portionen` : ''}: ca. ${p.grams} g roh (${Math.round(p.share * 100)} %)</span><span>${p.kcal}/${p.target.kcal} kcal · ${p.protein}/${p.target.protein} g E</span></div>
    <div class="bars">${bar(p.kcal, p.target.kcal)}${bar(p.protein, p.target.protein)}</div><div class="small muted">Fett ${p.fat} g · KH ${p.carbs} g</div>`).join('')}</div>
  <button class="btn" id="cm">👩‍🍳 Kochmodus starten</button>
  <h3>Zutaten (gesamt) <span class="small">· Antippen, wenn etwas fehlt</span></h3><ul class="ing" id="ings">${c.ingredients.map(i => `<li data-act="miss" data-n="${esc(i.name)}">${i.grams} g ${esc(i.name)}${mark(i.source)}</li>`).join('')}</ul>
  <div id="missbox" hidden><button class="btn sec" id="rx">Ersatzrezept ohne fehlende Zutaten</button></div>
  <h3>Zubereitung</h3><ol>${r.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
  ${r.extras?.length ? `<h3>Extras</h3>${r.extras.map(x => `<div class="small"><b>${esc(x.person)}:</b> ${esc(x.text)}</div>`).join('')}` : ''}
  <p class="small muted">Nährwerte: Schätzung pro Zutat, Summen berechnet. Mengen roh.</p>
  <button class="btn" id="ck">Gekocht ✓</button>
  <button class="btn sec" id="fv">${r.is_favorite ? 'Aus Favoriten entfernen' : '❤ Als Favorit merken'}</button>
  <button class="btn sec" id="cl">Schließen</button>`);
  $('#cl').onclick = close;
  bind($('#rq'), { rate: b => rateQuick(r, b.dataset.v) });
  $('#cm').onclick = () => cookMode(r, c);
  bind($('#ings'), { miss: b => { const n = b.dataset.n; miss.has(n) ? miss.delete(n) : miss.add(n); b.classList.toggle('gone'); $('#missbox').hidden = !miss.size; } });
  $('#rx').onclick = () => {
    miss.forEach(n => F.missing.add(n));
    learnMissing([...miss]).catch(console.error);
    close(); view = 'kochen';
    if (i0 >= 0) suggest(i0); else { render(); toast('Gemerkt – jetzt neue Vorschläge holen.'); }
  };
  $('#ck').onclick = () => cookedIt(r, c).catch(fail);
  $('#fv').onclick = async () => { try { const id = await saveRecipe(r); await q(sb.from('recipes').update({ is_favorite: !r.is_favorite }).eq('id', id)); r.is_favorite = !r.is_favorite; await load('recipes'); toast(r.is_favorite ? 'Als Favorit gemerkt' : 'Entfernt'); close(); render(); } catch (e) { fail(e); } };
}

// Schritt für Schritt, große Schrift, Timer, Bildschirm bleibt an
async function cookMode(r, c) {
  let i = 0, lock = null, timers = [];
  try { lock = await navigator.wakeLock?.request('screen'); } catch { }
  const ings = c.ingredients.map(x => `${x.grams} g ${x.name}`);
  const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const draw = () => {
    const step = r.steps[i];
    const mins = [...step.matchAll(/(\d+)(?:\s*[–-]\s*(\d+))?\s*Min/gi)].map(m => +(m[2] || m[1]));
    sheet(`<div class="muted small">Schritt ${i + 1} von ${r.steps.length}</div>
    <p class="step">${esc(step)}</p>
    <div class="chips">${mins.map(m => `<button class="chip" data-act="t" data-m="${m}">⏲ ${m} Min Timer</button>`).join('')}</div>
    <div id="tm">${timers.map(t => `<div class="note">⏲ ${esc(t.label)}: <b>${fmt(Math.max(0, t.left))}</b></div>`).join('')}</div>
    <div class="row" style="margin-top:16px"><button class="btn sec" data-act="prev" ${i ? '' : 'disabled'}>Zurück</button><button class="btn" data-act="next">${i < r.steps.length - 1 ? 'Weiter' : 'Fertig'}</button></div>
    <details style="margin-top:14px"><summary class="muted">Zutaten</summary><ul class="ing">${ings.map(x => `<li>${esc(x)}</li>`).join('')}</ul></details>`);
  };
  const tick = setInterval(() => {
    let ring = false;
    for (const t of timers) { t.left--; if (t.left === 0) ring = true; }
    if (ring) { navigator.vibrate?.([400, 200, 400]); toast('⏲ Timer abgelaufen!'); }
    timers = timers.filter(t => t.left > -30);
    const el = $('#tm'); if (el) el.innerHTML = timers.map(t => `<div class="note">⏲ ${esc(t.label)}: <b>${t.left > 0 ? fmt(t.left) : 'fertig!'}</b></div>`).join('');
    if ($('#sheet').hidden) { clearInterval(tick); lock?.release?.(); }
  }, 1000);
  draw();
  bind($('#sheet .sheet-in'), {
    t: b => { timers.push({ label: `Schritt ${i + 1}`, left: +b.dataset.m * 60 }); },
    prev: () => { i--; draw(); },
    next: () => { if (i < r.steps.length - 1) { i++; draw(); } else { close(); recipeSheet(r); } },
  });
}

async function saveRecipe(r) {
  if (r.id) return r.id;
  const row = await q(sb.from('recipes').insert({
    household_id: H.id, title: r.title, emoji: r.emoji || '', source: 'ki', time_min: r.time_min, tags: r.tags,
    ingredients: r.ingredients.map(({ name, grams, kcal100, protein100, fat100, carbs100 }) => ({ name, grams, kcal100, protein100, fat100, carbs100 })),
    steps: r.steps,
  }).select().single());
  r.id = row.id;
  return row.id;
}

async function cookedIt(r, c) {
  const id = await saveRecipe(r);
  await q(sb.from('recipes').update({ last_cooked_at: new Date().toISOString() }).eq('id', id));
  const portionsMap = Object.fromEntries(c.per.map(p => [p.id, { grams: p.grams, kcal: p.kcal, protein: p.protein, days: p.days }]));
  await q(sb.from('cooked').insert({ household_id: H.id, recipe_id: id, title: r.title, profile_ids: c.per.map(p => p.id), portions: portionsMap, tags: r.tags || [] }));
  await Promise.all(['recipes', 'cooked'].map(load));
  F.missing.clear();
  const used = D.pantry.filter(p => have(p.name, r.ingredients.map(i => i.name)));
  const ings = r.ingredients.filter(i => !/^(salz|pfeffer|wasser)/i.test(i.name) && i.source !== 'fehlt');
  sheet(`<h2>Guten Appetit! 🍽️</h2>
  ${used.length ? `<h3>Jetzt aufgebraucht?</h3><div class="chips" id="used">${used.map(p => chip(p.name, false, 'rm', `data-id="${p.id}"`)).join('')}</div>` : ''}
  <h3>War etwas doch nicht da?</h3><p class="muted small">Kochfeld merkt sich das für den Vorrat.</p>
  <div class="chips" id="nd">${ings.map(i => chip(i.name, false, 'nd', `data-n="${esc(i.name)}"`)).join('')}</div>
  <div class="row" style="gap:6px;margin-top:14px">${rateBtns(r, -1)}</div>
  <button class="btn" id="ok">Fertig</button>`);
  const nd = new Set();
  if ($('#used')) bind($('#used'), { rm: async b => { await q(sb.from('pantry').delete().eq('id', b.dataset.id)); b.remove(); } });
  bind($('#sheet .sheet-in'), {
    nd: b => { nd.has(b.dataset.n) ? nd.delete(b.dataset.n) : nd.add(b.dataset.n); b.classList.toggle('on'); },
    rate: b => { const v = b.dataset.v; learnMissing([...nd]).then(() => rateQuick(r, v)); nd.clear(); },
  });
  $('#ok').onclick = async () => { await learnMissing([...nd]); await load('pantry'); close(); F.results = null; render(); toast('Guten Appetit! Bewerten geht auch später.'); };
}

// ---------- Bewertung ----------
function pending() {
  const mine = new Set(D.profiles.filter(p => p.user_id === me.id || !p.user_id).map(p => p.id));
  const since = Date.now() - 4 * 864e5;
  const out = [];
  for (const c of D.cooked) {
    if (new Date(c.cooked_at) < since) continue;
    for (const pid of c.profile_ids) if (mine.has(pid) && !D.feedback.some(f => f.cooked_id === c.id && f.profile_id === pid)) out.push({ c, pid });
  }
  return out;
}

function feedbackSheet({ c, pid }) {
  const p = D.profiles.find(x => x.id === pid);
  const rec = D.recipes.find(r => r.id === c.recipe_id);
  const S = { rating: 0, satiety: 0, reasons: new Set(), ings: new Set(), again: 'ja' };
  const draw = () => sheet(`<h2>${esc(c.title)}</h2><p class="muted">Bewertung von <b>${esc(p?.name)}</b></p>
  <div class="stars">${[1, 2, 3, 4, 5].map(n => `<button data-act="r" data-n="${n}" class="${n <= S.rating ? 'on' : ''}">★</button>`).join('')}</div>
  <h3>Satt geworden?</h3><div class="chips">${chip('Zu wenig', S.satiety === -1, 's', 'data-v="-1"')}${chip('Genau richtig', S.satiety === 0, 's', 'data-v="0"')}${chip('Zu viel', S.satiety === 1, 's', 'data-v="1"')}</div>
  ${S.rating && S.rating <= 3 ? `<h3>Woran lag's? (hilft der App beim Lernen)</h3>
    <div class="chips">${Object.entries(REASONS).map(([k, v]) => chip(v, S.reasons.has(k), 'rs', `data-k="${k}"`)).join('')}</div>
    ${rec ? `<h3>Lag es an einer Zutat?</h3><div class="chips">${rec.ingredients.map(i => chip(i.name, S.ings.has(i.name), 'ig', `data-k="${esc(i.name)}"`)).join('')}</div>` : ''}` : ''}
  ${S.rating >= 4 && rec ? `<h3>Was war besonders gut? (optional)</h3><div class="chips">${rec.ingredients.map(i => chip(i.name, S.ings.has(i.name), 'ig', `data-k="${esc(i.name)}"`)).join('')}</div>` : ''}
  <h3>Nochmal kochen?</h3><div class="chips">${chip('Gerne', S.again === 'ja', 'a', 'data-v="ja"')}${chip('Mit Änderung', S.again === 'anders', 'a', 'data-v="anders"')}${chip('Eher nicht', S.again === 'nein', 'a', 'data-v="nein"')}</div>
  <label>Notiz (optional)</label><input id="nt" placeholder="z. B. weniger Zwiebeln">
  <button class="btn" data-act="save" ${S.rating ? '' : 'disabled'}>Speichern</button>`);
  draw();
  bind($('#sheet .sheet-in'), {
    r: b => { S.rating = +b.dataset.n; draw(); }, s: b => { S.satiety = +b.dataset.v; draw(); }, a: b => { S.again = b.dataset.v; draw(); },
    rs: b => { S.reasons.has(b.dataset.k) ? S.reasons.delete(b.dataset.k) : S.reasons.add(b.dataset.k); draw(); },
    ig: b => { S.ings.has(b.dataset.k) ? S.ings.delete(b.dataset.k) : S.ings.add(b.dataset.k); draw(); },
    save: async () => {
      try {
        await q(sb.from('feedback').insert({ household_id: H.id, cooked_id: c.id, recipe_id: c.recipe_id, profile_id: pid, rating: S.rating, satiety: S.satiety, reasons: [...S.reasons], ingredients: [...S.ings], again: S.again, note: $('#nt').value }));
        if (S.satiety && p) await q(sb.from('profiles').update({ satiety: nextSatiety(p.satiety, S.satiety) }).eq('id', p.id));
        if (S.again === 'anders' && $('#nt').value && rec) await q(sb.from('profiles').update({ notes: (p.notes ? p.notes + '; ' : '') + rec.title + ': ' + $('#nt').value }).eq('id', p.id));
        await Promise.all(['feedback', 'profiles'].map(load));
        const next = pending(); next.length ? feedbackSheet(next[0]) : (close(), toast('Danke! Kochfeld lernt mit.'));
        render();
      } catch (e) { fail(e); }
    },
  });
}

// ---------- Rezepte ----------
function rezepteView() {
  const pend = pending();
  const favs = D.recipes.filter(r => r.is_favorite);
  const avg = id => { const f = D.feedback.filter(x => x.recipe_id === id); return f.length ? (f.reduce((a, x) => a + x.rating, 0) / f.length).toFixed(1) : null; };
  $('#main').innerHTML = `
  ${pend.length ? `<h2>Offene Bewertungen</h2>${pend.map((x, i) => `<div class="card" data-act="fb" data-i="${i}">⭐ ${esc(x.c.title)} <span class="muted small">· ${esc(D.profiles.find(p => p.id === x.pid)?.name)}</span></div>`).join('')}` : ''}
  <button class="btn" data-act="imp">+ Lieblingsrezept hinzufügen</button>
  <h2>Lieblingsrezepte (${favs.length})</h2>
  ${favs.length > 4 ? `<input id="fs" placeholder="Suchen (Name oder Zutat)" value="${esc(RQ)}">` : ''}
  ${favs.filter(r => !RQ || (r.title + ' ' + r.ingredients.map(i => i.name).join(' ')).toLowerCase().includes(RQ.toLowerCase())).map(r => `<div class="card" data-act="open" data-id="${r.id}"><b>${esc(r.title)}</b><div class="muted small">${r.time_min ?? '?'} Min${avg(r.id) ? ' · ★ ' + avg(r.id) : ''}${r.last_cooked_at ? ' · zuletzt ' + new Date(r.last_cooked_at).toLocaleDateString('de-DE') : ''}</div></div>`).join('') || '<p class="muted small">Noch keine. Lade eure Lieblingsrezepte hoch – Kochfeld baut sie regelmäßig ein, wenn alles da ist.</p>'}
  <h2>Zuletzt gekocht</h2>
  <div class="list">${D.cooked.slice(0, 20).map(c => `<div class="item" data-act="open" data-id="${c.recipe_id}"><span>${esc(c.title)}</span><span class="muted small">${new Date(c.cooked_at).toLocaleDateString('de-DE')}</span></div>`).join('') || '<p class="muted small">Noch nichts.</p>'}</div>`;
  if ($('#fs')) $('#fs').oninput = e => { RQ = e.target.value; const pos = e.target.selectionStart; render(); const f = $('#fs'); f.focus(); f.setSelectionRange(pos, pos); };
  bind($('#main'), {
    fb: b => feedbackSheet(pend[+b.dataset.i]),
    imp: importSheet,
    open: b => { const r = D.recipes.find(x => x.id === b.dataset.id); if (r) recipeSheet({ ...r, calc: null }); },
  });
}

function importSheet() {
  sheet(`<h2>Lieblingsrezept hinzufügen</h2>
  <p class="muted small">Text einfügen, Link einfügen oder Foto (z. B. Kochbuchseite) machen.</p>
  <textarea id="it" placeholder="Rezepttext oder https://…"></textarea>
  <label>Foto (optional)</label><input id="if" type="file" accept="image/*">
  <button class="btn" id="go">Einlesen</button><div id="ir"></div>`);
  $('#go').onclick = async () => {
    const btn = $('#go'); btn.disabled = true; $('#ir').innerHTML = '<div class="spin"></div>';
    try {
      const file = $('#if').files[0];
      const image = file ? await shrink(file) : undefined;
      const { data, error } = await sb.functions.invoke('kochfeld-ai', { body: { action: 'import', household_id: H.id, text: $('#it').value, image } });
      if (error) throw new Error((await error.context?.json?.().catch(() => null))?.error || error.message);
      if (data.error) throw new Error(data.error);
      if (!data.title) throw new Error('Kein Rezept erkannt.');
      const kcal = data.ingredients.reduce((a, i) => a + i.kcal100 * i.grams / 100, 0);
      $('#ir').innerHTML = `<div class="card"><b>${esc(data.title)}</b><div class="muted small">${data.servings} Portion(en) · ${data.time_min} Min · ${Math.round(kcal)} kcal gesamt</div>
        <ul class="ing">${data.ingredients.map(i => `<li>${i.grams} g ${esc(i.name)}</li>`).join('')}</ul></div><button class="btn" id="sv">Speichern</button>`;
      $('#sv').onclick = async () => {
        await q(sb.from('recipes').insert({ household_id: H.id, title: data.title, source: 'favorit', is_favorite: true, time_min: data.time_min, tags: data.tags, ingredients: data.ingredients, steps: data.steps, base_kcal: Math.round(kcal) }));
        await load('recipes'); close(); toast('Gespeichert'); render();
      };
    } catch (e) { $('#ir').innerHTML = `<div class="note">${esc(e.message)}</div>`; }
    btn.disabled = false;
  };
}
function shrink(file) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, 1600 / Math.max(img.width, img.height));
      const cv = document.createElement('canvas'); cv.width = img.width * s; cv.height = img.height * s;
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      res({ media_type: 'image/jpeg', data: cv.toDataURL('image/jpeg', 0.85).split(',')[1] });
    };
    img.onerror = rej; img.src = URL.createObjectURL(file);
  });
}

// ---------- Vorrat ----------
const stChips = lvl => D.staples.filter(s => (s.level || 'immer') === lvl).map(s => `<span class="chip" data-act="lv" data-id="${s.id}">${esc(s.name)}<button class="x" data-act="rmS" data-id="${s.id}" aria-label="löschen">✕</button></span>`).join('') || '<span class="muted small">Leer.</span>';
function vorratView() {
  if (!BLS) blsLoad().then(d => d && $('#blsl') && render());
  const names = new Set(D.staples.map(s => s.name.toLowerCase()));
  $('#main').innerHTML = `
  <div class="panel"><h2>Immer da</h2><p class="muted small">Habt ihr praktisch immer. Antippen = nach „Meistens da“ schieben.</p>
  <div class="chips">${stChips('immer')}</div>
  <h2>Meistens da</h2><p class="muted small">Oft da, aber nicht sicher. Antippen = nach „Immer da“.</p>
  <div class="chips">${stChips('meistens')}</div>
  <label class="row small" style="margin-top:12px"><input type="checkbox" id="lvl" style="width:auto;flex:0"> Neue Einträge als „Meistens da“</label>
  <div class="row" style="margin-top:8px"><input id="sn" list="blsl" placeholder="Hinzufügen (Komma trennt)"><button class="btn small" data-act="addS" style="flex:0">+</button></div>
  <h3>Schnell übernehmen</h3>${Object.entries(STAPLE_IDEAS).map(([k, v], i) => { const rest = v.filter(x => !names.has(x.toLowerCase())); return rest.length ? `<details ${i < 2 && D.staples.length < 10 ? 'open' : ''}><summary>${k} (${rest.length})</summary><div class="chips">${rest.map(x => chip('+ ' + x, false, 'idea', `data-n="${esc(x)}"`)).join('')}</div></details>` : ''; }).join('')}
  </div><h2>Gerade da</h2><p class="muted small">Was zusätzlich da ist. „Muss weg“ wird bevorzugt, wenn es passt – nie erzwungen.</p>
  <div class="list">${D.pantry.map(p => `<div class="item"><span>${esc(p.name)}${p.amount ? ` <span class="muted small">${esc(p.amount)}</span>` : ''}${p.expires ? ` <span class="muted small">bis ${new Date(p.expires).toLocaleDateString('de-DE')}</span>` : ''}</span>
    <span class="row" style="flex:0;gap:6px">${chip('muss weg', p.must_go, 'mg', `data-id="${p.id}" data-v="${p.must_go}"`)}<button class="chip" data-act="rmP" data-id="${p.id}">✕</button></span></div>`).join('') || '<p class="muted small">Leer.</p>'}</div>
  <div class="card"><div class="row"><input id="pn" list="blsl" placeholder="z. B. Zucchini"><datalist id="blsl">${BLS ? [...new Set(BLS.map(e => e[0].split(/,| roh| \(/)[0]))].map(n => `<option value="${esc(n)}">`).join('') : ''}</datalist><input id="pa" placeholder="Menge (optional)"></div>
  <div class="row" style="margin-top:8px"><input id="pe" type="date"><label class="row small" style="margin:0"><input type="checkbox" id="pm" style="width:auto;flex:0"> muss weg</label></div>
  <button class="btn" data-act="addP">Hinzufügen</button></div>`;
  const addStaples = async v => { v = v.filter(x => !names.has(x.toLowerCase())); if (!v.length) return; const level = $('#lvl')?.checked ? 'meistens' : 'immer'; await q(sb.from('staples').insert(v.map(name => ({ household_id: H.id, name, level })))); await load('staples'); render(); };
  bind($('#main'), {
    addS: () => addStaples(list($('#sn').value)).catch(fail),
    idea: b => addStaples([b.dataset.n]).catch(fail),
    lv: async b => { const st = D.staples.find(x => x.id === b.dataset.id); await q(sb.from('staples').update({ level: st.level === 'meistens' ? 'immer' : 'meistens' }).eq('id', st.id)); await load('staples'); render(); },
    rmS: async b => { await q(sb.from('staples').delete().eq('id', b.dataset.id)); await load('staples'); render(); },
    rmP: async b => { await q(sb.from('pantry').delete().eq('id', b.dataset.id)); await load('pantry'); render(); },
    mg: async b => { await q(sb.from('pantry').update({ must_go: b.dataset.v !== 'true' }).eq('id', b.dataset.id)); await load('pantry'); render(); },
    addP: async () => {
      const name = $('#pn').value.trim(); if (!name) return;
      const e = $('#pe').value || null;
      const soon = e && (new Date(e) - Date.now()) < 3 * 864e5;
      await q(sb.from('pantry').insert({ household_id: H.id, name, amount: $('#pa').value.trim(), expires: e, must_go: $('#pm').checked || !!soon }));
      await load('pantry'); render();
    },
  });
}

// ---------- Profile ----------
function profilView() {
  const mine = D.profiles.find(p => p.user_id === me.id);
  $('#main').innerHTML = `
  <h2>Personen</h2>
  ${D.profiles.map(p => { const t = mealTarget(p); return `<div class="card" data-act="ed" data-id="${p.id}"><b>${esc(p.name)}</b> ${p.user_id === me.id ? '<span class="badge">du</span>' : !p.user_id ? '<span class="badge">ohne Konto</span>' : ''}
    <div class="muted small">Pro Mahlzeit ca. ${t.kcal} kcal · ${t.protein} g Eiweiß · Sättigung ${Math.round(p.satiety * 100)} %</div>
    ${!mine && !p.user_id ? `<button class="btn small sec" data-act="claim" data-id="${p.id}" style="margin-top:8px">Das bin ich</button>` : ''}</div>`; }).join('')}
  <button class="btn sec" data-act="new">+ Person hinzufügen</button>
  <h2>Küche</h2>
  <div class="card"><label>Name</label><input id="hn" value="${esc(H.name)}">
  <label>Geräte</label><div class="chips">${DEVICES.map(d => chip(d, H.equipment.includes(d), 'dev', `data-d="${d}"`)).join('')}</div>
  <label>Einladungscode für deine Freundin</label><div class="row"><input readonly value="${H.invite_code}"><button class="btn small sec" data-act="copy" style="flex:0">Kopieren</button></div>
  <p class="muted small">Sie registriert sich, gibt den Code ein und tippt bei ihrem Profil auf „Das bin ich“.</p></div>
  <h2>KI & Kosten</h2>
  <div class="card"><label>KI-Modell</label>
  <div class="chips">${Object.entries(AIM).map(([k, v]) => chip(v[0], H.ai_model === k, 'aim', `data-k="${k}"`)).join('')}</div>
  <p class="muted small">${esc(AIM[H.ai_model]?.[1] || '')}</p>
  <div id="aic" class="small muted">Lade Kosten …</div></div>
  <button class="btn sec" data-act="out">Abmelden</button>
  <p class="muted small center">Nährwertbasis: Schätzwerte pro Zutat. Keine medizinische Beratung.</p><p class="muted small" style="text-align:center;margin-top:18px">Nährwerte: Bundeslebensmittelschlüssel (BLS) 4.0, Max Rubner-Institut, CC BY 4.0</p>`;
  $('#hn').onchange = async e => { await q(sb.from('households').update({ name: e.target.value }).eq('id', H.id)); H.name = e.target.value; $('#hh').textContent = H.name; };
  bind($('#main'), {
    ed: (b, e) => { if (!e.target.closest('[data-act="claim"]')) editProfile(D.profiles.find(p => p.id === b.dataset.id)); },
    claim: async b => { await q(sb.rpc('claim_profile', { pid: b.dataset.id })); await load('profiles'); render(); },
    new: () => editProfile(null),
    dev: async b => { const d = b.dataset.d; H.equipment = H.equipment.includes(d) ? H.equipment.filter(x => x !== d) : [...H.equipment, d]; await q(sb.from('households').update({ equipment: H.equipment }).eq('id', H.id)); render(); },
    copy: () => navigator.clipboard.writeText(H.invite_code).then(() => toast('Kopiert')),
    out: () => sb.auth.signOut(),
    aim: async b => { await q(sb.from('households').update({ ai_model: b.dataset.k }).eq('id', H.id)); H.ai_model = b.dataset.k; render(); toast('Modell geändert'); },
  });
  const m0 = new Date(); m0.setDate(1);
  sb.from('ai_usage').select('*').eq('household_id', H.id).gte('day', m0.toISOString().slice(0, 10)).then(({ data }) => {
    const el = $('#aic'); if (!el || !data) return;
    const sum = data.reduce((a, d) => ({ cost: a.cost + +d.cost_usd, n: a.n + d.count, r: a.r + d.recipes }), { cost: 0, n: 0, r: 0 });
    el.innerHTML = `Diesen Monat: <b>${sum.n}</b> Anfragen · <b>${sum.r}</b> Rezepte · <b>${cent(sum.cost)}</b> (≈ ${sum.r ? cent(sum.cost / sum.r) : '–'} pro Rezept)`;
  });
}

function editProfile(p, first = false) {
  const d = p || { name: '', sex: 'm', birth_year: 1998, height_cm: 180, weight_kg: 80, activity: 1.55, goal: 'halten', style: 'ausgewogen', protein_per_kg: 1.6, meal_share: 0.4, satiety: 1, intolerances: [], dislikes: [], likes: [], notes: '' };
  const opt = (v, cur, l) => `<option value="${v}" ${String(v) === String(cur) ? 'selected' : ''}>${l}</option>`;
  const nearest = (v, arr) => arr.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a);
  sheet(`<h2>${first ? 'Dein Profil' : p ? esc(p.name) : 'Neue Person'}</h2>
  ${first ? '<p class="muted small">Damit Kochfeld Portionen und Rezepte passend macht.</p>' : ''}
  <label>Name</label><input id="f_name" value="${esc(d.name)}">
  <div class="row"><div><label>Geschlecht</label><select id="f_sex">${opt('m', d.sex, 'männlich')}${opt('w', d.sex, 'weiblich')}</select></div>
  <div><label>Geburtsjahr</label><input id="f_by" type="number" value="${d.birth_year}"></div></div>
  <div class="row"><div><label>Größe (cm)</label><input id="f_h" type="number" value="${d.height_cm}"></div><div><label>Gewicht (kg)</label><input id="f_w" type="number" value="${d.weight_kg}"></div></div>
  <label>Alltag + Sport</label><select id="f_act">${opt(1.3, d.activity, 'wenig Bewegung')}${opt(1.45, d.activity, 'leicht aktiv (1–2× Sport)')}${opt(1.55, d.activity, 'aktiv (3–4× Sport)')}${opt(1.7, d.activity, 'sehr aktiv (5+× Sport)')}${opt(1.85, d.activity, 'extrem (2× täglich)')}</select>
  <div class="row"><div><label>Ziel</label><select id="f_goal">${opt('halten', d.goal, 'Gewicht halten')}${opt('aufbau', d.goal, 'Muskelaufbau')}${opt('abnehmen', d.goal, 'Abnehmen')}</select></div>
  <div><label>Essstil</label><select id="f_style">${opt('sportlich', d.style, 'sportlich')}${opt('ausgewogen', d.style, 'ausgewogen')}${opt('genuss', d.style, 'Genuss (kein Fitness-Essen)')}</select></div></div>
  <div class="row"><div><label>Eiweiß pro kg</label><select id="f_pk">${[1, 1.2, 1.4, 1.6, 1.8, 2, 2.2].map(v => opt(v, nearest(d.protein_per_kg, [1, 1.2, 1.4, 1.6, 1.8, 2, 2.2]), v + ' g')).join('')}</select></div>
  <div><label>Anteil Hauptmahlzeit</label><select id="f_ms">${[0.3, 0.35, 0.4, 0.45, 0.5].map(v => opt(v, nearest(d.meal_share, [0.3, 0.35, 0.4, 0.45, 0.5]), Math.round(v * 100) + ' % vom Tag')).join('')}</select></div></div>
  <label>Wie viel isst die Person? (passt sich über „satt?“ selbst an)</label><select id="f_sat">${[[0.85, 'eher wenig'], [1, 'normal'], [1.15, 'viel'], [1.3, 'sehr viel']].map(([v, l]) => opt(v, nearest(d.satiety, [0.85, 1, 1.15, 1.3]), l)).join('')}</select>
  <label>Unverträglichkeiten / Allergien (Komma)</label><input id="f_int" value="${esc(d.intolerances.join(', '))}" placeholder="z. B. Laktose, Nüsse">
  <label>Mag nicht – kommt nie vor (Komma)</label><input id="f_dis" value="${esc(d.dislikes.join(', '))}" placeholder="z. B. Pilze, Oliven, Koriander">
  <label>Mag besonders (Komma)</label><input id="f_lik" value="${esc(d.likes.join(', '))}" placeholder="z. B. Sahne, Käse, scharf">
  <label>Sonstiges</label><input id="f_nt" value="${esc(d.notes)}">
  <button class="btn" id="sv">Speichern</button>
  ${p && !p.user_id ? '<button class="btn sec" id="del">Person löschen</button>' : ''}`);
  $('#sv').onclick = async () => {
    const sat = +$('#f_sat').value;
    const row = {
      household_id: H.id, name: $('#f_name').value.trim() || 'Ich', sex: $('#f_sex').value, birth_year: +$('#f_by').value, height_cm: +$('#f_h').value, weight_kg: +$('#f_w').value,
      activity: +$('#f_act').value, goal: $('#f_goal').value, style: $('#f_style').value, protein_per_kg: +$('#f_pk').value, meal_share: +$('#f_ms').value,
      satiety: p && Math.abs(p.satiety - sat) < 0.08 ? p.satiety : sat,
      intolerances: list($('#f_int').value), dislikes: list($('#f_dis').value), likes: list($('#f_lik').value), notes: $('#f_nt').value,
    };
    try {
      if (p) await q(sb.from('profiles').update(row).eq('id', p.id));
      else { const r = await q(sb.from('profiles').insert({ ...row, user_id: first ? me.id : null }).select().single()); if (first) F.who.add(r.id); }
      await load('profiles'); close(); render();
    } catch (e) { fail(e); }
  };
  if ($('#del')) $('#del').onclick = async () => { if (!confirm('Wirklich löschen?')) return; await q(sb.from('profiles').delete().eq('id', p.id)); F.who.delete(p.id); await load('profiles'); close(); render(); };
}

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
boot().catch(fail);

// Netlify-Hinweis bekommt eigenen Platz, statt die Leiste zu verdecken
const nfy = () => document.body.classList.toggle('nfy', !!document.querySelector('#nl-badge-frame,#nl-hud-frame,iframe[id^="nl-"],[id^="netlify-badge"],[class*="netlify-badge"]'));
new MutationObserver(nfy).observe(document.body, { childList: true }); nfy();

// ---------- Schnellbewertung 👍 👎 ⭐ (vor oder nach dem Kochen) ----------
const raters = () => D.profiles.filter(p => p.user_id === me.id || !p.user_id);
const myVote = r => { const me1 = D.profiles.find(p => p.user_id === me.id) || raters()[0]; const f = r.id && me1 && D.feedback.find(x => x.recipe_id === r.id && x.profile_id === me1.id && x.kind === 'vorab'); return f ? (f.rating >= 5 ? 'star' : f.rating >= 4 ? 'up' : 'down') : ''; };
function rateBtns(r, i) {
  const v = myVote(r);
  return [['up', '👍'], ['down', '👎'], ['star', '⭐']].map(([k, e]) => `<button class="chip ${v === k ? 'on' : ''}" data-act="rate" data-v="${k}" data-i="${i}" style="flex:0">${e}</button>`).join('');
}

async function rateQuick(r, v) {
  try {
    const rs = raters();
    if (rs.length > 1 && !rateQuick.who) {
      sheet(`<h2>Wer bewertet?</h2><div class="chips">${rs.map(p => chip(p.name, false, 'w', `data-id="${p.id}"`)).join('')}</div>`);
      bind($('#sheet .sheet-in'), { w: b => { rateQuick.who = b.dataset.id; close(); rateQuick(r, v).finally(() => rateQuick.who = null); } });
      return;
    }
    const pid = rateQuick.who || rs[0]?.id;
    if (!pid) return;
    const id = await saveRecipe(r);
    const rating = v === 'star' ? 5 : v === 'up' ? 4 : 2;
    const ex = D.feedback.find(x => x.recipe_id === id && x.profile_id === pid && x.kind === 'vorab');
    const row = ex ? await q(sb.from('feedback').update({ rating }).eq('id', ex.id).select().single())
      : await q(sb.from('feedback').insert({ household_id: H.id, recipe_id: id, profile_id: pid, rating, kind: 'vorab', again: v === 'down' ? 'nein' : 'ja' }).select().single());
    if (v === 'star' && !r.is_favorite) { await q(sb.from('recipes').update({ is_favorite: true }).eq('id', id)); r.is_favorite = true; }
    await Promise.all(['feedback', 'recipes'].map(load));
    if (v === 'down') return whySheet(r, row, pid);
    toast(v === 'star' ? '⭐ Favorit – kommt öfter, wenn alles da ist' : '👍 Gemerkt');
    render();
  } catch (e) { fail(e); }
}

// Nach 👎 der Ursache auf den Grund gehen
function whySheet(r, fb, pid) {
  const p = D.profiles.find(x => x.id === pid);
  const S = { reasons: new Set(), ings: new Set() };
  const draw = () => sheet(`<h2>Was passt ${p?.user_id === me.id ? 'dir' : esc(p?.name) + ''} nicht?</h2>
  <p class="muted small">Hilft Kochfeld, das Richtige zu lernen, statt ganze Gerichte zu streichen.</p>
  <div class="chips">${Object.entries(REASONS).map(([k, v]) => chip(v, S.reasons.has(k), 'rs', `data-k="${k}"`)).join('')}${chip('Zu fettig/unausgewogen', S.reasons.has('zu_schwer'), 'rs', 'data-k="zu_schwer"')}</div>
  <h3>Liegt es an einer Zutat?</h3><div class="chips">${r.ingredients.filter(i => !/^(salz|pfeffer|öl|wasser)/i.test(i.name)).map(i => chip(i.name, S.ings.has(i.name), 'ig', `data-k="${esc(i.name)}"`)).join('')}</div>
  <button class="btn" data-act="ok">Speichern</button><button class="btn sec" data-act="skip">Weiß nicht</button>`);
  draw();
  bind($('#sheet .sheet-in'), {
    rs: b => { S.reasons.has(b.dataset.k) ? S.reasons.delete(b.dataset.k) : S.reasons.add(b.dataset.k); draw(); },
    ig: b => { S.ings.has(b.dataset.k) ? S.ings.delete(b.dataset.k) : S.ings.add(b.dataset.k); draw(); },
    ok: async () => { await q(sb.from('feedback').update({ reasons: [...S.reasons], ingredients: [...S.ings] }).eq('id', fb.id)); await load('feedback'); close(); toast('👎 Gemerkt – Kochfeld passt sich an'); render(); },
    skip: () => { close(); toast('Ok – ich frage nach, wenn sich ein Muster zeigt'); render(); },
  });
}

// Muster erkennen: Zutat steckt in mehreren 👎 ohne Grund → gezielt nachfragen
function probe() {
  for (const p of raters()) {
    const unclear = D.feedback.filter(f => f.profile_id === p.id && f.rating <= 2 && !f.reasons.length && !f.ingredients.length);
    if (unclear.length < 2) continue;
    const cnt = {};
    for (const f of unclear) for (const i of (D.recipes.find(r => r.id === f.recipe_id)?.ingredients || [])) {
      const n = i.name.replace(/\s+(roh|gekocht|frisch)$/i, '');
      if (/^(salz|pfeffer|öl|wasser|rapsöl|olivenöl)/i.test(n)) continue;
      cnt[n] = (cnt[n] || 0) + 1;
    }
    const known = [...p.dislikes, ...p.likes, ...(p.notes.match(/geprüft: ([^|]+)/g) || []).map(x => x.slice(9))].map(x => x.toLowerCase().trim());
    const hit = Object.entries(cnt).filter(([n, c]) => c >= 2 && !known.some(k => n.toLowerCase().includes(k))).sort((a, b) => b[1] - a[1])[0];
    if (hit) return { p, n: hit[0], c: hit[1] };
  }
  return null;
}
function probeHtml() {
  const x = probe();
  if (!x) return '';
  const du = x.p.user_id === me.id;
  return `<div class="note">🤔 ${du ? 'Du hast' : esc(x.p.name) + ' hat'} ${x.c} Gerichte mit <b>${esc(x.n)}</b> abgelehnt. ${du ? 'Magst du' : 'Mag ' + esc(x.p.name)} ${esc(x.n)} nicht?
  <div class="chips" style="margin-top:8px">${chip('Stimmt, weglassen', false, 'probe', `data-pid="${x.p.id}" data-n="${esc(x.n)}" data-v="ja"`)}${chip('Nein, lag an was anderem', false, 'probe', `data-pid="${x.p.id}" data-n="${esc(x.n)}" data-v="nein"`)}</div></div>`;
}
async function answerProbe(pid, n, yes) {
  const p = D.profiles.find(x => x.id === pid);
  const upd = yes ? { dislikes: [...p.dislikes, n] } : { notes: (p.notes ? p.notes + ' | ' : '') + 'geprüft: ' + n };
  await q(sb.from('profiles').update(upd).eq('id', pid));
  await load('profiles'); toast(yes ? `${n} kommt nicht mehr vor` : 'Danke, gemerkt'); render();
}

// Ausgewogenheits-Check im Code (falls die KI danebenliegt)
function warnHtml(r) {
  const t = totals(r.ingredients);
  const fatShare = t.kcal ? t.fat * 9 / t.kcal : 0;
  const veg = r.ingredients.some(i => /gemüse|salat|zucchini|paprika|brokkoli|spinat|tomate|karotte|möhre|gurke|kohl|pilz|champignon|bohne|erbse|linse|kichererbse|lauch|zwiebel|aubergine|kürbis|mais|obst|apfel|beere|banane/i.test(i.name) && i.grams >= 80);
  const w = [];
  if (fatShare > 0.45) w.push(`sehr fettig (${Math.round(fatShare * 100)} % der Kalorien aus Fett)`);
  if (!veg && F.meal !== 'Snack' && F.meal !== 'Frühstück') w.push('kaum Gemüse');
  const miss = r.ingredients.filter(i => i.source === 'fehlt').map(i => i.name);
  return (w.length ? `<div class="note">⚠️ Unausgewogen: ${w.join(', ')}.${D.staples.length < 8 ? ' Tipp: Unter Vorrat „Immer da“ füllen – dann kann die KI ausgewogener kochen.' : ''}</div>` : '')
    + (miss.length ? `<div class="note">🛒 Fehlt: ${esc(miss.join(', '))}</div>` : '');
}

// "War doch nicht da": Gerade-da-Einträge löschen, "Immer da" → "Meistens da", "Meistens da" bleibt
async function learnMissing(names) {
  if (!names.length) return;
  const msgs = [];
  for (const n of names) {
    for (const p of D.pantry.filter(p => have(n, [p.name]) || have(p.name, [n]))) { await q(sb.from('pantry').delete().eq('id', p.id)); msgs.push(p.name + ' aus „Gerade da“ entfernt'); }
    for (const st of D.staples.filter(st => (have(n, [st.name]) || have(st.name, [n])) && st.level !== 'meistens')) { await q(sb.from('staples').update({ level: 'meistens' }).eq('id', st.id)); msgs.push(st.name + ' → „Meistens da“'); }
  }
  await Promise.all(['pantry', 'staples'].map(load));
  if (msgs.length) toast(msgs.slice(0, 2).join(' · '));
}
