---
id: 7c0b1f0e-52a4-4a63-9b0e-1d6b8f5c2a02
slug: conditional-probability
title: Conditional probability
summary: Ask about one group inside another, and learn to name the group before you divide.
topic: probability
minutes: 4
requires: [ratios-and-fractions]
exercise: spam-filter
sources:
  - title: Mathematics for Machine Learning, chapter 6
    authors: Marc Peter Deisenroth, A. Aldo Faisal and Cheng Soon Ong
    url: https://mml-book.github.io/
    use: further-reading
---

## The idea

Imagine a box of 100 parts. A checking system flags 10 of them. If you pick a part from the whole box, one thing is true. If you pick from the flagged pile, something else may be true, because you are now looking at a different group.

**Conditional probability** is the chance of something, counted only inside a group you have already chosen. The condition is the thing you know. Here, you know the part was flagged.

## The formula

We write the probability of A, given B, as $P(A \mid B)$. Read the bar as "given".

$$
P(A \mid B) = \frac{P(A \text{ and } B)}{P(B)}
$$

The top counts the cases where both are true. The bottom counts the group you are looking at, so $P(B)$ must be greater than zero.

> [!TIP] A quick habit
> Before you calculate, finish this sentence: "Out of all the …". Whatever comes next is your denominator.

## A worked example

In our box of 100 parts:

- 10 parts are flagged
- 20 parts are defective
- 8 parts are both flagged and defective

What share of flagged parts is defective? Out of all the *flagged* parts, so the denominator is 10.

$$
P(\text{defective} \mid \text{flagged}) = \frac{8}{10} = 0.8
$$

```figure:groups
caption: The same eight parts sit in both groups. Choose a percentage to see which group it counts.
first: { name: Flagged, size: 10 }
second: { name: Defective, size: 20 }
both: 8
```

The formula gives the same answer with shares of the whole box: 0.08 ÷ 0.1 = 0.8.

## Turn it around

Now ask how many of the defective parts were flagged. Out of all the *defective* parts, so the denominator is 20.

$$
P(\text{flagged} \mid \text{defective}) = \frac{8}{20} = 0.4
$$

The top number did not change. The question did. Mixing up these two is so common that it has a name, the confusion of the inverse.

## A second example

You roll a fair die, and a friend tells you the result is even. How likely is it that the result is greater than 3?

1. The condition leaves three results: 2, 4 and 6.
2. Two of them, 4 and 6, are greater than 3.
3. So the answer is 2 out of 3.

Without the hint, the answer would be 3 out of 6. The hint changed the group.
