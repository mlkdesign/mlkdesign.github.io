"""Procedural MLK.STUDIO retro TV for the tv-preview hero.

Run inside Blender (5.x):  exec(open('<repo>/tools/blender/build_mlk_tv.py').read())
or headless:               blender -b -P tools/blender/build_mlk_tv.py -- --export <repo>/assets/models/mlk-tv.glb

Everything is built from rounded-rectangle sweeps, so every edge has a real bevel and the
mesh stays light. Blender axes: X right, Z up, -Y towards the viewer (glTF +Z after export).
One unit is the body width. Interactive parts keep stable names for Three.js raycasting:
  screen, btn_prev, btn_next, switch_track, switch_knob, btn_contact
The podium is a separate object so the page can keep it still while the TV tilts.
"""

import math
import os
import sys

import bmesh
import bpy

# ---------------------------------------------------------------------------
# Dimensions (body width = 1)
# ---------------------------------------------------------------------------
W, H, D = 1.0, 1.13, 0.74
R = 0.11             # front-view corner radius
FOOT_H = 0.06
Z0 = FOOT_H          # body bottom
ZC = Z0 + H / 2      # body centre height
YF = -D / 2          # front face
YB = D / 2           # back face
N = 10               # segments per rounded corner

SCREEN = 0.66        # visible glass, strictly square
FRAME = 0.84         # bezel outer size (square)
FRAME_ZC = Z0 + 0.225 + FRAME / 2
TRAY_W, TRAY_H = 0.88, 0.14
TRAY_ZC = Z0 + 0.055 + TRAY_H / 2
TRAY_FLOOR = YF + 0.018
BTN_FRONT = YF - 0.022
BTN_H = 0.086
BTN_R = 0.024        # one corner radius for every control
KNOB_TRAVEL = 0.147


