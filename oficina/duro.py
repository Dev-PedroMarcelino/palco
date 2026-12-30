"""Peças de superfície dura (instrumentos, caixas, móveis): formas do Blender com quinas chanfradas.

Cada objeto usa materiais pelo nome; o app troca cada nome pelo material de verdade (textura, cor e brilho).
A oclusão vai assada nos vértices, em COLOR_0."""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh
import numpy as np
from mathutils import Matrix, Vector
from comum import *

TAU = math.tau


def mat(nome):
    m = bpy.data.materials.get(nome)
    if not m:
        m = bpy.data.materials.new(nome)
        m.use_nodes = True
    return m


def poe(ob, m, loc=(0, 0, 0), rot=(0, 0, 0), esc=None):
    ob.data.materials.clear()
    ob.data.materials.append(mat(m))
    ob.location = loc
    ob.rotation_euler = [math.radians(a) for a in rot]
    if esc is not None:
        ob.scale = (esc,) * 3 if np.isscalar(esc) else esc
    ativa(ob)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return ob


def chanfra(ob, r, seg=2, ang=35):
    if r > 0:
        m = ob.modifiers.new("b", "BEVEL")
        m.width, m.segments, m.limit_method, m.angle_limit = r, seg, "ANGLE", math.radians(ang)
        m.harden_normals = False
        ativa(ob)
        bpy.ops.object.modifier_apply(modifier="b")
    return ob


def liso(ob, ang=40):
    ativa(ob)
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(ang))
    return ob


def caixa(m, dim, loc=(0, 0, 0), rot=(0, 0, 0), r=0.003, seg=2):
    bpy.ops.mesh.primitive_cube_add(size=1)
    ob = bpy.context.object
    ob.scale = dim
    bpy.ops.object.transform_apply(scale=True)
    chanfra(ob, r, seg)
    liso(ob)
    return poe(ob, m, loc, rot)


def cil(m, r, h, loc=(0, 0, 0), rot=(0, 0, 0), b=0.0, n=40, r2=None, seg=2):
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, vertices=n)
    else:
        bpy.ops.mesh.primitive_cone_add(radius1=r, radius2=r2, depth=h, vertices=n)
    ob = bpy.context.object
    chanfra(ob, b, seg, 50)
    liso(ob)
    return poe(ob, m, loc, rot)


