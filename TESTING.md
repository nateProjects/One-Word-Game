# Testing List

Things to check by playing through the stories.

## v2.1.0 — Fixed focus point & natural pacing

- [ ] **Paragraph pauses may feel sluggish.** Every line in the stories counts as a paragraph, because they all have blank lines between them, so the ×2.2 pause hits often. If it feels sluggish, lower `PAUSE_FACTORS.paragraph` at the top of `engine.js`, not the Natural pacing strength setting.
- [ ] **Focus colour inside `==highlighted==` words.** The focus letter doesn't stand out, because highlighted text already uses the same accent colour (`--highlight-text` = `--accent`). This was true before v2.1.0 too. Decide whether the focus letter needs a different colour inside `mark`.

## v2.2.0 — Soft start, live speed control, reading stats

- [ ] **Soft start feel.** After every pause, choice and countdown, the first three words slow down (×1.6/×1.3/×1.1). Check it feels like settling in, not a stumble. The factors are `SOFT_START_FACTORS` at the top of `engine.js`.
- [ ] **Swipe on a real phone/tablet.** Swipe up = faster, down = slower (40px minimum, mostly vertical); tap = pause. Only tested with simulated touch events. Check that iOS Safari doesn't scroll or bounce the page, and that a slightly wobbly tap still counts as a tap.
- [ ] **▲ / ▼ buttons on touch.** The buttons in the header are small; check they're easy to hit.
- [ ] **Long words on a phone with Fixed focus point on.** A long word can get quite small (~17px for "incomprehensibilities" at 375px wide), because a pinned word needs room for its longer side on both sides of the centre. Decide whether that's acceptable or whether very long words should unpin.
- [ ] **Stats card then choices.** At each ending, the stats card waits for a click before the *Play again* choice appears. Check that flow feels right versus showing both together.
- [ ] **Effective WPM looks low.** It includes natural-pacing and soft-start time, so it comes out below the WPM setting (e.g. 259 effective at 325–425 WPM in the forest story). Decide whether that's the number you want to show.

## v2.3.0 — Phone basics

