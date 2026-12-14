# Developer tools

Checks that go beyond the unit tests in `tests/`. None of them need anything installed: Node is enough, and the browser check also needs Google Chrome.

| Tool | What it's for | Takes |
|------|---------------|-------|
| `simulate.js` | Balancing a choice game: plays a story thousands of times and reports where runs end | about a second |
| `snapshot.js` | Before and after a parser or story change: shows exactly what parses differently | about a second |
| `browser/smoke.mjs` | After any change to the pages or engine: checks every story starts and plays in a real browser | under a minute |

## simulate.js

Plays a story many times with the real parser and variable logic, choosing at random.

```
node tools/simulate.js lantern
node tools/simulate.js lantern --prefer ledge,boat,tin --prefer-rate 0.75
node tools/simulate.js telltale --reading
```

**What it reports:**
- how often each ending is reached
- words read per run
- the final range of each number variable, such as score, oil or relics
- how often each true/false variable ends true
- passages no run reached
- errors: missing passages, every choice hidden, endless loops

It exits with 1 if there were errors.

**Options:**
- `--prefer` takes passage names that a careful reader would pick. Use it to see how a good player does compared with a random one.
- `--runs` sets the number of playthroughs.
- `--seed` changes the random sequence.
- `--right-rate` sets how often quiz questions are answered right.

## snapshot.js

Saves how every story in `stories.js` parses, plus each word's display time. Two snapshots can then be compared.

```
node tools/snapshot.js /tmp/before.json
# ...make the change...
node tools/snapshot.js /tmp/after.json
node tools/snapshot.js --diff /tmp/before.json /tmp/after.json
```

`--diff` shows every passage that changed, with its first difference, and exits with 1 if anything changed.

- **Refactoring:** "No changes." is what you want.
- **Deliberate change:** check that only the expected passages appear.

## browser/smoke.mjs

Opens the launcher in headless Chrome and checks that it lists every story. Then, for each story, it checks that the story starts, shows words, and reaches its first choice or its end screen with no script errors.

```
node tools/browser/smoke.mjs               # the web edition (repo root)
node tools/browser/smoke.mjs native/www    # an app edition, after npm run build:ios
node tools/browser/smoke.mjs --shots /tmp/shots   # plus a screenshot of each story
```

`browser/lib.mjs` is the helper it's built on. It starts a small web server and Chrome, and gives you `evalJs`, `nav`, `waitFor` and `screenshot`, with a deadline that stops everything if a check hangs. Use it for one-off checks too, such as playing to a particular choice and reading what's on screen.

- It needs Node 22 or later, for the built-in WebSocket.
- Set `CHROME` if Chrome isn't in `/Applications`.
