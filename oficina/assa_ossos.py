"""Assa os ossos num atlas só e exporta ossos.glb."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ossos import *


def material_osso(nome, escala=1.0):
    n = Nos("osso_" + nome)
    grande = n.ruido(7 * escala, 5, 0.6, 0.6)
    fino = n.ruido(60 * escala, 4, 0.6)
    cor = n.mix(n.faixa(grande, 0.38, 0.66), (0.60, 0.50, 0.36), (0.80, 0.73, 0.59))
    cor = n.mix(n.conta("MULTIPLY", n.faixa(fino, 0.5, 0.72), 0.45), cor, (0.46, 0.35, 0.22))
    if nome in ("cranio", "mandibula"):
        # dentes mais claros, amarelando na raiz
        z = n.separa(2)
        d = n.faixa(z, -0.585 * CAB, -0.655 * CAB) if nome == "cranio" else n.faixa(z, -0.985 * CAB, -0.93 * CAB)
        if nome == "mandibula":
            d = n.conta("MULTIPLY", d, n.faixa(n.separa(1), -0.28 * CAB, -0.40 * CAB))
        cor = n.mix(d, cor, (0.86, 0.80, 0.64))
    # rachaduras finas
    tort = n.no("VectorMath", 0, {"operation": "ADD"}, i0=n.pos(), i1=n.no("VectorMath", 0, {"operation": "SCALE"}, i0=n.no("TexNoise", 1, Vector=n.pos(), Scale=26.0 * escala, Detail=3.0), Scale=0.035 / escala))
    racha = n.faixa(n.voro(15 * escala, "DISTANCE_TO_EDGE", tort), 0.0, 0.028, 1, 0)
    racha = n.conta("MULTIPLY", racha, n.faixa(n.ruido(11 * escala, 2), 0.52, 0.62))
    ao = n.oclusao(0.035, 16)
    perto = n.oclusao(0.008, 12)
    quina = n.quina()
    sujo = n.conta("MAXIMUM", n.faixa(ao, 0.80, 0.25), n.faixa(quina, 0.492, 0.455))
    cor = n.mix(n.conta("MULTIPLY", sujo, 0.88), cor, (0.085, 0.052, 0.030))
    cor = n.mix(n.conta("MULTIPLY", n.faixa(perto, 0.7, 0.2), 0.7), cor, (0.03, 0.018, 0.012))
    cor = n.mix(n.conta("MULTIPLY", n.faixa(quina, 0.515, 0.56), 0.5), cor, (0.93, 0.88, 0.76))
    cor = n.mix(n.conta("MULTIPLY", racha, 0.85), cor, (0.10, 0.06, 0.035))
    asp = n.conta("ADD", n.faixa(fino, 0.3, 0.7, 0.42, 0.66), n.conta("MULTIPLY", sujo, 0.22))
    poros = n.faixa(n.voro(230 * escala), 0.05, 0.30)
    alt = n.conta("ADD", n.conta("MULTIPLY", poros, 0.25), n.conta("ADD", n.conta("MULTIPLY", fino, 0.55), n.conta("MULTIPLY", racha, -1.2)))
    return n.fecha(cor, asp, 0.0, ao, n.relevo(alt, 0.55, 0.0018))


limpa()
pares = []
for nome, (f, e, tri) in PECAS.items():
    alta = esculpe(nome)
    leve = reduz(copia(alta, nome + "_l"), tri)
    alta.data.materials.append(material_osso(nome))
    pares.append((alta, leve))
diz("esculpido")
leves = [p[1] for p in pares]
# a cabeça aparece mais: ganha mais espaço na textura
abre_uv(leves, 0.003)
for o in leves:
    f = {"cranio": 1.75, "mandibula": 1.5}.get(o.name[:-2], 1.0)
    uv = o.data.uv_layers.active.data
    a = np.empty(len(uv) * 2, np.float32)
    uv.foreach_get("uv", a)
    uv.foreach_set("uv", a * f)
ativa(leves[0], leves[1:])
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.select_all(action="SELECT")
bpy.ops.uv.pack_islands(margin=0.003, rotate=True, scale=True, shape_method="CONVEX")
bpy.ops.object.mode_set(mode="OBJECT")
diz("uv")
assa(pares, "ossos", int(os.environ.get("RES", 4096)), lambda o: 0.006, 16)
for a, l in pares:
    a.name = "alta_" + l.name
    l.name = l.name[:-2]
    l.data.name = l.name
exporta(leves, "ossos")
