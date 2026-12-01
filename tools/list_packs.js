// Writes packs/index.json: one entry for each zip in packs/, read with the page's own code, so the
// Packs tab can list them. Run after adding or changing a zip:
//   node tools/list_packs.js
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const block = id => html.match(new RegExp('<script id="' + id + '">([\\s\\S]*?)</script>'))[1];
const context = vm.createContext({ TextEncoder, TextDecoder, Blob, DecompressionStream, console });
vm.runInContext(block("data"), context);
vm.runInContext(block("pack") + "\n;this.open = async bytes => readPack(await readZip(bytes));", context);

(async () => {
  const folder = path.join(root, "packs");
  const packs = [];
  for (const file of fs.readdirSync(folder).filter(name => name.endsWith(".zip")).sort()) {
    const bytes = new Uint8Array(fs.readFileSync(path.join(folder, file)));
    const read = await context.open(bytes);
    if (!read.pack) throw new Error(file + " is not a valid pack: " + read.errors.slice(0, 3).join("; "));
    const pack = read.pack;
    const counts = [["cards", pack.cards.length], ["items", pack.catalog.length], ["recipes", pack.recipes.length]]
      .filter(([, n]) => n > 0).map(([label, n]) => ({ label, n }));
    packs.push({ file, game: pack.config.game, version: pack.config.version, size: bytes.length, counts });
  }
  fs.writeFileSync(path.join(folder, "index.json"), JSON.stringify({ packs }, null, 2) + "\n");
  console.log("Listed " + packs.length + " packs in packs/index.json");
})().catch(error => { console.error(error.message); process.exit(1); });
