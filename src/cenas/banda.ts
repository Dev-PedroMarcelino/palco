import * as THREE from "three";
import type { Materiais } from "../motor/materiais";
import { movel } from "../motor/modelos";
import type { Ritmo } from "../motor/ritmo";
import { V, TAU, frac, lim, mistura, onda, rumo, suave } from "../motor/util";
import { maoPara } from "../motor/juntas";
import { Caveira, Couro, Pendurado, TORNOZELO } from "./caveira";

export interface Quadro {
  dt: number;
  t: number;
  r: Ritmo;
  /** 0 tocando … 1 no intervalo entre duas músicas. */
  ajuste: number;
  /** Segundos desde que o intervalo começou. */
  desde: number;
  /** 0..1: quanto se mexem. */
  gas: number;
}

const FRENTE = V(0, 0, 1);
const bate = (x: number) => 0.5 + 0.5 * Math.cos(x * TAU);

abstract class Membro {
  readonly c: Caveira;
  protected cab = V();
  protected mao = { e: V(), d: V(), qe: new THREE.Quaternion(), qd: new THREE.Quaternion(), pronto: false };
  abstract toca(q: Quadro): void;

  constructor(couro: Couro, readonly brilho: THREE.MeshBasicMaterial, estilo: ConstructorParameters<typeof Caveira>[2]) {
    this.c = new Caveira(couro, brilho, estilo);
  }

  /** Vai macio até a posição pedida, para nenhuma troca de gesto dar tranco. */
  protected vai(l: "e" | "d", p: THREE.Vector3, g: THREE.Quaternion, k: number, dt: number) {
    const lado = this.c[l], q = l === "e" ? this.mao.qe : this.mao.qd, v = this.mao[l];
    if (!this.mao.pronto) {
      v.copy(p);
      q.copy(g);
    }
    const f = 1 - Math.exp(-k * dt);
    v.lerp(p, f);
    q.slerp(g, f);
    lado.mao.copy(v);
    lado.giroMao.copy(q);
  }

  protected olha(x: number, y: number, z: number, k: number, dt: number) {
    this.cab.set(rumo(this.cab.x, x, k, dt), rumo(this.cab.y, y, k, dt), rumo(this.cab.z, z, k, dt));
    this.c.cabeca.rotation.set(this.cab.x, this.cab.y, this.cab.z, "YXZ");
  }

  protected fecha() {
    this.c.encaixa();
    this.mao.pronto = true;
  }
}

/** Cordas: guitarra e baixo dividem quase tudo. */
export class Cordas extends Membro {
  readonly inst: Pendurado;
  private casa = 0.32;
  private alvoCasa = 0.32;
  private ult = -1;

  constructor(couro: Couro, brilho: THREE.MeshBasicMaterial, mats: Materiais, readonly tipo: "guitarra" | "baixo") {
    super(couro, brilho, tipo === "guitarra" ? { cabeca: "moicano", tronco: ["colete"], pes: "coturno", maoE: "acorde", maoD: "palheta" } : { cabeca: "chapeu", tronco: ["bandana", "cartucheira"], pes: "bota", maoE: "acorde", maoD: "garra", tamanho: 1.04 });
    this.inst = new Pendurado(this.c, tipo, mats);
  }

