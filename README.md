# One-Word-Game
RSVP Based Rapid Reading Game

> An interactive fiction engine that delivers stories one word at a time.

**▶ Play it: [nateprojects.github.io/One-Word-Game](https://nateprojects.github.io/One-Word-Game/)**. Works on desktop and phones, and can be installed as an offline app.

![The reading view: each word appears in turn with its focus letter pinned between two guide ticks](docs/demo.gif)

RSVP (Rapid Serial Visual Presentation) is a reading technique where words are shown individually in rapid succession, keeping the eye fixed in one place. This engine turns that into a game mechanic — stories unfold word by word, with branching choices, timed decisions, and expressive text effects built into a simple markup language.

Everything runs in the browser with no dependencies and no build step. Open the files directly to play, or serve them over HTTPS to install it on a phone as an offline app.

---

## How It Works

Text is displayed one word at a time at a configurable speed (measured in words per minute). The reader can pause at any point with a click or spacebar. At branch points, choices appear — either as a list of buttons or cycling one at a time — with optional countdown timers that auto-advance if the player doesn't decide in time.

Stories are written in plain text using a lightweight markup language described below.

### Controls

| Action | Keyboard | Touch / mouse |
|--------|----------|---------------|
| Pause / resume | Space or Enter | Tap or click the word |
| Faster / slower (±25 WPM) | ↑ / ↓ | Swipe up / down on the word, or the ▲ / ▼ buttons by the speed readout |
| Pick a choice | ↑ ↓ ← → then Enter, or 1–9 | Tap the choice |
| Open / close settings | Esc closes | ⚙ in the header; ✕, tap outside, or the back button/gesture closes |

**On phones and tablets:** the first few times you open a story, the start screen shows a short "tap to pause · swipe to change speed" hint, until you've used a swipe or the ▲/▼ buttons. Switching apps, locking the screen or switching tabs pauses the story on the current word, and choice timers, countdowns and RSVP choices wait until you're back. While words are playing the screen is kept awake, so it doesn't dim or lock mid-story (where the browser supports the Screen Wake Lock API). The layout follows the browser's address bar as it shows and hides, keeps clear of notches and the home indicator, and tightens up in landscape so questions and the start screen fit.

**Reading speed** is your baseline, set on the story list, in settings, or live with ↑/↓, swipes or ▲/▼. It's remembered between sessions. A passage without its own `{speed:}` plays at exactly your reading speed; passages with one scale in proportion, so a scene the author made slower stays slower. For example, at a reading speed of 600, a `{speed: 260}` passage plays at 520 WPM and a `{speed: 340}` passage at 680. The header shows the current passage's speed. *Lock* plays every passage at exactly your reading speed; hard mode fixes everything at 900 WPM.

**Theme** follows your device's light/dark setting by default, and animations switch off when the device's *reduce motion* setting is on.

---

## Quick Start

1. Download or clone the repository
2. Open `launcher.html` in any modern browser and pick a story
3. To add your own story, create `story-<id>.js` (copy `story-forest.js` as a starting point) and add an entry for it to `stories.js`
4. Save and refresh

No installation, no dependencies.

### Install as an app (offline)

When the files are served over **HTTPS** (e.g. GitHub Pages) or from `localhost`, the app can be installed to a phone's home screen: *Add to Home Screen* in Safari's share menu, or *Install app* in Chrome. It then opens full-screen with its own icon and works **offline**. A service worker caches the app, fonts and every story listed in `stories.js`.

Opening the files directly (`file://`) still works for development, but without install or offline support; browsers only allow service workers over http(s). To test locally:

```
python3 -m http.server 8000     # then open http://localhost:8000/launcher.html
```

Online, the service worker always fetches the latest files first, so edits show up on a normal reload. The cache is named after `ENGINE_VERSION`, so bumping the engine version clears old caches. Adding a story to `stories.js` caches it automatically.

**Back button:** on phones, back (or the back gesture) closes the settings panel first, then returns to the story list. A story opened directly from a link also goes back to the story list rather than out of the app.

---

## File Structure

```
launcher.html       — Story selection screen (start here)
index.html          — Game shell — loaded by launcher with ?story=<id>
style.css           — All visual styling
rsvp-core.js        — Pure logic, no page access: story parser, focus letter, pacing,
                      word timing, speed scaling, stats maths, variables
engine.js           — RSVPEngine: drives the page using rsvp-core.js (versioned)
stories.js          — Story manifest (list of available stories)
settings-store.js   — Shared settings storage and theme handling (launcher + game)
story-forest.js     — Example story: The Forest Path
story-telltale.js   — Example story: The Tell-Tale Heart (with comprehension questions)
story-fight.js      — Example story: The Highwayman (combat demo)
manifest.webmanifest — Web app manifest (name, icons, colours) for home-screen install
sw.js               — Service worker: offline caching
fonts/              — Courier Prime and Space Mono (woff2) with their OFL licences
icons/              — App icons, Apple touch icon and favicon
docs/demo.gif       — Demo of the reading view (used in this README)
tests/              — Unit tests for rsvp-core.js (node --test tests/*.test.js)
.github/workflows/  — Runs the tests on every push and pull request
LICENSE             — Apache License 2.0
test-game.html      — Legacy single-file version (v1.0, kept for reference)
```

Open `launcher.html` to pick a story. To add a new story, create `story-<id>.js` and add an entry to `stories.js`.

`index.html` can also be opened directly with a query parameter:

```
index.html?story=forest
index.html?story=telltale
```

### Tests

The timing, speed and story-parsing logic lives in `rsvp-core.js`, which has no page access, so it can be tested without a browser. With Node 18 or later:

```
node --test tests/*.test.js
```

There's nothing to install. The tests also parse every bundled story and check each choice leads to a passage that exists. GitHub Actions runs them on every push and pull request.

---

## Markup Reference

### Structure

| Markup | Purpose |
|--------|---------|
| `# Title` | Game title (shown on start screen) |
| `###name###` | Passage definition — starts a new named passage |
| `{speed: 300}` | Passage settings block (place at top of passage) |
| `___` | Pause point — waits for click/spacebar to continue |
| `<<destination>>` | Jump to a named passage |
| `%%comment%%` | Comment — ignored during playback |
| `{stats}` | Show the reading stats card (words read, reading time, effective WPM); waits for click/spacebar |

### Text Formatting

| Markup | Effect |
|--------|--------|
| `**word**` | **Bold** |
| `*word*` | *Italic* |
| `~~word~~` | ~~Strikethrough~~ |
| `==word==` | Highlighted |
| `++word++` | Underlined |

### Effects

| Markup | Effect |
|--------|--------|
| `!!word!!` | Spell out letter by letter |
| `^^word^^` | Speed up by +50 WPM |
| `^^^^word^^^^` | Speed up by +100 WPM |
| `??word??` | Flash — rapid double-blink for emphasis |
| `##countdown:321##` | Display a countdown sequence |

### Choices

```
@@15@@
{choices}
[Choice label]<<destination>>
[Another choice]<<other-destination>>
{/choices}
```

- `@@n@@` — optional timer in seconds; auto-advances to the first choice on expiry
- `{choices}` — sequence mode (all choices shown as buttons)
- `{choices: rotation}` — rotation mode (cycles one choice at a time)
- `{choices: rsvp}` — RSVP mode (each choice plays word by word; click or space to select; random pick after 3 cycles)
- `[text]<<dest>>` — individual choice with label and destination passage

### Passage Settings

Place a settings block on the first line of a passage:

```
{speed: 400, anchor: yes}
```

| Setting | Values | Default | Description |
|---------|--------|---------|-------------|
| `speed` | integer (WPM) | 300 | This passage's speed at the default reading speed of 300; scales with the reader's speed |
| `anchor` | `yes` / `no` | `no` | Highlight the focus letter of each word (about a third of the way in) |

### Focus Point and Natural Pacing

Each word is drawn as *before · focus letter · after*. The focus letter is the optimal recognition point, about a third of the way into the word, ignoring surrounding punctuation. With **Fixed focus point** on (the default), the focus letter always sits on the centre line between two small guide ticks, so the eye never has to move. Words too long to fit shrink until they do.

**Natural pacing** keeps some words on screen longer. Each factor below is the multiplier at *Normal* strength. *Light* halves the extra time and *Strong* adds 50% more:

| Word | Factor |
|------|--------|
| Ends a sentence (`.` `!` `?` `…`) | ×2.0 |
| Ends a clause (`,` `;` `:` `—` `–`), or ends a line inside a paragraph | ×1.5 |
| Contains a digit | ×1.8 |
| Last word before a blank line | ×2.2 |

Only the largest factor applies. Natural pacing is off in hard mode.

**Soft start** (on by default) eases you in: the first three words after starting, resuming, a `___` pause, a choice or a countdown stay up ×1.6, ×1.3 and ×1.1 as long. A plain `<<jump>>` between passages doesn't count as an interruption. Soft start is off in hard mode.

### Reading Stats

Put `{stats}` in an ending passage to show a card with **words read**, **reading time** and **effective WPM**. Reading time counts only while words are on screen: time spent at pauses, choices and countdowns isn't counted, but natural pacing and soft start are. A passage that runs out with no jump or choices shows the card automatically. Stats restart when the story returns to its first passage (*Play again*), are kept in the save slot, and can be turned off in settings.

### Speed Reference

| WPM | Feel |
|-----|------|
| 100 | Very easy — leisurely pace |
| 300 | Easy — comfortable reading speed |
| 600 | Medium — focused attention required |
| 900 | Hard — challenging but readable |

---

## Settings

Open the settings panel with ⚙ in the game header. Settings are saved in the browser (`localStorage`) and apply to every story.

| Setting | Default | What it does |
|---------|---------|--------------|
| Theme | System | System (follow the device's light/dark setting), Dark or Light |
| Anchor letter highlight | Off | Colours the focus letter in passages marked `{anchor: yes}` |
| Fixed focus point | On | Pins each word's focus letter to the centre line (see [Focus Point](#focus-point-and-natural-pacing)) |
| Show progress bar | On | Progress through the current passage |
| High contrast | Off | Black/white/yellow theme with no animations |
| Text size | M | S / M / L word size |
| Reading speed | 300 | Your baseline WPM (100–1000); passage speeds scale with it. Also on the story list |
| Lock | Off | Ignore each passage's `{speed:}` and read everything at exactly your reading speed |
| Words per step | 1 | Show 1, 2 or 3 words at a time (see [Difficulty](#difficulty-easy-normal-hard)) |
| Context words | Off | Faded previous and next word either side of the current one (1 word per step only) |
| Soft start | On | Ease in after pauses (see [Soft start](#focus-point-and-natural-pacing)) |
| Show reading stats at the end | On | Show the `{stats}` card |
| No passage pauses | Off | Skip `___` pause points |
| Skip text effects | Off | No spell-out, flash, speed boosts or countdowns |
| Skip formatting | Off | Plain text, no bold/italic/highlight |
| Natural pacing | Normal | Off / Light / Normal / Strong extra time at punctuation and paragraph ends |
| Minimum word display time | Off | Never show a word for less than 80 / 100 / 120 ms |
| Difficulty | Normal | Easy / Normal / Hard, see [Difficulty](#difficulty-easy-normal-hard) |

Live speed changes (↑/↓, swipe, ▲/▼) change your reading speed and are saved too. Animations also switch off automatically when the device's *reduce motion* setting is on.

---

## Comprehension Questions

Stories can include comprehension checks using the dedicated-passage pattern. The question appears as a choice block; a separate passage handles each outcome before rejoining the main narrative.

```
###q1-prompt###
{speed: 320}

What **first** troubled the narrator?

{choices}
[His pale, filmed eye]<<q1-correct>>
[His rasping cough]<<q1-wrong>>
[His mocking laugh]<<q1-wrong>>
{/choices}

###q1-correct###
{set: score += 1}
<<q1-feedback>>

###q1-wrong###
<<q1-feedback>>

###q1-feedback###
{speed: 300}

The ==vulture eye== — pale blue, with a film over it.

<<next-chapter>>
```

Track the score with `{set: score += 1}` in the correct-answer passage and show it with `{{score}}` (see [Variables and Scoring](#variables-and-scoring)).

See `story-telltale.js` for a full worked example using *The Tell-Tale Heart* by Edgar Allan Poe (public domain, 1843).

---

## Difficulty: Easy, Normal, Hard

Pick a difficulty at the bottom of the settings panel. Normal uses your settings as you've set them. Easy and Hard override a few, and the settings they override are greyed out.

### Easy and its helpers

Easy turns on **context words** and **strong natural pacing**. Everything else (speed, words per step, effects) stays as you set it.

- **Context words** show the previous and next word small and faded either side of the current word, so it's easier to keep your place. They cross line breaks, but never look past a `{set:}`, `{if:}`, pause or choice, so they can't give away a branch or a `{{variable}}` before it changes. They only show with one word per step.
- **Words per step** (2 or 3) shows short phrases together, centred, with no focus letter. A group never runs past sentence or clause punctuation, so the pause falls at the end of a phrase, and each phrase is split as evenly as it can be (*What do / you do?* rather than *What do you / do?*). Spelled-out, flash and `^^speed^^` words still get a step of their own. WPM keeps its meaning: a group stays up as long as its words would one at a time, and the reading stats count every word.

Both helpers also work on Normal.

### Hard

| Setting | Normal | Hard |
|---------|--------|------|
| Speed | Your reading speed, with passages scaled | Fixed 900 WPM, always |
| Text effects | Bold, italic, highlight, underline, etc. | Plain text only |
| Spell-out `!!word!!` | Letter-by-letter animation | Shown as regular word |
| Speed boost `^^word^^` | Adds WPM | Ignored |
| Natural pacing | Per setting | Off |
| Soft start | Per setting | Off |
| Words per step, context words | Per setting | One word at a time, no context words |
| Live speed changes (↑/↓, swipe, ▲/▼) | Change your reading speed | Disabled |
| Countdown `##countdown##` | Plays sequence | Skipped |
| Pause points `___` | Waits for click/space | Skipped — flows through |
| RSVP choices | 3 cycles before random pick | 2 cycles before random pick |
| Sequence choices | Timer from markup (or none) | Always 6 seconds |

---

## Variables and Scoring

### Set a variable

```
{set: score += 1}
{set: has_key = true}
{set: health -= 10}
```

### Random values

```
{set: enemy = random(1, 3)}
{set: damage = random(1, 6)}
{set: move = random(sword, shield, dodge)}
{set: hp -= random(1, 3)}
```

`random(a, b)` with two numbers picks a random integer between `a` and `b` inclusive. Three or more arguments picks one at random. Works with any operator — `+=`, `-=`, etc.

### Conditional passage segment

```
{if: score >= 4}
==Sharp reader.==
You followed the narrative closely.
{/if}
```

### Display a variable inline

```
You scored {{score}} out of 5.
```

### Conditional choice visibility

```
{choices}
[Unlock the door]<<inner-room>>{if: has_key}
[Force it]<<force-attempt>>
{/choices}
```

These four constructs together support both **comprehension quizzes** (where score is a built-in variable) and **gamebooks** (where arbitrary flags and stats drive branching).

---

## Example Story

```
# The Forest Path

###intro###
{speed: 300, anchor: yes}

You're walking through a ==dark== forest when the path splits in *two*.

___

To your **left**, you hear the sound of running !!water!!.

To your **right**, you see a faint ++glow++ between the trees.

___

What do you do?

@@15@@
{choices}
[Follow the sound of water]<<waterpath>>
[Investigate the mysterious glow]<<glowpath>>
{/choices}


###waterpath###
{speed: 400}

You follow the sound of running water...

___

The sound grows **louder** ^^and^^ ^^louder^^.

___

You find a ==clear stream==.

As you drink, a friendly !!fox!! appears!

___

##countdown:321##

The fox leads you safely out of the forest.

___

**YOU WIN!**

{stats}

{choices}
[Play again]<<intro>>
{/choices}
```

---

## Project Status

### Feature Status

| Feature | Status |
|---------|--------|
| One-word-at-a-time display | ✅ Complete |
| WPM speed control per passage | ✅ Complete |
| Click / spacebar pause | ✅ Complete |
| Pause points `___` | ✅ Complete |
| Text formatting (bold, italic, etc.) | ✅ Complete |
| Highlight `==word==` | ✅ Complete |
| Spell-out `!!word!!` | ✅ Complete |
| Speed boost `^^word^^` | ✅ Complete |
| Countdown `##countdown:321##` | ✅ Complete |
| Passage branching `<<dest>>` | ✅ Complete |
| Choices — sequence mode | ✅ Complete |
| Choices — rotation mode | ✅ Complete |
| Choices — RSVP mode (word-by-word, click to select) | ✅ Complete |
| Choice timer with auto-advance | ✅ Complete |
| Anchor letter highlighting | ✅ Complete |
| Fixed focus point (ORP pinned to centre, auto-fit) | ✅ Complete |
| Natural pacing (punctuation / paragraph pauses) | ✅ Complete |
| Progress bar | ✅ Complete |
| Start screen with title | ✅ Complete |
| Comprehension question pattern | ✅ Complete |
| Variables and scoring `{set}` | ✅ Complete |
| Conditional text `{if}` | ✅ Complete |
| Variable display `{{var}}` | ✅ Complete |
| Conditional choices `[text]<<dest>>{if: flag}` | ✅ Complete |
| Text size setting (S / M / L) | ✅ Complete |
| Flash effect `??word??` | ✅ Complete |
| Touch / mobile support | ✅ Complete |
| Arrow-key choice navigation | ✅ Complete |
| Save / load progress | ✅ Complete |
| Multiple themes (light, dark, high contrast) | ✅ Complete |
| Soft start | ✅ Complete |
| Live speed control (keys, buttons, swipe) | ✅ Complete |
| End-of-story reading stats `{stats}` | ✅ Complete |
| Pause when app is backgrounded | ✅ Complete |
| Keep screen awake while reading | ✅ Complete |
| Mobile viewport height & safe areas (notch, home indicator) | ✅ Complete |
| Installable web app (manifest, icons) | ✅ Complete |
| Works offline (service worker, bundled fonts) | ✅ Complete |
| Back button closes settings / returns to story list | ✅ Complete |
| Theme follows the device (light/dark) | ✅ Complete |
| Respects *reduce motion* | ✅ Complete |
| Reading speed on the story list; passage speeds scale with it | ✅ Complete |
| First-time gesture hint on touch screens | ✅ Complete |
| Landscape layout on phones | ✅ Complete |
| Unit tests for timing, speed and parsing (run in CI) | ✅ Complete |
| Difficulty ladder: Easy / Normal / Hard | ✅ Complete |
| Words per step (1–3) and context words | ✅ Complete |
| External story file loading | 🔲 Planned |

---

## Version History

| Version | Changes |
|---------|---------|
| v2.7.0 | Difficulty: Easy / Normal / Hard replaces the Hard mode switch, and a saved Hard mode carries over. Easy turns on context words and strong natural pacing. New settings, usable on Normal too: *Words per step* (1–3 words shown together, centred, grouped at punctuation and balanced within each phrase) and *Context words* (faded previous and next word). Normal plays exactly as before. |
| v2.6.0 | No change to how anything plays. The parser, focus letter, pacing, word timing, speed scaling, stats maths and variables move out of `engine.js` into `rsvp-core.js`, which never touches the page, and get unit tests (`node --test tests/*.test.js`) that run on GitHub Actions. The speed constants that were duplicated in `settings-store.js` now come from the core. Checked against the old engine word for word across all three stories. |
| v2.5.0 | Reading speed reworked: one baseline speed, set on the story list (new slider), in settings (slider, 100–1000 WPM) or live with ↑/↓, swipes and ▲/▼. Passages without `{speed:}` play at exactly that speed, and passages with one scale in proportion. This replaces the v2.2 offset, which is converted automatically, and fixes the old *Reading speed* setting only working when locked. Lock now also accepts ↑/↓. Theme: System / Dark / Light, defaulting to System, which follows the device's light/dark setting live. Reduced motion: animations switch off when the device asks for it, with a steady dim instead of a pulse while paused. Touch screens: a first-time gesture hint on the start screen, prompts that say "tap", and no keyboard tips. Landscape: tighter spacing on short screens so the start screen, three-answer questions and the stats card fit, scrolling if needed. Hard mode now greys out only the settings it overrides. The focus guide ticks no longer show while choices are on screen. Shared `settings-store.js`. |
| v2.4.0 | Installable web app: `manifest.webmanifest`, icons (including a maskable icon and Apple touch icon), theme colour that follows the in-app theme, and iOS home-screen tags. Offline: Courier Prime and Space Mono are bundled locally instead of loaded from Google Fonts, and a service worker (`sw.js`) caches the app, fonts and all stories, network-first so edits show up when online. Back button: closes the settings panel first, then returns to the story list; a story opened directly gets the story list placed behind it. Opening settings pauses reading; Esc closes settings. No iOS copy/look-up callout on long-press of the word or controls. |
| v2.3.0 | Phone basics: the story pauses when the app is backgrounded or closed (`visibilitychange` / `pagehide`), and choice timers, rotating choices, countdowns and RSVP choices hold while hidden. The screen is kept awake while words are flowing (Screen Wake Lock API), released at pauses, choices and endings. Layout uses `100dvh` so it follows mobile browser bars, and safe-area padding (`viewport-fit=cover`) keeps content clear of notches and the home indicator. The launcher's story list now scrolls when it's taller than the screen. Tapping the word area during button choices no longer shows a "paused" hint. |
| v2.2.0 | Soft start: the first three words after an interruption stay up longer (×1.6/×1.3/×1.1); on by default. Live speed control: ↑/↓ keys, on-screen ▲/▼ buttons and vertical swipes change speed by 25 WPM as an offset on each passage's speed, remembered between sessions. Reading stats: `{stats}` markup shows words read, active reading time and effective WPM; shown automatically at dead-end passages; saved with progress. Shrink-to-fit now also applies when *Fixed focus point* is off and to spelled-out words. All three stories end with `{stats}`. |
| v2.1.0 | Fixed focus point: each word is split around its optimal recognition point, which stays pinned to the centre line between guide ticks. Long words shrink to fit. The anchor highlight now uses the same focus letter, and now also shows in hard mode, with *Skip formatting*, and on `{{var}}` words. Natural pacing: extra display time at sentence and clause ends, numbers, line ends and paragraph breaks, with Off/Light/Normal/Strong strength. Single `!` punctuation is no longer dropped in plain-text modes. Words inside `{if}` blocks now inherit the passage's `anchor` and `speed`. |
| v2.0.0 | Auto-save progress: passage name and variable state saved to localStorage on every passage transition (`rsvp-save-{storyId}` key). Start screen shows CONTINUE ▶ (filled, primary) if a valid save exists for the current story, alongside BEGIN ▶ (outlined, fresh start). BEGIN clears the save. Each story has its own independent save slot. |
| v1.9.0 | Touch / mobile support: `touchend` handlers on word stage and rotating choice, `touch-action: manipulation` removes 300ms tap delay, `overscroll-behavior: none` prevents iOS bounce, `-webkit-tap-highlight-color` suppressed, responsive layout for small screens. High contrast theme: black/white/yellow palette, no scanlines, all animations suppressed; toggle in settings panel; applied on launcher too. |
| v1.8.0 | Arrow-key choice navigation: ↑↓ moves highlight between sequence choices, Enter/Space confirms, number keys 1–9 select directly. Mouse hover syncs with keyboard index. Corner hint updated. |
| v1.7.0 | Text size setting (S/M/L) in settings panel. Flash inline effect `??word??` — rapid double-blink for emphasis; respects `skipEffects` and hard mode. `random()` in `{set}` expressions: `random(1,3)` for integer range, `random(a,b,c)` for explicit pick. Works with all operators. |
| v1.6.0 | Story launcher (`launcher.html`): select stories from a card-based menu. `stories.js` manifest defines available stories. `index.html` now loads story dynamically via `?story=<id>` query param and redirects to launcher if none is given. Back-link in game header. |
| v1.5.0 | Settings panel (⚙ in header): light/dark mode, starting speed, lock speed, no pauses, skip effects, skip formatting, anchor letter, hard mode, progress bar toggle, minimum word display time. All settings persisted to localStorage. Individual settings refactored out of the hardMode flag. |
| v1.4.0 | Variables and scoring: `{set}`, `{if}...{/if}`, `{{var}}` interpolation, conditional choices. Nested `{if}` supported. `{if}` segments are pre-parsed and injected into the live segment stream at runtime. |
| v1.3.0 | Added hard mode: 600 WPM, no text effects, no pauses, RSVP choices cap at 2 cycles, sequence choices get a 6-second forced timer. |
| v1.2.0 | Added `{choices: rsvp}` mode — choices play out word by word at RSVP speed; click or space selects the current choice; after 3 full cycles a random choice is picked with a message. |
| v1.1.0 | Split into separate HTML, CSS, and JS files. Added `ENGINE_VERSION` constant. Parser stubs for `{set}` and `{if}` (silently skipped). Tell-Tale Heart comprehension example. |
| v1.0.0 | Initial release — single self-contained HTML file. |

---

## License

Copyright 2026 Nate Taylor

The code in this repository is licensed under the [Apache License, Version 2.0](LICENSE).

Bundled third-party material keeps its own terms:

- **Fonts:** Courier Prime and Space Mono, in `fonts/`, are licensed under the SIL Open Font License 1.1 (see `fonts/OFL-CourierPrime.txt` and `fonts/OFL-SpaceMono.txt`).
- ***The Tell-Tale Heart*** by Edgar Allan Poe (1843), adapted in `story-telltale.js`, is in the public domain.

---

*Built with no frameworks, no dependencies, and a deep respect for the reader's attention.*
