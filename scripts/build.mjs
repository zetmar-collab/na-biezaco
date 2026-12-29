import { mkdir, cp, readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
await mkdir('dist', { recursive: true });
await cp('public', 'dist', { recursive: true });
const manifest = await readFile('dist/manifest.webmanifest', 'utf8');
const manifestVersion = createHash('sha256').update(manifest).digest('hex').slice(0, 12);
const manifestPath = './manifest.webmanifest?v=' + manifestVersion;
await writeFile(
  'dist/index.html',
  (await readFile('dist/index.html', 'utf8')).replace(
    /(href="[^"]*manifest\.webmanifest)(?:\?[^"]*)?"/,
    `$1?v=${manifestVersion}"`,
  ),
);
const files = (await readdir('public')).sort();
const hash = createHash('sha256');
for (const file of files) hash.update(await readFile('public/' + file));
const version = hash.digest('hex').slice(0, 12);
await writeFile(
  'dist/sw.js',
  (await readFile('public/sw.js', 'utf8'))
    .replace('nb-dev', 'nb-' + version)
    .replace("'./manifest.webmanifest'", `'./manifest.webmanifest','${manifestPath}'`),
);
console.log(`Gotowe: ${files.length} plików, wersja ${version}`);
