// Macht die App-Store-Bilder (1320 × 2868) aus der echten App mit Beispieldaten: node tools/store-bilder.cjs
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), R = path.join(__dirname, '..'), P = R + '/public', OUT = R + '/store/bilder';
const M = { js: 'text/javascript', css: 'text/css', html: 'text/html', json: 'application/json', svg: 'image/svg+xml', woff2: 'font/woff2', webmanifest: 'application/json', png: 'image/png' };
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 402, height: 800 }, deviceScaleFactor: 3, hasTouch: true, colorScheme: 'light' }), p = await ctx.newPage(), pics = [];
  p.setDefaultTimeout(5000); p.on('dialog', d => d.accept());
  await ctx.route('**/*', r => {
    let f = new URL(r.request().url()).pathname; if (f === '/') f = '/index.html';
    if (f.endsWith('supabase.js')) return r.fulfill({ path: R + '/tests/mock.js', contentType: M.js });
    fs.existsSync(P + f) ? r.fulfill({ path: P + f, contentType: M[f.split('.').pop()] }) : r.fulfill({ status: 404 });
  });
  const w = ms => p.waitForTimeout(ms), act = (a, x = '') => p.click(`[data-act=${a}]${x}`), tab = t => p.click(`nav [data-go=${t}]`);
  const shot = async (h, s) => { await w(3200); pics.push([h, s, (await p.screenshot()).toString('base64')]); };
  await p.goto('http://app.test/'); await w(400);
  await p.evaluate(() => {
    const d = window.__db, t = new Date().toISOString(), h = { household_id: 'h1', created_at: t }, z = { intolerances: [], dislikes: [], likes: [], notes: '', satiety: 1, meal_share: .4, style: 'ausgewogen', ...h };
    d.profiles = [{ ...z, id: 'p1', user_id: 'u1', name: 'Alex', sex: 'm', birth_year: 1998, height_cm: 183, weight_kg: 80, activity: 1.55, goal: 'aufbau', protein_per_kg: 1.8 }, { ...z, id: 'p2', user_id: null, name: 'Kim', sex: 'w', birth_year: 1999, height_cm: 168, weight_kg: 65, activity: 1.4, goal: 'abnehmen', protein_per_kg: 1.4 }];
    d.staples = 'Nudeln,Spaghetti,Reis,Kartoffeln,Eier,Zwiebeln,Knoblauch,Karotten,Paprika,Brokkoli,Tomaten,Milch,Butter,Käse gerieben,Parmesan,Passierte Tomaten,Tomatenmark,Brühe,Olivenöl,Salz,Pfeffer,Paprikapulver,Curry,Oregano,Basilikum,Mehl,Naturjoghurt,Kokosmilch,Haferflocken,Wraps,Hähnchenbrust,Kichererbsen'.split(',').map((name, i) => ({ ...h, id: 's' + i, name, level: i % 3 ? 'immer' : 'meistens' }));
    d.pantry = ['Hackfleisch', 'Zucchini', 'Feta'].map((name, i) => ({ ...h, id: 'm' + i, name, amount: '', must_go: true, frozen: false, expires: null }));
    localStorage.__db = JSON.stringify(d);
  });
  await p.reload(); await p.waitForSelector('.dish');
  if (await p.getAttribute('[data-act=who][data-id=p2]', 'aria-pressed') !== 'true') await act('who', '[data-id=p2]');
  await shot('Was koche ich heute?', 'Gerichte aus dem, was da ist');
  await tab('rezepte'); await p.fill('#fs', 'Spaghetti Bolognese'); await p.click('.dish >> nth=0');
  await shot('Ein Essen, zwei Ziele', 'Jeder bekommt seine Portion');
  await act('cook'); await w(300);
  for (let i = 0; i < 6 && !await p.locator('[data-act=tOn]').count(); i++) { await act('sNext'); await w(80); }
  await act('tOn', ' >> nth=0'); await shot('Schritt für Schritt', 'Mit Mengen und Timer');
  await p.evaluate(() => { for (const k in localStorage) if (k.startsWith('kf2')) localStorage.removeItem(k); }); await p.goto('http://app.test/'); await p.waitForSelector('nav');
  if (await p.locator('#sheet:not([hidden]) [data-act=close]').count()) await p.click('#sheet [data-act=close] >> nth=0');
  await tab('vorrat'); await shot('Einmal eintragen', 'Kochfeld merkt sich deinen Vorrat');
  await tab('rezepte'); await shot('286 Gerichte', 'Gratis und ohne Werbung');
  const q = await b.newPage({ viewport: { width: 1320, height: 2868 } }), font = fs.readFileSync(P + '/fonts/fraunces-700.woff2').toString('base64');
  for (const [i, [h, s, img]] of pics.entries()) {
    const rot = i % 2, bg = rot ? '#fbf6ee' : '#c9431c', fg = rot ? '#2b211a' : '#fff', c = rot ? '#6b5c50' : '#fff';
    await q.setContent(`<style>@font-face{font-family:F;src:url(data:font/woff2;base64,${font})}body{margin:0;width:1320px;height:2868px;background:${bg};overflow:hidden;text-align:center;font-family:Inter,system-ui,sans-serif}h1{font:700 112px/1.05 F;letter-spacing:-.02em;color:${fg};margin:0;padding-top:170px}p{font-size:58px;color:${c};margin:28px 0 0}img{position:absolute;left:120px;top:560px;width:1080px;border-radius:92px;border:20px solid #2b211a;box-sizing:border-box;padding-top:44px;background:#fbf6ee;box-shadow:0 60px 110px -30px #0007}</style><h1>${h}</h1><p>${s}</p><img src="data:image/png;base64,${img}">`);
    await q.evaluate(() => Promise.all([document.fonts.ready, document.querySelector('img').decode()]));
    await q.evaluate(() => { const i = document.querySelector('img'), c = document.createElement('canvas').getContext('2d'); c.drawImage(i, 600, 2, 1, 1, 0, 0, 1, 1); i.style.background = `rgb(${[...c.getImageData(0, 0, 1, 1).data].slice(0, 3)})`; });
    await q.screenshot({ path: `${OUT}/${i + 1}.png` });
  }
  await b.close(); console.log(pics.length + ' Bilder');
})().catch(e => { console.error(e.message.split('\n').slice(0, 4).join(' ')); process.exit(1); });
