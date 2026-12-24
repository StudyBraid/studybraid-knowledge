import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import canonicalize from 'canonicalize';
import { buildEdition, reviewDigests } from '../scripts/lib/edition.mjs';
import { COMMIT, library } from './support.mjs';

const html = (edition, slug = 'halves') => edition.lessons.find((l) => l.slug === slug).sections
  .flatMap((s) => s.blocks).map((b) => b.html ?? '').join('');
const withBody = (t, body) => buildEdition(library(t, { change: (s) => { s.lessons.halves.body = body; } }), { commit: COMMIT }).edition;

test('a draft carries its status, commit, license and a digest of its content', (t) => {
  const { edition } = buildEdition(library(t), { commit: COMMIT });
  assert.equal(edition.format, 2);
  assert.equal(edition.edition, 1);
  assert.equal(edition.status, 'draft');
  assert.equal(edition.commit, COMMIT);
  assert.equal(edition.license, 'CC-BY-4.0');
  const { digest, ...content } = edition;
  assert.equal(digest, createHash('sha256').update(canonicalize(content)).digest('hex'));
});

test('the same sources give the same bytes', (t) => {
  const root = library(t, { review: true });
  assert.equal(buildEdition(root, { commit: COMMIT, release: true }).json, buildEdition(root, { commit: COMMIT, release: true }).json);
});

test('lessons follow the shelf, and planned titles are marked', (t) => {
  const { edition } = buildEdition(library(t), { commit: COMMIT });
  assert.deepEqual(edition.lessons.map((l) => l.slug), ['halves', 'quarters']);
  assert.deepEqual(edition.shelf.map((s) => [s.slug, s.planned]), [['halves', false], ['quarters', false], ['eighths', true]]);
});

test('a lesson is split into sections that the contents list can link to', (t) => {
  const edition = withBody(t, '## The idea\n\nOne.\n\n### Detail\n\nTwo.\n\n## Turn it around\n\nThree.\n');
  assert.deepEqual(edition.lessons[0].sections.map((s) => [s.id, s.title]), [['the-idea', 'The idea'], ['turn-it-around', 'Turn it around']]);
  assert.match(html(edition), /<h3>Detail<\/h3>/);
});

test('a lesson keeps its Markdown for the editor, without the frontmatter', (t) => {
  const body = '## A\n\nRead [Quarters](quarters.md) about $x$.\n\n    code\n';
  assert.equal(withBody(t, body).lessons[0].body, body);
});

test('a lesson names its version with and without a review', (t) => {
  for (const review of [false, true]) {
    const root = library(t, { review });
    const [halves] = buildEdition(root, { commit: COMMIT }).edition.lessons;
    assert.equal(halves.version, reviewDigests(root).halves);
    assert.equal(halves.review?.digest, review ? halves.version : undefined);
  }
});

test('a changed exercise gives only its lesson a new version', (t) => {
  const versions = (change) => buildEdition(library(t, { change }), { commit: COMMIT }).edition.lessons.map((l) => l.version);
  const before = versions(() => {});
  const after = versions((s) => { s.exercises['half-of-eight'].facts = 'There are 8 items and 4 of them are blue.'; });
  assert.notEqual(after[0], before[0]);
  assert.equal(after[1], before[1]);
});

test('formulas become MathML without a stylesheet', (t) => {
  const out = html(withBody(t, '## A\n\nInline $\\frac{8}{10}$ costs $5 and $6.\n\n$$\nP(A \\mid B) = 0.8\n$$\n'));
  assert.match(out, /<math xmlns="[^"]+"><semantics>/);
  assert.match(out, /costs \$5 and \$6/);
  assert.match(out, /<div class="formula" tabindex="0" role="region" aria-label="Formula"><math [^>]*display="block"/);
  assert.doesNotMatch(out, /katex|style=/);
});

test('a dollar sign in code stays text', (t) => {
  assert.match(html(withBody(t, '## A\n\nUse `$x$` here.\n')), /<code>\$x\$<\/code>/);
});

test('a callout keeps its title and content', (t) => {
  const out = html(withBody(t, '## A\n\n> [!TIP] A quick habit\n> Name the *group*.\n'));
  assert.match(out, /<aside class="callout"><p class="callout-title">A quick habit<\/p>\s*<p>Name the <em>group<\/em>\.<\/p>\s*<\/aside>/);
});

test('a table scrolls inside its own region', (t) => {
  const out = html(withBody(t, '## A\n\n| A | B |\n| --- | --- |\n| 1 | 2 |\n'));
  assert.match(out, /<div class="table-scroll" tabindex="0" role="region" aria-label="Table"><table class="table">/);
});

