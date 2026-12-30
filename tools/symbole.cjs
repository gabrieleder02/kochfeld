// Macht App-Symbol, Startbild und das allgemeine Vorschaubild aus public/icons/icon.svg: node tools/symbole.cjs
const { chromium } = require('playwright'), fs = require('fs'), R = require('path').join(__dirname, '..');
(async () => {
  const svg = fs.readFileSync(R + '/public/icons/icon.svg', 'utf8'), voll = svg.replace(' rx="112"', ''), b = await chromium.launch(), p = await b.newPage();
  const mach = async (w, h, html, ...ziele) => { await p.setViewportSize({ width: w, height: h }); await p.setContent(`<style>body{margin:0;overflow:hidden}svg{display:block}</style>${html}`); await p.evaluate(() => document.fonts.ready); const png = await p.screenshot(); for (const z of ziele) if (fs.existsSync(require('path').dirname(R + z))) fs.writeFileSync(R + z, png); };
  const gr = n => voll.replace('<svg ', `<svg width="${n}" height="${n}" `);
  for (const n of [180, 192, 512]) await mach(n, n, gr(n), `/public/icons/icon-${n}.png`);
  await mach(1024, 1024, gr(1024), '/ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png');
  const S = '/ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732';
  await mach(2732, 2732, `<div style="background:#16352c;width:2732px;height:2732px;display:grid;place-items:center">${gr(620)}</div>`, S + '.png', S + '-1.png', S + '-2.png');
  const { art } = await import(R + '/public/js/art.js'), { BOOK } = await import(R + '/public/js/logic.js'), font = fs.readFileSync(R + '/public/fonts/sofia-sans-condensed.woff2').toString('base64');
  await mach(1200, 630, `<style>@font-face{font-family:F;src:url(data:font/woff2;base64,${font});font-weight:100 900}body{background-color:#dfe7de;background-image:repeating-linear-gradient(90deg,#16352c0d 0 2px,transparent 2px 6px),repeating-linear-gradient(0deg,#16352c10 0 2px,transparent 2px 6px);color:#16352c;font-family:F}h1{font:780 124px/.96 F;letter-spacing:-.012em;margin:0;position:absolute;left:56px;top:60px;width:640px}p{font:550 40px F;position:absolute;left:56px;bottom:62px;margin:0}#a svg{position:absolute;right:-90px;top:0;width:680px;height:680px;filter:drop-shadow(0 18px 18px #10211c33)}i{position:absolute;left:0;bottom:0;width:100%;height:26px;background:linear-gradient(90deg,#f2a154 0 58%,transparent 58% 58.4%,#7fafc4 58.4%)}</style><h1>Einmal<br>kochen,<br>zwei Ziele.</h1><div id="a">${art(BOOK.find(r => r.key === 'spaghetti-bolognese'))}</div><p>Tellerpaar</p><i></i>`, '/public/icons/teilen.png');
  await b.close();
})();
