// Unit tests for rsvp-core.js. Run with: node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const core = require('../rsvp-core.js');

const {
  PAUSE_FACTORS, HARD_MODE_WPM,
  formatDuration, effectiveWpm, htmlToPlain, focusIndex, splitHtmlAt,
  readingSpeedOf, clampReadingSpeed, passageWpm, nextReadingSpeed,
  wordDelayMs, pauseMultiplier, softStartFactor,
  QUIZ_VAR, storyContents, countQuizzes, quizResult, quizSummary,
  readingMode, chunkLength, chunkLine, chunkDelayMs, neighbourWords,
  resolveRhs, evalSet, evalCondition, resolveVars, RSVPParser,
} = core;

// Seeded stand-in for Math.random (Park–Miller), so random() is repeatable.
function seededRandom(seed = 1) {
  return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
}

// ── Focus letter & splitting ─────────────────

test('focusIndex sits about a third of the way in', () => {
  assert.equal(focusIndex('a'), 0);
  assert.equal(focusIndex('cat'), 1);
  assert.equal(focusIndex('forest'), 2);
  assert.equal(focusIndex('wonderful'), 2);
  assert.equal(focusIndex('extraordinary'), 3);
});

test('focusIndex ignores surrounding punctuation', () => {
  assert.equal(focusIndex('"cat,"'), 2);   // lead quote shifts by one
  assert.equal(focusIndex('—'), 0);        // no letters: centred
  assert.equal(focusIndex('...'), 1);
});

test('htmlToPlain strips tags and counts an entity as one char', () => {
  assert.equal(htmlToPlain('<strong>bold</strong>'), 'bold');
  assert.equal(htmlToPlain('Tom&amp;Jerry'), 'Tom&Jerry');
  assert.equal(htmlToPlain('&#8217;s').length, 2);
});

test('splitHtmlAt closes and reopens tags around the focus letter', () => {
  assert.deepEqual(splitHtmlAt('forest', 2), ['fo', 'r', 'est']);
  assert.deepEqual(
    splitHtmlAt('<em>forest</em>', 2),
    ['<em>fo</em>', '<em>r</em>', '<em>est</em>'],
  );
  assert.deepEqual(splitHtmlAt('a&amp;b', 1), ['a', '&amp;', 'b']);
});

// ── Pacing ───────────────────────────────────

test('pauseMultiplier picks the strongest pause', () => {
  assert.equal(pauseMultiplier('word'), 1);
  assert.equal(pauseMultiplier('end.'), PAUSE_FACTORS.sentence);
  assert.equal(pauseMultiplier('end."'), PAUSE_FACTORS.sentence);   // closing quote
  assert.equal(pauseMultiplier('then,'), PAUSE_FACTORS.clause);
  assert.equal(pauseMultiplier('1999'), PAUSE_FACTORS.number);
  assert.equal(pauseMultiplier('word', true), PAUSE_FACTORS.clause);           // line end
  assert.equal(pauseMultiplier('word', true, true), PAUSE_FACTORS.paragraph);  // paragraph end
  assert.equal(pauseMultiplier('end.', true, false), PAUSE_FACTORS.sentence);  // sentence beats line end
});

test('pauseMultiplier scales with intensity', () => {
  assert.equal(pauseMultiplier('end.', false, false, 0), 1);
  assert.equal(pauseMultiplier('end.', false, false, 0.5), 1.5);
  assert.equal(pauseMultiplier('end.', false, false, 1.5), 2.5);
});

test('softStartFactor ramps down then holds at 1', () => {
  assert.deepEqual([0, 1, 2, 3, 10].map(softStartFactor), [1.6, 1.3, 1.1, 1, 1]);
});

test('wordDelayMs: beat + long-word bonus, times multiplier, with optional floor', () => {
  assert.equal(wordDelayMs(300, 'cat'), 200);
  assert.equal(wordDelayMs(300, null), 200);            // treated as five letters
  assert.equal(wordDelayMs(300, 'wonderful'), 232);     // +4 letters × 8 ms
  assert.equal(wordDelayMs(300, 'cat', 2), 400);
  assert.equal(wordDelayMs(900, 'cat'), 67);
  assert.equal(wordDelayMs(900, 'cat', 1, 120), 120);   // floor applies
  assert.equal(wordDelayMs(300, 'cat', 1, 120), 200);   // floor below the delay: no effect
});

