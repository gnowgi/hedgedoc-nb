---
title: "Lesson 4 · Kinds and examples"
description: "nodeBook Tutorial: Tell a kind of thing from one particular thing"
tags:
  - nodebook
  - tutorial
---

# Lesson 4 · Kinds and examples

*Dog* is a **kind** of thing. *Fido* is **one particular** dog. nodeBook keeps them apart, because different things are true of them.

```nodeBook
# Animal [class]

# Mammal [class]
<is_a> Animal;

# Dog [class]
<is_a> Mammal;

# Fido [individual]
<instance_of> Dog;
age: 3 *years*;
```

| Write | It means |
|---|---|
| `[class]` | a kind of thing: dog, mammal, triangle, metal |
| `[individual]` | one particular thing: Fido, the river Ganga, Marie Curie |
| `<is_a>` | every one of these is also one of those: every dog is a mammal |
| `<instance_of>` | this one belongs to that kind: Fido is a dog |

*is a*, *are* and *type of* mean the same to nodeBook.

### Draw it

When you add a node in the canvas, it asks what it is: **a kind of thing** or **one particular thing**.

### Think about it

- *Square is a rectangle.* Can you turn it around?
- *Wheel is a car.* What is wrong here, and which relation is the right one?

---

← [Mind maps](/s/lesson-mindmap) · [All lessons](/s/tutorial) · [Next: Conclusions →](/s/lesson-conclusions)
