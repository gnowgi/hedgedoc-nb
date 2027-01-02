---
title: nodeBook Examples
description: Graphs by school subject, to play with and to copy
tags:
  - nodebook
  - examples
---

# Examples by subject

**Open in canvas**, below each graph, gives you your own copy to change. The longer examples are pages of their own.

[TOC]

## Biology

### A food web

All the frogs die. What happens to the snakes, and to the grasshoppers?

```nodeBook
# Grasshopper [class]
<eats> Grass;

# Frog [class]
<eats> Grasshopper;

# Snake [class]
<eats> Frog;

# Peacock [class]
<eats> Snake;
<eats> Grasshopper;
```

### Is a whale a fish?

```nodeBook
# Animal [class]

# Fish [class]
<is_a> Animal;
breathes with: gills;

# Mammal [class]
<is_a> Animal;
breathes with: lungs;
feeds its young: milk;

# Whale [class]
<is_a> Mammal;
<lives in> Sea;
```

Change *Mammal* to *Fish* in the whale's sentence. What does the whale breathe with now?

### Longer examples

- [Glycolysis](/s/Glycolysis), [the Krebs cycle](/s/Krebs-Cycle) and [the urea cycle](/s/Urea-Cycle): reactions that run one after another
- [The language of the cell](/s/language-of-the-cell): does DNA really give orders? Two models of the same process, compared

## Chemistry

### An equation that runs

```nodeBook
# Burning methane [Transition]
<reactant> CH4;
<reactant> 2 O2;
<product> CO2;
<product> 2 H2O;
```

### Longer examples

- [Chemical equations](/s/chemistry-equations)
- [Iron and its ions](/s/chemistry-oxidation): one element in three states, and how it rusts

## Mathematics

### Which shape is which?

Follow the arrows from *Square*. Everything that is true of a parallelogram is true of a square. Is it also true the other way round?

```nodeBook
# Quadrilateral [class]
sides: 4;

# Parallelogram [class]
<is_a> Quadrilateral;
opposite sides: parallel;

# Rectangle [class]
<is_a> Parallelogram;
angles: 90 *degrees*;

# Rhombus [class]
<is_a> Parallelogram;
all sides: equal;

# Square [class]
<is_a> Rectangle;
<is_a> Rhombus;
```

### The order of operations

Each operation is a bar of its own. What has to be calculated first? Click *a*, *b* and *c* to give them numbers, then run it.

```nodeBook
expression: (a + b) * c;
```

- [Formulas in detail](/s/expressions-definitions)

## Physics

### The energy of a moving body

Make the velocity twice as big. What happens to the energy?

```nodeBook
# mass
value: 10;

# velocity
value: 3;

# square [Function]
<input> velocity;
<output> v_squared;
definition: velocity ^ 2;

# findEnergy [Function]
<input> mass;
<input> v_squared;
<output> energy;
definition: 0.5 * mass * v_squared;
```

## Logic

### Is Socrates mortal?

```nodeBook
# Socrates [individual]
<instance_of> Greek;

# Greek [class]
<is_a> Human;

# Human [class]
<is_a> Mortal;

who <instance_of> Mortal;
```

- [All, some and not](/s/propositions) · [Questions in detail](/s/queries)

## History and geography

```nodeBook
# Salt tax
<led to> Dandi March;

# Dandi March [Event]
year: 1930;
<led by> Gandhi;
<part_of> Freedom movement;

# Dandi
<part_of> Gujarat;

# Gujarat
<part_of> India;
```

## Everyday life

### Making tea

```nodeBook
# Boiling [Transition]
<input> Water;
<input> Heat;
<output> Hot water;

# Brewing [Transition]
<input> Hot water;
<input> Tea leaves;
<output> Tea;
```

- [Accounts](/s/nodeBook_transactions): money that moves from one account to another

---

[All lessons](/s/tutorial) · [Draw your own](/canvas)
