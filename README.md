# Cent phrases: French flash cards

100 everyday French phrases, with grammar notes, variants and examples. It comes as an offline web app and an Anki deck.

- **Web app:** `docs/` is a static site with no dependencies. Host it anywhere with HTTPS, then add it to your Home Screen.
- **Anki deck:** `docs/anki/french-100-phrases.apkg` has 100 notes and 200 cards, one in each direction.
- **Anki text list:** `docs/anki/french-100-phrases.txt` has the same phrases as simple front/back cards.

## Host it on GitHub Pages

Go to Settings → Pages → Deploy from a branch, then choose the branch and the `/docs` folder. On a free plan the repository must be public.

## Change the phrases

Edit `data/phrases.txt`, then run:

    pip install genanki
    python3 tools/build.py
    node tools/srs.test.js

Also run the build after any change in `docs/`. It updates the offline cache version, which is how installed apps pick up the change.

## How the phrases were chosen

They were picked and ordered by hand for everyday usefulness, not measured from frequency data.

Fonts: Andika and Playwrite FR Moderne, under the SIL Open Font License (see `docs/fonts`).