  toca({ dt, t, r, ajuste, desde, gas }: Quadro) {
    const c = this.c, g = this.tipo === "guitarra", T = r.tempo, v = r.vida * gas, e = lim(0.35 + r.energia * 1.1) * v;
    const s = g ? 0 : 0.5, passo = bate(T + 0.04), meio = Math.sin((T / 2) * TAU + s * Math.PI);
    const vivo = 1 - ajuste;
    // corpo
    c.bacia.position.set(0.035 * meio * e * vivo, 0.965 - 0.032 * passo * e * vivo - 0.012 * r.batida * v, 0);
    c.bacia.rotation.set(-0.05, 0.1 * meio * e, 0.05 * meio * e, "YXZ");
    c.tronco.rotation.set(0.02 + (0.17 * passo - 0.04) * e * vivo + onda(t * 0.7, s) * 0.02, 0.1 * meio * e + onda(t * 0.4, s + 2) * 0.05, -0.05 * meio * e + onda(t * 0.5, s) * 0.02, "YXZ");
    // pés: um deles marca o tempo
    const l = g ? c.d : c.e, o = g ? c.e : c.d;
    const sobe = Math.max(0, Math.sin(T * TAU)) * 0.16 * v * vivo;
    l.pe.set(l.s * 0.25, TORNOZELO + sobe * 0.18, 0.1);
    l.giroPe.set(-sobe * 1.5, l.s * 0.45, 0);
    o.pe.set(o.s * 0.24, TORNOZELO, -0.12);
    o.giroPe.set(0, o.s * 0.55, 0);

    // cabeça: bate no tempo forte; no intervalo, olha para o telão
    const bang = (g ? bate(T) : bate(T / 2 + 0.25)) * e;
    if (ajuste > 0.5) this.olha(g ? -0.28 : -0.34, (g ? 1 : -1) * (desde < 1.6 ? 0.75 : 0.25), 0.05, 5, dt);
    else this.olha(0.12 + bang * (g ? 0.52 : 0.34) - 0.1 * e, (g ? 0.28 : -0.25) + 0.12 * onda(t * 0.6, s), 0.1 * meio * e, 16, dt);
    c.boca = rumo(c.boca, 0.12 + 0.35 * bang + (ajuste > 0.5 ? 0.12 : 0), 12, dt);

    // mão do braço: muda de casa a cada dois tempos
    const comp = Math.floor(T / 2);
    if (comp !== this.ult) {
      this.ult = comp;
      const op = g ? [0.24, 0.3, 0.37, 0.43, 0.33] : [0.3, 0.38, 0.47, 0.55, 0.42];
      this.alvoCasa = op[Math.abs(Math.imul(comp, 2654435761) >>> 7) % op.length];
    }
    this.casa = rumo(this.casa, this.alvoCasa, 14, dt);
    const afina = ajuste * suave(desde, 0.3, 0.8);
    const x = mistura(this.casa, g ? 0.6 : 0.76, afina), vib = onda(T * 6, 3) * 0.004 * v * vivo;
    const dedosE = this.inst.eixo(c, 0.1 + afina * 0.25, 1, 0.12), palmaE = this.inst.eixo(c, 0.05, 0.1, -1);
    const qe = maoPara(dedosE, palmaE);
    const pe = this.inst.ponto(c, x + vib, 0.004, 0.012).sub(V(0, -0.1, 0.042).applyQuaternion(qe));
    this.vai("e", pe, qe, 26, dt);
    c.e.cotovelo.set(0.62, -0.85, -0.3);

    // mão das cordas
    const sub = g ? 2 : 1, ata = Math.cos(T * sub * TAU + 0.3), forca = (g ? 0.05 : 0.018) * v * vivo * (0.45 + 0.75 * r.medio);
    const xd = g ? 0.012 : 0.02, yd = ata * forca - 0.004;
    const dedosD = this.inst.eixo(c, g ? 0.78 : 0.5, g ? -0.62 : -0.86, g ? -0.12 : -0.28), palmaD = this.inst.eixo(c, 0.1, 0.12, -1);
    const qd = maoPara(dedosD, palmaD);
    const pd = this.inst.ponto(c, xd, yd, g ? 0.05 : 0.055).sub(V(g ? -0.01 : 0, g ? -0.122 : -0.165, g ? 0.05 : 0.05).applyQuaternion(qd));
    if (ajuste > 0.01) {
      // ajeita-se: a guitarra gira o ombro, o baixo confere o chapéu
      const k = suave(desde, 1.2, 1.7) * suave(desde, 3.3, 2.7) * ajuste;
      if (!g) {
        const topo = V(-0.13, 0.13, 0.12).applyQuaternion(c.cabeca.quaternion).add(V(0, 0.625, -0.022));
        c.doTronco(topo);
        const qh = maoPara(V(0.35, 0.9, 0.2), V(0.75, -0.35, -0.3));
        pd.lerp(topo.sub(V(0, -0.13, 0.03).applyQuaternion(qh)), k);
        qd.slerp(qh, k);
      } else pd.add(V(0, Math.sin(desde * 9) * 0.02 * k, 0.02 * k));
    }
    this.vai("d", pd, qd, ajuste > 0.3 ? 9 : 34, dt);
    c.d.cotovelo.set(-0.95, -0.25, -0.55);
    this.fecha();
  }
}

