// Lebensmittelsicherheit: eine Regel, eine amtliche Quelle, angewendet auf jedes Gericht (App und Rezeptseiten).
import { canon } from './foods.js';
const BFR = 'https://www.bfr.bund.de/';
export const QUELLEN = {
  roh: ['BfR: Fragen und Antworten zum Schutz vor Lebensmittelinfektionen im Privathaushalt', BFR + 'de/fragen_und_antworten_zum_schutz_vor_lebensmittelinfektionen_im_privathaushalt-193687.html'],
  fleisch: ['Verbraucherzentrale: Hygiene in der Küche', 'https://www.verbraucherzentrale.de/wissen/lebensmittel/lebensmittelproduktion/hygiene-in-der-kueche-lebensmittel-sicher-zubereiten-8338'],
  raeucher: ['BfR: Listerien in geräuchertem Fisch', BFR + 'en/press-release/invisible-threat-listeria-in-smoked-fish/'],
  honig: ['BfR: Fragen und Antworten zum Botulismus', BFR + 'de/selten__aber_vermeidbar__fragen_und_antworten_zum_botulismus-70355.html'],
  nuss: ['BfR: Erstickungsgefahr von Kleinkindern durch Nüsse', BFR + 'presseinformation/erstickungsgefahr-von-kleinkindern-durch-nuesse/'],
  bohnen: ['BfR: Bohnen nur gegart genießen', BFR + 'en/press-release/only-enjoy-cooked-beans/'],
  reste: ['BfR: Vorkochen für mehrere Tage', BFR + 'presseinformation/vorkochen-fuer-mehrere-tage'],
  tau: ['BfR: Geflügel sicher zubereiten', BFR + 'presseinformation/mehr-salmonellen-infektionen-in-europa-hygieneregeln-helfen-gefluegel-sicher-zuzubereiten/'],
  reis: ['BfR: Schutz vor Erkrankungen durch bakterielle Toxine', BFR + 'cm/350/verbrauchertipps-schutz-vor-lebensmittelbedingten-erkrankungen-durch-bakterielle-toxine.pdf'],
};
const RISIKO = 'Schwangere, kleine Kinder, ältere und kranke Menschen';
const gar = /geflügel|hähnchen|huhn|pute|hack|schwein|bratwurst|leber/i;
// → [{ k, t }] für ein Rezept: nur, was wirklich zutrifft
export function hinweise(r) {
  const n = r.ings.map(i => i.name), hat = re => n.some(x => re.test(x)), txt = r.steps.join(' '), fisch = n.some(x => canon(x)?.groups.includes('fisch') || canon(x)?.groups.includes('meeresfruechte')), h = [], ja = (k, t) => h.push({ k, t });
  if (hat(gar) && !r.ings.every(i => !gar.test(i.name) || /dose/i.test(i.name))) ja('fleisch', 'Geflügel, Hackfleisch und Schwein ganz durchgaren: mindestens 70 °C im Kern, zwei Minuten lang. Brett und Messer danach heiß spülen.');
  else if (fisch && !hat(/^Räucherlachs$|^Thunfisch Dose$/)) ja('fleisch', 'Fisch und Garnelen ganz durchgaren, bis nichts mehr glasig ist: 70 °C im Kern, zwei Minuten lang.');
  if (hat(/^Rindersteak$/) && !/geschmort|schmor/i.test(txt)) ja('roh', `Rosa gebratenes Steak ist nichts für ${RISIKO}. Für sie ganz durchbraten.`);
  if (hat(/^Eier$/) && /halb roh|carbonara|spiegelei|wachsweich|pochier|rührei|omelett|stocken|weich gekocht|7 min|6 min/i.test(txt + r.title)) ja('roh', `Weiches Ei ist nichts für ${RISIKO}. Für sie muss Eiweiß und Eigelb fest sein.`);
  if (hat(/^Räucherlachs$/)) ja('raeucher', `Räucherlachs ist nichts für ${RISIKO}, außer er wird ganz durcherhitzt.`);
  if (hat(/^Salami$|^Chorizo$/) && !/chorizo[^.]*brat/i.test(txt)) ja('roh', `Rohwurst wie Salami ist nichts für ${RISIKO}, außer sie wird ganz durcherhitzt.`);
  if (hat(/^Grüne Bohnen$/)) ja('bohnen', 'Grüne Bohnen nie roh essen. Erst Kochen macht das Phasin darin unschädlich. Kochwasser weggießen.');
  if (hat(/^Honig$/)) ja('honig', 'Honig nicht für Babys im ersten Lebensjahr.');
  if (hat(/^Nüsse$/)) ja('nuss', 'Nüsse für Kinder unter 4 Jahren fein mahlen oder weglassen. Stücke können in die Atemwege geraten.');
  if (hat(/^Weißwein$/)) ja('roh', 'Beim Kochen verfliegt nicht der ganze Alkohol. Für Kinder und Schwangere Brühe statt Wein nehmen.');
  if (r.keep > 0) ja(hat(/reis$/i) ? 'reis' : 'reste', `Reste schnell in flachen Dosen abkühlen, kalt stellen und in höchstens ${r.keep === 1 ? 'einem Tag' : r.keep + ' Tagen'} essen${hat(/reis$/i) ? '. Reis nie warm stehen lassen' : ''}. Beim Aufwärmen überall richtig heiß machen (70 °C).`);
  return h;
}
