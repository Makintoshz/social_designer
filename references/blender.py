#!/usr/bin/env python3
"""3D pictures for a design: Arabic letters (solid, or filled with air like a balloon), objects, light. Uses Blender's own Python module, which is free.

Set it up once, in the main folder (Python 3.11, about 1 GB; git ignores output/.work/):
    python3.11 -m venv output/.work/blender
    output/.work/blender/bin/pip install bpy==4.5.18 uharfbuzz fonttools skia-pathops shapely scipy        (Windows: output\\.work\\blender\\Scripts\\pip)

In output/.work/<slug>/scene.py:
    import sys; sys.path.insert(0, 'references')
    from blender import *
    start(1080, 1350)                       # always the size of the design
    ... build the scene with the helpers below and with plain bpy ...
    save('render.png')                      # next to scene.py; then <img src="render.png"> in the HTML
Run it in the main folder with output/.work/blender/bin/python output/.work/<slug>/scene.py 2>&1 | tail -15
    (Blender prints hundreds of lines: the result, or the error, is at the end. --mid and --final go before 2>&1.)
    (nothing)  quick look: 30 % size, a few seconds      --mid  60 % size      --final  full size, a few minutes
Units: think of 1 unit = 10 cm. Z is up. The camera usually stands at −Y and looks to +Y; X goes to the right of the picture.
Arabic letters are shaped by HarfBuzz, so the joining is always right.

The outline of a word as one SVG path, for effects in 2D (letters made of wool, smoke, sweets …):
    output/.work/blender/bin/python references/blender.py "كلمة" --font Alexandria --weight Black --size 300 --x 540 --y 700 --align center
"""
import bpy, bmesh, math, os, sys, random
import numpy as np
from mathutils import Vector, Matrix, Euler
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
HERE = os.path.dirname(os.path.abspath(sys.argv[0]))
FINAL, MID = '--final' in sys.argv, '--mid' in sys.argv


