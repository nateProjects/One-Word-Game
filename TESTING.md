# Testing List

Things to check by playing through the stories.

## v2.1.0 — Fixed focus point & natural pacing

- [ ] **Paragraph pauses may feel sluggish.** Every line in the stories counts as a paragraph, because they all have blank lines between them, so the ×2.2 pause hits often. If it feels sluggish, lower `PAUSE_FACTORS.paragraph` at the top of `engine.js`, not the Natural pacing strength setting.
- [ ] **Focus colour inside `==highlighted==` words.** The focus letter doesn't stand out, because highlighted text already uses the same accent colour (`--highlight-text` = `--accent`). This was true before v2.1.0 too. Decide whether the focus letter needs a different colour inside `mark`.
