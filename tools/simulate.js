// Plays a story thousands of times with the real parser and variable logic,
// picking choices at random, and reports how the runs end.
//
//   node tools/simulate.js lantern
//   node tools/simulate.js lantern --runs 20000 --prefer ledge,boat --prefer-rate 0.75
//   node tools/simulate.js telltale --reading
//
// Options:
//   --runs N          playthroughs (default 10000)
//   --seed N          random seed, so results repeat (default 12345)
//   --prefer a,b,c    passage names a careful reader would choose: when one of
//                     them is offered it's picked, at --prefer-rate (default 1)
//   --prefer-rate R   how often to follow --prefer, 0 to 1
//   --right-rate R    chance a quiz question is answered right (default 0.7)
//   --reading         reading mode: quiz blocks are skipped
//
// It reports:
//   - where runs end
//   - words read per run
//   - the final range of each number variable
//   - how often each true/false variable ends true
//   - passages no run reached
//   - errors: missing passages, every choice hidden, endless loops
//
// A run ends when a passage offers a way back to the first passage (a
// "Read again" choice) or has nothing after its text.
//
// Story text isn't shown, so this runs in a second and can be used while
// balancing a game.

const fs = require('fs');
const vm = require('vm');
const path = require('path');
const core = require('../rsvp-core.js');

const FLAGS_WITH_VALUES = new Set(['--runs', '--seed', '--prefer', '--prefer-rate', '--right-rate']);
const options = {};
const positional = [];
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (FLAGS_WITH_VALUES.has(a)) options[a] = process.argv[++i];
  else if (a.startsWith('--')) options[a] = true;
  else positional.push(a);
}
const id = positional[0];
const runs = Number(options['--runs'] ?? 10000);
const seedStart = Number(options['--seed'] ?? 12345);
let seed = seedStart;
const prefer = new Set((options['--prefer'] || '').split(',').filter(Boolean));
const preferRate = Number(options['--prefer-rate'] ?? 1);
const rightRate = Number(options['--right-rate'] ?? 0.7);
const quizMode = !options['--reading'];

const storyFile = path.join(__dirname, '..', `story-${id}.js`);
if (!id || !fs.existsSync(storyFile)) {
  console.error('Usage: node tools/simulate.js <storyId> [--runs N] [--prefer a,b] [--prefer-rate R] [--right-rate R] [--reading] [--seed N]');
  process.exit(1);
}

const ctx = {};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(storyFile, 'utf8') + ';this.T = GAME_TEXT', ctx);
const { passages } = new core.RSVPParser().parse(ctx.T);
const names = Object.keys(passages);
const first = names[0];
const quizTotal = core.countQuizzes(passages);
const random = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const INTERNAL = new Set([core.QUIZ_VAR, 'quiz_answers', 'quiz_asked', 'quiz_score', 'quiz_total', 'quiz_complete']);

function play() {
  const vars = { quiz_answers: {} };
  const visited = [];
  let words = 0;
  let steps = 0;
  let name = first;
  const syncQuiz = () => {
    const r = core.quizResult(vars.quiz_answers, quizTotal);
    Object.assign(vars, { quiz_asked: r.asked, quiz_score: r.score, quiz_total: r.total, quiz_complete: r.complete });
  };
  outer: while (true) {
    visited.push(name);
    vars[core.QUIZ_VAR] = quizMode;
    syncQuiz();
    const segs = structuredClone(passages[name].segments);
    for (let i = 0; i < segs.length; i++) {
      if (++steps > 20000) return { error: `endless loop (last at ${name})`, visited };
      const s = segs[i];
      if (s.type === 'words') words += s.words.length;
      else if (s.type === 'set') core.evalSet(vars, s.expr, random);
      else if (s.type === 'if') { if (core.evalCondition(vars, s.condition)) segs.splice(i + 1, 0, ...s.segments); }
      else if (s.type === 'quiz' && quizMode) {
        segs.splice(i + 1, 0, ...s.question, ...s.feedback);
        if (!(s.id in vars.quiz_answers)) vars.quiz_answers[s.id] = random() < rightRate;
        syncQuiz();
      }
      else if (s.type === 'jump') {
        if (!passages[s.dest]) return { error: `${name} jumps to missing ${s.dest}`, visited };
        name = s.dest;
        continue outer;
      }
      else if (s.type === 'choices') {
        if (s.choices.some(c => c.dest === first)) return { visited, vars, words };
        const open = s.choices.filter(c => !c.condition || core.evalCondition(vars, c.condition));
        if (!open.length) return { error: `every choice hidden in ${name}`, visited };
        let pick = open[Math.floor(random() * open.length)];
        if (prefer.size && random() < preferRate) pick = open.find(c => prefer.has(c.dest)) || pick;
        if (!passages[pick.dest]) return { error: `${name} offers missing ${pick.dest}`, visited };
        name = pick.dest;
        continue outer;
      }
    }
    return { visited, vars, words };
  }
}

const endings = {};
const errors = {};
const seen = new Set();
const wordCounts = [];
const numbers = {};
const flags = {};
let finished = 0;

for (let r = 0; r < runs; r++) {
  const res = play();
  res.visited.forEach(v => seen.add(v));
  if (res.error) { errors[res.error] = (errors[res.error] || 0) + 1; continue; }
  finished++;
  const end = res.visited.slice(-2).join(' → ');
  endings[end] = (endings[end] || 0) + 1;
  wordCounts.push(res.words);
  for (const [k, v] of Object.entries(res.vars)) {
    if (INTERNAL.has(k) && !(quizMode && quizTotal && k === 'quiz_score')) continue;
    if (typeof v === 'number') (numbers[k] ||= []).push(v);
    else if (typeof v === 'boolean') flags[k] = (flags[k] || 0) + (v ? 1 : 0);
  }
}

const pct = n => (100 * n / runs).toFixed(1) + '%';
const spread = list => {
  const s = [...list].sort((a, b) => a - b);
  return `min ${s[0]}  median ${s[s.length >> 1]}  max ${s[s.length - 1]}`;
};

console.log(`${id}: ${runs} runs, seed ${seedStart}${quizTotal ? (quizMode ? ', quiz mode' : ', reading mode') : ''}${prefer.size ? `, preferring ${[...prefer].join(', ')} at ${preferRate}` : ''}`);
console.log(`passages: ${names.length}${quizTotal ? `, quiz questions: ${quizTotal}` : ''}`);
console.log('\nEndings (last two passages):');
for (const [k, v] of Object.entries(endings).sort((a, b) => b[1] - a[1])) console.log(`  ${pct(v).padStart(6)}  ${k}`);
if (finished) console.log(`\nWords per run: ${spread(wordCounts)}`);
if (Object.keys(numbers).length) {
  console.log('\nNumber variables at the end:');
  for (const [k, list] of Object.entries(numbers)) console.log(`  ${k}: ${spread(list)}`);
}
if (Object.keys(flags).length) {
  console.log('\nTrue/false variables, how often true at the end:');
  for (const [k, n] of Object.entries(flags)) console.log(`  ${k}: ${(100 * n / finished).toFixed(1)}%`);
}
const unreached = names.filter(n => !seen.has(n));
console.log(`\nNever reached: ${unreached.join(', ') || 'none'}`);
const errorList = Object.entries(errors);
console.log(`Errors: ${errorList.length ? '' : 'none'}`);
for (const [k, v] of errorList) console.log(`  ${pct(v).padStart(6)}  ${k}`);
process.exitCode = errorList.length ? 1 : 0;
