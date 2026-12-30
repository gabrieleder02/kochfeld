import { test } from 'node:test'; import assert from 'node:assert'; import { execFileSync } from 'node:child_process';
import w, { ziel, wecken } from '../src/worker.js';
test('Alte Adressen behalten Seite und Anhang, die neue bleibt', () => {
  assert.equal(ziel('https://alt.workers.dev/rezepte/lasagne?x=1', 'neu.de'), 'https://neu.de/rezepte/lasagne?x=1');
  assert.equal(ziel('https://www.neu.de/', 'neu.de'), 'https://neu.de/'); assert.equal(ziel('https://neu.de/plus', 'neu.de'), ''); assert.equal(ziel('https://alt.workers.dev/', ''), '');
});
test('Ohne Domain liefert der Worker die Datei', async () => assert.equal(await w.fetch({ url: 'https://a.b/x' }, { ASSETS: { fetch: r => r.url } }), 'https://a.b/x'));
test('Wecken probiert es dreimal und meldet dann einen Fehler', async () => {
  let n = 0; assert.equal(await wecken(async () => ({ status: ++n < 3 ? 503 : 401 })), 401); assert.equal(n, 3); await assert.rejects(wecken(async () => ({ status: 500 })));
});
test('Domain-Umzug findet alle Stellen', () => assert.match(execFileSync('node', ['tools/domain.mjs', 'beispiel-domain.de', '--test'], { encoding: 'utf8' }), /beispiel-domain/));
