// Saves how every story parses, so a change to the parser or a story can be
// checked against the parse from before it.
//
//   node tools/snapshot.js before.json        # before the change
//   node tools/snapshot.js after.json         # after it
//   node tools/snapshot.js --diff before.json after.json
//
// A snapshot holds, for every story in stories.js, each passage's settings
// and segments as RSVPParser produces them, plus each word's display time
// at a few speeds. --diff lists the passages that changed and the first
// difference in each, and exits with 1 if anything changed.
//
// Keep snapshots outside the repo (or delete them after): they're large and
// only mean something next to each other.

const fs = require('fs');
const vm = require('vm');
const path = require('path');
const core = require('../rsvp-core.js');

const root = path.join(__dirname, '..');
const load = (file, name) => {
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8') + `;this.X = ${name}`, ctx);
  return ctx.X;
};

function snapshot() {
  const out = {};
  for (const { id } of load('stories.js', 'STORY_MANIFEST')) {
    const { passages } = new core.RSVPParser().parse(load(`story-${id}.js`, 'GAME_TEXT'));
    const timings = [];
    const walk = segs => segs.forEach(s => {
      if (s.type === 'words') s.words.forEach(w => timings.push([w.rawText, ...[300, 450, 900].map(wpm => core.wordDelayMs(wpm, w.rawText))]));
      for (const key of ['segments', 'question', 'feedback']) if (Array.isArray(s[key])) walk(s[key]);
    });
    Object.values(passages).forEach(p => walk(p.segments));
    out[id] = { passages: JSON.parse(JSON.stringify(passages)), timings };
  }
  return out;
}

function firstDifference(a, b, where = '') {
  if (JSON.stringify(a) === JSON.stringify(b)) return null;
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const d = firstDifference(a[k], b[k], `${where}.${k}`);
      if (d) return d;
    }
  }
  return `${where || '(top)'}: ${JSON.stringify(a)?.slice(0, 120)} → ${JSON.stringify(b)?.slice(0, 120)}`;
}

const args = process.argv.slice(2);
if (args[0] === '--diff' && args.length === 3) {
  const [a, b] = args.slice(1).map(f => JSON.parse(fs.readFileSync(f, 'utf8')));
  let changes = 0;
  for (const id of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (!a[id] || !b[id]) { console.log(`${id}: only in ${a[id] ? args[1] : args[2]}`); changes++; continue; }
    const names = new Set([...Object.keys(a[id].passages), ...Object.keys(b[id].passages)]);
    for (const name of names) {
      const d = firstDifference(a[id].passages[name], b[id].passages[name]);
      if (d) { console.log(`${id} / ${name}\n  ${d}`); changes++; }
    }
    const t = firstDifference(a[id].timings, b[id].timings);
    if (t) { console.log(`${id} word timings\n  ${t}`); changes++; }
  }
  console.log(changes ? `${changes} change(s).` : 'No changes.');
  process.exitCode = changes ? 1 : 0;
} else if (args.length === 1 && !args[0].startsWith('--')) {
  const out = snapshot();
  fs.writeFileSync(args[0], JSON.stringify(out));
  console.log(`Saved ${Object.keys(out).length} stories to ${args[0]}.`);
} else {
  console.error('Usage: node tools/snapshot.js <out.json>  |  node tools/snapshot.js --diff <a.json> <b.json>');
  process.exitCode = 1;
}