- [ ] **Background pause on a real phone.** Mid-story, switch apps, lock the screen and switch tabs: each time you should come back paused on the same word, and tapping resumes. Also check a timed choice (the fight story's 6s *Sword/Shield/Dodge*): the timer should freeze while away. Only tested with simulated events.
- [ ] **Screen stays awake.** Read for longer than the phone's auto-lock time without touching it; the screen shouldn't dim. It's allowed to sleep when paused, at choices and at endings. On iOS, the Wake Lock API needs Safari 16.4+, and may only work in a home-screen web app on some versions. Check what happens in plain Safari too.
- [ ] **Safe areas.** On a notched iPhone, check portrait and landscape: the header, corner labels, notification toast and settings panel should stay clear of the notch and home indicator.
- [ ] **Address bar.** In iOS Safari and Android Chrome, scroll or tap so the address bar shows and hides: the word should stay centred without the layout jumping.
- [ ] **Launcher scrolling.** With the phone in landscape, all story cards should be reachable by scrolling. Note the fixed *RSVP//ENGINE* corner label overlaps the *STORIES* heading at the top (this was already the case before v2.3.0).
- [ ] **Spelled-out word interrupted.** If the app is backgrounded while a `!!word!!` is being spelled out, resuming moves on to the next word rather than re-spelling it (same as a manual pause today). Decide if that's OK.

## v2.4.0 — Installable, offline, back button

These need the site served over HTTPS (e.g. GitHub Pages) to test on a phone.

- [ ] **Install on iPhone and Android.** Add to Home Screen / Install app: check the name (*One Word*), the icon (the maskable version on Android, which gets cropped to a circle or squircle) and that it opens full-screen.
- [ ] **iOS status bar in light mode.** The status bar is set to `black-translucent` (white text over the page) to suit the dark theme. In light mode or high contrast, check the clock and battery are still readable.
- [ ] **Offline on a real phone.** Open the app once online, turn on airplane mode, then open it again and play a story you haven't opened before. Only tested by stopping the local server in desktop Chrome.
- [ ] **Updates arrive.** After pushing a change, an installed copy online should pick it up on the next launch.
- [ ] **Wake lock in the installed app on iOS.** This may work in the home-screen app even where plain Safari doesn't (follows on from the v2.3.0 item).
- [ ] **Back gesture.** Android back button and iOS edge-swipe: settings closes first, then the story list. Note the installed iOS app has no back gesture; the *← STORIES* link is the way out there.
- [ ] **Long-press the word on iOS.** There should be no copy / look-up menu, and the tap should still pause.
- [ ] **App name.** The manifest uses *One Word — RSVP Stories* (home screen label *One Word*), while the page titles say *RSVP Story Engine*. Pick one name and update `manifest.webmanifest`, the `apple-mobile-web-app-title` tags and the `<title>`s.

## v2.5.0 — Speed, theme, reduced motion, gesture hint, landscape

- [ ] **Your old speed carried over.** If you'd changed speed with ↑/↓ or swipes before v2.5, the story list's *Reading speed* should now show it (300 + your old offset). A light-mode choice should have stayed Light.
- [ ] **Speed scaling feel.** Set the story list slider to e.g. 600 and play *The Tell-Tale Heart*: passages the author set slower or faster should still feel slower or faster. The header shows each passage's actual speed.
- [ ] **Story list slider on a phone.** Is it easy to drag with a thumb, and is 25 WPM a good step?
- [ ] **Theme follows the phone.** With *Theme: System*, switch the phone between light and dark mode while the app is open; it should follow straight away, status bar included.
- [ ] **Reduce motion.** Turn on the phone's *Reduce motion* (iOS: Accessibility → Motion; Android: Remove animations): no pause pulse, blinking or slide-ins. Pausing should still be obvious (the word dims).
- [ ] **Gesture hint.** On a phone, the start screen should show "tap the word to pause / swipe ↑ ↓" for the first three story starts, and stop for good after you've swiped or used ▲/▼ once. To see it again: clear site data.
- [ ] **Landscape on real phones.** Start screen (with Continue), reading, a three-answer question (*The Tell-Tale Heart* questions) and the stats card should all fit without scrolling on most phones. Only checked in Chrome's phone emulation (iPhone 14 and SE sizes).

## v2.6.0 — Pure core and unit tests

Nothing should look or play differently. The logic moved into `rsvp-core.js`, and the old and new engines produce the same output for every word in all three stories.

- [ ] **Installed app updates cleanly.** After deploying, open the installed app online once, then offline: it should play as before. The new `rsvp-core.js` has to be in the offline cache; if it's missing, the story won't start and the console shows `passageWpm is not defined`.
- [ ] **CI goes green.** The first push runs *Tests* in the repo's Actions tab.


## v2.7.0 — Easy / Normal / Hard, words per step, context words

- [ ] **Easy feel.** Play a story on Easy at your usual speed. Do the faded context words help you keep your place, or distract? Is 35% opacity and 60% size right (high contrast uses 60% opacity)?
- [ ] **Context words on a phone.** Long words with long neighbours shrink the main word to make room. Check *The Tell-Tale Heart* in portrait on a small phone: is the main word still comfortably big?
- [ ] **2 and 3 words per step.** Does reading phrases feel natural at your speed? You may want to speed up, since WPM keeps its meaning and a 3-word group stays up three times as long. Check that the jump between centred groups and lone effect words isn't jarring.
- [ ] **Old Hard mode carries over.** If Hard mode was on before updating, Difficulty should show Hard, and the story list should still say every story plays at 900 WPM.
- [ ] **Spell-out with punctuation.** `!!water!!.` in *The Forest Path* and `!!hell!!.` in *The Tell-Tale Heart* now spell out letter by letter, full stop included, then get the sentence pause. Check they look right.

## v2.7.1 — The Lantern Deep

- [ ] **Play it through a few times.** Try each pair of items. Is the oil gauge tense without being unfair? In simulation, a reader who picks the sensible option three times in four escapes about 77% of the time, and about half of those runs bring up all three relics.
- [ ] **Clues land at speed.** The Honeycomb (cold air, the water sound, the low soot mark), the pale and dark stones, and "cold air runs to the way out" all reward reading carefully. Are they findable at your usual speed, or too easy?
- [ ] **Timed choices.** The boat (6s), the Deep (10s) and the climb out (8s): is there enough time on a phone? When the timer runs out, the first option is chosen.
- [ ] **Stepping stones (RSVP choice).** If you don't pick, it chooses at random after three cycles, which is a coin flip on the pale stone. Too harsh?
- [ ] **Header place names.** The header should show locations (*The Ribbed Gallery*, *The Still Lake*), never internal names like *gallery-choose*.

## v2.8.0 — Reading mode and chapters

- [ ] **Read / Read + quiz.** On the story list, *The Tell-Tale Heart* card has both buttons. *Read* should play straight through with no questions and no score at the end; *Read + quiz* asks all five. The choice is remembered: the highlighted button shows which one is on.
- [ ] **Contents on a phone.** Tap ☰: reading pauses, the chapter you're in is marked ▶, and each chapter shows its time at your speed. Jump ahead and back, try ◀ Previous / Next ▶, and check the back gesture closes the panel rather than leaving the story.
- [ ] **Score after jumping.** In quiz mode, jump to *The Police* from the contents and finish: the ending should say *You answered 2 of the 5 questions, and got N right*, not *out of 5*. Going back and answering a question again keeps your first answer.
- [ ] **Continue.** It should now say *from: The Police* (the chapter name) rather than an internal name like *q4-feedback*.

## v2.9.0 — Quiz blocks

- [ ] **Quiz feel.** In *Read + quiz*, each chapter ends with a pause, the question, then shuffled answers. Does the ✓/✗ toast read clearly, and is the feedback paced well? The questions now play at their chapter's speed rather than a fixed 320 WPM.
- [ ] **Score lines.** Full read: *You scored N out of 5* plus a verdict. Jumped ahead: *You answered 2 of the 5 questions…* with no verdict. *Read*: no score.
