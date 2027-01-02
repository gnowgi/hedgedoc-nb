---
title: "Lesson 10 · Calculations and accounts"
description: "nodeBook Tutorial: Let the graph calculate, and keep accounts"
tags:
  - nodebook
  - tutorial
---

# Lesson 10 · Calculations and accounts

A process can also work with **numbers**. Write `[Function]` and a formula.

```nodeBook
# distance
value: 100;

# time
value: 8;

# findSpeed [Function]
<input> distance;
<input> time;
<output> speed;
definition: distance / time;
```

Click the purple bar. The speed is 12.5. Click *time* to make it bigger, then calculate again. What happens to the speed? The names in the formula are the names of the things that go in.

The result of one function can go into another. Then the button with the calculator works out everything in the right order.

*More:* [formulas in detail](/s/expressions-definitions).

### Accounts

Paying is a process too: money leaves one account and arrives in another.

```nodeBook
currency: INR;

# Cash [Asset]
balance: 1000;

# Books [Expense]

# Buy books [Transaction]
<credit> 250 Cash;
<debit> 250 Books;
```

The graph shows the balances after all transactions. Click the bar to start from the beginning and record them one by one.

*More:* [accounts with worked examples](/s/nodeBook_transactions).

### Draw it

Both graphs also run in the canvas: **Open in canvas**, then **Run**.

---

← [Processes that run](/s/lesson-processes) · [All lessons](/s/tutorial) · [Next: A shared vocabulary →](/s/lesson-vocabulary)
