"""Assa as roupas num atlas e exporta roupas.glb."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from roupas import *

# tipo: (cor funda, cor de cima, gasto nas quinas, aspereza, metal), marca: (cor, aspereza, metal)
TIPOS = {
    "feltro": ((.010, .008, .013), (.030, .024, .036), (.10, .08, .10), .92, 0, (.30, .012, .020), .55, 0),
    "cabelo": ((.10, .10, .10), (.78, .78, .78), (1, 1, 1), .55, 0, (1, 1, 1), .5, 0),
    "camurca": ((.050, .026, .013), (.150, .082, .040), (.36, .23, .13), .80, 0, (.70, .66, .58), .38, .85),
    "ferro": ((.10, .095, .09), (.36, .35, .34), (.75, .73, .70), .42, 1, (.62, .53, .38), .55, 0),
    "couro": ((.007, .0065, .007), (.024, .022, .024), (.17, .13, .10), .46, 0, (.78, .76, .72), .25, 1),
    "pano": ((.11, .006, .008), (.30, .016, .018), (.50, .10, .08), .90, 0, (.8, .8, .8), .5, 0),
    "balas": ((.012, .009, .008), (.045, .030, .022), (.22, .16, .11), .60, 0, (.83, .56, .22), .26, 1),
}


def material(nome, tipo, esc):
    fundo, topo, gasto, asp0, metal, cmar, amar, mmar = TIPOS[tipo]
    k = 1 if esc == 1 else 1
    n = Nos("roupa_" + nome)
    gr, fi = n.ruido(14 * k, 5, .6, .4), n.ruido(95 * k, 4, .65)
    quina, ao = n.quina(), n.oclusao(.045, 16)
    cor = n.mix(n.faixa(gr, .32, .68), fundo, topo)
    alt = n.conta("MULTIPLY", fi, .6)
    if tipo in ("couro", "balas"):
        cel = n.faixa(n.voro(330, "DISTANCE_TO_EDGE"), 0, .12)
        alt = n.conta("ADD", alt, n.conta("MULTIPLY", cel, .5))
    if tipo == "pano":
        # estampa clara de bandana
        p = n.voro(46)
        cor = n.mix(n.conta("MULTIPLY", n.faixa(p, .20, .16), .85), cor, (.72, .62, .54))
        cor = n.mix(n.conta("MULTIPLY", n.faixa(n.conta("ABSOLUTE", n.conta("SUBTRACT", p, .33)), .05, .02), .7), cor, (.62, .50, .42))
    if tipo in ("feltro", "pano", "camurca"):
        alt = n.conta("ADD", alt, n.conta("MULTIPLY", n.ruido(420, 2), .55))
    if tipo == "cabelo":
        raiz = n.faixa(n.no("VectorMath", 1, {"operation": "DISTANCE"}, i0=n.pos(), i1=(0, .16 * CAB, .60 * CAB)), .84 * CAB, 1.30 * CAB)
        cor = n.mix(raiz, (.018, .016, .016), cor)
    if tipo == "ferro":
        cor = n.mix(n.conta("MULTIPLY", n.faixa(n.ruido(30, 6, .7), .50, .66), .75), cor, (.16, .062, .022))
    m = n.no("Attribute", "Fac", {"attribute_name": "marca"})
    m = n.faixa(m, .35, .65)
    cor = n.mix(n.conta("MULTIPLY", n.faixa(quina, .508, .55), .75 if tipo != "feltro" else .4), cor, gasto)
    cor = n.mix(m, cor, n.mix(n.faixa(fi, .35, .7), cmar, tuple(v * .55 for v in cmar)))
    sujo = n.faixa(ao, .75, .2)
    cor = n.mix(n.conta("MULTIPLY", sujo, .75), cor, tuple(v * .18 for v in fundo))
    asp = n.no("Mix", 0, None, i0=m, i2=n.faixa(fi, .3, .7, asp0 - .10, asp0 + .08), i3=n.faixa(fi, .3, .7, amar - .05, amar + .18))
    met = n.no("Mix", 0, None, i0=m, i2=float(metal), i3=float(mmar))
    return n.fecha(cor, asp, met, ao, n.relevo(alt, .5, .0016))


limpa()
pares = []
for nome, (f, e, tri, tipo) in PECAS_R.items():
    alta = do_campo(nome, f(), e)
    leve = reduz(copia(alta, nome + "_l"), tri)
    alta.data.materials.append(material(nome, tipo, e))
    pares.append((alta, leve))
diz("esculpido")
leves = [p[1] for p in pares]
abre_uv(leves, .0025)
diz("uv")
assa(pares, "roupas", int(os.environ.get("RES", 4096)), lambda o: .006, 16)
for a, l in pares:
    a.name = "alta_" + l.name
    l.name = l.name[:-2]
for l in leves:
    if "marca" in l.data.attributes:
        l.data.attributes.remove(l.data.attributes["marca"])
exporta(leves, "roupas")
