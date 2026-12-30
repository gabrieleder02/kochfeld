import { hinweise, QUELLEN } from './sicher.js';
import { $, esc, chip, toast, message, fail, sheet, close, isOpen, ACT, shrink } from './ui.js';
import { LINK, sb, S, D, q, load, loadAll, add, upd, del, live, ai, bls, P, loadSocial, agree, ST, loadStand, saveProfile, hoch, hochladen, nurHier, wartet, vergiss } from './store.js';
import { NATIVE, WEB, remind, forget, syncReminders, shareText } from './native.js';
import { A, locked, canBuy, loadPlus, syncPlus, offers, buy, restore, seen, kasse, PREIS } from './abo.js';
import { artImg } from './art.js';
import LEGAL from './legal-data.js';
import { FOODS, canon, same, blocks, amount, label, stockIndex, thawHours, isFrozen, thawedName, inStep, knows, teile, sachen, packung, stepIngs, doneHint, roundGrams } from './foods.js';
import { beispiel, BOOK, MEALS, mealTarget, nextSatiety, allRecipes, rank, check, plate, normalize, toDb, fromDb, zeile, totals, boost, learned, weekNotes, cookedTags, moodHits, meetsGoal } from './logic.js';

// ---------- Zustand ----------
const ls = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('kf2.' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('kf2.' + k, JSON.stringify(v)); } catch { /* voll/gesperrt */ } } };
const mealNow = h => h < 10 ? 'Frühstück' : h < 15 ? 'Mittag' : 'Abend';
const hr = new Date().getHours(), today = new Date().toISOString().slice(0, 10);
const F = { who: new Set(ls.get('who', [])), meal: mealNow(hr), time: ls.get('time', 45), moods: new Set(), goals: new Set(ls.get('goals', [])), prep: {}, wish: '', seed: today, show: 6, more: false, ai: ls.get('ai', []), aiBusy: false, aiErr: '', missing: new Set(), when: 0 };
// Die App bleibt am Handy oft tagelang offen: Mahlzeit und Vorschläge sollen zur Uhrzeit passen
let seenAt = Date.now();
function wach() { const n = new Date(), neu = n - seenAt > 2 * 36e5 || n.toDateString() !== new Date(seenAt).toDateString(); seenAt = +n; if (!neu) return; F.meal = mealNow(n.getHours()); F.seed = n.toISOString().slice(0, 10); F.when = 0; F.show = 6; F.missing.clear(); }
let view = 'kochen', ALL = [], CUR = new Map(), RQ = '', RF = '', RN = 30, RT = 'alle', VT = 'immer', stale = false;

const GOALS = { kalorienarm: 'Kalorienarm', high_protein: 'High Protein', low_carb: 'Low Carb', ballaststoffreich: 'Ballaststoffreich', vegetarisch: 'Vegetarisch', vegan: 'Vegan', leicht_verdaulich: 'Leicht verdaulich', vor_dem_training: 'Vor dem Training', nach_dem_training: 'Nach dem Training', guenstig: 'Günstig', wenig_abwasch: 'Wenig Abwasch', comfort_food: 'Comfort Food' };
const MOODS = {
  Lust: ['Deftig', 'Cremig', 'Leicht', 'Scharf', 'Knusprig', 'Frisch'],
  Art: ['Pasta', 'Reis', 'Kartoffeln', 'Curry', 'Wraps', 'Salat', 'Bowl', 'Suppe/Eintopf', 'Auflauf', 'Pfanne', 'Ofen', 'Airfryer', 'Brot & Toast', 'Süß'],
  Küche: ['Italienisch', 'Bayerisch', 'Asiatisch', 'Mexikanisch', 'Türkisch', 'Griechisch', 'Indisch', 'Thai', 'Amerikanisch'],
  Hauptzutat: ['Hähnchen', 'Rind/Hack', 'Schwein', 'Fisch', 'Ei', 'Hülsenfrüchte', 'Tofu'],
};
const DEVICES = ['Herd', 'Backofen', 'Airfryer', 'Mikrowelle', 'Mixer', 'Pfanne', 'Topf', 'Wasserkocher', 'Sandwichmaker', 'Reiskocher', 'Slow Cooker', 'Grill'];
const CATS = { getreide: 'Beilagen & Getreide', gemuese: 'Gemüse', obst: 'Obst', fleisch: 'Fleisch & Wurst', fisch: 'Fisch', ei: 'Eier', huelse: 'Hülsenfrüchte & Tofu', milch: 'Milch & Käse', dose: 'Dosen & Gläser', wuerz: 'Würzen & Soßen', basis: 'Öl & Basis', kraeuter: 'Kräuter', nuss: 'Nüsse & Samen', suess: 'Süßes & Backen' };
const REASONS = { zu_fade: 'Zu fade', zu_scharf: 'Zu scharf', zu_salzig: 'Zu salzig', zu_trocken: 'Zu trocken', konsistenz: 'Konsistenz', zu_schwer: 'Zu schwer/fettig', zu_aufwendig: 'Zu aufwendig' };
const AIM = { 'claude-haiku-5-5': ['Sparsam', 'ca. 0,2 Cent pro Idee'], 'claude-sonnet-5-5': ['Ausgewogen', 'ca. 3 Cent pro Idee'], 'claude-opus-5-5': ['Beste Qualität', 'ca. 6 Cent pro Idee'] };

const mine = () => D.profiles.find(p => p.user_id === S.me.id);
const isMe = p => p?.user_id === S.me.id;
// Gratis rechnet ein Ziel genau, das zweite 14 Tage lang zum Ausprobieren. Danach bekommt die zweite Person eine normale Portion. Allergien gelten immer.
const zielRuht = p => locked() && Date.now() - new Date(S.H.created_at) > 14 * 864e5 && p.id !== (mine() || D.profiles[0])?.id && p.goal !== 'halten';
const people = () => { const l = D.profiles.filter(p => F.who.has(p.id)); return (l.length ? l : D.profiles.slice(0, 1)).map(p => zielRuht(p) ? { ...p, goal: 'halten', protein_per_kg: Math.min(p.protein_per_kg, 1.2) } : p); };
const opt = () => ({ meal: F.meal, lowcal: F.goals.has('kalorienarm'), hp: F.goals.has('high_protein'), prep: F.prep });
const soon = p => p.expires && new Date(p.expires) - Date.now() < 3 * 864e5;
// Gefrorenes zählt nur, wenn bis zum Essen genug Zeit zum Auftauen ist
const ready = x => !isFrozen(x) || thawHours(x.name) <= F.when;
const iced = () => { const all = [...D.staples, ...D.pantry], fresh = all.filter(x => !isFrozen(x)); return all.filter(x => isFrozen(x) && !fresh.some(f => same(f.name, x.name))); };
const like = (a, b) => same(a, b) || (!!canon(a)?.eq && canon(a).eq === canon(b)?.eq);
const iceOf = ings => iced().map(x => ({ x, i: ings.find(i => like(i.name, x.name)) })).filter(o => o.i).filter((o, n, l) => l.findIndex(p => p.i === o.i) === n).map(({ x, i }) => ({ name: x.name, g: Math.round(i.g), h: thawHours(x.name) }));
const must = () => D.pantry.filter(p => (p.must_go || soon(p)) && !isFrozen(p));
const stock = () => [...D.staples, ...D.pantry].filter(ready).map(x => x.name).filter(n => ![...F.missing].some(m => same(m, n)));
const date = d => new Date(d).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' });
const cent = usd => (usd * 100).toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' Cent';
const minTxt = m => m >= 90 ? `${(m / 60).toLocaleString('de-DE', { maximumFractionDigits: 1 })} Std` : `${m} Min`;
const pic = r => `<span class="pic">${artImg(r)}</span>`;
const ICO = { up: 'M8 11v9H4v-9zM8 11l4-8c1.8 0 2.8 1.2 2.5 3l-.7 4H19c1.2 0 2 1 1.8 2.200l-1.2 6c-.2 1-1 1.8-2 1.8H8', down: 'M8 13V4H4v9zM8 13l4 8c1.8 0 2.8-1.2 2.5-3l-.7-4H19c1.2 0 2-1 1.8-2.200l-1.2-6c-.2-1-1-1.8-2-1.8H8', star: 'M12 3.500l2.6 5.500 6 .8-4.4 4.2 1.1 6L12 17.1 6.700 20l1.1-6-4.4-4.2 6-.8z' };
const ico = k => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICO[k]}"/></svg>`;
// Reiter mit Strich darunter. Nach einem Wechsel gleitet der Strich vom alten zum neuen Platz.
const tabs = (l, cur, act, key, name, cls = '') => `<div class="mahl ${cls}" role="group" aria-label="${name}" data-t="${act}" style="--n:${l.length};--i:${l.findIndex(x => x[0] === cur)}">${l.map(([k, t]) => `<button data-act="${act}" data-${key}="${k}" class="${cur === k ? 'on' : ''}" aria-pressed="${cur === k}"><span>${t}</span></button>`).join('')}<i></i></div>`;
const stand = {};
const rutsch = () => { for (const el of document.querySelectorAll('.mahl')) { const i = +el.style.getPropertyValue('--i'), v = stand[el.dataset.t]; if (v !== undefined && v !== i) gleite(el.lastElementChild, [{ transform: `translateX(${(v - i) * 100}%)` }, { transform: 'none' }]); stand[el.dataset.t] = i; } };
// Kopf eines Gerichts: Name, ein paar Zeilen und der angeschnittene Teller, darunter der Webstreifen
const kopf = (r, zeilen, streifen = '', tag = 'b') => `<span class="in"><${tag} class="ttl">${esc(r.title)}</${tag}><span class="unten"><span class="links-t">${zeilen}</span>${artImg(r)}</span></span>${streifen}`;

