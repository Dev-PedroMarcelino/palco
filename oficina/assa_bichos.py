"""Pinta, arma o esqueleto e exporta os músicos do lago: sapo.glb, garca.glb e a textura das penas."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bichos import *
from assa_bichos_util import *
from mathutils import Matrix


def mat_sapo():
    n = Nos("m_sapo")
    pos = n.pos()
    gr, fi = n.ruido(9, 5, .6, .5), n.ruido(120, 4, .65)
    m = n.no("Attribute", "Fac", {"attribute_name": "marca"})
    m = n.conta("ADD", m, n.faixa(gr, .3, .7, -.22, .22))
    # costas verde-folha, com manchas escuras de borda clara
    verde = n.mix(n.faixa(gr, .30, .70), (.060, .190, .022), (.165, .345, .040))
    z = n.separa(2)
    verde = n.mix(n.conta("MULTIPLY", n.faixa(z, .30, .02), .55), verde, (.030, .115, .030))
    tort = n.no("VectorMath", 0, {"operation": "ADD"}, i0=pos, i1=n.no("VectorMath", 0, {"operation": "SCALE"}, i0=n.no("TexNoise", 1, Vector=pos, Scale=16.0), Scale=.05))
    man = n.voro(13, "F1", tort)
    y = n.faixa(n.separa(1), -.06, .03)
    forca = n.conta("MULTIPLY", y, n.faixa(n.voro(13, "F1", tort, "Color"), .35, .45))
    verde = n.mix(n.conta("MULTIPLY", n.faixa(man, .50, .42), n.conta("MULTIPLY", forca, .55)), verde, (.30, .46, .075))
    verde = n.mix(n.conta("MULTIPLY", n.faixa(man, .40, .34), n.conta("MULTIPLY", forca, .85)), verde, (.022, .062, .012))
    creme = n.mix(n.faixa(gr, .35, .7), (.62, .56, .27), (.80, .74, .46))
    cor = n.mix(n.faixa(m, .30, .75), verde, creme)
    # pontinhos e verrugas
    pt = n.voro(120)
    cor = n.mix(n.conta("MULTIPLY", n.faixa(pt, .26, .12), .35), cor, (.035, .070, .014))
    q = n.quina()
    cor = n.mix(n.conta("MULTIPLY", n.faixa(q, .512, .55), .42), cor, (.42, .56, .15))
    ao = n.oclusao(.06, 16)
    cor = n.mix(n.conta("MULTIPLY", n.faixa(ao, .75, .15), .75), cor, (.018, .040, .010))
    cor = n.mix(n.conta("MULTIPLY", n.faixa(q, .485, .44), .55), cor, (.030, .040, .012))
    # pele úmida: brilho alto, quebrado pelo grão
    asp = n.conta("ADD", n.faixa(fi, .3, .7, .22, .44), n.conta("MULTIPLY", n.faixa(m, .3, .75), .10))
    grao = n.voro(300)
    alt = n.conta("ADD", n.conta("MULTIPLY", grao, .55), n.conta("MULTIPLY", fi, .5))
    return n.fecha(cor, asp, 0.0, ao, n.relevo(alt, .42, .0015))


def mat_palha():
    n = Nos("m_palha")
    gr, fi = n.ruido(16, 5, .6), n.ruido(210, 4, .7)
    cor = n.mix(n.faixa(gr, .3, .7), (.40, .25, .075), (.70, .50, .20))
    cor = n.mix(n.conta("MULTIPLY", n.faixa(fi, .45, .7), .5), cor, (.82, .66, .34))
    m = n.faixa(n.no("Attribute", "Fac", {"attribute_name": "marca"}), .35, .65)
    ao, q = n.oclusao(.03, 16), n.quina()
    cor = n.mix(n.conta("MULTIPLY", n.faixa(q, .495, .455), .75), cor, (.12, .060, .016))
    cor = n.mix(m, cor, n.mix(n.faixa(fi, .3, .7), (.20, .018, .014), (.32, .035, .022)))
    cor = n.mix(n.conta("MULTIPLY", n.faixa(ao, .7, .15), .7), cor, (.06, .03, .01))
    return n.fecha(cor, n.faixa(fi, .3, .7, .62, .85), 0.0, ao, n.relevo(fi, .6, .0016))


def mat_garca(nome):
    n = Nos("m_" + nome)
    gr, fi = n.ruido(12, 5, .6, .4), n.ruido(150, 4, .65)
    pena = n.no("TexNoise", 0, Vector=n.no("VectorMath", 2, {"operation": "MULTIPLY"}, i0=n.pos(), i1=(260, 260, 40)) if False else n.pos(), Scale=90.0, Detail=5.0, Roughness=.7, Distortion=.4)
    ao, q = n.oclusao(.05, 16), n.quina()
    if nome != "garca":
        cor = n.mix(n.faixa(gr, .3, .7), (.13, .155, .185), (.27, .31, .35))
        z = n.separa(2)
        if nome == "asa_baixo":
            cor = n.mix(n.faixa(z, -.150, -.190), cor, (.020, .022, .030))
    else:
        x, y, z = n.separa(0), n.separa(1), n.separa(2)
        branco = n.mix(n.faixa(gr, .3, .7), (.66, .66, .63), (.84, .84, .82))
        cinza = n.mix(n.faixa(gr, .3, .7), (.15, .18, .215), (.31, .35, .39))
        cor = n.mix(n.conta("MULTIPLY", n.faixa(y, -.10, -.03), n.faixa(z, .74, .67)), branco, cinza)
        # risco escuro na frente do pescoço
        risco = n.conta("MULTIPLY", n.faixa(n.conta("ADD", n.conta("ABSOLUTE", x), n.conta("MULTIPLY", n.ruido(60, 3), .016)), .0165, .0125), n.conta("MULTIPLY", n.faixa(z, .66, .72), n.faixa(z, 1.01, .96)))
        cor = n.mix(n.conta("MULTIPLY", risco, .85), cor, (.035, .038, .050))
        # boné preto
        bone = n.conta("MULTIPLY", n.faixa(n.conta("ADD", z, n.conta("MULTIPLY", y, -.12)), 1.106, 1.112), n.faixa(z, 1.06, 1.08))
        cor = n.mix(bone, cor, (.010, .011, .016))
        # face amarelada perto do bico
        cara = n.conta("MULTIPLY", n.faixa(y, -.188, -.212), n.faixa(z, 1.105, 1.092))
        cor = n.mix(n.conta("MULTIPLY", cara, .8), cor, (.55, .42, .06))
        # pernas
        m = n.faixa(n.no("Attribute", "Fac", {"attribute_name": "marca"}), .35, .65)
        esc = n.voro(210)
        perna = n.mix(n.faixa(esc, .1, .5), (.050, .040, .026), (.160, .125, .070))
        cor = n.mix(m, cor, perna)
    cor = n.mix(n.conta("MULTIPLY", n.faixa(q, .493, .45), .6), cor, (.05, .055, .07))
    cor = n.mix(n.conta("MULTIPLY", n.faixa(ao, .7, .15), .7), cor, (.03, .034, .045))
    asp = n.faixa(fi, .3, .7, .62, .82)
    alt = n.conta("ADD", n.conta("MULTIPLY", pena, .7), n.conta("MULTIPLY", fi, .3))
    return n.fecha(cor, asp, 0.0, ao, n.relevo(alt, .55, .0016))


def textura_pena():
    """Uma pena: raque no meio, barbas em V, pontas rasgadas. Alfa recorta a forma."""
    H, L = 1024, 256
    v, u = np.meshgrid((np.arange(H) + .5) / H, ((np.arange(L) + .5) / L) * 2 - 1, indexing="ij")
    r = np.random.default_rng(3)
    au, lado = np.abs(u), (u > 0).astype(int)
    b = v - au * .16  # coordenada da barba: sobe em V
    def linha(freq, s):
        g = np.random.default_rng(s).random((2, freq + 3))
        x = np.clip(b + .2, 0, 1.3) / 1.3 * freq
        i = np.floor(x).astype(int)
        f = x - i
        f = f * f * (3 - 2 * f)
        return g[lado, i] * (1 - f) + g[lado, i + 1] * f
    grosso, fino = linha(40, 1), linha(170, 2)
    borda = .93 * np.sqrt(np.clip(1 - np.clip((v - .72) / .28, 0, 1) ** 2.2, 0, 1)) * (.60 + .40 * np.clip(v / .22, 0, 1) ** .7)
    borda = borda - .05 * linha(120, 5) - .16 * np.clip((linha(17, 6) - .74) / .26, 0, 1)
    # rasgos entre grupos de barbas
    rasgo = np.clip((linha(24, 7) - .90) / .05, 0, 1) * np.clip((au - .35) / .3, 0, 1)
    raque = np.exp(-(au / (.055 * (1.15 - v))) ** 2)
    a = np.clip((borda - au) * 22 + .5, 0, 1) * (1 - rasgo)
    a = np.maximum(a, np.where((v < .10) & (au < .07), 1, 0)) * np.where(v < .06, au < .09, 1)
    lum = .74 + .16 * grosso + .16 * (fino - .5) + .10 * (1 - au) - .18 * np.exp(-((au - .10) / .05) ** 2)
    lum = lum * (1 - raque) + 1.0 * raque
    c = np.stack([lum, lum, lum, a], -1)
    alt = .5 * fino + .3 * grosso + 1.6 * raque - .5 * au ** 2
    gx, gy = np.gradient(alt, axis=1) * 5.0, np.gradient(alt, axis=0) * 9.0
    nn = np.stack([-gx, -gy, np.ones_like(gx)], -1)
    nn /= np.linalg.norm(nn, axis=-1, keepdims=True)
    for nome, d, cs in (("cor", c, "sRGB"), ("normal", np.dstack([nn * .5 + .5, np.ones_like(a)]), "Non-Color")):
        im = bpy.data.images.new("pena_" + nome, L, H, alpha=nome == "cor")
        im.colorspace_settings.name = cs
        im.alpha_mode = "CHANNEL_PACKED"
        im.pixels.foreach_set(np.clip(d, 0, 1).astype(np.float32).ravel())
        grava_webp(im, os.path.join(TEX, f"pena_{nome}.webp"), 92)
    diz("pena")


def gira_uv(o, f):
    uv = o.data.uv_layers.active.data
    a = np.empty(len(uv) * 2, np.float32)
    uv.foreach_get("uv", a)
    uv.foreach_set("uv", a * f)


def par(nome, mat):
    alta = do_campo(nome, PECAS_B[nome][0]())
    leve = reduz(copia(alta, nome + "_l"), PECAS_B[nome][1])
    alta.data.materials.append(mat)
    return alta, leve


qual = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv and len(sys.argv) > sys.argv.index("--") + 1 else "sapo"
res = int(os.environ.get("RES", 2048))
limpa()
if qual == "sapo":
    pares = [par("sapo", mat_sapo()), par("palha", mat_palha())]
    # o chapéu é assado longe da cabeça para não pegar sombra dela
    for o in pares[1]:
        o.location.x = 1
    bpy.context.view_layer.update()
    leves = [p[1] for p in pares]
    abre_uv(leves, .003)
    diz("uv")
    assa(pares, "sapo", res, lambda o: .006, 16)
    for a, l in pares:
        a.name = "alta_" + l.name
        l.name = l.name[:-2]
        l.location.x = 0
        limpa_marca(l)
    ar = esqueleto("ossos_sapo", OSSOS_SAPO)
    pele(leves[0], ar, OSSOS_SAPO)
    diz("pele")
    exporta([ar, *leves], "sapo", export_skins=True)
else:
    textura_pena()
    pares = [par(n, mat_garca(n)) for n in ("garca", "asa_cima", "asa_baixo")]
    for i, p in enumerate(pares):
        for o in p:
            o.location.x = i
    bpy.context.view_layer.update()
    leves = [p[1] for p in pares]
    abre_uv(leves, .003)
    diz("uv")
    assa(pares, "garca", res, lambda o: .005, 16)
    for a, l in pares:
        a.name = "alta_" + l.name
        l.name = l.name[:-2]
        l.location.x = 0
        limpa_marca(l)
    ar = esqueleto("ossos_garca", OSSOS_GARCA)
    pele(leves[0], ar, OSSOS_GARCA)
    m = bpy.data.materials.new("pena")
    penas = [f().objeto(f.__name__) for f in (penas_corpo, penas_nuca, penas_cima, penas_baixo)] + [penas_cima(-1).objeto("penas_cima_d"), penas_baixo(-1).objeto("penas_baixo_d")]
    for o in penas:
        o.data.materials.append(m)
    b = bpy.data.materials.new("bico")
    bicos = [bico(), bico(True)]
    for o in bicos:
        o.data.materials.append(b)
    exporta([ar, *leves, *penas, *bicos], "garca", export_skins=True, export_vertex_color="ACTIVE")
