// Checks a checklist: syntax of index.html and the data in a pack.
//   node test/check.js [--snapshot]                    the example pack, packs/conkers-bad-fur-day.zip
//   node test/check.js path/to/pack.zip [--snapshot]   a zip, or a folder of the JSON files
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const block = id => {
  const m = html.match(new RegExp('<script id="' + id + '">([\\s\\S]*?)</script>'));
  if (!m) { console.error('FAIL: no <script id="' + id + '"> block'); process.exit(1); }
  return m[1];
};
const stop = errors => { console.error("FAIL\n" + errors.join("\n")); process.exit(1); };
for (const id of ["data", "pack", "app", "editor"]) new vm.Script(block(id)); // syntax

// Every control is made by the `widget` makers in index.html. A bare <button>, <input>, <select> or
// <textarea> anywhere else is a control that may not look or act like the rest.
{
  const made = html.indexOf("// ---- widget:"), end = html.indexOf("buildChrome();\n", made);
  const first = html.slice(0, made).split("\n").length, last = html.slice(0, end).split("\n").length;
  const bare = html.split("\n").map((line, n) => [n + 1, line])
    .filter(([n, line]) => (n < first || n > last) && !/^\s*\/\//.test(line) && /<(button|input|select|textarea)\b/.test(line));
  if (made < 0 || end < 0 || bare.length) stop(["Bare controls in index.html (use a `widget` maker, or add one):", ...bare.map(([n, line]) => "  " + n + ": " + line.trim().slice(0, 100))]);
}

const ctx = vm.createContext({ TextEncoder, TextDecoder, Blob, DecompressionStream });
vm.runInContext(block("data"), ctx);
vm.runInContext(block("pack"), ctx);
const run = code => vm.runInContext(code, ctx);

async function load(source) {
  if (!fs.statSync(source).isDirectory()) return run("readZip")(new Uint8Array(fs.readFileSync(source)));
  const files = {};
  for (const name of run("PACK_FILES")) {
    const file = path.join(source, name + ".json");
    if (!fs.existsSync(file)) continue;
    try { files[name] = JSON.parse(fs.readFileSync(file, "utf8").replace(/^﻿/, "")); }
    catch (e) { throw new Error(name + ".json: " + e.message); }
  }
  return files;
}

(async () => {
  const args = process.argv.slice(2);
  const given = args.find(a => !a.startsWith("--"));
  const source = given || path.join(__dirname, "..", "packs", "conkers-bad-fur-day.zip");
  // through JSON, so the page's code sees objects of its own kind
  const raw = JSON.stringify(await load(source));
  const { pack, errors, warnings } = run("readPack")(run("JSON").parse(raw));
  if (!pack) stop(errors);
  const problems = [...warnings];
  if (!/^\d+\.\d+\.\d+$/.test(run("APP_VERSION"))) problems.push("bad APP_VERSION");
  if (!/\.container \{[^}]*padding/.test(html)) problems.push("no side padding on phones");

  // A reworded step keeps its tick: compare with the step keys of earlier releases
  const keys = pack.cards.flatMap(i => i.steps.map(s => run("stepKeyOf")(i.id, s)));
  const snap = given ? given.replace(/[\\/]+$/, "") + ".step-keys.json" : path.join(__dirname, "step-keys.json");
  const seen = fs.existsSync(snap) ? JSON.parse(fs.readFileSync(snap, "utf8")) : [];
  const gone = new Set(pack.history.retired);
  for (const k of seen)
    if (!keys.includes(k) && !keys.includes(pack.history.stepKeys[k]) && !gone.has(k.split("~")[0])) problems.push("step reworded without a history mapping: " + k + " (that card's keys now: " + keys.filter(x => x.split("~")[0] === k.split("~")[0]).join(", ") + ")");

  // the Packs tab lists packs/index.json, which has to match the zips beside it
  const folder = path.join(__dirname, "..", "packs");
  if (fs.existsSync(folder)) {
    const zips = fs.readdirSync(folder).filter(name => name.endsWith(".zip")).sort();
    const listed = fs.existsSync(path.join(folder, "index.json")) ? JSON.parse(fs.readFileSync(path.join(folder, "index.json"), "utf8")).packs : [];
    const now = zips.map(name => name + ":" + fs.statSync(path.join(folder, name)).size).join();
    if (now !== listed.map(p => p.file + ":" + p.size).join()) problems.push("packs/index.json does not match the zips in packs/: run node tools/list_packs.js");
  }

  if (problems.length) stop(problems);
  if (args.includes("--snapshot")) fs.writeFileSync(snap, JSON.stringify([...new Set([...seen, ...keys])].sort()) + "\n");
  console.log("OK " + pack.cards.length + " cards, " + pack.gear.length + " gear, app v" + run("APP_VERSION") + ", checklist v" + pack.config.version);
})().catch(e => stop([e.message]));
