"""Ferramentas do Blender para a oficina: malha, material, assar texturas, exportar e fotografar."""
import math, os, sys, time
import bpy, bmesh
import numpy as np
from mathutils import Vector

AQUI = os.path.dirname(os.path.abspath(__file__))
SAIDA = os.path.join(AQUI, "..", "public", "modelos")
TEMP = os.environ.get("PALCO_TEMP", os.path.join(AQUI, "..", ".oficina"))
os.makedirs(SAIDA, exist_ok=True)
os.makedirs(TEMP, exist_ok=True)
T0 = time.time()


def diz(*a):
    print(f"[{time.time() - T0:6.1f}s]", *a, flush=True)


def limpa():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def objeto(nome, pts, faces, liso=True):
    me = bpy.data.meshes.new(nome)
    me.from_pydata([tuple(p) for p in pts] if not isinstance(pts, np.ndarray) else pts.tolist(), [], faces)
    me.update()
    if liso:
        me.shade_smooth()
    ob = bpy.data.objects.new(nome, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def do_campo(nome, campo, escala=1.0, adapt=0.0):
    """Campo de distância → objeto. Rápido: entra direto nos arrays da malha."""
    p, t, q = campo.malha(adapt)
    marca = None
    if campo.m is not None:
        i = np.clip(np.rint((p - campo.lo) / campo.passo).astype(int), 0, np.array(campo.d.shape) - 1)
        marca = np.clip(1.6 - np.maximum(campo.m[i[:, 0], i[:, 1], i[:, 2]], 0) / getattr(campo, 'larg', campo.passo), 0, 1)
    p = p * escala
    me = bpy.data.meshes.new(nome)
    me.vertices.add(len(p))
    if marca is not None:
        me.attributes.new("marca", "FLOAT", "POINT").data.foreach_set("value", marca.astype(np.float32))
    me.vertices.foreach_set("co", p.astype(np.float32).ravel())
    # o OpenVDB devolve as faces viradas para dentro
    t, q = t[:, ::-1], q[:, ::-1]
    lacos = np.concatenate([t.ravel(), q.ravel()]).astype(np.int32)
    inicio = np.concatenate([np.arange(len(t)) * 3, len(t) * 3 + np.arange(len(q)) * 4]).astype(np.int32)
    me.loops.add(len(lacos))
    me.loops.foreach_set("vertex_index", lacos)
    me.polygons.add(len(inicio))
    me.polygons.foreach_set("loop_start", inicio)
    me.update(calc_edges=True)
    me.shade_smooth()
    ob = bpy.data.objects.new(nome, me)
    bpy.context.scene.collection.objects.link(ob)
    solta_migalhas(ob)
    return ob


def solta_migalhas(ob, fracao=0.004):
    """Tira ilhas minúsculas que sobram do ruído."""
    me = ob.data
    n = len(me.vertices)
    ar = np.empty(len(me.edges) * 2, np.int32)
    me.edges.foreach_get("vertices", ar)
    ar = ar.reshape(-1, 2)
    rot = np.arange(n)
    while True:
        m = np.minimum(rot[ar[:, 0]], rot[ar[:, 1]])
        novo = rot.copy()
        np.minimum.at(novo, ar[:, 0], m)
        np.minimum.at(novo, ar[:, 1], m)
        novo = novo[novo]
        if (novo == rot).all():
            break
        rot = novo
    ids, cont = np.unique(rot, return_counts=True)
    ruins = set(ids[cont < max(24, n * fracao)].tolist())
    if not ruins:
        return
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[bm.verts[i] for i in np.nonzero(np.isin(rot, list(ruins)))[0]], context="VERTS")
    bm.to_mesh(me)
    bm.free()


def ativa(ob, outros=()):
    bpy.ops.object.select_all(action="DESELECT")
    for o in outros:
        o.select_set(True)
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob


def copia(ob, nome):
    n = ob.copy()
    n.data = ob.data.copy()
    n.name = nome
    bpy.context.scene.collection.objects.link(n)
    return n


def modifica(ob, tipo, **kw):
    m = ob.modifiers.new(tipo, tipo)
    for k, v in kw.items():
        setattr(m, k, v)
    ativa(ob)
    bpy.ops.object.modifier_apply(modifier=m.name)
    return ob


