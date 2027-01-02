---
title: "Lesson 6 · Questions"
description: "nodeBook Tutorial: Ask the graph, and get answers that it has worked out"
tags:
  - nodebook
  - tutorial
---

# Lesson 6 · Questions

A question is a sentence in which one part is missing. Replace that part with a question word.

```nodeBook
# Animal [class]

# Mammal [class]
<is_a> Animal;

# Dog [class]
<is_a> Mammal;

# Fido [individual]
<instance_of> Dog;

who <instance_of> Animal;
```

The last line asks: *which one is an animal?* The answer is below the graph: Fido. Nobody wrote that. nodeBook also uses its [conclusions](/s/lesson-conclusions) to answer.

| Question | It asks |
|---|---|
| `who <instance_of> Animal;` | which particular things are animals? |
| `who <is_a> Animal;` | which **kinds** of animals are there? |
| `<is_a> what;` below `# Dog` | what is a dog? |
| `<how> Mammal;` below `# Dog` | how is a dog related to a mammal? |
| `legs: what;` below `# Dog` | how many legs does it have? |

### Try it

Questions are answered on nodeBook pages, not in the canvas. **[Make a page of your own with this graph](/new?content=%23%20Questions%0A%0A%60%60%60nodeBook%0A%23%20Animal%20%5Bclass%5D%0A%0A%23%20Mammal%20%5Bclass%5D%0A%3Cis_a%3E%20Animal%3B%0A%0A%23%20Dog%20%5Bclass%5D%0A%3Cis_a%3E%20Mammal%3B%0A%0A%23%20Fido%20%5Bindividual%5D%0A%3Cinstance_of%3E%20Dog%3B%0A%0Awho%20%3Cinstance_of%3E%20Animal%3B%0A%60%60%60%0A)** and ask for the kinds of animals. Then add a cat with a name, and ask again.

*More:* [all kinds of questions](/s/queries), also with the logic language Prolog.

---

← [Conclusions](/s/lesson-conclusions) · [All lessons](/s/tutorial) · [Next: Saying it precisely →](/s/lesson-precision)
