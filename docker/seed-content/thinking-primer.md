---
title: "Thinking about Thinking: a primer"
description: Relations, attributes, all and some, must and may. How to choose your words before you draw a graph
tags:
  - nodebook
  - primer
  - logic
---

# Thinking about thinking

**A primer on relations and attributes**

We think all day, and seldom look at *how*. This primer looks at the small parts that thoughts are made of: relations, attributes, *all* and *some*, *must* and *may*. You need no logic and no nodeBook to read it. At the end you will be able to define a relation or an attribute that other people can use too.

To learn the tool itself, take the [tutorial](/s/tutorial). The two can be read in any order.

[TOC]

## 1. A thought joins things

Say *Ravi*. Nothing has been claimed yet, and nobody can disagree. Say *Ravi is taller than Meena*, and now it can be true or false. A thought begins when we **say something about** something.

There are two ways to do it:

| | It needs | Example |
|---|---|---|
| **Attribute** | one thing | *Ravi's height is 150 cm* |
| **Relation** | two things | *Ravi is taller than Meena* |

```nodeBook
# Ravi
height: 150 *cm*;
<taller than> Meena;

# Meena
height: 142 *cm*;
```

The attribute stands inside the box. The relation is an arrow between two boxes.

## 2. Attributes

**An attribute is a question, and its value is the answer.** *Colour* is the question, *red* is the answer. Don't mix them up: *red* is not an attribute, it is a value of the attribute *colour*.

Three tests for a good attribute:

1. **Can you ask it?** *What is its height? What is its colour?*
2. **Can other things have a different answer?** If everything in the world had the same answer, the question would be useless.
3. **Is there one answer at a time?** A thing has one height now. If there are many answers, as in *Meena's friends*, you probably have a relation.

Some answers are **words** (colour: red). Others are **numbers**, and most of these need a **unit**. *Height: 150* says nothing until we know 150 *what*.

### Which things can have it?

*What is the colour of the number 7? How old is a triangle?* These questions have no answer. We don't need to search longer: **the question doesn't fit the thing**. Every attribute belongs to a certain **class** of things, and only they can have it. This class is called the **domain** of the attribute.

| Attribute | Which things can have it (domain) | Which can't |
|---|---|---|
| height | physical things: a person, a tree, a building | a song, a number |
| age | what begins at some time: a person, a river, a country | a triangle |
| population | places where people live: a village, a country | one person |
| melting point | substances: ice, iron, wax | a melody, a family |
| number of sides | polygons: a triangle, a square | a circle, water |
| blood group | humans, and some other animals | a plant, a stone |
| author | works: a book, a poem, a song | a mountain |

**How to find the domain.** Start with one example, and go up as far as the question still makes sense. *Ravi has a height.* All children? All people? Trees too? Buildings too? All physical things? Yes. All things? No: a song has no height. So stop at **physical things**.

- **Too narrow:** if only *persons* can have a height, nobody can use your attribute for a tree.
- **Too wide:** if *everything* can have a height, the definition no longer helps to find mistakes.

What belongs to the domain passes down: if every physical thing can have a height, then every tree can, and every mango tree.

**"No", "don't know" and "doesn't fit" are three different answers.** A snake has 0 legs: the question fits, and the answer is zero. We may not know the age of an old tree: the question fits, and the answer is missing. The number of legs of a song: the question doesn't fit.

**It also works the other way round.** The questions that fit a thing tell us what kind of thing it is. If it has a melting point, it is a substance. If it has an author, it is a work. To define a class, ask: *which attributes do all its members have?*

**The group or its members?** *There are more than 3,000 wild tigers in India.* This number belongs to the **group**. No single tiger has it. But *number of legs: 4* belongs to each tiger. Be careful with this in nodeBook, because it passes the properties of a class on to its members. Give a number about the group to a thing of its own, such as *Tiger Population*.

:::info
**Try it.** Which things can have these attributes? *Speed, price, capital city, number of pages, temperature, mother tongue.* Go up until the question stops making sense.
:::

### Hidden comparisons

*Ravi is tall.* This looks like an attribute of Ravi alone. But tall compared with whom? A tall child is shorter than a short giraffe. Words like *tall, heavy, hot, fast, near* hide a relation to something else. There are two honest ways to say it:

- measure it: `height: 150 *cm*;`
- compare it: `<taller than> Meena;`

:::info
**Try it.** Which of these hide a comparison? *Heavy, square, expensive, wooden, old, alive.*
:::

## 3. Relations

**A relation is a sentence with two empty places:** ___ *is taller than* ___. Fill both places, and you have a claim.

Three questions to ask about every relation:

1. **Which direction?** *The cat chases the mouse* is not *the mouse chases the cat*. Always read along the arrow.
2. **What can stand in each place?** In ___ *is the mother of* ___, both are living beings. *Seven is the mother of green* isn't false. It makes no sense. As with attributes, the class that fits the first place is called the **domain**. The class that fits the second place is called the **range**.
3. **Is the word exact enough?** *Is related to*, *has* and *is connected with* say almost nothing. If you can replace your relation with *has something to do with*, look for a better verb.

The same relation can often be said from the other side: *is the teacher of* and *is the student of*. These are **inverse** relations. Choose one of them and keep to it.

## 4. The character of a relation

Here is the heart of this primer. Each relation has a *character*. When you know it, you know **what follows** from a claim, even if you know nothing else about the things.

### Transitive: does it travel along?

*If A to B, and B to C, then also A to C?*

Ravi is taller than Meena, and Meena is taller than Salim. Is Ravi taller than Salim? Yes, and you can be sure without measuring. *Taller than* is **transitive**.

In this graph, the dashed arrow wasn't written by anyone. nodeBook worked it out, because it was told that *taller than* is transitive:

```nodeBook
# Ravi
<taller than> Meena;

# Meena
<taller than> Salim;
```

Now *is the mother of*. Asha is the mother of Meena, and Meena is the mother of Tara. Asha is not the mother of Tara. She is the grandmother. *Mother of* is **not** transitive. *Ancestor of* is.

**Be careful with "near".** My house is near yours, and yours is near the next one. Take a hundred such steps, and you are in another town. Each step is true, and still the conclusion is false.

### Symmetric: does it work both ways?

*If A to B, then also B to A?*

If Ravi is a neighbour of Meena, then Meena is a neighbour of Ravi. *Neighbour of* is **symmetric**. We say it once, and know two things. Below, only Ravi's side is written. nodeBook adds the dashed arrow back, and it can answer the question about Meena:

```nodeBook
# Ravi
<neighbour of> Meena;

# Meena
<neighbour of> what;
```

Some relations **never** work both ways: if Ravi is taller than Meena, then Meena is certainly not taller than Ravi. And some **may or may not**: if Ravi likes Meena, we simply don't know whether Meena likes Ravi. Many quarrels begin when somebody takes *likes* to be symmetric.

### Reflexive: does it hold for a thing and itself?

*Is A always so to A?*

Everybody is *as old as* themselves. *As old as* is **reflexive**. Nobody is *taller than* themselves. And *washes* can go either way: some people wash themselves, and some wash others.

It sounds like a game, but it finds mistakes. Is a number a *factor of* itself? Yes: 6 divides 6. Is a person their own *brother*? No, so "Ravi's brothers" must not include Ravi.

### All three together

| Relation | Transitive | Symmetric | Reflexive |
|---|---|---|---|
| is as old as | yes | yes | yes |
| is equal to (numbers) | yes | yes | yes |
| is a factor of (1, 2, 3, …) | yes | no | yes |
| is taller than | yes | never | never |
| is an ancestor of | yes | never | never |
| is a neighbour of | no | yes | never |
| is the mother of | no | never | never |
| likes | no | no | no |

*No* means "you can't count on it". *Never* means "it is impossible".

In Hindi mathematics books these are **संक्रामक** (transitive), **सममित** (symmetric) and **स्वतुल्य** (reflexive).

:::info
**Try it.** Find the character of: *is a friend of, is part of, is parallel to, lives in the same village as, eats, is to the left of*. Look for **one** counter-example. One is enough to say *no*.
:::

### Two families worth knowing

**Relations that sort.** *As old as*, *same colour as*, *same village as*: transitive, symmetric and reflexive. They divide everything into groups, and each thing is in exactly one group.

**Relations that order.** *Taller than*, *older than*, *ancestor of*: transitive and never symmetric. They put things into a line or a tree.

### Where attributes come from

Look at the sorting family again. Put together everybody who is *as old as* each other, and give each group a name: 9 years, 10 years, 11 years. You have just made an **attribute**: age.

So attributes and relations aren't two separate worlds. *The same … as* gives an attribute, and comparing its values gives relations again: 150 is more than 142, so Ravi is taller than Meena. Mass, temperature and money grew from comparing things in this way.

## 5. How many? All, some, none

*Birds fly.* Which birds? This question is about **quantity**, so these words are called **quantifiers**.

| We say | It is false as soon as |
|---|---|
| **All** metals conduct electricity | we find one that doesn't |
| **No** reptile has feathers | we find one that has |
| **Some** mammals fly | we have looked at all of them, and none does |

```nodeBook
# *all* Birds [class]
<have> Feathers;

# *some* Mammals [class]
<can> Fly;
```

Three things that often go wrong:

- **Turning it round.** *All dogs are mammals* doesn't say that all mammals are dogs.
- **The opposite of *all* is not *none*.** To deny *all birds fly*, one penguin is enough: *some birds don't fly*.
- **The silent quantifier.** *Boys like cricket. Metals are solid.* Nobody said *all*, but we hear it. Textbooks and prejudices both use this trick. Always ask: **all of them, or some?**