def reduz(ob, faces):
    """Malha leve com cerca de `faces` triângulos."""
    tri = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    if tri > faces:
        modifica(ob, "DECIMATE", ratio=faces / tri)
    ob.data.shade_smooth()
    return ob


def junta(obs, nome=None):
    ativa(obs[0], obs[1:])
    if len(obs) > 1:
        bpy.ops.object.join()
    if nome:
        obs[0].name = nome
        obs[0].data.name = nome
    return obs[0]


# ---------- fotos de conferência ----------
def foto(obs, arq, vistas=((0, 0),), tam=520, lente=70, modo="barro", folga=1.15):
    """Folha de contato: uma vista (giro, altura) por quadro. `modo`: barro (Workbench) ou material."""
    sc = bpy.context.scene
    cam = bpy.data.objects.get("camfoto")
    if not cam:
        cam = bpy.data.objects.new("camfoto", bpy.data.cameras.new("camfoto"))
        sc.collection.objects.link(cam)
    sc.camera = cam
    cam.data.lens = lente
    cam.data.clip_start = 0.001
    for o in bpy.data.objects:
        if o.type == "MESH":
            o.hide_render = o not in obs
    pts = np.array([o.matrix_world @ Vector(c) for o in obs for c in o.bound_box])
    centro, raio = (pts.min(0) + pts.max(0)) / 2, np.linalg.norm(pts.max(0) - pts.min(0)) / 2
    dist = raio * folga * 0.8 / math.sin(math.atan(18 / lente))
    sc.render.resolution_x = sc.render.resolution_y = tam
    sc.render.image_settings.file_format = "PNG"
    if modo == "barro":
        sc.render.engine = "BLENDER_WORKBENCH"
        s = sc.display.shading
        s.light, s.color_type, s.show_cavity, s.cavity_type = "STUDIO", "SINGLE", True, "BOTH"
        s.single_color = (0.85, 0.82, 0.76)
        s.studio_light = 'outdoor.sl' if any(l.name == 'outdoor.sl' for l in bpy.context.preferences.studio_lights) else 'Default'
        s.show_shadows = True
        s.cavity_ridge_factor, s.cavity_valley_factor = 1.0, 1.5
        sc.display.render_aa = "8"
    else:
        sc.render.engine = "BLENDER_EEVEE"
        luzes()
    quadros = []
    for i, (g, a) in enumerate(vistas):
        g, a = math.radians(g), math.radians(a)
        d = Vector((math.sin(g) * math.cos(a), -math.cos(g) * math.cos(a), math.sin(a)))
        cam.location = Vector(centro) + d * dist
        cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
        sc.render.filepath = os.path.join(TEMP, f"_q{os.getpid()}_{i}.png")
        bpy.ops.render.render(write_still=True)
        im = bpy.data.images.load(sc.render.filepath, check_existing=False)
        q = np.empty(tam * tam * 4, np.float32)
        im.pixels.foreach_get(q)
        quadros.append(q.reshape(tam, tam, 4))
        bpy.data.images.remove(im)
        os.remove(sc.render.filepath)
    col = min(4, len(quadros))
    while len(quadros) % col:
        quadros.append(np.zeros_like(quadros[0]))
    linhas = [np.concatenate(quadros[i:i + col], 1) for i in range(0, len(quadros), col)]
    folha = np.concatenate(linhas[::-1], 0)
    salva_png(folha, os.path.join(TEMP, arq))
    diz("foto", arq)


def salva_png(a, caminho):
    h, w = a.shape[:2]
    im = bpy.data.images.new("folha", w, h, alpha=True)
    im.pixels.foreach_set(a.astype(np.float32).ravel())
    im.file_format = "PNG"
    im.filepath_raw = caminho
    im.save()
    bpy.data.images.remove(im)


def luzes():
    if bpy.data.objects.get("luzfoto"):
        return
    for n, e, r, c in (("luzfoto", 3.2, (50, 0, 35), (1, .93, .82)), ("luzfoto2", 1.2, (70, 0, -120), (.5, .7, 1)), ("luzfoto3", .7, (60, 0, -40), (1, 1, 1))):
        l = bpy.data.lights.new(n, "SUN")
        l.energy, l.color, l.angle = e, c, 0.1
        o = bpy.data.objects.new(n, l)
        o.rotation_euler = [math.radians(v) for v in r]
        bpy.context.scene.collection.objects.link(o)
    w = bpy.data.worlds.new("m")
    bpy.context.scene.world = w
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (.12, .13, .16, 1)


