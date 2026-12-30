"""Plantas da beira do lago e folhas das árvores. A cor vai nos vértices; no uv, v diz quanto a parte balança no vento."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comum import *

TAU = math.tau


class Planta:
    def __init__(self, semente=1):
        self.p, self.f, self.uv, self.c = [], [], [], []
        self.r = np.random.default_rng(semente)

    def pt(self, p, cor, uv):
        self.p.append(np.array(p, float))
        self.c.append(np.clip(np.array(cor, float), 0, 1))
        self.uv.append(uv)
        return len(self.p) - 1

    def fita(self, eixo, larg, lado, cor, cor2, vinco=.35, mola=(0, 1), nu=2, borda=None):
        """Folha comprida seguindo `eixo` (n,3); larg: largura por ponto; lado: direção da largura."""
        n = len(eixo)
        ant = None
        for i in range(n):
            t = i / (n - 1)
            d = eixo[min(i + 1, n - 1)] - eixo[max(i - 1, 0)]
            d /= np.linalg.norm(d)
            s = np.array(lado, float) - d * (d @ lado)
            s /= np.linalg.norm(s)
            up = np.cross(s, d)
            fila = []
            for j in range(nu + 1):
                u = j / nu * 2 - 1
                c = np.array(cor) * (1 - t) + np.array(cor2) * t
                c = c * (1.0 if abs(u) > .3 else 1.22)
                if borda is not None and abs(u) > .9:
                    c = np.array(borda)
                fila.append(self.pt(eixo[i] + s * u * larg[i] + up * abs(u) * larg[i] * vinco, c, (j / nu, mola[0] + (mola[1] - mola[0]) * t)))
            if ant:
                for j in range(nu):
                    self.f.append((ant[j], ant[j + 1], fila[j + 1], fila[j]))
            ant = fila

    def haste(self, eixo, raios, cor, cor2, k=6, mola=(0, 1)):
        n, ant = len(eixo), None
        for i in range(n):
            t = i / (n - 1)
            d = eixo[min(i + 1, n - 1)] - eixo[max(i - 1, 0)]
            d /= np.linalg.norm(d)
            a = np.cross(d, [.3, 1, .2])
            a /= np.linalg.norm(a)
            b = np.cross(d, a)
            c = np.array(cor) * (1 - t) + np.array(cor2) * t
            fila = [self.pt(eixo[i] + raios[i] * (a * math.cos(j / k * TAU) + b * math.sin(j / k * TAU)), c, (j / k, mola[0] + (mola[1] - mola[0]) * t)) for j in range(k)]
            if ant:
                for j in range(k):
                    self.f.append((ant[j], ant[(j + 1) % k], fila[(j + 1) % k], fila[j]))
            ant = fila

    def fim(self, nome, mat="planta"):
        o = objeto(nome, np.array(self.p), self.f)
        uv = o.data.uv_layers.new(name="UVMap")
        for l in o.data.loops:
            uv.data[l.index].uv = self.uv[l.vertex_index]
        at = o.data.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
        at.data.foreach_set("color", np.column_stack([np.array(self.c), np.ones(len(self.c))]).astype(np.float32).ravel())
        o.data.color_attributes.active_color = at
        m = bpy.data.materials.get(mat) or bpy.data.materials.new(mat)
        o.data.materials.append(m)
        return o


def arco(a, dir, h, tomba, n):
    """Curva que sobe da base e tomba para `dir`."""
    t = np.linspace(0, 1, n)[:, None]
    d = np.array([math.cos(dir), math.sin(dir), 0])
    return np.array(a, float) + np.array([0, 0, 1]) * h * (t - .32 * tomba * t**3) + d * h * tomba * .62 * t**2.2


ESC, VERDE, CLARO, SECO = (.018, .050, .012), (.055, .150, .025), (.150, .270, .050), (.30, .24, .09)


def taboa(nome, semente, n=11, h=1.25):
    P = Planta(semente)
    r = P.r
    for i in range(n):
        a, q = r.uniform(0, TAU), r.uniform(.01, .11)
        ht = h * r.uniform(.62, 1.05)
        dr = a + r.normal() * .6
        e = arco((q * math.cos(a), q * math.sin(a), -.05), dr, ht, r.uniform(.08, .55), 11)
        t = np.linspace(0, 1, 11)
        w = .0105 * r.uniform(.8, 1.25) * (1 - t**2.6) * (.75 + .5 * t) + .0006
        P.fita(e, w, (-math.sin(dr), math.cos(dr), 0), ESC, np.array(CLARO) * r.uniform(.6, 1.1) if r.random() > .2 else SECO, .5)
    for i in range(3):
        a, q = r.uniform(0, TAU), r.uniform(.0, .06)
        ht = h * r.uniform(.86, 1.12)
        e = arco((q * math.cos(a), q * math.sin(a), -.05), a, ht, r.uniform(.03, .16), 12)
        P.haste(e, [.0050] * 9 + [.0040, .0032, .0016], VERDE, (.20, .22, .07))
        c, d = e[8], (e[10] - e[7]) / np.linalg.norm(e[10] - e[7])
        L = .15 * r.uniform(.85, 1.15)
        eixo = np.array([c + d * L * (k / 9 - .5) for k in range(10)])
        P.haste(eixo, [.004, .0125, .0155, .0165, .0168, .0168, .0165, .0155, .0125, .003], (.085, .038, .014), (.125, .060, .022), 10, (.7, .8))
    return P.fim(nome)


def capim(nome, semente, n=34, h=.26):
    P = Planta(semente)
    r = P.r
    for i in range(n):
        a, q = r.uniform(0, TAU), abs(r.normal()) * .045
        ht = h * r.uniform(.45, 1.1)
        dr = a + r.normal() * .5
        e = arco((q * math.cos(a), q * math.sin(a), -.015), dr, ht, r.uniform(.15, .95), 6)
        t = np.linspace(0, 1, 6)
        P.fita(e, .0042 * r.uniform(.7, 1.3) * (1 - t**2) + .0003, (-math.sin(dr), math.cos(dr), 0), ESC, np.array(CLARO) * r.uniform(.55, 1.25), .4)
    return P.fim(nome)


def folha_dagua(nome, semente, R=.17, borda=0.0, fenda=.30):
    """Ninféia (com fenda) ou vitória-régia (borda levantada)."""
    P = Planta(semente)
    r = P.r
    na, nr = 72, 11
    A = np.linspace(fenda / 2, TAU - fenda / 2, na + 1) if fenda else np.linspace(0, TAU, na + 1)
    ondas = [(k, r.uniform(0, TAU), .010 / k) for k in (2, 3, 5)]
    ant = None
    nerv = 13
    c0 = (.035, .125, .022) if not borda else (.045, .150, .035)
    for i in range(nr + (4 if borda else 1)):
        fila = []
        t = min(i / nr, 1)
        for j, a in enumerate(A):
            nv = np.exp(-((((a / TAU * nerv) % 1) - .5) / .06) ** 2)
            rr = R * t * (1 + .02 * math.sin(a * 5 + semente))
            z = sum(m * math.sin(k * a + f) for k, f, m in ondas) * t**2 * (R / .17) * .55 + .004 * math.cos(a * nerv) * t * (1 - t) * 2 * (R / .17) + nv * .0016
            cor = np.array(c0) * (.75 + .45 * t) * (1 + .7 * nv) + np.array([.10, .11, .02]) * (t**5) * .9
            if i > nr:
                q = (i - nr) / 3
                rr += borda * (.10 * q)
                z += borda * (q ** .8)
                cor = np.array([.16, .055, .05]) * (1 - q) + np.array([.24, .20, .07]) * q
            fila.append(P.pt((rr * math.cos(a), rr * math.sin(a), z), cor, (j / na, .1)))
        if ant:
            for j in range(na):
                P.f.append((ant[j], fila[j], fila[j + 1], ant[j + 1]))
        ant = fila
    return P.fim(nome, "planta_brilho")


def lotus(nome, semente, abre=1.0):
    P = Planta(semente)
    r = P.r
    for c, (n, inc, L, W) in enumerate(((9, 74, .070, .0215), (9, 52, .068, .0205), (8, 32, .058, .0180), (6, 16, .044, .0140))):
        for i in range(n):
            a = (i + c * .5) / n * TAU + r.normal() * .05
            s = math.radians(inc * abre + r.normal() * 3)
            t = np.linspace(0, 1, 7)
            rad = L * (np.sin(s) * t)
            z = L * (np.cos(s) * t + .38 * t * t * math.sin(s)) + .004
            e = np.column_stack([rad * math.cos(a), rad * math.sin(a), z])
            w = W * np.sin(np.clip(t * .93 + .07, 0, 1) * math.pi) ** .62 * (1 - .15 * t)
            w[-1] = .0006
            P.fita(e, w, (-math.sin(a), math.cos(a), 0), (.86, .66, .52), np.array([.86, .26, .42]) * (1 - .10 * c) + np.array([.0, .08, .07]) * c, .42, (.1, .2), 4)
    for i in range(26):
        a, q = r.uniform(0, TAU), r.uniform(.002, .013)
        e = arco((q * math.cos(a) * .6, q * math.sin(a) * .6, .004), a, r.uniform(.018, .026), .5, 4)
        P.haste(e, [.0008, .0008, .0012, .0017], (.75, .50, .08), (.95, .66, .10), 4, (.1, .2))
    return P.fim(nome, "planta_brilho")


def samambaia(nome, semente, n=9, h=.40):
    P = Planta(semente)
    r = P.r
    for i in range(n):
        dr = i / n * TAU + r.normal() * .2
        ht = h * r.uniform(.7, 1.1)
        N = 20
        e = arco((0, 0, -.01), dr, ht, r.uniform(.85, 1.25), N)
        P.haste(e, list(np.linspace(.0032, .0007, N)), (.07, .045, .015), VERDE, 4)
        s = np.array([-math.sin(dr), math.cos(dr), 0])
        for k in range(3, N):
            t = k / (N - 1)
            L = ht * .26 * math.sin(min(1, t * 1.05) * math.pi) ** .8 * (1.1 - .4 * t) + .004
            d = e[min(k + 1, N - 1)] - e[k - 1]
            d /= np.linalg.norm(d)
            for lado in (-1, 1):
                dd = s * lado * .92 + d * .38
                cai = np.array([0, 0, -1]) * .22
                q = np.linspace(0, 1, 4)[:, None]
                f = e[k] + dd * L * q + cai * L * q * q
                w = np.array([.0030, .0062, .0045, .0004]) * (.6 + L * 9)
                P.fita(f, w, d, np.array(VERDE) * .8, np.array(CLARO) * r.uniform(.7, 1.1), .15, (t * .8, t), 2)
    return P.fim(nome)


def cogumelos(nome, semente):
    P = Planta(semente)
    r = P.r
    for i in range(6):
        a, q = r.uniform(0, TAU), .012 + .045 * math.sqrt(i / 6)
        h, R = r.uniform(.028, .070), r.uniform(.012, .026)
        b = np.array([q * math.cos(a), q * math.sin(a), -.01])
        topo = b + [r.normal() * .006, r.normal() * .006, h]
        P.haste(np.array([b, (b + topo) / 2 + [.002, 0, 0], topo]), [R * .24, R * .17, R * .16], (.40, .34, .24), (.72, .66, .52), 9, (0, .05))
        perf = [(.05, .80), (.45, .72), (.78, .46), (.97, .10), (1.0, -.10), (.86, -.06), (.45, .16), (.10, .20)]
        n, ant = 22, None
        for k, (x, z) in enumerate(perf):
            base = np.array([.46, .13, .055]) if k < 5 else np.array([.74, .62, .46])
            fila = [P.pt(topo + [R * x * math.cos(j / n * TAU), R * x * math.sin(j / n * TAU), R * z * .8], base * (1.25 if k == 0 else 1) * (.8 + .4 * (math.sin(j * 7.3 + i) > .55 and 0 < k < 4)), (j / n, .05)) for j in range(n)]
            if ant:
                for j in range(n):
                    P.f.append((ant[j], fila[j], fila[(j + 1) % n], ant[(j + 1) % n]))
            ant = fila
    return P.fim(nome, "planta_brilho")


def folha(P, a, d, lado, L, W, cor, cor2, cai=.25, mola=(0, 1), n=4):
    t = np.linspace(0, 1, n)
    e = np.array(a) + np.outer(t, d) * L + np.outer(t * t, [0, 0, -1]) * L * cai
    P.fita(e, W * np.sin(np.clip(t * .9 + .08, 0, 1) * math.pi) ** .8 + .0004, lado, cor, cor2, .28, mola)


def ramo(nome, semente, L=.55, n=22, F=.085):
    """Galhinho cheio de folhas: vai aos montes nas pontas das árvores. Cresce para +Z."""
    P = Planta(semente)
    r = P.r
    t = np.linspace(0, 1, 7)
    e = np.column_stack([.05 * np.sin(t * 3), .04 * np.cos(t * 2.4) - .04, t * L])
    P.haste(e, list(np.linspace(.0050, .0014, 7)), (.05, .035, .018), (.07, .08, .025), 5, (0, .5))
    for i in range(n):
        q = (i + .5) / n
        k = q * 6
        p = e[int(k)] * (1 - k % 1) + e[min(int(k) + 1, 6)] * (k % 1)
        a = i * 2.4 + r.normal() * .3
        d = np.array([math.cos(a), math.sin(a), .55 + r.normal() * .2])
        d /= np.linalg.norm(d)
        s = np.cross(d, [0, 0, 1])
        f = F * r.uniform(.7, 1.2)
        folha(P, p, d, s, f, f * .27, np.array(VERDE) * r.uniform(.6, 1.0), np.array(CLARO) * r.uniform(.5, 1.0), .35, (.4, 1))
    return P.fim(nome)


def chorao(nome, semente, L=1.5, n=46):
    """Fio de salgueiro: pende para -Z."""
    P = Planta(semente)
    r = P.r
    t = np.linspace(0, 1, 12)
    f = r.uniform(0, 6)
    e = np.column_stack([.05 * np.sin(t * 5 + f) * t, .05 * np.cos(t * 4 + f) * t, -t * L])
    P.haste(e, list(np.linspace(.0036, .0008, 12)), (.09, .08, .03), (.14, .17, .05), 4)
    for i in range(n):
        q = (i + .6) / n
        k = q * 11
        p = e[int(k)] * (1 - k % 1) + e[min(int(k) + 1, 11)] * (k % 1)
        a = i * 2.6 + r.normal() * .4
        d = np.array([math.cos(a) * .62, math.sin(a) * .62, -.75])
        d /= np.linalg.norm(d)
        folha(P, p, d, np.cross(d, [0, 0, 1]), .082 * r.uniform(.7, 1.15) * (1 - .35 * q), .0068, np.array(VERDE) * r.uniform(.8, 1.3), np.array(CLARO) * r.uniform(.7, 1.15), .2, (q * .8, q))
    return P.fim(nome)


def monstera(nome, semente=5):
    """Costela-de-adão do vaso."""
    P = Planta(semente)
    r = P.r
    for i in range(9):
        dr = i * 2.4 + r.normal() * .2
        h = .20 + .035 * i * r.uniform(.8, 1.15)
        tb = r.uniform(.35, .75) * (1.25 - i * .06)
        e = arco((0, 0, 0), dr, h, tb, 9)
        P.haste(e, [.0034] * 7 + [.0028, .0024], (.05, .10, .025), VERDE, 6)
        R = .062 + .010 * r.random() + .003 * i
        d = np.array([math.cos(dr), math.sin(dr), 0])
        s = np.array([-math.sin(dr), math.cos(dr), 0])
        inc = r.uniform(.25, .75)
        frente = d * math.cos(inc) - np.array([0, 0, 1]) * math.sin(inc)
        cima = np.cross(s, frente)
        cima = cima if cima[2] > 0 else -cima
        b = e[-1]
        # coração com recortes: raio por ângulo, malha polar a partir da nervura
        na, ant = 84, None
        for k in range(8):
            t = k / 7
            fila = []
            for j in range(na + 1):
                a = (j / na * 2 - 1) * 3.02
                rr = R * (1.25 * (.62 + .38 * math.cos(a)) + .42) * (1 - .10 * math.exp(-((abs(a) - 3.0) / .3) ** 2))
                corte = max(0, math.sin(abs(a) * 5.6 - .8)) ** 5 if .5 < abs(a) < 2.7 else 0
                rr *= 1 - .52 * corte
                x, y = math.cos(a) * rr * t, math.sin(a) * rr * t
                z = -.35 * x * x / R - .28 * abs(y) + .020 * math.sin(abs(a) * 5.6 - .8) * t * (R / .07)
                nerv = math.exp(-(math.sin(abs(a) * 2.8 - .4 + 1.57) / .12) ** 2) + math.exp(-(a / .05) ** 2)
                c = np.array([.018, .072, .018]) * (1 + .5 * nerv + .25 * t) * r.uniform(.96, 1.04)
                fila.append(P.pt(b + frente * x + s * y + cima * z, c, (j / na, .3 + .3 * t)))
            if ant:
                for j in range(na):
                    P.f.append((ant[j], fila[j], fila[j + 1], ant[j + 1]))
            ant = fila
    return P.fim(nome, "planta_brilho")


if __name__ == "__main__":
    limpa()
    obs = [taboa("taboa_a", 1), taboa("taboa_b", 5, 13, 1.0), capim("capim_a", 2), capim("capim_b", 8, 40, .16), folha_dagua("ninfeia_a", 3), folha_dagua("ninfeia_b", 9, .13, 0, .22), folha_dagua("vitoria", 4, .46, .055, 0), lotus("lotus_a", 6), lotus("lotus_b", 7, .55),
           samambaia("samambaia", 3), cogumelos("cogumelos", 11), ramo("ramo", 2), chorao("chorao", 3), monstera("monstera")]
    diz({o.name: len(o.data.polygons) for o in obs})
    if "exporta" in sys.argv:
        exporta(obs, "plantas", export_vertex_color="ACTIVE")
    else:
        x = 0
        for o in obs:
            o.location.x = x - min(v[0] for v in o.bound_box)
            x += o.dimensions.x + .06
        bpy.context.view_layer.update()
        foto(obs[:3], "plantas_a.png", ((0, 10),), 900)
        foto(obs[4:9], "plantas_b.png", ((0, 35),), 900)
        foto(obs[9:], "plantas_c.png", ((0, 20),), 1100)
