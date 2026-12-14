# Working on One Word

An RSVP interactive-fiction reader: stories are shown one word at a time, with choices, quizzes and variables. It's plain browser code with no build step, served from the repo root on GitHub Pages (the web edition). `native/` wraps the same code as the iOS app with Capacitor, and will hold Android too. The README covers story markup and settings, `native/README.md` covers the app editions, and `tools/README.md` covers the developer tools.

## Workflow

- **Branches:** do each piece of work on a new feature branch from `main`, and leave changes uncommitted until the owner has reviewed them. End by asking whether to commit and push.
- **On "commit & push":** commit, push, and open a PR **straight to `main`**. One PR per feature; never stack a PR on another branch, because it then merges into that branch instead of `main`.
- **After a merge:** delete the branch locally and on GitHub when asked.
- `main` is protected against force-pushes and deletion.
- **Commit identity:** `Nate Taylor <8920945+nateProjects@users.noreply.github.com>`, set in this repo's local git config.
- **No attribution:** never mention Claude or Anthropic in commit messages, PR descriptions or code comments, and add no Co-Authored-By or "Generated with" lines.
- **Keep it impersonal:** the repo is public. Never commit personal or work email addresses, employer names, machine-specific paths, certificates or other secrets.

## Checks

- **Before every commit:** run `node --test tests/*.test.js`. CI runs it on every push.
- **Engine or page changes:** run `node tools/browser/smoke.mjs`. For the app, also run `cd native && npm run build:ios`, then `node tools/browser/smoke.mjs native/www`.
- **Parser or story changes:** take a `tools/snapshot.js` before and after.
- **Choice games:** check balance with `tools/simulate.js`.
- **Time limits:** give every long job a deadline and check on it as it runs. Up to an hour is fine; days are not.

## Releasing a change

- **Engine version:** bump `ENGINE_VERSION` in `engine.js`. The service worker's cache follows it, so web users get the new files offline.
- **CHANGELOG.md:** add a row to the version history, and update Feature Status if a feature changed.
- **README:** update the markup or settings tables when they change.
- **TESTING.md:** add anything that still needs checking on a real phone.
- **Writing:** keep docs plain, short and specific.

## Content rules

- **The Lantern Deep** (`story-lantern.js`) is an original cave adventure. Keep it free of the rooms, puzzles, creatures and text of Colossal Cave Adventure or any other existing game.
- **Recreations:** don't recreate a specific existing game, even renamed.
- **Classics:** use only texts that are public domain in both the UK and the US. For translations, check the translator's dates too. Constance Garnett, the Maudes, John Ormsby and the 1846 Monte Cristo are fine; most English *Death in Venice* translations are not.

## Release plan

- **Free:**
  - the web edition
  - one novella for reading
  - one smallish choice game (*The Lantern Deep*)
- **Paid, in the apps:**
  - a Classics pack of 10 short novels, each with optional comprehension quizzes
  - possibly a larger choice game later
- **The apps:** built from `native/`, with the pack sold as one non-consumable in-app purchase and bundled in the app, so buying it only unlocks it.
- **Editions:** `edition.js` and `native/editions.json` say which edition a copy is. Pages check `EDITION`, never the platform.
