# Builds the R-40 3D scene (balance scale, gift, lantern, mosque) and saves r40.blend.
# Run: blender.exe -b -P blender/build_scene.py -- <out.blend>
# Renders with a transparent background: Remotion draws the sky, Arabic text and subtitles.
# Times below are VIDEO seconds (narration + VO_START), matching src/timing.ts.
import math
import sys

import bpy

FPS = 30
VO = 0.3  # narration starts at 0.3 s in the video
T = {
    "appear": 0.0,
    "gift_drop": VO + 4.9,  # «فريقٌ يقول: نعم»
    "lantern_drop": VO + 11.7,  # «وفريقٌ يقول: لا»
    "gift_gone": VO + 16.9,  # «فإذا توقّفت الجائزة»
    "lantern_dim": VO + 17.7,  # «توقّف»
    "balance": VO + 18.7,  # «وبين الرأيين»
    "ask": VO + 23.0,  # «وأنت، مع أيّ فريق؟»
    "end": VO + 29.0 + 1.5,
}
f = lambda s: int(round(s * FPS)) + 1  # noqa: E731  (frame numbers start at 1)

# ---------- reset ----------
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "BLENDER_EEVEE"
scene.render.resolution_x = 1080
scene.render.resolution_y = 1920
scene.render.fps = FPS
scene.frame_start = 1
scene.frame_end = f(T["end"])
scene.render.film_transparent = True
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
try:
    scene.eevee.taa_render_samples = 24
    scene.eevee.use_shadows = True
except AttributeError:
    pass
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"

world = bpy.data.worlds.new("World")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes["Background"]
bg.inputs["Color"].default_value = (0.10, 0.13, 0.25, 1)  # cool night-blue ambient
bg.inputs["Strength"].default_value = 0.6


def hexcol(h, a=1.0):
    h = h.lstrip("#")
    srgb = [int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb]
    return (*lin, a)


def mat(name, color, metal=0.0, rough=0.5, emit=None, strength=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = hexcol(color)
    p.inputs["Metallic"].default_value = metal
    p.inputs["Roughness"].default_value = rough
    if emit:
        p.inputs["Emission Color"].default_value = hexcol(emit)
        p.inputs["Emission Strength"].default_value = strength
    return m


GOLD = mat("Gold", "#f2c14e", metal=1.0, rough=0.22)
GOLD_DARK = mat("GoldDark", "#c8902e", metal=1.0, rough=0.3)
NAVY = mat("Navy", "#1d3a66", metal=0.1, rough=0.35)
NIGHT = mat("Night", "#0f2345", rough=0.8)
CORAL = mat("Coral", "#f2734e", rough=0.45)
CREAM = mat("Cream", "#fff4dc", rough=0.5)
GLASS = mat("LanternGlass", "#4a3a22", rough=0.2, emit="#ffc25a", strength=6.0)
WINDOW = mat("Window", "#8a6a2a", emit="#f2c14e", strength=1.6)
MOSQUE = mat("MosqueBody", "#152b52", metal=0.0, rough=0.6)


def obj(o, material=None, name=None, parent=None):
    if name:
        o.name = name
    if material:
        o.data.materials.append(material)
    if parent:
        o.parent = parent
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def cyl(r, depth, loc, material, verts=48, name=None, parent=None):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth, location=loc)
    return obj(bpy.context.active_object, material, name, parent)


