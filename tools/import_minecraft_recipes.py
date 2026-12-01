"""Build a personal ModularChecklist pack from Minecraft Java recipe data.

Use --latest to resolve the stable release through Mojang's launcher manifest.
The client is read as a ZIP. Nothing is installed, executed or extracted.
Build local thumbnails from original textures and inventory models.

The pack holds every file the page reads: the catalog (items with icons, categories and the
areas where each can be obtained), the item categories with a colour each, the stations (one
grid size per kind of crafting, tied to the catalog item named like it), the areas, and the recipes.
"""

import argparse
import base64
from collections import defaultdict
import hashlib
import json
import math
import os
import re
import struct
import sys
import zlib
from functools import cache
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, build_opener
from zipfile import ZIP_DEFLATED, BadZipFile, ZipFile

from minecraft_model_icons import PNG_HEADER, atlas_box, decode_png, preview_box, render_boxes, render_layers


MANIFEST = "https://piston-meta.mojang.com/mc/game/version_manifest_v2.json"
MOJANG_HOSTS = {"piston-meta.mojang.com", "piston-data.mojang.com"}
MAX_METADATA = 4 * 1024 * 1024
MAX_CLIENT = 512 * 1024 * 1024
DATA = "data/minecraft/"
ASSETS = "assets/minecraft/"
STATIONS = {
    "smelting": "Furnace", "blasting": "Blast Furnace", "smoking": "Smoker",
    "campfire_cooking": "Campfire", "stonecutting": "Stonecutter",
    "smithing_transform": "Smithing Table", "smithing_trim": "Smithing Table",
    "brewing": "Brewing Stand",
}
HEAD_SKINS = {
    "creeper": "entity/creeper/creeper",
    "dragon": "entity/enderdragon/dragon",
    "piglin": "entity/piglin/piglin",
    "player": "entity/player/wide/steve",
    "skeleton": "entity/skeleton/skeleton",
    "wither_skeleton": "entity/skeleton/wither_skeleton",
    "zombie": "entity/zombie/zombie",
}
# Vanilla Java 26.3 effect colors from MobEffects and Potions. The Turtle Master
# blends Slowness and Resistance, weighted by each effect's level.
POTION_COLORS = {
    "night_vision": 0xC2FF66,
    "invisibility": 0xF6F6F6,
    "leaping": 0xFDFF84,
    "fire_resistance": 0xFF9900,
    "swiftness": 0x33EBFF,
    "slowness": 0x8BAFE0,
    "turtle_master": 0x8D82E6,
    "strong_turtle_master": 0x8D85E6,
    "water_breathing": 0x98DAC0,
    "healing": 0xF82423,
    "harming": 0xA9656A,
    "poison": 0x87A363,
    "regeneration": 0xCD5CAB,
    "strength": 0xFFC700,
    "weakness": 0x484D48,
    "luck": 0x59C106,
    "slow_falling": 0xF3CFB9,
    "wind_charged": 0xBDC9FF,
    "weaving": 0x78695A,
    "oozing": 0x99FFA3,
    "infested": 0x8C9B8C,
}


def minecraft_path(value):
    namespace, sep, path = value.partition(":")
    if sep and namespace != "minecraft":
        raise ValueError(f"Unexpected namespace in vanilla client: {value}")
    return path if sep else namespace


def release_slug(version):
    if not isinstance(version, str) or not re.fullmatch(r"[a-z0-9][a-z0-9._-]{0,20}", version.lower()):
        raise ValueError(f"Unrecognized Java release ID: {version!r}")
    return re.sub(r"[._-]+", "-", version.lower()).rstrip("-")


def require_mojang_url(url):
    parsed = urlsplit(url)
    if (parsed.scheme != "https" or parsed.hostname not in MOJANG_HOSTS or parsed.port not in (None, 443)
            or parsed.username or parsed.password):
        raise ValueError(f"Unexpected Mojang download URL: {url}")


class MojangRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        require_mojang_url(newurl)
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def open_mojang(url):
    require_mojang_url(url)
    return build_opener(MojangRedirect()).open(url, timeout=30)


def fetch_json(url, sha1=None):
    with open_mojang(url) as response:
        body = response.read(MAX_METADATA + 1)
    if len(body) > MAX_METADATA:
        raise ValueError("Mojang metadata exceeds the size limit.")
    if sha1 and hashlib.sha1(body).hexdigest() != sha1:
        raise ValueError("Mojang release metadata failed its checksum.")
    return json.loads(body)


