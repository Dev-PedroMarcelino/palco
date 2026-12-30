import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import type { Paleta } from "./paleta";
import type { Ritmo } from "./ritmo";
import { defineTexturas, type Nivel } from "./materiais";
import { rumo } from "./util";

export interface Faixa {
  id: number;
  titulo: string;
  artista: string;
  album: string;
  capa: HTMLCanvasElement;
  paleta: Paleta;
  /** Estilo musical, quando dá para descobrir. */
  genero?: string;
}

export interface Tom {
  exposicao: number;
  brilho: number;
  raio: number;
  corte: number;
  vinheta: number;
  grao: number;
  contraste: number;
  cor: number;
}

export interface Contexto {
  dt: number;
  t: number;
  ritmo: Ritmo;
  /** 0..1 do ponteiro na tela, para o leve deslocamento da câmera. */
  mouse: THREE.Vector2;
  posicao: number;
  duracao: number;
}

export interface Cena {
  readonly cena: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly tom: Tom;
  /** Prepara tudo. Só depois disso a cena aparece. */
  monta(r: THREE.WebGLRenderer, faixa: Faixa): Promise<void>;
  /** Troca de música: a cena faz a sua animação. */
  troca(f: Faixa, instantaneo?: boolean): void;
  opcoes(o: Record<string, unknown>): void;
  atualiza(c: Contexto): void;
  /** Antes do quadro: reflexos e afins. */
  antes?(r: THREE.WebGLRenderer): void;
  tamanho(l: number, a: number): void;
  descarta(): void;
}

const Final = {
  uniforms: {
    tDiffuse: { value: null }, uT: { value: 0 }, uVin: { value: 0.4 }, uGrao: { value: 0.03 }, uCon: { value: 1 }, uCor: { value: 1 }, uEsc: { value: 0 }, uAsp: { value: 1.6 }, uErro: { value: 0 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float uT, uVin, uGrao, uCon, uCor, uEsc, uAsp, uErro; varying vec2 vUv;
    float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    void main(){
      vec2 d = vUv - .5;
      float r2 = dot(d * vec2(uAsp * .72, 1.), d * vec2(uAsp * .72, 1.));
      vec2 ab = d * r2 * (.0055 + uErro * .02);
      vec3 c = vec3(texture2D(tDiffuse, vUv + ab).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - ab).b);
      float l = dot(c, vec3(.2126, .7152, .0722));
      c = max(mix(vec3(l), c, uCor), 0.);
      c = pow(c / .18 + 1e-5, vec3(uCon)) * .18;
      c *= 1. - uVin * smoothstep(.08, .95, r2 * 2.1);
      float g = h(gl_FragCoord.xy + fract(uT * 7.13) * 311.) - .5;
      c += c * g * uGrao * 3. + g * uGrao * .012;
      c *= 1. - uEsc;
      gl_FragColor = vec4(c, 1.);
    }`,
};

/** O desenhista: liga uma cena por vez à tela, com o acabamento de imagem. */
export class Motor {
  readonly r: THREE.WebGLRenderer;
  private comp: EffectComposer;
  private passe: RenderPass;
  private bloom: UnrealBloomPass;
  private fim: ShaderPass;
  private atual: Cena | null = null;
  private escuro = 1;
  private alvoEscuro = 1;
  nivel: Nivel;
  escala = 1;

  constructor(readonly tela: HTMLCanvasElement, nivel: Nivel = "alta") {
    this.nivel = nivel;
    this.r = new THREE.WebGLRenderer({ canvas: tela, antialias: false, powerPreference: "high-performance", stencil: false });
    this.r.toneMapping = THREE.AgXToneMapping;
    this.r.shadowMap.enabled = true;
    this.r.shadowMap.type = THREE.PCFShadowMap;
    this.r.info.autoReset = false;
    defineTexturas(nivel, this.r.capabilities.getMaxAnisotropy());
    const vazio = new THREE.Scene(), cam = new THREE.PerspectiveCamera();
    const alvo = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: nivel === "baixa" ? 2 : 4 });
    this.comp = new EffectComposer(this.r, alvo);
    this.passe = new RenderPass(vazio, cam);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.6, 1);
    this.fim = new ShaderPass(Final);
    this.comp.addPass(this.passe);
    this.comp.addPass(this.bloom);
    this.comp.addPass(this.fim);
    this.comp.addPass(new OutputPass());
    this.tamanho();
  }

  get cena() {
    return this.atual;
  }

  /** Apaga, troca e acende. */
  async usa(nova: Cena, faixa: Faixa) {
    this.alvoEscuro = 1;
    const espera = new Promise((ok) => setTimeout(ok, this.atual ? 420 : 0));
    await Promise.all([nova.monta(this.r, faixa), espera]);
    const velha = this.atual;
    this.atual = nova;
    this.passe.scene = nova.cena;
    this.passe.camera = nova.camera;
    this.tamanho();
    // compila antes de aparecer, para o primeiro quadro não engasgar
    await this.r.compileAsync(nova.cena, nova.camera).catch(() => {});
    velha?.descarta();
    this.alvoEscuro = 0;
  }

  tamanho() {
    const l = this.tela.clientWidth || innerWidth, a = this.tela.clientHeight || innerHeight;
    const px = Math.min(devicePixelRatio, this.nivel === "alta" ? 2 : this.nivel === "media" ? 1.35 : 1) * this.escala;
    this.r.setPixelRatio(px);
    this.r.setSize(l, a, false);
    this.comp.setPixelRatio(px);
    this.comp.setSize(l, a);
    this.fim.uniforms.uAsp.value = l / a;
    this.atual?.tamanho(l, a);
  }

  erro(v: number) {
    this.fim.uniforms.uErro.value = v;
  }

  quadro(c: Contexto) {
    const s = this.atual;
    this.escuro = rumo(this.escuro, this.alvoEscuro, this.alvoEscuro ? 9 : 3.2, c.dt);
    if (!s) return;
    this.r.info.reset();
    s.atualiza(c);
    s.antes?.(this.r);
    const u = this.fim.uniforms, t = s.tom;
    this.r.toneMappingExposure = t.exposicao;
    this.bloom.strength = t.brilho;
    this.bloom.radius = t.raio;
    this.bloom.threshold = t.corte;
    u.uT.value = c.t % 60;
    u.uVin.value = t.vinheta;
    u.uGrao.value = t.grao;
    u.uCon.value = t.contraste;
    u.uCor.value = t.cor;
    u.uEsc.value = this.escuro < 0.004 ? 0 : this.escuro;
    this.comp.render(c.dt);
  }
}

/** Reflexos do ambiente: um estúdio imaginário feito de painéis de luz. */
export function ambiente(r: THREE.WebGLRenderer, fundo: THREE.ColorRepresentation, paineis: { cor: THREE.ColorRepresentation; forca: number; pos: [number, number, number]; tam: [number, number] }[], borrao = 0.03) {
  const s = new THREE.Scene();
  const casca = new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.MeshBasicMaterial({ color: fundo, side: THREE.BackSide }));
  s.add(casca);
  for (const p of paineis) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(...p.tam), new THREE.MeshBasicMaterial({ color: new THREE.Color(p.cor).multiplyScalar(p.forca), side: THREE.DoubleSide }));
    m.position.set(...p.pos);
    m.lookAt(0, 0, 0);
    s.add(m);
  }
  const g = new THREE.PMREMGenerator(r);
  const antes = r.toneMapping;
  r.toneMapping = THREE.NoToneMapping;
  const t = g.fromScene(s, borrao, 0.1, 60);
  r.toneMapping = antes;
  g.dispose();
  s.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
  });
  return t;
}
