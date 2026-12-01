// Writes the built-in example (the checklist in index.html) as a pack zip, so it can be kept
// and loaded like any other pack.  Run from the project folder:
//   node tools/export_example_pack.js [output.zip]
// The page itself still carries the example inside index.html, so it opens from a file with no
// server; this zip is the same checklist as a file of its own.
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const block = id => html.match(new RegExp('<script id="' + id + '">([\\s\\S]*?)</script>'))[1];

const context = vm.createContext({ TextEncoder, TextDecoder, Blob, DecompressionStream, console });
vm.runInContext(block("data"), context);
vm.runInContext(block("pack") + "\n;this.exampleZip = async () => {\n" +
  "  const read = readPack(EXAMPLE_PACK);\n" +
  "  if (!read.pack) throw new Error('The built-in example is not a valid pack: ' + read.errors.join('; '));\n" +
  "  return packToZip(read.pack);\n};", context);

const output = process.argv[2] || path.join(root, "packs", "conkers-bad-fur-day.zip");
Promise.resolve(context.exampleZip()).then(bytes => {
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, Buffer.from(bytes));
  console.log("Wrote " + path.resolve(output) + " (" + bytes.length + " bytes)");
}).catch(error => { console.error(error.message); process.exit(1); });
