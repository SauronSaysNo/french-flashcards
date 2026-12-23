"""Build docs/phrases.js, the Anki files and docs/sw.js from data/phrases.txt.

    pip install genanki && python3 tools/build.py
"""
import hashlib
import html
import json
from pathlib import Path

import genanki

ROOT = Path(__file__).resolve().parent.parent
DOCS = ROOT / "docs"


def read_phrases():
    phrases = []
    for line in (ROOT / "data/phrases.txt").read_text("utf-8").splitlines():
        if not line or line.startswith("#"):
            continue
        phrase, ipa, type_, meaning, forms, grammar, *examples = line.replace(" ?", "\u00a0?").replace(" !", "\u00a0!").split("|")  # keep ? and ! on the same line
        pairs = [ex.split(" = ") for ex in examples]
        assert len(pairs) == 3 and all(len(p) == 2 for p in pairs), line
        phrases.append(dict(phrase=phrase, ipa=ipa, type=type_, meaning=meaning,
                          forms=forms, grammar=grammar, examples=pairs))
    assert len(phrases) == len({w["phrase"] for w in phrases}) == len({w["meaning"] for w in phrases}) == 100
    return phrases


CSS = """
.card { font: 19px/1.5 -apple-system, "Segoe UI", Roboto, sans-serif; text-align: center; color: #25263d; background: #fcfcff; }
.phrase { font-size: 34px; font-weight: 700; color: #2b2a6e; }
.meaning { font-size: 26px; font-weight: 700; }
.soft { color: #5d5f7e; font-size: 16px; }
.info { max-width: 32em; margin: 16px auto 0; text-align: left; }
.info > div { margin-top: 12px; }
.fr { font-weight: 700; color: #2b2a6e; }
.nightMode.card, .nightMode .card { color: #e6e7de; background: #1f2a2b; }
.nightMode .phrase, .nightMode .fr { color: #f3eed9; }
.nightMode .soft { color: #a5b3b0; }
"""
TTS = "{{tts fr_FR:French}}"
INFO = """<div class="info">
{{#Variants}}<div class="soft">{{Variants}}</div>{{/Variants}}
<div>{{Grammar}}</div>
<div><span class="fr">{{Example 1}}</span><br>{{Example 1 English}}</div>
<div><span class="fr">{{Example 2}}</span><br>{{Example 2 English}}</div>
<div><span class="fr">{{Related}}</span><br>{{Related English}}</div>
</div>"""
SOUND = '<div class="soft">/{{IPA}}/ {{Type}}</div>'

# Fixed IDs: importing a newer deck updates the notes instead of duplicating them.
MODEL = genanki.Model(
    1735021011, "French: 100 phrases",
    fields=[{"name": n} for n in (
        "French", "English", "IPA", "Type", "Variants", "Grammar",
        "Example 1", "Example 1 English", "Example 2", "Example 2 English",
        "Related", "Related English", "Rank")],
    templates=[
        {"name": "French to English",
         "qfmt": '<div class="phrase">{{French}}</div>' + TTS,
         "afmt": '<div class="phrase">{{French}}</div>' + SOUND
                 + '<hr id="answer"><div class="meaning">{{English}}</div>' + INFO},
        {"name": "English to French",
         "qfmt": '<div class="meaning">{{English}}</div><div class="soft">{{Type}}</div>',
         "afmt": '<div class="meaning">{{English}}</div><hr id="answer"><div class="phrase">{{French}}</div>'
                 + SOUND + TTS + INFO},
    ],
    css=CSS)


def write_anki(phrases):
    out = DOCS / "anki"
    out.mkdir(exist_ok=True)
    deck = genanki.Deck(1735021012, "French: 100 phrases")
    lines = ["#separator:tab", "#html:true", "#notetype:Basic", "#deck:French: 100 phrases (list)",
             "#columns:Front\tBack"]
    for rank, w in enumerate(phrases, 1):
        w = {k: html.escape(v, quote=False) if isinstance(v, str) else
             [[html.escape(s, quote=False) for s in p] for p in v] for k, v in w.items()}
        fields = [w["phrase"], w["meaning"], w["ipa"], w["type"], w["forms"], w["grammar"],
                  *(s for pair in w["examples"] for s in pair), str(rank)]
        deck.add_note(genanki.Note(MODEL, fields, due=rank, guid=genanki.guid_for("french-100-phrases", w["phrase"]),
                                   tags=[w["type"]]))
        back = [f"<b>{w['meaning']}</b>", f"/{w['ipa']}/ {w['type']}", w["forms"], w["grammar"],
                *(f"<b>{fr}</b><br>{en}" for fr, en in w["examples"])]
        lines.append(w["phrase"] + "\t" + "<br><br>".join(b for b in back if b))
    # A fixed timestamp keeps rebuilds from changing for no reason.
    genanki.Package(deck).write_to_file(out / "french-100-phrases.apkg", timestamp=1735021013.0)
    (out / "french-100-phrases.txt").write_text("\n".join(lines) + "\n", "utf-8")


def write_service_worker():
    skip = {"sw.js", ".nojekyll"}
    files = sorted(p.relative_to(DOCS).as_posix() for p in DOCS.rglob("*")
                   if p.is_file() and p.name not in skip and not p.name.startswith("OFL"))
    template = (ROOT / "tools/sw.template.js").read_text("utf-8")
    digest = hashlib.sha256(template.encode())
    for f in files:
        digest.update(f.encode() + (DOCS / f).read_bytes())
    (DOCS / "sw.js").write_text(
        template.replace("__VERSION__", digest.hexdigest()[:10])
        .replace("__FILES__", json.dumps(["./", *files], indent=2)), "utf-8")


phrases = read_phrases()
(DOCS / "phrases.js").write_text(
    "// Generated by tools/build.py from data/phrases.txt.\nconst PHRASES = "
    + json.dumps(phrases, ensure_ascii=False, indent=1) + ";\n", "utf-8")
write_anki(phrases)
write_service_worker()
print(f"Built {len(phrases)} phrases")
