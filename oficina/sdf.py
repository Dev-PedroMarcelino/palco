"""Escultura por campo de distância: junta formas simples com emendas macias e vira malha pelo OpenVDB.

Eixos do Blender: X direita, Y fundo (a frente olha para -Y), Z cima. Unidade: metro.
"""
import numpy as np
import openvdb as vdb

F = np.float32


class Campo:
    """Grade de pontos dentro de uma caixa, com o valor da distância em cada um."""

    def __init__(self, lo, hi, passo):
        self.lo, self.passo = np.array(lo, F), float(passo)
        self.n = np.ceil((np.array(hi, F) - self.lo) / passo).astype(int) + 1
        ax = [self.lo[i] + np.arange(self.n[i], dtype=F) * F(passo) for i in range(3)]
        self.x, self.y, self.z = np.meshgrid(*ax, indexing="ij", sparse=True)
        self.d = np.full(self.n, 1e3, F)
        self.m = None

    # ---- formas (devolvem distância) ----
    def p(self, c, rot=None):
        x, y, z = self.x - F(c[0]), self.y - F(c[1]), self.z - F(c[2])
        if rot is not None:
            m = euler(*rot).T.astype(F)  # mundo → local
            x, y, z = (m[i, 0] * x + m[i, 1] * y + m[i, 2] * z for i in range(3))
        return x, y, z

    def esfera(self, c, r):
        x, y, z = self.p(c)
        return np.sqrt(x * x + y * y + z * z) - F(r)

    def elipse(self, c, r, rot=None):
        x, y, z = self.p(c, rot)
        a, b, e = (F(v) for v in r)
        k0 = np.sqrt((x / a) ** 2 + (y / b) ** 2 + (z / e) ** 2)
        k1 = np.sqrt((x / (a * a)) ** 2 + (y / (b * b)) ** 2 + (z / (e * e)) ** 2)
        return k0 * (k0 - 1) / np.maximum(k1, 1e-6)

    def caps(self, a, b, r1, r2=None):
        """Cápsula de a até b, com raio que pode afinar."""
        r2 = r1 if r2 is None else r2
        a, b = np.array(a, F), np.array(b, F)
        ba = b - a
        x, y, z = self.p(a)
        h = np.clip((x * ba[0] + y * ba[1] + z * ba[2]) / F(ba @ ba + 1e-12), 0, 1)
        dx, dy, dz = x - ba[0] * h, y - ba[1] * h, z - ba[2] * h
        return np.sqrt(dx * dx + dy * dy + dz * dz) - (F(r1) + F(r2 - r1) * h)

    def linha(self, pts, rs, k=0.0):
        """Tubo passando pelos pontos; rs: um raio por ponto."""
        pts = [np.array(p, float) for p in pts]
        if np.isscalar(rs):
            rs = [rs] * len(pts)
        # só a vizinhança do tubo: longe dele o valor não muda nada
        m = max(rs) + self.passo * 34
        lo, hi = np.min(pts, 0) - m, np.max(pts, 0) + m
        ix = [np.searchsorted(e.ravel(), (lo[a], hi[a])) for a, e in enumerate((self.x, self.y, self.z))]
        cheio = np.full(self.d.shape, 1e3, F)
        if any(a >= b for a, b in ix):
            return cheio
        perto = Campo.__new__(Campo)
        perto.x, perto.y, perto.z = self.x[ix[0][0]:ix[0][1]], self.y[:, ix[1][0]:ix[1][1]], self.z[:, :, ix[2][0]:ix[2][1]]
        cheio[ix[0][0]:ix[0][1], ix[1][0]:ix[1][1], ix[2][0]:ix[2][1]] = perto._tubo(pts, rs, k)
        return cheio

    def _tubo(self, pts, rs, k):
        d = None
        for i in range(len(pts) - 1):
            e = self.caps(pts[i], pts[i + 1], rs[i], rs[i + 1])
            d = e if d is None else (np.minimum(d, e) if k <= 0 else smin(d, e, k))
        return d

    def curva(self, pts, rs, n=7, k=0.0):
        """Como `linha`, mas suavizada por Catmull-Rom."""
        q, r = catmull(pts, rs, n)
        return self.linha(q, list(r), k)

    def caixa(self, c, h, r=0.0, rot=None):
        x, y, z = self.p(c, rot)
        qx, qy, qz = np.abs(x) - F(h[0] - r), np.abs(y) - F(h[1] - r), np.abs(z) - F(h[2] - r)
        fora = np.sqrt(np.maximum(qx, 0) ** 2 + np.maximum(qy, 0) ** 2 + np.maximum(qz, 0) ** 2)
        return fora + np.minimum(np.maximum(qx, np.maximum(qy, qz)), 0) - F(r)

    def toro(self, c, R, r, rot=None):
        x, y, z = self.p(c, rot)
        q = np.sqrt(x * x + y * y) - F(R)
        return np.sqrt(q * q + z * z) - F(r)

    def plano(self, c, n):
        n = np.array(n, float)
        n /= np.linalg.norm(n)
        x, y, z = self.p(c)
        return x * F(n[0]) + y * F(n[1]) + z * F(n[2])

    # ---- montagem ----
    def marca(self, d, k=0.0):
        """Soma e anota que ali é outro material (metal, fita, chifre…)."""
        if self.m is None:
            self.m = np.full(self.d.shape, 1e3, F)
        self.m = np.minimum(self.m, d)
        return self.soma(d, k)

    def pinta(self, d, larg):
        """Marca uma região sem mexer na forma, com borda macia."""
        if self.m is None:
            self.m = np.full(self.d.shape, 1e3, F)
        self.m, self.larg = np.minimum(self.m, d), larg
        return self

    def soma(self, d, k=0.0):
        self.d = np.minimum(self.d, d) if k <= 0 else smin(self.d, d, k)
        return self

    def tira(self, d, k=0.0):
        self.d = np.maximum(self.d, -d) if k <= 0 else -smin(-self.d, d, k)
        return self

    def corta(self, d, k=0.0):
        self.d = np.maximum(self.d, d) if k <= 0 else -smin(-self.d, -d, k)
        return self

    def ruido(self, escala, forca, semente=0, oitavas=3, faixa=None):
        """Empurra a superfície com ruído. `faixa`: máscara 0..1 por ponto."""
        # só perto da superfície: longe dela o ruído não aparece e custa caro
        i, j, k = np.nonzero(np.abs(self.d) < abs(forca) * 1.5 + self.passo * 4)
        p = np.column_stack([self.x[i, 0, 0], self.y[0, j, 0], self.z[0, 0, k]])
        n = fbm(p, escala, semente, oitavas) * F(forca)
        self.d[i, j, k] += n if faixa is None else n * np.broadcast_to(faixa, self.d.shape)[i, j, k]
        return self

    def bolhas(self, escala, forca, semente=0, faixa=None, tam=.52):
        """Calombos redondos espalhados (células de Worley)."""
        i, j, k = np.nonzero(np.abs(self.d) < abs(forca) * 1.5 + self.passo * 4)
        p = np.column_stack([self.x[i, 0, 0], self.y[0, j, 0], self.z[0, 0, k]]) * F(escala)
        b = np.floor(p).astype(np.int64)
        h = np.zeros(len(p), F)
        for a in np.ndindex(3, 3, 3):
            q = b + np.array(a) - 1
            c = [q[:, e] + _hash(q[:, 0], q[:, 1], q[:, 2], semente + e * 31) * F(.36) + F(.5) for e in range(3)]
            r = F(tam) * (F(.75) + F(.45) * _hash(q[:, 0], q[:, 1], q[:, 2], semente + 131))
            d2 = ((p[:, 0] - c[0]) ** 2 + (p[:, 1] - c[1]) ** 2 + (p[:, 2] - c[2]) ** 2) / (r * r)
            h = np.maximum(h, np.maximum(1 - d2, 0) ** 1.5)
        h *= F(forca)
        self.d[i, j, k] -= h if faixa is None else h * np.broadcast_to(faixa, self.d.shape)[i, j, k]
        return self

    def malha(self, adapt=0.0, iso=0.0):
        """(pontos, triângulos, quadrados) já no espaço do mundo."""
        g = vdb.FloatGrid(float(self.passo * 4))
        lim = self.passo * 4
        g.copyFromArray(np.clip(self.d, -lim, lim), tolerance=0)
        g.gridClass = vdb.GridClass.LEVEL_SET
        p, t, q = g.convertToPolygons(iso, adapt)
        return p * self.passo + self.lo, t, q