// ── Speed ────────────────────────────────────

test('readingSpeedOf tolerates junk and clamps to 100–1000', () => {
  assert.equal(readingSpeedOf(undefined), 300);
  assert.equal(readingSpeedOf('abc'), 300);
  assert.equal(readingSpeedOf('450'), 450);
  assert.equal(readingSpeedOf(50), 100);
  assert.equal(readingSpeedOf(5000), 1000);
});

test('clampReadingSpeed also snaps to the 25 WPM step', () => {
  assert.equal(clampReadingSpeed(337), 325);
  assert.equal(clampReadingSpeed(338), 350);
  assert.equal(clampReadingSpeed(NaN), 300);
  assert.equal(clampReadingSpeed(2000), 1000);
});

test('passageWpm scales author speeds to the reader', () => {
  assert.equal(passageWpm({ readingSpeed: 300 }), 300);                       // no {speed:}
  assert.equal(passageWpm({ readingSpeed: 450 }), 450);
  assert.equal(passageWpm({ passageSpeed: 240, readingSpeed: 300 }), 240);
  assert.equal(passageWpm({ passageSpeed: 240, readingSpeed: 600 }), 480);    // 20% slower stays 20% slower
  assert.equal(passageWpm({ passageSpeed: 500, readingSpeed: 1000 }), 1500);  // capped at SPEED_MAX
  assert.equal(passageWpm({ passageSpeed: 200, readingSpeed: 100 }), 100);    // floored at SPEED_MIN
});

test('passageWpm: lock ignores {speed:}, hard mode overrides everything', () => {
  assert.equal(passageWpm({ passageSpeed: 240, readingSpeed: 600, lockSpeed: true }), 600);
  assert.equal(passageWpm({ passageSpeed: 240, readingSpeed: 600, hardMode: true }), HARD_MODE_WPM);
  assert.equal(passageWpm({ passageSpeed: 240, readingSpeed: 600, lockSpeed: true, hardMode: true }), HARD_MODE_WPM);
});

test('nextReadingSpeed steps by 25 and stops at the ends', () => {
  assert.equal(nextReadingSpeed(300, 1), 325);
  assert.equal(nextReadingSpeed(300, -1), 275);
  assert.equal(nextReadingSpeed(1000, 1), 1000);
  assert.equal(nextReadingSpeed(100, -1), 100);
});

// ── Difficulty, words per step, context words ─

test('readingMode: Normal uses your settings', () => {
  const m = readingMode({ difficulty: 'normal', pauseIntensity: 0.5, wordsPerStep: 2, contextWords: true });
  assert.equal(m.pauseIntensity, 0.5);
  assert.equal(m.wordsPerStep, 2);
  assert.equal(m.contextWords, false);   // context words need one word per step
  assert.equal(readingMode({ contextWords: true }).contextWords, true);
});

test('readingMode: Easy forces context words and strong pacing', () => {
  const m = readingMode({ difficulty: 'easy', pauseIntensity: 0, contextWords: false });
  assert.equal(m.easy, true);
  assert.equal(m.pauseIntensity, 1.5);
  assert.equal(m.contextWords, true);
  assert.equal(readingMode({ difficulty: 'easy', wordsPerStep: 3 }).contextWords, false);
});

test('readingMode: Hard turns everything off; old hardMode saves still count', () => {
  const m = readingMode({ difficulty: 'hard', wordsPerStep: 3, contextWords: true, pauseIntensity: 1.5 });
  assert.deepEqual([m.hard, m.wordsPerStep, m.contextWords, m.pauseIntensity], [true, 1, false, 0]);
  assert.equal(readingMode({ hardMode: true }).difficulty, 'hard');
  assert.equal(readingMode({ hardMode: true, difficulty: 'easy' }).difficulty, 'easy');
  assert.equal(readingMode({ difficulty: 'silly' }).difficulty, 'normal');
  assert.equal(readingMode({ wordsPerStep: 9 }).wordsPerStep, 3);
});

