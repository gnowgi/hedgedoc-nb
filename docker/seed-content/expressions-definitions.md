---
title: Formulas in Detail
description: Calculations in nodeBook graphs - functions, short names, and whole expressions as graphs
tags:
  - nodebook
  - reference
---

# Formulas in detail

New to calculations? Start with the lesson [Calculations and accounts](/s/lesson-calculations).

- The names in a formula are the names of the things that go in, written as after `#`, with capital and small letters.
- A name in a formula can't have spaces. Write `v_squared`, or give the thing a short name as shown below.
- Nothing is used up: a number can go into several formulas.

[TOC]

## Mathematical functions

Formulas can use `+ - * / ^`, brackets, `sqrt()`, `abs()`, `log()`, `exp()`, `sin()`, `cos()`, `tan()`, `pow()`, and constants `pi` and `e`.

```nodeBook
# radius
value: 5;

# computeArea [Function]
<input> radius;
<output> area;
definition: pi * radius ^ 2;

# area
```

Click the bar: `area = 78.5398` (i.e. $\pi \times 25$).

## One result goes into the next formula

The result of one function can go into another. The calculator button works out everything in the right order.

```nodeBook
# a
value: 3;

# b
value: 4;

# sumAB [Function]
<input> a;
<input> b;
<output> sum_ab;
definition: a + b;

# sum_ab

# c
value: 2;

# multiply [Function]
<input> sum_ab;
<input> c;
<output> result;
definition: sum_ab * c;

# result
```

First `sumAB` gives 7, then `multiply` gives 14.

This is equivalent to the expression $(a + b) \times c = (3 + 4) \times 2 = 14$.

## Short names for long properties

Properties can have long names. Give them a short one in curly brackets, and use it in the formula.

```nodeBook
# Hydrogen [Element]
number of protons {p}: 1;
number of neutrons {n}: 0;

# atomicMass [Function]
<input> Hydrogen;
<output> mass;
definition: p + n;

# mass
```

In the formula `p + n`:
- `p` is the "number of protons" of hydrogen, 1
- `n` is the "number of neutrons" of hydrogen, 0

Result: `mass = 1`.

## A whole expression as a graph

Write `expression:` on a line of its own. Each operation becomes a bar, and each letter a number that you can set. So the graph shows the order of operations.

```nodeBook
expression: (a + b) * c;
```

Click *a*, *b* and *c* to give them numbers, then click the calculator button. A longer one:

```nodeBook
expression: sqrt(x^2 + y^2);
```

## Formulas among other knowledge

Things, relations and formulas can stand in one graph.

```nodeBook
# Earth [Planet]
<is a> Terrestrial Planet;
orbital radius {r}: 149.6 *million km*;
orbital period {T}: 365.25 *days*;

# computeSpeed [Function]
<input> Earth;
<output> orbital_speed;
definition: 2 * pi * r / T;

# orbital_speed

# Terrestrial Planet [Class]
```

The formula takes `r` and `T` from the properties of the Earth: $2\pi r / T$, in millions of kilometres per day.

---

[All lessons](/s/tutorial) · [Examples](/s/examples) · [The nodeBook language](/s/nodeBook)
