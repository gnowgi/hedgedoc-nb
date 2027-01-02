---
title: "nodeBook canvas · कैनवस की गाइड"
description: "How to draw a graph on the nodeBook canvas, in English and Hindi"
tags:
  - nodebook
  - guide
---

# nodeBook canvas: a short guide

**[Open the canvas](/canvas)** · [हिंदी में पढ़ें](#हिंदी-में)

On the canvas you **draw** how things are related. nodeBook writes each thing you draw as a sentence. You need no account to try it, and it works on a phone.

## Your first graph in one minute

1. Tap **+** and write a name, such as *Whale*. On a computer you can also double-click an empty place.
2. Tap the new node. A red arrow **→** appears beside it.
3. Drag the arrow to an empty place. Say **how** they are related (*is a*) and **to what** (*Mammal*).
4. Open **Text**. Your drawing is there as a sentence.

```nodeBook
# Whale [class]
<is_a> Mammal;
```

You can draw or write. If you change one, the other changes too.

## What you can do

| I want to … | Do this |
|---|---|
| connect two nodes | Drag the red arrow from one to the other. Or tap a node, then **Connect**, then the other node |
| say something about a node | Tap it, then **Add property**: *colour: grey* |
| change a name or a relation | Double-tap it |
| delete something | Tap it, then **Delete** |
| take back a mistake | **↺** at the top |
| see what follows from my relations | Switch on **Conclusions**. Tap a dashed line to see why it is true |

The canvas never lets you leave a relation without a name. The name is the knowledge: *whale — mammal* says little, *whale **is a** mammal* says a lot.

*is a*, *are* and *type of* mean the same to nodeBook. *Whale* and *Whales* are the same thing to it, and so are *whale* and *Whale*.

## Start from an example

Below every graph on a nodeBook page there is a green button, **Open in canvas**. It opens your own copy of that graph. Practise with it, or change it into a graph of your own. The page stays as it is.

## A process map

A process changes things: burning, cooking, photosynthesis.

1. Tap **+**, write the name, and choose **a process**.
2. Drag its red arrow to an empty place. Write what it is about, and choose **goes in** or **comes out**.
3. If amounts matter, write how many.

```nodeBook
# Photosynthesis [Transition]
<input> 6 CO2;
<input> 6 H2O;
<input> Sunlight;
<output> Glucose;
<output> 6 O2;
```

The process is a thin bar. What goes in is in a **blue** frame, and what comes out is in a **green** one. A **solid** border means that there is some of it, and a **dashed** border that there is none yet.

**See it run:** tap **Run**. The dots show how much there is of everything. Tap the process: what goes in is used up, and what comes out is made. When something is missing, the canvas tells you what. Tap a thing to add more of it. **Start again** fills everything up, and **Back to drawing** ends it. Running never changes your graph.

An amount in the graph says how much **each run** needs: *3 eggs* means that one hatching uses three eggs at once. To hatch three eggs one after another, write just *Egg*, start the run, and tap *Egg* until there are three.

**Run** appears only when the graph has a process. States alone, such as *tadpole* under *Frog* below, don't say what changes one into the other. For that, draw the change as a process: see **Start with → A life cycle that runs: frog**.

**Accounts** run too: tap a transaction to record it, and watch the balances change. Each transaction is recorded once. **Formulas** calculate when you tap the purple bar. Tap a number to make it bigger, then calculate again. **Run all** does everything in the right order.

## One thing in different states

A tadpole and a frog are the same animal at different times. Ice and steam are both water. In nodeBook these are **states** of one node.

1. Tap the node, then **Add state**, and write its name: *tadpole*.
2. You now see the node in this state. What you add now is true only in this state.
3. Tap the node and choose a state from the list to move between them.

```nodeBook
# Frog [class]
<lives on> Land;
legs: 4;

## tadpole
<lives in> Water;
legs: 0;
```

You can find ready examples of all of these under **Start with**.

## Keep your work

> **If you are not logged in, your graph is only in this browser.** It can be lost if you clear the browser, change your phone, or use a private window.

Choose one of these from **Save and share** (on a phone: **⋮**):

- **Save as nodeBook page.** [Log in or register](/login?redirectBackTo=/canvas) first. Then you will find the page again in your list of pages, on every device. Each time you save, a new page is made.
- **Save as file.** You get a markdown file (`.md`) on your device. **Open file** brings it back to the canvas. If the file has other text around the graph, that text stays as it is.
- **Copy as code block.** Paste it into a nodeBook page, or into Discourse, Logseq or Obsidian with the nodeBook plugin.
- **Picture.** PNG, JPG or SVG.

## Why do the nodes move?

Each time you add something, all nodes find a new place. This is on purpose. Knowledge is not static. The graph grows, and the place of a node depends on its relations.

If you want fixed positions, move the nodes as you like and then save a **picture**.

## When something does not work

- *"nodeBook doesn't understand line 3"*: this line isn't a sentence that nodeBook knows. It is kept, but it is not in the graph.
- Two nodes became one: nodes with the same name are the same node. Give them different names.
- Want to learn the sentences? Start with the [tutorial](/s/tutorial), or look at [examples by subject](/s/examples).

---

# हिंदी में

**[कैनवस खोलें](/canvas)**

कैनवस पर आप **चित्र बनाकर** दिखाते हैं कि चीज़ें आपस में कैसे जुड़ी हैं। आप जो बनाते हैं, nodeBook उसे वाक्य के रूप में लिखता है। आज़माने के लिए खाता ज़रूरी नहीं है, और यह फ़ोन पर भी चलता है। नाम और संबंध हिंदी में लिख सकते हैं। बटन अभी अंग्रेज़ी में हैं।

## एक मिनट में पहला ग्राफ़

1. **+** दबाएँ और नाम लिखें, जैसे *गाय*।
2. नए नोड को छुएँ। उसके पास लाल तीर **→** दिखेगा।
3. तीर को खाली जगह तक खींचें। लिखें कि संबंध **क्या** है (*खाती है*) और **किससे** है (*घास*)।
4. **Text** खोलें। आपका चित्र वहाँ वाक्य के रूप में है।

```nodeBook
# गाय [class]
<खाती है> घास;
```

## आप क्या कर सकते हैं

| मैं चाहता/चाहती हूँ … | ऐसे करें |
|---|---|
| दो नोड जोड़ना | लाल तीर को एक से दूसरे तक खींचें, या नोड छुएँ, **Connect** दबाएँ, फिर दूसरा नोड छुएँ |
| नोड के बारे में कुछ बताना | नोड छुएँ, फिर **Add property**: *रंग: सफ़ेद* |
| नाम या संबंध बदलना | उसे दो बार छुएँ |
| कुछ हटाना | उसे छुएँ, फिर **Delete** |
| गलती वापस लेना | ऊपर **↺** |

हर संबंध का नाम लिखना ज़रूरी है, क्योंकि ज्ञान उसी नाम में है।

**तीर के साथ पढ़ें:** *मछली का घर है पानी।* हिंदी में *में, पर, से* दूसरे नाम के **बाद** आते हैं। इसलिए `<में रहती है> पानी` उल्टा पढ़ा जाता है, जैसे पानी मछली में रहता हो। ऐसे में *का, की, के* वाला संबंध लिखें।

## किसी उदाहरण से शुरू करें

nodeBook के हर पन्ने पर ग्राफ़ के नीचे एक हरा बटन है, **Open in canvas**। इससे उस ग्राफ़ की आपकी अपनी कॉपी खुलती है। उस पर अभ्यास करें, या उसे बदलकर अपना ग्राफ़ बनाएँ। मूल पन्ना नहीं बदलता।

## प्रक्रिया का नक्शा (process)

**+** दबाएँ, नाम लिखें और **a process** चुनें। फिर लाल तीर खींचें और चुनें कि चीज़ प्रक्रिया में जाती है (**goes in**) या उससे निकलती है (**comes out**)।

प्रक्रिया एक पतली पट्टी है। अंदर जाने वाली चीज़ें **नीले** घेरे में हैं और निकलने वाली **हरे** घेरे में। **पूरी रेखा** का मतलब है कि चीज़ मौजूद है, **टूटी रेखा** का मतलब है कि वह अभी नहीं है।

```nodeBook
# प्रकाश-संश्लेषण [Transition]
<input> पानी;
<input> धूप;
<output> भोजन;
```

**चलाकर देखें:** **Run** दबाएँ। बिंदु बताते हैं कि कौन-सी चीज़ कितनी है। प्रक्रिया को छुएँ: जो उसमें जाता है वह ख़र्च होता है, और जो निकलता है वह बनता है। किसी चीज़ को छूने से वह और बढ़ती है। **Start again** से फिर शुरू करें, और **Back to drawing** से चित्र पर लौटें। खातों और सूत्रों वाले ग्राफ़ भी यहाँ चलते हैं: लेन-देन या बैंगनी पट्टी को छुएँ, या **Run all** दबाएँ। इससे आपका ग्राफ़ नहीं बदलता।

## एक ही चीज़ की अलग-अलग अवस्थाएँ (states)

मेंढक और उसका टैडपोल एक ही जीव की दो अवस्थाएँ हैं। नोड छुएँ, **Add state** दबाएँ और अवस्था का नाम लिखें। उसके बाद आप जो जोड़ेंगे, वह केवल उसी अवस्था के लिए सच होगा।

## अपना काम सहेजें

> **अगर आपने लॉग इन नहीं किया है, तो आपका ग्राफ़ केवल इसी ब्राउज़र में है और खो सकता है।**

**⋮** (कंप्यूटर पर **Save and share**) में से चुनें:

- **Save as nodeBook page:** पहले [लॉग इन या रजिस्टर करें](/login?redirectBackTo=/canvas)। फिर यह पेज आपकी सूची में हर फ़ोन और कंप्यूटर पर मिलेगा।
- **Save as file:** ग्राफ़ आपके फ़ोन या कंप्यूटर में फ़ाइल बनकर सहेजा जाता है। **Open file** से उसे फिर खोलें।
- **Picture:** चित्र के रूप में सहेजें।

## नोड अपनी जगह क्यों बदलते हैं?

क्योंकि ज्ञान स्थिर नहीं है। ग्राफ़ बढ़ता है, और हर नोड की जगह उसके संबंधों पर निर्भर करती है। अगर जगह पक्की रखनी हो, तो नोड को मनचाही जगह रखें और **चित्र** सहेज लें।