// ---------- Start ----------
async function boot() {
  const { data } = await sb.auth.getSession();
  S.me = data.session?.user;
  sb.auth.onAuthStateChange((_e, s) => { if (s?.user?.id !== S.me?.id) location.reload(); });
  const st = loadStand().catch(() => {});
  if (!S.me) { loginView(); sb.rpc('zaehle', { w: 'besuch' }).then(() => {}, () => {}); st.then(() => { if (!$('#em')?.value && document.activeElement !== $('#em')) loginView(); }); if (LINK.alt) toast('Der Link ist abgelaufen oder schon benutzt. Bitte neu anfordern.', 6000); return openLink(); }
  try {
    const m = await q(sb.from('household_members').select('household_id').eq('user_id', S.me.id).limit(1));
    await st; if (!m.length) return householdView();
    S.H = await q(sb.from('households').select('*').eq('id', m[0].household_id).single());
    await Promise.all([loadAll(), loadSocial().catch(() => {})]);
    ls.set('snap', { u: S.me.id, H: S.H, D });
    loadPlus().then(async () => { if ((NATIVE ? canBuy() : A.start) && A.own && new Date(A.own) < new Date()) await syncPlus(); refresh(); }).catch(() => {});
  } catch (e) { // offline: letzter Stand
    const c = ls.get('snap'); if (c?.u !== S.me.id) throw e;
    S.H = c.H; Object.assign(D, c.D); toast('Offline: Du siehst den letzten Stand.', 4000);
  }
  for (const id of [...F.who]) if (!D.profiles.some(p => p.id === id)) F.who.delete(id);
  if (!F.who.size && mine()) F.who.add(mine().id);
  ALL = allRecipes(D.recipes, D.feedback);
  live(refresh);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { seenAt = Date.now(); return; } wach(); refresh(); loadSocial().then(refresh).catch(() => {}); });
  $('#nav').hidden = false;
  render(); planReminders();
  if (LINK.neu) { LINK.neu = false; return ACT.pw(); }
  if (new URLSearchParams(location.search).has('kasse')) return kasseZurueck();
  if (!mine()) { const free = D.profiles.filter(p => !p.user_id); free.length ? claimSheet(free) : editProfile(null, true); }
  else if (!openLink() && ls.get('cook')) resumeNote();
}
// Link von einer Rezeptseite: /#gericht=chili-con-carne. Bleibt in der Adresse, bis er sich öffnen lässt
function openLink() {
  const key = location.hash.match(/^#gericht=([a-z0-9-]+)$/)?.[1], r = key && (S.H ? ALL : BOOK).find(x => x.key === key); if (!r) return false;
  if (S.H) { history.replaceState(null, '', location.pathname); recipeSheet(r); } else tasteSheet(r);
  return true;
}
const bootSafe = () => boot().catch(e => { console.error(e); $('#main').innerHTML = `<div class="card center"><h2>Das hat nicht geklappt</h2><p>${esc(message(e))}</p><button class="btn" data-act="reboot">Nochmal versuchen</button></div>`; });
ACT.reboot = bootSafe;

// Konten ohne E-Mail: aus dem Nutzernamen wird intern eine feste Adresse, an die nie Post geht
const legalLinks = () => LEGAL.ready ? `<p class="small center"><a href="${WEB}/datenschutz" target="_blank" rel="noopener">Datenschutz</a> · <a href="${WEB}/nutzung" target="_blank" rel="noopener">Nutzungsbedingungen</a> · <a href="${WEB}/impressum" target="_blank" rel="noopener">Impressum</a> · <a href="${WEB}/hilfe" target="_blank" rel="noopener">Hilfe</a>${ST.da && !ST.kauf && !A.start ? '' : ` · <a href="${WEB}/kuendigen" target="_blank" rel="noopener">Verträge hier kündigen</a> · <a href="${WEB}/widerruf" target="_blank" rel="noopener">Vertrag widerrufen</a>`}</p>` : '';
const guest = () => P.name.startsWith('gast.');
// Vor der Eröffnung kommen nur Eingeladene rein. Der Server prüft das auch.
const zu = () => ST.da && !ST.offen && !einCode(), einladung = () => einCode() ? { data: { kueche: einCode() } } : {};
const baldSheet = () => sheet(`<h2>Tellerpaar öffnet bald</h2><p>Eigene Küchen gehen noch nicht. Alle ${BOOK.length} Gerichte kannst du schon jetzt lesen und nachkochen, gratis und ohne Anmeldung.</p><a class="btn" href="${WEB}/rezepte/">Zu den Rezepten</a><button class="btn sec" data-act="close">Schließen</button>`);
const NAME = /^[a-z0-9_.]{3,20}$/, mailOf = v => v.includes('@') ? v : `${v}@kochfeld.gabrieleder.workers.dev`;
const BEISPIEL = beispiel(BOOK.find(r => r.key === 'spaghetti-bolognese'));
function loginView(neu = false) {
  const stoeb = STOEBERN.map(k => BOOK.find(r => r.key === k)).filter(Boolean);
  $('#main').innerHTML = `<div class="top1"><b class="logo"><img src="/icons/icon.svg" width="30" height="30" alt="">Tellerpaar</b><span class="acts">${NATIVE ? '' : '<a class="link" href="/rezepte/">Rezepte</a>'}<button class="link" data-act="toLogin">Anmelden</button></span></div>
  <div class="land"><section>${einCode() ? '<p class="note"><b>Du bist in eine Küche eingeladen.</b> Starte unten ohne Konto oder leg eins an, dann trittst du bei.</p>' : ''}<h1 class="big1">Einmal kochen, zwei Ziele.</h1><p class="lead">Einer baut auf, der andere nimmt ab: Tellerpaar rechnet aus, was auf welchen Teller kommt.</p><div class="held">${web(BEISPIEL, true)}<p class="muted small">Ein Topf Bolognese, zwei Ziele.</p></div><p class="lead"><b>Was hast du da?</b> Tipp es an, dann siehst du, was geht:</p>
  <div class="chips" id="tc">${TASTE.map(n => chip(n, TRY.has(n), 'tt', { n })).join('')}</div></section><section id="tr1" aria-live="polite"></section></div>
  <section class="zeig"><dl><dt>Allergien immer im Blick</dt><dd>Laktose, Gluten, Nüsse: Was nicht passt, wird ausgetauscht oder fällt weg. Die Packung liest du trotzdem.</dd><dt>Was weg muss, kommt zuerst</dt><dd>Tellerpaar schlägt vor, was sonst im Müll landet.</dd><dt>${BOOK.length} Gerichte, gratis</dt><dd>Mit Kochmodus, Timern und Nährwerten.${NATIVE ? '' : ' Wochenplan, Einkaufsliste und KI gibt es mit <a href="/plus">Plus für 29,99 € im Jahr</a>.'}</dd></dl></section>
  <h2>Lust auf was Bestimmtes?</h2><div class="stoeb">${stoeb.map(r => `<button data-act="topen" data-key="${r.key}">${artImg(r)}<b>${esc(r.title)}</b><small>${minTxt(r.min)}</small></button>`).join('')}</div>${NATIVE ? '' : `<p class="center"><a class="btn sec alle" href="/rezepte/">Alle ${BOOK.length} Rezepte ansehen</a></p>`}
  <div class="konto"><h2>${neu ? 'Konto anlegen' : 'Anmelden'}</h2><form class="card" id="lf">${zu() ? '' : `<div class="seg">${[[0, 'Anmelden'], [1, 'Neu hier']].map(([k, l]) => `<button type="button" data-act="lm" data-k="${k}" class="${!!k === neu ? 'on' : ''}" aria-pressed="${!!(!!k === neu)}">${l}</button>`).join('')}</div>`}
  <label for="em">${neu ? 'Nutzername' : 'Nutzername oder E-Mail'}</label><input id="em" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" required ${neu ? 'placeholder="z. B. max.kocht" maxlength="20"' : ''}>
  <label for="pw">Passwort</label><input id="pw" type="password" autocomplete="${neu ? 'new' : 'current'}-password" ${neu ? 'minlength="8" placeholder="mindestens 8 Zeichen"' : ''} required>
  <button class="btn">${neu ? 'Konto anlegen' : 'Anmelden'}</button>${neu ? '<p class="muted small center">Keine E-Mail nötig. Freunde finden dich über deinen Nutzernamen, sonst sehen sie nichts.</p>' : '<button type="button" class="link" data-act="forgot">Passwort vergessen</button>'}</form>
  ${zu() ? '<p class="note">Neue Küchen gehen noch nicht, Tellerpaar öffnet bald.</p>' : '<button class="btn sec" data-act="guest">Ohne Konto starten</button><p class="muted small center">Mit dem Start gelten die Nutzungsbedingungen.</p>'}</div>${legalLinks()}`;
  taste();
  ACT.toLogin = () => { $('#lf').scrollIntoView({ block: 'center' }); $('#em').focus({ preventScroll: true }); };
  ACT.tt = (d, b) => { tog(TRY, d.n); ls.set('try', [...TRY]); b.classList.toggle('on'); b.setAttribute('aria-pressed', TRY.has(d.n)); taste(); };
  ACT.topen = d => tasteSheet(BOOK.find(r => r.key === d.key));
  ACT.guest = async () => { if (!ST.da) await loadStand().catch(() => {}); if (zu()) return baldSheet(); const x = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, '0')).join(''); const r = await sb.auth.signUp({ email: mailOf('gast.' + x(6)), password: x(24), options: einladung() }); if (r.error) throw r.error; };
  ACT.lm = d => { const v = $('#em').value; loginView(d.k === '1'); $('#em').value = v; };
  $('#lf').onsubmit = async e => {
    e.preventDefault(); const b = e.submitter, n = $('#em').value.trim().toLowerCase(), password = $('#pw').value; if (b) b.disabled = true;
    try {
      if (neu && !NAME.test(n)) throw new Error('Nutzername: 3 bis 20 Zeichen, nur a-z, 0-9, Punkt und Unterstrich.');
      const r = await sb.auth[neu ? 'signUp' : 'signInWithPassword']({ email: mailOf(n), password, ...(neu ? { options: einladung() } : {}) }); if (r.error) throw r.error;
    } catch (x) { fail(x); } finally { if (b) b.disabled = false; }
  };
  ACT.forgot = () => { const v = $('#em').value.trim();
    sheet(`<h2>Passwort vergessen</h2><p>Du meldest dich mit deiner E-Mail an? Dann schicken wir dir einen Link für ein neues Passwort.</p><label for="rm">E-Mail</label><input id="rm" type="email" autocomplete="email" value="${esc(v.includes('@') ? v : '')}"><button class="btn" data-act="mail">Link schicken</button>
    <details ${v && !v.includes('@') ? 'open' : ''}><summary>Ich habe nur einen Nutzernamen</summary><p class="muted small">Dann brauchst du deinen Rückholcode. Er gilt einmal.</p><label for="ru">Nutzername</label><input id="ru" autocapitalize="none" value="${esc(v.includes('@') ? '' : v)}"><label for="rc">Rückholcode</label><input id="rc" autocapitalize="characters" autocomplete="off" placeholder="XXXXX-XXXXX-XXXXX-XXXXX"><label for="rp">Neues Passwort</label><input id="rp" type="password" autocomplete="new-password" placeholder="mindestens 8 Zeichen"><button class="btn sec" data-act="reset">Passwort setzen</button></details>`);
    ACT.mail = async () => { const m = $('#rm').value.trim(); if (!/^\S+@\S+\.\S+$/.test(m)) return toast('Bitte eine gültige E-Mail eingeben.'); const { error } = await sb.auth.resetPasswordForEmail(m, { redirectTo: WEB + '/' }); if (error) throw error; sheet('<h2>Schau in dein Postfach</h2><p>Gibt es zu dieser Adresse ein Konto, kommt gleich eine Mail. Der Link gilt eine Stunde. Sieh auch im Spam nach.</p><button class="btn" data-act="close">Alles klar</button>'); };
    ACT.reset = async () => { const u = $('#ru').value.trim().toLowerCase(), password = $('#rp').value; await q(sb.rpc('reset_password', { uname: u, code: $('#rc').value, newpw: password })); close(); $('#em').value = u; toast('Passwort geändert. Bitte neu anmelden.', 4000); }; };
}
// Kostprobe vor der Anmeldung: rechnet nur im Gerät, die Auswahl landet später im Startvorrat
const TASTE = ['Nudeln', 'Reis', 'Kartoffeln', 'Eier', 'Hackfleisch', 'Hähnchenbrust', 'Lachs', 'Paprika', 'Tomaten', 'Zucchini', 'Karotten', 'Brokkoli', 'Champignons', 'Käse gerieben', 'Feta', 'Sahne', 'Kichererbsen', 'Passierte Tomaten'];
const STOEBERN = ['lasagne', 'shakshuka', 'cheeseburger-mit-ofenpommes', 'haehnchen-curry-mit-kokosmilch', 'spaghetti-carbonara', 'lachs-bowl-mit-reis-und-edamame'];
const TBASE = ['Zwiebeln', 'Knoblauch', 'Mehl', 'Butter', 'Milch', 'Brühe', 'Senf', 'Tomatenmark', 'Paprikapulver', 'Oregano', 'Curry', 'Sojasoße', 'Honig'];
const TRY = new Set(ls.get('try', ['Nudeln', 'Hackfleisch', 'Paprika', 'Karotten', 'Käse gerieben', 'Passierte Tomaten']));
function taste() {
  const el = $('#tr1'), me = { id: 'x', intolerances: [], dislikes: [], likes: [], protein_per_kg: 1.6, style: 'ausgewogen' };
  const l = !TRY.size ? [] : rank({ people: [me], stock: [...TBASE, ...TRY], must: [...TRY].map(name => ({ name })), moods: [], goals: [], time: 60, meal: 'Abend', equipment: DEVICES, feedback: [], cooked: [], recipes: BOOK, seed: today }).filter(x => x.k.uses.length).sort((a, b) => a.k.missing.length - b.k.missing.length).slice(0, 3);
  el.innerHTML = l.length ? `${l.map(({ r, k }) => `<button class="dish" data-act="topen" data-key="${r.key}">${pic(r)}<span class="d"><b class="ttl">${esc(r.title)}</b><span class="meta">${minTxt(r.min)} · ${Math.round(totals(r.ings).protein)} g Eiweiß</span><span class="bd">${k.missing.length ? `<span class="badge">es fehlt: ${esc(k.missing.join(', '))}</span>` : '<span class="badge ok">alles da</span>'}</span></span></button>`).join('')}<p class="muted small">Zwiebeln, Gewürze, Öl und Milch setzen wir hier voraus.</p><button class="btn" data-act="guest">${zu() ? 'Mehr Rezepte ansehen' : 'Mit meinem Vorrat starten'}</button>${zu() ? '' : '<p class="muted small center">Gratis, ohne E-Mail, in einer Minute.</p>'}` : '<p class="note">Tippe oben ein paar Zutaten an.</p>';
}
function tasteSheet(r) {
  const t = totals(r.ings);
  sheet(`<div class="top gross-g">${kopf(r, `<b>${minTxt(r.min)}</b>${Math.round(t.kcal)} kcal und ${Math.round(t.protein)} g Eiweiß pro Portion`, '', 'h2')}</div><h3>Zutaten für eine Portion</h3><ul class="ing">${r.ings.map(i => `<li>${ingRow({ ...i, g: roundGrams(i.name, i.g) })}</li>`).join('')}</ul><h3>Zubereitung</h3><ol class="steps">${r.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol><p class="muted small">Mit Tellerpaar passen sich die Mengen an jeden am Tisch an.</p><div class="foot"><button class="btn" data-act="guest">${zu() ? 'Mehr Rezepte ansehen' : 'Gratis starten'}</button></div>`, { full: true });
}
const einCode = () => location.hash.match(/^#kueche=([A-Za-z0-9]{6,32})$/)?.[1] || '';
function householdView() {
  if (einCode()) {
    $('#main').innerHTML = `<h1>Willkommen!</h1><div class="card"><h2>Du bist eingeladen</h2><p>Ihr teilt dann Vorrat, Rezepte und Planung. Alle in der Küche sehen auch Ziele und Allergien, damit für jeden das Richtige auf den Tisch kommt.</p><button class="btn" data-act="joinhh">Küche beitreten</button>${ST.offen ? '<button class="btn sec" data-act="eigene">Lieber eine eigene Küche</button>' : ''}</div><button class="link" data-act="out">Abmelden</button>`;
    const weg = () => history.replaceState(null, '', location.pathname);
    ACT.joinhh = async () => { await q(sb.rpc('join_household', { code: einCode() })); weg(); location.reload(); }; ACT.eigene = () => { weg(); householdView(); };
    return;
  }
  const eq = new Set(['Herd', 'Backofen', 'Pfanne', 'Topf']);
  $('#main').innerHTML = `<h1>Willkommen!</h1><div class="card"><h2>Deine Küche</h2><p class="muted small">Nur für dich und alle, mit denen du zusammen kochst. Freunde haben ihre eigene Küche und sehen deine nicht.</p><label for="hn">Name</label><input id="hn" maxlength="60" placeholder="z. B. Meine Küche"><h3>Was hast du?</h3><div class="chips">${DEVICES.map(d => chip(d, eq.has(d), 'eq', { d })).join('')}</div><button class="btn" data-act="mkhh">Los geht’s</button></div>
  <details class="card"><summary>Ihr wohnt zusammen und jemand hat schon eine Küche?</summary><label for="code">Einladungscode</label><input id="code" autocapitalize="characters"><button class="btn sec" data-act="joinhh">Beitreten</button></details>
  <button class="link" data-act="out">Abmelden</button>`;
  ACT.eq = (d, b) => { tog(eq, d.d); b.classList.toggle('on'); };
  ACT.mkhh = async () => { const id = await q(sb.rpc('create_household', { hname: $('#hn').value.trim() })); await upd('households', id, { equipment: [...eq] }); location.reload(); };
  ACT.joinhh = async () => { await q(sb.rpc('join_household', { code: $('#code').value })); location.reload(); };
}
function claimSheet(free) {
  sheet(`<h2>Bist du schon dabei?</h2><p class="muted">Tippe auf dein Profil oder lege ein neues an.</p>${free.map(p => `<button class="btn sec" data-act="claim" data-id="${p.id}">${esc(p.name)}, das bin ich</button>`).join('')}<button class="btn" data-act="firstProfile">Neues Profil anlegen</button>`);
}
ACT.claim = async d => { await q(sb.rpc('claim_profile', { pid: d.id })); await load('profiles'); F.who.add(d.id); close(); render(); editProfile(mine(), true); };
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
  const plan = new Set(openPlans().map(p => p.recipe.key)); // schon eingeplant: nicht nochmal vorschlagen
  const ice = iced().filter(x => !ready(x));
  return rank({ people: people(), stock: stock(), must: must(), moods: [...F.moods], goals: [...F.goals], time: F.time >= 180 ? 999 : F.time, meal: F.meal, equipment: S.H.equipment, feedback: D.feedback, cooked: D.cooked.map(c => ({ ...c, main: (c.tags || []).find(t => t.startsWith('m:'))?.slice(2) })), recipes: ALL.filter(r => !plan.has(r.key)), seed: F.seed, prep: activePrep(), missing: [...F.missing] }).filter(x => !x.k.missing.some(m => ice.some(i => like(i.name, m)))); // Hauptzutat noch gefroren: nicht vorschlagen
}
const activePrep = () => Object.fromEntries(people().map(p => [p.id, F.prep[p.id] || 0]));
function kochenView() {
  const pend = pending();
  $('#main').innerHTML = `<div class="kh"><h1>Was gibt’s heute?</h1>${D.profiles.length > 1 ? `<div class="esser" role="group" aria-label="Wer isst mit?">${D.profiles.map(p => `<button data-act="who" data-id="${p.id}" aria-pressed="${F.who.has(p.id)}" style="--c:${faden(p.id)}"><i><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.5 3.5L13 4.5"/></svg></i>${esc(p.name)}</button>`).join('')}</div>` : ''}</div>
  <div id="notes">${fehltHtml(people())}${P.consents && ST.offen && wartet() ? '<button class="note" data-act="hochSheet"><b>Deine Angaben liegen nur auf diesem Handy.</b> Auf allen Geräten nutzen?</button>' : ''}${D.profiles.some(p => F.who.has(p.id) && zielRuht(p)) ? '<button class="note" data-act="ziel2">Das zweite Ziel ruht, ihr bekommt normale Portionen. <b>Mit Plus rechnet Tellerpaar beide Ziele.</b></button>' : ''}${probeHtml()}${ls.get('cook') ? `<button class="note" data-act="resume"><b>${esc(ls.get('cook').r.title)}</b>: weiterkochen</button>` : ''}
  ${pend.length ? `<button class="note" data-act="pend">Wie war <b>${esc(pend[0].c.title)}</b>?${pend.length > 1 ? ` (+${pend.length - 1})` : ''}</button>` : ''}
  ${thawNotes()}${P.inbox.length ? `<button class="note" data-act="inbox"><b>${esc(P.inbox[0].username)}</b> hat dir „${esc(P.inbox[0].recipe?.title)}“ geschickt${P.inbox.length > 1 ? ` (+${P.inbox.length - 1})` : ''}</button>` : ''}${P.friends.some(f => f.incoming && !f.accepted) ? '<button class="note" data-act="go" data-go="profil">Du hast eine Freundschaftsanfrage.</button>' : ''}${guest() && D.cooked.length ? '<button class="note" data-act="secure">Sichere dein Konto, damit bei einem Handywechsel nichts verloren geht.</button>' : ''}${P.name && !guest() && !P.code ? '<button class="note" data-act="code">Sichere deinen Rückholcode, falls du dein Passwort vergisst.</button>' : ''}
  ${locked() && canBuy() && D.cooked.length >= 3 && !ls.get('plusNote') ? '<button class="note" data-act="plusNote">Schon dreimal gekocht. <b>Mit Plus steht die ganze Woche in einem Tipp.</b></button>' : ''}
  ${D.staples.length < 10 ? '<button class="note" data-act="starter"><b>Was habt ihr meistens da?</b> Einmal antippen, dann passen die Vorschläge.</button>' : ''}</div>
  <div class="leiste">${tabs(Object.keys(MEALS).map(m => [m, m]), F.meal, 'meal', 'm', 'Mahlzeit')}
  <div class="stell" id="moods"></div></div>
  <div class="card tight tune" id="tune" ${F.tune ? '' : 'hidden'}><div class="seg">${WHEN.map(([h, l]) => `<button data-act="when" data-h="${h}" class="${F.when === h ? 'on' : ''}" aria-pressed="${!!(F.when === h)}">${l}</button>`).join('')}</div>${F.when && iced().length ? '<p class="muted small">Gefrorenes zählt mit, wenn die Zeit zum Auftauen reicht.</p>' : ''}
  <label class="time" for="tr"><span>Kochzeit</span><b id="tv"></b></label><input type="range" id="tr" min="5" max="180" step="5" value="${F.time}"></div>
  ${planStrip()}<div id="res"></div>`;
  rutsch();
  drawMoods(); drawTime(); drawList();
  $('#tr').oninput = e => { F.time = +e.target.value; ls.set('time', F.time); drawTime(); clearTimeout(drawTime.t); drawTime.t = setTimeout(drawList, 120); };
}
const WHEN = [[0, 'Jetzt'], [4, 'In ein paar Std'], [20, 'Morgen']];
const timeTxt = () => F.time >= 180 ? 'egal' : `bis ${minTxt(F.time)}`;
const drawTime = () => { $('#tv').textContent = timeTxt(); const c = $('[data-act=tune]'); if (c) c.textContent = tuneTxt(); };
const tuneTxt = () => `${WHEN.find(w => w[0] === F.when)[1]}, ${F.time >= 180 ? 'Zeit egal' : timeTxt()}`;
function drawMoods() {
  const n = F.goals.size + F.moods.size + Object.values(activePrep()).filter(Boolean).length;
  $('#moods').innerHTML = `${chip(tuneTxt(), F.tune || undefined, 'tune')}${chip(n ? `Lust und Filter (${n})` : 'Lust und Filter', n > 0, 'filter')}`;
}
// Webstreifen (DESIGN.md): Jede Person hat ihre Fadenfarbe, die Breite ist ihr Anteil am Essen
const faden = id => `var(--f${Math.max(0, D.profiles.findIndex(p => p.id === id)) % 4})`;
// Anteile, die die App selbst nennt (z. B. im Beispiel), bringen ihre Farbe als p.c mit
const web = (c, gross) => `<span class="web ${gross ? 'gross' : 'schmal'}"${gross ? '' : ' aria-hidden="true"'}>${c.per.map(p => `<span data-p="${p.id}" style="--a:${p.share.toFixed(3)};--c:${p.c || faden(p.id)}">${gross ? `<b>${esc(p.name)}${c.per.length > 1 ? ` ${Math.round(p.share * 100)} %` : ''}</b><small>${p.kcal} kcal, ${p.protein} g Eiweiß</small>` : ''}</span>`).join('')}</span>`;
const ruhig = matchMedia('(prefers-reduced-motion: reduce)');
const gleite = (el, bilder) => { if (el && !ruhig.matches) el.animate(bilder, { duration: 220, easing: 'cubic-bezier(.2,.7,.2,1)' }); };
const kcalTxt = c => !c.per.length ? '' : c.per.length > 1 ? c.per.map(p => `${esc(p.name)} ${p.kcal}`).join(' · ') + ' kcal' : `${c.per[0].kcal} kcal · ${c.per[0].protein} g Eiweiß`;
function badges(r, k) {
  const b = [];
  if (k.missing.length) b.push(`<span class="badge miss">fehlt: ${esc(k.missing.join(', '))}</span>`); else b.push('<span class="badge ok">alles da</span>');
  if (k.uses.length) b.push(`<span class="badge use">verbraucht ${esc(k.uses.join(', '))}</span>`);
  const ice = iceOf(r.ings.filter(i => !k.missing.includes(i.name)).map(i => ({ ...i, name: k.subs.find(s => s[0] === i.name)?.[1] || i.name })));
  if (ice.length) b.push(`<span class="badge ice">auftauen: ${esc(ice.map(x => x.name).join(', '))}</span>`);
  if (r.fav) b.push('<span class="badge fav">Favorit</span>');
  if (r.src === 'ki') b.push('<span class="badge">von der KI</span>'); if (r.src === 'eigen') b.push('<span class="badge">euer Rezept</span>');
  return b.join('');
}
function dish(r, k, c = plate(r, people(), { ...opt(), prep: activePrep() })) {
  CUR.set(r.key, r);
  return `<button class="dish" data-act="open" data-key="${esc(r.key)}">${pic(r)}<span class="d"><b class="ttl">${esc(r.title)}</b><span class="meta">${minTxt(r.min)} · ${kcalTxt(c)}</span><span class="bd">${badges(r, k)}</span></span>${web(c)}</button>`;
}
// Der beste Treffer groß, mit einem Satz, warum
function hero(x) {
  const { r, k } = x, c = plate(r, people(), { ...opt(), prep: activePrep() }); CUR.set(r.key, r);
  const liste = k.uses.join(' und '), weg = k.uses.length > 1 ? 'kommen' : 'kommt';
  const why = k.uses.length ? `${liste} ${weg} weg${k.missing.length ? '.' : ', alles andere ist da.'}` : k.missing.length ? '' : 'Alles dafür ist da.';
  return `<button class="dish gross-g" data-act="open" data-key="${esc(r.key)}">${kopf(r, `<b>${minTxt(r.min)}</b>${esc(why)}<span class="bd">${badges(r, { ...k, uses: [] }).replace('<span class="badge ok">alles da</span>', '')}</span>`, web(c, true))}</button>`;
}
const wegHtml = () => `<section class="weg"><h2>Muss weg</h2><ul>${must().map(p => `<li>${esc(p.name)}${p.expires ? `<small>bis ${date(p.expires)}</small>` : ''}<button data-act="unmust" data-id="${p.id}" aria-label="${esc(p.name)} entfernen">✕</button></li>`).join('')}<li class="neu" style="padding:0"><button data-act="mustAdd" style="padding:0 14px">Eintragen</button></li></ul></section>`;
function drawList() {
  const el = $('#res'); if (!el) return;
  const l = results(), ps = people();
  const aiL = F.ai.map(r => ({ r, k: check(r, stockIndex(stock()), ps, must()) })).filter(x => !x.k.bad);
  const n = l.filter(x => !x.k.missing.length).length;
  const wk = weekNotes(D.cooked)[0];
  const vor = Object.fromEntries([...el.querySelectorAll('.web.gross>span')].map(x => [x.dataset.p, x.style.getPropertyValue('--a')]));
  el.innerHTML = `<div class="hd"><h2>${l.length ? (F.when === 20 ? 'Für morgen' : people().length > 1 ? 'Für euch' : 'Für dich') : 'Nichts gefunden'}</h2><span class="acts">${l.length > 3 ? '<button class="link" data-act="shuffle">Andere zeigen</button>' : ''}${openPlans().length ? '' : '<button class="link" data-act="week">Woche planen</button>'}</span></div>
  <div class="tisch"><div class="haupt">${l.length ? hero(l[0]) : `<p>Mit dieser Auswahl passt kein Gericht aus dem Kochbuch. Nimm einen Filter weg oder gib mehr Zeit.</p><button class="btn sec" data-act="clear">Filter zurücksetzen</button>`}${wegHtml()}</div>
  <div class="rest">${aiL.length ? `<div class="hd"><h2>Neue Ideen</h2><button class="link" data-act="aiClear">Ausblenden</button></div>${aiL.map(x => dish(x.r, x.k)).join('')}<div class="hd"><h2>Aus dem Kochbuch</h2></div>` : ''}
  ${l.length ? `<p class="muted lead">${n ? `${n} Gericht${n > 1 ? 'e' : ''}, für die alles da ist.` : 'Für diese Auswahl fehlt überall eine Kleinigkeit.'}${wk ? ' ' + esc(wk) : ''}</p>` : ''}
  ${l.slice(1, F.show).map(x => dish(x.r, x.k)).join('')}
  ${l.length > F.show ? `<button class="btn sec" data-act="moreRes">Mehr zeigen (${l.length - F.show})</button>` : ''}
  ${!ST.ki ? '</div></div>' : `<section class="idee"><h2>Nichts dabei?</h2><p class="muted">Die KI erfindet zwei Gerichte, passend zu Vorrat und Auswahl. Dauert etwa 30 Sekunden.</p>
  <input id="wish" aria-label="Wunsch an die KI" placeholder="Wunsch, z. B. was mit Kartoffeln und Hack" value="${esc(F.wish)}" ${F.aiBusy ? 'disabled' : ''}>
  ${F.aiErr ? `<div class="note err">${esc(F.aiErr)}</div>` : ''}<button class="btn" data-act="aiGo" ${F.aiBusy ? 'disabled' : ''}>${F.aiBusy ? '<span class="spin"></span> Die KI kocht nach …' : 'Zwei neue Ideen holen'}</button></section></div></div>`}`;
  for (const x of el.querySelectorAll('.web.gross>span')) { const n = x.style.getPropertyValue('--a'), v = vor[x.dataset.p] ?? (Object.keys(vor).length ? 0 : n); if (v !== n) gleite(x, [{ flexGrow: v }, { flexGrow: n }]); }
  if ($('#wish')) $('#wish').oninput = e => F.wish = e.target.value;
}
const tog = (set, v) => set.has(v) ? set.delete(v) : set.add(v);
const again = () => { F.show = 6; drawMoods(); drawList(); };
Object.assign(ACT, {
  who: (d, b) => { if (F.who.has(d.id) && F.who.size === 1) return toast('Mindestens eine Person isst mit.'); tog(F.who, d.id); ls.set('who', [...F.who]); b.setAttribute('aria-pressed', F.who.has(d.id)); again(); },
  meal: d => { F.meal = d.m; F.show = 6; render(); },
  when: d => { F.when = +d.h; F.show = 6; render(); },
  mood: d => { tog(F.moods, d.m); again(); if (isOpen()) filterSheet(); },
  goal: d => { tog(F.goals, d.k); ls.set('goals', [...F.goals]); again(); filterSheet(); },
  prep: d => { F.prep[d.id] = +d.d; again(); filterSheet(); },
  filter: () => filterSheet(),
  tune: () => { F.tune = !F.tune; $('#tune').hidden = !F.tune; drawMoods(); },
  clear: () => { F.moods.clear(); F.goals.clear(); F.prep = {}; F.missing.clear(); F.time = Math.max(F.time, 45); F.when = 0; ls.set('goals', []); close(); render(); },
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
  const grp = g => `<h3>${g}</h3><div class="chips">${MOODS[g].map(m => chip(m, F.moods.has(m), 'mood', { m: m })).join('')}</div>`;
  const sc = isOpen() ? $('#sheet .sheet-in').scrollTop : 0;
  sheet(`<h2>Worauf habt ihr Lust?</h2>${grp('Lust')}${grp('Art')}<h3>Ziele</h3><div class="chips">${Object.entries(GOALS).map(([k, v]) => chip(v, F.goals.has(k), 'goal', { k })).join('')}</div>${grp('Küche')}${grp('Hauptzutat')}
  <h3>Meal Prep</h3><p class="muted small">Für wie viele zusätzliche Tage soll es reichen? Reste innerhalb von 2 Stunden kalt stellen, für länger einfrieren.</p>${people().map(p => `<div class="pick"><b>${esc(p.name)}</b><div class="seg">${[0, 1, 2, 3].map(d => `<button data-act="prep" data-id="${p.id}" data-d="${d}" class="${(F.prep[p.id] || 0) === d ? 'on' : ''}" aria-pressed="${!!((F.prep[p.id] || 0) === d)}">${d ? '+' + d : 'nur heute'}</button>`).join('')}</div></div>`).join('')}
  <div class="foot"><button class="btn sec" data-act="clear">Zurücksetzen</button><button class="btn" data-act="close">${results().length} Gerichte zeigen</button></div>`, { keep: true });
  $('#sheet .sheet-in').scrollTop = sc;
}
function mustSheet() {
  const cand = D.pantry.filter(p => isFrozen(p) || (!p.must_go && !soon(p))).slice(0, 12);
  sheet(`<h2>Was muss weg?</h2><p class="muted small">Kommt bevorzugt in die Vorschläge, wenn es passt.</p><div class="row"><input id="mg" placeholder="z. B. Schinken, Sahne" enterkeyhint="done"><button class="btn small" data-act="mustSave">OK</button></div><div class="chips sug" id="mgs"></div>${cand.length ? `<h3>Schon im Vorrat</h3><div class="chips">${cand.map(p => chip(p.name, undefined, 'mustPick', { n: p.name })).join('')}</div>` : ''}`);
  suggestFoods($('#mg'), $('#mgs')); $('#mg').onkeydown = e => { if (e.key === 'Enter') ACT.mustSave().catch(fail); }; $('#mg').focus();
  ACT.mustSave = async () => { const v = sachen($('#mg').value); if (!v.length) return close(); await addPantry(v, { must_go: true, frozen: false }); close(); render(); };
  ACT.mustPick = async d => { await addPantry([d.n], { must_go: true, frozen: false }); close(); render(); };
}

// ---------- KI ----------
const never = ps => [...new Set(ps.flatMap(p => [...p.intolerances, ...p.dislikes]))];
// Apple und DSGVO: vor der ersten KI-Anfrage sagen, was wohin geht
function aiOk() {
  if (locked()) { plusSheet('ki'); return Promise.resolve(false); }
  if (P.consents?.has('ki')) return Promise.resolve(true);
  return new Promise(done => {
    sheet(`<h2>KI verwenden?</h2><p>Für neue Ideen, Anpassungen und das Einlesen schickt Tellerpaar Daten an den KI-Dienst <b>Claude von Anthropic (USA)</b>:</p><ul><li>Vorrat, Wünsche, Geräte und Ziele</li><li>Vorlieben, Abneigungen, Unverträglichkeiten und deine Notizen</li><li>eingefügte Texte, Links und Fotos</li></ul><p class="muted small">Nutzername, Namen, Gewicht und Alter werden nicht mitgeschickt. Das Kochbuch funktioniert auch ohne KI.</p><button class="btn" data-act="kiYes">Einverstanden</button><button class="btn sec" data-act="close">Nein, ohne KI</button>`, { onClose: () => done(false) });
    ACT.kiYes = async () => { await agree('ki'); done(true); close(); };
  });
}
async function aiSuggest() {
  if (F.aiBusy || !await aiOk()) return;
  F.aiBusy = true; F.aiErr = ''; drawList();
  const ps = people();
  try {
    const data = await ai({ action: 'suggest', count: 2, input: {
      wunsch: F.wish, lust: [...F.moods], ziele: [...F.goals], mahlzeit: F.meal, zeit_min: F.time >= 180 ? 180 : F.time, geraete: S.H.equipment, meal_prep_tage: Math.max(0, ...Object.values(activePrep())),
      personen: ps.map((p, i) => ({ name: `Person ${i + 1}`, stil: p.style, mag_gern: p.likes, notizen: p.notes, gelernt: learned(D.feedback, p.id, D.recipes) })), nie: never(ps),
      vorrat: [...D.staples.filter(s => s.level !== 'meistens'), ...D.pantry].map(s => s.name).filter(n => stock().includes(n)), vielleicht_da: D.staples.filter(s => s.level === 'meistens').map(s => s.name).filter(n => stock().includes(n)), muss_weg: must().map(p => p.name),
      nicht_vorschlagen: [...new Set([...F.ai.map(r => r.title), ...D.cooked.slice(0, 10).map(c => c.title), ...ALL.map(r => r.title)])].slice(0, 130) } });
    const st = stockIndex(stock()), neu = data.recipes.map(r => normalize(r, data.db, 'ki')), ok = neu.filter(r => !check(r, st, ps, []).bad);
    if (!ok.length) throw new Error('In den Ideen war etwas, das ihr nicht esst oder das Tellerpaar nicht prüfen kann. Bitte nochmal versuchen.');
    F.ai = [...ok, ...F.ai].slice(0, 6); ls.set('ai', F.ai);
    toast(`${ok.length} neue Idee${ok.length > 1 ? 'n' : ''} da`);
  } catch (e) { F.aiErr = message(e); }
  F.aiBusy = false;
  if (view === 'kochen' && !typing()) { drawList(); if (!F.aiErr && !isOpen()) $('#res').scrollIntoView({ behavior: 'smooth' }); }
}
async function aiModify(r, wish) {
  if (!await aiOk()) return locked() ? null : recipeSheet(r);
  const ps = people();
  sheet(`<div class="center pad">${pic(r, true)}<h2>${esc(r.title)}</h2><p><span class="spin"></span> Die KI passt das Rezept an …</p></div>`, { lock: true });
  try {
    const data = await ai({ action: 'modify', input: { wunsch: wish, rezept: { title: r.title, zeit_min: r.min, servings: 2, ingredients: r.ings.map(i => `${i.name} ${Math.round(i.g * 2)} g${i.opt ? ' (optional)' : ''}`), steps: r.steps }, vorrat: stock(), nie: never(ps), geraete: S.H.equipment } });
    if (!data.recipes[0]) throw new Error('Das hat nicht geklappt. Bitte anders formulieren.');
    const n = { ...normalize(data.recipes[0], data.db, 'ki'), quelle: r.quelle === 'eigen' ? '' : r.quelle || (r.src === 'eigen' ? 'eingelesen' : '') }, bad = check(n, stockIndex(stock()), ps, []).bad;
    if (bad) throw new Error(`Die Anpassung enthielt ${bad}. Bitte nochmal versuchen.`);
    F.ai = [n, ...F.ai].slice(0, 6); ls.set('ai', F.ai); if (view === 'kochen') drawList();
    recipeSheet(n);
  } catch (e) { fail(e); recipeSheet(r); }
}

// ---------- Rezept ----------
let R = null; // offenes Rezept: { r, k, c, gone }
const ingRow = i => { const a = amount(i.name, i.g); return `<span class="am">${a.a}</span><span>${esc(label(i.name, i.g))}${a.b ? ` <small>${a.b}</small>` : ''}${i.opt ? ' <small>optional</small>' : ''}</span>`; };
function recipeSheet(r, keep) {
  if (r.orig) { const { orig, ...x } = r; r = { ...x, ings: orig }; }
  const ps = people(), k = check(r, stockIndex(stock()), ps, must()), eff = { ...r, ings: k.ings.length && !k.bad ? k.ings : r.ings };
  const c = plate(eff, ps, { ...opt(), prep: activePrep() });
  R = { r, k, c, gone: new Set() };
  const hints = [];
  if (k.bad && !k.allergie) hints.push(`Enthält ${esc(k.bad)}, das jemand von euch nicht isst.`);
  for (const [a, b] of k.subs) hints.push(`${esc(b)} statt ${esc(a)}`);
  k.tipps.forEach(t => hints.push(esc(t)));
  if (k.drop.length) hints.push(`ohne ${esc(k.drop.join(', '))}`);
  { const z = iced().filter(x => k.missing.some(m => like(m, x.name))); if (z.length) hints.push(`${esc(z.map(x => x.name).join(', '))} ${z.length > 1 ? 'sind' : 'ist'} noch gefroren: am besten einplanen`); }
  if (k.soft.length) hints.push(`${esc(k.soft.join(', '))} ${k.soft.length > 1 ? 'fehlen' : 'fehlt'}, geht auch ohne`);
  const tips = c.per.map(p => { const b = boost(p, stock(), ps.find(x => x.id === p.id)); return b ? `<b>${esc(p.name)}:</b> Für dein Eiweißziel passen ${b.g} g ${esc(b.name)} ${b.how} (+${b.protein} g).` : ''; }).filter(Boolean);
  const v = myVote(r);
  const zahl = (t, f) => `<tr><th scope="row">${t}</th>${c.per.map(p => `<td>${f(p)}</td>`).join('')}</tr>`, soll = (v, z, u) => `${v}${u}<small>Ziel ${z}</small>`;
  // Allergie: laut sagen, was drin ist, was die App nicht kennt und welche Packung man lesen muss
  const fremd = [...new Set(ps.flatMap(p => p.intolerances).filter(t => !knows(t)))], packen = allergy(ps) ? eff.ings.map(i => i.name).filter(packung) : [];
  const alarm = k.allergie ? `<div class="note err" role="alert"><b>${k.unklar ? `Nicht sicher: ${esc(k.bad)}` : `Achtung Allergie: enthält ${esc(k.bad)}`}</b><br>${k.unklar ? 'Diese Zutat kennt Tellerpaar nicht und kann sie nicht auf eure Allergien prüfen. Lies die Packung, bevor du kochst.' : 'Nicht geeignet für alle, die mitessen.'}</div>` : '';
  sheet(`<div class="top gross-g">${kopf(r, `<b>${minTxt(r.min + k.plus)}</b>${[r.keep ? `Hält gekühlt ${r.keep} Tag${r.keep > 1 ? 'e' : ''}.` : '', r.last ? `Zuletzt ${date(r.last)}` : ''].filter(Boolean).join(' ')}<span class="bd">${badges(r, k)}</span>`, web(c, true), 'h2')}</div>${alarm}${fehltHtml(ps)}${fremd.length ? `<p class="note err"><b>${esc(fremd.join(', '))}</b> kann Tellerpaar nicht prüfen. Bitte achte selbst darauf.</p>` : ''}${r.why ? `<p class="muted">${esc(r.why)}</p>` : ''}
  <table class="naehr"><thead><tr><td></td>${c.per.map(p => `<th scope="col" style="--c:${faden(p.id)}">${esc(p.name)}</th>`).join('')}</tr></thead><tbody>${zahl('Portion', p => `ca. ${p.grams} g${p.days > 1 ? `<small>× ${p.days} Portionen</small>` : ''}`)}${zahl('kcal', p => soll(p.kcal, p.target.kcal, ''))}${zahl('Eiweiß', p => soll(p.protein, p.target.protein, ' g'))}${zahl('Kohlenhydrate', p => `${p.carbs} g`)}${zahl('Fett', p => `${p.fat} g`)}${zahl('Ballaststoffe', p => `${p.fiber} g`)}</tbody></table>${tips.map(t => `<p class="tip">${t}</p>`).join('')}
  <h2>Zutaten</h2><p class="muted small lead">${c.per.length > 1 ? `Für ${esc(c.per.map(p => p.name).join(' und '))} zusammen. ` : ''}Etwas nicht da? Zutat antippen.</p>${hints.length ? `<p class="small">${hints.join('<br>')}</p>` : ''}
  <ul class="ing" id="ings">${c.ings.map(i => `<li><button data-act="gone" data-n="${esc(i.name)}" ${i.miss ? '' : 'aria-pressed="false"'} class="${i.miss ? 'miss' : ''}">${ingRow(i)}${i.miss ? '<em>fehlt</em>' : ''}</button></li>`).join('')}<li class="muted small">dazu Salz und Pfeffer</li></ul>
  ${packen.length ? `<p class="note">Wegen der Allergie bitte die Packung lesen: <b>${esc(packen.join(', '))}</b></p>` : ''}<div id="gonebox"></div>
  <h2>Zubereitung</h2><ol class="steps">${r.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>${sicherBox(eff)}
  <h2>Wie findest du es?</h2><div class="rate" role="group" aria-label="Wie findest du das Gericht?">${[['up', 'Mag ich'], ['down', 'Nicht so meins'], ['star', 'Favorit']].map(([x, t]) => `<button data-act="rate" data-v="${x}" class="${v === x ? 'on' : ''}" aria-pressed="${v === x}">${ico(x)}<small>${t}</small></button>`).join('')}</div>
  <div class="liste"><button class="li" data-act="plan">Einplanen</button><button class="li" data-act="send">Teilen</button>${ST.ki ? '<button class="li" data-act="tweak">Rezept anpassen lassen</button>' : ''}${r.src === 'eigen' ? '<button class="li red" data-act="rmRec">Rezept löschen</button>' : ''}</div>
  <p class="muted small">Nährwerte berechnet aus Rohmengen (BLS und Standardwerte), ohne Gewähr.${allergy(ps) ? ' Der Allergiefilter hilft beim Aussortieren, ersetzt aber nie den Blick auf die Packung. Spuren kennt er nicht.' : ''}${/^https?:/.test(r.quelle || '') ? ` Quelle: ${esc(new URL(r.quelle).hostname.replace(/^www\./, ''))}` : ''}</p>
  <div class="foot"><button class="btn sec" data-act="done">Schon gekocht</button><button class="btn" data-act="cook">Jetzt kochen</button></div>`, { full: true, keep });
  drawGone();
}
const sicherBox = r => { const h = hinweise(r); return h.length ? `<details class="sicher"><summary>Sicher kochen</summary><ul>${h.map(x => `<li>${esc(x.t)} <a href="${QUELLEN[x.k][1]}" target="_blank" rel="noopener">Quelle</a></li>`).join('')}</ul></details>` : ''; };
const allergy = ps => ps.some(p => p.intolerances.length);
function drawGone() {
  const m = [...R.gone, ...R.k.missing];
  $('#gonebox').innerHTML = m.length ? `<div class="note"><b>${esc(m.join(', '))}</b> ${m.length > 1 ? 'sind' : 'ist'} nicht da?<div class="chips">${ST.ki ? chip('Rezept anpassen', undefined, 'swap') : ''}${chip('Andere Gerichte', undefined, 'other')}</div></div>` : '';
}
Object.assign(ACT, {
  gone: (d, b) => { if (b.classList.contains('miss')) return; tog(R.gone, d.n); b.setAttribute('aria-pressed', b.classList.toggle('gone')); drawGone(); },
  swap: async () => { const m = [...R.gone, ...R.k.missing], r = R.r; await noteMissing([...R.gone]); await aiModify(r, `Nicht vorhanden: ${m.join(', ')}. Ersetze sinnvoll oder lass es weg.`); },
  other: async () => { const g = [...R.gone]; [...g, ...R.k.missing].forEach(n => F.missing.add(n)); await noteMissing(g); close(); view = 'kochen'; render(); $('#res').scrollIntoView(); },
  tweak: () => { const r = R.r; sheet(`<h2>Was soll anders sein?</h2><div class="chips">${['Schneller', 'Schärfer', 'Milder', 'Weniger Fett', 'Mehr Gemüse', 'Vegetarisch', 'Für den Airfryer', 'Cremiger'].map(x => chip(x, undefined, 'tw', { t: x })).join('')}</div><textarea id="tw" placeholder="z. B. ohne Zwiebeln, dafür mit Lauch"></textarea><button class="btn" data-act="twGo">Anpassen</button><p class="muted small center">Dauert etwa 20 Sekunden.</p>`); ACT.tw = d => { const t = $('#tw'); t.value = [t.value.trim(), d.t].filter(Boolean).join(', '); }; ACT.twGo = async () => { const t = $('#tw').value.trim(); if (!t) return toast('Sag kurz, was anders sein soll.'); await aiModify(r, t); }; },
  rmRec: async () => { if (!confirm('Dieses Rezept wirklich löschen?')) return; await del('recipes', R.r.id); await load('recipes'); close(); render(); toast('Gelöscht'); },
  cook: () => { if (R.k.allergie && !confirm(R.k.unklar ? `${R.k.bad} ist nicht auf eure Allergien geprüft. Hast du die Packung gelesen?` : `Achtung Allergie: Das Gericht enthält ${R.k.bad}. Trotzdem kochen?`)) return; ls.set('cook', { r: R.r, subs: R.k.subs, tipps: R.k.tipps, drop: R.k.drop, ings: R.c.ings, per: R.c.per, i: 0, timers: [], at: Date.now() }); cookMode(); },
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
  // Im Text steht noch das Original: Ersatz und Weggelassenes beim passenden Schritt dazusagen
  const subs = C.subs || [], drop = C.drop || [], orig = n => subs.find(s => s[1] === n)?.[0] || n;
  const SI = stepIngs(C.r.steps, C.ings.map(i => orig(i.name))), hot = C.r.steps.reduce((a, s, i) => /brat|back|gar|köchel|zieh|schmor|grill/i.test(s) ? i : a, C.r.steps.length - 1);
  const n = C.r.steps.length, save = () => ls.set('cook', C);
  const timers = () => C.timers.map((t, x) => { const s = Math.max(0, Math.round((t.end - Date.now()) / 1000)); return `<button class="note timer ${s ? '' : 'ring'}" data-act="tOff" data-x="${x}"><span>${esc(t.l)}</span><b>${s ? fmt(s) : 'fertig!'}</b><small>${s ? 'abbrechen' : 'OK'}</small></button>`; }).join('');
  const draw = () => {
    const step = C.r.steps[C.i], used = SI[C.i], anders = [...inStep(step, drop).map(n => `<b>Ohne ${esc(n)}</b>`), ...subs.filter(([a]) => used.includes(a)).map(([a, b]) => `<b>${esc(b)}</b> statt ${esc(a)}`), ...(C.i ? [] : (C.tipps || []).map(esc))], done = C.i === hot ? doneHint(C.ings.map(i => i.name)) : '';
    const mins = [...new Set([...step.matchAll(/(\d+)(?:\s*(?:[–-]|bis)\s*(\d+))?\s*Min/gi)].map(m => +(m[2] || m[1])))];
    sheet(`<div class="cook"><p class="wo"><b>${C.i + 1}</b> von ${n}<span>${esc(C.r.title)}</span></p><div class="dots" aria-hidden="true">${C.r.steps.map((_, x) => `<i class="${x <= C.i ? 'on' : ''}"></i>`).join('')}</div>
    <p class="step">${esc(step)}</p>${anders.length ? `<p class="note">${anders.join('<br>')}</p>` : ''}
    ${used.length ? `<ul class="ing mini">${C.ings.filter(i => used.includes(orig(i.name))).map(i => `<li>${ingRow(i)}</li>`).join('')}</ul>` : ''}${done ? `<p class="note">${done}</p>` : ''}
    <div class="uhr">${mins.map(m => chip(`${m} Min Timer starten`, undefined, 'tOn', { m })).join('')}</div><div id="tm">${timers()}</div>
    ${C.i < n - 1 ? `<p class="next"><b>Danach:</b> ${esc(C.r.steps[C.i + 1])}</p>` : ''}
    <details><summary>Alle Zutaten</summary><ul class="ing mini">${C.ings.map(i => `<li>${ingRow(i)}</li>`).join('')}</ul></details>
    <div class="foot"><button class="btn sec" data-act="sPrev" ${C.i ? '' : 'disabled'}>Zurück</button><button class="btn" data-act="sNext">${C.i < n - 1 ? 'Weiter' : 'Fertig gekocht'}</button></div></div>`, { full: true, onClose: stop });
  };
  const stop = () => { clearInterval(tick); tick = null; lock?.release?.().catch(() => {}); lock = null; if (view === 'kochen') stale = true; };
  clearInterval(tick);
  tick = setInterval(() => { let ring = false; for (const t of C.timers) if (!t.rang && t.end <= Date.now()) { t.rang = ring = true; } if (ring) { beep(); save(); } const el = $('#tm'); if (el) el.innerHTML = timers(); }, 1000);
  Object.assign(ACT, {
    tOn: d => { audio ??= new (window.AudioContext || window.webkitAudioContext)(); audio.resume?.(); const end = Date.now() + d.m * 60000; C.timers.push({ l: `Schritt ${C.i + 1}`, end }); save(); remind('timer' + end, 'Zeit ist um', `${C.r.title}: Schritt ${C.i + 1}`, end, true); $('#tm').innerHTML = timers(); },
    tOff: d => { const [t] = C.timers.splice(+d.x, 1); forget('timer' + t?.end); save(); $('#tm').innerHTML = timers(); },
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
  const [row] = await add('cooked', { recipe_id: id, title: r.title, profile_ids: per.map(p => p.id), portions: Object.fromEntries(per.map(p => [p.id, hoch() ? { kcal: p.kcal, protein: p.protein, days: p.days } : { days: p.days }])), tags: cookedTags(r) });
  ls.set('cook', null); F.missing.clear(); F.ai = F.ai.filter(x => x.key !== r.key); ls.set('ai', F.ai);
  const pl = openPlans().find(p => p.recipe.key === r.key); if (pl) await del('plans', pl.id);
  await load('recipes', 'cooked', 'plans');
  const used = D.pantry.filter(p => ings.some(i => same(i.name, p.name)));
  const nd = new Set(), up = new Set();
  sheet(`<div class="top gross-g fertig">${kopf({ ...r, title: 'Guten Appetit!' }, esc(r.title), web({ per }, true), 'h2').replace(artImg({ ...r, title: 'Guten Appetit!' }), artImg(r))}</div>
  ${used.length ? `<h3>Aufgebraucht?</h3><div class="chips">${used.map(p => chip(p.name, false, 'up', { id: p.id })).join('')}</div>` : ''}
  <h3>War etwas doch nicht da?</h3><div class="chips">${ings.filter(i => i.role !== 's' || i.g >= 10).map(i => chip(i.name, false, 'nd', { n: i.name })).join('')}</div>
  <div class="foot"><button class="btn sec" data-act="later">Später bewerten</button><button class="btn" data-act="rateNow">Jetzt bewerten</button></div>`, { onClose: () => { stale = true; } });
  // Bestätigung: Der Streifen webt sich einmal durch, dazu ein kurzes Vibrieren, wo das Gerät es kann
  gleite($('.fertig .web'), [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0)' }]); navigator.vibrate?.(20);
  const flip = (set, v, b) => { tog(set, v); b.setAttribute('aria-pressed', b.classList.toggle('on')); };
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
    else { const row = { rating: d.v === 'star' ? 5 : 4, reasons: [], ingredients: [], again: 'ja' }; ex ? await upd('feedback', ex.id, row) : await add('feedback', { recipe_id: id, profile_id: pid, kind: 'vorab', ...row }); await upd('recipes', id, { is_favorite: d.v === 'star' || !!r.fav }); toast(d.v === 'star' ? 'Kommt öfter, wenn alles da ist' : 'Gemerkt'); }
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
  ${cooked ? `<div class="rate">${[['up', 'Gut'], ['down', 'Nicht so'], ['star', 'Super']].map(([x, t]) => `<button data-act="rv" data-v="${x}" class="${T.v === x ? 'on' : ''}" aria-pressed="${!!(T.v === x)}">${ico(x)}<small>${t}</small></button>`).join('')}</div>
  <h3>Satt geworden?</h3><div class="seg">${[[-1, 'Zu wenig'], [0, 'Genau richtig'], [1, 'Zu viel']].map(([x, t]) => `<button data-act="rs" data-v="${x}" class="${T.sat === x ? 'on' : ''}" aria-pressed="${!!(T.sat === x)}">${t}</button>`).join('')}</div>` : ''}
  ${T.v === 'down' ? `<h3>Woran liegt’s?</h3><div class="chips">${Object.entries(REASONS).map(([k, l]) => chip(l, T.reasons.has(k), 'rr', { k })).join('')}</div>` : ''}
  ${T.v && ings.length ? `<h3>${T.v === 'down' ? 'Liegt es an einer Zutat?' : 'Was war besonders gut?'}</h3><div class="chips">${ings.map(i => chip(i.name, T.ings.has(i.name), 'ri', { k: i.name })).join('')}</div>` : ''}
  ${T.v === 'down' ? `<div class="chips gap">${chip('Nie wieder vorschlagen', T.again === 'nein', 'rn')}</div>` : ''}
  ${T.v && cooked ? `<label for="nt">Notiz (merkt sich Tellerpaar)</label><input id="nt" value="${esc(note)}" placeholder="z. B. nächstes Mal weniger Zwiebeln">` : ''}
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
      if (T.sat || note) await saveProfile(pid, { ...(T.sat ? { satiety: nextSatiety(+p.satiety, T.sat) } : {}), ...(note ? { notes: [p.notes, `${title}: ${note}`].filter(Boolean).join('; ').slice(-800) } : {}) });
      await load('feedback', 'recipes', 'profiles'); toast(T.v === 'down' ? 'Danke, das merke ich mir' : 'Danke, gemerkt'); await nxt();
    },
  });
  draw();
}
// Muster in „Nicht so meins“ ohne Begründung erkennen und gezielt nachfragen
function probe() {
  const asked = ls.get('asked', []);
  for (const p of raters()) {
    const un = D.feedback.filter(f => f.profile_id === p.id && f.rating <= 2 && !f.reasons.length && !f.ingredients.length), cnt = {};
    for (const id of new Set(un.map(f => f.recipe_id))) for (const i of D.recipes.find(r => r.id === id)?.ingredients || []) if (i.role !== 's' && canon(i.name)?.cat !== 'basis') cnt[i.name] = (cnt[i.name] || 0) + 1;
    const h = Object.entries(cnt).filter(([n, c]) => c >= 2 && !asked.includes(p.id + n) && ![...p.dislikes, ...p.likes].some(x => blocks(x, n))).sort((a, b) => b[1] - a[1])[0];
    if (h) return { p, n: h[0], c: h[1] };
  }
}
function probeHtml() { const x = probe(); return x ? `<div class="note">${isMe(x.p) ? 'Dir haben' : esc(x.p.name) + ' haben'} ${x.c} Gerichte mit <b>${esc(x.n)}</b> nicht gefallen. Liegt es daran?<div class="chips">${chip('Ja, weglassen', undefined, 'probe', { pid: x.p.id, n: x.n, v: 1 })}${chip('Nein', undefined, 'probe', { pid: x.p.id, n: x.n, v: '' })}</div></div>` : ''; }
ACT.probe = async d => { if (d.v) { const p = D.profiles.find(x => x.id === d.pid); await saveProfile(d.pid, { dislikes: [...p.dislikes, d.n] }); await load('profiles'); toast(`${d.n} kommt nicht mehr vor`); } ls.set('asked', [...ls.get('asked', []), d.pid + d.n]); render(); };

// ---------- Rezepte ----------
function rezepteView() {
  $('#main').innerHTML = `<h1>Rezepte</h1><div class="row"><input id="fs" type="search" placeholder="Gericht oder Zutat suchen" value="${esc(RQ)}"><button class="btn small" data-act="imp">Eigenes</button></div>
  ${tabs([['alle', 'Alle'], ['fav', 'Favoriten'], ['eigen', 'Eigene'], ['log', 'Verlauf']], RT, 'rt', 'k', 'Welche Rezepte')}<div class="hs" id="rf"></div><div id="rl"></div>`;
  rutsch(); $('#fs').oninput = e => { RQ = e.target.value; RN = 30; if (RT === 'log') RT = 'alle'; drawRecipes(); };
  drawRecipes();
}
function drawRecipes() {
  const el = $('#rl'), sx = $('#rf').scrollLeft;
  $('#rf').hidden = RT !== 'alle'; $('#rf').innerHTML = [...Object.keys(RCAT), ...[...MOODS.Art, ...MOODS.Küche]].map(c => chip(c, RF === c, 'rf', { c })).join(''); $('#rf').scrollLeft = sx;
  if (RT === 'log') { el.innerHTML = D.cooked.slice(0, 40).map(c => `<div class="item"><button class="link" data-act="openId" data-id="${c.recipe_id || ''}">${esc(c.title)}</button><span class="muted small">${date(c.cooked_at)}</span><button class="x" data-act="rmCook" data-id="${c.id}" aria-label="Eintrag löschen">✕</button></div>`).join('') || empty('Noch nichts gekocht.', 'Nach dem Kochen erscheint hier euer Verlauf.'); return; }
  const w = RQ.toLowerCase().trim().split(/\s+/).filter(Boolean), st = stockIndex(stock()), ps = people();
  const cat = RT !== 'alle' || !RF ? () => true : RCAT[RF] || (r => moodHits(r, [RF]) > 0);
  const l = ALL.filter(r => cat(r) && (RT === 'fav' ? r.fav : RT === 'eigen' ? r.src !== 'buch' : true) && w.every(x => (r.title + ' ' + r.ings.map(i => i.name).join(' ') + ' ' + r.tags.join(' ')).toLowerCase().includes(x)));
  el.innerHTML = (RT === 'alle' && !RF ? `<p class="muted small lead">${l.length} Gerichte. Zuerst, was ihr mit eurem Vorrat kochen könnt.</p>` : '') + (l.map(r => ({ r, k: check(r, st, ps, must()) })).filter(x => RF !== 'Alles da' || RT !== 'alle' || (!x.k.bad && !x.k.missing.length)).sort((a, b) => (b.r.fav ? 1 : 0) - (a.r.fav ? 1 : 0) || (a.k.bad ? 1 : 0) - (b.k.bad ? 1 : 0) || a.k.missing.length - b.k.missing.length || a.r.title.localeCompare(b.r.title, 'de')).map((x, i, all) => { if (i > RN) return ''; if (i === RN) return `<button class="btn sec" data-act="rMore">Mehr zeigen (${all.length - RN})</button>`; const { r, k } = x; return dish(r, k.bad ? { ...k, missing: [], uses: [] } : k).replace('<span class="badge ok">alles da</span>', k.bad ? `<span class="badge miss">${k.unklar ? 'nicht geprüft:' : 'enthält'} ${esc(k.bad)}</span>` : '<span class="badge ok">alles da</span>'); }).join('')
    || (RT === 'fav' ? empty('Noch keine Favoriten.', 'Tippe bei einem Gericht auf „Favorit“. Favoriten kommen öfter, wenn alles da ist.') : RT === 'eigen' ? empty('Noch keine eigenen Rezepte.', 'Füge euer Lieblingsrezept als Text, Link oder Foto hinzu.') : empty('Nichts gefunden.', 'Versuch es mit einem anderen Wort.')));
}
const RCAT = { 'Alles da': () => true, 'bis 20 Min': r => r.min <= 20, Vegetarisch: r => meetsGoal(r, 'vegetarisch'), 'High Protein': r => meetsGoal(r, 'high_protein'), 'Low Carb': r => meetsGoal(r, 'low_carb') };
const empty = (a, b) => `<div class="leer"><h2>${a}</h2><p class="muted">${b}</p></div>`;
Object.assign(ACT, {
  rf: d => { RF = RF === d.c ? '' : d.c; RN = 30; drawRecipes(); }, rMore: () => { RN += 40; drawRecipes(); },
  rt: d => { RT = d.k; RN = 30; if (RT === 'log') RQ = ''; render(); }, imp: () => handSheet(),
  openId: d => { const row = D.recipes.find(x => x.id === d.id), r = ALL.find(x => x.id === d.id) || (row && fromDb(row)); r ? recipeSheet(r) : toast('Dieses Rezept gibt es nicht mehr.'); },
  rmCook: async d => { if (!confirm('Eintrag aus dem Verlauf löschen?')) return; const c = D.cooked.find(x => x.id === d.id); await del('cooked', d.id); const rest = D.cooked.find(x => x.recipe_id === c.recipe_id && x.id !== c.id); if (c.recipe_id) await upd('recipes', c.recipe_id, { last_cooked_at: rest?.cooked_at || null }); await load('cooked', 'recipes', 'feedback'); render(); },
});
// Von Hand: ohne KI, kostenlos, geht auch offline eingetippt
function handSheet() {
  sheet(`<form id="hf"><h2>Eigenes Rezept</h2>${ST.ki ? '<button type="button" class="btn sec" data-act="impKi">Einlesen lassen: Foto, Link oder Text</button><h3>Oder selbst eintippen</h3>' : ''}
  <label for="h_t">Name</label><input id="h_t" required maxlength="120" placeholder="z. B. Omas Kartoffelsuppe"><div class="row"><div><label for="h_m">Minuten</label><input id="h_m" type="number" inputmode="numeric" min="1" max="600" value="30" required></div><div><label for="h_s">Portionen</label><input id="h_s" type="number" inputmode="numeric" min="1" max="20" value="2" required></div></div>
  <label for="h_z">Zutaten, eine pro Zeile</label><textarea id="h_z" rows="6" required placeholder="500 g Kartoffeln&#10;1 Zwiebel&#10;2 EL Öl"></textarea><p class="small muted" id="h_i" aria-live="polite"></p>
  <label for="h_a">Zubereitung, ein Schritt pro Zeile</label><textarea id="h_a" rows="5" required placeholder="Kartoffeln schälen und würfeln.&#10;20 Min kochen."></textarea><button class="btn">Speichern</button></form>`);
  const zut = () => $('#h_z').value.split('\n').map(x => x.trim()).filter(Boolean).slice(0, 50).map(zeile).filter(Boolean);
  $('#h_z').oninput = () => { const l = zut(), x = l.filter(i => !canon(i.name)); $('#h_i').textContent = l.length ? `${l.length} Zutat${l.length > 1 ? 'en' : ''}${x.length ? `. Unbekannt, Nährwerte geschätzt: ${x.map(i => i.name).join(', ')}` : ' erkannt'}` : ''; };
  ACT.impKi = () => importSheet();
  $('#hf').onsubmit = async e => { e.preventDefault(); const b = e.submitter, l = zut(); if (!l.length) return toast('Bitte mindestens eine Zutat eintragen.'); if (b) b.disabled = true;
    try { const r = { ...normalize({ title: $('#h_t').value.trim(), time_min: +$('#h_m').value, servings: +$('#h_s').value, ingredients: l, steps: $('#h_a').value.split('\n').map(x => x.trim().replace(/^\d+[.)]\s*/, '')).filter(Boolean).slice(0, 30), keep_days: 2 }, await bls(), 'eigen'), quelle: 'eigen' };
      await add('recipes', { ...toDb(r), is_favorite: true }); await load('recipes'); close(); RT = 'eigen'; view = 'rezepte'; render(); toast('Gespeichert'); } catch (x) { fail(x); if (b) b.disabled = false; } };
}
async function importSheet() {
  if (!await aiOk()) return;
  sheet(`<h2>Eigenes Rezept</h2><p class="muted small">Link oder Text einfügen, oder ein Foto machen (z. B. Kochbuchseite).</p><textarea id="it" placeholder="https://… oder Rezepttext"></textarea><label for="if">Foto</label><input id="if" type="file" accept="image/*"><button class="btn" data-act="impGo">Einlesen</button><div id="ir"></div>`);
  ACT.impGo = async (_d, b) => {
    const file = $('#if').files[0], text = $('#it').value.trim(); if (!file && !text) return toast('Bitte Text, Link oder Foto angeben.');
    b.disabled = true; b.innerHTML = '<span class="spin"></span> Lese ein …';
    try {
      const data = await ai({ action: 'import', text, image: file ? await shrink(file) : undefined });
      if (!data.recipes[0]) throw new Error('Darin habe ich kein Rezept erkannt.');
      const r = normalize(data.recipes[0], data.db, 'eigen'); r.fav = true; if (!$('#ir')) return;
      $('#ir').innerHTML = `<div class="card"><h2>${esc(r.title)}</h2><p class="muted small">${minTxt(r.min)} · eine Portion ${Math.round(totals(r.ings).kcal)} kcal</p><ul class="ing mini">${r.ings.map(i => `<li>${ingRow(i)}</li>`).join('')}</ul><p class="small muted">Mengen für eine Portion, die App rechnet sie für euch hoch.</p></div>${/^https?:\/\/\S+$/.test(text) ? '' : '<label class="check"><input type="checkbox" id="i_e"><span>Das Rezept ist von mir oder aus meiner Familie. Nur dann kann ich es an Freunde schicken.</span></label>'}<button class="btn" data-act="impSave">Speichern</button>`;
      ACT.impSave = async () => { r.quelle = $('#i_e')?.checked ? 'eigen' : /^https?:\/\/\S+$/.test(text) ? text.slice(0, 300) : 'eingelesen'; await add('recipes', { ...toDb(r), is_favorite: true }); await load('recipes'); close(); RT = 'eigen'; view = 'rezepte'; render(); toast('Gespeichert'); };
      $('#ir').scrollIntoView({ behavior: 'smooth' });
    } finally { if (b.isConnected) { b.disabled = false; b.textContent = 'Nochmal einlesen'; } }
  };
}

// ---------- Startvorrat: einmal antippen statt alles eintragen ----------
const START = { 'Beilagen': ['Nudeln', 'Reis', 'Kartoffeln', 'Mehl', 'Haferflocken', 'Vollkornbrot', 'Toast', 'Wraps'], 'Gemüse & Obst': ['Zwiebeln', 'Knoblauch', 'Karotten', 'Paprika', 'Tomaten', 'Gurke', 'Zucchini', 'Champignons', 'TK-Spinat', 'TK-Gemüse', 'Äpfel', 'Bananen', 'Zitronen'], 'Kühlschrank': ['Eier', 'Milch', 'Butter', 'Käse gerieben', 'Sahne', 'Naturjoghurt', 'Magerquark', 'Frischkäse', 'Parmesan', 'Feta', 'Mozzarella', 'Schinken'], 'Fleisch, Fisch & Co.': ['Hackfleisch', 'Hähnchenbrust', 'Speck', 'Lachs', 'Tofu'], 'Dosen & Gläser': ['Passierte Tomaten', 'Dosentomaten', 'Tomatenmark', 'Mais', 'Kidneybohnen', 'Kichererbsen', 'Rote Linsen', 'Thunfisch Dose', 'Kokosmilch'], 'Würzen': ['Brühe', 'Senf', 'Sojasoße', 'Honig', 'Paprikapulver', 'Oregano', 'Curry', 'Kreuzkümmel', 'Petersilie'] };
const START_ON = ['Nudeln', 'Reis', 'Kartoffeln', 'Mehl', 'Zwiebeln', 'Knoblauch', 'Eier', 'Milch', 'Butter', 'Käse gerieben', 'Passierte Tomaten', 'Tomatenmark', 'Brühe', 'Senf', 'Paprikapulver', 'Oregano'];
ACT.starter = () => {
  const has = n => D.staples.some(s => same(s.name, n)), on = new Set([...START_ON, ...ls.get('try', [])].filter(n => !has(n)));
  const btn = () => { const b = $('[data-act=stOk]'); b.textContent = on.size ? `${on.size} übernehmen` : 'Nichts ausgewählt'; b.disabled = !on.size; };
  sheet(`<h2>Was habt ihr immer da?</h2><p class="muted small">Das Übliche ist schon markiert. Später jederzeit änderbar.</p>${Object.entries(START).map(([g, l]) => { const r = l.filter(n => !has(n)); return r.length ? `<h3>${g}</h3><div class="chips">${r.map(n => chip(n, on.has(n), 'st', { n })).join('')}</div>` : ''; }).join('')}<div class="foot"><button class="btn sec" data-act="close">Später</button><button class="btn" data-act="stOk"></button></div>`); btn();
  ACT.st = (d, b) => { tog(on, d.n); b.classList.toggle('on'); b.setAttribute('aria-pressed', on.has(d.n)); btn(); };
  ACT.stOk = async () => { const n = on.size; await addStaples([...on], 'immer'); close(); render(); toast(`${n} Sachen im Vorrat`); };
};

// ---------- Vorrat ----------
const VTARGET = { immer: 'Immer da', meistens: 'Meistens da', da: 'Gerade da', weg: 'Muss weg', eis: 'Gefroren' };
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
const putFood = (names, t) => t === 'immer' || t === 'meistens' ? addStaples(names, t) : addPantry(names, { must_go: t === 'weg', frozen: t === 'eis', ...(t === 'eis' ? { expires: null } : {}) });
const wort = (t, act, data) => chip(t, undefined, act, data, 'wort');
function vorratView() {
  const open = new Set([...document.querySelectorAll('#main details[open]')].map(d => d.dataset.k));
  const byCat = l => { const g = {}; for (const s of l) (g[canon(s.name)?.cat || 'x'] ??= []).push(s); return [...Object.keys(CATS), 'x'].filter(c => g[c]).map(c => `<div class="catrow"><h3>${CATS[c] || 'Sonstiges'}</h3><div class="worte">${g[c].sort((a, b) => a.name.localeCompare(b.name, 'de')).map(s => wort(s.name + (s.frozen ? ' (gefroren)' : ''), 'item', { t: 'staples', id: s.id })).join('')}</div></div>`).join(''); };
  const im = D.staples.filter(s => s.level !== 'meistens'), me = D.staples.filter(s => s.level === 'meistens'), have = new Set([...D.staples, ...D.pantry].map(s => canon(s.name)?.name).filter(Boolean));
  $('#main').innerHTML = `<h1>Vorrat</h1><div class="dazu">${tabs(Object.entries(VTARGET), VT, 'vt', 'k', 'Wohin eintragen', 'eng')}
  <div class="row"><input id="vn" placeholder="${VT === 'immer' ? 'z. B. Nudeln, Eier, Zwiebeln' : VT === 'weg' ? 'z. B. Schinken, Sahne' : 'Lebensmittel'}" enterkeyhint="done" autocomplete="off"><button class="btn small" data-act="vadd">Dazu</button></div><div class="chips sug" id="vs"></div></div>
  ${D.pantry.some(p => p.frozen) ? `<h2>Gefroren</h2><div class="worte">${D.pantry.filter(p => p.frozen).map(p => wort(p.name, 'item', { t: 'pantry', id: p.id })).join('')}</div><p class="muted small">Zählt erst, wenn genug Zeit zum Auftauen ist. Gemüse, Obst und Brot gehen direkt gefroren.</p>` : ''}
  ${D.pantry.some(p => !p.frozen) ? `<h2>Gerade da</h2><div class="worte">${D.pantry.filter(p => !p.frozen).map(p => `<button class="chip ${p.must_go || soon(p) ? 'warn' : 'wort'}" data-act="item" data-t="pantry" data-id="${p.id}">${esc(p.name)}${p.expires ? ` <small>${date(p.expires)}</small>` : ''}</button>`).join('')}</div><p class="muted small">Umrandet = muss bald weg. Antippen zum Ändern.</p>` : ''}
  <h2>Immer da <small class="muted">${im.length}</small></h2>${im.length ? byCat(im) : '<p class="muted small">Was ihr praktisch immer habt. Unten könnt ihr schnell auswählen.</p>'}
  ${me.length ? `<h2>Meistens da <small class="muted">${me.length}</small></h2>${byCat(me)}` : ''}
  <h2>Schnell auswählen</h2><p class="muted small">Antippen fügt bei „${VTARGET[VT]}“ hinzu.</p>
  ${Object.entries(CATS).filter(([c]) => c !== 'basis').map(([c, l]) => { const r = FOODS.filter(f => f.cat === c && !have.has(f.name)); return r.length ? `<details data-k="${c}" ${open.has(c) ? 'open' : ''}><summary>${l} <small class="muted">${r.length}</small></summary><div class="worte">${r.map(f => wort('+ ' + f.name, 'quick', { n: f.name })).join('')}</div></details>` : ''; }).join('')}`;
  rutsch(); suggestFoods($('#vn'), $('#vs')); $('#vn').onkeydown = e => { if (e.key === 'Enter') ACT.vadd().catch(fail); };
}
Object.assign(ACT, {
  vt: d => { VT = d.k; const v = $('#vn').value; vorratView(); $('#vn').value = v; },
  vadd: async () => { const v = sachen($('#vn').value); if (!v.length) return; await putFood(v, VT); render(); toast(`${v.length > 1 ? v.length + ' Sachen' : cap(v[0])} bei „${VTARGET[VT]}“`); },
  quick: async d => { await putFood([d.n], VT); vorratView(); },
  item: d => { const x = D[d.t].find(i => i.id === d.id); if (!x) return; const cur = d.t === 'staples' ? (x.level === 'meistens' ? 'meistens' : 'immer') : x.frozen ? 'eis' : x.must_go ? 'weg' : 'da';
    sheet(`<h2>${esc(x.name)}</h2><div class="chips">${Object.entries(VTARGET).map(([k, l]) => chip(l, k === cur, 'mv', { k })).join('')}</div>${d.t === 'staples' ? `<h3>Lagerung</h3><div class="chips">${chip('Liegt gefroren', !!x.frozen, 'ice')}</div>` : ''}${cur === 'eis' ? '<button class="btn" data-act="thawed">Ist aufgetaut → Muss weg</button>' : d.t === 'pantry' ? `<label for="ex">Haltbar bis (optional)</label><input id="ex" type="date" value="${x.expires || ''}">` : ''}<button class="btn sec" data-act="rmItem">Aus dem Vorrat löschen</button>`);
    if ($('#ex')) $('#ex').onchange = async e => { try { await upd('pantry', x.id, { expires: e.target.value || null }); await load('pantry'); stale = true; toast('Gemerkt'); } catch (er) { fail(er); } };
    ACT.ice = async () => { await upd('staples', x.id, { frozen: !x.frozen }); await load('staples'); close(); render(); };
    ACT.thawed = async () => { await thawOut(x.name); close(); render(); toast('Steht jetzt bei „Muss weg“'); };
    ACT.mv = async m => { const toS = m.k === 'immer' || m.k === 'meistens'; if (toS !== (d.t === 'staples')) { await putFood([x.name], m.k); await del(d.t, x.id); await load(d.t); } else await putFood([x.name], m.k); close(); render(); };
    ACT.rmItem = async () => { await del(d.t, x.id); await load(d.t); close(); render(); }; },
});

// ---------- Profile ----------
function profilView() {
  const me = mine();
  $('#main').innerHTML = `<h1>Profile</h1>${D.profiles.map(p => { const t = mealTarget(p); return `<button class="pers" data-act="ed" data-id="${p.id}"><span class="av" style="--c:${faden(p.id)}">${esc(p.name.charAt(0).toUpperCase())}</span><span><b>${esc(p.name)}</b> ${isMe(p) ? '<span class="badge">du</span>' : !p.user_id ? '<span class="badge">ohne Konto</span>' : ''}<small>Hauptmahlzeit ca. ${t.kcal} kcal · ${t.protein} g Eiweiß${p.dislikes.length ? ` · mag nicht: ${esc(p.dislikes.join(', '))}` : ''}</small></span></button>${!me && !p.user_id ? `<button class="btn sec" data-act="claim" data-id="${p.id}">${esc(p.name)}, das bin ich</button>` : ''}`; }).join('')}
  <div class="row two"><button class="btn sec" data-act="copy">Partner einladen</button><button class="btn sec" data-act="newP">Person eintragen</button></div>
  <h2>Küche</h2><div class="card"><label for="hn">Name</label><input id="hn" value="${esc(S.H.name)}"><h3>Geräte</h3><div class="chips">${DEVICES.map(d => chip(d, S.H.equipment.includes(d), 'dev', { d })).join('')}</div>
  <h3>Mitbewohner einladen</h3><p class="muted small">Nur für Leute, mit denen du zusammen wohnst oder kochst: Sie sehen und ändern Vorrat und Profile dieser Küche. Freunde fügst du unten hinzu.</p><div class="row"><input readonly value="${esc(S.H.invite_code)}" aria-label="Einladungscode"><button class="btn small sec" data-act="copy">Teilen</button></div><button class="li" data-act="neuCode">Neuer Einladungscode</button><button class="li red" data-act="leave" id="leave" hidden>Küche verlassen</button></div>
  <h2>Freunde</h2><div class="card" id="fr"></div>${S.H.plan === 'betreiber' ? '<div id="post"></div>' : ''}
  ${plusHtml()}${betreiberHtml()}${ST.ki ? `<h2>KI</h2><div class="card"><p class="muted small">Das Kochbuch ist immer kostenlos. Die KI läuft nur bei neuen Ideen, Anpassungen und beim Einlesen.</p>${S.H.plan !== 'betreiber' ? `<p class="small">${!A.on ? '5 KI-Anfragen pro Tag sind frei.' : A.plus ? 'Bis zu 10 KI-Anfragen pro Tag.' : 'Die KI gehört zu Tellerpaar Plus.'}</p>` : `<div class="chips">${Object.entries(AIM).map(([k, v]) => chip(v[0], S.H.ai_model === k, 'aim', { k })).join('')}</div><p class="small muted">${esc(AIM[S.H.ai_model]?.[1] || '')}</p>`}<p id="aic" class="small"></p></div>` : ''}
  <h2>Konto</h2><div class="card"><p class="small muted">${guest() ? 'Ohne Konto' : P.name ? `@${esc(P.name)}` : ''}${/@kochfeld\.gabrieleder/.test(S.me.email) ? '' : ` ${esc(S.me.email || '')}`}</p>${guest() ? '<button class="li" data-act="secure">Konto sichern</button>' : P.name ? '<button class="li" data-act="code">Neuer Rückholcode</button>' : ''}${guest() ? '' : '<button class="li" data-act="pw">Passwort ändern</button>'}<button class="li" data-act="out">Abmelden</button><button class="li red" data-act="delAcc">Konto löschen</button></div>
  <h2>Deine Daten</h2><div class="card"><button class="li" data-act="export">Meine Daten herunterladen</button><span id="ew"></span></div>
  <p class="muted small center">Nährwerte: Bundeslebensmittelschlüssel (BLS) 4.0, Max Rubner-Institut, CC BY 4.0, ergänzt um übliche Standardwerte. Keine medizinische Beratung.</p>
  <details class="card"><summary>So rechnet Tellerpaar</summary><p class="small">Alle Werte sind Schätzungen für gesunde Erwachsene. Bei Krankheit, Schwangerschaft oder für Kinder frag bitte Arzt oder Ernährungsberatung. Für Minderjährige und bei Untergewicht rechnet Tellerpaar nie mit einem Abnehmziel.</p><ul class="small"><li>Kalorienbedarf: <a href="https://pubmed.ncbi.nlm.nih.gov/2305711/" target="_blank" rel="noopener">Mifflin-St Jeor, 1990</a></li><li>Eiweiß: <a href="https://pubmed.ncbi.nlm.nih.gov/28642676/" target="_blank" rel="noopener">International Society of Sports Nutrition, 2017</a></li><li>Nährwerte: <a href="https://blsdb.de" target="_blank" rel="noopener">Bundeslebensmittelschlüssel 4.0</a></li></ul></details>${legalLinks()}`;
  const ew = () => { if ($('#ew')) $('#ew').innerHTML = `${P.consents?.has('ki') ? '<button class="li" data-act="kiNo">KI-Zustimmung widerrufen</button>' : ''}${(P.consents?.has('gesundheit') || nurHier()[mine()?.id]) && mine() ? '<button class="li" data-act="bodyNo">Körperdaten löschen und Zustimmung widerrufen</button>' : ''}`; };
  if (S.H.plan === 'betreiber') { drawPost(); drawZahlen(); }
  ew(); drawFriends(); loadSocial().then(() => { ew(); if (!typing()) drawFriends(); }).catch(() => {});
  sb.from('household_members').select('user_id').eq('household_id', S.H.id).then(({ data }) => { if ($('#leave')) $('#leave').hidden = !(data?.length > 1); });
  $('#hn').onchange = async e => { try { const name = e.target.value.trim() || 'Unsere Küche'; await upd('households', S.H.id, { name }); S.H.name = name; toast('Gespeichert'); } catch (x) { fail(x); } };
  sb.from('ai_usage').select('*').eq('household_id', S.H.id).gte('day', today.slice(0, 8) + '01').then(({ data }) => { const el = $('#aic'); if (el && data) { const c = data.reduce((a, d) => a + +d.cost_usd, 0), n = data.reduce((a, d) => a + d.count, 0); el.innerHTML = `Diesen Monat: ${S.H.plan === 'betreiber' ? `<b>${cent(c)}</b> für ` : ''} ${n} Anfrage${n === 1 ? '' : 'n'}`; } });
}
Object.assign(ACT, {
  ed: d => editProfile(D.profiles.find(p => p.id === d.id)), newP: () => editProfile(null),
  dev: async d => { const e = S.H.equipment.includes(d.d) ? S.H.equipment.filter(x => x !== d.d) : [...S.H.equipment, d.d]; await upd('households', S.H.id, { equipment: e }); S.H.equipment = e; render(); },
  copy: async () => { if (!await shareText(`Komm in unsere Küche bei Tellerpaar: ${WEB}/#kueche=${S.H.invite_code} (in der App: Code ${S.H.invite_code})`)) toast('Kopiert'); },
  neuCode: async () => { if (!confirm('Neuen Code machen? Der alte gilt dann nicht mehr.')) return; S.H.invite_code = await q(sb.rpc('new_invite_code')); render(); toast('Neuer Code gilt ab jetzt'); },
  leave: async () => { if (!confirm('Küche verlassen? Dein Profil nimmst du mit, Vorrat und Rezepte bleiben bei den anderen.')) return; await q(sb.rpc('leave_household')); ['snap', 'ai', 'cook', 'who'].forEach(k => localStorage.removeItem('kf2.' + k)); syncReminders('', []); location.reload(); },
  kiNo: async () => { await q(sb.from('consents').delete().eq('user_id', S.me.id).eq('kind', 'ki')); P.consents.delete('ki'); render(); toast('Widerrufen. An die KI geht nichts mehr.'); },
  bodyNo: async () => { if (!confirm('Deine Größe, dein Gewicht, Alter, Ziele, Unverträglichkeiten und Notizen löschen? Deine Allergien werden dann nicht mehr beachtet und Portionen nur noch grob geschätzt. Angaben zu anderen Personen in der Küche bleiben.')) return; await q(sb.rpc('forget_body')); vergiss(mine().id); P.consents.delete('gesundheit'); await load('profiles'); render(); toast('Gelöscht und widerrufen'); },
  export: async () => {
    const alles = async t => { const l = []; for (let i = 0; ; i += 1000) { const x = await q(sb.from(t).select('*').eq('household_id', S.H.id).range(i, i + 999)); l.push(...x); if (x.length < 1000) return l; } };
    await loadSocial(); const d = { erstellt: new Date().toISOString(), konto: { nutzername: P.name, email: S.me.email }, kueche: S.H, einwilligungen: await q(sb.from('consents').select('*')), freunde: P.friends, post: P.inbox, nur_auf_diesem_geraet: nurHier() };
    for (const t of [...Object.keys(D), 'ai_usage']) d[t] = await alles(t);
    const f = new File([JSON.stringify(d, null, 2)], 'meine-daten.json', { type: 'application/json' });
    if (NATIVE && navigator.canShare?.({ files: [f] })) return navigator.share({ files: [f] }).catch(() => {});
    const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9e3); toast('Gespeichert als meine-daten.json'); },
  aim: async d => { await upd('households', S.H.id, { ai_model: d.k }); S.H.ai_model = d.k; render(); },
  delAcc: async () => { if (prompt(`Konto und alle deine Daten endgültig löschen?${A.own ? ` ${A.web ? 'Dein Abo endet sofort, es wird nichts mehr abgebucht. Bis 14 Tage nach der ersten Abbuchung bekommst du dein Geld automatisch zurück, danach verfällt die restliche Zeit.' : 'Ein laufendes Abo musst du zusätzlich in deinen Apple-Einstellungen kündigen.'}` : ''} Tippe LÖSCHEN.`) !== 'LÖSCHEN') return; if (!guest()) await kasse('loeschen').catch(e => { if (A.web || A.start) throw e; }); /* ein Abo, von dem die App nichts weiß, hält der Server fest */ await q(sb.rpc('delete_account')); weg = true; await ACT.out(); location.reload(); },
  out: async () => {
    if (weg) weg = false; else if (Object.keys(nurHier()).length && !confirm('Deine Körperdaten und Allergien liegen nur auf diesem Handy und werden beim Abmelden gelöscht. Trotzdem abmelden?')) return; else if (guest() && !confirm('Ohne gesichertes Konto sind deine Daten nach dem Abmelden weg. Trotzdem abmelden?')) return;
    syncReminders('', []); vergiss(); ['snap', 'ai', 'cook', 'who'].forEach(k => localStorage.removeItem('kf2.' + k)); await sb.auth.signOut({ scope: 'local' }); },
  pw: () => { sheet('<h2>Neues Passwort</h2><input id="np" type="password" autocomplete="new-password" placeholder="mindestens 8 Zeichen"><button class="btn" data-act="pwOk">Speichern</button>'); ACT.pwOk = async () => { const v = $('#np').value; if (v.length < 8) return toast('Bitte mindestens 8 Zeichen.'); const { error } = await sb.auth.updateUser({ password: v }); if (error) throw error; await sb.auth.signOut({ scope: 'others' }); close(); toast('Passwort geändert, andere Geräte sind abgemeldet'); }; },
});
const ALLER = ['Gluten', 'Laktose', 'Milch', 'Nüsse', 'Erdnüsse', 'Ei', 'Soja', 'Fisch', 'Krebstiere', 'Weichtiere', 'Sellerie', 'Senf', 'Sesam', 'Lupine', 'Sulfite'];
// Andere Erwachsene geben Körperdaten und Allergien selbst an (Einladung). Bis dahin reichen Name und Portionsgröße.
const GROSS = { klein: { sex: 'w', height_cm: 163, weight_kg: 58 }, normal: { sex: 'm', height_cm: 172, weight_kg: 70 }, gross: { sex: 'm', height_cm: 184, weight_kg: 86 } };
const SICHER = (p, t, pflicht = '') => p?.fehlt && (!p.user_id || isMe(p)) ? `<label class="check"><input type="checkbox" id="f_si" ${pflicht}><span>${t}</span></label>` : ''; // räumt die Warnung „nicht geprüft“ weg
function gastProfil(p) {
  sheet(`<form id="gf"><h2>${p ? esc(p.name) : 'Wer isst noch mit?'}</h2><div class="note"><b>Hat die Person eigene Ziele oder Allergien?</b><br>Dann lade sie ein. Diese Angaben darf nur sie selbst machen.<button type="button" class="btn small" data-act="copy">Einladen</button></div>
  <label for="g_n">Name</label><input id="g_n" value="${esc(p?.name || '')}" required maxlength="40"><h3>Portion</h3><div class="seg">${[...(p ? [['', 'wie bisher']] : []), ['klein', 'klein'], ['normal', 'normal'], ['gross', 'groß']].map(([k, t]) => `<button type="button" data-act="gg" data-k="${k}" class="${k === (p ? '' : 'normal') ? 'on' : ''}" aria-pressed="${k === (p ? '' : 'normal')}">${t}</button>`).join('')}</div>
  <label for="g_d">Mag nicht (kommt nie vor)</label><input id="g_d" value="${esc(p?.dislikes.join(', ') || '')}" placeholder="z. B. Pilze, Oliven"><label for="g_l">Mag besonders</label><input id="g_l" value="${esc(p?.likes.join(', ') || '')}">
  ${p?.intolerances.length ? `<label class="check"><input type="checkbox" id="g_i" checked><span>Bisher eingetragen: ${esc(p.intolerances.join(', '))}. Weiter beachten.</span></label>` : '<p class="muted small">Ohne Einladung prüft Tellerpaar für diese Person keine Allergien.</p>'}
  ${SICHER(p, `Ich habe nachgefragt: ${p?.intolerances.length ? 'Weitere Allergien gibt es nicht.' : 'Keine Allergien.'}`)}<button class="btn">Speichern</button>${p ? '<button type="button" class="btn sec" data-act="delP">Person löschen</button>' : '<button type="button" class="link" data-act="kind">Es ist mein Kind (unter 16)</button>'}</form>`);
  let g = p ? '' : 'normal'; ACT.gg = (d, b) => { g = d.k; b.parentNode.querySelectorAll('button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); };
  ACT.kind = () => editProfile(null, false, true); ACT.delP = () => delPerson(p);
  $('#gf').onsubmit = async e => { e.preventDefault(); const b = e.submitter; if (b) b.disabled = true;
    const row = { name: $('#g_n').value.trim(), dislikes: teile($('#g_d').value), likes: teile($('#g_l').value), ...(g ? { ...GROSS[g], birth_year: 1990, activity: 1.5, goal: 'halten' } : {}), ...($('#g_i') && !$('#g_i').checked ? { intolerances: [] } : $('#f_si')?.checked ? { intolerances: p.intolerances } : {}) };
    try { if (p) await saveProfile(p.id, row, $('#f_si')?.checked); else { const id = await saveProfile(null, { style: 'ausgewogen', protein_per_kg: 1.2, meal_share: 0.4, satiety: 1, intolerances: [], notes: '', ...row, user_id: null }); F.who.add(id); ls.set('who', [...F.who]); } await load('profiles'); close(); render(); } catch (x) { fail(x); if (b) b.disabled = false; } };
}
let weg = false;
const delPerson = async p => { if (!confirm(`${p.name} wirklich löschen? Bewertungen gehen verloren.`)) return; await del('profiles', p.id); vergiss(p.id); F.who.delete(p.id); await load('profiles', 'feedback'); close(); render(); };
function editProfile(p, first = false, kind = !!p && !p.user_id && +today.slice(0, 4) - p.birth_year < 16) {
  if (!first && !kind && !(p && p.user_id)) return gastProfil(p);
  const d = p || { name: '', sex: 'm', birth_year: kind ? +today.slice(0, 4) - 8 : 1998, height_cm: kind ? 130 : 175, weight_kg: kind ? 28 : 75, activity: 1.55, goal: 'halten', style: 'ausgewogen', protein_per_kg: 1.6, meal_share: 0.4, satiety: 1, intolerances: [], dislikes: [], likes: [], notes: '' };
  const near = (v, a) => a.reduce((x, y) => Math.abs(y - v) < Math.abs(x - v) ? y : x);
  const sel = (id, l, cur, opts) => `<div><label for="${id}">${l}</label><select id="${id}">${opts.map(([v, t]) => `<option value="${v}" ${String(v) === String(cur) ? 'selected' : ''}>${t}</option>`).join('')}</select></div>`;
  const num = (id, l, v, a, b) => `<div><label for="${id}">${l}</label><input id="${id}" type="number" inputmode="numeric" min="${a}" max="${b}" value="${v}" required></div>`;
  sheet(`<form id="pf"><h2>${first ? 'Dein Profil' : p ? esc(p.name) : 'Mein Kind'}</h2><p class="muted small">Daraus berechnet Tellerpaar die passenden Portionen.</p>
  <label for="f_name">Name</label><input id="f_name" value="${esc(d.name)}" required maxlength="40">
  <div class="row">${sel('f_sex', 'Geschlecht', d.sex, [['m', 'männlich'], ['w', 'weiblich']])}${num('f_by', 'Geburtsjahr', d.birth_year, 1920, +today.slice(0, 4))}</div><div class="row">${num('f_h', 'Größe (cm)', d.height_cm, 100, 230)}${num('f_w', 'Gewicht (kg)', d.weight_kg, 25, 250)}</div>
  ${sel('f_act', 'Alltag und Sport', near(d.activity, [1.3, 1.45, 1.55, 1.7, 1.85]), [[1.3, 'wenig Bewegung'], [1.45, 'leicht aktiv (1–2× Sport)'], [1.55, 'aktiv (3–4× Sport)'], [1.7, 'sehr aktiv (5+× Sport)'], [1.85, 'extrem (2× täglich)']])}
  <div class="row">${sel('f_goal', 'Ziel', d.goal, [['halten', 'Gewicht halten'], ['aufbau', 'Muskelaufbau'], ['abnehmen', 'Abnehmen']])}${sel('f_style', 'Essstil', d.style, [['sportlich', 'sportlich'], ['ausgewogen', 'ausgewogen'], ['genuss', 'Genuss']])}</div>
  ${sel('f_sat', 'Wie viel isst die Person?', near(d.satiety, [0.85, 1, 1.15, 1.3]), [[0.85, 'eher wenig'], [1, 'normal'], [1.15, 'viel'], [1.3, 'sehr viel']])}<p class="muted small">Passt sich über „Satt geworden?“ von selbst an.</p>
  <label for="f_int">Allergien und Unverträglichkeiten</label><input id="f_int" value="${esc(d.intolerances.join(', '))}" placeholder="z. B. Laktose, Nüsse" autocomplete="off" aria-describedby="f_inh"><div class="chips sug">${ALLER.map(n => chip(n, false, 'aller', { n })).join('')}</div><p class="small" id="f_inh" aria-live="polite"></p>${SICHER(p, 'Die Liste ist vollständig. Leer heißt: keine Allergien.', 'required')}<label for="f_dis">Mag nicht (kommt nie vor)</label><input id="f_dis" value="${esc(d.dislikes.join(', '))}" placeholder="z. B. Pilze, Oliven, Koriander"><label for="f_lik">Mag besonders</label><input id="f_lik" value="${esc(d.likes.join(', '))}" placeholder="z. B. Sahne, Käse, Pasta">
  <details><summary>Feineinstellung</summary><div class="row">${sel('f_pk', 'Eiweiß pro kg', near(d.protein_per_kg, [1, 1.2, 1.4, 1.6, 1.8, 2, 2.2]), [1, 1.2, 1.4, 1.6, 1.8, 2, 2.2].map(v => [v, `${String(v).replace('.', ',')} g`]))}${sel('f_ms', 'Hauptmahlzeit', near(d.meal_share, [0.3, 0.35, 0.4, 0.45, 0.5]), [0.3, 0.35, 0.4, 0.45, 0.5].map(v => [v, `${Math.round(v * 100)} % vom Tag`]))}</div><label for="f_nt">Notizen für die KI</label><textarea id="f_nt">${esc(d.notes)}</textarea></details>
  ${!ST.offen ? '<p class="note">Körperdaten, Ziele und Allergien bleiben <b>nur auf diesem Handy</b>. Auf anderen Geräten eurer Küche prüft Tellerpaar deine Allergien nicht. Sag also Bescheid, wenn jemand anderes kocht.</p>' : P.consents?.has('gesundheit') ? '' : `<label class="check"><input type="checkbox" id="f_ok" required><span>Ich bin mindestens 16 und einverstanden, dass Tellerpaar Körperdaten, Ziele und Unverträglichkeiten speichert, um Portionen und Gerichte anzupassen. Widerruf jederzeit unter Profile.</span></label>`}${p || first ? '' : '<label class="check"><input type="checkbox" id="f_and" required><span>Ich bin für das Kind sorgeberechtigt und einverstanden, dass Tellerpaar diese Angaben speichert.</span></label>'}
  <button class="btn">Speichern</button>${p && !p.user_id ? '<button type="button" class="btn sec" data-act="delP">Person löschen</button>' : ''}</form>`);
  // Was Tellerpaar nicht versteht, darf nie still durchgehen
  const fremd = () => teile($('#f_int').value).filter(x => !knows(x)), low = x => x.toLowerCase();
  const zeig = () => { const l = teile($('#f_int').value).map(low), f = fremd(); document.querySelectorAll('#pf [data-act=aller]').forEach(b => { const on = l.includes(low(b.dataset.n)); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    $('#f_inh').innerHTML = f.length ? `<b>${esc(f.join(', '))}</b> kann Tellerpaar nicht prüfen. Trag stattdessen die Lebensmittel ein, die du meidest.` : l.length ? 'Gerichte damit und mit unbekannten Zutaten werden aussortiert. Lies trotzdem immer die Packung.' : ''; };
  $('#f_int').oninput = zeig; zeig();
  ACT.aller = d => { const l = teile($('#f_int').value), i = l.findIndex(x => low(x) === low(d.n)); const roh = $('#f_int').value.trim().replace(/,$/, ''); if (i >= 0) l.splice(i, 1); $('#f_int').value = i < 0 ? (roh ? `${roh}, ` : '') + d.n : l.join(', '); zeig(); };
  $('#pf').onsubmit = async e => {
    e.preventDefault(); if (fremd().length && !confirm(`${fremd().join(', ')}: Das kann Tellerpaar nicht prüfen, solche Gerichte werden weiter vorgeschlagen. Trotzdem speichern?`)) return; const btn = e.submitter; if (btn) btn.disabled = true;
    const sat = +$('#f_sat').value, row = { name: $('#f_name').value.trim(), sex: $('#f_sex').value, birth_year: +$('#f_by').value, height_cm: +$('#f_h').value, weight_kg: +$('#f_w').value, activity: +$('#f_act').value, goal: $('#f_goal').value, style: $('#f_style').value, protein_per_kg: +$('#f_pk').value, meal_share: +$('#f_ms').value, satiety: p && near(p.satiety, [0.85, 1, 1.15, 1.3]) === sat ? p.satiety : sat, intolerances: teile($('#f_int').value), dislikes: teile($('#f_dis').value), likes: teile($('#f_lik').value), notes: $('#f_nt').value.trim() };
    try { if ($('#f_ok')) await agree('gesundheit'); if (p) await saveProfile(p.id, row, $('#f_si')?.checked); else { const id = await saveProfile(null, { ...row, user_id: first ? S.me.id : null }); F.who.add(id); ls.set('who', [...F.who]); } await load('profiles'); close(); render(); if (first && D.staples.length < 10) ACT.starter(); } catch (x) { fail(x); if (btn) btn.disabled = false; }
  };
  ACT.delP = () => delPerson(p);
}

// ---------- Planen und Auftauen ----------
const HOUR = { 'Frühstück': 8, 'Mittag': 12, 'Snack': 15, 'Abend': 18 };
const dayTxt = d => { const n = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 864e5); return n === 0 ? 'Heute' : n === 1 ? 'Morgen' : new Date(d).toLocaleDateString('de-DE', { weekday: 'long' }); };
const clock = d => `${dayTxt(d).toLowerCase()} ${new Date(d).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}`;
// Große Stücke und lange Vorlaufzeit: Kühlschrank. Kurzfristig: kaltes Wasser, dann sofort garen.
// Rohes Fleisch und Fisch: Auftauwasser ist voller Keime
const tauHinweis = l => l.some(t => canon(t.name)?.groups.some(g => ['fleisch', '~fleisch', 'fisch', 'meeresfruechte'].includes(g))) ? `<p class="small">Fleisch und Fisch nie bei Zimmertemperatur auftauen. Auftauwasser sofort weggießen, nichts anderes damit berühren. <a href="${QUELLEN.tau[1]}" target="_blank" rel="noopener">Quelle</a></p>` : '';
function thawTip(t, at) {
  const left = (new Date(at) - Date.now()) / 36e5, a = amount(t.name, t.g).a;
  const head = `<b>${esc(t.name)}</b>${t.g ? ` (${a})` : ''}: `;
  if (left < t.h) return head + (t.h >= 12 ? 'Die Zeit reicht nicht mehr. Nimm besser ein anderes Gericht.' : 'Wird knapp. Luftdicht verpackt in kaltes Wasser legen und danach sofort garen.');
  if (left >= 14) { const from = new Date(new Date(at) - 20 * 36e5); return head + (from > Date.now() ? `${dayTxt(from) === 'Heute' ? 'heute' : dayTxt(from)} ab ${from.getHours()} Uhr` : 'jetzt') + ' in den Kühlschrank legen.'; }
  return head + `luftdicht verpackt in kaltes Wasser legen, spätestens ${clock(new Date(at) - t.h * 36e5)}. Danach sofort garen.`;
}
// Erinnerung zum selben Zeitpunkt, den der Tipp nennt
const thawAt = (t, at) => new Date(new Date(at) - ((new Date(at) - Date.now()) / 36e5 >= 14 ? 20 : t.h) * 36e5);
const planReminders = ask => syncReminders('plan', openPlans().flatMap(p => p.thaw.filter(t => !t.done && (new Date(p.eat_at) - Date.now()) / 36e5 >= t.h).map(t => ({ key: `plan${p.id}${t.name}`, title: `${t.name} auftauen`, body: `Für ${p.recipe.title}, ${dayTxt(p.eat_at)} ${p.meal}`, at: thawAt(t, p.eat_at) }))), ask);
const openPlans = () => D.plans.filter(p => Date.now() - new Date(p.eat_at) < 12 * 36e5).sort((a, b) => new Date(a.eat_at) - new Date(b.eat_at));
const plansHead = p => `${dayTxt(p.eat_at)}${p.meal === 'Abend' ? '' : `, ${esc(p.meal)}`}`;
const planStrip = () => { const l = openPlans(); return l.length ? `<div class="hd"><h2>Geplant</h2><span class="acts"><button class="link" data-act="einkauf">Einkaufsliste</button><button class="link" data-act="week">Woche planen</button></span></div><div class="hs plans">${l.map(p => `<button class="plan" data-act="planOpen" data-id="${p.id}">${artImg(fromDb({ ...p.recipe, catalog_key: p.recipe.key }))}<span><small>${plansHead(p)}${p.thaw.some(t => !t.done) ? ', auftauen' : ''}</small><b>${esc(p.recipe.title)}</b></span></button>`).join('')}</div>` : ''; };
// Hinweis erst, wenn es in den nächsten 12 Stunden raus muss
const thawNotes = () => openPlans().flatMap(p => p.thaw.filter(t => !t.done && thawAt(t, p.eat_at) - Date.now() < 12 * 36e5).map(t => `<button class="note ice" data-act="planOpen" data-id="${p.id}"><b>${esc(t.name)} auftauen</b> für ${esc(p.recipe.title)} (${plansHead(p)})</button>`)).join('');
// Aufgetaut: kommt zu „Muss weg“. „Immer da“ bleibt gefroren stehen, dort liegt ja meist noch mehr.
async function thawOut(name) {
  const p = D.pantry.find(x => x.frozen && same(x.name, name)), row = { name: thawedName(name), frozen: false, must_go: true, expires: new Date(Date.now() + 864e5).toISOString().slice(0, 10) };
  if (p) { await upd('pantry', p.id, row); await load('pantry'); } else await addPantry([row.name], { frozen: false, must_go: true, expires: row.expires });
}
function planSheet(r) {
  const T = { d: new Date().getHours() < 17 ? 0 : 1, m: F.meal, r };
  const at = () => { const x = new Date(); x.setDate(x.getDate() + T.d); x.setHours(HOUR[T.m], 0, 0, 0); return x; };
  const ice = iceOf(R.c.ings);
  const draw = () => { const past = at() < Date.now(); sheet(`<h2>${esc(r.title)} einplanen</h2><div class="chips">${[0, 1, 2, 3, 4, 5, 6].map(d => { const x = new Date(); x.setDate(x.getDate() + d); return chip(dayTxt(x), T.d === d, 'pd', { d }); }).join('')}</div>
  <div class="seg">${Object.keys(HOUR).map(m => `<button data-act="pm" data-m="${m}" class="${T.m === m ? 'on' : ''}" aria-pressed="${!!(T.m === m)}">${m}</button>`).join('')}</div>
  ${past ? '<p class="note err">Diese Zeit ist schon vorbei.</p>' : ice.length ? `<h3>Auftauen</h3><ul>${ice.map(t => `<li>${thawTip(t, at())}</li>`).join('')}</ul>${tauHinweis(ice)}` : '<p class="muted small">Dafür musst du nichts auftauen.</p>'}
  <button class="btn" data-act="planOk" ${past ? 'disabled' : ''}>Einplanen</button>`, { keep: true }); };
  Object.assign(ACT, { pd: d => { T.d = +d.d; draw(); }, pm: d => { T.m = d.m; draw(); }, planOk: async () => {
    const { ings, ...rest } = r; await add('plans', { recipe: { ...rest, ings }, eat_at: at().toISOString(), meal: T.m, profile_ids: people().map(p => p.id), thaw: ice }); await load('plans'); close(); planReminders(true); view = 'kochen'; render(); scrollTo(0, 0); toast(ice.length ? 'Eingeplant. Auftauen steht oben.' : 'Eingeplant');
  } }); draw();
}
ACT.plan = () => locked() && openPlans().length ? plusSheet('plan') : planSheet(R.r);

// ---------- Woche planen ----------
// Nimmt die Rangliste vom Startbildschirm und achtet auf Abwechslung: keine Hauptzutat zweimal hintereinander, nichts aus dem Kühlschrank doppelt verplanen
const MAINS = ['fisch', 'meeresfruechte', 'gefluegel', 'rind', 'schwein', 'huelse', 'ei'];
function weekPool(meal) {
  const old = [F.when, F.meal]; F.when = 20; F.meal = meal;
  try { return results(); } finally { [F.when, F.meal] = old; }
}
function weekPick(pool, days, keep = {}, skip = new Set()) {
  const out = [], main = x => MAINS.find(m => cookedTags(x.r).includes('m:' + m)), fresh = x => D.pantry.filter(p => !isFrozen(p) && x.r.ings.some(i => like(i.name, p.name))).map(p => p.name);
  const used = new Set(Object.values(keep).map(x => x.r.key)), gone = new Set(Object.values(keep).flatMap(fresh));
  days.forEach((d, n) => {
    if (keep[d]) return out.push(keep[d]);
    const near = [out[n - 1], keep[days[n + 1]]].filter(Boolean).map(main).filter(Boolean);
    const c = pool.filter(x => !used.has(x.r.key) && !skip.has(x.r.key)), cost = (x, i) => i + (near.includes(main(x)) ? 40 : 0) + fresh(x).filter(f => gone.has(f)).length * 12 + x.k.missing.length * 8;
    const best = c.slice(0, 80).map((x, i) => [cost(x, i), x]).sort((a, b) => a[0] - b[0])[0]?.[1];
    if (best) { used.add(best.r.key); fresh(best).forEach(f => gone.add(f)); }
    out.push(best);
  });
  return out;
}
ACT.week = () => {
  if (locked()) return plusSheet('plan');
  const W = { m: HOUR[F.meal] ? F.meal : 'Abend', n: 5, skip: new Set() };
  const at = d => { const x = new Date(); x.setDate(x.getDate() + d); x.setHours(HOUR[W.m], 0, 0, 0); return x; };
  const taken = d => openPlans().some(p => p.meal === W.m && new Date(p.eat_at).toDateString() === at(d).toDateString());
  const fill = keep => { W.days = [0, 1, 2, 3, 4, 5, 6, 7].filter(d => at(d) > Date.now() && !taken(d)).slice(0, W.n); W.pool = weekPool(W.m); W.l = weekPick(W.pool, W.days, keep, W.skip); };
  const draw = () => { const sc = isOpen() ? $('#sheet .sheet-in').scrollTop : 0; sheet(`<h2>Woche planen</h2><p class="muted small">Aus dem Kochbuch, ohne KI. Gefällt dir ein Tag nicht, tippe auf „Anderes“.</p>
  <div class="seg">${Object.keys(HOUR).map(m => `<button data-act="wm" data-m="${m}" class="${W.m === m ? 'on' : ''}" aria-pressed="${!!(W.m === m)}">${m}</button>`).join('')}</div><div class="seg">${[3, 5, 7].map(n => `<button data-act="wn" data-n="${n}" class="${W.n === n ? 'on' : ''}" aria-pressed="${!!(W.n === n)}">${n} Tage</button>`).join('')}</div>
  ${W.days.map((d, i) => { const x = W.l[i]; return `<div class="pick wk">${x ? artImg(x.r) : ''}<span><small class="muted">${dayTxt(at(d))}</small><b>${x ? `${esc(x.r.title)}` : 'Nichts Passendes gefunden'}</b>${x ? `<small class="muted">${minTxt(x.r.min)}${x.k.missing.length ? ` · fehlt: ${esc(x.k.missing.join(', '))}` : ' · alles da'}</small>` : ''}</span>${x ? `<button class="link" data-act="wx" data-i="${i}" aria-label="Anderes Gericht für ${dayTxt(at(d))}">Anderes</button>` : ''}</div>`; }).join('') || '<p>Diese Tage sind schon verplant.</p>'}${W.days.length && !W.l.some(Boolean) ? '<p class="note">Für euren Vorrat passt noch nichts. Trag ein, was ihr da habt, oder stell mehr Kochzeit ein.</p>' : ''}
  <div class="foot"><button class="btn" data-act="wOk" ${W.l.some(Boolean) ? '' : 'disabled'}>Übernehmen</button></div>`, { keep: true }); $('#sheet .sheet-in').scrollTop = sc; };
  Object.assign(ACT, {
    wm: d => { W.m = d.m; fill({}); draw(); }, wn: d => { W.n = +d.n; fill({}); draw(); },
    wx: d => { const i = +d.i; W.skip.add(W.l[i].r.key); const keep = Object.fromEntries(W.days.map((x, j) => [x, W.l[j]]).filter(([, x], j) => j !== i && x)); fill(keep); draw(); },
    wOk: async () => {
      const ps = people(), rows = W.days.map((d, i) => W.l[i] && { recipe: W.l[i].r, eat_at: at(d).toISOString(), meal: W.m, profile_ids: ps.map(p => p.id), thaw: iceOf(plate(W.l[i].r, ps, opt()).ings) }).filter(Boolean);
      await add('plans', rows); await load('plans'); close(); planReminders(true); view = 'kochen'; render(); scrollTo(0, 0); toast(`${rows.length} Gericht${rows.length > 1 ? 'e' : ''} geplant`);
    },
  });
  fill({}); draw();
};

// ---------- Tellerpaar Plus ----------
const PLUS = () => `<ul class="usp"><li><span><b>Die Woche steht in einem Tipp</b>Bis zu 7 Tage geplant, mit Einkaufsliste und Auftauen</span></li><li><span><b>Zwei Ziele auf Dauer</b>Jeder bekommt seine genaue Portion</span></li>${ST.ki || !S.me ? '<li><span><b>Rezepte einlesen und neue Ideen</b>Foto, Link oder Text, mit KI, bis 10 Anfragen am Tag</span></li>' : ''}<li><span><b>Einer zahlt, alle nutzen es</b>Gilt für jeden in eurer Küche</span></li></ul>`;
const EULA = 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/';
async function plusSheet(why) {
  const head = `<h2>Nie wieder überlegen, was es gibt</h2><p class="muted">Tellerpaar Plus</p>${why ? `<p>${why === 'ki' ? 'Einlesen und neue Ideen gehören zu Tellerpaar Plus.' : why === 'ziel' ? 'Zwei Ziele auf Dauer gehören zu Tellerpaar Plus.' : why === 'liste' ? 'Die Einkaufsliste gehört zu Tellerpaar Plus.' : 'Gratis ist ein geplantes Gericht gleichzeitig. Mit Plus sind es beliebig viele.'} Kochbuch, Vorrat, Kochmodus und alle Allergie-Funktionen bleiben gratis.</p>` : ''}${PLUS()}`;
  if (!canBuy()) return sheet(`${head}<p class="note">Plus startet in Kürze. Bis dahin ist der Rest ganz normal nutzbar.</p><button class="btn" data-act="close">Alles klar</button>`);
  if (!NATIVE) return webPlus(head);
  sheet(`${head}<p class="center"><span class="spin"></span></p>`);
  let o; try { o = await offers(); } catch (e) { return sheet(`${head}<div class="note err">${esc(message(e))}</div><button class="btn" data-act="plus">Nochmal versuchen</button>`); }
  if (!isOpen()) return;
  let pick = 'jahr';
  const save = Math.floor(100 - o.jahr.product.price / (o.monat.product.price * 12) * 100);
  const card = (k, t, b) => `<button class="offer ${pick === k ? 'on' : ''}" role="radio" aria-checked="${pick === k}" data-act="offer" data-p="${k}"><b>${t}</b>${b ? `<span class="badge ok">${b}</span>` : ''}<span>${esc(o[k].product.priceString)}<small> pro ${k === 'jahr' ? 'Jahr' : 'Monat'}</small></span></button>`;
  sheet(`${head}<div class="offers" role="radiogroup" aria-label="Laufzeit">${card('jahr', 'Jährlich', save > 0 ? `Spart ${save} %` : '')}${card('monat', 'Monatlich', '')}</div>
  <button class="btn" data-act="buy"></button><p class="small center" id="plusTxt"></p>
  <p class="muted small">Das Abo verlängert sich automatisch, bis du es mindestens 24 Stunden vor Ablauf in deinen Apple-Einstellungen kündigst. Bezahlt wird über deinen Apple-Account.</p>
  <button class="link" data-act="restore">Käufe wiederherstellen</button><p class="small center"><a href="${EULA}" target="_blank" rel="noopener">Nutzungsbedingungen</a> · <a href="${WEB}/datenschutz" target="_blank" rel="noopener">Datenschutz</a></p>`);
  const label1 = () => { const x = o[pick], preis = `${x.product.priceString} im ${pick === 'jahr' ? 'Jahr' : 'Monat'}`; $('.sheet-in [data-act=buy]').textContent = x.gratis ? `${x.gratis} Tage gratis testen` : `Plus für ${preis}`; $('#plusTxt').textContent = `${x.gratis ? `Danach ${preis}. ` : ''}Jederzeit kündbar in deinen Apple-Einstellungen.`; }; label1(); seen();
  const thanks = () => { close(); render(); toast('Willkommen bei Tellerpaar Plus'); };
  Object.assign(ACT, { offer: d => { pick = d.p; document.querySelectorAll('.offer').forEach(x => { const y = x.dataset.p === pick; x.classList.toggle('on', y); x.setAttribute('aria-checked', y); }); label1(); }, buy: async () => { const r = await buy(o[pick]); if (r === 'wartet') { close(); toast('Kauf hat geklappt. Die Freischaltung dauert noch einen Moment.', 6000); } else if (r) thanks(); }, restore: async () => { if (await restore()) thanks(); else toast('Kein aktives Abo gefunden'); } });
}
ACT.plus = () => plusSheet(); ACT.ziel2 = () => plusSheet('ziel');
// Kauf im Browser: Laufzeit wählen, Zahlungsart bei Stripe angeben, hier alles prüfen und erst dann bestellen
function webPlus(head) {
  let pick = 'jahr'; const save = Math.floor(100 - PREIS.jahr.cent / (PREIS.monat.cent * 12) * 100), probe = !A.start;
  const card = (k, t, b) => `<button class="offer ${pick === k ? 'on' : ''}" role="radio" aria-checked="${pick === k}" data-act="offer" data-p="${k}"><b>${t}</b>${b ? `<span class="badge ok">${b}</span>` : ''}<span>${PREIS[k].text}<small> pro ${PREIS[k].je}</small></span></button>`;
  sheet(`${head}<div class="offers" role="radiogroup" aria-label="Laufzeit">${card('jahr', 'Jährlich', `Spart ${save} %`)}${card('monat', 'Monatlich', '')}</div>
  <button class="btn" data-act="buy">Weiter zur Zahlungsart</button><p class="small center" id="plusTxt"></p>
  <p class="muted small">Noch kein Kauf: Du siehst vor der Bestellung alles im Überblick. Bezahlt wird über Stripe, deine Kartendaten sehen wir nicht. 14 Tage Widerrufsrecht.</p><p class="small center"><a href="${WEB}/nutzung" target="_blank" rel="noopener">Nutzungsbedingungen</a> · <a href="${WEB}/datenschutz" target="_blank" rel="noopener">Datenschutz</a> · <a href="${WEB}/widerruf" target="_blank" rel="noopener">Widerruf</a></p>`);
  const txt = () => { $('#plusTxt').textContent = `${probe ? '14 Tage gratis, danach ' : ''}${PREIS[pick].text} im ${PREIS[pick].je}. ${pick === 'jahr' ? 'Laufzeit 1 Jahr, danach mit höchstens einem Monat Frist kündbar.' : 'Jederzeit zum Monatsende kündbar.'}`; }; txt();
  ACT.offer = d => { pick = d.p; document.querySelectorAll('.offer').forEach(x => { const y = x.dataset.p === pick; x.classList.toggle('on', y); x.setAttribute('aria-checked', y); }); txt(); };
  ACT.buy = async () => { if (guest()) { toast('Sichere zuerst dein Konto, sonst wäre Plus bei einem Handywechsel weg.', 5000); return ACT.secure(); } sb.rpc('zaehle', { w: 'kaufklick' }).then(() => {}, () => {}); location.href = (await kasse('start', { plan: pick })).url; };
}
async function kasseZurueck() {
  const u = new URLSearchParams(location.search), cs = u.get('kasse'), plan = u.get('plan'), sauber = () => history.replaceState(null, '', location.pathname);
  if (cs === 'ab') { sauber(); toast('Abgebrochen. Es wurde nichts gekauft.', 4000); return; }
  sheet('<p class="center pad"><span class="spin"></span> Einen Moment …</p>', { lock: true });
  let x; try { x = await kasse('pruefen', { cs, plan }); } catch (e) { return sheet(`<h2>Das hat nicht geklappt</h2><p>${esc(message(e))}</p><button class="btn" data-act="plus">Nochmal versuchen</button><button class="btn sec" data-act="close">Schließen</button>`, { onClose: sauber }); }
  if (x.schon) { const r = await kasse('bestellen', { cs, plan }).catch(() => ({})); await loadPlus(); sauber(); render(); if (r.text) return willkommen(r); /* Antwort beim Bestellen ging verloren: Vertrag jetzt zeigen */ close(); return toast('Du hast schon Plus'); }
  sheet(`<h2>Deine Bestellung</h2><table class="naehr best"><tbody><tr><th scope="row">Was</th><td>Tellerpaar Plus für eure ganze Küche: Wochenplan mit Einkaufsliste, zwei Ziele auf Dauer, Rezepte einlesen und KI-Ideen (bis 10 Anfragen am Tag)</td></tr><tr><th scope="row">Preis</th><td><b>${esc(x.preis)}</b>, Endpreis</td></tr>${x.probe ? `<tr><th scope="row">Probezeit</th><td>${x.probe} Tage gratis, erste Abbuchung am ${esc(x.ab)}</td></tr>` : '<tr><th scope="row">Abbuchung</th><td>heute</td></tr>'}<tr><th scope="row">Laufzeit</th><td>${plan === 'jahr' ? '1 Jahr. Danach jederzeit mit höchstens einem Monat Frist kündbar, zu viel Bezahltes kommt zurück.' : '1 Monat. Verlängert sich um je einen Monat, bis du kündigst.'}</td></tr><tr><th scope="row">Zahlung</th><td>${esc(x.art)}</td></tr><tr><th scope="row">Bestätigung an</th><td>${esc(x.mail)}</td></tr></tbody></table>
  <button class="btn" data-act="bestellen">Zahlungspflichtig bestellen</button><button class="btn sec" data-act="close">Abbrechen</button><p class="muted small">Du kannst 14 Tage lang <a href="${WEB}/widerruf" target="_blank" rel="noopener">widerrufen</a>. Es gelten die <a href="${WEB}/nutzung" target="_blank" rel="noopener">Nutzungsbedingungen</a>.</p>`, { onClose: sauber });
  ACT.bestellen = async () => { const r = await kasse('bestellen', { cs, plan }); await loadPlus(); sauber(); render(); willkommen(r); };
}
function willkommen(r) {
  sheet(`<h2>Willkommen bei Plus</h2><p>Ab jetzt frei für alle in eurer Küche.${r.mail ? ' Die Bestätigung kommt gleich per E-Mail.' : ''}</p>${r.text ? `<details><summary>Dein Vertrag</summary><p class="small vertrag">${esc(r.text)}</p></details><button class="btn sec" data-act="vText">Vertrag speichern</button>` : ''}<button class="btn" data-act="week">Woche planen</button>`);
  ACT.vText = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([r.text], { type: 'text/plain;charset=utf-8' })); a.download = 'tellerpaar-plus-vertrag.txt'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9e3); };
}
ACT.aboWeg = async () => { if (!confirm('Plus kündigen? Es läuft bis zum Ende des bezahlten Zeitraums weiter.')) return; const r = await kasse('kuendigen'); await loadPlus(); render(); sheet(`<h2>Gekündigt</h2><p>${esc(r.text)}</p><button class="btn" data-act="close">Alles klar</button>`); };
ACT.aboZurueck = async () => { sheet('<h2>Vertrag widerrufen</h2><p>Innerhalb der Frist bekommst du alles zurück und Plus endet sofort.</p><button class="btn" data-act="widOk">Widerruf bestätigen</button><button class="btn sec" data-act="close">Abbrechen</button>'); ACT.widOk = async () => { const r = await kasse('widerrufen'); await loadPlus(); render(); sheet(`<h2>Widerrufen</h2><p>${esc(r.text)}</p><button class="btn" data-act="close">Alles klar</button>`); }; };

