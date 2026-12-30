import * as THREE from "three";

export type Nivel = "baixa" | "media" | "alta";

const guarda = new Map<string, Promise<THREE.Texture>>();
let limite = 4096;
let aniso = 8;

export function defineTexturas(nivel: Nivel, maxAniso: number) {
  limite = nivel === "alta" ? 4096 : nivel === "media" ? 2048 : 1024;
  aniso = Math.min(maxAniso, nivel === "baixa" ? 2 : 8);
}

/** Todas as texturas que ainda estão vindo: a cena só aparece quando terminam. */
export const esperando = new Set<Promise<unknown>>();

async function traz(url: string, cor: boolean) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  let b = await createImageBitmap(await r.blob(), { premultiplyAlpha: "none", colorSpaceConversion: "none" });
  if (b.width > limite) {
    const k = limite / b.width;
    const menor = await createImageBitmap(b, { resizeWidth: limite, resizeHeight: Math.round(b.height * k), resizeQuality: "high", premultiplyAlpha: "none" });
    b.close();
    b = menor;
  }
  const t = new THREE.Texture(b);
  t.flipY = false;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = cor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}

export function textura(nome: string, canal: "cor" | "normal" | "orm") {
  const url = `texturas/${nome}_${canal}.webp`;
  let p = guarda.get(url);
  if (!p) {
    p = traz(url, canal === "cor");
    guarda.set(url, p);
    esperando.add(p);
    p.finally(() => esperando.delete(p!)).catch(() => {});
  }
  return p;
}

/** Põe cor, relevo e ORM num material, conforme chegam. */
export function veste<M extends THREE.MeshStandardMaterial>(m: M, nome: string, o: { rep?: number; relevo?: number; cor?: boolean; orm?: boolean } = {}) {
  const { rep = 1, relevo = 1, cor = true, orm = true } = o;
  const usa = (p: Promise<THREE.Texture>, f: (t: THREE.Texture) => void) =>
    void p.then((t) => {
      if (rep !== 1) {
        t = t.clone();
        t.repeat.set(rep, rep);
        t.needsUpdate = true;
      }
      f(t);
      m.needsUpdate = true;
    });
  if (cor) usa(textura(nome, "cor"), (t) => (m.map = t));
  usa(textura(nome, "normal"), (t) => {
    m.normalMap = t;
    m.normalScale.set(relevo, relevo);
  });
  if (orm)
    usa(textura(nome, "orm"), (t) => {
      m.roughnessMap = m.metalnessMap = m.aoMap = t;
      m.roughness = m.roughness || 1;
      m.metalness = 1;
    });
  return m;
}

/** Atlas assado de um personagem. */
export function atlas(nome: string, o: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  return veste(new THREE.MeshStandardMaterial({ roughness: 1, ...o }), nome);
}

type P = THREE.MeshPhysicalMaterialParameters;
interface Receita extends P {
  tex?: string;
  rep?: number;
  relevo?: number;
  orm?: boolean;
  fisico?: boolean;
}

