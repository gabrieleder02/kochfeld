// Lebensmittel-Stammdaten: Namen erkennen, Vorrat abgleichen, Abneigungen prüfen, Mengen lesbar machen.
import DATA from './foods-data.js';

const UNIT = { Stück: '', Scheiben: 'Scheiben', Zehen: 'Zehen', Dose: 'Dose', Kugel: 'Kugel', Stange: 'Stange' };
const mk = ([name, cat, unit, groups, eq, n, alias]) => { const [label, per] = unit.split(' '); return { name, cat, label, per: +per || 0, groups, eq, n, alias }; };
export const FOODS = DATA.map(mk);
export const byName = new Map(FOODS.map(f => [f.name, f]));
const index = new Map();
// „laktosefreier“, „lactosefreie“, „gluten-freies“ → eine Schreibweise
const frei = s => s.replace(/la[ck]tose-?frei(e[nrsm]?)?(?=\s|$)/g, 'laktosefrei').replace(/gluten-?frei(e[nrsm]?)?(?=\s|$)/g, 'glutenfrei');
for (const f of FOODS) for (const a of [f.name.toLowerCase(), ...f.alias]) index.set(frei(a), f);

const clean = s => frei(String(s || '').toLowerCase()).replace(/\(.*?\)/g, ' ').replace(/\b\d+([.,]\d+)?\s*(g|kg|ml|l|%)?(?=\s|$)/g, ' ')
  .replace(/(^|\s)(roh|frisch|frische|frischer|gekocht|gekochte|getrocknet|tiefgekühlt|klein|kleine|groß|große|mager|festkochend|bio|optional|gehackt|gewürfelt|ungekocht|abgetropft|light)(?=\s|$)/g, ' ').replace(/[,;:]/g, ' ').replace(/\s+/g, ' ').trim();
const variants = w => [w, w + 'n', w + 'en', w + 'e', w + 's', w.replace(/n$/, ''), w.replace(/en$/, ''), w.replace(/e$/, ''), w.replace(/s$/, '')];
// „Beer“ ist nicht „Beeren“, „Eis“ ist nicht „Ei“
const FALSCH = new Set(['beer', 'eis', 'eise', 'pils']);
const lookup = w => { if (FALSCH.has(w)) return null; for (const v of variants(w)) if (v.length > 1 && index.has(v)) return index.get(v); return null; };

// Freitext → Lebensmittel oder null. Bewusst streng: "Paprikapulver" ist nicht "Paprika", "Buttermilch" nicht "Butter".
const memo = new Map();
export function canon(name) {
  if (byName.has(name)) return byName.get(name);
  if (memo.has(name)) return memo.get(name);
  const c = clean(name);
  let f = lookup(c) || lookup(c.replace(/^tk[- ]?/, '')) || lookup(c.replace(/ /g, '-'));
  if (!f) { // Wortfolgen, längste zuerst: "Hackfleisch gemischt roh", "rote Paprika frisch"
    const w = c.split(' ');
    for (let len = w.length - 1; len > 0 && !f; len--) for (let i = 0; i + len <= w.length && !f; i++) f = lookup(w.slice(i, i + len).join(' '));
  }
  memo.set(name, f);
  return f;
}
// Nur ganz erkannte Namen. „Nudeln mit Krabben“ ist für Allergiker nicht einfach „Nudeln“.
// Sammelnamen wie „Knödel“ oder „Schnitzel“ können alles Mögliche enthalten. Für den Vorrat reichen sie, für Allergien nicht.
const MEHRDEUTIG = new Set('knödel,klöße,klösse,kloß,kloßteig,knödelteig,schnitzel,tomatensoße,tomatensauce,ravioli,maultaschen,wurst,käse,gulasch,tatar'.split(','));
export const exact = name => { const c = clean(String(name || '').replace(/[()]/g, ' ')); if (!byName.has(name) && variants(c.replace(/^tk[- ]?/, '')).some(v => MEHRDEUTIG.has(v))) return null; return byName.get(name) || lookup(c) || lookup(c.replace(/^tk[- ]?/, '')) || lookup(c.replace(/ /g, '-')); };
export const same = (a, b) => { const x = canon(a), y = canon(b); return x && y ? x === y : clean(a) === clean(b); };

// ---------- Vorrat ----------
export function stockIndex(names) {
  const foods = new Set(), eq = new Map(), raw = new Set();
  for (const n of names) {
    const f = canon(n);
    if (f) { foods.add(f); if (f.eq && !eq.has(f.eq)) eq.set(f.eq, f); } else raw.add(clean(n));
  }
  return { foods, eq, raw };
}
// → { ok, via }: via = gleichwertiger Ersatz aus dem Vorrat (z. B. Cheddar statt Gouda)
export function inStock(name, st) {
  const f = canon(name);
  if (!f) return { ok: st.raw.has(clean(name)) };
  if (f.cat === 'basis' || st.foods.has(f)) return { ok: true };
  if (f.eq && st.eq.has(f.eq)) return { ok: true, via: st.eq.get(f.eq) };
  return { ok: false };
}