## 6. Must it be so? Necessary, possible, impossible

Now a different kind of question. A thing *is* so. But **must** it be so, or could it be otherwise? These words are called **modalities**.

| Word | It says | Example |
|---|---|---|
| **necessary** | it can't be otherwise | a triangle has three sides |
| **contingent** | it is so, but could be otherwise | this coin is made of copper |
| **possible** | it could be so | it may rain tomorrow |
| **impossible** | it can't be so | a triangle with four sides |

```nodeBook
# Triangle [class]
sides: 3 [necessary];

# My Coin [individual]
metal: copper [contingent];
```

Everyday words are not always clear. *Must* has three meanings:

- **How things are:** *a triangle must have three sides.*
- **How sure we are:** *the lights are on, so they must be at home.*
- **What is allowed:** *you must wear a helmet.* People can break this rule. Nobody can break the first one.

## 7. All is not must

Quantifiers and modalities are easily confused. Compare:

1. *All the coins in my pocket are copper.*
2. *All copper conducts electricity.*

Both say *all*, and both are true. Now put **another** coin into the pocket. Does it have to be copper? No. The first sentence only reports how things happen to be. Now find **another** piece of copper. Does it have to conduct electricity? Yes. The second sentence also speaks of pieces that nobody has seen yet.

| | Quantifier | Modality |
|---|---|---|
| It asks | how many? | could it be otherwise? |
| It looks at | the things there are | also the things there could be |
| Words | all, some, none, most | must, may, can, cannot |
| How we find out | look and count | find the reason |
| It fails when | there is one exception | an exception is even possible |

They have the same shape, and that is why we mix them up:

- *not **all** are* = ***some** are not*
- *not **necessary*** = ***possibly** not*

Counting never gives a *must*. A thousand white swans don't prove that a swan must be white, and there are black swans. To go from *all that we have seen* to *it must be so*, we need a **reason**. Looking for that reason is what science does, and in mathematics the reason is a proof.

*Usually* and *often* are close to quantifiers: they count **times** instead of things. *Probably* is about how sure we are.

:::info
**Try it.** Quantifier, modality, or both?
*Most children like mangoes. · Water can be a solid. · Every even number must be divisible by 2. · No student came today. · Humans cannot breathe under water.*
:::

## 8. Define your own

You can now write definitions that other people can use. Agree on them **before** a class or a group starts to draw.

### A relation

| Ask | For *taller than* |
|---|---|
| Does it read well along the arrow? | *Ravi taller than Meena* |
| What does it mean, in one sentence? | The first is higher than the second when both stand |
| What may stand in each place? | a person, a person |
| Transitive? | yes |
| Symmetric? | no |
| Reflexive? | no |
| What is it called from the other side? | *shorter than* |

### An attribute

| Ask | For *height* |
|---|---|
| Which question does it answer? | How high is it from bottom to top? |
| Which things can have it (domain)? | every physical thing |
| Which can't? | a song, a number |
| Is the answer a word or a number? | a number |
| In which unit? | cm |
| Or from which list of words? | – |

In nodeBook these answers become a **vocabulary**. This is the one that the graphs on this page use. The domain of *height* is *Physical Thing*. A *Person* is a physical thing too, so a person can have a height:

```nodeBook-schema
nodeType: Physical Thing, Something that takes up space
nodeType: Person, A human being, parent: Physical Thing
nodeType: Shape, A figure in geometry
relationType: taller than, The first is higher than the second when both stand, domain: Person, range: Person, transitive: true, symmetric: false
relationType: neighbour of, They live next to each other, domain: Person, range: Person, transitive: false, symmetric: true
attributeType: height, float, How high it is from bottom to top, unit: cm, domain: Physical Thing
attributeType: age, integer, How long ago it began, unit: years, domain: Physical Thing
```

Three things have an age here. Click the **shield** above the graph, then the yellow line:

```nodeBook
# Ravi (Person)
age: 9 *years*;

# Triangle [Shape]
age: 9 *years*;

# Banyan
age: 200 *years*;
```

Ravi is a person, so *age* fits. A triangle is a shape, so it doesn't fit. And the banyan? We know that it is a tree, but nobody has told nodeBook. So it asks, and doesn't say that it is wrong. Write `# Banyan (Physical Thing)`, and the question is gone. These are hints: the graph is drawn all the same.

What nodeBook does with your answers today:

- **Transitive** and **symmetric:** it draws the conclusions as dashed arrows, and uses them in answers.
- **The other side:** add `, inverse: shorter than` to the line of *taller than*, and it draws the opposite arrows too.
- **Domain** and **range:** it checks them when you click the **shield** above a graph.
- **Reflexive:** there is no setting for it. Answer the question anyway: it makes your definition clearer.
- **All, some** and **necessary, possible:** it shows them. It doesn't draw conclusions from them, so that part of the thinking is yours.