def box(size, loc, material, name=None, parent=None, bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = obj(bpy.context.active_object, material, name, parent)
    o.scale = size
    if bevel:
        mod = o.modifiers.new("Bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 4
    return o


def sphere(r, loc, material, name=None, parent=None):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=loc, segments=48, ring_count=24)
    return obj(bpy.context.active_object, material, name, parent)


def empty(name, loc=(0, 0, 0), parent=None):
    e = bpy.data.objects.new(name, None)
    scene.collection.objects.link(e)
    e.location = loc
    if parent:
        e.parent = parent
    return e


def key(o, path, frame, value, index=-1):
    if index >= 0:
        getattr(o, path)[index] = value
    else:
        setattr(o, path, value)
    o.keyframe_insert(data_path=path, frame=frame, index=index)


# ---------- ground pedestal ----------
cyl(2.6, 0.25, (0, 0, -0.125), NIGHT, verts=96, name="Pedestal")
cyl(2.35, 0.05, (0, 0, 0.02), NAVY, verts=96, name="PedestalTop")

# ---------- balance scale ----------
cyl(0.9, 0.18, (0, 0, 0.12), GOLD_DARK, name="ScaleFoot")
cyl(0.55, 0.12, (0, 0, 0.27), GOLD, name="ScaleFoot2")
cyl(0.09, 3.2, (0, 0, 1.9), GOLD, name="Pillar")
sphere(0.2, (0, 0, 3.62), GOLD, name="Finial")

PIVOT_Z = 3.4
ARM = 1.7
beam_pivot = empty("BeamPivot", (0, 0, PIVOT_Z))
box((2 * ARM + 0.2, 0.14, 0.14), (0, 0, 0), GOLD, name="Beam", parent=beam_pivot, bevel=0.04)
sphere(0.16, (0, 0, 0), GOLD_DARK, name="BeamHub", parent=beam_pivot)
ends = {}
for side, x in (("R", ARM), ("L", -ARM)):
    sphere(0.1, (x, 0, 0), GOLD_DARK, name=f"BeamEnd{side}", parent=beam_pivot)
    ends[side] = empty(f"End{side}", (x, 0, 0), parent=beam_pivot)

HANG = 1.55  # chain length
pans = {}
for side in ("R", "L"):
    hanger = empty(f"Hanger{side}")
    c = hanger.constraints.new("COPY_LOCATION")
    c.target = ends[side]
    pans[side] = hanger
    # chains (3 per pan) from the hook down to the pan rim
    for k in range(3):
        a = k * 2 * math.pi / 3 + math.pi / 6
        x1, y1 = 0.62 * math.cos(a), 0.62 * math.sin(a)
        length = math.sqrt(x1 * x1 + y1 * y1 + HANG * HANG)
        ch = cyl(0.018, length, (x1 / 2, y1 / 2, -HANG / 2), GOLD_DARK, verts=12, name=f"Chain{side}{k}", parent=hanger)
        ch.rotation_euler = (math.atan2(-y1, HANG) * -1, math.atan2(x1, HANG) * -1, 0)
        ch.rotation_euler = (math.asin(y1 / length), -math.asin(x1 / length), 0)
    cyl(0.72, 0.06, (0, 0, -HANG), GOLD, verts=64, name=f"Pan{side}", parent=hanger)
    cyl(0.6, 0.08, (0, 0, -HANG - 0.05), GOLD_DARK, verts=64, name=f"PanBowl{side}", parent=hanger)

# ---------- gift box (lands on the RIGHT pan) ----------
gift = empty("Gift", parent=pans["R"])
GIFT_Z = -HANG + 0.33
box((0.56, 0.56, 0.5), (0, 0, 0), CORAL, name="GiftBox", parent=gift, bevel=0.03)
box((0.6, 0.6, 0.1), (0, 0, 0.26), CORAL, name="GiftLid", parent=gift, bevel=0.03)
box((0.12, 0.62, 0.62), (0, 0, 0.04), GOLD, name="Ribbon1", parent=gift, bevel=0.01)
box((0.62, 0.12, 0.62), (0, 0, 0.04), GOLD, name="Ribbon2", parent=gift, bevel=0.01)
for s in (-1, 1):
    bpy.ops.mesh.primitive_torus_add(major_radius=0.12, minor_radius=0.04, location=(s * 0.11, 0, 0.42))
    bow = obj(bpy.context.active_object, GOLD, f"Bow{s}", gift)
    bow.rotation_euler = (math.pi / 2, 0, s * 0.5)

# ---------- lantern (lands on the LEFT pan) ----------
lantern = empty("Lantern", parent=pans["L"])
LANTERN_Z = -HANG + 0.42
cyl(0.3, 0.06, (0, 0, -0.32), GOLD, verts=6, name="LBase", parent=lantern)
glass = cyl(0.25, 0.55, (0, 0, 0), GLASS, verts=6, name="LGlass", parent=lantern)
for k in range(6):
    a = k * math.pi / 3
    cyl(0.025, 0.6, (0.26 * math.cos(a), 0.26 * math.sin(a), 0), GOLD, verts=8, name=f"LBar{k}", parent=lantern)
cyl(0.3, 0.06, (0, 0, 0.3), GOLD, verts=6, name="LTop", parent=lantern)
bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=0.28, radius2=0.04, depth=0.28, location=(0, 0, 0.46))
obj(bpy.context.active_object, GOLD, "LRoof", lantern)
bpy.ops.mesh.primitive_torus_add(major_radius=0.08, minor_radius=0.02, location=(0, 0, 0.66))
ring = obj(bpy.context.active_object, GOLD, "LRing", lantern)
ring.rotation_euler = (math.pi / 2, 0, 0)
lamp = bpy.data.lights.new("LanternLight", "POINT")
lamp.color = hexcol("#ffc25a")[:3]
lamp.shadow_soft_size = 0.2
lamp_obj = bpy.data.objects.new("LanternLight", lamp)
scene.collection.objects.link(lamp_obj)
lamp_obj.parent = lantern

