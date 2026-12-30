"""O que cada caveira veste. As peças da cabeça usam as medidas do crânio (vezes CAB); o resto usa as do osso onde vai preso."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from comum import *
from sdf import *
from ossos import dois, CAB

R = lambda c, cx=0, cy=0: np.sqrt((c.x - F(cx)) ** 2 + (c.y - F(cy)) ** 2)


@escultura((-1.35, -1.25, 0.5), (1.35, 1.65, 2.75), 0.0155)
def cartola(c):
    x, y, z = c.p((0, 0.18, 0.98), (-7, 5, 0))
    ang = np.arctan2(y, x)
    r = np.sqrt((x / 1.0) ** 2 + (y / 1.13) ** 2)
    amassa = 0.014 * np.sin(z * 6.0 + ang) + 0.008 * np.sin(z * 15 - ang * 2)
    raio = 0.66 + 0.05 * (z / 1.4) ** 2 - 0.05 * np.sin(np.clip(z / 1.4, 0, 1) * np.pi) + amassa
    c.soma(np.maximum(np.maximum(r - raio, z - 1.42 - 0.05 * np.sin(ang + 1)), -z - 0.02), 0)
    c.d = np.maximum(c.d, -(np.maximum(r - raio + 0.045, z - 1.385)))
    # copa afundada
    c.tira(np.sqrt(x * x + y * y + (z - 1.92) ** 2) - 0.62, 0.02)
    # aba, virada dos lados
    aba = 0.17 * (np.abs(x) / 1.1) ** 2.4 - 0.05 * (y / 1.1) ** 2 + 0.015 * np.sin(ang * 5 + 1)
    c.soma(np.maximum(np.abs(z - aba) - 0.026, np.maximum(r - 1.12 - 0.02 * np.sin(ang * 7), 0.58 - r)) * 0.8, 0.02)
    # fita
    c.marca(np.maximum(np.abs(r - raio - 0.016) - 0.022, np.abs(z - 0.17 - 0.012 * np.sin(ang * 6)) - 0.125) * 0.9, 0.004)
    c.ruido(14, 0.008, 3, 2)


@escultura((-0.46, -1.75, 0.4), (0.46, 2.05, 2.95), 0.0155)
def moicano(c):
    n = 8
    for i in range(n):
        t = i / (n - 1)
        a = np.radians(-48 + t * 172)
        base = np.array([0, 0.16 + 0.86 * np.sin(a), 0.60 + 0.68 * np.cos(a)])
        alt = 1.30 - 0.95 * abs(t - 0.34) ** 1.3
        d = np.array([0, np.sin(a * 0.92), np.cos(a * 0.92)])
        lado = 0.07 * (-1) ** i
        p = [base - d * 0.10, base + d * alt * .45 + [lado * .4, 0.02, 0], base + d * alt + [lado, 0.10, 0]]
        for k in range(5):
            f = (k - 2) * 0.062
            q = [p[0] + [((k * 7) % 3 - 1) * .05, np.cos(a) * f * 1.6, -np.sin(a) * f * 1.6], p[1] + [((k * 5) % 3 - 1) * .03, np.cos(a) * f, -np.sin(a) * f], p[2] - d * abs(f) * 1.7]
            c.soma(c.curva(q, [0.135, 0.100, 0.008], 6), 0.018)
    # mechas
    c.d = c.d + F(0.010) * np.sin(np.arctan2(c.y - 0.16, c.z - 0.5) * 95 + 3 * c.x)
    c.ruido(16, 0.010, 13, 2)


@escultura((-1.75, -1.65, 0.45), (1.75, 1.95, 1.85), 0.0165)
def chapeu(c):  # cowboy
    x, y, z = c.p((0, 0.16, 0.84), (6, -3, 0))
    ang = np.arctan2(y, x)
    r = np.sqrt((x / 0.93) ** 2 + (y / 1.12) ** 2)
    copa = 0.80 - 0.10 * (z / 0.8) + 0.012 * np.sin(ang * 4 + z * 6)
    alto = 0.80 - 0.10 * (y / 0.8) - 0.30 * np.exp(-(x / 0.17) ** 2) * sm01((0.75 - y * .4) - 0.1)
    corpo = np.maximum(r - copa, (z - alto) * 0.8)
    corpo = -smin(-corpo, np.sqrt((np.abs(x) - 0.70) ** 2 + (y + 0.62) ** 2 + (z - 0.72) ** 2) - 0.27, 0.10)
    corpo = np.maximum(corpo, -z - 0.03)
    c.soma(corpo)
    c.d = np.maximum(c.d, -(np.maximum(r - copa + 0.055, z - 0.42)))
    aba = 0.52 * (np.abs(x) / 1.5) ** 2.1 - 0.13 * (y / 1.5) ** 2 + 0.016 * np.sin(ang * 6)
    c.soma(np.maximum(np.abs(z - aba) - 0.028, np.maximum(r - 1.52 - 0.03 * np.sin(ang * 5 + 2), 0.66 - r)) * 0.72, 0.035)
    # cordão trançado
    c.marca(c_toro_eli(x, y, z - 0.10 - 0.012 * np.sin(ang * 40), 0.80, 0.93, 1.12) - 0.036 - 0.008 * np.sin(ang * 60), 0.006)
    c.ruido(11, 0.010, 23, 3)


def sm01(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def c_toro_eli(x, y, z, R0, a, b):
    q = (np.sqrt((x / a) ** 2 + (y / b) ** 2) - R0) * 1.0
    return np.sqrt(q * q + z * z)


@escultura((-1.75, -1.0, 0.25), (1.75, 1.45, 2.35), 0.0165)
def elmo(c):  # capacete com chifres
    casca = np.abs(c.elipse((0, 0.17, 0.60), (0.83, 1.00, 0.80))) - 0.035
    c.soma(np.maximum(casca, 0.42 - c.z + 0.10 * c.y))
    # cinta e crista com rebites
    faixa = np.maximum(np.abs(c.elipse((0, 0.17, 0.60), (0.865, 1.035, 0.835))) - 0.038, np.abs(c.z - 0.50 - 0.10 * c.y) - 0.095)
    c.soma(faixa, 0.004)
    for d in (np.abs(c.x) - 0.085, np.abs(c.y - 0.17) - 0.085):
        c.soma(np.maximum(np.maximum(np.abs(c.elipse((0, 0.17, 0.60), (0.865, 1.035, 0.835))) - 0.034, d), 0.45 - c.z), 0.004)
    for i in range(18):
        a = i / 18 * 2 * np.pi
        p = (0.90 * np.cos(a) * 0.965, 0.17 + 1.07 * np.sin(a) * 0.965, 0.50 + 0.1 * (0.17 + np.sin(a)))
        c.soma(c.esfera(p, 0.040), 0.004)
    for i in range(1, 6):
        for e in (0, 1):
            a = np.radians(-68 + i * 24 - 4)
            p = (0, 0.17 + 1.06 * np.sin(a), 0.60 + 0.86 * np.cos(a)) if e == 0 else (0.89 * np.sin(a), 0.17, 0.60 + 0.86 * np.cos(a))
            c.soma(c.esfera(p, 0.036), 0.004)
    # chifres com anéis
    def chifre(s):
        q, r = catmull([(s * 0.74, 0.12, 0.74), (s * 1.10, 0.10, 0.86), (s * 1.40, 0.06, 1.18), (s * 1.44, -0.06, 1.62), (s * 1.24, -0.20, 2.02), (s * 1.10, -0.28, 2.20)], [0.205, 0.180, 0.148, 0.108, 0.055, 0.012], 9)
        an = r * (1 + 0.055 * np.sin(np.arange(len(r)) * 2.2))
        c.marca(c.linha(q, list(an), 0.006), 0.012)
        c.soma(c.toro((s * 0.80, 0.12, 0.76), 0.20, 0.045, (0, s * 72, 0)), 0.01)
    dois(chifre)
    c.ruido(13, 0.010, 33, 3)


# ---- tronco (metros, pivô na cintura) ----
def casca_tronco(c, folga=0.0, abre=0.0):
    """Distância até um corpo vestido: peito e ombros."""
    z = c.z
    t = np.clip((z - 0.10) / 0.36, 0, 1)
    lx = 0.150 + 0.022 * np.sin(t * np.pi * .9) + 0.016 * t + folga
    ly = 0.112 + 0.022 * np.sin(t * np.pi * .8) + folga
    k = np.sqrt((c.x / lx) ** 2 + ((c.y - 0.018) / ly) ** 2)
    d = (k - 1) * np.minimum(lx, ly)
    topo = 0.500 - 0.16 * np.abs(c.x) - np.maximum(0, np.abs(c.x) - 0.15) * .6
    return np.maximum(d, (z - topo - folga) * .8)


def lapela(c, corpo, abre, larg):
    """Gola dobrada para fora, acompanhando o corpo."""
    t = np.clip((c.z - 0.225) / 0.17, 0, 1)
    w = larg * t - 0.020 * (np.abs(c.z - 0.405) < 0.006)
    c.soma(np.maximum(np.abs(corpo - 0.0105) - 0.0042, np.maximum(np.maximum(np.abs(c.x) - abre - w, abre - 0.004 - np.abs(c.x)), np.maximum(c.y + 0.01, np.maximum(0.23 - c.z, c.z - 0.475)))) * .85, 0.004)


def dobras(c, f=0.004):
    return F(f) * (np.sin(c.z * 46 + c.x * 22 + 2 * np.sin(c.x * 31)) * .6 + np.sin(c.z * 83 - c.x * 40 + c.y * 30) * .4)


@escultura((-0.25, -0.18, -0.03), (0.25, 0.21, 0.60), 0.0031)
def colete(c):
    corpo = casca_tronco(c, 0.012) + dobras(c)
    casca = np.abs(corpo) - 0.0040
    casca = np.maximum(casca, 0.030 + 0.03 * np.abs(c.x) * 4 * (c.y < 0) - c.z)
    # aberto na frente, em V
    abre = 0.040 + 0.045 * np.clip((c.z - 0.05) / 0.4, 0, 1) + 0.03 * np.clip((0.10 - c.z) / .1, 0, 1)
    casca = np.maximum(casca, np.where(c.y < 0.0, abre - np.abs(c.x), -1))
    # decote e cavas
    casca = np.maximum(casca, 0.078 - np.sqrt(c.x ** 2 + ((c.y + 0.02) * .85) ** 2) - 3 * np.maximum(0, 0.42 - c.z))
    cava = np.sqrt((c.y - 0.015) ** 2 * 1.15 + (c.z - 0.405) ** 2) - 0.082
    casca = np.maximum(casca, np.where(np.abs(c.x) > 0.10, -cava, -1))
    c.soma(casca)
    # lapela e gola levantada
    lapela(c, corpo, abre, 0.052)
    dois(lambda s: c.soma(np.maximum(np.maximum(np.abs(corpo - 0.007) - 0.0035, np.abs(c.z - 0.225 + s * c.x * .15) - 0.015), np.maximum(np.abs(c.x - s * 0.112) - 0.026, c.y)), 0.002))
    gola = np.maximum(np.abs(np.sqrt(c.x ** 2 + ((c.y - 0.018) * 1.0) ** 2) - (0.090 + 0.30 * np.maximum(0, c.z - 0.455))) - 0.0045, np.maximum(np.abs(c.z - 0.488) - 0.034 - 0.10 * (c.y - 0), -c.y - 0.045))
    c.soma(gola, 0.006)
    # rebites pontudos nos ombros e na barra
    for i in range(5):
        for j in range(2):
            dois(lambda s: c.marca(c.caps((s * (0.098 + i * 0.0185), -0.030 + j * 0.055, 0.484 - i * 0.0085), (s * (0.103 + i * 0.0235), -0.030 + j * 0.057, 0.520 - i * 0.0105), 0.0078, 0.0010), 0.001))
    for i in range(16):
        a = np.radians(28 + i * 20.3)
        lx, ly = 0.171, 0.132
        c.marca(c.esfera((lx * np.sin(a), 0.018 - ly * np.cos(a), 0.052), 0.0066), 0.0008)
    c.ruido(50, 0.0010, 43, 2)


@escultura((-0.30, -0.24, -0.72), (0.30, 0.30, 0.64), 0.0044)
def casaco(c):  # casacão do vocalista, aberto e rasgado embaixo
    z = c.z
    saia = np.clip(-z / 0.70, 0, 1)
    corpo = casca_tronco(c, 0.016)
    lx, ly = 0.150 + 0.115 * saia, 0.118 + 0.115 * saia
    ang = np.arctan2(c.x, -(c.y - 0.03))
    onda = 1 + (0.030 + 0.085 * saia) * np.sin(ang * 9 + 0.6) * saia ** .5
    k = np.sqrt((c.x / (lx * onda)) ** 2 + ((c.y - 0.03) / (ly * onda)) ** 2)
    ds = (k - 1) * np.minimum(lx, ly)
    d = np.where(z > 0.10, corpo, np.where(z < 0.02, ds, ds + (corpo - ds) * sm01((z - 0.02) / 0.08))) + dobras(c, .0032) * (1 - saia) + F(0.004) * np.sin(ang * 26 + 2 * np.sin(z * 9)) * saia
    casca = np.abs(d) - 0.0046
    abre = 0.030 + 0.050 * sm01((z - 0.05) / 0.4) + 0.105 * saia
    casca = np.maximum(casca, np.where(c.y < 0.03, (abre - np.abs(c.x)) * .8, -1))
    # barra em farrapos
    rasgo = -0.63 + 0.05 * np.sin(ang * 11) + 0.035 * np.sin(ang * 23 + 1) + 0.02 * np.sin(ang * 51)
    casca = np.maximum(casca, (rasgo - z) * .7)
    casca = np.maximum(casca, 0.076 - np.sqrt(c.x ** 2 + (c.y * .85) ** 2) - 3 * np.maximum(0, 0.43 - z))
    cava = np.sqrt((c.y - 0.015) ** 2 * 1.2 + (z - 0.415) ** 2) - 0.062
    casca = np.maximum(casca, np.where(np.abs(c.x) > 0.13, -cava, -1))
    c.soma(casca)
    # gola alta de vampiro
    rg = np.sqrt(c.x ** 2 + (c.y - 0.012) ** 2)
    ponta = 0.555 + 0.060 * np.clip(np.abs(c.x) / 0.12, 0, 1) ** 1.5
    c.soma(np.maximum(np.abs(rg - (0.086 + 0.42 * np.maximum(0, z - 0.45))) - 0.0046, np.maximum(np.maximum(0.450 - z, z - ponta), -c.y - 0.052)) * .85, 0.008)
    # lapelas largas e botões
    lapela(c, corpo, 0.030 + 0.050 * sm01((z - 0.05) / 0.4), 0.066)
    def lap(s):
        for i in range(4):
            c.marca(c.esfera((s * (0.098 + 0.002 * i), -0.112, 0.200 - i * 0.045), 0.0105), 0.001)
    dois(lap)
    c.ruido(42, 0.0012, 53, 2)


@escultura((-0.085, -0.085, -0.31), (0.085, 0.085, 0.075), 0.0028)
def manga_cima(c):
    q = np.sqrt((c.x) ** 2 + c.y ** 2)
    r = 0.046 - 0.010 * np.clip(-c.z / 0.28, 0, 1) + (0.0008 + 0.0024 * np.clip(-c.z / 0.28, 0, 1) ** 2) * np.sin(c.z * 105 + np.arctan2(c.y, c.x)) + 0.0010 * np.sin(c.z * 190 - c.x * 60)
    d = np.where(c.z > 0, np.sqrt(q * q + (c.z * 1.1) ** 2) - 0.0475, q - r)
    d = np.maximum(d, -c.z - 0.292)
    c.soma(np.maximum(d, -(np.maximum(q - 0.026, c.z + 0.02))))
    c.ruido(48, 0.0010, 63, 2)


@escultura((-0.10, -0.10, -0.27), (0.10, 0.10, 0.06), 0.0029)
def manga_baixo(c):
    q = np.sqrt(c.x ** 2 + c.y ** 2)
    t = np.clip(-c.z / 0.22, 0, 1)
    a = np.arctan2(c.y, c.x)
    r = 0.037 + 0.036 * t ** 2.6 + 0.0024 * np.clip(1 - t * 1.6, 0, 1) * np.sin(c.z * 110 + a) + 0.006 * t ** 3 * np.sin(a * 6)
    d = np.where(c.z > 0, np.sqrt(q * q + c.z ** 2) - 0.0372, q - r)
    d = np.maximum(d, -c.z - 0.222 - 0.006 * np.sin(a * 9))
    c.soma(np.maximum(d, -(np.maximum(q - r + 0.0075, c.z + 0.03))))
    c.marca(np.maximum(np.abs(q - r) - 0.0062, np.abs(c.z + 0.205) - 0.009), 0.002)
    c.ruido(48, 0.0010, 73, 2)


@escultura((-0.17, -0.20, 0.30), (0.17, 0.14, 0.56), 0.0029)
def bandana(c):  # lenço no pescoço
    a = np.arctan2(c.x, -c.y)
    q = np.sqrt((c.x / 1.08) ** 2 + (c.y - 0.005) ** 2)
    z0 = 0.480 + 0.018 * np.cos(a + np.pi)
    c.soma(np.sqrt((q - 0.083 - 0.004 * np.sin(a * 7)) ** 2 * 1.0 + ((c.z - z0) * .62) ** 2) - 0.0165 - 0.0030 * np.sin((c.z - z0) * 260 + a * 5))
    # triângulo na frente
    alt = np.clip((0.485 - c.z) / 0.15, 0, 1)
    y0 = -0.093 - 0.030 * np.sin(alt * 2.0) - 0.006 * np.sin(c.x * 70 + c.z * 30) + 0.9 * c.x ** 2 * 2
    c.soma(np.maximum(np.abs(c.y - y0) - 0.0042, np.maximum(np.abs(c.x) - 0.098 * (1 - alt), np.maximum(c.z - 0.49, 0.335 - c.z))) * .75, 0.006)
    dois(lambda s: c.soma(c.curva([(s * 0.008, 0.090, 0.480), (s * 0.030, 0.108, 0.455), (s * 0.038, 0.112, 0.405)], [0.011, 0.012, 0.005]), 0.004))
    c.ruido(50, 0.0010, 83, 2)


@escultura((-0.21, -0.17, 0.0), (0.21, 0.20, 0.52), 0.0033)
def cartucheira(c):  # bandoleira de balas, do ombro à cintura
    n = 34
    for i in range(n):
        a = i / n * 2 * np.pi
        p = np.array([0.150 * np.sin(a) + 0.02, 0.014 - 0.148 * np.cos(a), 0.275 + 0.20 * np.sin(a) * -1])
        t = np.array([np.cos(a), np.sin(a) * .95, -1.2 * np.cos(a)])
        t /= np.linalg.norm(t)
        nn = np.array([np.sin(a), -np.cos(a), 0.0])
        e = np.cross(t, nn)
        e /= np.linalg.norm(e)
        q = np.array([0.150 * np.sin(a + .19) + 0.02, 0.014 - 0.148 * np.cos(a + .19), 0.275 - 0.20 * np.sin(a + .19)])
        for f in (-0.011, 0, 0.011):
            c.soma(c.caps(p + e * f, q + e * f, 0.0052), 0.003)
        b = p + nn * 0.0085
        c.marca(c.caps(b - e * 0.021, b + e * 0.012, 0.0058), 0.0006)
        c.marca(c.caps(b + e * 0.012, b + e * 0.026, 0.0052, 0.0012), 0.0006)


@escultura((-0.165, -0.12, -0.085), (0.165, 0.13, 0.035), 0.0026)
def cinto(c):
    k = np.sqrt((c.x / 0.146) ** 2 + ((c.y - 0.022) / 0.098) ** 2)
    c.soma(np.maximum(np.abs((k - 1) * 0.098) - 0.0052, np.abs(c.z + 0.026 - 0.05 * c.x) - 0.0185))
    # fivela de caveira
    c.marca(c.caixa((0, -0.083, -0.026), (0.036, 0.008, 0.027), 0.006), 0.002)
    c.marca(c.elipse((0, -0.093, -0.020), (0.019, 0.010, 0.016)), 0.002)
    c.marca(c.caixa((0, -0.094, -0.037), (0.010, 0.007, 0.008), 0.004), 0.003)
    dois(lambda s: c.tira(c.esfera((s * 0.0075, -0.103, -0.021), 0.0062), 0.001))
    for i in range(26):
        a = np.radians(26 + i * 12.3)
        x, y = 0.146 * np.sin(a), 0.022 - 0.098 * np.cos(a)
        c.marca(c.caps((x * 1.02, y * 1.02, -0.026 + .05 * x), (x * 1.10, 0.022 + (y - .022) * 1.12, -0.026 + .05 * x), 0.0068, 0.0015), 0.0008)
    c.ruido(60, 0.0007, 93, 2)


@escultura((-0.085, -0.225, -0.115), (0.085, 0.12, 0.30), 0.0030)
def coturno(c):  # pivô no tornozelo; sola em -0.10
    c.soma(c.curva([(0, 0.022, 0.265), (0, 0.022, 0.12), (0, 0.016, 0.02), (0, 0.010, -0.040)], [0.060, 0.054, 0.049, 0.050]), 0.006)
    c.soma(c.curva([(0, 0.010, -0.035), (0, -0.070, -0.046), (0, -0.138, -0.052)], [0.049, 0.043, 0.043]), 0.018)
    c.soma(c.elipse((0, -0.142, -0.045), (0.050, 0.055, 0.036)), 0.010)
    c.corta(c.plano((0, 0, -0.072), (0, 0, -1)))
    c.tira(c.caps((0, 0.022, 0.19), (0, 0.022, 0.32), 0.050), 0.003)
    # sola tratorada
    pl = np.minimum(np.sqrt(np.maximum(np.abs(c.y + 0.045) - 0.095, 0) ** 2 + c.x ** 2) - 0.054, 1)
    sola = np.maximum(pl, np.abs(c.z + 0.084) - 0.0165)
    sola = np.maximum(sola, -np.maximum(np.abs(np.mod(c.y + 0.3, 0.030) - 0.015) - 0.0045, np.maximum(c.z + 0.090, -pl - 0.012)))
    c.soma(sola, 0.002)
    c.soma(np.abs(np.maximum(pl - 0.002, np.abs(c.z + 0.066) - 0.003)) - 0.001, 0.002)
    # fivelas e cadarço
    for z, y in ((0.215, 0.022), (0.145, 0.022), (0.070, 0.018)):
        c.soma(np.maximum(np.abs(np.sqrt(c.x ** 2 + (c.y - y) ** 2) - (0.0585 + 0.03 * (z - .1))) - 0.0042, np.abs(c.z - z) - 0.0115), 0.002)
        c.marca(c.caixa((0.052, y - 0.036, z), (0.013, 0.006, 0.015), 0.003, (0, 0, 52)), 0.001)
    for i in range(7):
        z = 0.245 - i * 0.036
        dois(lambda s: c.soma(c.caps((s * 0.018, y0(z), z), (-s * 0.018, y0(z - 0.022), z - 0.022), 0.0038), 0.001))
    c.d = c.d + dobras(c, .0016) * (c.z > -0.05)
    c.ruido(55, 0.0009, 103, 2)


def y0(z):
    return 0.022 - (0.054 + 0.035 * z) - 0.10 * max(0, 0.05 - z)


@escultura((-0.075, -0.235, -0.115), (0.075, 0.13, 0.33), 0.0030)
def bota(c):  # bico fino e salto
    c.soma(c.curva([(0, 0.020, 0.29), (0, 0.026, 0.13), (0, 0.016, 0.03), (0, 0.012, -0.035)], [0.062, 0.050, 0.043, 0.044]), 0.006)
    c.soma(c.curva([(0, 0.010, -0.030), (0, -0.075, -0.056), (0, -0.150, -0.072), (0, -0.215, -0.078)], [0.043, 0.036, 0.026, 0.008]), 0.012)
    c.corta(c.plano((0, 0, -0.085), (0, 0, -1)))
    c.soma(np.maximum(c.caixa((0, 0.032, -0.088), (0.036, 0.034, 0.024), 0.008, (8, 0, 0)), -1), 0.004)
    pl = c.caps((0, 0.03, -0.086), (0, -0.196, -0.086), 0.046, 0.010)
    c.soma(np.maximum(pl, np.abs(c.z + 0.086) - 0.0055), 0.002)
    # cano em V
    c.corta((c.z - 0.262 - 0.055 * np.abs(np.sin(np.arctan2(c.x, c.y - .02))) ** .8 + 0.04) * .8, 0.002)
    c.tira(c.caps((0, 0.020, 0.245), (0, 0.020, 0.40), 0.047), 0.003)
    # bordado
    a = np.arctan2(c.x, -(c.y - 0.02))
    for k, f in ((0.0, 1), (0.018, 1), (0.036, 1)):
        lin = np.abs(c.z - 0.13 - k - 0.045 * np.cos(a * 4)) - 0.0022
        c.d = np.where((lin < 0.003) & (c.z > 0.05), c.d - 0.0020 * sm01((0.003 - lin) / 0.003), c.d)
    # espora
    c.soma(np.maximum(np.abs(np.sqrt(c.x ** 2 + (c.y - 0.012) ** 2) - 0.0475) - 0.003, np.abs(c.z + 0.030) - 0.005), 0.001)
    c.marca(c.caps((0, 0.058, -0.030), (0, 0.088, -0.028), 0.005), 0.002)
    for i in range(4):
        b = np.radians(i * 45)
        v = np.array([0, np.cos(b), np.sin(b)]) * 0.019
        c.marca(c.caps(np.array([0, 0.098, -0.028]) - v, np.array([0, 0.098, -0.028]) + v, 0.0022), 0.001)
    c.d = c.d + dobras(c, .0014) * (c.z > -0.05)
    c.ruido(55, 0.0009, 113, 2)


# nome: (função, escala, triângulos, cor base, cor gasta, tipo)
PECAS_R = {
    "cartola": (cartola, CAB, 4200, "feltro"), "moicano": (moicano, CAB, 5200, "cabelo"), "chapeu": (chapeu, CAB, 4200, "camurca"), "elmo": (elmo, CAB, 6500, "ferro"),
    "colete": (colete, 1, 7500, "couro"), "casaco": (casaco, 1, 8500, "couro"), "manga_cima": (manga_cima, 1, 900, "couro"), "manga_baixo": (manga_baixo, 1, 1300, "couro"),
    "bandana": (bandana, 1, 2600, "pano"), "cartucheira": (cartucheira, 1, 6500, "balas"), "cinto": (cinto, 1, 3800, "couro"),
    "coturno": (coturno, 1, 4200, "couro"), "bota": (bota, 1, 4200, "camurca"),
}

if __name__ == "__main__":
    limpa()
    quais = sys.argv[sys.argv.index("--") + 1:] or list(PECAS_R)
    obs, x = [], 0
    for n in quais:
        f, e, *_ = PECAS_R[n]
        o = do_campo(n, f(), e)
        o.location = (x + o.dimensions.x / 2, 0, -o.bound_box[0][2])
        x += o.dimensions.x + 0.03
        obs.append(o)
        diz(n, len(o.data.vertices))
    bpy.context.view_layer.update()
    foto(obs, f"roupa_{quais[0]}.png", ((0, 5), (45, 12)), 900)
