import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stringify } from 'yaml';
import { reviewDigests } from '../scripts/lib/edition.mjs';

export const COMMIT = 'a'.repeat(40);
const repository = fileURLToPath(new URL('..', import.meta.url));

/** A small synthetic library: two lessons, one planned title and one path. */
export function sources() {
  return {
    lessons: {
      halves: {
        meta: {
          id: '01900000-0000-7000-8000-000000000001', slug: 'halves', title: 'Halves', summary: 'Split a whole in two.',
          topic: 'probability', minutes: 2, requires: [], exercise: 'half-of-eight',
          sources: [{ title: 'A book', authors: 'A. Writer', url: 'https://example.com/book', use: 'further-reading' }],
        },
        body: '## The idea\n\nA half is $\\frac{1}{2}$ of a whole.\n',
      },
      quarters: {
        meta: {
          id: '01900000-0000-7000-8000-000000000002', slug: 'quarters', title: 'Quarters', summary: 'Halve a half.',
          topic: 'probability', minutes: 3, requires: ['halves'], exercise: 'quarter-of-eight',
          sources: [{ title: 'A book', authors: 'A. Writer', url: 'https://example.com/book', use: 'further-reading' }],
        },
        body: '## The idea\n\nRead [Halves](halves.md) first.\n',
      },
    },
    exercises: {
      'half-of-eight': exercise(11, 'half-of-eight', 4, 8, 'quarters'),
      'quarter-of-eight': exercise(12, 'quarter-of-eight', 2, 8, 'library'),
      'red-items': exercise(13, 'red-items', 8, 10, 'quarters'),
    },
    path: {
      edition: 1,
      path: {
        id: '01900000-0000-7000-8000-000000000021', slug: 'quarters', title: 'Quarters', goal: 'quarters', exercise: 'red-items',
        concepts: [
          { slug: 'halves', title: 'Halves', short: 'Halves', summary: 'Two equal parts.', why: 'Every quarter starts here.', requires: [] },
          { slug: 'quarters', title: 'Quarters', short: 'Quarters', summary: 'Four equal parts.', why: 'It repeats the idea.', requires: ['halves'] },
        ],
      },
      shelf: ['halves', 'quarters', { slug: 'eighths', title: 'Eighths', summary: 'Halve a quarter.', topic: 'probability', requires: ['quarters'] }],
    },
  };
}

function exercise(id, slug, part, whole, next) {
  return {
    id: `01900000-0000-7000-8000-0000000000${id}`, slug,
    facts: `There are ${whole} items and ${part} of them are red.`, question: 'What share of the items is red?',
    answers: [
      { part: 1, whole: 100, value: '1%', correct: false, verdict: 'That counts something else.', explanation: 'It starts from 100.', next: 'halves' },
      { part, whole, value: `${(part / whole) * 100}%`, correct: true, verdict: 'Yes.', explanation: 'It starts from the items.', next },
    ],
  };
}

function save(root, name, text) {
  const file = join(root, name);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
}

/** Writes the sources to a new folder. `change` edits them first, `review` adds approved reviews. */
export function library(t, { change = () => {}, review = false } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'knowledge-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  cpSync(join(repository, 'schemas'), join(root, 'schemas'), { recursive: true });
  const all = sources();
  change(all);
  for (const [name, { meta, body }] of Object.entries(all.lessons)) save(root, `lessons/${name}.md`, `---\n${stringify(meta)}---\n\n${body}`);
  for (const [name, value] of Object.entries(all.exercises)) save(root, `exercises/${name}.yaml`, stringify(value));
  save(root, 'paths/starter-set.yaml', stringify(all.path));
  if (review) {
    for (const [subject, digest] of Object.entries(reviewDigests(root))) save(root, `reviews/${subject}.yaml`, stringify(approval(subject, digest)));
  }
  return root;
}

export function approval(subject, digest) {
  const check = (by) => ({ by, on: '2026-12-24', decision: 'approved' });
  return { subject, digest, editor: 'Edith Editor', drafted_with_ai: true, math: check('Mona Math'), rights: check('Rita Rights') };
}