def srgb(hex_value):
    hex_value = hex_value.lstrip('#')
    out = []
    for i in (0, 2, 4):
        c = int(hex_value[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (*out, 1.0)


# ---------------------------------------------------------------------------
# Scene reset
# ---------------------------------------------------------------------------
def reset_scene():
    for collection in list(bpy.data.collections):
        if collection.name.startswith('MLK_TV'):
            for obj in list(collection.objects):
                bpy.data.objects.remove(obj, do_unlink=True)
            bpy.data.collections.remove(collection)
    for mesh in list(bpy.data.meshes):
        if mesh.users == 0:
            bpy.data.meshes.remove(mesh)
    for mat in list(bpy.data.materials):
        if mat.name.startswith('tv_') and mat.users == 0:
            bpy.data.materials.remove(mat)
    col = bpy.data.collections.new('MLK_TV')
    bpy.context.scene.collection.children.link(col)
    return col


COL = reset_scene()

# ---------------------------------------------------------------------------
# Materials (Principled BSDF -> glTF PBR). Three.js adds procedural micro detail.
# ---------------------------------------------------------------------------
MATS = {}


def material(name, color, metallic, roughness, emission=None, strength=0.0):
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Base Color'].default_value = srgb(color)
    bsdf.inputs['Metallic'].default_value = metallic
    bsdf.inputs['Roughness'].default_value = roughness
    if emission:
        bsdf.inputs['Emission Color'].default_value = srgb(emission)
        bsdf.inputs['Emission Strength'].default_value = strength
    mat.diffuse_color = srgb(color)
    MATS[name] = mat
    return mat


material('tv_body', '#463024', 0.75, 0.38)
material('tv_frame', '#b7886a', 0.65, 0.32)
material('tv_tunnel', '#6a4a37', 0.7, 0.36)
material('tv_tray', '#332720', 0.4, 0.45)
material('tv_well', '#0b0807', 0.0, 0.85)
material('tv_button', '#3d2e26', 0.55, 0.38)
material('tv_switch_track', '#2c221d', 0.6, 0.4)
material('tv_switch_knob', '#8d786a', 0.85, 0.34)
material('tv_contact', '#ff6500', 0.0, 0.25, '#ff5a00', 0.35)
material('tv_icon', '#efe4d6', 0.0, 0.5)
material('tv_rubber', '#1b1411', 0.0, 0.62)
material('tv_screw', '#9b7c63', 1.0, 0.28)
material('tv_vent', '#0c0806', 0.2, 0.7)
material('tv_screen', '#090807', 0.0, 0.18)
material('tv_podium', '#211b18', 0.55, 0.5)


# ---------------------------------------------------------------------------
# Geometry helpers
# ---------------------------------------------------------------------------
def rr_loop(w, h, r, n=N):
    """Rounded rectangle, counter-clockwise, always 4 * (n + 1) points."""
    r = max(0.0006, min(r, w / 2 - 1e-5, h / 2 - 1e-5))
    pts = []
    centres = ((w / 2 - r, h / 2 - r), (-w / 2 + r, h / 2 - r), (-w / 2 + r, -h / 2 + r), (w / 2 - r, -h / 2 + r))
    for k, (cx, cy) in enumerate(centres):
        for i in range(n + 1):
            a = math.radians(k * 90 + i * 90 / n)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def link(obj, mat_names):
    for m in mat_names:
        obj.data.materials.append(MATS[m])
    COL.objects.link(obj)
    return obj


def sweep(name, w, h, r, profile, mat, centre=(0.0, 0.0), axis='Y', cap_start=True, cap_end=True,
          n=N, bulge=None):
    """Sweep a rounded rectangle along an axis.

    profile: list of (inset, depth[, extra_z]); the rectangle at each step is (w-2i, h-2i, r-i).
    axis 'Y': rectangle in XZ, depth along Y (front/back parts).
    axis 'Z': rectangle in XY, depth along Z (podium, feet).
    axis 'X': rectangle in YZ, depth along X (side parts).
    """
    bm = bmesh.new()
    loops = []
    for step in profile:
        inset, depth = step[0], step[1]
        pts = rr_loop(w - 2 * inset, h - 2 * inset, r - inset, n)
        loop = []
        for (a, b) in pts:
            extra = bulge(a, b) if bulge else 0.0
            if axis == 'Y':
                co = (a + centre[0], depth - extra, b + centre[1])
            elif axis == 'Z':
                co = (a + centre[0], b + centre[1], depth + extra)
            else:
                co = (depth + extra, a + centre[0], b + centre[1])
            loop.append(bm.verts.new(co))
        loops.append(loop)
    count = len(loops[0])
    for la, lb in zip(loops, loops[1:]):
        for j in range(count):
            k = (j + 1) % count
            bm.faces.new((la[j], la[k], lb[k], lb[j]))
    for flag, loop in ((cap_start, loops[0]), (cap_end, loops[-1])):
        if flag:
            bm.faces.new(loop)   # planar n-gon cap: no fan creases in the shading
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    return link(obj, [mat])


def arc(inset0, depth0, radius, start_deg, end_deg, steps=5):
    """Quarter-arc helper for profiles: returns (inset, depth) points."""
    out = []
    for i in range(steps + 1):
        t = math.radians(start_deg + (end_deg - start_deg) * i / steps)
        out.append((inset0 + radius * math.cos(t), depth0 + radius * math.sin(t)))
    return out


def rounded_block(name, w, h, depth_front, depth_back, r, bevel, mat, centre, axis='Y', n=N, back_bevel=None):
    """Closed rounded prism with a real bevel on the front rim (and optional back rim)."""
    bb = back_bevel if back_bevel is not None else bevel * 0.5
    prof = []
    # back rim: inset bb at depth_back -> inset 0 at depth_back - bb   (depth_back is the far side)
    sgn = 1 if depth_back > depth_front else -1
    if bb > 0:
        for i in range(4):
            t = math.radians(90 * i / 3)
            prof.append((bb * (1 - math.sin(t)), depth_back - sgn * bb * (1 - math.cos(t))))
    else:
        prof.append((0.0, depth_back))
    for i in range(6):
        t = math.radians(90 * i / 5)
        prof.append((bevel * (1 - math.cos(t)), depth_front + sgn * bevel * (1 - math.sin(t))))
    return sweep(name, w, h, r, prof, mat, centre=centre, axis=axis, n=n)


def boolean(target, cutter, operation='DIFFERENCE'):
    mod = target.modifiers.new('bool', 'BOOLEAN')
    mod.operation = operation
    mod.solver = 'EXACT'
    mod.object = cutter
    apply_modifiers(target)
    bpy.data.objects.remove(cutter, do_unlink=True)


def apply_modifiers(obj):
    dg = bpy.context.evaluated_depsgraph_get()
    ev = obj.evaluated_get(dg)
    mesh = bpy.data.meshes.new_from_object(ev, preserve_all_data_layers=True, depsgraph=dg)
    obj.modifiers.clear()
    old = obj.data
    obj.data = mesh
    bpy.data.meshes.remove(old)


def box(name, size, location, mat, rot_y=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= size[0]
        v.co.y *= size[1]
        v.co.z *= size[2]
        if rot_y:
            x, z = v.co.x, v.co.z
            v.co.x = x * math.cos(rot_y) - z * math.sin(rot_y)
            v.co.z = x * math.sin(rot_y) + z * math.cos(rot_y)
        v.co.x += location[0]
        v.co.y += location[1]
        v.co.z += location[2]
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    return link(bpy.data.objects.new(name, mesh), [mat])


def join(objs, name):
    keep = objs[0]
    for o in objs[1:]:
        for m in o.data.materials:
            if m.name not in [mm.name for mm in keep.data.materials]:
                keep.data.materials.append(m)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = keep
    bpy.ops.object.join()
    keep.name = name
    keep.data.name = name
    return keep


def smooth(obj, weighted=True):
    """Smooth shading with face-area weighted normals: flat faces stay flat, bevels carry the curve."""
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.shade_smooth()
    if weighted:
        mod = obj.modifiers.new('wn', 'WEIGHTED_NORMAL')
        mod.mode = 'FACE_AREA'
        mod.weight = 100
        mod.keep_sharp = True
        mod.thresh = 0.01
        bpy.ops.object.modifier_apply(modifier=mod.name)


def uv_project(obj, scale=1.0):
    """Box-projected UVs (world units) so tiling procedural maps keep one texel density."""
    me = obj.data
    if not me.uv_layers:
        me.uv_layers.new(name='UVMap')
    uv = me.uv_layers.active.data
    for poly in me.polygons:
        nx, ny, nz = (abs(c) for c in poly.normal)
        for li in poly.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            if nx >= ny and nx >= nz:
                uv[li].uv = (co.y * scale, co.z * scale)
            elif ny >= nz:
                uv[li].uv = (co.x * scale, co.z * scale)
            else:
                uv[li].uv = (co.x * scale, co.y * scale)


# ---------------------------------------------------------------------------
# Body shell: back rim (large radius), seam groove behind the front cap, front bevel.
# ---------------------------------------------------------------------------
def build_body():
    b_front, b_back = 0.05, 0.09
    prof = []
    for i in range(9):
        t = math.radians(90 * i / 8)
        prof.append((b_back * (1 - math.sin(t)), YB - b_back * (1 - math.cos(t))))
    ys = YF + 0.11           # seam between front cap and shell
    prof += [(0.0, ys + 0.005), (0.0045, ys + 0.0025), (0.0045, ys - 0.0025), (0.0, ys - 0.005)]
    for i in range(11):
        t = math.radians(90 * i / 10)
        prof.append((b_front * (1 - math.cos(t)), YF + b_front * (1 - math.sin(t))))
    body = sweep('tv_body_shell', W, H, R, prof, 'tv_body', centre=(0, ZC))

    # Screen tunnel opening and control tray recess.
    cut = rounded_block('cut_screen', FRAME - 0.09, FRAME - 0.09, YF - 0.05, YF + 0.14, 0.07, 0.001,
                        'tv_body', (0, FRAME_ZC))
    boolean(body, cut)
    tray_cut = rounded_block('cut_tray', TRAY_W, TRAY_H, YF - 0.05, TRAY_FLOOR, 0.04, 0.001,
                             'tv_body', (0, TRAY_ZC))
    boolean(body, tray_cut)
    return body


def build_frame():
    """Light bronze bezel with a pillowed, fully rounded profile that rolls into the tunnel."""
    prof = [(0.0, YF + 0.02), (0.0, YF - 0.002)]
    prof += arc(0.016, YF - 0.002, 0.016, 180, 270, 7)       # outer roll
    prof += [(0.036, YF - 0.018)]
    prof += arc(0.036, YF - 0.002, 0.016, 270, 360, 7)       # inner roll
    prof += [(0.056, YF + 0.01), (0.062, YF + 0.02)]
    frame = sweep('tv_frame', FRAME, FRAME, 0.09, prof, 'tv_frame', centre=(0, FRAME_ZC),
                  cap_start=False, cap_end=False)
    # Dark CRT surround: a soft curved funnel from the bezel down to the glass.
    inner = FRAME - 2 * 0.062
    tprof = [(0.0, YF + 0.012), (0.005, YF + 0.024), (0.011, YF + 0.036), (0.017, YF + 0.047),
             (0.022, YF + 0.057), (0.025, YF + 0.066), (0.027, YF + 0.076), (0.05, YF + 0.09)]
    tunnel = sweep('tv_tunnel', inner, inner, 0.075, tprof, 'tv_tunnel', centre=(0, FRAME_ZC),
                   cap_start=False, cap_end=True)
    # Black rubber gasket that holds the glass: depth between bronze and the screen.
    g = SCREEN + 0.026
    gprof = [(0.0, YF + 0.074), (0.0, YF + 0.066)] + arc(0.006, YF + 0.066, 0.006, 180, 270, 4)
    gprof += arc(0.012, YF + 0.066, 0.006, 270, 360, 4) + [(0.018, YF + 0.072)]
    gasket = sweep('tv_gasket', g, g, 0.083, gprof, 'tv_well', centre=(0, FRAME_ZC),
                   cap_start=False, cap_end=False)
    return frame, tunnel, gasket


def build_screen():
    """Slightly convex square glass: a dense grid clamped to a rounded square, planar 0..1 UVs."""
    n, half, r = 56, SCREEN / 2, 0.07
    bm = bmesh.new()
    grid = []
    for j in range(n + 1):
        row = []
        for i in range(n + 1):
            x = -half + SCREEN * i / n
            z = -half + SCREEN * j / n
            cx = max(abs(x) - (half - r), 0.0)
            cz = max(abs(z) - (half - r), 0.0)
            d = math.hypot(cx, cz)
            if d > r:
                k = r / d
                x = math.copysign(half - r + cx * k, x)
                z = math.copysign(half - r + cz * k, z)
            u, v = abs(x) / half, abs(z) / half
            bulge = 0.03 * (1 - u ** 2.4) * (1 - v ** 2.4)
            row.append(bm.verts.new((x, YF + 0.068 - bulge, z + FRAME_ZC)))
        grid.append(row)
    for j in range(n):
        for i in range(n):
            try:
                bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
            except ValueError:
                pass
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-6)
    for f in bm.faces:
        if f.normal.y > 0:
            f.normal_flip()
    mesh = bpy.data.meshes.new('screen')
    bm.to_mesh(mesh)
    bm.free()
    scr = link(bpy.data.objects.new('screen', mesh), ['tv_screen'])
    me = scr.data
    uv = me.uv_layers.new(name='UVMap')
    for poly in me.polygons:
        for li in poly.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            uv.data[li].uv = ((co.x + half) / SCREEN, (co.z - FRAME_ZC + half) / SCREEN)
    return scr


def chevron(name, cx, cz, direction):
    """Thin '<' or '>' made of two arms, centred exactly on (cx, cz)."""
    length, thick = 0.028, 0.0056
    d = length / 2 * math.cos(math.radians(45))
    apex = cx + direction * d                      # bbox of the chevron is centred on cx
    arms = []
    for sign in (1, -1):
        ax = apex - direction * d
        az = cz + sign * d
        arms.append(box(name, (length, 0.004, thick), (ax, BTN_FRONT - 0.0012, az), 'tv_icon',
                        rot_y=math.radians(-45 * sign * direction)))
    return arms


def build_controls():
    parts = {}
    zc = TRAY_ZC
    floor_plate = rounded_block('tv_tray', TRAY_W - 0.002, TRAY_H - 0.002, TRAY_FLOOR - 0.0005,
                                TRAY_FLOOR + 0.01, 0.039, 0.002, 'tv_tray', (0, zc))
    # Rounded lip around the recess, as on the reference panel.
    lip_prof = [(0.0, YF + 0.006), (0.0, YF - 0.0005)] + arc(0.0045, YF - 0.0005, 0.0045, 180, 270, 4)
    lip_prof += arc(0.0045, YF - 0.0005, 0.0045, 270, 360, 4) + [(0.009, YF + 0.004), (0.0095, YF + 0.02)]
    lip = sweep('tray_lip', TRAY_W + 0.012, TRAY_H + 0.012, 0.046, lip_prof, 'tv_frame', centre=(0, zc),
                cap_start=False, cap_end=False)
    parts['tray'] = join([floor_plate, lip], 'tv_tray')

    def button(name, x, w, mat, front=BTN_FRONT, bevel=0.012):
        return rounded_block(name, w, BTN_H, front, TRAY_FLOOR + 0.004, BTN_R, bevel, mat, (x, zc),
                             back_bevel=0.002)

    wells = []

    def well(x, w):
        # Dark socket a touch larger than the control: the contact shadow around it.
        wells.append(rounded_block('well', w + 0.012, BTN_H + 0.012, TRAY_FLOOR - 0.0016, TRAY_FLOOR + 0.004,
                                   BTN_R + 0.006, 0.0015, 'tv_well', (x, zc)))

    for name, x, direction in (('btn_prev', -0.375, -1), ('btn_next', -0.277, 1)):
        btn = button(name, x, 0.088, 'tv_button')
        parts[name] = join([btn] + chevron(name + '_chev', x, zc, direction), name)
        well(x, 0.088)

    sx, sw = -0.022, 0.31
    track = rounded_block('switch_track', sw, BTN_H, YF - 0.01, TRAY_FLOOR + 0.004, BTN_R, 0.008,
                          'tv_switch_track', (sx, zc), back_bevel=0.002)
    groove = rounded_block('switch_groove', sw - 0.016, BTN_H - 0.016, YF - 0.0104, YF - 0.004, BTN_R - 0.008,
                           0.002, 'tv_tray', (sx, zc))
    parts['switch_track'] = join([track, groove], 'switch_track')
    well(sx, sw)
    parts['switch_knob'] = rounded_block('switch_knob', KNOB_TRAVEL, BTN_H - 0.02, YF - 0.0195, YF - 0.006,
                                         BTN_R - 0.008, 0.0075, 'tv_switch_knob', (sx + KNOB_TRAVEL / 2, zc),
                                         back_bevel=0.001)
    parts['btn_contact'] = button('btn_contact', 0.30, 0.226, 'tv_contact')
    well(0.30, 0.226)
    parts['wells'] = join(wells, 'tv_wells')

    seps = []
    for x in (-0.205, 0.162):
        seps.append(rounded_block('sep', 0.004, 0.09, YF - 0.0015, TRAY_FLOOR, 0.0018, 0.0012, 'tv_frame',
                                  (x, zc)))
    parts['separators'] = join(seps, 'tv_separators')
    return parts


def screw(x, y, z, axis):
    s = rounded_block('screw', 0.022, 0.022, 0.006, 0.0, 0.011, 0.003, 'tv_screw', (0, 0), axis='Z', n=4)
    slot = box('slot', (0.016, 0.0032, 0.003), (0, 0, 0.0062), 'tv_vent')
    obj = join([s, slot], 'screw')
    # orient: local +Z is the outward normal
    if axis == '+X':
        obj.rotation_euler = (0, math.radians(90), 0)
    elif axis == '-X':
        obj.rotation_euler = (0, math.radians(-90), 0)
    elif axis == '+Y':
        obj.rotation_euler = (math.radians(-90), 0, 0)
    obj.location = (x, y, z)
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=False)
    return obj


def build_side(sign):
    """Raised side cover with real cut-through vent slots and corner screws."""
    x_face = sign * W / 2
    pw, ph = 0.54, 0.84           # along Y (depth) and Z
    py, pz = 0.06, Z0 + 0.5
    thick = 0.007
    plate = rounded_block('side_plate', pw, ph, x_face + sign * thick, x_face - sign * 0.004, 0.028, 0.005,
                          'tv_body', (py, pz), axis='X', back_bevel=0.0)
    slots = 12
    for i in range(slots):
        zc = Z0 + 0.6 + i * 0.024
        cut = rounded_block('slot_cut', 0.22, 0.011, x_face + sign * 0.03, x_face + sign * 0.0015, 0.0055,
                            0.0006, 'tv_body', (py + 0.02, zc), axis='X', n=4)
        boolean(plate, cut)
    backing = rounded_block('vent_back', 0.23, slots * 0.024 + 0.01, x_face + sign * 0.0016,
                            x_face - sign * 0.002, 0.006, 0.0005, 'tv_vent', (py + 0.02, Z0 + 0.6 + 0.012 * (slots - 1)),
                            axis='X', n=3)
    screws = []
    for (dy, dz) in ((-pw / 2 + 0.04, -ph / 2 + 0.045), (pw / 2 - 0.04, -ph / 2 + 0.045),
                     (-pw / 2 + 0.04, ph / 2 - 0.045), (pw / 2 - 0.04, ph / 2 - 0.045)):
        screws.append(screw(x_face + sign * thick, py + dy, pz + dz, '+X' if sign > 0 else '-X'))
    return plate, backing, screws


def build_back():
    yb = YB
    pw, ph = 0.74, 0.78
    pz = ZC + 0.02
    plate = rounded_block('back_plate', pw, ph, yb + 0.012, yb - 0.004, 0.04, 0.006, 'tv_body', (0, pz),
                          back_bevel=0.0)
    # 2 x 9 vent grille
    for col in (-0.14, 0.14):
        for i in range(9):
            zc = pz + 0.06 + (i - 4) * 0.03
            cut = rounded_block('slot_cut', 0.2, 0.013, yb + 0.03, yb + 0.0015, 0.0065, 0.0006, 'tv_body',
                                (col, zc), n=4)
            boolean(plate, cut)
    backing = rounded_block('vent_back_rear', 0.62, 0.3, yb + 0.0016, yb - 0.002, 0.01, 0.0005, 'tv_vent',
                            (0, pz + 0.06), n=3)
    # Label plate + power socket
    label = rounded_block('label', 0.2, 0.07, yb + 0.016, yb + 0.011, 0.008, 0.002, 'tv_frame',
                          (-0.2, pz - 0.3))
    socket = rounded_block('socket', 0.07, 0.05, yb + 0.03, yb + 0.011, 0.012, 0.004, 'tv_rubber',
                           (0.22, pz - 0.3))
    screws = [screw(sx, yb + 0.012, pz + sz, '+Y') for sx in (-pw / 2 + 0.045, pw / 2 - 0.045)
              for sz in (-ph / 2 + 0.045, ph / 2 - 0.045)]
    return plate, backing, label, socket, screws


def build_feet():
    feet = []
    for x in (-0.355, 0.355):
        for y in (-0.25, 0.25):
            f = sweep('foot', 0.1, 0.1, 0.05, [(0.004, 0.0), (0.0, 0.004), (0.0, FOOT_H - 0.006),
                                               (0.0035, FOOT_H - 0.0015), (0.008, FOOT_H + 0.01)],
                      'tv_rubber', centre=(x, y), axis='Z', n=6)
            feet.append(f)
    return join(feet, 'tv_feet')


def build_podium():
    # Rectangular, small radii, very tall so its foot always sits below the page fade.
    pw, pd, ph = 1.2, 1.0, 3.2
    prof = [(0.0, -ph)]
    for i in range(7):
        t = math.radians(90 * i / 6)
        prof.append((0.03 * (1 - math.cos(t)), -0.03 * (1 - math.sin(t))))
    pod = sweep('podium', pw, pd, 0.045, prof, 'tv_podium', centre=(0, 0.04), axis='Z', n=6)
    return pod


# ---------------------------------------------------------------------------
# Build
# ---------------------------------------------------------------------------
body = build_body()
frame, tunnel, gasket = build_frame()
screen_obj = build_screen()
controls = build_controls()
side_parts = [build_side(1), build_side(-1)]
back_parts = build_back()
feet = build_feet()
podium = build_podium()

# Merge static, same-material pieces to keep draw calls low.
plates = [p[0] for p in side_parts] + [back_parts[0]]
backs = [p[1] for p in side_parts] + [back_parts[1]]
all_screws = [s for p in side_parts for s in p[2]] + back_parts[4]
body = join([body] + plates, 'tv_body')
vents = join(backs + [back_parts[3]], 'tv_vents')
screws = join(all_screws + [back_parts[2]], 'tv_hardware')

static = [body, frame, tunnel, gasket, vents, screws, feet, podium, controls['tray'], controls['separators'],
          controls['wells']]
interactive = [screen_obj, controls['btn_prev'], controls['btn_next'], controls['switch_track'],
               controls['switch_knob'], controls['btn_contact']]

for obj in static + interactive:
    smooth(obj, weighted=obj is not screen_obj)
for obj in (body, frame, tunnel, podium, controls['tray']):
    uv_project(obj, 2.0)

# Parent everything except the podium to an empty so the page can tilt the TV as one piece.
root = bpy.data.objects.new('tv_root', None)
COL.objects.link(root)
for obj in static + interactive:
    if obj is podium:
        continue
    obj.parent = root

# Record each interactive part's centre (for press animation pivots) as custom props.
for obj in interactive:
    xs = [v.co.x for v in obj.data.vertices]
    zs = [v.co.z for v in obj.data.vertices]
    obj['mlk_role'] = obj.name

print('MLK TV built:', len(COL.objects), 'objects,',
      sum(len(o.data.polygons) for o in COL.objects if o.type == 'MESH'), 'faces')


def export(path):
    bpy.ops.object.select_all(action='DESELECT')
    for obj in COL.objects:
        obj.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format='GLB',
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_extras=True,
        export_cameras=False,
        export_lights=False,
        export_texcoords=True,
        export_normals=True,
    )
    print('exported', path, os.path.getsize(path), 'bytes')


if '--export' in sys.argv:
    export(sys.argv[sys.argv.index('--export') + 1])
elif os.environ.get('MLK_TV_EXPORT'):
    export(os.environ['MLK_TV_EXPORT'])
