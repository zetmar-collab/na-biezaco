import { createHandler } from '../server/api.mjs';
import { notify, register } from './push.mjs';
const pages = 'https://zetmar-collab.github.io';
export function feedCache() {
  const key = (url) => 'https://na-biezaco.zetmar.com.pl/internal/rss-v2/' + encodeURIComponent(url);
  return {
    async get(url) {
      return (await caches.default.match(key(url)))?.json();
    },
    async put(url, data) {
      await caches.default.put(
        key(url),
        Response.json(data, { headers: { 'Cache-Control': 'public, max-age=86400' } }),
      );
    },
  };
}
export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(notify(env, feedCache()));
  },
  async fetch(request, env = {}) {
    const url = new URL(request.url),
      path = url.pathname;
    if (!path.startsWith('/api/') && !path.startsWith('/.netlify/')) return env.ASSETS.fetch(request);
    const origin = request.headers.get('Origin');
    const reply = (res) => {
      res.headers.set('Access-Control-Allow-Origin', pages);
      res.headers.set('X-Content-Type-Options', 'nosniff');
      return res;
    };
    if (path === '/api/health') return reply(Response.json({ ok: true, hosting: 'cloudflare' }));
    if (
      env.LIMITER &&
      !(await env.LIMITER.limit({ key: request.headers.get('CF-Connecting-IP') || 'local' })).success
    )
      return reply(Response.json({ error: 'Spróbuj za minutę.' }, { status: 429 }));
    if (path === '/api/alerts') {
      if (origin && origin !== url.origin && origin !== pages)
        return new Response(null, { status: 403 });
      if (request.method === 'OPTIONS')
        return reply(
          new Response(null, {
            status: 204,
            headers: {
              'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
              'Access-Control-Allow-Headers': 'Content-Type',
            },
          }),
        );
      return reply(await register(request, env));
    }
    if (path === '/.netlify/functions/news' || path === '/api/news')
      return createHandler(feedCache())(request);
    return reply(Response.json({ error: 'Not found' }, { status: 404 }));
  },
};
