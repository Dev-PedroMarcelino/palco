import * as THREE from "three";
import { sorte, TAU } from "./util";

export const LADO = 640;

/** Desenha a imagem recortada em quadrado, no tamanho que as cenas usam. */
export function quadrada(img: CanvasImageSource & { width: number; height: number }) {
  const c = document.createElement("canvas");
  c.width = c.height = LADO;
  const g = c.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  const l = Math.min(img.width, img.height);
  g.drawImage(img, (img.width - l) / 2, (img.height - l) / 2, l, l, 0, 0, LADO, LADO);
  return c;
}

export function textura(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

export function carrega(url: string): Promise<HTMLCanvasElement> {
  return new Promise((ok, erro) => {
    const i = new Image();
    i.crossOrigin = "anonymous";
    i.onload = () => ok(quadrada(i));
    i.onerror = () => erro(new Error("capa não carregou"));
    i.src = url;
  });
}

/** Capa inventada, para quando a música não traz uma (e para o modo de demonstração). */
export function inventada(id: number, titulo: string, artista: string) {
  const c = document.createElement("canvas");
  c.width = c.height = LADO;
  const g = c.getContext("2d")!, r = sorte(id), L = LADO;
  const h = Math.floor(r() * 360), h2 = (h + 40 + r() * 150) % 360, tipo = Math.floor(r() * 6);
  const fundo = g.createLinearGradient(0, 0, L * (r() - 0.2), L);
  fundo.addColorStop(0, `hsl(${h} 62% ${24 + r() * 18}%)`);
  fundo.addColorStop(1, `hsl(${h2} 58% ${10 + r() * 14}%)`);
  g.fillStyle = fundo;
  g.fillRect(0, 0, L, L);
  const claro = `hsl(${h2} 78% 66%)`, vivo = `hsl(${(h + 180) % 360} 82% 60%)`;
  if (tipo === 0) {
    // sol em faixas
    g.fillStyle = claro;
    for (let i = 0; i < 11; i++) {
      g.save();
      g.beginPath();
      g.arc(L / 2, L * 0.46, L * 0.31, 0, TAU);
      g.clip();
      g.fillRect(0, L * (0.15 + i * 0.057), L, L * 0.057 * (1 - i * 0.075));
      g.restore();
    }
    g.fillStyle = "rgba(0,0,0,.55)";
    g.beginPath();
    g.moveTo(0, L * 0.8);
    for (let x = 0; x <= L; x += 20) g.lineTo(x, L * (0.74 - 0.09 * Math.abs(Math.sin(x * 0.011 + r() * 0.12 + id))));
    g.lineTo(L, L);
    g.lineTo(0, L);
    g.fill();
  } else if (tipo === 1) {
    for (let i = 26; i > 0; i--) {
      g.strokeStyle = i % 3 ? claro : vivo;
      g.globalAlpha = 0.25 + 0.65 * (1 - i / 26);
      g.lineWidth = 5;
      g.beginPath();
      for (let a = 0; a <= TAU + 0.05; a += 0.05) {
        const q = i * 11 * (1 + 0.16 * Math.sin(a * 3 + i * 0.18 + id) + 0.07 * Math.sin(a * 7 - i * 0.2));
        g.lineTo(L / 2 + Math.cos(a) * q, L / 2 + Math.sin(a) * q);
      }
      g.stroke();
    }
    g.globalAlpha = 1;
  } else if (tipo === 2) {
    const n = 5;
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const s = L / n;
        g.fillStyle = [claro, vivo, `hsl(${h} 60% 18%)`, `hsl(${h} 70% 52%)`][Math.floor(r() * 4)];
        g.beginPath();
        const k = Math.floor(r() * 4);
        g.moveTo((x + (k % 2)) * s, (y + (k >> 1)) * s);
        g.arc((x + (k % 2)) * s, (y + (k >> 1)) * s, s, (TAU / 4) * [0, 1, 3, 2][k], (TAU / 4) * ([0, 1, 3, 2][k] + 1));
        g.fill();
      }
  } else if (tipo === 3) {
    for (let i = 0; i < 90; i++) {
      g.fillStyle = `hsla(${h2 + r() * 60} 90% ${60 + r() * 30}% / ${0.25 + r() * 0.7})`;
      g.beginPath();
      g.arc(r() * L, r() * L, 0.8 + r() * r() * 5, 0, TAU);
      g.fill();
    }
    const p = g.createRadialGradient(L * 0.42, L * 0.38, 10, L * 0.5, L * 0.48, L * 0.27);
    p.addColorStop(0, claro);
    p.addColorStop(1, `hsl(${h} 70% 16%)`);
    g.fillStyle = p;
    g.beginPath();
    g.arc(L / 2, L * 0.48, L * 0.25, 0, TAU);
    g.fill();
    g.strokeStyle = vivo;
    g.lineWidth = 9;
    g.beginPath();
    g.ellipse(L / 2, L * 0.48, L * 0.41, L * 0.09, -0.35, 0, TAU);
    g.stroke();
  } else if (tipo === 4) {
    for (let i = 0; i < 34; i++) {
      const a = 0.2 + 0.75 * Math.abs(Math.sin(i * 0.55 + id) * Math.cos(i * 0.21));
      g.fillStyle = i % 5 === 2 ? vivo : claro;
      g.fillRect(L * 0.1 + (i * L * 0.8) / 34, L * (0.48 - a * 0.3), L * 0.012, L * 0.6 * a);
    }
  } else {
    g.fillStyle = vivo;
    for (let i = 0; i < 9; i++) {
      g.save();
      g.translate(L / 2, L * 0.47);
      g.rotate((i / 9) * TAU);
      g.globalAlpha = 0.82;
      g.fillStyle = i % 2 ? claro : vivo;
      g.beginPath();
      g.ellipse(0, -L * 0.17, L * 0.07, L * 0.17, 0, 0, TAU);
      g.fill();
      g.restore();
    }
    g.fillStyle = `hsl(${h} 60% 14%)`;
    g.beginPath();
    g.arc(L / 2, L * 0.47, L * 0.065, 0, TAU);
    g.fill();
  }
  g.fillStyle = "rgba(255,255,255,.93)";
  g.font = `600 ${L * 0.052}px "Instrument Sans Variable", sans-serif`;
  g.fillText(titulo.slice(0, 30), L * 0.06, L * 0.925, L * 0.88);
  g.globalAlpha = 0.7;
  g.font = `400 ${L * 0.034}px "Instrument Sans Variable", sans-serif`;
  g.fillText(artista.slice(0, 40), L * 0.06, L * 0.965, L * 0.88);
  g.globalAlpha = 1;
  return c;
}