// ---------- Einkaufsliste ----------
// Was für die geplanten Gerichte fehlt. Abhaken legt es in den Vorrat, damit verschwindet es für alle in der Küche.
function einkauf() {
  const l = new Map(), st = stockIndex(stock());
  for (const pl of openPlans()) {
    const alle = people.von(pl.profile_ids), k = check(pl.recipe, st, alle, []), ings = k.ings.length ? k.ings : pl.recipe.ings, c = plate({ ...pl.recipe, ings }, alle, { meal: pl.meal });
    for (const i of c.ings) if (k.missing.some(m => like(m, i.name)) || k.soft?.some(m => like(m, i.name))) { const n = canon(i.name)?.name || i.name, a = l.get(n) || { n, g: 0, f: new Set() }; a.g += i.g; a.f.add(pl.recipe.title); l.set(n, a); }
  }
  return [...l.values()].sort((a, b) => (canon(a.n)?.cat || 'x').localeCompare(canon(b.n)?.cat || 'x') || a.n.localeCompare(b.n, 'de'));
}
people.von = ids => { const l = D.profiles.filter(p => ids.includes(p.id)); return l.length ? l : people(); };
ACT.einkauf = () => {
  if (locked()) return plusSheet('liste');
  const l = einkauf(), menge = x => { const a = amount(x.n, roundGrams(x.n, x.g)); return a.a; };
  sheet(`<h2>Einkaufsliste</h2>${l.length ? `<p class="muted small">Für ${openPlans().length} geplante${openPlans().length === 1 ? 's Gericht' : ' Gerichte'}. Antippen, wenn es im Wagen liegt.</p><ul class="ing ek">${l.map((x, i) => `<li><button data-act="ekDa" data-i="${i}" aria-pressed="false"><span class="am">${menge(x)}</span><span>${esc(label(x.n, x.g))}<small>${esc([...x.f].join(', '))}</small></span></button></li>`).join('')}</ul><button class="btn sec" data-act="ekSend">Liste verschicken</button>` : '<p>Für alles Geplante habt ihr genug da.</p>'}<div class="foot"><button class="btn" data-act="ekOk">Fertig</button></div>`);
  const da = new Set();
  Object.assign(ACT, { ekDa: (d, b) => { tog(da, +d.i); b.setAttribute('aria-pressed', b.classList.toggle('gone')); }, ekSend: async () => { if (!await shareText(l.filter((_, i) => !da.has(i)).map(x => `${menge(x)} ${label(x.n, x.g)}`).join('\n'))) toast('Kopiert'); },
    ekOk: async () => { const n = [...da].map(i => l[i].n); if (n.length) await addPantry(n); close(); render(); if (n.length) toast(`${n.length} Sachen im Vorrat`); } });
};

