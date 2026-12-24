import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import canonicalize from 'canonicalize';
import { parse } from 'yaml';
import { sections } from './markdown.mjs';

const PATH_FILE = 'paths/starter-set.yaml';
const PATH_SUBJECT = 'starter-set';

export class ContentError extends Error {
  constructor(problems) {
    super(problems.join('\n'));
    this.name = 'ContentError';
    this.problems = problems;
  }
}

const sha256 = (text) => createHash('sha256').update(text).digest('hex');
const read = (root, name) => readFileSync(join(root, name), 'utf8').replaceAll('\r\n', '\n');
const names = (root, folder, extension) => (existsSync(join(root, folder)) ? readdirSync(join(root, folder)) : [])
  .filter((name) => name.endsWith(extension)).map((name) => name.slice(0, -extension.length)).sort();

function lessonParts(text) {
  const match = text.match(/^---\n([\s\S]*?\n)---\n([\s\S]*)$/);
  return match ? { meta: parse(match[1]), body: match[2] } : { meta: {}, body: text };
}

function digestOf(root, files) {
  return sha256(files.map((name) => {
    const text = existsSync(join(root, name)) ? read(root, name) : '';
    return `${name}\0${Buffer.byteLength(text)}\0${text}`;
  }).join('\0'));
}

/** The digest that a review of each subject has to name: a lesson or the path, with its exercise. */
export function reviewDigests(root) {
  const digests = {};
  for (const name of names(root, 'lessons', '.md')) {
    const { meta } = lessonParts(read(root, `lessons/${name}.md`));
    digests[name] = digestOf(root, [`lessons/${name}.md`, `exercises/${meta.exercise}.yaml`]);
  }
  digests[PATH_SUBJECT] = digestOf(root, [PATH_FILE, `exercises/${parse(read(root, PATH_FILE)).path?.exercise}.yaml`]);
  return digests;
}

function validators(root) {
  const ajv = addFormats.default ? addFormats.default(new Ajv({ allErrors: true })) : addFormats(new Ajv({ allErrors: true }));
  const compile = (name) => ajv.compile(JSON.parse(read(root, `schemas/${name}.schema.json`)));
  return Object.fromEntries(['lesson', 'exercise', 'starter-set', 'review', 'groups', 'edition'].map((name) => [name, compile(name)]));
}

const describe = ({ instancePath, message, params }) =>
  `${instancePath.slice(1).replaceAll('/', '.')} ${message}${params.additionalProperty ? ` (${params.additionalProperty})` : ''}`.trim();

/** Reads and checks all sources. Throws a ContentError that lists every problem. */
export function buildEdition(root, { release = false, commit = null } = {}) {
  const problems = [];
  const validate = validators(root);
  const check = (kind, file, value) => {
    if (validate[kind](value)) return true;
    for (const error of validate[kind].errors) problems.push(`${file}: ${describe(error)}`);
    return false;
  };
  const load = (folder, extension, kind, parts) => {
    const loaded = new Map();
    for (const name of names(root, folder, extension)) {
      const file = `${folder}/${name}${extension}`;
      const { value, ...more } = parts(read(root, file));
      if (!check(kind, file, value)) continue;
      if (value.slug !== name) problems.push(`${file}: the slug "${value.slug}" differs from the file name`);
      loaded.set(name, { file, value, ...more });
    }
    return loaded;
  };

  const lessons = load('lessons', '.md', 'lesson', (text) => {
    const { meta, body } = lessonParts(text);
    return { value: meta, body };
  });
  const exercises = load('exercises', '.yaml', 'exercise', (text) => ({ value: parse(text) }));
  const set = parse(read(root, PATH_FILE));
  if (!check('starter-set', PATH_FILE, set)) throw new ContentError(problems);
  const { path } = set;

  checkIdentities([...lessons.values(), ...exercises.values(), { file: PATH_FILE, value: path }], problems);
  const concepts = new Map(path.concepts.map((c) => [c.slug, c]));
  const shelf = checkShelf(set.shelf, lessons, concepts, problems);
  checkPath(path, concepts, exercises, problems);
  checkExercises(exercises, new Set([path.exercise, ...[...lessons.values()].map((l) => l.value.exercise)]), concepts, problems);

  const digests = reviewDigests(root);
  const reviews = checkReviews(root, { digests, lessons, check, release, problems });
  if (release && !/^[0-9a-f]{40}$/.test(commit ?? '')) problems.push('a release needs a commit without local changes');

  const built = shelf.filter((entry) => !entry.planned && lessons.has(entry.slug)).map(({ slug }) => {
    const { file, value, body } = lessons.get(slug);
    const problem = (text) => problems.push(`${file}: ${text}`);
    if (!exercises.has(value.exercise)) problem(`the exercise "${value.exercise}" does not exist`);
    return {
      ...value,
      version: digests[slug],
      review: reviews.get(slug) ?? null,
      body: body.replace(/^\n+/, ''),
      sections: sections(body, { lessons, problem, checkGroups: (groups) => check('groups', file, groups) }),
    };
  });
  if (problems.length > 0) throw new ContentError(problems);

  const content = {
    format: 2, edition: set.edition, status: release ? 'release' : 'draft', commit: commit ?? 'uncommitted', license: 'CC-BY-4.0',
    path, review: reviews.get(PATH_SUBJECT) ?? null, shelf, lessons: built, exercises: [...exercises.values()].map((e) => e.value),
  };
  const edition = { ...content, digest: sha256(canonicalize(content)) };
  if (!check('edition', 'edition.json', edition)) throw new ContentError(problems);
  return { edition, json: `${JSON.stringify(edition, null, 2)}\n` };
}

