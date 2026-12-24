---
id: 7c0b1f0e-52a4-4a63-9b0e-1d6b8f5c2a03
slug: bayes-theorem
title: Bayes’ theorem
summary: Turn a conditional question around.
topic: probability
minutes: 5
requires: [conditional-probability]
exercise: flagged-logins
sources:
  - title: Mathematics for Machine Learning, chapter 6
    authors: Marc Peter Deisenroth, A. Aldo Faisal and Cheng Soon Ong
    url: https://mml-book.github.io/
    use: further-reading
---

## Two directions

A checking system is tested on parts that are known to be defective. That tells you how often a defective part gets a flag. When the system runs for real, you have the opposite question: this part has a flag, so how likely is a defect?

The two questions look alike, and their answers can be far apart. Bayes’ theorem takes you from one to the other.

## The formula

$$
P(D \mid F) = \frac{P(F \mid D) \times P(D)}{P(F)}
$$

Here $D$ means "defective" and $F$ means "flagged".

- $P(F \mid D)$ is what the test told you: how often a defective part gets a flag.
- $P(D)$ is how common defects are before you look at any flag. It is called the prior.
- $P(F)$ is how common flags are, for any reason. It must be greater than zero.
- $P(D \mid F)$ is what you want: how likely a defect is once you see the flag. It is called the posterior.

## A worked example

Take the box of 100 parts from the last lesson. 20 parts are defective, 10 are flagged, and 8 are both.

- The system flags 8 of the 20 defective parts, so $P(F \mid D) = 0.4$
- 20 of the 100 parts are defective, so $P(D) = 0.2$
- 10 of the 100 parts are flagged, so $P(F) = 0.1$

$$
P(D \mid F) = \frac{0.4 \times 0.2}{0.1} = 0.8
$$

Counting gives the same answer: 8 of the 10 flagged parts are defective. The top of the formula, 0.4 × 0.2 = 0.08, is the share of the whole box that is both defective and flagged.

## When you do not know how common flags are

You often know how the system behaves on each kind of part, but not $P(F)$. Then add up the two ways to get a flag.

> [!TIP] Count it with 1,000 cases
> Pick a round total, split it into the two kinds, and count the flags in each. The share follows without the formula.

Suppose a system flags 90% of defective parts and 10% of good ones. In a batch of 1,000 parts, half are defective.

1. 500 parts are defective, and 450 of them get a flag.
2. 500 parts are good, and 50 of them get a flag.
3. Of the 500 flagged parts, 450 are defective. That is 90%.

## Why the prior matters

Keep the same system, but give it a batch in which only 20 of the 1,000 parts are defective.

| Batch | Flagged and defective | Flagged but good | Defective, given a flag |
| --- | --- | --- | --- |
| 500 defective | 450 | 50 | 90% |
| 20 defective | 18 | 98 | about 16% |

The system did not get worse. Good parts are now so common that even a few false alarms outnumber the real ones. Whenever you hear how well a test performs, ask how common the thing is that it looks for.