def smin(a, b, k):
    k = k * 2.6  # a emenda cúbica é bem mais curta que o k pedido
    h = np.maximum(F(k) - np.abs(a - b), 0) / F(k)
    return np.minimum(a, b) - h * h * h * F(k / 6)


def euler(x, y, z):
    """Rotação em graus, na ordem X, Y, Z (igual ao Blender)."""
    x, y, z = np.radians([x, y, z])
    cx, sx, cy, sy, cz, sz = np.cos(x), np.sin(x), np.cos(y), np.sin(y), np.cos(z), np.sin(z)
    return np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]]) @ np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])


def catmull(pts, rs, n=16):
    pts = np.array(pts, float)
    rs = np.full(len(pts), rs, float) if np.isscalar(rs) else np.array(rs, float)
    v = np.column_stack([pts, rs])
    v = np.vstack([2 * v[0] - v[1], v, 2 * v[-1] - v[-2]])
    out = []
    for i in range(1, len(v) - 2):
        t = np.linspace(0, 1, n, endpoint=False)[:, None]
        a, b, c, d = v[i - 1], v[i], v[i + 1], v[i + 2]
        out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3))
    out = np.vstack(out + [v[-2][None]])
    return out[:, :3], np.maximum(out[:, 3], 1e-4)


def _hash(i, j, k, s):
    n = (i * 374761393 + j * 668265263 + k * 2147483647 + s * 1274126177) & 0xFFFFFFFF
    n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((n ^ (n >> 16)) & 0xFFFF).astype(F) / F(65535) * 2 - 1


