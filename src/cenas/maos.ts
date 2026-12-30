import * as THREE from "three";
import { atlas } from "../motor/materiais";
import { Boneco, peca } from "../motor/modelos";
import { lim, mistura, V } from "../motor/util";

export interface Pose {
  p: THREE.Vector3;
  q: THREE.Quaternion;
}
export type Chave = [number, () => Pose];

const e = new THREE.Euler();
export const pose = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): Pose => ({ p: V(x, y, z), q: new THREE.Quaternion().setFromEuler(e.set(rx, ry, rz, "YXZ")) });

/** Onde algo está no instante t, passando macio por cada chave. As chaves são calculadas na hora: podem seguir outro objeto. */
export function trilho(k: Chave[], t: number, arco = 0): Pose {
  if (t <= k[0][0]) return k[0][1]();
  for (let i = 1; i < k.length; i++) {
    if (t > k[i][0]) continue;
    const u = (t - k[i - 1][0]) / (k[i][0] - k[i - 1][0]), s = u * u * u * (u * (u * 6 - 15) + 10), a = k[i - 1][1](), b = k[i][1]();
    const r = { p: a.p.clone().lerp(b.p, s), q: a.q.clone().slerp(b.q, s) };
    if (arco) r.p.y += arco * 4 * s * (1 - s) * Math.min(1, a.p.distanceTo(b.p) * 2);
    return r;
  }
  return k[k.length - 1][1]();
}

export const numero = (k: [number, number][], t: number) => {
  if (t <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) if (t <= k[i][0]) {
    const u = (t - k[i - 1][0]) / (k[i][0] - k[i - 1][0]);
    return mistura(k[i - 1][1], k[i][1], u * u * (3 - 2 * u));
  }
  return k[k.length - 1][1];
};

const m4 = new THREE.Matrix4(), x = V(), y = V(), z = V();
/** Giro da mão a partir de para onde vão os dedos e para onde olha a palma. */
export function giroMao(dedos: THREE.Vector3, palma: THREE.Vector3) {
  z.copy(dedos).normalize().negate();
  y.copy(palma).addScaledVector(z, -palma.dot(z)).normalize().negate();
  x.crossVectors(y, z);
  return new THREE.Quaternion().setFromRotationMatrix(m4.makeBasis(x, y, z));
}

const DEDOS = ["indicador", "medio", "anelar", "minimo"] as const;

/** Jeitos de segurar: dobra das três juntas de cada dedo e giro do polegar (junta 1 em x, y, z; 2 e 3 em x, y). */
interface Garra {
  dedos: [number, number, number][];
  polegar: [number, number, number, number, number, number, number];
}
const igual = (a: number, b: number, c: number): [number, number, number][] => [0.94, 1, 1.06, 1.16].map((k) => [a * k, b * k, c * k]);
const LIVRE: Garra = { dedos: igual(-0.16, -0.24, -0.14), polegar: [-0.12, -0.08, 0, -0.02, -0.06, 0, -0.05] };
export const GARRAS = {
  /** uma folha entre o polegar (na frente) e os dedos esticados (atrás) */
  folha: { dedos: igual(-0.19, -0.03, -0.02), polegar: [-0.278, -0.226, 0.055, -0.056, -0.062, 0.091, -0.041] },
  /** a beira do disco apoiada no lado de dentro dos dedos, polegar por cima */
  borda: { dedos: igual(-0.18, -0.2, -0.12), polegar: [-0.15, -0.12, 0.03, -0.03, -0.05, 0.04, -0.03] },
  /** pinça de polegar e indicador */
  pinca: { dedos: [[-0.522, -0.728, -0.427], [-0.6, -0.76, -0.45], [-0.74, -0.86, -0.5], [-0.82, -0.92, -0.5]], polegar: [-0.378, -0.408, 0.033, -0.089, 0.14, -0.051, 0.125] },
} satisfies Record<string, Garra>;
export type NomeGarra = keyof typeof GARRAS;
/** Onde, no espaço da mão, fica a beira do que ela segura. */
const CONTATO: Record<NomeGarra, [number, number, number]> = { folha: [0, -0.0375, -0.092], borda: [-0.038, -0.032, -0.15], pinca: [-0.043, -0.066, -0.118] };

/** Lugar do pulso para o contato da garra cair em `alvo`, com a mão no giro `q`. */
export function agarra(s: 1 | -1, g: NomeGarra, alvo: THREE.Vector3, q: THREE.Quaternion): Pose {
  const c = CONTATO[g];
  return { p: V(-s * c[0], -c[1], -c[2]).applyQuaternion(q).add(alvo), q };
}

/** Uma mão com antebraço. O molde é o da direita; a esquerda é o espelho. */
export class Mao {
  readonly g = new THREE.Group();
  private b: Boneco;
  private rel = new THREE.Quaternion();

  constructor(readonly s: 1 | -1, pele: THREE.Material, manga: THREE.Material) {
    this.b = new Boneco("mao", "mao", "ossos_mao", pele);
    this.g.add(this.b.raiz);
    const m = peca("mao", "manga", manga);
    this.g.add(m);
    this.g.scale.x = s;
  }

  /** `cotovelo`: de onde vem o braço. `f`: quanto fecha em cada garra; o que sobra fica solto. */
  move(p: Pose, cotovelo: THREE.Vector3, f: Partial<Record<NomeGarra, number>>) {
    const g = this.g;
    g.position.copy(p.p);
    // o antebraço aponta para o cotovelo e acompanha o giro da mão
    z.subVectors(cotovelo, p.p).normalize();
    y.set(0, 1, 0).applyQuaternion(p.q);
    const des = lim((z.dot(x.set(0, 0, 1).applyQuaternion(p.q)) + 0.2) / 1.2, 0, 1);
    z.lerp(x, (1 - des) * 0.35).normalize(); // punho não dobra além do que dá
    y.addScaledVector(z, -y.dot(z)).normalize();
    x.crossVectors(y, z);
    g.quaternion.setFromRotationMatrix(m4.makeBasis(x, y, z));
    this.rel.copy(g.quaternion).invert().multiply(p.q);
    if (this.s < 0) this.rel.set(this.rel.x, -this.rel.y, -this.rel.z, this.rel.w); // no espaço espelhado
    this.b.giraQ("palma", this.rel);
    const solta = Math.max(0, 1 - (f.folha ?? 0) - (f.borda ?? 0) - (f.pinca ?? 0));
    const jeitos: [Garra, number][] = [[LIVRE, solta], [GARRAS.folha, f.folha ?? 0], [GARRAS.borda, f.borda ?? 0], [GARRAS.pinca as Garra, f.pinca ?? 0]];
    const soma = (de: (g: Garra) => number) => jeitos.reduce((t, [g, k]) => t + (k ? de(g) * k : 0), 0);
    DEDOS.forEach((d, i) => {
      this.b.gira(d + "_1", soma((g) => g.dedos[i][0]), 0, (i - 1.4) * -0.05 * solta);
      this.b.gira(d + "_2", soma((g) => g.dedos[i][1]));
      this.b.gira(d + "_3", soma((g) => g.dedos[i][2]));
    });
    this.b.gira("polegar_1", soma((g) => g.polegar[0]), soma((g) => g.polegar[1]), soma((g) => g.polegar[2]));
    this.b.gira("polegar_2", soma((g) => g.polegar[3]), soma((g) => g.polegar[4]));
    this.b.gira("polegar_3", soma((g) => g.polegar[5]), soma((g) => g.polegar[6]));
  }
}

export const materiaisMao = () => ({ pele: atlas("mao"), manga: atlas("mao", { side: THREE.DoubleSide }) });
