import test from 'node:test';
import assert from 'node:assert/strict';
import { feedURL, parseFeed, fetchNews } from '../server/news.mjs';
import handler from '../server/api.mjs';
import { filterArticles, jokes, copyText } from '../public/data.js';
const now = Date.parse('2026-12-08T12:00:00Z');
const item = (
  title,
  date = 'Tue, 08 Dec 2026 10:00:00 GMT',
  link = 'https://news.google.com/rss/articles/one',
) =>
  `<item><title>${title}</title><link>${link}</link><pubDate>${date}</pubDate><source url="https://example.com">Polskie źródło</source></item>`;
const feed = (items) => `<rss><channel>${items}</channel></rss>`;
test('RSS: polskie znaki, źródło, kolejność i duplikaty', () => {
  const result = parseFeed(
    feed(
      item('Zażółć &amp; gęślą - Polskie źródło') +
        item('Duplikat') +
        item('Nowszy', 'Tue, 08 Dec 2026 11:00:00 GMT', 'https://news.google.com/rss/articles/two'),
    ),
    'world',
    now,
  );
  assert.equal(result.length, 2);
  assert.equal(result[0].title, 'Nowszy');
  assert.equal(result[1].title, 'Zażółć & gęślą');
  assert.equal(result[1].source, 'Polskie źródło');
});
test('RSS: odrzucanie dat przyszłych, starych i niebezpiecznych linków', () => {
  const result = parseFeed(
    feed(
      item('Stary', 'Tue, 01 Dec 2020 10:00:00 GMT') +
        item('Przyszły', 'Tue, 15 Dec 2026 10:00:00 GMT') +
        item('Link', undefined, 'javascript:alert(1)') +
        item('Brak daty', 'nie data'),
    ),
    'world',
    now,
  );
  assert.deepEqual(result, []);
});
test('RSS: odrzucanie encji, błędnego i zbyt dużego XML', () => {
  for (const xml of ['<!DOCTYPE x><rss/>', '<!ENTITY x "a">', '<rss>', 'x'.repeat(2000001)])
    assert.throws(() => parseFeed(xml, 'world', now));
});
test('Sieć: użytkownik nie może zmienić hosta ani wstrzyknąć parametrów URL', () => {
  const urls = feedURL('technology', 'https://127.0.0.1/?x=1&hl=en').map(([, u]) => u.hostname);
  assert.ok(urls.length > 4);
  assert.ok(
    urls.every((h) =>
      [
        'www.rmf24.pl',
        'www.polsatnews.pl',
        'antyweb.pl',
        'spidersweb.pl',
        'sport.interia.pl',
        'biznes.interia.pl',
        'zdrowie.interia.pl',
        'motoryzacja.interia.pl',
      ].includes(h),
    ),
  );
  assert.deepEqual(
    feedURL('culture').map(([, u]) => u.href),
    ['https://www.rmf24.pl/kultura/feed'],
  );
  assert.throws(() => feedURL('constructor'));
  assert.throws(() => feedURL('world', 'x'.repeat(121)));
  assert.throws(() => feedURL('world', 'x\ny'));
});
test('Pobieranie odrzuca zbyt duże odpowiedzi', async () => {
  await assert.rejects(
    fetchNews('culture', '', async () => new Response('x'.repeat(2000001))),
    /niedostępne/,
  );
});
test('Przekierowania tylko do HTTPS i hostów z listy kanałów', async () => {
  let calls = 0;
  const ok = await fetchNews('culture', '', async () =>
    ++calls === 1
      ? new Response(null, { status: 302, headers: { location: 'https://www.rmf24.pl/inny/feed' } })
      : new Response('<rss><channel/></rss>'),
  );
  assert.deepEqual(ok.articles, []);
  assert.equal(calls, 2);
  for (const location of [
    'https://127.0.0.1/rss/x',
    'https://www.rmf24.pl.evil.test/feed',
    'http://www.rmf24.pl/feed',
    'https://name:pass@www.rmf24.pl/feed',
  ])
    await assert.rejects(
      fetchNews('culture', '', async () => new Response(null, { status: 302, headers: { location } })),
      /niedostępne/,
    );
});
test('Kategoria łączy źródła, zachowuje nazwę wydawcy, a awaria jednego nie psuje reszty', async () => {
  const rss = (title, link, date) =>
    '<rss><channel><item><title>' +
    title +
    '</title><link>' +
    link +
    '</link><pubDate>' +
    date +
    '</pubDate></item></channel></rss>';
  const fresh = new Date(Date.now() - 3600000).toUTCString(),
    fresher = new Date(Date.now() - 1800000).toUTCString();
  const result = await fetchNews('world', '', async (url) =>
    url.hostname === 'www.rmf24.pl'
      ? new Response(rss('Z RMF', 'https://www.rmf24.pl/a', fresh))
      : url.hostname === 'www.polsatnews.pl'
        ? new Response(rss('Z Polsatu', 'https://www.polsatnews.pl/b', fresher))
        : new Response('', { status: 503 }),
  );
  assert.deepEqual(
    result.articles.map((a) => [a.title, a.source]),
    [
      ['Z Polsatu', 'Polsat News'],
      ['Z RMF', 'RMF24'],
    ],
  );
  await assert.rejects(
    fetchNews('world', '', async () => new Response('', { status: 503 })),
    /HTTP 503/,
  );
});
test('Wyszukiwanie przeszukuje wszystkie kanały, ignoruje wielkość liter i polskie znaki', async () => {
  const rss =
    '<rss><channel><item><title>Łódź i żółty teatr</title><link>https://www.rmf24.pl/x</link><pubDate>' +
    new Date().toUTCString() +
    '</pubDate></item><item><title>Inny temat</title><link>https://www.rmf24.pl/y</link><pubDate>' +
    new Date().toUTCString() +
    '</pubDate></item></channel></rss>';
  const result = await fetchNews('world', 'LODZ zolty', async () => new Response(rss));
  assert.equal(result.category, 'search');
  assert.equal(result.articles.length, 1);
  assert.equal(result.articles[0].title, 'Łódź i żółty teatr');
});
test('API: metoda i błędne zapytania bez żądań do sieci', async () => {
  assert.equal(
    (await handler(new Request('https://app.test/.netlify/functions/news', { method: 'POST' }))).status,
    405,
  );
  assert.equal(
    (await handler(new Request('https://app.test/.netlify/functions/news?category=bad'))).status,
    400,
  );
  assert.equal(
    (await handler(new Request('https://app.test/.netlify/functions/news?q=' + 'a'.repeat(121)))).status,
    400,
  );
});
test('Wyszukiwanie ignoruje wielkość liter i polskie znaki', () => {
  const data = [{ title: 'Łódź i żółty teatr', source: 'Źródło', category: 'culture' }];
  assert.equal(filterArticles(data, 'lodz ZOLTY', 'culture').length, 1);
  assert.equal(filterArticles(data, 'lodz', 'sport').length, 0);
  assert.ok(filterArticles(jokes, 'drukarce', 'humor').length);
});
test('Kopiowanie zawiera źródło i link, humor nie udaje wiadomości', () => {
  const text = copyText({
    title: 'Tytuł',
    source: 'Źródło',
    url: 'https://example.com',
    publishedAt: new Date(now).toISOString(),
  });
  assert.match(text, /Tytuł\nŹródło/);
  assert.match(text, /https:\/\/example.com/);
  assert.match(copyText(jokes[0]), /Humor autorski/);
});
