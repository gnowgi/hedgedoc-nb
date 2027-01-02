---
title: "Lesson 7 · Saying it precisely"
description: "nodeBook Tutorial: All, some, usually, not: say exactly what you mean"
tags:
  - nodebook
  - tutorial
---

# Lesson 7 · Saying it precisely

*Birds fly.* All of them? Always? And only birds? A good sentence says so.

```nodeBook
# *all* Birds [class]
<have> Feathers;

# *some* Mammals [class]
<can> Fly;

# Penguin [class]
<is_a> Bird;
!<can> Fly;
weight: 30 *kg* ++about++;

# **wild** Dog [class]
<hunts in> Pack;
lifespan: 8 *years* [usually];
```

| Write | It means |
|---|---|
| `# *all* Birds` · `# *some* Mammals` | how many of them. The graph shows the signs ∀ and ∃ |
| `# **wild** Dog` | an **adjective**: only these dogs |
| `++about++` | an **adverb**: how exact, or in what way |
| `[usually]` | how certain it is: *usually*, *possibly*, *necessary* |
| `!<can> Fly;` | **not**: a penguin cannot fly. The arrow is red |

*All* or *some* holds for everything that you write below it. Don't use both for the same thing in one graph, because *Birds* is only one box.

*Not* is knowledge. If you say nothing about penguins and flying, nobody knows whether you forgot it. nodeBook draws no conclusions from a sentence with *not*.

### Think about it

Take a sentence from a textbook that begins with a plural, such as *Metals are solid*. Is it *all* or *some*?

*More:* [quantifiers, adjectives and adverbs](/s/propositions), with an example from logic · ["All" is not "must"](/s/thinking-primer#7.-all-is-not-must), in the primer.

---

← [Questions](/s/lesson-questions) · [All lessons](/s/tutorial) · [Next: One thing, different states →](/s/lesson-states)
