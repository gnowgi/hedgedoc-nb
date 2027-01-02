---
title: "Lesson 9 · Processes that run"
description: "nodeBook Tutorial: Draw a change, then run it"
tags:
  - nodebook
  - tutorial
---

# Lesson 9 · Processes that run

Some things are not things but **changes**: hatching, burning, cooking, photosynthesis. Something goes in, and something else comes out.

```nodeBook
# Hatching [Transition]
<input> Egg;
<output> Tadpole;

# Metamorphosis [Transition]
<input> Tadpole;
<output> Frog;
```

### Run it

1. The dot shows that there is one egg. Click the bar **Hatching**. The egg is used up, and there is a tadpole.
2. Click **Metamorphosis**. Now there is a frog.
3. Click it again. nodeBook tells you what is missing.
4. Click *Egg* to add more eggs. **↺** starts again.

A bar is **green** when it can run. A **solid** border means that there is some of it, a **dashed** border that there is none.

### Amounts

Write a number if more than one is needed. This is a chemical equation that you can run:

```nodeBook
# Making water [Transition]
<input> 2 H2;
<input> O2;
<output> 2 H2O;
```

Run it once. Then click *H2* to add more, and run it again. What is missing now?

### Draw it

In the canvas, add a node and choose **a process**. Drag its red arrow, and choose **goes in** or **comes out**. Then tap **Run**.

### Real processes

[Chemical equations](/s/chemistry-equations) · [Glycolysis](/s/Glycolysis) · [the Krebs cycle](/s/Krebs-Cycle). In chemistry you can also write `<reactant>` and `<product>`.

---

← [One thing, different states](/s/lesson-states) · [All lessons](/s/tutorial) · [Next: Calculations and accounts →](/s/lesson-calculations)