def esf(m, r, loc=(0, 0, 0), esc=None, n=28, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=n, ring_count=max(6, n // 2))
    ob = bpy.context.object
    ob.data.shade_smooth()
    return poe(ob, m, loc, rot, esc)


def toro(m, R, r, loc=(0, 0, 0), rot=(0, 0, 0), n=48, k=10):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=n, minor_segments=k)
    ob = bpy.context.object
    ob.data.shade_smooth()
    return poe(ob, m, loc, rot)


def torno(m, perfil, n=48, loc=(0, 0, 0), rot=(0, 0, 0), ang=40):
    """Gira um perfil [(raio, altura)] em volta de Z."""
    P = len(perfil)
    pts, fs = [], []
    for i in range(n):
        a = i / n * TAU
        pts += [(r * math.cos(a), r * math.sin(a), z) for r, z in perfil]
    for i in range(n):
        j = (i + 1) % n
        for k in range(P - 1):
            fs.append((i * P + k, j * P + k, j * P + k + 1, i * P + k + 1))
    ob = objeto("torno", pts, fs)
    ativa(ob)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.remove_doubles(threshold=1e-5)
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    liso(ob, ang)
    return poe(ob, m, loc, rot)


def tubo(m, pts, r, k=8, suave=True, passos=6, fecha=False):
    cu = bpy.data.curves.new("tubo", "CURVE")
    cu.dimensions, cu.resolution_u, cu.bevel_resolution, cu.use_fill_caps = "3D", passos, max(0, k // 2 - 2), True
    rs = [r] * len(pts) if np.isscalar(r) else r
    cu.bevel_depth = 1.0
    if suave:
        s = cu.splines.new("NURBS")
        s.points.add(len(pts) - 1)
        for p, q, a in zip(s.points, pts, rs):
            p.co, p.radius = (*q, 1), a
        s.use_endpoint_u, s.order_u, s.use_cyclic_u = not fecha, min(4, len(pts)), fecha
    else:
        s = cu.splines.new("POLY")
        s.points.add(len(pts) - 1)
        for p, q, a in zip(s.points, pts, rs):
            p.co, p.radius = (*q, 1), a
        s.use_cyclic_u = fecha
    ob = bpy.data.objects.new("tubo", cu)
    bpy.context.scene.collection.objects.link(ob)
    ativa(ob)
    bpy.ops.object.convert(target="MESH")
    ob = bpy.context.object
    ob.data.shade_smooth()
    return poe(ob, m)


def prisma(m, poli, h, r=0.006, seg=3, loc=(0, 0, 0), rot=(0, 0, 0), furos=()):
    """Contorno 2D (x, z) com espessura h em Y, de quinas arredondadas."""
    cu = bpy.data.curves.new("p", "CURVE")
    cu.dimensions, cu.fill_mode = "2D", "BOTH"
    cu.extrude, cu.bevel_depth, cu.bevel_resolution, cu.offset = h / 2 - r, r, seg - 1, -r
    for q in (poli, *furos):
        s = cu.splines.new("POLY")
        s.points.add(len(q) - 1)
        for p, (x, z) in zip(s.points, q):
            p.co = (x, z, 0, 1)
        s.use_cyclic_u = True
    ob = bpy.data.objects.new("prisma", cu)
    bpy.context.scene.collection.objects.link(ob)
    ativa(ob)
    bpy.ops.object.convert(target="MESH")
    ob = bpy.context.object
    liso(ob, 50)
    poe(ob, m, rot=(90, 0, 0))
    return poe(ob, m, loc, rot)


def suaviza(poli, n=6, fecha=True):
    """Contorno macio que passa pelos pontos (Catmull-Rom). Ponto com 3º valor 1 fica em quina viva."""
    P = [np.array(p[:2], float) for p in poli]
    q = [len(p) > 2 and p[2] for p in poli]
    N, out = len(P), []
    for i in range(N):
        a, b, c, d = P[i - 1], P[i], P[(i + 1) % N], P[(i + 2) % N]
        if q[i]:
            a = b
        if q[(i + 1) % N]:
            d = c
        for t in np.linspace(0, 1, n, endpoint=False):
            out.append(tuple(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t**3)))
    return out


def espelha(ob, eixo=0):
    n = copia(ob, ob.name + "_e")
    e = [1, 1, 1]
    e[eixo] = -1
    n.scale = e
    ativa(n)
    bpy.ops.object.transform_apply(scale=True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.flip_normals()
    bpy.ops.object.mode_set(mode="OBJECT")
    return n


def uv_cubo(ob, tam=1.0):
    """Textura no tamanho real: `tam` metros por repetição."""
    ativa(ob)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.cube_project(cube_size=tam, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    return ob


def fecha(nome, partes, uv=0.5, pivo=(0, 0, 0)):
    partes = [p for p in partes if p]
    for p in partes:
        uv_cubo(p, uv)
        while len(p.data.uv_layers) > 1:
            p.data.uv_layers.remove(p.data.uv_layers[-1])
        p.data.uv_layers[0].name = "UVMap"
    ob = junta(partes, nome)
    ob.data.transform(Matrix.Translation([-v for v in pivo]))
    return ob


def ao_vertices(obs, dist=0.25, amostras=48, forca=1.0):
    """Assa a oclusão nos vértices: sombra de contato de graça, em qualquer luz."""
    gpu(amostras)
    sc = bpy.context.scene
    sc.render.bake.use_selected_to_active = False
    sc.render.bake.target = "VERTEX_COLORS"
    w = sc.world or bpy.data.worlds.new("w")
    sc.world = w
    w.light_settings.distance = dist
    for ob in obs:
        for o in bpy.data.objects:
            if o.type == "MESH":
                o.hide_render = o is not ob
        for a in list(ob.data.color_attributes):
            ob.data.color_attributes.remove(a)
        ob.data.color_attributes.new("Col", "BYTE_COLOR", "POINT")
        ob.data.color_attributes.active_color_index = 0
        ob.data.color_attributes.render_color_index = 0
        ativa(ob)
        bpy.ops.object.bake(type="AO")
    for o in bpy.data.objects:
        o.hide_render = False


def exporta_duro(obs, nome):
    ativa(obs[0], obs[1:])
    for o in obs:
        for m in o.data.materials:
            m.use_nodes = True
    bpy.ops.export_scene.gltf(filepath=os.path.join(SAIDA, nome + ".glb"), use_selection=True, export_format="GLB", export_image_format="NONE", export_materials="EXPORT",
                              export_animations=False, export_apply=True, export_vertex_color="ACTIVE", export_all_vertex_colors=False)
    diz("exportado", nome, f"{os.path.getsize(os.path.join(SAIDA, nome + '.glb')) / 1e6:.2f} MB", sum(len(o.data.polygons) for o in obs), "faces")
