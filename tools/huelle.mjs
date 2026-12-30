// Gemeinsamer Rahmen aller öffentlichen Seiten (Rezepte, Impressum, Datenschutz, Hilfe, 404)
import { readFileSync } from 'node:fs';
export const WEB = readFileSync('public/js/native.js', 'utf8').match(/WEB = '(.+?)'/)[1];
export const e = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const cut = s => s.length <= 158 ? s : s.slice(0, 155).replace(/\s\S*$/, '') + ' …';
export const huelle = ({ title, desc = '', url, body, ld, index = true, legal = true, img = '/icons/teilen.png' }) => `<!DOCTYPE html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${e(title)}</title>${desc ? `<meta name="description" content="${e(cut(desc))}">` : ''}${index ? `<link rel="canonical" href="${WEB}${url}">
<meta property="og:title" content="${e(title)}"><meta property="og:description" content="${e(cut(desc))}"><meta property="og:url" content="${WEB}${url}"><meta property="og:image" content="${WEB}${img}"><meta property="og:locale" content="de_DE"><meta property="og:site_name" content="Tellerpaar"><meta name="twitter:card" content="summary_large_image">` : '<meta name="robots" content="noindex, noarchive, nosnippet">'}
<meta name="theme-color" content="#eef2ec" media="(prefers-color-scheme: light)"><meta name="theme-color" content="#10211c" media="(prefers-color-scheme: dark)">
<link rel="icon" href="/icons/icon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/icons/icon-180.png"><link rel="preload" href="/fonts/sofia-sans-condensed.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/fonts/sofia-sans.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/css/app.css"><link rel="stylesheet" href="/css/seite.css"><script type="module" src="/js/seite.js"></script>${ld ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` : ''}</head>
<body class="seite"><a class="skip" href="#inhalt">Zum Inhalt</a><header class="kopfz"><div><a class="logo" href="/"><img src="/icons/icon.svg" width="30" height="30" alt="">Tellerpaar</a><a href="/rezepte/">Rezepte</a><a class="btn" href="/">App öffnen</a></div></header>
<main id="inhalt">${body}</main>
<footer class="fuss"><div><p><b>Einmal kochen, zwei Ziele.</b>Tellerpaar rechnet die Portion für jeden am Tisch.</p><nav aria-label="Fußzeile"><a href="/rezepte/">Alle Rezepte</a><a href="/zwei-ziele">Zwei Ziele</a><a href="/was-koche-ich-heute">Was koche ich heute?</a><a href="/wochenplan">Wochenplan</a><a href="/gemeinsam-ohne-gluten-laktose">Ohne Gluten und Laktose</a><a href="/plus">Plus und Preise</a>${legal ? '<a href="/hilfe">Hilfe</a><a href="/datenschutz">Datenschutz</a><a href="/nutzung">Nutzungsbedingungen</a><a href="/impressum">Impressum</a><a href="/kuendigen">Verträge hier kündigen</a><a href="/widerruf">Vertrag widerrufen</a>' : ''}</nav></div></footer></body></html>
`;
