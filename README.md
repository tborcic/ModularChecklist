# ModularChecklist

ModularChecklist is a reusable game checklist with steps, item tracking, and maps of what unlocks what. Open [the website](https://tborcic.github.io/ModularChecklist/) or open `index.html` directly in your browser. The app runs from that single file without a server or build step. On the website it opens the example for *Conker’s Bad Fur Day* (`packs/conkers-bad-fur-day.zip`). Opened from a file the page starts empty: use **Pack → Load Checklist** to open that zip or any other pack.

## Use a checklist

- **Cards** appear in prerequisite order by default. Open **Steps** for instructions or **Unlocks** to see what the card makes available. Ticking a card also ticks its required cards and items. If there are alternative prerequisites, the app leaves the choice to you. Use **Undo** to reverse the tick and its effects.
- **Search** finds cards, steps, and notes. **Filters** narrow the list by area, category, or status. Turn off **Items I Have On Me** to browse locked cards and **Hide Completed** to keep finished cards visible.
- **Items** shows your collected gear. **Codes List** collects codes in one place. Select hidden text to reveal individual spoilers, or turn on **Show Spoilers** to reveal them all.
- **Mind Map** shows the connections between sections. Click a section to see its cards, or zoom in until it fills most of the view and all other sections are out of frame. Zoom out past the fitted section to return to the overview, or toggle **All Cards** to show every matching card on one canvas inside labeled area outlines. With **Hide Completed** on, arrows can pass through hidden cards, and green arrows mark completed prerequisites with no visible starting card. Select an arrow to see the cards behind it. Use the mouse wheel to zoom, drag to move, or choose **Fit map** to see the whole canvas.
- **Path Map** summarizes the routes through the checklist and shows where they branch and rejoin. Select a card title to open its checklist entry.

Progress and notes are stored in the browser. Under **More**, use **Export Progress** and **Import Progress** to back up your progress or move it to another browser or device.

## Make or share a checklist

1. Choose **Pack → New Checklist** to start a new game, or **Pack → Load Checklist** to open an existing pack.
2. Press **Edit** to manage categories, areas, gear, codes, credits, and settings. Use **Add Card** in an area to add its steps, prerequisites, and rewards.
3. Choose **Export Checklist** to download a ZIP you can share or load later. The ZIP contains the checklist itself. Use **Export Progress** separately to save your ticks and notes.

A pack is a ZIP of JSON files. Open `packs/conkers-bad-fur-day.zip` and export it, or unzip it, to see the format. The main files are `config.json`, `categories.json`, `gear.json`, and `cards.json`. A pack can also include `areas.json`, `codes.json`, `credits.json`, and `history.json`. Keep the save ID and storage prefix stable once players have started tracking progress.

## Ready-made packs

The `packs/` folder holds ready-made packs. On the website the **Packs** tab lists them: **Open** loads one, **Download** keeps the zip. Opened from a file, the tab reads the list and the zips from the published site instead (it needs a connection); a zip on your computer opens with **Load From File** or **Pack → Load Checklist**. The tab reads `packs/index.json`; after adding or changing a zip, run `node tools/list_packs.js` to write it again (`node test/check.js` fails when it is out of date).


- `conkers-bad-fur-day.zip` is the example, and the one file the example lives in: the website opens it, and `index.html` holds no example. To change it, open it in the page, edit, use **Pack → Export Checklist**, replace this file, and run `node test/check.js --snapshot`.
- `minecraft-java-26-3.zip` holds the vanilla Java 26.3 recipes: 1,792 items with icons, areas, stations and 2,042 recipes. `tools/import_minecraft_recipes.py` builds it (see below). Its icons are drawn from Minecraft's own textures, which belong to Mojang.

## Browse or make recipes

Switch between **Checklist** and **Recipes** at the top. Each section shows its own controls and remembers its own search. In **Recipes**, expand a category to see its items, or use search and filters to open matching groups. Select an item to see **Made from** and **Used in**, then select an ingredient or result to look it up.

- Filter outputs by **Area**, **Station**, **Uses ingredient**, **Recipe pattern**, or **Has recipe**. The counts reflect the other filters.
- Expand **Crafting grids** and select an item in the catalog or a recipe. Click slots to place the selected item, or drag an item into a slot. Drag between grid slots to move or swap items. Right-click a filled slot, press **Delete** while it is focused, or drag its item onto the station's **×** to remove it. Click **×** to clear the whole grid.
- Each filled grid shows recipes that can use those items together. Recipes can fill the empty slots with other ingredients. When you fill more than one station, the results include matches from any of them. A station uses the icon of the catalog item with the same name.
- Drag an ingredient onto **My Ingredients**, or open it to add ingredients by name. Each drop adds one. Use **−** and **+** or type a quantity directly. Turn on **Craftable** to check one recipe at a time against what you entered. Special recipes can have extra rules in their notes. Inventory and grid searches last for the current page session.

1. Press **Edit** in Recipes, then the **Catalog** tab, to add items, choose or type a category, say which area each can be obtained in, add a description, and upload optional icons. Areas are made in the **Areas** tab, the same form as in the checklist, the **Stations** tab holds the crafting grids that recipes choose from (each can be tied to a catalog item, or have an uploaded icon), and the **Categories** tab gives the catalog's categories their colours the same way. Each form shows a preview. Catalog items are separate from checklist Gear and its progress.
2. Use the **Recipes** tab to choose the ingredient grid’s rows and columns. Select a slot, choose its ingredient and quantity, and leave the other slots empty as needed. The catalog is listed beside the form: filter it, click an item to select it, then click slots to place it (or drag it onto a slot). Right click a slot to empty it, or use **×** to clear the grid. Set one or more results beside the grid.
3. Use **Pack → Export Pack** to share the catalog, recipes and icons with the pack. Open a pack with **Pack → Load Pack**.

Recipes are saved in the optional `catalog.json` and `recipes.json` files. Icons are embedded as small PNGs.

### Minecraft Java recipe pack

With Python 3.11 or later installed, run this from the project directory:

```powershell
python tools/import_minecraft_recipes.py --latest
```

The script checks Mojang's launcher manifest for the latest stable Java release and verifies the client against Mojang's checksum. It reuses a matching installed client when available. Otherwise, it downloads the official client into the ignored `local-packs/` folder. The ZIP goes into `local-packs/latest/`. Use `--output-dir` to choose another folder or `--minecraft-dir` for a custom launcher directory. If a newer release uses an unsupported recipe format, the script reports the error before writing a pack.

To pick a compatible client explicitly:

```powershell
python tools/import_minecraft_recipes.py "$env:APPDATA/.minecraft/versions/26.3/26.3.jar" local-packs/minecraft-java-26-3-recipes.zip
```

Open the ZIP with **Pack → Load Checklist** in Checklist or **Pack → Load Pack** in Recipes. The importer reads the vanilla recipe files, resolves tags into ingredient alternatives, and records variant notes for recipes with contextual results. It renders thumbnails from the client’s inventory models when items share a flat texture, so shapes such as buttons, planks, and stairs are easy to tell apart. Entity-rendered items such as chests and heads use simplified previews. Regular, splash, and lingering potions use their Java 26.3 effect colors. Variants with the same effect color can share an icon. A new build goes to the ignored `local-packs/` folder; `packs/minecraft-java-26-3.zip` is a copy of one. Add `--no-textures` to generate a version without thumbnails. The pack also carries the stations (a crafting table, a furnace… each with its grid size, tied to the catalog item named like it) and the three item categories with colours, so Recipes opens fully set up. Every item also gets its areas, read from the game's own files: **Crafted** for anything a recipe makes, **Mined** for a block that only drops itself, and one area for each villager, mob, chest, block or other loot table that gives it (Black Banner: Crafted, Cartographer, Shepherd). An item nothing gives, such as a spawn egg or the barrier, has no area. Items the game describes, such as banner patterns, keep that description. The files hold no place names such as Overworld or Nether, so the areas name where an item comes from, not a dimension.

### Guess the recipe

Recipes has a **Guess** tab beside Browse: a small game. It names an item and the station
that makes it; you fill that station's grid and press **Guess**. After each try, a slot lights up
green (right item, right place), yellow (the recipe uses it, but somewhere else) or red (the
recipe does not use it). You have six tries; **New Item** starts another round. Nothing is saved.

### Pool: make it from a jumble

The **Pool** tab beside Guess picks a random recipe and gives you 30 shuffled items to make it from:
the recipe's ingredients hidden among other items. Fill the recipe's grid from the pool and press
**Guess**. The slots light up as in Guess, and an item the recipe does not use at all is crossed out
in the pool. You have five tries.

## Check changes

Run these commands from the repository root with Node.js installed:

```text
node test/check.js
node test/smoke.js
node test/check.js path/to/pack
```

The last command takes a checklist ZIP or a folder containing its JSON files. Add `--snapshot` when you want to record step keys for a release.

## Credits

The Conker example uses [Guide and Walkthrough](https://gamefaqs.gamespot.com/n64/196973-conkers-bad-fur-day/faqs/10865) by [bananagirl](https://gamefaqs.gamespot.com/community/bananagirl). The checklist entries are written in our own words.
