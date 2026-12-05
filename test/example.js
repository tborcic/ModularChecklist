// The page carries no example: it starts empty, opens packs/conkers-bad-fur-day.zip on a web host, and
// that pack opens, draws and credits its guide. Run by smoke.js.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const exampleBytes = new Uint8Array(fs.readFileSync(path.join(__dirname, "..", "packs", "conkers-bad-fur-day.zip")));

module.exports = async function (pageBlock) {
  // a page with its own fake document and storage; web: served from a host that has the example file
  const open = ({ web = false, fetches, kept } = {}) => {
    const made = {};
    const el = id => made[id] || (made[id] = { value: id.endsWith("-filter") ? "all" : "", checked: false, innerHTML: "", textContent: "", style: {}, classList: { add() {}, remove() {} }, scrollIntoView() {} });
    const store = kept ? { checklist_pack: JSON.stringify({ pack: kept, dirty: false }) } : {};
    const served = fetches || (async () => ({ ok: true, arrayBuffer: async () => exampleBytes.buffer.slice(exampleBytes.byteOffset, exampleBytes.byteOffset + exampleBytes.byteLength) }));
    const ctx = vm.createContext({
      document: { getElementById: el, addEventListener() {} }, window: { scrollY: 0, scrollTo() {}, addEventListener() {} },
      history: {}, localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } },
      TextEncoder, TextDecoder, Blob, DecompressionStream, setTimeout, clearTimeout, confirm: () => true, alert() {}, exampleBytes,
      ...(web ? { location: { protocol: "https:", hash: "" }, fetch: served } : {})
    });
    for (const id of ["data", "pack", "app"]) vm.runInContext(pageBlock(id), ctx);
    return { ctx, el, store, run: code => vm.runInContext(code, ctx) };
  };
  const settle = () => new Promise(resolve => setTimeout(resolve, 60));

  // opened from a file: empty, and it says how to get a checklist
  const bare = open();
  assert.strictEqual(bare.run("EXAMPLE_PACK"), null, "no example is inside the page");
  assert.strictEqual(bare.run("currentPack.cards.length"), 0, "the page starts empty");
  assert(bare.el("app").innerHTML.includes("No checklist is open") && bare.el("app").innerHTML.includes("backToExample()"), "with a welcome and a button for the example");

  // the example pack, opened by hand as Load Checklist does
  await bare.run("(async () => { const read = readPack(await readZip(exampleBytes)); if (!read.pack) throw new Error(read.errors.join()); replacePack(read.pack); })()");
  const { el, run: inPage } = bare;
  const pack = inPage("currentPack");
  assert(pack.cards.length > 0 && el("app").innerHTML.includes('id="item-' + pack.cards[0].id + '"'), "the first card is drawn");
  assert(pack.credits.length > 0, "the example says where it comes from");
  for (const c of pack.credits) assert(el("credits").innerHTML.includes(c.author), "credit shown: " + c.author);
  // with nothing ticked only what can be done now is listed, and no card has a spoiler in sight
  assert(!/\[\[/.test(el("app").innerHTML), "no raw markers");
  const names = inPage("ITEMS.map(i => cardSlug(i.id))");
  assert.strictEqual(new Set(names).size, names.length, "no two cards share an address");
  const fork = inPage(`(() => {
    const groups = areaList().map(key => ({ key, cards: ITEMS.filter(c => c.area === key) }));
    const {connections, levels} = mindOverviewGraph(groups);
    return {
      parallel: levels.get("Bats Tower") === levels.get("Sloprano"),
      entry: connections.some(e => e.from === "Windy Again" && e.to === "Sloprano" && e.entry),
      join: ["Bats Tower", "Sloprano"].every(area =>
        connections.some(e => e.from === area && e.to === "Uga Buga" && e.entry)),
      hasArrows: (mindView = true, cardLayout([],groups.map(g => ({ ...g,name:g.key })))).includes('class="edge-line branch-edge"'),
      // a link whose requirement is met through an earlier section is tied to that one, not drawn twice
      cashReason: connections.filter(e => e.to === "Uga Buga").flatMap(e => e.reasons)
        .some(e => e.from === "c1" && e.to === "m25" && e.requirements.includes("g_cash_c1")),
      tied: !connections.some(c => !c.optional && levels.get(c.to) > levels.get(c.from) &&
        connections.some(a => a !== c && !a.optional && a.from === c.from && levels.get(a.to) < levels.get(c.to) &&
          connections.some(b => b !== c && !b.optional && b.from === a.to && b.to === c.to)))
    };
  })()`);
  assert(fork.parallel && fork.entry && fork.join && fork.hasArrows, "the mountain and fish routes open in parallel and meet in Uga Buga");
  assert(fork.cashReason, "the connections into Uga Buga explain the cash requirement");
  assert(fork.tied, "a connection already met through an earlier section is not drawn again");

  // an overview link that goes back or skips ahead is not drawn across the map: the box before its target
  // names the sources again
  const loop = inPage(`(() => {
    const real = mindOverviewGraph;
    mindOverviewGraph = () => ({ levels: new Map([["A",0],["B",1],["C",2]]), connections: [
      { from:"A", to:"B", optional:false, entry:true, reasons:[] },
      { from:"B", to:"C", optional:false, entry:true, reasons:[] },
      { from:"C", to:"A", optional:false, entry:false, reasons:[] },
      { from:"A", to:"C", optional:true, entry:false, reasons:[] }] });
    const was = [mindView, mindFocus];
    mindView = true; mindFocus = null;
    const html = cardLayout([], ["A","B","C"].map(key => ({ key, name:key, cards:[] })));
    [mindView, mindFocus] = was;
    mindOverviewGraph = real;
    return html;
  })()`);
  assert.strictEqual((loop.match(/class="mind-ghost"/g) || []).length, 2, "one box for each section that has a link back or ahead");
  assert(loop.includes('aria-label="Also needs: C"') && loop.includes('aria-label="Also needs: A"'), "the boxes name the sections");
  assert(!/ Q /.test(loop) && loop.includes('left:18px'), "no line loops around the map, and a box before the first column has room");

  // served from a web host: a visitor with nothing kept gets the example, and it is not kept as theirs
  const web = open({ web: true });
  assert.strictEqual(web.run("currentPack.cards.length"), 0, "it starts empty, then...");
  await settle();
  assert.strictEqual(web.run("currentPack.config.game"), "Conker's Bad Fur Day", "...opens the example file");
  assert(web.run("currentPack.cards.length") > 0 && !("checklist_pack" in web.store), "without keeping it in the browser");

  // a visitor who has a checklist of their own keeps it
  const mine = JSON.parse(JSON.stringify(pack));
  mine.config.game = "Mine";
  const own = open({ web: true, kept: mine });
  await settle();
  assert.strictEqual(own.run("currentPack.config.game"), "Mine", "a kept checklist is not replaced by the example");

  // the file cannot be read: the page stays empty, and says nothing
  const missing = open({ web: true, fetches: async () => { throw new Error("offline"); } });
  await settle();
  assert.strictEqual(missing.run("currentPack.cards.length"), 0, "no example file, no change");
  assert(missing.el("app").innerHTML.includes("No checklist is open"));
};
