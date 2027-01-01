"""Build the Floodgate match as a laminated contour model and render it with Blender 5 (Cycles).

The layout follows the map in design/screen-compositions/competitive.html: one river, one gate,
one crossing, and a pump station on each bank. Colour is reserved for the two teams.

  blender -b -P scripts/render-floodgate.py -- still  <out dir> [width] [samples]
  blender -b -P scripts/render-floodgate.py -- frames <out dir> [width] [samples]

`still` writes the opening position only. `frames` writes every frame of both outcomes plus
anchors.json. scripts/build-floodgate.sh runs the full pipeline and encodes the web assets.
"""
import json
import os
import sys
from math import cos, pi, radians, sin

import bpy
import numpy as np
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

args = sys.argv[sys.argv.index("--") + 1:]
mode, out = args[0], os.path.abspath(args[1])
WIDTH = int(args[2]) if len(args) > 2 else 1920
SAMPLES = int(args[3]) if len(args) > 3 else 128
FPS, FRAMES = 24, 60
os.makedirs(out, exist_ok=True)

rng = np.random.default_rng(58)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# Units: the slab is 13 x 11, x runs upstream, +y is the Atlas bank, z = 0 is the quay.
HX, HY, BASE = 6.5, 5.5, -1.19
STEP = 0.14
GATE_X, BRIDGE_X = -1.3, 3.1
WATER, BED = -0.16, -0.98


