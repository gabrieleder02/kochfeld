import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';
import { mealTarget, nextSatiety, portions, feasibleFavorites, learned, weekNotes, have, MEALS } from './logic.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const list = s => s.split(',').map(x => x.trim()).filter(Boolean);
const MOODS = ['Deftig', 'Leicht', 'Herzhaft-cremig', 'Asiatisch', 'Italienisch', 'Mexikanisch', 'Bayerisch', 'Pfanne', 'Ofen', 'Airfryer', 'Suppe/Eintopf', 'Bowl', 'Süß', 'Überrasch mich'];
const TIMES = [15, 20, 30, 45, 60, 90];
const DEVICES = ['Herd', 'Backofen', 'Airfryer', 'Mikrowelle', 'Mixer', 'Pfanne', 'Topf', 'Wasserkocher', 'Sandwichmaker', 'Reiskocher', 'Slow Cooker', 'Grill'];
const STAPLE_IDEAS = ['Nudeln', 'Reis', 'Kartoffeln', 'Eier', 'Zwiebeln', 'Knoblauch', 'Passierte Tomaten', 'Dosentomaten', 'Milch', 'Butter', 'Käse gerieben', 'Magerquark', 'Skyr', 'Haferflocken', 'Mehl', 'Kidneybohnen', 'Kichererbsen', 'Linsen', 'Thunfisch Dose', 'TK-Gemüse', 'TK-Spinat', 'Sojasoße', 'Senf', 'Tomatenmark', 'Brühe', 'Sahne', 'Frischkäse', 'Toast', 'Wraps'];
const AIM = {
  'claude-opus-5-5': ['Beste Qualität', 'Claude Opus: ca. 4 Cent pro Rezept, ca. 45 s.'],
  'claude-sonnet-5-5': ['Ausgewogen', 'Claude Sonnet: ca. 1,7 Cent pro Rezept, ca. 40 s.'],
  'claude-haiku-5-5': ['Sparsam', 'Claude Haiku: ca. 0,1 Cent pro Rezept, ca. 30 s. Einfachere Rezepte.'],
};
const REASONS = { zu_scharf: 'Zu scharf', zu_fade: 'Zu fade', zu_salzig: 'Zu salzig', zu_trocken: 'Zu trocken', konsistenz: 'Konsistenz', zu_schwer: 'Zu schwer/fettig', zu_aufwendig: 'Zu aufwendig', passte_nicht: 'Lust auf anderes' };

let sb, me, H, D = { profiles: [], staples: [], pantry: [], recipes: [], cooked: [], feedback: [] };
let view = 'kochen', RQ = '';
const hr = new Date().getHours();
const F = { who: new Set(), mood: new Set(), moodText: '', time: 30, extras: false, results: null, loading: false, err: '', cost: 0,
  meal: hr < 10 ? 'Frühstück' : hr < 15 ? 'Mittag' : 'Abend', lowcal: !!localStorage.kfLow, hp: !!localStorage.kfHp, tomorrow: new Set(), missing: new Set() };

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
const opt = () => ({ share: MEALS[F.meal], lowcal: F.lowcal, hp: F.hp, tomorrow: F.tomorrow });
const cent = usd => (usd * 100).toLocaleString('de-DE', { maximumFractionDigits: 2 }) + ' Cent';

