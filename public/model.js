import { categories, fold, jokes } from './data.js';
export const ids = categories.map((c) => c.id).filter((x) => !['all', 'humor'].includes(x));
export const publishers = [
  'RMF24',
  'Polsat News',
  'Antyweb',
  'Spider’s Web',
  'Interia Sport',
  'Interia Biznes',
  'Interia Zdrowie',
  'Interia Motoryzacja',
];
export function validURL(value) {
  try {
    const u = new URL(value);
    return (
      typeof value === 'string' &&
      value.length <= 4096 &&
      u.protocol === 'https:' &&
      !u.username &&
      !u.password
    );
  } catch {
    return false;
  }
}
export function clean(items, allowJokes = false) {
  const seen = new Set(),
    out = [];
  for (const a of Array.isArray(items) ? items : []) {
    if (!a || seen.has(a.id)) continue;
    if (allowJokes && a.category === 'humor') {
      const joke = jokes.find((j) => j.id === a.id);
      if (joke) {
        out.push(joke);
        seen.add(a.id);
      }
      continue;
    }
    if (
      !validURL(a.url) ||
      a.id !== a.url ||
      typeof a.title !== 'string' ||
      !a.title.trim() ||
      typeof a.source !== 'string' ||
      !a.source ||
      typeof a.publishedAt !== 'string' ||
      !Number.isFinite(Date.parse(a.publishedAt)) ||
      ![...ids, 'search'].includes(a.category)
    )
      continue;
    seen.add(a.id);
    out.push({
      id: a.id,
      url: a.url,
      title: a.title.slice(0, 600),
      source: a.source.slice(0, 160),
      category: a.category,
      publishedAt: new Date(a.publishedAt).toISOString(),
    });
  }
  return out;
}
export function topics(values) {
  return [
    ...new Set(
      (Array.isArray(values) ? values : [])
        .filter((v) => typeof v === 'string')
        .map((v) => v.trim())
        .filter((v) => v && v.length <= 60),
    ),
  ].slice(0, 15);
}
export function preferences(p = {}) {
  const pick = (arr, list) =>
    Array.isArray(arr) ? [...new Set(arr.filter((x) => list.includes(x)))] : [];
  const order = pick(p?.order, ids),
    sources = pick(p?.sources, publishers);
  const time = (x, f) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(x) ? x : f);
  return {
    order: order.length ? order : ids,
    sources: sources.length ? sources : publishers,
    topics: topics(p?.topics),
    group: p?.group === true,
    byCategory: p?.byCategory === true,
    from: time(p?.from, '22:00'),
    to: time(p?.to, '07:00'),
  };
}
export function backup(data) {
  if (
    data?.version !== 2 ||
    !Array.isArray(data.saved) ||
    data.saved.length > 200 ||
    !Array.isArray(data.read) ||
    !data.preferences ||
    typeof data.preferences !== 'object'
  )
    throw Error('Nieprawidłowy format kopii.');
  const saved = clean(data.saved, true);
  if (saved.length !== data.saved.length) throw Error('Kopia zawiera nieprawidłowe zakładki.');
  return {
    saved,
    read: data.read.filter(validURL).slice(-1500),
    preferences: preferences(data.preferences),
    theme: ['light', 'dark'].includes(data.theme) ? data.theme : 'system',
  };
}
export function mergeFeed(previous, data) {
  const incoming = clean(data?.articles);
  if (
    !Array.isArray(data?.articles) ||
    !Number.isFinite(Date.parse(data.fetchedAt)) ||
    (data.articles.length && !incoming.length)
  )
    throw Error('Nieprawidłowy przegląd');
  const sources = (Array.isArray(data.sources) ? data.sources : [])
    .filter((s) => publishers.includes(s?.name))
    .map((s) => ({ ...s, at: s.at || previous?.sources?.find((o) => o.name === s.name)?.at || null }));
  const failed = new Set(sources.filter((s) => !s.ok).map((s) => s.name));
  const articles = clean([
    ...incoming,
    ...(previous?.articles || []).filter((a) => failed.has(a.source)),
  ]).sort(newest);
  return { articles, sources, fetchedAt: data.fetchedAt };
}
export const newest = (a, b) =>
  Date.parse(b.publishedAt || '1970-01-01') - Date.parse(a.publishedAt || '1970-01-01');
export function collect(feeds, category, p) {
  const all = category === 'all';
  return clean(
    (all ? p.order : [category])
      .flatMap((id) => feeds[id]?.articles || [])
      .filter((a) => !all || p.sources.includes(a.source)),
  );
}
export function watches(article, terms) {
  const title = fold(article.title + ' ' + article.source);
  return terms.some((term) =>
    fold(term)
      .split(/\s+/)
      .every((w) => title.includes(w)),
  );
}
const local = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Warsaw',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
export const warsaw = (d = new Date()) => local.format(d);
export function quiet(p, now = new Date()) {
  const t = warsaw(now).slice(-5);
  return p.from > p.to ? t >= p.from || t < p.to : t >= p.from && t < p.to;
}
export function edition(items, period, now = new Date()) {
  const stamp = warsaw(now),
    date = stamp.slice(0, 10);
  const morning = period === 'morning';
  const yesterday = new Date(Date.parse(date) - 86400000).toISOString().slice(0, 10);
  const start = morning ? yesterday + ' 18:00' : date + ' 09:00',
    end = date + (morning ? ' 09:00' : ' 18:00');
  const byTopic = new Map();
  for (const a of [...items].sort(newest)) {
    const t = warsaw(new Date(a.publishedAt));
    if (t >= start && t < end && t <= stamp && !byTopic.has(a.category)) byTopic.set(a.category, a);
  }
  return [...byTopic.values()];
}
export function groupStories(items) {
  const groups = [];
  for (const a of items) {
    const words = new Set(fold(a.title).match(/[a-z0-9]{3,}/g) || []);
    const match = groups.find((g) => {
      if (
        a.source === g.item.source ||
        Math.abs(Date.parse(a.publishedAt) - Date.parse(g.item.publishedAt)) > 86400000
      )
        return false;
      const same = [...words].filter((w) => g.words.has(w)).length;
      return same >= 3 && same >= Math.max(words.size, g.words.size) * 0.6;
    });
    if (match) match.others.push(a);
    else groups.push({ item: a, words, others: [] });
  }
  return groups;
}
