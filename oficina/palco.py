"""Peças dos quatro lugares onde a banda toca: estrutura do palco, cripta, cemitério e afins."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from duro import *
from sdf import *

rnd = np.random.default_rng(11)


def trelica():
    p, s = [], .15
    for y in (s, -s):
        for z in (s, -s):
            p.append(cil("cromo", .0215, 1.0, (0, y, z), (0, 90, 0), n=12))
    for i in range(4):
        x0, x1 = -.5 + i * .25, -.5 + (i + 1) * .25
        f = 1 if i % 2 else -1
        for a in (s, -s):
            p.append(tubo("cromo", [(x0, a, f * s), (x1, a, -f * s)], .0095, 6, False))
            p.append(tubo("cromo", [(x0, f * s, a), (x1, -f * s, a)], .0095, 6, False))
    for x in (-.488, .488):
        p.append(caixa("cromo", (.020, .37, .045), (x, 0, s), r=.003))
        p.append(caixa("cromo", (.020, .37, .045), (x, 0, -s), r=.003))
    return fecha("trelica", p, .5)


def refletor():
    b = [caixa("preto", (.24, .20, .085), (0, 0, -.045), r=.014, seg=3), cil("preto", .062, .03, (0, 0, -.10), n=28, b=.005)]
    for s in (1, -1):
        b.append(prisma("preto", suaviza([(-.045, -.10), (.045, -.10), (.055, -.30), (.030, -.375), (-.030, -.375), (-.055, -.30)], 4), .030, .006, 2, (s * .135, 0, 0), (0, 0, 90)))
        b.append(caixa("cromo", (.02, .05, .05), (s * .10, 0, .02), r=.006))
    base = fecha("refletor_base", b, .4)
    c = [torno("preto", [(0, .135), (.060, .130), (.088, .095), (.096, .02), (.100, -.09), (.112, -.135), (.112, -.165), (.100, -.165), (.098, -.140), (0, -.138)], 40), torno("lente", [(0, -.150), (.05, -.148), (.098, -.138)], 40)]
    for i in range(12):
        a = i / 12 * TAU
        c.append(caixa("preto", (.012, .006, .12), (.099 * math.cos(a), .099 * math.sin(a), .03), (0, 0, math.degrees(a)), r=.002))
    return [base, fecha("refletor_cabeca", c, .4)]


def telao(nome, L, A):
    """Painel de LED: moldura, traseira e correntes. A tela em si é desenhada pelo app, em Y = -0.045."""
    p = [caixa("preto", (L + .05, .05, A + .05), (0, .02, 0), r=.008)]
    for s in (1, -1):
        p.append(caixa("ferro", (L + .13, .10, .065), (0, 0, s * (A / 2 + .032)), r=.010, seg=3))
        p.append(caixa("ferro", (.065, .10, A + .13), (s * (L / 2 + .032), 0, 0), r=.010, seg=3))
        for z in (1, -1):
            p.append(prisma("ferro", [(-.11, 0), (0, .11), (.11, 0), (0, -.11)], .125, .012, 2, (s * (L / 2 + .032), 0, z * (A / 2 + .032))))
            p.append(torno("cromo", [(0, .020), (.016, .016), (.022, 0)], 16, (s * (L / 2 + .032), -.0625, z * (A / 2 + .032)), (90, 0, 0)))
        n = int(L / .3)
    for i in range(n):
        for s in (1, -1):
            p.append(torno("cromo", [(0, .010), (.009, .008), (.013, 0)], 12, (-L / 2 + (i + .5) * L / n, -.05, s * (A / 2 + .032)), (90, 0, 0)))
    return fecha(nome, p, .5)


def corrente():
    """Um metro de corrente."""
    p = []
    N = 14
    for i in range(N):
        z = -i / N - .5 / N
        o = toro("ferro", .024, .0068, n=18, k=7)
        o.data.transform(Matrix.Translation((0, 0, z)) @ Matrix.Rotation(math.pi / 2 * (i % 2), 4, "Z") @ Matrix.Rotation(math.pi / 2, 4, "X") @ Matrix.Diagonal((.82, 1.62, 1, 1)))
        p.append(o)
    return fecha("corrente", p, .3)


def coluna():
    p = []
    oit = lambda r, z0, z1, b=.02: caixa("pedra", (r * 2, r * 2, z1 - z0), (0, 0, (z0 + z1) / 2), r=min(b, (z1 - z0) / 3), seg=2)
    p += [oit(.40, 0, .22, .03), oit(.34, .22, .34, .03)]
    p.append(torno("rocha", [(0, .34), (.33, .34), (.345, .38), (.33, .42), (.27, .45), (.255, .50), (.24, .53)], 40))
    p.append(cil("rocha", .19, 3.0, (0, 0, 2.0), n=28))
    for i in range(8):
        a = i / 8 * TAU
        r = .072 if i % 2 == 0 else .05
        p.append(cil("rocha", r, 2.95, (.195 * math.cos(a), .195 * math.sin(a), 2.0), n=16))
        p.append(toro("rocha", r * 1.15, .022, (.195 * math.cos(a), .195 * math.sin(a), .55), n=20, k=8))
    p.append(torno("rocha", [(.24, 3.40), (.29, 3.44), (.27, 3.48), (.27, 3.52), (.31, 3.62), (.38, 3.74), (.42, 3.78), (.42, 3.84), (.36, 3.86)], 40))
    # folhas do capitel
    for i in range(12):
        a = i / 12 * TAU
        o = objeto("folha", *folha_pedra())
        poe(o, "rocha")
        o.data.transform(Matrix.Rotation(a, 4, "Z") @ Matrix.Translation((.285, 0, 3.50)))
        p.append(o)
    p.append(oit(.43, 3.84, 3.98, .025))
    return fecha("coluna", p, 1.6)


def folha_pedra():
    pts, fs = [], []
    n = 6
    for i in range(n + 1):
        t = i / n
        w = .062 * math.sin(min(1, t * 1.25 + .15) * math.pi) + .004
        x, z = .10 * t**2.2 + (.03 * max(0, t - .8) * 5), .25 * t - .10 * max(0, t - .75) * 2
        pts += [(x - .012, -w, z), (x + .022, 0, z + .006), (x - .012, w, z)]
    for i in range(n):
        a = i * 3
        for k in (0, 1):
            fs += [(a + k, a + k + 1, a + k + 4, a + k + 3), (a + k + 3, a + k + 4, a + k + 1, a + k)][:1]
    return pts, fs


def arco():
    """Arco ogival de 3 m de vão, apoiado em z = 0."""
    V, n = 1.5, 22
    R = V * 1.62
    cx = R - V
    top = math.sqrt(R * R - cx * cx)

    def lado(r):
        a1 = math.acos(cx / r)
        return [(-cx + r * math.cos(a), r * math.sin(a)) for a in np.linspace(0, a1, n)]
    p = []
    for r0, r1, e in ((R - .02, R + .30, .42), (R - .11, R - .02, .24)):
        d, f = lado(r0), lado(r1)
        cont = d + [(-x, z) for x, z in reversed(d[:-1])] + [(-x, z) for x, z in f] + [(x, z) for x, z in reversed(f[:-1])]
        p.append(prisma("pedra", cont, e, .018, 2))
    for r, y, g in ((R + .02, -.215, .034), (R + .16, -.225, .045), (R + .28, -.215, .030), (R - .10, -.125, .024)):
        for s in (1, -1):
            p.append(tubo("rocha", [(s * x, y, z) for x, z in lado(r)], g, 10, False))
    # fecho com caveira fica por conta do app
    p.append(caixa("rocha", (.24, .54, .36), (0, 0, top + .16), r=.03, seg=3))
    return fecha("arco", p, 1.6)


def rosacea():
    p = [toro("rocha", 1.0, .085, rot=(90, 0, 0), n=72, k=12), toro("rocha", 1.13, .05, rot=(90, 0, 0), n=72), toro("rocha", .30, .042, rot=(90, 0, 0), n=40)]
    for i in range(12):
        a = i / 12 * TAU
        c, s = math.cos(a), math.sin(a)
        p.append(tubo("rocha", [(.30 * c, 0, .30 * s), (.72 * c, 0, .72 * s)], .026, 8, False))
        b = a + TAU / 24
        p.append(toro("rocha", .175, .026, (.815 * math.cos(b), 0, .815 * math.sin(b)), (90, 0, 0), 28, 8))
        p.append(esf("rocha", .045, (.72 * c, 0, .72 * s), n=12))
    return fecha("rosacea", p, 1.0)


def lapides():
    obs = []
    arred = [(-.30, 0), (.30, 0), (.30, .55)] + [(.30 * math.cos(a), .55 + .30 * math.sin(a)) for a in np.linspace(.12, math.pi - .12, 14)] + [(-.30, .55)]
    dentro = [(x * .78, .10 + z * .84) for x, z in arred]
    p = [prisma("rocha", arred, .15, .016, 3), caixa("rocha", (.78, .34, .16), (0, 0, .02), r=.022), prisma("rocha", dentro, .012, .004, 1, (0, -.079, 0))]
    p += [caixa("rocha", (.045, .03, .26), (0, -.085, .52), r=.006), caixa("rocha", (.17, .03, .045), (0, -.085, .57), r=.006)]
    for i in range(3):
        p.append(caixa("ebano", (.30 - i * .05, .004, .014), (0, -.0865, .32 - i * .05), r=0))
    obs.append(fecha("lapide_a", p, .9))
    ogiva = [(-.26, 0), (.26, 0), (.27, .62), (.20, .84), (0, 1.04), (-.20, .84), (-.27, .62)]
    p = [prisma("rocha", ogiva, .16, .02, 3), caixa("rocha", (.72, .36, .14), (0, 0, .02), r=.02), caixa("rocha", (.62, .28, .08), (0, 0, .12), r=.015), prisma("ebano", [(-.012, -.10), (.012, -.10), (.012, .10), (-.012, .10)], .004, .0008, 1, (0, -.082, .62)), prisma("ebano", [(-.06, -.010), (.06, -.010), (.06, .010), (-.06, .010)], .004, .0008, 1, (0, -.082, .65))]
    for i in range(3):
        p.append(caixa("ebano", (.28 - i * .06, .004, .013), (0, -.082, .42 - i * .05), r=0))
    obs.append(fecha("lapide_b", p, .9))
    # cruz celta
    p = [prisma("rocha", [(-.085, 0), (.085, 0), (.075, .70), (.27, .69), (.27, .86), (.072, .85), (.085, 1.16), (-.085, 1.16), (-.072, .85), (-.27, .86), (-.27, .69), (-.075, .70)], .13, .014, 3), toro("rocha", .195, .034, (0, 0, .775), (90, 0, 0), 40, 10)]
    p += [caixa("rocha", (.52, .36, .16), (0, 0, .04), r=.022), caixa("rocha", (.38, .27, .14), (0, 0, .17), r=.02), esf("rocha", .055, (0, -.06, .775), (1, .6, 1), 16)]
    obs.append(fecha("cruz", p, .9))
    return obs


def grade():
    """Um módulo de 1,2 m de grade de ferro com lanças."""
    p = [caixa("ferro", (1.2, .028, .035), (0, 0, z), r=.004) for z in (.16, 1.02)]
    p += [caixa("rocha", (1.2, .20, .14), (0, 0, .04), r=.02)]
    for i in range(8):
        x = -.525 + i * .15
        h = 1.22 if i % 2 else 1.32
        p.append(cil("ferro", .0095, h, (x, 0, h / 2), n=8))
        p.append(torno("ferro", [(.0, h + .13), (.006, h + .09), (.026, h + .035), (.012, h + .005), (.018, h - .01), (.0, h - .02)], 8, (x, 0, 0)))
    for i in range(4):
        x = -.45 + i * .30
        p.append(toro("ferro", .058, .0065, (x, 0, .90), (90, 0, 0), 20, 6))
    return fecha("grade", p, .6)


def caixao():
    c = [(-.20, -.02), (.20, -.02), (.31, 1.38), (.19, 1.92), (-.19, 1.92), (-.31, 1.38)]
    d = [(x * .88, .05 + z * .955) for x, z in c]
    p = [prisma("madeira_escura", c, .30, .012, 2, furos=[d]), prisma("madeira_escura", c, .03, .008, 2, (0, .15, 0)), prisma("cetim", d, .05, .02, 3, (0, .11, 0))]
    # estofado em losangos
    for j in range(9):
        for i in range(3):
            x, z = (i - 1 + .5 * (j % 2)) * .17, .20 + j * .20
            if abs(x) + .10 < .88 * (.20 + .11 * min(1, z / 1.38) if z < 1.38 else .31 - .12 * (z - 1.38) / .54):
                p.append(esf("cetim", .095, (x, .085, z), (1, .28, 1.1), 14))
    cx = fecha("caixao", p, .5)
    q = [prisma("madeira_escura", c, .06, .014, 3), prisma("madeira_escura", [(x * .72, .20 + z * .78) for x, z in c], .03, .010, 2, (0, -.035, 0)), caixa("latao", (.030, .02, .62), (0, -.055, 1.16), r=.005), caixa("latao", (.24, .02, .030), (0, -.055, 1.28), r=.005)]
    for s in (1, -1):
        for z in (.45, 1.10):
            q.append(tubo("latao", [(s * (.24 + .05 * z), -.02, z - .09), (s * (.30 + .05 * z), -.05, z - .06), (s * (.30 + .05 * z), -.05, z + .06), (s * (.24 + .05 * z), -.02, z + .09)], .008, 8))
    return [cx, fecha("tampa", q, .5)]


def velas():
    obs = []
    for n, (r, h) in enumerate(((.034, .17), (.028, .26), (.042, .10))):
        pf = [(0, 0), (r * 1.18, 0), (r * 1.1, .012), (r, .03), (r * .98, h * .9), (r * 1.02, h), (r * .86, h + .004), (r * .60, h - .010), (0, h - .012)]
        p = [torno("cera", pf, 24)]
        for i in range(7):
            a = rnd.random() * TAU
            c = h * (.35 + .5 * rnd.random())
            p.append(tubo("cera", [(r * .98 * math.cos(a), r * .98 * math.sin(a), h - .002), (r * 1.06 * math.cos(a), r * 1.06 * math.sin(a), h - .02), (r * 1.05 * math.cos(a), r * 1.05 * math.sin(a), h - c)], [.0045, .0055, .0075], 7))
        p.append(tubo("ebano", [(0, 0, h - .012), (.001, 0, h + .006), (.004, .001, h + .016)], .0016, 5))
        obs.append(fecha(f"vela_{n}", p, .2))
    # candelabro de chão, cinco braços
    p = [torno("ferro", [(0, 0), (.17, 0), (.175, .012), (.12, .03), (.05, .05), (.030, .09), (.018, .14), (.016, .55), (.030, .58), (.030, .62), (.016, .66), (.014, 1.10), (.032, 1.13), (.020, 1.17), (0, 1.17)], 32)]
    for i in range(5):
        x = (i - 2) * .155
        z = 1.34 - .055 * abs(i - 2)
        if i != 2:
            s = math.copysign(1, x)
            p.append(tubo("ferro", [(0, 0, 1.0), (x * .55, 0, .93 + .02 * abs(i - 2)), (x * 1.05, 0, 1.04), (x, 0, z - .03)], .0095, 8))
            p.append(tubo("ferro", [(x * .30, 0, .965), (x * .42, 0, 1.06), (x * .62, 0, 1.05), (x * .56, 0, .99)], .006, 6))
        else:
            p.append(cil("ferro", .012, .20, (0, 0, 1.25), n=10))
        p.append(torno("ferro", [(0, z - .03), (.020, z - .03), (.050, z - .010), (.054, z), (.046, z - .003), (0, z - .012)], 20, (x, 0, 0)))
        for k in range(3):
            pass
    obs.append(fecha("candelabro", p, .4))
    return obs


def arvore(nome, semente, alto=3.6, grosso=.17, folhas=False):
    """Árvore torta, sem folhas. Galhos por recursão; tronco fundido pelo OpenVDB."""
    g = np.random.default_rng(semente)
    segs = []

    def galho(p, d, r, l, n):
        pts, rs = [p], [r]
        k = 6 if n else 9
        for i in range(k):
            d = d + g.normal(0, .20 if n else .13, 3) + np.array([0, 0, .10 if n < 2 else -.02])
            d = d / np.linalg.norm(d)
            p = p + d * l / k
            r2 = r * (1 - .62 * (i + 1) / k)
            pts.append(p)
            rs.append(r2)
            if n < 4 and i >= (2 if n == 0 else 1) and g.random() < (.85 if n < 2 else .62):
                e = np.cross(d, g.normal(0, 1, 3))
                e /= np.linalg.norm(e)
                q = d * .55 + e * .95
                galho(p, q / np.linalg.norm(q), r2 * .66, l * (.42 + .22 * g.random()), n + 1)
        segs.append((pts, rs))
    galho(np.array([0, 0, -.05]), np.array([.05, 0, 1.]), grosso, alto * .72, 0)
    grossos = [s for s in segs if s[1][0] > .028]
    finos = [s for s in segs if s[1][0] <= .028]
    P = np.vstack([s[0] for s in grossos])
    lo, hi = P.min(0) - .22, P.max(0) + .12
    lo[2] = -.10

    @escultura(tuple(lo), tuple(hi), .017)
    def tronco(c):
        for pts, rs in grossos:
            c.soma(c.linha(pts, rs), .025)
        for i in range(6):
            a = i / 6 * TAU + .4
            c.soma(c.curva([(0, 0, .42), (.17 * math.cos(a), .17 * math.sin(a), .12), (.42 * math.cos(a + .2), .42 * math.sin(a + .2), -.05)], [.11, .075, .03]), .05)
        ang = np.arctan2(c.y, c.x)
        c.d = c.d + F(.010) * np.sin(ang * 9 + c.z * 4 + 2 * np.sin(c.z * 5))
        c.ruido(6, .022, semente, 3)
    t = reduz(do_campo("t", tronco()), 5200)
    poe(t, "casca")
    # pontas dos galhos, para o app pendurar folhas
    import json
    pontas = []
    for pts, rs in segs:
        for k in (len(pts) - 1, len(pts) - 3) if rs[0] < .06 else ():
            d = (pts[k] - pts[k - 1]) / np.linalg.norm(pts[k] - pts[k - 1])
            pontas.append([round(float(x), 3) for x in (*pts[k], *d)])
    with open(os.path.join(SAIDA, nome + "_pontas.json"), "w") as f:
        json.dump(pontas, f)
    p = [t]
    for pts, rs in finos:
        p.append(tubo("casca", [tuple(q) for q in pts], [max(.0028, r) for r in rs], 5, passos=2))
    return fecha(nome, p, .9)


def pedras():
    obs = []
    for i, (e, s) in enumerate((((.62, .50, .36), 3), ((.40, .46, .44), 8), ((.78, .44, .26), 15), ((.30, .30, .85), 21))):
        @escultura((-1, -1, -1), (1, 1, 1), .034)
        def f(c):
            c.soma(c.elipse((0, 0, 0), e))
            g = np.random.default_rng(s)
            for _ in range(17):
                n = g.normal(0, 1, 3)
                n /= np.linalg.norm(n)
                c.corta(c.plano(n * np.array(e) * g.uniform(.50, .86), n), .010)
            c.ruido(3.2, .050, s, 5)
            c.ruido(11, .022, s + 5, 2)
        o = reduz(do_campo("p", f()), 1500)
        poe(o, "rocha")
        obs.append(fecha(f"pedra_{i}", [o], .9))
    return obs


def plataforma():
    """Beirada do palco: blocos e degrau. 7,2 x 4,2 m, topo em z = 0."""
    p = []
    g = np.random.default_rng(5)
    x = -3.6
    while x < 3.59:
        l = min(g.uniform(.42, .78), 3.6 - x)
        if 3.6 - x - l < .3:
            l = 3.6 - x
        p.append(caixa("pedra", (l - .012, .34, .30), (x + l / 2, -1.93 + g.uniform(-.01, .01), -.16), (0, 0, g.uniform(-.5, .5)), r=.018, seg=2))
        p.append(caixa("pedra", (l - .012, .34, .30), (x + l / 2 + .1, -2.02 + g.uniform(-.01, .01), -.47), (0, 0, g.uniform(-.5, .5)), r=.018, seg=2))
        x += l
    tab = fecha("beirada", p, 1.4)
    q = [cil("rocha", 1.35, .20, (0, 0, -.10), n=64, b=.02), toro("ferro", 1.352, .018, (0, 0, -.03), n=80, k=8), toro("ferro", 1.352, .018, (0, 0, -.17), n=80, k=8)]
    return [tab, fecha("estrado", q, 1.2)]


GRUPOS = {
    "estrutura": lambda: [trelica(), *refletor(), telao("telao_g", 2.3, 2.3), telao("telao_p", 1.35, 1.35), corrente(), *plataforma()],
    "gotico": lambda: [coluna(), arco(), rosacea(), *velas()],
    "cemiterio": lambda: [*lapides(), grade(), *caixao()],
    "natureza": lambda: [arvore("arvore_a", 4), arvore("arvore_b", 12, 3.0, .14), *pedras()],
}

if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1:]
    limpa()
    g = args[0]
    obs = GRUPOS[g]()
    diz(g, sum(len(o.data.polygons) for o in obs), "faces")
    if "exporta" in args:
        ao_vertices(obs, .35, 32)
        exporta_duro(obs, "palco_" + g)
    else:
        x = 0
        for o in obs:
            o.location.x = x - min(v[0] for v in o.bound_box)
            x += o.dimensions.x + .15
        bpy.context.view_layer.update()
        foto(obs, f"palco_{g}.png", ((0, 3), (30, 12)), 900)