// ---------- Angaben nur auf diesem Handy ----------
const fehltHtml = ps => ps.filter(p => p.fehlt).map(p => isMe(p) ? `<button class="note err" data-act="ed" data-id="${p.id}"><b>Deine Angaben fehlen auf diesem Gerät.</b> Allergien werden gerade nicht geprüft. Jetzt neu eintragen.</button>` : `<p class="note err"><b>Allergien von ${esc(p.name)} werden hier nicht geprüft.</b> Die Angaben liegen nur auf dem Handy, auf dem sie eingetragen wurden. Frag nach, bevor du kochst.</p>`).join('');
ACT.hochSheet = () => { sheet(`<h2>Angaben auf allen Geräten?</h2><p>Dann gelten Portionen und Allergien überall in eurer Küche, auch wenn jemand anderes kocht. Die Daten liegen auf einem Server in Frankfurt.</p>${P.consents.has('gesundheit') ? '' : '<label class="check"><input type="checkbox" id="h_ok"><span>Ich bin mindestens 16 und einverstanden, dass Tellerpaar Körperdaten, Ziele und Unverträglichkeiten speichert, um Portionen und Gerichte anzupassen. Widerruf jederzeit unter Profile.</span></label>'}<button class="btn" data-act="hochOk">Speichern</button><button class="btn sec" data-act="close">Nur auf diesem Handy lassen</button>`);
  ACT.hochOk = async () => { if ($('#h_ok') && !$('#h_ok').checked) return toast('Bitte erst zustimmen.'); if ($('#h_ok')) await agree('gesundheit'); await hochladen(); await load('profiles'); close(); render(); toast('Gilt jetzt auf allen Geräten'); }; };

