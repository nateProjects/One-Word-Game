// RSVP Story Engine: pure core
// Everything that doesn't touch the page: the story parser, focus letter and
// word splitting, pacing, word timing, speed scaling, stats maths, difficulty,
// word grouping and the {set:} / {if:} / {{var}} logic. Loaded as a plain script by the pages and
// the service worker, and with require() by the Node tests (see tests/).

// Natural pacing: how much longer a word stays up, at pauseIntensity 1.
// The final multiplier is 1 + (factor - 1) * intensity.
const PAUSE_FACTORS = {
  sentence:  2.0,   // ends with . ! ? …
  clause:    1.5,   // ends with , ; : — –  (also: end of a line inside a paragraph)
  number:    1.8,   // contains a digit
  paragraph: 2.2,   // last word before a blank line
};

const TRAILING_CLOSERS = `["'”’)\\]]*$`;
const SENTENCE_END_RE  = new RegExp(`[.!?…]${TRAILING_CLOSERS}`);
const CLAUSE_END_RE    = new RegExp(`[,;:—–]${TRAILING_CLOSERS}`);

// Soft start: the first words after an interruption (start, pause, choice,
// countdown) stay up longer so the eye can settle.
const SOFT_START_FACTORS = [1.6, 1.3, 1.1];

// Speed. The reader's reading speed (settings.startingSpeed) is a baseline:
// a passage without {speed:} plays at exactly that speed, and passages with
// their own {speed:} scale in proportion to PASSAGE_BASE_WPM, so a passage the
// author made 20% slower stays 20% slower at any reading speed.
const PASSAGE_BASE_WPM = 300;
const SPEED_STEP = 25;            // ↑/↓ keys, ▲/▼ buttons, vertical swipes, slider steps
const READING_MIN = 100;          // reading speed range
const READING_MAX = 1000;
const SPEED_MIN  = 100;           // effective per-passage range
const SPEED_MAX  = 1500;
const HARD_MODE_WPM = 900;

// Difficulty ladder. Easy turns on context words and strong natural pacing;
// Hard is fixed speed with no help. Words per step goes up to MAX_WORDS_PER_STEP.
const DIFFICULTIES = ['easy', 'normal', 'hard'];
const EASY_PAUSE_INTENSITY = 1.5;
const MAX_WORDS_PER_STEP = 3;

function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }

function formatDuration(ms) {
  const total = Math.round(ms / 1000);
  const m = Math.floor(total / 60);
  const sec = String(total % 60).padStart(2, '0');
  return `${m}:${sec}`;
}

