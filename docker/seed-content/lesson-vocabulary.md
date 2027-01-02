---
title: "Lesson 11 · A shared vocabulary"
description: "nodeBook Tutorial: Agree on the words, and let nodeBook check them"
tags:
  - nodebook
  - tutorial
---

# Lesson 11 · A shared vocabulary

When a class works on one topic, one group writes *eats*, another *feeds on*, and a third makes a typing mistake. A **schema** is a list of the words that you have agreed on.

```nodeBook-schema
nodeType: Animal, A living thing that can move, parent: class
relationType: preys_on, One animal hunts and eats another, domain: Animal, range: Animal
attributeType: lifespan, integer, How long an animal lives, unit: years, domain: Animal
```

| Line | It says |
|---|---|
| `nodeType:` | which kinds of things there are |
| `relationType:` | which relations there are, from which kind (`domain`) to which kind (`range`) |
| `attributeType:` | which properties there are, and their unit |

Now nodeBook can check the graph. There is a mistake in this one:

```nodeBook
# Lion [Animal]
lifespan: 15 *years*;
<preys_on> Zebra;

# Zebra [Animal]
<preys_onn> Grass;
```

Click the **shield** above the graph, then the yellow line that appears. nodeBook lists the words that it doesn't know. The graph is drawn all the same: these are hints, not errors.

Correct *preys_onn*, and click the shield again. Now nodeBook asks about *Grass*: the vocabulary says that *preys_on* leads from an animal to an animal, and nobody has said that grass is one. Is the sentence wrong, or is the vocabulary too narrow?

### Try it

The list and the graph have to be on the same page. **[Make a page of your own with both](/new?content=%23%20Our%20vocabulary%0A%0A%60%60%60nodeBook-schema%0AnodeType%3A%20Animal%2C%20A%20living%20thing%20that%20can%20move%2C%20parent%3A%20class%0ArelationType%3A%20preys_on%2C%20One%20animal%20hunts%20and%20eats%20another%2C%20domain%3A%20Animal%2C%20range%3A%20Animal%0AattributeType%3A%20lifespan%2C%20integer%2C%20How%20long%20an%20animal%20lives%2C%20unit%3A%20years%2C%20domain%3A%20Animal%0A%60%60%60%0A%0A%60%60%60nodeBook%0A%23%20Lion%20%5BAnimal%5D%0Alifespan%3A%2015%20%2Ayears%2A%3B%0A%3Cpreys_on%3E%20Zebra%3B%0A%0A%23%20Zebra%20%5BAnimal%5D%0A%3Cpreys_onn%3E%20Grass%3B%0A%60%60%60%0A)**, correct the mistake, and add a kind of thing for plants.

*More:* [everything about schemas](/s/schema-management) · [questions to ask before you define a relation or an attribute](/s/thinking-primer#8.-define-your-own), in the primer.

---

← [Calculations and accounts](/s/lesson-calculations) · [All lessons](/s/tutorial) · [Next: From a text to a graph →](/s/lesson-text)
