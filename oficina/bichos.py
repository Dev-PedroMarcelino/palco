"""Os músicos do lago: o sapo violeiro e a garça do tambor."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from comum import *
from sdf import *
from ossos import dois
from roupas import sm01

# ---------------- sapo ----------------
VIOLAO = dict(pos=(-.035, -.178, .225), giro=20, esc=.60)  # pose do violão no colo


def no_violao(x, z=0.0, y=0.0):
    """Ponto do violão (medidas dele) → mundo do sapo."""
    a, e = np.radians(VIOLAO["giro"]), VIOLAO["esc"]
    p = VIOLAO["pos"]
    return np.array([p[0] + e * (x * np.cos(a) - z * np.sin(a)), p[1] + e * y, p[2] + e * (x * np.sin(a) + z * np.cos(a))])


OMBRO = np.array([.118, -.012, .335])
COT_E, COT_D = np.array([.246, -.052, .262]), np.array([-.262, -.080, .278])
PUL_E, PUL_D = no_violao(.262, -.060, -.004), no_violao(-.060, .060, -.150)


def dedo(c, pts, r=.0098, bola=.0145):
    c.soma(c.curva(pts, [r * 1.15, r, r * .92, r * .85][:len(pts)], 6), .006)
    c.soma(c.elipse(pts[-1], (bola, bola * .92, bola * .92)), .006)


@escultura((-.40, -.44, -.02), (.40, .22, .66), .0030)
def sapo(c):
    # corpo de pera e cabeçona larga
    c.soma(c.elipse((0, .035, .150), (.158, .140, .160)))
    c.soma(c.elipse((0, .010, .300), (.128, .105, .120)), .05)
    c.soma(c.elipse((0, -.030, .452), (.182, .140, .098)), .035)
    c.soma(c.elipse((0, -.085, .428), (.150, .098, .066)), .03)
    c.soma(c.elipse((0, -.060, .366), (.112, .080, .055)), .025)
    # olhos: calombos e pálpebra de quem está curtindo o som
    dois(lambda s: c.soma(c.esfera((s * .098, -.038, .535), .062), .018))
    dois(lambda s: c.tira(c.esfera((s * .106, -.066, .542), .0535), .003))
    dois(lambda s: c.soma(np.maximum(np.abs(c.esfera((s * .106, -.066, .542), .0565)) - .0048, (.560 + .010 * s * (c.x - s * .1) / .05) - c.z - .12 * (c.y + .066)), .006))
    dois(lambda s: c.soma(np.maximum(np.abs(c.esfera((s * .106, -.066, .542), .0560)) - .0036, c.z - .508), .006))
    # sorriso largo
    a = np.arctan2(c.x, -(c.y + .02))
    zb = .428 + .034 * (np.clip(np.abs(a) / 1.25, 0, 1)) ** 2.4
    sulco = np.maximum(np.abs(c.z - zb) - .0042 * np.clip((1.36 - np.abs(a)) / .3, 0, 1), np.abs(a) - 1.34)
    c.tira(np.maximum(np.maximum(sulco, -(c.d + .013)), c.y - .02), .004)
    lab = np.maximum(np.maximum(np.abs(np.abs(c.z - zb) - .0085) - .004, np.abs(a) - 1.30), c.y - .02)
    c.d = c.d - F(.0042) * np.clip(1 - np.maximum(lab, 0) / .006, 0, 1) * (np.abs(c.d) < .03)
    dois(lambda s: c.tira(c.elipse((s * .027, -.176, .474), (.0055, .010, .0045)), .003))
    # dobra das costas e calombos
    # pernas dobradas
    for s in (1, -1):
        c.soma(c.curva([(s * .085, .060, .085), (s * .185, .010, .120), (s * .275, -.085, .178)], [.082, .070, .046]), .030)
        c.soma(c.curva([(s * .275, -.085, .178), (s * .262, -.050, .10), (s * .222, -.060, .030)], [.046, .043, .026]), .014)
        c.soma(c.curva([(s * .222, -.055, .026), (s * .240, -.150, .024), (s * .255, -.215, .020)], [.026, .021, .022]), .012)
        base = np.array([s * .252, -.200, .018])
        pontas = [np.array([s * .175, -.315, .012]), np.array([s * .222, -.360, .012]), np.array([s * .278, -.368, .012]), np.array([s * .330, -.335, .012]), np.array([s * .358, -.270, .012])]
        for q in pontas:
            dedo(c, [base, (base + q) / 2 + [0, 0, .012], q])
        # membrana entre os dedos
        for q, w in zip(pontas, pontas[1:]):
            m = base * .30 + (q + w) * .35
            for f in np.linspace(.15, .85, 5):
                r = q * (1 - f) + w * f
                fim = base + (r - base) * (.80 - .22 * np.sin(f * np.pi))
                c.soma(c.caps(base, fim - [0, 0, .003], .0070, .0046), .006)
    # braço esquerdo (+X): abraça o braço do violão
    c.soma(c.curva([OMBRO * [1, 1, 1], (OMBRO + COT_E) / 2 + [.018, 0, .010], COT_E], [.050, .040, .033]), .022)
    c.soma(c.curva([COT_E, (COT_E + PUL_E) / 2 + [0, .004, -.008], PUL_E], [.033, .031, .023]), .010)
    p = no_violao(.285, -.030, .010)
    c.soma(c.elipse((PUL_E + p) / 2, (.026, .022, .026)), .012)
    for i in range(4):
        x = .235 + i * .034
        dedo(c, [p + [.002 * i, .006, -.008], no_violao(x, -.052, -.052), no_violao(x - .004, -.022, -.112), no_violao(x - .006, .008 + .010 * (i % 2), -.108)], .0088, .0128)
    dedo(c, [p, no_violao(.250, .020, .020), no_violao(.238, .058, -.018)], .0095, .0135)
    # braço direito (-X): por cima da caixa, mão nas cordas
    od = OMBRO * [-1, 1, 1]
    c.soma(c.curva([od, (od + COT_D) / 2 + [-.016, 0, .014], COT_D], [.050, .041, .033]), .022)
    c.soma(c.curva([COT_D, (COT_D + PUL_D) / 2 + [-.006, -.012, .012], PUL_D], [.033, .031, .022]), .010)
    p = no_violao(-.030, .028, -.150)
    c.soma(c.elipse((PUL_D + p) / 2, (.026, .017, .022)), .012)
    for i in range(3):
        dedo(c, [p, no_violao(-.018 - i * .030, -.012, -.150), no_violao(-.012 - i * .036, -.052 + i * .004, -.112)], .0088, .0128)
    dedo(c, [p, no_violao(.018, .014, -.142), no_violao(.036, -.008, -.118)], .0092, .0130)
    # dobra que desce de cada olho pelas costas, e verrugas espalhadas
    tras = np.clip((c.y - .0) / .05, 0, 1) * np.clip((c.z - .10) / .08, 0, 1) * np.clip((.53 - c.z) / .06, 0, 1)
    xr = F(.088) + .030 * np.clip((c.z - .15) / .3, 0, 1)
    c.d = c.d - F(.0075) * np.exp(-((np.abs(c.x) - xr) / .0105) ** 2) * tras
    c.ruido(9, .0035, 5, 2)
    j = np.clip((c.y + .03) / .09, 0, 1) * np.clip((c.z - .03) / .05, 0, 1)
    c.bolhas(46, .0052, 15, j)
    c.bolhas(95, .0020, 3, np.clip(j + .25, 0, 1))
    # barriga e papo claros
    c.pinta(np.minimum(np.minimum(c.elipse((0, -.085, .190), (.112, .075, .175)), c.elipse((0, -.120, .375), (.135, .080, .058))), np.minimum(c.elipse((.20, -.03, .06), (.05, .05, .05)), c.elipse((-.20, -.03, .06), (.05, .05, .05)))), .028)


OSSOS_SAPO = {
    # nome: (pai, início, fim, alcance)
    "bacia": (None, (0, .04, .06), (0, .03, .20), .15), "peito": ("bacia", (0, .03, .20), (0, 0, .34), .125), "cabeca": ("peito", (0, 0, .385), (0, -.02, .56), .16),
    "papo": ("cabeca", (0, -.075, .385), (0, -.125, .370), .062),
    "braco_e": ("peito", tuple(OMBRO), tuple(COT_E), .040), "ante_e": ("braco_e", tuple(COT_E), tuple(PUL_E), .030), "mao_e": ("ante_e", tuple(PUL_E), tuple(no_violao(.285, -.01, -.06)), .034),
    "braco_d": ("peito", tuple(OMBRO * [-1, 1, 1]), tuple(COT_D), .040), "ante_d": ("braco_d", tuple(COT_D), tuple(PUL_D), .030), "mao_d": ("ante_d", tuple(PUL_D), tuple(no_violao(-.03, -.04, -.13)), .036),
    "coxa_e": ("bacia", (.085, .06, .085), (.275, -.085, .178), .062), "canela_e": ("coxa_e", (.275, -.085, .178), (.222, -.06, .03), .040), "pe_e": ("canela_e", (.222, -.055, .026), (.26, -.33, .012), .05),
    "coxa_d": ("bacia", (-.085, .06, .085), (-.275, -.085, .178), .062), "canela_d": ("coxa_d", (-.275, -.085, .178), (-.222, -.06, .03), .040), "pe_d": ("canela_d", (-.222, -.055, .026), (-.26, -.33, .012), .05),
}


@escultura((-.30, -.36, .52), (.30, .30, .74), .0036)
def palha(c):  # chapéu de palha desfiado
    x, y, z = c.p((0, -.005, .590), (-10, 4, 0))
    a, r = np.arctan2(y, x), np.sqrt(x * x + y * y)
    trama = F(.0014) * np.sin(r * 520) * np.sin(a * 60 + np.floor(r * 83) * 3.1)
    aba = -.10 * (r / .25) ** 2 * .35 + (.012 * np.sin(a * 3 + 1) + .007 * np.sin(a * 7)) * np.clip((r - .115) / .12, 0, 1) + .004
    c.soma(np.maximum(np.abs(z - aba) - .0052, np.maximum(r - .245 - .006 * np.sin(a * 23) - .004 * np.sin(a * 57), .09 - r)) * .85 + trama)
    alto = .098 - .020 * np.exp(-(x / .035) ** 2) + .006 * np.sin(a * 2)
    raio = .118 - .024 * np.clip(z / .1, 0, 1) ** 1.6
    d = np.maximum(r - raio, z - alto)
    d = -smin(-d, -(z - alto + .006), .010)
    copa = np.maximum(np.maximum(d, -z - .008), -np.maximum(r - raio + .008, z - alto + .020))
    c.soma(copa + F(.0013) * np.sin(z * 560) * np.sin(a * 55 + np.floor(z * 89) * 3.1), .004)
    c.marca(np.maximum(np.abs(r - raio - .0035) - .0040, np.abs(z - .017) - .013), .001)


# ---------------- garça ----------------
PESCOCO = [(0, -.075, .640), (0, -.165, .705), (0, -.165, .800), (0, -.095, .885), (0, -.060, .965), (0, -.095, 1.045), (0, -.150, 1.075)]


@escultura((-.16, -.50, -.01), (.16, .36, 1.17), .0036)
def garca(c):
    c.soma(c.elipse((0, .050, .560), (.098, .190, .112), (-32, 0, 0)))
    c.soma(c.elipse((0, -.045, .610), (.078, .085, .095)), .03)
    c.soma(c.curva(PESCOCO, [.058, .038, .029, .0255, .0245, .026, .030], 8), .022)
    c.soma(c.elipse((0, -.165, 1.080), (.034, .050, .035)), .012)
    c.soma(c.elipse((0, -.200, 1.076), (.024, .035, .024)), .010)
    # olhos fundos
    dois(lambda s: c.tira(c.esfera((s * .034, -.188, 1.086), .0105), .002))
    # penas em camadas, como telhas
    x, y, z = c.p((0, .05, .56), (-32, 0, 0))
    u, v = np.arctan2(x, z) * 3.4, y * 34 + .15 * np.abs(np.arctan2(x, z))
    h = 0
    for k in (0, .5):
        t, fu = (v / 2 + k) % 1, (u + k) % 1 * 2 - 1
        h = np.maximum(h, np.where(t + .38 * fu * fu < .93, t, 0) * (1 - .25 * np.exp(-(fu / .07) ** 2)))
    c.d = c.d - F(.0050) * h * np.clip((c.z - .43) / .04, 0, 1) * np.clip((.675 - c.z) / .06, 0, 1)
    # pernas compridas
    for s in (1, -1):
        c.soma(c.curva([(s * .040, .055, .480), (s * .042, .070, .400), (s * .043, .080, .330)], [.036, .024, .0125], 6), .016)
        c.marca(c.curva([(s * .043, .080, .335), (s * .044, .092, .262), (s * .047, .062, .120), (s * .050, .045, .020)], [.0110, .0125, .0088, .0100], 6), .004)
        c.marca(c.esfera((s * .044, .092, .258), .0150), .006)
        b = np.array([s * .050, .045, .012])
        for ang, l in ((-24, .115), (2, .130), (30, .110), (182, .070)):
            t = np.radians(ang)
            d = np.array([s * np.sin(t), -np.cos(t), 0])
            c.marca(c.curva([b, b + d * l * .5 + [0, 0, .007], b + d * l - [0, 0, .004]], [.0082, .0068, .0032], 5), .003)
    c.ruido(26, .0016, 7, 2)


OSSOS_GARCA = {"corpo": (None, (0, .06, .47), (0, .02, .62), .12), "pescoco_1": ("corpo", PESCOCO[0], PESCOCO[2], .036), "pescoco_2": ("pescoco_1", PESCOCO[2], PESCOCO[4], .027), "cabeca": ("pescoco_2", PESCOCO[4], (0, -.20, 1.08), .034),
               "pernas": (None, (0, .07, .36), (0, .05, .02), .05)}


class Penas:
    """Muitas penas numa malha só. Cada uma ocupa a textura inteira (u atravessa, v da base à ponta) e leva a cor nos vértices."""

    def __init__(self):
        self.p, self.f, self.uv, self.c = [], [], [], []

    def uma(self, a, b, larg, normal=(1, 0, 0), cor=(1, 1, 1), arco=.0, telha=.25, nu=4, nv=7, ponta=None):
        """De a até b. `normal`: para onde olha a face de cima. `arco`: quanto a pena se curva para longe da normal."""
        a, b, n = np.array(a, float), np.array(b, float), np.array(normal, float)
        y = b - a
        l = np.linalg.norm(y)
        y /= l
        n -= y * (n @ y)
        n /= np.linalg.norm(n)
        x = np.cross(y, n)
        i0 = len(self.p)
        cor, ponta = np.array(cor, float), np.array(cor if ponta is None else ponta, float)
        for j in range(nv + 1):
            t = j / nv
            for i in range(nu + 1):
                u = i / nu * 2 - 1
                self.p.append(a + y * l * t + x * u * larg - n * (arco * l * t * t + telha * larg * u * u))
                self.uv.append((i / nu, t))
                self.c.append(cor * (1 - t) + ponta * t)
        for j in range(nv):
            for i in range(nu):
                q = i0 + j * (nu + 1) + i
                self.f.append((q, q + 1, q + nu + 2, q + nu + 1))

    def objeto(self, nome):
        o = objeto(nome, np.array(self.p), self.f)
        uv = o.data.uv_layers.new(name="UVMap")
        for l in o.data.loops:
            uv.data[l.index].uv = self.uv[l.vertex_index]
        at = o.data.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
        at.data.foreach_set("color", np.column_stack([np.array(self.c), np.ones(len(self.c))]).astype(np.float32).ravel())
        o.data.color_attributes.active_color = at
        return o


BRANCO, CINZA, AZUL, PRETO = (.80, .80, .78), (.30, .35, .40), (.10, .125, .16), (.012, .013, .018)


@escultura((-.05, -.05, -.215), (.05, .05, .045), .0024)
def asa_cima(c):
    """Do ombro ao cotovelo, para baixo (-Z)."""
    c.soma(c.curva([(0, 0, 0), (0, .006, -.09), (0, 0, -.175)], [.034, .028, .019], 6))
    c.ruido(40, .0010, 3, 2)


def penas_cima(s=1):
    """Penas de cobertura, viradas para trás (+Y) e para fora (s = lado de fora)."""
    P, r = Penas(), np.random.default_rng(4)
    for f in range(4):
        for i in range(8):
            z = .020 - i * .024 - f * .006
            y = .018 - f * .014
            P.uma((s * (.020 + f * .005), y, z), (s * (.027 + f * .003), y + .062 + r.random() * .008, z - .062), .0190, (s, -.1, .12), np.array(CINZA) * (.75 + .5 * r.random()), .10, ponta=np.array(CINZA) * 1.6)
    return P


@escultura((-.055, -.085, -.275), (.055, .045, .045), .0024)
def asa_baixo(c):
    """Do cotovelo ao punho (-Z .185), com "dedos" de pena dobrados em volta do cabo."""
    c.soma(c.curva([(0, 0, 0), (0, -.004, -.095), (0, 0, -.185)], [.020, .017, .014], 6))
    for i in range(4):
        c.soma(c.curva([(0, 0, -.178), ((i - 1.5) * .010, -.012, -.225), ((i - 1.5) * .0135, -.034, -.248), ((i - 1.5) * .0135, -.052, -.232)], [.0125, .0085, .0075, .0035], 6), .0025)
    c.soma(c.curva([(0, -.002, -.180), (0, -.034, -.196), (0, -.050, -.214)], [.0105, .0080, .0040], 5), .004)
    c.ruido(40, .0009, 5, 2)


def penas_baixo(s=1):
    P, r = Penas(), np.random.default_rng(9)
    for i in range(11):  # rêmiges: compridas e escuras
        t = i / 10
        z = .004 - t * .200
        P.uma((s * .003, .004, z), (s * (.004 + .010 * t), .150 - .060 * t, z - .060 - .100 * t), .0195, (s, 0, .1), np.array(AZUL) * (.8 + .4 * r.random()), .07, ponta=np.array(PRETO) * 1.5)
    for f in range(3):  # coberteiras em telhado
        for i in range(9):
            z = .016 - i * .0225 - f * .006
            y = .014 - f * .011
            P.uma((s * (.010 + f * .004), y, z), (s * (.016 + f * .002), y + .058 - f * .006, z - .050), .0165, (s, -.1, .12), np.array(CINZA) * (.75 + .5 * r.random()), .08, ponta=np.array(CINZA) * 1.5)
    return P


def penas_corpo():
    P, r = Penas(), np.random.default_rng(2)
    for f, (n, l) in enumerate(((7, .200), (7, .150), (5, .105))):  # rabo em leque
        for i in range(n):
            k = i - (n - 1) / 2
            P.uma((k * .010, .175 + f * .002, .470 + f * .010), (k * .021, .175 + l * .80, .470 - l * .62 + f * .018), .021, (k * .05, .55, .8), np.array(AZUL) * (1.0 + .35 * f), .05, ponta=np.array(CINZA) * .8)
    for f in range(4):  # plumas compridas do peito
        for i in range(7):
            k = i - 3
            z = .665 - f * .022
            P.uma((k * .014, -.128 + abs(k) * .009 + f * .010, z), (k * .019 + r.normal() * .004, -.150 + abs(k) * .011 + f * .014, z - .125 - r.random() * .03), .0085, (k * .12, -1, .05), np.array(BRANCO) * (.85 + .15 * r.random()), .02, .3, 2, 6)
    giro = euler(-32, 0, 0)

    def pele(t, g, fora=.004):  # ponto na superfície do corpo
        g, q = np.radians(g), np.sqrt(max(1 - t * t, 0))
        return giro @ np.array([(.098 + fora) * np.sin(g) * q, .190 * t, (.112 + fora) * np.cos(g) * q]) + [0, .050, .560]

    for f in range(5):  # manto nas costas
        for i in range(9):
            g = (i - 4) * 17 + (f % 2) * 8
            t = -.62 + f * .27 + r.normal() * .02
            a, b = pele(t, g, .005), pele(min(t + .46, .98), g * .92, .019)
            P.uma(a, b, .0145, a - [0, .05, .56], np.array(CINZA) * (.8 + .5 * r.random()), .02, .3, 2, 5, ponta=np.array(CINZA) * 1.7)
    return P


def penas_nuca():
    P = Penas()
    for i in range(6):
        k = i - 2.5
        P.uma((k * .0065, -.142, 1.108 - abs(k) * .003), (k * .014, .000 + abs(k) * -.010, 1.060 - abs(k) * .008), .0072, (k * .1, .25, 1), PRETO, .22, .3, 2, 8)
    return P


def bico(baixo=False):
    """Meio bico: uma lança em seção de meia-lua, da testa à ponta."""
    n, m = 14, 16
    pts, fs = [], []
    for j in range(n + 1):
        t = j / n
        y = -.205 - .262 * t
        z = 1.0745 - .034 * t - .006 * np.sin(t * np.pi)
        r = (.0165 * (1 - t) ** .85 + .0011)
        for i in range(m):
            a = i / m * 2 * np.pi
            alt = np.sin(a)
            h = r * (.95 * max(alt, 0) + .10 * min(alt, 0)) if not baixo else r * (.75 * min(alt, 0) + .10 * max(alt, 0)) - .0009
            pts.append((np.cos(a) * r * (.80 if not baixo else .74), y + (.012 * t if baixo else 0), z + h))
    for j in range(n):
        for i in range(m):
            k = (i + 1) % m
            fs.append((j * m + i, j * m + k, (j + 1) * m + k, (j + 1) * m + i))
    fs += [tuple(range(m)), tuple(n * m + i for i in reversed(range(m)))]
    o = objeto("bico_baixo" if baixo else "bico_cima", np.array(pts), fs)
    modifica(o, "SUBSURF", levels=1)
    ativa(o)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.normals_make_consistent()
    bpy.ops.object.mode_set(mode="OBJECT")
    return o


def olho(nome, r, iris, iris2, pup, rp=(1, 1)):
    """Olho com textura desenhada direto na cor dos vértices. Frente em -Y."""
    n, m = 64, 48
    pts, fs = [], []
    for j in range(m + 1):
        for i in range(n):
            t, a = j / m * np.pi, i / n * 2 * np.pi
            t = t ** 1.0
            pts.append((r * np.sin(t) * np.cos(a), -r * np.cos(t) * (1.06 if np.cos(t) > .82 else 1), r * np.sin(t) * np.sin(a)))
    for j in range(m):
        for i in range(n):
            k = (i + 1) % n
            fs.append((j * n + i, j * n + k, (j + 1) * n + k, (j + 1) * n + i))
    o = objeto(nome, pts, fs)
    P = np.array(pts) / r
    q = np.hypot(P[:, 0] * rp[0], P[:, 2] * rp[1])
    rr = np.hypot(P[:, 0], P[:, 2])
    ang = np.arctan2(P[:, 2], P[:, 0])
    cor = np.array(iris)[None] * (1 - np.clip(rr / .75, 0, 1)[:, None]) + np.array(iris2)[None] * np.clip(rr / .75, 0, 1)[:, None]
    cor = cor * (1 + .25 * np.sin(ang * 23 + np.sin(ang * 7) * 2) * np.clip(rr * 2, 0, 1))[:, None]
    cor = np.where((q < pup)[:, None], .004, cor)
    cor = np.where(((rr > .80) | (P[:, 1] > 0))[:, None], np.array([.02, .015, .01])[None], cor)
    at = o.data.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
    at.data.foreach_set("color", np.column_stack([cor, np.ones(len(cor))]).astype(np.float32).ravel())
    return o


PECAS_B = {"sapo": (sapo, 15000), "palha": (palha, 5000), "garca": (garca, 12000), "asa_cima": (asa_cima, 900), "asa_baixo": (asa_baixo, 2200)}
PENAS = {"garca": (penas_corpo, penas_nuca), "asa_cima": (penas_cima,), "asa_baixo": (penas_baixo,)}

if __name__ == "__main__":
    limpa()
    quais = sys.argv[sys.argv.index("--") + 1:]
    obs, x = [], 0
    for n in quais:
        o = do_campo(n, PECAS_B[n][0]())
        partes = [o] + [f().objeto(f.__name__) for f in PENAS.get(n, ())]
        if n == "garca":
            partes += [bico(), bico(True)]
        for q in partes:
            q.location.x = x
        x += .2 if n.startswith("asa") else 0
        obs += partes
        diz(n, len(o.data.vertices))
    if "sapo" in quais:
        for s in (1, -1):
            e = olho("olho", .0535, (.9, .6, .1), (.6, .25, .02), .5, (.8, 1.6))
            e.location = (s * .106, -.066, .542)
            obs.append(e)
    bpy.context.view_layer.update()
    foto(obs, f"bicho_{quais[0]}.png", ((0, 5), (40, 12), (90, 5), (180, 15)), 640)
