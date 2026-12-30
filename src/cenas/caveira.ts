import * as THREE from "three";
import { dir, dobra, doisOssos, fim, meio, osso, polo } from "../motor/juntas";
import { atlas, type Materiais } from "../motor/materiais";
import { movel, peca } from "../motor/modelos";
import { V, rad } from "../motor/util";

/** Medidas do esqueleto, em metros (as mesmas da escultura). */
const UMERO = 0.283, ANTE = 0.252, FEMUR = 0.42, TIBIA = 0.4;
const OMBRO = V(0.185, 0.448, -0.02), QUADRIL = V(0.1, -0.12, 0), PESCOCO = V(0, 0.625, -0.022), NUCA = V(0, 0.032, 0.0154), QUEIXO = V(0, -0.0205, -0.0128);
export const TORNOZELO = 0.1;

export interface Lado {
  s: 1 | -1;
  /** Onde o punho deve ficar, no espaço da caveira. */
  mao: THREE.Vector3;
  giroMao: THREE.Quaternion;
  cotovelo: THREE.Vector3;
  pe: THREE.Vector3;
  giroPe: THREE.Euler;
  joelho: THREE.Vector3;
  g: { umero: THREE.Group; ante: THREE.Group; mao: THREE.Group; femur: THREE.Group; tibia: THREE.Group; pe: THREE.Group };
}

export interface Estilo {
  cabeca?: "cartola" | "moicano" | "chapeu" | "elmo" | "nada";
  tronco?: ("colete" | "casaco" | "bandana" | "cartucheira")[];
  mangas?: boolean;
  pes: "coturno" | "bota";
  maoE: string;
  maoD: string;
  tamanho?: number;
}

function halo() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!, d = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  d.addColorStop(0, "#fff");
  d.addColorStop(0.25, "#777");
  d.addColorStop(0.6, "#1a1a1a");
  d.addColorStop(1, "#000");
  g.fillStyle = d;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

/** Materiais que a banda inteira divide. */
export class Couro {
  readonly osso = atlas("ossos");
  readonly roupa = atlas("roupas", { side: THREE.DoubleSide });
  readonly cabelo = atlas("roupas");
  /** Halo dos olhos. */
  readonly brasa = new THREE.SpriteMaterial({ map: halo(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false });
  readonly vento = { value: 0 };
  readonly forca = { value: 1 };

  constructor() {
    // barra do casaco: balança mais quanto mais longe da cintura
    this.roupa.onBeforeCompile = (s) => {
      s.uniforms.uVento = this.vento;
      s.uniforms.uForca = this.forca;
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform float uVento, uForca; attribute float solto;").replace(
        "#include <begin_vertex>",
        `vec3 transformed = position;
         float so = solto * uForca;
         transformed.x += sin(uVento * 1.3 + position.y * 5. + position.x * 4.) * .05 * so;
         transformed.z += (sin(uVento * 1.9 + position.x * 7. + position.y * 3.) * .06 + .03) * so * sign(position.z + .02);`,
      );
    };
  }

  descarta() {
    this.osso.dispose();
    this.roupa.dispose();
    this.cabelo.dispose();
    this.brasa.map?.dispose();
    this.brasa.dispose();
  }
}

export class Caveira {
  readonly raiz = new THREE.Group();
  readonly bacia = new THREE.Group();
  readonly tronco = new THREE.Group();
  readonly cabeca = new THREE.Group();
  readonly mandibula = new THREE.Group();
  readonly olhos: THREE.Mesh[] = [];
  readonly e: Lado;
  readonly d: Lado;
  private chapeus = new Map<string, THREE.Mesh>();
  boca = 0;

