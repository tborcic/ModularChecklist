// The built-in example opens, draws and credits its guide. Run by smoke.js.
const assert = require("assert");
const vm = require("vm");

module.exports = function (pageBlock) {
  const made = {};
  const el = id => made[id] || (made[id] = { value: id.endsWith("-filter") ? "all" : "", checked: false, innerHTML: "", textContent: "", style: {}, classList: { add() {}, remove() {} }, scrollIntoView() {} });
  const ctx = vm.createContext({
    document: { getElementById: el, addEventListener() {} }, window: { scrollY: 0, scrollTo() {}, addEventListener() {} },
    history: {}, localStorage: { getItem: () => null, setItem() {} }, TextEncoder, TextDecoder
  });
  for (const id of ["data", "pack", "app"]) vm.runInContext(pageBlock(id), ctx);
  const pack = vm.runInContext("currentPack", ctx);
  assert(pack.cards.length > 0 && el("app").innerHTML.includes('id="item-' + pack.cards[0].id + '"'), "the first card is drawn");
  assert(pack.credits.length > 0, "the example says where it comes from");
  for (const c of pack.credits) assert(el("credits").innerHTML.includes(c.author), "credit shown: " + c.author);
  // with nothing ticked only what can be done now is listed, and no card has a spoiler in sight
  assert(!/\[\[/.test(el("app").innerHTML), "no raw markers");
  const names = vm.runInContext("ITEMS.map(i => cardSlug(i.id))", ctx);
  assert.strictEqual(new Set(names).size, names.length, "no two cards share an address");
};