test('links to lessons become public addresses, others stay', (t) => {
  assert.match(html(buildEdition(library(t), { commit: COMMIT }).edition, 'quarters'), /<a href="\/library\/halves">Halves<\/a>/);
  assert.match(html(withBody(t, '## A\n\n[Site](https://example.com/a)\n')), /<a href="https:\/\/example\.com\/a">Site<\/a>/);
});

test('a groups figure is data for the page to draw', (t) => {
  const figure = '```figure:groups\ncaption: Both groups.\nfirst: { name: Flagged, size: 10 }\nsecond: { name: Defective, size: 20 }\nboth: 8\n```';
  const edition = withBody(t, `## A\n\nBefore.\n\n${figure}\n\nAfter.\n`);
  const { blocks } = edition.lessons[0].sections[0];
  assert.deepEqual(blocks.map((b) => b.kind), ['html', 'groups', 'html']);
  assert.deepEqual(blocks[1].groups, {
    caption: 'Both groups.', first: { name: 'Flagged', size: 10 }, second: { name: 'Defective', size: 20 }, both: 8,
  });
});

test('a groups figure with an impossible overlap is refused', (t) => {
  const figure = '```figure:groups\ncaption: x\nfirst: { name: A, size: 3 }\nsecond: { name: B, size: 9 }\nboth: 4\n```';
  assert.throws(() => withBody(t, `## A\n\n${figure}\n`), /overlap/);
});

test('Windows line endings do not change a review digest', (t) => {
  const root = library(t);
  const before = reviewDigests(root);
  const file = join(root, 'lessons/halves.md');
  writeFileSync(file, readFileSync(file, 'utf8').replaceAll('\n', '\r\n'));
  assert.deepEqual(reviewDigests(root), before);
  assert.deepEqual(Object.keys(before).sort(), ['halves', 'quarters', 'starter-set']);
});

const release = (root, options = {}) => buildEdition(root, { commit: COMMIT, release: true, ...options });

test('a release has approved reviews', (t) => {
  const { edition } = release(library(t, { review: true }));
  assert.equal(edition.status, 'release');
  assert.equal(edition.lessons[0].review.math.by, 'Mona Math');
  assert.equal(edition.lessons[0].review.drafted_with_ai, true);
  assert.equal(edition.review.editor, 'Edith Editor');
});

test('a release needs a review of every lesson and of the path', (t) => {
  assert.throws(() => release(library(t)), /halves[\s\S]*quarters[\s\S]*starter-set/);
});

test('a change to a lesson, its exercise or the path needs a new review', (t) => {
  for (const [file, subject] of [['lessons/halves.md', 'halves'], ['exercises/half-of-eight.yaml', 'halves'],
    ['exercises/red-items.yaml', 'starter-set'], ['paths/starter-set.yaml', 'starter-set']]) {
    const root = library(t, { review: true });
    const path = join(root, file);
    writeFileSync(path, `${readFileSync(path, 'utf8')}\n`);
    assert.throws(() => release(root), new RegExp(`reviews/${subject}\\.yaml.*changed`), file);
    assert.equal(buildEdition(root, { commit: COMMIT }).edition.status, 'draft');
  }
});

test('a release refuses an open check, an empty name and an unknown commit', (t) => {
  const edit = (from, to) => {
    const root = library(t, { review: true });
    const path = join(root, 'reviews/halves.yaml');
    const text = readFileSync(path, 'utf8');
    assert.ok(text.includes(from));
    writeFileSync(path, text.replace(from, to));
    return root;
  };
  assert.throws(() => release(edit('decision: approved', 'decision: changes_requested')), /math.*not approved/);
  assert.throws(() => release(edit('Edith Editor', '""')), /editor/);
  assert.throws(() => release(library(t, { review: true }), { commit: null }), /commit/);
});

test('the command writes the edition and fails with a readable list', (t) => {
  const script = fileURLToPath(new URL('../scripts/build.mjs', import.meta.url));
  const good = library(t);
  const run = (root, ...args) => spawnSync(process.execPath, [script, '--root', root, ...args], { encoding: 'utf8' });
  const built = run(good);
  assert.equal(built.status, 0, built.stderr);
  assert.equal(JSON.parse(readFileSync(join(good, 'dist/edition.json'), 'utf8')).status, 'draft');

  const digests = run(good, '--digests');
  assert.match(digests.stdout, /halves\s+[0-9a-f]{64}/);

  const bad = library(t);
  const failed = run(bad, '--release');
  assert.equal(failed.status, 1);
  assert.match(failed.stderr, /reviews\/halves\.yaml/);
  assert.doesNotMatch(failed.stderr, /at .*\.mjs/);
  assert.equal(existsSync(join(bad, 'dist/edition.json')), false);
});
