---
id: 7c0b1f0e-52a4-4a63-9b0e-1d6b8f5c2a01
slug: ratios-and-fractions
title: Ratios and fractions
summary: Pick the right denominator before you divide.
topic: probability
minutes: 4
requires: []
exercise: failed-requests
sources:
  - title: Mathematics for Machine Learning, chapter 6
    authors: Marc Peter Deisenroth, A. Aldo Faisal and Cheng Soon Ong
    url: https://mml-book.github.io/
    use: further-reading
---

## A part of a whole

A team ships 50 deployments in a month and rolls back 5 of them. To say how common that is, compare the part with the whole:

$$
\frac{5}{50} = 0.1 = 10\%
$$

The number on top, the numerator, counts the part. The number below, the denominator, counts the whole. The fraction, the decimal and the percentage all say the same thing.

## Name the whole first

Dividing is the easy step. Choosing what to divide by is where most mistakes happen, because one part can belong to more than one whole.

> [!TIP] A quick habit
> Before you divide, finish this sentence: "Out of all the …". What you write there is your denominator.

## One part, two wholes

Look closer at the 5 rollbacks. The team shipped 20 of its 50 deployments on a Friday, and 4 of the 5 rollbacks were Friday deployments.

Out of all the *rollbacks*, how many were Friday deployments?

$$
\frac{4}{5} = 80\%
$$

Out of all the *Friday deployments*, how many were rolled back?

$$
\frac{4}{20} = 20\%
$$

```figure:groups
caption: The same four deployments sit in both groups. Choose a percentage to see which group it counts.
first: { name: Rolled back, size: 5 }
second: { name: Friday, size: 20 }
both: 4
```

Both numbers are correct, and they answer different questions. "80% of rollbacks happen on Friday" does not mean that a Friday deployment fails 80% of the time.

## Compare groups of different sizes

Counts mislead when the groups differ in size. Shares can be compared.

| Service | Failed jobs | All jobs | Share |
| --- | --- | --- | --- |
| A | 3 | 12 | 25% |
| B | 5 | 50 | 10% |

Service B has more failed jobs, but a job on service A is more likely to fail.

## Where this leads

Every probability in the next lessons is a share of some group. If you can name the group, you can read the formula.
