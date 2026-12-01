// A small crafting pack for the tests (not part of the page): five items with icons, four recipes,
// two stations and two areas. Run inside the page's context, where newPack and readPack exist.
// Demonstration icons are original bitmap drawings, not game assets.
function recipeDemoPack() {
  const pack = newPack("Minecraft Crafting Demo", "dem1").pack;
  pack.config.version = "1.2.0";
  pack.stations = [{"name": "Crafting grid", "cols": 2, "rows": 2}, {"name": "Crafting table", "cols": 3, "rows": 3}];
  pack.areas = [{"name": "Forest", "color": "gold"}, {"name": "Crafting", "color": "blue"}];
  pack.catalog = [
    {"id": "item-1", "name": "Oak Log", "category": "Materials", "description": "Wood from an oak tree. Chop it with any tool, or with bare hands.", "areas": ["Forest"], "icon": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAASklEQVR4nGNggIKHC6L/I2OYOFzy18laMIYpmOpvDFGELOmoroupCMQASSDTMEm4AmzGgxSjWAPTAZMA0SgOhUnAjcYGQIrQdQIAKKRxXNroxSUAAAAASUVORK5CYII="},
    {"id": "item-2", "name": "Oak Planks", "category": "Materials", "description": "Made from a log: one log gives four planks.", "area": "Crafting", "icon": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAAL0lEQVR4nGNgIAY8XBD9HxuGK/h1svb/VH9jFIyiAAQc1XX/I2PKrMBQQNAKfAAAFhlMjuuQsfQAAAAASUVORK5CYII="},
    {"id": "item-3", "name": "Stick", "category": "Materials", "description": "Two planks, one above the other, give four sticks. They are the handle of a tool.", "area": "Crafting", "icon": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAAIklEQVR4nGNgIBc8XBD9H6fkr5O1/6f6G2NXMBCSIIBPEgCRFB+bsJVzwQAAAABJRU5ErkJggg=="},
    {"id": "item-4", "name": "Crafting Table", "category": "Stations", "description": "Four planks in a square make one. It gives you the 3×3 grid.", "area": "Crafting", "icon": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAAQUlEQVR4nGNgIAY8XBD9H4R/nawF0zCMocBRXReMMRSg64SZBlcw1d/4PwiDdMPYIIyiAESDFCDz4QAmgYuPFwAAVLJG714e4UEAAAAASUVORK5CYII="},
    {"id": "item-5", "name": "Wooden Pickaxe", "category": "Tools", "description": "Three planks across the top and two sticks below, on a crafting table.", "area": "Crafting", "icon": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAAN0lEQVR4nGNggIKp/sb/QRjGRwEgiYcLouEYQ4Gjui5YN7JCrCbBFGJVABLE6Qa8kjCjcUoSAgB1GixFQf0f2QAAAABJRU5ErkJggg=="}
  ];
  pack.recipes = [
    {"id": "recipe-1", "title": "Cut Oak Planks", "station": "Crafting grid", "cols": 1, "rows": 1, "slots": [{"item": "item-1", "qty": 1}], "outputs": [{"item": "item-2", "qty": 4}]},
    {"id": "recipe-2", "title": "Shape Sticks", "station": "Crafting grid", "cols": 1, "rows": 2, "slots": [{"item": "item-2", "qty": 1}, {"item": "item-2", "qty": 1}], "outputs": [{"item": "item-3", "qty": 4}]},
    {"id": "recipe-3", "title": "Build a Crafting Table", "station": "Crafting grid", "cols": 2, "rows": 2, "slots": [{"item": "item-2", "qty": 1}, {"item": "item-2", "qty": 1}, {"item": "item-2", "qty": 1}, {"item": "item-2", "qty": 1}], "outputs": [{"item": "item-4", "qty": 1}]},
    {"id": "recipe-4", "title": "Craft a Wooden Pickaxe", "station": "Crafting table", "cols": 3, "rows": 3, "slots": [{"item": "item-2", "qty": 1}, {"item": "item-2", "qty": 1}, {"item": "item-2", "qty": 1}, null, {"item": "item-3", "qty": 1}, null, null, {"item": "item-3", "qty": 1}, null], "outputs": [{"item": "item-5", "qty": 1}]}
  ];
  return readPack(pack).pack;
}
