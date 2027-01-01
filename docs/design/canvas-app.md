# nodeBook canvas app: design draft 2

Status: 2027-01-01. Step 1 (text engine) is written: `editCnl` in `packages/nodebook-core/src/cnl-edit.ts`. Step 2 (prototype) is `apps/nodebook-app/canvas.html`, run with `yarn workspace @nodebook/app dev:canvas` and served by nodeBook at `/canvas`. It handles states and processes, runs processes (`run.ts`, with the rules of `@nodebook/dom`; amounts are never written into the text), opens and saves markdown files, saves a graph as a new page (through `/new?content=`), and warns people who aren't logged in. The guide for users is `docker/seed-content/canvas-guide.md`.

## Goal

People who know mind-mapping apps can build a nodeBook graph by working on the canvas, and every page is always a plain markdown file that also opens in HedgeDoc, Obsidian or Logseq.

## The main rule

**The markdown text is the only data.** The canvas never holds anything that is not in the text.

    gesture -> operation -> small edit to the text -> parse -> redraw

The canvas offers only operations that have an exact CNL form. If something cannot be written in CNL, there is no gesture for it: no free lines, no unnamed links, no loose shapes.

Three promises, each checked by automatic tests:

1. **Exact:** after an edit, parsing the text gives the old graph plus that one change.
2. **Gentle:** lines that the edit does not concern stay the same, character for character. This includes prose, comments, blank lines and lines nodeBook cannot read.
3. **Undo is text undo:** one gesture is one step, in the canvas and in the text view.

## Operations

### First version

| On the canvas | In the text |
|---|---|
| Double-click empty space, type a name | `# Whale` at the end of the block |
| Drag from one node to another, **choose or type the relation** | `<is_a> Mammal;` under the source node |
| Drag from a node to empty space | the relation, plus a new `# Node` |
| Double-click a node, rename | every mention in the block is renamed |
| Double-click a link, rename | that relation line changes |
| "+ property" on a node | `colour: grey;` under the node |
| Choose a type for a node | `[class]` on its heading |
| Delete a link or property | that line is removed |
| Delete a node | its heading and lines, and every line pointing to it, after showing what will go |

A link without a relation name is not saved. The app suggests the names used on this page, then those in the schema. "Relation" is never filled in as a default: in the workshop, 13 people left that placeholder in their graphs.

### Later

Morphs (edit the state that is showing), processes and running them, questions, negation, quantities with units, and defining relations through a form that writes the `nodeBook-schema` block.

### Never editable

Dashed (inferred) links. Clicking one shows *why* it holds: the links and the schema property it rests on. To remove it, change one of those.

## Difficult cases

| Case | Proposal |
|---|---|
| **Names are identity.** `Whales` and `whale` are the same node | If a new name already exists, ask: "Use the existing Whale?" |
| **Mind-map lists** have one relation for the whole tree | Adding a branch adds a `- item`. Changing one link's relation, or deleting a node that has branches, converts that tree to ordinary CNL lines, after asking |
| **Names with an adjective**, such as `**venomous** Snake` | Renaming is refused for now: the name has two parts and needs its own form |
| **Same node in two places** in a block | Edit the line where the fact was written; add new facts under the first heading |
| **A node that is only a target** has no heading of its own | Create the heading when it first gets a property or relation |
| **Lines nodeBook cannot read** | Keep them, and show "1 line could not be drawn" with a link to it |
| **Text and canvas edited together** | One text, one history. The canvas redraws after typing pauses |

## Page

A page is a markdown file: text and graphs, one below the other. Text blocks are edited as text, graph blocks as canvases. A new page opens with one empty canvas, and the file already contains an empty nodeBook block.

The CNL of the selected node is shown in a narrow strip beside the canvas, and the line just written is highlighted. Learners see the sentence that their gesture wrote.

## What exists, what is missing

| Part | Today |
|---|---|
| App shell, desktop and browser versions | `apps/nodebook-app` (text editor plus preview) |
| CNL to graph, inference, schemas | `@nodebook/core` |
| Drawing, simulation, node styles | `@nodebook/dom`, `@nodebook/react` |
| Which lines belong to a node | `getLinesOfNode` in `@nodebook/core` (new) |
| Operation to text edit | `editCnl` in `@nodebook/core` (new) |
| **Spread-out layout that is always the same, with gliding** | missing: today's layouts are compact, and some start at random positions |
| Page storage | browser local storage only, small and easy to lose; needs real files |

The text engine has no user interface. HedgeDoc, Obsidian and Logseq could then use the same operations later.

## Steps

1. **Text engine (done).** Operations as pure functions; tests for the three promises on all seed notes.
2. **Canvas prototype.** Add, connect, rename, delete on one graph, with the spread-out layout. Try it with a few teachers before going further.
3. **Page and files.** Text and graphs together; open and save `.md` files; undo.
4. **More language.** Morphs, processes, questions, schema forms.
5. **Sharing.** Open from and publish to a nodeBook server.

## Decisions (2027-01-01)

1. **Node positions are never saved.** Layout is always automatic. Knowledge is not static: the graph grows, and positions follow from the relations. Someone who wants a fixed arrangement moves the nodes and saves a picture (SVG, PNG or JPG); the guide explains this.
2. **The CNL strip is visible by default** and can be closed.
3. **A page can hold several canvases** with text between them. A new page starts with one.

## Layout

- **Readable first:** no node covers another, and every relation name can be read. The graph spreads out as far as it needs, and the view pans and zooms.
- **Same text, same picture:** the layout has no random element, so a page looks the same each time it is opened.
- **Changes are visible as movement:** after an edit, nodes glide to their new places, so that learners can follow what the new relation did.
- Moving a node by hand lasts until the next change to the graph. The app says so the first time.
