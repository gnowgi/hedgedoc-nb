---
title: "Lesson 8 · One thing, different states"
description: "nodeBook Tutorial: A tadpole and a frog are the same animal"
tags:
  - nodebook
  - tutorial
---

# Lesson 8 · One thing, different states

A tadpole lives in water and breathes with gills. The frog lives on land and breathes with lungs. They are **one animal** at different times. In nodeBook one thing can have several **states** (also called *morphs*).

```nodeBook
# Frog [class]
<lives on> Land;
<breathes with> Lungs;
legs: 4;

## tadpole
<lives in> Water;
<breathes with> Gills;
legs: 0;
```

The lines below `# Frog` are its usual state. A line with `##` starts another state.

### See it change

Click *Frog*. In the details below the graph, choose **tadpole** under *Current State*. The relations and properties change. The thing stays the same.

### Draw it

In the canvas, tap a node and choose **Add state**. What you add next is true only in that state.

### More examples

Ice, water and steam · a caterpillar and a butterfly · [iron and its ions](/s/chemistry-oxidation) · a person as a child and as an adult.

A state doesn't say **how** one becomes the other. That is a process, and it is the next lesson.

---

← [Saying it precisely](/s/lesson-precision) · [All lessons](/s/tutorial) · [Next: Processes that run →](/s/lesson-processes)
