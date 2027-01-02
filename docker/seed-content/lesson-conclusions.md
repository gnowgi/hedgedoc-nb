---
title: "Lesson 5 · Conclusions"
description: "nodeBook Tutorial: See what follows from what you wrote"
tags:
  - nodebook
  - tutorial
---

# Lesson 5 · Conclusions

You write: *Fido is a dog. Every dog is a mammal. Every mammal is an animal.* So Fido is an animal. You didn't write that, but it **follows**. nodeBook finds it.

```nodeBook
# Animal [class]

# Mammal [class]
<is_a> Animal;
breathes with: lungs;

# Dog [class]
<is_a> Mammal;

# Fido [individual]
<instance_of> Dog;
age: 3 *years*;
```

- **Solid arrows** are what you wrote.
- **Dashed arrows** are conclusions.
- **Properties are passed on too.** Look inside the box of Fido: *breathes with: lungs* is there, with the note that it comes from *Mammal*.

### A wrong sentence has consequences

Open a copy in the canvas and switch on **Conclusions**. Tap a dashed arrow to see why it is true. Now add *Whale*, and say that it is a *Fish*. Which conclusions appear? Correct it, and look again. This is a good exercise for a class: nobody has to say that an answer is wrong, because the graph shows what would follow from it.

### Not every relation works like this

*Nashik is part of Maharashtra, Maharashtra is part of India*: so Nashik is part of India. But if Ravi is a friend of Meena, and Meena is a friend of Salim, nothing follows about Ravi and Salim. nodeBook draws conclusions from *is a*, *part of* and *instance of*, and not from *friend of*. You can also [define relations of your own](/s/thinking-primer#8.-define-your-own) that it draws conclusions from.

*More:* [the character of a relation](/s/thinking-primer#4.-the-character-of-a-relation), in the primer.

---

← [Kinds and examples](/s/lesson-classes) · [All lessons](/s/tutorial) · [Next: Questions →](/s/lesson-questions)