def latest_release():
    manifest = fetch_json(MANIFEST)
    version = manifest["latest"]["release"]
    release_slug(version)
    entry = next((entry for entry in manifest["versions"]
                  if entry["id"] == version and entry["type"] == "release"), None)
    if not entry:
        raise ValueError("Mojang's manifest does not contain its latest stable release.")
    metadata = fetch_json(entry["url"], entry["sha1"])
    if metadata["id"] != version or metadata["type"] != "release":
        raise ValueError("Mojang returned metadata for a different version.")
    download = metadata["downloads"]["client"]
    require_mojang_url(download["url"])
    if not re.fullmatch(r"[0-9a-f]{40}", download["sha1"]) or not 1 <= download["size"] <= MAX_CLIENT:
        raise ValueError("Unexpected client size or checksum in the release metadata.")
    return version, download


def minecraft_directory():
    if os.name == "nt" and os.environ.get("APPDATA"):
        return Path(os.environ["APPDATA"]) / ".minecraft"
    if sys.platform == "darwin":
        return Path.home() / "Library/Application Support/minecraft"
    return Path.home() / ".minecraft"


def matches_client(path, download):
    if not path.is_file() or path.stat().st_size != download["size"]:
        return False
    with path.open("rb") as file:
        return hashlib.file_digest(file, "sha1").hexdigest() == download["sha1"]


def resolve_client(version, download, installed_dir, cache_dir):
    installed = installed_dir / "versions" / version / f"{version}.jar"
    cached = cache_dir / f"{release_slug(version)}-{download['sha1']}.jar"
    for candidate in (installed, cached):
        if matches_client(candidate, download):
            print(f"Using verified client: {candidate}")
            return candidate

    cache_dir.mkdir(parents=True, exist_ok=True)
    print(f"Downloading official Minecraft Java {version} client…")
    with TemporaryDirectory(prefix="download-", dir=cache_dir) as temporary:
        staged = Path(temporary) / "client.jar"
        size = 0
        sha1 = hashlib.sha1()
        with open_mojang(download["url"]) as response, staged.open("xb") as file:
            while chunk := response.read(1024 * 1024):
                size += len(chunk)
                if size > download["size"]:
                    raise ValueError("The downloaded client exceeded the advertised size.")
                sha1.update(chunk)
                file.write(chunk)
        if size != download["size"] or sha1.hexdigest() != download["sha1"]:
            raise ValueError("The downloaded client did not match Mojang's size and checksum.")
        staged.replace(cached)
    return cached


