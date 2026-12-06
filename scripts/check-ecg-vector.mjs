#!/usr/bin/env node
// Dependency-free checks for the bilingual ECG Vector pages.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const origin = 'https://nakano-lab.github.io';
const store = 'https://apps.apple.com/app/ecg-vector/id6798066790';
const updated = '2026-12-06';
const read = file => fs.readFile(path.join(root, file), 'utf8');
const fileFor = pathname => pathname.slice(1) + (pathname.endsWith('/') ? 'index.html' : '');
let references = 0;

for (const language of ['ja', 'en']) {
  const base = '/' + language + '/apps/ecg-vector/';
  const home = await read(language + '/index.html');
  const homeCard = [...home.matchAll(/<a class="app-card reveal"[^>]*>[\s\S]*?<\/a>/g)].map(match => match[0]).find(card => card.includes('href="' + base + '"'));
  assert(homeCard?.includes(language === 'ja' ? 'App Storeで配信中' : 'Available on the App Store'), 'Home release status missing');
  assert(homeCard.includes('190') && homeCard.includes('33'), 'Home introduction is missing the practice counts');
  assert(!/プレビュー|\bpreview\b|\bupcoming\b/i.test(homeCard), 'Unreleased home copy remains');
  for (const suffix of ['', 'support/', 'privacy/']) {
    const url = base + suffix;
    const file = fileFor(url);
    const html = await read(file);
    assert(!/プレビュー|次回アップデート|\bpreview\b|\bupcoming\b/i.test(html), 'Unreleased copy remains: ' + file);
    assert(html.includes('<html lang="' + language + '">'), 'Wrong language: ' + file);
    assert(html.includes('rel="canonical" href="' + origin + url + '"'), 'Wrong canonical: ' + file);
    for (const lang of ['ja', 'en']) {
      assert(html.includes('hreflang="' + lang + '" href="' + origin + '/' + lang + '/apps/ecg-vector/' + suffix + '"'), 'Wrong hreflang: ' + file);
    }
    assert(html.includes("gtag('config', 'G-WGG0H4V0H0')"), 'Analytics tag missing: ' + file);
    assert.equal((html.match(/<h1\b/g) ?? []).length, 1, 'Expected one h1: ' + file);
    const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
    assert.equal(new Set(ids).size, ids.length, 'Duplicate anchor: ' + file);
    for (const [, attribute, raw] of html.matchAll(/\b(href|src)="([^"]+)"/g)) {
      const target = new URL(raw.replaceAll('&amp;', '&'), origin + url);
      if (target.hostname === 'apps.apple.com') {
        assert.equal(target.href, store, 'Unexpected App Store link: ' + file);
      }
      if (target.origin !== origin) continue;
      const destination = fileFor(target.pathname);
      await fs.access(path.join(root, destination));
      if (attribute === 'href' && target.hash && destination.endsWith('.html')) {
        const page = destination === file ? html : await read(destination);
        assert(page.includes('id="' + decodeURIComponent(target.hash.slice(1)) + '"'), 'Missing anchor: ' + raw);
      }
      references++;
    }
    for (const [, attributes] of html.matchAll(/<img\b([^>]+)>/g)) {
      assert(/\balt="[^"]*"/.test(attributes), 'Missing image alt: ' + file);
      assert(/\bwidth="\d+"/.test(attributes) && /\bheight="\d+"/.test(attributes), 'Missing image dimensions: ' + file);
    }
    if (!suffix) {
      assert.equal((html.match(/class="feature reveal"/g) ?? []).length, 6, 'Expected six workspaces');
      assert.equal((html.match(/<figure\b/g) ?? []).length, 7, 'Expected seven real screenshots');
      assert(html.includes('Six workspaces') && html.includes('2D') && html.includes('Luo–Rudy I'), 'Missing updated content');
      assert(html.includes(language === 'ja' ? 'App Storeで配信中です。' : 'Available on the App Store for'), 'Release notice missing');
      assert(ids.includes('exam-practice') && html.includes('href="' + base + 'support/#exam-practice"'), 'Exam Practice section or guide missing');
      assert(html.includes(language === 'ja' ? '基礎33問' : '33 basic questions'), 'Free ECG Practice count missing');
      assert(html.includes(language === 'ja' ? '全190問' : 'all 190'), 'Pro ECG Practice count missing');
      assert(!html.includes('Four workspaces') && !html.includes('Education &amp; privacy'), 'Outdated section remains');
      const expectedScreens = ['mac-simulation', 'mac-action-potential', 'ipad-breakdown', 'ipad-ion-ecg', 'ipad-ecg-practice', 'iphone-twelve-leads', 'iphone-cardiac-rhythm'];
      for (const screen of expectedScreens) assert(html.includes('/assets/images/ecg-vector/' + language + '/' + screen + '.jpg'), 'Missing screen: ' + screen);
    } else if (suffix === 'support/') {
      for (const id of ['cell', 'rhythm', 'reading', 'display', 'exam-practice', 'pro']) assert(ids.includes(id), 'Missing support topic: ' + id);
      assert(html.includes('8%') && html.includes('2D'), 'Support does not match current UI');
      assert(html.includes(language === 'ja' ? '基礎33問は無料' : '33 basic questions are free'), 'Practice tier details missing');
      assert(html.includes(language === 'ja' ? '復習リスト' : 'review list'), 'Review instructions missing');
      assert(html.includes(language === 'ja' ? '波形を計測' : 'Measure the waveform'), 'Measurement instructions missing');
      assert(html.includes(language === 'ja' ? '問題に戻る' : 'Return to question'), 'Lab return instructions missing');
      assert.equal(html.includes('日本の資格試験'), language === 'ja', 'Japanese exam list should be documented in Japanese');
      assert(!/Each local arrow|微小双極子と心起電力|slight twisting|小さなねじれ|sinus tachycardia, and the higher|発熱例は洞性頻脈/.test(html), 'Outdated explanation remains');
      assert(html.includes('mailto:nakano.prog@gmail.com'), 'Support email missing');
    }
  }
}

const sitemap = await read('sitemap.xml');
for (const language of ['ja', 'en']) for (const suffix of ['', 'support/', 'privacy/']) {
  const target = origin + '/' + language + '/apps/ecg-vector/' + suffix;
  assert(sitemap.includes('<loc>' + target + '</loc>'), 'Missing sitemap URL');
  if (suffix !== 'privacy/') assert(sitemap.includes('<loc>' + target + '</loc><lastmod>' + updated + '</lastmod>'), 'Stale sitemap date');
}
for (const language of ['ja', 'en']) {
  const homeMarker = '<loc>' + origin + '/' + language + '/</loc>';
  const homeIndex = sitemap.indexOf(homeMarker);
  assert(homeIndex >= 0, 'Missing home sitemap URL');
  const homeEntry = sitemap.slice(homeIndex, sitemap.indexOf('</url>', homeIndex));
  const lastmod = homeEntry.match(/<lastmod>(\d{4}-\d{2}-\d{2})<\/lastmod>/)?.[1];
  assert(lastmod && lastmod >= updated, 'Stale home sitemap date');
}
console.log('PASS: bilingual ECG Vector and ECG Practice, seven screenshots per language, support/privacy, App Store links, sitemap, and ' + references + ' internal references.');
