# How the website works

The whole site is one file, `index.html`. Open it by double-clicking it, or put it on any
web host. There is no server, install or build step.

- [Using a checklist](#using-a-checklist)
- [Loading, editing and exporting](#loading-editing-and-exporting)
- [The pack files](#the-pack-files)
- [Under the hood](#under-the-hood)

## Using a checklist

### Cards
Each card is one thing to do or collect.

- **Tick it** when done. The items it gives are ticked too; collecting all of them ticks the card.
- **Ticking also ticks what the card needed:** its required cards and items, and what those
  needed in turn. A pop-up says how many and offers **Undo**. Of an "any one of" requirement it
  can't know which you used, so those are left alone. Unticking a card never unticks what it
  required.
- **Steps** opens its numbered steps. Ticking every step ticks the card. Unticking one step
  later leaves the card ticked.
- **Required** shows what you need, cards to do first and items to have: ✓ done, ✗ not.
  **How to get** shows acquisition help for missing gear. Select **Unlocks** to reveal
  the cards this one opens.
- **Spoilers** (codes, solutions) show as a button. Click to reveal, and click again to hide.
  This also works while **Show Spoilers** is on.
- **Add Notes** keeps your own text on the card.
- Links to other cards jump there; the browser's Back button returns. Middle-click opens a
  card in a new tab, at an address like `#boathouse-key`.

### The top of the page
| Control | Does |
|---|---|
| Search | Looks at every card, including ones you can't do yet, and your notes. Never looks inside spoilers. |
| Codes List | Every code in one short list, still hidden until clicked. |
| Items | Shows what you have, in groups, A to Z, with its own search. Closed when the page opens. |
| Filters | Counts per category; filter by category, area or status, each choice showing how many it holds; sort; group by area or category. |
| Items I Have On Me | On at first. Shows only cards whose requirements you have met. |
| Hide Completed | On at first. Hides ticked cards. A pop-up offers Undo, for everything that tick changed. |
| Show Spoilers | Off at first. Reveals everything. |

On phones and short screens, floating **Search** and **Codes** buttons appear once you scroll.

The status filter **Completed, Newest First** lists what you did, latest on top.

Every drop-down, here and in the edit forms, works the same way: click it to see all choices,
or type to narrow them (arrow keys and Enter work too).

### Your progress
Progress is saved in your browser, separately for each game. Two open tabs stay in step.
Clearing the browser's site data deletes it.

Under **More ▾**:

- **Export Progress / Import Progress**: a `.json` file, to back up or move to another
  device. A file from another game is refused. Importing never turns spoilers on.
- **Reset All Checkmarks**: clears ticks, not notes.

## Loading, editing and exporting

The checklist itself (categories, items, cards, codes) is a **pack**: a `.zip` of JSON
files. On a web host the page opens an example, a checklist for *Conker's Bad Fur Day*, from the file `packs/conkers-bad-fur-day.zip`; the page holds no example itself. Opened from a file, or with the example file missing, it starts empty and offers **Open the Example** and **Load Checklist**.

| Pack ▾ button | Does |
|---|---|
| Load Checklist | Opens a pack zip. It is checked first; a bad one changes nothing and says why. |
| Export Checklist | Downloads what is on screen as `<export name>-v<version>.zip`. |
| New Checklist | Asks for a game name and starts an empty checklist with a few general categories. |
| Back to Example | Drops the loaded pack from the browser and shows the example file again (a web host only; from a file, load the zip by hand). Ticks are kept. |

In Recipes the same buttons are called Load Pack, Export Pack and New Pack, because the zip
holds the checklist and the recipes together.

**Edit** turns edit mode on and off in both sections. In Recipes, edit mode adds the **Catalog** and **Recipes** tabs.

The loaded pack stays in the browser, so a reload keeps it. One pack is loaded at a time.

The example is not kept in the browser: the page opens the current file each visit, until you edit or load a checklist of your own.

**Progress and the checklist are different files.** *Export Checklist* saves the cards;
*Export Progress* saves what you ticked.

### Editing
Start your own game with **New Checklist**, not by renaming the example: a new checklist
gets its own save id, so its progress is kept apart.

In edit mode every card is listed (the "Items I Have On Me" and "Hide Completed" switches
are ignored; search and filters still work). A bar at the top, under the filters, stays in view
as you scroll. It offers **Cards**, **Categories**, **Areas**, **Gear**, **Codes**, **Credits**,
**Settings** and **Done**. Each card has **Edit** and **Delete**, and each section of the list has
**Add Card**, which fills in that area (or category). Empty areas are listed too.

A form opens on the page in place of the cards, and **Cards** or **Close** brings them back.
Leaving a form you changed but did not save asks first.

In the forms, **Group** also takes a new name;
the others only take a listed choice, and an unclear entry is undone.

While you type, a **Preview** to the right of the form (below it on a narrow screen) shows
the card, item, category, area, codes or credits as they will look. You can click it: tick the
card or its steps, open spoilers and fold the steps. None of that is saved.

A usual order for a new game:

1. **Categories**: change the starting ones to suit the game. **Areas**: add the game's places.
   A card's area is chosen from this list. Renaming an area renames it everywhere. An area can
   have a colour, picked on a colour wheel (click the colour square to open it; it has a brightness slider) or typed as a hex code or R, G, B, and shown on its heading and card tags, or none.
   Categories pick their colour the same way, and the Categories list
   shows each tag in its colour. In **Settings** you can
   also colour the lines under each area heading to match.
2. **Add Card** under an area: title and steps. The app orders cards by their prerequisites
   by default. Cards with no ordering relationship use their order in the pack.
3. **Requires**: on a card, choose the cards that must be done first.
   **Gear**: the keys, tools and other things cards need. Then, on a card, choose what it
   *requires* (cards or items) and what ticking it *gives* (**+ Item** for each). **+ or** means any one of several will do; set a
   box back to "— choose —" (or empty it) to drop it.
4. **Codes**: see below.
5. **Export Checklist**.

Links and spoilers in steps, description or conditions:

- **Link** (under Description, Conditions and each step): pick another card, and a link goes
  where the cursor is. Selected words become the link's text; otherwise it is the card's title.
  In the text box it reads like `[[k1|the Boathouse Key]]`: leave the part before `|` as it is.
  (Writing JSON by hand, that part is the card's id.)
- Spoilers: type `[[?text]]`, or in a step select text and press **Spoiler**.
- A link cannot be inside a spoiler, or the other way round.

**Saving.** Each save is kept in the browser at once. "• edited, not exported" shows until
you export. There is **no undo**, so export before large changes.

**Codes.** Every code belongs to one card, and you write it once:

- In the **Codes** form choose an area, then a card in that area, then give the code a name,
  the code itself and an optional note.
- To put a code into a card's text, edit a card in that area and press **Code** under a step.
  It offers every code of the card's area and puts the one you pick in as hidden text.
- Changing a code in the Codes form also changes it in the text of the cards in its area, and
  players keep their ticks. A code no card there holds is marked "not on the card yet".

In the Codes list on the page, a code appears under its area.

**Lists in the forms.** Categories, Areas, Gear and Codes each have **Edit** and **Delete** per
entry and a filter by name. Gear is shown by group and can be filtered to one group; codes
are shown by area and can be filtered to one. A code keeps its area if its card later moves.

**What stops a save:** a missing title, area or step; a spoiler or link in a title, area,
warning, category or gear text; requirements that go in a circle; a guide link that is not
`http://` or `https://`; a link or code pointing at a card that does not exist.

**What only warns:** a code visible outside a spoiler; a spoilered number missing from the
codes list; a code that is not written on its card; an item no card gives and with no "how
to get it"; a card without description, conditions or guide link.

The forms name everything by title, so you never need an id. Ids exist only in the pack files.

**Deleting.** Something still in use is not deleted; the page names what uses it. A deleted
card or item is never confused with a later one, so old progress can't attach to something new.
Rewording a step keeps players' ticks on it.

**Fixed once made:** a card's category, and a checklist's identity (which keeps its saved
progress apart).

### Packs tab
The **Packs** button beside Checklist and Recipes lists the zips in the `packs` folder next to the page, read from `packs/index.json` (`node tools/list_packs.js` writes it from the zips: game name, version, size and what each holds). A page cannot list a folder, so this file is the list. A GitHub Action (`.github/workflows/pack-index.yml`) rewrites it when a zip in `packs/` is pushed, and `node test/check.js` fails when it does not match the zips, so run the script before committing **Open** fetches the zip and loads it like **Load Checklist** (a pack with recipes only opens in Recipes); **Download** is a plain link; **Load From File** opens a zip from your computer. The list is read from the `packs` folder next to the page; when that is not there (the page opened from a file, or a host without the folder) it is read from the project's published site, https://tborcic.github.io/ModularChecklist/packs/, which needs a connection. A copy of the project published elsewhere changes `PACK_SOURCES` in `index.html`. If neither can be read the tab says so and Load From File still works. Open Example uses the same two places. Names in the list must be plain `.zip` file names, and everything it says is shown as text.

### Controls (`widget`)

Every control is made by a maker on the `widget` object at the top of the `app` script: buttons
(`button`, kinds `secondary`, `steps`, `step`, `none`), `tabs`, `menu`, `search`, `text`, `textarea`,
`number`, `check`, `range`, `toggle`, `file`, `upload`, `link`, `linkButton`, the choice box
(`comboBox`, `selectCombo`), and the item pieces `tile`, `itemGrid`, `group`, `slot`, `selected`.
`buildChrome()` builds the header, filter bar, edit bar, inventory panel and quick bar from them
before anything draws. `edButton`, `edField` and `numberStepper` call them. `test/check.js` fails
on a bare `<button>`, `<input>`, `<select>`, `<textarea>` or `<a>` outside the `widget` block.

### Guess tab (inside Recipes)

Shown when the pack has recipes (special recipes are left out). `newGame()` picks a recipe at
random; the round is `game` (item, station, grid size, the recipes that make that item there,
the items that can be placed, the cells, the lights, the tries). `gameMarks` lights each filled
cell: green for the right item in the right place, yellow for an item the recipe uses elsewhere,
red for one it does not use (an unordered recipe has no yellow). A guess counts against the
candidate recipe it matches best; a shaped recipe also wins mirrored. Six tries (`GAME_TRIES`).
The picker offers only items some recipe uses, so it gives nothing away. Leaving the tab or
opening another pack ends the round. `toggleGameView` opens it; `gameView` is cleared by
`setRecipesView`, like `packsView`.

### Pool tab (inside Recipes)

`newPool()` picks a recipe at random and builds `poolRound`: the recipe's different ingredients plus
decoys (items some recipe uses first, then the rest of the catalog, never an item the recipe would
accept nor its result), up to `POOL_SIZE` (30) in all, shuffled. The player fills a grid of the
recipe's size from those items only (`poolSelect`, `poolPlace`, `submitPool`), judged by the same
`gameJudge` as Guess against the recipes that make the same item there (`gameTwins`). An item whose
every slot in a try was red is crossed out of the pool (`out`). Five tries (`POOL_TRIES`).
`togglePoolView` opens it; `poolView` is cleared by `setRecipesView`, like `gameView`.

### Sharing
Send people the zip; they use **Load Checklist**. If you publish `index.html` on a web host,
visitors see the example from `packs/conkers-bad-fur-day.zip` until they load a zip. Publish the `packs` folder with `index.html`.

## The pack files

| File | Needed | Holds |
|---|---|---|
| `config.json` | yes | game and identity |
| `categories.json` | yes | card categories, in listed order |
| `areas.json` | no | areas, in listed order |
| `gear.json` | yes | items |
| `cards.json` | yes | cards, with the listed order used to break ties |
| `codes.json` | no | codes list |
| `credits.json` | no | who made the guides, shown at the bottom of the page |
| `history.json` | no | retired ids and old step keys |
| `catalog.json` | no | recipe catalog items and their embedded icons |
| `stations.json` | no | the crafting grids (a crafting table, a furnace): `name`, `cols`, `rows`, the biggest grid a recipe made there may use; an optional `item` (the id of the catalog item the station is tied to: it wears that item's icon and follows it; chosen in a box that starts filtered by the station's name) or an optional `icon` (a small PNG uploaded instead; without either, the catalog item with the same name is used). A catalog item that a station is tied to cannot be deleted; a station only recipes name is added, as big as its biggest recipe |
| `itemcategories.json` | no | the catalog's categories with an optional colour each (`gold`, `blue`, `red`, `purple` or `#rrggbb`, as for areas); a category only items use is added without one |
| `recipes.json` | no | ingredient grids and results |

Use the **Checklist** and **Recipes** buttons to switch sections. Recipes has its own search,
filters and editing controls in the header. Use its **Pack** menu to load or export a pack.
Search and combine the category, area, station, ingredient, pattern, and recipe availability
filters. Catalog categories start collapsed and matching categories open by default
when you search or filter. **My Ingredients** can restrict results to standard recipes
the player has enough ingredients to make, one recipe at a time. Drag an item onto
**My Ingredients** to add one to its quantity. Use **−** and **+** or type the quantity.
Select an item in the catalog, **Made from**, or **Used in**, then click one or more
station grid slots to place it. You can also drag an item into a slot.
Expand **Crafting grids** to see the stations. Filled grids continue filtering results
when the section is collapsed, and its heading shows how many stations are active.
Drag between slots to move items within or between stations. An occupied destination swaps
the two items. Right-click a filled slot, press Delete while it is focused, or drag
its item onto the station's **×** to remove that ingredient. Click **×** to clear
the whole grid.
Stations use the icon of the catalog item with the same name, or initials
when there is no icon. Empty slots can be filled by other
ingredients, and multiple filled grids match any of their stations. Shaped grids can
shift and mirror, unordered recipes can use inputs in any order, and fixed station
recipes use the positions recorded in the pack. Check the notes for special recipes.
Grid placements and inventory are kept for the current page session.

In edit mode the selected item shows an **Edit** button that opens it in the Catalog form. In edit mode each crafting grid in Recipes has a pencil (✎) button that opens its station. A recipe chooses its station from the **Stations** tab's list (a name and a grid size each) instead of typing one; renaming a station renames it in its recipes, and one with recipes cannot be deleted. The **Categories** tab names and colours the catalog's categories with the same colour picker as areas. Every form in Recipes has a preview beside it: the item as it will look, or the recipe as it will be shown. The **Catalog** tab adds items, with a description and the area where each can be obtained, and uploads icons. The **Areas** tab is the checklist's own Areas form: the same areas serve both sections. The **Recipes** tab
sets the number of ingredient rows and columns (up to 8 each), the item and quantity in
each occupied slot, and the results beside the grid. The whole catalog is listed on the left, folded by category, with a name filter and a category box: click an item to select it, then click slots to place it (or drag it onto a slot). In the ingredient grid, **×** empties the grid, and right click, Delete, or dragging a slot's item onto **×** removes that item; dragging between slots swaps them. The demo ZIP is a separate checklist.

`catalog.json` entries have `id`, `name`, `category`, and optionally `icon` (a small inline PNG), `description` (up to 500 characters, plain text) and `areas` (a list of the checklist's areas where the item can be obtained; an older single `area` name still loads and is saved as a list).
`recipes.json` entries have `id`, `title`, `station`, `cols`, `rows`, `slots` in row order, and
`outputs`. An occupied slot or output has `item` (a catalog ID) and `qty`; empty grid slots
are `null`.
A slot or output may also have `alternatives`: a list of other catalog ids that can stand in for
`item` (distinct, none equal to `item`). A recipe may also have `kind`, how its grid is read:
`shaped` (the pattern may shift and mirror), `unordered` (any order), `station` (the fixed slot
positions) or `special` (a recipe the grid cannot show; the Guess and Pool games leave it out),
and `note`, a short text shown with it. With no `kind` the recipe is a plain grid.

The files may sit in the zip's top level or in a folder. Other files are ignored. The zip
may be up to 5 MB, without a password. The easiest starting set is the example zip, `packs/conkers-bad-fur-day.zip`.

**config.json**

| Field | Meaning |
|---|---|
| `format` | always `1` |
| `game` | name shown at the top |
| `version` | the checklist's own version; you change it, nothing does it for you |
| `saveId` | written into progress files; unique per game |
| `storagePrefix` | 3–40 of `a-z 0-9 _`; unique per game |
| `exportName` | `a-z 0-9 -`; start of exported file names |
| `coloredLines` | optional `true`: the lines under a heading take the area's colour |
| `openCodes`, `unlisted` | optional lists, edited by hand only: codes cards may show openly, and spoilered numbers that need not be in the codes list |

**categories.json**: a list of `key` (lower-case letters), `prefix` (letters, unique),
`tag`, `title`, `color` (`gold`, `blue`, `red`, `purple`, or any `#rrggbb`).

**areas.json**: a list of `name`, with an optional `color` (as for categories), in the order they are
shown. Every card's `area`, and a code's,
must be one of them. A pack without this file gets its areas from its cards.

**gear.json**: a list of `id` (`g_` then `a-z 0-9 _`), `group`, `label`, and optionally
`how` (how to get it, when no card gives it).

**cards.json**: a list of:

| Field | Meaning |
|---|---|
| `id` | its category's prefix and a number, e.g. `k1` |
| `type` | category key |
| `area`, `title` | shown on the card; no spoilers |
| `requiresGear` | card ids or gear ids, all needed; a list inside means any one: `["k1", ["g_b", "g_c"]]` |
| `gives` | optional list of gear ids; only one card may give an item |
| `req`, `desc` | conditions and description |
| `guide` | `http(s)` link |
| `missable` | optional warning |
| `steps` | at least one text |

**codes.json**: a list of `card`, `where` (the code's name), `code` (no `]`), and optionally
`note` and `area` (left out, it is filled in with its card's area).

**credits.json**: a list of `author`, and optionally `authorUrl`, `title` (what they made)
and `url`. Links are `http(s)`.

**history.json**: `{ "retired": [ids], "stepKeys": { "old key": "new key" } }`. The editor
writes it.

### Editing the files by hand
Edit the JSON, check it, then zip the files (in Windows: select them, right-click, *Compress
to ZIP*).

```powershell
node test/check.js path\to\pack-folder
```

Run it with `--snapshot` before you release. After that it reports any step you reword
without adding it to `stepKeys` in `history.json`, with the card's current keys, so no
player loses a tick. The snapshot is saved beside the folder as
`<folder>.step-keys.json`. If you remove a card, add its id to `retired`.

## Under the hood

### Parts of `index.html`
| Block | Holds |
|---|---|
| styles and markup | layout, header, items panel, menus |
| `<script id="data">` | `APP_VERSION` (and `EXAMPLE_PACK`, which is `null`; the tests put a made-up checklist there) |
| `<script id="pack">` | pack checks (`readPack`), zip reading and writing, edit operations (`editPack`); never touches the page |
| `<script id="app">` | the checklist: state, saving, drawing; `usePack` switches packs |
| `<script id="editor">` | the edit forms; every change goes through `editPack`, then `commitPack` |

### Loading a pack
1. `readZip` takes the known `.json` files out of the zip (stored or deflate), with limits
   of 5 MB zipped and 20 MB unpacked.
2. `readPack` copies only known fields, checks their types and shapes, then how they fit
   together. Any error rejects the whole pack.
3. The page rebuilds its lookups, loads this game's progress and redraws.

Because a pack may come from a stranger, ids and colours must match fixed shapes, links
must be web links, and all free text is escaped before it is shown.

### What the browser stores
| Key | Holds |
|---|---|
| `checklist_pack` | the loaded pack and whether it has unexported edits |
| `<prefix>checked`, `substeps`, `gear`, `notes` | progress |
| `<prefix>open_steps`, `inv_open`, `hide_completed`, `ui` | how you like the page |

A step's key is the card id and a short hash of the step's text, so reordering steps keeps
ticks, and rewording is recorded in `history.stepKeys`.

Pages opened from files, or served from the same web address, share this storage; that is
why each game needs its own prefix.

### Versions
`APP_VERSION` is the website's version, shown at the top. `config.version` is a checklist's
version. A progress export records both.

### Tests
Both need [Node.js](https://nodejs.org).

```powershell
node test/check.js
```

```powershell
node test/smoke.js
```

`check.js` checks the page's scripts and a pack (`packs/conkers-bad-fur-day.zip` by default).
`smoke.js` runs the page against a stand-in for the browser and checks behaviour, including
`packs.js` for loading, editing and exporting.
Those run on the made-up cards in `test/fixture.js`; `example.js` checks that the page starts empty, opens the example file on a web host, and that the example opens and draws.

## Path Map

Select the game title or **Back to Cards** to return to the card list and clear the card name from the address.

**Mind Map**, beside **Path Map**, fits the whole overview to the available space. Sections flow left to right according to the requirements for entering them. Fainter arrows show prerequisites for later cards in a section. Select a section to see the individual cards and their prerequisite arrows. Dashed arrows show alternatives. An arrow is not drawn when the requirement is already met through an earlier section (if A leads to B and B to C, there is no extra arrow from A to C); select the arrow into C to see those requirements too. A requirement from a section that is not next in line, or from one further along the map, is not drawn as a long line: a dashed box in the column before the section lists those sections under “Also needs” and joins it with a short arrow. Requirements from outside the section are listed in the card’s **Details**. All Cards works the same way: a link between cards that are not neighbours is not routed around the map; the target card gets a dashed “Also needs” box above it that names the source cards (the first four, then a count), joined by a short arrow that opens the full list of reasons.

Select an arrow to highlight it and see the cards and items behind the connection. When an arrow represents several requirements, the map lists them together. Select the same arrow again to close its explanation.

Use **Fullscreen** in the Mind Map toolbar to give the map the whole screen. **Exit fullscreen** or Escape returns to the page.

Toggle **All Cards** to put every matching card on one canvas with its prerequisite arrows. Search and checklist filters still apply. Toggle it again to return to the section map. Use **Fit map** to see the whole canvas.

Tick cards, open **Steps**, reveal spoilers and edit notes directly on the diagram. Use the mouse wheel to zoom around the pointer, or use **−** and **+** to zoom around the center. Drag the map or swipe to move around. **Fit map** brings the whole diagram into view, and **Back to overview** returns to the branches.

Choose **Path Map** beside **Codes List** to see every card and its current status. Select a title to open its checklist entry. Browser Back returns to the map. Checklist filters do not hide map cards.

Routes that split and rejoin can appear side by side, or stacked on narrow screens. In the example, the fish and mountain routes both follow Sewage Sucks and meet at The Bluff. The map shows the $1,000 toll there. Area tags and optional colored dividing lines follow the checklist settings.

The map omits routine prerequisite text. It shows alternative requirements and items that have no source card. For other conditions the route cannot convey, use the card editor's optional **Path Map note** (`mapNote` in cards.json). Keep it short and spoiler-free.