// ---------- Nur für den Betreiber: öffnen, Kasse, Zahlen ----------
const betreiberHtml = () => S.H.plan === 'betreiber' ? '<h2>Betreiber</h2><div class="card" id="bz"><p class="muted small">Lädt …</p></div>' : '';
async function drawZahlen() {
  const z = await q(sb.rpc('betreiber_zahlen')).catch(() => null), el = $('#bz'); if (!el || !z) return; const n = z.zaehler || {}, an = (b, t) => `<li>${t}: <b>${b ? 'an' : 'aus'}</b></li>`;
  el.innerHTML = `<ul>${an(z.offen, 'Für alle offen')}${an(z.kauf, 'Kauf im Browser')}${an(z.ki, 'KI')}</ul><p class="small">Letzte 30 Tage: ${n.besuch || 0} Besuche, ${n.kaufklick || 0} Klicks auf Kaufen, ${n.kauf || 0} Käufe, ${n.erstattung || 0} Erstattungen. Insgesamt ${z.konten} Konten, ${z.plus} mit Plus.</p><button class="li" data-act="bOffen">${z.offen ? 'Wieder schließen' : 'Für alle öffnen'}</button><button class="li" data-act="bKasse">Kasse prüfen</button>`;
  ACT.bOffen = async () => { if (!z.offen && !confirm('Hast du den Vertrag zur Auftragsverarbeitung mit Supabase abgeschlossen und die Schritte in START.md erledigt? Erst dann darf Tellerpaar Körperdaten und Allergien fremder Leute speichern.')) return; await q(sb.rpc('betreiber_schalter', { an: !z.offen })); await loadStand(); render(); toast(z.offen ? 'Geschlossen' : 'Tellerpaar ist offen'); };
  ACT.bKasse = async () => { const k = await kasse('einrichten'), ja = (b, t) => `<li>${b ? 'Ja' : 'Nein'}: ${t}</li>`; sheet(`<h2>Kasse</h2><ul>${ja(k.echt, 'echter Schlüssel hinterlegt')}${ja(k.konto, 'Stripe-Konto freigeschaltet')}${ja(k.getestet, 'Testkauf gemacht')}${ja(k.ki, 'KI läuft')}${ja(k.offen, 'Kauf offen')}</ul><button class="btn" data-act="bTest">Testkauf machen</button><button class="btn sec" data-act="bAuf">${k.offen ? 'Kauf schließen' : 'Kauf öffnen'}</button><p class="muted small">Öffnen erst, wenn beim Testkauf die Bestätigung per E-Mail ankam und der Widerruf geklappt hat.</p>`);
    ACT.bTest = () => webPlus('<h2>Testkauf</h2><p>Kauf Plus wie ein Kunde und widerrufe danach unter Profile.</p>'); ACT.bAuf = async () => { const r = await kasse('einrichten', { oeffnen: !k.offen }); toast(r.offen ? 'Kauf ist offen' : k.offen ? 'Kauf ist zu' : 'Geht noch nicht: Erst müssen die oberen vier Punkte auf Ja stehen.', 5000); ACT.bKasse(); }; };
}
ACT.plusNote = () => { ls.set('plusNote', 1); stale = true; return plusSheet(); };
const plusHtml = () => !A.on || (S.H.plan === 'betreiber' && !A.web) ? '' : `<h2>Tellerpaar Plus</h2><div class="card">${A.plus ? `<p>Eure Küche hat Plus.${A.own && new Date(A.own) > new Date() ? ` Aktuell bis ${date(A.own)}.` : ''}</p>${A.web ? `${A.ende ? '<p class="small">Gekündigt. Danach wird nichts mehr abgebucht.</p>' : '<button class="li" data-act="aboWeg">Abo kündigen</button>'}<button class="li" data-act="aboZurueck">Vertrag widerrufen</button>` : A.own ? '<p class="small"><a href="https://apps.apple.com/account/subscriptions" target="_blank" rel="noopener">Abo verwalten oder kündigen</a></p>' : ''}` : `${A.web ? '<p class="note err">Die letzte Zahlung hat nicht geklappt, deshalb ruht Plus. Kauf neu, dann endet das alte Abo von selbst, oder kündige.</p>' : ''}${PLUS()}<button class="btn" data-act="plus">Plus ansehen</button>${A.web ? '<button class="li" data-act="aboWeg">Abo kündigen</button>' : ''}`}</div>`;
ACT.planOpen = d => {
  const p = D.plans.find(x => x.id === d.id); if (!p) return;
  sheet(`<h2>${esc(p.recipe.title)}</h2><p class="muted">${dayTxt(p.eat_at)}, ${esc(p.meal)}</p>${p.thaw.length ? `<h3>Auftauen</h3>${p.thaw.map((t, i) => `<div class="card tight"><p>${t.done ? `<b>${esc(t.name)}</b> taut auf` : thawTip(t, p.eat_at)}</p>${t.done ? '' : `<button class="btn small sec" data-act="thawDone" data-i="${i}">Taut auf</button>`}</div>`).join('')}${tauHinweis(p.thaw)}` : ''}
  <button class="btn" data-act="planGo">Rezept öffnen</button><button class="btn sec" data-act="planRm">Aus dem Plan nehmen</button>`);
  Object.assign(ACT, {
    thawDone: async x => { const t = p.thaw.map((y, i) => i === +x.i ? { ...y, done: true } : y); await thawOut(p.thaw[x.i].name); await upd('plans', p.id, { thaw: t }); await load('plans'); planReminders(); stale = true; ACT.planOpen(d); },
    planGo: () => { const l = p.profile_ids.filter(id => D.profiles.some(x => x.id === id)); if (l.length) { F.who = new Set(l); ls.set('who', l); } F.meal = p.meal; stale = true; recipeSheet(ALL.find(x => x.key === p.recipe.key) || p.recipe); },
    planRm: async () => { await del('plans', p.id); await load('plans'); planReminders(); close(); render(); },
  });
};

