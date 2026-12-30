import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const dist = path.resolve('dist');
const sitemap = fs.readFileSync(path.join(dist, 'sitemap.xml'), 'utf8');
const urls = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]);
assert.equal(urls.length, 16);
assert.equal(new Set(urls).size, urls.length);
const decode = s => s.replaceAll('&amp;', '&').replaceAll('&quot;', '"')
  .replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&#x27;', "'");
for (const url of urls) {
  const route = new URL(url).pathname;
  const html = fs.readFileSync(path.join(dist, route, 'index.html'), 'utf8');
  assert.ok(html.includes(`rel="canonical" href="${url}"`), route);
  assert.equal([...html.matchAll(/<h1(?:\s|>)/g)].length, 1, route);
  const nodes = [...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)]
    .flatMap(m => { const value = JSON.parse(m[1]); return value['@graph'] ?? [value]; });
  const faq = nodes.filter(n => n['@type'] === 'FAQPage');
  assert.equal(faq.length, route.includes('/blog/') ? 0 : 1, route);
  const body = decode(html.split('<div id="root">')[1].replace(/<[^>]+>/g, ''));
  for (const node of faq) for (const q of node.mainEntity) {
    assert.ok(body.includes(q.name), route + ': question');
    assert.ok(body.includes(q.acceptedAnswer.text), route + ': answer');
  }
  const business = nodes.find(n => n['@type'] === 'LocalBusiness');
  assert.ok(business.sameAs.includes('https://www.youtube.com/@automacara'), route);
}
console.log('SEO regression: 16/16 pages passed.');