export class Vocal extends Membro {
  readonly pedestal = new THREE.Group();
  private gesto = 0;
  private alvo = 0;
  private ult = -1;
  constructor(couro: Couro, brilho: THREE.MeshBasicMaterial, mats: Materiais) {
    super(couro, brilho, { cabeca: "cartola", tronco: ["casaco"], mangas: true, pes: "coturno", maoE: "punho", maoD: "garra", tamanho: 1.03 });
    const p = movel("instrumentos", "pedestal", mats), m = movel("instrumentos", "microfone", mats);
    p.scale.y = 1.035;
    m.position.y = 1.448;
    m.rotation.x = 0.32;
    m.scale.setScalar(1.12);
    this.pedestal.add(p, m);
    this.c.raiz.add(this.pedestal);
  }

  toca({ dt, t, r, ajuste, desde, gas }: Quadro) {
    const c = this.c, T = r.tempo, v = r.vida * gas, e = lim(0.3 + r.energia * 1.1) * v, vivo = 1 - ajuste;
    const meio = Math.sin((T / 4) * TAU), passo = bate(T);
    c.bacia.position.set(0.05 * meio * e * vivo, 0.985 - 0.02 * passo * e * vivo, 0.02);
    c.bacia.rotation.set(0.03, 0.18 * meio * e, 0.05 * meio * e, "YXZ");
    c.tronco.rotation.set(0.10 + 0.05 * Math.sin((T / 8) * TAU) * e + 0.05 * passo * e * vivo - 0.12 * ajuste, 0.14 * meio * e + onda(t * 0.4) * 0.05, -0.05 * meio * e, "YXZ");
    c.e.pe.set(0.2, TORNOZELO, 0.12);
    c.e.giroPe.set(0, 0.35, 0);
    const bp = Math.max(0, Math.sin(T * TAU)) * 0.14 * v * vivo;
    c.d.pe.set(-0.21, TORNOZELO + bp * 0.16, -0.06);
    c.d.giroPe.set(-bp * 1.3, -0.5, 0);

    // o pedestal inclina junto com o corpo
    const inc = -0.15 - 0.05 * Math.sin((T / 8) * TAU) * e + ajuste * 0.05, tomba = 0.07 * meio * e * vivo;
    this.pedestal.position.set(0.01, 0, 0.44);
    this.pedestal.rotation.set(inc, 0, -tomba);
    const pau = V(0, 1, 0).applyEuler(this.pedestal.rotation), base = this.pedestal.position;

    // canta com as frequências da voz
    const canta = lim((r.medio - 0.18) * 1.5) * v * vivo;
    c.boca = rumo(c.boca, 0.06 + canta * (0.72 + 0.28 * Math.sin(t * 17)), 20, dt);
    if (ajuste > 0.5) this.olha(desde < 2.2 ? -0.38 : 0.05, desde < 2.2 ? 2.35 * suave(desde, 0.1, 0.5) * 0.42 : 0, 0, 5, dt);
    else this.olha(-0.06 + 0.10 * passo * e - 0.10 * canta, 0.12 * meio * e + 0.1 * onda(t * 0.5), 0.09 * Math.sin((T / 2) * TAU) * e, 13, dt);

    // esquerda no pedestal
    const f = V(-0.45, 0.05, 0.9), pal = V(-0.9, 0, -0.45);
    const qe = maoPara(f, pal);
    const pe = base.clone().addScaledVector(pau, 1.2).sub(V(0, -0.1, 0.036).applyQuaternion(qe));
    this.vai("e", pe, qe, 28, dt);
    c.e.cotovelo.set(0.75, -0.7, -0.1);

    // direita: segura o pedestal nas partes calmas, sobe e rege quando a música cresce
    const k4 = Math.floor(T / 4);
    if (k4 !== this.ult) {
      this.ult = k4;
      this.alvo = (r.energia > 0.42 ? 0.75 : 0.35) > ((Math.imul(k4 + 7, 2654435761) >>> 9) % 100) / 100 ? 1 : 0;
    }
    this.gesto = rumo(this.gesto, this.alvo * vivo * v, 3, dt);
    const alto = V(-0.5 + 0.09 * Math.sin((T / 2) * TAU), 1.52 + 0.12 * passo * e + 0.08 * onda(t * 0.8, 4), 0.26 + 0.05 * Math.cos((T / 2) * TAU));
    const qa = maoPara(V(-0.25 + 0.2 * onda(t, 2), 0.95, 0.2), V(0.3, -0.1, 0.95));
    const qb = maoPara(V(0.45, 0.05, 0.9), V(0.9, 0, -0.45));
    const pb = base.clone().addScaledVector(pau, 1.06).sub(V(0, -0.14, 0.05).applyQuaternion(qb));
    const pd = pb.lerp(alto, suave(this.gesto)), qd = qb.slerp(qa, suave(this.gesto));
    if (ajuste > 0.01) {
      // intervalo: endireita a cartola
      const k = suave(desde, 0.7, 1.3) * suave(desde, 3.2, 2.5) * ajuste;
      const aba = c.doTronco(V(-0.155, 0.155, 0.03).applyQuaternion(c.cabeca.quaternion).add(V(0, 0.625, -0.022)));
      const qh = maoPara(V(0.35, 0.93, -0.05), V(0.93, -0.35, 0.05));
      pd.lerp(aba.sub(V(0, -0.15, 0.04).applyQuaternion(qh)), k);
      qd.slerp(qh, k);
      const m = c.cabeca.getObjectByName("cartola");
      if (m) m.rotation.z = Math.sin(desde * 8) * 0.06 * k;
    }
    this.vai("d", pd, qd, 11, dt);
    c.d.cotovelo.set(-0.85, -0.75, -0.35);
    this.fecha();
  }
}