const ENTITY_RE = /^&(#\d+|#x[\da-f]+|\w+);/i;

// Strip tags and collapse entities to one placeholder char, so lengths match
// what splitHtmlAt() counts.
function htmlToPlain(html) {
  return html.replace(/<[^>]*>/g, '').replace(/&(#\d+|#x[\da-f]+|\w+);/gi, '&');
}

// Optimal recognition point: about a third of the way into the word,
// ignoring leading/trailing punctuation. Tokens with no letters are centred.
function focusIndex(plain) {
  const lead = plain.match(/^[^\p{L}\p{N}]*/u)[0].length;
  const core = plain.slice(lead).replace(/[^\p{L}\p{N}]+$/u, '');
  const n = core.length;
  if (n === 0) return Math.max(0, Math.floor((plain.length - 1) / 2));
  return lead + (n <= 1 ? 0 : n <= 5 ? 1 : n <= 9 ? 2 : 3);
}

// Split an HTML fragment into [before, focus char, after] at a plain-text
// index, closing and reopening any formatting tags that span a split.
function splitHtmlAt(html, index) {
  const parts = ['', '', ''];
  const open = [];
  const reopen   = () => open.join('');
  const closeAll = () => open.slice().reverse()
    .map(t => `</${t.match(/^<\s*([\w-]+)/)[1]}>`).join('');

  let part = 0;
  let charIndex = 0;
  let i = 0;
  while (i < html.length) {
    if (html[i] === '<') {
      const end = html.indexOf('>', i);
      if (end !== -1) {
        const tag = html.slice(i, end + 1);
        if (tag.startsWith('</')) open.pop();
        else if (!tag.endsWith('/>')) open.push(tag);
        parts[part] += tag;
        i = end + 1;
        continue;
      }
    }
    const entity = html[i] === '&' ? html.slice(i).match(ENTITY_RE) : null;
    const ch = entity ? entity[0] : html[i];
    const target = charIndex < index ? 0 : charIndex === index ? 1 : 2;
    if (target !== part) {
      parts[part] += closeAll();
      part = target;
      parts[part] += reopen();
    }
    parts[part] += ch;
    i += ch.length;
    charIndex++;
  }
  return parts;
}

// Effective WPM over a reading time, or '—' under a second (too short to mean anything).
function effectiveWpm(words, ms) {
  return ms >= 1000 ? Math.round(words / (ms / 60000)) : '—';
}

// ── Speed ─────────────────────────────────────

// The reader's reading speed from a stored value, tolerating junk.
function readingSpeedOf(value) {
  return clamp(Number(value) || PASSAGE_BASE_WPM, READING_MIN, READING_MAX);
}

// Same, snapped to SPEED_STEP: used when saving a speed from a slider or old settings.
function clampReadingSpeed(wpm) {
  const n = Math.round(Number(wpm) / SPEED_STEP) * SPEED_STEP;
  if (!Number.isFinite(n)) return PASSAGE_BASE_WPM;
  return clamp(n, READING_MIN, READING_MAX);
}

// Hard mode: everything at HARD_MODE_WPM. Lock: everything at the reading
// speed, ignoring {speed:}. Otherwise: the passage's speed scaled to the reader.
function passageWpm({ passageSpeed, readingSpeed, lockSpeed = false, hardMode = false }) {
  if (hardMode) return HARD_MODE_WPM;
  const reading = readingSpeedOf(readingSpeed);
  if (lockSpeed) return reading;
  const passage = passageSpeed || PASSAGE_BASE_WPM;
  return clamp(Math.round(passage * reading / PASSAGE_BASE_WPM), SPEED_MIN, SPEED_MAX);
}

// One ↑/↓ step (direction +1 / -1) from the current reading speed, kept in range.
function nextReadingSpeed(current, direction) {
  return clamp(readingSpeedOf(current) + direction * SPEED_STEP, READING_MIN, READING_MAX);
}

// ── Timing ────────────────────────────────────

// How long a word stays up: one beat at this WPM, plus 8 ms per letter past
// five, times the pause multiplier, never under minWordMs (0 = no floor).
// text null/undefined counts as an average five-letter word.
function wordDelayMs(wpm, text, multiplier = 1, minWordMs = 0) {
  const base = Math.round(60000 / wpm);
  const len = text ? text.length : 5;
  const lengthBonus = Math.max(0, (len - 5) * 8);
  const raw = Math.round((base + lengthBonus) * multiplier);
  return minWordMs ? Math.max(minWordMs, raw) : raw;
}

// Extra display time for punctuation, numbers and line/paragraph ends, scaled
// by intensity (0 = off, 1 = PAUSE_FACTORS as written).
function pauseMultiplier(plainText, lineEnd = false, paragraphEnd = false, intensity = 1) {
  intensity = Number(intensity);
  if (!intensity) return 1;

  let factor = 1;
  if (SENTENCE_END_RE.test(plainText))     factor = PAUSE_FACTORS.sentence;
  else if (CLAUSE_END_RE.test(plainText))  factor = PAUSE_FACTORS.clause;
  else if (/\d/.test(plainText))           factor = PAUSE_FACTORS.number;

  if (paragraphEnd)  factor = Math.max(factor, PAUSE_FACTORS.paragraph);
  else if (lineEnd)  factor = Math.max(factor, PAUSE_FACTORS.clause);

  return 1 + (factor - 1) * intensity;
}

// Soft start multiplier for the nth word (0-based) after an interruption.
function softStartFactor(step) {
  return SOFT_START_FACTORS[step] ?? 1;
}

// ── Difficulty, words per step, context words ─

// What the reader's settings add up to. difficulty wins; older saves with
// only hardMode still work. Context words show only with one word per step.
function readingMode(settings = {}) {
  const difficulty = DIFFICULTIES.includes(settings.difficulty)
    ? settings.difficulty
    : (settings.hardMode ? 'hard' : 'normal');
  const hard = difficulty === 'hard';
  const easy = difficulty === 'easy';
  const wordsPerStep = hard ? 1 : clamp(Math.round(Number(settings.wordsPerStep) || 1), 1, MAX_WORDS_PER_STEP);
  return {
    difficulty, hard, easy, wordsPerStep,
    pauseIntensity: hard ? 0 : easy ? EASY_PAUSE_INTENSITY : Number(settings.pauseIntensity ?? 1),
    contextWords: !hard && wordsPerStep === 1 && (easy || !!settings.contextWords),
  };
}

// Words with a text effect (flash, spelled out, ^^speed^^) are always shown alone.
function hasEffect(token) {
  return !!(token.flash || token.spelled || token.wpmBoost);
}

// How many words, from words[start], to show together as one step. A phrase
// runs to the next sentence or clause punctuation (so the pause falls at the
// end of a group), the end of the line, or an effect word, which always gets
// a step of its own. Each phrase is split into as few groups of up to size
// as possible, as evenly as possible: 4 words at size 3 go 2 + 2, not 3 + 1.
// effects: false when effects are skipped, so effect words group like any other.
function chunkLength(words, start, size, { effects = true } = {}) {
  if (size <= 1) return 1;
  let phrase = 0;
  for (let i = start; i < words.length; i++) {
    if (effects && hasEffect(words[i])) break;
    phrase++;
    const plain = words[i].rawText || '';
    if (SENTENCE_END_RE.test(plain) || CLAUSE_END_RE.test(plain)) break;
  }
  if (phrase === 0) return 1;                        // an effect word: alone
  return Math.ceil(phrase / Math.ceil(phrase / size));
}

// A whole line split into steps (arrays of tokens), as the engine would show it.
function chunkLine(words, size, options) {
  const steps = [];
  for (let i = 0; i < words.length; ) {
    const n = chunkLength(words, i, size, options);
    steps.push(words.slice(i, i + n));
    i += n;
  }
  return steps;
}

// Display time for several words shown together: the sum of their one-at-a-
// time beats and long-word bonuses, times the multiplier, so WPM keeps its
// meaning. For a single word this equals wordDelayMs().
function chunkDelayMs(wpm, texts, multiplier = 1, minWordMs = 0) {
  const base = Math.round(60000 / wpm);
  const total = texts.reduce((sum, text) => {
    const len = text ? text.length : 5;
    return sum + base + Math.max(0, (len - 5) * 8);
  }, 0);
  const raw = Math.round(total * multiplier);
  return minWordMs ? Math.max(minWordMs * texts.length, raw) : raw;
}

// The words either side of segments[segIndex].words[wordIndex], for context
// words. Crosses line breaks but stops at anything that isn't plain words
// ({set:}, {if:}, pauses, choices...), so it never shows text from a branch
// that might not happen or a {{var}} before it changes. null where none.
function neighbourWords(segments, segIndex, wordIndex) {
  const find = (s, w, step) => {
    while (segments[s] && segments[s].type === 'words') {
      const words = segments[s].words;
      if (w >= 0 && w < words.length) return words[w];
      s += step;
      if (!segments[s] || segments[s].type !== 'words') break;
      w = step > 0 ? 0 : segments[s].words.length - 1;
    }
    return null;
  };
  return { prev: find(segIndex, wordIndex - 1, -1), next: find(segIndex, wordIndex + 1, 1) };
}

// ── Chapters ─────────────────────────────────

// The variable stories test to step around comprehension questions:
// {if: !quiz_mode} <<next-chapter>> {/if}. Set by the engine on every passage.
const QUIZ_VAR = 'quiz_mode';

// Contents of a story: every passage with {chapter: ...} starts a chapter, in
// the order the passages appear in the file. Each chapter runs until the next
// one starts, and its word count covers all the passages in between.
// chapterOf maps each passage name to its chapter's index (-1 before the first).
// (Passage names that are whole numbers, like 12, would be reordered by
// JavaScript, so chapter passages need names with letters in.)
function storyContents(passages) {
  const chapters = [];
  const chapterOf = {};
  const countWords = segs => segs.reduce((n, s) =>
    n + (s.type === 'words' ? s.words.length : s.type === 'if' ? countWords(s.segments) : 0), 0);
  for (const [name, passage] of Object.entries(passages)) {
    if (passage.settings.chapter) chapters.push({ title: passage.settings.chapter, passage: name, words: 0 });
    chapterOf[name] = chapters.length - 1;
    if (chapters.length) chapters[chapters.length - 1].words += countWords(passage.segments);
  }
  return { chapters, chapterOf };
}

// ── Quizzes ──────────────────────────────────

// Every {quiz} block in a story, including ones inside {if:} blocks.
function countQuizzes(passages) {
  const count = segs => segs.reduce((n, s) =>
    n + (s.type === 'quiz' ? 1 : s.type === 'if' ? count(s.segments) : 0), 0);
  return Object.values(passages).reduce((n, p) => n + count(p.segments), 0);
}

// answers: { quizId: true/false } for the questions answered so far (first
// answer only). complete: every question in the story has been answered.
function quizResult(answers = {}, total = 0) {
  const values = Object.values(answers);
  const asked = values.length;
  return { asked, score: values.filter(Boolean).length, total, complete: total > 0 && asked >= total };
}

// What {quizscore} says: nothing in reading mode or if no questions were
// answered; otherwise a score that only counts the questions answered.
function quizSummary({ asked, score, total }, quizMode = true) {
  if (!quizMode || !asked) return '';
  if (asked >= total) return `You scored ${score} out of ${total}.`;
  return `You answered ${asked} of the ${total} questions, and got ${score} right.`;
}

// ── Variables: {set:}, {if:}, {{var}} ─────────
// random is injectable so tests can make random(...) deterministic.

function parseLiteral(s) {
  return s === 'true' ? true : s === 'false' ? false : isNaN(s) ? s : Number(s);
}

// Right-hand side of {set:}: a literal, random(lo, hi) or random(a, b, c...).
function resolveRhs(raw, random = Math.random) {
  const s = raw.trim();
  const m = s.match(/^random\((.+)\)$/);
  if (m) {
    const args = m[1].split(',').map(a => a.trim());
    if (args.length === 2 && !isNaN(args[0]) && !isNaN(args[1])) {
      const lo = Math.min(Number(args[0]), Number(args[1]));
      const hi = Math.max(Number(args[0]), Number(args[1]));
      return Math.floor(random() * (hi - lo + 1)) + lo;
    }
    return parseLiteral(args[Math.floor(random() * args.length)]);
  }
  return parseLiteral(s);
}

// Apply "name op value" (=, +=, -=, *=, /=) to vars in place. Bad syntax is ignored.
function evalSet(vars, expr, random = Math.random) {
  const m = expr.trim().match(/^(\w+)\s*(\+=|-=|\*=|\/=|=)\s*(.+)$/);
  if (!m) return vars;
  const [, name, op, raw] = m;
  const val = resolveRhs(raw, random);
  switch (op) {
    case '=':  vars[name] = val; break;
    case '+=': vars[name] = (vars[name] ?? 0) + val; break;
    case '-=': vars[name] = (vars[name] ?? 0) - val; break;
    case '*=': vars[name] = (vars[name] ?? 0) * val; break;
    case '/=': vars[name] = (vars[name] ?? 0) / val; break;
  }
  return vars;
}

// "name op value" comparison, "name" (truthy) or "!name". Unset vars compare as 0.
function evalCondition(vars, expr) {
  if (!expr) return false;
  const str = expr.trim();
  const cmp = str.match(/^(\w+)\s*(>=|<=|>|<|==|!=)\s*(.+)$/);
  if (cmp) {
    const [, name, op, raw] = cmp;
    const left = vars[name] ?? 0;
    const right = isNaN(raw) ? (raw === 'true' ? true : raw === 'false' ? false : raw) : Number(raw);
    switch (op) {
      case '>=': return left >= right;
      case '<=': return left <= right;
      case '>':  return left >  right;
      case '<':  return left <  right;
      case '==': return left == right;
      case '!=': return left != right;
    }
  }
  if (str.startsWith('!')) return !vars[str.slice(1).trim()];
  return !!vars[str];
}

// Replace {{name}} with the variable's value ('' if unset).
function resolveVars(vars, text) {
  return text.replace(/\{\{(\w+)\}\}/g, (_, name) => vars[name] ?? '');
}

// A whole word in !!spell-out!! or ??flash?? markers, allowing punctuation
// outside them: "!!water!!." or '"??Run!??"'. Groups: lead, marker, inner, trail.
const EFFECT_WORD_RE = /^([("'“‘\[]*)(!!|\?\?)(.+?)\2([.,;:!?…"'”’)\]—–-]*)$/;

// ─────────────────────────────────────────────
//  PARSER
// ─────────────────────────────────────────────
class RSVPParser {
  parse(text) {
    this.quizCount = 0;   // quiz ids (quiz-0, quiz-1...) follow file order
    const lines = text.split('\n');
    const passages = {};
    let gameTitle = '';
    let currentName = null;
    let currentLines = [];

    for (const line of lines) {
      const trimmed = line.trim();

      // Game title
      if (!gameTitle && /^#\s+(.+)$/.test(trimmed) && !/^##/.test(trimmed)) {
        gameTitle = trimmed.replace(/^#\s+/, '');
        continue;
      }

      // Passage header ###name###
      const passageMatch = trimmed.match(/^###(.+?)###$/);
      if (passageMatch) {
        if (currentName !== null) {
          passages[currentName] = this.parsePassage(currentLines);
        }
        currentName = passageMatch[1].trim();
        currentLines = [];
        continue;
      }

      if (currentName !== null) {
        currentLines.push(line);
      }
    }

    if (currentName !== null) {
      passages[currentName] = this.parsePassage(currentLines);
    }

    return { title: gameTitle, passages };
  }

  parsePassage(lines, inheritedSettings = null) {
    const passage = {
      settings: inheritedSettings ? { ...inheritedSettings } : { speed: 300, anchor: false },
      segments: []
    };

    let i = 0;
    const joined = lines.join('\n');

    // Extract settings block at top
    const settingsMatch = joined.match(/^\s*\{([^}]+)\}/);
    if (settingsMatch) {
      this.applySettings(passage.settings, settingsMatch[1]);
    }

    // Work through lines
    while (i < lines.length) {
      const line = lines[i].trim();

      // Skip settings block (but not {choices...}, {set...}, {if...}, {quiz...} or {stats})
      if (line.match(/^\{[^}]+\}$/) && !line.startsWith('{choices') && !line.startsWith('{set') && !line.startsWith('{if') && !line.startsWith('{/if') && !line.startsWith('{quiz') && line !== '{stats}') {
        i++; continue;
      }

      // Quiz score line {quizscore}: the engine fills in the text
      if (line === '{quizscore}') {
        passage.segments.push({ type: 'quizscore' });
        i++; continue;
      }

      // Comprehension question {quiz} ... {/quiz}:
      //   question text, then [answer] lines ([right answer]{correct}),
      //   then optional --- and feedback shown after answering.
      if (line === '{quiz}') {
        const body = [];
        i++;
        while (i < lines.length && lines[i].trim() !== '{/quiz}') body.push(lines[i++]);
        i++; // past {/quiz}
        const split = body.findIndex(l => l.trim() === '---');
        const askLines = split === -1 ? body : body.slice(0, split);
        const feedbackLines = split === -1 ? [] : body.slice(split + 1);
        const choices = [];
        const questionLines = [];
        for (const l of askLines) {
          const m = l.trim().match(/^\[(.+?)\](\{correct\})?$/);
          if (m) choices.push({ text: this.applyInlineFormatting(m[1]), correct: !!m[2] });
          else questionLines.push(l);
        }
        passage.segments.push({
          type: 'quiz',
          id: `quiz-${this.quizCount++}`,
          question: this.parsePassage(questionLines, passage.settings).segments,
          choices,
          feedback: this.parsePassage(feedbackLines, passage.settings).segments,
        });
        continue;
      }

      // Reading stats card {stats}
      if (line === '{stats}') {
        passage.segments.push({ type: 'stats' });
        i++; continue;
      }

      // Comments %%...%%
      // Comment line: starts with %% (closing %% optional)
      if (line.startsWith('%%')) { i++; continue; }

      // Pause point ___
      if (line === '___') {
        passage.segments.push({ type: 'pause' });
        i++; continue;
      }

      // Countdown ##countdown:321##
      const cdMatch = line.match(/^##countdown:(\d+)##$/);
      if (cdMatch) {
        passage.segments.push({ type: 'countdown', sequence: cdMatch[1].split('') });
        i++; continue;
      }

      // Jump <<destination>>
      const jumpMatch = line.match(/^<<(.+?)>>$/);
      if (jumpMatch) {
        passage.segments.push({ type: 'jump', dest: jumpMatch[1] });
        i++; continue;
      }

      // Variable set — {set: varname op value}  [v1.2]
      if (line.match(/^\{set:/)) {
        const setMatch = line.match(/^\{set:\s*(.+?)\s*\}$/);
        if (setMatch) {
          passage.segments.push({ type: 'set', expr: setMatch[1] });
        }
        i++; continue;
      }

      // Conditional block — {if: condition} ... {/if}
      if (line.match(/^\{if:/)) {
        const condMatch = line.match(/^\{if:\s*(.+?)\s*\}$/);
        const condition = condMatch ? condMatch[1] : null;
        const blockLines = [];
        let depth = 1;
        i++;
        while (i < lines.length && depth > 0) {
          const tl = lines[i].trim();
          if (tl.match(/^\{if:/)) depth++;
          if (tl.match(/^\{\/if\}/)) { depth--; if (depth === 0) break; }
          blockLines.push(lines[i]);
          i++;
        }
        const blockPassage = this.parsePassage(blockLines, passage.settings);
        passage.segments.push({ type: 'if', condition, segments: blockPassage.segments });
        i++; continue;
      }

      // Choices block
      if (line.match(/^\{choices/)) {
        const choicesBlock = [];
        const timerMatch = lines.slice(Math.max(0, i - 3), i).join('\n').match(/@@(\d+)@@/);
        const timer = timerMatch ? parseInt(timerMatch[1]) : 0;
        const modeMatch = line.match(/\{choices:\s*(sequence|rotation|rsvp)\}/);
        const mode = modeMatch ? modeMatch[1] : 'sequence';

        i++;
        while (i < lines.length && !lines[i].trim().match(/^\{\/choices\}/)) {
          const cm = lines[i].trim().match(/^\[(.+?)\]<<(.+?)>>(?:\{if:\s*(.+?)\s*\})?$/);
          if (cm) choicesBlock.push({ text: cm[1], dest: cm[2], condition: cm[3] || null });
          i++;
        }
        passage.segments.push({ type: 'choices', choices: choicesBlock, timer, mode });
        i++; continue;
      }

      // Timer line @@n@@ (standalone — skip, consumed by choices block look-back)
      if (line.match(/^@@\d+@@$/)) { i++; continue; }

      // Text line — tokenise into words
      if (line !== '') {
        const words = this.tokeniseLine(line, passage.settings);
        if (words.length) {
          const paragraphEnd = i + 1 >= lines.length || lines[i + 1].trim() === '';
          passage.segments.push({ type: 'words', words, paragraphEnd });
        }
      }

      i++;
    }

    return passage;
  }

  applySettings(settings, str) {
    const speedMatch = str.match(/speed\s*:\s*(\d+)/);
    if (speedMatch) settings.speed = parseInt(speedMatch[1]);
    if (str.includes('anchor: yes') || str.includes('anchor:yes')) settings.anchor = true;
    // Text settings; quote a value that contains a comma: chapter: "Book One, Chapter I"
    for (const key of ['place', 'chapter']) {
      const m = str.match(new RegExp(`(?:^|,)\\s*${key}\\s*:\\s*(?:"([^"]*)"|([^,]+))`));
      if (m) settings[key] = (m[1] ?? m[2]).trim();
    }
  }

  tokeniseLine(line, settings) {
    const tokens = [];
    const words = line.split(/\s+/).filter(Boolean);

    for (let i = 0; i < words.length; i++) {
      let word = words[i];
      const wpmBoost  = this.getSpeedBoost(word);
      const cleanWord = this.stripSpeedMarkers(word);
      const effect    = cleanWord.match(EFFECT_WORD_RE);
      const spelled   = !!effect && effect[2] === '!!';
      const flash     = !!effect && effect[2] === '??';
      const inner     = effect ? effect[1] + effect[3] + effect[4] : cleanWord;
      const html      = this.applyInlineFormatting(inner);

      tokens.push({
        html,
        spelled,
        flash,
        // Plain text with markup removed but real punctuation (e.g. a single "!") kept
        rawText: html.replace(/<[^>]+>/g, '').replace(/[<>]/g, ''),
        anchor: !!settings.anchor,
        wpmBoost,
        baseSpeed: settings.speed
      });
    }

    return tokens;
  }

  getSpeedBoost(word) {
    const m = word.match(/(\^{2,})/);
    if (!m) return 0;
    return Math.floor(m[1].length / 2) * 50;
  }

  stripSpeedMarkers(word) {
    return word.replace(/\^{2,}(.+?)\^{2,}/, '$1').replace(/^\^+|\^+$/g, '');
  }

  applyInlineFormatting(text) {
    let t = text;
    t = t.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    t = t.replace(/\*(.+?)\*/g, '<em>$1</em>');
    t = t.replace(/~~(.+?)~~/g, '<s>$1</s>');
    t = t.replace(/==(.+?)==/g, '<mark>$1</mark>');
    t = t.replace(/\+\+(.+?)\+\+/g, '<u>$1</u>');
    t = t.replace(/!!(.+?)!!/g, '$1');
    t = t.replace(/\^{2,}(.+?)\^{2,}/g, '$1');
    t = t.replace(/\?\?(.+?)\?\?/g, '$1');
    t = t.replace(/\*\*|\*|~~|==|\+\+|!!|\^{2,}|\?\?/g, '');
    return t;
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    PAUSE_FACTORS, SOFT_START_FACTORS, PASSAGE_BASE_WPM, SPEED_STEP,
    READING_MIN, READING_MAX, SPEED_MIN, SPEED_MAX, HARD_MODE_WPM,
    DIFFICULTIES, EASY_PAUSE_INTENSITY, MAX_WORDS_PER_STEP,
    clamp, formatDuration, effectiveWpm, htmlToPlain, focusIndex, splitHtmlAt,
    readingSpeedOf, clampReadingSpeed, passageWpm, nextReadingSpeed,
    wordDelayMs, pauseMultiplier, softStartFactor,
    QUIZ_VAR, storyContents, countQuizzes, quizResult, quizSummary,
    readingMode, hasEffect, chunkLength, chunkLine, chunkDelayMs, neighbourWords,
    resolveRhs, evalSet, evalCondition, resolveVars,
    RSVPParser,
  };
}
