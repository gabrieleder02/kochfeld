// Vorschaubilder für geteilte Rezeptlinks (WhatsApp & Co.), nach neuen Gerichten ausführen: node tools/teilen-bilder.cjs
const { chromium } = require('playwright'), fs = require('fs'), R = require('path').join(__dirname, '..');
(async () => {
  const { BOOK } = await import(R + '/public/js/logic.js'), { art } = await import(R + '/public/js/art.js'), O = R + '/public/teilen';
  fs.rmSync(O, { recursive: true, force: true }); fs.mkdirSync(O);
  const font = fs.readFileSync(R + '/public/fonts/sofia-sans-condensed.woff2').toString('base64'), b = await chromium.launch();
  await Promise.all([0, 1, 2, 3].map(async w => {
    const p = await b.newPage({ viewport: { width: 1000, height: 525 } });
    await p.setContent(`<style>@font-face{font-family:F;src:url(data:font/woff2;base64,${font});font-weight:100 900}body{margin:0;width:1000px;height:525px;background-color:#dfe7de;background-image:repeating-linear-gradient(90deg,#16352c0d 0 2px,transparent 2px 6px),repeating-linear-gradient(0deg,#16352c10 0 2px,transparent 2px 6px);font-family:F;color:#16352c;overflow:hidden}#a{position:absolute;right:-70px;top:-10px}#a svg{width:560px;height:560px;filter:drop-shadow(0 16px 16px #10211c33)}h1{font:780 72px/.98 F;letter-spacing:-.012em;margin:0;position:absolute;left:44px;top:42px;width:470px;overflow-wrap:break-word;hyphens:auto}p{font:780 40px F;margin:0;position:absolute;left:44px;bottom:62px}i{position:absolute;left:0;bottom:0;width:100%;height:20px;background:linear-gradient(90deg,#f2a154 0 58%,#dfe7de 58% 58.4%,#7fafc4 58.4%)}b{position:absolute;left:230px;bottom:64px;font:650 34px F;color:#4f665c}</style><body lang="de"><div id="a"></div><div><h1></h1><p></p></div><b>Tellerpaar</b><i></i>`);
    await p.evaluate(() => document.fonts.load('780 72px F'));
    for (let i = w; i < BOOK.length; i += 4) {
      const r = BOOK[i];
      await p.evaluate(([s, t, m]) => { document.querySelector('#a').innerHTML = s; const h = document.querySelector('h1'); h.textContent = t; h.style.fontSize = t.length > 38 ? '58px' : '72px'; document.querySelector('p').textContent = m; }, [art(r), r.title, `${r.min} Min`]);
      await p.screenshot({ path: `${O}/${r.key}.jpg`, type: 'jpeg', quality: 76 });
    }
  }));
  await b.close(); console.log(BOOK.length + ' Vorschaubilder');
})();
