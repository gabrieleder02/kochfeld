// Zeichnet jedes Gericht von oben: Geschirr nach Art des Gerichts, belegt mit den echten Zutaten. Kein Bild, nur ein kleines SVG.
import { canon } from './foods.js';
const rand = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h += 0x6D2B79F5; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const n1 = v => Math.round(v * 10) / 10;
const E = (x, y, rx, ry, f, a = '') => `<ellipse cx="${n1(x)}" cy="${n1(y)}" rx="${rx}" ry="${ry}" fill="${f}" ${a}/>`;
const C = (x, y, r, f, a = '') => `<circle cx="${n1(x)}" cy="${n1(y)}" r="${r}" fill="${f}" ${a}/>`;
const B = (x, y, w, h, r, f, a = '') => `<rect x="${n1(x)}" y="${n1(y)}" width="${w}" height="${h}" rx="${r}" fill="${f}" ${a}/>`;
const P = (d, f, a = '') => `<path d="${d}" fill="${f}" ${a}/>`;
const L = (d, s, w, a = '') => `<path d="${d}" fill="none" stroke="${s}" stroke-width="${w}" stroke-linecap="round" ${a}/>`;

// Stücke, um den Nullpunkt gezeichnet
const strip = (c, d) => () => B(-6.5, -2.1, 13, 4.6, 2.3, d) + B(-6.5, -2.6, 13, 4.2, 2.1, c) + L('M-4 -1.2H2', '#fff', .8, 'opacity=".45"');
const disc = (c, rim, r = 4.6) => () => C(0, .7, r, rim) + C(0, 0, r - .5, c) + C(0, 0, r * .4, rim, 'opacity=".28"');
const dot = (c, d, r = 2) => () => C(0, .5, r, d) + C(0, 0, r - .15, c) + C(-r * .3, -r * .35, r * .28, '#fff', 'opacity=".6"');
const bean = (c, d) => () => P('M-3.4 .8C-3.6-2.2-.8-2.6 .2-1.500 1.200-2.600 3.800-1.800 3.400 .9 3 3.200-3 3.200-3.400 .8z', d) + P('M-3.100 .3C-3.200-2-.8-2.300 .2-1.200 1.200-2.300 3.300-1.600 3 .4 2.600 2.400-2.700 2.400-3.100 .3z', c);
const cube = (c, d, s = 5.6) => () => B(-s / 2, -s / 2 + .9, s, s, 1.1, d) + B(-s / 2, -s / 2, s, s, 1.1, c);
const crumb = (c, d) => () => P('M-3.6 0C-4-2.600-1.200-3.300 0-2.600 2-3.700 4-1.800 3.500 .3 3.900 2.700 1.200 3.500 0 2.700-1.700 3.700-3.900 2.200-3.600 0z', d) + P('M-2.800-.6C-3-2.300-1-2.700 0-2 1.600-2.800 3-1.400 2.600 0 2.600 1.300 1 1.900 0 1.300-1.200 2-2.700 1-2.800-.6z', c);
const floret = (c, d, st) => () => B(-1.5, 1, 3, 5.500, 1.2, st) + [[-3, 0], [3, 0], [0, -2.800], [-1.5, 1.2], [1.700, 1.300]].map(([x, y]) => C(x, y + .5, 2.900, d) + C(x, y, 2.500, c)).join('') + C(-1.200, -3, .7, '#fff', 'opacity=".35"');
const leaf = (c, d) => () => P('M0-7C5.500-4 5.500 3 0 7-5.500 3-5.500-4 0-7z', c) + L('M0-5V6M0-1L2.500-3M0 2L-2.500 0', d, .7);
const frill = (c, d) => () => P('M-8 1C-10-3-6-5-4.500-4-3-8 2-8 3-5 7-7 10-3 8 0 10 4 6 6 3.500 5 1 8-4 7-4.500 4.500-7 6-9.500 4-8 1z', c) + L('M-5 1C-1-1 2-1 6 0M-1-.5V-4M2-.5L3 3', d, .8);
const tomato = () => C(0, .7, 5, '#a8240f') + C(0, 0, 4.700, '#e2492c') + [0, 120, 240].map(a => E(0, -2.300, 1.100, 1.500, '#f7a07c', `transform="rotate(${a})"`)).join('');
const shroom = () => P('M-5.500 0C-5.500-6.500 5.500-6.500 5.500 0 5.500 1.500 2 1 1.700 1.500V5.500H-1.700V1.500C-2 1-5.500 1.500-5.500 0z', '#b08a63') + P('M-4.300-.5C-4-5 4-5 4.300-.5 3 .5 1 0 .9 1V4.500H-.9V1C-1 0-3 .5-4.300-.5z', '#efdfc6');
const egg = () => P('M-9 1C-10-5-4-9 1-8 7-9 10-3 9 2 9 8 3 9-1 8-6 9-9 6-9 1z', '#ddd3c2', 'transform="translate(0 .8)"') + P('M-9 1C-10-5-4-9 1-8 7-9 10-3 9 2 9 8 3 9-1 8-6 9-9 6-9 1z', '#fffdf7') + C(0, 0, 4, '#f0a11c') + C(-1.200, -1.300, 1, '#fff', 'opacity=".7"');
const halfEgg = () => E(0, .6, 5, 6.200, '#d9cdb8') + E(0, 0, 4.800, 6, '#fffdf6') + C(0, .8, 2.900, '#f2ab2a');
const shrimp = () => L('M4.500-3C-2-7-7 0-2 4', '#d8613a', 4.400) + L('M4.500-3C-2-7-7 0-2 4', '#f79a72', 3.200) + L('M-1.500-4.500L-.6-2M-4.500-1.500L-2-.5', '#d8613a', .7) + P('M-2 4L2 6 .5 2z', '#e2714a');
const ring = c => () => L('M-4 0A4 4 0 1 1 4 0 4 4 0 1 1-4 0', c, 1.200);
const wedge = (c, d) => () => P('M-7 2C-5-5 5-5 7 2 3 4.500-3 4.500-7 2z', d) + P('M-6.300 1C-4-4.300 4-4.300 6.300 1 3 3-3 3-6.300 1z', c);
const berry = () => [[-2, 0, '#7b2d6b'], [2.200, .5, '#c22c49'], [0, -2.500, '#3f4d92']].map(([x, y, c]) => C(x, y, 2.300, c) + C(x - .6, y - .7, .6, '#fff', 'opacity=".5"')).join('');
const slab = (c, d, hi) => () => P('M-15 2C-16-7-6-10 3-9 13-9 17-2 14 4 11 10-2 11-8 9-13 8-15 6-15 2z', d, 'transform="translate(0 1.300)"') + P('M-15 2C-16-7-6-10 3-9 13-9 17-2 14 4 11 10-2 11-8 9-13 8-15 6-15 2z', c) + hi;
const fish = (c, d, l) => slab(c, d, L('M-9-4Q-6 1-9 6M-3-6.500Q1 0-3 8M4-7Q8-1 4 7M10-5Q12-1 10 3', l, 1.100, 'opacity=".8"'));
const grill = (c, d) => slab(c, d, L('M-9-3L-3 7M-3-6.500L5 7M4-7L11 4', d, 1.500, 'opacity=".75"') + L('M-8-5Q0-9 8-6', '#fff', 1, 'opacity=".3"'));
const crumbed = slab('#d9973f', '#a5661f', [[-8, 0], [-2, -4], [4, 1], [9, -3], [-4, 5], [2, 6], [8, 4], [0, 0]].map(([x, y]) => C(x, y, 1, '#f3c77c')).join(''));
const ball = () => C(0, 1, 5.600, '#54290f') + C(0, 0, 5.300, '#8a4d28') + C(-1.700, -1.800, 1.400, '#c08657', 'opacity=".8"');
const saus = () => L('M-9 2Q0-4 9 1', '#7c2f17', 6.500) + L('M-9 1.300Q0-4.700 9 .3', '#b8542f', 5) + L('M-5-1L-4 1.500M0-3L.6-.5M5-2L5.300 .5', '#7c2f17', .9);
const cloud = c => () => P('M-7 2C-9-2-5-5-3-4-1-7 4-6 4-3.500 8-4 9 1 6 3 3 6-4 5.500-7 2z', c);