class Client:
    def __init__(self, source, textures):
        self.source = source
        self.names = set(source.namelist())
        self.version = self.json("version.json")["id"]
        release_slug(self.version)
        self.lang = self.json(ASSETS + "lang/en_us.json")
        self.textures = textures
        self.catalog = {}
        self.potions = set()

    @cache
    def json(self, name):
        return json.loads(self.source.read(name))

    def definitions(self, prefix):
        return [name for name in sorted(self.names) if name.startswith(prefix) and name.endswith(".json")]

    @cache
    def tag(self, registry, name, trail=()):
        if name in trail:
            raise ValueError(f"Circular {registry} tag: {name}")
        file = DATA + f"tags/{registry}/{name}.json"
        values = self.json(file)["values"]
        ids = []
        for value in values:
            required = not isinstance(value, dict) or value.get("required", True)
            identifier = value["id"] if isinstance(value, dict) else value
            try:
                ids.extend(self.registry_choices(identifier, registry, trail + (name,)))
            except KeyError:
                if required:
                    raise
        return tuple(dict.fromkeys(ids))

    def registry_choices(self, value, registry, trail=()):
        if isinstance(value, list):
            return list(dict.fromkeys(item for entry in value for item in self.registry_choices(entry, registry, trail)))
        if isinstance(value, dict):
            if "item" in value:
                return self.registry_choices(value["item"], registry, trail)
            if "tag" in value:
                return self.registry_choices("#" + value["tag"], registry, trail)
            raise ValueError(f"Unsupported ingredient: {value}")
        if value.startswith("#"):
            return self.tag(registry, minecraft_path(value[1:]), trail)
        return [minecraft_path(value)]

    @cache
    def model_data(self, model):
        data, seen = {"textures": {}, "elements": [], "gui": {}}, set()
        while model and model not in seen:
            seen.add(model)
            file = ASSETS + f"models/{minecraft_path(model)}.json"
            if file not in self.names:
                break
            document = self.json(file)
            sources = {key: value["sprite"] if isinstance(value, dict) else value
                       for key, value in document.get("textures", {}).items()}
            data["textures"] = {**sources, **data["textures"]}
            if not data["elements"] and "elements" in document:
                data["elements"] = document["elements"]
            data["gui"] = {**document.get("display", {}).get("gui", {}), **data["gui"]}
            model = document.get("parent")
        return data

    @staticmethod
    def texture_name(textures, value):
        aliases = set()
        while value and value.startswith("#") and value not in aliases:
            aliases.add(value)
            value = textures.get(value[1:])
        if value and not value.startswith("#"):
            return minecraft_path(value)
        return None

    def model_textures(self, model):
        textures = self.model_data(model)["textures"]
        preferred = ["layer0", "all", "front", "side", "top", "particle"]
        for key in [*preferred, *textures]:
            value = self.texture_name(textures, textures.get(key))
            if value:
                return value
        return None

    def model_refs(self, value):
        if isinstance(value, dict):
            for key in ("model", "base"):
                entry = value.get(key)
                if isinstance(entry, str):
                    yield entry
            for key in ("fallback", "default", "on_false", "on_true", "model", "models", "entries", "cases"):
                yield from self.model_refs(value.get(key))
        elif isinstance(value, list):
            for entry in value:
                yield from self.model_refs(entry)

    @cache
    def icon(self, item):
        if not self.textures:
            return ""
        model_file = ASSETS + f"items/{item}.json"
        models = self.model_refs(self.json(model_file)) if model_file in self.names else ()
        candidates = [f"item/{item}", *(self.model_textures(model) for model in models),
                      f"block/{item}", f"block/{item}_front", f"block/{item}_side", f"block/{item}_top"]
        for texture in dict.fromkeys(candidates):
            file = ASSETS + f"textures/{texture}.png"
            if texture is None or file not in self.names:
                continue
            data = self.source.read(file)
            if not data.startswith(PNG_HEADER) or len(data) < 24:
                continue
            width, height = struct.unpack_from(">II", data, 16)
            if 1 <= width <= 64 and 1 <= height <= 128 and len(data) <= 9700:
                return "data:image/png;base64," + base64.b64encode(data).decode("ascii")
        return ""

    @cache
    def texture_pixels(self, texture):
        file = ASSETS + f"textures/{texture}.png"
        if texture and file in self.names:
            return decode_png(self.source.read(file))
        return None

    def item_model_parts(self, definition, offset=(0, 0, 0)):
        if not definition:
            return
        kind = minecraft_path(definition["type"])
        transform = definition.get("transformation")
        if isinstance(transform, dict):
            position = transform.get("translation", [0, 0, 0])
            offset = tuple(old + 16 * shift for old, shift in zip(offset, position))
        if kind == "model":
            yield self.model_data(definition["model"]), offset, definition.get("tints", [])
        elif kind == "composite":
            for entry in definition["models"]:
                yield from self.item_model_parts(entry, offset)
        elif kind in {"select", "condition", "range_dispatch"}:
            yield from self.item_model_parts(definition.get("fallback") or definition.get("on_false"), offset)
        elif kind == "special":
            preview = self.special_preview(definition["model"])
            if preview:
                yield preview, (0, 0, 0), []

    def special_preview(self, definition):
        # Entity-rendered items have textures in the asset bundle but no JSON
        # geometry. Use simple previews built from their textures or material.
        kind = minecraft_path(definition["type"])
        rotation = [25, 155, 0]
        if kind == "banner":
            wood = "block/oak_planks"
            cloth = "block/" + definition["color"] + "_wool"
            if not self.texture_pixels(cloth):
                return None
            elements = [
                preview_box((7.3, 0, 7.3), (8.7, 17, 8.7), wood),
                preview_box((2, 15, 7), (14, 16, 9), wood),
                preview_box((3, 4, 6), (13, 15, 7), cloth),
            ]
        elif kind == "chest":
            rotation = [25, 30, 0]
            skin = "entity/chest/" + minecraft_path(definition["texture"])
            atlas = self.texture_pixels(skin)
            if not atlas:
                return None
            elements = [
                atlas_box((1, 0, 1), (15, 10, 15), skin, (0, 19), (14, 10, 14), atlas),
                atlas_box((1, 10, 1), (15, 15, 15), skin, (0, 0), (14, 5, 14), atlas),
                atlas_box((7, 7, 15), (9, 11, 16), skin, (0, 0), (2, 4, 1), atlas),
            ]
        elif kind in {"head", "player_head"}:
            head = definition.get("kind", "player")
            skin = HEAD_SKINS.get(head)
            atlas = self.texture_pixels(skin)
            if not atlas:
                return None
            if head == "dragon":
                elements = [
                    atlas_box((0, 0, 5), (10, 10, 15), skin, (112, 30), (16, 16, 16), atlas),
                    atlas_box((1, 1, 0), (9, 5, 5), skin, (176, 44), (12, 5, 16), atlas),
                ]
            else:
                width = 10 if head == "piglin" else 8
                elements = [atlas_box((0, 0, 0), (width, 8, 8), skin, (0, 0), (width, 8, 8), atlas)]
        elif kind == "shulker_box":
            rotation = [25, 30, 0]
            skin = "entity/shulker/" + minecraft_path(definition["texture"])
            atlas = self.texture_pixels(skin)
            if not atlas:
                return None
            elements = [  # the base, and the closed lid over its top
                atlas_box((0, 0, 0), (16, 8, 16), skin, (0, 28), (16, 8, 16), atlas),
                atlas_box((-0.05, 4, -0.05), (16.05, 16, 16.05), skin, (0, 0), (16, 12, 16), atlas),
            ]
        elif kind == "decorated_pot":
            side = "entity/decorated_pot/decorated_pot_side"
            if not self.texture_pixels(side):
                return None
            elements = [preview_box((1, 0, 1), (15, 13, 15), side), preview_box((4, 13, 4), (12, 16, 12), side)]
        elif kind == "conduit":
            skin = "entity/conduit/base"
            atlas = self.texture_pixels(skin)
            if not atlas:
                return None
            elements = [atlas_box((3, 3, 3), (13, 13, 13), skin, (0, 0), (6, 6, 6), atlas)]
        elif kind == "shield":
            # the model only names a plank as its particle, so the plate and handle are drawn from the shield's texture
            rotation = [0, 0, 0]
            skin = "entity/shield/shield_base"
            atlas = self.texture_pixels(skin)
            if not atlas:
                return None
            elements = [
                atlas_box((3.65, 0, 7.6), (12.35, 16, 8.4), skin, (0, 0), (12, 22, 1), atlas),
                atlas_box((7.27, 5.8, 8.4), (8.73, 10.2, 12.8), skin, (26, 0), (2, 6, 6), atlas),
            ]
        elif kind == "copper_golem_statue":
            skin = minecraft_path(definition["texture"]).removeprefix("textures/").removesuffix(".png")
            atlas = self.texture_pixels(skin)
            if not atlas:
                return None
            elements = [
                atlas_box((4, 3, 5), (12, 9, 11), skin, (0, 15), (8, 6, 6), atlas),
                atlas_box((4, 9, 3), (12, 14, 13), skin, (0, 0), (8, 5, 10), atlas),
                atlas_box((7, 14, 6), (9, 17, 8), skin, (37, 0), (4, 4, 4), atlas),
            ]
        else:
            return None
        return {"textures": {}, "elements": elements, "gui": {"rotation": rotation}}

    @cache
    def render_icon(self, item, potion=""):
        path = ASSETS + f"items/{item}.json"
        if path not in self.names:
            return ""
        try:
            parts = list(self.item_model_parts(self.json(path)["model"]))
            if parts and all(model["elements"] for model, _, _ in parts):
                icon = render_boxes([(model, offset) for model, offset, _ in parts], self.texture_pixels, self.texture_name)
            elif len(parts) == 1:
                model, _, tints = parts[0]
                textures = model["textures"]
                layers = []
                for key in sorted((key for key in textures if re.fullmatch(r"layer\d+", key)), key=lambda key: int(key[5:])):
                    index = int(key[5:])
                    texture = self.texture_pixels(self.texture_name(textures, textures[key]))
                    if not texture:
                        continue
                    tint = tints[index] if index < len(tints) else {}
                    color = tint.get("default", tint.get("value", -1))
                    if tint.get("type") == "minecraft:potion":
                        base = potion.removeprefix("long_").removeprefix("strong_")
                        color = POTION_COLORS.get(potion, POTION_COLORS.get(base, color))
                    if not isinstance(color, int):
                        color = -1
                    layers.append((texture, tuple((color >> shift) & 255 for shift in (16, 8, 0))))
                icon = render_layers(layers) if len(layers) > 1 or tints else None
            else:
                icon = None
        except (KeyError, TypeError, IndexError, ValueError, struct.error, zlib.error):
            return ""
        return "data:image/png;base64," + base64.b64encode(icon).decode("ascii") if icon else ""

    def improve_shared_icons(self):
        shared = defaultdict(list)
        for (item, _), entry in self.catalog.items():
            if entry.get("icon"):
                shared[entry["icon"]].append((item, entry))
        for group in shared.values():
            if len({item for item, _ in group}) < 2:
                continue
            for item, entry in group:
                if icon := self.render_icon(item):
                    entry["icon"] = icon

    @cache
    def special_model(self, item):
        """True when the game draws the item with code of its own (shulker boxes, shields, chests...)."""
        path = ASSETS + f"items/{item}.json"
        found, todo = False, [self.json(path)["model"]] if path in self.names else []
        while todo and not found:
            node = todo.pop()
            if isinstance(node, dict):
                found = node.get("type") == "minecraft:special"
                todo.extend(node.values())
            elif isinstance(node, list):
                todo.extend(node)
        return found

    def item_id(self, item, potion=""):
        key = item, potion
        if key in self.catalog:
            return self.catalog[key]["id"]
        item_key, block_key = "item.minecraft." + item, "block.minecraft." + item
        name = self.lang.get(item_key) or self.lang.get(block_key) or human(item)
        category = "Blocks" if block_key in self.lang else "Items"
        if potion:
            base = potion.removeprefix("long_").removeprefix("strong_")
            name = self.lang.get(f"{item_key}.effect.{potion}") or self.lang.get(f"{item_key}.effect.{base}") or f"{name}: {human(base)}"
            if potion.startswith("long_"):
                name += " (Extended)"
            elif potion.startswith("strong_"):
                name += " (Strong)"
            category = "Potions"
        entry = {"id": f"item-{len(self.catalog)+1}", "name": name, "category": category}
        # potions and items the game draws itself get a drawing; the rest start from their flat picture
        icon = self.render_icon(item, potion) if self.textures and (potion or self.special_model(item)) else ""
        icon = icon or self.icon(item)
        if icon:
            entry["icon"] = icon
        self.catalog[key] = entry
        return entry["id"]

    def stack(self, ingredient, qty=1, potions=None):
        ids = [self.item_id(item, potion) for item in self.registry_choices(ingredient, "item") for potion in (potions or [""])]
        if not ids:
            raise ValueError(f"Empty ingredient: {ingredient}")
        value = {"item": ids[0], "qty": qty}
        if len(ids) > 1:
            value["alternatives"] = ids[1:]
        return value

    def result(self, value):
        if isinstance(value, str):
            return self.stack(value)
        potion = value.get("components", {}).get("minecraft:potion_contents", {}).get("potion")
        return self.stack(value["id"], value.get("count", 1), [minecraft_path(potion)] if potion else None)

    def recipe(self, file, index):
        raw = self.json(file)
        kind = minecraft_path(raw["type"])
        key = file.removeprefix(DATA + "recipe/").removesuffix(".json")
        row_size, slots, note = None, [], ""
        title, pattern = human(key.split("/")[-1]), "station"
        station = STATIONS.get(kind, "Crafting Table")
        result = raw.get("result")
        output = [self.result(result)] if result and (isinstance(result,str) or result.get("id")) else []

        def ingredients(*keys):
            return [self.stack(raw[k]) for k in keys]

        if kind == "crafting_shaped":
            pattern, row_size = "shaped", len(raw["pattern"][0])
            slots = [self.stack(raw["key"][symbol]) if symbol != " " else None for row in raw["pattern"] for symbol in row]
        elif kind == "crafting_shapeless":
            pattern = "unordered"
            slots = [self.stack(value) for value in raw["ingredients"]]
        elif kind in {"smelting", "blasting", "smoking", "campfire_cooking", "stonecutting"}:
            slots = ingredients("ingredient")
            if "cookingtime" in raw:
                note = f"Cooking time: {raw['cookingtime']/20:g} seconds. Experience: {raw.get('experience',0):g}."
        elif kind == "smithing_transform":
            slots = ingredients("template", "base", "addition")
            note = "Slots from left to right: template, base item, material."
        elif kind == "smithing_trim":
            slots = ingredients("template", "base", "addition")
            output = ingredients("base")
            note = f"Adds the {human(minecraft_path(raw['pattern']))} trim to the chosen armor. Slots: template, armor, trim material."
        elif kind == "brewing":
            first = raw["input"]
            potions = self.registry_choices(first["potion_contents"]["potions"], "potion")
            slots = [self.stack(first["item"],potions=potions), self.stack(raw["reagent"]["item"])]
            output = [self.result(raw["output"])]
            title = next(entry["name"] for entry in self.catalog.values() if entry["id"] == output[0]["item"])
            note = "Slots: potion input, reagent. The brewing stand also needs fuel."
        elif kind == "crafting_decorated_pot":
            row_size, pattern = 3, "shaped"
            slots = [None,self.stack(raw["back"]),None,self.stack(raw["left"]),None,self.stack(raw["right"]),None,self.stack(raw["front"]),None]
        elif kind == "crafting_imbue":
            row_size, pattern = 3, "shaped"
            material = self.stack(raw["material"])
            source = self.stack(raw["source"],potions=sorted(self.potions))
            slots = [material]*4+[source]+[material]*4
            note = "The arrows take their effect from the lingering potion."
        elif kind == "crafting_dye":
            pattern, slots = "special", ingredients("target","dye")
            note = "The displayed item is the base item. Its color depends on the dyes used."
        elif kind == "crafting_transmute":
            pattern, slots = "unordered", ingredients("input","material")
            if not output:
                pattern, output = "special", ingredients("input")
                count = raw["material_count"]
                note = f"The result copies the input map. Use {count['min']}–{count['max']} empty maps."
        elif kind.startswith("crafting_special_"):
            pattern = "special"
            subtype = kind.removeprefix("crafting_special_")
            if subtype == "bannerduplicate":
                slots = ingredients("banner","banner")
                note = "Use a patterned banner and a blank banner of the same color."
            elif subtype == "bookcloning":
                slots = ingredients("source","material")
                note = "Copies the written book into writable books. The output depends on the source book and number of blanks."
            elif subtype == "firework_rocket":
                slots = ingredients("shell","fuel","star")
                note = "Paper and gunpowder make the rocket. Firework stars are optional. The gunpowder and stars change the result."
            elif subtype == "firework_star":
                slots = ingredients("fuel","dye")+[self.stack(list(raw["shapes"].values()))]+ingredients("trail","twinkle")
                note = "Gunpowder and dye make the star. The remaining slots show optional shape and effect modifiers."
            elif subtype == "firework_star_fade":
                slots = ingredients("target","dye")
                note = "Dye changes the fade color of the input firework star."
            elif subtype == "mapextending":
                row_size = 3
                paper = self.stack(raw["material"])
                slots = [paper]*4+[self.stack(raw["map"])]+[paper]*4
                output = ingredients("map")
                note = "Surround an eligible map with paper. The result is a zoomed-out version of that map."
            elif subtype == "repairitem":
                target = self.stack("#minecraft:enchantable/durability")
                slots, output = [target,target], [target]
                note = "Combine two damaged copies of the same repairable item. The result and durability depend on the inputs."
            elif subtype == "shielddecoration":
                slots = ingredients("target","banner")
                note = "The shield takes its pattern from the chosen banner."
            else:
                raise ValueError(f"Unhandled special recipe: {file}")
        else:
            raise ValueError(f"Unhandled recipe type: {file} ({kind})")
        if not slots or not output:
            raise ValueError(f"Missing ingredients or result: {file}")
        cols = row_size or min(len(slots),3)
        rows = math.ceil(len(slots)/cols)
        slots = slots + [None]*(cols*rows-len(slots))
        return {"id": f"recipe-{index}", "title": title, "station": station, "kind": pattern,
                "cols": cols, "rows": rows, "slots": slots, "outputs": output, **({"note": note} if note else {})}

    def source_name(self, kind, stem):
        first = stem.split("/")[0]
        if kind == "blocks":
            return self.lang.get("block.minecraft." + stem) or human(stem)
        if kind == "entities":
            return self.lang.get("entity.minecraft." + first) or human(first)
        words = human(stem).split()  # "village/village_mason" reads "Village Mason"
        return " ".join(word for n, word in enumerate(words) if n == 0 or word != words[n - 1])

    def describe(self, recipes):
        """Give each catalog item its areas and, where the game has one, a description.

        Every area is a source named in the game's files: Crafted for anything a recipe makes,
        Mined for a block that only drops itself, and each villager, mob, chest, block and other
        loot table that gives the item. An item nothing gives has no area.
        """
        made = set()
        for recipe in recipes:
            for stack in recipe["outputs"]:
                if recipe["kind"] == "special" and stack.get("alternatives"):
                    continue  # a rule for a whole tag of items, such as repairing
                made.update([stack["item"], *stack.get("alternatives", [])])
        kinds = ("blocks", "entities", "chests", "other", "trades")
        sources = {kind: defaultdict(set) for kind in kinds}
        itself = set()
        prefix = DATA + "loot_table/"
        for path in self.definitions(prefix):
            rel = path.removeprefix(prefix).removesuffix(".json")
            top, _, stem = rel.partition("/")
            if top in ("blocks", "entities", "chests"):
                kind, name = top, self.source_name(top, stem)
            else:  # fishing, brushing, shearing, spawners and the rest
                kind, name = "other", human(rel.removeprefix("gameplay/"))
            for item in loot_items(self.json(path)):
                if kind == "blocks" and item == stem:
                    itself.add(item)
                else:
                    sources[kind][item].add(name)
        trades = DATA + "villager_trade/"
        for path in self.definitions(trades):
            gives = self.json(path).get("gives")
            if isinstance(gives, dict) and isinstance(gives.get("id"), str):
                sources["trades"][minecraft_path(gives["id"])].add(human(path.removeprefix(trades).split("/")[0]))
        claimed = {"Crafted": "crafted", "Mined": "mined"}
        labels = {"blocks": "block", "entities": "mob", "chests": "chest", "other": "loot", "trades": "villager"}

        def area_name(kind, name):  # two kinds of source with one name keep it apart
            return name if claimed.setdefault(name, kind) == kind else f"{name} ({labels[kind]})"

        listed = {}
        for (item, potion), entry in self.catalog.items():
            found = []
            if entry["id"] in made:
                found.append(("crafted", "Crafted"))
            if item in itself and not potion and entry["id"] not in made:
                found.append(("mined", "Mined"))
            if not potion:
                for kind in kinds:
                    found.extend((kind, area_name(kind, name)) for name in sorted(sources[kind][item]))
            areas = list(dict.fromkeys(name for _, name in found))
            for kind, name in found:
                listed.setdefault(name, kind)
            if areas:
                entry["areas"] = areas
            text = None if potion else self.lang.get(f"item.minecraft.{item}.desc")
            if text:
                entry["description"] = fit([text.rstrip(".") + "."])
        colors = {"crafted": "blue", "mined": "gold", "blocks": "gold", "entities": "red", "chests": "purple", "trades": "#34d399", "other": "#9ca3af"}
        order = ["crafted", "mined", "trades", "entities", "chests", "blocks", "other"]
        return [{"name": name, "color": colors[kind]} for name, kind in sorted(listed.items(), key=lambda pair: (order.index(pair[1]), pair[0]))]

    def make_pack(self):
        sources = self.definitions(DATA + "recipe/")
        if not sources:
            raise ValueError(f"Java {self.version} does not contain the supported vanilla recipe format.")
        for path in self.definitions(ASSETS + "items/"):
            item = path.removeprefix(ASSETS + "items/").removesuffix(".json")
            if item != "air":
                self.item_id(item)
        for source in sources:
            recipe = self.json(source)
            if recipe["type"] == "minecraft:brewing":
                for potion in self.registry_choices(recipe["input"]["potion_contents"]["potions"], "potion"):
                    self.potions.add(potion)
                self.potions.add(minecraft_path(recipe["output"]["components"]["minecraft:potion_contents"]["potion"]))
        recipes = []
        for index,path in enumerate(sources,1):
            try:
                recipes.append(self.recipe(path,index))
            except (KeyError, AttributeError, IndexError, TypeError, ValueError) as error:
                raise ValueError(f"Java {self.version}: could not convert {path}: {error}") from error
        self.improve_shared_icons()
        areas = self.describe(recipes)
        grids = {}
        for recipe in recipes:  # each station is as big as its biggest recipe
            if recipe["station"]:
                cols, rows = grids.get(recipe["station"], (1, 1))
                grids[recipe["station"]] = (max(cols, recipe["cols"]), max(rows, recipe["rows"]))
        stations = [{"name": name, "cols": cols, "rows": rows} for name, (cols, rows) in sorted(grids.items())]
        items = {entry["name"].lower(): entry["id"] for entry in self.catalog.values() if entry.get("icon")}
        for station in stations:  # a station is tied to the item named like it, and wears its icon
            if station["name"].lower() in items:
                station["item"] = items[station["name"].lower()]
        version = self.version
        key = release_slug(version)
        credits_url = ("https://www.minecraft.net/en-us/article/minecraft-java-edition-26-3" if version == "26.3" else
                       "https://feedback.minecraft.net/hc/en-us/sections/360001186971-Release-Changelogs")
        return {
            "config": {"format": 1, "game": f"Minecraft Java {version}", "version": "1.8.3",
                       "saveId": f"minecraft-java-{key}-local-catalog",
                       "storagePrefix": f"minecraft_java_{key.replace('-', '_')}_",
                       "exportName": f"minecraft-java-{key}"},
            "categories": [], "areas": areas, "gear": [], "cards": [], "codes": [],
            "credits": [{"author":"Mojang Studios", "title":f"Minecraft Java {version} client data", "url":credits_url}],
            "history": {"retired": [], "stepKeys": {}},
            "catalog": list(self.catalog.values()), "stations": stations, "recipes": recipes,
            "itemcategories": [{"name": name, "color": color} for name, color in (("Blocks", "gold"), ("Items", "blue"), ("Potions", "purple"))
                               if any(entry["category"] == name for entry in self.catalog.values())],
        }


