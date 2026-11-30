# Game checklist template

A single-page checklist and how-to-get guide for any game. Open `index.html` in a browser.
Load a checklist zip, edit it with forms in the page, and export it again
(**Edit ▾**). Progress is saved in that browser; use Export / Import Progress to move it.
Codes and solutions stay hidden until you click them.

**Status:** the built-in example is a checklist for *Conker's Bad Fur Day*, written in our own
words from one guide.

## Checks

    node test/check.js
    node test/smoke.js

To check your own checklist (a zip or a folder of its JSON files):

    node test/check.js path/to/pack

Before a release add `--snapshot`.

## Sources

Built-in example: [Guide and Walkthrough](https://gamefaqs.gamespot.com/n64/196973-conkers-bad-fur-day/faqs/10865) by [bananagirl](https://gamefaqs.gamespot.com/community/bananagirl).
Entries are written in our own words.