# ------------------------------------------------------------------ scene
def start(w, h, look='Khronos PBR Neutral', exposure=0, samples=112, transparent=False, bounces=8):
    """look: 'Khronos PBR Neutral' (brand colours stay true), 'AgX' (soft highlights), 'Standard' (flat colours exactly as given)."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'; c = s.cycles
    c.device = 'CPU'; c.use_adaptive_sampling = True; c.adaptive_threshold = .03 if FINAL else .08
    c.samples = samples if FINAL else 40 if MID else 24
    c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.denoising_prefilter = 'ACCURATE' if FINAL else 'FAST'
    c.max_bounces = bounces; c.transmission_bounces = max(bounces, 10); c.transparent_max_bounces = 12
    c.caustics_reflective = False; c.caustics_refractive = False; c.sample_clamp_indirect = 6
    s.render.resolution_x, s.render.resolution_y = w, h
    s.render.resolution_percentage = 100 if FINAL else 60 if MID else 30
    s.render.film_transparent = transparent
    s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA' if transparent else 'RGB'
    s.view_settings.view_transform = look; s.view_settings.exposure = exposure
    s.world = bpy.data.worlds.new('w'); s.world.use_nodes = True
    return s


def world(color='#FFFFFF', strength=.4, top=None):
    """Light from everywhere. With top: a soft gradient from color (horizon and below) to top (sky)."""
    nt = bpy.context.scene.world.node_tree; bg = nt.nodes['Background']; bg.inputs[1].default_value = strength
    if top is None: bg.inputs[0].default_value = rgb(color); return
    tc = nt.nodes.new('ShaderNodeTexCoord'); sx = nt.nodes.new('ShaderNodeSeparateXYZ'); mr = nt.nodes.new('ShaderNodeMapRange'); cr = nt.nodes.new('ShaderNodeMix'); cr.data_type = 'RGBA'
    mr.inputs[1].default_value, mr.inputs[2].default_value = -.1, .9
    cr.inputs[6].default_value, cr.inputs[7].default_value = rgb(color), rgb(top)
    nt.links.new(tc.outputs['Generated'], sx.inputs[0]); nt.links.new(sx.outputs[2], mr.inputs[0]); nt.links.new(mr.outputs[0], cr.inputs[0]); nt.links.new(cr.outputs[2], bg.inputs[0])


def aim(ob, target):
    ob.rotation_euler = (Vector(target) - ob.location).to_track_quat('-Z', 'Y').to_euler(); return ob


def camera(loc, target=(0, 0, 0), lens=60, ortho=None, fstop=None, focus=None, shift=(0, 0)):
    """ortho: width of the picture in units (its longer side) for a camera without perspective. fstop + focus (a point): soft background."""
    d = bpy.data.cameras.new('cam'); o = bpy.data.objects.new('cam', d); bpy.context.collection.objects.link(o)
    o.location = loc; aim(o, target); d.lens = lens; d.shift_x, d.shift_y = shift; d.clip_end = 1000
    if ortho: d.type = 'ORTHO'; d.ortho_scale = ortho
    if fstop: d.dof.use_dof = True; d.dof.aperture_fstop = fstop; d.dof.focus_distance = (Vector(focus if focus is not None else target) - o.location).length
    bpy.context.scene.camera = o; return o


def area(loc, target=(0, 0, 0), size=4, power=400, color='#FFFFFF', size_y=None):
    """A softbox. Large size = soft shadows. One big key light from the side, a weaker fill, and a rim from behind is a good start."""
    d = bpy.data.lights.new('area', 'AREA'); d.energy = power; d.color = rgb(color)[:3]; d.size = size
    if size_y: d.shape = 'RECTANGLE'; d.size_y = size_y
    o = bpy.data.objects.new('area', d); bpy.context.collection.objects.link(o); o.location = loc; return aim(o, target)


def sun(rotation=(50, 0, 40), power=3, angle=2, color='#FFFFFF'):
    """Hard sunlight. rotation in degrees: the first number is the height (0 = straight from above, 70 = low sun, long shadows), the third turns it
    (−40 = light from the front left, shadow to the back right). angle 2–5 = softer edge of the shadow."""
    d = bpy.data.lights.new('sun', 'SUN'); d.energy = power; d.angle = math.radians(angle); d.color = rgb(color)[:3]
    o = bpy.data.objects.new('sun', d); bpy.context.collection.objects.link(o); o.rotation_euler = [math.radians(a) for a in rotation]; return o


def save(name='render.png'):
    s = bpy.context.scene; out = os.path.join(HERE, name); s.render.filepath = out
    import time
    t = time.time(); bpy.ops.render.render(write_still=True)
    print(f'✓ {out} {int(s.render.resolution_x*s.render.resolution_percentage/100)}×{int(s.render.resolution_y*s.render.resolution_percentage/100)} in {time.time()-t:.0f} s')


# ------------------------------------------------------------------ colours and materials
def rgb(h, a=1):
    if not isinstance(h, str): return tuple(h) + ((a,) if len(h) == 3 else ())
    h = h.lstrip('#'); v = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in v) + (a,)


def mat(name, color='#CCCCCC', rough=.45, metal=0, coat=0, sss=0, glass=0, ior=1.45, sheen=0, emit=0, emit_color=None, bump=0, bump_scale=40, alpha=1):
    """Plastic: rough .3–.5 · clay: rough .8 · ceramic: rough .25 coat 1 · car paint: rough .3 coat 1 metal .3 · gold: metal 1 rough .2
    glass: glass 1 rough 0 · skin, wax, milk, sweets: sss .3 · cloth: rough .9 sheen .6 · paper: rough .9 bump .05 bump_scale 200."""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; i = b.inputs
    i['Base Color'].default_value = rgb(color); i['Roughness'].default_value = rough; i['Metallic'].default_value = metal; i['IOR'].default_value = ior; i['Alpha'].default_value = alpha
    i['Coat Weight'].default_value = coat; i['Coat Roughness'].default_value = .06; i['Transmission Weight'].default_value = glass; i['Sheen Weight'].default_value = sheen; i['Sheen Roughness'].default_value = .4
    if sss: i['Subsurface Weight'].default_value = sss; i['Subsurface Radius'].default_value = (1, .5, .3); i['Subsurface Scale'].default_value = .08
    if emit: i['Emission Color'].default_value = rgb(emit_color or color); i['Emission Strength'].default_value = emit
    if bump:
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = bump_scale; n.inputs['Detail'].default_value = 6
        tc = nt.nodes.new('ShaderNodeTexCoord'); u = nt.nodes.new('ShaderNodeBump'); u.inputs['Strength'].default_value = bump; u.inputs['Distance'].default_value = .02
        nt.links.new(tc.outputs['Object'], n.inputs['Vector']); nt.links.new(n.outputs[0], u.inputs['Height']); nt.links.new(u.outputs[0], i['Normal'])
    return m


def picture_mat(name, file, rough=.8, **k):
    """A material that shows a picture (a label, a page, a screen). The object needs UVs: planes made with plane() have them."""
    m = mat(name, rough=rough, **k); nt = m.node_tree; t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.join(HERE, file)); t.extension = 'EXTEND'
    nt.links.new(t.outputs[0], nt.nodes['Principled BSDF'].inputs['Base Color']); return m


def paint(ob, material):
    if ob.data.materials: ob.data.materials[0] = material
    else: ob.data.materials.append(material)
    return ob


# ------------------------------------------------------------------ objects
def _new(name, mesh, loc=(0, 0, 0), rot=(0, 0, 0), material=None):
    o = bpy.data.objects.new(name, mesh); bpy.context.collection.objects.link(o); o.location = loc; o.rotation_euler = [math.radians(a) for a in rot]
    if material: o.data.materials.append(material)
    return o


def smooth(ob, angle=40):
    """Round shading, with the hard edges kept."""
    bpy.context.view_layer.objects.active = ob
    for o in bpy.context.selected_objects: o.select_set(False)
    ob.select_set(True); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(angle)); ob.select_set(False); return ob


def box(size=(1, 1, 1), loc=(0, 0, 0), rot=(0, 0, 0), material=None, round=.05, seg=5):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); me = bpy.data.meshes.new('box'); bmesh.ops.scale(bm, vec=size, verts=bm.verts); bm.to_mesh(me); bm.free()
    o = _new('box', me, loc, rot, material)
    if round: b = o.modifiers.new('b', 'BEVEL'); b.width = min(round, min(size) * .499); b.segments = seg; b.limit_method = 'NONE'
    return smooth(o)


def ball(r=1, loc=(0, 0, 0), material=None, scale=(1, 1, 1)):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=64, v_segments=40, radius=r); me = bpy.data.meshes.new('ball'); bm.to_mesh(me); bm.free(); o = _new('ball', me, loc, (0, 0, 0), material); o.scale = scale; return smooth(o, 180)


def cylinder(r=1, h=1, loc=(0, 0, 0), rot=(0, 0, 0), material=None, round=.03, r2=None, sides=96):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=sides, radius1=r, radius2=r if r2 is None else r2, depth=h); me = bpy.data.meshes.new('cyl'); bm.to_mesh(me); bm.free()
    o = _new('cylinder', me, loc, rot, material)
    if round: b = o.modifiers.new('b', 'BEVEL'); b.width = round; b.segments = 5; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(50)
    return smooth(o)


def plane(w=10, h=10, loc=(0, 0, 0), rot=(0, 0, 0), material=None, cuts=1):
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=cuts, y_segments=cuts, size=.5, calc_uvs=True); me = bpy.data.meshes.new('plane'); bmesh.ops.scale(bm, vec=(w, h, 1), verts=bm.verts)
    uv = bm.loops.layers.uv.verify()
    for f in bm.faces:
        for l in f.loops: l[uv].uv = (l.vert.co.x / w + .5, l.vert.co.y / h + .5)
    bm.to_mesh(me); bm.free(); return _new('plane', me, loc, rot, material)


def backdrop(material, width=60, depth=14, height=40, curve=5, z=0, y=8):
    """Floor that bends up into a wall: a photo studio."""
    pts = [(-depth - 30, z)] + [(y - curve + curve * math.sin(a), z + curve - curve * math.cos(a)) for a in np.linspace(0, math.pi / 2, 24)] + [(y, z + height)]
    vs = [(x, p[0], p[1]) for p in pts for x in (-width / 2, width / 2)]; fs = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(pts) - 1)]
    me = bpy.data.meshes.new('backdrop'); me.from_pydata(vs, [], fs); return smooth(_new('backdrop', me, material=material), 180)


def lathe(profile, loc=(0, 0, 0), rot=(0, 0, 0), material=None, seg=128, sub=0):
    """A turned object (cup, bottle, pot, plate) from its half profile [(radius, z), …] from bottom to top."""
    n = len(profile); vs, fs = [], []
    for k in range(seg):
        a = 2 * math.pi * k / seg; vs += [(r * math.cos(a), r * math.sin(a), z) for r, z in profile]
    for k in range(seg):
        for j in range(n - 1): a, b = k * n + j, ((k + 1) % seg) * n + j; fs.append((a, b, b + 1, a + 1))
    me = bpy.data.meshes.new('lathe'); me.from_pydata(vs, [], fs); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    o = _new('lathe', me, loc, rot, material)
    if sub: m = o.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = sub
    return smooth(o, 50)


def tube(points, r=.05, loc=(0, 0, 0), material=None, closed=False, taper=None):
    """A smooth rope, wire, pipe or strand through the points; taper = one radius factor for each point."""
    cu = bpy.data.curves.new('tube', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 8; cu.use_fill_caps = True; cu.resolution_u = 16
    sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(points) - 1); sp.use_cyclic_u = closed
    for i, (b, p) in enumerate(zip(sp.bezier_points, points)):
        b.co = p; b.handle_left_type = b.handle_right_type = 'AUTO'
        if taper: b.radius = taper[i]
    return _new('tube', cu, loc, material=material)


# ------------------------------------------------------------------ Arabic letters and other outlines
def font(name='Alexandria', weight='Black'):
    """Path of a font in fonts/: font('Alexandria','Black'), font('Aref Ruqaa','Bold'), font('Lemonada','Bold'), font('Reem Kufi','Bold') …"""
    d = os.path.join(ROOT, 'fonts', name.replace(' ', '_')); f = [os.path.join(r, x) for r, _, fs in os.walk(d) for x in fs if x.endswith(f'-{weight}.ttf')]
    if not f: raise SystemExit(f'{name} has: ' + ', '.join(sorted(x for _, _, fs in os.walk(d) for x in fs if x.endswith('.ttf'))))
    return f[0]


def outlines(text, font_file, size=1.0):
    """The contours of a line of text, joined and without overlaps: ([[(on, in_handle, out_handle), …], …], width). Baseline at y = 0, left edge at x = 0."""
    import uharfbuzz as hb, pathops
    from fontTools.ttLib import TTFont
    from fontTools.pens.transformPen import TransformPen
    f = TTFont(font_file); gs = f.getGlyphSet(); order = f.getGlyphOrder(); k = size / f['head'].unitsPerEm
    hf = hb.Font(hb.Face(hb.Blob.from_file_path(font_file))); buf = hb.Buffer(); buf.add_str(text); buf.guess_segment_properties(); hb.shape(hf, buf)
    path = pathops.Path(); x = 0
    for g, p in zip(buf.glyph_infos, buf.glyph_positions):
        gs[order[g.codepoint]].draw(TransformPen(path.getPen(glyphSet=gs), (k, 0, 0, k, (x + p.x_offset) * k, p.y_offset * k))); x += p.x_advance
    path.simplify(fix_winding=True); return _contours(path), x * k


def _contours(path):
    import pathops
    V = pathops.PathVerb; out, pts = [], []                  # pts: [on, in handle, out handle]
    def close():
        nonlocal pts
        if len(pts) > 1 and math.dist(pts[0][0], pts[-1][0]) < 1e-6: pts[0][1] = pts[-1][1]; pts.pop()
        if len(pts) > 1: out.append(pts)
        pts = []
    for verb, a in path:
        if verb == V.MOVE: close(); pts.append([a[0], a[0], a[0]])
        elif verb == V.LINE: pts[-1][2] = pts[-1][0]; pts.append([a[0], a[0], a[0]])
        elif verb == V.QUAD:
            cp, on = a; p0 = pts[-1][0]; pts[-1][2] = (p0[0] + 2 / 3 * (cp[0] - p0[0]), p0[1] + 2 / 3 * (cp[1] - p0[1])); pts.append([on, (on[0] + 2 / 3 * (cp[0] - on[0]), on[1] + 2 / 3 * (cp[1] - on[1])), on])
        elif verb == V.CUBIC: pts[-1][2] = a[0]; pts.append([a[2], a[1], a[2]])
        elif verb == V.CLOSE: close()
    close(); return out


def _poly(contours, step=14):
    """Contours → one shapely shape (with its holes)."""
    from shapely.geometry import Polygon
    g = None
    for c in contours:
        pts = []
        for i in range(len(c)):
            straight = math.dist(c[i][0], c[i][2]) < 1e-9 and math.dist(c[(i + 1) % len(c)][0], c[(i + 1) % len(c)][1]) < 1e-9
            pts += [_bez(c, i, t) for t in ([0] if straight else np.linspace(0, 1, step, endpoint=False))]
        if len(pts) > 2: q = Polygon(pts).buffer(0); g = q if g is None else g.symmetric_difference(q)
    return g


def _points(g, st):
    import shapely
    return np.empty((0, 2)) if g.is_empty else shapely.get_coordinates(shapely.segmentize(g.boundary, st))


def _skin(poly, pts, z, name, both, wall, loc, rot, material, angle):
    """A closed skin over the points: z = height of the front at every point; points with z == 0 are shared by the front and the back, or a wall joins them."""
    import shapely; from scipy.spatial import Delaunay
    _, keep = np.unique(np.round(pts, 6), axis=0, return_index=True); keep.sort(); pts, z = pts[keep], z[keep]
    tri = Delaunay(pts).simplices; m = pts[tri].mean(1); tri = tri[shapely.contains_xy(poly.buffer(1e-7), m[:, 0], m[:, 1])]
    p, q, r = pts[tri[:, 0]], pts[tri[:, 1]], pts[tri[:, 2]]; area2 = (q[:, 0] - p[:, 0]) * (r[:, 1] - p[:, 1]) - (q[:, 1] - p[:, 1]) * (r[:, 0] - p[:, 0]); tri[area2 < 0] = tri[area2 < 0][:, ::-1]; tri = tri[np.abs(area2) > 1e-12]
    n = len(pts); vs = np.column_stack([pts, z]); fs = [tuple(t) for t in tri]
    if both:
        back = np.arange(n) + n; vs2 = np.column_stack([pts, -z])
        if not wall: on = z <= 1e-9; back[on] = np.nonzero(on)[0]
        fs += [tuple(back[t][::-1]) for t in tri]; vs = np.vstack([vs, vs2])
        if wall:                                              # the sides: every open edge of the front is joined to the back
            e = {}
            for t in tri.tolist():
                for u, v in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])): e.pop((v, u), None) or e.__setitem__((u, v), 1)
            fs += [(u, u + n, v + n, v) for u, v in e]
    me = bpy.data.meshes.new(name); me.from_pydata(vs.tolist(), [], fs); me.validate(); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); bm.to_mesh(me); bm.free()
    return smooth(_new(name, me, loc, rot, material), angle)


def shape(contours, extrude=.1, bevel=.02, loc=(0, 0, 0), rot=(90, 0, 0), material=None, name='shape', detail=1.0):
    """A solid with round edges from flat contours. extrude = half of the thickness; bevel = radius of the round edge.
    rot (90,0,0) = standing and facing the camera, (0,0,0) = lying on the floor. detail 2 = finer curves."""
    g = _poly(contours, int(14 * detail)); x0, y0, x1, y1 = g.bounds; st = max(x1 - x0, y1 - y0) / (420 * detail); bevel = min(bevel, extrude); K = 6; P, Z = [], []
    for k in range(K + 1 if bevel else 1):
        u = bevel * (k / K) ** 1.6 if bevel else 0; r = _points(g if u == 0 else g.buffer(-u, join_style='mitre', mitre_limit=3), max(st, bevel / 4)); P.append(r); Z.append(np.full(len(r), extrude - bevel + math.sqrt(max(0, bevel ** 2 - (bevel - u) ** 2))))
    return _skin(g, np.vstack(P), np.concatenate(Z), name, True, True, loc, rot, material, 50)


def arabic(text, font_file=None, size=1, extrude=.12, bevel=.02, loc=(0, 0, 0), rot=(90, 0, 0), align='center', material=None):
    """Solid Arabic letters. size = the font size in units; loc = the baseline (its middle, right end or left end, see align)."""
    c, w = outlines(text, font_file or font(), size); dx = {'center': -w / 2, 'right': -w, 'left': 0}[align]
    c = [[tuple((p[0] + dx, p[1]) for p in pt) for pt in k] for k in c]; o = shape(c, extrude, bevel, loc, rot, material, name=text); o['width'] = w; return o


def svg(d, scale=.01, extrude=.05, bevel=.01, centre=True, **k):
    """A solid from the d of an SVG path (y goes down in SVG, so it is turned the right way up)."""
    from fontTools.svgLib.path import parse_path
    from fontTools.pens.transformPen import TransformPen
    import pathops
    p = pathops.Path(); parse_path(d, TransformPen(p.getPen(), (scale, 0, 0, -scale, 0, 0))); p.simplify(fix_winding=True); c = _contours(p)
    if centre:
        xs = [q[0][0] for k_ in c for q in k_]; ys = [q[0][1] for k_ in c for q in k_]; cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
        c = [[tuple((a[0] - cx, a[1] - cy) for a in pt) for pt in k_] for k_ in c]
    return shape(c, extrude, bevel, **k)


def to_mesh(ob):
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg)); o = bpy.data.objects.new(ob.name, me); o.matrix_world = ob.matrix_world.copy(); bpy.context.collection.objects.link(o); bpy.data.objects.remove(ob); return o


def inflate(contours, height=.35, loc=(0, 0, 0), rot=(90, 0, 0), material=None, grid=420, both=True, puff=.5, wrinkles=0.0, seed=3):
    """Balloon or cushion letters: the outline filled with air. height = thickness of the fattest place (half of it on each side).
    puff .5 = round like a balloon, 1 = like a hill. wrinkles .02–.06 = the little folds along the seam of a foil balloon.
    grid = detail across the width. Takes contours, for example centred(outlines('مبروك', font(), 2))."""
    from scipy import ndimage, sparse; from scipy.sparse.linalg import spsolve; from scipy.spatial import cKDTree; import shapely
    g = _poly(contours, 18); x0, y0, x1, y1 = g.bounds; st = (x1 - x0) / grid; W, H = int((x1 - x0) / st) + 5, int((y1 - y0) / st) + 5
    X, Y = np.meshgrid(x0 + (np.arange(W) - 2) * st, y0 + (np.arange(H) - 2) * st); M = shapely.contains_xy(g, X.ravel(), Y.ravel()).reshape(X.shape); n = int(M.sum()); idx = -np.ones(M.shape, int); idx[M] = np.arange(n); r, c = np.nonzero(M)
    rows, cols = [], []
    for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)): q = idx[r + dy, c + dx]; ok = q >= 0; rows.append(np.nonzero(ok)[0]); cols.append(q[ok])
    rows, cols = np.concatenate(rows), np.concatenate(cols); A = sparse.csr_matrix((-np.ones(len(rows)), (rows, cols)), shape=(n, n)) + sparse.identity(n) * 4
    U = np.zeros(M.shape); U[M] = spsolve(A.tocsc(), np.ones(n)); U /= U.max()
    edge = _points(g, st * .7); tree = cKDTree(edge); P = [edge]                              # the seam, a few rings close to it, and the grid inside
    for u in (.35, .9, 1.7): P.append(_points(g.buffer(-u * st, join_style='round'), st * .9))
    inside = np.column_stack([X[M], Y[M]]); d, _ = tree.query(inside); P.append(inside[d > 2.3 * st]); pts = np.vstack(P); d, near = tree.query(pts)
    z = ndimage.map_coordinates(U, [(pts[:, 1] - y0) / st + 2, (pts[:, 0] - x0) / st + 2], order=1); z = np.maximum(z, 0) ** puff * height / 2
    if wrinkles:
        rng = np.random.default_rng(seed); k = ndimage.gaussian_filter1d(rng.normal(size=len(edge)), 3.2, mode='wrap'); k = k / np.abs(k).max(); z = z + k[near] * wrinkles * np.exp(-d / (height * .22)) * np.minimum(1, d / (1.5 * st))
    z[d < 1e-7] = 0; z = np.where(d < 1e-7, 0, np.maximum(z, 1e-4)); o = _skin(g, pts, z, 'air', both, False, loc, rot, material, 180)
    m = o.modifiers.new('s', 'SMOOTH'); m.factor = .5; m.iterations = 2; return o


def _bez(c, i, t):
    (a, _, h1), (b, h2, _) = c[i], c[(i + 1) % len(c)]; s = 1 - t; return [s ** 3 * a[k] + 3 * s * s * t * h1[k] + 3 * s * t * t * h2[k] + t ** 3 * b[k] for k in (0, 1)]


def centred(contours_and_width, align='center'):
    c, w = contours_and_width; dx = {'center': -w / 2, 'right': -w, 'left': 0}[align]; return [[tuple((p[0] + dx, p[1]) for p in pt) for pt in k] for k in c]


if __name__ == '__main__':
    import argparse, json
    a = argparse.ArgumentParser(description='The outline of a word as one SVG path.'); a.add_argument('text'); a.add_argument('--font', default='Alexandria'); a.add_argument('--weight', default='Black'); a.add_argument('--size', type=float, default=300)
    a.add_argument('--x', type=float, default=0); a.add_argument('--y', type=float, default=0); a.add_argument('--align', default='left', choices=('left', 'center', 'right')); a = a.parse_args()
    c, w = outlines(a.text, font(a.font, a.weight), a.size); dx = a.x - {'left': 0, 'center': w / 2, 'right': w}[a.align]; f = lambda p: f'{p[0]+dx:.1f} {a.y-p[1]:.1f}'
    d = ' '.join('M' + f(k[0][0]) + ''.join(f'C{f(k[i][2])} {f(k[(i+1)%len(k)][1])} {f(k[(i+1)%len(k)][0])}' for i in range(len(k))) + 'Z' for k in c); p = [q[0] for k in c for q in k]
    print(json.dumps({'d': d, 'width': round(w, 1), 'box': [round(min(q[0] for q in p) + dx, 1), round(a.y - max(q[1] for q in p), 1), round(max(q[0] for q in p) + dx, 1), round(a.y - min(q[1] for q in p), 1)]}))