const tok = (rawText, extra = {}) => ({ html: rawText, rawText, ...extra });
const texts = steps => steps.map(step => step.map(t => t.rawText).join(' '));

test('chunkLine groups words, ending a group at punctuation', () => {
  const line = 'The path splits in two, and the left way is dark.'.split(' ').map(w => tok(w));
  assert.deepEqual(texts(chunkLine(line, 1)), line.map(t => t.rawText));
  assert.deepEqual(texts(chunkLine(line, 2)),
    ['The path', 'splits in', 'two,', 'and the', 'left way', 'is dark.']);
  assert.deepEqual(texts(chunkLine(line, 3)),
    ['The path splits', 'in two,', 'and the left', 'way is dark.']);
});

test('chunkLine splits a phrase evenly rather than leaving one word over', () => {
  const words = text => text.split(' ').map(w => tok(w));
  assert.deepEqual(texts(chunkLine(words('What do you do?'), 3)), ['What do', 'you do?']);
  assert.deepEqual(texts(chunkLine(words('sound of running water.'), 3)), ['sound of', 'running water.']);
  assert.deepEqual(texts(chunkLine(words('a b c d e f g'), 3)), ['a b c', 'd e', 'f g']);
});

test('chunkLine keeps effect words alone, unless effects are skipped', () => {
  const line = [tok('it'), tok('grows'), tok('louder', { wpmBoost: 50 }), tok('and'), tok('BANG', { flash: true }), tok('now')];
  assert.deepEqual(texts(chunkLine(line, 3)), ['it grows', 'louder', 'and', 'BANG', 'now']);
  assert.deepEqual(texts(chunkLine(line, 3, { effects: false })), ['it grows louder', 'and BANG now']);
});

test('chunkDelayMs adds up the words, and matches wordDelayMs for one', () => {
  for (const [wpm, text, m, min] of [[300, 'cat', 1, 0], [450, 'wonderful', 1.6, 0], [900, 'a', 2.2, 120]]) {
    assert.equal(chunkDelayMs(wpm, [text], m, min), wordDelayMs(wpm, text, m, min));
  }
  assert.equal(chunkDelayMs(300, ['the', 'dark'], 1), 400);
  assert.equal(chunkDelayMs(300, ['the', 'wonderful'], 1), 432);
  assert.equal(chunkDelayMs(900, ['a', 'b', 'c'], 1, 120), 360);   // floor is per word
});

test('neighbourWords crosses lines but stops at anything else', () => {
  const words = (...ws) => ({ type: 'words', words: ws.map(w => tok(w)) });
  const segs = [words('one', 'two'), words('three'), { type: 'set', expr: 'x = 1' }, words('four', 'five')];
  const at = (s, w) => { const { prev, next } = neighbourWords(segs, s, w); return [prev?.rawText ?? null, next?.rawText ?? null]; };
  assert.deepEqual(at(0, 0), [null, 'two']);
  assert.deepEqual(at(0, 1), ['one', 'three']);    // across a line break
  assert.deepEqual(at(1, 0), ['two', null]);       // stops before {set:}
  assert.deepEqual(at(3, 0), [null, 'five']);      // and after it
  assert.deepEqual(at(3, 1), ['four', null]);
});

// ── Stats ────────────────────────────────────

test('formatDuration rounds to whole seconds as m:ss', () => {
  assert.deepEqual([0, 999, 59499, 59500, 412000].map(formatDuration),
    ['0:00', '0:01', '0:59', '1:00', '6:52']);
});

test('effectiveWpm needs at least a second of reading', () => {
  assert.equal(effectiveWpm(10, 999), '—');
  assert.equal(effectiveWpm(300, 60000), 300);
  assert.equal(effectiveWpm(100, 15000), 400);
});

// ── Variables ────────────────────────────────

test('evalSet handles every operator and treats unset vars as 0', () => {
  const vars = {};
  evalSet(vars, 'score += 2');
  evalSet(vars, 'score *= 3');
  evalSet(vars, 'score -= 1');
  evalSet(vars, 'score /= 5');
  evalSet(vars, 'name = Bob');
  evalSet(vars, 'has_key = true');
  evalSet(vars, 'not valid');
  assert.deepEqual(vars, { score: 1, name: 'Bob', has_key: true });
});

