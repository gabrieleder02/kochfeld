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

// Kündigen und widerrufen
const vf = $('#vform');
if (vf) {
  const gb = $('#v_gb'); vf.onchange = () => { if (gb) { gb.hidden = vf.v_a.value === 'ordentlich'; $('#v_g').required = !gb.hidden; } };
  vf.onsubmit = async e => {
    e.preventDefault(); const b = vf.querySelector('button'), o = $('#v_o'), w = vf.dataset.art === 'widerruf'; if (b.disabled) return; b.disabled = true; o.textContent = '';
    try {
      const { SUPABASE_URL, SUPABASE_ANON_KEY } = await import('./config.js'), grund = w ? '' : [vf.v_a.value, $('#v_g').value.trim(), $('#v_z').value && `gewünschtes Ende ${$('#v_z').value}`].filter(Boolean).join(', ');
      const r = await fetch(`${SUPABASE_URL}/functions/v1/kochfeld-kasse`, { method: 'POST', headers: { apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'antrag', art: vf.dataset.art, name: $('#v_n').value, konto: $('#v_k').value, mail: $('#v_m').value, grund }) }), d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || 'Das hat nicht geklappt.');
      const text = `${w ? 'Dein Widerruf' : 'Deine Kündigung'} zu Tellerpaar Plus ist am ${d.am} eingegangen. Nummer: ${d.nummer}. Name: ${$('#v_n').value}, Nutzername: ${$('#v_k').value}, E-Mail: ${$('#v_m').value}${grund ? `, Angaben: ${grund}` : ''}.`;
      const p = document.createElement('p'), a = document.createElement('a'); p.className = 'note'; p.textContent = `${text} ${w ? 'Alles Weitere' : 'Wann Plus endet,'} steht in der Bestätigung, die du per E-Mail bekommst.`; a.className = 'btn sec'; a.textContent = 'Bestätigung speichern'; a.download = 'tellerpaar-bestaetigung.txt'; a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
      p.tabIndex = -1; vf.replaceChildren(p, a); p.focus();
    } catch (x) { o.textContent = `${x.message.includes('fetch') ? 'Keine Verbindung.' : x.message} Du kannst auch eine E-Mail an die Adresse im Impressum schicken.`; b.disabled = false; }
  };
}

// Preisseite: Der Hinweis verschwindet von selbst, sobald der Verkauf wirklich offen ist
const bald = $('#bald');
if (bald) import('./config.js').then(async ({ SUPABASE_URL, SUPABASE_ANON_KEY }) => {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/stand`, { method: 'POST', headers: { apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' }, body: '{}' }), d = r.ok && await r.json(), s = Array.isArray(d) ? d[0] : d;
  if (s && s.offen && s.kauf) bald.remove();
}).catch(() => {});
