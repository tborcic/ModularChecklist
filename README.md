# ModularChecklist

ModularChecklist is a reusable game checklist with steps, item tracking, and maps of what unlocks what. Open [the website](https://tborcic.github.io/ModularChecklist/) or open `index.html` directly in your browser. The app runs from that single file without a server or build step. It opens with an example for *Conker’s Bad Fur Day*.

## Use a checklist

- **Cards** appear in prerequisite order by default. Open **Steps** for instructions or **Unlocks** to see what the card makes available. Ticking a card also ticks its required cards and items. If there are alternative prerequisites, the app leaves the choice to you. Use **Undo** to reverse the tick and its effects.
- **Search** finds cards, steps, and notes. **Filters** narrow the list by area, category, or status. Turn off **Items I Have On Me** to browse locked cards and **Hide Completed** to keep finished cards visible.
- **Items** shows your collected gear. **Codes List** collects codes in one place. Select hidden text to reveal individual spoilers, or turn on **Show Spoilers** to reveal them all.
- **Mind Map** shows the connections between sections. Click a section to see its cards, or zoom in until it fills most of the view and all other sections are out of frame. Zoom out past the fitted section to return to the overview, or toggle **All Cards** to show every matching card on one canvas inside labeled area outlines. With **Hide Completed** on, arrows can pass through hidden cards, and green arrows mark completed prerequisites with no visible starting card. Select an arrow to see the cards behind it. Use the mouse wheel to zoom, drag to move, or choose **Fit map** to see the whole canvas.
- **Path Map** summarizes the routes through the checklist and shows where they branch and rejoin. Select a card title to open its checklist entry.

Progress and notes are stored in the browser. Under **More**, use **Export Progress** and **Import Progress** to back up your progress or move it to another browser or device.

## Make or share a checklist

1. Choose **Edit → New Checklist** to start a new game, or **Edit → Load Checklist** to open an existing pack.
2. Choose **Edit → Edit Checklist** to manage categories, areas, gear, codes, credits, and settings. Use **Add Card** in an area to add its steps, prerequisites, and rewards.
3. Choose **Export Checklist** to download a ZIP you can share or load later. The ZIP contains the checklist itself. Use **Export Progress** separately to save your ticks and notes.

A pack is a ZIP of JSON files. Export an example to see the format. The main files are `config.json`, `categories.json`, `gear.json`, and `cards.json`. A pack can also include `areas.json`, `codes.json`, `credits.json`, and `history.json`. Keep the save ID and storage prefix stable once players have started tracking progress.

## Check changes

Run these commands from the repository root with Node.js installed:

```text
node test/check.js
node test/smoke.js
node test/check.js path/to/pack
```

The last command takes a checklist ZIP or a folder containing its JSON files. Add `--snapshot` when you want to record step keys for a release.

## Credits

The built-in example uses [Guide and Walkthrough](https://gamefaqs.gamespot.com/n64/196973-conkers-bad-fur-day/faqs/10865) by [bananagirl](https://gamefaqs.gamespot.com/community/bananagirl). The checklist entries are written in our own words.
