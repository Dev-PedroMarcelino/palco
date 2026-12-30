import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone as clonaPele } from "three/addons/utils/SkeletonUtils.js";
import type { Materiais } from "./materiais";

const arquivos = new Map<string, Promise<THREE.Group>>();
const prontos = new Map<string, THREE.Group>();

export function abre(...nomes: string[]) {
  return Promise.all(
    nomes.map((n) => {
      let p = arquivos.get(n);
      if (!p) {
        p = new GLTFLoader().loadAsync(`modelos/${n}.glb`).then((g) => {
          g.scene.traverse((o) => {
            const m = o as THREE.Mesh;
            if (m.isMesh) m.geometry.userData.comum = true;
          });
          prontos.set(n, g.scene);
          return g.scene;
        });
        arquivos.set(n, p);
      }
      return p;
    }),
  );
}

function acha(arq: string, nome: string) {
  const g = prontos.get(arq);
  if (!g) throw new Error(`modelo ${arq} ainda não foi aberto`);
  const o = g.getObjectByName(nome);
  if (!o) throw new Error(`${arq} não tem a peça ${nome}`);
  return o;
}

export interface Sombra {
  faz?: boolean;
  recebe?: boolean;
}

/** Peça de um material só (atlas), com geometria compartilhada. */
export function peca(arq: string, nome: string, mat: THREE.Material, s: Sombra = {}) {
  const o = acha(arq, nome) as THREE.Mesh;
  const m = new THREE.Mesh(o.geometry, mat);
  m.name = nome;
  m.castShadow = s.faz ?? true;
  m.receiveShadow = s.recebe ?? true;
  return m;
}

/** Peça de superfície dura: troca cada material pelo da receita de mesmo nome. */
export function movel(arq: string, nome: string, mats: Materiais, s: Sombra = {}) {
  const o = acha(arq, nome).clone(true);
  o.position.set(0, 0, 0);
  o.quaternion.identity();
  o.traverse((x) => {
    const m = x as THREE.Mesh;
    if (!m.isMesh) return;
    m.material = mats.get((m.material as THREE.Material).name);
    m.castShadow = s.faz ?? true;
    m.receiveShadow = s.recebe ?? true;
  });
  return o;
}

/** As malhas de uma peça, para instanciar muitas de uma vez. */
export function malhas(arq: string, nome: string) {
  const l: THREE.Mesh[] = [];
  acha(arq, nome).traverse((o) => (o as THREE.Mesh).isMesh && l.push(o as THREE.Mesh));
  return l;
}

/** Muitas cópias da mesma peça, num desenho só por material. */
export function varias(arq: string, nome: string, mats: Materiais | THREE.Material, onde: THREE.Matrix4[], s: Sombra = {}) {
  const g = new THREE.Group();
  for (const m of malhas(arq, nome)) {
    const mat = mats instanceof THREE.Material ? mats : mats.get((m.material as THREE.Material).name);
    const i = new THREE.InstancedMesh(m.geometry, mat, onde.length);
    onde.forEach((x, k) => i.setMatrixAt(k, x));
    i.castShadow = s.faz ?? true;
    i.receiveShadow = s.recebe ?? true;
    i.computeBoundingSphere();
    g.add(i);
  }
  return g;
}

/** Personagem com esqueleto interno. Cada osso gira em volta de eixos do mundo, a partir da pose de descanso. */
export class Boneco {
  readonly raiz: THREE.Object3D;
  readonly malha: THREE.SkinnedMesh;
  private ossos = new Map<string, { o: THREE.Bone; rep: THREE.Quaternion; mundo: THREE.Quaternion; pos: THREE.Vector3 }>();
  private e = new THREE.Euler();
  private q = new THREE.Quaternion();
  private p = new THREE.Quaternion();

  constructor(arq: string, nome: string, armadura: string, mat: THREE.Material) {
    this.raiz = clonaPele(acha(arq, armadura));
    let malha: THREE.SkinnedMesh | undefined;
    const fora: THREE.Object3D[] = [];
    this.raiz.traverse((o) => {
      if ((o as THREE.SkinnedMesh).isSkinnedMesh && o.name === nome) malha = o as THREE.SkinnedMesh;
      else if ((o as THREE.Mesh).isMesh) fora.push(o);
    });
    fora.forEach((o) => o.removeFromParent());
    if (!malha) throw new Error(`${arq}: ${nome} não tem esqueleto`);
    this.malha = malha;
    malha.material = mat;
    malha.castShadow = malha.receiveShadow = true;
    malha.frustumCulled = false;
    this.raiz.updateMatrixWorld(true);
    for (const o of malha.skeleton.bones) this.ossos.set(o.name, { o, rep: o.quaternion.clone(), mundo: o.getWorldQuaternion(new THREE.Quaternion()), pos: o.position.clone() });
  }

  osso(nome: string) {
    const b = this.ossos.get(nome);
    if (!b) throw new Error("osso " + nome);
    return b.o;
  }

  /** Gira o osso em volta dos eixos X, Y, Z do personagem (radianos), a partir do descanso. */
  gira(nome: string, x: number, y = 0, z = 0) {
    const b = this.ossos.get(nome)!;
    this.q.setFromEuler(this.e.set(x, y, z));
    this.p.copy(b.mundo).invert();
    b.o.quaternion.copy(b.rep).multiply(this.p.multiply(this.q).multiply(b.mundo));
  }

  /** O mesmo, com o giro pronto. */
  giraQ(nome: string, q: THREE.Quaternion) {
    const b = this.ossos.get(nome)!;
    this.p.copy(b.mundo).invert();
    b.o.quaternion.copy(b.rep).multiply(this.p.multiply(q).multiply(b.mundo));
  }

  incha(nome: string, k: number) {
    this.ossos.get(nome)!.o.scale.setScalar(k);
  }

  /** Pendura algo no osso, mantendo o lugar que a peça tem na pose de descanso. */
  pendura(nome: string, o: THREE.Object3D) {
    this.osso(nome).attach(o);
  }
}