// ---------- Auftauen ----------
// Stunden, bis es aus dem Gefrierfach kochbereit ist (flache Packung, kaltes Wasser). 0 = geht direkt gefroren.
const SLOW = new Set(['Rindergulasch', 'Hähnchenschenkel', 'Leberkäse', 'Schweinefilet']);
export function thawHours(name) {
  const f = canon(name);
  if (!f) return 12;
  if (f.name === 'Fischstäbchen' || ['gemuese', 'obst', 'kraeuter', 'nuss', 'wuerz', 'basis', 'suess'].includes(f.cat)) return 0;
  if (f.cat === 'getreide') return /teig/.test(f.name) ? 3 : 0;
  if (f.cat === 'fleisch') return SLOW.has(f.name) ? 14 : 3;
  if (f.cat === 'fisch') return f.name === 'Garnelen' ? 1 : 2;
  return f.cat === 'milch' || f.cat === 'ei' ? 14 : 3;
}
// "TK-Hähnchen" und "TK-Lachs" sind immer gefroren
export const isFrozen = x => (!!x.frozen || /^TK-(Hähnchen|Lachs)/.test(canon(x.name)?.name || '')) && thawHours(x.name) > 0;
export const thawedName = n => ({ 'TK-Hähnchen': 'Hähnchenbrust', 'TK-Lachs': 'Lachs' })[canon(n)?.name] || n;

