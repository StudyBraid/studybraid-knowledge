// Builds dist/edition.json from the lessons, exercises, path and reviews.
//
//   node scripts/build.mjs             a draft for preview
//   node scripts/build.mjs --release   needs current reviews and a clean commit
//   node scripts/build.mjs --digests   the digests that review records have to name
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { ContentError, buildEdition, reviewDigests } from './lib/edition.mjs';

const { values } = parseArgs({
  options: {
    root: { type: 'string', default: fileURLToPath(new URL('..', import.meta.url)) },
    release: { type: 'boolean', default: false },
    digests: { type: 'boolean', default: false },
  },
});
const root = resolve(values.root);
const output = join(root, 'dist/edition.json');

/** The current commit, or null with local changes or outside a repository. */
function commit() {
  const git = (...args) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  try {
    return git('status', '--porcelain') === '' ? git('rev-parse', '--verify', 'HEAD') : null;
  } catch {
    return null;
  }
}

try {
  if (values.digests) {
    for (const [subject, digest] of Object.entries(reviewDigests(root))) console.log(`${subject}  ${digest}`);
  } else {
    // An old edition must not be mistaken for the result of a failed build.
    rmSync(output, { force: true });
    const { edition, json } = buildEdition(root, { release: values.release, commit: commit() });
    mkdirSync(join(root, 'dist'), { recursive: true });
    writeFileSync(output, json);
    console.log(`Edition ${edition.edition} (${edition.status}): ${edition.lessons.length} lessons, ${edition.exercises.length} exercises`);
  }
} catch (error) {
  if (!(error instanceof ContentError)) throw error;
  console.error(error.problems.join('\n'));
  process.exitCode = 1;
}
