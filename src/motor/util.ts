import * as THREE from "three";

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const TAU = Math.PI * 2;
export const rad = (g: number) => (g * Math.PI) / 180;
export const lim = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mistura = (a: number, b: number, t: number) => a + (b - a) * t;
/** 0 antes de a, 1 depois de b, com entrada e saída macias. */
export const suave = (v: number, a = 0, b = 1) => {
  const t = lim((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** Aproxima no ritmo `k` por segundo, igual em qualquer taxa de quadros. */
export const rumo = (de: number, para: number, k: number, dt: number) => para + (de - para) * Math.exp(-k * dt);
export const frac = (v: number) => v - Math.floor(v);

/** Sorteio repetível. */
export function sorte(semente: number) {
  let s = semente >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function semente(texto: string) {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) h = Math.imul(h ^ texto.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Ruído suave de uma dimensão, em -1..1: serve para tremores e balanços que não se repetem. */
export function onda(t: number, s = 0) {
  return (Math.sin(t * 1.0 + s * 12.9) + Math.sin(t * 2.17 + s * 4.1) * 0.55 + Math.sin(t * 4.31 + s * 7.7) * 0.25) / 1.8;
}

export const RUIDO_GLSL = /* glsl */ `
float h13(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float h12(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float rd2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h12(i), h12(i+vec2(1,0)), f.x), mix(h12(i+vec2(0,1)), h12(i+vec2(1,1)), f.x), f.y); }
float fbm2(vec2 p){ float a=.5, r=0.; for(int i=0;i<4;i++){ r += a*rd2(p); p = p*2.03+17.1; a*=.5; } return r; }
float rd3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z); }
`;

export function descarta(raiz: THREE.Object3D) {
  raiz.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh || (o as THREE.Points).isPoints) {
      if (!m.geometry.userData.comum) m.geometry.dispose();
      for (const k of Array.isArray(m.material) ? m.material : [m.material]) if (!k.userData.comum) {
        // desenhos feitos na hora só para esta cena; os que vêm de arquivo ficam guardados para a próxima
        const u = (k as THREE.ShaderMaterial).uniforms, soltos = [(k as THREE.MeshBasicMaterial).map, ...(u ? Object.values(u).map((v) => v.value) : [])];
        for (const t of soltos) if (t instanceof THREE.CanvasTexture) t.dispose();
        k.dispose();
      }
    }
    (o as THREE.SkinnedMesh).skeleton?.dispose();
    if ((o as THREE.Light).isLight) (o as THREE.SpotLight).dispose?.();
  });
}
