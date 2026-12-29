import { generateKeyPairSync } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
const jwk = privateKey.export({ format: 'jwk' });
const publicKey = Buffer.concat([
  Buffer.from([4]),
  Buffer.from(jwk.x, 'base64url'),
  Buffer.from(jwk.y, 'base64url'),
]).toString('base64url');
await writeFile(
  new URL('./.dev.vars', import.meta.url),
  'VAPID_PUBLIC_KEY=' + publicKey + '\nVAPID_PRIVATE_KEY=' + jwk.d + '\n',
  { flag: 'wx', mode: 0o600 },
);
console.log('Zapisano lokalne klucze w pliku .dev.vars. Nie udostępniaj tego pliku.');
