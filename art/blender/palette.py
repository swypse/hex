"""Snaps the wood, gray and accent colours of the open .blend to one shared palette.
Tribe materials (warriors-, aqua-, ... and the default Warriors robe, shield, flag), terrain and roofs' own hues stay."""
import re
import bpy

GRAYS = ["000000", "2C2C2C", "4C4C4C", "6C6C6C", "8C8C8C", "ACACAC", "C8C8C8", "E0E0E0", "F4F4F4", "FFFFFF"]
# ramps: top, left, right side of a model
WOOD_PALE = ("E8C89C",) * 3
WOOD_LIGHT = ("E2A24E", "BC7E36", "865424")
WOOD = ("A9713F", "8C5830", "613A1F")
WOOD_DARK = ("7A5036", "63402A", "452B1C")
WOOD_HOLE = ("33231A",) * 3
OLD_LIGHT, OLD, OLD_DARK = ("7C6A5E", "6C5B50", "4C3F38"), ("5A4A44", "4A3D38", "33291F"), ("3C312E", "362C29", "261E1C")
RED_LIGHT, RED, RED_MID, RED_DARK, RED_DEEP = "FF6B6B", "EB2B2B", "C62E2E", "A81C1C", "7A1212"
ORANGE_LIGHT, ORANGE, ORANGE_DARK = "FFB347", "FF8C00", "C8500F"
GOLD_LIGHT, GOLD, GOLD_DARK, GOLD_DEEP = "FFE98A", "FFD027", "FFA800", "C08A24"
BLUE_LIGHT, BLUE, BLUE_DARK = "8AB9FF", "4E97FF", "2E66BC"
GREEN_LIGHT, GREEN, GREEN_DARK = "B8EA66", "8CCB3A", "4C8428"
PURPLE_LIGHT, PURPLE, PURPLE_DARK = "C49AF4", "9A62E0", "6A38AE"

