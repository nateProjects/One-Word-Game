// Story manifest — add an entry here for each story file.
// The story file must be named story-{id}.js and export GAME_TEXT.
// quiz: true marks a story with comprehension questions that can be skipped.

const STORY_MANIFEST = [
  {
    id:      'forest',
    title:   'The Forest Path',
    tagline: 'A walk in the dark where the path splits in two.',
    meta:    'Short · ~3 min · Branching RSVP choices',
  },
  {
    id:      'telltale',
    title:   'The Tell-Tale Heart',
    tagline: 'Edgar Allan Poe · 1843 · Public Domain',
    meta:    '~15 min · 5 chapters · optional questions',
    quiz:    true,     // has comprehension questions: card offers Read / Read + quiz
  },
  {
    id:      'fight',
    title:   'The Highwayman',
    tagline: 'A chance encounter on the old road. Fight or fall.',
    meta:    'Short · Combat demo · Rock-paper-scissors mechanic',
  },
  {
    id:      'lantern',
    title:   'The Lantern Deep',
    tagline: 'Three things left under the fell. One lantern. The tide is coming.',
    meta:    'Choice game · ~8 min · Inventory, oil and tide',
  },
];
