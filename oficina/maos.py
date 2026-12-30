"""Mãos em primeira pessoa. Mão direita, palma para baixo (-Z), dedos para +Y, polegar para -X. A esquerda é o espelho."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comum import *
from sdf import *

# dedo: base (junta da mão), comprimentos, abertura em graus, raio na base e na ponta
DEDOS = {
    "indicador": ((-.0312, .0930, .0030), (.0445, .0262, .0215), -6.5, .0100, .0084),
    "medio": ((-.0085, .0985, .0062), (.0490, .0300, .0225), -.5, .0102, .0086),
    "anelar": ((.0125, .0945, .0045), (.0452, .0280, .0220), 6.0, .0097, .0082),
    "minimo": ((.0325, .0840, .0000), (.0355, .0210, .0190), 14.0, .0086, .0071),
}
POLEGAR = [(-.0230, .0200, -.0060), (-.0500, .0540, -.0150), (-.0640, .0830, -.0190), (-.0715, .1080, -.0210)]


def juntas(nome):
    b, ls, ab, _, _ = DEDOS[nome]
    p, out = np.array(b), [np.array(b)]
    for i, l in enumerate(ls):
        d = euler(-(4 + i * 6), 0, -ab) @ np.array([0, 1, 0])
        p = p + d * l
        out.append(p)
    return out


def unha(c, ponta, d, lado, r, cima):
    """Unha: rebaixo com uma placa curva por dentro."""
    d, cima = np.array(d) / np.linalg.norm(d), np.array(cima) / np.linalg.norm(cima)
    x = np.cross(d, cima)
    x /= np.linalg.norm(x)
    cima = np.cross(x, d)
    o = np.array(ponta) - d * r * 1.02
    px, py, pz = c.x - F(o[0]), c.y - F(o[1]), c.z - F(o[2])
    u, v, w = (px * F(e[0]) + py * F(e[1]) + pz * F(e[2]) for e in (x, d, cima))
    forma = (np.abs(u / (r * .76)) ** 2.6 + (np.maximum(np.abs(v) - r * .30, 0) / (r * .62)) ** 2.6) ** (1 / 2.6) - 1
    forma = forma * r * .7
    sup = np.sqrt(u * u * .80 + w * w) - r * .925
    c.tira(np.maximum(forma - .0007, -(sup + .0004) + 0 * w) * 1.0 + np.where(w < 0, 1, 0), .0006)
    c.marca(np.maximum(np.maximum(forma, np.abs(sup + .0011) - .0009), -w), .0003)


@escultura((-.092, -.135, -.062), (.058, .222, .045), .0014)
def mao(c):
    # palma: ossos da mão com carne por cima
    for n, (b, _, _, r, _) in DEDOS.items():
        b = np.array(b)
        a = np.array([b[0] * .52, .004, .0005])
        c.soma(c.curva([a, (a + b) / 2 + [0, 0, .0035], b], [.0135, .0128, r * 1.16], 5), .009)
    c.soma(c.elipse((.000, .052, -.0040), (.0360, .050, .0125)), .010)
    c.soma(c.elipse((.0230, .038, -.0100), (.0150, .038, .0120), (0, 0, -6)), .010)
    c.soma(c.elipse((.004, .082, -.0068), (.0340, .0150, .0098)), .008)
    # punho e antebraço
    c.soma(c.linha([(0, -.012, 0), (0, .012, 0)], [.0200, .0190]), .014)
    x, y, z = c.p((0, -.055, -.001))
    c.soma(np.sqrt((x / 1.30) ** 2 + (z / .98) ** 2) - F(.0200) - .010 * np.clip(-c.y / .13, 0, 1) + np.maximum(np.abs(y) - .085, 0) * .55, .022)
    c.soma(c.elipse((.0220, -.016, .0085), (.0075, .0095, .0070)), .006)
    # dedos: juntos entre si sem colar, e só depois fundidos na palma
    todos = None
    for n, (b, _, _, r0, r1) in DEDOS.items():
        J = juntas(n)
        rs = [r0 * 1.05, r0 * .955, (r0 + r1) / 2 * .955, r1 * .98]
        d = None
        for i in range(3):
            m = (J[i] + J[i + 1]) / 2
            q = c.linha([J[i], m, J[i + 1] - (J[i + 1] - J[i]) * (0 if i < 2 else r1 * .8 / np.linalg.norm(J[i + 1] - J[i]))], [rs[i], (rs[i] + rs[i + 1]) / 2 * (.985 if i < 2 else 1.02), rs[i + 1]])
            d = q if d is None else smin(d, q, .0016)
        for i in (1, 2):  # nós
            d = smin(d, c.elipse(J[i] + [0, 0, r0 * .16], (rs[i] * .995, rs[i] * 1.25, rs[i] * .92)), .003)
        # polpa da ponta
        dir_ = (J[3] - J[2]) / np.linalg.norm(J[3] - J[2])
        d = smin(d, c.elipse(J[3] - dir_ * r1 * 1.25 - [0, 0, r1 * .22], (r1 * .93, r1 * 1.25, r1 * .86)), .0018)
        todos = d if todos is None else np.minimum(todos, d)
    c.soma(todos, .0042)
    for n, (b, _, _, r0, r1) in DEDOS.items():
        J = juntas(n)
        dir_ = (J[3] - J[2]) / np.linalg.norm(J[3] - J[2])
        c.soma(c.esfera(np.array(b) + [0, -.001, .0022], r0 * .98), .0045)  # nó da mão
        unha(c, J[3], dir_, 1, r1, (0, 0, 1))
        # pregas em cima das juntas
        for i, f in ((1, 1.0), (2, .75)):
            e = (J[i + 1] - J[i - 1]) / np.linalg.norm(J[i + 1] - J[i - 1])
            px, py, pz = c.p(J[i])
            t = px * F(e[0]) + py * F(e[1]) + pz * F(e[2])
            perto = np.exp(-((np.sqrt(np.maximum(px * px + py * py + pz * pz - t * t, 0)) / (r0 * 1.5)) ** 4)) * (pz > -.002)
            c.d = c.d + F(.00042 * f) * np.cos(np.clip(t / .0021, -4.7, 4.7) * 2.2) * np.exp(-(t / .0052) ** 2) * perto * np.clip((pz + .002) / .004, 0, 1)
        # pregas embaixo
        for i in (0, 1, 2):
            e = (J[min(i + 1, 3)] - J[max(i - 1, 0)])
            e /= np.linalg.norm(e)
            px, py, pz = c.p(J[i] + (e * .010 if i == 0 else 0))
            t = px * F(e[0]) + py * F(e[1]) + pz * F(e[2])
            c.d = c.d + F(.0006) * np.exp(-(t / .0011) ** 2) * (np.abs(px) < r0 * 1.3) * (pz < 0) * np.clip(-pz / .005, 0, 1) * (np.abs(py) < .012)
    # polegar
    P = [np.array(p) for p in POLEGAR]
    c.soma(c.curva([P[0], (P[0] + P[1]) / 2 + [-.0010, -.002, -.001], P[1]], [.0165, .0150, .0118], 5), .010)
    c.soma(c.elipse((-.0270, .0400, -.0125), (.0165, .0310, .0125), (0, 0, 32)), .008)
    q = smin(c.linha([P[1], (P[1] + P[2]) / 2, P[2]], [.0112, .0098, .0102]), c.linha([P[2], P[3] - (P[3] - P[2]) * .32], [.0102, .0088]), .002)
    dp = (P[3] - P[2]) / np.linalg.norm(P[3] - P[2])
    q = smin(q, c.elipse(P[3] - dp * .0115 + [.001, 0, -.0016], (.0092, .0120, .0076), (0, 0, 17)), .002)
    c.soma(q, .0045)
    unha(c, P[3], dp, 1, .0092, (-.52, -.1, .85))
    # pele entre polegar e indicador
    c.soma(c.curva([(-.040, .052, -.0100), (-.034, .066, -.0045), (-.031, .082, -.0010)], [.0068, .0060, .0062], 5), .011)
    # tendões no dorso e veias
    dorso = np.clip((c.z - .002) / .006, 0, 1) * np.clip((c.y - .015) / .02, 0, 1) * np.clip((.094 - c.y) / .012, 0, 1)
    for n, (b, *_r) in DEDOS.items():
        t = np.clip(c.y / b[1], 0, 1)
        xt = b[0] * (.40 + .60 * t)
        c.d = c.d - F(.0010) * np.exp(-((c.x - xt) / .0027) ** 2) * dorso
    veia = np.abs(np.sin(c.x * 78 + 1.5 * np.sin(c.y * 66 + 1) + .6 * np.sin(c.y * 141) + c.y * 21))
    c.d = c.d - F(.0007) * np.exp(-(veia / .17) ** 2) * dorso * np.clip((.075 - c.y) / .02, 0, 1)
    # linhas da palma
    for a, b2, k in (((-.034, .060), (.030, .070), .010), ((-.036, .056), (.014, .030), -.006), ((-.020, .070), (-.012, .008), -.012)):
        t = np.clip(((c.x - a[0]) * (b2[0] - a[0]) + (c.y - a[1]) * (b2[1] - a[1])) / ((b2[0] - a[0]) ** 2 + (b2[1] - a[1]) ** 2), 0, 1)
        nx, ny = -(b2[1] - a[1]), b2[0] - a[0]
        nl = np.hypot(nx, ny)
        s = 4 * t * (1 - t) * k
        dx, dy = c.x - (a[0] + (b2[0] - a[0]) * t + nx / nl * s), c.y - (a[1] + (b2[1] - a[1]) * t + ny / nl * s)
        c.d = c.d + F(.0009) * np.exp(-(dx * dx + dy * dy) / .0011 ** 2) * (c.z < -.004)
    c.ruido(70, .0006, 3, 2)


OSSOS_MAO = {"pulso": (None, (0, -.10, 0), (0, .012, 0), .024), "palma": ("pulso", (0, .012, 0), (0, .088, 0), .030)}
for _n in DEDOS:
    _j = juntas(_n)
    for _i in range(3):
        OSSOS_MAO[f"{_n}_{_i + 1}"] = ("palma" if _i == 0 else f"{_n}_{_i}", tuple(_j[_i]), tuple(_j[_i + 1]), .0092)
for _i in range(3):
    OSSOS_MAO[f"polegar_{_i + 1}"] = ("palma" if _i == 0 else f"polegar_{_i}", POLEGAR[_i], POLEGAR[_i + 1], .0125 if _i == 0 else .0098)


@escultura((-.062, -.42, -.062), (.062, -.018, .062), .0022)
def manga(c):
    """Punho e manga de moletom."""
    x, z = c.x / 1.14, c.z
    r, a = np.sqrt(x * x + z * z), np.arctan2(z, x)
    t = np.clip((-.028 - c.y) / .39, 0, 1)
    raio = .0315 + .0185 * np.clip((t - .10) / .25, 0, 1) ** .6 + .004 * t
    can = np.clip((.125 - t) / .02, 0, 1)
    raio = raio + .0011 * np.cos(a * 46) * can
    dob = np.clip((t - .13) / .05, 0, 1)
    raio = raio + dob * (.0050 * np.sin(c.y * 150 + 1.8 * np.sin(a * 2 + 1) + 1.1 * np.sin(a * 3)) * np.exp(-((t - .20) / .10) ** 2) + .0030 * np.sin(c.y * 62 + 2.2 * np.sin(a + 2) + a) + .0022 * np.sin(a * 3 + c.y * 40))
    fora = r - raio
    d = np.maximum(np.abs(fora + .0016) - .0021, np.maximum(c.y + .028, -.415 - c.y))
    c.soma(d * .85)
    c.marca(np.maximum(d, .125 - .002 - t), 0) if False else None
    c.ruido(120, .0005, 4, 2)


PECAS_M = {"mao": (mao, 9000), "manga": (manga, 3200)}


def mat_pele():
    n = Nos("m_pele")
    gr, fi = n.ruido(34, 5, .6, .4), n.ruido(420, 4, .65)
    cor = n.mix(n.faixa(gr, .3, .7), (.56, .315, .205), (.66, .395, .275))
    z = n.separa(2)
    # palma mais clara e rosada
    palma = n.faixa(n.no("SeparateXYZ", 2, Vector=n.no("NewGeometry", "Normal")), -.1, -.75)
    cor = n.mix(n.conta("MULTIPLY", palma, .65), cor, (.70, .40, .30))
    # sangue nas pontas e nos nós
    for nome in DEDOS:
        J = juntas(nome)
        for k, (j, r, f) in enumerate(((J[3], .017, .60), (J[1], .010, .42), (J[2], .008, .35), (J[0], .013, .34))):
            d = n.no("VectorMath", 1, {"operation": "DISTANCE"}, i0=n.pos(), i1=tuple(j))
            cor = n.mix(n.conta("MULTIPLY", n.faixa(d, r, r * .3), f), cor, (.62, .235, .165))
    for j, r in ((POLEGAR[3], .018), (POLEGAR[2], .010)):
        d = n.no("VectorMath", 1, {"operation": "DISTANCE"}, i0=n.pos(), i1=tuple(j))
        cor = n.mix(n.conta("MULTIPLY", n.faixa(d, r, r * .3), .5), cor, (.62, .235, .165))
    q, ao = n.quina(), n.oclusao(.012, 16)
    cor = n.mix(n.conta("MULTIPLY", n.faixa(q, .490, .452), .55), cor, (.36, .130, .080))
    cor = n.mix(n.conta("MULTIPLY", n.faixa(ao, .75, .2), .55), cor, (.30, .095, .055))
    m = n.faixa(n.no("Attribute", "Fac", {"attribute_name": "marca"}), .35, .70)
    cor = n.mix(m, cor, n.mix(n.faixa(gr, .3, .7), (.74, .47, .375), (.80, .56, .46)))
    asp = n.no("Mix", 0, None, i0=m, i2=n.faixa(fi, .3, .7, .46, .62), i3=.24)
    poro = n.voro(1150)
    linhas = n.voro(620, "DISTANCE_TO_EDGE")
    alt = n.conta("ADD", n.conta("MULTIPLY", n.faixa(poro, .05, .4), .5), n.conta("MULTIPLY", n.faixa(linhas, 0, .10), .5))
    alt = n.conta("MULTIPLY", alt, n.conta("SUBTRACT", 1.0, m))
    return n.fecha(cor, asp, 0.0, ao, n.relevo(alt, .34, .0005))


def mat_manga():
    n = Nos("m_manga")
    gr, fi = n.ruido(20, 5, .6), n.ruido(520, 3, .7)
    cor = n.mix(n.faixa(gr, .3, .7), (.62, .62, .62), (.80, .80, .80))
    cor = n.mix(n.conta("MULTIPLY", n.faixa(fi, .4, .7), .35), cor, (.95, .95, .95))
    ao, q = n.oclusao(.02, 16), n.quina()
    cor = n.mix(n.conta("MULTIPLY", n.faixa(ao, .8, .2), .75), cor, (.20, .20, .20))
    cor = n.mix(n.conta("MULTIPLY", n.faixa(q, .490, .45), .5), cor, (.30, .30, .30))
    trama = n.voro(560)
    return n.fecha(cor, .93, 0.0, ao, n.relevo(n.conta("ADD", fi, trama), .5, .0012))


if __name__ == "__main__":
    limpa()
    if "exporta" in sys.argv:
        from assa_bichos_util import esqueleto, pele, limpa_marca
        pares = []
        for i, (n, mt) in enumerate((("mao", mat_pele()), ("manga", mat_manga()))):
            alta = do_campo(n, PECAS_M[n][0]())
            leve = reduz(copia(alta, n + "_l"), PECAS_M[n][1])
            alta.data.materials.append(mt)
            alta.location.x = leve.location.x = i
            pares.append((alta, leve))
        bpy.context.view_layer.update()
        leves = [p[1] for p in pares]
        abre_uv(leves, .003)
        diz("uv")
        assa(pares, "mao", int(os.environ.get("RES", 2048)), lambda o: .0025, 16)
        for a, l in pares:
            a.name = "alta_" + l.name
            l.name = l.name[:-2]
            l.location.x = 0
            limpa_marca(l)
        ar = esqueleto("ossos_mao", OSSOS_MAO)
        pele(leves[0], ar, OSSOS_MAO, 5, 6.0)
        exporta([ar, *leves], "mao", export_skins=True)
    else:
        quais = [a for a in sys.argv[sys.argv.index("--") + 1:]] or list(PECAS_M)
        obs = [do_campo(n, PECAS_M[n][0]()) for n in quais]
        diz([len(o.data.vertices) for o in obs])
        foto(obs, f"mao_{quais[0]}.png", ((0, 80), (0, -80), (60, 25), (180, 30)), 760)
