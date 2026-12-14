// Builds native/www for one app edition from the web files in the repo root.
//
//   node scripts/build-www.mjs ios
//
// The repo root stays the web edition, served as-is. This script copies what
// the app needs at runtime into www/ and writes an edition.js describing the
// edition (from editions.json) in place of the web one. Capacitor then copies
// www/ into the native project (`cap sync`).
//
// Left out: the service worker and web manifest (the app's files are already
// on the device), the test page, tests and docs.

import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const nativeDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = join(nativeDir, '..');
const outDir = join(nativeDir, 'www');

const editions = JSON.parse(readFileSync(join(nativeDir, 'editions.json'), 'utf8'));
const id = process.argv[2];
if (!editions[id]) {
  console.error(`Usage: node scripts/build-www.mjs <edition>\nEditions: ${Object.keys(editions).join(', ')}`);
  process.exit(1);
}

const SKIP = new Set(['sw.js', 'edition.js', 'test-game.html']);
const wanted = name => !SKIP.has(name) && /\.(html|js|css)$/.test(name);

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

const files = readdirSync(repoRoot).filter(wanted);
for (const name of files) cpSync(join(repoRoot, name), join(outDir, name));
for (const dir of ['fonts', 'icons']) cpSync(join(repoRoot, dir), join(outDir, dir), { recursive: true });

const edition = { id, store: null, ...editions[id] };
writeFileSync(join(outDir, 'edition.js'),
  `// Written by native/scripts/build-www.mjs: do not edit; see edition.js in the repo root.\n` +
  `const EDITION = Object.freeze(${JSON.stringify(edition, null, 2)});\n`);

if (!files.includes('index.html') || !files.includes('launcher.html')) {
  console.error('build-www: index.html or launcher.html missing from the repo root');
  process.exit(1);
}
console.log(`Built www/ for the ${id} edition: ${files.length + 1} files plus fonts/ and icons/.`);