// Nur für den Betreiber: Meldungen und Nachrichten aus dem Kontaktformular
async function drawPost() {
  const l = await q(sb.rpc('betreiber_post')).catch(() => []), el = $('#post'); if (!el || !l.length) return;
  el.innerHTML = `<h2>Post an den Betreiber</h2>${l.map(x => `<div class="card tight"><p class="small"><b>${{ meldung: 'Meldung', kuendigung: 'Kündigung', widerruf: 'Widerruf' }[x.art] || 'Nachricht'}</b>, ${date(x.created_at)}<br>${esc(x.wer)}<br>${esc(x.txt)}</p>${/^(kuend|wider)/.test(x.art) ? `<button class="btn small" data-act="postTun" data-id="${x.id}">Ausführen</button> ` : ''}<button class="btn small sec" data-act="postOk" data-id="${x.id}">Erledigt</button></div>`).join('')}`;
}
ACT.postTun = async d => { if (!confirm('Vertrag dieses Kontos jetzt beenden? Beim Widerruf geht das Geld zurück. Prüf vorher, ob Name und E-Mail zum Käufer in Stripe passen.')) return; const r = await kasse('bestaetigen', { id: d.id }); toast(r.text, 6000); $('#post').innerHTML = ''; await drawPost(); };
ACT.postOk = async d => { await q(sb.rpc('betreiber_erledigt', { pid: d.id })); $('#post').innerHTML = ''; await drawPost(); };

