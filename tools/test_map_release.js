const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const languages = ['ja', 'zh', 'en', 'ko', 'hi', 'es', 'fr', 'vi', 'id', 'th'];
const page = code => code === 'ja' ? 'README.md' : 'docs/README.' + code + '.md';

test('GitHub project pages link every language to the corresponding classroom demo', () => {
  for (const lang of languages) {
    const file = page(lang);
    const md = read(file);
    const demo = 'https://hanbinglei.github.io/KyudaiCampusMap/?lang=' + lang;
    assert.ok(md.includes('](' + demo + ')'), file);
    assert.ok(md.includes('](' + demo + '&q=2304)'), file);
    const links = new Set();
    for (const [, target] of md.matchAll(/\]\(([^)]+)\)/g)) {
      if (/^https?:/.test(target)) continue;
      const f = path.resolve(root, path.dirname(file), target);
      assert.ok(fs.existsSync(f), file + ' -> ' + target);
      links.add(f);
    }
    for (const to of languages) {
      if (to !== lang) assert.ok(links.has(path.resolve(root, page(to))), lang + ' -> ' + to);
    }
  }
});

test('the published offline file embeds current credits and full Leaflet terms', () => {
  const html = read('dist/kyudaimap-offline.html').replace(/\r\n/g, '\n');
  const credits = read('js/map-credits.js').replace(/\r\n/g, '\n').trim();
  assert.ok(html.includes(credits));
  assert.ok(credits.includes(JSON.stringify(read('LICENSES/Leaflet.txt').replace(/\r\n/g, '\n').trim())));
  assert.ok(html.includes('https://www.openstreetmap.org/copyright'));
});

test('GitHub Star is visible with the legend collapsed and in every localized introduction', () => {
  const html = read('index.html');
  assert.ok(html.includes('legend.append(star)'));
  assert.ok(!html.includes("legend.querySelector('#legend-body').append(star)"));
  assert.ok(html.includes('if(star.contains(event.target))return;'));
  for (const code of languages) {
    const intro = read(page(code)).split('## ')[0];
    assert.match(intro, /⭐ .*GitHub.*Star|⭐ .*Star.*GitHub/, code);
    assert.ok(intro.includes('](https://github.com/hanbinglei/KyudaiCampusMap)'), code);
  }
});
