# StudyBraid knowledge

Short, reviewed lessons on the math behind machine learning, with their exercises and learning path. The lessons on [studybraid.com](https://studybraid.com) are built from this repository.

## Contents

| Folder | Content |
|---|---|
| `lessons/` | One Markdown file per lesson |
| `exercises/` | One question per file, with an explanation for each answer |
| `paths/starter-set.yaml` | The concepts of the prerequisite map, the order of the library and the planned titles |
| `reviews/` | Who checked which exact version |
| `schemas/` | The fields of each file |

## Build

Needs Node.js 24.16 or later.

```sh
npm ci
npm test
npm run build      # writes dist/edition.json as a draft
npm run digest     # prints the digests that review records name
npm run release    # needs a current review of every lesson and a clean commit
```

A build stops at the first incomplete library and lists every problem it found.

## Write a lesson

- Start the body with a level 2 heading. Each one becomes an entry in the contents list.
- Write formulas as `$…$` and `$$…$$`. Use `\mid` for "given", because `|` separates table cells.
- Write a callout as `> [!TIP] Title`.
- Link to another lesson as `[Ratios](ratios-and-fractions.md)`. Other links must use HTTPS.
- Draw two overlapping groups with a `figure:groups` block:

  ````markdown
  ```figure:groups
  caption: The same eight parts sit in both groups.
  first: { name: Flagged, size: 10 }
  second: { name: Defective, size: 20 }
  both: 8
  ```
  ````

- HTML and images are not supported.
- Never change an `id`, and never reuse a `slug`.
- Write original text, examples and exercises. Name books as sources, and do not copy from them.

Each answer of an exercise names the two numbers that were divided. The build computes the percentage and refuses a wrong one.

## Review

Every lesson needs a check of its math and answers and a check of its sources and rights. The review record names the people, the date and the digest of the exact version. A change to the lesson or its exercise makes the review invalid. The path and its question have their own record, `reviews/starter-set.yaml`.

```yaml
subject: conditional-probability
digest: …                # from npm run digest
editor: Full name
drafted_with_ai: true
math: { by: Full name, on: 2026-12-24, decision: approved }
rights: { by: Full name, on: 2026-12-24, decision: approved }
```

## Report a mistake

Open an issue with the lesson, the sentence and what you expected. Corrections go through review like new lessons.

## License

Lessons, exercises, paths and figures use the [Creative Commons Attribution 4.0 International license](LICENSE). Credit "StudyBraid" with a link to the lesson. The scripts, schemas and tests use the [MIT license](LICENSE-CODE). The StudyBraid name, logo and website art are not covered by either license.
