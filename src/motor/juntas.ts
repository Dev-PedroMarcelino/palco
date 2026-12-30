import * as THREE from "three";
import { V } from "./util";

const a = V(), b = V(), c = V(), m4 = new THREE.Matrix4();

/** Giro em que os dedos (para baixo no molde) apontam para `dedos` e a palma olha para `palma`. */
export function maoPara(dedos: THREE.Vector3, palma: THREE.Vector3, q = new THREE.Quaternion()) {
  b.copy(dedos).normalize().negate();
  c.copy(palma).addScaledVector(b, -palma.dot(b)).normalize();
  a.crossVectors(b, c);
  return q.setFromRotationMatrix(m4.makeBasis(a, b, c));
}

export function osso(o: THREE.Object3D, de: THREE.Vector3, ate: THREE.Vector3, dobra: THREE.Vector3) {
  b.subVectors(de, ate).normalize();
  a.copy(dobra).addScaledVector(b, -dobra.dot(b)).normalize();
  c.crossVectors(a, b);
  o.position.copy(de);
  o.quaternion.setFromRotationMatrix(m4.makeBasis(a, b, c));
}

/** Resultado da última conta de `doisOssos`. */
export const dir = V(), polo = V(), meio = V(), fim = V(), dobra = V();
/** Dois ossos ligados: acha a junta do meio e, se o alvo está longe demais, estica até onde dá. */
export function doisOssos(de: THREE.Vector3, alvo: THREE.Vector3, l1: number, l2: number, para: THREE.Vector3) {
  dir.subVectors(alvo, de);
  const d = Math.min(dir.length(), (l1 + l2) * 0.999);
  dir.normalize();
  fim.copy(de).addScaledVector(dir, d);
  polo.copy(para).addScaledVector(dir, -para.dot(dir)).normalize();
  const x = (d * d + l1 * l1 - l2 * l2) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  meio.copy(de).addScaledVector(dir, x).addScaledVector(polo, h);
}