# ---------- assar: da escultura pesada para a malha leve ----------
TEX = os.path.join(AQUI, "..", "public", "texturas")
os.makedirs(TEX, exist_ok=True)


def gpu(amostras=24):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    p = bpy.context.preferences.addons["cycles"].preferences
    for t in ("OPTIX", "HIP", "METAL", "CUDA"):
        try:
            p.compute_device_type = t
        except TypeError:
            continue
        p.get_devices()
        tem = [d for d in p.devices if d.type == t]
        if tem:
            for d in p.devices:
                d.use = d.type == t
            sc.cycles.device = "GPU"
            break
    sc.cycles.samples = amostras
    sc.cycles.use_denoising = False
    sc.cycles.bake_type = "EMIT"


class Nos:
    """Atalho para montar materiais: cada chamada cria um nó e devolve a saída."""

    def __init__(self, nome):
        self.mat = bpy.data.materials.new(nome)
        self.mat.use_nodes = True
        self.t = self.mat.node_tree
        self.t.nodes.clear()
        self.saida = self.t.nodes.new("ShaderNodeOutputMaterial")

    def no(self, tipo, saida=0, props=None, **ent):
        n = self.t.nodes.new("ShaderNode" + tipo)
        for k, v in (props or {}).items():
            setattr(n, k, v)
        for k, v in ent.items():
            alvo = n.inputs[int(k[1:])] if k[0] == "i" and k[1:].isdigit() else n.inputs[k.replace("_", " ")]
            if isinstance(v, bpy.types.NodeSocket):
                self.t.links.new(v, alvo)
            else:
                alvo.default_value = v
        return n.outputs[saida]

    def pos(self):
        return self.no("TexCoord", "Object")

    def ruido(self, escala, det=4, asp=0.55, dist=0.0, vetor=None):
        return self.no("TexNoise", 0, Vector=vetor or self.pos(), Scale=escala, Detail=det, Roughness=asp, Distortion=dist)

    def voro(self, escala, tipo="F1", vetor=None, saida="Distance"):
        return self.no("TexVoronoi", saida, {"feature": tipo}, Vector=vetor or self.pos(), Scale=escala)

    def faixa(self, v, a, b, c=0.0, d=1.0):
        return self.no("MapRange", 0, {"interpolation_type": "SMOOTHSTEP"}, i0=v, i1=a, i2=b, i3=c, i4=d)

    def conta(self, op, a, b=0.0, c=0.0):
        return self.no("Math", 0, {"operation": op}, i0=a, i1=b, i2=c)

    def mix(self, f, a, b, modo="MIX"):
        cor = lambda v: v if isinstance(v, bpy.types.NodeSocket) else (*v, 1) if len(v) == 3 else v
        n = self.t.nodes.new("ShaderNodeMix")
        n.data_type, n.blend_type = "RGBA", modo
        for e, v in ((n.inputs[0], f), (n.inputs[6], cor(a)), (n.inputs[7], cor(b))):
            if isinstance(v, bpy.types.NodeSocket):
                self.t.links.new(v, e)
            else:
                e.default_value = v
        return n.outputs[2]

    def quina(self):
        """Curvatura: 0.5 liso, mais em quina viva, menos em vinco."""
        return self.no("NewGeometry", "Pointiness")

    def oclusao(self, dist, n=12):
        return self.no("AmbientOcclusion", 1, {"samples": n, "only_local": True}, Distance=dist)

    def relevo(self, altura, forca, dist, normal=None):
        ent = dict(Strength=forca, Distance=dist, Height=altura)
        if normal is not None:
            ent["Normal"] = normal
        return self.no("Bump", 0, **ent)

    def separa(self, eixo):
        return self.no("SeparateXYZ", eixo, Vector=self.pos())

    def fecha(self, cor, asp, metal=0.0, ao=1.0, normal=None):
        """Guarda os canais; `modo` escolhe qual deles vai para a saída na hora de assar."""
        self.cor, self.nrm = cor, normal
        self.orm = self.no("CombineColor", 0, i0=ao, i1=asp, i2=metal)
        self.emi = self.t.nodes.new("ShaderNodeEmission")
        self.dif = self.t.nodes.new("ShaderNodeBsdfDiffuse")
        if normal is not None:
            self.t.links.new(normal, self.dif.inputs["Normal"])
        self.mat["_nos"] = 1
        MATS[self.mat.name] = self
        return self.mat

    def modo(self, m):
        if m == "normal":
            self.t.links.new(self.dif.outputs[0], self.saida.inputs[0])
            return
        v = self.cor if m == "cor" else self.orm
        if isinstance(v, bpy.types.NodeSocket):
            self.t.links.new(v, self.emi.inputs[0])
        else:
            for l in list(self.emi.inputs[0].links):
                self.t.links.remove(l)
            self.emi.inputs[0].default_value = (*v, 1) if len(v) == 3 else v
        self.t.links.new(self.emi.outputs[0], self.saida.inputs[0])