function kochenView() {
  const must = D.pantry.filter(p => p.must_go);
  const notes = weekNotes(D.cooked);
  const pend = pending();
  const genuss = people().filter(p => p.style === 'genuss').map(p => p.name);
  $('#main').innerHTML = `
  ${pend.length ? `<div class="note" data-act="pend">⭐ ${pend.length} Bewertung${pend.length > 1 ? 'en' : ''} offen – kurz antippen</div>` : ''}
  <h2>Für wen kochst du?</h2>
  <div class="chips">${D.profiles.map(p => chip(p.name, F.who.has(p.id), 'who', `data-id="${p.id}"`)).join('')}</div>
  ${F.who.size ? `<h3>Für morgen mitkochen (doppelte Portion)</h3><div class="chips">${people().map(p => chip('🥡 ' + p.name, F.tomorrow.has(p.id), 'tmr', `data-id="${p.id}"`)).join('')}</div>` : ''}
  <h2>Welche Mahlzeit?</h2>
  <div class="chips">${Object.keys(MEALS).map(m => chip(m, F.meal === m, 'meal', `data-m="${m}"`)).join('')}</div>
  <h2>Ziel heute</h2>
  <div class="chips">${chip('🔥 Kalorienarm', F.lowcal, 'lowcal')}${chip('💪 High Protein', F.hp, 'hp')}</div>
  ${(F.lowcal || F.hp) && genuss.length ? `<p class="muted small">Für ${esc(genuss.join(', '))} wird das unauffällig umgesetzt – kein Fitness-Essen.</p>` : ''}
  <h2>Worauf habt ihr Lust?</h2>
  <div class="chips">${MOODS.map(m => chip(m, F.mood.has(m), 'mood', `data-m="${esc(m)}"`)).join('')}</div>
  <input id="mt" placeholder="Optional: z. B. was mit Hackfleisch, Kartoffeln …" value="${esc(F.moodText)}" style="margin-top:8px">
  <h2>Wie viel Zeit?</h2>
  <div class="chips">${TIMES.map(t => chip(t === 90 ? '90+ Min' : t + ' Min', F.time === t, 'time', `data-t="${t}"`)).join('')}</div>
  <h2>Was muss weg?</h2>
  <div class="chips">${must.map(p => `<span class="chip warn">${esc(p.name)}${p.amount ? ' · ' + esc(p.amount) : ''}</span>`).join('') || '<span class="muted small">Nichts eingetragen.</span>'}</div>
  <div class="row" style="margin-top:8px"><input id="mg" placeholder="Schnell hinzufügen (Komma trennt)"><button class="btn small sec" data-act="addmust" style="flex:0">+</button></div>
  <label class="row small" style="margin-top:14px"><input type="checkbox" id="ex" ${F.extras ? 'checked' : ''} style="width:auto;flex:0"> <span>Getrennte Extras pro Person erlaubt</span></label>
  ${notes.map(n => `<div class="note">${esc(n)}</div>`).join('')}
  <button class="btn" data-act="go" ${F.who.size && !F.loading ? '' : 'disabled'}>${F.loading ? 'Kocht nach …' : 'Rezepte vorschlagen'}</button>
  <div id="res">${resultsHtml()}</div>`;
  $('#mt').oninput = e => F.moodText = e.target.value;
  $('#ex').onchange = e => F.extras = e.target.checked;
  const tog = (set, v) => set.has(v) ? set.delete(v) : set.add(v);
  bind($('#main'), {
    who: b => { tog(F.who, b.dataset.id); F.tomorrow.delete(b.dataset.id); render(); },
    tmr: b => { tog(F.tomorrow, b.dataset.id); render(); },
    meal: b => { F.meal = b.dataset.m; render(); },
    lowcal: () => { F.lowcal = !F.lowcal; localStorage.kfLow = F.lowcal ? 1 : ''; render(); },
    hp: () => { F.hp = !F.hp; localStorage.kfHp = F.hp ? 1 : ''; render(); },
    mood: b => { tog(F.mood, b.dataset.m); render(); },
    time: b => { F.time = +b.dataset.t; render(); },
    addmust: async () => { const v = list($('#mg').value); if (!v.length) return; await q(sb.from('pantry').insert(v.map(name => ({ household_id: H.id, name, must_go: true })))); await load('pantry'); render(); },
    go: () => suggest(),
    res: (b, e) => { if (!e.target.closest('[data-act="re"]')) recipeSheet(F.results[+b.dataset.i]); },
    re: b => suggest(+b.dataset.i),
    pend: () => feedbackSheet(pend[0]),
  });
}