// ---------- Abneigungen und Allergien ----------
const TERMS = {
  pilz: ['pilz'], pilze: ['pilz'], fisch: ['fisch'], meeresfrüchte: ['meeresfruechte'], schalentiere: ['meeresfruechte'], krustentiere: ['meeresfruechte'],
  laktose: ['laktose'], laktoseintoleranz: ['laktose'], milch: ['laktose', 'milch'], milchprodukte: ['laktose', 'milch'], milcheiweiß: ['laktose', 'milch'], gluten: ['gluten'], weizen: ['gluten'], zöliakie: ['gluten'],
  nüsse: ['nuss'], nuss: ['nuss'], erdnuss: ['erdnuss'], erdnüsse: ['erdnuss', 'nuss'], soja: ['soja'], ei: ['ei'], eier: ['ei'], hühnerei: ['ei'], schwein: ['schwein'], schweinefleisch: ['schwein'], rind: ['rind'], rindfleisch: ['rind'],
  geflügel: ['gefluegel'], fleisch: ['fleisch'], schafskäse: ['schafskaese'], schafkäse: ['schafskaese'], ziegenkäse: ['schafskaese'], käse: ['kaese'], scharf: ['scharf'], scharfes: ['scharf'], alkohol: ['alkohol'],
  hülsenfrüchte: ['huelse'], sellerie: ['sellerie'], senf: ['senf'], sesam: ['sesam'], oliven: ['olive'], olive: ['olive'],
  vegetarisch: ['fleisch', 'fisch', 'meeresfruechte'], vegetarier: ['fleisch', 'fisch', 'meeresfruechte'], vegan: ['fleisch', 'fisch', 'meeresfruechte', 'laktose', 'milch', 'ei', 'kaese'],
};
// Freie Angaben („Nussallergie“, „glutenfrei“, „kein Schwein“) → Gruppen. Lieber zu viel sperren als zu wenig.
const ART = [
  [/erdn[uü]|peanut|arachi[ds]/, ['erdnuss', 'nuss']], [/nuss|nüss|nüß|nuß|schalenfr|^schalen$|mandel|cashew|pistaz|pekan|macadam|marzipan|nougat|nusal|walnu[ts]|\bnuts?\b|almond|hazelnut/, ['nuss']],
  [/la[ck]tos/, ['laktose']], [/milch|molke|[kc]asein|butter|sahne|rahm|jogh?urt|yogh?urt|quark|schmand|whey|käse|kaese|\bmilk|dairy|cream|cheese|\bmilh/, ['laktose', 'milch']],
  [/glut+en|weizen|waizen|zöliak|zoeliak|zölliak|coeliac|celiac|wheat|barley|\brye\b|sprue|dinkel|roggen|gerste/, ['gluten']], [/hafer|getreide|\boats?\b/, ['gluten', 'hafer']],
  [/(^|\s)ei(er)?(?=\s|-|$|allerg|unver|klar|gelb|weiß)|hühnerei|huehnerei|eigelb|eiklar|mayo|\beggs?\b/, ['ei']], [/so[jy]a|\bsoy\b|tofu|edamame/, ['soja']],
  [/tintenfisch|muschel|weichtier|[kc]alamar|auster|mollus[kc]|mussel|squid|oyster|clam/, ['meeresfruechte']], [/krebs|krust|schalentier|meeresfr|meerestier|garnel|granat(?!apf)|shrimp|scampi|hummer|prawn|lobster|crab|shellfish/, ['meeresfruechte']], [/(?<!tinten)fisch|(?<!shell)\bfish/, ['fisch']],
  [/sell?erie|celery|zeller/, ['sellerie']], [/senf|mustard|mostrich/, ['senf']], [/sesam|tahin/, ['sesam']], [/lupin/, ['lupine']], [/sulfit|sulphit|schwefel|e ?22[0-8]/, ['sulfite']], [/tomate/, ['tomate']],
  [/halal|koscher|muslim/, ['schwein', 'alkohol', 'meeresfruechte']], [/schwein/, ['schwein']], [/rind/, ['rind']], [/geflügel|huhn|hähnchen|hühnchen|pute/, ['gefluegel']], [/rotes fleisch/, ['rind', 'schwein']],
  [/\breis(?!e)|[a-zäöü]reis\b|risotto|paella/, ['reis']], [/\bmais|[a-zäöü]mais\b|polenta|popcorn|corn ?flakes|\bcorn\b/, ['mais']], [/hülsen|huelsen|legumin|\blegum/, ['huelse', 'soja', 'erdnuss']],
  [/vegetar/, TERMS.vegetarisch], [/vegan/, TERMS.vegan], [/pes[ck]etar/, ['fleisch']], [/alkohol/, ['alkohol']], [/pilz/, ['pilz']],
];
const artMemo = new Map();
export function allergens(text) {
  const key = String(text || '').toLowerCase(); if (artMemo.has(key)) return artMemo.get(key);
  // Pflanzendrinks zählen nach ihrer Pflanze, Muskat-, Kokos- und Butternuss sind keine Nüsse
  const t = key.replace(/(hafer|soja|mandel|reis|kokos|dinkel|cashew)[- ]?(milch|drink|sahne|jogh?urt|cuisine)/g, '$1').replace(/muskatn[uü]ss|kokosn[uü]ss|butternut|butternuss/g, '');
  const g = [...new Set(ART.filter(([re]) => re.test(t)).flatMap(([, x]) => x))];
  artMemo.set(key, g); return g;
}
// Versteht Tellerpaar diese Angabe überhaupt? Sonst muss die App es sagen, statt still nichts zu tun.
const kennt = t => !!TERMS[clean(t)] || allergens(t).length > 0 || !!canon(t);
// „Nüsse und Kiwi“ sind zwei Angaben. Jede muss für sich gelten.
export const teile = t => String(t || '').split(/[,;\n/+&]|(?<!\b(?:rote|gelbe|grüne|weiße|schwarze|braune|helle|dunkle|frische)[rns]?)\s(?:und|oder|sowie|u\.|and)\s/i).map(x => x.trim()).map(x => x.replace(/[\s-]*(allergie|allergiker(in)?|allergisch|unverträglichkeit|intoleranz)$/i, '').replace(/^(?:allergisch |allergie )?(gegen|auf|kein[e]?|ohne)\s+/i, '').replace(/\s*-$/, '') || x).filter(Boolean);
// Vorrat: „Milch und Eier“ sind zwei Sachen, „rote und gelbe Paprika“ oder „1/2 Zwiebel“ nicht
export const sachen = t => String(t || '').split(/[,;\n]/).map(x => x.trim()).filter(Boolean).flatMap(x => { const l = teile(x); return l.length > 1 && l.every(y => exact(y)) ? l : [x]; });
export const knows = term => { const l = teile(term); return l.length > 0 && l.every(kennt); };
// Einzelne Lebensmittel, die in Gemischtem stecken. Ohne Gewähr auf Vollständigkeit, deshalb bleibt der Hinweis auf die Packung.
const DRIN = { ...Object.fromEntries(['Speisestärke', 'Backpulver', 'Glutenfreies Backpulver', 'Glutenfreies Mehl', 'Glutenfreie Nudeln', 'Glutenfreie Lasagneplatten', 'Glutenfreie Spätzle', 'Glutenfreies Brot', 'Glutenfreier Pizzateig', 'Glutenfreie Semmelbrösel'].map(n => [n, ['Kartoffeln']])), Gnocchi: ['Kartoffeln'], Schupfnudeln: ['Kartoffeln'], 'TK-Pommes': ['Kartoffeln'], 'Glutenfreie Gnocchi': ['Kartoffeln'], Pesto: ['Basilikum', 'Knoblauch'], Suppengrün: ['Karotten', 'Lauch', 'Petersilie'], 'TK-Gemüse': ['Karotten', 'Paprika', 'Zwiebeln', 'Brokkoli', 'Erbsen', 'Lauch', 'Champignons'],
  Ajvar: ['Paprika', 'Aubergine', 'Knoblauch', 'Chili'], Currypaste: ['Knoblauch', 'Ingwer', 'Zwiebeln', 'Chili', 'Koriander', 'Zitronen'], Curry: ['Koriander', 'Kreuzkümmel', 'Kurkuma', 'Ingwer', 'Chili', 'Knoblauch'], 'Reines Currypulver': ['Koriander', 'Kreuzkümmel', 'Kurkuma', 'Ingwer', 'Chili'], 'Döner-Gewürz': ['Knoblauch', 'Zwiebeln', 'Kreuzkümmel', 'Paprika', 'Koriander', 'Oregano'],
  'Italienische Kräuter': ['Basilikum', 'Oregano', 'Majoran'], Brühe: ['Karotten', 'Zwiebeln', 'Lauch', 'Petersilie', 'Knoblauch'], Sriracha: ['Knoblauch', 'Chili'], Ketchup: ['Zwiebeln', 'Tomaten'], Schokolade: ['Kakao'], Müsli: ['Rosinen', 'Honig', 'Kakao'], Bratwurst: ['Majoran', 'Zwiebeln'], Leberkäse: ['Zwiebeln', 'Majoran'], Essiggurken: ['Zwiebeln'], Röstzwiebeln: ['Rote Zwiebeln'] };
