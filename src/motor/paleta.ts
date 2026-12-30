import * as THREE from "three";

export interface Paleta {
  /** Cor mais viva: luzes principais. */
  viva: THREE.Color;
  /** Segunda cor, contrastante. */
  outra: THREE.Color;
  /** Tom geral, para névoa e ambiente. */
  tom: THREE.Color;
  /** Quase preto, puxado para a capa. */
  funda: THREE.Color;
  clara: THREE.Color;
  /** 0 escura … 1 clara. */
  brilho: number;
}

const hsl = { h: 0, s: 0, l: 0 };
export const cor = (h: number, s: number, l: number) => new THREE.Color().setHSL(((h % 1) + 1) % 1, s, l);

export function paletaDe(viva: string, outra: string): Paleta {
  return completa(new THREE.Color(viva), new THREE.Color(outra), 0.4);
}

function completa(viva: THREE.Color, outra: THREE.Color, brilho: number): Paleta {
  viva.getHSL(hsl);
  const { h, s } = hsl;
  return { viva, outra, tom: cor(h, Math.min(0.55, s * 0.6), 0.28), funda: cor(h, Math.min(0.6, s * 0.7), 0.05), clara: cor(h, Math.min(0.5, s * 0.5), 0.82), brilho };
}

/** Tira as cores da capa. Capas cinza viram uma paleta fria e discreta, sem inventar um matiz berrante. */
export function paletaDaImagem(img: CanvasImageSource): Paleta {
  const N = 48;
  const c = document.createElement("canvas");
  c.width = c.height = N;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(img, 0, 0, N, N);
  let d: Uint8ClampedArray;
  try {
    d = g.getImageData(0, 0, N, N).data;
  } catch {
    return paletaDe("#d86f3c", "#3c8fd8");
  }
  const B = 24;
  const peso = new Float32Array(B), sat = new Float32Array(B), luz = new Float32Array(B);
  const t = new THREE.Color();
  let claro = 0, colorido = 0;
  for (let i = 0; i < d.length; i += 4) {
    t.setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255).getHSL(hsl);
    claro += hsl.l;
    const p = hsl.s ** 1.4 * (1 - Math.abs(hsl.l - 0.5) * 1.7);
    if (p <= 0.02) continue;
    colorido += p;
    const b = Math.floor(hsl.h * B) % B;
    peso[b] += p;
    sat[b] += p * hsl.s;
    luz[b] += p * hsl.l;
  }
  claro /= N * N;
  if (colorido / (N * N) < 0.018) return { ...completa(cor(0.6, 0.18, 0.62), cor(0.08, 0.22, 0.6), claro), brilho: claro };
  const q = Array.from({ length: B }, (_, b) => peso[b] + 0.5 * (peso[(b + 1) % B] + peso[(b + B - 1) % B]));
  const a = q.indexOf(Math.max(...q));
  let b = -1, nota = 0;
  for (let k = 0; k < B; k++) {
    const dist = Math.min((k - a + B) % B, (a - k + B) % B) / (B / 2);
    const n = q[k] * Math.min(1, dist * 2.4);
    if (n > nota) [nota, b] = [n, k];
  }
  const faz = (k: number) => cor((k + 0.5) / B, Math.min(0.95, Math.max(0.5, (sat[k] / (peso[k] || 1)) * 1.12)), Math.min(0.62, Math.max(0.46, luz[k] / (peso[k] || 1))));
  const viva = faz(a);
  const outra = nota > q[a] * 0.06 && b >= 0 ? faz(b) : cor((a + 0.5) / B + 0.46, 0.55, 0.55);
  return completa(viva, outra, claro);
}
