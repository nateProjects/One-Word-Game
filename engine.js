// RSVP Story Engine
// Version 2.5.0

const ENGINE_VERSION = '2.5.0';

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
  hardMode:       false,
};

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
// (Mirrors DEFAULT_PASSAGE_SPEED / READING_SPEED_* in settings-store.js; kept
// separate because the service worker loads this file without that one.)
const PASSAGE_BASE_WPM = 300;
const SPEED_STEP = 25;            // ↑/↓ keys, ▲/▼ buttons, vertical swipes
const READING_MIN = 100;          // reading speed range
const READING_MAX = 1000;
const SPEED_MIN  = 100;           // effective per-passage range
const SPEED_MAX  = 1500;
const HARD_MODE_WPM = 900;
const SWIPE_MIN_PX = 40;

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

// ─────────────────────────────────────────────
//  PARSER
// ─────────────────────────────────────────────
class RSVPParser {
  parse(text) {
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

      // Skip settings block (but not {choices...}, {set...}, {if...} or {stats})
      if (line.match(/^\{[^}]+\}$/) && !line.startsWith('{choices') && !line.startsWith('{set') && !line.startsWith('{if') && !line.startsWith('{/if') && line !== '{stats}') {
        i++; continue;
      }

      // Reading stats card {stats}
      if (line === '{stats}') {
        passage.segments.push({ type: 'stats' });
        i++; continue;
      }

