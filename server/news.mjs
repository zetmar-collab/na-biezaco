import { Buffer } from 'node:buffer';
import { XMLParser, XMLValidator } from 'fast-xml-parser';
export const FEEDS = {
  world: [
    ['RMF24', 'https://www.rmf24.pl/fakty/swiat/feed'],
    ['Polsat News', 'https://www.polsatnews.pl/rss/swiat.xml'],
  ],
  technology: [
    ['Antyweb', 'https://antyweb.pl/feed'],
    ['Spider\u2019s Web', 'https://spidersweb.pl/feed'],
  ],
  sport: [
    ['RMF24', 'https://www.rmf24.pl/sport/feed'],
    ['Interia Sport', 'https://sport.interia.pl/feed'],
  ],
  poland: [
    ['RMF24', 'https://www.rmf24.pl/fakty/polska/feed'],
    ['Polsat News', 'https://www.polsatnews.pl/rss/polska.xml'],
  ],
  business: [
    ['RMF24', 'https://www.rmf24.pl/ekonomia/feed'],
    ['Interia Biznes', 'https://biznes.interia.pl/feed'],
    ['Polsat News', 'https://www.polsatnews.pl/rss/biznes.xml'],
  ],
  science: [['RMF24', 'https://www.rmf24.pl/nauka/feed']],
  health: [['Interia Zdrowie', 'https://zdrowie.interia.pl/feed']],
  auto: [['Interia Motoryzacja', 'https://motoryzacja.interia.pl/feed']],
  culture: [['RMF24', 'https://www.rmf24.pl/kultura/feed']],
};
const HOSTS = new Set(
  Object.values(FEEDS)
    .flat()
    .map(([, url]) => new URL(url).hostname),
);
const UA = 'Mozilla/5.0 (compatible; NaBiezaco/1.0; +https://na-biezaco.zetmar.com.pl)';
export function feedURL(category, query = '') {
  if (category !== 'ai' && !Object.hasOwn(FEEDS, category)) throw new Error('Nieznana kategoria.');
  if (typeof query !== 'string' || query.length > 120 || /[\u0000-\u001f]/u.test(query))
    throw new Error('Zapytanie musi mieć najwyżej 120 znaków.');
  return (query ? Object.values(FEEDS).flat() : FEEDS[category === 'ai' ? 'technology' : category]).map(
    ([name, url]) => [name, new URL(url)],
  );
}
const fold = (value) =>
  String(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ł/g, 'l')
    .replace(/Ł/g, 'L')
    .toLowerCase();
const text = (value) =>
  String(typeof value === 'object' ? (value?.['#text'] ?? '') : (value ?? ''))
    .replace(/<[^>]*>/g, '')
    .trim();
export function safeURL(value) {
  try {
    const u = new URL(String(value));
    return u.protocol === 'https:' && !u.username && !u.password ? u.href : '';
  } catch {
    return '';
  }
}
export function parseFeed(xml, category, now = Date.now()) {
  if (
    Buffer.byteLength(xml, 'utf8') > 2000000 ||
    /<!DOCTYPE|<!ENTITY/i.test(xml) ||
    XMLValidator.validate(xml) !== true
  )
    throw new Error('Nieprawidłowy kanał wiadomości.');
  const data = new XMLParser({
    ignoreAttributes: false,
    parseTagValue: false,
    processEntities: true,
  }).parse(xml);
  if (!data?.rss || !Object.hasOwn(data.rss, 'channel')) throw new Error('Brak kanału RSS.');
  const items = data.rss.channel.item;
  const seen = new Set();
  return (Array.isArray(items) ? items : items ? [items] : [])
    .flatMap((item) => {
      const url = safeURL(text(item.link)),
        source = text(item.source).slice(0, 160) || 'Wydawca';
      let title = text(item.title).slice(0, 600);
      if (title.endsWith(' - ' + source)) title = title.slice(0, -source.length - 3);
      const date = Date.parse(text(item.pubDate));
      if (
        !url ||
        !title ||
        !Number.isFinite(date) ||
        date > now + 300000 ||
        date < now - 7 * 86400000 ||
        seen.has(url)
      )
        return [];
      seen.add(url);
      return [{ id: url, title, source, url, category, publishedAt: new Date(date).toISOString() }];
    })
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
}
export async function fetchFeed(name, feed, category, fetcher = fetch) {
  let url = feed,
    response;
  const signal = AbortSignal.timeout(14000);
  for (let redirects = 0; redirects <= 3; redirects++) {
    response = await fetcher(url, {
      signal,
      redirect: 'manual',
      headers: {
        Accept: 'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8',
        'Accept-Language': 'pl-PL,pl;q=0.9',
        'User-Agent': UA,
      },
    });
    if (![301, 302, 303, 307, 308].includes(response.status)) break;
    await response.body?.cancel();
    const location = response.headers.get('location');
    if (!location) throw new Error('Nieprawidłowe przekierowanie.');
    const next = new URL(location, url);
    if (
      next.protocol !== 'https:' ||
      !HOSTS.has(next.hostname) ||
      next.username ||
      next.password ||
      redirects === 3
    )
      throw new Error('Niedozwolone przekierowanie.');
    url = next;
  }
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(name + ': HTTP ' + response.status);
  }
  const reader = response.body.getReader(),
    chunks = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 2000000) throw new Error('Kanał jest zbyt duży.');
      chunks.push(value);
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  return parseFeed(Buffer.concat(chunks).toString('utf8'), category).map((a) => ({
    ...a,
    source: name,
  }));
}
const memory = new Map(),
  pending = new Map();