const bar = (v, t) => `<div class="bar"><i style="width:${Math.min(100, Math.round(v / Math.max(1, t) * 100))}%" class="${v < t * 0.85 ? 'lo' : v > t * 1.15 ? 'hi' : ''}"></i></div>`;
const perHtml = c => `<div class="pp">${c.per.map(p => `<div><span>${esc(p.name)}${p.tomorrow ? ' 🥡' : ''} · ${Math.round(p.share * 100)} %</span><span><b>${p.kcal}</b> kcal · <b>${p.protein}</b> g E</span></div>
  <div class="bars">${bar(p.kcal, p.target.kcal)}${bar(p.protein, p.target.protein)}</div>`).join('')}</div>`;

function resultsHtml() {
  if (F.loading && !F.results) return '<div class="spin"></div><p class="center muted small">Die KI stellt passende Gerichte zusammen (ca. 30–50 s) …</p>';
  if (F.err) return `<div class="note">${esc(F.err)}</div>`;
  if (!F.results) return '';
  return `<h2>Vorschläge</h2>` + F.results.map((r, i) => r.busy ? '<div class="card"><div class="spin"></div></div>' : `<div class="card" data-act="res" data-i="${i}">
    <div>${r.src === 'fav' ? '<span class="badge fav">❤ Lieblingsrezept</span>' : ''}${r.ingredients.some(x => x.source === 'muss_weg') ? '<span class="badge go">nutzt Muss-weg</span>' : ''}<span class="badge">${r.time_min ?? '?'} Min</span></div>
    <h2 style="margin:6px 0 4px">${esc(r.title)}</h2>
    ${r.why ? `<div class="muted small">${esc(r.why)}</div>` : ''}
    ${perHtml(r.calc)}
    <button class="btn small sec" data-act="re" data-i="${i}" style="margin-top:10px">🎲 Anderes Rezept</button>
  </div>`).join('') + (F.cost ? `<p class="center muted small">KI-Kosten dieser Anfrage: ${cent(F.cost)}</p>` : '');
}

function buildInput(extra = {}) {
  const ppl = people();
  const o = opt();
  return {
    personen: ppl.map(p => ({
      name: p.name, stil: p.style, ziel: p.goal, ziel_pro_mahlzeit: mealTarget(p, { ...o, x: F.tomorrow.has(p.id) ? 2 : 1 }),
      isst: p.satiety >= 1.15 ? 'viel – Sättigung über Eiweiß und Volumen' : p.satiety <= 0.85 ? 'wenig' : 'normal',
      unvertraeglich: p.intolerances, mag_nicht: p.dislikes, mag_gern: p.likes, notizen: p.notes, gelernt: learned(D.feedback, p.id),
    })),
    mahlzeit: F.meal,
    modus: [F.lowcal && 'kalorienarm', F.hp && 'high_protein'].filter(Boolean),
    fuer_morgen: ppl.filter(p => F.tomorrow.has(p.id)).map(p => p.name),
    lust: [...F.mood, F.moodText].filter(Boolean),
    zeit_min: F.time === 90 ? 180 : F.time, geraete: H.equipment, extras_erlaubt: F.extras ? 'ja' : 'nein',
    immer_da: D.staples.map(s => s.name).filter(n => !F.missing.has(n)),
    vorrat: D.pantry.filter(p => !p.must_go && !F.missing.has(p.name)).map(p => p.name + (p.amount ? ` (${p.amount})` : '')),
    muss_weg: D.pantry.filter(p => p.must_go && !F.missing.has(p.name)).map(p => p.name + (p.amount ? ` (${p.amount})` : '') + (p.expires ? ` bis ${p.expires}` : '')),
    fehlt_gerade: [...F.missing],
    wochenhinweise: weekNotes(D.cooked),
    lieblingsgerichte_als_inspiration: D.recipes.filter(r => r.is_favorite).slice(0, 20).map(r => r.title),
    zuletzt_gekocht_nicht_wiederholen: D.cooked.slice(0, 7).map(c => c.title),
    ...extra,
  };
}

