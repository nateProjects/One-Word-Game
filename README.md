# One-Word-Game
RSVP Based Rapid Reading Game

> An interactive fiction engine that delivers stories one word at a time.

RSVP (Rapid Serial Visual Presentation) is a reading technique where words are shown individually in rapid succession, keeping the eye fixed in one place. This engine turns that into a game mechanic — stories unfold word by word, with branching choices, timed decisions, and expressive text effects built into a simple markup language.

Everything runs in a single HTML file with no dependencies, no build step, and no server required.

---

## How It Works

Text is displayed one word at a time at a configurable speed (measured in words per minute). The reader can pause at any point with a click or spacebar. At branch points, choices appear — either as a list of buttons or cycling one at a time — with optional countdown timers that auto-advance if the player doesn't decide in time.

Stories are written in plain text using a lightweight markup language described below.

---

## Quick Start

1. Download `test-game.html`
2. Open it in any modern browser
3. Edit the `GAME_TEXT` constant at the top of the `<script>` block with your story
4. Save and refresh

No installation, no dependencies.

---

## Markup Reference

### Structure

| Markup | Purpose |
|--------|---------|
| `# Title` | Game title (shown on start screen) |
| `###name###` | Passage definition — starts a new passage |
| `{speed: 300}` | Passage settings block (place at top of passage) |
| `___` | Pause point — waits for click/spacebar to continue |
| `<<destination>>` | Jump to a named passage |
| `%%comment%%` | Comment — ignored during playback |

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
| `^^word^^` | Speed up word by +50 WPM |
| `^^^^word^^^^` | Speed up word by +100 WPM (two `^^` pairs) |
| `##countdown:321##` | Display a countdown sequence |

### Choices

```
@@15@@
{choices}
[Choice label]<<destination>>
[Another choice]<<other-destination>>
{/choices}
```

- `@@n@@` — optional timer in seconds; auto-advances to the first choice if it expires
- `{choices}` — rotation mode by default (cycles one at a time)
- `{choices: sequence}` — shows all choices as buttons simultaneously
- `[text]<<dest>>` — individual choice with label and destination passage

### Passage Settings

Place a settings block on the first line of a passage:

```
{speed: 400, anchor: yes}
```

| Setting | Values | Default | Description |
|---------|--------|---------|-------------|
| `speed` | integer (WPM) | 300 | Words per minute for this passage |
| `anchor` | `yes` / `no` | `no` | Highlight the middle letter of each word |

### Speed Reference

| WPM | Feel |
|-----|------|
| 100 | Very easy — leisurely pace |
| 300 | Easy — comfortable reading speed |
| 600 | Medium — focused attention required |
| 900 | Hard — challenging but readable |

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

You follow the sound...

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

{choices}
[Play again]<<intro>>
{/choices}
```

---

## Project Status

This is an early working implementation. The core engine is functional and the example story demonstrates most features. The table below tracks what is complete, in progress, or planned.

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
| Choice timer with auto-advance | ✅ Complete |
| Anchor letter highlighting | ✅ Complete |
| Progress bar | ✅ Complete |
| Start screen with title | ✅ Complete |
| Touch / mobile support | 🔲 Planned |
| Arrow-key aligned choices (↑↓←→) | 🔲 Planned |
| Increasing / decreasing text size | 🔲 Planned |
| Flashing text effect | 🔲 Planned |
| Conditional text (variables) | 🔲 Planned |
| Save / load progress | 🔲 Planned |
| Multiple themes (light, dark, accessibility) | 🔲 Planned |
| External story file loading | 🔲 Planned |
| PWA / offline support | 🔲 Planned |

---

## File Structure

The engine is currently a single self-contained file:

```
test-game.html    — complete engine, parser, renderer, and example story
```

A modular version splitting parser, engine, and renderer into separate JS files is planned for a future release.

---

## Writing Tips

**Keep sentences short.** Long sentences work better when broken into fragments across multiple lines. Each line becomes its own word sequence, with blank lines between them creating natural breathing room.

**Use pause points intentionally.** A `___` pause before a revelation or choice gives the reader a moment to absorb what they've just read. Don't overuse them.

**Vary your speeds.** A tense passage at 600 WPM followed by a quiet one at 200 WPM creates a real sense of pace change. Passage-level `{speed:}` settings are your primary pacing tool.

**Spell out words sparingly.** `!!word!!` is most effective for names, sounds, or moments you want to make feel deliberate. It loses impact if used too often.

**Use the timer to create pressure.** A `@@10@@` before a life-or-death choice makes the player feel it. Default (no timer) is fine for contemplative choices.

---

## Licence

MIT — free to use, modify, and distribute.

---

*Built with no frameworks, no dependencies, and a deep respect for the reader's attention.*