// Fertiges und Seltenes, das nicht in den Stammdaten steht → Allergengruppen. Nur für Zutatennamen und Texte.
const WARE = [
  [/mascarpone|ricotta|mozzarella|parmesan|pecorino|feta|gouda|cheddar|emmentaler|gruy|raclette|camembert|\bbrie\b|gorgonzola|burrata|halloumi|paneer|ghee|crème|creme fra|schmelz|topfen|skyr|kefir|ayran|tzatziki|raita|pudding|schokolade|vollmilch|b[ée]chamel|hollandaise|carbonara|risotto|eiscreme|\beis\b|speiseeis|vanilleeis|kondens|kerrygold|philadelphia|nutella|kinder ?(riegel|schoko)|milka|obazd|kasspatz|käsespätz|béarnaise|bearnaise|alfredo|ranch|lassi|labneh|quarg|schlagobers|obers\b|schlag\b|sauerrahm|grana|manchego|provolone|roquefort|taleggio|brunch|exquisa|leberkas|babybel|toffee|karamell|caramel/, ['laktose', 'milch']],
  [/sardell|sardine|anchov|hering|matjes|makrele|kabeljau|dorsch|lachs|thun|forelle|zander|karpfen|dorade|wolfsbarsch|scholle|heilbutt|surimi|kaviar|rogen|bonito|dashi|worcester|bouillabaisse|saibling|pangasius|tilapia|\baal\b|salmon|tuna|\bcod\b|bückling|brathering|rollmops|iglo schlemmer|gravlax|gravad|garum|fischsauce|tarama|sprotte|steinbutt|seezunge|seeteufel|barsch|stremel/, ['fisch']],
  [/krabbe|garnele|languste|flusskrebs|surimi|tintenfisch|oktopus|pulpo|sepia|jakobsmus|venusmus|miesmus|schneck|austernso|belacan|escargot|herzmuschel|calamari|frutti di mare|bisque|paella|scallop|octopus/, ['meeresfruechte']],
  [/sat[ée]|erdn[uü]|gado|m[uü]sliriegel|snickers|reese|pad thai|massaman|ültje/, ['erdnuss', 'nuss']], [/mandel|walnu|haselnu|cashew|pistazi|pekan|paranu|macadamia|marzipan|nougat|nutella|nuss-nougat|dukkah|frangipane|amaretti|krokant|pesto|studentenfutter|ferrero|toblerone|praline|gianduja|baklava|linzer|bethmännchen|nussecke|granola|romesco|korma/, ['nuss']],
  [/seitan|ramen|udon|soba|panko|paniert|panier|semmelbrös|\bbrösel|(?<!reis|glas|konjak|zucchini)nudel|pasta|spaghetti|lasagne|tortellini|ravioli|maultasch|gnocchi|spätzle|couscous|bulgur|grünkern|emmer|einkorn|kamut|triticale|\bmalz|\bbier\b|weißbier|\bpils|helles bier|hefeweizen|radler|eiswaffel|brot|toast|semmel|brötchen|brez|baguette|ciabatta|croissant|zwieback|knäcke|cracker|keks|kuchen|waffel|pizza|flammkuchen|strudel|teig\b|filo|gyoza|wan ?tan|dumpling|burger(?!so[ßs]|[ -]bowl)|tortilla|wrap|pita|naan|mehl(?!ig)|grieß|müsli|porridge|soj[as]so|sojaso|teriyaki|hoisin|miso|austernso|schnitzel paniert|nuggets|cordon|frikadelle|bulette|fleischpflanz|fleischlaib|noodle|bread|flour|beer|knödel(?!teig aus kartoffel)|schupf|baguet|laugen|stulle|schrippe|weckle|semmi|leberknödel|maggi|graupen|perlgraupen|haferdrink|hafermilch|freekeh|panier|tempura|backerbsen|crouton|nachos|vollkorn|weetabix|corn ?flakes|cornflakes|oblate|malz(?!\w*frei)|einbrenn|mehlschwitze|roux|seitan/, ['gluten']],
  [/aioli|remoulade|hollandaise|b[ée]arnaise|majo|mayo|tatar(e|so)|caesar|carbonara|baiser|meringue|omelett|spiegelei|pfannkuchen|kaiserschmarrn|crêpe|crepe|spätzle|eiernudel|eierlikör|biskuit|waffel|tiramisu|panade|quiche|frittata|frikadelle|bulette|fleischpflanz|fleischlaib|kaiserschmarr|marshmallow|schaumk[uü]ss|zabaione|zabaglione|miracel|hellmann|thomy|béarnaise|knödel|eierstich|royale|palatschinke|egg|löffelbiskuit|madeleine|macaron|eischnee|lysozym|albumin|tartar/, ['ei']],
  [/lecithin|lezithin|sojos|kikkoman|soy|\btvp\b|texturiertes|sojag|yuba|bean curd|maggi|miso|tempeh|teriyaki|hoisin|natto|edamame|okara|sojaso|austernso|tamari|ponzu/, ['soja']], [/hummus|humus|halva|tahin|za.?atar|gomasio|furikake|everything|bagel|sesame|dukkah|baba gan|simit|tahina|ganoush/, ['sesam']],
  [/suppengr|suppengem|bouillon|br[uü]he|fond\b|suppenwürf|worcester|w[uü]rzmischung|gem[uü]sesaft|waldorf|maggi|aromat|fondor|knorr|vegeta|streuwürze|remoulade|kräutersalz|kraeutersalz|gekörnte|gekoernte|bratensoß|bratensauce|fleischsalat|mirepoix|soffritto|sofrito|suppenwürze|suppenwuerze|tomatensaft|bloody/, ['sellerie']], [/worcester|vinaigrette|remoulade|w[uü]rzmischung|piccalilli|bautz|händlmaier|haendlmaier|dressing|honig-?senf|mayo|gurken ?hobel|rouladen|sauerbraten|cumberland|tikka|currymischung|grillsoß|bbq|barbecue|dijon|löwensenf|kartoffelsalat|marinade/, ['senf']],
  [/rosine|sultanin|trockenobst|dörr|getrocknete apriko|\bwein\b|rotwein|sekt|balsam|champagn|prosecco|\bwine\b|kartoffelpüree ?pulver|püreepulver|pfanni|gnocchi|meerrettich|sauerkraut|trocken(frucht|früchte)|sultana|weinbrand|sangria|apfelringe|perlzwiebel|maraschino|garnele|shrimp|cidre|most\b|essig(?!g)|zitronensaftkonzentrat|ananasring|feige.*getrocknet|getrocknete[rn]? (feige|pfirsich|tomate|mango)/, ['sulfite']], [/lupin|sweet lupin|lopino|glutenfreies mehl|eiweißbrot|low[- ]?carb[- ]?brot|proteinbrot/, ['lupine']],
  [/\bbier\b|\bwein\b|rotwein|sekt|likör|rum\b|cognac|brandy|wodka|whisk|sherry|portwein|sake|mirin|kirschwasser/, ['alkohol']],
  [/pfifferling|shii?take|seitling|austernpilz|steinpilz|morchel|trüffel|champignon|egerling|enoki/, ['pilz']], [/roulade|suppenfleisch|tafelspitz|sauerbraten|gulasch|tatar\b/, ['fleisch', 'rind']],
  [/speck|(?<!palat)schinken|bacon|salami|chorizo|wurst|würst|\bmett|prosciutto|pancetta|guanciale|leberkäs|kassler|kasseler|spanferkel|gelatine/, ['fleisch', 'schwein']], [/\brind|kalb|hack(?!e|t|en)|corned|bresaola/, ['fleisch', 'rind']], [/hähn|huhn|hühn|pute|truthahn|\bente|gans\b/, ['fleisch', 'gefluegel']], [/(?<!f)lamm|hirsch|\breh\b|\bwild\b|kaninchen|fleisch/, ['fleisch']],
];
const wareMemo = new Map();
export function inhalt(text) {
  const t = String(text || '').toLowerCase(); if (wareMemo.has(t)) return wareMemo.get(t);
  const x = t.replace(/\bohne [a-zäöüß-]+|[a-zäöüß]+frei\b|\b(vegan|vegetar|pes[ck]etar|halal|koscher)\w*|\b\w*n[uü]ss?gro(ß|ss)\w*|frucht?fleisch|krusten?\b|muskatn[uü]ss|kokosn[uü]ss|butternut|butternuss|buchweizen|erdn[uü]ss(?=butter)|butterzart|butterweich|zitronen-?butter|kokos(milch|öl|sahne)|reis(mehl|essig|nudel\w*)|(mais|kichererbsen|buchweizen)mehl|speisestärke|leberkäs\w*/g, m => /erdn/.test(m) ? 'erdnuss ' : /leberk/.test(m) ? 'wurst' : '');
  const g = [...new Set([...allergens(x), ...WARE.filter(([re]) => re.test(x)).flatMap(([, y]) => y)])]; wareMemo.set(t, g); return g;
}
// Pur und ohne Hauptallergen, auch wenn sie nicht in den Stammdaten stehen
const PUR = new Set('pak choi,pok choi,mangold,fenchel,grünkohl,wirsing,artischocken,artischockenherzen,chicorée,radicchio,endivie,pastinaken,petersilienwurzel,schwarzwurzeln,okra,bambussprossen,sprossen,kresse,brunnenkresse,topinambur,steckrübe,maniok,granatapfel,granatapfelkerne,trauben,weintrauben,pfirsiche,nektarinen,aprikosen,melone,wassermelone,honigmelone,kiwi,papaya,feigen,datteln,johannisbeeren,brombeeren,stachelbeeren,cranberrys,grapefruit,rhabarber,litschi,maracuja,lorbeer,lorbeerblatt,lorbeerblätter,nelken,kardamom,sternanis,safran,anis,fenchelsamen,estragon,salbei,rosmarin,thymian,zitronengras,kaffirlimettenblätter,kerbel,liebstöckel,bärlauch,wacholderbeeren,piment,kokosöl,kokosraspel,kokosflocken,reismehl,maismehl,buchweizen,hirse,amaranth,reispapier,reisessig,tapioka,sonnenblumenkerne,kürbiskerne,pinienkerne,mohn,hefe,natron,gelierzucker,agavendicksaft,steinpilze,pfifferlinge,shiitake,austernpilze,kräuterseitlinge,lammfilet,lammfleisch,lammhackfleisch,kalbfleisch,kalbsschnitzel,entenbrust,rehrücken,schweinebraten,schweinenacken,schweinebauch,rinderbraten,suppenfleisch,rouladen'.split(','));
// Was auf der Packung geprüft gehört: Fertiges und Verarbeitetes
export const packung = name => { const f = exact(name); return !f || /frei|ohne Allergene|Reines/.test(f.name) || f.groups.some(x => x[0] === '~') || ['dose', 'suess'].includes(f.cat) || /brot|semmel|breze|toast|wraps|teig|nudel|wurst|wiener|schinken|salami|speck|käse$|chorizo|soße|paste|pulver$/i.test(f.name) && f.cat !== 'gemuese'; };
// ---------- Ersatz bei Unverträglichkeit ----------
// Zutat → [Ersatz, Mengenfaktor, Hinweis, zusätzliche Minuten]. Genommen wird der erste, den alle essen dürfen.
const NUD = ['Glutenfreie Nudeln', 1, 'Glutenfreie Nudeln in viel Wasser kochen, früh probieren und sofort servieren.'], GFB = ['Glutenfreies Brot', 1], KLASSE = ['Laktosefreier Reibekäse', 1];
export const ERSATZ = {
  Milch: [['Laktosefreie Milch', 1], ['Sojadrink', 1], ['Reisdrink', 1], ['Haferdrink', 1]],
  Sahne: [['Laktosefreie Sahne', 1], ['Sojasahne', 1.3], ['Kokosmilch', 1.3, 'Kokosmilch schmeckt leicht nach Kokos.']],
  Schmand: [['Laktosefreier Schmand', 1], ['Sojajoghurt', 1.2, 'Sojajoghurt erst ganz zum Schluss einrühren und nicht mehr kochen.']],
  Butter: [['Laktosefreie Butter', 1], ['Vegane Margarine', 1], ['Öl', 0.8]],
  Frischkäse: [['Laktosefreier Frischkäse', 1]], Magerquark: [['Laktosefreier Quark', 1]], Ricotta: [['Laktosefreier Frischkäse', 0.8]],
  Skyr: [['Laktosefreier Joghurt', 1], ['Sojajoghurt', 1]], 'Griechischer Joghurt': [['Laktosefreier Joghurt', 1], ['Sojajoghurt', 1]], Naturjoghurt: [['Laktosefreier Joghurt', 1], ['Sojajoghurt', 1]],
  'Käse gerieben': [KLASSE], Gouda: [KLASSE], Emmentaler: [KLASSE], Cheddar: [KLASSE], Parmesan: [['Laktosefreier Reibekäse', 1.2]],
  Mozzarella: [['Laktosefreier Mozzarella', 1]], Feta: [['Laktosefreier Feta', 1]], Hüttenkäse: [['Laktosefreier Hüttenkäse', 1]], Schinken: [['Laktosefreier Schinken', 1]],
  Nudeln: [NUD], Spaghetti: [NUD], Bandnudeln: [['Nudeln', 1], NUD], Vollkornnudeln: [NUD], 'Mie-Nudeln': [['Reisnudeln', 1, 'Reisnudeln nur einweichen, wie auf der Packung steht.']],
  Lasagneplatten: [['Glutenfreie Lasagneplatten', 1]], Spätzle: [['Glutenfreie Spätzle', 1], ['Nudeln', 0.6], ['Glutenfreie Nudeln', 0.6, NUD[2]]], Gnocchi: [['Glutenfreie Gnocchi', 1]], Schupfnudeln: [['Gnocchi', 1], ['Glutenfreie Gnocchi', 1]],
  Couscous: [['Quinoa', 1, 'Quinoa heiß abspülen und 15 Min in doppelt so viel Wasser kochen.', 10]], Bulgur: [['Quinoa', 1, 'Quinoa heiß abspülen und 15 Min in doppelt so viel Wasser kochen.', 5]], Grieß: [['Polenta', 1, 'Polenta braucht etwas länger zum Quellen.', 5]],
  Haferflocken: [['Glutenfreie Haferflocken', 1]], Mehl: [['Glutenfreies Mehl', 1, 'Glutenfreies Mehl bindet anders: Flüssigkeit nach und nach zugeben.'], ['Speisestärke', 0.6]], Semmelbrösel: [['Glutenfreie Semmelbrösel', 1]],
  Toast: [['Vollkornbrot', 1], ['Baguette', 1], GFB], Vollkornbrot: [['Baguette', 1], GFB], Baguette: [GFB], Semmeln: [['Baguette', 1], GFB], Fladenbrot: [['Baguette', 1], GFB],
  Wraps: [['Glutenfreie Maistortillas', 0.9, 'Maistortillas trocken kurz erwärmen, sonst brechen sie.']], Pizzateig: [['Glutenfreier Pizzateig', 1, 'Glutenfreien Teig 5 Min vorbacken, dann belegen.', 5]],
  Sojasoße: [['Glutenfreie Sojasoße', 1]], Backpulver: [['Glutenfreies Backpulver', 1]], Brühe: [['Brühe ohne Allergene', 1]], Curry: [['Reines Currypulver', 1], ['Kurkuma', 1]], 'Döner-Gewürz': [['Kreuzkümmel', 1, 'Kreuzkümmel mit Paprikapulver und Oregano mischen.']],
  'TK-Pommes': [['Kartoffeln', 1.2, 'Kartoffeln in Stifte schneiden, ölen und 30 Min bei 200 °C backen.', 15]], Weißwein: [['Brühe', 1], ['Brühe ohne Allergene', 1]],
  Nüsse: [['Sonnenblumenkerne', 1]], Sesam: [['Sonnenblumenkerne', 1]], Sesamöl: [['Öl', 1]],
};
// Ei nur ersetzen, wo es bindet (Frikadellen, Panade). In Omelett oder Kuchen trägt es das Gericht.
const EI = ['Speisestärke', 0.2, 'Je Ei 1 EL Stärke mit 3 EL Wasser verrühren. Das bindet statt Ei.'];
export function ersatz(name, g, ings, darf) {
  const f = canon(name); if (!f) return null;
  const l = f.name === 'Eier' ? (g <= 30 && ings.some(i => /hack|semmelbrösel/i.test(i.name)) ? [EI] : []) : ERSATZ[f.name] || [];
  const e = l.find(([n]) => darf(n)); return e ? { f: byName.get(e[0]), faktor: e[1], tipp: e[2] || '', plus: e[3] || 0 } : null;
}
// Allergie: Was die App nicht ganz sicher kennt, gilt als nicht erlaubt. → '' (geht), 'enthält' oder 'unklar'
export function risiko(term, name) {
  const l = teile(term); if (l.length > 1 || (l[0] && l[0] !== String(term).trim())) { const s = l.map(t => risiko(t, name)); return s.find(x => x === 'enthält') || s.find(Boolean) || ''; }
  if (!clean(term)) return '';
  const pur = !exact(name) && variants(clean(String(name).replace(/[()]/g, ' '))).some(v => PUR.has(v));
  if (pur && !variants(clean(term)).some(v => variants(clean(name)).includes(v) || (v.length > 3 && clean(name).includes(v))) && !inhalt(name).some(x => allergens(term).includes(x))) return '';
  if (blocks(term, name, true)) return 'enthält';
  const g = [...(TERMS[clean(term)] || []), ...allergens(term)], f = exact(name);
  if (f) return ''; // vollständig geprüft in blocks
  const drin = inhalt(name); if (drin.some(x => g.includes(x))) return 'enthält';
  return 'unklar';
}
// Steht in Titel oder Schritten etwas, das in der Zutatenliste fehlt? → Allergie oder ''
export function imText(terms, texte, names) {
  const drin = new Set([...names.flatMap(n => [...(exact(n)?.groups || []).map(x => x.replace('~', '')), ...inhalt(n)])]), g = inhalt(texte.join(' . '));
  return terms.flatMap(teile).find(t => [...(TERMS[clean(t)] || []), ...allergens(t)].some(x => g.includes(x) && !drin.has(x))) || '';
}
// streng = Allergie oder Unverträglichkeit: ganze Gruppe sperren, auch was oft nur versteckt enthalten ist
export function blocks(term, name, streng = false) {
  const t = clean(term), f = canon(name);
  if (!t) return false;
  const tf = canon(term), g = streng ? [...new Set([...(TERMS[t] || []), ...allergens(term)])] : TERMS[t] || (tf ? null : allergens(term));
  if (streng && tf && f && DRIN[f.name]?.some(n => n === tf.name || (tf.eq && byName.get(n).eq === tf.eq))) return true;
  if (g?.length) {
    if (f ? f.groups.some(x => g.includes(x) || (streng && x[0] === '~' && g.includes(x.slice(1)))) : allergens(name).some(x => g.includes(x)) || clean(name).split(' ').some(w => w.startsWith(t.slice(0, 5)))) return true;
    if (!streng || !tf) return false;
  }
  if (streng && g?.length && !g.includes('tomate')) return tf === f; // Gruppe ist geprüft, „Milch“ sperrt keine Kokosmilch
  // „Tomate“ sperrt bei Unverträglichkeit auch Dosentomaten und Tomatenmark
  const st = t.replace(/(en|n|e|s)$/, ''); if (streng && st.length > 3 && f?.name.toLowerCase().includes(st)) return true;
  if (tf && f) return tf === f || (!!tf.eq && tf.eq === f.eq && ['zwiebel', 'spinat', 'brokkoli', 'lachs', 'tomaten', 'kraut'].includes(tf.eq));
  return clean(name).split(' ').some(w => w.startsWith(t));
}

