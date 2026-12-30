import * as THREE from "three";

/** Camada só para o que aparece no reflexo, e camada do que não vale a pena refletir. */
export const SO_REFLEXO = 1, SEM_REFLEXO = 2;

const vista = new THREE.Vector4(), q = new THREE.Vector4(), plano = new THREE.Plane(), alvo = new THREE.Vector3();

/** Espelho d'água no plano y = 0: desenha a cena vista por baixo e devolve a imagem e como projetá-la. */
export class Espelho {
  readonly rt = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: 0 });
  readonly matriz = new THREE.Matrix4();
  private c = new THREE.PerspectiveCamera();

  constructor(private escala = 0.5) {
    this.c.layers.enable(SO_REFLEXO);
  }

  tamanho(l: number, a: number) {
    this.rt.setSize(Math.max(2, Math.round(l * this.escala)), Math.max(2, Math.round(a * this.escala)));
  }

  desenha(r: THREE.WebGLRenderer, cena: THREE.Scene, camera: THREE.PerspectiveCamera, agua: THREE.Object3D) {
    const c = this.c;
    camera.updateMatrixWorld();
    camera.getWorldDirection(alvo);
    c.position.copy(camera.position).setY(-camera.position.y);
    alvo.y *= -1;
    c.lookAt(alvo.add(c.position));
    c.updateMatrixWorld();
    c.matrixWorldInverse.copy(c.matrixWorld).invert();
    c.projectionMatrix.copy(camera.projectionMatrix);
    this.matriz.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    // corta tudo o que está debaixo d'água
    plano.setComponents(0, 1, 0, 0.004).applyMatrix4(c.matrixWorldInverse);
    vista.set(plano.normal.x, plano.normal.y, plano.normal.z, plano.constant);
    const p = c.projectionMatrix.elements;
    q.set((Math.sign(vista.x) + p[8]) / p[0], (Math.sign(vista.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]);
    vista.multiplyScalar(2 / vista.dot(q));
    p[2] = vista.x;
    p[6] = vista.y;
    p[10] = vista.z + 1;
    p[14] = vista.w;
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();

    const via = agua.visible, som = r.shadowMap.autoUpdate, rt = r.getRenderTarget();
    agua.visible = false;
    r.shadowMap.autoUpdate = false;
    r.setRenderTarget(this.rt);
    r.clear();
    r.render(cena, c);
    r.setRenderTarget(rt);
    r.shadowMap.autoUpdate = som;
    agua.visible = via;
  }

  descarta() {
    this.rt.dispose();
  }
}