function checkIdentities(entries, problems) {
  const seen = new Map();
  for (const { file, value } of entries) {
    if (seen.has(value.id)) problems.push(`${file}: the ID ${value.id} is used twice, also in ${seen.get(value.id)}`);
    seen.set(value.id, file);
  }
}

function checkShelf(entries, lessons, concepts, problems) {
  const shelf = entries.map((entry) => {
    if (typeof entry !== 'string') return { ...entry, planned: true };
    const lesson = lessons.get(entry)?.value;
    if (!lesson) {
      problems.push(`${PATH_FILE}: the shelf names "${entry}", which has no valid lesson`);
      return { slug: entry, requires: [], planned: false };
    }
    const { slug, title, summary, topic, requires } = lesson;
    return { slug, title, summary, topic, requires, planned: false };
  });
  const order = shelf.map((entry) => entry.slug);
  for (const [i, { slug, requires }] of shelf.entries()) {
    if (order.indexOf(slug) !== i) problems.push(`${PATH_FILE}: "${slug}" is on the shelf twice`);
    for (const needed of requires) {
      if (!order.includes(needed) && !concepts.has(needed)) problems.push(`${PATH_FILE}: "${slug}" requires "${needed}", which does not exist`);
      else if (order.indexOf(needed) > i) problems.push(`${PATH_FILE}: "${slug}" comes before "${needed}", which it requires`);
    }
  }
  for (const slug of lessons.keys()) if (!order.includes(slug)) problems.push(`${PATH_FILE}: "${slug}" is missing from the shelf`);
  return shelf;
}

function checkPath(path, concepts, exercises, problems) {
  const problem = (text) => problems.push(`${PATH_FILE}: ${text}`);
  if (concepts.size !== path.concepts.length) problem('a concept exists twice');
  if (!concepts.has(path.goal)) problem(`the goal "${path.goal}" is not a concept`);
  if (!exercises.has(path.exercise)) problem(`the exercise "${path.exercise}" does not exist`);
  const done = new Set();
  const visit = (slug, trail) => {
    if (trail.includes(slug)) {
      problem(`the concepts ${[...trail, slug].join(' → ')} form a circle`);
      return;
    }
    if (done.has(slug)) return;
    for (const needed of concepts.get(slug).requires) {
      if (concepts.has(needed)) visit(needed, [...trail, slug]);
      else problem(`the concept "${slug}" requires "${needed}", which does not exist`);
    }
    done.add(slug);
  };
  for (const slug of concepts.keys()) visit(slug, []);
}

function checkExercises(exercises, used, concepts, problems) {
  for (const { file, value } of exercises.values()) {
    const problem = (text) => problems.push(`${file}: ${text}`);
    if (!used.has(value.slug)) problem('the exercise is not used');
    if (value.answers.filter((a) => a.correct).length !== 1) problem('there must be exactly one correct answer');
    if (value.answers[0].value === value.answers[1].value) problem('there must be two different answers');
    for (const { part, whole, value: shown, next } of value.answers) {
      const decimals = (shown.split('.')[1] ?? '%').length - 1;
      const computed = `${((part / whole) * 100).toFixed(decimals)}%`;
      if (computed !== shown) problem(`${part} ÷ ${whole} is ${computed}, not ${shown}`);
      if (next !== 'library' && !concepts.has(next)) problem(`an answer leads to "${next}", which is not a concept`);
    }
  }
}

/** Returns the current, approved reviews. Only a release fails without them. */
function checkReviews(root, { digests, lessons, check, release, problems }) {
  const approved = new Map();
  for (const name of names(root, 'reviews', '.yaml')) {
    if (!(name in digests)) problems.push(`reviews/${name}.yaml: there is nothing to review with this name`);
  }
  for (const subject of [...lessons.keys(), PATH_SUBJECT]) {
    const file = `reviews/${subject}.yaml`;
    if (!existsSync(join(root, file))) {
      if (release) problems.push(`${file}: the review is missing`);
      continue;
    }
    const review = parse(read(root, file));
    if (!check('review', file, review)) continue;
    const open = ['math', 'rights'].filter((name) => review[name].decision !== 'approved');
    const reasons = open.map((name) => `the ${name} check is not approved`);
    if (review.subject !== subject) reasons.push(`the review is about "${review.subject}"`);
    if (review.digest !== digests[subject]) reasons.push('the content changed after this review');
    if (reasons.length === 0) {
      const { subject: _, ...record } = review;
      approved.set(subject, record);
    } else if (release) problems.push(...reasons.map((reason) => `${file}: ${reason}`));
  }
  return approved;
}
