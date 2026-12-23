# Cent mots: French flash cards

The 100 most used French words, with grammar, examples and common phrases. It comes as an offline web app and an Anki deck.

- **Web app:** `docs/` is a static site with no dependencies. Host it anywhere with HTTPS, then add it to your Home Screen.
- **Anki deck:** `docs/anki/french-top-100.apkg` has 100 notes and 200 cards, one in each direction.
- **Anki text list:** `docs/anki/french-top-100.txt` has the same words as simple front/back cards.

## Host it on GitHub Pages

Go to Settings → Pages → Deploy from a branch, then choose the branch and the `/docs` folder. On a free plan the repository must be public.

## Change the words

Edit `data/words.txt`, then run:

    pip install genanki
    python3 tools/build.py
    node tools/srs.test.js

Also run the build after any change in `docs/`. It updates the offline cache version, which is how installed apps pick up the change.

## How the words were chosen

They are ranked with the Python `wordfreq` package. The forms of a word are counted together (suis, es, est… count as être). Names, digits and single letters are left out, and spellings shared by two words are counted once.

Fonts: Andika and Playwrite FR Moderne, under the SIL Open Font License (see `docs/fonts`).
