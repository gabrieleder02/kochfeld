// Lebensmittel-Stammdaten: Namen erkennen, Vorrat abgleichen, Abneigungen prüfen, Mengen lesbar machen.
import DATA from './foods-data.js';

const UNIT = { Stück: '', Scheiben: 'Scheiben', Zehen: 'Zehen', Dose: 'Dose', Kugel: 'Kugel', Stange: 'Stange' };
const mk = ([name, cat, unit, groups, eq, n, alias]) => { const [label, per] = unit.split(' '); return { name, cat, label, per: +per || 0, groups, eq, n, alias }; };
export const FOODS = DATA.map(mk);
export const byName = new Map(FOODS.map(f => [f.name, f]));
const index = new Map();
for (const f of FOODS) for (const a of [f.name.toLowerCase(), ...f.alias]) index.set(a, f);

const clean = s => String(s || '').toLowerCase().replace(/\(.*?\)/g, ' ').replace(/\b\d+([.,]\d+)?\s*(g|kg|ml|l|%)?(?=\s|$)/g, ' ')
  .replace(/(^|\s)(roh|frisch|frische|frischer|gekocht|gekochte|getrocknet|tiefgekühlt|klein|kleine|groß|große|mager|festkochend|bio|optional|gehackt|gewürfelt|ungekocht|abgetropft|light)(?=\s|$)/g, ' ').replace(/[,;:]/g, ' ').replace(/\s+/g, ' ').trim();
