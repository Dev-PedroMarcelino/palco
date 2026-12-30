"""Esqueleto e peso de pele, usados pelos bichos e pelas mãos."""
from comum import *


def esqueleto(nome, ossos):
    ar = bpy.data.objects.new(nome, bpy.data.armatures.new(nome))
    bpy.context.scene.collection.objects.link(ar)
    ativa(ar)
    bpy.ops.object.mode_set(mode="EDIT")
    for n, (pai, a, b, _) in ossos.items():
        e = ar.data.edit_bones.new(n)
        e.head, e.tail = a, b
        e.roll = 0
        if pai:
            e.parent = ar.data.edit_bones[pai]
    bpy.ops.object.mode_set(mode="OBJECT")
    return ar


def pele(ob, ar, ossos, suave=8, forca=5.0):
    """Peso de cada osso pela distância até ele, alisado pela vizinhança."""
    me = ob.data
    n = len(me.vertices)
    P = np.empty(n * 3, np.float32)
    me.vertices.foreach_get("co", P)
    P = P.reshape(-1, 3)
    W = []
    for _, a, b, alc in ossos.values():
        a, b = np.array(a), np.array(b)
        h = np.clip((P - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1)
        d = np.linalg.norm(P - a - h[:, None] * (b - a), axis=1) / alc
        W.append(np.maximum(d, .35) ** -forca)
    W = np.stack(W, 1)
    W /= W.sum(1, keepdims=True)
    ar_ = np.empty(len(me.edges) * 2, np.int32)
    me.edges.foreach_get("vertices", ar_)
    e = ar_.reshape(-1, 2)
    g = np.bincount(e.ravel(), minlength=n)[:, None]
    for _ in range(suave):
        S = np.zeros_like(W)
        np.add.at(S, e[:, 0], W[e[:, 1]])
        np.add.at(S, e[:, 1], W[e[:, 0]])
        W = W * .5 + S / np.maximum(g, 1) * .5
    corte = np.sort(W, 1)[:, -4][:, None]
    W = np.where(W >= corte, W, 0)
    W[W < .01] = 0
    W /= W.sum(1, keepdims=True)
    for i, nome in enumerate(ossos):
        vg = ob.vertex_groups.new(name=nome)
        for j in np.nonzero(W[:, i])[0]:
            vg.add([int(j)], float(W[j, i]), "REPLACE")
    ob.parent = ar
    ob.modifiers.new("Armature", "ARMATURE").object = ar


def limpa_marca(o):
    if "marca" in o.data.attributes:
        o.data.attributes.remove(o.data.attributes["marca"])
