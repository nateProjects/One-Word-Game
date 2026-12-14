// Smoke test in headless Chrome: the launcher lists every story, and each
// story starts, shows words, and reaches its first choice (buttons or a
// word-by-word choice) or its end screen, with no script errors.
//
//   node tools/browser/smoke.mjs              # the web edition (repo root)
//   node tools/browser/smoke.mjs native/www   # an app edition's built copy
//   node tools/browser/smoke.mjs --shots out/ # also save a screenshot per story
//
// Settings are set for speed (1000 WPM, no pauses, three words per step), so
// the whole run takes well under a minute. Exits with 1 if anything fails.

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { start } from './lib.mjs';

const args = process.argv.slice(2);
const shotsAt = args.indexOf('--shots');
const shots = shotsAt >= 0 ? args.splice(shotsAt, 2)[1] : null;
const root = args[0] || '.';
if (shots) mkdirSync(shots, { recursive: true });

const b = await start({ root, deadlineMs: 120000 });
const errors = [];
b.on('Runtime.exceptionThrown', p => errors.push(p.exceptionDetails.exception?.description?.split('\n')[0] || p.exceptionDetails.text));
const FAST = { startingSpeed: 1000, noPauses: true, softStart: false, pauseIntensity: 0, wordsPerStep: 3 };
let failed = 0;
const report = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'}  ${what}`); if (!ok) failed++; };

await b.nav(`${b.base}/launcher.html`);
const manifest = await b.evalJs('STORY_MANIFEST.map(s => ({ id: s.id, title: s.title }))');
const cards = await b.evalJs(`document.querySelectorAll('.story-card').length`);
const edition = await b.evalJs(`typeof EDITION === 'object' ? EDITION.id : 'missing'`);
report(edition !== 'missing', `edition: ${edition}`);
report(cards === manifest.length, `launcher shows ${cards} of ${manifest.length} stories`);

for (const { id, title } of manifest) {
  errors.length = 0;
  await b.evalJs(`localStorage.clear(); localStorage.setItem(SETTINGS_STORAGE_KEY, ${JSON.stringify(JSON.stringify(FAST))})`);
  await b.nav(`${b.base}/index.html?story=${id}`, 1000);
  await b.evalJs(`document.getElementById('start-btn')?.click()`);
  const sawWords = await b.waitFor(`document.getElementById('word').textContent.trim().length > 0`, 5000);
  const reached = await b.waitFor(`(() => {
    const buttons = document.querySelectorAll('.choice-btn').length;
    if (buttons) return buttons + (buttons > 1 ? ' choices' : ' choice');
    if (document.getElementById('word').classList.contains('rsvp-choice')) return 'a word-by-word choice';
    if (document.querySelector('.stats-card')) return 'the end screen';
  })()`, 60000);
  if (shots) writeFileSync(join(shots, `${id}.png`), await b.screenshot());
  report(sawWords && reached && !errors.length,
    `${title}: ${sawWords ? 'words shown' : 'no words'}, ${reached ? `reached ${reached}` : 'no choice or end within 60s'}${errors.length ? `, errors: ${errors.join('; ')}` : ''}`);
}

console.log(failed ? `${failed} failed.` : 'All passed.');
b.finish(failed ? 1 : 0);
