// Vorschaubilder für geteilte Rezeptlinks (WhatsApp & Co.), nach neuen Gerichten ausführen: node tools/teilen-bilder.cjs
const { chromium } = require('playwright'), fs = require('fs'), R = require('path').join(__dirname, '..');
(async () => {
  const { BOOK } = await import(R + '/public/js/logic.js'), { art } = await import(R + '/public/js/art.js'), O = R + '/public/teilen';
  fs.rmSync(O, { recursive: true, force: true }); fs.mkdirSync(O);
  const font = fs.readFileSync(R + '/public/fonts/fraunces-700.woff2').toString('base64'), b = await chromium.launch();
  await Promise.all([0, 1, 2, 3].map(async w => {
    const p = await b.newPage({ viewport: { width: 1000, height: 525 } });
    await p.setContent(`<style>@font-face{font-family:F;src:url(data:font/woff2;base64,${font})}body{margin:0;width:1000px;height:525px;background:#fbf6ee;display:grid;grid-template-columns:440px 1fr;align-items:center;gap:36px;font-family:Inter,system-ui,sans-serif;color:#2b211a;overflow:hidden}#a{background:#f0dcc0;height:525px;display:grid;place-items:center}#a svg{width:380px;height:380px}h1{font:700 54px/1.08 F;margin:0 40px 18px 0;overflow-wrap:break-word;hyphens:auto}p{font-size:27px;color:#76675a;margin:0}b{position:absolute;right:36px;bottom:28px;font:700 27px F;color:#c9431c}</style><body lang="de"><div id="a"></div><div><h1></h1><p></p></div><b>Kochfeld</b>`);
    await p.evaluate(() => document.fonts.load('700 54px F'));
    for (let i = w; i < BOOK.length; i += 4) {
      const r = BOOK[i];
      await p.evaluate(([s, t, m]) => { document.querySelector('#a').innerHTML = s; const h = document.querySelector('h1'); h.textContent = t; h.style.fontSize = t.length > 38 ? '44px' : '54px'; document.querySelector('p').textContent = m; }, [art(r), r.title, `${r.min} Minuten`]);
      await p.screenshot({ path: `${O}/${r.key}.jpg`, type: 'jpeg', quality: 76 });
    }
  }));
  await b.close(); console.log(BOOK.length + ' Vorschaubilder');
})();
