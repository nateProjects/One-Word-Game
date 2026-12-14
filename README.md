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
| Contents: jump to a chapter, previous / next | Esc closes | ☰ in the header (stories with chapters); ✕, tap outside, or back closes |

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
edition.js          — Which edition this copy is (web here; the app builds write their own)
story-forest.js     — Example story: The Forest Path
story-telltale.js   — Example story: The Tell-Tale Heart (with comprehension questions)
story-fight.js      — Example story: The Highwayman (combat demo)
story-lantern.js    — Choice game: The Lantern Deep (inventory, oil and tide clocks, score)
manifest.webmanifest — Web app manifest (name, icons, colours) for home-screen install
sw.js               — Service worker: offline caching (web edition only)
native/             — iOS app (Android later), built with Capacitor; see native/README.md
fonts/              — Courier Prime and Space Mono (woff2) with their OFL licences
icons/              — App icons, Apple touch icon and favicon
docs/demo.gif       — Demo of the reading view (used in this README)
tests/              — Unit tests for rsvp-core.js (node --test tests/*.test.js)
tools/              — Developer tools: story simulator, parse snapshots, browser smoke test
.github/workflows/  — Runs the tests on every push and pull request
CHANGELOG.md        — Feature status and version history
TESTING.md          — Things still to check on real devices
CLAUDE.md           — Working rules for AI coding sessions on this repo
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

For checks beyond the unit tests (playing a story thousands of times, comparing parses before and after a change, and a smoke test in headless Chrome), see [tools/README.md](tools/README.md).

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
| `%%comment%%` | Comment line, ignored during playback (any line starting with `%%`) |
| `{stats}` | Show the reading stats card (words read, reading time, effective WPM); waits for click/spacebar |
| `{quiz}` … `{/quiz}` | A comprehension question: question, `[answer]` lines with `{correct}` on the right one, optional `---` and feedback (see [Comprehension Questions](#comprehension-questions)) |
| `{quizscore}` | The quiz score line, counting only questions answered; nothing in reading mode |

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

Punctuation can sit outside spell-out and flash markers: `!!water!!.` and `"??Run!??"` both work.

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
| `chapter` | text | — | This passage starts a chapter with this name: it's listed in the contents (☰) and shown in the header until the next chapter. Quote a name with a comma in it: `chapter: "Book One, Chapter I"` |
| `place` | text | the chapter name, else the passage name | What the header shows while this passage plays, e.g. `{speed: 300, place: The Still Lake}`. Lets several passages share one location name |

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
| Comprehension questions | On | Off is reading mode: stories skip their questions (also chosen with *Read* / *Read + quiz* on the story card) |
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

Put each question in a `{quiz}` block where it should be asked, usually at the end of a chapter:

```
{quiz}
___

What **first** troubled the narrator about the old man?

[His pale, filmed eye]{correct}
[His rasping, hollow cough]
[His cold and mocking laugh]
---
*The ==vulture eye== — pale blue, with a film over it.*
{/quiz}

<<chapter-2>>
```

- The lines before the answers are the question. A `___` at the start gives the reader a pause before it.
- Each `[answer]` line is a choice; mark the right one (or several) with `{correct}`. Answers are shuffled each time, so the right one isn't always first.
- Lines after `---` are feedback, shown after any answer. It's optional.
- After answering, a ✓ *Correct* or ✗ *Not quite* toast shows. Only the first answer to each question counts, so going back to a chapter doesn't change the score. Quiz choices never have a timer, even in hard mode.

**Score.** Put `{quizscore}` in the ending. It says *You scored 4 out of 5.*, or after jumping ahead with the contents *You answered 2 of the 5 questions, and got 2 right.*, and nothing at all in reading mode. For your own verdicts, these variables are kept up to date: `quiz_score`, `quiz_asked`, `quiz_total` and `quiz_complete` (every question answered). Answers start afresh when the story goes back to its first passage.

```
{quizscore}
{if: quiz_complete}
{if: quiz_score >= 4}
==Sharp reader.==
{/if}
{/if}
```

**Reading mode.** Readers can turn questions off: the story card offers *Read* or *Read + quiz* (for stories marked `quiz: true` in `stories.js`), and settings has *Comprehension questions*. In reading mode `{quiz}` blocks are skipped and `{quizscore}` says nothing. Anything else that should only happen in quiz mode can test `quiz_mode` with `{if: quiz_mode}`.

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

## Project Status & Version History

See [CHANGELOG.md](CHANGELOG.md) for the feature list and what changed in each version.

---

## License

Copyright 2026 Nate Taylor

The code in this repository is licensed under the [Apache License, Version 2.0](LICENSE).

Bundled third-party material keeps its own terms:

- **Fonts:** Courier Prime and Space Mono, in `fonts/`, are licensed under the SIL Open Font License 1.1 (see `fonts/OFL-CourierPrime.txt` and `fonts/OFL-SpaceMono.txt`).
- ***The Tell-Tale Heart*** by Edgar Allan Poe (1843), adapted in `story-telltale.js`, is in the public domain.

---

*Built with no frameworks, no dependencies, and a deep respect for the reader's attention.*