**[Make a page of your own with this vocabulary](/new?content=%23%20Our%20vocabulary%0A%0A%60%60%60nodeBook-schema%0AnodeType%3A%20Physical%20Thing%2C%20Something%20that%20takes%20up%20space%0AnodeType%3A%20Person%2C%20A%20human%20being%2C%20parent%3A%20Physical%20Thing%0AnodeType%3A%20Shape%2C%20A%20figure%20in%20geometry%0ArelationType%3A%20taller%20than%2C%20The%20first%20is%20higher%20than%20the%20second%20when%20both%20stand%2C%20domain%3A%20Person%2C%20range%3A%20Person%2C%20transitive%3A%20true%2C%20symmetric%3A%20false%0ArelationType%3A%20neighbour%20of%2C%20They%20live%20next%20to%20each%20other%2C%20domain%3A%20Person%2C%20range%3A%20Person%2C%20transitive%3A%20false%2C%20symmetric%3A%20true%0AattributeType%3A%20height%2C%20float%2C%20How%20high%20it%20is%20from%20bottom%20to%20top%2C%20unit%3A%20cm%2C%20domain%3A%20Physical%20Thing%0AattributeType%3A%20age%2C%20integer%2C%20How%20long%20ago%20it%20began%2C%20unit%3A%20years%2C%20domain%3A%20Physical%20Thing%0A%60%60%60%0A%0A%60%60%60nodeBook%0A%23%20Ravi%0A%3Ctaller%20than%3E%20Meena%3B%0A%0A%23%20Meena%0A%3Ctaller%20than%3E%20Salim%3B%0A%60%60%60%0A%0A%60%60%60nodeBook%0A%23%20Ravi%20%28Person%29%0Aage%3A%209%20%2Ayears%2A%3B%0A%0A%23%20Triangle%20%5BShape%5D%0Aage%3A%209%20%2Ayears%2A%3B%0A%0A%23%20Banyan%0Aage%3A%20200%20%2Ayears%2A%3B%0A%60%60%60%0A)**, and change *transitive: true* to *false*. Which arrow disappears?

## 9. A short checklist

Before you write a sentence, in a graph or anywhere else:

1. Is it about **one thing** (attribute) or **two** (relation)?
2. Does the attribute **fit** this kind of thing?
3. Does an adjective **hide a comparison**?
4. What **follows** from the relation? Does it travel along, and does it work both ways?
5. **All, or some?**
6. **Must** it be so, or does it just happen to be so?

## Answers to think about

:::spoiler Which things can have it? (part 2)
- *speed*: whatever can move. Not only vehicles: also animals, rivers, light.
- *price*: whatever can be bought. Is that the same in every society, and at every time?
- *capital city*: countries and states. The answer is a thing of its own, so a **relation** may be better: *India `<has capital>` New Delhi*.
- *number of pages*: what is printed or written on pages. A poem has none until it is printed in a book.
- *temperature*: whatever is made of matter.
- *mother tongue*: people.
:::

:::spoiler Hidden comparisons (part 2)
*Heavy, expensive* and *old* hide a comparison. *Square, wooden* and *alive* don't.
:::

:::spoiler The character of a relation (part 4)
- *is a friend of*: not transitive. Symmetric? People disagree, so decide what you mean before you use it.
- *is part of*: mostly transitive, as in finger, hand, body. But a player's hand is part of the player, and the player is part of the team. Is the hand part of the team? *Part of* has more than one meaning.
- *is parallel to*: symmetric. If a line counts as parallel to itself, it is also reflexive and transitive.
- *lives in the same village as*: all three. It sorts people by village.
- *eats*: none of them. The snake eats the frog, and the frog eats the insect, but the snake doesn't have to eat insects.
- *is to the left of*: in a row, transitive and never symmetric. Around a round table it isn't transitive.
:::

:::spoiler Quantifier or modality (part 7)
- *Most children like mangoes*: quantifier.
- *Water can be a solid*: modality.
- *Every even number must be divisible by 2*: both.
- *No student came today*: quantifier. They could have come.
- *Humans cannot breathe under water*: modality, with a silent *all*.
:::

## Go on in nodeBook

- Write relations: [Things and relations](/s/lesson-relations) · attributes: [Properties](/s/lesson-properties)
- See what follows: [Conclusions](/s/lesson-conclusions) · [Questions](/s/lesson-questions)
- All, some, usually, not: [Saying it precisely](/s/lesson-precision)
- Agree on the words: [A shared vocabulary](/s/lesson-vocabulary) · [everything about schemas](/s/schema-management)
- With a class: [the teachers' workshop](/s/relations-workshop)
