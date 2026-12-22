"""
NEEL Recap 표지 렌더링 (Blender 4.x, Cycles)
연도 숫자를 원자 수천 개로 쌓아 올린 표지를 만듭니다. 연도만 바꾸면 색과 배치가 달라집니다.

  /Applications/Blender.app/Contents/MacOS/Blender -b -P sync/yearend/studio/cover.py -- 2027 wide  출력.png [samples] [width]
  /Applications/Blender.app/Contents/MacOS/Blender -b -P sync/yearend/studio/cover.py -- 2027 tall  출력.png

wide = 16:9 (홈 배너·팝업), tall = 9:16 (Recap 첫 장면)
"""
import bpy, math, random, sys
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:]
YEAR, KIND, OUT = argv[0], argv[1], argv[2]
SAMPLES = int(argv[3]) if len(argv) > 3 else 160
WIDTH = int(argv[4]) if len(argv) > 4 else (1920 if KIND == "wide" else 1080)
rnd = random.Random(int(YEAR) * 7 + (KIND == "tall"))

# (left, middle, right, spark) — linear walk across the digits
PAL = {
    0: ("#1fb6ff", "#6a4dff", "#ff2f7d", "#ffd27a"),   # 2026 blue → violet → pink
    1: ("#00d9a6", "#0a84ff", "#7a5cff", "#eaff8f"),   # 2027 emerald → blue → violet
    2: ("#ff9f0a", "#ff3d6e", "#8a3dff", "#fff0b8"),   # 2028 amber → rose → purple
    3: ("#64d2ff", "#30d158", "#ffd60a", "#ffffff"),   # 2029 sky → green → yellow
    4: ("#ff5f7e", "#ff9f0a", "#ffe08a", "#9fe7ff"),   # 2030 coral → orange → gold
}[(int(YEAR) - 2026) % 5]


def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c]


def mix(a, b, t):
    return [x + (y - x) * t for x, y in zip(a, b)]


L, M, R, SP = map(lin, PAL)
ramp = lambda u: mix(L, M, u * 2) if u < .5 else mix(M, R, u * 2 - 1)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
try:
    prefs.compute_device_type = "METAL"; prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type != "CPU"
    sc.cycles.device = "GPU"
except Exception as e:
    print("GPU unavailable:", e)
sc.cycles.samples = SAMPLES
sc.cycles.use_denoising = True
sc.cycles.max_bounces = 8
sc.cycles.sample_clamp_indirect = 6
sc.render.resolution_x = WIDTH
sc.render.resolution_y = WIDTH * 9 // 16 if KIND == "wide" else WIDTH * 16 // 9
sc.view_settings.view_transform = "AgX"
sc.view_settings.look = "AgX - High Contrast"
sc.view_settings.exposure = -.1

# ---------------- digits → points inside the glyphs
lines = [YEAR] if KIND == "wide" else [YEAR[:2], YEAR[2:]]
font = None
for f in ("/System/Library/Fonts/SFCompactRounded.ttf", "/System/Library/Fonts/SFNSRounded.ttf", "/System/Library/Fonts/Supplemental/Arial Rounded Bold.ttf", "/System/Library/Fonts/Supplemental/Arial Black.ttf"):
    try:
        font = bpy.data.fonts.load(f); break
    except Exception:
        pass
polys = []
for k, t in enumerate(lines):
    cu = bpy.data.curves.new("t", "FONT"); cu.body = t; cu.font = font; cu.size = 4; cu.align_x = "CENTER"; cu.align_y = "CENTER"; cu.space_character = 1.02; cu.resolution_u = 10; cu.offset = .085
    ob = bpy.data.objects.new("t", cu); sc.collection.objects.link(ob)
    bpy.context.view_layer.update()
    me = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    dy = 0 if len(lines) == 1 else (1.62 if k == 0 else -1.62)
    for p in me.polygons:
        vs = [me.vertices[i].co for i in p.vertices]
        for i in range(1, len(vs) - 1):
            polys.append([(v.x, v.y + dy) for v in (vs[0], vs[i], vs[i + 1])])
    bpy.data.objects.remove(ob)
X = [v[0] for p in polys for v in p]; Y = [v[1] for p in polys for v in p]
x0, x1, y0, y1 = min(X), max(X), min(Y), max(Y)
cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
area = [abs((p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[2][0] - p[0][0]) * (p[1][1] - p[0][1])) / 2 for p in polys]


def pick():
    p = rnd.choices(polys, area)[0]; a, b = rnd.random(), rnd.random()
    if a + b > 1: a, b = 1 - a, 1 - b
    return (p[0][0] + a * (p[1][0] - p[0][0]) + b * (p[2][0] - p[0][0]) - cx, p[0][1] + a * (p[1][1] - p[0][1]) + b * (p[2][1] - p[0][1]) - cy)


