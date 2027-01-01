---
title: nodeBook Features Demo
description: What you can write on a nodeBook page - text, knowledge graphs, math, diagrams, charts and more
tags:
  - demo
  - features
  - nodebook
---

# nodeBook Features Demo

Welcome to **nodeBook**. It is a standard Markdown editor: you write plain text with a few simple marks for headings, lists, links and tables. In addition, it supports several other types of media, such as knowledge graphs, math, diagrams, charts, music and videos.

**Share and work together:** share the address of a page, and several people can edit it at the same time. Everyone sees the changes immediately.

To see how an example is written, open this page in the [editor](/n/features): the text is on one side and the result on the other.

[TOC]

## Basic Markdown

### Text Formatting

You can write **bold**, *italic*, ~~strikethrough~~, and `inline code`.

Combined: ***bold italic***, **~~bold strikethrough~~**

> This is a blockquote. Use it to highlight important information or quotes.
> [color=blue]

:::info
This is an info admonition.
:::

:::warning
This is a warning admonition.
:::

:::success
This is a success admonition.
:::

### Lists

#### Unordered
- First item
- Second item
  - Nested item
  - Another nested item
- Third item

#### Ordered
1. Step one
2. Step two
3. Step three

#### Task Lists
- [x] Learn markdown basics
- [x] Open nodeBook
- [ ] Draw my first graph
- [ ] Collaborate with others

### Links

- [Tutorial](/n/tutorial) — a link to another page
- [Wikipedia](https://www.wikipedia.org) — a link to another website

### Tables

| Element | Symbol | Atomic Number | State |
|---------|--------|:-------------:|------:|
| Hydrogen | H | 1 | Gas |
| Helium | He | 2 | Gas |
| Lithium | Li | 3 | Solid |
| Carbon | C | 6 | Solid |
| Oxygen | O | 8 | Gas |

### Images

You can drag and drop images directly into the editor, or use standard markdown image syntax.

## nodeBook

Write short sentences in a ` ```nodeBook ` block, and nodeBook draws the graph. Start with the [Tutorial](/n/tutorial), or see [nodeBook & Ledger](/n/nodeBook) for everything it can do.

### Concept Map

A line that starts with `#` names a concept. The lines below it say how it is related to others.

```nodeBook
# Cow [Animal]
legs: 4;
<eats> Grass;
<gives> Milk;

# Grass [Plant]
<needs> Sunlight;
```

### Mind Map

One relation for the whole map, and a simple list below it.

```nodeBook
# Cell <consists of>
- Nucleus
  - Chromosomes
  - Nucleolus
- Cytoplasm
  - Ribosomes
  - Golgi Complex
- Plasma membrane
```

### Process

A `[Transition]` changes some things into others. Click the green bar to run it. Learn more in the lesson on [transitions](/n/tutorial-12-transitions).

```nodeBook
# Photosynthesis [Transition]
<has prior_state> Water;
<has prior_state> Carbon dioxide;
<has post_state> Glucose;
<has post_state> Oxygen;
```

### Things That Change

A `##` line describes another form of the same thing. Click the frog to switch between the forms. Learn more in the lesson on [morphs](/n/tutorial-10-morphs).

```nodeBook
# Frog [class]
habitat: land;
<eats> Insects;

## tadpole
habitat: water;
<eats> Algae;
```

### Asking Questions

nodeBook can find answers that follow from what you wrote. Learn more in the lesson on [queries](/n/tutorial-9-queries).

```nodeBook
# Animal [class]

# Mammal [class]
<is_a> Animal;

# Dog [class]
<is_a> Mammal;

# Fido [individual]
<instance_of> Dog;

who <is_a> Animal;
```

### Drawing Instead of Typing

On the [nodeBook canvas](/canvas) you draw the graph, and nodeBook writes the sentences for you. See the [guide to the canvas](/n/canvas-guide).

## Ledger

Keep simple accounts in a ` ```ledger ` block. The totals and charts are worked out for you. Learn more in the lesson on [accounting](/n/tutorial-17-accounting).

```ledger
@account Wallet 100.00

| Date | Description | Amount | Account | Tags |
|------|-------------|--------|---------|------|
| 2024-01-15 | Lunch    | -12.50 | Wallet | #food      |
| 2024-01-15 | Coffee   |  -4.00 | Wallet | #food      |
| 2024-01-16 | Bus Pass | -25.00 | Wallet | #transport |

---
balance
summary #food #transport
chart pie categories
```

## Math

You can render *LaTeX* mathematical expressions using **KaTeX**.

Inline math: The *Gamma function* satisfying $\Gamma(n) = (n-1)!\quad\forall n\in\mathbb N$ is via the Euler integral.

Block math — the quadratic formula:

$$
x = {-b \pm \sqrt{b^2-4ac} \over 2a}
$$

The Gamma function:

$$
\Gamma(z) = \int_0^\infty t^{z-1}e^{-t}dt
$$

The Gaussian integral:

$$
\int_{-\infty}^{\infty} e^{-x^2} dx = \sqrt{\pi}
$$

> More information about **LaTeX** mathematical expressions [here](https://katex.org/docs/supported).

## Diagrams and Charts

### Mermaid

```mermaid
graph LR
    A[Seed] --> B[Seedling]
    B --> C[Plant]
    C --> D[Flower]
    D --> E[Fruit]
    E --> A
```

```mermaid
sequenceDiagram
    participant User
    participant Editor
    participant Server
    User->>Editor: Type markdown
    Editor->>Server: Sync via WebSocket
    Server-->>Editor: Broadcast to collaborators
    Editor-->>User: Render preview
```

### Flowchart

```flow
st=>start: Start
op=>operation: Your Operation
cond=>condition: Yes or No?
e=>end

st->op->cond
cond(yes)->e
cond(no)->op
```

### Charts (Vega-Lite)

```vega-lite
{
  "$schema": "https://vega.github.io/schema/vega-lite/v5.json",
  "width": "container",
  "height": 200,
  "data": {
    "values": [
      {"language": "JavaScript", "users": 17400000},
      {"language": "Python", "users": 15700000},
      {"language": "Java", "users": 12200000},
      {"language": "TypeScript", "users": 9800000},
      {"language": "C#", "users": 7500000},
      {"language": "Rust", "users": 3500000}
    ]
  },
  "mark": "bar",
  "encoding": {
    "x": {"field": "users", "type": "quantitative", "title": "Developers"},
    "y": {"field": "language", "type": "nominal", "sort": "-x", "title": null},
    "color": {"field": "language", "type": "nominal", "legend": null}
  }
}
```

## Music

```abc
X:1
T:Speed the Plough
M:4/4
C:Trad.
K:G
|:GABc dedB|dedB dedB|c2ec B2dB|A2A2 A2BA|
GABc dedB|dedB dedB|c2ec B2dB|A2A2 G4:|
```

## Videos and Other Websites

Put the address of a video on its own line to show it on the page.

### YouTube

https://www.youtube.com/watch?v=YE7VzlLtp-4

### Vimeo

https://vimeo.com/23237102

### Gist

https://gist.github.com/schacon/1

## Program Code

```javascript
function greet(name) {
  return `Hello, ${name}! Welcome to nodeBook.`;
}

console.log(greet('World'));
```

```python
def fibonacci(n):
    a, b = 0, 1
    for _ in range(n):
        yield a
        a, b = b, a + b

print(list(fibonacci(10)))
```

```bash
# Deploy with Docker
docker compose up -d
curl -s https://localhost/api/health
```

---

*[Create your own page](/new) and try it!*