def human(key):
    return key.replace("_"," ").replace("/"," ").title()


def loot_items(node):
    """Every item a loot table can give."""
    if isinstance(node, dict):
        if node.get("type") == "minecraft:item" and isinstance(node.get("name"), str):
            yield minecraft_path(node["name"])
        for value in node.values():
            yield from loot_items(value)
    elif isinstance(node, list):
        for value in node:
            yield from loot_items(value)


def fit(sentences, limit=500):
    """Whole sentences up to the limit; the first one is cut if it alone is too long."""
    text = ""
    for sentence in sentences:
        if len(text) + len(sentence) + (1 if text else 0) > limit:
            break
        text = (text + " " + sentence).strip()
    return text or (sentences[0][:limit - 1] + "…" if sentences else "")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("client", nargs="?", type=Path, help="Path to a compatible local Java client JAR")
    parser.add_argument("output", nargs="?", type=Path, help="New checklist ZIP for a specified client")
    parser.add_argument("--latest", action="store_true", help="Find and build the latest stable Java release")
    parser.add_argument("--output-dir", type=Path, default=Path("local-packs/latest"), help="Directory for --latest output")
    parser.add_argument("--minecraft-dir", type=Path, default=minecraft_directory(), help="Launcher game directory")
    parser.add_argument("--no-textures", action="store_true", help="Leave original textures out of the export")
    args = parser.parse_args()
    if args.latest and (args.client or args.output):
        parser.error("--latest cannot be combined with a local client or positional output path")
    if not args.latest and not (args.client and args.output):
        parser.error("use --latest or supply a local client JAR and an output ZIP")
    try:
        client_path, output = args.client, args.output
        if args.latest:
            version, download = latest_release()
            print(f"Latest stable Minecraft Java release: {version}", flush=True)
            suffix = "-no-textures" if args.no_textures else ""
            output = args.output_dir / f"minecraft-java-{release_slug(version)}-recipes{suffix}.zip"
            if output.exists():
                raise FileExistsError(f"{output} already exists. Choose another --output-dir.")
            client_path = resolve_client(version, download, args.minecraft_dir, Path("local-packs/.minecraft-downloads"))
        with ZipFile(client_path) as jar:
            pack = Client(jar, not args.no_textures).make_pack()
        output.parent.mkdir(parents=True, exist_ok=True)
        with ZipFile(output, "x", ZIP_DEFLATED) as out:
            for name, value in pack.items():
                out.writestr(name + ".json", json.dumps(value, ensure_ascii=False, separators=(",",":")))
    except (OSError, KeyError, TypeError, ValueError, BadZipFile) as error:
        parser.exit(1, f"Could not build the Minecraft recipe pack: {error}\n")
    items = pack["catalog"]
    print(f"{len(pack['recipes'])} recipe files, {len(items)} catalog entries, {sum('icon' in i for i in items)} item thumbnails, "
          f"{len(pack['stations'])} stations, {len(pack['areas'])} areas, {len(pack['itemcategories'])} item categories")
    print(output.resolve())


if __name__ == "__main__":
    main()