flat = lambda c: (c,) * 3
MAP = {
    # wood
    "wood": WOOD, "wood-beam": WOOD, "brace": WOOD_LIGHT, "bucket-floor": flat(WOOD_DARK[2]), "pole": WOOD_DARK, "round-shield": WOOD_DARK, "round-shield-line": flat(WOOD[0]),
    "pack": WOOD_DARK, "pack-flap": WOOD, "pack-pocket": WOOD, "strap": flat(WOOD_HOLE[0]), "trowel-handle": WOOD_DARK, "bow-string": WOOD_PALE,
    "ship-band": WOOD_DARK, "ship-hull": WOOD, "ship-deck": flat(WOOD[0]), "ship-pole": WOOD, "ship-rim": WOOD_LIGHT, "ship-dark": WOOD_HOLE,
    "pirate-ship-band": OLD_DARK, "pirate-ship-hull": OLD, "pirate-ship-pole": OLD, "pirate-ship-deck": flat(OLD_LIGHT[1]), "pirate-ship-rim": OLD_LIGHT,
    "bark": WOOD_DARK, "wood-end": WOOD_PALE, "plank": WOOD_LIGHT, "plank-b": WOOD_LIGHT, "post": (WOOD_PALE[0], WOOD_LIGHT[1], WOOD_LIGHT[2]), "post-dark": WOOD_DARK,
    "flagpole": WOOD_LIGHT, "sleeper": WOOD_DARK, "soil": WOOD, "pit-dark": flat(WOOD_DARK[2]), "granary-door": WOOD,
    "ui-slab-side-left": flat(WOOD[1]), "ui-slab-side-right": flat(WOOD[2]), "ui-bottle": flat(WOOD_DARK[1]), "ui-bottle-dark": flat(WOOD_HOLE[0]), "ui-bottle-shine": flat(WOOD[1]),
    "ui-log": flat(WOOD[1]), "ui-log-dark": flat(WOOD[2]), "ui-log-end": WOOD_PALE, "ui-log-ring": flat(WOOD[0]), "ui-fist-line": flat(WOOD[0]), "ui-map-route": flat(WOOD_LIGHT[1]), "ui-cork": WOOD_PALE,
    # grays that need their sides kept apart
    "horse": ("E0E0E0", "C8C8C8", "8C8C8C"), "horse-muzzle": flat("ACACAC"), "horse-leg-far": ("E0E0E0", "6C6C6C", "8C8C8C"), "cannon": ("6C6C6C", "4C4C4C", "2C2C2C"), "lance": ("4C4C4C", "2C2C2C", "2C2C2C"), "arrow": ("C8C8C8", "C8C8C8", "ACACAC"),
    "stone-shade": ("8C8C8C", "8C8C8C", "6C6C6C"), "neutral-trim": ("F4F4F4", "F4F4F4", "8C8C8C"), "catapult-stone": ("C8C8C8", "8C8C8C", "6C6C6C"),
    "ui-stone": flat("E0E0E0"), "ui-stone-mid": flat("8C8C8C"), "ui-stone-dark": flat("4C4C4C"),
    # accents
    "sword-guard": flat(RED), "cloth-red": (RED_LIGHT, RED, RED_DARK), "roof-red": (RED_DARK, RED_DARK, RED_DEEP), "roof-red-stripe": (RED_MID, RED_MID, RED_DARK), "pirate-sail-red": flat(RED_MID),
    "ui-red": flat(RED), "ui-red-dark": flat(RED_DARK), "ui-skull-red": flat(RED), "ui-skull-eye": flat(RED_DEEP), "ui-gem": flat(RED), "ui-gem-mid": flat(RED_MID), "ui-gem-dark": flat(RED_DEEP), "ui-gem-light": flat(RED_LIGHT),
    "ui-awning": flat(RED_LIGHT), "ui-awning-red": flat(RED), "ui-book-ribbon": flat(RED), "ui-flame-dark": flat(RED_DEEP),
    "ui-flame": flat(ORANGE_DARK), "ui-flame-core": flat(ORANGE), "ui-flame-gold": flat(GOLD), "pirate-ship-glow": flat(ORANGE), "spike": (ORANGE_LIGHT, ORANGE, ORANGE_DARK),
    "ui-gold": flat(GOLD), "ui-gold-dark": flat(GOLD_DARK), "ui-gold-light": flat(GOLD_LIGHT), "ui-sparkle": flat(GOLD), "ui-star": (GOLD_DARK, GOLD), "ui-coin": (GOLD_LIGHT, ORANGE_LIGHT), "ui-coin-rim": (ORANGE_LIGHT, GOLD_LIGHT),
    "ui-coin-eye": flat(ORANGE_LIGHT), "ui-net-line": flat(ORANGE_LIGHT), "ui-net-node": (ORANGE_LIGHT, GOLD), "ui-ore-dot-gold": flat(GOLD), "ui-ore-dot-dark": flat(GOLD_DEEP), "ui-ore-dot": flat(GOLD_LIGHT), "ui-book-star": flat(GOLD),
    "ui-bread": flat(GOLD_DARK), "ui-bread-light": flat(ORANGE_LIGHT), "ui-bread-cut": flat(GOLD_DEEP), "ui-map-dark": flat(GOLD_LIGHT), "gold": (GOLD_LIGHT, GOLD, GOLD_DEEP), "ship-glow": flat(GOLD), "bolt": flat(GOLD),
    "roof-blue": (BLUE, BLUE, BLUE_DARK), "roof-blue-stripe": (BLUE_LIGHT, BLUE_LIGHT, BLUE), "bow": (BLUE_DARK, BLUE_DARK, BLUE_DARK), "ui-blue": flat(BLUE), "ui-blue-dark": flat(BLUE_DARK), "ui-wave": flat(BLUE), "ui-wave-light": flat(BLUE_LIGHT),
    "ui-book-hinge": flat(BLUE_DARK),
    "ui-green": flat(GREEN), "leaf": (GREEN_LIGHT, GREEN, GREEN_DARK), "moss": (GREEN_LIGHT, GREEN, GREEN_DARK),
    "ore": (PURPLE_LIGHT, PURPLE, PURPLE_DARK), "ui-ore": flat(PURPLE_LIGHT), "ui-ore-mid": flat(PURPLE), "ui-ore-dark": flat(PURPLE_DARK), "ui-violet": flat(PURPLE),
}
TRIBE = re.compile(r"(warriors|barbarians|cats|aqua|forest|sand|villagers)-")
KEEP = {"ui-navy", "ui-navy-light", "soft-shadow", "guide-hex", "pirate-sail-dark", "ship-dark", "plaster", "steel-light"}
SIDE = {"Top": 0, "Left": 1, "Front left": 1, "Front right": 2, "Right": 2, "Back right": 2}

to_lin = lambda x: x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4
to_srgb = lambda x: 12.92 * x if x <= 0.0031308 else 1.055 * x ** (1 / 2.4) - 0.055
rgba = lambda h: [to_lin(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)] + [1]


def snap_gray(value):
    c = [round(to_srgb(min(1, max(0, x))) * 255) for x in value[:3]]
    if max(c) - min(c) > 20:
        return None
    level = sum(c) / 3
    return rgba(min(GRAYS, key=lambda g: abs(int(g[:2], 16) - level)))


def apply() -> None:
    for m in bpy.data.materials:
        if m.library or not m.node_tree or m.name in KEEP or TRIBE.match(m.name):
            continue
        ramp = MAP.get(m.name)
        for node in m.node_tree.nodes:
            if node.type == "GROUP" and any(s.name in SIDE for s in node.inputs):
                for s in node.inputs:
                    if s.type == "RGBA" and s.name in SIDE:
                        s.default_value = rgba(ramp[SIDE[s.name]]) if ramp else snap_gray(s.default_value) or s.default_value
            elif node.type == "EMISSION" and not node.inputs[0].is_linked:
                node.inputs[0].default_value = rgba(ramp[0]) if ramp else snap_gray(node.inputs[0].default_value) or node.inputs[0].default_value
            elif node.type == "VALTORGB":
                for e, h in zip(node.color_ramp.elements, ramp or (None, None)):
                    e.color = rgba(h) if h else snap_gray(e.color) or e.color
        diffuse = m.diffuse_color
        m.diffuse_color = rgba(ramp[min(1, len(ramp) - 1)]) if ramp else snap_gray(diffuse) or diffuse


apply()
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_mainfile()
print("PALETTE DONE")
