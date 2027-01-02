---
title: The nodeBook Language
description: Every sentence that nodeBook understands, to look up
tags:
  - nodebook
  - reference
---

# The nodeBook language

This page is for looking things up. To learn nodeBook, start with the [tutorial](/s/tutorial), or [draw a graph](/canvas) and read the sentences that nodeBook writes.

The language is called *Controlled Natural Language* (CNL): short sentences that both people and computers can read. Write them in a block:

````
```nodeBook
# Bee
<visits> Flower;
```
````

[TOC]

## Things

| Write | It means |
|---|---|
| `# Dog` | a thing |
| `# Dog [class]` | a kind of thing |
| `# Fido [individual]` | one particular thing |
| `# Dog [Animal]` | a dog **is a** kind of animal |
| `# Newton (Physicist)` | Newton is **one of** the physicists |
| `# **wild** Dog` | a thing with an adjective. It is different from *Dog* |
| `# *all* Dogs` · `# *some* Dogs` | how many of them |
| `# Water/पानी` | a name in two languages. Later, *Water* alone means the same thing |

The same name always means the same thing. Capital letters don't matter, and *Dog* and *Dogs* are the same.

To explain a thing in more words, write a `description` block below its name. The text appears when somebody clicks the thing.

````
# Water
```description
Water covers most of the Earth.
```
````

Lessons: [Things and relations](/s/lesson-relations) · [Kinds and examples](/s/lesson-classes) · [Saying it precisely](/s/lesson-precision)

## Relations

Relations stand below the thing that they start from. You can use any words, in any language, but they have to read well **along the arrow**. In Hindi, write *मछली* `<का घर है>` *पानी* and not `<में रहती है>`, because *में* would belong to the fish.

| Write | It means |
|---|---|
| `<eats> Grass;` | a relation to another thing |
| `<eats> **fresh** Grass;` | to a thing with an adjective |
| `!<can> Fly;` | **not**: this relation is not true |

nodeBook knows what follows from these relations:

| Relation | It means | The other way round |
|---|---|---|
| `<is_a>` | every one of these is also one of those | `<includes>` |
| `<instance_of>` · `<member_of>` | this one belongs to that kind or group | `<has_instance>` · `<has_member>` |
| `<part_of>` | it is a part of that | `<has_part>` |

*is a*, *are* and *type of* are understood as `is_a`.

Lessons: [Things and relations](/s/lesson-relations) · [Conclusions](/s/lesson-conclusions)

## Properties

| Write | It means |
|---|---|
| `colour: brown;` | a property and its value |
| `length: 2 *m*;` | with a unit |
| `speed: 110 *km/h* ++about++;` | with an adverb |
| `legs: 4 [usually];` | how certain it is |
| `!colour: green;` | it is **not** green |
| `number of protons {p}: 1;` | with a short name for formulas |

Lessons: [Properties](/s/lesson-properties) · [Saying it precisely](/s/lesson-precision)

## Mind maps

```
# Cell <consists of>
- Nucleus
  - Chromosomes
- Cytoplasm
```

One relation for the whole map, then a list. Indent a line to put it under the one before.

Lesson: [Mind maps](/s/lesson-mindmap)

## States

```
# Water
state: liquid;

## Ice
state: solid;
temperature: 0 *Celsius*;
```

The lines below `##` are true only in that state.

Lesson: [One thing, different states](/s/lesson-states)

## Processes

```
# Photosynthesis [Transition]
<input> 6 CO2;
<input> 6 H2O;
<output> Glucose;
<output> 6 O2;
```

A number before the name says how many are needed or made each time. These words mean the same:

| Goes in | Comes out |
|---|---|
| `<input>` · `<reactant>` · `<has prior_state>` | `<output>` · `<product>` · `<has post_state>` |

Lesson: [Processes that run](/s/lesson-processes)

## Calculations

```
# distance
value: 100;

# time
value: 8;

# findSpeed [Function]
<input> distance;
<input> time;
<output> speed;
definition: distance / time;
```

You can use `+ - * / ^`, brackets, `sqrt()`, `log()`, `sin()` and other functions. A single line such as `expression: (a + b) * c;` draws the whole calculation, one bar for each operation.

Lesson: [Calculations and accounts](/s/lesson-calculations) · In detail: [formulas](/s/expressions-definitions)

## Accounts

```
currency: INR;

# Cash [Asset]
balance: 1000;

# Buy books [Transaction]
<debit> 250 Books;
<credit> 250 Cash;
```

The kinds of accounts are `[Asset]`, `[Liability]`, `[Equity]`, `[Revenue]` and `[Expense]`. In each transaction, debits and credits have to be equal.

Lesson: [Calculations and accounts](/s/lesson-calculations) · In detail: [accounts](/s/nodeBook_transactions)

## Questions

| Write | It asks |
|---|---|
| `who <is_a> Animal;` | on a line of its own: which kinds of animals are there? |
| `who <instance_of> Animal;` | on a line of its own: which particular things are animals? |
| `<is_a> what;` | below a thing: what is it? |
| `<how> Mammal;` | below a thing: how is it related to *Mammal*? |
| `legs: what;` | below a thing: what is the value? |
| `?- relation(dog, X, is_a).` | a question in Prolog |

Lesson: [Questions](/s/lesson-questions) · In detail: [questions](/s/queries)

## Vocabulary

````
```nodeBook-schema
nodeType: Planet, A body that orbits a star, parent: Object
relationType: orbits, One body orbits another, domain: Planet, range: Star
attributeType: diameter, float, Size, unit: km, domain: Planet
```
````

Click the shield above a graph to check it against the vocabulary.

Lesson: [A shared vocabulary](/s/lesson-vocabulary) · In detail: [schemas](/s/schema-management)

## Kinds of blocks

| Block | What it does |
|---|---|
| ` ```nodeBook ` | draws a graph |
| ` ```nodeBook-schema ` | a vocabulary for the graphs of this page |
| ` ```nodeBook-analyze ` | finds things and relations in a text. Lesson: [From a text to a graph](/s/lesson-text) |
| ` ```cnl ` | shows the sentences in colour, without a graph |

## Buttons above a graph

| Button | What it does |
|---|---|
| **1** | how often there is enough for each process at the start |
| ↺ | starts a process again |
| calculator | calculates everything, or records all transactions |
| `< >` | shows the sentences instead of the graph |
| **+** **−**, frame | bigger, smaller, show everything |
| **auto** | another arrangement of the same graph |
| full screen | good for showing a graph to a class |
| mouse | lets you move and zoom the graph with the mouse |
| shield | checks the words against the vocabulary |
| funnel, network | show or hide conclusions |
| magnifying glass | shows or hides the answers to questions |
| boxes | draws each kind inside the kind that it belongs to |
| picture, file | save the graph as PNG or SVG |

Some buttons appear only when a graph needs them. Your page also shows a [graph score](/s/graph-score) in the sidebar. It tells you which parts of the language you have used.

---

[Tutorial](/s/tutorial) · [Examples](/s/examples) · [Features of a page](/s/features)
