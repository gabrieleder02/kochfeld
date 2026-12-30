// Alle öffentlichen Seitentypen: Breiten, hell/dunkel, axe, Konsole, Querscrollen, Fremdanfragen
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const R = path.join(__dirname, '../public'), T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, a) => { let p = decodeURI(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; let f = R + p; if (!fs.existsSync(f)) f += '.html'; if (!fs.existsSync(f)) { a.writeHead(404); return a.end(); } a.writeHead(200, { 'content-type': T[path.extname(f)] || 'text/plain' }); a.end(fs.readFileSync(f)); }).listen(8098);
module.exports = (async () => {
  const axe = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8'), log = console.log; let schlecht = 0; console.log = (...a) => { schlecht++; log('FEHLER', ...a); };
  const b = await chromium.launch(), P = ['/plus', '/zwei-ziele', '/was-koche-ich-heute', '/wochenplan', '/gemeinsam-ohne-gluten-laktose', '/kuendigen', '/widerruf', '/rezepte/lasagne', '/rezepte/', '/nutzung', '/datenschutz', '/impressum', '/hilfe', '/404']; let n = 0;
  for (const scheme of ['light', 'dark']) for (const w of [320, 390, 768, 1280]) { const c = await b.newContext({ viewport: { width: w, height: 844 }, colorScheme: scheme, bypassCSP: true }), p = await c.newPage(); let u = ''; await p.route(/supabase\.co/, r => r.fulfill({ json: [{ offen: false, kauf: false }], headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } })); p.on('console', m => m.type() === 'error' && console.log(u, w, m.text())); p.on('request', r => !/localhost:8098|supabase\.co\/rest\/v1\/rpc\/stand/.test(r.url()) && !r.url().startsWith('data:') && console.log(u, 'FREMD', r.url()));
    for (u of P) { await p.goto('http://localhost:8098' + u); n++; const x = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (x > 0) console.log(u, w, 'quer', x);
      if (axe && (w === 390 || w === 1280)) { await p.evaluate(axe); const r = await p.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })); for (const v of r.violations) console.log(u, w, scheme, v.id, v.nodes.slice(0, 2).map(n => n.html.slice(0, 110)).join(' | ')); } }
    await c.close(); }
  log(`Öffentliche Seiten: ${n} Ansichten, ${schlecht} Fehler`); process.exitCode = schlecht ? 1 : 0; await b.close(); srv.close();
})();