/** Alvos no espaço de quem está sentado no banco (centro do bumbo em z = 0,78). */
const PECAS = {
  caixa: V(-0.33, 0.677, 0.41), chimbal: V(-0.6, 0.872, 0.44), tom1: V(-0.17, 0.845, 0.72), tom2: V(0.17, 0.845, 0.72), surdo: V(0.5, 0.585, 0.5),
  ataque: V(-0.42, 1.3, 0.66), prato: V(0.5, 1.33, 0.68), conducao: V(0.72, 1.085, 0.5),
};
type Alvo = keyof typeof PECAS;

export class Bateria extends Membro {
  readonly kit = new THREE.Group();
  readonly pratos: { o: THREE.Group; v: number; a: number; n: Alvo }[] = [];
  readonly bumbo: THREE.Mesh;
  private baq: Record<"e" | "d", THREE.Group>;
  private onde = { e: PECAS.conducao.clone(), d: PECAS.caixa.clone() };
  private ultimo = { e: -1, d: -1 };
  private pontaE = V();
  private giro = 0;

  constructor(couro: Couro, brilho: THREE.MeshBasicMaterial, mats: Materiais, capa: THREE.Material) {
    super(couro, brilho, { cabeca: "elmo", tronco: [], pes: "coturno", maoE: "punho", maoD: "punho", tamanho: 1 });
    this.kit.add(movel("instrumentos", "bateria", mats));
    this.kit.position.z = 0.78;
    this.c.raiz.add(this.kit);
    const p = (n: string, x: number, y: number, z: number, rx: number, rz: number, alvo: Alvo) => {
      const o = new THREE.Group();
      o.add(movel("instrumentos", n, mats));
      o.position.set(x, y, z);
      o.userData.r = [rx, rz];
      this.kit.add(o);
      this.pratos.push({ o, v: 0, a: 0, n: alvo });
    };
    p("prato_g", -0.5, 1.275, -0.04, 0.22, -0.16, "ataque");
    p("prato_m", 0.54, 1.315, -0.02, 0.22, 0.16, "prato");
    p("prato_g", 0.78, 1.055, -0.33, 0.12, 0.16, "conducao");
    p("prato_c", -0.63, 0.85, -0.4, 0, 0, "chimbal");
    // a arte do álbum na pele do bumbo
    this.bumbo = new THREE.Mesh(new THREE.CircleGeometry(0.262, 64), capa);
    this.bumbo.position.set(0, 0.3, 0.2035);
    this.bumbo.receiveShadow = true;
    this.kit.add(this.bumbo);
    const faz = (s: 1 | -1) => {
      const g = new THREE.Group();
      g.add(movel("instrumentos", "baqueta", mats));
      g.position.set(0, -0.092, 0.034);
      g.quaternion.setFromUnitVectors(FRENTE, V(s * Math.SQRT1_2, -Math.SQRT1_2, 0));
      (s > 0 ? this.c.e : this.c.d).g.mao.add(g);
      return g;
    };
    this.baq = { e: faz(1), d: faz(-1) };
  }

