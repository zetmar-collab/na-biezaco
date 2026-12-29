import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { once } from 'node:events';
import assert from 'node:assert/strict';
const dir = process.env.UI_DIR || 'dist';
const server = createServer(async (req, res) => {
  const u = new URL(req.url, 'http://localhost'),
    file = u.pathname === '/' ? '/index.html' : u.pathname;
  if (file === '/.netlify/functions/news') {
    const category = u.searchParams.get('category'),
      source = category === 'sport' ? 'Interia Sport' : 'RMF24';
    const item = {
      title: 'Nowe informacje o rynku AI w Polsce',
      category,
      source,
      url: 'https://example.org/a',
      id: 'https://example.org/a',
      publishedAt: new Date().toISOString(),
    };
    const articles = ['world', 'sport'].includes(category) ? [item] : [];
    if (category === 'world')
      articles.push({
        ...item,
        id: 'https://example.org/b',
        url: 'https://example.org/b',
        source: 'Polsat News',
        title: 'Nowe informacje o rynku AI w Polsce dziś',
      });
    res.setHeader('content-type', 'application/json');
    return res.end(
      JSON.stringify({
        articles,
        sources: [{ name: source, ok: true, at: new Date().toISOString() }],
        fetchedAt: new Date().toISOString(),
      }),
    );
  }
  try {
    if (!/^\/[\w.-]+$/.test(file)) throw Error();
    const data = await readFile(dir + file);
    res.setHeader(
      'content-type',
      {
        html: 'text/html; charset=utf-8',
        js: 'text/javascript',
        css: 'text/css',
        webmanifest: 'application/manifest+json',
      }[file.split('.').pop()] || 'image/png',
    );
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end();
  }
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
let b;
try {
  b = await chromium.launch({ channel: process.env.BROWSER || 'msedge' });
  const p = await b.newPage(),
    errors = [];
  p.setDefaultTimeout(4500);
  p.on('pageerror', (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  await p.addInitScript(() => {
    if (!sessionStorage.started) {
      localStorage.setItem('nb.feeds', JSON.stringify({ world: { articles: [null] } }));
      sessionStorage.started = '1';
    }
  });
  await p.goto('http://127.0.0.1:' + server.address().port + '/');
  await p.waitForSelector('.card');
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  for (const width of [1440, 1280, 1024, 768, 390, 320]) {
    await p.setViewportSize({ width, height: 900 });
    const save = p.locator('.cardtop .iconbutton').first();
    await save.click();
    assert.equal(await save.getAttribute('aria-pressed'), 'true');
    assert.equal(await save.evaluate((el) => document.activeElement === el), true);
    assert.equal(
      await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      true,
      'overflow ' + width,
    );
    await save.click();
  }
  await p.setViewportSize({ width: 390, height: 820 });
  await p.click('#categories [data-id=sport]');
  assert.equal(await p.locator('.card').count(), 1);
  await p.click('.cardtop .iconbutton');
  await p.click('#categories [data-id=humor]');
  await p.click('#saved');
  assert.ok(await p.isEnabled('#sort'));
  await p.click('#custom');
  await p.fill('#terms', 'AI');
  await p.check('#group');
  await p.click('#prefs button[type=submit]');
  await p.click('#watch');
  assert.equal(await p.locator('.card').count(), 1);
  await p.click('summary');
  await p.click('.readtoggle');
  await p.click('#unread');
  assert.equal(await p.locator('.card').count(), 1);
  await p.click('#unread');
  await p.click('#watch');
  await p.fill('#search', 'AI');
  await p.click('#websearch');
  await p.waitForFunction(() => document.querySelector('#sectionkicker').textContent.includes('RSS'));
  await p.fill('#search', '');
  await p.click('#health');
  await p.click('#reports button:first-of-type');
  await p.waitForSelector('#reports button:enabled');
  await p.click('#sources [data-close]');
  await p.click('#custom');
  const downloading = p.waitForEvent('download');
  await p.click('#export');
  const download = await downloading;
  p.once('dialog', (d) => d.accept());
  await p.setInputFiles('#file', await download.path());
  await p.waitForSelector('#settings', { state: 'hidden' });
  await p.context().setOffline(true);
  await p.reload();
  await p.waitForSelector('.card');
  assert.match(await p.innerText('#status'), /Offline/);
  assert.match(await p.getAttribute('#saved', 'aria-label'), /1/);

  await p.evaluate(() =>
    localStorage.setItem(
      'nb.saved',
      JSON.stringify(
        Array.from({ length: 200 }, (_, i) => ({
          id: 'https://example.org/' + i,
          url: 'https://example.org/' + i,
          category: 'sport',
          title: 'Artykuł ' + i,
          source: 'RMF24',
          publishedAt: new Date().toISOString(),
        })),
      ),
    ),
  );
  await p.reload();
  await p.waitForSelector('.card');
  await p.locator('.cardtop .iconbutton').first().focus();
  await p.keyboard.press('Enter');
  assert.match(await p.innerText('#toast'), /200/);
  assert.equal(
    await p.evaluate(() => JSON.parse(localStorage.getItem('nb.saved'))[199].title),
    'Artykuł 199',
  );
  await p.evaluate(() => {
    window.spoken = [];
    speechSynthesis.speak = (u) => {
      window.spoken.push(u.lang);
      u.onend();
    };
  });
  await p.click('#listen');
  assert.equal(await p.evaluate(() => window.spoken[0]), 'pl-PL');
  assert.deepEqual(errors, []);
  console.log(
    'Edge OK: 6 szerokości, fokus, kategorie, zakładki, filtry, grupy, RSS, źródła, eksport/import, offline',
  );
} finally {
  await b?.close();
  server.close();
}