// Zutat → [Stück, wie groß es wirkt: g = Blickfang, m = mittel, k = klein gestreut]
const PIECE = [
  [/^Lachs|TK-Lachs/, fish('#f4875f', '#c75a35', '#ffd0b5'), 'g'], [/Räucherlachs/, cloud('#f58a5e'), 'm'], [/Seelachs|Forelle/, fish('#f3e3c4', '#c99f62', '#d9b981'), 'g'], [/Fischstäbchen/, strip('#e2a24a', '#a5661f'), 'm'], [/Garnelen/, shrimp, 'm'], [/Thunfisch/, crumb('#dcb7a0', '#a87a62'), 'm'],
  [/schnitzel/i, crumbed, 'g'], [/Rindersteak|Schweinefilet/, grill('#8b4a30', '#4d2415'), 'g'], [/Hähnchenschenkel/, grill('#c97f3a', '#7f4417'), 'g'], [/Hähnchen|Pute/, strip('#e6b06a', '#a96a2c'), 'm'], [/hack/i, crumb('#9a5a37', '#5f3017'), 'm'], [/gulasch/i, cube('#7e4028', '#472011', 7), 'm'],
  [/Wiener|Bratwurst/, saus, 'g'], [/Speck/, strip('#cf5a45', '#8d2c20'), 'k'], [/Schinken|Leberkäse/, strip('#f0a298', '#c46a62'), 'm'], [/^Eier$/, halfEgg, 'm'], [/Tofu/, cube('#f0dcb0', '#bd9552'), 'm'],
  [/Paprika$/, strip('#e23d28', '#a11f10'), 'm'], [/Kirschtomaten|^Tomaten$|Getrocknete/, tomato, 'm'], [/Brokkoli/, floret('#5fa03c', '#386b20', '#a9c777'), 'm'], [/Blumenkohl/, floret('#fbf3df', '#d8c79e', '#dfe3b4'), 'm'], [/Karotten/, disc('#f58a2a', '#c75f0c'), 'm'], [/Zucchini/, disc('#dbe6a0', '#4c7f2c', 5), 'm'], [/Gurke/, disc('#e0f0bb', '#4f8f3a', 5), 'm'], [/Aubergine/, disc('#e5d3a8', '#4a2350', 5.500), 'm'],
  [/Champignons|Pilze/, shroom, 'm'], [/Spinat/, leaf('#4d8a35', '#2f5f1d'), 'm'], [/Rucola/, leaf('#6ea63f', '#3f6f21'), 'm'], [/^Salat|Suppengrün/, frill('#8cc152', '#5c9130'), 'm'], [/Weißkraut|Sauerkraut|Lauch|Sellerie|Kohlrabi/, cloud('#dfe8b0'), 'm'], [/Rotkohl|Rote Bete/, cloud('#8d3a72'), 'm'], [/Rosenkohl/, disc('#a9cf69', '#5c9130', 4.800), 'm'],
  [/Mais/, dot('#ffd23c', '#d69b10', 1.900), 'k'], [/Erbsen|Edamame/, dot('#8cc63e', '#4f8420', 2.200), 'k'], [/Grüne Bohnen|Spargel|Zuckerschoten/, strip('#7db548', '#47791f'), 'm'], [/Avocado/, wedge('#cfdf7a', '#5f8a2c'), 'm'], [/Radieschen/, disc('#fff5f5', '#d92f56', 3.800), 'm'], [/Kürbis|Süßkartoffeln/, cube('#f39a35', '#bf6710', 6.500), 'm'], [/Rote Zwiebeln/, ring('#b0407f'), 'k'], [/Frühlingszwiebeln/, ring('#6fae3c'), 'k'], [/^Chili/, ring('#dc2a1c'), 'k'],
  [/Kichererbsen/, dot('#eccb86', '#b58a3f', 2.700), 'm'], [/Kidneybohnen/, bean('#9c2f2b', '#5e1512'), 'm'], [/Weiße Bohnen/, bean('#f6ead0', '#c9b382'), 'm'], [/Linsen/, dot('#c98644', '#8c5522', 1.700), 'k'],
  [/Mozzarella|Camembert/, cloud('#fffaf0'), 'm'], [/Feta|Halloumi/, cube('#fffaf0', '#dccfb4', 5), 'm'], [/^Oliven$|Kapern/, ring('#46512a'), 'k'], [/Essiggurken/, disc('#c5d06a', '#76852a', 3.600), 'k'],
  [/Beeren|Kirschen|Zwetschgen/, berry, 'm'], [/Bananen/, disc('#fff0ae', '#e6c44e', 5), 'm'], [/Äpfel|Birnen/, wedge('#fff2c4', '#d2452f'), 'm'], [/Ananas|Mango/, wedge('#ffd44d', '#e09a14'), 'm'], [/Nüsse/, bean('#c98f55', '#85532a'), 'k'], [/Rosinen/, dot('#5b3344', '#3a1d29', 1.700), 'k'], [/Schokolade/, cube('#5a3220', '#38190d', 3.600), 'k'],
];
const HERB = /Petersilie|Schnittlauch|Basilikum|Minze|Koriander|Kräuter|Oregano/;
const put = (f, x, y, a, s = 1) => `<g transform="translate(${n1(x)} ${n1(y)}) rotate(${Math.round(a)}) scale(${s})">${f()}</g>`;
// Punkte in Kreis (oder Rechteck) mit Abstand, von außen nach innen gemischt
function spots(R, n, rad, gap, cx = 50, cy = 50, box) {
  const out = [];
  for (let t = 0; t < 700 && out.length < n; t++) { const a = R() * 6.283, d = Math.sqrt(R()) * rad, x = box ? cx + (R() - .5) * 2 * box[0] : cx + Math.cos(a) * d, y = box ? cy + (R() - .5) * 2 * box[1] : cy + Math.sin(a) * d; const g = gap * (1 - t / 1100); if (out.every(o => (o[0] - x) ** 2 + (o[1] - y) ** 2 > g * g)) out.push([x, y]); }
  return out;
}
const BASES = {
  spaghetti: (R, c = '#f5cf73', d = '#d19c35') => { let s = C(50, 50, 29, d, 'opacity=".75"'); for (let i = 0; i < 34; i++) { const a = R() * 360, r = 7 + R() * 20, w = 60 + R() * 170; const p = t => `${n1(50 + Math.cos(t) * r)} ${n1(50 + Math.sin(t) * r)}`, q = a / 57.3; s += L(`M${p(q)}A${n1(r)} ${n1(r)} 0 ${w > 180 ? 1 : 0} 1 ${p(q + w / 57.3)}`, i % 3 ? c : d, 2.300); } return s; },
  penne: R => C(50, 50, 28, '#d9a544', 'opacity=".6"') + spots(R, 34, 28, 7.500).map(([x, y]) => put(() => B(-5.500, -1.900, 11, 5, 1.600, '#cf9a38') + B(-5.500, -2.500, 11, 4.700, 1.600, '#f8d680') + E(5, -.2, 1, 1.900, '#c18d2d'), x, y, R() * 360)).join(''),
  reis: R => C(50, 50, 29, '#e9dfc8') + C(50, 49, 27.500, '#f8f2e3') + spots(R, 90, 27, 4).map(([x, y]) => put(() => B(-2, -.8, 4, 1.700, .8, '#fffdf7', 'stroke="#ddd0b2" stroke-width=".4"'), x, y, R() * 360)).join(''),
  korn: R => C(50, 50, 29, '#d2a558') + spots(R, 120, 28, 3.600).map(([x, y]) => C(x, y, 1.500, R() > .5 ? '#f0cd86' : '#e3b768')).join(''),
  kartoffel: R => spots(R, 15, 26, 11).map(([x, y]) => put(wedge('#f8d779', '#c48a2a'), x, y, R() * 360, 1.150)).join(''),
  pommes: R => spots(R, 24, 26, 8).map(([x, y]) => put(() => B(-8, -1.500, 16, 4, .8, '#c98d25') + B(-8, -2, 16, 3.600, .8, '#fbd261'), x, y, R() * 360)).join(''),
  gnocchi: R => C(50, 50, 27, '#dcb873', 'opacity=".5"') + spots(R, 22, 27, 9.500).map(([x, y]) => put(() => E(0, .8, 5.200, 3.800, '#cda55a') + E(0, 0, 5, 3.500, '#fbe7b5') + L('M-2.500-2V2M0-2.600V2.600M2.500-2V2', '#dfbd78', .7), x, y, R() * 360)).join(''),
  knoedel: () => [[38, 42], [60, 40], [50, 60]].map(([x, y]) => C(x, y + 1.500, 11.500, '#c9ab70') + C(x, y, 11, '#f6e6bd') + E(x - 3, y - 4, 3, 2, '#fff', 'opacity=".6"')).join(''),
  brei: () => C(50, 51, 28, '#d9b75f') + C(50, 50, 27, '#fae29a') + L('M32 48Q40 38 50 46T68 46M34 58Q44 50 52 58T66 58', '#e3c06a', 1.800),
  gruen: R => C(50, 50, 28, '#6ea03e') + spots(R, 13, 25, 11).map(([x, y], i) => put(i % 3 ? frill('#93c95a', '#5e9632') : frill('#74b044', '#467c22'), x, y, R() * 360, 1.200)).join(''),
};
function pickBase(names, T, t) {
  const has = re => names.some(n => re.test(n));
  if (has(/Spaghetti|Bandnudeln|Mie|Reisnudeln/) || /zucchininudel/i.test(t)) return /zucchininudel/i.test(t) ? R => BASES.spaghetti(R, '#b9d878', '#6d9a3a') : has(/Reisnudeln/) ? R => BASES.spaghetti(R, '#f7efdc', '#d3c5a0') : BASES.spaghetti;
  if (has(/^Nudeln|Vollkornnudeln|Tortellini|Spätzle/)) return BASES.penne; if (has(/Gnocchi|Schupf/)) return BASES.gnocchi;
  if (has(/knödel/i)) return BASES.knoedel; if (/brei|püree|stampf|polenta/i.test(t)) return BASES.brei;
  if (has(/^(?!.*(essig|nudel|papier|wein|flocken)).*reis/i) || /blumenkohlreis/i.test(t)) return BASES.reis; if (has(/Bulgur|Couscous|Quinoa/)) return BASES.korn;
  if (has(/Pommes/) || /pommes/i.test(t)) return BASES.pommes; if (has(/Kartoffeln/)) return BASES.kartoffel;
  return T.includes('salat') || has(/^Salat/) ? BASES.gruen : null;
}
// Handkorrekturen für bekannte Gerichte: was man auf dem fertigen Teller nicht sieht (ohne) und was dazugehört (dazu)
const braun = strip('#c98a4a', '#7f4c1c'), klecks = c => cloud(c), roest = ring('#a9601c'), kaese = cloud('#fbdc85'), brot = () => B(-9, -6, 18, 13, 3, '#a5661f') + B(-9, -7, 18, 13, 3, '#f0c98a') + B(-6.500, -4.500, 13, 8, 2, '#fbe3a0');
const nudel = () => L('M-6 0Q-3-4 0 0T6 0', '#d9a544', 2.800) + L('M-6-.3Q-3-4.300 0-.3T6-.3', '#f8d680', 2);
const schote = () => P('M-13 1C-14-9-5-11 0-9 5-11 14-9 13 1 12 11 4 12 0 11-4 12-12 11-13 1z', '#a11f10') + P('M-12 0C-13-8-5-10 0-8 5-10 13-8 12 0 11 9 4 10 0 9-4 10-11 9-12 0z', '#e23d28') + E(0, 1, 8.500, 6.500, '#8a4d28') + [[-4, -1], [2, 2], [4, -2], [-1, 4]].map(([x, y]) => C(x, y, 1.500, '#fff6e0')).join('') + E(0, -1, 5, 3, '#fbdc85', 'opacity=".85"');
const taco = () => P('M-16 6A16 16 0 0 1 16 6z', '#b87b34', 'transform="translate(0 3)"') + frill('#8cc152', '#5c9130')().replace(/^/, '<g transform="translate(-6 -6)">') + '</g>' + frill('#8cc152', '#5c9130')().replace(/^/, '<g transform="translate(7 -6)">') + '</g>' + [[-9, -6, '#e2492c'], [-3, -9, '#ffd23c'], [3, -10, '#9a5a37'], [9, -6, '#e2492c'], [0, -7, '#9a5a37'], [6, -8, '#ffd23c'], [-6, -9, '#9a5a37']].map(([x, y, c]) => C(x, y, 2.300, c)).join('') + P('M-16 8A16 15 0 0 1 16 8Q0 11-16 8z', '#f2c56c') + L('M-11 5A12 10 0 0 1 8-1', '#fff', 1, 'opacity=".4"');
const ecke = () => P('M-15 9Q0 15 15 9L1-13Q0-14-1-13z', '#a9702c', 'transform="translate(0 2)"') + P('M-15 9Q0 15 15 9L1-13Q0-14-1-13z', '#f0c98a') + P('M-13.500 8.500Q0 14 13.500 8.500L12 6Q0 11-12 6z', '#ffc93f') + [[-4, 3], [4, 0], [0, -5], [7, 5]].map(([x, y]) => E(x, y, 2, 1.200, '#b87b34', 'opacity=".7"')).join('');
const fetzen = () => [[-9, -3, 20], [2, -8, 80], [10, 1, 140], [-3, 5, 10], [7, 10, 60], [-10, 9, 100]].map(([x, y, a]) => put(() => crumb('#edbb67', '#b8752c')(), x, y, a, 1.700)).join('') + [[-5, -1], [5, 4], [1, 12]].map(([x, y]) => C(x, y, 1.500, '#5b3344')).join('') + [[-8, -6], [3, -9], [9, 3], [-2, 6]].map(([x, y]) => C(x, y, .9, '#fff')).join('');
const knolle = () => C(0, 1.500, 13, '#d8b77c') + C(0, 0, 12.500, '#fbeecb') + E(-4, -5, 4, 2.500, '#fff', 'opacity=".7"') + [[2, 2], [5, -3], [-3, 4], [0, -2], [-7, 1]].map(([x, y]) => C(x, y, .8, '#3a1d29')).join('');
const SO = {
  'kaiserschmarrn-mit-apfelmus': { stueck: fetzen, dip: '#f3dc8a' }, 'dampfnudeln-mit-zwetschgen': { stueck: knolle, dip: '#7b2d6b' }, 'pellkartoffeln-mit-kraeuterquark': { ohne: /Zwiebel/, dip: '#fffdf6' },
  'spaghetti-carbonara': { ohne: /Eier/, dazu: [[kaese, 'k']] }, 'kaesespaetzle-mit-roestzwiebeln': { ohne: /Salat/, dazu: [[kaese, 'm'], [roest, 'k']] }, 'flammkuchen': { ohne: /Salat/, dazu: [[ring('#c98aa8'), 'k']] },
  'gebratener-reis-mit-ei-und-gemuese': { ohne: /Eier/, dazu: [[klecks('#fbd35c'), 'm']], nass: 0 }, 'teriyaki-haehnchen-mit-reis': { nass: 0, ohne: /Hähnchen/, dazu: [[braun, 'm']] }, 'haehnchen-suess-sauer': { ton: ['#c93a1c', '#ee7a3a'] }, 'erdnuss-nudeln-mit-tofu': { ton: ['#b9762f', '#dba052'] }, 'bibimbap': { nass: 0, ei: 1 },
  'gyros-mit-tzatziki-und-ofenkartoffeln': { ohne: /schnitzel|Zwiebel/i, dazu: [[braun, 'm'], [braun, 'm']], dip: '#fffdf6' }, 'currywurst-mit-ofenpommes': { ohne: /kraut/i, dip: '#d8431f' }, 'schweizer-wurstsalat-mit-brot': { ohne: /^Salat/ , dazu: [[strip('#f8d679', '#cda03a'), 'm']] },
  'tomatensuppe-mit-kaesetoast': { ohne: /Schinken/, dazu: [[brot, 'g']] }, 'kuerbissuppe-mit-knusperbrot': { ohne: /Kürbis|Karotten|Kartoffel/, dazu: [[cube('#e0a04c', '#a5661f', 5), 'm']] }, 'huehnersuppe-mit-nudeln': { ohne: /Suppengrün/, dazu: [[nudel, 'm'], [disc('#f58a2a', '#c75f0c'), 'm']] },
  'hummus-mit-gemuesesticks': { ton: ['#d8bd88', '#f0dcae'], ohne: /Gurke|Karotten/, dazu: [[strip('#f58a2a', '#c75f0c'), 'm'], [strip('#9bcb62', '#4f8f3a'), 'm']] }, 'gefuellte-paprika-mit-hack-und-reis': { stueck: schote }, 'beef-tacos': { stueck: taco }, 'haehnchen-quesadillas': { stueck: ecke },
  'schnitzel-mit-kartoffelsalat': { ohne: /Eier/ }, 'jaegerschnitzel-mit-spaetzle': { ohne: /Eier/ }, 'ramen-mit-ei-und-haehnchen': { ton: ['#9a5a24', '#d99b52'], dazu: [[nudel, 'm']] },
};
const cache = new Map();
export function art(r) {
  const id = r.key + r.title; if (cache.has(id)) return cache.get(id);
  const R = rand(r.title), T = r.tags || [], t = r.title, ing = r.ings.map(i => ({ n: canon(i.name)?.name || i.name, g: i.g })), names = ing.map(i => i.n), has = re => names.some(n => re.test(n));
  const tops = []; for (const i of ing) { const p = PIECE.find(([re]) => re.test(i.n)); if (p && i.g >= (i.n === 'Eier' ? 45 : 6)) tops.push({ f: /hack/i.test(i.n) && /bällchen|pflanzerl|köfte|cevap|frikadelle|polpette/i.test(t) ? ball : p[1], k: p[2], g: i.g, n: i.n }); }
  const so = SO[r.key] || {}; if (so.ohne) for (let i = tops.length; i--;) if (so.ohne.test(tops[i].n)) tops.splice(i, 1);
  for (const [f, k] of so.dazu || []) tops.push({ f, k, g: 90, n: '+' });
  const herb = has(HERB) || has(/Frühlings/);
  const sauce = so.ton || (/tomat|bolognese|chili|shakshuka|arrabb|pizza|gulasch/i.test(t) || has(/Passierte|Dosentomaten/) ? ['#c93a1c', '#e8603a'] : has(/Curry|Kurkuma/) && has(/Kokosmilch|Joghurt|Sahne/) ? ['#dc9522', '#f3bd4b'] : has(/Spinat/) && /rahm|suppe/i.test(t) ? ['#6c9440', '#9cbf63'] : /kürbis|karotten|süßkartoffel/i.test(t) ? ['#e07a1a', '#f6a243'] : has(/Rote Linsen/) ? ['#d98631', '#f0ab57'] : has(/Sahne|Schmand|Frischkäse|Kokosmilch|Milch/) ? ['#e2c993', '#f8e8c2'] : has(/Sojasoße/) ? ['#5c2f14', '#8a5027'] : ['#b9762f', '#dba052']);
  let s = '', dishes = '', rad = 27, gap = 10.500, box, n = 15, cx = 50, cy = 50;
  const plate = () => C(50, 53, 45, '#10211c', 'opacity=".16"') + C(50, 50, 45, '#fbfdfa') + C(50, 50, 45, 'none', 'stroke="#cfdad0" stroke-width="1"') + C(50, 50, 34.500, '#e9efe9') + C(50, 51, 33.5, '#f8fbf7');
  const bowl = (c, in1, in2) => C(50, 53, 44, '#10211c', 'opacity=".18"') + C(50, 50, 44, c) + C(50, 50, 38.500, '#0002') + C(50, 51, 37, in1) + C(50, 52, 34.500, in2);
  const BOWL = ['#2f6f73', '#c8553d', '#3f5a8a', '#6b7f45', '#8a5a7a'][Math.floor(R() * 5)];
  const scatter = (list, m) => {
    const big = list.filter(x => x.k === 'g').slice(0, 1), mid = list.filter(x => x.k === 'm').sort((a, b) => b.g - a.g).slice(0, 4), sm = list.filter(x => x.k === 'k').slice(0, 2);
    const pts = spots(R, m, rad, gap, cx, cy, box); let o = '';
    if (mid.length) pts.forEach(([x, y], i) => { o += put(mid[i % mid.length].f, x, y, R() * 360, 1.100); });
    if (sm.length) spots(R, 16, rad, 6, cx, cy, box).forEach(([x, y], i) => { o += put(sm[i % sm.length].f, x, y, R() * 360); });
    if (big.length) o += put(big[0].f, cx + 3, cy + 2, -18 + R() * 20, box ? 1.150 : 1.300);
    if (herb) o += spots(R, 16, rad, 6, cx, cy, box).map(([x, y]) => E(x, y, 1.500, .8, R() > .5 ? '#3f7f2b' : '#66a63f', `transform="rotate(${Math.round(R() * 180)} ${n1(x)} ${n1(y)})"`)).join('');
    return o;
  };
  const fr = T.includes('fr') || T.includes('sn');
  if (so.stueck) {
    s = plate() + [[32, 38, -14], [68, 40, 12], [50, 67, 3]].map(([x, y, a]) => put(so.stueck, x, y, a, 1.150)).join('') + (herb ? spots(R, 12, 34, 9).map(([x, y]) => E(x, y, 1.500, .8, '#3f7f2b')).join('') : '') + (so.dip ? put(cloud(so.dip), 50, 46, 15, 1.300) : '');
  } else if (/shake|lassi/i.test(t)) {
    const c = has(/Mango/) ? ['#f4a72c', '#ffcf62'] : has(/Beeren/) ? ['#a83a6d', '#d96c9b'] : ['#c9a05c', '#ecd09a'];
    s = E(50, 92, 24, 4, '#10211c', 'opacity=".18"') + P('M27 18H73L67 88Q66 92 62 92H38Q34 92 33 88z', '#fff', 'opacity=".75"') + P('M30 28H70L65 85Q64 88 61 88H39Q36 88 35 85z', c[0]) + E(50, 28, 20, 5, c[1]) + L('M58 30L66 5', '#c9431c', 3.500) + L('M37 38L40 78', '#fff', 3, 'opacity=".45"') + tops.filter(x => x.k === 'm').slice(0, 1).map(x => put(x.f, 42, 26, 10, 1.300) + put(x.f, 53, 25, 60, 1.100)).join('');
  } else if (/pizza|flammkuchen|lahmacun|quiche|strudel|calzone|mini-quesadilla/i.test(t)) {
    const red = !/flamm|quiche|strudel|quesadilla/i.test(t); rad = 30; gap = 11; n = 17;
    s = C(50, 53, 45, '#10211c', 'opacity=".18"') + C(50, 50, 45, '#b9783a') + C(50, 49, 43.500, '#e9b869') + C(50, 50, 36.500, red ? '#cf4524' : '#f5e3b8') + (has(/Käse|Mozzarella|Emmentaler|Gouda/) ? spots(R, 12, 32, 13).map(([x, y]) => put(cloud('#fbdc85'), x, y, R() * 360, 1.250)).join('') : '') + scatter(tops, n) + L('M50 6V94M12 28L88 72M12 72L88 28', '#8a4f1e', .7, 'opacity=".35"');
  } else if (!/bowl|salat$|taco-salat/i.test(t) && (T.includes('wraps') || /wrap|taco|döner$|quesadilla|burrito|dürüm/i.test(t))) {
    cx = 0; cy = 0; rad = 10; gap = 6.500; n = 7; const half = () => `<g>${E(0, 15, 15, 5, '#10211c', 'opacity=".12"')}${P('M-15-6V22Q-15 30 0 30T15 22V-6z', '#e3b572')}${P('M-15-6V22Q-15 30-4 29.800V-6z', '#f2d09a')}${[[-9, 8], [5, 14], [-3, 20], [9, 5]].map(([x, y]) => E(x, y, 2.300, 1.400, '#b87b34', 'opacity=".7"')).join('')}${E(0, -6, 15, 10, '#dba65c')}${E(0, -6, 13, 8.300, '#7da548')}<g transform="translate(0 -6) scale(1 .7)">${scatter(tops.map(x => ({ ...x, k: x.k === 'g' ? 'm' : x.k, f: x.k === 'g' ? strip('#e9a06a', '#a9602c') : x.f })), n)}</g></g>`;
    s = plate() + `<g transform="translate(35 44) rotate(-16)">${half()}</g><g transform="translate(66 47) rotate(14)">${half()}</g>`;
  } else if (/burger|sandwich|sloppy/i.test(t) && !/bowl/i.test(t)) {
    s = plate() + E(50, 80, 27, 4, '#10211c', 'opacity=".15"') + P('M22 66H78Q79 79 68 80H32Q21 79 22 66z', '#d48f3e') + B(20, 58, 60, 10, 5, has(/fleisch|hack/i) ? '#6f3a20' : '#c78445') + P('M20 57H80L72 63 64 58 56 64 47 58 38 63 30 58z', '#ffc93f') + B(23, 51, 54, 6, 3, '#e2492c') + P('M17 51Q23 44 29 50T41 50 53 50 65 50 77 49L84 51Q80 56 74 53T62 54 50 54 38 54 26 54 17 51z', '#83bd4c') + P('M21 47Q21 20 50 20T79 47Q79 49 76 49H24Q21 49 21 47z', '#e0a04c') + P('M27 38Q32 25 50 24', 'none', 'stroke="#f7cf8f" stroke-width="2.500" stroke-linecap="round"') + [[40, 31], [50, 27], [60, 31], [46, 37], [57, 38], [67, 39], [34, 40]].map(([x, y]) => E(x, y, 1.800, 1.100, '#fff1cc')).join('');
  } else if (/pfannkuchen|pancake|schmarrn|palatschinken|french toast|dampfnudel/i.test(t)) {
    rad = 15; gap = 8.500; n = 8;
    s = plate() + [6, 3, 0].map(y => C(50, 50 + y, 27, '#b8752c') + C(50, 48.500 + y, 26.500, '#edbb67')).join('') + C(50, 48, 21, '#dd9f48') + spots(R, 9, 18, 9).map(([x, y]) => C(x, y - 2, 2, '#c47f2d', 'opacity=".55"')).join('') + (cy = 47, scatter(tops.filter(x => x.n !== 'Eier'), n));
  } else if (!T.includes('suppe') && /toast|brot mit|brot |bruschetta|^semmel mit/i.test(t + ' ') && !/mit brot|und brot|vollkornbrot|bauernbrot mit schinken/i.test(t) || /bauernbrot/i.test(t)) {
    cx = 0; cy = 0; rad = 11; gap = 8; n = 7; const egg1 = has(/^Eier/), sl = i => `${P('M-15-10Q-19-20-6-20H6Q19-20 15-10V16Q15 20 11 20H-11Q-15 20-15 16z', '#8f5422', 'transform="translate(0 1.800)"')}${P('M-15-10Q-19-20-6-20H6Q19-20 15-10V16Q15 20 11 20H-11Q-15 20-15 16z', '#c98540')}${P('M-12.500-10Q-15-17.500-5-17.500H5Q15-17.500 12.500-10V14.500Q12.500 17.500 10 17.500H-10Q-12.500 17.500-12.500 14.500z', has(/Käse|Hüttenkäse|Frischkäse|Mozzarella/) ? '#fbe3a0' : '#f3d19c')}${scatter(tops.filter(x => x.n !== 'Eier').map(x => ({ ...x, k: x.k === 'g' ? 'm' : x.k, f: x.k === 'g' ? strip('#e9a06a', '#a9602c') : x.f })), n)}${egg1 ? put(egg, 0, i ? 3 : -2, i * 70, .95) : ''}`;
    s = plate() + `<g transform="translate(33 50) rotate(-9)">${sl(0)}</g><g transform="translate(67 51) rotate(8)">${sl(1)}</g>`;
  } else if (/omelett|rührei/i.test(t)) {
    s = plate() + (/rührei/i.test(t) ? spots(R, 16, 24, 9).map(([x, y]) => put(cloud(R() > .5 ? '#fbd35c' : '#f4bf3a'), x, y, R() * 360, 1.250)).join('') : P('M20 52C18 32 36 22 52 23 70 22 82 36 80 52 79 68 64 78 48 77 32 77 21 68 20 52z', '#d99a26') + P('M22 50C21 33 37 25 52 25 68 25 79 37 78 50 77 65 63 74 48 74 34 74 23 65 22 50z', '#fcd35f') + L('M30 42Q48 32 68 42M30 58Q46 68 66 60', '#eab23d', 1.500)); rad = 21; n = 10; s += scatter(tops.filter(x => x.n !== 'Eier'), n);
  } else if (T.includes('auflauf') || /auflauf|gratin|lasagne|moussaka|gefüllte|ofen-hafer/i.test(t)) {
    box = [32, 21]; gap = 11.500; n = 14;
    s = B(4, 21, 92, 62, 15, '#10211c', 'opacity=".17"') + B(0, 42, 100, 16, 6, BOWL) + B(5, 17, 90, 62, 14, BOWL) + B(10, 22, 80, 52, 10, '#0003') + B(11, 24, 78, 50, 9, sauce[0]) + spots(R, 20, 0, 12, 50, 49, [35, 21]).map(([x, y], i) => put(cloud(i % 3 ? '#fbd77c' : '#eeb850'), x, y, R() * 360, 1.500)).join('') + (cy = 49, scatter(tops.filter(x => x.n !== 'Eier'), n)) + spots(R, 12, 0, 9, 50, 49, [34, 20]).map(([x, y]) => C(x, y, 1.500, '#a9601c', 'opacity=".55"')).join('');
  } else if (fr && has(/Haferflocken|Müsli|Skyr|quark|oghurt|Hüttenkäse|Grieß|Milchreis/) && !/dip|stick|brot|wrap|muffin/i.test(t) || /milchreis|grießbrei/i.test(t)) {
    const c = has(/Kakao|Schoko/) ? ['#7a4a30', '#9a6444'] : has(/Haferflocken/) ? ['#e3cda3', '#f3e4c3'] : ['#efe8dc', '#fffdf8']; rad = 24; n = 11;
    s = bowl(BOWL, ...c) + L('M26 56Q36 44 50 52T76 48M30 66Q44 58 56 65T72 60', c[0], 2.200) + (has(/Haferflocken/) ? spots(R, 34, 32, 5.500).map(([x, y]) => E(x, y, 1.700, 1.200, '#d1ae71')).join('') : '') + scatter(tops, n);
  } else if (T.includes('suppe') || T.includes('curry') || /eintopf|chili|suppe|shakshuka|gulasch|ragout|dal|topf|dip|hummus/i.test(t)) {
    const b = /knödel|spätzle/i.test(t) ? null : has(/Reis/) && !/risotto/i.test(t); rad = 27; n = 17;
    s = bowl(BOWL, ...sauce) + L('M24 46Q34 36 46 42M58 66Q68 66 74 56', '#fff', 1.500, 'opacity=".28"');
    if (b) { s += `<g transform="translate(9 6) scale(.62)">${BASES.reis(R)}</g>`; cx = 57; cy = 61; rad = 18; n = 11; gap = 10; }
    s += /shakshuka/i.test(t) ? scatter(tops.filter(x => x.n !== 'Eier'), 9) + [[38, 40], [62, 44], [48, 65]].map(([x, y]) => put(egg, x, y, R() * 360, 1.050)).join('') : scatter(tops, n);
  } else {
    const base = pickBase(names, T, t), b2 = T.includes('bowl'); dishes = b2 ? bowl(BOWL, '#efe6d6', '#fffaf0') : plate();
    const big = tops.some(x => x.k === 'g'), wet = has(/Passierte|Dosentomaten|Sahne|Schmand|Frischkäse|Kokosmilch|Sojasoße|Pesto/);
    if (base) s += base(R);
    if (base && wet && so.nass !== 0 && base !== BASES.gruen) { const c = has(/Pesto/) ? ['#5d8a2f', '#8cb550'] : sauce; s += `<g transform="translate(50 50) scale(${big ? 1.900 : 2.300})">${put(cloud(c[0]), 0, .5, 20)}${put(cloud(c[1]), 0, -.3, 20, .85)}</g>`; }
    const pot = t2 => !(base === BASES.kartoffel || base === BASES.pommes) || !/Kartoffeln/.test(t2.n);
    n = !base ? 18 : base === BASES.gruen ? 13 : 11; rad = base ? 25 : 28; s += scatter(tops.filter(pot), n);
    if (so.dip) s += put(cloud('#10211c22'), 66, 64, 15, 1.500) + put(cloud(so.dip), 65, 62.500, 15, 1.500);
    if (so.ei) s += put(egg, 50, 48, 20, 1.300);
    if (!tops.length) s += scatter([{ f: cloud('#fbd77c'), k: 'm', g: 1 }], 6);
  }
  if (dishes) s = `${dishes}${E(50, 53, 33, 32, '#10211c', 'opacity=".04"')}<g transform="translate(-9.500 -9.500) scale(1.190)">${s}</g>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${s}</svg>`; cache.set(id, svg); return svg;
}
// Als Bild eingebunden, damit lange Listen flüssig bleiben
export const artImg = r => `<img class="art" alt="" decoding="async" src="data:image/svg+xml,${encodeURIComponent(art(r))}">`;