export async function cachedFeed(name, url, category, fetcher, cache) {
  const key = url.href;
  const local = fetcher === fetch && !cache;
  const old = cache ? await cache.get(key).catch(() => null) : local ? memory.get(key) : null;
  if (old && Date.now() - Date.parse(old.at) < 300000) return old;
  if (local && pending.has(key)) return pending.get(key);
  const task = (async () => {
    try {
      const articles = await fetchFeed(name, url, category, fetcher);
      const value = { at: new Date().toISOString(), articles };
      if (cache) await cache.put(key, value).catch(() => {});
      else if (local) memory.set(key, value);
      return value;
    } catch (err) {
      if (old && Date.now() - Date.parse(old.at) < 86400000) return { ...old, stale: true };
      throw err;
    }
  })();
  if (local) pending.set(key, task);
  try {
    return await task;
  } finally {
    if (local) pending.delete(key);
  }
}
export const isAI = (title) =>
  /\b(ai|gpt\w*|chatgpt|gemini|claude|openai|llm|anthropic|copilot|deepseek|grok|midjourney)\b|sztuczn\w+ inteligenc|model\w* jezykow/i.test(
    fold(title),
  );
export async function fetchNews(category, query = '', fetcher = fetch, cache = null) {
  const label = query ? 'search' : category;
  feedURL(category, query);
  const list = Object.entries(FEEDS)
    .filter(([id]) => query || id === (category === 'ai' ? 'technology' : category))
    .flatMap(([id, feeds]) => feeds.map(([name, url]) => ({ name, url, id })));
  const results = await Promise.allSettled(
    list.map(({ name, url, id }) => cachedFeed(name, new URL(url), id, fetcher, cache)),
  );
  if (results.every((r) => r.status === 'rejected'))
    throw Error(
      'Źródła są chwilowo niedostępne (' +
        results
          .map((r) => r.reason?.message)
          .join('; ')
          .slice(0, 120) +
        ').',
    );
  const words = fold(query).split(/\s+/).filter(Boolean),
    seen = new Set(),
    sources = [],
    articles = [];
  results.forEach((result, i) => {
    const { name, id } = list[i],
      data = result.status === 'fulfilled' ? result.value : null;
    sources.push({
      name,
      category: id,
      ok: !!data && !data.stale,
      at: data?.at || null,
      count: data?.articles.length || 0,
    });
    for (const item of data?.articles || []) {
      if (Date.parse(item.publishedAt) < Date.now() - 604800000 || seen.has(item.url)) continue;
      if (!query && category === 'ai' && !isAI(item.title)) continue;
      const value = fold(item.title + ' ' + name);
      if (!words.every((w) => value.includes(w))) continue;
      seen.add(item.url);
      articles.push({ ...item, source: name, category: query ? id : category });
    }
  });
  articles.sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
  return {
    articles: articles.slice(0, 60),
    sources,
    fetchedAt: new Date().toISOString(),
    category: label,
  };
}