// ---------- Mengen ----------
const FR = { 0.25: '¼', 0.5: '½', 0.75: '¾' };
const frac = q => { const i = Math.floor(q), r = q - i; return (i || '') + (FR[r] || '') || '0'; };
const near = (v, s) => Math.round(v / s) * s;
const niceG = g => g >= 100 ? near(g, 10) : g >= 10 ? near(g, 5) : Math.max(1, Math.round(g));

// Menge auf küchentaugliche Werte runden (Eier ganz, Gemüse halbe Stücke, sonst 5/10 g)
export function roundGrams(name, g) {
  const f = canon(name);
  if (!f) return niceG(g);
  if (f.label === 'prise' || f.label === 'TL' || f.label === 'EL') return Math.round(g * 10) / 10;
  if (f.label === 'g' || f.label === 'ml') return f.name === 'Brühe' && g >= 100 ? near(g, 50) : niceG(g);
  const q = g / f.per;
  if (['ei', 'Semmeln', 'Wraps'].includes(f.cat === 'ei' ? 'ei' : f.name) || f.label === 'Scheiben' || f.label === 'Zehen') return Math.max(1, Math.round(q)) * f.per;
  if (q < 0.4) return niceG(g);
  return near(q, 0.5) * f.per || niceG(g);
}
// → { a: "2", b: "180 g" } (Hauptangabe, Zusatz)
export function amount(name, g) {
  const f = canon(name);
  if (!f) return { a: `${niceG(g)} g`, b: '' };
  if (f.label === 'g' || f.label === 'ml') return { a: `${niceG(g) >= 10 && f.name === 'Brühe' ? roundGrams(name, g) : niceG(g)} ${f.label}`, b: '' };
  if (f.label === 'prise') return { a: g >= 2.5 ? `${frac(near(g / 3, 0.5))} TL` : '1 Prise', b: '' };
  if (f.label === 'EL' || f.label === 'TL') {
    const tl = f.label === 'EL' ? f.per / 3 : f.per, q = g / tl;
    if (q >= 24) return { a: `${niceG(g)} g`, b: '' };
    if (q >= 2.75) return { a: `${frac(near(q / 3, 0.5))} EL`, b: '' };
    return { a: q < 0.3 ? '1 Prise' : `${frac(Math.max(0.5, near(q, 0.5)))} TL`, b: '' };
  }
  const q = near(g / f.per, 0.5);
  if (q < 0.5 || Math.abs(q * f.per - g) / g > 0.3) return { a: `${niceG(g)} g`, b: '' };
  const lab = f.label === 'Dose' && q > 1 ? 'Dosen' : f.label === 'Kugel' && q > 1 ? 'Kugeln' : f.label === 'Stange' && q > 1 ? 'Stangen' : f.label === 'Zehen' && q <= 1 ? 'Zehe' : f.label === 'Scheiben' && q <= 1 ? 'Scheibe' : UNIT[f.label] ?? f.label;
  return { a: `${frac(q)}${lab ? ' ' + lab : ''}`, b: f.label === 'Zehen' ? '' : `${Math.round(q * f.per)} g` };
}