  constructor(readonly couro: Couro, readonly brilho: THREE.MeshBasicMaterial, readonly estilo: Estilo) {
    const k = couro.osso;
    this.raiz.scale.setScalar(estilo.tamanho ?? 1);
    this.raiz.add(this.bacia, this.tronco);
    this.bacia.position.y = 1.02;
    this.bacia.add(peca("ossos", "bacia", k));
    this.tronco.add(peca("ossos", "tronco", k), this.cabeca);
    this.cabeca.position.copy(PESCOCO);
    const cranio = peca("ossos", "cranio", k);
    cranio.position.copy(NUCA);
    this.cabeca.add(cranio);
    this.mandibula.position.copy(NUCA).add(QUEIXO);
    const queixo = peca("ossos", "mandibula", k);
    queixo.position.copy(QUEIXO).negate();
    this.mandibula.add(queixo);
    this.cabeca.add(this.mandibula);
    const g = new THREE.SphereGeometry(0.0115, 16, 12);
    for (const s of [1, -1]) {
      const o = new THREE.Mesh(g, brilho);
      o.position.set(s * 0.0378, 0.0006, 0.066).add(NUCA);
      const h = new THREE.Sprite(couro.brasa);
      h.scale.setScalar(0.085);
      h.position.set(s * 0.0378, 0.0006, 0.1).add(NUCA);
      this.cabeca.add(h);
      this.olhos.push(o);
      this.cabeca.add(o);
    }
    this.chapeu(estilo.cabeca ?? "nada");
    this.bacia.add(solta(peca("roupas", "cinto", couro.roupa)));
    for (const n of estilo.tronco ?? []) this.tronco.add(solta(peca("roupas", n, couro.roupa)));
    this.e = this.lado(1);
    this.d = this.lado(-1);
  }

  private lado(s: 1 | -1): Lado {
    const k = this.couro.osso, r = this.couro.roupa, st = this.estilo;
    const novo = (...p: THREE.Object3D[]) => {
      const g = new THREE.Group();
      g.add(...p);
      this.raiz.add(g);
      return g;
    };
    const vira = (m: THREE.Mesh) => {
      m.scale.x = -s; // os moldes são do lado direito (-X)
      return m;
    };
    const mangas = !!st.mangas;
    const g = {
      umero: novo(vira(peca("ossos", "umero", k)), ...(mangas ? [vira(solta(peca("roupas", "manga_cima", r)))] : [])),
      ante: novo(vira(peca("ossos", "antebraco", k)), ...(mangas ? [vira(solta(peca("roupas", "manga_baixo", r)))] : [])),
      mao: novo(vira(peca("ossos", "mao_" + (s > 0 ? st.maoE : st.maoD), k))),
      femur: novo(vira(peca("ossos", "femur", k))),
      tibia: novo(vira(peca("ossos", "tibia", k))),
      pe: novo(vira(solta(peca("roupas", st.pes, r)))),
    };
    return {
      s, g,
      mao: V(s * 0.3, 0.9, 0.1), giroMao: new THREE.Quaternion(), cotovelo: V(s * 0.6, -0.5, -0.6),
      pe: V(s * 0.17, TORNOZELO, 0), giroPe: new THREE.Euler(0, s * 0.3, 0, "YXZ"), joelho: V(s * 0.28, 0.1, 1),
    };
  }

  /** Troca o que vai na cabeça, sem remontar o resto. */
  chapeu(n: string) {
    for (const m of this.chapeus.values()) m.visible = false;
    if (n === "nada") return;
    let m = this.chapeus.get(n);
    if (!m) {
      m = solta(peca("roupas", n, n === "moicano" ? this.couro.cabelo : this.couro.roupa));
      m.position.copy(NUCA);
      if (n === "moicano") m.scale.x = 1.55;
      this.cabeca.add(m);
      this.chapeus.set(n, m);
    }
    m.visible = true;
  }

  /** Leva um ponto do tronco para o espaço da caveira. */
  doTronco(p: THREE.Vector3) {
    return p.applyQuaternion(this.tronco.quaternion).add(this.tronco.position);
  }

  /** Depois de mexer em bacia, tronco, mãos e pés: encaixa braços e pernas. */
  encaixa() {
    this.tronco.position.copy(this.bacia.position);
    this.mandibula.rotation.x = 0.03 + this.boca * 0.42;
    for (const l of [this.e, this.d]) {
      const o = this.doTronco(V(OMBRO.x * l.s, OMBRO.y, OMBRO.z));
      doisOssos(o, l.mao, UMERO, ANTE, l.cotovelo);
      dobra.crossVectors(dir, polo);
      osso(l.g.umero, o, meio, dobra);
      osso(l.g.ante, meio, fim, dobra);
      l.g.mao.position.copy(fim);
      l.g.mao.quaternion.copy(l.giroMao);
      const q = V(QUADRIL.x * l.s, QUADRIL.y, QUADRIL.z).applyQuaternion(this.bacia.quaternion).add(this.bacia.position);
      doisOssos(q, l.pe, FEMUR, TIBIA, l.joelho);
      dobra.crossVectors(polo, dir);
      osso(l.g.femur, q, meio, dobra);
      osso(l.g.tibia, meio, fim, dobra);
      l.g.pe.position.copy(fim);
      l.g.pe.rotation.copy(l.giroPe);
    }
  }
}

