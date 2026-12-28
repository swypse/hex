"""Render sprites in a .blend to PNGs in art/blender/renders/<asset folder>/.

The top collection ("Units", "Terrain", "Buildings" or "UI") holds one collection per asset folder,
and each of those one collection per sprite, named after the PNG and holding its
own camera. Sprites are 256x448 unless the camera has a "resolution" property; a
"file" property on the collection overrides the PNG name, a "folder" property on
the group overrides the folder. "Templates" are never exported. Game assets are never written.

    blender -b art/blender/units.blend   -P art/blender/export.py [-- <tribe or unit> ...]
    blender -b art/blender/terrain.blend -P art/blender/export.py [-- <folder or tile> ...]
    blender -b art/blender/buildings.blend -P art/blender/export.py [-- <folder or building> ...]
    blender -b art/blender/ui.blend -P art/blender/export.py [-- <folder or icon> ...]
"""
import sys
from pathlib import Path

import bpy

sys.path.insert(0, str(Path(__file__).parent))
from ui_fit import sync_icons

OUT_DIR = Path(bpy.data.filepath).parent / "renders"
FOLDER_PREFIX = {"Units": "tribe-", "Terrain": "", "Buildings": "", "UI": ""}
DEFAULT_RESOLUTION = (256, 448)
FLAT_FOLDERS = {"action-buttons"}  # drawn so small that the material grain only looks like noise


def grain_inputs():
    return [node.inputs["Grain"] for m in bpy.data.materials if m.node_tree
            for node in m.node_tree.nodes if node.type == "GROUP" and "Grain" in node.inputs]


def export_sprites(only: set[str]) -> None:
    scene = bpy.context.scene
    sprites = [
        (group.name, group.get("folder", prefix + group.name), sprite)
        for root, prefix in FOLDER_PREFIX.items() if root in bpy.data.collections
        for group in bpy.data.collections[root].children
        for sprite in group.children
    ]
    unknown = only - {name for group, _, sprite in sprites for name in (group, sprite.name)}
    if unknown:
        raise SystemExit(f"Unknown groups or sprites: {', '.join(sorted(unknown))}")
    if "UI" in bpy.data.collections:
        sync_icons([sprite for _, _, sprite in sprites])
    for _, _, sprite in sprites:
        sprite.hide_render = True
    grain = [(socket, socket.default_value) for socket in grain_inputs()]
    for group, folder, sprite in sprites:
        if only and not only & {group, sprite.name}:
            continue
        sprite.hide_render = False
        for socket, value in grain:
            socket.default_value = 0 if folder in FLAT_FOLDERS else value
        scene.camera = next(o for o in sprite.objects if o.type == "CAMERA")
        scene.render.filepath = str(OUT_DIR / folder / f"{sprite.get('file', sprite.name)}.png")
        scene.render.resolution_x, scene.render.resolution_y = scene.camera.get("resolution", DEFAULT_RESOLUTION)
        bpy.ops.render.render(write_still=True)
        sprite.hide_render = True


export_sprites(set(sys.argv[sys.argv.index("--") + 1:]) if "--" in sys.argv else set())