test('random(lo, hi) stays in range and random(a, b, c) picks a listed value', () => {
  const random = seededRandom(7);
  for (let i = 0; i < 200; i++) {
    const n = resolveRhs('random(3, 1)', random);
    assert.ok(Number.isInteger(n) && n >= 1 && n <= 3, `got ${n}`);
    assert.ok(['sword', 'shield', 2].includes(resolveRhs('random(sword, shield, 2)', random)));
  }
  assert.equal(resolveRhs('random(5, 5)', random), 5);
});

test('evalCondition: comparisons, truthiness and negation', () => {
  const vars = { score: 2, has_key: true, name: 'Bob', flag: false };
  assert.equal(evalCondition(vars, 'score >= 2'), true);
  assert.equal(evalCondition(vars, 'score < 2'), false);
  assert.equal(evalCondition(vars, 'missing < 1'), true);   // unset counts as 0
  assert.equal(evalCondition(vars, 'name == Bob'), true);
  assert.equal(evalCondition(vars, 'has_key'), true);
  assert.equal(evalCondition(vars, '!flag'), true);
  assert.equal(evalCondition(vars, 'missing'), false);
  assert.equal(evalCondition(vars, ''), false);
});

test('resolveVars fills {{name}} and blanks unknown names', () => {
  assert.equal(resolveVars({ hp: 3 }, 'HP: {{hp}}{{nope}}!'), 'HP: 3!');
});

// ── Parser ───────────────────────────────────

const SAMPLE = `# Test

###start###
{speed: 250}
Hello **bold** world.
A second line, ^^fast^^ here.

{set: score += 1}
{if: score >= 1}
You scored {{score}}.
{/if}
___
{choices}
[Go on]<<end>>
{/choices}

###end###
The end.
{stats}`;

test('parser builds passages, segments and tokens', () => {
  const { title, passages } = new RSVPParser().parse(SAMPLE);
  assert.equal(title, 'Test');
  assert.deepEqual(Object.keys(passages), ['start', 'end']);

  const start = passages.start;
  assert.equal(start.settings.speed, 250);
  assert.deepEqual(start.segments.map(s => s.type), ['words', 'words', 'set', 'if', 'pause', 'choices']);

  const [line1, line2] = start.segments;
  assert.equal(line1.words[1].html, '<strong>bold</strong>');
  assert.equal(line1.words[1].rawText, 'bold');
  assert.equal(line2.words[3].wpmBoost, 50);       // ^^fast^^
  assert.equal(line2.paragraphEnd, true);          // blank line follows

  assert.equal(start.segments[3].condition, 'score >= 1');
  assert.deepEqual(start.segments[5].choices, [{ text: 'Go on', dest: 'end', condition: null }]);

  assert.equal(passages.end.settings.speed, 300);  // default when no {speed:}
  assert.equal(passages.end.segments.at(-1).type, 'stats');
});

test('a passage can set the place name shown in the header', () => {
  const { passages } = new RSVPParser().parse('###a###\n{speed: 280, place: The Still Lake}\nHello.\n\n###b###\n{place: Wren\'s Store}\nHi.');
  assert.equal(passages.a.settings.place, 'The Still Lake');
  assert.equal(passages.a.settings.speed, 280);
  assert.equal(passages.b.settings.place, "Wren's Store");
  assert.equal(passages.b.segments[0].words[0].rawText, 'Hi.');   // the settings line isn't read out
});

test('a line starting with %% is a comment, with or without a closing %%', () => {
  const words = new RSVPParser().parse('###a###\n%% closed %%\n%% not closed\nHello.').passages.a.segments
    .flatMap(s => s.type === 'words' ? s.words.map(w => w.rawText) : []);
  assert.deepEqual(words, ['Hello.']);
});

