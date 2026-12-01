// Pack and editing checks, run by smoke.js.
const assert = require("assert");
const zlib = require("zlib");

module.exports = async function ({ ctx, el, store, call, T, E, run, html }) {
  const app = () => el("app").innerHTML;
  const example = () => call("copy(EXAMPLE_PACK)");
  const read = pack => call("readPack")(pack);
  const pack = () => E.state().currentPack;
  const plain = v => JSON.parse(JSON.stringify(v));
  const bytes = files => call("writeZip")(files);
  const filesOf = p => Object.fromEntries(call("PACK_FILES").map(n => [n + ".json", JSON.stringify(p[n])]));
  const load = b => call("loadPackBytes")(b);
  const use = p => call("replacePack")(read(p).pack);
  let asked = [];
  ctx.confirm = text => { asked.push(text); return true; };

  // ---- the example passes its own checks
  const first = read(example());
  assert.deepStrictEqual(plain([first.errors, first.warnings]), [[], []]);
  const normalCards = app();
  call("toggleMindView()");
  assert.match(app(), /class="mind-root"/);
  assert.match(app(), /class="mind-node"/);
  const visibleCards = html => Array.from(html.matchAll(/id="item-([^"]+)"/g), m => m[1]);
  assert.deepStrictEqual(visibleCards(app()), []);
  call("toggleMindAllCards()");
  assert.match(app(), /id="mind-all-cards" aria-pressed="true"/);
  assert.deepStrictEqual(visibleCards(app()).sort(), visibleCards(normalCards).sort());
  assert.doesNotMatch(app(), /class="mind-node"/);
  assert.match(app(), /data-mind-area="Example Harbour"/);
  const hiddenLinks = plain(call(`(() => {
    const before = checkedSet;
    try {
      checkedSet = new Set(["pz1"]);
      const bridged = mindGraph(["k1","t1"],true).edges;
      checkedSet.add("k1");
      const completed = mindGraph(["t1"],true).edges;
      return {bridged,completed};
    } finally { checkedSet = before; }
  })()`));
  assert.deepStrictEqual(hiddenLinks.bridged, [{from:"k1",to:"t1",via:["pz1"],optional:false}]);
  assert.equal(hiddenLinks.completed[0].completed, true);
  assert.equal(hiddenLinks.completed[0].reasons[0].from, "pz1");
  assert.equal(call(`nearbyMindLane(115,485,100,140,[
    {x:200,y:60,w:200,h:80}, {x:600,y:40,w:100,h:700}
  ],[],40)`), 152, "a tall card outside the link does not send its lane down");
  assert.equal(app().match(/all-cards-title"><span>All Cards<\/span><span class="section-count">([^<]+)/)?.[1],
    el("total-count").textContent, "the map and header show the same completion count");
  el("search").value = "no cards match this query";
  call("render()");
  assert.match(app(), /No matching cards found/);
  assert.match(app(), /id="mind-all-cards" aria-pressed="true"/);
  el("search").value = "";
  call("toggleMindAllCards()");
  assert.match(app(), /class="mind-node"/);
  call("focusMindGroup(shownSections[0])");
  assert.match(app(), /Back to overview/);
  assert.match(app(), /Fit map/);
  assert.equal(call("mindZoom"), 0, "section opens fitted");
  assert.match(app(), /class="mind-section"/);
  assert.match(app(), /<details data-mind-details=/);
  const graph = call("mindGraph(['pz1','k1','q1'])");
  assert(graph.edges.some(({from, to, optional}) => from === "k1" && to === "pz1" && !optional));
  assert(graph.levels.get("k1") < graph.levels.get("pz1"));
  const visibleId = visibleCards(app())[0];
  assert(visibleCards(normalCards).includes(visibleId));
  call("toggleItem")(visibleId);
  assert(call("checkedSet").has(visibleId));
  call("undoComplete()");
  const replaceAddress = ctx.history.replaceState;
  const baseAddress = "file:///checklist/index.html?example=1";
  ctx.location = { href: baseAddress + "#boathouse-key", hash: "#boathouse-key" };
  ctx.history.replaceState = (state, title, url) => { ctx.location.href = url; ctx.location.hash = ""; };
  call("returnToCards(true)");
  assert.equal(ctx.location.href, baseAddress);
  assert.equal(call("mindView"), false);
  ctx.history.replaceState = replaceAddress;
  delete ctx.location;
  assert.doesNotMatch(app(), /class="mind-root"/);
  call("toggleMapView()");
  assert.match(app(), /Main route/);
  assert.match(app(), /Any one of/);
  assert.match(app(), /Boathouse Key/);
  assert.equal((app().match(/data-path-card=/g) || []).length, first.pack.cards.length);
  call("jumpTo('k1')");
  assert.equal(call("mapView"), false);
  const graphFixture = plain(first.pack);
  const graphCard = (id, title, requiresGear) => ({
    ...graphFixture.cards[0], id, title, requiresGear, gives: []
  });
  graphFixture.cards = [graphCard("k1", "<Start>", []), graphCard("k2", "Middle", ["k1"]),
    graphCard("k3", "End", ["k1", "k2"])];
  call("setPack")(graphFixture);
  assert.deepStrictEqual(plain(call("pathMap()[0].nodes.map(n => n.parents.map(p => p.card.id))")), [[], ["k1"], ["k2"]]);
  assert.match(call("renderMap()"), /&lt;Start&gt;/);
  call("checkedSet.add('k1')");
  assert.match(call("renderMap()"), /data-path-card="k1"[^]*?tag ready">Done/);
  assert.doesNotMatch(call("renderMap()"), /<details/);
  graphFixture.cards[0].requiresGear = ["k3"];
  call("setPack")(graphFixture);
  assert.equal((call("renderMap()").match(/data-path-card=/g) || []).length, 3);
  graphFixture.cards = [graphCard("k1", "Start", []), graphCard("k2", "West", ["k1"]),
    graphCard("k3", "East", ["k1"]), graphCard("k4", "Meeting point", ["k2","k3"])];
  call("setPack")(graphFixture);
  const fork = call("renderMap()");
  assert.match(fork, /Either route first/);
  assert.match(fork, /Routes rejoin at/);
  assert.equal((fork.match(/data-path-card=/g) || []).length, 4);
  graphFixture.cards[3].requiresGear = [["k2","k3"]];
  call("setPack")(graphFixture);
  assert.doesNotMatch(call("renderMap()"), /Either route first/);
  call("usePack")(first.pack);

  // ---- zip: what is exported loads again unchanged
  const zip = call("packToZip")(first.pack);
  assert.deepStrictEqual(plain(await call("readZip")(zip)), plain(first.pack), "round trip");

  // ---- a zip as Windows makes it: compressed, inside a folder, with a byte order mark
  const deflated = files => {
    const parts = [], central = [];
    let offset = 0;
    for (const [name, text] of Object.entries(files)) {
      const n = Buffer.from(name), raw = Buffer.from(text), data = zlib.deflateRawSync(raw);
      const local = Buffer.alloc(30), entry = Buffer.alloc(46);
      local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(8, 8); local.writeUInt32LE(data.length, 18); local.writeUInt32LE(raw.length, 22); local.writeUInt16LE(n.length, 26);
      entry.writeUInt32LE(0x02014b50, 0); entry.writeUInt16LE(8, 10); entry.writeUInt32LE(data.length, 20); entry.writeUInt32LE(raw.length, 24); entry.writeUInt16LE(n.length, 28); entry.writeUInt32LE(offset, 42);
      parts.push(local, n, data); central.push(entry, n);
      offset += 30 + n.length + data.length;
    }
    const end = Buffer.alloc(22), dir = Buffer.concat(central);
    end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(Object.keys(files).length, 10); end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(offset, 16);
    return new Uint8Array(Buffer.concat([...parts, dir, end]));
  };
  const other = plain(first.pack);
  Object.assign(other.config, { game: "Other Game", saveId: "other-checklist", storagePrefix: "other_game_", exportName: "other" });
  const folder = Object.fromEntries(Object.entries(filesOf(other)).map(([n, t]) => ["my pack/" + n, "﻿" + t]));
  assert.strictEqual((await call("readZip")(deflated(folder))).config.game, "Other Game");

  // ---- loading a pack switches the page, and each game keeps its own ticks
  use(example());
  T.applyImport({ app: "example-game-checklist", ui: { ownedOnly: false } });
  T.toggleItem("k1");
  assert(await load(deflated(folder)));
  assert.strictEqual(el("game-name").textContent, "Other Game");
  assert.strictEqual(T.state().checkedSet.size, 0, "the other game starts empty");
  assert.strictEqual(JSON.parse(store.checklist_pack).pack.config.game, "Other Game", "kept for the next visit");
  assert.strictEqual(T.buildExport().app, "other-checklist");
  use(example());
  assert(T.state().checkedSet.has("k1"), "the first game's ticks are still there");

  // ---- a bad zip changes nothing and says why
  const refused = async (b, why) => {
    const before = store.checklist_pack;
    await assert.rejects(() => load(b), why);
    assert.strictEqual(store.checklist_pack, before, "nothing changed");
  };
  await refused(new Uint8Array([1, 2, 3]), /not a zip/);
  await refused(bytes({ "config.json": "{}" }), /Not in the zip/);
  await refused(bytes({ ...filesOf(other), "cards.json": "[{" }), /cards\.json/);
  await refused(new Uint8Array(5 * 1024 * 1024 + 1), /larger than 5 MB/);
  await refused(deflated({ ...filesOf(other), "codes.json": " ".repeat(21 * 1024 * 1024) }), /more than is allowed/);

  // ---- hostile values: refused where they could act, shown as text where they are free text
  const bad = change => { const p = example(); change(p); return read(p); };
  for (const [what, change] of [
    ["card id", p => { p.cards[0].id = "k1');alert(1)//"; }],
    ["gear id", p => { p.gear[0].id = "g_x\"><img>"; }],
    ["category key", p => { p.categories[0].key = "a b"; }],
    ["colour", p => { p.categories[0].color = "x\" onclick=\"y"; }],
    ["script link", p => { p.cards[0].guide = "javascript:alert(1)"; }],
    ["storage prefix", p => { p.config.storagePrefix = "checklist_pack"; }]
  ]) assert(!bad(change).pack, "refused: " + what);
  const loud = example();
  loud.cards[0].title = loud.cards[0].area = "<img src=x onerror=alert(1)>";
  loud.gear[0].group = "__proto__";
  loud.categories[1].tag = loud.categories[1].title = "<b>tag</b>";
  loud.config.areaAfter = {};
  use(loud);
  T.applyImport({ app: loud.config.saveId, ui: { ownedOnly: false } });
  T.toggleAllSteps(true);
  const everything = app() + el("inventory-grid-container").innerHTML + el("stats").innerHTML + el("type-filter").innerHTML + el("area-filter").innerHTML;
  assert(!everything.includes("<img") && !everything.includes("<b>tag"), "free text stays text");
  assert(everything.includes("&lt;img") && everything.includes('data-group="__proto__"'));
  use(example());

  // ---- rules a pack can break
  assert.match(bad(p => { p.cards[0].requiresGear = ["g_crank"]; }).errors.join(), /circular/);
  assert.match(bad(p => { p.cards[0].title = "[[?x]]"; }).errors.join(), /spoiler/);
  assert.match(bad(p => { p.cards[1].id = "k1"; }).errors.join(), /duplicate card id/);
  assert.match(bad(p => { p.history.retired = ["k1"]; }).errors.join(), /retired/);
  assert.match(bad(p => { p.cards[1].steps.push("The code is 4182."); }).warnings.join(), /visible outside a spoiler/);

  // ---- editing: a reworded step keeps its tick, also when worded back
  const { editPack } = E;
  const commit = result => { assert(result.pack, plain(result.errors).join()); assert(call("commitPack")(result)); };
  const form = id => {
    const it = pack().cards.find(i => i.id === id);
    return { ...plain(it), steps: it.steps.map((text, was) => ({ text, was })) };
  };
  const reword = (id, n, text) => { const c = form(id); c.steps[n].text = text; commit(editPack.putCard(pack(), c, id)); };
  const ticked = (id, n) => T.state().subCheckedSet.has(call(`stepKey(ITEM_BY_ID.${id}, ${n})`));
  use(example());
  T.applyImport({ app: "example-game-checklist", ui: { ownedOnly: false } });
  call("toggleSubStep")(call("stepKey(ITEM_BY_ID.k2, 0)"), "k2");
  const original = pack().cards.find(i => i.id === "k2").steps[0];
  reword("k2", 0, "New words.");
  assert(ticked("k2", 0) && E.state().packDirty, "first rewording");
  assert.strictEqual(el("pack-state").textContent, "• edited, not exported");
  reword("k2", 0, "Newer words.");
  assert(ticked("k2", 0), "second rewording");
  reword("k2", 0, original);
  assert(ticked("k2", 0), "and back");
  assert.deepStrictEqual(plain(read(plain(pack())).warnings), [], "no stale step keys");
  // a player who last opened the first version, after two rewordings
  reword("k2", 0, "New words.");
  reword("k2", 0, "Newer words.");
  assert.strictEqual(pack().history.stepKeys["k2~" + call("hashText")(original)], "k2~" + call("hashText")("Newer words."));

  // ---- new cards and ids that never come back
  const blank = { type: "key", area: "Example Harbour", title: "Spare Key", requiresGear: [], gives: "", req: "None.", desc: "A spare.", guide: "https://example.com/a", missable: "", steps: [{ text: "Take it.", was: null }] };
  use(example());
  commit(editPack.putCard(pack(), blank, null));
  assert.strictEqual(pack().cards.at(-1).id, "k4", "new cards get the next id");
  commit(editPack.deleteCard(pack(), "k4"));
  commit(editPack.putCard(pack(), blank, null));
  assert.strictEqual(pack().cards[pack().cards.length - 1].id, "k5", "k4 is retired");
  commit(editPack.putGear(pack(), { group: "Tools", label: "Rope", how: "Lying about." }, null));
  commit(editPack.deleteGear(pack(), "g_rope"));
  commit(editPack.putGear(pack(), { group: "Tools", label: "Rope", how: "Lying about." }, null));
  assert(pack().gear.some(g => g.id === "g_rope_2"), "a gear id is not reused either");

  // ---- deleting something in use is refused, naming what uses it
  const why = r => { assert(!r.pack); return plain(r.errors).join("; "); };
  assert.match(why(editPack.deleteGear(pack(), "g_boathouse_key")), /Harbour Locker.*needs it/);
  assert.match(why(editPack.deleteCard(pack(), "k1")), /links to it/);
  assert.match(why(editPack.deleteCard(pack(), "q1")), /codes list/);
  assert.match(why(editPack.deleteCategory(pack(), "token")), /is in it/);
  assert.match(why(editPack.deleteGear(pack(), "g_token1")), /gives it/);
  assert.match(why(editPack.putCard(pack(), { ...form("k1"), type: "tool" }, "k1")), /keeps its category/);

  // ---- categories, codes and settings
  commit(editPack.putCategory(pack(), { title: "Maps", tag: "Map", prefix: "m", color: "blue" }, null));
  assert.strictEqual(pack().categories[5].key, "maps");
  commit(editPack.putCategory(pack(), { title: "Charts", tag: "Chart", prefix: "zz", color: "red" }, "maps"));
  assert.deepStrictEqual([pack().categories[5].key, pack().categories[5].prefix], ["maps", "m"], "key and prefix stay");
  commit(editPack.deleteCategory(pack(), "maps"));
  while (pack().codes.length) commit(editPack.deleteCode(pack(), 0));
  assert(!app().includes('class="code-row'));
  commit(editPack.putSettings(pack(), { game: "Renamed", version: "1.1.0", exportName: "renamed", areaAfter: {}, saveId: "x", storagePrefix: "y_y_" }));
  assert.strictEqual(el("game-name").textContent, "Renamed");
  assert.deepStrictEqual([pack().config.saveId, pack().config.storagePrefix], ["example-game-checklist", "example_game_"], "identity is fixed");

  // ---- unexported edits are not replaced without asking
  asked = [];
  ctx.confirm = text => { asked.push(text); return false; };
  assert.strictEqual(await load(zip), false);
  assert.strictEqual(el("game-name").textContent, "Renamed");
  assert.match(asked.join(), /not exported/);
  ctx.confirm = () => true;
  let saved = null;
  ctx.URL = { createObjectURL: blob => { saved = blob; return "blob:x"; }, revokeObjectURL() {} };
  ctx.document.createElement = () => ({ click() {}, remove() {} });
  call("exportChecklist()");
  assert(!E.state().packDirty && el("pack-state").textContent === "", "exporting clears the mark");
  const back = await call("readZip")(new Uint8Array(await saved.arrayBuffer()));
  assert.strictEqual(back.config.version, "1.1.0");

  // ---- the forms: draft, save, refusal
  const { ed } = E;
  const sheet = () => el("editor").innerHTML;
  use(example());
  ed.toggle();
  assert(E.state().editMode && el("edit-bar").style.display === "flex");
  assert(app().includes('id="item-q1"') && app().includes(">Delete</button>"), "edit mode lists every card");
  ed.open("card", "pz2");
  assert(sheet().includes("Edit card: Lamp Room Dial") && sheet().includes("[[?7, 2, 9]]"), "the form shows the raw text");
  ed.set("title", "");
  ed.save();
  assert(E.state().draft && sheet().includes("Not saved:") && sheet().includes("title: missing"), "refused, form kept");
  ed.set("title", "Dial \"A\"");
  ed.add("needs", "need");
  ed.set("needs.2.0", "g_lantern");
  ed.add("steps", "step");
  ed.set("steps.2.text", "Close the door.");
  ed.move("steps", 2, -1);
  ed.save();
  assert.strictEqual(E.state().draft, null);
  const dial = pack().cards.find(i => i.id === "pz2");
  assert.deepStrictEqual(plain([dial.title, dial.requiresGear, dial.steps[1]]), ['Dial "A"', ["g_lamp_key", ["g_lantern", "g_crank"], "g_lantern"], "Close the door."]);
  assert.strictEqual(pack().cards.findIndex(i => i.id === "pz2"), 5, "it stays in its place");
  for (const kind of ["gear", "category", "codes", "settings"]) { ed.open(kind); assert(sheet().includes("ed-title"), kind + " form"); }
  ed.open("codes"); ed.pick(0); ed.save();
  assert.strictEqual(pack().codes.length, 4, "saving a code unchanged keeps them all");
  ed.open("settings"); ed.save();
  assert.deepStrictEqual(plain(pack().areas.map(a => a.name)), ["Example Harbour", "Example Annex", "Example Lighthouse"]);
  ed.open("gear"); ed.pick("g_lantern"); ed.set("label", "Lamp"); ed.save();
  assert.strictEqual(pack().gear.find(g => g.id === "g_lantern").label, "Lamp");
  ed.open("category"); ed.pick("key"); ed.set("tag", "Keys"); ed.save();
  assert.strictEqual(pack().categories[1].tag, "Keys");
  // ---- one combobox everywhere: no native dropdowns, and every one takes typing
  ed.open("card", null);
  assert(!sheet().includes("<select") && !sheet().includes("datalist"), "no other kind of dropdown");
  const box = label => {
    const n = sheet().match(new RegExp('aria-label="' + label + '"[^>]*data-combo="(\\d+)"'))[1];
    const list = { hidden: true, innerHTML: "", querySelector: () => null };
    return { dataset: { combo: n }, value: "", nextElementSibling: list, setAttribute() {}, select() {} };
  };
  const combo = call("combo"), draftData = () => E.state().draft.data;
  const type = (input, text) => { combo.open(input); input.value = text; combo.type(input); };
  const area = box("Area");
  type(area, "light");
  assert(area.nextElementSibling.innerHTML.includes("Example Lighthouse") && !area.nextElementSibling.innerHTML.includes("Harbour"), "typing narrows");
  type(area, "annex"); combo.leave(area);
  assert.strictEqual(draftData().area, "Example Annex", "an area is chosen from the list");
  type(area, "New Cove"); combo.leave(area);
  assert.strictEqual(draftData().area, "Example Annex", "and not invented here");
  const itemBox = n => { const b = box("Item given \\(type to search\\)"); return b; };
  E.ed.add("gives", "give");
  const gives = itemBox();
  type(gives, "crank winch"); combo.leave(gives);
  assert.deepStrictEqual([plain(draftData().gives), gives.value], [["g_crank"], "Winch Crank (Tools)"], "the only match is taken");
  type(gives, "key"); combo.leave(gives);
  assert.deepStrictEqual(plain(draftData().gives), ["g_crank"], "an unclear entry is undone");
  E.ed.remove("gives", 0);
  assert.deepStrictEqual(plain(draftData().gives), [], "and a row can be removed");
  assert(!sheet().includes("Place in game order"));
  type(area, "harbour");
  combo.key({ key: "ArrowDown", preventDefault() {} }, area);
  combo.key({ key: "Enter", preventDefault() {} }, area);
  assert.deepStrictEqual([draftData().area, area.value], ["Example Harbour", "Example Harbour"], "the keyboard works");
  assert(area.nextElementSibling.hidden, "choosing closes the list");

  ed.close();
  ed.toggle();

  // ---- the Link button puts a link where the cursor was
  const alerts = [];
  ctx.alert = text => alerts.push(text);
  const area2 = (path, value, from, to) => ({ parentElement: { querySelector: () => ({ dataset: { path }, value, selectionStart: from, selectionEnd: to }) } });
  use(example());
  ed.toggle();
  ed.open("card", "pz2");
  const at = () => E.state().draft.data;
  const step = at().steps[0].text;
  ed.link(area2("steps.0.text", step, 0, 0));
  assert(sheet().includes("ed-linking"), "a picker appears");
  const picker = box("Card to link to \\(type to search\\)");
  combo.open(picker);
  const offered = picker.nextElementSibling.innerHTML;
  assert(offered.includes(">Boathouse Key<") && !offered.includes("Lamp Room Dial"), "the other cards are offered");
  type(picker, "winch"); combo.leave(picker);
  assert.strictEqual(at().steps[0].text, step, "leaving the box inserts nothing");
  type(picker, "winch"); combo.key({ key: "Enter", preventDefault() {} }, picker);
  assert.strictEqual(at().steps[0].text, "[[t1|Winch Crank]]" + step);
  assert(!sheet().includes("ed-linking"), "the picker closes");
  ed.set("desc", "Needs the crank first.");
  ed.link(area2("desc", "Needs the crank first.", 6, 15));
  ed.insertLink("t1");
  assert.strictEqual(at().desc, "Needs [[t1|the crank]] first.", "selected words become the link's text");
  ed.link(area2("req", "x [[?secret]] y", 5, 5));
  assert.match(alerts.pop(), /inside/, "not inside a spoiler");
  ed.spoiler(area2("req", at().desc, 0, at().desc.length));
  assert.match(alerts.pop(), /cannot hold/, "and no spoiler around a link");
  ed.save();
  assert(pack().cards.find(i => i.id === "pz2").desc.includes("[[t1|"), "saved");
  assert(app().includes('class="step-link" href="#winch-crank"'), "and shown as a link");
  ed.toggle();

  // ---- someone using only the forms never meets an id
  const shown = () => (sheet() + JSON.stringify(call("combos").map(c => c.pairs.map(p => p[1])))).replace(/<[^>]*>/g, " ").replace(/\[\[[^\]]*\]\]/g, "");
  const noIds = what => assert(!/\b(pz|k|t|tk|q|m)\d+\b|\bg_\w+|prefix/i.test(shown()), what + " shows an id: " + shown().match(/.{0,30}(\b(pz|k|t|tk|q|m)\d+\b|\bg_\w+|prefix).{0,30}/i)?.[0]);
  use(example());
  ed.toggle();
  for (const [kind, key] of [["card", null], ["card", "q1"], ["gear"], ["category"], ["codes"], ["settings"]]) { ed.open(kind, key); noIds(kind + " form"); }
  // refusals and warnings name things by title
  ed.open("card", null); ed.save();
  assert(sheet().includes("New card: title: missing") && sheet().includes("New card: no steps"), "a new card has no name yet");
  noIds("an empty card refused");
  ed.set("title", "Spare <Key>"); ed.save();
  assert(sheet().includes("“Spare &lt;Key&gt;”: area: missing"), "named by what was typed");
  ed.open("card", "pz2"); ed.set("title", ""); ed.save();
  assert(sheet().includes("“Lamp Room Dial”: title: missing"), "an emptied title keeps the old name");
  ed.open("gear"); ed.save();
  assert(sheet().includes("New item: name: missing"));
  noIds("an empty item refused");
  assert.match(why(editPack.putCard(pack(), { ...form("k1"), requiresGear: ["g_crank"] }, "k1")), /circular requirements: “Boathouse Key”/);
  assert.match(why(editPack.putCard(pack(), { ...form("k2"), gives: ["g_boathouse_key"] }, "k2")), /“Boathouse Key”/);
  assert.match(plain(editPack.putCard(pack(), { ...blank, desc: "" }, null).warnings).join(), /“Spare Key”: no description/);
  // two cards with one title can still be told apart
  commit(editPack.putCard(pack(), { ...blank, title: "Annex Key", area: "Example Harbour" }, null));
  const names = plain(call("cardPairs()")).map(p => p[1]);
  assert(names.includes("Annex Key — Example Harbour") && names.includes("Annex Key — Example Lighthouse"), names.join());
  commit(editPack.putCard(pack(), { ...blank, title: "Annex Key", area: "Example Harbour" }, null));
  assert.strictEqual(new Set(plain(call("cardPairs()")).map(p => p[1])).size, pack().cards.length, "every choice differs");
  // a new category gets a free id prefix by itself, also next to one with the same start
  ed.open("category"); ed.set("title", "Keepsakes"); ed.set("tag", "Keepsake"); ed.save();
  ed.set("title", "Kettles"); ed.set("tag", "Kettle"); ed.save();
  assert.deepStrictEqual(plain(pack().categories.slice(-2).map(c => c.prefix)), ["ke", "ket"], "k is taken by keys");
  commit(editPack.putCard(pack(), { ...blank, type: "keepsakes" }, null));
  assert(pack().cards.some(i => i.id === "ke1"));
  ed.close();
  ed.toggle();

  // ---- credits: shown on the page, edited with a form, kept in the zip
  use(example());
  assert.strictEqual(el("credits").style.display, "none", "nothing to credit, nothing shown");
  ed.toggle();
  ed.open("credits"); ed.add("rows", "credit"); ed.add("rows", "credit");
  ed.set("rows.0.author", "A <Writer>"); ed.set("rows.0.title", "Their Guide"); ed.set("rows.0.url", "https://example.com/g");
  ed.save();
  assert.strictEqual(pack().credits.length, 1, "the untouched row is dropped");
  const foot = el("credits").innerHTML;
  assert(foot.includes('href="https://example.com/g"') && foot.includes(">Their Guide</a> by A &lt;Writer&gt;"), foot);
  assert.strictEqual((await call("readZip")(call("packToZip")(pack()))).credits[0].author, "A <Writer>");
  assert.match(bad(p => { p.credits = [{ author: "x", authorUrl: "javascript:alert(1)" }]; }).errors.join(), /http/);
  assert.match(bad(p => { p.credits = [{ title: "x" }]; }).errors.join(), /author: missing/);
  const older = example(); delete older.credits;
  assert.deepStrictEqual(plain(read(older).pack.credits), [], "a pack without the file still loads");
  ed.close();
  ed.toggle();

  // ---- a preview beside the form follows what is typed
  use(example());
  ed.toggle();
  const seen = () => el("ed-preview").innerHTML;
  ed.open("card", "pz2");
  assert(sheet().includes('id="ed-preview"') && !sheet().includes("inert"), "there is a preview, and it can be clicked");
  assert(seen().includes("Lamp Room Dial") && !seen().includes('id="item-') && !seen().includes("7, 2, 9"), "as a player sees it");
  // trying the preview changes only the preview
  const real = () => JSON.stringify([[...T.state().checkedSet], [...T.state().subCheckedSet], [...T.state().ownedGearSet]]);
  const stored = () => JSON.stringify(store);
  const before = [real(), stored()];
  const checkedBoxes = () => (seen().match(/class="(main|sub)-check" checked/g) || []).length;
  assert.strictEqual(checkedBoxes(), 0);
  ed.tryPreview("done");
  assert(seen().includes('class="item checked"') && checkedBoxes() === 1, "the card ticks");
  ed.tryPreview("step", 1);
  assert.strictEqual(checkedBoxes(), 2, "and a step");
  ed.tryPreview("spoiler", 0);
  assert(seen().includes("7, 2, 9"), "a spoiler opens");
  ed.tryPreview("spoiler", 0);
  assert(!seen().includes("7, 2, 9"), "and closes");
  ed.tryPreview("steps");
  assert(!seen().includes("sub-checklist open"), "the steps fold");
  ed.tryPreview("steps");
  assert.deepStrictEqual([real(), stored()], before, "nothing was ticked or saved");
  assert(!app().includes("7, 2, 9"), "the page's own spoilers are untouched");
  ed.tryPreview("done");
  assert.strictEqual(checkedBoxes(), 1, "unticking works too");
  ed.set("title", "New <Title>");
  assert(seen().includes("New &lt;Title&gt;"), "it follows the typing");
  ed.set("steps.0.text", "See [[nothing|this]] first.");
  ed.set("guide", "javascript:alert(1)");
  assert(seen().includes("this") && !seen().includes("javascript:"), "half-written things do no harm");
  assert.strictEqual(pack().cards.find(i => i.id === "pz2").title, "Lamp Room Dial", "nothing is saved by previewing");
  ed.open("card", null);
  assert(seen().includes("(no title yet)"), "a new card");
  ed.open("gear"); ed.set("label", "Rope"); ed.set("how", "On the pier.");
  assert(seen().includes("Rope") && seen().includes("On the pier."));
  ed.open("category"); ed.set("tag", "Chart"); ed.set("color", "red");
  assert(seen().includes('class="tag tint-red">Chart<'));
  ed.open("codes"); ed.pick(0); ed.set("where", "A new place");
  assert(seen().includes("A new place") && !seen().includes("4182"), "codes stay hidden");
  ed.open("credits"); ed.add("rows", "credit"); ed.set("rows.0.author", "Someone");
  assert(seen().includes("By Someone"));
  ed.open("settings");
  assert(!sheet().includes('id="ed-preview"'), "settings have nothing to draw");
  ed.close();
  ed.toggle();

  // ---- lists: only edit and delete, filtered by name (and gear by group), grouped
  use(example());
  ed.toggle();
  const list = () => el("ed-list").innerHTML;
  const entries = html => [...html.matchAll(/class="ed-name">([^<]*)/g)].map(m => m[1].trim());
  const heads = html => [...html.matchAll(/class="inv-group-title">([^<]*)/g)].map(m => m[1].trim());
  ed.open("category");
  assert(!sheet().includes("↑") && !sheet().includes("↓"), "no moving buttons");
  ed.find("name", "TOOL");
  assert.deepStrictEqual(entries(list()), ["Tools"]);
  ed.open("gear");
  ed.find("name", "key");
  assert.deepStrictEqual(heads(list()), ["Keys and key items (3)"]);
  ed.find("name", ""); ed.find("group", "Tools");
  assert.deepStrictEqual([heads(list()), entries(list())], [["Tools (2)"], ["Paper Lantern", "Winch Crank"]]);
  ed.open("codes");
  assert(!sheet().includes("↑") && sheet().includes("All areas"), "no moving buttons; filtered by area");
  ed.find("name", "dial");
  assert.deepStrictEqual([heads(list()), entries(list())], [["Example Harbour (1)", "Example Lighthouse (1)"], ["Locker dial", "Lamp room dial"]]);
  assert(sheet().includes("Add code") && sheet().includes("Card in that area"), "codes are added here");
  assert.match(why(E.editPack.putCode(pack(), { card: "", where: "No card", code: "99", note: "" }, null)), /choose the card/);

  // ---- a code is written once: changing it changes its card's hidden text and keeps the tick
  const stepsOf = id => plain(pack().cards.find(i => i.id === id).steps);
  call("toggleSubStep")(call("stepKey(ITEM_BY_ID.pz1, 1)"), "pz1");
  ed.open("codes"); ed.pick(0); ed.set("code", "9001"); ed.save();
  assert(stepsOf("pz1")[1].includes("[[?9001]]") && !stepsOf("pz1")[1].includes("4182"), stepsOf("pz1")[1]);
  assert(ticked("pz1", 1), "the tick stays");
  ed.open("codes"); ed.pick(0); ed.set("code", "7007"); ed.save();
  assert(stepsOf("pz1")[1].includes("[[?7007]]") && ticked("pz1", 1));
  assert.strictEqual(pack().codes[0].code, "7007");
  // a new code: area first, then one of its cards; the card form only puts it in
  ed.open("codes");
  const cardBox = () => { const b = box("Card in that area"); combo.open(b); return b.nextElementSibling.innerHTML; };
  assert(cardBox().includes("Nothing matches"), "no cards until an area is chosen");
  ed.codeArea("Example Harbour");
  assert(cardBox().includes("Token 1 — Pier") && !cardBox().includes("Lamp Room Dial"), "only that area's cards");
  ed.set("card", "tk1"); ed.codeArea("Example Lighthouse");
  assert.strictEqual(E.state().draft.data.card, "", "another area drops the card");
  ed.codeArea("Example Harbour"); ed.set("card", "tk1"); ed.set("where", "Bench lock"); ed.set("code", "314"); ed.save();
  assert.deepStrictEqual(plain(pack().codes[pack().codes.length - 1]), { card: "tk1", where: "Bench lock", code: "314", area: "Example Harbour" });
  assert(sheet().includes("not on the card yet"));
  ed.open("card", "tk1");
  assert(!sheet().includes("Codes on this card"), "the card form has no code list");
  const stepText = E.state().draft.data.steps[0].text;
  ed.link(area2("steps.0.text", stepText, 0, 0), "code");
  const codePicker = box("Code to put in");
  combo.open(codePicker);
  const offered2 = codePicker.nextElementSibling.innerHTML;
  assert(offered2.includes("Bench lock: 314") && offered2.includes("Locker dial") && !offered2.includes("Lamp room dial"), "every code of the area, and no other");
  type(codePicker, "bench");
  combo.key({ key: "Enter", preventDefault() {} }, codePicker);
  ed.save();
  assert(stepsOf("tk1")[0].startsWith("[[?314]]"), stepsOf("tk1")[0]);
  assert(pack().codes.some(c => c.card === "tk1" && c.code === "314"), "saving the card keeps its codes");
  ed.open("card", "tk2");
  ed.link(area2("steps.0.text", "x", 0, 0), "code");
  assert(!sheet().includes("to show it here"), "the lighthouse has a code");
  ed.open("card", "tk3"); ed.set("area", "Empty Cove");
  ed.link(area2("steps.0.text", "x", 0, 0), "code");
  assert(sheet().includes("Add a code in Empty Cove to show it here."), "names the area");
  ed.open("card", null); ed.link(area2("steps.0.text", "", 0, 0), "code");
  assert(sheet().includes("Choose this card’s area"));
  ed.set("area", "Example Harbour"); ed.link(area2("steps.0.text", "", 0, 0), "code");
  assert(!sheet().includes("to show it here"), "a new card is offered its area's codes too");
  // a code put on another card of the area is kept up to date there too
  const current = pack().codes[0].code;
  ed.open("card", "tk1"); ed.set("steps.0.text", "Try [[?" + current + "]] here."); ed.save();
  ed.open("codes"); ed.pick(0); ed.set("code", "8080"); ed.save();
  assert(stepsOf("tk1")[0].includes("[[?8080]]"), stepsOf("tk1")[0]);
  ed.open("codes");
  ed.deleteCode(pack().codes.length - 1);
  assert(!pack().codes.some(c => c.where === "Bench lock"));
  ed.close();
  ed.toggle();

  // ---- a card can require another card, without an item in between
  const chain = example();
  chain.cards.find(i => i.id === "tk2").requiresGear = ["k2", ["tk1", "g_crank"]];
  use(chain);
  T.applyImport({ app: "example-game-checklist", ui: { ownedOnly: false } });
  const cardOf = id => app().split('id="item-' + id + '"')[1].split('id="item-')[0];
  const tags = id => cardOf(id).split('class="item-desc"')[0];
  assert(tags("tk2").includes("Missing 2"), "waits for both");
  assert(cardOf("tk2").includes("Keeper&#39;s Lamp Key") || cardOf("tk2").includes("Keeper's Lamp Key"), "names the card it waits for");
  assert(cardOf("tk2").includes("openLink(event, 'k2')"), "and links to it");
  assert(!cardOf("k2").includes("openLink(event, 'tk2')"), "unlock links start hidden");
  call("toggleUnlocks('k2')");
  assert(cardOf("k2").includes("openLink(event, 'tk2')"), "opening Unlocks shows its card links");
  T.toggleItem("k2"); T.toggleItem("tk1");
  assert(tags("tk2").includes("Ready"), "ticking the cards is enough");
  T.toggleItem("k2");
  assert(tags("tk2").includes("Missing 1"), "and unticking takes it back");
  assert.match(why(E.editPack.deleteCard(pack(), "tk1")), /Token 2 — Stairs.*requires it/);
  assert.match(bad(p => { p.cards[0].requiresGear = ["k1"]; }).errors.join(), /requires itself/);
  assert.match(bad(p => { p.cards[0].requiresGear = ["tk1"]; p.cards.find(i => i.id === "tk1").requiresGear = ["k1"]; }).errors.join(), /circular/);
  assert.match(bad(p => { p.cards[0].requiresGear = ["zz9"]; }).errors.join(), /unknown requirement/);
  ed.toggle();
  ed.open("card", "k2");
  assert.match(el("ed-preview").innerHTML, /unlocks-toggle" aria-expanded="false"/);
  ed.tryPreview("unlocks");
  assert.match(el("ed-preview").innerHTML, /unlocks-toggle" aria-expanded="true"/);
  assert(el("ed-preview").innerHTML.includes("openLink(event, 'tk2')"));
  ed.open("card", "tk3");
  const need = box("Needs a card or item \\(type to search\\)");
  combo.open(need);
  assert(need.nextElementSibling.innerHTML.includes("Card: Boathouse Key") && !need.nextElementSibling.innerHTML.includes("Card: Token 10"), "other cards are offered");
  type(need, "card night"); combo.leave(need);
  assert.strictEqual(E.state().draft.data.needs[0][0], "q1");
  ed.close();
  ed.toggle();

  // ---- an older saved copy of the built-in example is pointed out
  const bar = () => el("update-bar").style.display;
  const copyAt = (version, more = {}) => { const p = example(); Object.assign(p.config, { version }, more); return p; };
  delete store.checklist_pack_seen;
  use(example());
  assert.strictEqual(bar(), "none", "the example itself is current");
  use(copyAt("0.9.0"));
  assert.strictEqual(bar(), "flex");
  assert(el("update-text").textContent.includes("v0.9.0") && el("update-text").textContent.includes("v1.0.0"), el("update-text").textContent);
  use(copyAt("10.0.0"));
  assert.strictEqual(bar(), "none", "a later version is not older, and 10 is more than 1");
  use(copyAt("0.9.0", { saveId: "someone-else", storagePrefix: "someone_else_" }));
  assert.strictEqual(bar(), "none", "another game's checklist is not the example");
  use(copyAt("0.9.0"));
  T.applyImport({ app: "example-game-checklist", checked: ["k1"] });
  ctx.confirm = () => true;
  call("useNewExample()");
  assert.deepStrictEqual([pack().config.version, bar()], ["1.0.0", "none"]);
  assert(T.state().checkedSet.has("k1") && !("checklist_pack" in store), "ticks stay, the old copy is dropped");
  use(copyAt("0.9.0"));
  call("keepOldExample()");
  assert.deepStrictEqual([pack().config.version, bar()], ["0.9.0", "none"], "kept, and not asked again");
  assert.strictEqual(store.checklist_pack_seen, "1.0.0");
  delete store.checklist_pack_seen;
  use(example());

  const toggleCodes = () => call("toggleCodesView()");
  // ---- areas: a list of their own, edited like categories, used by cards and codes
  use(example());
  const areaNames = () => plain(pack().areas.map(a => a.name));
  assert.deepStrictEqual(areaNames(), ["Example Harbour", "Example Annex", "Example Lighthouse"], "a pack without areas.json gets them from its cards");
  assert.strictEqual(pack().config.areaAfter, undefined);
  const zipped = await call("readZip")(call("packToZip")(pack()));
  assert.deepStrictEqual(plain(zipped.areas.map(a => a.name)), areaNames(), "areas.json is in the zip");
  const listed = more => { const p = example(); p.areas = ["Example Lighthouse", "Example Harbour", "Example Annex"].map(name => ({ name })); if (more) more(p); return read(p); };
  assert.deepStrictEqual(plain(listed().pack.areas.map(a => a.name))[0], "Example Lighthouse", "the file gives the order");
  assert.match(listed(p => { p.cards[0].area = "Nowhere"; }).errors.join(), /unknown area Nowhere/);
  assert.match(listed(p => { p.codes[0].area = "Nowhere"; }).errors.join(), /unknown area Nowhere/);
  assert.match(listed(p => { p.areas.push({ name: "Example Annex" }); }).errors.join(), /duplicate area/);
  use(listed().pack);
  T.applyImport({ app: "example-game-checklist", ui: { ownedOnly: false } });
  const sectionNames = () => [...app().matchAll(/class="section-title"[^>]*>\s*<span>([^<]+)</g)].map(m => m[1]);
  assert.strictEqual(sectionNames()[0], "Example Lighthouse");
  ed.toggle();
  ed.open("area");
  assert(!sheet().includes("↑") && sheet().includes("Add area"));
  ed.set("name", "Example Cove"); ed.set("after", ""); ed.save();
  assert.strictEqual(areaNames()[0], "Example Cove");
  ed.find("name", "annex");
  assert.deepStrictEqual(entries(list()), ["Example Annex"]);
  ed.pick(areaNames().indexOf("Example Annex")); ed.set("name", "The Annex"); ed.save();
  assert(pack().cards.some(i => i.area === "The Annex") && !pack().cards.some(i => i.area === "Example Annex"), "renaming follows through");
  assert.match(why(E.editPack.deleteArea(pack(), "The Annex")), /is in it/);
  assert.match(why(E.editPack.putArea(pack(), { name: "The Annex" }, "Example Cove")), /already/);
  ed.deleteArea(areaNames().indexOf("Example Cove"));
  assert(!areaNames().includes("Example Cove"), "an unused area goes");
  // every code has its own area
  assert(pack().codes.every(k => k.area), "none is left without");
  ed.open("codes"); ed.pick(0);
  assert(!sheet().includes("Same as its card"));
  const kept = call("copy(currentPack)");
  kept.cards.find(i => i.id === "pz1").area = "Example Lighthouse";
  assert.strictEqual(read(kept).pack.codes[0].area, "Example Harbour", "moving the card leaves the code where it is");
  // a code can be entered somewhere other than its card
  ed.open("codes"); ed.pick(0); ed.codeArea("The Annex"); ed.set("card", "pz1"); ed.save();
  assert.strictEqual(pack().codes[0].area, "The Annex");
  ed.find("name", ""); ed.find("group", "The Annex");
  assert.deepStrictEqual(heads(list()), ["The Annex (2)"]);
  assert.match(why(E.editPack.deleteArea(pack(), "The Annex")), /code “Boathouse locker” is in it/);
  ed.open("codes"); ed.pick(0);
  assert(sheet().includes("Boathouse") && E.state().draft.data.card === "pz1", "its card stays chosen");
  ed.open("card", "pz1"); ed.save();
  assert.strictEqual(pack().codes[0].area, "The Annex", "saving the card leaves its codes alone");
  ed.close();
  ed.toggle();
  toggleCodes();
  el("area-filter").value = "The Annex"; call("render()");
  assert.strictEqual((app().match(/class="code-row/g) || []).length, 2, "the codes list files it there");
  el("area-filter").value = "all";
  toggleCodes();

  // ---- an area has a colour, or none
  use(example());
  T.applyImport({ app: "example-game-checklist", ui: { ownedOnly: false } });
  const named1 = "Example Harbour";
  const heading = () => app().split('class="section-title"')[1].split("</div>")[0];
  assert(heading().includes("<span>Example Harbour</span>") && !heading().includes("tint-"), "none to begin with");
  ed.toggle();
  ed.open("area"); ed.pick(0);
  assert.strictEqual(E.state().draft.data.color, "");
  ed.set("color", "red");
  assert(el("ed-preview").innerHTML.includes('class="tag tint-red">Example Harbour'), "previewed");
  ed.save();
  assert.strictEqual(pack().areas[0].color, "red");
  assert(heading().includes('class="tag tint-red">Example Harbour'), "the heading is a coloured tag: " + heading());
  assert(sheet().includes('class="tag tint-red">red'), "the list shows which");
  el("group-mode").value = "type"; call("onGroupChange()");
  assert(app().includes('class="tag day tint-red">' + named1), "and so is the tag on a card");
  assert(app().includes('class="tag day">Example Lighthouse'), "others stay plain");
  el("group-mode").value = "area"; call("onGroupChange()");
  toggleCodes();
  assert(app().includes('class="tag tint-red">Example Harbour'), "the codes list too");
  toggleCodes();
  ed.pick(0); ed.set("name", "Harbour"); ed.save();
  assert.deepStrictEqual(plain(pack().areas[0]), { name: "Harbour", color: "red" }, "renaming keeps the colour");
  assert.strictEqual((await call("readZip")(call("packToZip")(pack()))).areas[0].color, "red", "kept in areas.json");
  ed.pick(0); ed.set("color", ""); ed.save();
  assert.deepStrictEqual(plain(pack().areas[0]), { name: "Harbour" }, "and can be taken away");
  assert.match(bad(p => { p.areas = [{ name: "Example Harbour", color: "x\" onclick=\"y" }, { name: "Example Lighthouse" }, { name: "Example Annex" }]; }).errors.join(), /color is one of/);
  ed.close();
  ed.toggle();

  // ---- dividing lines can take the area colour
  const painted = on => { const p = example(); p.areas = [{ name: "Example Harbour", color: "red" }, { name: "Example Annex" }, { name: "Example Lighthouse" }]; if (on) p.config.coloredLines = true; return read(p).pack; };
  use(painted(false));
  T.applyImport({ app: "example-game-checklist", ui: { ownedOnly: false } });
  assert(!app().includes("line-"), "off unless asked for");
  ed.toggle();
  ed.open("settings");
  assert(sheet().includes("Colour the dividing lines") && !sheet().includes('type="checkbox" checked'));
  ed.set("coloredLines", true); ed.save();
  assert.strictEqual(pack().config.coloredLines, true);
  ed.close(); ed.toggle();
  assert(app().includes('class="section-title line-red" id="section-Example-Harbour"') && app().includes('class="region-progress line-red"'), "both lines");
  assert.strictEqual((app().match(/section-title line-/g) || []).length, 1, "areas without a colour keep the plain line");
  toggleCodes();
  assert(app().includes('class="section-title line-red"'), "the codes list too");
  toggleCodes();
  el("group-mode").value = "type"; call("onGroupChange()");
  assert(!app().includes("line-"), "categories are not areas");
  el("group-mode").value = "area"; call("onGroupChange()");
  assert.strictEqual((await call("readZip")(call("packToZip")(pack()))).config.coloredLines, true, "kept in config.json");
  ed.toggle(); ed.open("settings"); ed.set("coloredLines", false); ed.save();
  assert.strictEqual(pack().config.coloredLines, undefined, "and can be switched off");
  ed.close(); ed.toggle();

  // ---- editing happens on the page: no popup, a Cards button, Add Card on each section
  use(example());
  T.applyImport({ app: "example-game-checklist", ui: { ownedOnly: false } });
  assert(!html.includes(">Add Card</button>\n      <button") && html.includes('id="tab-card" onclick="ed.close()">Cards</button>'), "the bar says Cards");
  assert(!/\.editor \{[^}]*position: fixed/.test(html), "the editor is part of the page");
  assert(!app().includes(">Add Card</button>"), "no Add Card outside edit mode");
  ed.toggle();
  assert.strictEqual((app().match(/>Add Card<\/button>/g) || []).length, 3, "one on each area");
  assert(app().includes('data-key="Example Annex" onclick="ed.addCard(this.dataset.key)"'));
  ed.addCard("Example Annex");
  assert.strictEqual(E.state().draft.data.area, "Example Annex", "the area is filled in");
  assert.deepStrictEqual([el("editor").style.display, el("app").style.display], ["block", "none"], "the form replaces the cards");
  ed.close();
  assert.deepStrictEqual([el("editor").style.display, el("app").style.display], ["none", ""], "and Cards brings them back");
  commit(E.editPack.putArea(pack(), { name: "Empty Cove" }, null));
  assert(app().includes('data-key="Empty Cove"') && app().includes("0 / 0 collected · 0%"), "an empty area can be filled");
  el("group-mode").value = "type"; call("onGroupChange()");
  assert(app().includes("ed.addCard('', this.dataset.key)"), "by category too");
  ed.addCard("", "token");
  assert.strictEqual(E.state().draft.data.type, "token");
  ed.close();
  el("group-mode").value = "area"; call("onGroupChange()");
  // typed text is not thrown away without asking
  const questions = [];
  ctx.confirm = text => { questions.push(text); return false; };
  ed.addCard("Example Annex"); ed.set("title", "Half written");
  ed.open("gear"); ed.close(); ed.toggle();
  assert.deepStrictEqual([E.state().draft.kind, E.state().draft.data.title, questions.length, E.state().editMode], ["card", "Half written", 3, true]);
  ctx.confirm = text => { questions.push(text); return true; };
  ed.open("gear");
  assert.strictEqual(E.state().draft.kind, "gear");
  ed.close();
  assert.strictEqual(questions.length, 4, "an untouched form closes without asking");
  ed.toggle();
  assert.deepStrictEqual([E.state().draft, el("editor").style.display], [null, "none"], "Done closes everything");
  commit(E.editPack.deleteArea(pack(), "Empty Cove"));
  ctx.confirm = () => true;

  // ---- a card can give several items
  const two = example();
  two.cards.find(i => i.id === "tk1").gives = ["g_token1", "g_lantern"];
  use(two);
  T.applyImport({ app: "example-game-checklist", ui: { ownedOnly: false } });
  const owned = () => ["g_token1", "g_lantern"].filter(g => T.state().ownedGearSet.has(g));
  T.toggleItem("tk1");
  assert.deepStrictEqual(owned(), ["g_token1", "g_lantern"], "both come with the card");
  T.toggleItem("tk1");
  assert.deepStrictEqual(owned(), [], "and both go with it");
  T.toggleGear("g_token1");
  assert(!T.state().checkedSet.has("tk1"), "one of two does not finish the card");
  T.toggleGear("g_lantern");
  assert(T.state().checkedSet.has("tk1"), "the last one does");
  T.toggleGear("g_lantern");
  assert.deepStrictEqual([T.state().checkedSet.has("tk1"), owned()], [false, ["g_token1"]], "dropping one keeps the other");
  ed.toggle();
  ed.open("card", "tk1");
  assert.deepStrictEqual(plain(E.state().draft.data.gives), ["g_token1", "g_lantern"]);
  assert(sheet().includes("+ Item"));
  ed.add("gives", "give"); ed.set("gives.2", "g_token2");
  ed.save();
  assert(sheet() !== undefined && E.state().draft.errors.length, "one item has one card");
  ed.remove("gives", 2); ed.save();
  assert.deepStrictEqual(plain(pack().cards.find(i => i.id === "tk1").gives), ["g_token1", "g_lantern"]);
  ed.open("settings");
  assert(!sheet().includes("Collection"), "no collection boxes");
  ed.close();
  ed.toggle();
  assert.match(why(E.editPack.deleteGear(pack(), "g_lantern")), /gives it/);
  // an older pack: one item as text, and a collection box becomes plain requirements
  const old = example();
  old.config.collections = { g_all: "token" };
  old.gear.push({ id: "g_all", group: "Tokens", label: "All tokens", how: "Ticks itself." });
  old.cards.find(i => i.id === "q1").requiresGear = ["g_annex_key", "g_all"];
  old.cards.find(i => i.id === "k1").gives = "g_boathouse_key";
  const moved = read(old).pack;
  assert.deepStrictEqual(plain(moved.cards.find(i => i.id === "q1").requiresGear), ["g_annex_key", "tk1", "tk2", "tk3"]);
  assert(!moved.gear.some(g => g.id === "g_all") && moved.config.collections === undefined && moved.history.retired.includes("g_all"));
  assert.deepStrictEqual(plain(moved.cards.find(i => i.id === "k1").gives), ["g_boathouse_key"]);

  // ---- an open items panel does not sit above an edit form
  use(example());
  const panel = () => el("inventory-panel").style.display;
  if (panel() === "none") call("toggleInventoryPanel()");
  ed.toggle();
  assert.strictEqual(panel(), "block", "it stays while you look at cards");
  ed.open("gear");
  assert.strictEqual(panel(), "none", "a form takes its place");
  call("render()");
  assert.strictEqual(panel(), "none", "also after a redraw");
  ed.close();
  assert.strictEqual(panel(), "block", "and it is back with the cards");
  ed.toggle();
  call("toggleInventoryPanel()");

  // ---- any colour can be picked
  use(example());
  T.applyImport({ app: "example-game-checklist", ui: { ownedOnly: false } });
  ed.toggle();
  ed.open("area"); ed.pick(0);
  assert(sheet().includes('class="wheel"') && !sheet().includes('type="color"') && /ed-clear"[^>]*hidden/.test(sheet()), "a wheel, empty to start");
  ed.set("color", "#12ab9f"); ed.draw();
  assert(sheet().includes('value="#12ab9f"') && !/ed-clear"[^>]*hidden/.test(sheet()));
  assert(el("ed-preview").innerHTML.includes('class="tag tint-custom" style="--c:#12ab9f"'), "previewed");
  ed.save();
  assert.strictEqual(pack().areas[0].color, "#12ab9f");
  assert(app().includes('class="tag tint-custom" style="--c:#12ab9f">Example Harbour'), "on the heading");
  ed.pick(0); ed.clearColor(); ed.save();
  assert.strictEqual(pack().areas[0].color, undefined, "and taken away again");
  ed.open("category"); ed.pick("key");
  assert(sheet().includes('value="#facc15"'), "a named colour is shown as itself");
  ed.save();
  assert.strictEqual(pack().categories[1].color, "gold", "and kept by name if untouched");
  ed.pick("key"); ed.set("color", "#ff8800"); ed.save();
  assert(app().includes('class="tag type-key tint-custom" style="--c:#ff8800"'), "on the card tags");
  ed.close(); ed.toggle();
  const colored = c => { const p = example(); p.config.coloredLines = true; p.areas = [{ name: "Example Harbour", color: c }, { name: "Example Annex" }, { name: "Example Lighthouse" }]; return read(p); };
  use(colored("#123456").pack);
  T.applyImport({ app: "example-game-checklist", ui: { ownedOnly: false } });
  assert(app().includes('class="section-title line-custom" id="section-Example-Harbour" style="--c:#123456"') && app().includes('class="region-progress line-custom" style="--c:#123456"'), "and the lines");
  for (const c of ["#12345", "#1234567", "red;x", "#123456\" onmouseover=\"a", "url(x)"]) assert(!colored(c).pack, "refused: " + c);

  // ---- the wheel, brightness, hex and R G B all set the same colour
  use(example());
  ed.toggle();
  ed.open("area"); ed.pick(0);
  assert(sheet().includes('class="ed-hex"') && sheet().includes('aria-label="Red"') && sheet().includes('class="ed-shade"'));
  const fakeColor = () => {
    const style = () => ({ cssText: "", background: "", setProperty(k, v) { this[k] = v; } });
    const parts = { ".wheel": { style: style() }, ".wheel-dot": { style: style(), hidden: true }, ".ed-shade": { value: "100" }, ".ed-swatch": { style: style() }, ".ed-hex": { value: "" }, ".ed-clear": { hidden: true }, ".ed-none": { hidden: false } };
    const rgb = [{ value: "" }, { value: "" }, { value: "" }];
    const box = { querySelector: s => parts[s], querySelectorAll: () => rgb };
    for (const part of [...Object.values(parts), ...rgb]) part.closest = () => box;
    return { parts, rgb };
  };
  const colour = () => E.state().draft.data.color;
  assert(/class="ed-wheel" hidden>/.test(sheet()) && /ed-swatch"[^>]*aria-expanded="false"/.test(sheet()), "the wheel starts folded");
  {
    const panel = { hidden: true }, attrs = {};
    const swatch = { setAttribute: (k, v) => { attrs[k] = v; }, closest: () => ({ querySelector: () => panel }) };
    E.ed.toggleWheel(swatch);
    assert.deepStrictEqual([panel.hidden, attrs["aria-expanded"]], [false, "true"], "the square opens it");
    ed.draw();
    assert(/class="ed-wheel">/.test(sheet()), "and it stays open through a redraw");
    E.ed.toggleWheel(swatch);
    assert.strictEqual(panel.hidden, true, "and closes it");
  }
  let ui = fakeColor();
  const wheel = { closest: () => ui.parts[".wheel"].closest(), getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }), querySelector: () => ui.parts[".wheel-dot"] };
  E.ed.wheel({ clientX: 100, clientY: 50 }, wheel);
  assert.strictEqual(colour(), "#ff0000", "right edge is red");
  assert.deepStrictEqual([ui.parts[".ed-hex"].value, ui.rgb.map(i => i.value), ui.parts[".ed-clear"].hidden], ["#ff0000", [255, 0, 0], false], "the others follow");
  E.ed.wheel({ clientX: 25, clientY: 93.3 }, wheel);
  assert.strictEqual(colour(), "#00ff00", "a third of the way round is green");
  E.ed.wheel({ clientX: 50, clientY: 50 }, wheel);
  assert.strictEqual(colour(), "#ffffff", "the middle is white");
  E.ed.wheel({ clientX: 500, clientY: 50 }, wheel);
  assert.strictEqual(colour(), "#ff0000", "dragging outside stays on the rim");
  const slider = ui.parts[".ed-shade"];
  slider.value = "50"; ed.shade(slider);
  assert.strictEqual(colour(), "#800000", "darker");
  slider.value = "0"; ed.shade(slider);
  slider.value = "100"; ed.shade(slider);
  assert.strictEqual(colour(), "#ff0000", "black does not forget the hue");
  const hexField = ui.parts[".ed-hex"];
  hexField.value = "#12AB9F"; ed.typeColor(hexField);
  assert.deepStrictEqual([colour(), ui.rgb.map(i => i.value)], ["#12ab9f", [18, 171, 159]], "typed, and R G B follow");
  assert(el("ed-preview").innerHTML.includes("--c:#12ab9f"), "previewed");
  hexField.value = "#abc"; ed.typeColor(hexField);
  assert.strictEqual(colour(), "#12ab9f", "three digits may still become six");
  ed.leaveColor(hexField);
  assert.deepStrictEqual([colour(), hexField.value], ["#aabbcc", "#aabbcc"], "but count when you leave");
  hexField.value = "nonsense"; ed.typeColor(hexField); ed.leaveColor(hexField);
  assert.deepStrictEqual([colour(), hexField.value], ["#aabbcc", "#aabbcc"], "nonsense is put back");
  ui.rgb[0].value = "300"; E.ed.typeRgb(ui.rgb[0]);
  assert.deepStrictEqual([colour(), hexField.value, ui.rgb[0].value], ["#ffbbcc", "#ffbbcc", "300"], "R G B set it, held to 0-255");
  ui.rgb[1].value = ""; E.ed.typeRgb(ui.rgb[1]);
  assert.strictEqual(colour(), "#ffbbcc", "an empty box waits");
  ed.save();
  assert.strictEqual(pack().areas[0].color, "#ffbbcc");
  ed.open("category"); ed.pick("key");
  assert(sheet().includes('value="#facc15" oninput="ed.typeColor'), "a named colour shows its code");
  ui = fakeColor(); ui.parts[".ed-hex"].value = "#facc15"; ed.leaveColor(ui.parts[".ed-hex"]);
  assert.strictEqual(colour(), "gold", "leaving it untouched keeps the name");
  ed.close(); ed.toggle();

  // ---- filter choices say how many they hold
  use(example());
  T.applyImport({ app: "example-game-checklist", ui: { ownedOnly: false } });
  const options = values => values.map(value => ({ value, text: "" }));
  Object.assign(el("status-filter"), { options: options(["all", "unchecked", "checked", "history"]) });
  Object.assign(el("area-filter"), { options: options(["all", "Example Harbour", "Example Annex"]) });
  const texts = id => plain(el(id).options.map(o => o.text));
  T.toggleItem("tk1");
  assert.deepStrictEqual(texts("status-filter"), ["Show All (10)", "Uncollected Only (9)", "Collected Only (1)", "Completed, Newest First (1)"]);
  assert.deepStrictEqual(texts("area-filter"), ["All Areas (10)", "Example Harbour (5)", "Example Annex (2)"]);
  toggleCodes();
  assert.deepStrictEqual(texts("area-filter"), ["All Areas (4)", "Example Harbour (2)", "Example Annex (1)"], "codes, in the codes list");
  toggleCodes();
  el("status-filter").options = el("area-filter").options = undefined;
  ed.toggle();
  const choices = label => { const b = box(label); combo.open(b); return [...b.nextElementSibling.innerHTML.matchAll(/role="option"[^>]*>([^<]*)</g)].map(m => m[1]); };
  ed.open("gear");
  assert(choices("Show group").includes("All groups (9)") && choices("Show group").includes("Tools (2)"), choices("Show group").join());
  ed.open("codes");
  assert(choices("Show area").includes("All areas (4)") && choices("Show area").includes("Example Lighthouse (1)"), choices("Show area").join());
  ed.close(); ed.toggle();

  // ---- the category list shows each tag in its colour
  const tinted = example();
  tinted.categories[0].color = "#12ab9f";
  tinted.categories[1].tag = "A <Tag>";
  use(tinted);
  ed.toggle(); ed.open("category");
  assert(sheet().includes('<small class="tag tint-custom" style="--c:#12ab9f">Puzzle</small>'), "a picked colour");
  assert(sheet().includes('<small class="tag tint-gold">A &lt;Tag&gt;</small>'), "a named one, and the tag stays text");
  ed.close(); ed.toggle();

  // ---- the filters use the same box, over the select that holds their value
  for (const id of ["type-filter", "area-filter", "status-filter", "sort-mode", "group-mode"]) {
    assert(html.includes('data-select="' + id + '"') && html.includes('<select hidden id="' + id + '"'), id + " has a box");
  }
  const changes = [];
  ctx.Event = class { constructor(type) { this.type = type; } };
  Object.assign(el("status-filter"), {
    value: "all", options: [{ value: "all", text: "Show All" }, { value: "checked", text: "Collected Only" }, { value: "history", text: "Completed, Newest First" }],
    dispatchEvent: e => changes.push(e.type)
  });
  const filter = { dataset: { select: "status-filter" }, value: "", nextElementSibling: { hidden: true, innerHTML: "", querySelector: () => null }, setAttribute() {}, select() {} };
  type(filter, "newest"); combo.leave(filter);
  assert.deepStrictEqual([el("status-filter").value, filter.value, changes], ["history", "Completed, Newest First", ["change"]]);
  type(filter, "zzz"); combo.leave(filter);
  assert.deepStrictEqual([el("status-filter").value, changes.length], ["history", 1], "nonsense changes nothing");
  el("status-filter").value = "checked";
  call("render()");
  assert.strictEqual(el("status-filter-box").value, "Collected Only (1)", "the box follows the value");
  Object.assign(el("status-filter"), { value: "all", options: undefined });
  assert(!app().includes(">Delete</button>"));

  // ---- a new checklist starts empty with its own identity; Back to Example returns
  call("startNewChecklist()");
  assert.strictEqual(el("game-name").textContent, "My Game");
  assert.strictEqual(pack().cards.length, 0);
  commit(editPack.putArea(pack(), { name: "Example Harbour" }, null));
  assert.notStrictEqual(pack().config.storagePrefix, "example_game_");
  assert(pack().config.saveId.startsWith("my-game-checklist-"));
  commit(editPack.putCard(pack(), blank, null));
  assert(app().includes('id="item-k1"'));
  call("backToExample()");
  assert.strictEqual(el("game-name").textContent, "Example Game");
  assert(!("checklist_pack" in store), "the kept pack is dropped");

  // ---- the next visit opens the kept pack; a broken one falls back to the example and says so
  const named = kept => run({ storage: { checklist_pack: kept } }).get("game-name").textContent;
  assert.strictEqual(named(JSON.stringify({ pack: other })), "Other Game");
  assert.strictEqual(named('{"pack":{"config":{}}}'), "Example Game");
  assert.strictEqual(named("not json"), "Example Game");
};
