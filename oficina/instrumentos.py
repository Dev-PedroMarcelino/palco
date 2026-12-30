"""Instrumentos da banda e do lago, caixas de som e microfone."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from duro import *

CORES_FOTO = {"laca": (.35, .02, .03), "madeira_clara": (.6, .4, .2), "madeira_escura": (.2, .1, .05), "ebano": (.03, .025, .02), "cromo": (.8, .8, .82), "preto": (.02, .02, .022), "latao": (.8, .55, .2),
              "pele_tambor": (.8, .77, .7), "couro": (.05, .04, .04), "tela": (.06, .06, .06), "led": (1, .3, .1), "corda": (.8, .8, .8), "madreperola": (.8, .8, .75), "borracha": (.03, .03, .03), "corda_cru": (.6, .48, .3)}


def braco_eletrico(p, comp, larg0, larg1, trastes, cordas, y=0.0, esp=0.021):
    """Braço ao longo de +X a partir de x=0. A frente (cordas) olha para -Y."""
    q = [(0, -larg0 / 2), (comp, -larg1 / 2), (comp, larg1 / 2), (0, larg0 / 2)]
    p.append(prisma("madeira_escura", q, esp, .006, 3, (0, y + .004, 0)))
    p.append(prisma("ebano", q, .007, .0015, 2, (0, y - esp / 2 - .001, 0)))
    pos = [comp - (comp + .0) * (1 - 2 ** (-(i + 1) / 12)) * 1.36 for i in range(trastes)]
    pos = [x for x in pos if x > .008]
    for i, x in enumerate(pos):
        w = larg0 + (larg1 - larg0) * x / comp
        p.append(cil("cromo", .0012, w * .97, (x, y - esp / 2 - .0048, 0), (0, 0, 0), n=8))
        if i + 1 in (3, 5, 7, 9, 12, 15, 17, 19) and i + 1 < len(pos):
            xm = (x + pos[i - 1]) / 2 if i else x
            # marcador em losango
            p.append(prisma("madreperola", [(xm - .006, 0), (xm, .010), (xm + .006, 0), (xm, -.010)], .0014, .0004, 1, (0, y - esp / 2 - .0044, 0)))


def cordas(p, n, x0, x1, l0, l1, y0, y1, r=.0007):
    for i in range(n):
        t = i / (n - 1) - .5
        p.append(tubo("corda", [(x0, y0, t * l0), (x1, y1, t * l1)], r * (1 + .9 * (i / (n - 1))), 6, False))


def tarraxas(p, lista, y, r=.0055):
    for x, z, s in lista:
        p.append(cil("cromo", r * .7, .020, (x, y - .008, z), (90, 0, 0), .001, 14))
        p.append(cil("cromo", r * 1.25, .003, (x, y - .001, z), (90, 0, 0), .0008, 18))
        p.append(cil("cromo", .0022, .020, (x, y + .008, z + s * .010), (0, 0, 0), 0, 8))
        p.append(caixa("cromo", (.011, .005, .012), (x, y + .008, z + s * .024), r=.0022))


def captador(p, x, y, l=.068, w=.034, z=0):
    p.append(caixa("preto", (w + .010, .006, l + .016), (x, y + .002, z), r=.002))
    p.append(caixa("cromo", (w, .013, l), (x, y - .001, z), r=.003, seg=3))
    for i in range(6):
        p.append(cil("preto", .0026, .004, (x - w * .22, y - .0076, z + (i - 2.5) * l * .15), (90, 0, 0), .0004, 10))


def botao(p, x, y, z, r=.0105, m="preto"):
    p.append(cil(m, r, .013, (x, y - .006, z), (90, 0, 0), .002, 22, r * .84))
    p.append(caixa("cromo", (.0016, .001, r * .8), (x, y - .0128, z + r * .45), r=0))


def guitarra():
    """V pontuda, no estilo do metal. Origem na ponte; o braço vai para +X."""
    p = []
    corpo = suaviza([(.095, .040), (.060, .072), (-.080, .150), (-.255, .235, 1), (-.262, .205, 1), (-.150, .085), (-.095, .012), (-.150, -.075), (-.285, -.215, 1), (-.270, -.250, 1), (-.070, -.155), (.058, -.074), (.095, -.040)], 7)
    p.append(prisma("laca", corpo, .040, .010, 4))
    # escudo e filete
    p.append(prisma("preto", suaviza([(.075, .030), (.030, .058), (-.045, .092), (-.060, .062), (-.052, .030)], 5), .003, .0008, 1, (0, -.0205, 0)))
    p.append(caixa("madeira_escura", (.09, .030, .056), (.085, .001, 0), r=.008, seg=3))
    b = []
    braco_eletrico(b, .475, .054, .043, 24, 6)
    for o in b:
        o.data.transform(Matrix.Translation((.090, -.012, 0)))
    p += b
    # cabeça em lança
    p.append(prisma("laca", suaviza([(.560, .021), (.590, .040), (.705, .058, 1), (.735, .018, 1), (.690, -.030), (.600, -.040), (.560, -.021)], 5), .016, .004, 3, (0, -.006, 0), ))
    tarraxas(p, [(.598 + i * .021, .026 + i * .005, 1) for i in range(5)] + [(.705, .030, 1)], -.014, .0050)
    captador(p, .062, -.022, .062, .030)
    captador(p, .010, -.022, .062, .030)
    p.append(caixa("cromo", (.020, .012, .080), (-.032, -.026, 0), r=.004, seg=3))
    p.append(caixa("cromo", (.012, .010, .092), (-.066, -.025, 0), r=.004, seg=3))
    for i in range(6):
        p.append(caixa("cromo", (.014, .008, .0085), (-.032, -.034, (i - 2.5) * .0105), r=.0015))
    cordas(p, 6, -.060, .560, .0525, .035, -.0345, -.0275)
    cordas(p, 6, .560, .690, .035, .024, -.0275, -.018)
    for x, z in ((-.100, -.062), (-.125, -.092), (-.150, -.122)):
        botao(p, x, -.020, z)
    p.append(cil("cromo", .003, .020, (-.105, -.028, .062), (60, 0, 0), .001, 10))
    p.append(cil("cromo", .006, .010, (-.258, .0, .214), (0, 90, 0), .002, 14))
    return fecha("guitarra", p, .35)


def baixo():
    """Baixo em forma de caixão."""
    p = []
    corpo = [(.115, .052), (.030, .128), (-.250, .078), (-.265, .060), (-.265, -.060), (-.250, -.078), (.030, -.128), (.115, -.052)]
    p.append(prisma("laca", corpo, .042, .007, 3))
    p.append(prisma("preto", [(x * .86 - .012, z * .82) for x, z in corpo], .003, .001, 1, (0, -.0215, 0)))
    # cruz de madrepérola no tampo
    p.append(caixa("madreperola", (.120, .0025, .010), (-.165, -.0235, -.0), r=.0008))
    p.append(caixa("madreperola", (.010, .0025, .056), (-.130, -.0235, .0), r=.0008))
    b = []
    braco_eletrico(b, .620, .062, .044, 21, 4)
    for o in b:
        o.data.transform(Matrix.Translation((.095, -.012, 0)))
    p += b
    p.append(prisma("laca", [(.708, .022), (.735, .046), (.860, .030), (.872, .0), (.860, -.030), (.735, -.046), (.708, -.022)], .017, .004, 3, (0, -.006, 0)))
    tarraxas(p, [(.752, .034, 1), (.815, .028, 1), (.752, -.034, -1), (.815, -.028, -1)], -.014, .008)
    for x in (.050, -.018):
        p.append(caixa("preto", (.030, .016, .096), (x, -.024, 0), r=.004, seg=3))
        for i in range(8):
            p.append(cil("cromo", .003, .003, (x, -.0325, (i - 3.5) * .0105), (90, 0, 0), .0005, 10))
    p.append(caixa("cromo", (.052, .010, .072), (-.082, -.027, 0), r=.003))
    for i in range(4):
        p.append(caixa("cromo", (.030, .010, .013), (-.082, -.035, (i - 1.5) * .0175), r=.002))
    cordas(p, 4, -.100, .710, .0525, .033, -.0400, -.0275, .0011)
    cordas(p, 4, .710, .800, .033, .050, -.0275, -.018, .0011)
    for i in range(3):
        botao(p, -.205, -.022, (i - 1) * .034, .010, "cromo")
    return fecha("baixo", p, .35)


def violao():
    """Violão do sapo. Origem na boca; braço para +X."""
    p = []
    meia = [(.155, .030), (.150, .085), (.110, .128), (.050, .134), (-.010, .104), (-.060, .108), (-.130, .160), (-.210, .172), (-.275, .130), (-.300, .060), (-.303, 0)]
    cont = suaviza([(.156, 0)] + meia + [(x, -z) for x, z in reversed(meia[:-1])], 6)
    boca = [(.046 * math.cos(a), .046 * math.sin(a)) for a in np.linspace(0, TAU, 40, endpoint=False)]
    dentro = lambda k: [(-.075 + (x + .075) * k, z * k) for x, z in cont]
    p.append(prisma("madeira_escura", cont, .090, .004, 2, (0, .006, 0), furos=[dentro(.965)]))
    p.append(prisma("madeira_escura", dentro(.985), .004, .001, 1, (0, .049, 0)))
    p.append(prisma("madeira_clara", dentro(1.006), .005, .0015, 2, (0, -.041, 0), furos=[boca]))
    # filete claro em volta e roseta
    aro = dentro(1.004)
    p.append(tubo("madreperola", [(x, -.0425, z) for x, z in aro[::3]], .0020, 6, False, fecha=True))
    p.append(tubo("madreperola", [(x, .049, z) for x, z in aro[::3]], .0018, 6, False, fecha=True))
    for r, m in ((.050, "ebano"), (.054, "madreperola"), (.058, "ebano"), (.0615, "latao")):
        p.append(toro(m, r, .0014, (0, -.0436, 0), (90, 0, 0), 48, 6))
    p.append(prisma("ebano", [(-.020 - .0, -.062), (-.075, -.070), (-.110, -.105), (-.070, -.118), (-.030, -.090)], .0014, .0004, 1, (0, -.0442, 0)))
    b = []
    braco_eletrico(b, .330, .054, .046, 14, 6)
    for o in b:
        o.data.transform(Matrix.Translation((.060, -.041, 0)))
    p += b
    p.append(prisma("madeira_escura", [(.388, .023), (.402, .034), (.505, .038), (.512, .020), (.505, 0), (.512, -.020), (.505, -.038), (.402, -.034), (.388, -.023)], .016, .003, 2, (0, -.036, 0)))
    tarraxas(p, [(.420 + i * .032, s * .024, s) for i in range(3) for s in (1, -1)], -.044, .0045)
    p.append(prisma("ebano", suaviza([(-.148, .062), (-.158, .040), (-.156, 0), (-.158, -.040), (-.148, -.062), (-.172, -.050), (-.176, 0), (-.172, .050)], 4), .009, .003, 2, (0, -.046, 0)))
    for i in range(6):
        p.append(esf("madreperola", .0028, (-.166, -.052, (i - 2.5) * .0112), n=10))
    cordas(p, 6, -.156, .392, .056, .037, -.0535, -.0585, .0006)
    cordas(p, 6, .392, .470, .037, .044, -.0585, -.050, .0006)
    return fecha("violao", p, .30)


def tambor(p, r, h, loc, rot, casca="laca", n_tens=8, peles=True, aro="cromo", pele="pele_tambor"):
    """Tambor de bateria deitado no eixo Z local."""
    M = Matrix.Translation(loc) @ Matrix([[*v, 0] for v in __import__("sdf").euler(*rot)] + [[0, 0, 0, 1]])
    q = [cil(casca, r, h, n=56)]
    for s in (1, -1):
        q.append(torno(aro, [(r + .001, s * (h / 2 - .016)), (r + .0075, s * (h / 2 - .016)), (r + .0085, s * (h / 2 - .008)), (r + .0065, s * (h / 2 + .008)), (r + .001, s * (h / 2 + .010)), (r - .003, s * (h / 2 + .004))], 56))
        q.append(torno(pele, [(0, s * (h / 2 + .0035)), (r * .6, s * (h / 2 + .0035)), (r - .004, s * (h / 2 + .003)), (r, s * (h / 2 - .002))], 56))
    for i in range(n_tens):
        a = (i + .5) / n_tens * TAU
        c, s = math.cos(a), math.sin(a)
        q.append(cil(aro, .0030, h * 1.02, ((r + .014) * c, (r + .014) * s, 0), n=8))
        for z in ((h * .22, -h * .22) if h > .2 else (0,)):
            q.append(caixa(aro, (.022, .012, min(.050, h * .4)), ((r + .008) * c, (r + .008) * s, z), (0, 0, math.degrees(a)), r=.004, seg=3))
        for z in (h / 2 - .004, -h / 2 + .004):
            q.append(caixa(aro, (.016, .012, .010), ((r + .010) * c, (r + .010) * s, z), (0, 0, math.degrees(a)), r=.003))
    for o in q:
        o.data.transform(M)
    p += q


def tripe(p, x, y, alto, abre=.22, m="cromo"):
    p.append(cil(m, .011, alto * .55, (x, y, alto * .275 + .06), n=18, b=.002))
    p.append(cil(m, .0075, alto * .5, (x, y, alto * .75), n=16))
    p.append(cil("preto", .016, .030, (x, y, alto * .55 + .04), n=18, b=.004))
    for i in range(3):
        a = i / 3 * TAU + .5
        q = (x + abre * math.cos(a), y + abre * math.sin(a))
        p.append(tubo(m, [(x, y, .26), (q[0], q[1], .012)], .0065, 8, False))
        p.append(tubo(m, [(x, y, .10), ((x + q[0]) / 2, (y + q[1]) / 2, .136)], .0045, 8, False))
        p.append(esf("borracha", .014, (*q, .012), n=12))


def prato(r, conc=.045):
    """Prato com sulcos, pivô no centro."""
    pf = [(0, conc * .95), (r * .06, conc * .93), (r * .13, conc * .72), (r * .19, conc * .46)]
    N = 34
    for i in range(N):
        t = i / (N - 1)
        pf.append((r * (.20 + .80 * t), conc * .42 * (1 - t) ** 1.2 + .0009 * (i % 2)))
    baixo = [(a, b - .0022) for a, b in reversed(pf)]
    return torno("bronze", pf + baixo, 72, ang=60)


def bateria():
    obs = []
    p = []
    # bumbo deitado, de frente para o público
    tambor(p, .285, .40, (0, 0, .30), (90, 0, 0), n_tens=10)
    for s in (1, -1):
        p.append(tubo("cromo", [(s * .27, -.10, .20), (s * .36, -.16, .012)], .009, 8, False))
    # tons, surdo e caixa
    tambor(p, .150, .19, (-.185, -.02, .735), (22, 6, 0), n_tens=6)
    tambor(p, .165, .21, (.185, -.02, .735), (22, -6, 0), n_tens=6)
    tambor(p, .205, .36, (.520, .29, .390), (4, -4, 0), n_tens=8)
    tambor(p, .175, .135, (-.330, .37, .600), (6, 4, 0), "cromo", n_tens=8)
    for s in (1, -1):
        p.append(tubo("cromo", [(s * .05, .0, .575), (s * .07, .02, .69), (s * .11, .02, .73)], .011, 10))
    for i in range(3):
        a = i / 3 * TAU + .4
        p.append(tubo("cromo", [(.52 + .222 * math.cos(a), .29 + .222 * math.sin(a), .50), (.52 + .235 * math.cos(a), .29 + .235 * math.sin(a), .012)], .006, 8, False))
        p.append(esf("borracha", .015, (.52 + .235 * math.cos(a), .29 + .235 * math.sin(a), .014), n=12))
    tripe(p, -.330, .37, .52, .20)
    # suportes de prato
    tripe(p, -.62, .02, 1.16)
    p.append(tubo("cromo", [(-.62, .02, 1.14), (-.50, .04, 1.27)], .0075, 8, False))
    tripe(p, .66, -.02, 1.20)
    p.append(tubo("cromo", [(.66, -.02, 1.18), (.54, .02, 1.31)], .0075, 8, False))
    tripe(p, -.63, .40, .84, .17)
    tripe(p, .86, .32, .98)
    p.append(tubo("cromo", [(.86, .32, .96), (.78, .33, 1.05)], .0075, 8, False))
    # banco
    p.append(cil("couro", .165, .070, (0, .78, .50), b=.022, seg=4))
    tripe(p, 0, .78, .46, .20)
    obs.append(fecha("bateria", p, .5))
    for n, r in (("prato_g", .245), ("prato_m", .215), ("prato_c", .175)):
        obs.append(fecha(n, [prato(r), cil("preto", .010, .020, (0, 0, .050), b=.004, n=14), cil("cromo", .006, .014, (0, 0, .064), b=.002, n=6)], .5))
    # baqueta: cabo na origem, ponta para -Y
    pf = [(.0, -.012), (.0075, -.008), (.0080, .05), (.0076, .24), (.0052, .345), (.0036, .362), (.0062, .372), (.0066, .382), (.0035, .392), (0, .394)]
    obs.append(fecha("baqueta", [torno("madeira_clara", pf, 14, (0, .09, 0), (90, 0, 0))], .3))
    return obs


def microfone():
    """Microfone clássico, tipo anos 50, no pedestal. Origem no chão."""
    p = [torno("ferro", [(0, .0), (.155, 0), (.160, .008), (.150, .020), (.060, .036), (.022, .050), (.016, .075), (0, .075)], 48)]
    p += [cil("cromo", .0125, .86, (0, 0, .48), n=20), cil("preto", .021, .085, (0, 0, .90), n=20, b=.006), cil("cromo", .0088, .52, (0, 0, 1.12), n=18), cil("cromo", .014, .030, (0, 0, 1.385), n=18, b=.004)]
    ped = fecha("pedestal", p, .4)
    q = [caixa("cromo", (.066, .058, .100), (0, 0, .058), r=.024, seg=6)]
    for i in range(7):
        q.append(caixa("preto", (.0040, .062, .076), ((i - 3) * .0082, 0, .062), r=.0015))
    q.append(caixa("cromo", (.070, .064, .009), (0, 0, .058), r=.004, seg=3))
    q.append(caixa("cromo", (.010, .066, .092), (0, 0, .060), r=.004, seg=3))
    q.append(cil("cromo", .010, .030, (0, 0, -.002), n=16, b=.002))
    mic = fecha("microfone", q, .2)
    return [ped, mic]


def caixas():
    """Gabinete 4x12 e cabeçote valvulado."""
    p = []
    L, A, P = .74, .74, .36
    p.append(caixa("couro", (L, P, A), (0, 0, A / 2), r=.018, seg=3))
    p.append(caixa("latao", (L - .055, .010, A - .055), (0, -P / 2 + .001, A / 2), r=.003))
    p.append(caixa("tela", (L - .072, .016, A - .072), (0, -P / 2 - .001, A / 2), r=.006))
    for sx in (1, -1):
        for sz in (1, -1):
            p.append(torno("tela", [(0, .004), (.10, .006), (.135, .012), (.142, .006), (.146, 0)], 40, (sx * .165, -P / 2 - .008, A / 2 + sz * .165), (90, 0, 0)))
            for sy in (1, -1):
                p.append(caixa("preto", (.050, .050, .050), (sx * (L / 2 - .018), sy * (P / 2 - .018), A / 2 + sz * (A / 2 - .018)), r=.010, seg=3))
        p.append(caixa("cromo", (.006, .16, .09), (sx * (L / 2 + .001), 0, A * .56), r=.002))
        p.append(caixa("preto", (.012, .12, .024), (sx * (L / 2 + .004), 0, A * .56), r=.006, seg=3))
    p.append(prisma("latao", suaviza([(-.05, -.008), (0, -.018), (.05, -.008), (.05, .008), (0, .018), (-.05, .008)], 4), .006, .002, 2, (-.255, -P / 2 - .011, A - .075)))
    gab = fecha("gabinete", p, .30)
    q = [caixa("couro", (.70, .24, .25), (0, 0, .135), r=.016, seg=3), caixa("tela", (.63, .012, .105), (0, -.118, .180), r=.004), caixa("latao", (.64, .014, .066), (0, -.117, .078), r=.004)]
    for i in range(9):
        q.append(cil("preto", .0125, .016, (-.245 + i * .053, -.130, .080), (90, 0, 0), .003, 20, .0105))
        q.append(caixa("cromo", (.002, .002, .010), (-.245 + i * .053, -.1385, .086), r=0))
    q.append(cil("led", .0075, .010, (.262, -.128, .080), (90, 0, 0), .002, 14))
    q.append(caixa("preto", (.24, .024, .010), (0, 0, .272), r=.004, seg=3))
    for x in (.115, -.115):
        q.append(caixa("cromo", (.022, .030, .016), (x, 0, .266), r=.004))
    for sx in (1, -1):
        for sy in (1, -1):
            q.append(cil("borracha", .018, .014, (sx * .29, sy * .085, .005), n=16, b=.003))
    cab = fecha("cabecote", q, .30)
    # retorno de palco
    r = [prisma("couro", [(-.17, 0), (.17, 0), (.17, .13), (.02, .30), (-.17, .30)], .52, .010, 2, rot=(0, 0, 90)), caixa("tela", (.46, .012, .205), (0, -.102, .222), (-41.4, 0, 0), r=.004)]
    return [gab, cab, fecha("retorno", r, .30)]


def atabaque():
    """Tambor da garça. Origem no chão."""
    p = []
    casco = [(.0, .020), (.098, .012), (.104, .02), (.112, .10), (.135, .26), (.158, .40), (.162, .47), (.150, .545), (.142, .555), (0, .555)]
    p.append(torno("madeira_clara", casco, 64))
    # aduelas
    for i in range(16):
        a = i / 16 * TAU
        p.append(tubo("ebano", [(r * 1.002 * math.cos(a), r * 1.002 * math.sin(a), z) for r, z in casco[2:8]], .0016, 6))
    for z, r in ((.10, .114), (.30, .1435)):
        p.append(torno("ferro", [(r, z - .012), (r + .004, z - .012), (r + .0045, z + .012), (r + .002, z + .012)], 64))
    # couro esticado e cordas em zigue-zague
    p.append(torno("pele_tambor", [(0, .562), (.11, .562), (.143, .559), (.153, .548), (.158, .520), (.160, .512)], 64))
    p.append(toro("corda_cru", .1615, .0065, (0, 0, .512), n=64))
    p.append(toro("corda_cru", .1575, .0052, (0, 0, .528), n=64))
    p.append(toro("corda_cru", .149, .0060, (0, 0, .335), n=64))
    zig = []
    for i in range(25):
        a = i / 24 * TAU
        zig.append(((.166 if i % 2 else .152) * math.cos(a), (.166 if i % 2 else .152) * math.sin(a), .508 if i % 2 else .338))
    p.append(tubo("corda_cru", zig, .0040, 8, False))
    amb = fecha("atabaque", p, .28)
    pf = [(0, -.01), (.009, -.004), (.0095, .16), (.0075, .27), (.0075, .285)]
    baq = [torno("madeira_clara", pf, 14, (0, .06, 0), (90, 0, 0)), esf("corda_cru", .026, (0, -.235, 0), (1, 1.15, 1), 20), toro("couro", .0095, .004, (0, -.20, 0), (90, 0, 0), 20, 8)]
    return [amb, fecha("macete", baq, .2)]


TODOS = {"guitarra": lambda: [guitarra()], "baixo": lambda: [baixo()], "violao": lambda: [violao()], "bateria": bateria, "microfone": microfone, "caixas": caixas, "atabaque": atabaque}

if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1:]
    limpa()
    obs = []
    for n in [a for a in args if a != "exporta"] or list(TODOS):
        obs += TODOS[n]()
        diz(n)
    if "exporta" in args:
        ao_vertices(obs, .12, 40)
        diz("ao")
        exporta_duro(obs, "instrumentos")
    else:
        for n, c in CORES_FOTO.items():
            if n in bpy.data.materials:
                b = bpy.data.materials[n].node_tree.nodes["Principled BSDF"]
                b.inputs["Base Color"].default_value = (*c, 1)
                b.inputs["Metallic"].default_value = 1 if n in ("cromo", "latao", "corda") else 0
                b.inputs["Roughness"].default_value = .3
        x = 0
        for o in obs:
            o.location.x = x - min(v[0] for v in o.bound_box)
            x += o.dimensions.x + .06
        bpy.context.view_layer.update()
        foto(obs, f"inst_{args[0]}.png", ((0, 0), (35, 18)), 900, modo="material")
