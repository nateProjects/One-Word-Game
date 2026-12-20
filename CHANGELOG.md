# Project Status & Version History

What the RSVP Story Engine does today, and what changed in each version. For how to play and write stories, see the [README](README.md); for things still to check on real devices, see [TESTING.md](TESTING.md).

## Feature Status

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
| Reading mode (skip comprehension questions) | ✅ Complete |
| Quiz blocks with scoring | ✅ Complete |
| Chapters and contents panel | ✅ Complete |
| Resume at the exact word (for long novels) | 🔲 Planned |
| External story file loading | 🔲 Planned |

---

## Version History

| Version | Changes |
|---------|---------|
| v2.9.3 | App Store prep: a privacy policy page (`privacy.html`) linked from Settings, an iOS privacy manifest saying no data is collected, `arm64` in place of `armv7` in the iOS device requirements, and `ITSAppUsesNonExemptEncryption` set to false so uploads skip the export-compliance question. |
| v2.9.2 | Colours: all three themes (dark, light, high contrast) now use Apple's system palette, with one blue accent, indigo italics, red for errors and yellow highlights. Light mode has much stronger text contrast, and bold text follows the theme instead of being fixed white. The browser and status-bar colour is now black. |
| v2.9.1 | Editions: a new `edition.js` says which edition a copy is (`web`, `ios`, later `android`) so pages can ask instead of sniffing the platform; the service worker only registers in the web edition. New `native/` folder holds the iOS app, built with Capacitor from the web files: `npm run build:ios` copies them into `native/www` with that edition's `edition.js`, then into the Xcode project. The web edition is unchanged and still served from the repo root. |
| v2.9.0 | Quiz blocks: `{quiz}` … `{/quiz}` holds one comprehension question (the question, `[answer]` lines with `{correct}` on the right one, then optional feedback after `---`), replacing the four-passage pattern. Answers are shuffled, the first answer counts, a ✓/✗ toast follows, and there's no timer even in hard mode. `{quizscore}` prints the score counting only questions answered, and `quiz_score` / `quiz_asked` / `quiz_total` / `quiz_complete` are available for verdicts. In reading mode quizzes are skipped automatically. *The Tell-Tale Heart* now uses quiz blocks (one per chapter; its text and questions are unchanged). |
| v2.8.0 | Reading mode: comprehension questions can be turned off, with *Read* / *Read + quiz* on the story card or the new *Comprehension questions* setting. Stories step around questions with the built-in `quiz_mode` variable. Chapters: `{chapter: Name}` marks where a chapter starts, and stories with chapters get a contents panel (☰) listing each chapter with its reading time at your speed, plus previous and next buttons. The header and *Continue* show the chapter name. *The Tell-Tale Heart* now has five named chapters and optional questions. Its score only counts questions you actually answered ("You answered 2 of the 5 questions…" after jumping ahead), and a question answered twice keeps your first answer. Any line starting with `%%` is now a comment, even without a closing `%%`. |
| v2.7.1 | New story: *The Lantern Deep*, an original cave adventure and the first full choice game. You pick 2 of 3 items, the lantern's oil runs down with each move, the tide floods the Deep if you're slow, and a blind thing in the lake hunts by sound. It has five endings and a score out of 100. New `place:` passage setting: the header shows a location name instead of the passage's internal name. Story tests now cover every story in the manifest and check jumps as well as choices. |
| v2.7.0 | Difficulty: Easy / Normal / Hard replaces the Hard mode switch, and a saved Hard mode carries over. Easy turns on context words and strong natural pacing. New settings, usable on Normal too: *Words per step* (1–3 words shown together, centred, grouped at punctuation and balanced within each phrase) and *Context words* (faded previous and next word). Normal plays exactly as before. Fix: spell-out (`!!word!!`) and flash (`??word??`) now work with punctuation outside the markers, such as `!!water!!.`; before, the effect was silently dropped, which hit one word each in *The Forest Path* and *The Tell-Tale Heart*. |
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