  private braco(l: "e" | "d", alvo: Alvo, h: number, q: Quadro) {
    const p = this.onde[l], s = l === "e" ? 1 : -1;
    p.lerp(PECAS[alvo], 1 - Math.exp(-15 * q.dt));
    // direção da baqueta: do ombro para a peça, levantando com o golpe
    const o = V(s * 0.27, p.y + 0.02, 0.08);
    const d = V(p.x - o.x, 0, Math.max(0.12, p.z - o.z)).normalize();
    const sobe = -0.2 + h * 1.15;
    d.multiplyScalar(Math.cos(sobe)).setY(Math.sin(sobe)).normalize();
    const punho = p.clone().addScaledVector(V(d.x, 0, d.z).normalize(), -0.285).add(V(0, 0.055 + h * 0.13, -h * 0.05));
    const pal = V(0, -1, 0).addScaledVector(d, d.y).normalize();
    const f = d.clone().applyAxisAngle(pal, s > 0 ? -Math.PI / 4 : Math.PI / 4);
    const g = maoPara(f, pal);
    this.vai(l, punho.sub(V(0, -0.092, 0.034).applyQuaternion(g)), g, 60, q.dt);
    this.c[l].cotovelo.set(s * 0.8, -0.55, -0.5);
  }

  private soa(n: Alvo, forca: number) {
    for (const p of this.pratos) if (p.n === n) p.v += forca * 7;
  }