// "1 Tomate" statt "1 Tomaten"
export function label(name, g) {
  const f = canon(name);
  if (!f || f.label !== 'Stück' || g / f.per > 1.2) return name;
  const l = f.name.toLowerCase(), a = f.alias.find(a => a.length < l.length && (l.startsWith(a) || l === 'äpfel' && a === 'apfel' || l === 'rote zwiebeln' && a === 'rote zwiebel'));
  return a ? a.replace(/(^|\s)\S/g, x => x.toUpperCase()) : name;
}
// Welche Zutaten kommen in diesem Schritt vor? (für den Kochmodus)
const KURZ = { Kirschtomaten: ['tomaten'], Dosentomaten: ['tomaten'], 'Passierte Tomaten': ['tomaten'], Kidneybohnen: ['bohnen'], 'Weiße Bohnen': ['bohnen'], 'Grüne Bohnen': ['bohnen'], 'Rote Linsen': ['linsen'], 'Griechischer Joghurt': ['joghurt'], Naturjoghurt: ['joghurt'], Risottoreis: ['reis'], Milchreis: ['reis'], Weißkraut: ['kraut'], Räucherlachs: ['lachs'], 'Rote Zwiebeln': ['zwiebeln'], Frühlingszwiebeln: ['zwiebeln'], 'Beeren TK': ['beeren', 'obst'], Bananen: ['obst'], Schweineschnitzel: ['fleisch'], Rindersteak: ['fleisch'], Rindergulasch: ['fleisch'], Putenbrust: ['fleisch'], Hähnchenbrust: ['fleisch'], Bratwurst: ['bratwürste'], Seelachs: ['fisch'], 'Käse gerieben': ['käse'], Emmentaler: ['käse'], Cheddar: ['käse'], Gouda: ['käse'], Magerquark: ['quark'], Sojasoße: ['soja'], Olivenöl: ['öl'], Eier: ['eigelbe', 'eiweiß', 'eimischung', 'ei', 'spiegelei'], Rinderhack: ['hackfleisch', 'patties', 'hack'], 'TK-Hähnchen': ['hähnchen'], 'TK-Pommes': ['pommes'], Semmeln: ['brötchen'], Vollkornbrot: ['brot'], Fladenbrot: ['brot'], Spaghetti: ['nudeln'], Bandnudeln: ['nudeln'], Vollkornnudeln: ['nudeln'], Speisestärke: ['stärke'], Essiggurken: ['gurken'], Lasagneplatten: ['platten'], Pizzateig: ['teig'], Schweinefilet: ['filet', 'fleisch', 'medaillons'], Hähnchenschenkel: ['schenkel'], 'Döner-Gewürz': ['gewürz'], Kreuzkümmel: ['gewürze'], Paprikapulver: ['gewürze'], Kurkuma: ['gewürze'], Kümmel: ['gewürze'], 'Italienische Kräuter': ['kräuter'], Chiliflocken: ['chili'], 'Mie-Nudeln': ['nudeln'] };
const stemRe = w => new RegExp('(^|[^a-zäöüß])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/(en|n|e|s)$/, '') + (w.length < 4 ? '(er|n)?(?![a-zäöüß])' : '(?!\\w*(pulver|mark|spalten? servieren))'), 'i');
export function inStep(step, names) {
  return names.filter(n => { const f = canon(n); return [n.replace(/^TK-/, ''), ...(KURZ[n] || []), ...(f ? f.alias.filter(a => a.length > 3) : [])].some(w => stemRe(w).test(step)); });
}
// Zutaten je Schritt für den Kochmodus. Was kein Schritt beim Namen nennt („Gemüse grob schneiden“), kommt zum ersten passenden Schritt.
export function stepIngs(steps, names) {
  const out = steps.map(s => inStep(s, names)), all = new Set(out.flat());
  for (const n of names) if (!all.has(n)) {
    const c = canon(n)?.cat, re = c === 'gemuese' || c === 'obst' ? /gemüse|salat|zutaten|beleg|füllen|alles/i : /gewürz|würzen|zutaten|soße|beleg|alles|abschmecken/i;
    const i = steps.findIndex(s => re.test(s)); out[i < 0 ? 0 : i].push(n);
  }
  return out;
}
// Woran man erkennt, dass Geflügel oder Hack durch ist
const RAW = [[/hähnchen|huhn|pute/i, 'Geflügel', 'das Fleisch innen nicht mehr rosa ist und klarer Saft austritt'], [/hack/i, 'Hackfleisch', 'es innen nirgends mehr rosa ist']];
export const doneHint = names => RAW.filter(([re]) => names.some(n => re.test(n))).map(([, n, t]) => `${n} ist durch, wenn ${t} (mindestens 70 °C im Kern).`).join(' ');