def smooth(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# ---------------------------------------------------------------- materials

def material(name, color, rough=0.6, metal=0.0, coat=0.0, grain=0.0, grain_scale=30.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, link = mat.node_tree.nodes, mat.node_tree.links.new
    bsdf = nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    bsdf.inputs["Coat Weight"].default_value = coat
    bsdf.inputs["Coat Roughness"].default_value = 0.12
    if grain:
        coord = nodes.new("ShaderNodeTexCoord")
        noise = nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = grain_scale
        noise.inputs["Detail"].default_value = 6
        bump = nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = grain
        bump.inputs["Distance"].default_value = 0.01
        link(coord.outputs["Object"], noise.inputs["Vector"])
        link(noise.outputs["Fac"], bump.inputs["Height"])
        link(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def math_node(nodes, op, a=None, b=None):
    n = nodes.new("ShaderNodeMath")
    n.operation = op
    if a is not None:
        n.inputs[0].default_value = a
    if b is not None:
        n.inputs[1].default_value = b
    return n


def laminate():
    """Stained board: flat tops, paler cut edges, a seam between every layer."""
    mat = material("laminate", (0.1, 0.07, 0.045), 0.62, grain=0.35, grain_scale=18)
    nodes, link = mat.node_tree.nodes, mat.node_tree.links.new
    bsdf = nodes["Principled BSDF"]
    geo = nodes.new("ShaderNodeNewGeometry")
    sep = nodes.new("ShaderNodeSeparateXYZ")
    link(geo.outputs["Position"], sep.inputs[0])
    height = nodes.new("ShaderNodeMapRange")
    height.inputs["From Min"].default_value = BED
    height.inputs["From Max"].default_value = 2.0
    link(sep.outputs["Z"], height.inputs["Value"])
    ramp = nodes.new("ShaderNodeValToRGB")
    stops = ramp.color_ramp.elements
    stops[0].position, stops[0].color = 0.0, (0.030, 0.029, 0.027, 1)
    stops[1].position, stops[1].color = 1.0, (0.330, 0.255, 0.170, 1)
    stops.new(0.30).color = (0.062, 0.053, 0.043, 1)
    stops.new(0.36).color = (0.118, 0.094, 0.067, 1)
    link(height.outputs[0], ramp.inputs[0])
    # Long-fibre grain, so each sheet reads as board rather than clay.
    coord = nodes.new("ShaderNodeTexCoord")
    stretch = nodes.new("ShaderNodeMapping")
    stretch.inputs["Scale"].default_value = (0.9, 16, 3)
    fibre = nodes.new("ShaderNodeTexNoise")
    fibre.inputs["Scale"].default_value = 2.2
    fibre.inputs["Detail"].default_value = 8
    link(coord.outputs["Object"], stretch.inputs[0])
    link(stretch.outputs[0], fibre.inputs["Vector"])
    tone = nodes.new("ShaderNodeMapRange")
    tone.inputs["From Min"].default_value = 0.3
    tone.inputs["From Max"].default_value = 0.7
    tone.inputs["To Min"].default_value = 0.74
    tone.inputs["To Max"].default_value = 1.2
    link(fibre.outputs["Fac"], tone.inputs["Value"])
    grain = nodes.new("ShaderNodeVectorMath")
    grain.operation = "SCALE"
    link(ramp.outputs["Color"], grain.inputs[0])
    link(tone.outputs[0], grain.inputs["Scale"])
    # Seams on the cut faces.
    normal = nodes.new("ShaderNodeSeparateXYZ")
    link(geo.outputs["True Normal"], normal.inputs[0])
    wall = math_node(nodes, "LESS_THAN", b=0.5)
    link(normal.outputs["Z"], wall.inputs[0])
    layer = math_node(nodes, "DIVIDE", b=STEP)
    link(sep.outputs["Z"], layer.inputs[0])
    frac = math_node(nodes, "FRACT")
    link(layer.outputs[0], frac.inputs[0])
    seam = math_node(nodes, "LESS_THAN", b=0.13)
    link(frac.outputs[0], seam.inputs[0])
    cut = nodes.new("ShaderNodeMix")
    cut.data_type = "RGBA"
    cut.inputs["A"].default_value = (0.185, 0.140, 0.092, 1)
    cut.inputs["B"].default_value = (0.024, 0.019, 0.014, 1)
    link(seam.outputs[0], cut.inputs["Factor"])
    face = nodes.new("ShaderNodeMix")
    face.data_type = "RGBA"
    link(wall.outputs[0], face.inputs["Factor"])
    link(grain.outputs[0], face.inputs["A"])
    link(cut.outputs["Result"], face.inputs["B"])
    link(face.outputs["Result"], bsdf.inputs["Base Color"])
    return mat


def resin():
    """Poured river: dark, glossy, and clear enough to show the contours on the bed."""
    mat = bpy.data.materials.new("resin")
    mat.use_nodes = True
    nodes, link = mat.node_tree.nodes, mat.node_tree.links.new
    nodes.remove(nodes["Principled BSDF"])
    clear = nodes.new("ShaderNodeBsdfTransparent")
    clear.inputs[0].default_value = (0.30, 0.42, 0.43, 1)
    body = nodes.new("ShaderNodeBsdfDiffuse")
    body.inputs["Color"].default_value = (0.016, 0.040, 0.046, 1)
    gloss = nodes.new("ShaderNodeBsdfGlossy")
    gloss.inputs["Roughness"].default_value = 0.07
    coord = nodes.new("ShaderNodeTexCoord")
    stretch = nodes.new("ShaderNodeMapping")
    stretch.inputs["Scale"].default_value = (1.1, 2.6, 1)
    ripple = nodes.new("ShaderNodeTexNoise")
    ripple.inputs["Scale"].default_value = 3.4
    ripple.inputs["Detail"].default_value = 3
    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.35
    bump.inputs["Distance"].default_value = 0.035
    link(coord.outputs["Object"], stretch.inputs[0])
    link(stretch.outputs[0], ripple.inputs["Vector"])
    link(ripple.outputs["Fac"], bump.inputs["Height"])
    link(bump.outputs["Normal"], gloss.inputs["Normal"])
    fresnel = nodes.new("ShaderNodeFresnel")
    fresnel.inputs["IOR"].default_value = 1.5
    link(bump.outputs["Normal"], fresnel.inputs["Normal"])
    depth = nodes.new("ShaderNodeMixShader")
    depth.inputs[0].default_value = 0.55
    link(clear.outputs[0], depth.inputs[1])
    link(body.outputs[0], depth.inputs[2])
    mix = nodes.new("ShaderNodeMixShader")
    link(fresnel.outputs[0], mix.inputs[0])
    link(depth.outputs[0], mix.inputs[1])
    link(gloss.outputs[0], mix.inputs[2])
    link(mix.outputs[0], nodes["Material Output"].inputs[0])
    return mat


def switched(name, off, on, strength, rough=0.4):
    """A part that lights along its `along` attribute as the `level` value rises from 0 to 1."""
    mat = material(name, off, rough)
    nodes, link = mat.node_tree.nodes, mat.node_tree.links.new
    along = nodes.new("ShaderNodeAttribute")
    along.attribute_name = "along"
    level = nodes.new("ShaderNodeValue")
    level.outputs[0].default_value = 0
    diff = math_node(nodes, "SUBTRACT")
    link(level.outputs[0], diff.inputs[0])
    link(along.outputs["Fac"], diff.inputs[1])
    gain = math_node(nodes, "MULTIPLY", b=14)
    gain.use_clamp = True
    link(diff.outputs[0], gain.inputs[0])
    power = math_node(nodes, "MULTIPLY", b=strength)
    link(gain.outputs[0], power.inputs[0])
    bsdf = nodes["Principled BSDF"]
    bsdf.inputs["Emission Color"].default_value = (*on, 1)
    link(power.outputs[0], bsdf.inputs["Emission Strength"])
    return mat, level.outputs[0]


AMBER, CORAL = (1.0, 0.47, 0.12), (1.0, 0.13, 0.065)
board = laminate()
water = resin()
plaster = material("plaster", (0.56, 0.52, 0.455), 0.72, grain=0.25, grain_scale=40)
plaster_dark = material("plaster shade", (0.27, 0.25, 0.22), 0.75, grain=0.25, grain_scale=40)
road = material("road", (0.36, 0.315, 0.25), 0.8, grain=0.2, grain_scale=60)
steel = material("steel", (0.055, 0.056, 0.058), 0.36, metal=0.75)
plinth = material("plinth", (0.012, 0.012, 0.013), 0.42, metal=0.3)
foliage = material("foliage", (0.062, 0.066, 0.036), 0.95)
enamel = {
    "Atlas": material("amber enamel", (0.90, 0.44, 0.085), 0.3, coat=0.7),
    "Vega": material("coral enamel", (0.74, 0.125, 0.06), 0.3, coat=0.7),
}
for team, strength in (("Atlas", 0.16), ("Vega", 0.12)):
    # A little self-light keeps the pieces at their interface colour on the shaded bank.
    shader = enamel[team].node_tree.nodes["Principled BSDF"]
    shader.inputs["Emission Color"].default_value = shader.inputs["Base Color"].default_value
    shader.inputs["Emission Strength"].default_value = strength
GLASS = (0.018, 0.018, 0.02)
METAL = (0.15, 0.135, 0.115)
lights = {}
window, conduit = {}, {}
for team, glow in (("Atlas", AMBER), ("Vega", CORAL)):
    window[team], lights[team, "window"] = switched(f"{team} window", GLASS, glow, 1.9, 0.2)
    conduit[team], lights[team, "conduit"] = switched(f"{team} conduit", METAL, glow, 3.2)


# ---------------------------------------------------------------- geometry helpers

def mesh_object(name, verts, faces, mat, along=None):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.materials.append(mat)
    if along is not None:
        attr = mesh.attributes.new("along", "FLOAT", "POINT")
        attr.data.foreach_set("value", along)
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    return obj


def bevel(obj, width=0.012, segments=2):
    mod = obj.modifiers.new("edge", "BEVEL")
    mod.width, mod.segments, mod.limit_method = width, segments, "ANGLE"
    return obj


def prism(name, outline, z0, z1, mat, edge=0.012):
    n = len(outline)
    verts = [(x, y, z0) for x, y in outline] + [(x, y, z1) for x, y in outline]
    faces = [tuple(reversed(range(n))), tuple(range(n, 2 * n))]
    faces += [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
    obj = mesh_object(name, verts, faces, mat)
    return bevel(obj, edge) if edge else obj


def box(x, y, z0, w, d, h, mat, edge=0.012, name="box"):
    return prism(name, [(x - w / 2, y - d / 2), (x + w / 2, y - d / 2), (x + w / 2, y + d / 2), (x - w / 2, y + d / 2)], z0, z0 + h, mat, edge)


def drum(x, y, z0, r, h, mat, edge=0.015, sides=48):
    return prism("drum", [(x + r * cos(2 * pi * i / sides), y + r * sin(2 * pi * i / sides)) for i in range(sides)], z0, z0 + h, mat, edge)


def strip(points, width, z, mat, thickness=0.025):
    """A flat ribbon along a polyline, with its length stored for the switched materials."""
    p = np.array(points, float)
    d = np.diff(p, axis=0)
    d /= np.linalg.norm(d, axis=1)[:, None]
    tangent = np.vstack([d[:1], (d[:-1] + d[1:]) / 2, d[-1:]])
    tangent /= np.linalg.norm(tangent, axis=1)[:, None]
    side = np.c_[-tangent[:, 1], tangent[:, 0]] * width / 2
    run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    run /= run[-1]
    verts, along, faces = [], [], []
    for a, b, t in zip(p - side, p + side, run):
        verts += [(*a, z), (*b, z), (*a, z + thickness), (*b, z + thickness)]
        along += [t] * 4
    for i in range(len(p) - 1):
        k = 4 * i
        faces += [(k + 2, k + 6, k + 7, k + 3), (k, k + 4, k + 6, k + 2), (k + 5, k + 1, k + 3, k + 7)]
    faces += [(0, 2, 3, 1)]
    return mesh_object("strip", verts, faces, mat, along)


def rounded(points, radius=0.45, n=8):
    """Round the corners of a polyline with quadratic arcs."""
    p = [np.array(q, float) for q in points]
    path = [p[0]]
    for a, b, c in zip(p, p[1:], p[2:]):
        start = b + (a - b) / np.linalg.norm(a - b) * radius
        end = b + (c - b) / np.linalg.norm(c - b) * radius
        path += [(1 - t) ** 2 * start + 2 * t * (1 - t) * b + t * t * end for t in np.linspace(0, 1, n)]
    return path + [p[-1]]


# ---------------------------------------------------------------- terrain

def value_noise(x, y, scale, seed):
    grid = np.random.default_rng(seed).random((64, 64))
    u, v = x / scale + 20, y / scale + 20
    i, j = np.floor(u).astype(int), np.floor(v).astype(int)
    fu, fv = u - i, v - j
    fu, fv = fu ** 3 * (fu * (fu * 6 - 15) + 10), fv ** 3 * (fv * (fv * 6 - 15) + 10)
    i, j = i % 63, j % 63
    return (grid[i, j] * (1 - fu) + grid[i + 1, j] * fu) * (1 - fv) + (grid[i, j + 1] * (1 - fu) + grid[i + 1, j + 1] * fu) * fv


def fbm(x, y, scale, seed, octaves=3):
    return sum(value_noise(x, y, scale / 2 ** k, seed + k) * 0.5 ** k for k in range(octaves)) / sum(0.5 ** k for k in range(octaves))


def river(x):
    """Centreline of the river, straight where the gate and the crossing stand."""
    return 0.55 * np.sin((x - 0.9) * 0.42) * smooth(0.5, 5, np.abs(x - 0.9))


def polyline_distance(x, y, points):
    best = np.full(np.shape(x), 1e9)
    for (ax, ay), (bx, by) in zip(points, points[1:]):
        dx, dy = bx - ax, by - ay
        t = np.clip(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1)
        best = np.minimum(best, np.hypot(x - ax - t * dx, y - ay - t * dy))
    return best


PUMPS = {"Atlas": (-1.7, 3.55), "Vega": (-1.1, -3.55)}
ROADS = [
    [(-6.5, 3.0), (-3.6, 2.55), (0.3, 2.55), (BRIDGE_X, 2.55), (BRIDGE_X, 1.7)],
    [(6.5, -2.9), (BRIDGE_X, -2.55), (0.9, -2.55), (-3.2, -2.55), (-6.5, -3.3)],
    [(BRIDGE_X, -2.55), (BRIDGE_X, -1.7)],
]


def relief(x, y):
    noise = fbm(x, y, 3.1, 11)
    off = np.abs(y - river(x))
    bump = lambda cx, cy, sx, sy, a: a * np.exp(-((x - cx) / sx) ** 2 - ((y - cy) / sy) ** 2)
    land = 0.05 + 0.62 * (noise - 0.3)
    land += bump(4.6, 5.0, 2.5, 1.7, 1.3) + bump(-4.9, 5.6, 1.9, 1.35, 1.1) + bump(1.2, 6.1, 2.0, 1.3, 0.75)
    land += bump(5.6, -5.2, 2.0, 1.5, 1.15) + bump(-4.7, -5.5, 2.3, 1.2, 0.55) + bump(2.0, -5.9, 1.8, 1.0, 0.5)
    land = np.maximum(land, 0.02)
    for path in ROADS:
        land = 0.05 + (land - 0.05) * smooth(0.3, 1.0, polyline_distance(x, y, path))
    for px, py in PUMPS.values():
        d = np.maximum(np.abs(x - px) / 1.75, np.abs(y - py) / 0.95)
        land = 0.05 + (land - 0.05) * smooth(0.85, 1.5, d)
    half = 1.42 + 0.22 * (noise - 0.5) * smooth(1.2, 3, np.abs(x - 0.9))
    channel = smooth(half - 1.05, half + 0.18, off)
    return BED + (land - BED) * channel


def terrace(x, y, cell):
    """Quantise the relief into sheets, keeping each riser a constant width on the ground."""
    h = relief(x, y)
    e = 0.004
    slope = np.hypot(relief(x + e, y) - h, relief(x, y + e) - h) / e + 1e-4
    k = np.round(h / STEP)
    return STEP * (k - 1 + smooth(-cell, cell, (h - k * STEP) / slope))


def ground(x, y):
    return float(terrace(np.array([float(x)]), np.array([float(y)]), 0.008)[0])


def build_terrain(cell):
    nx, ny = int(2 * HX / cell) + 1, int(2 * HY / cell) + 1
    gx, gy = np.meshgrid(np.linspace(-HX, HX, nx), np.linspace(-HY, HY, ny), indexing="ij")
    gz = terrace(gx, gy, cell * 0.9)
    verts = [np.stack([gx, gy, gz], -1).reshape(-1, 3)]
    index = np.arange(nx * ny).reshape(nx, ny)
    quads = [np.stack([index[:-1, :-1], index[1:, :-1], index[1:, 1:], index[:-1, 1:]], -1).reshape(-1, 4)]
    count = nx * ny
    for edge, flip in ((index[:, 0], False), (index[-1, :], False), (index[::-1, -1], False), (index[0, ::-1], False)):
        top = verts[0][edge]
        low = top.copy()
        low[:, 2] = BASE
        verts += [top, low]
        a = np.arange(count, count + len(edge))
        b = a + len(edge)
        quads.append(np.stack([b[:-1], b[1:], a[1:], a[:-1]], -1))
        count += 2 * len(edge)
    verts, quads = np.concatenate(verts).astype(np.float32), np.concatenate(quads).astype(np.int32)
    mesh = bpy.data.meshes.new("terrain")
    mesh.vertices.add(len(verts))
    mesh.vertices.foreach_set("co", verts.ravel())
    mesh.loops.add(quads.size)
    mesh.loops.foreach_set("vertex_index", quads.ravel())
    mesh.polygons.add(len(quads))
    mesh.polygons.foreach_set("loop_start", np.arange(0, quads.size, 4, dtype=np.int32))
    mesh.materials.append(board)
    mesh.update(calc_edges=True)
    mesh.validate()
    scene.collection.objects.link(bpy.data.objects.new("terrain", mesh))


build_terrain(0.011 if WIDTH >= 1600 else 0.016)
box(0, 0, BASE - 0.16, 2 * HX - 0.24, 2 * HY - 0.24, 0.16, plinth, 0.02)
TOP = ground(-1.7, 2.55)  # the sheet that roads and buildings stand on

for lift, path in enumerate(ROADS):
    strip(rounded(path), 0.62, TOP + 0.002 * lift, road, 0.022)


# ---------------------------------------------------------------- water

upstream = box((GATE_X + HX) / 2, 0, BED - 0.1, HX - GATE_X - 0.02, 5.2, WATER - BED + 0.1, water, 0)
NX, NY = 150, 3
tail_x = np.linspace(-HX + 0.004, GATE_X, NX)
tail_verts, tail_faces = [], []
for x in tail_x:
    tail_verts += [(x, y, BED - 0.1) for y in np.linspace(-2.6, 2.6, NY)]
for i in range(NX - 1):
    for j in range(NY - 1):
        k = i * NY + j
        tail_faces.append((k, k + NY, k + NY + 1, k + 1))
foot = len(tail_verts)
tail_verts += [(tail_x[0], y, BED - 0.12) for y in np.linspace(-2.6, 2.6, NY)]
tail_faces += [(foot + j + 1, foot + j, j, j + 1) for j in range(NY - 1)]
tail = mesh_object("tailwater", tail_verts, tail_faces, water)
for poly in tail.data.polygons:
    poly.use_smooth = True


def flood(t):
    """Let the river through: a front runs downstream, then the channel fills behind it."""
    dist = GATE_X - tail_x
    front = -0.4 + 7.4 * t ** 0.85
    reach = smooth(0, 1.5, front - dist)
    level = BED + 0.05 + (WATER - 0.1 - BED) * (0.3 + 0.7 * smooth(0.15, 1, t))
    z = (BED - 0.1) + (level - BED + 0.1) * reach if t > 0 else np.full(NX, BED - 0.1)
    co = np.empty(len(tail.data.vertices) * 3, np.float32)
    tail.data.vertices.foreach_get("co", co)
    co[2:NX * NY * 3:3] = np.repeat(z, NY)
    tail.data.vertices.foreach_set("co", co)
    tail.data.update()


# ---------------------------------------------------------------- floodgate

LEAVES = []
GATE_HALF = 1.62
BAYS = 3
pitch = 2 * GATE_HALF / BAYS
for side in (-1, 1):
    box(GATE_X, side * 2.02, BED - 0.1, 1.5, 0.62, TOP - BED + 0.11, plaster, 0.015, "abutment")
    box(GATE_X - 1.25, side * 1.79, BED - 0.1, 1.3, 0.16, TOP - BED + 0.11, plaster, 0.012, "wing")
for i in range(BAYS + 1):
    y = -GATE_HALF + i * pitch
    outline = [(GATE_X - 0.62, y - 0.11), (GATE_X + 0.5, y - 0.11), (GATE_X + 0.68, y), (GATE_X + 0.5, y + 0.11), (GATE_X - 0.62, y + 0.11)]
    prism("pier", outline, BED - 0.1, 0.22, plaster, 0.012)
    for dx in (-0.14, 0.24):
        box(GATE_X + dx, y, 0.2, 0.13, 0.2, 0.92, plaster, 0.01, "mast")
    box(GATE_X + 0.05, y, 1.1, 0.66, 0.32, 0.25, plaster, 0.015, "hoist")
    box(GATE_X + 0.05, y, 1.35, 0.72, 0.38, 0.035, plaster_dark, 0.008)
box(GATE_X + 0.05, 0, 1.13, 0.2, 2 * GATE_HALF, 0.1, steel, 0.008, "beam")
box(GATE_X - 0.42, 0, 0.2, 0.34, 2 * GATE_HALF + 1.0, 0.06, plaster, 0.008, "walkway")
for i in range(27):
    box(GATE_X - 0.575, -GATE_HALF - 0.3 + i * (2 * GATE_HALF + 0.6) / 26, 0.26, 0.014, 0.014, 0.13, steel, 0)
for z in (0.32, 0.38):
    box(GATE_X - 0.575, 0, z, 0.012, 2 * GATE_HALF + 0.62, 0.012, steel, 0)
for i in range(BAYS):
    y = -GATE_HALF + (i + 0.5) * pitch
    leaf = bpy.data.objects.new("leaf", None)
    scene.collection.objects.link(leaf)
    parts = [box(GATE_X + 0.05, y, BED, 0.07, pitch - 0.2, 0.98, steel, 0.008)]
    parts += [box(GATE_X - 0.01, y, BED + 0.08 + 0.2 * k, 0.09, pitch - 0.2, 0.035, steel, 0.005) for k in range(5)]
    parts += [box(GATE_X - 0.01, y + s * (pitch / 2 - 0.22), BED, 0.08, 0.04, 0.98, steel, 0.005) for s in (-1, 0, 1)]
    parts += [box(GATE_X + 0.05, y + s * 0.2, BED + 0.98, 0.022, 0.022, 1.12, steel, 0) for s in (-1, 1)]
    for part in parts:
        part.parent = leaf
    LEAVES.append(leaf)


# ---------------------------------------------------------------- crossing

SPAN = 2.3


def deck(y):
    """Height of the carriageway: a low arch that clears the water."""
    return TOP + 0.024 + 0.34 * max(0.0, 1 - (y / SPAN) ** 2)


def arched(dx, width, low, high, mat, name):
    """A beam that follows the arch of the deck."""
    ys = np.linspace(-SPAN, SPAN, 41)
    verts, faces = [], []
    for y in ys:
        z = deck(y)
        verts += [(BRIDGE_X + dx + i * width / 2, y, z + h) for i, h in ((-1, low), (1, low), (1, high), (-1, high))]
    for k in range(0, 4 * (len(ys) - 1), 4):
        faces += [(k + i, k + (i + 1) % 4, k + 4 + (i + 1) % 4, k + 4 + i) for i in range(4)]
    faces += [(3, 2, 1, 0), tuple(len(verts) - 4 + i for i in range(4))]
    return bevel(mesh_object(name, verts, faces, mat), 0.006, 1)


arched(0, 0.94, -0.1, 0, plaster, "deck")
arched(0, 0.68, 0, 0.006, road, "carriageway")
for s in (-1, 1):
    arched(s * 0.38, 0.07, -0.22, -0.08, plaster_dark, "girder")
    arched(s * 0.45, 0.03, 0.1, 0.13, plaster, "rail")
    for y in np.linspace(-SPAN + 0.12, SPAN - 0.12, 24):
        box(BRIDGE_X + s * 0.45, y, deck(y) - 0.01, 0.026, 0.026, 0.12, plaster, 0, "post")
    box(BRIDGE_X, s * 2.0, BED, 1.1, 0.5, TOP - BED, plaster, 0.015, "abutment")
for y in (-0.75, 0.75):
    outline = [(BRIDGE_X - 0.62, y), (BRIDGE_X - 0.44, y - 0.1), (BRIDGE_X + 0.44, y - 0.1), (BRIDGE_X + 0.62, y), (BRIDGE_X + 0.44, y + 0.1), (BRIDGE_X - 0.44, y + 0.1)]
    prism("pier", outline, BED - 0.1, deck(y) - 0.16, plaster, 0.01)


# ---------------------------------------------------------------- pump stations

def station(team):
    px, py = PUMPS[team]
    s = 1 if team == "Atlas" else -1
    W, D, H = 2.1, 0.9, 0.46
    box(px, py, TOP, W + 0.26, D + 0.26, 0.04, plaster_dark, 0.01, "apron")
    box(px, py, TOP + 0.04, W, D, H, plaster, 0.012, "hall")
    roof = TOP + 0.04 + H

    def glaze(x, y, z, w, d, h, along):
        pane = box(x, y, z, w, d, h, window[team], 0, "window")
        pane.data.attributes.new("along", "FLOAT", "POINT").data.foreach_set("value", [along] * 8)

    # North-light roof: glazed uprights turned to the camera, plain slopes behind them.
    teeth, tooth, rise = 5, W / 5, 0.25
    for k in range(teeth):
        x = px - W / 2 + k * tooth
        profile = [(x, roof), (x + tooth, roof), (x + 0.05, roof + rise), (x, roof + rise)]
        verts = [(a, py - D / 2, z) for a, z in profile] + [(a, py + D / 2, z) for a, z in profile]
        faces = [(0, 1, 2, 3), (7, 6, 5, 4)] + [(i, i + 4, (i + 1) % 4 + 4, (i + 1) % 4) for i in range(4)]
        bevel(mesh_object("roof", verts, faces, plaster), 0.008, 1)
        for j in range(4):
            glaze(x - 0.003, py - D / 2 + (j + 0.5) * D / 4, roof + 0.05, 0.012, D / 4 - 0.045, rise - 0.09, 0.1 + 0.8 * k / teeth)
    for face in (-1, 1):
        for k in range(10):
            glaze(px - W / 2 + (k + 0.5) * W / 10, py + face * D / 2, TOP + 0.24, W / 10 - 0.035, 0.012, 0.17, 0.1 + 0.8 * k / 9)
    for k in range(4):
        glaze(px - W / 2, py - D / 2 + (k + 0.5) * D / 4, TOP + 0.24, 0.012, D / 4 - 0.045, 0.17, 0.1)
    for k in range(2):
        x = px + W / 2 + 0.48
        y = py - 0.28 + 0.66 * k
        drum(x, y, TOP, 0.27, 0.42, plaster, 0.02)
        drum(x, y, TOP + 0.42, 0.2, 0.025, plaster_dark, 0.006)
    # The cable from the hall to the gate; it lights on the way there, then across the hoists.
    gate = [(px + 0.3, py - s * 0.5), (px + 0.3, s * 2.85), (GATE_X + 0.45, s * 2.85), (GATE_X + 0.45, s * 1.75)]
    strip(rounded(gate, 0.14, 6), 0.075, TOP + 0.02, conduit[team], 0.03)


station("Atlas")
station("Vega")
SIGNALS = {}
for team, s in (("Atlas", 1), ("Vega", -1)):
    mat, lights[team, "signal"] = switched(f"{team} signal", METAL, AMBER if team == "Atlas" else CORAL, 3.0)
    SIGNALS[team] = []
    for i in range(BAYS + 1):
        y = -GATE_HALF + i * pitch
        lamp = box(GATE_X - 0.29, y, 1.17, 0.02, 0.2, 0.06, mat, 0, "signal")
        attr = lamp.data.attributes.new("along", "FLOAT", "POINT")
        attr.data.foreach_set("value", [0.1 + 0.8 * (BAYS - i if s > 0 else i) / BAYS] * 8)
        SIGNALS[team].append(lamp)


# ---------------------------------------------------------------- settlement and planting

def clear_of_works(x, y, margin):
    if abs(y - float(river(np.array(x)))) < 1.95 + margin:
        return False
    if any(polyline_distance(np.array(x), np.array(y), p) < 0.4 + margin for p in ROADS):
        return False
    return all(abs(x - px) > 2.0 + margin or abs(y - py) > 0.95 + margin for px, py in PUMPS.values())


for cx, cy, n in ((-4.5, 3.7, 9), (1.5, 3.7, 6), (4.4, -3.7, 9), (-4.2, -4.3, 8)):
    placed = []
    for _ in range(400):
        x, y = cx + rng.uniform(-1.3, 1.3), cy + rng.uniform(-0.9, 0.9)
        w, d = rng.uniform(0.2, 0.34), rng.uniform(0.2, 0.3)
        if len(placed) == n:
            break
        if abs(x) > HX - 0.4 or abs(y) > HY - 0.4 or not clear_of_works(x, y, 0.08):
            continue
        if any(abs(x - a) < 0.48 and abs(y - b) < 0.44 for a, b in placed):
            continue
        corners = [ground(x + i * w / 2, y + j * d / 2) for i in (-1, 1) for j in (-1, 1)]
        if max(corners) - min(corners) > STEP * 1.2:
            continue
        placed.append((x, y))
        z, h = max(corners), rng.uniform(0.14, 0.34)
        low, eave, ridge = min(corners) - 0.02, z + h * 0.7, z + h * 0.7 + 0.1
        profile = [(-w / 2, low), (w / 2, low), (w / 2, eave), (0, ridge), (-w / 2, eave)]
        if rng.random() < 0.5:
            verts = [(x + a, y + e * d / 2, b) for e in (-1, 1) for a, b in profile]
        else:
            verts = [(x + e * d / 2, y - a, b) for e in (-1, 1) for a, b in profile]
        faces = [(4, 3, 2, 1, 0), (5, 6, 7, 8, 9)] + [(i, (i + 1) % 5, (i + 1) % 5 + 5, i + 5) for i in range(5)]
        house = mesh_object("house", verts, faces, plaster)
        house.data.validate()
        bevel(house, 0.006, 1)

bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=1)
tree = bpy.context.object
crown = tree.data
crown.materials.append(foliage)
co = np.empty(len(crown.vertices) * 3, np.float32)
crown.vertices.foreach_get("co", co)
co = co.reshape(-1, 3)
co *= (0.86 + 0.34 * fbm(co[:, 0] * 2 + co[:, 2], co[:, 1] * 2 - co[:, 2], 0.5, 5, 2))[:, None]
crown.vertices.foreach_set("co", co.ravel())
bpy.data.objects.remove(tree)
planted = 0
for _ in range(9000):
    x, y = rng.uniform(-HX + 0.15, HX - 0.15), rng.uniform(-HY + 0.15, HY - 0.15)
    density = float(fbm(np.array(x), np.array(y), 1.7, 31, 2))
    if density < 0.56 or not clear_of_works(x, y, 0.1):
        continue
    if any(abs(o.location.x - x) < 0.13 and abs(o.location.y - y) < 0.13 for o in scene.collection.objects if o.name.startswith("tree")):
        continue
    r = rng.uniform(0.065, 0.12)
    obj = bpy.data.objects.new("tree", crown)
    obj.location = (x, y, ground(x, y) + r * 0.8)
    obj.scale = (r, r, r * 1.15)
    obj.rotation_euler = (0, 0, rng.uniform(0, 6))
    scene.collection.objects.link(obj)
    planted += 1
    if planted > 420:
        break


# ---------------------------------------------------------------- camera and light

AZIMUTH, ELEVATION = radians(225), radians(35)
target = Vector((0.05, 0.05, -0.85))
direction = Vector((cos(AZIMUTH) * cos(ELEVATION), sin(AZIMUTH) * cos(ELEVATION), sin(ELEVATION)))
bpy.ops.object.camera_add(location=target + direction * 46)
cam = scene.camera = bpy.context.object
cam.rotation_euler = (-direction).to_track_quat("-Z", "Y").to_euler()
cam.data.sensor_width = 36
cam.data.lens = 67.5
cam.data.clip_end = 200


def softbox(location, aim, size, energy, color, shape=None):
    bpy.ops.object.light_add(type="AREA", location=location)
    lamp = bpy.context.object
    lamp.rotation_euler = (Vector(aim) - Vector(location)).to_track_quat("-Z", "Y").to_euler()
    lamp.data.shape = "RECTANGLE"
    lamp.data.size, lamp.data.size_y = size
    lamp.data.energy = energy
    lamp.data.color = color
    return lamp


softbox((-3.5, 15, 9), (0, 0, 0), (4, 3), 5200, (1, 0.90, 0.78))   # key: low, raking across the contours
softbox((15, 4, 10), (0, 0, 0), (9, 5), 850, (0.76, 0.85, 1))        # cool sheen on the river
softbox((-10, -13, 9), (0, 0, -0.5), (10, 6), 760, (1, 0.93, 0.84))  # fill on the cut faces

world = scene.world = bpy.data.worlds.new("studio")
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.5, 0.56, 0.66, 1)
world.node_tree.nodes["Background"].inputs[1].default_value = 0.05


# ---------------------------------------------------------------- team pieces

CRESTS = {
    "Atlas": [[(1, 27), (16, 2), (31, 27), (24, 27), (16, 13), (8, 27)], [(12, 27), (16, 20), (20, 27)]],
    "Vega": [[(0, 6), (7, 6), (16, 19), (25, 6), (32, 6), (16, 30)], [(11, 6), (21, 6), (16, 14)]],
}


def piece(team):
    """The team's crest as an enamelled standing piece, turned to face the camera."""
    root = bpy.data.objects.new(team, None)
    scene.collection.objects.link(root)
    curve = bpy.data.curves.new(team, "CURVE")
    curve.dimensions, curve.fill_mode = "2D", "BOTH"
    curve.extrude, curve.bevel_depth, curve.bevel_resolution = 0.042, 0.012, 3
    size = 0.84 / 32
    for outline in CRESTS[team]:
        spline = curve.splines.new("POLY")
        spline.points.add(len(outline) - 1)
        for point, (x, y) in zip(spline.points, outline):
            point.co = ((x - 16) * size, (29 - y) * size, 0, 1)
        spline.use_cyclic_u = True
    curve.materials.append(enamel[team])
    crest = bpy.data.objects.new(team, curve)
    crest.rotation_euler = (pi / 2, 0, AZIMUTH + pi / 2)
    crest.location = (0, 0, 0.075)
    crest.parent = root
    scene.collection.objects.link(crest)
    base = drum(0, 0, 0, 0.27, 0.07, enamel[team], 0.015)
    base.parent = root
    return root


ROUTES = {
    "nora": {
        "team": "Atlas",
        "start": [(-3.25, 2.58)],
        "repair": [(-3.25, 2.58), (-2.5, 2.55)],
        "defend": [(-3.25, 2.58), (0.3, 2.55), (2.6, 2.55), (BRIDGE_X, 2.1), (BRIDGE_X, 1.2)],
    },
    "emre": {"team": "Atlas", "start": [(BRIDGE_X, 0.55)], "repair": [(BRIDGE_X, 0.55), (BRIDGE_X, 1.3)], "defend": [(BRIDGE_X, 0.55), (BRIDGE_X, 0.1)]},
    "vega": {"team": "Vega", "start": [(BRIDGE_X, -0.65)], "repair": [(BRIDGE_X, -0.65), (BRIDGE_X, 0.2)], "defend": [(BRIDGE_X, -0.65), (BRIDGE_X, -1.25)]},
    "vega-2": {"team": "Vega", "start": [(-2.9, -2.6)], "defend": [(-2.9, -2.6), (-2.1, -2.55)]},
}
TIMING = {"nora": {"repair": (0, 14), "defend": (0, 28)}, "emre": {"repair": (5, 28), "defend": (18, 34)}}
pieces = {name: piece(route["team"]) for name, route in ROUTES.items()}


def travel(path, t):
    p = np.array(path, float)
    if len(p) == 1:
        return p[0]
    run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    at = float(smooth(0, 1, t)) * run[-1]
    return np.array([np.interp(at, run, p[:, 0]), np.interp(at, run, p[:, 1])])


def pose(move, frame):
    """Set every moving part for one frame and return the label anchors in percent."""
    for name, route in ROUTES.items():
        path = route.get(move, route["start"])
        start, end = TIMING.get(name, {}).get(move, (6, 31) if move == "repair" else (20, 38))
        x, y = travel(path, np.clip((frame - start) / (end - start), 0, 1))
        on_deck = abs(x - BRIDGE_X) < 0.45 and abs(y) < SPAN
        pieces[name].location = (x, y, deck(y) + 0.008 if on_deck else TOP + 0.022)
    winner = {"repair": "Atlas", "defend": "Vega"}.get(move)
    for team in enamel:
        on = team == winner
        # Vega needs the time Atlas spends on the bridge, so its station starts later.
        delay = 6 if team == "Atlas" else 12
        lights[team, "window"].default_value = float(np.clip((frame - delay) / 10, 0, 1.1)) if on else 0
        lights[team, "conduit"].default_value = float(np.clip((frame - delay - 8) / 12, 0, 1.1)) if on else 0
        lights[team, "signal"].default_value = float(np.clip((frame - delay - 18) / 10, 0, 1.1)) if on else 0
        for lamp in SIGNALS[team]:
            lamp.hide_render = not (on or (winner is None and team == "Atlas"))
    for i, leaf in enumerate(LEAVES):
        order = BAYS - 1 - i if winner == "Atlas" else i
        begin = (30 if winner == "Atlas" else 36) + 2 * order
        leaf.location.z = 0.92 * float(smooth(0, 1, (frame - begin) / 13)) if winner else 0
    flood(float(np.clip((frame - (33 if winner == "Atlas" else 39)) / 20, 0, 1)) if winner else 0)
    bpy.context.view_layer.update()
    anchors = {}
    for name in ("nora", "emre", "vega", "vega-2"):
        u, v, _ = world_to_camera_view(scene, cam, pieces[name].location + Vector((0, 0, 0.96)))
        anchors[name] = [round(u * 100, 2), round(100 - v * 100, 2)]
    return anchors


# ---------------------------------------------------------------- render

scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = SAMPLES
scene.cycles.use_adaptive_sampling = True
scene.cycles.adaptive_threshold = 0.015
scene.cycles.use_denoising = True
scene.cycles.denoiser = "OPENIMAGEDENOISE"
scene.cycles.max_bounces = 6
scene.cycles.diffuse_bounces = 3
scene.cycles.glossy_bounces = 3
scene.cycles.transparent_max_bounces = 8
scene.cycles.seed = 7  # a fixed pattern keeps still areas identical from frame to frame
scene.render.use_persistent_data = True
scene.render.film_transparent = True
scene.render.resolution_x, scene.render.resolution_y = WIDTH, WIDTH // 2
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.view_settings.exposure = 0.75


def render(move, frame, name):
    anchors = pose(move, frame)
    scene.render.filepath = os.path.join(out, name)
    bpy.ops.render.render(write_still=True)
    return anchors


if mode == "still":
    which, frame = (args[4], int(args[5])) if len(args) > 5 else (None, 0)
    print("Anchors", render(which, frame, f"{which or 'start'}.png"))
else:
    track = {"fps": FPS, "start": pose(None, 0)}
    for move in ("repair", "defend"):
        track[move] = [render(move, f, f"{move}-{f:03d}.png") for f in range(FRAMES)]
    with open(os.path.join(out, "anchors.json"), "w") as f:
        json.dump(track, f, separators=(",", ":"))