# ---------- mosque in the back ----------
mosque = empty("Mosque", (0, 13.0, -0.3))  # parented to the camera rig below, so it stays centred behind
mosque.scale = (1.6, 1.6, 1.6)
box((4.2, 1.6, 2.2), (0, 0, 1.1), MOSQUE, name="Hall", parent=mosque, bevel=0.05)
sphere(1.25, (0, 0, 2.2), MOSQUE, name="Dome", parent=mosque).scale = (1, 1, 1.15)
cyl(0.05, 0.6, (0, 0, 3.85), GOLD, verts=12, name="DomeRod", parent=mosque)
sphere(0.11, (0, 0, 4.2), GOLD, name="DomeBall", parent=mosque)
for x in (-2.7, 2.7):
    cyl(0.22, 4.6, (x, 0, 2.3), MOSQUE, verts=24, name="Minaret", parent=mosque)
    cyl(0.32, 0.12, (x, 0, 3.6), MOSQUE, verts=24, name="Balcony", parent=mosque)
    bpy.ops.mesh.primitive_cone_add(vertices=24, radius1=0.24, depth=0.7, location=(x, 0, 4.95))
    obj(bpy.context.active_object, GOLD, "MinaretCap", mosque)
for x in (-1.4, -0.7, 0.7, 1.4):
    box((0.32, 0.05, 0.7), (x, -0.81, 1.2), WINDOW, name="Window", parent=mosque)
box((0.7, 0.05, 1.1), (0, -0.81, 0.55), WINDOW, name="Door", parent=mosque)
cyl(3.6, 0.06, (0, 0, -0.03), NIGHT, verts=96, name="MosqueGround", parent=mosque)

# ---------- lights ----------
sun = bpy.data.lights.new("Dawn", "SUN")
sun.energy = 3.2
sun.color = hexcol("#ffd8a0")[:3]
sun.angle = math.radians(6)
sun_o = bpy.data.objects.new("Dawn", sun)
scene.collection.objects.link(sun_o)
sun_o.rotation_euler = (math.radians(55), math.radians(-25), math.radians(35))

fill = bpy.data.lights.new("Fill", "AREA")
fill.energy = 600
fill.size = 6
fill.color = hexcol("#9db8ee")[:3]
fill_o = bpy.data.objects.new("Fill", fill)
scene.collection.objects.link(fill_o)
fill_o.location = (-6, -5, 5)
fill_o.rotation_euler = (math.radians(60), 0, math.radians(-50))

rim = bpy.data.lights.new("Rim", "AREA")
rim.energy = 900
rim.size = 4
rim.color = hexcol("#f2c14e")[:3]
rim_o = bpy.data.objects.new("Rim", rim)
scene.collection.objects.link(rim_o)
rim_o.location = (3, 5, 6)
rim_o.rotation_euler = (math.radians(-40), math.radians(20), 0)

# ---------- camera (orbits a target) ----------
rig = empty("CamRig", (0, 0, 0))
mosque.parent = rig
cam_data = bpy.data.cameras.new("Cam")
cam_data.lens = 46
cam = bpy.data.objects.new("Cam", cam_data)
scene.collection.objects.link(cam)
cam.parent = rig
scene.camera = cam
target = empty("CamTarget", (0, 0, 2.1))
tr = cam.constraints.new("TRACK_TO")
tr.target = target
tr.track_axis = "TRACK_NEGATIVE_Z"
tr.up_axis = "UP_Y"