MATS = {}


def abre_uv(obs, margem=0.004, angulo=66):
    """Desdobra todos juntos no mesmo quadrado."""
    ativa(obs[0], obs[1:])
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(angulo), island_margin=0.0, area_weight=0.2)
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(margin=margem, rotate=True, shape_method="CONVEX")
    bpy.ops.object.mode_set(mode="OBJECT")


def assa(pares, nome, res=2048, distancia=0.02, amostras=24, qual=90, canais=("cor", "normal", "orm")):
    """pares: [(escultura com material de `Nos.fecha`, malha leve já com UV)]. Grava nome_cor, nome_normal e nome_orm."""
    gpu(amostras)
    sc = bpy.context.scene
    sc.render.bake.use_selected_to_active = True
    sc.render.bake.margin = 12
    sc.render.bake.use_clear = False
    alvo = bpy.data.materials.new("alvo")
    alvo.use_nodes = True
    tex = alvo.node_tree.nodes.new("ShaderNodeTexImage")
    alvo.node_tree.nodes.active = tex
    for _, leve in pares:
        leve.data.materials.clear()
        leve.data.materials.append(alvo)
    for canal in canais:
        im = bpy.data.images.new(f"{nome}_{canal}", res, res, float_buffer=False)
        im.colorspace_settings.name = "sRGB" if canal == "cor" else "Non-Color"
        im.generated_color = {"cor": (.5, .5, .5, 1), "normal": (.5, .5, 1, 1), "orm": (1, .7, 0, 1)}[canal]
        tex.image = im
        for alta, leve in pares:
            for o in bpy.data.objects:
                if o.type == "MESH":
                    o.hide_render = o not in (alta, leve)
            for s in alta.data.materials:
                MATS[s.name].modo(canal)
            ativa(leve, [alta])
            d = distancia(leve) if callable(distancia) else distancia
            sc.render.bake.cage_extrusion = d
            sc.render.bake.max_ray_distance = d * 2.5
            bpy.ops.object.bake(type="NORMAL" if canal == "normal" else "EMIT")
        grava_webp(im, os.path.join(TEX, f"{nome}_{canal}.webp"), qual)
        diz("assado", nome, canal)
    for o in bpy.data.objects:
        o.hide_render = False
    m = bpy.data.materials.new(nome)
    for _, leve in pares:
        leve.data.materials.clear()
        leve.data.materials.append(m)


def grava_webp(im, caminho, qual=90):
    im.file_format = "WEBP"
    im.filepath_raw = caminho
    im.save(quality=qual)


def exporta(obs, nome, **kw):
    ativa(obs[0], obs[1:])
    bpy.ops.export_scene.gltf(filepath=os.path.join(SAIDA, nome + ".glb"), use_selection=True, export_format="GLB", export_image_format="NONE", export_materials="PLACEHOLDER",
                              export_animations=False, export_apply=False, export_tangents=False, **{"export_vertex_color": "NONE", **kw})
    diz("exportado", nome, f"{os.path.getsize(os.path.join(SAIDA, nome + '.glb')) / 1e6:.2f} MB")
