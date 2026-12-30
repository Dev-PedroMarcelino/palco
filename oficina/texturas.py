"""Texturas que se repetem sem emenda: cor, relevo (normal) e ORM (oclusão, aspereza, metal)."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from comum import *

N = 1024
v, u = np.meshgrid((np.arange(N) + .5) / N, (np.arange(N) + .5) / N, indexing="ij")
rng = np.random.default_rng(7)


def valor(fx, fy, s, x=None, y=None):
    """Ruído de valor que fecha nas bordas: fx, fy células por volta."""
    x, y = (u if x is None else x) * fx, (v if y is None else y) * fy
    g = np.random.default_rng(s).random((fy, fx))
    xi, yi = np.floor(x).astype(int), np.floor(y).astype(int)
    a, b = x - xi, y - yi
    a, b = a * a * a * (a * (a * 6 - 15) + 10), b * b * b * (b * (b * 6 - 15) + 10)
    q = lambda i, j: g[(yi + j) % fy, (xi + i) % fx]
    return (q(0, 0) * (1 - a) + q(1, 0) * a) * (1 - b) + (q(0, 1) * (1 - a) + q(1, 1) * a) * b


def fbm(fx, fy=None, s=0, o=5, x=None, y=None, g=0.5):
    fy = fy or fx
    r, a, t = 0, 1, 0
    for i in range(o):
        r, t = r + a * valor(fx << i, fy << i, s + i * 13, x, y), t + a
        a *= g
    return r / t


def celulas(n, s, x=None, y=None, ny=None, sorte=0.9):
    """Voronoi que fecha nas bordas: (d1, d2, id, dx, dy)."""
    ny = ny or n
    x, y = (u if x is None else x) * n, (v if y is None else y) * ny
    r = np.random.default_rng(s)
    px, py, pid = r.random((ny, n)) * sorte + (1 - sorte) / 2, r.random((ny, n)) * sorte + (1 - sorte) / 2, r.random((ny, n))
    xi, yi = np.floor(x).astype(int), np.floor(y).astype(int)
    d1, d2, ident = np.full(x.shape, 9.), np.full(x.shape, 9.), np.zeros(x.shape)
    for j in (-1, 0, 1):
        for i in (-1, 0, 1):
            a, b = (xi + i) % n, (yi + j) % ny
            d = np.hypot(xi + i + px[b, a] - x, yi + j + py[b, a] - y)
            m = d < d1
            d2 = np.where(m, d1, np.minimum(d2, d))
            ident, d1 = np.where(m, pid[b, a], ident), np.where(m, d, d1)
    return d1, d2, ident


sm = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
cor = lambda *c: np.array(c, float)
mix = lambda a, b, t: a * (1 - t[..., None]) + b * t[..., None]


def grava(nome, c, h, asp, forca, metal=0.0, ao=None):
    """c: cor sRGB; h: altura 0..1; forca: inclinação em pixels."""
    gx, gy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * forca, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * forca
    n = np.stack([-gx, -gy, np.ones_like(h)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    if ao is None:
        # vales em relação à média da vizinhança
        f = np.fft.rfft2(h)
        kx, ky = np.fft.rfftfreq(N), np.fft.fftfreq(N)[:, None]
        borr = np.fft.irfft2(f * np.exp(-2 * (np.pi * 14) ** 2 * (kx**2 + ky**2)), s=h.shape)
        ao = np.clip(1 - np.maximum(borr - h, 0) * 3.2, 0.25, 1)
    for canal, a in (("cor", np.clip(c, 0, 1)), ("normal", n * .5 + .5), ("orm", np.stack([ao, np.clip(asp, .04, 1), np.zeros_like(h) + metal], -1))):
        im = bpy.data.images.new("t", N, N, alpha=False)
        # os números já são os finais: sem conversão de cor ao gravar
        im.colorspace_settings.name = "Non-Color"
        im.pixels.foreach_set(np.concatenate([a, np.ones((N, N, 1))], -1).astype(np.float32).ravel())
        grava_webp(im, os.path.join(TEX, f"{nome}_{canal}.webp"), 88)
        bpy.data.images.remove(im)
    diz(nome)


def pedra():  # blocos de cripta
    fil = 6
    y = v * fil + (fbm(4, s=3) - .5) * .10
    lin = np.floor(y)
    larg = 3
    x = u * larg + (lin % 2) * .5 + (fbm(4, s=8) - .5) * .06
    fx, fy = x - np.floor(x), y - lin
    borda = np.minimum(np.minimum(fx, 1 - fx) * fil / larg, np.minimum(fy, 1 - fy))
    borda = borda + (fbm(24, s=11, o=4) - .5) * .12
    ident = np.modf(np.sin((np.floor(x) % larg) * 12.9 + (lin % fil) * 78.2) * 43758.5)[0] % 1
    b = sm(borda, .03, .13)
    det, gr = fbm(16, s=21, o=6, g=.6), fbm(5, s=33, o=5)
    d1, d2, _ = celulas(7, 5, u + (fbm(8, s=40) - .5) * .06, v + (fbm(8, s=41) - .5) * .06)
    racha = 1 - sm(d2 - d1, .0, .035)
    racha *= sm(gr, .52, .62)
    h = b * (.55 + ident * .16) + det * .22 * b + gr * .10 - racha * .20
    c = mix(cor(.30, .29, .28), cor(.50, .48, .45), sm(det * .6 + gr * .4 + (ident - .5) * .35, .3, .7))
    c = mix(c, cor(.11, .105, .10), 1 - b)
    c = mix(c, cor(.13, .12, .11), racha * .8)
    lodo = sm(fbm(6, s=55, o=5), .54, .70) * .55
    c = mix(c, cor(.20, .23, .15), lodo)
    grava("pedra", c, h, .72 + det * .2 - lodo * .12, 9)


def laje():  # rocha lisa e gasta, para o chão e pedras soltas
    gr, det = fbm(4, s=101, o=6), fbm(20, s=120, o=5, g=.6)
    d1, d2, i = celulas(4, 9, u + (fbm(6, s=140) - .5) * .16, v + (fbm(6, s=141) - .5) * .16)
    racha = 1 - sm(d2 - d1, 0, .05)
    h = gr * .5 + det * .22 - racha * .28 + i * .06
    c = mix(cor(.24, .235, .23), cor(.52, .50, .47), sm(gr * .6 + det * .5, .32, .78))
    c = mix(c, cor(.10, .095, .09), racha * .85)
    grava("rocha", c, h, .66 + det * .28, 10)


def madeira():  # tábuas
    n = 5
    t = np.floor(u * n)
    f = u * n - t
    r = lambda k: np.modf(np.sin((t + 1) * k) * 4375.8)[0] % 1
    x, y = u + r(3.1), v + r(7.7)
    veio_x = f * .9 + (fbm(3, 2, s=61, x=x % 1, y=y % 1, o=3) - .5) * .75
    anel = np.sin(veio_x * 34 + fbm(6, 2, s=71, x=x % 1, y=y % 1) * 9) * .5 + .5
    fibra = fbm(96, 3, s=81, x=x % 1, y=y % 1, o=3, g=.7)
    b = sm(np.minimum(f, 1 - f), .0, .018)
    corte = np.abs(((v + r(5.3)) % 1) - .5)
    b = b * sm(corte, .0012, .005)
    h = b * .6 + fibra * .26 + anel * .08
    c = mix(cor(.34, .21, .125), cor(.60, .41, .26), anel * .45 + fibra * .55)
    c = c * (0.82 + r(9.1)[..., None] * .34)
    c = mix(c, cor(.07, .045, .03), 1 - b)
    c = mix(c, cor(.16, .10, .06), sm(fibra, .62, .8) * .5)
    grava("tabuas", c, h, .50 + fibra * .22, 7)


def nogueira():  # madeira contínua, encerada
    x = u + (fbm(3, 1, s=161, o=4) - .5) * .20
    anel = np.sin(x * 2 * np.pi * 9 + fbm(4, 1, s=171, o=5) * 11) * .5 + .5
    fibra = fbm(128, 4, s=181, o=3, g=.75)
    poro = sm(fbm(160, 8, s=191, o=2), .62, .74)
    c = mix(cor(.36, .20, .115), cor(.66, .43, .26), anel * .55 + fibra * .45)
    c = mix(c, cor(.17, .09, .05), poro * .55)
    grava("nogueira", c, anel * .05 + fibra * .22 - poro * .28, .36 + fibra * .16, 3.2)


def couro():
    d1, d2, i = celulas(56, 15, u + (fbm(12, s=201) - .5) * .02, v + (fbm(12, s=202) - .5) * .02)
    grao = sm(d2 - d1, .02, .42)
    gr = fbm(5, s=211, o=6)
    d3, d4, _ = celulas(6, 25, u + (fbm(8, s=221) - .5) * .12, v + (fbm(8, s=222) - .5) * .12)
    vinco = (1 - sm(d4 - d3, 0, .06)) * sm(gr, .45, .6)
    c = mix(cor(.42, .40, .38), cor(.60, .58, .56), grao * .5 + gr * .5)
    c = mix(c, cor(.78, .74, .70), sm(gr, .60, .78) * .35)
    c = mix(c, cor(.20, .19, .18), vinco * .6)
    grava("couro", c, grao * .28 + gr * .35 - vinco * .3, .42 + (1 - grao) * .22 + gr * .12, 5)


def metal():
    risco = fbm(6, 220, s=231, o=3, g=.7)
    gr, det = fbm(5, s=241, o=6), fbm(40, s=251, o=4)
    ferr = sm(gr, .58, .72)
    c = mix(cor(.62, .62, .63), cor(.80, .80, .81), risco)
    c = mix(c, cor(.34, .22, .15), ferr * .7)
    grava("metal", c, risco * .08 + det * .10 + ferr * det * .3, .28 + risco * .16 + gr * .12 + ferr * .32, 4, 1 - ferr * .7)


def casca():  # tronco de árvore
    x = u + (fbm(5, 3, s=261, o=4) - .5) * .09
    d1, d2, i = celulas(9, 35, x, v + (fbm(5, s=262) - .5) * .05, ny=3)
    placa = sm(d2 - d1, .02, .30)
    fibra = fbm(48, 6, s=271, o=5, g=.65, x=x % 1)
    h = placa * .55 + fibra * .42
    c = mix(cor(.17, .125, .095), cor(.44, .36, .29), sm(h, .25, .85))
    c = mix(c, cor(.27, .31, .16), sm(fbm(5, s=281, o=6), .55, .72) * .65)
    grava("casca", c, h, .82 + fibra * .12, 12)


def chao():  # terra com folhas e raminhos
    gr, det = fbm(5, s=291, o=6), fbm(36, s=301, o=5, g=.62)
    d1, d2, i = celulas(26, 45, u + (fbm(16, s=311) - .5) * .03, v + (fbm(16, s=312) - .5) * .03)
    folha = sm(d1, .52, .30) * (i > .45)
    pedr = sm(celulas(15, 46)[0], .30, .16)
    c = mix(cor(.16, .115, .075), cor(.34, .25, .16), det * .6 + gr * .4)
    c = mix(c, mix(cor(.30, .19, .09), cor(.36, .33, .14), i), folha * .8)
    c = mix(c, cor(.42, .40, .36), pedr * .6)
    c = mix(c, cor(.17, .24, .09), sm(gr, .50, .64) * .72)
    grava("chao", c, det * .4 + folha * .22 + pedr * .35 + gr * .2, .84 + det * .12, 9)


def reboco():  # parede pintada à mão
    x, y = u + (fbm(4, s=321) - .5) * .12, v + (fbm(4, s=322) - .5) * .12
    esp = fbm(5, 9, s=331, o=5, x=x % 1, y=y % 1)
    pinc = fbm(9, 60, s=341, o=3, g=.6, x=(x + y * 0) % 1, y=y % 1)
    det = fbm(64, s=351, o=3)
    h = esp * .5 + pinc * .16 + det * .10
    c = mix(cor(.62, .62, .62), cor(.82, .82, .82), sm(esp * .8 + pinc * .2, .30, .72))
    grava("reboco", c, h, .70 + det * .2, 5)


def tecido():  # trama da caixa de som
    n = 72
    a, b = np.sin(u * 2 * np.pi * n), np.sin(v * 2 * np.pi * n)
    par = (np.floor(u * n) + np.floor(v * n)) % 2
    fio = np.where(par > 0, np.abs(a) ** .5, np.abs(b) ** .5)
    gr = fbm(6, s=361, o=5)
    c = mix(cor(.18, .18, .18), cor(.55, .54, .53), fio * .8 + gr * .2)
    grava("tecido", c, fio * .5, .86 + gr * .1, 5)


def escama():  # couro de réptil: serve para o sapo, em cima da pele assada
    d1, d2, i = celulas(38, 55)
    bol = 1 - sm(d1, .05, .55)
    gr = fbm(8, s=371, o=5)
    grava("pele", mix(cor(.70, .70, .70), cor(.92, .92, .92), bol * .6 + gr * .4), bol * .5 * sm(i, .2, .9) + gr * .2, .42 + (1 - bol) * .15, 6)


todas = [pedra, laje, madeira, nogueira, couro, metal, casca, chao, reboco, tecido, escama]
quais = sys.argv[sys.argv.index("--") + 1:]
for f in todas:
    if not quais or f.__name__ in quais:
        f()