// ---------- Freunde und Teilen ----------
function drawFriends() {
  const el = $('#fr'); if (!el) return;
  if (guest()) { el.innerHTML = '<p class="small">Du nutzt Tellerpaar ohne Konto. Wähle Nutzername und Passwort, dann kannst du Freunde hinzufügen und dich auf anderen Geräten anmelden. Alle Daten bleiben.</p><button class="btn" data-act="secure">Konto sichern</button>'; return; }
  if (!P.name) { el.innerHTML = '<p class="small">Wähle einen Nutzernamen, dann können dich Freunde finden. Deine Anmeldung bleibt gleich.</p><div class="row"><input id="un" autocapitalize="none" maxlength="20" placeholder="z. B. max.kocht" aria-label="Nutzername"><button class="btn small" data-act="unOk">OK</button></div>'; return; }
  const ok = P.friends.filter(f => f.accepted), inc = P.friends.filter(f => !f.accepted && f.incoming), out = P.friends.filter(f => !f.accepted && !f.incoming);
  const row = (f, b) => `<div class="item"><span>@${esc(f.username)}</span>${b}<button class="link small" data-act="flag" data-n="${esc(f.username)}">Melden</button><button class="x" data-act="frRm" data-id="${f.id}" data-n="${esc(f.username)}" aria-label="${esc(f.username)} entfernen">✕</button></div>`;
  el.innerHTML = `<p class="small">Du bist <b>@${esc(P.name)}</b>. Freunde sehen nur deinen Nutzernamen und die Rezepte, die du ihnen schickst.</p>${inc.map(f => row(f, `<button class="btn small" data-act="frOk" data-id="${f.id}">Annehmen</button>`)).join('')}${ok.map(f => row(f, '')).join('')}${out.map(f => row(f, '<span class="muted small">angefragt</span>')).join('')}
  <div class="row"><input id="fn" autocapitalize="none" autocorrect="off" placeholder="Nutzername" aria-label="Nutzername des Freundes"><button class="btn small" data-act="frAdd">Hinzufügen</button></div>${P.inbox.length ? `<button class="btn sec" data-act="inbox">${P.inbox.length} Rezept${P.inbox.length > 1 ? 'e' : ''} für dich</button>` : ''}<button class="link" data-act="frInv">Freund zu Tellerpaar einladen</button>`;
}
const social = async p => { const r = await p; await loadSocial(); drawFriends(); return r; };
// Fremde Daten nie ungeprüft übernehmen
const NUM = v => Math.min(5000, Math.max(0, +v || 0)), TXT = (v, n) => String(v ?? '').slice(0, n);
function received(x) {
  const own = x.catalog_key && ALL.find(r => r.key === x.catalog_key); if (own) return own;
  const r = fromDb({ title: TXT(x.title, 120), emoji: TXT(x.emoji, 8), source: 'favorit', id: null, time_min: NUM(x.time_min), keep_days: NUM(x.keep_days), base_kcal: 1, tags: (Array.isArray(x.tags) ? x.tags : []).slice(0, 20).map(t => TXT(t, 30)), steps: (Array.isArray(x.steps) ? x.steps : []).slice(0, 30).map(t => TXT(t, 1000)),
    ingredients: (Array.isArray(x.ingredients) ? x.ingredients : []).slice(0, 50).map(i => ({ name: TXT(i?.name, 60), grams: NUM(i?.grams), role: 'pcvfs'.includes(i?.role || '-') ? i.role : undefined, opt: !!i?.opt, kcal100: NUM(i?.kcal100), protein100: NUM(i?.protein100), fat100: NUM(i?.fat100), carbs100: NUM(i?.carbs100), fiber100: NUM(i?.fiber100) })) });
  return { ...r, key: 'neu-' + Math.random().toString(36).slice(2), id: undefined };
}
Object.assign(ACT, {
  unOk: () => social(q(sb.rpc('set_username', { uname: $('#un').value }))),
  frAdd: async () => { const n = $('#fn').value.trim(); if (!n) return; const r = await social(q(sb.rpc('friend_add', { uname: n }))); toast(r === 'ok' ? 'Ihr seid jetzt befreundet' : 'Anfrage geschickt'); },
  frOk: d => social(q(sb.rpc('friend_accept', { fid: d.id }))),
  frRm: async d => { if (confirm(`@${d.n} entfernen?`)) await social(q(sb.rpc('friend_remove', { fid: d.id }))); },
  flag: d => {
    sheet(`<h2>@${esc(d.n)}</h2><p class="muted small">Blockierte Personen können dir nichts mehr schicken und keine Anfragen stellen. Sie erfahren davon nichts.</p><label for="fw">Was ist passiert? (optional)</label><input id="fw" maxlength="500"><button class="btn" data-act="flagGo">Melden und blockieren</button><button class="btn sec" data-act="blockGo">Nur blockieren</button>`);
    const end = async (p, t) => { await q(p); await loadSocial(); close(); render(); toast(t); };
    ACT.flagGo = () => end(sb.rpc('report_user', { uname: d.n, sid: d.id || null, why: $('#fw').value }), 'Danke, wir prüfen das. Die Person ist blockiert.');
    ACT.blockGo = () => end(sb.rpc('block_user', { uname: d.n }), 'Blockiert');
  },
  secure: () => {
    sheet(`<h2>Konto sichern</h2><p class="muted small">Alle Daten bleiben erhalten.</p><label for="su">Nutzername</label><input id="su" autocapitalize="none" autocomplete="username" maxlength="20"><label for="sp">Passwort</label><input id="sp" type="password" autocomplete="new-password" placeholder="mindestens 8 Zeichen"><button class="btn" data-act="secureGo">Sichern</button>`);
    ACT.secureGo = async () => { await q(sb.rpc('secure_guest', { uname: $('#su').value, newpw: $('#sp').value })); await sb.auth.refreshSession(); await loadSocial(); await ACT.code(); };
  },
  frInv: async () => { if (!await shareText(`Ich koche mit Tellerpaar: ${WEB} Leg dir ein Konto an und füge mich hinzu: ${P.name}`)) toast('Kopiert'); },
  send: () => {
    const r = R.r, fr = P.friends.filter(f => f.accepted);
    if (r.quelle ? r.quelle !== 'eigen' : r.src === 'eigen') return sheet(`<h2>Bleibt in eurer Küche</h2><p>Dieses Rezept ist eingelesen oder von jemand anderem. Der Text kann geschützt sein, deshalb lässt es sich nicht weiterschicken. Rezepte, die du selbst eintippst, kannst du teilen.</p><button class="btn" data-act="close">Alles klar</button>`);
    const link = r.src === 'buch' ? '<p class="muted">Der Link öffnet sich bei jedem, auch ohne Tellerpaar.</p><button class="btn" data-act="sendUrl">Link verschicken</button>' : '';
    ACT.sendUrl = async () => { if (!await shareText(`${r.title}: ${WEB}/rezepte/${r.key}`)) toast('Link kopiert'); };
    if (!fr.length) return sheet(`<h2>${esc(r.title)} teilen</h2>${link || '<p>Eigene Rezepte kannst du an Freunde in Tellerpaar schicken. Du hast noch keine hinzugefügt.</p>'}<button class="btn sec" data-act="go" data-go="profil">Freunde hinzufügen</button>`);
    sheet(`<h2>${esc(r.title)} teilen</h2>${link}<h3>In Tellerpaar schicken</h3><label for="sn">Nachricht (optional)</label><input id="sn" maxlength="200" placeholder="z. B. Musst du probieren!">${fr.map(f => `<button class="btn sec" data-act="sendTo" data-id="${f.id}">@${esc(f.username)}</button>`).join('')}<p class="muted small">Mengen und Eiweiß passen sich beim Empfänger an.</p>`);
    ACT.sendTo = async d => { const rec = r.src === 'buch' ? { catalog_key: r.key, title: r.title } : { id: await saveRecipe(r) }; await q(sb.rpc('share_recipe', { fid: d.id, rec, msg: $('#sn').value.trim() })); close(); toast('Verschickt'); };
  },
  inbox: () => {
    if (!P.inbox.length) { close(); return render(); }
    sheet(`<h2>Rezepte für dich</h2>${P.inbox.map(x => `<div class="card tight"><p><b>${esc(TXT(x.recipe?.title, 120))}</b><br><span class="muted small">von @${esc(x.username)}, ${date(x.created_at)}${x.note ? `: „${esc(x.note)}“` : ''}</span></p><div class="row three"><button class="btn small" data-act="inTake" data-id="${x.id}">Speichern</button><button class="btn small sec" data-act="inLook" data-id="${x.id}">Ansehen</button><button class="btn small sec" data-act="inDrop" data-id="${x.id}">Löschen</button></div><button class="link small" data-act="flag" data-id="${x.id}" data-n="${esc(x.username)}">Melden oder blockieren</button></div>`).join('')}`);
    const get = d => received(P.inbox.find(x => x.id === d.id).recipe), done = async d => { await q(sb.rpc('share_done', { sid: d.id })); await loadSocial(); stale = true; };
    Object.assign(ACT, { inLook: d => recipeSheet(get(d)), inDrop: async d => { await done(d); ACT.inbox(); },
      inTake: async d => { const r = { ...get(d), quelle: 'freund' }, id = await saveRecipe(r); await upd('recipes', id, { is_favorite: true }); await load('recipes'); await done(d); toast('Bei deinen Favoriten gespeichert'); ACT.inbox(); } });
  },
  code: async () => {
    if (P.code && !confirm('Neuen Code erzeugen? Der alte gilt dann nicht mehr.')) return;
    const c = await q(sb.rpc('new_recovery_code')); P.code = true;
    sheet(`<h2>Dein Rückholcode</h2><p>Damit setzt du dein Passwort zurück, falls du es vergisst. Er wird nur jetzt angezeigt. Mach ein Bildschirmfoto oder schreib ihn auf.</p><p class="code">${esc(c)}</p><button class="btn" data-act="codeCopy">Kopieren</button><p class="muted small">Ohne Passwort und ohne Code kommst du nicht mehr in dein Konto.</p>`, { onClose: () => { stale = true; } });
    ACT.codeCopy = async () => { await navigator.clipboard.writeText(c); toast('Kopiert'); };
  },
});

if (!NATIVE && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
bootSafe();
