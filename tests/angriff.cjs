// Schadcode in allen Freitexten darf nie ausgeführt werden, neue Datenschutz-Knöpfe müssen gehen: node tests/angriff.cjs
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),root=__dirname+'/../public',SH=__dirname+'/../out/ui';fs.mkdirSync(SH,{recursive:true});
const MIME={js:'text/javascript',css:'text/css',html:'text/html',json:'application/json',svg:'image/svg+xml',woff2:'font/woff2',webmanifest:'application/json',png:'image/png'};
(async()=>{const b=await chromium.launch(),ctx=await b.newContext({viewport:{width:390,height:844},acceptDownloads:true}),p=await ctx.newPage();p.setDefaultTimeout(4000);const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
await ctx.route('**/*',r=>{let f=new URL(r.request().url()).pathname;if(f==='/')f='/index.html';if(f.endsWith('supabase.js'))return r.fulfill({body:fs.readFileSync(__dirname+'/mock.js'),contentType:'text/javascript'});let fp=path.join(root,f);if(!path.extname(fp))fp+='.html';fs.existsSync(fp)?r.fulfill({body:fs.readFileSync(fp),contentType:MIME[fp.split('.').pop()]}):r.fulfill({status:404})});
const ok=(c,m)=>{if(!c)process.exitCode=1;console.log(c?'ok  ':'FAIL',m)},w=ms=>p.waitForTimeout(ms);
const X='"><img src=x onerror="window.__xss=1"><svg onload="window.__xss=1">',boese=async()=>p.evaluate(()=>!!window.__xss||!!document.querySelector('img[src="x"],svg[onload],[onerror]'));
try{await p.goto('http://app.test/');await p.waitForSelector('#f_name');
await p.evaluate(X=>{const d=window.__db,h={household_id:'h1',created_at:new Date().toISOString()},ing=[{name:'Nudeln'+X,grams:100,role:'c',kcal100:350,protein100:12,fat100:2,carbs100:70,fiber100:3}],R={title:'Teller'+X,emoji:X,time_min:20,tags:[X,'pasta'],ingredients:ing,steps:['Nudeln kochen '+X],keep_days:1};
d.households[0].name=X;d.households[0].invite_code=X;d.consents=[{user_id:'u1',kind:'ki'},{user_id:'u1',kind:'gesundheit'}];d.household_members.push({household_id:'h1',user_id:'u2'});
d.profiles=[{...h,id:'p1',user_id:'u1',name:X,sex:'m',birth_year:1990,height_cm:180,weight_kg:80,activity:1.5,goal:'halten',style:'ausgewogen',protein_per_kg:1.6,meal_share:.4,satiety:1,intolerances:[],dislikes:[X],likes:[X],notes:X}];
d.staples=[{...h,id:'s1',name:'Nudeln'+X,level:'immer'},{...h,id:'s2',name:X,level:'immer'}];d.pantry=[{...h,id:'x1',name:X,amount:X,must_go:true,frozen:false,expires:null}];
d.recipes=[{...h,id:'r1',source:'favorit',is_favorite:true,base_kcal:600,catalog_key:null,...R}];d.plans=[{...h,id:'pl1',recipe:{...R,key:X},eat_at:new Date(Date.now()+864e5).toISOString(),meal:X,profile_ids:['p1'],thaw:[{name:X,g:100,h:12,done:false}]}];
d.cooked=[{...h,id:'c1',recipe_id:'r1',title:X,profile_ids:['p1'],portions:{},tags:[X],cooked_at:h.created_at}];localStorage.__db=JSON.stringify(d)},X);
await p.reload();await p.waitForSelector('nav:not([hidden])');await w(400);
for(const t of['kochen','rezepte','vorrat','profil']){await p.click(`nav [data-go=${t}]`);await w(250);ok(!await boese(),'Schadcode bleibt Text: '+t)}
await p.click('nav [data-go=rezepte]');await p.fill('#fs','Teller');await w(200);await p.click('.dish >> nth=0');await w(400);ok(!await boese(),'… im Rezept');await p.click('[data-act=cook]');await w(400);ok(!await boese(),'… im Kochmodus');await p.click('#sheet [data-act=close] >> nth=0');
await p.click('nav [data-go=kochen]');await w(200);await p.click('[data-act=planOpen] >> nth=0');await w(300);ok(!await boese(),'… im Plan');await p.click('#sheet [data-act=close] >> nth=0');
await p.click('nav [data-go=profil]');await w(400);await p.click('[data-act=ed]');await w(300);ok(!await boese(),'… im Profil');await p.click('#sheet [data-act=close] >> nth=0');await w(400);
ok(await p.isVisible('#leave'),'Küche verlassen sichtbar bei mehreren Personen');
const [dl]=await Promise.all([p.waitForEvent('download'),p.click('[data-act=export]')]),j=JSON.parse(fs.readFileSync(await dl.path(),'utf8'));ok(j.staples.length===2&&j.profiles.length===1&&j.recipes.length===1&&j.einwilligungen.length===2,'Datenexport vollständig');
await p.locator('[data-act=export]').scrollIntoViewIfNeeded();await p.screenshot({path:SH+'/daten.png'});
await p.click('[data-act=kiNo]');await w(300);ok(!(await p.evaluate(()=>window.__db.consents)).some(c=>c.kind==='ki')&&!await p.locator('[data-act=kiNo]').count(),'KI-Zustimmung widerrufen');
await p.click('[data-act=bodyNo]');await w(300);ok(!await p.locator('[data-act=bodyNo]').count(),'Körperdaten widerrufen');
}catch(e){console.log('ABBRUCH',e.message.slice(0,300));process.exitCode=1}
console.log('ERR',errs);await b.close()})();