const variants = w => [w, w + 'n', w + 'en', w + 'e', w + 's', w.replace(/n$/, ''), w.replace(/en$/, ''), w.replace(/e$/, ''), w.replace(/s$/, '')];
const lookup = w => { for (const v of variants(w)) if (v.length > 1 && index.has(v)) return index.get(v); return null; };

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
export const exact = name => { const c = clean(String(name || '').replace(/[()]/g, ' ')); return byName.get(name) || lookup(c) || lookup(c.replace(/^tk[- ]?/, '')) || lookup(c.replace(/ /g, '-')); };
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
  laktose: ['laktose'], laktoseintoleranz: ['laktose'], milch: ['laktose'], milchprodukte: ['laktose'], milcheiweiß: ['laktose'], gluten: ['gluten'], weizen: ['gluten'], zöliakie: ['gluten'],
  nüsse: ['nuss'], nuss: ['nuss'], erdnuss: ['erdnuss'], erdnüsse: ['erdnuss', 'nuss'], soja: ['soja'], ei: ['ei'], eier: ['ei'], hühnerei: ['ei'], schwein: ['schwein'], schweinefleisch: ['schwein'], rind: ['rind'], rindfleisch: ['rind'],
  geflügel: ['gefluegel'], fleisch: ['fleisch'], schafskäse: ['schafskaese'], schafkäse: ['schafskaese'], ziegenkäse: ['schafskaese'], käse: ['kaese'], scharf: ['scharf'], scharfes: ['scharf'], alkohol: ['alkohol'],
  hülsenfrüchte: ['huelse'], sellerie: ['sellerie'], senf: ['senf'], sesam: ['sesam'], oliven: ['olive'], olive: ['olive'],
  vegetarisch: ['fleisch', 'fisch', 'meeresfruechte'], vegetarier: ['fleisch', 'fisch', 'meeresfruechte'], vegan: ['fleisch', 'fisch', 'meeresfruechte', 'laktose', 'ei', 'kaese'],
};
// Freie Angaben („Nussallergie“, „glutenfrei“, „kein Schwein“) → Gruppen. Lieber zu viel sperren als zu wenig.
const ART = [
  [/erdn[uü]|peanut/, ['erdnuss', 'nuss']], [/nuss|nüss|nüß|nuß|schalenfr|mandel|cashew|pistaz|pekan|macadam|marzipan|nougat/, ['nuss']],
  [/la[ck]tose|milch|molke|[kc]asein|butter|sahne|rahm|jogh?urt|quark|schmand|whey|käse/, ['laktose']],
  [/gluten|weizen|zöliak|zoeliak|sprue|dinkel|roggen|gerste|hafer|getreide/, ['gluten']],
  [/(^|\s)ei(er)?(?=\s|-|$|allerg|unver|klar|gelb|weiß)|hühnerei|eigelb|eiklar|mayo/, ['ei']], [/so[jy]a|tofu|edamame/, ['soja']],
  [/tintenfisch|muschel|weichtier|[kc]alamar|auster/, ['meeresfruechte']], [/krebs|krust|schalentier|meeresfr|meerestier|garnel|shrimp|scampi|hummer/, ['meeresfruechte']], [/(?<!tinten)fisch/, ['fisch']],
  [/sellerie/, ['sellerie']], [/senf/, ['senf']], [/sesam|tahin/, ['sesam']], [/lupin/, ['lupine']], [/sulfit|schwefel/, ['sulfite']], [/tomate/, ['tomate']],
  [/halal|koscher|muslim/, ['schwein', 'alkohol', 'meeresfruechte']], [/schwein/, ['schwein']], [/rind/, ['rind']], [/geflügel|huhn|hähnchen|hühnchen|pute/, ['gefluegel']], [/rotes fleisch/, ['rind', 'schwein']],
  [/vegetar/, TERMS.vegetarisch], [/vegan/, TERMS.vegan], [/pes[ck]etar/, ['fleisch']], [/alkohol/, ['alkohol']], [/pilz/, ['pilz']],
];
const artMemo = new Map();
export function allergens(text) {
  const key = String(text || '').toLowerCase(); if (artMemo.has(key)) return artMemo.get(key);
  // Pflanzendrinks zählen nach ihrer Pflanze, Muskat-, Kokos- und Butternuss sind keine Nüsse
  const t = key.replace(/(hafer|soja|mandel|reis|kokos|dinkel|cashew)[- ]?(milch|drink|sahne|joghurt|cuisine)/g, '$1').replace(/muskatn[uü]ss|kokosn[uü]ss|butternut|butternuss/g, '');
  const g = [...new Set(ART.filter(([re]) => re.test(t)).flatMap(([, x]) => x))];
  artMemo.set(key, g); return g;
}
// Versteht Tellerpaar diese Angabe überhaupt? Sonst muss die App es sagen, statt still nichts zu tun.
export const knows = term => !!TERMS[clean(term)] || allergens(term).length > 0 || !!canon(term);
// Fertiges und Seltenes, das nicht in den Stammdaten steht → Allergengruppen. Nur für Zutatennamen und Texte.
const WARE = [
  [/mascarpone|ricotta|mozzarella|parmesan|pecorino|feta|gouda|cheddar|emmentaler|gruy|raclette|camembert|\bbrie\b|gorgonzola|burrata|halloumi|paneer|ghee|crème|creme fra|schmelz|topfen|skyr|kefir|ayran|tzatziki|raita|pudding|schokolade|vollmilch|b[ée]chamel|hollandaise|carbonara|risotto|eiscreme|kondens/, ['laktose']],
  [/sardell|sardine|anchov|hering|matjes|makrele|kabeljau|dorsch|lachs|thun|forelle|zander|karpfen|dorade|wolfsbarsch|scholle|heilbutt|surimi|kaviar|rogen|bonito|dashi|worcester|bouillabaisse|saibling|pangasius|tilapia|\baal\b/, ['fisch']],
  [/krabbe|garnele|languste|flusskrebs|surimi|tintenfisch|oktopus|pulpo|sepia|jakobsmus|venusmus|miesmus|schneck|austernso|belacan/, ['meeresfruechte']],
  [/sat[ée]|erdnu|gado|m[uü]sliriegel/, ['erdnuss', 'nuss']], [/mandel|walnu|haselnu|cashew|pistazi|pekan|paranu|macadamia|marzipan|nougat|nutella|nuss-nougat|dukkah|frangipane|amaretti|krokant|pesto|studentenfutter/, ['nuss']],
  [/seitan|ramen|udon|soba|panko|paniert|panier|semmelbrös|\bbrösel|(?<!reis|glas|konjak|zucchini)nudel|pasta|spaghetti|lasagne|tortellini|ravioli|maultasch|gnocchi|spätzle|couscous|bulgur|grünkern|emmer|einkorn|kamut|triticale|\bmalz|\bbier\b|weißbier|radler|brot|toast|semmel|brötchen|brez|baguette|ciabatta|croissant|zwieback|knäcke|cracker|keks|kuchen|waffel|pizza|flammkuchen|strudel|teig\b|filo|gyoza|wan ?tan|dumpling|burger(?!so[ßs]|[ -]bowl)|tortilla|wrap|pita|naan|mehl(?!ig)|grieß|müsli|porridge|soj[as]so|sojaso|teriyaki|hoisin|miso|austernso|schnitzel paniert|nuggets|cordon|frikadelle|bulette|fleischpflanz/, ['gluten']],
  [/aioli|remoulade|hollandaise|b[ée]arnaise|majo|mayo|tatar(e|so)|caesar|carbonara|baiser|meringue|omelett|spiegelei|pfannkuchen|kaiserschmarrn|crêpe|crepe|spätzle|eiernudel|eierlikör|biskuit|waffel|tiramisu|panade|quiche|frittata|frikadelle|bulette|fleischpflanz/, ['ei']],
  [/miso|tempeh|teriyaki|hoisin|natto|edamame|okara|sojaso|austernso|tamari|ponzu/, ['soja']], [/hummus|humus|halva|tahin|za.?atar|gomasio|furikake|everything bagel/, ['sesam']],
  [/suppengr|suppengem|bouillon|br[uü]he|fond\b|suppenwürf|worcester|w[uü]rzmischung|gem[uü]sesaft|waldorf/, ['sellerie']], [/worcester|vinaigrette|remoulade|w[uü]rzmischung|piccalilli/, ['senf']],
  [/rosine|sultanin|trockenobst|dörr|getrocknete apriko|\bwein\b|rotwein|sekt|balsam|champagn/, ['sulfite']], [/lupin/, ['lupine']],
  [/\bbier\b|\bwein\b|rotwein|sekt|likör|rum\b|cognac|brandy|wodka|whisk|sherry|portwein|sake|mirin|kirschwasser/, ['alkohol']],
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
export const packung = name => { const f = exact(name); return !f || f.groups.some(x => x[0] === '~') || ['dose', 'suess'].includes(f.cat) || /brot|semmel|breze|toast|wraps|teig|nudel|wurst|wiener|schinken|salami|speck|käse$|chorizo|soße|paste|pulver$/i.test(f.name) && f.cat !== 'gemuese'; };
// Allergie: Was die App nicht ganz sicher kennt, gilt als nicht erlaubt. → '' (geht), 'enthält' oder 'unklar'
export function risiko(term, name) {
  if (!clean(term)) return '';
  const pur = !exact(name) && variants(clean(String(name).replace(/[()]/g, ' '))).some(v => PUR.has(v));
  if (pur && !variants(clean(term)).some(v => variants(clean(name)).includes(v)) && !inhalt(name).some(x => allergens(term).includes(x))) return '';
  if (blocks(term, name, true)) return 'enthält';
  const g = [...(TERMS[clean(term)] || []), ...allergens(term)], f = exact(name);
  if (f) return ''; // vollständig geprüft in blocks
  const drin = inhalt(name); if (drin.some(x => g.includes(x))) return 'enthält';
  return 'unklar';
}
// Steht in Titel oder Schritten etwas, das in der Zutatenliste fehlt? → Allergie oder ''
export function imText(terms, texte, names) {
  const drin = new Set([...names.flatMap(n => [...(exact(n)?.groups || []).map(x => x.replace('~', '')), ...inhalt(n)])]), g = inhalt(texte.join(' . '));
  return terms.find(t => [...(TERMS[clean(t)] || []), ...allergens(t)].some(x => g.includes(x) && !drin.has(x))) || '';
}
// streng = Allergie oder Unverträglichkeit: ganze Gruppe sperren, auch was oft nur versteckt enthalten ist
export function blocks(term, name, streng = false) {
  const t = clean(term), f = canon(name);
  if (!t) return false;
  const tf = canon(term), g = streng ? [...new Set([...(TERMS[t] || []), ...allergens(term)])] : TERMS[t] || (tf ? null : allergens(term));
  if (g?.length) {
    if (f ? f.groups.some(x => g.includes(x) || (streng && x[0] === '~' && g.includes(x.slice(1)))) : allergens(name).some(x => g.includes(x)) || clean(name).split(' ').some(w => w.startsWith(t.slice(0, 5)))) return true;
    if (!streng || !tf) return false;
  }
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