const R: Record<string, Receita> = {
  laca: { color: "#8f1014", roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.05, fisico: true },
  madeira_clara: { color: "#e2b176", tex: "nogueira", relevo: 0.5, roughness: 0.62, orm: false },
  madeira_escura: { color: "#6b4026", tex: "nogueira", relevo: 0.6, roughness: 0.5, orm: false },
  nogueira: { color: "#d9a878", tex: "nogueira", relevo: 0.55, roughness: 0.42, orm: false },
  tabuas: { color: "#cfa57a", tex: "tabuas" },
  ebano: { color: "#120d0b", roughness: 0.42 },
  cromo: { color: "#d3d7dc", metalness: 1, roughness: 0.16 },
  aluminio: { color: "#c3c6ca", metalness: 1, roughness: 0.33 },
  latao: { color: "#c89a4c", metalness: 1, roughness: 0.28 },
  bronze: { color: "#a97a3b", metalness: 1, roughness: 0.36 },
  cobre: { color: "#c0704a", metalness: 1, roughness: 0.35 },
  ferro: { color: "#6a6462", tex: "metal", metalness: 1, roughness: 1 },
  corda: { color: "#d8d4cb", metalness: 1, roughness: 0.3 },
  corda_cru: { color: "#c9ae7e", roughness: 0.9 },
  madreperola: { color: "#e9e6de", roughness: 0.2, iridescence: 1, iridescenceIOR: 1.6, iridescenceThicknessMinimum: 180, iridescenceThicknessMaximum: 520, fisico: true },
  preto: { color: "#0d0d10", roughness: 0.46 },
  grafite: { color: "#232428", roughness: 0.42, metalness: 0.5 },
  branco: { color: "#dcd8cf", roughness: 0.55 },
  borracha: { color: "#101011", roughness: 0.92 },
  pele_tambor: { color: "#e9e1d0", roughness: 0.58 },
  couro: { color: "#ffffff", tex: "couro" },
  tecido: { color: "#2a2a2e", tex: "tecido" },
  tela: { color: "#4a4a50", tex: "tecido" },
  led: { color: "#000000", emissive: "#ff5a2a", emissiveIntensity: 6 },
  led_verm: { color: "#200", emissive: "#ff2a18", emissiveIntensity: 3 },
  led_verde: { color: "#020", emissive: "#35ff7a", emissiveIntensity: 2 },
  led_quente: { color: "#210", emissive: "#ff9a4a", emissiveIntensity: 9 },
  pedra: { color: "#cfc9c4", tex: "pedra", relevo: 1.3 },
  rocha: { color: "#b9b4ae", tex: "rocha", relevo: 1.3 },
  casca: { color: "#b7a898", tex: "casca", relevo: 1.5 },
  lente: { color: "#111", emissive: "#ffffff", emissiveIntensity: 4 },
  cera: { color: "#e9dcc0", roughness: 0.42, emissive: "#ff8a3a", emissiveIntensity: 0.12 },
  cetim: { color: "#6d0f1e", roughness: 0.42, sheen: 1, sheenColor: new THREE.Color("#ff5a6e"), sheenRoughness: 0.4, fisico: true },
  cartucho: { color: "#c9462c", roughness: 0.35 },
  tweeter: { color: "#26262a", roughness: 0.3, metalness: 0.6 },
  louca: { color: "#dfd6c4", roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.15, fisico: true },
  cafe: { color: "#150a04", roughness: 0.08 },
  cone: { color: "#1d1d20", roughness: 0.72 },
  feltro_mat: { color: "#26262b", roughness: 1 },
  pintado: { color: "#e8e0d0", roughness: 0.5 },
  papel: { color: "#e2d6bc", roughness: 0.95 },
  livro_0: { color: "#7a2f28", roughness: 0.75 },
  livro_1: { color: "#28474a", roughness: 0.75 },
  livro_2: { color: "#b98a43", roughness: 0.75 },
  livro_3: { color: "#3a3547", roughness: 0.75 },
  abajur: { color: "#e8c9a0", roughness: 0.55, emissive: "#ff9a48", emissiveIntensity: 1.4, side: THREE.DoubleSide },
  lampada: { color: "#000", emissive: "#ffcf94", emissiveIntensity: 12 },
  barro: { color: "#b8623e", tex: "reboco", relevo: 0.7, roughness: 0.95, orm: false },
  terra: { color: "#2c1b12", roughness: 1 },
  vidro: { color: "#ffffff", roughness: 0.05, transparent: true, opacity: 0.22, depthWrite: false },
};

/** Materiais por nome, um jogo por cena, para cada uma mudar as cores sem mexer nas outras. */
export class Materiais {
  private m = new Map<string, THREE.MeshStandardMaterial>();

  get<T extends THREE.MeshStandardMaterial = THREE.MeshPhysicalMaterial>(nome: string): T {
    let m = this.m.get(nome);
    if (!m) {
      const { tex, rep, relevo, orm, fisico, ...p } = R[nome] ?? { color: "#f0f" };
      if (!R[nome]) console.warn("material sem receita:", nome);
      m = fisico ? new THREE.MeshPhysicalMaterial(p) : new THREE.MeshStandardMaterial(p);
      m.name = nome;
      m.vertexColors = true;
      if (tex) veste(m, tex, { rep, relevo, orm });
      this.m.set(nome, m);
    }
    return m as T;
  }

  novo(nome: string, m: THREE.MeshStandardMaterial) {
    m.name = nome;
    this.m.set(nome, m);
    return m;
  }

  descarta() {
    for (const m of this.m.values()) m.dispose();
    this.m.clear();
  }
}
