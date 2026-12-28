"""Keeps the icons of ui.blend in step with the models they link to.

Icon models are instances of collections linked from units.blend, buildings.blend and terrain.blend.
A "trimmed" collection holds the objects of its "source" collection except the parts whose names start
with a word of its "without" property (shadows, props); it is refilled here, so new parts show up too.
Before rendering, every instance is put back on its icon's origin (wherever the model stands in its
own file) and every camera with a "fit" property (left, top, right, bottom in icon pixels) is framed
so the model fills that box. A model may overflow the image when the box does. Names starting with a
word of the camera's "fit_skip" property are left out of the measuring.
"""
import bpy
import numpy as np
from mathutils import Matrix, Vector

DEPTH_MARGIN = 0.3
NEVER_MEASURED = ("shadow", "soft-shadow")


def source_origin(collection: bpy.types.Collection) -> Vector:
    first = collection.objects[0]
    while first.parent:
        first = first.parent
    return first.location.copy()


def model_points(objects, matrix: Matrix, depsgraph, skip: tuple[str, ...]):
    for obj in objects:
        world = matrix @ obj.evaluated_get(depsgraph).matrix_world
        if obj.instance_type == "COLLECTION" and obj.instance_collection:
            inner = world @ Matrix.Translation(-obj.instance_collection.instance_offset)
            yield from model_points(obj.instance_collection.objects, inner, depsgraph, skip)
        elif obj.type == "MESH" and not obj.name.split(".", 1)[-1].startswith(skip):
            co = np.empty(len(obj.data.vertices) * 3, dtype=np.float32)
            obj.data.vertices.foreach_get("co", co)
            yield co.reshape(-1, 3) @ np.array(world.to_3x3()).T + np.array(world.translation)


def refill_trimmed_models() -> None:
    for trimmed in [c for c in bpy.data.collections if "source" in c]:
        source, without = trimmed["source"], tuple(trimmed["without"].split())
        for obj in list(trimmed.objects):
            trimmed.objects.unlink(obj)
        for obj in source.objects:
            if obj.type != "CAMERA" and not obj.name.split(".", 1)[-1].startswith(without):
                trimmed.objects.link(obj)
        trimmed.instance_offset = source.instance_offset


def place_models(sprites) -> None:
    for sprite in sprites:
        for obj in sprite.objects:
            if obj.instance_collection:
                obj.location = Vector(obj.get("at", (0, 0, 0))) - source_origin(obj.instance_collection) \
                    + obj.instance_collection.instance_offset
    bpy.context.view_layer.update()


def fit_camera(sprite: bpy.types.Collection, depsgraph) -> None:
    camera = next(o for o in sprite.objects if o.type == "CAMERA")
    if "fit" not in camera:
        return
    skip = NEVER_MEASURED + tuple(camera.get("fit_skip", "").split())
    models = [o for o in sprite.objects if not o.get("glyph")]
    points = np.concatenate(list(model_points(models, Matrix(), depsgraph, skip)))
    axes = np.array(camera.matrix_world.to_3x3().normalized())  # columns: right, up, back
    seen = points @ axes
    low, high = seen.min(axis=0), seen.max(axis=0)
    size = camera["resolution"][0]
    left, top, right, bottom = camera["fit"]
    pixel = max((high[0] - low[0]) / (right - left), (high[1] - low[1]) / (bottom - top))
    middle = (low + high) / 2
    centre = np.array([
        middle[0] - ((left + right) / 2 - size / 2) * pixel,
        middle[1] + ((top + bottom) / 2 - size / 2) * pixel,
        high[2] + camera["distance"],
    ])
    camera.data.ortho_scale = size * pixel
    root = camera.parent.matrix_world.translation
    camera.location = Vector(axes @ centre) - root
    for overlay in camera.children:  # "front" and "back" hold the flat glyphs, 100 px = 1 unit
        depth = camera["distance"] - DEPTH_MARGIN if overlay["side"] == "front" else \
            camera["distance"] + high[2] - low[2] + DEPTH_MARGIN
        overlay.location = (0, 0, -depth)
        overlay.scale = (pixel * 100, pixel * 100, 1)


def sync_icons(sprites) -> None:
    refill_trimmed_models()
    place_models(sprites)
    depsgraph = bpy.context.evaluated_depsgraph_get()
    for sprite in sprites:
        fit_camera(sprite, depsgraph)
    bpy.context.view_layer.update()
