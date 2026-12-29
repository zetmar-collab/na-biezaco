import test from 'node:test';
import assert from 'node:assert/strict';
import { createECDH, randomBytes } from 'node:crypto';
import { fetchNews } from '../server/news.mjs';
import {
  backup,
  clean,
  collect,
  edition,
  groupStories,
  mergeFeed,
  preferences,
  quiet,
  warsaw,
  watches,
} from '../public/model.js';
import { notify, validSubscription } from '../cloudflare/push.mjs';
import worker from '../cloudflare/worker.mjs';
const now = Date.now();
const article = (i, title = 'Tekst') => ({
  id: 'https://example.org/' + i,
  url: 'https://example.org/' + i,
  category: 'world',
  title,
  source: 'RMF24',
  publishedAt: new Date(now - i * 60000).toISOString(),
});
const rss = (items) =>
  new Response(
    '<rss><channel>' +
      items
        .map(
          (a) =>
            '<item><title>' +
            a.title +
            '</title><link>' +
            a.url +
            '</link><pubDate>' +
            a.publishedAt +
            '</pubDate></item>',
        )
        .join('') +
      '</channel></rss>',
  );
test('Wyszukiwanie znajduje 61. wpis i korzysta z bufora kanałów', async () => {
  let calls = 0;
  const cache = new Map(),
    storage = {
      async get(k) {
        return cache.get(k);
      },
      async put(k, v) {
        cache.set(k, v);
      },
    };
  const fetcher = async () => {
    calls++;
    return rss(Array.from({ length: 61 }, (_, i) => article(i, i === 60 ? 'Unikat' : 'Inny')));
  };
  const result = await fetchNews('world', 'unikat', fetcher, storage);
  assert.equal(result.articles.length, 1);
  const count = calls;
  await fetchNews('world', 'inny', fetcher, storage);
  assert.equal(calls, count);
});
test('Awaria jednego źródła zachowuje jego ostatnią wiadomość', async () => {
  const partial = await fetchNews('world', '', async (url) =>
    url.hostname.includes('rmf') ? new Response('', { status: 503 }) : rss([article(2)]),
  );
  assert.equal(partial.sources[0].ok, false);
  assert.equal(mergeFeed({ articles: [article(1)] }, partial).articles.length, 2);
});
test('AI filtruje tytuły technologiczne', async () => {
  const data = await fetchNews('ai', '', async () =>
    rss([article(1, 'Sztuczna inteligencja'), article(2, 'Fotografia')]),
  );
  assert.equal(data.articles.length, 1);
  assert.equal(data.articles[0].category, 'ai');
});
test('Złe rekordy nie blokują startu ani nie trafiają do importu', () => {
  const items = [
    null,
    {},
    article(1),
    { ...article(2), source: null },
    { ...article(3), url: 'http://example.org', id: 'http://example.org' },
  ];
  assert.deepEqual(clean(items), [article(1)]);
  assert.throws(() => backup({ version: 2, saved: items, preferences: {}, read: [] }));
  assert.throws(() =>
    backup({
      version: 2,
      saved: Array.from({ length: 201 }, (_, i) => article(i)),
      preferences: {},
      read: [],
    }),
  );
});
test('Filtry działów, kolejność i wspólny link', () => {
  const feeds = {
    world: { articles: [article(1)] },
    sport: { articles: [{ ...article(1), category: 'sport' }] },
  };
  assert.equal(collect(feeds, 'sport', preferences())[0].category, 'sport');
  assert.equal(collect(feeds, 'all', preferences({ order: ['sport', 'world'] }))[0].category, 'sport');
  assert.equal(collect(feeds, 'all', preferences({ sources: ['Antyweb'] })).length, 0);
});
test('Grupowanie i obserwowanie bez polskich znaków', () => {
  const a = article(1, 'Łódź organizuje nowy festiwal filmowy');
  assert.ok(watches(a, ['lodz film']));
  assert.equal(groupStories([a, { ...a, source: 'Inny' }])[0].others.length, 1);
});
test('Czas polski zimą i latem, cisza przez północ i wydania', () => {
  assert.equal(warsaw(new Date('2026-06-17T22:05:00Z')), '2026-06-18 00:05');
  assert.equal(warsaw(new Date('2026-12-17T22:05:00Z')), '2026-12-17 23:05');
  assert.ok(quiet(preferences(), new Date('2026-06-17T22:05:00Z')));
  const items = ['2026-06-17T16:00:00Z', '2026-06-18T07:00:00Z', '2026-06-18T16:00:00Z'].map(
    (publishedAt, i) => ({ ...article(i), publishedAt }),
  );
  for (const [i, period] of ['morning', 'evening'].entries())
    assert.deepEqual(edition(items, period, new Date('2026-06-18T18:00:00Z')), [items[i]]);
});
test('Worker udostępnia błędy Pages, ogranicza ruch i wymaga konfiguracji alertów', async () => {
  for (const [method, status] of [
    ['GET', 400],
    ['POST', 405],
  ]) {
    const r = await worker.fetch(new Request('https://app.test/api/news?category=bad', { method }), {});
    assert.equal(r.status, status);
    assert.equal(r.headers.get('Access-Control-Allow-Origin'), 'https://zetmar-collab.github.io');
  }
  assert.equal(
    (
      await worker.fetch(new Request('https://app.test/api/news'), {
        LIMITER: { limit: async () => ({ success: false }) },
      })
    ).status,
    429,
  );
  assert.equal((await worker.fetch(new Request('https://app.test/api/alerts'), {})).status, 503);
});
test('Web Push rejestruje, szyfruje, pomija powtórki i usuwa subskrypcję', async () => {
  const keys = createECDH('prime256v1'),
    client = createECDH('prime256v1');
  const store = new Map();
  const env = {
    VAPID_PUBLIC_KEY: keys.generateKeys().toString('base64url'),
    VAPID_PRIVATE_KEY: keys.getPrivateKey().toString('base64url'),
    ALERTS: {
      async list() {
        return { keys: [...store.keys()].map((name) => ({ name })), list_complete: true };
      },
      async get(k) {
        return JSON.parse(store.get(k) || 'null');
      },
      async put(k, v) {
        store.set(k, v);
      },
      async delete(k) {
        store.delete(k);
      },
    },
  };
  const subscription = {
    endpoint: 'https://fcm.googleapis.com/fcm/send/demo',
    keys: {
      auth: randomBytes(16).toString('base64url'),
      p256dh: client.generateKeys().toString('base64url'),
    },
  };
  assert.equal(validSubscription({ ...subscription, endpoint: 'https://example.org/demo' }), false);
  const request = (remove) =>
    new Request('https://app.test/api/alerts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subscription, topics: ['Łódź'], from: '05:00', to: '05:00', remove }),
    });
  assert.equal((await worker.fetch(request(false), env)).status, 200);
  const key = [...store.keys()][0];
  store.set(key, JSON.stringify({ ...JSON.parse(store.get(key)), since: now - 120000 }));
  const sent = [];
  for (let i = 0; i < 2; i++)
    await notify(
      env,
      null,
      async () => rss([article(1, 'Lodz')]),
      async (url, payload) => {
        sent.push(payload);
        return new Response(null, { status: 201 });
      },
    );
  assert.equal(sent.length, 1);
  assert.ok(sent[0].body.byteLength > 0);
  assert.equal((await worker.fetch(request(true), env)).status, 200);
  assert.equal(store.size, 0);
});