test('spell-out and flash markers allow punctuation outside them', () => {
  const words = new RSVPParser().parse('###a###\nrunning !!water!!. "??Run!??" ??FIGHT.?? !!fox!! plain!').passages.a.segments[0].words;
  const flags = words.map(w => [w.rawText, w.spelled, w.flash]);
  assert.deepEqual(flags, [
    ['running', false, false],
    ['water.', true, false],
    ['"Run!"', false, true],
    ['FIGHT.', false, true],
    ['fox', true, false],
    ['plain!', false, false],
  ]);
});

test('chapters: names (quoted if they contain commas) and the contents list', () => {
  const { passages } = new RSVPParser().parse([
    '###opening###', '{speed: 250, chapter: "Book One, Chapter I"}', 'one two three',
    '###aside###', 'four',
    '###later###', '{place: The Lake, chapter: The End}', 'five six',
  ].join('\n'));
  assert.equal(passages.opening.settings.chapter, 'Book One, Chapter I');
  assert.equal(passages.opening.settings.speed, 250);
  assert.equal(passages.later.settings.place, 'The Lake');
  const { chapters, chapterOf } = storyContents(passages);
  assert.deepEqual(chapters, [
    { title: 'Book One, Chapter I', passage: 'opening', words: 4 },   // runs on into "aside"
    { title: 'The End', passage: 'later', words: 2 },
  ]);
  assert.deepEqual(chapterOf, { opening: 0, aside: 0, later: 1 });
  assert.deepEqual(storyContents(new RSVPParser().parse('###a###\nhi').passages).chapters, []);
});

// Play a story to its end, taking the first choice, as the engine would:
// quiz_mode and the quiz_* variables set, quizzes skipped in reading mode and
// answered (right, unless rightAnswers is false) in quiz mode.
function walk(passages, quizMode, { start = Object.keys(passages)[0], vars = {}, rightAnswers = true } = {}) {
  const visited = [];
  const text = [];
  const total = countQuizzes(passages);
  vars.quiz_answers = vars.quiz_answers || {};
  const syncQuiz = () => {
    const r = quizResult(vars.quiz_answers, total);
    Object.assign(vars, { quiz_asked: r.asked, quiz_score: r.score, quiz_total: r.total, quiz_complete: r.complete });
  };
  const say = segs => segs.forEach(s => s.type === 'words' && text.push(resolveVars(vars, s.words.map(w => w.rawText).join(' '))));
  let name = start;
  for (let guard = 0; guard < 500; guard++) {
    visited.push(name);
    vars[QUIZ_VAR] = quizMode;
    syncQuiz();
    const segs = structuredClone(passages[name].segments);
    let next = null;
    for (let i = 0; i < segs.length && !next; i++) {
      const seg = segs[i];
      if (seg.type === 'set') evalSet(vars, seg.expr);
      if (seg.type === 'words') say([seg]);
      if (seg.type === 'if' && evalCondition(vars, seg.condition)) segs.splice(i + 1, 0, ...seg.segments);
      if (seg.type === 'quiz' && quizMode) {
        say(seg.question);
        if (!(seg.id in vars.quiz_answers)) vars.quiz_answers[seg.id] = rightAnswers;
        syncQuiz();
        say(seg.feedback);
      }
      if (seg.type === 'quizscore') text.push(quizSummary(quizResult(vars.quiz_answers, total), quizMode));
      if (seg.type === 'jump') next = seg.dest;
      if (seg.type === 'choices') {
        if (seg.choices[0].dest === Object.keys(passages)[0]) return { visited, text: text.join(' ') };   // "Read again"
        next = seg.choices[0].dest;
      }
    }
    if (!next) return { visited, text: text.join(' ') };
    name = next;
  }
  throw new Error('story never ended');
}

function loadStory(file) {
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8') + ';this.T = GAME_TEXT', ctx);
  return new RSVPParser().parse(ctx.T).passages;
}

