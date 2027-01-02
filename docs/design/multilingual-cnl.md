# nodeBook in many languages: research plan, draft 1

Status: 2027-01-02, branch `feat/multilingual-cnl`. Nothing in nodeBook has changed yet. This page holds the question, the first measurements and the order of work.

## Goal

A teacher writes in Hindi, Marathi, Telugu or English in the natural way, and the same fact gives the same graph. First languages: Hindi, then Marathi, then Telugu.

The problem that started this: `# मछली` `<में रहती है> पानी;` reads "the water lives in the fish", because in Hindi *में* follows its noun.

## Principles (proposed)

1. **The text stays the only data, and it can be read without an NLP service.** nodeBook draws while people type, and works offline. So the parser helps to *write* nodeBook and never decides in secret what a page means. What it finds is written into the text as a marker that the teacher can see and correct.
2. **One meaning, many surfaces.** A language is described by data (a table of markers and word forms), not by separate code.
3. **A wrong guess is worse than a question.** If nodeBook isn't sure, it asks.

## The general form of a fact

| Part | English | Hindi | Marathi | Telugu |
|---|---|---|---|---|
| natural sentence | Fish live in water | मछली पानी में रहती है | मासा पाण्यात राहतो | చేప నీటిలో నివసిస్తుంది |
| relation | live | रहना | राहणे | నివసించు |
| noun | water | पानी | पाणी | నీరు |
| marker | in | में | -त | -లో |
| role | place | place | place | place |

The marker belongs to the noun's place in the fact. It isn't part of the node's name.

Proposed notation: `<lives> _in_ Water;`, `<रहती है> पानी _में_;`. In `# Fish _in_ Water` the marker makes an expression with a narrower scope. It claims nothing until there is a relation.

## What others have done

- **OntoLex-Lemon** (W3C community report) has `synsem:marker`, "a case marker or some other lexical entry such as a preposition or particle", on a syntactic argument. It separates the order in the sentence from the order in the ontology. <https://www.w3.org/2016/05/ontolex>
- **Universal Dependencies** makes the adposition a `case` dependent of its noun, so that languages with and without case endings get parallel structures. <https://universaldependencies.org/u/dep/case.html>
- **UDepLambda** turns such parses into logical forms in an almost language-independent way. It is the nearest model for our rules. <https://arxiv.org/abs/1702.03196>
- **SNACS** is an inventory of about 50 meanings of prepositions and case markers. It has been applied to Hindi with a public corpus. <https://aclanthology.org/2022.lrec-1.612>
- **Kāraka** relations in the Hindi treebank are the Paninian form of the same idea. <https://www.cs.cmu.edu/~mridulg/data/2008_137.pdf>

To read in full: UDepLambda, the Hindi SNACS guidelines, Keet and Khumalo on isiZulu, and Grammatical Framework's Hindi grammar.

## First measurement

Twelve short facts per language, written for this test, parsed by Stanza 1.15.1. Script: `multilingual/probe.py`, sentences: `multilingual/facts.json`.

| Language | dictionary form of the noun found | marker found as its own word | size of the training treebank |
|---|---|---|---|
| English | 12 / 12 | 12 / 12 | not looked up |
| Hindi | 8 / 12 (11 / 12 if मेज़ = मेज and पेड़ = पेड) | 12 / 12 | 16,649 sentences |
| Marathi | 4 / 12 | 1 / 12 | 466 sentences |
| Telugu | 4 / 12 | 4 / 12 | 1,328 sentences |

- **Hindi works.** The one real miss is कुएँ, which should give कुआँ. The dropped dot (nukta) is a spelling matter that a rule can handle.
- **Marathi does not work yet.** पाण्यात became पाणा and not पाणी. The ending isn't separated, but the parser does often see that the noun is a *place* (`Case=Loc`), including for -वर "on" and -वरून "from", so the exact marker is lost.
- **Telugu works only where the marker is a separate word** (మీద, నుండి). Joined endings (-లో, -తో, -కు) are not separated, and Stanza has no dictionary-form step for Telugu.
- Speed on a laptop is 0.1 to 0.2 seconds a sentence. Each language needs about 300 MB of files, and the library 1.2 GB. Too heavy for a browser; possible on a server.

Limits: twelve sentences are a first look and not an evaluation, and a speaker of each language must check them. In Telugu the full parse was not run.

**Conclusion:** one parser for all languages isn't enough. Hindi can use the parser. Marathi and Telugu need morphological rules, or another tool, that separate the ending and restore the noun.

### One marker has many meanings

In the Hindi SNACS corpus (*The Little Prince*), counted from its published file:

| Marker | Times | Most common meanings |
|---|---|---|
| में | 187 | place 65, goal 32, circumstance 20, topic 18, time 16 |
| से | 270 | source 53, recipient 34, manner 30, instrument 16 |
| पर | 112 | place 54, goal 15 |
| का | 722 | spread over many |

So a marker can't be turned into a role by a table alone. में is a place only about a third of the time in a story. School facts may be more regular; that has to be measured. Until then, nodeBook keeps the marker as written and suggests the role.

## Order of work

1. **Test set.** About 100 school facts in the four languages, checked by speakers. Each has the natural sentence and the expected graph. Everything below is measured against it.
2. **Marker notation** in the parser and the drawings. Needs no NLP. Old graphs keep their meaning.
3. **Hindi.** `पानी में` becomes `पानी _में_` while writing; oblique forms find their noun (कुएँ → कुआँ).
4. **Marathi and Telugu.** Compare rules, other morphological analysers and larger language models on the test set, then choose.
5. **Roles.** A small set for school use (place, source, goal, instrument, recipient, time, …), mapped to SNACS and kāraka. Then questions across languages, and facts with more than two participants ("cuts the apple with a knife").

## Open questions

- **Nouns already in the note.** If कुआँ is already a node, can nodeBook match कुएँ to it without any dictionary? This may solve many cases cheaply, also in Marathi and Telugu.
- **Word order.** पानी में मछली रहती है puts the place first. Can the marker alone decide the direction of the arrow?
- **Verb forms.** रहता है, रहती है and रहते हैं should be one relation.
- **Idioms.** In "believes in", *in* belongs to the verb.
- **Licences.** The Hindi treebank is CC BY-NC-SA (non-commercial). The Hindi SNACS repository states no licence. Both must be settled before we ship anything built on them.
- **Where it runs.** The existing spaCy service `nodebook-nlp` is English only. Extend it, or add a second service?
