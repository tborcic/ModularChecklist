// Runs the page scripts against a minimal fake DOM and checks behaviour. Run: node test/smoke.js
// The checks use the example cards: when you replace them, change the ids and words here too.
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const pageBlock = id => html.match(new RegExp('<script id="' + id + '">([\\s\\S]*?)</script>'))[1];
// the behaviour checks run on the made-up fixture, not on whatever example the page ships with
const fixture = fs.readFileSync(path.join(__dirname, "fixture.js"), "utf8");
const block = id => id !== "data" ? pageBlock(id) : pageBlock(id).slice(0, pageBlock(id).indexOf("const EXAMPLE_PACK")) + fixture;
const defaults = { "type-filter": "all", "area-filter": "all", "status-filter": "all" };
const fakeDom = () => {
  const made = {};
  return id => made[id] || (made[id] = { value: defaults[id] || "", checked: false, innerHTML: "", textContent: "", style: {}, classList: { add() {}, remove() {} }, scrollIntoView() {} });
};
const el = fakeDom();
const store = {};
const ctx = {
  document: { getElementById: el, addEventListener() {}, createElement: () => ({}), body: { appendChild() {} } },
  window: { scrollY: 0, scrollTo() {}, addEventListener() {} },
  history: { replaceState() {}, pushState() {} },
  localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } },
  confirm: () => true, alert() {}, setTimeout: () => 0, clearTimeout() {}
};
vm.createContext(ctx);
// what the browser gives the pack code
Object.assign(ctx, { TextEncoder, TextDecoder, Blob, DecompressionStream, prompt: () => "My Game" });
vm.runInContext(block("data"), ctx);
vm.runInContext(block("pack"), ctx);
vm.runInContext(block("app") + "\n;this.T = { toggleItem, toggleGear, setAllGear, toggleAllSteps, onOwnedOnlyChange, reveal, onSpoilersChange, buildExport, applyImport, state: () => ({ checkedSet, subCheckedSet, ownedGearSet }) };", ctx);
vm.runInContext(block("editor") + "\n;this.E = { ed, editPack, state: () => ({ draft, editMode, currentPack, packDirty }) };", ctx);
const T = ctx.T;
const call = code => vm.runInContext(code, ctx);
const CONFIG = call("CONFIG"), ITEMS = call("ITEMS"), CODES = call("CODES");
const SAVE = CONFIG.saveId, PREFIX = CONFIG.storagePrefix;
const app = () => el("app").innerHTML;
const page = () => app() + el("inventory-grid-container").innerHTML;
const render = () => call("render()");
// a save with nothing ticked; by default every card is listed
const fresh = (extra = {}) => T.applyImport({ app: SAVE, ui: { ownedOnly: false }, ...extra });
const shownIds = () => [...app().matchAll(/id="item-([a-z0-9]+)"/g)].map(m => m[1]);
const headings = () => [...app().matchAll(/class="section-title"[^>]*>\s*<span>([^<]+)</g)].map(m => m[1].replace(/&#39;/g, "'"));
const cardHtml = id => app().split('id="item-' + id + '"')[1].split('id="item-')[0];
const tags = id => cardHtml(id).split('class="item-desc"')[0];

// ---- the game's name comes from the config
assert.strictEqual(el("game-name").textContent, CONFIG.game);
assert(ctx.document.title.startsWith(CONFIG.game), "the tab is named: " + ctx.document.title);

// ---- spoilers
const owned = () => el("owned-only-filter").checked;
const setOwned = on => { el("owned-only-filter").checked = on; T.onOwnedOnlyChange(); };
render();
assert(owned() && !page().includes('id="item-pz1"') && page().includes('id="item-k1"'), "Items I Have On Me starts on");
setOwned(false);
T.toggleAllSteps(true);
assert(page().includes('id="item-pz1"'), "cards render");
assert(!page().includes("4182"), "spoiler is hidden, including in steps and tooltips");
el("search").value = "4182"; render();
assert(!page().includes('id="item-pz1"') && !page().includes("4182"), "search does not look inside spoilers");
el("search").value = ""; render();
T.reveal("pz1", 0);
assert(page().includes("4182"), "clicking reveals the spoiler");
assert(page().includes('class="spoiled"'), "a shown spoiler is a button");
T.reveal("pz1", 0);
assert(!page().includes("4182"), "clicking it again hides it");
el("show-spoilers").checked = true; T.onSpoilersChange();
assert(!page().includes('class="spoiler"'), "the switch reveals everything");
T.reveal("pz1", 0);
assert(!page().includes("4182"), "one can still be hidden with the switch on");
T.reveal("pz1", 0);
assert(page().includes("4182"));
el("show-spoilers").checked = false; T.onSpoilersChange();

// ---- cards and gear
setOwned(true);
assert(!page().includes('id="item-pz1"'), "a card with a missing key is hidden by Items I Have On Me");
setOwned(false);
T.toggleItem("k1");
assert(T.state().ownedGearSet.has("g_boathouse_key"), "ticking a card ticks its gear");
T.toggleGear("g_boathouse_key");
assert(!T.state().checkedSet.has("k1"), "unticking gear unticks its card");

// ---- "any one of these" requirements
fresh();
assert(tags("pz2").includes("Missing 2"), "two things missing");
T.toggleGear("g_crank");
assert(tags("pz2").includes("Missing 1"), "either of the two will do");

// ---- export and import
fresh();
T.toggleItem("k1");
const save = JSON.parse(JSON.stringify(T.buildExport()));
assert.strictEqual(save.app, SAVE);
assert.strictEqual(save.version, call("APP_VERSION"));
T.toggleItem("k1"); T.applyImport(save);
assert(T.state().checkedSet.has("k1"), "import restores ticks");
assert.throws(() => T.applyImport({ app: "other-checklist", checked: [] }), "another game's save is refused");
assert(T.state().checkedSet.has("k1"), "a refused import changes nothing");
assert(Object.keys(store).length && Object.keys(store).every(k => k.startsWith(PREFIX)), "every key has the prefix: " + Object.keys(store));

// ---- ticking a card ticks what it needed, all the way down
const ticked = () => [...T.state().checkedSet].sort();
fresh();
T.toggleItem("tk3"); // needs the annex key, whose card needs the lamp key, and so on back to the start
assert.deepStrictEqual(ticked(), ["k1", "k2", "k3", "pz1", "t1", "tk3"], "the whole chain: " + ticked());
for (const g of ["g_annex_key", "g_lamp_key", "g_crank", "g_locker_open", "g_boathouse_key", "g_token10"])
  assert(T.state().ownedGearSet.has(g), "its items are collected: " + g);
assert.deepStrictEqual([...T.state().checkedSet].pop(), "tk3", "the card itself is the newest");
assert(/Also ticked what it needed: 5 cards/.test(el("toast").innerHTML), el("toast").innerHTML);
call("undoComplete()");
assert.deepStrictEqual([ticked(), T.state().ownedGearSet.size], [[], 0], "Undo takes all of it back");
// unticking does not take requirements away again
T.toggleItem("tk3"); T.toggleItem("tk3");
assert.deepStrictEqual(ticked(), ["k1", "k2", "k3", "pz1", "t1"], "what you did stays done");
// required cards, an item with no card, and "any one of"
fresh();
T.toggleItem("q1");
assert(["tk1", "tk2", "tk3"].every(id => T.state().checkedSet.has(id)), "required cards are ticked");
fresh();
T.toggleItem("pz2"); // needs the lamp key, and the lantern or the crank
assert(T.state().checkedSet.has("k2") && !T.state().ownedGearSet.has("g_lantern"), "which of the two was used is not guessed");
// collecting an item ticks its card, with what that needed
fresh();
T.toggleGear("g_crank");
assert.deepStrictEqual(ticked(), ["k1", "pz1", "t1"]);
// finishing every step ticks the requirements too
fresh();
call("ITEM_BY_ID.pz1.steps.map((_, n) => stepKey(ITEM_BY_ID.pz1, n))").forEach(k => call("toggleSubStep")(k, "pz1"));
assert.deepStrictEqual(ticked(), ["k1", "pz1"]);
// a save is taken as it is
fresh({ checked: ["tk3"] });
assert.deepStrictEqual(ticked(), ["tk3"]);

// ---- old saves
fresh({ checked: ["zz1", "k1"] });
assert.deepStrictEqual([...T.state().checkedSet], ["k1"], "removed cards are dropped from old saves");
fresh({ checked: ["pz1"] });
assert(T.state().ownedGearSet.has("g_locker_open"), "an old tick gets its new item without re-ticking");
const nowKey = call("stepKey(ITEM_BY_ID.k2, 0)");
call("LEGACY_STEP_KEYS")["k2~oldwording"] = nowKey;
fresh({ substeps: ["k2~oldwording", "k2~unknown1"] });
assert(T.state().subCheckedSet.has(nowKey), "a reworded step stays ticked");
assert(T.state().subCheckedSet.has("k2~unknown1"), "a tick this version does not know is kept");
delete call("LEGACY_STEP_KEYS")["k2~oldwording"];

// ---- importing never switches spoilers on
el("show-spoilers").checked = false; T.onSpoilersChange();
T.applyImport({ app: SAVE, ui: { spoilers: true, ownedOnly: false } });
assert(app().includes('class="spoiler"') && !app().includes('class="spoiled"'), "import keeps your spoiler setting");

// ---- no card is listed above a card it needs from the same section
fresh();
const misplaced = () => call(`(() => {
  const out = [];
  for (const section of document.getElementById("app").innerHTML.split('class="section-title"').slice(1)) {
    const shown = [...section.matchAll(/id="item-([a-z0-9]+)"/g)].map(m => m[1]);
    shown.forEach((cardId, n) => (ITEM_BY_ID[cardId].requiresGear || []).flat().forEach(g => {
      if (shown.indexOf(GEAR_TO_CARD[g]) > n) out.push(cardId + " above " + GEAR_TO_CARD[g]);
    }));
  }
  return out.join(", ");
})()`);
assert.strictEqual(misplaced(), "", "listed above a prerequisite");
assert(shownIds().indexOf("t1") < shownIds().indexOf("k2"), "the crank comes before the key that needs it");

// ---- areas follow the data, except those the config moves
assert.deepStrictEqual(headings(), ["Example Harbour", "Example Annex", "Example Lighthouse"], "the annex is listed after the harbour");

// ---- Items I Have On Me is remembered; a save from before it was stored starts with it on
setOwned(false);
assert.strictEqual(T.buildExport().ui.ownedOnly, false, "the choice is saved");
T.applyImport({ app: SAVE });
assert(owned(), "an older save starts with it on");

// ---- completed cards can be listed in the order they were ticked, latest first
T.applyImport({ app: SAVE });
for (const cardId of ["tk1", "k1", "pz1", "t1"]) T.toggleItem(cardId);
el("status-filter").value = "history"; render();
assert.deepStrictEqual(shownIds(), ["t1", "pz1", "k1", "tk1"], "latest first: " + shownIds());
assert(app().includes("Completed, newest first"), "one list with its own heading");
T.applyImport(JSON.parse(JSON.stringify(T.buildExport())));
assert.deepStrictEqual(shownIds(), ["t1", "pz1", "k1", "tk1"], "the order survives a save and load");
T.toggleItem("k1");
assert.deepStrictEqual(shownIds(), ["t1", "pz1", "tk1"], "done cards stay listed when a requirement is unticked");
T.toggleItem("tk1"); T.toggleItem("tk1");
assert.strictEqual(shownIds()[0], "tk1", "ticking again moves a card to the top");
T.applyImport({ app: SAVE });
assert(app().includes("Nothing completed yet"), "empty history says so");
el("status-filter").value = "all"; render();

// ---- ticking a card brings its section's heading to the top of the screen
const scrolled = [];
const ITEM = id => call("ITEM_BY_ID")[id];
const sectionOf = name => call("sectionId")(name);
[...new Set(ITEMS.map(i => i.area))].forEach(name => { el(sectionOf(name)).scrollIntoView = o => scrolled.push([name, o.block]); });
fresh();
T.toggleItem("k1");
assert.deepStrictEqual(scrolled, [[ITEM("k1").area, "start"]], "ticking shows the card's section: " + JSON.stringify(scrolled));
assert(app().includes('id="' + sectionOf(ITEM("k1").area) + '"'), "the heading carries the id");
scrolled.length = 0; T.toggleItem("k1");
assert.strictEqual(scrolled.length, 0, "unticking leaves the page where it is");

// ---- ticking every step counts as ticking the card
call("ITEM_BY_ID.pz1.steps.map((_, n) => stepKey(ITEM_BY_ID.pz1, n))").forEach(k => call("toggleSubStep")(k, "pz1"));
assert(T.state().checkedSet.has("pz1"), "the card is ticked");
assert.deepStrictEqual(scrolled, [[ITEM("pz1").area, "start"]], "the last step shows the section once: " + JSON.stringify(scrolled));

// ---- ticking cards never moves a section up or down the page
fresh();
const was = headings();
assert(was.length > 2, "headings found: " + was.length);
for (const cardId of ["k1", "k2", "k3"]) { T.toggleItem(cardId); assert.deepStrictEqual(headings(), was, "order changed after ticking " + cardId); }

// ---- when the last card of a section is ticked away, the section that followed it is shown
fresh();
const [first, second] = headings();
const inFirst = ITEMS.filter(i => i.area === first).map(i => i.id);
inFirst.slice(0, -1).forEach(id => { if (!T.state().checkedSet.has(id)) T.toggleItem(id); });
scrolled.length = 0; T.toggleItem(inFirst[inFirst.length - 1]);
assert(!headings().includes(first), "the finished section is gone");
assert.deepStrictEqual(scrolled, [[second, "start"]], "the next one is shown: " + JSON.stringify(scrolled));

// ---- another run of the page, with its own DOM and storage
const run = ({ phone, hash, storage, extraData = "" }) => {
  const get = fakeDom(), heard = {};
  const other = vm.createContext({ ...ctx, document: { ...ctx.document, getElementById: get },
    location: { hash: hash || "" },
    window: { ...ctx.window, matchMedia: () => ({ matches: Boolean(phone) }), addEventListener: (n, f) => { heard[n] = f; } },
    localStorage: { getItem: k => (k in storage ? storage[k] : null), setItem: (k, v) => { storage[k] = v; } } });
  vm.runInContext(block("data") + "\n" + extraData, other);
  vm.runInContext(block("pack"), other);
  vm.runInContext(block("app") + "\n;this.api = { toggleItem, applyImport, buildExport, toggleInventoryPanel, toggleUnlocks, render };", other);
  return { get, heard, api: other.api };
};

// ---- the items panel starts closed on every screen, even if it was left open
const INV = PREFIX + "inv_open";
for (const phone of [true, false]) for (const saved of ["true", "false", null]) {
  const t = run({ phone, storage: saved === null ? {} : { [INV]: saved } });
  const shown = () => t.get("inventory-panel").style.display;
  assert.strictEqual(shown(), "none", "closed at start: " + phone + " " + saved);
  t.api.toggleInventoryPanel();
  assert.strictEqual(shown(), "block", "the button opens it");
  t.api.toggleItem("k1");
  assert.strictEqual(shown(), "block", "and it stays open while you use the page");
  t.api.toggleInventoryPanel();
  assert.strictEqual(shown(), "none", "the button closes it");
}

// before any script runs, the markup itself must not show it
assert(/<section class="inventory-panel" id="inventory-panel"[^>]*style="display:none"/.test(html), "hidden in the markup");

// ---- an import does not open the panel
{
  const t = run({ storage: {} });
  t.api.applyImport({ app: SAVE, invOpen: true });
  assert.strictEqual(t.get("inventory-panel").style.display, "none");
}

// ---- Unlocks start fully collapsed, and stay open through a redraw once opened
// (the examples are too few for one, so extra cards are added for this check)
const many = run({ storage: {}, extraData:
  'for (let n = 101; n <= 120; n++) EXAMPLE_PACK.cards.push({ ...EXAMPLE_PACK.cards[0], gives: [], id: "k" + n, title: "Extra " + n, requiresGear: ["g_boathouse_key"] });' });
many.api.applyImport({ app: SAVE, ui: { ownedOnly: false } });
const unlockChips = () => {
  const card = many.get("app").innerHTML.split('id="item-k1"')[1].split('class="item-meta"')[0];
  return (card.split(/>Unlocks \(\d+\)<\/button>/)[1].match(/class="link-chip/g) || []).length;
};
assert.equal(unlockChips(), 0, "a long unlock list is fully collapsed");
assert(/>Unlocks \(21\)<\/button>/.test(many.get("app").innerHTML), "the button says how many are hidden");
many.api.toggleUnlocks("k1");
assert(unlockChips() > 20, "opening shows them all");
many.api.render();
assert(unlockChips() > 20, "it stays open after a redraw");
many.api.toggleUnlocks("k1");
assert.equal(unlockChips(), 0, "it collapses again");

// ---- Hide Steps works while searching, and a new search opens the steps again
fresh();
assert.match(call("renderCard(ITEM_BY_ID.k1, '')"), /aria-expanded="false" onclick="toggleUnlocks\('k1'\)">Unlocks \(1\)/);
assert.doesNotMatch(call("renderCard({...ITEM_BY_ID.t1, requiresGear:['k1']}, '')"), /How to get/);
assert.match(call("renderCard({...ITEM_BY_ID.t1, requiresGear:['g_lantern']}, '')"), /How to get/);
assert.deepStrictEqual(Array.from(call("sortItems([ITEM_BY_ID.k2,ITEM_BY_ID.k1]).map(i => i.id)")),
  ["k1","k2"], "prerequisite order still follows the chain when intermediate cards are filtered out");
const stepsShown = id => cardHtml(id).includes('class="sub-checklist open"');
const press = id => call("toggleStepsPanel")(id);
el("search").value = "locker"; render();
assert(stepsShown("pz1"), "a search opens the steps");
press("pz1");
assert(!stepsShown("pz1"), "Hide Steps hides them");
assert.strictEqual(T.buildExport().openSteps.length, 0, "without touching what is saved");
press("pz1");
assert(stepsShown("pz1"), "and Steps shows them again");
press("pz1");
assert(!stepsShown("pz1"), "closed again");
el("search").value = "radio"; render();
assert(stepsShown("pz1"), "a new search starts open");
T.toggleAllSteps(false);
assert(!stepsShown("pz1"), "Collapse All works during a search");
el("search").value = ""; render();

// ---- the Steps button carries no "done so far" count
T.applyImport({ app: SAVE });
const labels = [...app().matchAll(/class="toggle-steps-btn" onclick="toggleStepsPanel[^>]*>([^<]*)</g)].map(m => m[1]);
assert(labels.length > 0, "steps buttons found");
assert(labels.every(l => l === "Steps" || l === "Hide Steps"), "no count on the button: " + labels[0]);

// ---- Codes List: one short list of every code, still hidden until asked for
const toggleCodes = () => call("toggleCodesView()");
const codesShown = () => app().includes('class="code-row');
const codesOn = on => { if (codesShown() !== on) toggleCodes(); };
const rows = () => (app().match(/class="code-row/g) || []).length;
T.applyImport({ app: SAVE });
// The button closes the items panel if it is open, and says how to get back
if (el("inventory-panel").style.display === "none") call("toggleInventoryPanel()");
codesOn(true);
assert.strictEqual(el("inventory-panel").style.display, "none", "pressing it closes the items panel");
assert.strictEqual(el("codes-view").textContent, "Back to Cards");
codesOn(false);
assert.strictEqual(el("codes-view").textContent, "Codes List");
assert.strictEqual(el("inventory-panel").style.display, "block", "going back shows the panel as you left it");
assert.strictEqual(store[INV], "true", "the codes list does not change your saved choice");
codesOn(true);
call("toggleInventoryPanel()");
assert.strictEqual(el("inventory-panel").style.display, "block", "the panel can still be opened among the codes");
call("toggleInventoryPanel()");
assert.strictEqual(el("inventory-panel").style.display, "none");
codesOn(false);
assert.strictEqual(store[INV], "true", "and that is not saved either");
codesOn(true);
assert.strictEqual(rows(), CODES.length, "every code has a row, whatever you own: " + rows());
assert(!app().includes("4182") && !app().includes("5550142"), "codes start hidden");
assert(!app().includes('id="item-'), "no cards in this view");
T.reveal("code-pz1", 1);
assert(app().includes("LEFT, LEFT, RIGHT") && !app().includes("4182"), "one code at a time");
el("show-spoilers").checked = true; T.onSpoilersChange();
assert(app().includes("5550142") && !app().includes('class="spoiler"'), "Show Spoilers shows them all");
el("show-spoilers").checked = false; T.onSpoilersChange();
el("area-filter").value = "Example Harbour"; render();
assert.strictEqual(rows(), CODES.filter(c => ITEM(c.card).area === "Example Harbour").length, "the area filter works: a code is in its card's area");
el("area-filter").value = "all";
el("search").value = "4182"; render();
assert.strictEqual(rows(), 0, "search never confirms a code");
el("search").value = "telephone"; render();
assert.strictEqual(rows(), 1, "search finds by place");
el("search").value = "";
T.toggleItem("pz1"); render();
assert(app().includes('class="code-row done'), "a done card's code is marked");
call('jumpTo("pz2")');
assert(!codesShown() && app().includes('id="item-pz2"'), "opening a card leaves the list");
codesOn(false);

// ---- header: only the everyday controls are always on screen
// the header is built by the page, in this order, so it is read back from what was built
const head = ["top-bar", "main-controls", "recipe-filter-bar", "checklist-checks"].map(id => el(id).innerHTML).join(" ") +
  ' <div id="filter-panel"><div id="stats"></div>' + el("filter-controls").innerHTML + el("edit-bar").innerHTML;
const panelAt = head.indexOf('id="filter-panel"'), menuAt = head.indexOf('class="menu-list"');
assert(panelAt > 0 && menuAt > 0, "a filter panel and a menu exist");
for (const part of ['id="search"', 'id="codes-view"', 'id="owned-only-filter"', 'id="hide-completed-filter"', 'id="show-spoilers"', "toggleInventoryPanel()"])
  assert(head.indexOf(part) > 0 && head.indexOf(part) < panelAt, part + " stays visible");
for (const part of ['id="stats"', 'id="type-filter"', 'id="area-filter"', 'id="status-filter"', 'id="sort-mode"', 'id="group-mode"'])
  assert(head.indexOf(part) > panelAt, part + " is behind Filters");
for (const part of ["toggleAllSteps(true)", "toggleAllSteps(false)", "exportProgress()", "import-file", "resetProgress()"])
  assert(head.indexOf(part) > menuAt && head.indexOf(part) < panelAt, part + " is in the menu");
T.applyImport({ app: SAVE });
assert.strictEqual(el("filter-panel").style.display, "none", "filters start closed");
call("toggleFilters()");
assert.strictEqual(el("filter-panel").style.display, "block");
call("toggleFilters()");
assert.strictEqual(el("filters-btn").textContent, "Filters");
el("area-filter").value = "Example Annex"; el("status-filter").value = "unchecked"; render();
assert.strictEqual(el("filters-btn").textContent, "Filters (2)", "a closed panel still says it is filtering");
el("area-filter").value = "all"; el("status-filter").value = "all"; render();
assert(el("total-count").textContent.startsWith("0 / "), "the total stays visible: " + el("total-count").textContent);

const editAt = head.indexOf('id="edit-button"');
assert(editAt > menuAt && editAt < panelAt, "an Edit button follows More");
assert(/id="edit-button"[^>]*onclick="ed\.toggle\(\)"/.test(head) && !head.includes('id="edit-menu"'), "one click opens edit mode, with no menu around it");
const packAt = head.indexOf('id="pack-menu"');
assert(packAt > editAt && packAt < panelAt, "the Pack menu follows the Edit button");
for (const part of ["pack-file", "exportChecklist()", "startNewChecklist()", "backToExample()"])
  assert(head.indexOf(part, packAt) > packAt && head.indexOf(part, packAt) < panelAt && !head.slice(menuAt, packAt).includes(part + '"'), part + " is in the Pack menu");

const skeleton = html.slice(html.indexOf("<header>"), html.indexOf("</header>"));
assert(skeleton.indexOf('id="edit-bar"') > skeleton.indexOf('id="filter-panel"'), "the edit bar is in the header, under the filters");
assert(!html.slice(html.indexOf("</header>"), html.indexOf('<script id="data">')).includes('id="edit-bar"'), "and nowhere else");

// ---- the pop-up is one sentence with Undo beside it
T.toggleItem("k1");
assert(el("toast").innerHTML.startsWith("<span>Marked "), "the sentence is one piece");
T.toggleItem("k1");

// ---- search finds cards you cannot do yet, and marks them
el("search").value = "telephone"; render();
assert(shownIds().includes("q1"), "search includes unavailable cards: " + shownIds());
assert(tags("q1").includes("Missing "), "and says what is missing");
el("search").value = ""; render();
assert(!app().includes('id="item-q1"'), "without a search they stay hidden");

// ---- floating Search and Codes after scrolling
const quick = [];
el("quick-bar").classList = { add: c => quick.push("+" + c), remove: c => quick.push("-" + c) };
ctx.window.scrollY = 900; call("onQuickScroll()");
ctx.window.scrollY = 0; call("onQuickScroll()");
assert.deepStrictEqual(quick, ["+show", "-show"], "shown only once you have scrolled");
toggleCodes();
assert.strictEqual(el("quick-codes").textContent, "Cards");
toggleCodes();
assert.strictEqual(el("quick-codes").textContent, "Codes");

// ---- items panel: closed groups with counts, and a search
const inv = () => el("inventory-grid-container").innerHTML;
const openGrids = () => (inv().match(/class="inv-grid"(?! hidden)/g) || []).length;
const groupCount = (inv().match(/class="inv-group-title"/g) || []).length;
assert(groupCount > 1 && openGrids() === 0, "groups start closed: " + openGrids() + " of " + groupCount);
assert(/class="inv-group-title"[^>]*>[^<]+<span[^>]*>0 \/ \d+/.test(inv()), "each group shows its count");
call('toggleInvGroup("Tokens")');
assert.strictEqual(openGrids(), 1, "a group opens");
call('toggleInvGroup("Tokens")');
el("inv-search").value = "boathouse key"; call("renderInventory()");
assert(openGrids() === 1 && inv().includes("Boathouse Key") && !inv().includes("Winch Crank"), "search narrows and opens");
el("inv-search").value = "zzzz"; call("renderInventory()");
assert(inv().includes("No items match"));
el("inv-search").value = ""; call("renderInventory()");

// ---- each group of the items panel is in A to Z order, numbers read as numbers
const grids = inv().split('class="inv-group-title"').slice(1)
  .map(g => [...g.matchAll(/class="inv-label">([^<]*)</g)].map(m => m[1].replace(/&quot;/g, '"').replace(/&amp;/g, "&")));
assert(grids.length > 1 && grids.every(g => g.length), "groups found");
for (const names of grids) {
  const sorted = [...names].sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  assert.deepStrictEqual(names, sorted, "A to Z, but starts " + names.slice(0, 3).join(" | "));
}
const tokenNames = grids.find(g => g.includes("Token 1"));
assert(tokenNames.indexOf("Token 2") < tokenNames.indexOf("Token 10"), "2 comes before 10");

// ---- no tags that only repeat the heading or the filter
T.applyImport({ app: SAVE });
assert(!tags("k1").includes('class="tag day"') && tags("k1").includes('class="tag type-key '), "no area tag under its area heading");
assert(!tags("k1").includes("Ready"), "no Ready tag when only ready cards are listed");
setOwned(false);
assert(tags("k1").includes("Ready"), "Ready is shown when unready cards are listed too");
setOwned(true);
el("group-mode").value = "type"; call("onGroupChange()");
assert(tags("k1").includes('class="tag day"') && !tags("k1").includes('class="tag type-key '), "grouped by category: area tag instead");
el("group-mode").value = "area"; call("onGroupChange()");

// ---- every link inside the page is a real link, so middle click opens it in a new tab
fresh();
T.toggleAllSteps(true);
el("inv-search").value = ""; render();
const jumps = text => [...text.matchAll(/<(\w+)[^<>]*?(?:jumpTo|openLink)\([^<>]*>/g)];
const slugOf = id => call("cardSlug")(id);
const checkLinks = (where, text) => {
  const found = jumps(text);
  assert(found.length > 0, where + ": links found");
  for (const m of found) {
    assert.strictEqual(m[1], "a", where + " is not a link: " + m[0]);
    const target = m[0].match(/openLink\(event, ?'([a-z0-9]+)'\)/);
    assert(target && m[0].includes('href="#' + slugOf(target[1]) + '"'), where + " has no address: " + m[0]);
  }
};
checkLinks("cards and items", page());
assert(cardHtml("pz1").includes('class="step-link"'), "a step links to another card");
toggleCodes();
checkLinks("codes list", app());
toggleCodes();

// a plain click stays on the page; middle, Ctrl and Shift clicks are left to the browser
const click = extra => {
  const e = { button: 0, prevented: false, preventDefault() { this.prevented = true; }, stopPropagation() {}, ...extra };
  el("app").innerHTML = "";
  call("openLink")(e, "q1");
  return [e.prevented, app().includes('id="item-q1"')];
};
T.applyImport({ app: SAVE });
assert.deepStrictEqual(click({}), [true, true], "left click jumps");
for (const extra of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { button: 1 }]) {
  T.applyImport({ app: SAVE });
  assert.deepStrictEqual(click(extra), [false, false], "left to the browser: " + JSON.stringify(extra));
}

// ---- the new tab opens on that card, and the two tabs share ticks
const tab = (hash, storage) => run({ hash, storage });
assert(tab("#the-night-caller", {}).get("app").innerHTML.includes('id="item-q1"'), "the address opens its card, even one you cannot do yet");
for (const bad of ["#nothing", "#__proto__", ""]) tab(bad, {});
const shared = {};
const one = tab("", shared), two = tab("", shared);
two.api.toggleItem("k1");
one.heard.storage({ key: PREFIX + "checked" });
one.api.toggleItem("tk1");
assert.deepStrictEqual(Array.from(one.api.buildExport().checked).sort(), ["k1", "tk1"], "a tick made in the other tab is not lost");

// ---- the address carries the card's full name, and a new tab keeps that card highlighted
const nameOf = call("cardSlug");
assert.strictEqual(nameOf("k2"), "keepers-lamp-key", "apostrophes are dropped");
assert.strictEqual(nameOf("tk1"), "token-1-pier");
const allSlugs = Array.from(call("ITEMS.map(i => cardSlug(i.id))"));
assert.strictEqual(new Set(allSlugs).size, allSlugs.length, "no two cards share an address");
const opened = (hash, id) => (tab(hash, {}).get("app").innerHTML.match(new RegExp('class="item ([^"]*)" id="item-' + id + '"')) || [])[1];
assert((opened("#the-night-caller", "q1") || "").includes("target"), "opened by name and highlighted");
assert((opened("#q1", "q1") || "").includes("target"), "a short link works too");
const kept = tab("#the-night-caller", {});
kept.api.toggleItem("k1");
assert(/class="item [^"]*target[^"]*" id="item-q1"/.test(kept.get("app").innerHTML), "the highlight survives a redraw");
assert(!/class="item [^"]*target/.test(tab("", {}).get("app").innerHTML), "nothing is highlighted on a normal visit");
const pushed = [];
ctx.history.pushState = (state, title, url) => pushed.push(url);
call('jumpTo("k2")');
assert.deepStrictEqual(pushed, ["#keepers-lamp-key"], "a jump on the page names the card too");

Promise.resolve(require("./example.js")(pageBlock))
  .then(() => require("./packs.js")({ ctx, el, store, call, T, E: ctx.E, run, html })).then(() => console.log("OK smoke"))
  .catch(e => { console.error(e); process.exit(1); });
