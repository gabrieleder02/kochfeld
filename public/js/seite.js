// Kleine Helfer für die öffentlichen Rezeptseiten. Ohne JavaScript bleiben die Seiten vollständig lesbar.
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const press = (b, on) => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); };

// Suche und Filter
const box = $('.filter'), such = $('#suche');
if (box) {
  const cards = $$('.karten li'), chips = $$('.filter .chip'), leer = $('#leer'), norm = s => s.toLowerCase().replace(/[.,;]+/g, ' ');
  const run = () => {
    const words = norm(such?.value || '').split(/\s+/).filter(Boolean), f = chips.filter(c => c.classList.contains('on')).map(c => c.dataset.f); let n = 0;
    for (const c of cards) { const ok = words.every(w => c.dataset.t.includes(w)) && f.every(x => c.dataset.f.split(' ').includes(x)); c.hidden = !ok; n += ok; }
    $('#zahl').textContent = n === 1 ? '1 Gericht' : `${n} Gerichte`; if (leer) leer.hidden = n > 0;
  };
  box.hidden = false; chips.forEach(c => c.onclick = () => { press(c, !c.classList.contains('on')); run(); });
  if (such) { such.hidden = false; such.value = new URLSearchParams(location.search).get('q') || such.value; such.oninput = run; }
  run();
}

// Portionen umrechnen
const seg = $('.port .seg');
if (seg) {
  const rows = $$('.ing li[data-m]').map(li => [li, JSON.parse(li.dataset.m)]);
  seg.hidden = false;
  seg.onclick = ev => {
    const b = ev.target.closest('button'); if (!b) return;
    seg.querySelectorAll('button').forEach(x => press(x, x === b));
    for (const [li, m] of rows) { const [a, t] = m[b.dataset.i]; li.children[0].textContent = a; li.children[1].innerHTML = t; } // eigener, beim Bauen erzeugter Text
    $('#fuer').textContent = `für ${b.getAttribute('aria-label')}`;
  };
}

// Teilen und Drucken
const teil = $('#teilen'), druck = $('#druck');
if (teil) {
  teil.hidden = false; const url = $('link[rel=canonical]')?.href || location.href;
  teil.onclick = async () => {
    if (navigator.share) return navigator.share({ title: $('h1').textContent, url }).catch(() => {});
    try { await navigator.clipboard.writeText(url); teil.textContent = 'Link kopiert'; setTimeout(() => teil.textContent = 'Teilen', 2500); } catch { prompt('Link kopieren:', url); }
  };
  druck.hidden = false; druck.onclick = () => print();
}

// Kontaktformular im Impressum
const kf = $('#kform');
if (kf) kf.onsubmit = async e => {
  e.preventDefault(); const b = kf.querySelector('button'), o = $('#k_o'); if ($('#k_x').value) return; b.disabled = true; o.textContent = '';
  try {
    const { SUPABASE_URL, SUPABASE_ANON_KEY } = await import('./config.js');
    const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/kontakt_senden`, { method: 'POST', headers: { apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ mail: $('#k_m').value, txt: $('#k_t').value }) });
    if (!r.ok) throw new Error((await r.json()).message); kf.reset(); o.textContent = 'Danke, ist angekommen. Du bekommst eine Antwort per E-Mail.';
  } catch (x) { o.textContent = x.message || 'Das hat nicht geklappt. Bitte schreib eine E-Mail.'; }
  b.disabled = false;
};
