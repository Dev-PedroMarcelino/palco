"""Esqueleto da banda: cada osso é uma peça, com o pivô na junta de cima."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from comum import *
from sdf import *


def dois(f):
    """Aplica nos dois lados do rosto."""
    f(1)
    f(-1)


def arco_dentes(z, n, larg, prof, y0):
    """Pontos de uma arcada em U, do centro para os lados: (x, y, ângulo)."""
    t = (np.arange(n) - (n - 1) / 2) / ((n - 1) / 2)
    ang = t * 1.18
    return [(np.sin(a) * larg, y0 + (1 - np.cos(a)) * prof, a) for a in ang]


@escultura((-1.0, -1.12, -0.95), (1.0, 1.2, 1.42), 0.0105)
def cranio(c):
    # caixa craniana
    c.soma(c.elipse((0, 0.20, 0.60), (0.735, 0.90, 0.70)))
    c.soma(c.elipse((0, -0.26, 0.62), (0.63, 0.50, 0.56)), 0.22)
    c.soma(c.elipse((0, 0.62, 0.34), (0.52, 0.46, 0.44)), 0.25)
    dois(lambda s: c.soma(c.elipse((s * 0.40, 0.30, 0.74), (0.36, 0.42, 0.42)), 0.2))
    # base achatada
    c.corta(c.plano((0, 0.3, -0.12), (0, 0.16, -1)), 0.22)
    c.soma(c.elipse((0, 0.05, -0.12), (0.40, 0.46, 0.20)), 0.18)
    # rosto
    c.soma(c.elipse((0, -0.26, 0.06), (0.52, 0.40, 0.40)), 0.12)
    c.soma(c.elipse((0, -0.52, -0.08), (0.50, 0.34, 0.40)), 0.16)
    c.soma(c.elipse((0, -0.56, -0.42), (0.35, 0.34, 0.27)), 0.14)
    # têmporas fundas
    dois(lambda s: c.tira(c.elipse((s * 0.93, -0.33, 0.16), (0.27, 0.32, 0.40), (0, 0, s * -14)), 0.10))
    # arcada da sobrancelha, com cara de poucos amigos
    dois(lambda s: c.soma(c.curva([(s * 0.03, -0.765, 0.135), (s * 0.20, -0.785, 0.215), (s * 0.40, -0.715, 0.29), (s * 0.55, -0.555, 0.245), (s * 0.565, -0.47, 0.0), (s * 0.52, -0.52, -0.16)], [0.07, 0.085, 0.085, 0.08, 0.065, 0.07]), 0.07))
    c.soma(c.elipse((0, -0.74, 0.22), (0.14, 0.12, 0.11)), 0.10)
    # maçãs do rosto e arco até a orelha
    dois(lambda s: c.soma(c.elipse((s * 0.475, -0.60, -0.23), (0.17, 0.15, 0.125), (0, s * 22, 0)), 0.10))
    dois(lambda s: c.soma(c.curva([(s * 0.50, -0.52, -0.21), (s * 0.66, -0.33, -0.17), (s * 0.725, -0.08, -0.11), (s * 0.66, 0.16, -0.04)], [0.075, 0.055, 0.05, 0.075]), 0.05))
    # processo mastoide
    dois(lambda s: c.soma(c.caps((s * 0.60, 0.30, -0.02), (s * 0.54, 0.27, -0.27), 0.13, 0.065), 0.10))
    # osso do nariz
    c.soma(c.curva([(0, -0.79, 0.14), (0, -0.86, 0.0), (0, -0.935, -0.105)], [0.085, 0.062, 0.045]), 0.07)
    # órbitas: caídas para fora e fundas
    dois(lambda s: c.tira(c.elipse((s * 0.295, -0.83, 0.005), (0.215, 0.34, 0.185), (0, s * 13, 0)), 0.055))
    dois(lambda s: c.tira(c.elipse((s * 0.27, -0.60, 0.0), (0.16, 0.36, 0.14), (0, s * 10, s * -14)), 0.05))
    # nariz: coração de cabeça para baixo
    dois(lambda s: c.tira(c.elipse((s * 0.062, -0.88, -0.265), (0.070, 0.26, 0.125), (0, s * -16, 0)), 0.03))
    c.tira(c.elipse((0, -0.90, -0.17), (0.055, 0.22, 0.10)), 0.03)
    c.soma(c.curva([(0, -0.80, -0.36), (0, -0.84, -0.30), (0, -0.78, -0.18)], [0.018, 0.014, 0.012]), 0.02)
    # bochecha funda embaixo do arco
    dois(lambda s: c.tira(c.elipse((s * 0.50, -0.42, -0.46), (0.17, 0.28, 0.20)), 0.10))
    # raízes e dentes de cima
    for i, (x, y, a) in enumerate(arco_dentes(0, 12, 0.325, 0.36, -0.875)):
        gr = np.degrees(a)
        h = 0.105 if abs(i - 5.5) not in (2.5,) else 0.122
        w = 0.052 if abs(i - 5.5) < 3 else 0.055
        c.soma(c.caps((x * 0.93, y + 0.03, -0.42), (x, y + 0.012, -0.60), 0.034, 0.040), 0.05)
        c.soma(c.caixa((x, y + 0.02, -0.70), (w * 0.86, 0.042, h), 0.034, (0, 0, gr)), 0.004)
    c.tira(c.elipse((0, -0.42, -0.78), (0.235, 0.36, 0.20)), 0.04)
    # suturas: riscos rasos em zigue-zague
    zig = 0.028 * np.sin(c.x * 58) + 0.02 * np.sin(c.x * 131 + 1.3)
    sut = np.abs(c.y - (-0.10 - 0.16 * (c.x / 0.7) ** 2) - zig)
    alto = np.clip((c.z - 0.62) / 0.2, 0, 1)
    c.d = c.d + np.maximum(0, 0.016 - sut) * 0.75 * alto
    zig = 0.024 * np.sin(c.y * 62) + 0.017 * np.sin(c.y * 140)
    sut = np.abs(c.x - zig)
    c.d = c.d + np.maximum(0, 0.015 - sut) * 0.75 * np.clip((c.y + 0.06) / 0.08, 0, 1) * alto
    # relevo do osso
    c.ruido(3.2, 0.016, 3, 3)
    c.ruido(17, 0.0045, 9, 2)
    return c


@escultura((-0.85, -1.08, -1.42), (0.85, 0.40, 0.02), 0.0105)
def mandibula(c):
    """Pivô no côndilo: (0, 0.10, -0.12) do crânio."""
    dois(lambda s: c.soma(c.curva([(0, -0.79, -1.17), (s * 0.20, -0.755, -1.16), (s * 0.40, -0.52, -1.11), (s * 0.535, -0.18, -1.02), (s * 0.585, 0.02, -0.88)], [0.115, 0.115, 0.098, 0.092, 0.10]), 0.05))
    dois(lambda s: c.soma(c.curva([(s * 0.10, -0.80, -1.02), (s * 0.30, -0.62, -1.00), (s * 0.47, -0.32, -0.95), (s * 0.56, -0.05, -0.84)], [0.07, 0.07, 0.066, 0.07]), 0.05))
    # ramo que sobe até a junta: chato
    dois(lambda s: c.soma(c.caixa((s * 0.60, 0.03, -0.60), (0.042, 0.17, 0.34), 0.04, (-10, s * -3, 0)), 0.07))
    dois(lambda s: c.soma(c.elipse((s * 0.615, 0.12, -0.19), (0.095, 0.06, 0.065)), 0.07))
    dois(lambda s: c.soma(c.caps((s * 0.60, -0.10, -0.42), (s * 0.60, -0.14, -0.24), 0.055, 0.026), 0.06))
    dois(lambda s: c.tira(c.elipse((s * 0.61, 0.0, -0.17), (0.2, 0.075, 0.10)), 0.04))
    # queixo
    c.soma(c.elipse((0, -0.86, -1.215), (0.155, 0.085, 0.085)), 0.08)
    dois(lambda s: c.soma(c.esfera((s * 0.12, -0.855, -1.245), 0.06), 0.06))
    dois(lambda s: c.tira(c.esfera((s * 0.20, -0.90, -1.10), 0.030), 0.02))
    # osso que segura os dentes
    for i, (x, y, a) in enumerate(arco_dentes(0, 12, 0.300, 0.35, -0.845)):
        gr = np.degrees(a)
        c.soma(c.caps((x * 1.02, y + 0.03, -1.12), (x, y + 0.02, -0.99), 0.048, 0.040), 0.05)
        c.soma(c.caixa((x, y + 0.02, -0.905), (0.0435, 0.038, 0.092), 0.032, (0, 0, gr)), 0.004)
    c.ruido(3.4, 0.014, 21, 3)
    c.ruido(17, 0.0042, 29, 2)
    return c



CAB = 0.128  # tamanho da cabeça: um pouco maior que a real, para ler de longe

COSTELAS = [(0.062, 0.058), (0.094, 0.078), (0.116, 0.092), (0.131, 0.101), (0.140, 0.107), (0.145, 0.111), (0.146, 0.112), (0.142, 0.110), (0.133, 0.104), (0.118, 0.094)]


def vertebra(c, z, r, y=0.055, tras=0.045, lado=0.03, alt=0.030):
    c.soma(c.elipse((0, y, z), (r, r * 0.9, alt * 0.47)), 0.002)
    c.soma(c.toro((0, y, z + alt * 0.36), r * 0.8, 0.0045), 0.003)
    c.soma(c.toro((0, y, z - alt * 0.36), r * 0.8, 0.0045), 0.003)
    c.soma(c.caps((0, y + r * 0.8, z), (0, y + r + tras, z - 0.016), 0.0085, 0.0055), 0.005)
    dois(lambda s: c.soma(c.caps((s * r * 0.7, y + r * 0.6, z), (s * (r + lado), y + r * 1.1, z + 0.004), 0.0075, 0.0055), 0.005))


@escultura((-0.215, -0.135, -0.02), (0.215, 0.165, 0.645), 0.0024)
def tronco(c):
    for i in range(4):
        vertebra(c, 0.012 + i * 0.036, 0.0235 - i * 0.0008, 0.045 + i * 0.004, 0.042, 0.034, 0.034)
    for i in range(12):
        vertebra(c, 0.152 + i * 0.0275, 0.0205 - i * 0.0004, 0.060 + 0.014 * np.sin(i / 11 * np.pi), 0.030, 0.018, 0.026)
    for i in range(6):
        vertebra(c, 0.484 + i * 0.0255, 0.0165, 0.062 - i * 0.0075, 0.020, 0.013, 0.024)
    for i, (w, d) in enumerate(COSTELAS):
        z0 = 0.462 - i * 0.0325
        fim = np.pi * (0.93 if i < 6 else (0.86, 0.80, 0.62, 0.52)[i - 6])
        t = np.linspace(0.10, fim, 9)
        cai = 0.055 + 0.030 * i / 9
        for s in (1, -1):
            pts = [(s * w * np.sin(a), 0.020 + d * np.cos(a) * (1.0 if a < 1.57 else 0.95), z0 - cai * (a / np.pi) ** 1.3 + (0.02 if a > 2.4 and i > 3 else 0) * (a - 2.4) * (i - 3) * 0.4) for a in t]
            c.soma(c.curva(pts, [0.0070] + [0.0066] * 7 + [0.0082], 4), 0.004)
            # chatas, como costela de verdade
            c.soma(c.curva([(p[0], p[1], p[2] - 0.0055) for p in pts[1:-1]], 0.0052, 4), 0.003)
    # esterno e a borda de cartilagem
    c.soma(c.caixa((0, -0.066, 0.405), (0.021, 0.0065, 0.026), 0.006, (-14, 0, 0)), 0.006)
    c.soma(c.caixa((0, -0.083, 0.325), (0.0145, 0.006, 0.062), 0.0055, (-10, 0, 0)), 0.006)
    c.soma(c.caps((0, -0.091, 0.262), (0, -0.093, 0.235), 0.007, 0.004), 0.006)
    dois(lambda s: c.soma(c.curva([(s * 0.012, -0.090, 0.275), (s * 0.045, -0.088, 0.225), (s * 0.085, -0.070, 0.180), (s * 0.108, -0.045, 0.155)], [0.008, 0.0075, 0.007, 0.0055]), 0.006))
    for i in range(6):
        z = 0.400 - i * 0.022
        dois(lambda s: c.soma(c.caps((s * 0.012, -0.070 - i * 0.0035, z), (s * COSTELAS[i][0] * 0.24, 0.022 - COSTELAS[i][1] * 0.93, z - 0.004 - i * 0.004), 0.0062, 0.0068), 0.005))
    # clavículas e omoplatas
    dois(lambda s: c.soma(c.curva([(s * 0.018, -0.066, 0.438), (s * 0.070, -0.066, 0.455), (s * 0.125, -0.030, 0.470), (s * 0.178, 0.005, 0.474)], [0.0115, 0.0085, 0.0085, 0.0115]), 0.006))
    # triângulo de ponta para baixo
    dois(lambda s: c.soma(np.maximum(c.caixa((s * 0.108, 0.108, 0.372), (0.050, 0.0042, 0.080), 0.004, (4, s * 12, s * -24)), c.plano((s * 0.150, 0.09, 0.400), (s * 0.90, 0, -0.42))), 0.004))
    dois(lambda s: c.soma(c.caps((s * 0.075, 0.123, 0.300), (s * 0.150, 0.075, 0.425), 0.0065, 0.009), 0.006))
    dois(lambda s: c.soma(c.curva([(s * 0.066, 0.132, 0.408), (s * 0.120, 0.118, 0.438), (s * 0.172, 0.062, 0.472), (s * 0.186, 0.014, 0.476)], [0.006, 0.0085, 0.0105, 0.012]), 0.006))
    dois(lambda s: c.soma(c.elipse((s * 0.166, 0.030, 0.438), (0.013, 0.020, 0.023)), 0.008))
    c.ruido(46, 0.0011, 5, 2)
    c.ruido(170, 0.0005, 7, 1)


@escultura((-0.165, -0.115, -0.215), (0.165, 0.135, 0.03), 0.0024)
def bacia(c):
    for i in range(1):
        vertebra(c, -0.018, 0.025, 0.045, 0.040, 0.034, 0.034)
    # sacro
    c.soma(c.elipse((0, 0.075, -0.075), (0.043, 0.020, 0.052), (24, 0, 0)), 0.01)
    c.soma(c.caps((0, 0.098, -0.115), (0, 0.085, -0.155), 0.014, 0.005), 0.01)
    for i in range(3):
        dois(lambda s: c.tira(c.caps((s * 0.018, 0.05, -0.055 - i * 0.022), (s * 0.018, 0.13, -0.062 - i * 0.022), 0.0048), 0.003))
    # asas do ilíaco: casca fina, aberta para cima
    def asa(s):
        c.soma(np.maximum(np.abs(c.elipse((s * 0.030, 0.020, -0.010), (0.118, 0.088, 0.110))) - 0.0050,
                          np.maximum(np.maximum(-s * c.x + 0.036, c.z - (0.012 - 0.55 * np.maximum(0, -c.y - 0.01))), np.maximum(-c.z - 0.115, -c.y - 0.055))), 0.007)
        c.soma(c.curva([(s * 0.050, 0.098, -0.022), (s * 0.095, 0.078, 0.008), (s * 0.138, 0.018, 0.004), (s * 0.130, -0.040, -0.030)], [0.010, 0.010, 0.010, 0.012]), 0.007)
        c.soma(c.caps((s * 0.125, -0.038, -0.035), (s * 0.100, -0.020, -0.105), 0.011, 0.018), 0.012)
        c.soma(c.esfera((s * 0.098, 0.0, -0.118), 0.031), 0.012)
        c.tira(c.esfera((s * 0.122, -0.006, -0.124), 0.024), 0.004)
        c.soma(c.curva([(s * 0.085, -0.020, -0.118), (s * 0.045, -0.052, -0.120), (s * 0.006, -0.058, -0.132)], [0.013, 0.010, 0.014]), 0.008)
        c.soma(c.curva([(s * 0.006, -0.056, -0.140), (s * 0.040, -0.034, -0.170), (s * 0.068, 0.012, -0.182), (s * 0.088, 0.020, -0.135)], [0.012, 0.010, 0.016, 0.016]), 0.008)
        c.soma(c.caps((s * 0.052, 0.080, -0.050), (s * 0.090, 0.045, -0.085), 0.016, 0.017), 0.012)
    dois(asa)
    c.ruido(46, 0.0011, 5, 2)
    c.ruido(170, 0.0005, 7, 1)


def osso_longo(c, l, r, cab, pe, semente):
    c.soma(c.curva([(0, 0, -cab), (0.003, 0.002, -l * 0.35), (0, -0.003, -l * 0.7), (0, 0, -l + pe)], [r * 1.35, r, r, r * 1.35]), 0.006)
    c.ruido(48, 0.0012, semente, 2)
    c.ruido(170, 0.0005, semente + 3, 1)


@escultura((-0.045, -0.04, -0.31), (0.045, 0.045, 0.04), 0.0021)
def umero(c):
    c.soma(c.esfera((0, 0, 0), 0.0245))
    c.soma(c.elipse((0.012, 0, -0.010), (0.020, 0.020, 0.024)), 0.006)
    dois(lambda s: c.soma(c.elipse((s * 0.020, 0, -0.275), (0.0135, 0.0125, 0.014)), 0.010))
    c.soma(c.caps((-0.018, 0, -0.283), (0.018, 0, -0.283), 0.0125), 0.005)
    c.tira(c.toro((0, 0, -0.283), 0.0155, 0.0035, (0, 90, 0)), 0.003)
    osso_longo(c, 0.28, 0.0105, 0.015, 0.02, 31)


@escultura((-0.045, -0.04, -0.29), (0.045, 0.045, 0.04), 0.0021)
def antebraco(c):
    # ulna com o gancho do cotovelo, e rádio
    c.soma(c.curva([(0.010, 0.012, 0.014), (0.011, 0.004, -0.020), (0.015, 0.002, -0.12), (0.013, 0, -0.245)], [0.0145, 0.0125, 0.0078, 0.0085]), 0.005)
    c.soma(c.curva([(-0.013, -0.002, -0.004), (-0.012, -0.002, -0.035), (-0.0165, -0.004, -0.13), (-0.011, 0, -0.243)], [0.0125, 0.0082, 0.0088, 0.0155]), 0.005)
    c.soma(c.elipse((-0.013, -0.002, -0.002), (0.0145, 0.0145, 0.008)), 0.003)
    c.soma(c.elipse((0.0, 0, -0.252), (0.021, 0.0125, 0.008)), 0.004)
    c.ruido(48, 0.0011, 41, 2)
    c.ruido(170, 0.0005, 43, 1)


@escultura((-0.06, -0.06, -0.46), (0.085, 0.06, 0.05), 0.0025)
def femur(c):
    c.soma(c.esfera((0, 0, 0), 0.0255))
    c.soma(c.caps((0.004, 0, -0.004), (0.045, 0, -0.036), 0.0145, 0.018), 0.008)
    c.soma(c.elipse((0.055, 0.004, -0.030), (0.016, 0.018, 0.026)), 0.010)
    c.soma(c.curva([(0.046, 0, -0.045), (0.040, -0.006, -0.16), (0.022, -0.006, -0.30), (0.006, 0, -0.395)], [0.0185, 0.0135, 0.013, 0.019]), 0.008)
    dois(lambda s: c.soma(c.elipse((0.004 + s * 0.022, 0.004, -0.418), (0.019, 0.027, 0.020)), 0.009))
    c.soma(c.elipse((0.004, -0.031, -0.412), (0.018, 0.009, 0.021)), 0.004)
    c.ruido(44, 0.0013, 51, 2)
    c.ruido(160, 0.0005, 53, 1)


@escultura((-0.055, -0.05, -0.44), (0.055, 0.05, 0.03), 0.0025)
def tibia(c):
    c.soma(c.elipse((0, 0, -0.012), (0.039, 0.028, 0.016)))
    c.soma(c.curva([(0, 0, -0.022), (0.002, -0.008, -0.09), (0.002, -0.004, -0.24), (0, 0, -0.385)], [0.026, 0.0165, 0.0125, 0.0175]), 0.008)
    c.soma(c.curva([(0.030, 0.012, -0.030), (0.034, 0.012, -0.15), (0.030, 0.008, -0.27), (0.024, 0.002, -0.395)], [0.0115, 0.0065, 0.0065, 0.011]), 0.003)
    c.soma(c.elipse((0.002, 0, -0.398), (0.026, 0.020, 0.013)), 0.006)
    c.ruido(44, 0.0013, 61, 2)
    c.ruido(160, 0.0005, 63, 1)


POSES = {
    # (dobra das três juntas de cada dedo, do indicador ao mínimo), (polegar: abre, dobra, fecha)
    "punho": ([(72, 88, 52), (76, 90, 54), (78, 92, 55), (80, 92, 56)], (18, 58, 40)),
    "acorde": ([(38, 62, 40), (52, 58, 36), (40, 66, 44), (58, 52, 34)], (30, 46, 12)),
    "palheta": ([(46, 72, 34), (58, 78, 44), (64, 80, 48), (68, 82, 50)], (12, 50, 14)),
    "garra": ([(12, 26, 24), (6, 22, 22), (10, 28, 24), (18, 32, 26)], (42, 22, 18)),
}


@escultura((-0.085, -0.115, -0.215), (0.062, 0.035, 0.024), 0.0017)
def mao(c, pose):
    """Mão direita: dedos para baixo, palma para a frente, polegar em -X."""
    dedos, pol = POSES[pose]
    # punho: carpos
    for i, (x, z, r) in enumerate([(-0.017, -0.010, .0095), (-0.004, -0.007, .0100), (0.009, -0.009, .0095), (0.020, -0.013, .008), (-0.021, -0.024, .009), (-0.007, -0.023, .0098), (0.006, -0.023, .0095), (0.018, -0.026, .009)]):
        c.soma(c.elipse((x, 0.002 * np.sin(i * 2.1), z), (r, r * 0.95, r * 0.95)), 0.0016)
    base = [(-0.0285, 0.0, -0.093), (-0.0095, 0.002, -0.097), (0.0095, 0.001, -0.092), (0.027, -0.002, -0.084)]
    comp = [(0.046, 0.029, 0.021), (0.051, 0.033, 0.022), (0.047, 0.031, 0.021), (0.037, 0.022, 0.018)]
    abre = [-7, -1.5, 4, 10]
    for i in range(4):
        b = np.array(base[i])
        ini = np.array([-0.017 + i * 0.0118, 0.0, -0.030])
        c.soma(c.curva([ini, (ini + b) / 2 + [0, 0.003, 0], b], [0.0078, 0.0052, 0.0080]), 0.002)
        c.soma(c.esfera(b, 0.0092), 0.002)
        p, ang = b, 0.0
        lat = np.radians(abre[i])
        for j in range(3):
            ang += np.radians(dedos[i][j])
            dirv = np.array([np.sin(lat) * np.cos(ang), -np.sin(ang), -np.cos(ang) * np.cos(lat)])
            q = p + dirv * comp[i][j]
            r = 0.0068 - j * 0.0010
            c.soma(c.curva([p + dirv * 0.0068, (p + q) / 2, q - dirv * 0.0045], [r * 1.12, r * 0.74, r * 1.0]), 0.0008)
            if j < 2:
                c.soma(c.esfera(q, r * 1.18), 0.0016)
            else:
                c.soma(c.caps(q - dirv * 0.004, q + dirv * 0.0055, r * 0.95, r * 0.35), 0.002)
            p = q
    # polegar
    ab, do, fe = np.radians(pol)
    p = np.array([-0.025, -0.004, -0.022])
    d = np.array([-np.sin(ab) * np.cos(do * .5), -np.sin(do * .5), -np.cos(ab) * np.cos(do * .5)])
    for j, (l, r) in enumerate([(0.047, 0.0082), (0.036, 0.0074), (0.026, 0.0062)]):
        d = d / np.linalg.norm(d)
        q = p + d * l
        c.soma(c.curva([p + d * 0.004, (p + q) / 2, q - d * 0.004], [r * 1.1, r * 0.75, r * 1.05]), 0.001)
        if j < 2:
            c.soma(c.esfera(q, r * 1.2), 0.002)
        else:
            c.soma(c.caps(q - d * 0.004, q + d * 0.005, r * .95, r * .35), 0.002)
        p = q
        d = d + np.array([np.sin(fe) * 0.9, -np.sin(do) * 0.35, 0.05 * j])
    c.ruido(75, 0.0007, 71, 2)


PECAS = {
    # nome: (função, escala, triângulos da malha leve)
    "cranio": (cranio, CAB, 7000), "mandibula": (mandibula, CAB, 3600), "tronco": (tronco, 1, 15000), "bacia": (bacia, 1, 3800),
    "umero": (umero, 1, 900), "antebraco": (antebraco, 1, 1100), "femur": (femur, 1, 1000), "tibia": (tibia, 1, 900),
    **{f"mao_{p}": ((lambda p=p, **k: mao(p, **k)), 1.12, 3000) for p in POSES},
}


def esculpe(nome):
    f, e, _ = PECAS[nome]
    return do_campo(nome, f(), e)


if __name__ == "__main__":
    limpa()
    quais = sys.argv[sys.argv.index("--") + 1:] or list(PECAS)
    obs, x = [], 0
    for n in quais:
        o = esculpe(n)
        largura = o.dimensions.x if len(quais) > 1 else 0
        o.location.x = x + largura / 2
        x += largura + 0.03
        obs.append(o)
        diz(n, len(o.data.vertices))
    bpy.context.view_layer.update()
    foto(obs, f"ossos_{quais[0]}.png", ((0, 0), (40, 12), (180, 10)) if len(quais) > 1 else ((0, 0), (40, 10), (90, 0), (180, 10)), 640)