/** Marca quanto cada ponto da roupa balança: só o que cai abaixo da cintura. */
function solta(m: THREE.Mesh) {
  const g = m.geometry;
  if (!g.getAttribute("solto")) {
    const p = g.getAttribute("position"), v = new Float32Array(p.count);
    if (m.name === "casaco") for (let i = 0; i < p.count; i++) v[i] = Math.max(0, -p.getY(i) - 0.06) * 1.35;
    g.setAttribute("solto", new THREE.BufferAttribute(v, 1));
  }
  return m;
}

/** Correia de couro que segue uma curva. */
export function correia(pts: THREE.Vector3[], larg: number, fora: (p: THREE.Vector3) => THREE.Vector3, mats: Materiais) {
  const cv = new THREE.CatmullRomCurve3(pts, false, "centripetal"), n = 60;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], cor: number[] = [];
  for (let i = 0; i <= n; i++) {
    const p = cv.getPointAt(i / n), t = cv.getTangentAt(i / n), nn = fora(p).normalize(), l = V().crossVectors(t, nn).normalize();
    for (const [u, e] of [[-1, 0], [-0.8, 0.0025], [0.8, 0.0025], [1, 0]]) {
      const q = p.clone().addScaledVector(l, (u * larg) / 2).addScaledVector(nn, e);
      pos.push(q.x, q.y, q.z);
      uv.push((i / n) * 4, u * 0.1);
      cor.push(1, 1, 1);
    }
    if (i < n) for (let k = 0; k < 3; k++) idx.push(i * 4 + k, i * 4 + k + 1, i * 4 + k + 4, i * 4 + k + 1, i * 4 + k + 5, i * 4 + k + 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("color", new THREE.Float32BufferAttribute(cor, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const mat = mats.get("couro").clone();
  mat.side = THREE.DoubleSide;
  const m = new THREE.Mesh(g, mat);
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** Guitarra ou baixo pendurado no tronco, e onde ficam os pontos de tocar. */
export class Pendurado {
  readonly g: THREE.Group;
  constructor(c: Caveira, nome: "guitarra" | "baixo", mats: Materiais) {
    this.g = new THREE.Group();
    this.g.add(movel("instrumentos", nome, mats));
    const b = nome === "baixo";
    this.g.position.set(b ? -0.05 : -0.07, b ? 0.03 : 0.05, b ? 0.165 : 0.155);
    this.g.rotation.set(-0.12, -0.1, rad(b ? 24 : 27));
    c.tronco.add(this.g);
    this.g.updateMatrix();
    const p = (x: number, y: number, z: number) => V(x, y, z).applyMatrix4(this.g.matrix);
    const cor = correia(
      [p(b ? -0.262 : -0.255, b ? 0.02 : 0.2, -0.01), V(-0.215, 0.13, -0.06), V(-0.13, 0.26, -0.165), V(0.02, 0.42, -0.165), V(0.1, 0.515, -0.09), V(0.122, 0.53, 0.0), V(0.125, 0.44, 0.1), V(0.11, 0.3, 0.135), p(0.1, b ? 0.06 : 0.045, -0.016)],
      0.042, (q) => V(q.x, Math.max(0, (q.y - 0.36) * 2.4), q.z + 0.02), mats,
    );
    c.tronco.add(cor);
  }

  /** Ponto do instrumento no espaço da caveira. */
  ponto(c: Caveira, x: number, y: number, z: number) {
    return c.doTronco(V(x, y, z).applyMatrix4(this.g.matrix));
  }

  eixo(c: Caveira, x: number, y: number, z: number) {
    return V(x, y, z).applyQuaternion(this.g.quaternion).applyQuaternion(c.tronco.quaternion);
  }
}
