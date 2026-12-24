import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildEdition } from '../scripts/lib/edition.mjs';
import { COMMIT, library } from './support.mjs';

const refused = (t, change, message) => {
  const root = library(t, { change });
  assert.throws(() => buildEdition(root, { commit: COMMIT }), (error) => {
    assert.equal(error.name, 'ContentError');
    assert.match(error.message, message);
    return true;
  });
};

const cases = {
  'a lesson without a required field': [(s) => delete s.lessons.halves.meta.summary, /lessons\/halves\.md.*summary/],
  'an unknown field': [(s) => { s.lessons.halves.meta.colour = 'red'; }, /lessons\/halves\.md.*colour/],
  'a file name that differs from its slug': [(s) => { s.lessons.halves.meta.slug = 'half'; }, /lessons\/halves\.md.*slug/],
  'an ID that is used twice': [(s) => { s.exercises['red-items'].id = s.lessons.halves.meta.id; }, /used twice/],
  'raw HTML in a block': [(s) => { s.lessons.halves.body += '\n<div>no</div>\n'; }, /lessons\/halves\.md.*HTML/],
  'raw HTML in a line': [(s) => { s.lessons.halves.body += '\nA <b>bold</b> word.\n'; }, /lessons\/halves\.md.*HTML/],
  'an image': [(s) => { s.lessons.halves.body += '\n![x](x.png)\n'; }, /lessons\/halves\.md.*image/],
  'an unknown code figure': [(s) => { s.lessons.halves.body += '\n```figure:pie\na: 1\n```\n'; }, /unknown figure "pie"/],
  'text before the first heading': [(s) => { s.lessons.halves.body = `Hello.\n\n${s.lessons.halves.body}`; }, /start with a heading/],
  'a top-level heading': [(s) => { s.lessons.halves.body += '\n# Big\n'; }, /heading level 1/],
  'two sections with one name': [(s) => { s.lessons.halves.body += '\n## The idea\n\nAgain.\n'; }, /the-idea.*twice/],
  'a section name that the page uses': [(s) => { s.lessons.halves.body += '\n## Sources\n\nAgain.\n'; }, /sources.*reserved/],
  'a formula that does not parse': [(s) => { s.lessons.halves.body += '\nBroken $\\frac{1}$ here.\n'; }, /lessons\/halves\.md.*formula/],
  'a formula that never ends': [(s) => { s.lessons.halves.body += '\n$$\nx = 1\n'; }, /never ends/],
  'a link to a missing lesson': [(s) => { s.lessons.quarters.body += '\n[Gone](gone.md)\n'; }, /gone\.md/],
  'a link that is not HTTPS': [(s) => { s.lessons.quarters.body += '\n[Bad](http://example.com)\n'; }, /http:\/\/example\.com/],
  'a script link': [(s) => { s.lessons.quarters.body += '\n[Bad](javascript:alert)\n'; }, /javascript:alert/],
  'a missing prerequisite': [(s) => { s.lessons.quarters.meta.requires = ['thirds']; }, /thirds/],
  'a missing exercise': [(s) => { s.lessons.quarters.meta.exercise = 'none'; }, /exercise "none"/],
  'an exercise that nothing uses': [(s) => { s.exercises.extra = { ...s.exercises['red-items'], slug: 'extra', id: '01900000-0000-7000-8000-000000000099' }; }, /exercises\/extra\.yaml.*not used/],
  'two correct answers': [(s) => { s.exercises['red-items'].answers[0].correct = true; }, /exactly one correct answer/],
  'no correct answer': [(s) => { s.exercises['red-items'].answers[1].correct = false; }, /exactly one correct answer/],
  'three answers': [(s) => { s.exercises['red-items'].answers.push(s.exercises['red-items'].answers[0]); }, /exercises\/red-items\.yaml.*answers/],
  'an answer that is computed wrongly': [(s) => { s.exercises['red-items'].answers[1].value = '81%'; }, /8 ÷ 10 is 80%, not 81%/],
  'the same answer twice': [(s) => { Object.assign(s.exercises['red-items'].answers[0], { part: 8, whole: 10, value: '80%' }); }, /two different answers/],
  'an answer that leads nowhere': [(s) => { s.exercises['red-items'].answers[0].next = 'thirds'; }, /thirds/],
  'a circle of concepts': [(s) => { s.path.path.concepts[0].requires = ['quarters']; }, /circle/],
  'a goal outside the path': [(s) => { s.path.path.goal = 'thirds'; }, /goal "thirds"/],
  'a lesson missing from the shelf': [(s) => { s.path.shelf.shift(); }, /halves.*shelf/],
  'a planned title that already has a lesson': [(s) => { s.path.shelf[2].slug = 'halves'; }, /halves.*twice/],
  'a shelf in the wrong order': [(s) => { s.path.shelf = [s.path.shelf[1], s.path.shelf[0], s.path.shelf[2]]; }, /quarters.*before.*halves/],
};

for (const [name, [change, message]] of Object.entries(cases)) test(`refuses ${name}`, (t) => refused(t, change, message));

test('reports every problem at once', (t) => {
  refused(t, (s) => {
    s.exercises['red-items'].answers[1].value = '81%';
    s.lessons.quarters.body += '\n[Gone](gone.md)\n';
  }, /not 81%[\s\S]*gone\.md|gone\.md[\s\S]*not 81%/);
});
