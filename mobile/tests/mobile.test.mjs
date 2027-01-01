import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { backStep, NavStack, parentOf } from '../src/nav.ts';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url));

test('back follows history and leaves at the root', () => {
  assert.deepEqual(backStep([''], false), { kind: 'exit' });
  assert.deepEqual(backStep(['#/book/a', '#/'], true), { kind: 'exit' });
  assert.deepEqual(backStep(['', '#/book/a', '#/read/a?c=1'], true), { kind: 'history' });
  assert.deepEqual(backStep(['', '#/words', '#/review'], true), { kind: 'replace', to: '/' });
  assert.deepEqual(backStep(['#/read/a'], false), { kind: 'replace', to: '/book/a' });
  assert.equal(parentOf('#/studio/new'), '/studio');
});

test('back does not loop between a book and its reader', () => {
  assert.deepEqual(backStep(['', '#/book/a', '#/read/a', '#/book/a'], true), { kind: 'replace', to: '/' });
  assert.deepEqual(backStep(['', '#/read/a', '#/check/a/0'], true), { kind: 'replace', to: '/book/a' });
  const nav = new NavStack('');
  for (const h of ['#/book/a', '#/read/a', '#/check/a/0']) nav.moved(h);
  nav.expect('replace');
  nav.moved('#/book/a');
  assert.deepEqual(nav.stack, ['', '#/book/a']);
  nav.expect('back');
  nav.moved('');
  assert.deepEqual(nav.stack, ['']);
});

test('native projects keep their identifiers and versions', () => {
  const { version, build } = JSON.parse(read('version.json'));
  const pbx = read('ios/App/App.xcodeproj/project.pbxproj').toString();
  assert.match(pbx, /PRODUCT_BUNDLE_IDENTIFIER = app\.aprovan\.lahilo;/);
  assert.ok(pbx.includes(`MARKETING_VERSION = ${version};`));
  assert.ok(pbx.includes(`CURRENT_PROJECT_VERSION = ${build};`));
  assert.match(read('android/app/build.gradle').toString(), /applicationId "com\.aprovan\.lahilo"/);
  assert.ok(build > 7);
  assert.equal(JSON.parse(read('capacitor.config.json')).server, undefined);
});

test('store listing fits store limits', () => {
  const l = JSON.parse(read('store/listing.json'));
  const max = (v, n) => assert.ok(v.length > 0 && v.length <= n, `${v.slice(0, 40)} is ${v.length}/${n}`);
  max(l.name, 30);
  max(l.description, 4000);
  max(l.whatsNew, 500);
  max(l.appStore.subtitle, 30);
  max(l.appStore.promotionalText, 170);
  max(l.appStore.keywords, 100);
  max(l.googlePlay.shortDescription, 80);
  const size = (f) => {
    const b = read(`store/${f}`);
    return [b.readUInt32BE(16), b.readUInt32BE(20), b[25]];
  };
  assert.deepEqual(size('icon-1024.png'), [1024, 1024, 2]);
  assert.deepEqual(size('feature-graphic.png'), [1024, 500, 2]);
  assert.deepEqual(size('icon-512.png'), [512, 512, 6]);
});