# camera path: start far + low, push in, slow orbit, rise at the end
key(cam, "location", f(0), (0, -15.5, 2.6))
key(cam, "location", f(T["gift_drop"]), (0, -12.5, 2.7))
key(cam, "location", f(T["balance"]), (0, -11.8, 3.0))
key(cam, "location", f(T["end"]), (0, -12.8, 4.6))
key(rig, "rotation_euler", f(0), math.radians(-14), index=2)
key(rig, "rotation_euler", f(T["lantern_drop"]), math.radians(-4), index=2)
key(rig, "rotation_euler", f(T["balance"]), math.radians(5), index=2)
key(rig, "rotation_euler", f(T["end"]), math.radians(12), index=2)
key(target, "location", f(0), (0, 0, 2.2))
key(target, "location", f(T["end"]), (0, 0, 2.5))

# ---------- animation ----------
# scale + pedestal rise in
for o in bpy.data.objects:
    pass
key(beam_pivot, "rotation_euler", f(0), 0.0, index=1)


def swing(start, target_deg, overshoot=1.35, settle=1.3):
    """Beam tilt to target with a damped wobble. Positive Y-rotation lowers the RIGHT end."""
    a = math.radians(target_deg)
    key(beam_pivot, "rotation_euler", f(start), beam_pivot.rotation_euler[1], index=1)
    key(beam_pivot, "rotation_euler", f(start + 0.35), a * overshoot, index=1)
    key(beam_pivot, "rotation_euler", f(start + 0.75), a * 0.85, index=1)
    key(beam_pivot, "rotation_euler", f(start + settle), a, index=1)


# gift: falls from above onto the right pan, scale tips right
key(gift, "location", f(0), (0, 0, GIFT_Z + 14))
key(gift, "scale", f(0), (1, 1, 1))
key(gift, "location", f(T["gift_drop"] - 0.45), (0, 0, GIFT_Z + 7))
key(gift, "location", f(T["gift_drop"]), (0, 0, GIFT_Z))
key(gift, "rotation_euler", f(T["gift_drop"] - 0.45), (0, 0, 0.9))
key(gift, "rotation_euler", f(T["gift_drop"]), (0, 0, 0.25))
swing(T["gift_drop"], 14)

# lantern: falls onto the left pan, scale tips left (heavier)
key(lantern, "location", f(0), (0, 0, LANTERN_Z + 14))
key(lantern, "location", f(T["lantern_drop"] - 0.45), (0, 0, LANTERN_Z + 7))
key(lantern, "location", f(T["lantern_drop"]), (0, 0, LANTERN_Z))
swing(T["lantern_drop"], -12)

# reward stops: the gift shrinks away; scale tips further left
key(gift, "scale", f(T["gift_gone"]), (1, 1, 1))
key(gift, "scale", f(T["gift_gone"] + 0.5), (0.001, 0.001, 0.001))
swing(T["gift_gone"] + 0.2, -16, overshoot=1.15)

# «توقّف»: the lantern light dims
glass_em = GLASS.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"]


def glow(frame, emit, light):
    glass_em.default_value = emit
    glass_em.keyframe_insert("default_value", frame=frame)
    lamp.energy = light
    lamp.keyframe_insert("energy", frame=frame)


glow(1, 6.0, 60)
glow(f(T["lantern_dim"]), 6.0, 60)
glow(f(T["lantern_dim"] + 0.4), 0.0, 0)
# «وبين الرأيين»: gift comes back small, both sides balance, lantern relights
key(gift, "scale", f(T["balance"]), (0.001, 0.001, 0.001))
key(gift, "scale", f(T["balance"] + 0.6), (1, 1, 1))
glow(f(T["balance"] + 0.2), 0.0, 0)
glow(f(T["balance"] + 1.2), 6.0, 60)
swing(T["balance"] + 0.4, 0, settle=2.2)
key(beam_pivot, "rotation_euler", f(T["balance"] + 1.0), math.radians(5), index=1)
key(beam_pivot, "rotation_euler", f(T["balance"] + 1.6), math.radians(-2.5), index=1)
key(beam_pivot, "rotation_euler", f(T["balance"] + 2.6), 0.0, index=1)
key(beam_pivot, "rotation_euler", f(T["end"]), 0.0, index=1)

out = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "r40.blend"
bpy.ops.wm.save_as_mainfile(filepath=out)
print("SAVED", out, "frames", scene.frame_start, scene.frame_end)