async function ai(body) {
  const { data, error } = await sb.functions.invoke('kochfeld-ai', { body: { household_id: H.id, ...body } });
  if (error) throw new Error((await error.context?.json?.().catch(() => null))?.error || error.message);
  if (data.error) throw new Error(data.error);
  return data;
}

// idx gesetzt: nur dieses Rezept neu würfeln
async function suggest(idx) {
  const ppl = people();
  if (!ppl.length) return;
  const o = opt();
  F.loading = true; F.err = '';
  try {
    if (idx === undefined) {
      const stock = [...D.staples.map(s => s.name), ...D.pantry.map(p => p.name)].filter(n => !F.missing.has(n));
      const blocked = ppl.flatMap(p => [...p.intolerances, ...p.dislikes]);
      const fav = feasibleFavorites(D.recipes, stock, blocked).filter(f => !f.r.time_min || f.r.time_min <= (F.time === 90 ? 180 : F.time))[0]?.r;
      F.results = null; F.cost = 0; render();
      const data = await ai({ action: 'suggest', count: fav ? 2 : 3, input: buildInput() });
      const res = data.recipes.map(r => ({ ...r, src: 'ki', calc: portions(r.ingredients, ppl, true, o) }));
      if (fav) res.unshift({ ...fav, src: 'fav', why: 'Euer Lieblingsrezept – alles da.', calc: portions(fav.ingredients, ppl, true, o), extras: [] });
      F.results = res; F.cost = data.usage?.cost || 0;
    } else {
      F.results[idx] = { ...F.results[idx], busy: true }; render();
      const data = await ai({ action: 'suggest', count: 1, input: buildInput({ anders_als: F.results.map(r => r.title) }) });
      const r = data.recipes[0];
      F.results[idx] = { ...r, src: 'ki', calc: portions(r.ingredients, ppl, true, o) };
      F.cost += data.usage?.cost || 0;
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
  sheet(`<h2>${esc(r.title)}</h2>
  <div class="macro"><span>⏱ ${r.time_min ?? '?'} Min</span><span>Gesamt <b>${Math.round(c.total.kcal)}</b> kcal</span><span>E <b>${Math.round(c.total.protein)}</b> g</span><span>F <b>${Math.round(c.total.fat)}</b> g</span><span>KH <b>${Math.round(c.total.carbs)}</b> g</span></div>
  <div class="pp">${c.per.map(p => `<div><span><b>${esc(p.name)}</b>${p.tomorrow ? ' 🥡 inkl. morgen' : ''}: ca. ${p.grams} g roh (${Math.round(p.share * 100)} %)</span><span>${p.kcal}/${p.target.kcal} kcal · ${p.protein}/${p.target.protein} g E</span></div>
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
  $('#cm').onclick = () => cookMode(r, c);
  bind($('#ings'), { miss: b => { const n = b.dataset.n; miss.has(n) ? miss.delete(n) : miss.add(n); b.classList.toggle('gone'); $('#missbox').hidden = !miss.size; } });
  $('#rx').onclick = () => {
    miss.forEach(n => F.missing.add(n));
    for (const p of D.pantry) if ([...miss].some(n => have(n, [p.name]))) F.missing.add(p.name);
    for (const s of D.staples) if ([...miss].some(n => have(n, [s.name]))) F.missing.add(s.name);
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
    household_id: H.id, title: r.title, source: 'ki', time_min: r.time_min, tags: r.tags,
    ingredients: r.ingredients.map(({ name, grams, kcal100, protein100, fat100, carbs100 }) => ({ name, grams, kcal100, protein100, fat100, carbs100 })),
    steps: r.steps,
  }).select().single());
  r.id = row.id;
  return row.id;
}

async function cookedIt(r, c) {
  const id = await saveRecipe(r);
  await q(sb.from('recipes').update({ last_cooked_at: new Date().toISOString() }).eq('id', id));
  const portionsMap = Object.fromEntries(c.per.map(p => [p.id, { grams: p.grams, kcal: p.kcal, protein: p.protein, tomorrow: p.tomorrow }]));
  await q(sb.from('cooked').insert({ household_id: H.id, recipe_id: id, title: r.title, profile_ids: c.per.map(p => p.id), portions: portionsMap, tags: r.tags || [] }));
  await Promise.all(['recipes', 'cooked'].map(load));
  F.missing.clear();
  const used = D.pantry.filter(p => have(p.name, r.ingredients.map(i => i.name)));
  if (!used.length) { close(); toast('Guten Appetit! Bewerten könnt ihr später.'); F.results = null; return render(); }
  sheet(`<h2>Guten Appetit!</h2><p>Was ist jetzt aufgebraucht? Antippen zum Entfernen.</p>
  <div class="chips" id="used">${used.map(p => chip(p.name, false, 'rm', `data-id="${p.id}"`)).join('')}</div>
  <button class="btn" id="ok">Fertig</button>`);
  bind($('#used'), { rm: async b => { await q(sb.from('pantry').delete().eq('id', b.dataset.id)); b.remove(); } });
  $('#ok').onclick = async () => { await load('pantry'); close(); F.results = null; render(); };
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
function vorratView() {
  const names = new Set(D.staples.map(s => s.name.toLowerCase()));
  $('#main').innerHTML = `
  <h2>Immer da</h2><p class="muted small">Grundvorrat, den ihr praktisch immer habt. Die App darf ihn nutzen, muss aber nicht.</p>
  <div class="chips">${D.staples.map(s => `<span class="chip">${esc(s.name)}<span class="x" data-act="rmS" data-id="${s.id}">✕</span></span>`).join('')}</div>
  <div class="row" style="margin-top:8px"><input id="sn" placeholder="Hinzufügen (Komma trennt)"><button class="btn small" data-act="addS" style="flex:0">+</button></div>
  <h3>Schnell übernehmen</h3><div class="chips">${STAPLE_IDEAS.filter(x => !names.has(x.toLowerCase())).map(x => chip('+ ' + x, false, 'idea', `data-n="${esc(x)}"`)).join('')}</div>
  <h2>Gerade da</h2><p class="muted small">Was zusätzlich da ist. „Muss weg“ wird bevorzugt verkocht.</p>
  <div class="list">${D.pantry.map(p => `<div class="item"><span>${esc(p.name)}${p.amount ? ` <span class="muted small">${esc(p.amount)}</span>` : ''}${p.expires ? ` <span class="muted small">bis ${new Date(p.expires).toLocaleDateString('de-DE')}</span>` : ''}</span>
    <span class="row" style="flex:0;gap:6px">${chip('muss weg', p.must_go, 'mg', `data-id="${p.id}" data-v="${p.must_go}"`)}<button class="chip" data-act="rmP" data-id="${p.id}">✕</button></span></div>`).join('') || '<p class="muted small">Leer.</p>'}</div>
  <div class="card"><div class="row"><input id="pn" placeholder="z. B. Zucchini"><input id="pa" placeholder="Menge (optional)"></div>
  <div class="row" style="margin-top:8px"><input id="pe" type="date"><label class="row small" style="margin:0"><input type="checkbox" id="pm" style="width:auto;flex:0"> muss weg</label></div>
  <button class="btn" data-act="addP">Hinzufügen</button></div>`;
  const addStaples = async v => { v = v.filter(x => !names.has(x.toLowerCase())); if (!v.length) return; await q(sb.from('staples').insert(v.map(name => ({ household_id: H.id, name })))); await load('staples'); render(); };
  bind($('#main'), {
    addS: () => addStaples(list($('#sn').value)).catch(fail),
    idea: b => addStaples([b.dataset.n]).catch(fail),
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
  <p class="muted small center">Nährwertbasis: Schätzwerte pro Zutat. Keine medizinische Beratung.</p>`;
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
