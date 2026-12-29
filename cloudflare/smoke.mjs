import { unstable_dev } from 'wrangler';
import assert from 'node:assert/strict';
const worker = await unstable_dev('worker.mjs', {
  local: true,
  port: 0,
  experimental: { disableExperimentalWarning: true },
});
try {
  const health = await worker.fetch('/api/health');
  assert.equal((await health.json()).ok, true);
  const invalid = await worker.fetch('/api/news?category=bad');
  assert.equal(invalid.status, 400);
  const push = await worker.fetch('/api/alerts');
  assert.ok([200, 503].includes(push.status));
  console.log('Web Push status', push.status);
  const response = await worker.fetch('/api/news?category=world');
  console.log('RSS status', response.status);
  const json = await response.json();
  assert.ok(json.articles?.length);
  console.log(
    'Worker OK',
    json.articles.length,
    json.sources.map((s) => s.ok),
  );
} finally {
  await worker.stop();
}
