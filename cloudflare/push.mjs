import { buildPushPayload } from '@block65/webcrypto-web-push';
import { preferences, quiet, watches } from '../public/model.js';
import { FEEDS, fetchNews } from '../server/news.mjs';
const services = [
  'fcm.googleapis.com',
  'updates.push.services.mozilla.com',
  'push.services.mozilla.com',
  'web.push.apple.com',
  'notify.windows.com',
  'notify.microsoft.com',
];
export function validSubscription(s) {
  try {
    const u = new URL(s.endpoint);
    return (
      s.endpoint.length < 2048 &&
      u.protocol === 'https:' &&
      !u.port &&
      !u.username &&
      !u.password &&
      u.pathname.length > 1 &&
      services.some((h) => u.hostname === h || u.hostname.endsWith('.' + h)) &&
      /^[\w-]{87}$/.test(s.keys.p256dh) &&
      /^[\w-]{22}$/.test(s.keys.auth)
    );
  } catch {
    return false;
  }
}
const ready = (env) => env.ALERTS && env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY;
export async function register(request, env) {
  const headers = { 'Cache-Control': 'no-store' };
  if (!ready(env)) return Response.json({ error: 'Alerty niedostępne' }, { status: 503, headers });
  if (request.method === 'GET') return Response.json({ key: env.VAPID_PUBLIC_KEY }, { headers });
  if (request.method !== 'POST') return new Response(null, { status: 405 });
  if (
    !request.headers.get('content-type')?.startsWith('application/json') ||
    Number(request.headers.get('content-length')) > 8192
  )
    return new Response(null, { status: 400 });
  try {
    const body = await request.text();
    if (body.length > 8192) throw Error();
    const { subscription, remove, ...input } = JSON.parse(body),
      p = preferences(input);
    if (!validSubscription(subscription) || (!remove && !p.topics.length)) throw Error();
    const key =
      'push:' +
      Array.from(
        new Uint8Array(
          await crypto.subtle.digest('SHA-256', new TextEncoder().encode(subscription.endpoint)),
        ),
        (v) => v.toString(16).padStart(2, '0'),
      ).join('');
    if (remove === true) await env.ALERTS.delete(key);
    else
      await env.ALERTS.put(
        key,
        JSON.stringify({
          subscription: {
            endpoint: subscription.endpoint,
            keys: { auth: subscription.keys.auth, p256dh: subscription.keys.p256dh },
          },
          topics: p.topics,
          from: p.from,
          to: p.to,
          since: Date.now(),
        }),
      );
    return Response.json({ ok: true }, { headers });
  } catch {
    return Response.json({ error: 'Nie udało się zapisać subskrypcji.' }, { status: 400, headers });
  }
}
export async function notify(env, cache, fetcher = fetch, send = fetch) {
  if (!ready(env)) return;
  const kv = env.ALERTS,
    now = Date.now(),
    cursor = await kv.get('cursor');
  const list = await kv.list({ prefix: 'push:', limit: 20, cursor: cursor || undefined });
  if (!list.keys.length) {
    if (cursor) await kv.delete('cursor');
    return;
  }
  const feeds = await Promise.allSettled(
    Object.keys(FEEDS).map((id) => fetchNews(id, '', fetcher, cache)),
  );
  const articles = feeds
    .flatMap((f) => (f.status === 'fulfilled' ? f.value.articles : []))
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
  for (const { name } of list.keys) {
    try {
      const p = await kv.get(name, 'json');
      if (!p || quiet(p, new Date(now)) || !validSubscription(p.subscription)) continue;
      const found = articles.find(
        (a) =>
          Date.parse(a.publishedAt) > p.since &&
          Date.parse(a.publishedAt) <= now &&
          watches(a, p.topics),
      );
      if (!found) continue;
      const payload = await buildPushPayload(
        {
          data: JSON.stringify({ title: found.source, body: found.title.slice(0, 200) }),
          options: { ttl: 300 },
        },
        p.subscription,
        {
          subject: env.VAPID_SUBJECT || 'https://na-biezaco.zetmar.com.pl',
          publicKey: env.VAPID_PUBLIC_KEY,
          privateKey: env.VAPID_PRIVATE_KEY,
        },
      );
      const response = await send(p.subscription.endpoint, {
        ...payload,
        redirect: 'error',
        signal: AbortSignal.timeout(6000),
      });
      if (response.status === 410 || response.status === 404) await kv.delete(name);
      else if (response.ok) {
        p.since = Date.parse(found.publishedAt);
        await kv.put(name, JSON.stringify(p));
      }
    } catch {
      console.warn('Nie udało się dostarczyć alertu.');
    }
  }
  if (!list.list_complete) await kv.put('cursor', list.cursor);
  else if (cursor) await kv.delete('cursor');
}