# dart throwing with shrinking radii: big atoms first, small ones fill the gaps
DEPTH = .62
cell, grid, atoms = .3, {}, []
def free(x, y, z, r):
    i, j, k = int(x // cell), int(y // cell), int(z // cell); n = 2
    for a in range(i - n, i + n + 1):
        for b in range(j - n, j + n + 1):
            for c in range(k - n, k + n + 1):
                for (X_, Y_, Z_, R_) in grid.get((a, b, c), ()):
                    if (x - X_) ** 2 + (y - Y_) ** 2 + (z - Z_) ** 2 < ((r + R_) * .96) ** 2:
                        return False
    return True
import time
t0 = time.time()
picks = [pick() for _ in range(60000)]
for r, tries in ((.17, 4000), (.13, 12000), (.095, 24000), (.066, 36000), (.045, 30000)):
    for _ in range(tries):
        x, y = picks[rnd.randrange(len(picks))]; z = (rnd.random() - .5) * DEPTH; rr = r * (.9 + rnd.random() * .2)
        if free(x, y, z, rr):
            grid.setdefault((int(x // cell), int(y // cell), int(z // cell)), []).append((x, y, z, rr)); atoms.append((x, y, z, rr, 0))
W = x1 - x0; H = y1 - y0
# atoms still arriving: a stream from the upper right that thins out with distance, plus a few drifting around
for i in range(300):
    t = rnd.random() ** 1.7; a = rnd.gauss(0, 1)
    x = W * .5 + .12 + t * 5.2; y = -H * (.33 if KIND == "wide" else .4) + t * (H * .8) + a * (.16 + t * .95); z = rnd.gauss(0, .5) + t * .8
    atoms.append((x, y, z, (.03 + rnd.random() ** 2 * .1) * (1.1 - t * .4), 1))
for i in range(150):
    a = rnd.random() * math.tau; q = 1.04 + rnd.random() * .75
    atoms.append((math.cos(a) * W * .5 * q, math.sin(a) * (H * .5 + .5) * q, rnd.gauss(0, 1.4), .02 + rnd.random() ** 2 * .09, 1))
print("atoms", len(atoms), "%.1fs" % (time.time() - t0))

# ---------------- materials
def mat(name, col, rough=.12, metal=0., trans=0., emit=0., coat=1., film=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]; s = b.inputs
    s["Base Color"].default_value = (*col, 1); s["Roughness"].default_value = rough; s["Metallic"].default_value = metal
    s["Transmission Weight"].default_value = trans; s["IOR"].default_value = 1.45; s["Coat Weight"].default_value = coat; s["Coat Roughness"].default_value = .04
    if film: s["Thin Film Thickness"].default_value = film; s["Thin Film IOR"].default_value = 1.6
    if emit: s["Emission Color"].default_value = (*col, 1); s["Emission Strength"].default_value = emit
    return m
N = 14
sets = []
for i in range(N):
    c = ramp(i / (N - 1)); deep = [v ** 1.25 * .8 for v in c]
    sets.append({"gloss": mat("g%d" % i, deep, .16), "metal": mat("m%d" % i, mix(c, [1, 1, 1], .08), .16, 1.), "glass": mat("t%d" % i, mix(c, [1, 1, 1], .25), .03, 0, .92, film=420), "glow": mat("e%d" % i, mix(c, [1, 1, 1], .12), .3, emit=3.2)})
pearl = mat("pearl", (.82, .85, .95), .1, .15, film=480)
dark = mat("dark", (.012, .015, .035), .12, .6)
spark = mat("spark", SP, .3, emit=5)

import bmesh
def ball(sub):
    me = bpy.data.meshes.new("b"); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    return me
base = {}
def mesh_for(m, big):
    k = (m.name, big)
    if k not in base:
        me = ball(5 if big else 3); me.materials.append(m); base[k] = me
    return base[k]
root = bpy.data.objects.new("root", None); sc.collection.objects.link(root)
for x, y, z, r, loose in atoms:
    u = min(1, max(0, (x / W + .5) + rnd.gauss(0, .06)))
    s = sets[min(N - 1, int(u * N))]; q = rnd.random()
    if loose: m = s["glow"] if q < .1 else spark if q < .13 else s["gloss"] if q < .45 else s["metal"] if q < .7 else s["glass"]
    else: m = s["gloss"] if q < .52 else s["metal"] if q < .7 else s["glass"] if q < .84 else pearl if q < .9 else dark if q < .945 else s["glow"] if q < .985 else spark
    if m.name.startswith("e") and r > .13: m = s["gloss"]
    o = bpy.data.objects.new("a", mesh_for(m, r > .09)); o.location = (x, y, z); o.scale = (r, r, r); o.parent = root; sc.collection.objects.link(o)
root.rotation_euler = (math.radians(90), 0, 0)   # stand the digits up: x right, z up, -y toward the camera
root.location.z = H / 2 + .16

# ---------------- floor, haze, lights
bpy.ops.mesh.primitive_plane_add(size=200); fl = bpy.context.object
fm = mat("floor", (.006, .008, .02), .17, .0, coat=.6); fl.data.materials.append(fm)
nt = fm.node_tree; nz = nt.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 1.6; nz.inputs["Detail"].default_value = 6
mr = nt.nodes.new("ShaderNodeMapRange"); mr.inputs["To Min"].default_value = .08; mr.inputs["To Max"].default_value = .3
tc = nt.nodes.new("ShaderNodeTexCoord"); nt.links.new(tc.outputs["Object"], nz.inputs["Vector"]); nt.links.new(nz.outputs["Fac"], mr.inputs["Value"]); nt.links.new(mr.outputs["Result"], nt.nodes["Principled BSDF"].inputs["Roughness"])
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes["Background"]; bg.inputs[0].default_value = (.0018, .0026, .0085, 1); bg.inputs[1].default_value = 1
def area_light(loc, to, size, power, col):
    l = bpy.data.lights.new("l", "AREA"); l.size = size; l.energy = power; l.color = col; o = bpy.data.objects.new("l", l); o.location = loc
    o.rotation_euler = (Vector(to) - Vector(loc)).to_track_quat("-Z", "Y").to_euler(); sc.collection.objects.link(o); o.visible_camera = False; o.visible_transmission = False; o.visible_glossy = loc[1] < 0; return o
mid = (0, 0, H / 2)
k = 1 if KIND == "wide" else 1.15
area_light((-W * .5 - 3, -6, H + 4), mid, 4, 620 * k, mix(L, [1, 1, 1], .6))
area_light((W * .5 + 4, -4.5, H * .5 + 2), mid, 3.5, 420 * k, mix(R, [1, 1, 1], .5))
area_light((0, 6.5, H + 3.5), mid, 7, 700 * k, mix(M, [1, 1, 1], .2))           # rim from behind
area_light((0, -9, H + 7), mid, 6, 260 * k, (1, 1, 1))
area_light((-W * .75, 5, 1), mid, 3, 170 * k, L); area_light((W * .75, 5, 1), mid, 3, 130 * k, R)
# soft colour wall far behind, so the digits read against a glow and not a void
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 17, 5)); wl = bpy.context.object; wl.scale = (64, 34, 1); wl.rotation_euler = (math.radians(90), 0, 0)
wm = bpy.data.materials.new("wall"); wm.use_nodes = True; nt = wm.node_tree; nt.nodes.clear()
o = nt.nodes.new("ShaderNodeOutputMaterial"); e = nt.nodes.new("ShaderNodeEmission"); tc = nt.nodes.new("ShaderNodeTexCoord"); mp = nt.nodes.new("ShaderNodeMapping"); gr = nt.nodes.new("ShaderNodeTexGradient"); cr = nt.nodes.new("ShaderNodeValToRGB")
gr.gradient_type = "SPHERICAL"; mp.inputs["Location"].default_value = (0, .08, 0); mp.inputs["Scale"].default_value = (2.5, 2.7, 1)
cr.color_ramp.elements[0].color = (.0018, .0026, .0085, 1); cr.color_ramp.elements[1].color = (*[v * .16 for v in mix(M, L, .25)], 1); cr.color_ramp.interpolation = "EASE"
nt.links.new(tc.outputs["Object"], mp.inputs[0]); nt.links.new(mp.outputs[0], gr.inputs[0]); nt.links.new(gr.outputs["Fac"], cr.inputs[0]); nt.links.new(cr.outputs[0], e.inputs[0]); nt.links.new(e.outputs[0], o.inputs[0]); wl.data.materials.append(wm)

# ---------------- camera
cam = bpy.data.cameras.new("c"); co = bpy.data.objects.new("c", cam); sc.collection.objects.link(co); sc.camera = co
if KIND == "wide":
    cam.lens = 58; co.location = (-2.1, -15.6, 1.5); aim = Vector((.35, 0, H / 2 + .05))
else:
    cam.lens = 74; co.location = (-1.3, -19.5, 2.8); aim = Vector((.12, 0, H / 2 - .75))
co.rotation_euler = (aim - co.location).to_track_quat("-Z", "Y").to_euler()
cam.dof.use_dof = True; cam.dof.focus_distance = (Vector((0, -.3, H / 2)) - co.location).length; cam.dof.aperture_fstop = 1.0 if KIND == "wide" else 1.1

# ---------------- glow
sc.use_nodes = True; nt = sc.node_tree
rl = next(n for n in nt.nodes if n.type == "R_LAYERS"); cp = next(n for n in nt.nodes if n.type == "COMPOSITE")
gl = nt.nodes.new("CompositorNodeGlare"); gl.glare_type = "BLOOM" if "BLOOM" in {i.identifier for i in gl.bl_rna.properties["glare_type"].enum_items} else "FOG_GLOW"; gl.quality = "HIGH"; gl.threshold = 1.6; gl.size = 7; gl.mix = -.8
nt.links.new(rl.outputs["Image"], gl.inputs[0]); nt.links.new(gl.outputs[0], cp.inputs[0])
sc.render.image_settings.file_format = "PNG"; sc.render.filepath = OUT
bpy.ops.render.render(write_still=True)
print("saved", OUT, "%.0fs" % (time.time() - t0))
