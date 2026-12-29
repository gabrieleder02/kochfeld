// Allergien, Ersatzhinweise im Kochmodus und Tageswechsel in der echten Oberfläche: node tests/sicher.cjs
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),root=__dirname+'/../public',SH=__dirname+'/../out/ui';fs.mkdirSync(SH,{recursive:true});
const MIME={js:'text/javascript',css:'text/css',html:'text/html',json:'application/json',svg:'image/svg+xml',woff2:'font/woff2',webmanifest:'application/json',png:'image/png'};
(async()=>{const b=await chromium.launch(),ctx=await b.newContext({viewport:{width:390,height:844}}),p=await ctx.newPage();p.setDefaultTimeout(4000);
const errs=[];p.on('pageerror',e=>errs.push(e.message));let frage='',ja=false;p.on('dialog',d=>{frage=d.message();ja?d.accept():d.dismiss()});
await ctx.route('**/*',r=>{let f=new URL(r.request().url()).pathname;if(f==='/')f='/index.html';if(f.endsWith('supabase.js'))return r.fulfill({body:fs.readFileSync(__dirname+'/mock.js'),contentType:'text/javascript'});let fp=path.join(root,f);if(!path.extname(fp))fp+='.html';fs.existsSync(fp)?r.fulfill({body:fs.readFileSync(fp),contentType:MIME[fp.split('.').pop()]}):r.fulfill({status:404})});
const ok=(c,m)=>{if(!c)process.exitCode=1;console.log(c?'ok  ':'FAIL',m)},w=ms=>p.waitForTimeout(ms),db=()=>p.evaluate(()=>window.__db);
try{
await p.clock.install({time:new Date('2027-01-11T18:00:00')});
await p.goto('http://app.test/');await p.waitForSelector('#f_name');await p.fill('#f_name','Alex');
await p.fill('#f_int','Nussallergie, Histamin');ok(/Histamin.*kann Tellerpaar nicht prüfen/.test(await p.textContent('#f_inh')),'Unbekannte Angabe wird gemeldet');
await p.check('#f_ok');await p.click('#pf .btn');await w(200);ok(/Histamin/.test(frage)&&!(await db()).profiles.length,'Ohne Bestätigung wird nichts gespeichert');
await p.fill('#f_int','Nussallergie');await p.click('[data-act=aller][data-n=Sellerie]');ok(await p.inputValue('#f_int')==='Nussallergie, Sellerie','Antippen trägt ein');
await p.locator('#f_int').scrollIntoViewIfNeeded();await p.screenshot({path:SH+'/allergie.png'});
await p.click('#pf .btn');await p.waitForSelector('[data-act=stOk]');await p.click('[data-act=stOk]');await w(400);
await p.click('nav [data-go=rezepte]');await p.fill('#fs','Pesto');await w(200);const t=await p.textContent('#rl');ok(/enthält Pesto/.test(t),'Pesto ist für Nussallergie gesperrt');
// Ersatz und Weggelassenes im Kochmodus
await p.evaluate(()=>{const d=window.__db;d.profiles[0].intolerances=['Nüsse'];d.staples.push(...['Skyr','Beeren TK','Bananen','Haferflocken','Honig'].map((name,i)=>({id:'z'+i,household_id:'h1',name,level:'immer'})));localStorage.__db=JSON.stringify(d)});await p.reload();await p.waitForSelector('nav:not([hidden])');
await p.click('[data-act=meal][data-m="Frühstück"]');await w(300);while(!await p.locator('.dish:has-text("Skyr-Bowl mit Obst und Knusper")').count()&&await p.locator('[data-act=moreRes]').count())await p.click('[data-act=moreRes]');
await p.click('.dish:has-text("Skyr-Bowl mit Obst und Knusper")');await p.waitForSelector('#ings');ok(/ohne Nüsse/.test(await p.textContent('#sheet')),'Rezept sagt „ohne Nüsse“');ok(!/Nüsse/.test(await p.textContent('#ings')),'Nüsse fehlen in der Zutatenliste');
await p.click('[data-act=cook]');await p.waitForSelector('.cook');ok(/Ohne Nüsse/.test(await p.textContent('.cook .note')),'Kochschritt warnt „Ohne Nüsse“');await p.screenshot({path:SH+'/ohne.png'});
await p.click('#sheet [data-act=close]');
// App bleibt über Nacht offen
const seite=v=>p.evaluate(h=>{Object.defineProperty(document,'hidden',{value:h,configurable:true});document.dispatchEvent(new Event('visibilitychange'))},v);
await p.click('[data-act=meal][data-m=Abend]');await seite(true);await p.clock.setFixedTime(new Date('2027-01-12T07:30:00'));await seite(false);await w(400);
ok(await p.getAttribute('[data-act=meal][data-m="Frühstück"]','aria-pressed')==='true','Am nächsten Morgen steht Frühstück da');
// Unbekannte Zutat: deutliche Warnung und Rückfrage vor dem Kochen. Eingelesenes bleibt in der Küche.
await p.evaluate(()=>{const d=window.__db,n=[100,5,5,5,1];d.recipes.push({id:'f1',household_id:'h1',title:'Fremdes Gericht',source:'favorit',quelle:'eingelesen',is_favorite:true,time_min:20,base_kcal:500,steps:['Kochen.'],tags:[],ingredients:[{name:'Reis',g:80,role:'c',n},{name:'Zauberpulver',g:10,role:'f',n}],created_at:new Date().toISOString()});localStorage.__db=JSON.stringify(d)});await p.reload();await p.waitForSelector('nav:not([hidden])');
await p.click('nav [data-go=rezepte]');await p.click('[data-act=rt][data-k=eigen]');await w(150);ok(/nicht geprüft: Zauberpulver/.test(await p.textContent('#rl')),'Liste zeigt „nicht geprüft“');
await p.click('.dish:has-text("Fremdes Gericht")');await p.waitForSelector('#ings');ok(/Nicht sicher: Zauberpulver/.test(await p.textContent('[role=alert]')),'Rezept warnt vor unbekannter Zutat');await p.screenshot({path:SH+'/unklar.png'});
frage='';await p.click('[data-act=cook]');await w(200);ok(/Zauberpulver/.test(frage),'Vor dem Kochen wird gefragt');
}catch(e){console.log('ABBRUCH',e.message.slice(0,400));process.exitCode=1}
console.log('ERR',errs);await b.close()})();
