import { withPagesAccess } from './cors.mjs';
import { feedURL, fetchNews } from './news.mjs';
export function createHandler(cache = null) {
  return withPagesAccess(async (request) => {
    const headers = { 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' };
    if (request.method !== 'GET')
      return Response.json(
        { error: 'Dozwolona metoda GET.' },
        { status: 405, headers: { ...headers, Allow: 'GET' } },
      );
    const url = new URL(request.url),
      category = url.searchParams.get('category') || 'world',
      q = (url.searchParams.get('q') || '').trim();
    try {
      feedURL(category, q);
    } catch (error) {
      return Response.json({ error: error.message }, { status: 400, headers });
    }
    try {
      return Response.json(await fetchNews(category, q, fetch, cache), { headers });
    } catch {
      return Response.json({ error: 'Nie udało się pobrać wiadomości.' }, { status: 502, headers });
    }
  });
}
export default createHandler();
