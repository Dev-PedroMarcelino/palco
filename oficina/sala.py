"""O quarto do toca-discos: aparelho, braço, luminária, caixas de som e miudezas da mesa. Tampo em z = 0, frente em -Y."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from duro import *

PRATO = (-.045, .0)
PIVO = (.165, .115, .150)


def ret(l, a, r=.02, n=6):
    """Retângulo de cantos redondos."""
    q = []
    for cx, cy, g in ((l / 2 - r, a / 2 - r, 0), (-l / 2 + r, a / 2 - r, 90), (-l / 2 + r, -a / 2 + r, 180), (l / 2 - r, -a / 2 + r, 270)):
        for i in range(n + 1):
            t = math.radians(g + 90 * i / n)
            q.append((cx + r * math.cos(t), cy + r * math.sin(t)))
    return q


def chapa(m, poli, h, z, r=.003):
    """Contorno (x, y) deitado, com altura h a partir de z."""
    return prisma(m, [(x, -y) for x, y in poli], h, r, 3, rot=(-90, 0, 0), loc=(0, 0, z + h / 2))


def toca_discos():
    p = [chapa("nogueira", ret(.460, .360, .022), .060, .024, .005), chapa("preto", ret(.452, .352, .020), .012, .083, .004), chapa("grafite", ret(.446, .346, .018), .004, .0945, .0015)]
    for x in (-.185, .185):
        for y in (-.135, .135):
            p += [cil("borracha", .026, .010, (x, y, .005), b=.003), cil("aluminio", .024, .016, (x, y, .017), b=.002), toro("borracha", .0242, .0012, (x, y, .014), n=40, k=6)]
    # poço do prato, botões e controles
    p += [toro("aluminio", .1590, .0014, (*PRATO, .0985), n=96, k=8), torno("preto", [(.156, .0990), (.1585, .0990), (.1585, .0970), (.156, .0970)], 96, (*PRATO, 0))]
    p += [cil("aluminio", .0165, .006, (-.200, -.146, .101), b=.0015, n=48), cil("preto", .0180, .002, (-.200, -.146, .0993), n=48), cil("led_verm", .0022, .001, (-.200, -.128, .0990), n=16)]
    for i in range(2):
        p += [caixa("aluminio", (.021, .011, .005), (-.160 + i * .026, -.152, .1005), r=.0014), cil("led_verde", .0014, .001, (-.160 + i * .026, -.1415, .0990), n=12)]
    # régua de velocidade
    p += [caixa("preto", (.026, .130, .0022), (.205, -.075, .0992), r=.0006), caixa("grafite", (.0035, .108, .0030), (.205, -.075, .0993), r=.0004), caixa("aluminio", (.019, .017, .0075), (.205, -.082, .1035), r=.0018), caixa("branco", (.018, .0010, .0006), (.205, -.082, .1075), r=0)]
    for i in range(11):
        p.append(caixa("branco", (.0060 if i % 5 == 0 else .0035, .0006, .0004), (.2125, -.127 + i * .0104, .1004), r=0))
    # luz do estroboscópio
    p += [cil("aluminio", .0085, .018, (-.186, -.108, .106), b=.0015, n=32), cil("led_quente", .0045, .003, (-.1805, -.1035, .1125), (0, 60, 40), n=20)]
    # base do braço
    x, y, _ = PIVO
    p += [cil("aluminio", .040, .007, (x, y, .1015), b=.0016, n=64), cil("grafite", .036, .004, (x, y, .1065), b=.001, n=64), cil("aluminio", .026, .012, (x, y, .113), b=.002, n=56), cil("preto", .014, .020, (x, y, .127), b=.0012, n=40)]
    for i in range(24):
        a = i / 24 * TAU
        p.append(caixa("branco", (.0007, .0035, .0003), (x + .0375 * math.cos(a), y + .0375 * math.sin(a), .1052), (0, 0, math.degrees(a) - 90), r=0))
    for lado in (-1, 1):
        p.append(caixa("aluminio", (.0050, .013, .030), (x + lado * .0175, y, .1465), r=.0022))
        p.append(cil("cromo", .0036, .006, (x + lado * .0205, y, .150), (0, 90, 0), b=.0008, n=20))
    p.append(caixa("aluminio", (.040, .013, .005), (x, y, .1335), r=.002))
    # descanso do braço
    p += [cil("aluminio", .0050, .040, (.1665, -.020, .117), b=.001, n=24), caixa("preto", (.014, .009, .005), (.1665, -.020, .139), r=.0014), caixa("preto", (.0032, .009, .011), (.1605, -.020, .1445), r=.0012), caixa("preto", (.0032, .009, .011), (.1725, -.020, .1445), r=.0012)]
    # alavanca que levanta a agulha e cabos
    p += [cil("cromo", .0022, .040, (.202, .098, .118), (24, 0, 0), n=14), esf("preto", .0042, (.202, .0895, .137), n=16)]
    p.append(cil("aluminio", .0135, .012, (.2045, .150, .104), b=.0016, n=40))
    # dobradiças da tampa
    for x in (-.15, .13):
        p.append(caixa("preto", (.040, .012, .030), (x, .184, .088), r=.002))
    return fecha("toca_discos", p, .42)


def prato():
    perf = [(.004, .0980), (.150, .0980), (.1525, .1000), (.1525, .1060), (.1512, .1066), (.1512, .1086), (.1525, .1092), (.1525, .1200), (.1515, .1262), (.1490, .1276), (.146, .1270), (.004, .1270)]
    p = [torno("aluminio", perf, 160, ang=25)]
    # pontos do estroboscópio na borda, em três fileiras
    for f, (n, z, t) in enumerate(((150, .1130, .0020), (120, .1160, .0024), (96, .1030, .0024))):
        for i in range(n):
            a = i / n * TAU
            p.append(caixa("cromo", (t * .9, .0008, t * .8), (.1527 * math.cos(a), .1527 * math.sin(a), z), (0, 0, math.degrees(a) + 90), r=0))
    p.append(cil("feltro_mat", .1465, .0028, (0, 0, .1284), n=128, b=.0008))
    p.append(cil("cromo", .0036, .022, (0, 0, .136), b=.0012, n=24))
    p.append(esf("cromo", .0036, (0, 0, .147), n=20))
    o = fecha("prato", p, .42)
    return o


def braco():
    """Pivô na origem, agulha para -Y a 0,255 m."""
    S = [(0, .012, 0), (0, -.030, 0), (-.001, -.075, 0), (.010, -.115, -.001), (.021, -.150, -.002), (.017, -.185, -.004), (.004, -.212, -.006)]
    p = [tubo("aluminio", S, .0046, 14, passos=5), cil("cromo", .0066, .016, (0, -.034, 0), (90, 0, 0), b=.001, n=28), caixa("aluminio", (.026, .015, .013), (0, 0, 0), r=.0030, seg=3), cil("preto", .0060, .030, (0, .028, 0), (90, 0, 0), b=.0008, n=24)]
    p += [cil("aluminio", .0165, .026, (0, .046, 0), (90, 0, 0), b=.0024, n=56), cil("preto", .0168, .0050, (0, .0320, 0), (90, 0, 0), b=.0006, n=56), toro("preto", .0162, .0009, (0, .044, 0), (90, 0, 0), n=56, k=6), toro("preto", .0162, .0009, (0, .050, 0), (90, 0, 0), n=56, k=6)]
    ang = math.degrees(math.atan2(-.013, -.027)) + 180  # direção do fim do tubo
    d = np.array([-.42, -.907, 0])
    b = np.array([.004, -.212, -.006])
    g = math.degrees(math.atan2(d[0], -d[1]))
    p += [cil("cromo", .0060, .012, tuple(b + d * .004), (90, 0, g), b=.0008, n=28)]
    c = b + d * .026
    p += [caixa("preto", (.0165, .030, .0024), tuple(c + [0, 0, .001]), (0, 0, g), r=.0008), caixa("preto", (.0020, .030, .0052), tuple(c + [.0072, -.0033, -.001]), (0, 0, g), r=.0006)]
    p += [tubo("cromo", [tuple(c + [.009, -.006, .001]), tuple(c + [.018, -.012, .003]), tuple(c + [.026, -.013, .008])], .0011, 8)]
    q = c + d * .004
    p += [caixa("cartucho", (.0140, .0200, .0100), tuple(q + [0, 0, -.0055]), (0, 0, g), r=.0012), caixa("branco", (.0110, .0060, .0045), tuple(q + d * .0110 + [0, 0, -.0078]), (0, 0, g), r=.0008)]
    p += [cil("cromo", .0005, .008, tuple(q + d * .0125 + [0, 0, -.0118]), (58, 0, g), n=8), cil("cromo", .0006, .0040, tuple(q + d * .0150 + [0, 0, -.0142]), n=8, r2=.0001)]
    for i, m in enumerate(("led_verm", "branco", "led_verde", "cobre")):
        k = b + d * (.012) + np.array([(i - 1.5) * .0026, 0, -.0032])
        p.append(tubo(m, [tuple(k), tuple(k + d * .005 + [0, 0, .0014]), tuple(k + d * .010 + [0, 0, -.001])], .00045, 6))
    return fecha("braco", p, .42)


def luminaria():
    base = [(0, 0), (.070, 0), (.074, .003), (.074, .009), (.070, .013), (.030, .019), (.013, .034), (.0085, .060), (.0080, .240), (.010, .252), (.016, .258), (.016, .268), (0, .268)]
    cup = [(.012, .262), (.060, .258), (.098, .246), (.120, .228), (.128, .206), (.1285, .200), (.1255, .200), (.1235, .206), (.115, .224), (.094, .240), (.058, .251), (.012, .254)]
    topo = [(0, .336), (.030, .333), (.062, .320), (.092, .296), (.115, .262), (.126, .228), (.1285, .204), (.1262, .204), (.1235, .228), (.1125, .260), (.090, .292), (.060, .315), (.028, .328), (0, .3305)]
    p = [torno("latao", base, 72), torno("abajur", topo, 96, ang=60), toro("latao", .1278, .0016, (0, 0, .2025), n=96, k=8), torno("latao", [(0, .334), (.006, .334), (.0085, .339), (.006, .346), (0, .348)], 28)]
    p.append(esf("lampada", .026, (0, 0, .272), n=28))
    p.append(tubo("borracha", [(0, .072, .004), (.02, .14, .004), (-.03, .22, .004), (.02, .34, .003)], .0024, 8))
    return fecha("luminaria", p, .3)


def caneca():
    perf = [(0, .004), (.031, .004), (.034, 0), (.037, .001), (.0395, .006), (.0405, .020), (.0405, .088), (.0398, .0915), (.0380, .0920), (.0370, .0895), (.0368, .020), (.033, .010), (0, .009)]
    p = [torno("louca", perf, 72), cil("cafe", .0369, .0006, (0, 0, .0755), n=56), toro("cafe", .0366, .0008, (0, 0, .0757), n=56, k=6)]
    p.append(tubo("louca", [(.038, 0, .074), (.060, 0, .079), (.071, 0, .058), (.066, 0, .032), (.050, 0, .021), (.038, 0, .026)], [.0052, .0056, .0056, .0056, .0054, .0052], 12, passos=8))
    return fecha("caneca", p, .2)


def vaso():
    perf = [(0, .004), (.050, .004), (.054, 0), (.058, .002), (.074, .098), (.080, .100), (.083, .104), (.084, .126), (.081, .130), (.077, .129), (.075, .124), (.074, .108), (0, .108)]
    p = [torno("barro", perf, 72), cil("terra", .0742, .004, (0, 0, .112), n=48), torno("barro", [(0, .002), (.074, .002), (.080, .005), (.084, .016), (.081, .017), (.076, .007), (0, .006)], 64, (0, 0, -.002))]
    g = np.random.default_rng(3)
    for _ in range(46):
        a, q = g.uniform(0, TAU), .070 * math.sqrt(g.random())
        p.append(esf("terra", g.uniform(.0022, .0062), (q * math.cos(a), q * math.sin(a), .114), (1, 1, .7), 8))
    return fecha("vaso", p, .3)


def caixa_som():
    L, P, A = .170, .200, .285
    p = [caixa("nogueira", (L, P, A), (0, 0, A / 2 + .008), r=.006, seg=3), caixa("preto", (L - .014, .006, A - .014), (0, -P / 2 - .0012, A / 2 + .008), r=.0024)]
    for x in (-.06, .06):
        for y in (-.075, .075):
            p.append(cil("borracha", .010, .008, (x, y, .004), b=.0015, n=20))
    f = -P / 2 - .0045
    w, t = .100, .222
    p += [torno("aluminio", [(.0560, 0), (.0660, 0), (.0672, .0020), (.0660, .0046), (.0600, .0050), (.0560, .0030)], 80, (0, f, w), (90, 0, 0)), torno("borracha", [(.0460, .0010), (.0500, .0058), (.0535, .0068), (.0570, .0030)], 80, (0, f, w), (90, 0, 0), 60)]
    for i in range(6):
        a = i / 6 * TAU + .3
        p.append(cil("cromo", .0028, .003, (.0625 * math.cos(a), f - .005, w + .0625 * math.sin(a)), (90, 0, 0), b=.0006, n=12))
    p += [torno("aluminio", [(.0165, .0005), (.0230, .0012), (.0350, .0044), (.0362, .0034), (.0362, 0), (.0165, 0)], 64, (0, f, t), (90, 0, 0)), torno("borracha", [(.0125, .0010), (.0150, .0034), (.0172, .0012)], 48, (0, f, t), (90, 0, 0), 60), esf("tweeter", .0132, (0, f + .0010, t), (1, .52, 1), 32)]
    p += [caixa("latao", (.030, .0008, .008), (0, f - .0002, .024), r=.0003)]
    corpo = fecha("caixa_som", p, .42)
    c = [torno("cone", [(.0165, -.0150), (.0300, -.0075), (.0470, .0012)], 72, (0, 0, 0), (90, 0, 0), 60), torno("cone", [(0, -.0045), (.0080, -.0056), (.0140, -.0090), (.0178, -.0142)], 48, (0, 0, 0), (90, 0, 0), 60)]
    return [corpo, fecha("cone_som", c, .2)]


def fone():
    """Deitado na mesa, conchas para cima."""
    p = []
    arco_ = [(.078 * math.cos(math.radians(a)), .095 * math.sin(math.radians(a)) + .02, .020 + .010 * math.sin(math.radians(a))) for a in range(-8, 189, 14)]
    p += [tubo("couro", arco_, .0088, 12), tubo("aluminio", [(x * 1.13, y * 1.06 - .002, z) for x, y, z in arco_], .0022, 8)]
    for s in (1, -1):
        c = np.array([s * .082, -.012, .024])
        r = (0, 90 * s - 14 * s, 0)
        p += [cil("grafite", .040, .016, tuple(c + [s * .007, 0, 0]), r, b=.0060, n=56, seg=4), toro("couro", .0290, .0122, tuple(c - [s * .010, 0, 0]), r, n=48, k=14), cil("tecido", .0250, .004, tuple(c - [s * .006, 0, 0]), r, n=36), torno("aluminio", [(0, .0150), (.0180, .0152), (.0200, .0140), (.0200, .0120)], 48, tuple(c), (0, (90 - 14) * s, 0))]
    p.append(tubo("borracha", [(-.082, -.045, .008), (-.09, -.09, .004), (-.03, -.13, .004), (.05, -.12, .004), (.12, -.17, .004), (.21, -.14, .004), (.30, -.18, .004)], .0020, 8, passos=10))
    return fecha("fone", p, .25)


def engradado():
    """Caixote de feira, para os discos recentes."""
    L, P, A, e = .375, .300, .235, .011
    p = []
    for y in (-P / 2, P / 2):
        for i in range(3):
            p.append(caixa("tabuas", (L, e, .066), (0, y, .036 + i * .076), (0, 0, (i - 1) * .3), r=.0018))
    for x in (-L / 2 + .012, L / 2 - .012):
        for i in range(3):
            p.append(caixa("tabuas", (e, P, .066), (x, 0, .036 + i * .076), (0, 0, (1 - i) * .3), r=.0018))
        for y in (-P / 2 + .018, P / 2 - .018):
            p.append(caixa("tabuas", (.022, .022, A), (x - math.copysign(.014, x), y, A / 2), r=.0015))
            for i in range(3):
                for k in (-.018, .018):
                    p.append(cil("ferro", .0026, .0016, (x, math.copysign(P / 2 + e / 2, y), .036 + i * .076 + k), (90, 0, 0), n=10))
    for i in range(4):
        p.append(caixa("tabuas", (L - .03, .064, .008), (0, -.108 + i * .072, .006), r=.0015))
    return fecha("engradado", p, .5)


def suporte():
    """Cavalete baixo onde a capa do disco descansa, inclinada para trás."""
    p = [caixa("nogueira", (.250, .070, .016), (0, .010, .008), r=.0040, seg=3), caixa("nogueira", (.250, .012, .014), (0, -.017, .021), r=.0035, seg=3)]
    for x in (-.075, .075):
        p.append(caixa("nogueira", (.014, .012, .190), (x, .052, .100), (-14, 0, 0), r=.0035, seg=3))
    p.append(caixa("latao", (.050, .0010, .0075), (0, -.0232, .0215), r=.0003))
    return fecha("suporte", p, .4)


def mesa():
    p = [chapa("nogueira", ret(2.60, .80, .012), .036, -.036, .005)]
    p += [caixa("nogueira", (2.40, .70, .090), (0, .02, -.085), r=.003)]
    return fecha("mesa", p, .75)


def janela():
    """Vão da janela com caixilho e peitoril. Frente em -Y, vidro no plano y = 0,02."""
    L, A = 1.10, 1.24
    p = []
    for s in (-1, 1):
        p += [caixa("pintado", (.070, .050, A + .14), (s * (L / 2 + .035), -.004, A / 2), r=.006), caixa("pintado", (.030, .090, A), (s * (L / 2 - .004), .030, A / 2), r=.003), caixa("pintado", (.034, .028, A), (s * (L / 2 - .030), .026, A / 2), r=.004)]
    p += [caixa("pintado", (L + .20, .060, .080), (0, -.008, A + .040), r=.006), caixa("pintado", (L + .24, .130, .030), (0, -.040, -.015), r=.007), caixa("pintado", (L + .16, .030, .070), (0, -.002, -.062), r=.005)]
    p += [caixa("pintado", (.040, .034, A), (0, .026, A / 2), r=.005)]
    for z in (.020, A * .5, A - .020):
        p.append(caixa("pintado", (L, .030, .036 if .1 < z < A - .1 else .044), (0, .026, z), r=.004))
    p += [caixa("latao", (.012, .018, .070), (.0, .002, A * .5), r=.003), cil("latao", .0085, .012, (0, -.004, A * .5), (90, 0, 0), b=.002, n=20)]
    return fecha("janela", p, .6)


def livros():
    g = np.random.default_rng(12)
    p, x = [], 0
    for i in range(9):
        e, a, f = g.uniform(.014, .036), g.uniform(.17, .235), g.uniform(.12, .155)
        t = -9 if i == 8 else 0
        m = f"livro_{i % 4}"
        cx = x + e / 2 + (.016 if t else 0)
        p += [caixa(m, (e, .0026, a), (cx, -f / 2, a / 2), (0, t, 0), r=.0011), caixa(m, (.0024, f, a), (cx - e / 2 + .0012, 0, a / 2), (0, t, 0), r=.0008), caixa(m, (.0024, f, a), (cx + e / 2 - .0012, 0, a / 2), (0, t, 0), r=.0008), caixa("papel", (e - .005, f - .008, a - .008), (cx, .001, a / 2), (0, t, 0), r=.0006)]
        for z in (.12, .84):
            p.append(caixa("latao", (e * .82, .0006, .0022), (cx, -f / 2 - .0014, a * z), (0, t, 0), r=0))
        x += e + .0012
    return fecha("livros", p, .25)


def vela_pote():
    p = [torno("vidro", [(0, .003), (.034, .003), (.038, .006), (.038, .082), (.0365, .084), (.0350, .082), (.0350, .008), (0, .007)], 56), cil("cera", .0345, .046, (0, 0, .031), b=.001, n=48), cil("preto", .0009, .010, (0, 0, .058), n=8)]
    return fecha("vela_pote", p, .2)


def escova():
    p = [caixa("nogueira", (.105, .022, .018), (0, 0, .020), r=.0070, seg=4), caixa("feltro_mat", (.100, .017, .010), (0, 0, .006), r=.002), caixa("latao", (.030, .0002, .006), (0, -.0112, .021), r=0)]
    return fecha("escova", p, .2)


TUDO = [toca_discos, prato, braco, luminaria, caneca, vaso, caixa_som, fone, engradado, suporte, mesa, janela, livros, vela_pote, escova]

if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1:]
    limpa()
    quais = [a for a in args if a != "exporta"]
    obs = []
    for f in TUDO:
        if quais and f.__name__ not in quais:
            continue
        o = f()
        obs += o if isinstance(o, list) else [o]
    diz("sala", sum(len(o.data.polygons) for o in obs), "faces")
    if "exporta" in args:
        for i, o in enumerate(obs):  # longe uns dos outros, para a oclusão não misturar
            o.location.x = i * 4
        bpy.context.view_layer.update()
        ao_vertices(obs, .12, 32)
        for o in obs:
            o.location.x = 0
        exporta_duro(obs, "sala")
    elif quais == ["toca_discos", "prato", "braco"]:
        obs[1].location = (*PRATO, 0)
        obs[2].location, obs[2].rotation_euler.z = PIVO, -math.radians(30)
        bpy.context.view_layer.update()
        foto(obs, "sala_toca.png", ((0, 35), (35, 20), (-20, 70), (90, 8)), 900)
    else:
        x = 0
        for o in obs:
            o.location.x = x - min(v[0] for v in o.bound_box)
            x += o.dimensions.x + .06
        bpy.context.view_layer.update()
        foto(obs, "sala.png", ((0, 12), (25, 30)), 1300)