def ruido3(x, y, z, s=0):
    """Ruído de valor suave em -1..1, para arrays quaisquer do mesmo formato."""
    x, y, z = np.broadcast_arrays(x, y, z)
    xi, yi, zi = np.floor(x), np.floor(y), np.floor(z)
    u, v, w = x - xi, y - yi, z - zi
    u, v, w = (t * t * t * (t * (t * 6 - 15) + 10) for t in (u, v, w))
    xi, yi, zi = xi.astype(np.int64), yi.astype(np.int64), zi.astype(np.int64)
    r = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                peso = (u if a else 1 - u) * (v if b else 1 - v) * (w if c else 1 - w)
                r = r + peso * _hash(xi + a, yi + b, zi + c, s)
    return r.astype(F)


def fbm(c, escala, s=0, oitavas=3):
    """c: Campo ou (N,3)."""
    x, y, z = (c.x, c.y, c.z) if isinstance(c, Campo) else (c[:, 0], c[:, 1], c[:, 2])
    r, a, t = 0, 1.0, 0
    for o in range(oitavas):
        r = r + a * ruido3(x * escala * 2**o, y * escala * 2**o, z * escala * 2**o, s + o * 17)
        t += a
        a *= 0.5
    return r / t


def escultura(lo, hi, passo):
    """Decorador: a função recebe um pedaço da grade por vez. Fatias pequenas cabem no cache e rodam juntas."""
    from concurrent.futures import ThreadPoolExecutor
    import os

    def d(f):
        def faz(*a, passo=passo, **k):
            passo *= float(os.environ.get("PASSO", 1))
            c = Campo(lo, hi, passo)
            fatia = 12

            def uma(i):
                m = min(fatia, c.n[0] - i)
                s = Campo.__new__(Campo)
                s.lo, s.passo = c.lo + np.array([i * passo, 0, 0], F), passo
                s.n = np.array([m, c.n[1], c.n[2]])
                s.x, s.y, s.z = c.x[i:i + m], c.y, c.z
                s.d = np.full(s.n, 1e3, F)
                s.m = None
                f(s, *a, **k)
                c.d[i:i + m] = s.d
                if hasattr(s, 'larg'):
                    c.larg = s.larg
                return i, s.m

            with ThreadPoolExecutor(8) as ex:
                partes = list(ex.map(uma, range(0, c.n[0], fatia)))
            if any(m is not None for _, m in partes):
                c.m = np.full(c.n, 1e3, F)
                for i, m in partes:
                    if m is not None:
                        c.m[i:i + len(m)] = m
            return c
        return faz
    return d
