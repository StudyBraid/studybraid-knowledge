// Writes the synthetic release that the application uses in tests and test images.
//
//   node tests/write-fixture.mjs ../studybraid/content/library/fixture/edition.json
import { writeFileSync } from 'node:fs';
import { buildEdition } from '../scripts/lib/edition.mjs';
import { COMMIT, library } from './support.mjs';

// One of each block that a lesson can contain.
const body = `## The idea

A half is $\\frac{1}{2}$ of a whole, and *every* **half** has the same size. Written out, \`1/2\` is 0.5.

$$
P(A \\mid B) = \\frac{P(A \\text{ and } B)}{P(B)}
$$

> [!TIP] A quick habit
> Name the whole first.

\`\`\`figure:groups
caption: The same four items sit in both groups.
first: { name: Red, size: 8 }
second: { name: Round, size: 10 }
both: 4
\`\`\`

## Compare

| Group | Share |
|---|---|
| Red | 50% |

1. Count the whole.
2. Count the part.

Read [the book](https://example.com/book) or go on to [Quarters](quarters.md).
`;

const [output] = process.argv.slice(2);
if (!output) throw new Error('Name the file to write.');
const cleanups = [];
try {
  const root = library({ after: (cleanup) => cleanups.push(cleanup) }, { change: (all) => { all.lessons.halves.body = body; }, review: true });
  writeFileSync(output, buildEdition(root, { release: true, commit: COMMIT }).json);
} finally {
  cleanups.forEach((cleanup) => cleanup());
}