      // Comments %%...%%
      if (line.match(/^%%.*%%$/)) { i++; continue; }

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
  }

  tokeniseLine(line, settings) {
    const tokens = [];
    const words = line.split(/\s+/).filter(Boolean);

    for (let i = 0; i < words.length; i++) {
      let word = words[i];
      const wpmBoost  = this.getSpeedBoost(word);
      const cleanWord = this.stripSpeedMarkers(word);
      const spelled   = /^!!.+!!$/.test(cleanWord);
      const flash     = !spelled && /^\?\?.+\?\?$/.test(cleanWord);
      const inner     = (spelled || flash) ? cleanWord.slice(2, -2) : cleanWord;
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

// ─────────────────────────────────────────────
//  ENGINE
// ─────────────────────────────────────────────
class RSVPEngine {
  constructor(gameText, settings = {}) {
    this.settings = { ...SETTINGS_DEFAULTS, ...settings };
    this.parser = new RSVPParser();
    const parsed = this.parser.parse(gameText);
    this.title = parsed.title;
    this.passages = parsed.passages;
    this.firstPassage = Object.keys(this.passages)[0] || null;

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

    // Back at the first passage (fresh start or "play again"): stats restart
    if (name === this.firstPassage) this.resetStats();

    this.currentPassage = passage;
    this.currentPassageName = name;
    this.segIndex = 0;
    this.wordIndex = 0;
    this.statsShown = false;
    this.refreshSpeed();
    this.currentSegments = structuredClone(passage.segments);

    this.choicesEl.innerHTML = '';
    this.rotatingEl.style.display = 'none';
    this.timerEl.textContent = '';
    this.instructionsEl.innerHTML = '';
    this.countdownEl.style.display = 'none';

    this.passageNameEl.textContent = name;

    if (typeof this.settings.onPassageLoad === 'function') {
      this.settings.onPassageLoad(name, { ...this.vars }, this.getStats());
    }

    this.processNext();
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
    return clamp(Number(this.settings.startingSpeed) || PASSAGE_BASE_WPM, READING_MIN, READING_MAX);
  }

  // Hard mode: everything at HARD_MODE_WPM. Lock: everything at the reading
  // speed, ignoring {speed:}. Otherwise: the passage's speed scaled to the reader.
  refreshSpeed() {
    const reading = this.readingSpeed();
    if (this.settings.hardMode) {
      this.currentSpeed = HARD_MODE_WPM;
    } else if (this.settings.lockSpeed) {
      this.currentSpeed = reading;
    } else {
      const passageSpeed = this.currentPassage?.settings.speed || PASSAGE_BASE_WPM;
      this.currentSpeed = clamp(Math.round(passageSpeed * reading / PASSAGE_BASE_WPM), SPEED_MIN, SPEED_MAX);
    }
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
    const reading = clamp(before + direction * SPEED_STEP, READING_MIN, READING_MAX);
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
    const f = SOFT_START_FACTORS[this.rampStep] ?? 1;
    this.rampStep++;
    return f;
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
    const wpm = ms >= 1000 ? Math.round(words / (ms / 60000)) : '—';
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
          const lineEnd = this.wordIndex === seg.words.length - 1;
          this.showWord(seg.words[this.wordIndex], lineEnd, lineEnd && !!seg.paragraphEnd);
          this.wordIndex++;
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

  showWord(token, lineEnd = false, paragraphEnd = false) {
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
    this.renderWord(display, token.anchor);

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

  // Render a word as [before][focus letter][after]. When pinWords is on, the
  // three parts become equal-width flex columns so the focus letter always sits
  // on the centre line; the font shrinks if the longer side would not fit.
  renderWord(html, highlight = false) {
    const el = this.wordEl;
    const plain = htmlToPlain(html);
    if (!plain.length) {
      this.unpinWord();
      el.innerHTML = html;
      return;
    }

    const idx = focusIndex(plain);
    const [before, focus, after] = splitHtmlAt(html, idx);
    const longerSide = Math.max(idx, plain.length - idx - 1);
    const pinned = !!this.settings.pinWords;

    // --w-ch: width in characters the word needs, which CSS uses to shrink
    // long words to fit (pinned words need room for the longer side twice)
    el.classList.toggle('pinned', pinned);
    el.classList.add('fit');
    el.style.setProperty('--w-ch', pinned ? 2 * longerSide + 1 : plain.length);
    el.innerHTML =
      `<span class="w-left">${before}</span>` +
      `<span class="w-focus${highlight ? ' anchor-letter' : ''}">${focus}</span>` +
      `<span class="w-right">${after}</span>`;
  }

  unpinWord() {
    this.wordEl.classList.remove('pinned', 'fit');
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

  showChoices(seg) {
    const { mode } = seg;
    const timer = (this.settings.hardMode && mode === 'sequence') ? 6 : (seg.timer || 0);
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
          this.loadPassage(c.dest);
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
          this.loadPassage(choices[idx].dest);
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
          this.loadPassage(choices[0].dest);
        }
      }, 1000);
    }
  }

  resolveRhs(raw) {
    const s = raw.trim();
    const m = s.match(/^random\((.+)\)$/);
    if (m) {
      const args = m[1].split(',').map(a => a.trim());
      if (args.length === 2 && !isNaN(args[0]) && !isNaN(args[1])) {
        const lo = Math.min(Number(args[0]), Number(args[1]));
        const hi = Math.max(Number(args[0]), Number(args[1]));
        return Math.floor(Math.random() * (hi - lo + 1)) + lo;
      }
      const pick = args[Math.floor(Math.random() * args.length)];
      return isNaN(pick) ? (pick === 'true' ? true : pick === 'false' ? false : pick) : Number(pick);
    }
    return s === 'true' ? true : s === 'false' ? false : isNaN(s) ? s : Number(s);
  }

  evalSet(expr) {
    const m = expr.trim().match(/^(\w+)\s*(\+=|-=|\*=|\/=|=)\s*(.+)$/);
    if (!m) return;
    const [, name, op, raw] = m;
    const val = this.resolveRhs(raw);
    switch (op) {
      case '=':  this.vars[name] = val; break;
      case '+=': this.vars[name] = (this.vars[name] ?? 0) + val; break;
      case '-=': this.vars[name] = (this.vars[name] ?? 0) - val; break;
      case '*=': this.vars[name] = (this.vars[name] ?? 0) * val; break;
      case '/=': this.vars[name] = (this.vars[name] ?? 0) / val; break;
    }
  }

  evalCondition(expr) {
    if (!expr) return false;
    const str = expr.trim();
    const cmp = str.match(/^(\w+)\s*(>=|<=|>|<|==|!=)\s*(.+)$/);
    if (cmp) {
      const [, name, op, raw] = cmp;
      const left = this.vars[name] ?? 0;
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
    if (str.startsWith('!')) return !this.vars[str.slice(1).trim()];
    return !!this.vars[str];
  }

  resolveVars(text) {
    return text.replace(/\{\{(\w+)\}\}/g, (_, name) => this.vars[name] ?? '');
  }

  applySettings(patch) {
    this.settings = { ...this.settings, ...patch };
    this.refreshSpeed();
  }

  wpmToMs(wpm, text, pauseMultiplier = 1) {
    const base = Math.round(60000 / wpm);
    const len = text ? text.length : 5;
    const lengthBonus = Math.max(0, (len - 5) * 8);
    const raw = Math.round((base + lengthBonus) * pauseMultiplier);
    return this.settings.minWordMs ? Math.max(this.settings.minWordMs, raw) : raw;
  }

  // Extra display time for punctuation, numbers and line/paragraph ends.
  // Off in hard mode or when pauseIntensity is 0.
  pauseMultiplier(plainText, lineEnd = false, paragraphEnd = false) {
    const intensity = this.settings.hardMode ? 0 : Number(this.settings.pauseIntensity ?? 1);
    if (!intensity) return 1;

    let factor = 1;
    if (SENTENCE_END_RE.test(plainText))     factor = PAUSE_FACTORS.sentence;
    else if (CLAUSE_END_RE.test(plainText))  factor = PAUSE_FACTORS.clause;
    else if (/\d/.test(plainText))           factor = PAUSE_FACTORS.number;

    if (paragraphEnd)  factor = Math.max(factor, PAUSE_FACTORS.paragraph);
    else if (lineEnd)  factor = Math.max(factor, PAUSE_FACTORS.clause);

    return 1 + (factor - 1) * intensity;
  }

  notify(msg, ms = 2000) {
    const n = document.getElementById('notification');
    n.textContent = msg;
    n.classList.add('show');
    setTimeout(() => n.classList.remove('show'), ms);
  }
}
