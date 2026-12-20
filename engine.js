// RSVP Story Engine
// Version 2.9.0

const ENGINE_VERSION = '2.9.3';

const SETTINGS_DEFAULTS = {
  theme:          'system',   // 'system' | 'dark' | 'light'
  anchorLetter:   false,
  pinWords:       true,
  pauseIntensity: 1,
  softStart:      true,
  showStats:      true,
  showProgress:   true,
  textSize:       'medium',
  highContrast:   false,
  startingSpeed:  300,        // reading speed: the reader's baseline WPM
  lockSpeed:      false,
  noPauses:       false,
  skipEffects:    false,
  skipFormatting: false,
  minWordMs:      0,
  difficulty:     'normal',   // 'easy' | 'normal' | 'hard'
  wordsPerStep:   1,          // 1–3 words shown together
  contextWords:   false,      // faded previous/next word either side
  quizMode:       true,       // comprehension questions on (false = reading mode)
};

// Pure logic (parser, timing, speed, variables) lives in rsvp-core.js, which
// must be loaded first.

const SWIPE_MIN_PX = 40;
const CONTEXT_SCALE = 0.6;   // context words' size relative to the word (matches .w-ctx in style.css)

function escapeHtml(text) {
  return String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

// ─────────────────────────────────────────────
//  ENGINE
// ─────────────────────────────────────────────
class RSVPEngine {
  constructor(gameText, settings = {}) {
    this.settings = { ...SETTINGS_DEFAULTS, ...settings };
    this.settings.hardMode = readingMode(this.settings).hard;
    this.parser = new RSVPParser();
    const parsed = this.parser.parse(gameText);
    this.title = parsed.title;
    this.passages = parsed.passages;
    this.firstPassage = Object.keys(this.passages)[0] || null;
    this.contents = storyContents(this.passages);   // chapters, for the contents panel
    this.quizTotal = countQuizzes(this.passages);

    this.currentPassage = null;
    this.segIndex = 0;
    this.wordIndex = 0;
    this.paused = true;
    this.atStart = true;
    this.currentSpeed = 300;

    // reading stats: words shown and active reading time (excludes pauses,
    // choices and countdowns); clockStart is set while words are flowing
    this.stats = { words: 0, ms: 0 };
    this.clockStart = null;
    this.statsShown = false;

    // soft start: index into SOFT_START_FACTORS, reset on each interruption
    this.rampStep = 0;

    // button/rotating choices on screen (sequence or rotation mode)
    this.choiceActive = false;

    // screen wake lock, held while words are flowing
    this.wakeLock = null;
    this.wantWakeLock = false;

    // v1.2: variable store (recognised by parser but not yet evaluated by engine)
    this.vars = {};

    // live mutable copy of the current passage's segments (allows {if} injection)
    this.currentSegments = [];

    // rsvp choice mode state
    this.rsvpChoiceActive = false;
    this.rsvpChoiceCallback = null;

    // sequence choice keyboard nav
    this.activeChoiceIndex = 0;

    this.wordTimeout = null;
    this.rotationInterval = null;
    this.timerInterval = null;

    // DOM refs
    this.wordEl = document.getElementById('word');
    this.wordStageEl = document.getElementById('word-stage');
    this.timerEl = document.getElementById('timer');
    this.choicesEl = document.getElementById('choices');
    this.rotatingEl = document.getElementById('rotating-choice');
    this.rotatingWordEl = document.getElementById('rotating-word');
    this.instructionsEl = document.getElementById('instructions');
    this.passageNameEl = document.getElementById('passage-name');
    this.speedEl = document.getElementById('speed-indicator');
    this.progressFill = document.getElementById('progress-fill');
    this.pauseHint = document.getElementById('pause-hint');
    this.countdownEl = document.getElementById('countdown-display');
    this.startOverlay = document.getElementById('start-overlay');
    this.speedUpBtn = document.getElementById('speed-up');
    this.speedDownBtn = document.getElementById('speed-down');

    const cornerEl = document.getElementById('corner-tl');
    if (cornerEl) cornerEl.textContent = `RSVP//ENGINE v${ENGINE_VERSION}`;

    this.bindEvents();
    this.showStartScreen();
  }

  updateActiveChoice() {
    this.choicesEl.querySelectorAll('.choice-btn').forEach((btn, i) => {
      btn.classList.toggle('active', i === this.activeChoiceIndex);
    });
  }

  bindEvents() {
    document.addEventListener('keydown', e => {
      const btns = this.choicesEl.querySelectorAll('.choice-btn');
      if (btns.length) {
        if (e.code === 'ArrowUp' || e.code === 'ArrowLeft') {
          e.preventDefault();
          this.activeChoiceIndex = (this.activeChoiceIndex - 1 + btns.length) % btns.length;
          this.updateActiveChoice();
        } else if (e.code === 'ArrowDown' || e.code === 'ArrowRight') {
          e.preventDefault();
          this.activeChoiceIndex = (this.activeChoiceIndex + 1) % btns.length;
          this.updateActiveChoice();
        } else if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          btns[this.activeChoiceIndex]?.click();
        } else {
          const num = parseInt(e.key);
          if (!isNaN(num) && num >= 1 && num <= btns.length) {
            e.preventDefault();
            btns[num - 1].click();
          }
        }
        return;
      }
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        this.handleInteract();
      } else if (e.code === 'ArrowUp' || e.code === 'ArrowDown') {
        e.preventDefault();
        this.adjustSpeed(e.code === 'ArrowUp' ? 1 : -1, 'key');
      }
    });

    this.wordStageEl.addEventListener('click', () => this.handleInteract());

    // Tap = pause/resume; vertical swipe = faster (up) / slower (down)
    let touchStart = null;
    this.wordStageEl.addEventListener('touchstart', e => {
      const t = e.changedTouches[0];
      touchStart = { x: t.clientX, y: t.clientY };
    }, { passive: true });
    this.wordStageEl.addEventListener('touchend', e => {
      e.preventDefault();
      const t = e.changedTouches[0];
      const dx = touchStart ? t.clientX - touchStart.x : 0;
      const dy = touchStart ? t.clientY - touchStart.y : 0;
      touchStart = null;
      if (Math.abs(dy) >= SWIPE_MIN_PX && Math.abs(dy) > Math.abs(dx) * 1.5) {
        this.adjustSpeed(dy < 0 ? 1 : -1, 'swipe');
        return;
      }
      if (Math.abs(dx) >= SWIPE_MIN_PX || Math.abs(dy) >= SWIPE_MIN_PX) return; // stray swipe: ignore
      this.handleInteract();
    });

    // App sent to the background (tab switch, home button, screen lock):
    // pause the story so the reader comes back to the word they left.
    // Choice timers, countdowns and RSVP choice cycling hold while hidden.
    const onHidden = () => { if (this.isWordFlowing()) this.pause(); };
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) onHidden();
      else if (this.wantWakeLock) this.acquireWakeLock(); // the browser drops it when hidden
    });
    window.addEventListener('pagehide', onHidden);

    [[this.speedUpBtn, 1], [this.speedDownBtn, -1]].forEach(([btn, dir]) => {
      if (!btn) return;
      btn.addEventListener('click', () => {
        this.adjustSpeed(dir, 'button');
        btn.blur(); // keep Space as pause/resume, not "press this button again"
      });
    });

    document.getElementById('start-btn').addEventListener('click', () => {
      this.startOverlay.style.display = 'none';
      this.loadPassage(this.firstPassage);
    });
  }

  showStartScreen() {
    document.getElementById('game-title').textContent = this.title || 'UNTITLED';
    this.startOverlay.style.display = 'flex';
    this.wordStageEl.style.display = 'none';
  }

  handleInteract() {
    if (this.atStart) return;
    if (this.choiceActive) return; // choices are picked with their own buttons
    if (this.rsvpChoiceActive && this.rsvpChoiceCallback) {
      this.rsvpChoiceCallback();
      return;
    }
    if (this.paused) {
      this.resume();
    } else {
      this.pause();
    }
  }

  pause() {
    this.interruptReading();
    this.paused = true;
    this.wordEl.classList.add('paused');
    this.pauseHint.classList.add('visible');
  }

  resume() {
    this.paused = false;
    this.wordEl.classList.remove('paused');
    this.pauseHint.classList.remove('visible');
    this.processNext();
  }

  clearTimers() {
    clearTimeout(this.wordTimeout);
    clearInterval(this.rotationInterval);
    clearInterval(this.timerInterval);
    this.wordTimeout = null;
    this.rotationInterval = null;
    this.timerInterval = null;
  }

  loadPassage(name) {
    const passage = this.passages[name];
    if (!passage) {
      this.unpinWord();
      this.wordEl.innerHTML = `<span style="color:var(--danger)">PASSAGE NOT FOUND: ${name}</span>`;
      return;
    }

    this.clearTimers();
    this.rsvpChoiceActive = false;
    this.rsvpChoiceCallback = null;
    this.choiceActive = false;
    this.atStart = false;
    this.paused = false;
    this.pauseHint.classList.remove('visible');
    this.wordEl.classList.remove('paused', 'rsvp-choice');
    this.wordStageEl.style.display = 'flex';

    // Back at the first passage (fresh start or "play again"): stats and
    // quiz answers restart
    if (name === this.firstPassage) {
      this.resetStats();
      this.vars.quiz_answers = {};
    }

    this.currentPassage = passage;
    this.currentPassageName = name;
    this.segIndex = 0;
    this.wordIndex = 0;
    this.statsShown = false;
    this.refreshSpeed();
    this.currentSegments = structuredClone(passage.segments);
    this.vars[QUIZ_VAR] = this.settings.quizMode !== false;   // fresh on every passage
    this.syncQuizVars();

    this.choicesEl.innerHTML = '';
    this.rotatingEl.style.display = 'none';
    this.timerEl.textContent = '';
    this.instructionsEl.innerHTML = '';
    this.countdownEl.style.display = 'none';

    this.passageNameEl.textContent = this.passageLabel(name);

    if (typeof this.settings.onPassageLoad === 'function') {
      this.settings.onPassageLoad(name, { ...this.vars }, this.getStats());
    }

    this.processNext();
  }

  // ── Chapters ────────────────────────────────

  // What to call a passage in the header and on Continue: its {place: ...},
  // else the chapter it's in, else its own name.
  passageLabel(name) {
    const passage = this.passages[name];
    if (passage?.settings.place) return passage.settings.place;
    const chapter = this.contents.chapters[this.contents.chapterOf[name]];
    return chapter ? chapter.title : name;
  }

  // Index of the chapter being read, or -1 (no chapters, or before the first).
  currentChapter() {
    return this.contents.chapterOf[this.currentPassageName] ?? -1;
  }

  goToChapter(index) {
    const chapter = this.contents.chapters[index];
    if (!chapter) return;
    this.startOverlay.style.display = 'none';
    this.interruptReading();
    this.loadPassage(chapter.passage);
  }

  restoreFrom(passageName, savedVars, savedStats) {
    Object.assign(this.vars, savedVars || {});
    this.startOverlay.style.display = 'none';
    this.loadPassage(passageName);
    // Added after loading, since loading the first passage resets stats
    if (savedStats) {
      this.stats.words += Number(savedStats.words) || 0;
      this.stats.ms += Number(savedStats.ms) || 0;
    }
  }

  updateSpeedDisplay() {
    this.speedEl.textContent = `${this.currentSpeed} WPM`;
    this.speedEl.title = this.settings.hardMode
      ? 'Hard mode: fixed speed'
      : `This passage: ${this.currentSpeed} WPM · your reading speed: ${this.readingSpeed()} WPM`;
    [this.speedUpBtn, this.speedDownBtn].forEach(b => b && b.classList.toggle('locked', !!this.settings.hardMode));
  }

  // ── Speed ───────────────────────────────────

  readingSpeed() {
    return readingSpeedOf(this.settings.startingSpeed);
  }

  // See passageWpm() in rsvp-core.js for hard mode / lock / scaling rules.
  refreshSpeed() {
    this.currentSpeed = passageWpm({
      passageSpeed: this.currentPassage?.settings.speed,
      readingSpeed: this.settings.startingSpeed,
      lockSpeed:    this.settings.lockSpeed,
      hardMode:     this.settings.hardMode,
    });
    this.updateSpeedDisplay();
  }

  // ↑/↓, ▲/▼ and swipes change the reading speed itself (also when locked).
  // source: 'key' | 'swipe' | 'button', passed on to onReadingSpeedChange.
  adjustSpeed(direction, source = 'key') {
    if (this.settings.hardMode) {
      this.notify('SPEED IS FIXED IN HARD MODE', 1200);
      return;
    }
    const before = this.readingSpeed();
    const reading = nextReadingSpeed(before, direction);
    if (reading === before) {
      this.notify(direction > 0 ? `MAX ${READING_MAX} WPM` : `MIN ${READING_MIN} WPM`, 900);
      return;
    }
    this.settings.startingSpeed = reading;
    this.refreshSpeed();
    this.notify(`${direction > 0 ? '▲' : '▼'} ${this.currentSpeed} WPM`, 900);
    if (typeof this.settings.onReadingSpeedChange === 'function') {
      this.settings.onReadingSpeedChange(reading, source);
    }
  }

  // ── Reading clock, soft start & stats ───────

  startReadingClock() {
    if (this.clockStart === null) this.clockStart = performance.now();
  }

  // Called whenever word flow stops for the reader (pause, choice, countdown,
  // stats card, end of passage): banks reading time and re-arms soft start.
  interruptReading() {
    this.releaseWakeLock();
    if (this.clockStart !== null) {
      this.stats.ms += performance.now() - this.clockStart;
      this.clockStart = null;
    }
    this.rampStep = 0;
  }

  // True while words are playing: not on the start screen, not paused, and
  // not waiting on choices, a countdown or the end of the passage.
  isWordFlowing() {
    return !this.atStart && !this.paused && !this.choiceActive && !this.rsvpChoiceActive
      && this.countdownEl.style.display !== 'block'
      && this.segIndex < this.currentSegments.length;
  }

  // ── Screen wake lock ────────────────────────
  // Readers don't touch the screen while words play, so without this the
  // phone dims and locks mid-story. Held only while words are flowing.

  acquireWakeLock() {
    this.wantWakeLock = true;
    if (this.wakeLock || this.wakeLockPending || document.hidden) return;
    if (!('wakeLock' in navigator)) return;
    this.wakeLockPending = true;
    navigator.wakeLock.request('screen').then(lock => {
      this.wakeLockPending = false;
      if (!this.wantWakeLock) { lock.release(); return; } // released while pending
      this.wakeLock = lock;
      lock.addEventListener('release', () => {
        if (this.wakeLock === lock) this.wakeLock = null;
      });
    }).catch(() => { this.wakeLockPending = false; }); // unsupported / denied: carry on
  }

  releaseWakeLock() {
    this.wantWakeLock = false;
    if (this.wakeLock) {
      const lock = this.wakeLock;
      this.wakeLock = null;
      lock.release().catch(() => {});
    }
  }

  softStartFactor() {
    if (!this.settings.softStart || this.settings.hardMode) return 1;
    return softStartFactor(this.rampStep++);
  }

  resetStats() {
    this.stats = { words: 0, ms: 0 };
    this.clockStart = null;
  }

  getStats() {
    const ms = this.stats.ms + (this.clockStart !== null ? performance.now() - this.clockStart : 0);
    return { words: this.stats.words, ms: Math.round(ms) };
  }

  // Render the stats card in the word stage. Returns false if stats are off.
  showStats() {
    this.interruptReading();
    this.statsShown = true;
    if (!this.settings.showStats) return false;
    const { words, ms } = this.getStats();
    const wpm = effectiveWpm(words, ms);
    this.unpinWord();
    this.wordEl.classList.remove('paused', 'flashing', 'rsvp-choice');
    this.wordEl.innerHTML = `
      <div class="stats-card">
        <div class="stats-item"><span class="stats-value">${words.toLocaleString()}</span><span class="stats-label">words read</span></div>
        <div class="stats-item"><span class="stats-value">${formatDuration(ms)}</span><span class="stats-label">reading time</span></div>
        <div class="stats-item"><span class="stats-value">${wpm}</span><span class="stats-label">effective WPM</span></div>
      </div>`;
    return true;
  }

  updateProgress() {
    if (!this.currentPassage) return;
    const total = this.currentSegments.length;
    const pct = total ? Math.round((this.segIndex / total) * 100) : 0;
    this.progressFill.style.width = pct + '%';
  }

  processNext() {
    if (this.paused) return;
    if (!this.currentPassage) return;

    if (this.segIndex < this.currentSegments.length) {
      const seg = this.currentSegments[this.segIndex];

      if (seg.type === 'words') {
        if (this.wordIndex < seg.words.length) {
          const mode = readingMode(this.settings);
          const count = chunkLength(seg.words, this.wordIndex, mode.wordsPerStep,
                                    { effects: !this.settings.skipEffects });
          const lineEnd = this.wordIndex + count === seg.words.length;
          const paragraphEnd = lineEnd && !!seg.paragraphEnd;
          if (count > 1) {
            this.showChunk(seg.words.slice(this.wordIndex, this.wordIndex + count), lineEnd, paragraphEnd);
          } else {
            const context = mode.contextWords
              ? neighbourWords(this.currentSegments, this.segIndex, this.wordIndex) : null;
            this.showWord(seg.words[this.wordIndex], lineEnd, paragraphEnd, context);
          }
          this.wordIndex += count;
          return;
        } else {
          this.segIndex++;
          this.wordIndex = 0;
          this.updateProgress();
          this.processNext();
          return;
        }
      }

      if (seg.type === 'pause') {
        this.segIndex++;
        this.updateProgress();
        if (this.settings.hardMode || this.settings.noPauses) { this.processNext(); return; }
        this.interruptReading();
        this.wordEl.classList.add('paused');
        this.pauseHint.classList.add('visible');
        this.paused = true;
        return;
      }

      if (seg.type === 'countdown') {
        this.segIndex++;
        this.updateProgress();
        if (this.settings.hardMode || this.settings.skipEffects) { this.processNext(); return; }
        this.interruptReading();
        this.showCountdown(seg.sequence, () => this.processNext());
        return;
      }

      if (seg.type === 'jump') {
        this.loadPassage(seg.dest);
        return;
      }

      if (seg.type === 'choices') {
        this.segIndex++;
        this.updateProgress();
        this.interruptReading();
        if (seg.mode === 'rsvp') {
          this.showChoicesRsvp(seg);
        } else {
          this.showChoices(seg);
        }
        return;
      }

      if (seg.type === 'quiz') {
        this.segIndex++;
        this.updateProgress();
        if (this.settings.quizMode !== false && seg.choices.length) {
          // Question text, then the answers (a 'quiz-ask' step)
          this.currentSegments.splice(this.segIndex, 0,
            ...structuredClone(seg.question), { type: 'quiz-ask', quiz: seg });
        }
        this.processNext();
        return;
      }

      if (seg.type === 'quiz-ask') {
        this.segIndex++;
        this.interruptReading();
        this.askQuiz(seg.quiz);
        return;
      }

      if (seg.type === 'quizscore') {
        this.segIndex++;
        const line = quizSummary(this.quizState(), this.settings.quizMode !== false);
        if (line) {
          const words = this.parser.tokeniseLine(line, this.currentPassage.settings);
          this.currentSegments.splice(this.segIndex, 0, { type: 'words', words, paragraphEnd: true });
        }
        this.processNext();
        return;
      }

      if (seg.type === 'stats') {
        this.segIndex++;
        this.updateProgress();
        if (!this.showStats()) { this.processNext(); return; }
        this.paused = true;
        this.pauseHint.classList.add('visible');
        return;
      }

      if (seg.type === 'set') {
        this.evalSet(seg.expr);
        this.segIndex++;
        this.updateProgress();
        this.processNext();
        return;
      }

      if (seg.type === 'if') {
        this.segIndex++;
        this.updateProgress();
        if (this.evalCondition(seg.condition) && seg.segments.length) {
          this.currentSegments.splice(this.segIndex, 0, ...seg.segments);
        }
        this.processNext();
        return;
      }

      this.segIndex++;
      this.wordIndex = 0;
      this.updateProgress();
      this.processNext();
    } else if (!this.statsShown) {
      // Dead end: the passage ran out with no jump or choices — the story is over
      this.showStats();
    }
  }

  // context: { prev, next } tokens to show faded either side, or null.
  showWord(token, lineEnd = false, paragraphEnd = false, context = null) {
    this.wordEl.classList.remove('flashing');
    this.stats.words++;
    this.startReadingClock();
    this.acquireWakeLock();
    const ramp = this.softStartFactor();

    if (!(this.settings.hardMode || this.settings.skipEffects) && token.spelled) {
      this.spellWord(token, () => {
        const pause = this.pauseMultiplier(this.resolveVars(token.rawText), lineEnd, paragraphEnd);
        const delay = this.wpmToMs(this.currentSpeed, null, pause * ramp);
        this.wordTimeout = setTimeout(() => this.processNext(), delay);
      });
      return;
    }

    const display = this.resolveVars(
      (this.settings.hardMode || this.settings.skipFormatting) ? token.rawText : token.html
    );
    if (readingMode(this.settings).wordsPerStep > 1) {
      this.renderChunk(display);      // keep single words in line with the groups
    } else {
      this.renderWord(display, token.anchor, context && {
        prev: context.prev && this.resolveVars(context.prev.rawText),
        next: context.next && this.resolveVars(context.next.rawText),
      });
    }

    const speed = (this.settings.hardMode || this.settings.skipEffects)
      ? this.currentSpeed
      : this.currentSpeed + (token.wpmBoost || 0);
    const pause = this.pauseMultiplier(htmlToPlain(display), lineEnd, paragraphEnd);
    let delay = this.wpmToMs(speed, token.rawText, pause * ramp);

    if (!(this.settings.hardMode || this.settings.skipEffects) && token.flash) {
      this.wordEl.classList.add('flashing');
      delay = Math.max(delay, 500);
    }

    this.wordTimeout = setTimeout(() => this.processNext(), delay);
  }

  // Several words shown together (words per step 2–3). Effect words never get
  // here (chunkLength() keeps them alone), so no boost, flash or spelling.
  showChunk(tokens, lineEnd = false, paragraphEnd = false) {
    this.wordEl.classList.remove('flashing');
    this.stats.words += tokens.length;
    this.startReadingClock();
    this.acquireWakeLock();
    const ramp = this.softStartFactor();

    const parts = tokens.map(t => this.resolveVars(this.settings.skipFormatting ? t.rawText : t.html));
    this.renderChunk(parts.join(' '));

    const pause = this.pauseMultiplier(htmlToPlain(parts[parts.length - 1]), lineEnd, paragraphEnd);
    const delay = chunkDelayMs(this.currentSpeed, tokens.map(t => t.rawText), pause * ramp,
                               this.settings.minWordMs);
    this.wordTimeout = setTimeout(() => this.processNext(), delay);
  }

  // Groups are centred like a subtitle, with no focus letter or guide ticks:
  // the eye takes the phrase in as a whole.
  renderChunk(html) {
    const el = this.wordEl;
    this.unpinWord();
    el.classList.add('fit', 'chunk');
    el.style.setProperty('--w-ch', Math.max(1, htmlToPlain(html).length));
    el.innerHTML = html;
  }

  // Render a word as [before][focus letter][after]. When pinWords is on, the
  // three parts become equal-width flex columns so the focus letter always sits
  // on the centre line; the font shrinks if the longer side would not fit.
  // context: optional { prev, next } plain strings shown small and faded
  // either side (context words).
  renderWord(html, highlight = false, context = null) {
    const el = this.wordEl;
    el.classList.remove('chunk');
    const plain = htmlToPlain(html);
    if (!plain.length) {
      this.unpinWord();
      el.innerHTML = html;
      return;
    }

    const idx = focusIndex(plain);
    const [before, focus, after] = splitHtmlAt(html, idx);
    const pinned = !!this.settings.pinWords;

    // Context words are drawn at CONTEXT_SCALE of the word's size, with a gap
    // of half their own em: in word-character widths that's 0.6 per char + 0.5.
    const ctxWidth = text => text ? CONTEXT_SCALE * text.length + 0.5 : 0;
    const leftCh  = idx + ctxWidth(context?.prev);
    const rightCh = plain.length - idx - 1 + ctxWidth(context?.next);
    const longerSide = Math.max(leftCh, rightCh);
    const prevHtml = context?.prev ? `<span class="w-ctx w-ctx-prev">${escapeHtml(context.prev)}</span>` : '';
    const nextHtml = context?.next ? `<span class="w-ctx w-ctx-next">${escapeHtml(context.next)}</span>` : '';

    // --w-ch: width in characters the word needs, which CSS uses to shrink
    // long words to fit (pinned words need room for the longer side twice)
    el.classList.toggle('pinned', pinned);
    el.classList.add('fit');
    el.style.setProperty('--w-ch', pinned ? 2 * longerSide + 1 : leftCh + rightCh + 1);
    el.innerHTML =
      `<span class="w-left">${prevHtml}${before}</span>` +
      `<span class="w-focus${highlight ? ' anchor-letter' : ''}">${focus}</span>` +
      `<span class="w-right">${after}${nextHtml}</span>`;
  }

  unpinWord() {
    this.wordEl.classList.remove('pinned', 'fit', 'chunk');
  }

  spellWord(token, callback) {
    const plainText = token.rawText || token.html.replace(/<[^>]+>/g, '');
    this.unpinWord();
    this.wordEl.classList.add('fit');
    this.wordEl.style.setProperty('--w-ch', plainText.length || 1);
    this.wordEl.innerHTML = '';
    this.wordEl.classList.add('spelling');
    let i = 0;
    const interval = setInterval(() => {
      if (this.paused) { clearInterval(interval); return; }
      const span = document.createElement('span');
      span.className = 'spell-char';
      span.style.animationDelay = (i * 0.08) + 's';
      span.textContent = plainText[i];
      this.wordEl.appendChild(span);
      i++;
      if (i >= plainText.length) {
        clearInterval(interval);
        this.wordEl.classList.remove('spelling');
        setTimeout(callback, 600);
      }
    }, 120);
  }

  showCountdown(sequence, callback) {
    this.unpinWord();
    this.wordEl.innerHTML = '';
    this.countdownEl.style.display = 'block';
    let i = 0;
    const show = () => {
      if (document.hidden) { this.wordTimeout = setTimeout(show, 500); return; }
      if (i >= sequence.length) {
        this.countdownEl.style.display = 'none';
        callback();
        return;
      }
      this.countdownEl.textContent = sequence[i];
      this.countdownEl.style.animation = 'none';
      void this.countdownEl.offsetHeight;
      this.countdownEl.style.animation = 'countFlash 0.4s ease';
      i++;
      this.wordTimeout = setTimeout(show, 700);
    };
    show();
  }

  showChoicesRsvp(seg) {
    const { choices } = seg;
    if (!choices || !choices.length) { this.processNext(); return; }
    const choiceSpeed = this.settings.hardMode ? (this.settings.hardModeChoiceSpeed || 450) : this.currentSpeed;
    this.interruptReading();

    this.wordEl.innerHTML = '';
    this.choicesEl.innerHTML = '';
    this.rotatingEl.style.display = 'none';
    this.timerEl.textContent = '';

    const maxCycles = this.settings.hardMode ? 2 : 3;
    let choiceIndex = 0;
    let wordIndex = 0;
    let cycleCount = 0;
    let currentWords = [];

    this.rsvpChoiceActive = true;

    const updateHint = () => {
      const dots = choices.map((_, i) => i === choiceIndex ? '◆' : '◇').join('  ');
      const touch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
      this.instructionsEl.innerHTML = `${dots}&nbsp;&nbsp;&nbsp;${touch ? 'TAP' : 'CLICK OR SPACE'} TO SELECT`;
    };

    const exit = (choice) => {
      this.rsvpChoiceActive = false;
      this.rsvpChoiceCallback = null;
      this.clearTimers();
      this.wordEl.classList.remove('rsvp-choice');
      this.instructionsEl.innerHTML = '';
      this.loadPassage(choice.dest);
    };

    const selectRandom = () => {
      this.rsvpChoiceActive = false;
      this.rsvpChoiceCallback = null;
      this.clearTimers();
      this.wordEl.classList.remove('rsvp-choice');
      this.instructionsEl.innerHTML = '';

      const choice = choices[Math.floor(Math.random() * choices.length)];
      const message = "You didn't pick a choice, so I randomly picked one for you".split(' ');
      let i = 0;
      const showMsg = () => {
        if (i < message.length) {
          this.renderWord(message[i]);
          const w = message[i];
          i++;
          this.wordTimeout = setTimeout(showMsg, this.wpmToMs(choiceSpeed, w));
        } else {
          this.wordTimeout = setTimeout(() => this.loadPassage(choice.dest), 1200);
        }
      };
      showMsg();
    };

    const advance = () => {
      if (document.hidden) { this.wordTimeout = setTimeout(advance, 500); return; }
      if (wordIndex === 0) {
        currentWords = choices[choiceIndex].text.split(/\s+/);
        this.rsvpChoiceCallback = () => exit(choices[choiceIndex]);
        updateHint();
      }

      if (wordIndex < currentWords.length) {
        this.wordEl.classList.add('rsvp-choice');
        this.renderWord(currentWords[wordIndex]);
        const w = currentWords[wordIndex];
        wordIndex++;
        this.wordTimeout = setTimeout(advance, this.wpmToMs(choiceSpeed, w));
      } else {
        // End of this choice — brief gap then advance to next
        wordIndex = 0;
        this.wordEl.innerHTML = '';
        choiceIndex++;
        if (choiceIndex >= choices.length) {
          choiceIndex = 0;
          cycleCount++;
          if (cycleCount >= maxCycles) {
            this.wordTimeout = setTimeout(selectRandom, 300);
            return;
          }
        }
        this.wordTimeout = setTimeout(advance, 450);
      }
    };

    advance();
  }

  // onPick(choice): what a choice does; by default, go to its passage.
  showChoices(seg, onPick = null) {
    const { mode } = seg;
    const timer = seg.noTimer ? 0 : (this.settings.hardMode && mode === 'sequence') ? 6 : (seg.timer || 0);
    const pick = c => {
      this.choiceActive = false;
      if (onPick) onPick(c); else this.loadPassage(c.dest);
    };
    const choices = (seg.choices || []).filter(c => !c.condition || this.evalCondition(c.condition));
    if (!choices.length) {
      this.processNext();
      return;
    }

    this.wordEl.innerHTML = '';
    this.instructionsEl.innerHTML = '';
    this.choiceActive = true;

    if (mode === 'sequence' || choices.length === 1) {
      this.choicesEl.innerHTML = '';
      this.activeChoiceIndex = 0;
      choices.forEach((c, i) => {
        const btn = document.createElement('button');
        btn.className = 'choice-btn';
        btn.innerHTML = c.text;
        btn.addEventListener('mouseover', () => {
          this.activeChoiceIndex = i;
          this.updateActiveChoice();
        });
        btn.addEventListener('click', () => {
          this.clearTimers();
          this.choicesEl.innerHTML = '';
          this.timerEl.textContent = '';
          pick(c);
        });
        this.choicesEl.appendChild(btn);
      });
      this.updateActiveChoice();
    } else {
      let idx = 0;
      this.rotatingEl.style.display = 'flex';
      this.choicesEl.innerHTML = '';

      const showCurrent = () => {
        this.rotatingWordEl.textContent = choices[idx].text;
        const selectCurrent = () => {
          this.clearTimers();
          this.rotatingEl.style.display = 'none';
          this.timerEl.textContent = '';
          pick(choices[idx]);
        };
        this.rotatingWordEl.onclick = selectCurrent;
        this.rotatingWordEl.ontouchend = e => { e.preventDefault(); selectCurrent(); };
      };

      showCurrent();
      this.rotationInterval = setInterval(() => {
        if (document.hidden) return;
        idx = (idx + 1) % choices.length;
        showCurrent();
      }, 1600);
    }

    if (timer > 0) {
      let remaining = timer;
      this.timerEl.textContent = `${remaining}s`;
      this.timerInterval = setInterval(() => {
        if (document.hidden) return; // don't let a choice expire while the app is in the background
        remaining--;
        this.timerEl.textContent = `${remaining}s`;
        if (remaining <= 3) this.timerEl.classList.add('urgent');
        if (remaining <= 0) {
          this.clearTimers();
          this.timerEl.textContent = '';
          this.timerEl.classList.remove('urgent');
          this.choicesEl.innerHTML = '';
          this.rotatingEl.style.display = 'none';
          pick(choices[0]);
        }
      }, 1000);
    }
  }

  // ── Quizzes ─────────────────────────────────
  // Answers live in vars.quiz_answers ({ quizId: true/false }, first answer
  // only), so they're saved with the story. Stories can test quiz_score,
  // quiz_asked, quiz_total and quiz_complete in {if:}.

  quizState() {
    return quizResult(this.vars.quiz_answers, this.quizTotal);
  }

  syncQuizVars() {
    if (!this.vars.quiz_answers) this.vars.quiz_answers = {};
    const { asked, score, total, complete } = this.quizState();
    Object.assign(this.vars, { quiz_asked: asked, quiz_score: score, quiz_total: total, quiz_complete: complete });
  }

  // Answers in a random order (so the right one isn't always first), no timer.
  askQuiz(quiz) {
    const choices = quiz.choices.map(c => ({ ...c }));
    for (let i = choices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [choices[i], choices[j]] = [choices[j], choices[i]];
    }
    this.showChoices({ mode: 'sequence', choices, noTimer: true }, choice => {
      if (!(quiz.id in this.vars.quiz_answers)) this.vars.quiz_answers[quiz.id] = choice.correct;
      this.syncQuizVars();
      this.notify(choice.correct ? '✓ CORRECT' : '✗ NOT QUITE', 1400);
      this.currentSegments.splice(this.segIndex, 0, ...structuredClone(quiz.feedback));
      this.processNext();
    });
  }

  // ── Variables & timing (wrappers over rsvp-core.js) ──

  evalSet(expr)       { evalSet(this.vars, expr); }
  evalCondition(expr) { return evalCondition(this.vars, expr); }
  resolveVars(text)   { return resolveVars(this.vars, text); }

  applySettings(patch) {
    this.settings = { ...this.settings, ...patch };
    this.settings.hardMode = readingMode(this.settings).hard;
    this.vars[QUIZ_VAR] = this.settings.quizMode !== false;
    this.refreshSpeed();
  }

  wpmToMs(wpm, text, multiplier = 1) {
    return wordDelayMs(wpm, text, multiplier, this.settings.minWordMs);
  }

  // Natural pacing: off in hard mode, strong in easy mode, else pauseIntensity.
  pauseMultiplier(plainText, lineEnd = false, paragraphEnd = false) {
    return pauseMultiplier(plainText, lineEnd, paragraphEnd, readingMode(this.settings).pauseIntensity);
  }

  notify(msg, ms = 2000) {
    const n = document.getElementById('notification');
    n.textContent = msg;
    n.classList.add('show');
    setTimeout(() => n.classList.remove('show'), ms);
  }
}
