"""blender -b -P tools/pieces/preview.py -- in.glb out.png [PIECES] [azimuths,comma]  (review render)"""
import math
import sys

import bpy

src, out, want, az = (sys.argv[sys.argv.index("--") + 1:] + ["PNBRQK", "90"])[:4] if len(sys.argv[sys.argv.index("--") + 1:]) < 4 else sys.argv[sys.argv.index("--") + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
sc = bpy.context.scene
objs = {o.name: o for o in bpy.data.objects if o.type == "MESH"}
mat = bpy.data.materials.new("box")
mat.use_nodes = True
b = mat.node_tree.nodes["Principled BSDF"]
b.inputs["Base Color"].default_value = (0.62, 0.36, 0.13, 1)
b.inputs["Roughness"].default_value = 0.34
inst, x = [], 0
angles = [float(a) for a in az.split(",")]
for k in want:
    o = objs[k]
    w = max(o.dimensions.x, o.dimensions.y) + 7
    for a in angles:
        c = o.copy()
        sc.collection.objects.link(c)
        c.rotation_mode = "XYZ"
        c.rotation_euler = (0, 0, math.radians(a))
        c.location = (x + w / 2, 0, 0)
        c.data.materials.clear()
        c.data.materials.append(mat)
        x += w
for o in objs.values():
    o.hide_render = True
bpy.ops.mesh.primitive_plane_add(size=3000, location=(0, 0, 0))

h = max(max((objs[k].matrix_world @ v.co).z for v in objs[k].data.vertices) for k in want)
cam = bpy.data.cameras.new("c")
co = bpy.data.objects.new("c", cam)
sc.collection.objects.link(co)
sc.camera = co
cam.lens, cam.clip_end = 100, 5000
import os
zoom = float(os.environ.get('ZOOM', 0))  # frame only the top ZOOM mm
W, H = 1600, int(min(1200, 1600 * (h * 1.15) / x))
dist = max(x, h * 1.15 * W / H) * 100 / 36
co.location = (x / 2, -dist, h * 0.5 + dist * 0.1)
co.rotation_euler = (math.radians(90) - math.atan(0.1), 0, 0)
for loc, e, s in (((-200, -260, 300), 2.2e6, 120), ((320, -120, 180), 7e5, 160), ((0, 300, 260), 9e5, 100)):
    l = bpy.data.lights.new("l", "AREA")
    l.energy, l.size = e, s
    lo = bpy.data.objects.new("l", l)
    lo.location = (loc[0] + x / 2, loc[1], loc[2])
    sc.collection.objects.link(lo)
    from mathutils import Vector
    lo.rotation_euler = (Vector((x / 2, 0, h / 2)) - lo.location).to_track_quat("-Z", "Y").to_euler()
sc.world = bpy.data.worlds.new("w")
sc.world.use_nodes = True
sc.world.node_tree.nodes["Background"].inputs[0].default_value = (0.05, 0.055, 0.07, 1)
sc.render.engine = "CYCLES"
sc.cycles.samples = 48
sc.cycles.use_denoising = True
sc.render.resolution_x, sc.render.resolution_y = W, H
sc.view_settings.view_transform = "AgX"
if zoom:
    cam.lens = 100 * min(h / zoom, 8) * 0.9
    co.location.z = h - zoom / 2 + dist * 0.18
    co.rotation_euler = (math.radians(90) - math.atan(0.18), 0, 0)
sc.render.filepath = out
bpy.ops.render.render(write_still=True)