  toca(q: Quadro) {
    const { dt, t, r, ajuste, desde, gas } = q, c = this.c, T = r.tempo, v = r.vida * gas, e = lim(0.35 + r.energia) * v;
    const meio = Math.sin((T / 2) * TAU), passo = bate(T), vivo = 1 - ajuste;
    c.bacia.position.set(0, 0.735 + 0.008 * passo * e, 0);
    c.bacia.rotation.set(0.05, 0.05 * meio * e, 0, "YXZ");
    c.tronco.rotation.set(0.13 + 0.07 * passo * e * vivo, 0.13 * meio * e, 0.03 * meio * e, "YXZ");
    // pedais
    const chute = Math.max(0, 1 - Math.abs(frac(T / 2 + 0.5) - 0.5) * 9) * v;
    c.e.pe.set(0.08, TORNOZELO + 0.03 + 0.02 * (1 - chute), 0.5);
    c.e.giroPe.set(0.12 - 0.3 * (1 - chute) * v, 0.08, 0);
    const cb = Math.max(0, Math.sin(T * TAU)) * v;
    c.d.pe.set(-0.44, TORNOZELO + 0.025 + 0.012 * cb, 0.36);
    c.d.giroPe.set(0.1 - 0.22 * cb, -0.5, 0);
    c.e.joelho.set(0.5, 0.35, 1);
    c.d.joelho.set(-0.7, 0.35, 1);

    if (ajuste > 0.35) {
      // gira a baqueta no ar e puxa a contagem
      const conta = desde > 2.5;
      this.giro = conta ? 0 : this.giro + dt * 17 * suave(desde, 0.4, 0.9) * suave(desde, 2.5, 2.1);
      const u = frac((desde - 2.5) * 2.4), k = conta ? Math.sin(Math.min(1, u * 1.4) * Math.PI) : 0;
      for (const l of ["e", "d"] as const) {
        const s = l === "e" ? 1 : -1;
        const f = conta ? V(-s * 0.55, 0.75, 0.35) : V(s * 0.1, 0.9, 0.42), g = maoPara(f, V(-s * 0.4, -0.1, 0.9));
        const p = conta ? V(s * (0.075 + 0.1 * k), 1.36 + 0.02 * k, 0.4) : l === "d" ? V(-0.42, 1.52, 0.32) : V(0.32, 0.98, 0.36);
        this.vai(l, p, g, 11, dt);
        c[l].cotovelo.set(s * 0.8, -0.8, -0.2);
      }
      this.olha(conta ? 0.05 : -0.3, conta ? 0 : -0.35, 0, 5, dt);
      c.boca = rumo(c.boca, conta ? 0.5 * (1 - k) : 0.1, 14, dt);
    } else {
      this.giro = 0;
      const comp = Math.floor(T / 4), vir = comp % 4 === 3 && T % 4 > 2.5; // virada no fim da frase
      // direita: caixa no 2 e no 4
      const uD = vir ? frac(T * 4) : frac((T + 1) / 2);
      const alvoD: Alvo = vir ? (["caixa", "tom1", "tom2", "surdo"] as const)[Math.floor((T % 4) * 2.7) % 4] : "caixa";
      const hD = Math.sin(uD * Math.PI) ** 0.75 * (vir ? 0.45 : 0.55 + 0.4 * r.energia) * (0.25 + 0.75 * v);
      this.braco("d", alvoD, hD, q);
      // esquerda: condução em colcheias, ataque no começo da frase
      const uE = vir ? frac(T * 4 + 0.5) : frac(T * 2);
      const alvoE: Alvo = vir ? (["tom2", "tom2", "surdo", "surdo"] as const)[Math.floor((T % 4) * 2.7) % 4] : T % 16 < 0.6 ? "prato" : "conducao";
      this.braco("e", alvoE, Math.sin(uE * Math.PI) ** 0.75 * 0.42 * (0.25 + 0.75 * v), q);
      const nE = Math.floor(vir ? T * 4 + 0.5 : T * 2);
      if (nE !== this.ultimo.e) {
        this.ultimo.e = nE;
        if (v > 0.3) {
          this.soa(alvoE, alvoE === "prato" ? 1.6 : 0.35);
          if (nE % 2) this.soa("chimbal", 0.3);
          if (alvoE === "prato") this.soa("ataque", 0.6);
        }
      }
      this.olha(0.08 + 0.24 * passo * e, 0.22 * meio * e + 0.06 * onda(t), 0.07 * meio * e, 15, dt);
      c.boca = rumo(c.boca, 0.15 + 0.3 * r.batida * v, 14, dt);
    }
    // a baqueta gira em torno do dedo durante o malabarismo
    const b = this.baq.d;
    b.rotation.set(0, 0, 0);
    b.quaternion.setFromUnitVectors(FRENTE, V(-Math.SQRT1_2, -Math.SQRT1_2, 0));
    if (this.giro) b.rotateY(this.giro);
    this.pontaE.set(0, 0, 0);
    for (const p of this.pratos) {
      p.v += (-p.a * 210 - p.v * 3.2) * dt;
      p.a += p.v * dt;
      const [x, z] = p.o.userData.r as [number, number];
      p.o.rotation.set(x + p.a * 0.09, 0, z + p.a * 0.05);
    }
    this.fecha();
  }
}