test('{quiz} blocks: question, answers marked {correct}, feedback after ---', () => {
  const { passages } = new RSVPParser().parse([
    '###a###', 'Story text.', '{quiz}', '___', 'What **first**?', '[The eye]{correct}', '[A *cough*]', '---', 'It was the eye.', '{/quiz}', '{quizscore}',
    '###b###', '{if: x}', '{quiz}', 'No feedback here?', '[Yes]{correct}', '[No]', '{/quiz}', '{/if}',
  ].join('\n'));
  const segs = passages.a.segments;
  assert.deepEqual(segs.map(s => s.type), ['words', 'quiz', 'quizscore']);
  const quiz = segs[1];
  assert.equal(quiz.id, 'quiz-0');
  assert.deepEqual(quiz.choices, [{ text: 'The eye', correct: true }, { text: 'A <em>cough</em>', correct: false }]);
  assert.deepEqual(quiz.question.map(s => s.type), ['pause', 'words']);
  assert.equal(quiz.feedback[0].words.map(w => w.rawText).join(' '), 'It was the eye.');
  assert.equal(passages.b.segments[0].segments[0].id, 'quiz-1');
  assert.deepEqual(passages.b.segments[0].segments[0].feedback, []);
  assert.equal(countQuizzes(passages), 2);   // counts quizzes inside {if:} too
});

test('quiz score: first answers only, and the summary line', () => {
  assert.deepEqual(quizResult({ 'quiz-0': true, 'quiz-1': false }, 5), { asked: 2, score: 1, total: 5, complete: false });
  assert.equal(quizResult({ a: true, b: true }, 2).complete, true);
  assert.equal(quizSummary(quizResult({ a: true, b: false, c: true, d: true, e: true }, 5)), 'You scored 4 out of 5.');
  assert.equal(quizSummary(quizResult({ a: true, b: false }, 5)), 'You answered 2 of the 5 questions, and got 1 right.');
  assert.equal(quizSummary(quizResult({}, 5)), '');                       // nothing answered
  assert.equal(quizSummary(quizResult({ a: true }, 5), false), '');       // reading mode
});

test('The Tell-Tale Heart: reading mode skips every question, quiz mode asks them all', () => {
  const passages = loadStory('story-telltale.js');
  assert.equal(storyContents(passages).chapters.length, 5);
  assert.equal(countQuizzes(passages), 5);

  const reading = walk(passages, false);
  assert.deepEqual(reading.visited, ['intro', 'chapter-2', 'chapter-3', 'chapter-4', 'chapter-5', 'ending']);
  assert.doesNotMatch(reading.text, /You scored|You answered \d|%%|troubled the narrator/);

  const quiz = walk(passages, true);
  assert.match(quiz.text, /What first troubled the narrator/);
  assert.match(quiz.text, /You scored 5 out of 5\. Sharp reader\./);
  assert.match(walk(passages, true, { rightAnswers: false }).text, /You scored 0 out of 5\. The eye was watching\./);
});

test('The Tell-Tale Heart: jumping ahead counts only the questions answered, with no verdict', () => {
  const jumped = walk(loadStory('story-telltale.js'), true, { start: 'chapter-4' });
  assert.match(jumped.text, /You answered 2 of the 5 questions, and got 2 right\./);
  assert.doesNotMatch(jumped.text, /out of 5|Sharp reader|%%/);
});

test('every story in the manifest parses, and every choice and jump leads somewhere', () => {
  const root = path.join(__dirname, '..');
  const manifest = {};
  vm.createContext(manifest);
  vm.runInContext(fs.readFileSync(path.join(root, 'stories.js'), 'utf8') + ';this.M = STORY_MANIFEST', manifest);
  for (const file of manifest.M.map(s => `story-${s.id}.js`)) {
    const ctx = {};
    vm.createContext(ctx);
    vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8') + ';this.T = GAME_TEXT', ctx);
    const { passages } = new RSVPParser().parse(ctx.T);
    const names = Object.keys(passages);
    assert.ok(names.length > 1, `${file}: no passages`);

    const dests = [];
    const walk = segs => segs.forEach(s => {
      if (s.type === 'choices') s.choices.forEach(c => dests.push(c.dest));
      if (s.type === 'jump') dests.push(s.dest);
      if (s.type === 'if') walk(s.segments);
    });
    names.forEach(n => walk(passages[n].segments));
    for (const d of dests) assert.ok(names.includes(d), `${file}: choice leads to missing passage "${d}"`);
  }
});
