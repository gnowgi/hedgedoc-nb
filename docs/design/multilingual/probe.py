"""How well does Stanza find the noun and its marker in short school facts?

    python3 -m venv v
    v/bin/pip install "torch==2.9.1" --index-url https://download.pytorch.org/whl/cpu
    v/bin/pip install stanza==1.15.1
    v/bin/python probe.py hi models     # en, hi, mr or te; models = folder for the downloads

Newer PyTorch versions refuse Stanza's model files in safe mode. Don't turn safe mode off.
"""
import json
import pathlib
import sys

import stanza

lang, folder = sys.argv[1], sys.argv[2]
facts = json.loads((pathlib.Path(__file__).parent / "facts.json").read_text(encoding="utf8"))[lang]
options = {"processors": {"en": "tokenize,mwt,pos,lemma,depparse", "mr": "tokenize,mwt,pos,lemma,depparse"}.get(lang, "tokenize,pos,lemma,depparse")}
if lang == "te":  # Stanza has no lemmatizer for Telugu, and its parser needs one
    options = {"package": None, "processors": {"tokenize": "mtg_nocharlm", "pos": "mtg_nocharlm"}}
stanza.download(lang, model_dir=f"{folder}/{lang}", verbose=False, **options)
nlp = stanza.Pipeline(lang, dir=f"{folder}/{lang}", download_method=None, use_gpu=False, verbose=False, **options)

nouns = markers = 0
for fact in facts:
    words = [w for s in nlp(fact["sentence"]).sentences for w in s.words]
    noun = fact["noun"] in {(w.text if lang == "te" else w.lemma) for w in words}
    marker = any(w.upos == "ADP" and fact["marker"] in (w.text, w.lemma) for w in words)
    nouns += noun
    markers += marker
    print("noun" if noun else "-   ", "marker" if marker else "-     ", " ".join(f"{w.text}/{w.lemma}/{w.upos}" for w in words))
print(f"{lang}: noun {nouns}, marker {markers}, of {len(facts)}")
