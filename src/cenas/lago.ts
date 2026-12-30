import * as THREE from "three";
import { textura } from "../motor/capa";
import { dobra, doisOssos, fim, meio, osso } from "../motor/juntas";
import { atlas, esperando, Materiais, veste } from "../motor/materiais";
import { abre, Boneco, movel, peca, varias } from "../motor/modelos";
import { ambiente, type Cena, type Contexto, type Faixa } from "../motor/palco";
import { paletaDe, type Paleta } from "../motor/paleta";
import { Espelho, SEM_REFLEXO, SO_REFLEXO } from "../motor/reflexo";
import { descarta, frac, lim, mistura, onda, rumo, sorte, suave, TAU, V } from "../motor/util";
import { folhagem, Fumaca, Pontos } from "./efeitos";
import { aguaMat, altura, ANEIS, ceu, HORAS, luaCapa, margem, mata, terreno, type Clima, type Hora } from "./lago_mundo";

const DURA = 5.2, SOLTA = 1.02, CAI = 1.62; // intervalo entre músicas: o sapo joga a pedra, ela cai, a água acalma
const POCO = V(0.02, 0, -0.55);

const M = (x: number, y: number, z: number, ry = 0, s = 1, rx = 0, rz = 0) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, "YXZ")), V(s, s, s));

function olhoSapo() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const g = c.getContext("2d")!, r = sorte(3);
  g.fillStyle = "#d8932a";
  g.fillRect(0, 0, 512, 256);
  // a pupila fica no meio do lado que olha para a frente (u = 0,25 na esfera do three)
  const cx = 128, cy = 128;
  const d = g.createRadialGradient(cx, cy, 6, cx, cy, 62);
  d.addColorStop(0, "#5a2406");
  d.addColorStop(0.35, "#c96a10");
  d.addColorStop(0.75, "#f2b53a");
  d.addColorStop(1, "#7a4a10");
  g.fillStyle = "#3a2208";
  g.beginPath();
  g.arc(cx, cy, 66, 0, TAU);
  g.fill();
  g.fillStyle = d;
  g.beginPath();
  g.arc(cx, cy, 60, 0, TAU);
  g.fill();
  for (let i = 0; i < 150; i++) {
    const a = r() * TAU, r0 = 18 + r() * 14, r1 = 40 + r() * 20;
    g.strokeStyle = r() < 0.5 ? "rgba(255,220,120,.28)" : "rgba(70,25,0,.30)";
    g.lineWidth = 0.8 + r();
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    g.lineTo(cx + Math.cos(a + 0.06) * r1, cy + Math.sin(a + 0.06) * r1);
    g.stroke();
  }
  g.fillStyle = "#050302";
  g.beginPath();
  g.ellipse(cx, cy, 32, 19, 0, 0, TAU);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

class Chuva {
  readonly o: THREE.LineSegments;
  readonly u = { uT: { value: 0 }, uF: { value: 0 }, uCor: { value: new THREE.Color("#9ab") } };
  constructor(n = 900) {
    const r = sorte(12), p = new Float32Array(n * 6), e = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const x = (r() - 0.5) * 7, z = -7 + r() * 9.4, y = r() * 4;
      p.set([x, y, z, x, y, z], i * 6);
      const s = r();
      e.set([0, s, 1, s], i * 4);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    g.setAttribute("dado", new THREE.BufferAttribute(e, 2));
    this.o = new THREE.LineSegments(g, new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec2 dado; uniform float uT; varying float vA; void main(){ vec3 p = position; p.y = mod(p.y - uT * (5.2 + dado.y * 1.6), 4.); p += vec3(.025, .15, 0.) * dado.x; vA = .25 + .75 * dado.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
      fragmentShader: `uniform float uF; uniform vec3 uCor; varying float vA; void main(){ gl_FragColor = vec4(uCor * vA * uF, 1.); }`,
    }));
    this.o.frustumCulled = false;
    this.o.layers.set(SEM_REFLEXO);
  }
}

/** Gotas que sobem quando a pedra cai. */
class Espirro {
  readonly o: THREE.Points;
  readonly u = { uD: { value: -1 }, uCor: { value: new THREE.Color("#cfe6f2") } };
  constructor() {
    const n = 90, r = sorte(6), v = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = r() * TAU, k = 0.12 + r() * 0.5, h = 0.8 + r() * 1.5;
      v.set([Math.cos(a) * k, h * (1 - k * 0.6), Math.sin(a) * k], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(v, 3));
    this.o = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false,
      vertexShader: `uniform float uD; varying float vA; void main(){ vec3 p = position * uD; p.y -= 2.6 * uD * uD; vA = step(0., p.y) * step(0., uD); vec4 v = modelViewMatrix * vec4(p, 1.); gl_PointSize = (7. + 9. * fract(position.x * 91.)) / -v.z * 3.; gl_Position = projectionMatrix * v; }`,
      fragmentShader: `uniform vec3 uCor; varying float vA; void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = smoothstep(1., .5, d) * vA; if (a < .01) discard; float l = smoothstep(.7, .0, length(gl_PointCoord - vec2(.36, .32))); gl_FragColor = vec4(uCor * (.35 + l * 1.3), a * .85); }`,
    }));
    this.o.position.copy(POCO);
    this.o.frustumCulled = false;
  }
}

class Asa {
  readonly cima = new THREE.Group();
  readonly baixo = new THREE.Group();
  readonly ancora = new THREE.Object3D();
  readonly macete = new THREE.Group();
  private mao = V();
  private pronta = false;
  constructor(readonly s: 1 | -1, couro: THREE.Material, pena: THREE.Material, mats: Materiais) {
    const d = s > 0 ? "" : "_d";
    this.cima.add(peca("garca", "asa_cima", couro), peca("garca", "penas_cima" + d, pena));
    this.baixo.add(peca("garca", "asa_baixo", couro), peca("garca", "penas_baixo" + d, pena));
    this.macete.add(movel("instrumentos", "macete", mats));
    this.macete.scale.setScalar(0.78);
    this.ancora.position.set(s * 0.085, 0.63, 0.02);
  }
  /** `bate`: onde o macete encosta; `h`: quanto está erguido. */
  move(raiz: THREE.Object3D, bate: THREE.Vector3, h: number, dt: number, solto = 0) {
    const o = raiz.worldToLocal(this.ancora.getWorldPosition(V())), s = this.s;
    const alvo = bate.clone().add(V(s * 0.095, 0.062 + h * 0.12, -0.155 - h * 0.02)).lerp(V(s * 0.17, 0.42, 0.1), solto);
    if (!this.pronta) this.mao.copy(alvo);
    this.pronta = true;
    this.mao.lerp(alvo, 1 - Math.exp(-34 * dt));
    doisOssos(o, this.mao, 0.175, 0.236, V(s * 1, -0.1, -0.35));
    dobra.set(1, 0, 0);
    osso(this.cima, o, meio, dobra);
    osso(this.baixo, meio, fim, dobra);
    const cab = bate.clone().add(V(0, h * 0.2, -h * 0.05)).lerp(this.mao.clone().add(V(-s * 0.05, 0.05, 0.2)), solto);
    this.macete.position.copy(fim);
    this.macete.quaternion.setFromUnitVectors(V(0, 0, 1), cab.sub(fim).normalize());
  }
}

export class Lago implements Cena {
  readonly cena = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.05, 120);
  readonly tom = { exposicao: 1.05, brilho: 0.28, raio: 0.65, corte: 1.0, vinheta: 0.42, grao: 0.035, contraste: 1.05, cor: 1.12 };

  private r!: THREE.WebGLRenderer;
  private mats = new Materiais();
  private vento = { value: 0 };
  private forcaV = { value: 1 };
  private folha = folhagem(this.vento, this.forcaV);
  private ceu = ceu();
  private mata = mata();
  private espelho = new Espelho(0.5);
  private agua!: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private lua = luaCapa();
  private anel = 0;
  private sol = new THREE.DirectionalLight("#fff", 2);
  private frente = new THREE.DirectionalLight("#fff", 0.5);
  private hemi = new THREE.HemisphereLight("#fff", "#000", 0.6);
  private velas = [new THREE.PointLight("#ff9a4a", 1, 3.4, 2), new THREE.PointLight("#ff9a4a", 1, 3.4, 2)];
  private envs = new Map<Hora, THREE.WebGLRenderTarget>();
  private sapo!: Boneco;
  private matSapo = atlas("sapo");
  private matiz = { value: 0 };
  private palha!: THREE.Mesh;
  private palpebras: THREE.Object3D[] = [];
  private garca!: Boneco;
  private asas!: { e: Asa; d: Asa };
  private atabaque!: THREE.Group;
  private pedra!: THREE.Mesh;
  private gSapo = new THREE.Group();
  private gGarca = new THREE.Group();
  private vaga = [new Pontos(46, [-2.9, 2.9, 0.12, 1.5, -2.6, 1.6], 5), new Pontos(90, [-6, 6, 0.1, 2.0, -9, -2.6], 6)];
  private nevoa = new Fumaca([-6, 6, 0.06, 0.4, -9, -2.2], 22, [2.2, 4.4], 8);
  private chuva = new Chuva();
  private espirro = new Espirro();
  private lanternas = new THREE.Group();
  private matPapel = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });

  private faixa!: Faixa;
  private proxima: Faixa | null = null;
  private desde = 99;
  private tex: THREE.CanvasTexture | null = null;
  private pal: Paleta = paletaDe("#7fb0ff", "#ffb070");
  private viva = new THREE.Color("#7fb0ff");
  private outra = new THREE.Color("#ffb070");
  private op = { hora: "auto" as Hora | "auto", chuva: 0, vaga: 1, gas: 1, camera: "show", lanternas: true, forma: "quadrada", nevoa: 1 };
  private hora!: Hora;
  private z!: Clima;
  private mist = 1;
  private ultBat = -1;
  private pisca = 2;
  private larg = 1.78;
  private cab = V();
  private pescoco = V();

  async monta(r: THREE.WebGLRenderer, faixa: Faixa) {
    this.r = r;
    this.faixa = faixa;
    await abre("sapo", "garca", "plantas", "palco_natureza", "instrumentos", "sala");
    const { cena } = this;
    this.camera.layers.enable(SEM_REFLEXO);
    cena.add(this.ceu.o, this.mata.g);
    const chao = new THREE.Mesh(terreno(), veste(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), "chao", { relevo: 0.8 }));
    chao.receiveShadow = true;
    cena.add(chao);
    this.agua = new THREE.Mesh(new THREE.PlaneGeometry(26, 18).rotateX(-Math.PI / 2).translate(0, 0, -5), aguaMat(this.espelho.rt.texture, this.espelho.matriz));
    cena.add(this.agua);
    // a lua-capa mora só no reflexo
    const lua = this.lua.o;
    lua.layers.set(SO_REFLEXO);
    lua.renderOrder = -2;
    cena.add(lua);

    await this.plantas();
    this.musicos();
    this.luzes();
    this.boias();
    this.nevoa.grupo.children[0].layers.set(SEM_REFLEXO);
    this.vaga[0].u.uTam.value = 26;
    this.vaga[1].u.uTam.value = 34;
    for (const v of this.vaga) {
      v.u.uSobe.value = 0;
      v.u.uPisca.value = 1;
      cena.add(v.malha);
    }
    cena.add(this.nevoa.grupo, this.chuva.o, this.espirro.o);
    cena.fog = new THREE.FogExp2("#123", 0.04);

    this.tex = textura(faixa.capa);
    this.lua.u.uA.value = this.lua.u.uB.value = this.tex;
    this.pal = faixa.paleta;
    this.viva.copy(this.pal.viva);
    this.outra.copy(this.pal.outra);
    this.vaiHora();
    await Promise.all([...esperando]);
  }

  private async plantas() {
    const { cena, folha, mats } = this, s = sorte(19);
    const poe = (nome: string, l: THREE.Matrix4[], sombra = false, reflete = true) => {
      if (!l.length) return;
      const g = varias("plantas", nome, folha, l, { faz: sombra });
      if (!reflete) g.traverse((o) => o.layers.set(SEM_REFLEXO));
      cena.add(g);
    };
    /** Sorteia pontos em terra firme a uma certa distância da água. */
    const terra = (n: number, d0: number, d1: number, z0: number, z1: number, esc: [number, number], livre = true) => {
      const l: THREE.Matrix4[] = [];
      for (let t = 0; l.length < n && t < n * 40; t++) {
        const z = z0 + s() * (z1 - z0), lado = s() < 0.5 ? -1 : 1, x = lado * (margem(z) + d0 + s() * (d1 - d0));
        // não enterra os músicos no mato
        if (livre && ((Math.hypot(x + 1.22, z - 0.2) < 0.5) || (Math.hypot(x - 1.22, z - 0.12) < 0.46) || (Math.hypot(x - 1.05, z - 0.42) < 0.34))) continue;
        l.push(M(x, altura(x, z) - 0.012, z, s() * TAU, esc[0] + s() * (esc[1] - esc[0])));
      }
      return l;
    };
    poe("capim_a", terra(150, 0.02, 1.5, -2.6, 1.7, [0.6, 1.25]), false);
    poe("capim_a", terra(110, 0.05, 3, -5, 0.8, [0.8, 1.6]), false, false);
    poe("capim_b", terra(230, 0.0, 1.7, -2.6, 2.0, [0.6, 1.2]), false, false);
    poe("samambaia", [M(-2.05, 0.2, -0.5, 1, 1.3), M(-1.72, 0.17, 0.92, 2.2, 0.85), M(1.98, 0.2, -0.62, 0.4, 1.35), M(2.2, 0.22, 0.4, 3, 1.1), M(-2.35, 0.24, 0.4, 4, 1.2), M(1.72, 0.17, 0.98, 5, 0.8)], true);
    poe("cogumelos", [M(-0.92, 0.1, 0.72, 0.4, 1.0), M(-1.62, 0.16, 0.62, 2, 1.3), M(1.62, 0.16, 0.66, 1, 1.25), M(0.92, 0.09, 0.8, 4, 0.9), M(-1.95, 0.19, 0.12, 5, 1.5)], true);
    // taboas na beira, dos dois lados e ao fundo
    const ta: THREE.Matrix4[] = [], tb: THREE.Matrix4[] = [];
    for (const [x, z, e] of [[-1.42, -0.95, 1.05], [-1.78, -1.35, 1.25], [1.5, -1.0, 1.1], [1.92, -1.42, 1.25], [-1.2, -0.62, 0.72], [-2.6, -2.3, 1.3], [2.7, -2.4, 1.35]] as const) (s() < 0.6 ? ta : tb).push(M(x, altura(x, z) - 0.03, z, s() * TAU, e));
    for (let i = 0; i < 26; i++) {
      const z = -3 - s() * 5.5, x = (s() < 0.5 ? -1 : 1) * (margem(z) - 0.15 + s() * 0.7);
      (s() < 0.5 ? ta : tb).push(M(x, altura(x, z) - 0.04, z, s() * TAU, 1.0 + s() * 0.5));
    }
    poe("taboa_a", ta, true);
    poe("taboa_b", tb, true);
    // folhas na água, deixando o meio livre para a capa
    const na: THREE.Matrix4[] = [], nb: THREE.Matrix4[] = [], lo: THREE.Matrix4[] = [], lb: THREE.Matrix4[] = [], vi: THREE.Matrix4[] = [];
    for (let i = 0; i < 70; i++) {
      const z = -5.5 + s() * 7.1, w = margem(z), x = (s() < 0.5 ? -1 : 1) * (w - 0.1 - s() * Math.min(0.55, w * 0.34) - (z < -2 ? s() * 1.2 : 0));
      const e = 0.55 + s() * 0.6, m = M(x, 0.007 + s() * 0.004, z, s() * TAU, e);
      (i % 2 ? na : nb).push(m);
      if (i % 5 === 0) (i % 2 ? lo : lb).push(M(x + 0.05, 0.012, z + 0.04, s() * TAU, 0.95 + s() * 0.4));
    }
    for (const [x, z, e] of [[-1.75, -2.5, 0.9], [2.0, -3.0, 1.1], [-2.7, -3.9, 1.1], [1.25, -1.72, 0.62], [3.1, -4.6, 1.2]] as const) vi.push(M(x, 0.012, z, s() * TAU, e));
    for (const [n, l] of [["ninfeia_a", na], ["ninfeia_b", nb], ["lotus_a", lo], ["lotus_b", lb], ["vitoria", vi]] as const) poe(n, l, false);
    // árvores emoldurando: copa à esquerda, chorão à direita
    const pontas = async (n: string) => (await (await fetch(`modelos/${n}_pontas.json`)).json()) as number[][];
    const [pa, pb] = await Promise.all([pontas("arvore_a"), pontas("arvore_b")]);
    const A = M(-2.75, 0.12, -0.95, 0.5, 1.12), B = M(2.85, 0.12, -1.15, 2.5, 1.2), q = new THREE.Quaternion();
    cena.add(varias("palco_natureza", "arvore_a", mats, [A]), varias("palco_natureza", "arvore_b", mats, [B]));
    const ra: THREE.Matrix4[] = [], cb: THREE.Matrix4[] = [], gi = new THREE.Quaternion();
    pa.forEach(([x, y, z, dx, dy, dz], i) => {
      if (i % 2) return;
      q.setFromUnitVectors(V(0, 1, 0), V(dx, dz + 0.25, -dy).normalize()).multiply(gi.setFromAxisAngle(V(0, 1, 0), s() * TAU));
      ra.push(A.clone().multiply(new THREE.Matrix4().compose(V(x, z, -y), q, V(1, 1, 1).multiplyScalar(0.6 + s() * 0.45))));
    });
    pb.forEach(([x, y, z], i) => {
      if (i % 3) return;
      const p = V(x, z, -y).applyMatrix4(B);
      if (p.y < 1.0) return;
      cb.push(M(p.x, p.y, p.z, s() * TAU, 0.55 + s() * 0.5));
    });
    poe("ramo", ra, true, true);
    poe("chorao", cb, true, true);
    // pedras
    const ped: THREE.Matrix4[] = [M(-0.86, -0.02, 0.86, 1, 0.34), M(-0.92, -0.05, -0.42, 2, 0.5), M(0.84, -0.03, 0.88, 3, 0.4), M(0.98, -0.05, -0.55, 4, 0.52), M(-1.0, -0.02, 1.5, 5, 0.5), M(1.12, -0.02, 1.62, 0.6, 0.55)];
    for (let i = 0; i < 16; i++) {
      const z = -4 + s() * 5.6, x = (s() < 0.5 ? -1 : 1) * (margem(z) + (s() - 0.4) * 0.4);
      ped.push(M(x, altura(x, z), z, s() * TAU, 0.12 + s() * 0.26, s() * 0.5, s() * 0.5));
    }
    const mp = mats.get("rocha");
    mp.color.set("#8f968c");
    cena.add(varias("palco_natureza", "pedra_0", mats, ped.filter((_, i) => i % 2 === 0)), varias("palco_natureza", "pedra_1", mats, ped.filter((_, i) => i % 2 === 1)));
    // o assento do sapo
    cena.add(varias("palco_natureza", "pedra_2", mats, [new THREE.Matrix4().compose(V(-1.2, 0.02, 0.14), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.3, 0)), V(1.02, 0.96, 1.25))]));
  }

  private musicos() {
    const { cena, mats } = this;
    mats.get("pele_tambor").color.set("#d6c6a4");
    // ---- sapo ----
    this.matSapo.onBeforeCompile = (s) => {
      s.uniforms.uMz = this.matiz;
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uMz;").replace(
        "#include <map_fragment>",
        `#include <map_fragment>
         { vec3 k = vec3(.57735); float c = cos(uMz), n = sin(uMz); float ver = smoothstep(.0, .10, diffuseColor.g - max(diffuseColor.r * .82, diffuseColor.b));
           vec3 g = diffuseColor.rgb * c + cross(k, diffuseColor.rgb) * n + k * dot(k, diffuseColor.rgb) * (1. - c); diffuseColor.rgb = mix(diffuseColor.rgb, max(g, 0.), ver); }`,
      );
    };
    this.sapo = new Boneco("sapo", "sapo", "ossos_sapo", this.matSapo);
    const S = this.sapo.raiz;
    this.gSapo.add(S);
    this.gSapo.position.set(-1.2, 0.2, 0.2);
    this.gSapo.rotation.y = 0.42;
    this.gSapo.scale.setScalar(1.18);
    const vl = movel("instrumentos", "violao", mats);
    vl.position.set(-0.035, 0.225, 0.178);
    vl.rotation.z = (20 * Math.PI) / 180;
    vl.scale.setScalar(0.6);
    S.add(vl);
    S.updateMatrixWorld(true);
    this.sapo.pendura("peito", vl);
    this.palha = peca("sapo", "palha", atlas("sapo", { side: THREE.DoubleSide }));
    S.add(this.palha);
    this.sapo.pendura("cabeca", this.palha);
    const go = new THREE.SphereGeometry(0.0535, 40, 28), mo = new THREE.MeshPhysicalMaterial({ map: olhoSapo(), roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03 });
    const gp = new THREE.SphereGeometry(0.0558, 36, 18, 0, TAU, 0, Math.PI / 2), mp = new THREE.MeshStandardMaterial({ color: "#6f8f33", roughness: 0.55 });
    veste(mp, "pele", { cor: false, orm: false, relevo: 0.5 });
    mp.onBeforeCompile = this.matSapo.onBeforeCompile;
    for (const s of [1, -1]) {
      const g = new THREE.Group(), e = new THREE.Mesh(go, mo), p = new THREE.Mesh(gp, mp);
      e.rotation.y = 0; // u = 0,25 já olha para +z
      e.castShadow = p.castShadow = true;
      const eixo = new THREE.Group();
      eixo.add(p);
      g.add(e, eixo);
      g.position.set(s * 0.106, 0.542, 0.066);
      g.rotation.y = s * 0.3;
      S.add(g);
      this.sapo.pendura("cabeca", g);
      this.palpebras.push(eixo);
    }
    this.pedra = new THREE.Mesh(new THREE.SphereGeometry(0.02, 14, 10).scale(1, 0.7, 1.15), mats.get("rocha"));
    this.pedra.geometry.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(this.pedra.geometry.getAttribute("position").count * 3).fill(1), 3));
    this.pedra.castShadow = true;
    this.pedra.visible = false;
    cena.add(this.gSapo, this.pedra);

    // ---- garça ----
    const couro = atlas("garca"), pena = veste(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.42, roughness: 0.72 }), "pena", { orm: false, relevo: 0.7 });
    this.garca = new Boneco("garca", "garca", "ossos_garca", couro);
    const G = this.garca.raiz;
    this.gGarca.add(G);
    this.gGarca.position.set(1.34, 0.15, -0.04);
    this.gGarca.rotation.y = -0.98;
    this.gGarca.scale.setScalar(1.06);
    const bico = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36 });
    const cb = [new THREE.Color("#e3a13a"), new THREE.Color("#3a2a20")], k = new THREE.Color();
    for (const [n, os] of [["penas_corpo", "corpo"], ["penas_nuca", "cabeca"], ["bico_cima", "cabeca"], ["bico_baixo", "cabeca"]] as const) {
      const m = peca("garca", n, n.startsWith("bico") ? bico : pena);
      if (n.startsWith("bico")) {
        const p = m.geometry.getAttribute("position"), c = new Float32Array(p.count * 3);
        for (let i = 0; i < p.count; i++) {
          k.copy(cb[0]).lerp(cb[1], suave(p.getZ(i), 0.33, 0.46) * 0.85 + (n === "bico_cima" ? 0.12 : 0));
          c.set([k.r, k.g, k.b], i * 3);
        }
        m.geometry.setAttribute("color", new THREE.BufferAttribute(c, 3));
      }
      G.add(m);
      this.garca.pendura(os, m);
    }
    for (const s of [1, -1]) {
      const g = new THREE.Group();
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.0108, 20, 14), new THREE.MeshPhysicalMaterial({ color: "#f0c33a", roughness: 0.1, clearcoat: 1 }));
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.0068, 16, 12), new THREE.MeshPhysicalMaterial({ color: "#050505", roughness: 0.05, clearcoat: 1 }));
      p.position.set(s * 0.0056, 0, 0.0008);
      g.add(e, p);
      g.position.set(s * 0.034, 1.086, 0.188);
      G.add(g);
      this.garca.pendura("cabeca", g);
    }
    this.asas = { e: new Asa(1, couro, pena, mats), d: new Asa(-1, couro, pena, mats) };
    for (const a of [this.asas.e, this.asas.d]) {
      G.add(a.ancora);
      this.garca.pendura("corpo", a.ancora);
      this.gGarca.add(a.cima, a.baixo, a.macete);
    }
    this.atabaque = new THREE.Group();
    this.atabaque.add(movel("instrumentos", "atabaque", mats));
    this.atabaque.scale.setScalar(0.86);
    this.atabaque.position.set(0, -0.015, 0.36);
    this.gGarca.add(this.atabaque);
    cena.add(this.gGarca);
  }

  private luzes() {
    const { cena, sol, frente } = this;
    sol.castShadow = true;
    sol.shadow.mapSize.set(2048, 2048);
    const c = sol.shadow.camera;
    c.left = -3.4;
    c.right = 3.4;
    c.top = 3;
    c.bottom = -2.4;
    c.near = 1;
    c.far = 16;
    sol.shadow.bias = -0.0005;
    sol.shadow.normalBias = 0.014;
    sol.shadow.radius = 4;
    sol.target.position.set(0, 0.3, -0.3);
    frente.position.set(1.2, 2.2, 5);
    frente.target.position.set(0, 0.4, 0);
    this.velas[0].position.set(-0.72, 0.42, 0.72);
    this.velas[1].position.set(0.74, 0.42, 0.78);
    cena.add(sol, sol.target, frente, frente.target, this.hemi, ...this.velas);
  }

  /** Lanternas de papel que boiam no lago. */
  private boias() {
    const g = new THREE.CylinderGeometry(0.058, 0.048, 0.125, 6, 6, true).toNonIndexed(), p = g.getAttribute("position"), c = new Float32Array(p.count * 3);
    g.computeVertexNormals();
    for (let i = 0; i < p.count; i++) {
      const v = (p.getY(i) + 0.0625) / 0.125, f = 0.35 + 1.9 * Math.exp(-(((v - 0.28) / 0.34) ** 2));
      c.set([f * 1.5, f * 0.62, f * 0.2], i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(c, 3));
    const madeira = this.mats.get("madeira_escura");
    const branco = (n: number) => new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3);
    const base = new THREE.CylinderGeometry(0.075, 0.066, 0.016, 6), aro = new THREE.TorusGeometry(0.058, 0.004, 6, 6).rotateX(Math.PI / 2);
    base.setAttribute("color", branco(base.getAttribute("position").count));
    aro.setAttribute("color", branco(aro.getAttribute("position").count));
    for (const [x, z, e] of [[-0.62, -1.5, 1], [0.78, -2.1, 1], [-1.5, -3.4, 1.1], [1.7, -4.4, 1.1], [0.1, -5.6, 1.2], [-3, -6, 1.2], [3.2, -6.6, 1.2]] as const) {
      const l = new THREE.Group(), pa = new THREE.Mesh(g, this.matPapel), b = new THREE.Mesh(base, madeira), a1 = new THREE.Mesh(aro, madeira);
      pa.position.y = 0.075;
      a1.position.y = 0.137;
      b.position.y = 0.008;
      l.add(pa, b, a1);
      l.position.set(x, 0, z);
      l.scale.setScalar(e);
      l.userData = { x, z };
      this.lanternas.add(l);
    }
    this.lanternas.visible = this.op.lanternas;
    this.cena.add(this.lanternas);
  }

  private vaiHora() {
    const h = new Date().getHours();
    const n: Hora = this.op.hora !== "auto" ? this.op.hora : h >= 6 && h < 16 ? "manha" : h >= 16 && h < 19 ? "entardecer" : "noite";
    this.hora = n;
    const z = (this.z = HORAS[n]);
    let e = this.envs.get(n);
    if (!e) {
      e = ambiente(this.r, z.mata[0], [{ cor: z.horizonte, forca: 1.5, pos: [0, 2, -9], tam: [26, 6] }, { cor: z.topo, forca: 2.4, pos: [0, 10, 0], tam: [22, 22] }, { cor: z.brilho, forca: 5, pos: [z.astro[0] * 1.6, z.astro[1] * 1.6, z.astro[2] * 1.6], tam: [3, 3] }, { cor: "#ff9a4a", forca: 1.5 * z.quente, pos: [0, 0.6, 8], tam: [5, 1] }]);
      this.envs.set(n, e);
    }
    const { cena, sol } = this;
    cena.environment = e.texture;
    cena.environmentIntensity = 0.7;
    const u = this.ceu.u;
    u.uTopo.value.set(z.topo);
    u.uHor.value.set(z.horizonte);
    u.uBri.value.set(z.brilho);
    u.uAstro.value.set(...z.astro).normalize();
    u.uEst.value = z.estrelas;
    sol.position.set(...z.astro).normalize().multiplyScalar(8);
    sol.color.set(z.luz[0]);
    this.hemi.color.set(z.ceu[0]);
    this.hemi.groundColor.set(z.ceu[1]);
    this.agua.material.uniforms.uFundo.value.set(z.agua);
    this.agua.material.uniforms.uLuz.value.copy(sol.position).normalize();
    for (const m of this.mata.us) {
      m.uPe.value.set(z.mata[0]);
      m.uTopo.value.set(z.mata[1]);
    }
    (cena.fog as THREE.FogExp2).color.set(z.nevoa[0]);
    this.tom.exposicao = z.exposicao;
  }

  troca(f: Faixa, instantaneo = false) {
    if (instantaneo) {
      this.faixa = f;
      this.poeCapa(f);
      this.lua.u.uA.value = this.tex;
      this.viva.copy(this.pal.viva);
      this.outra.copy(this.pal.outra);
      return;
    }
    this.proxima = f;
    if (this.desde > DURA) this.desde = 0;
    else if (this.desde > CAI + 0.5) this.desde = 0.2;
  }

  private poeCapa(f: Faixa) {
    const velha = this.lua.u.uA.value as THREE.Texture | null;
    this.tex = textura(f.capa);
    this.lua.u.uB.value = this.tex;
    this.pal = this.fixa ?? f.paleta;
    if (velha && velha !== this.tex) setTimeout(() => velha.dispose(), 6000);
  }
  private fixa: Paleta | null = null;

  opcoes(o: Record<string, unknown>) {
    const p = this.op;
    if (typeof o.hora === "string") {
      p.hora = o.hora as Hora | "auto";
      if (this.agua) this.vaiHora();
    }
    for (const k of ["chuva", "vaga", "gas", "nevoa"] as const) if (typeof o[k] === "number") p[k] = o[k] as number;
    if (typeof o.camera === "string") p.camera = o.camera;
    if (typeof o.forma === "string") p.forma = o.forma;
    if (typeof o.lanternas === "boolean") {
      p.lanternas = o.lanternas;
      this.lanternas.visible = o.lanternas;
    }
    if (typeof o.sapo === "number") this.matiz.value = (o.sapo * Math.PI) / 180;
    if (typeof o.palha === "boolean") {
      this.temPalha = o.palha;
      if (this.palha) this.palha.visible = o.palha;
    }
    if ("paleta" in o) {
      this.fixa = (o.paleta as Paleta | null) ?? null;
      if (this.faixa) this.pal = this.fixa ?? this.faixa.paleta;
    }
    if (this.palha) this.palha.visible = this.temPalha;
  }
  private temPalha = false;

  private onda(x: number, z: number, t: number, f: number) {
    const a = this.agua.material.uniforms.uAnel.value as THREE.Vector4[];
    a[this.anel].set(x, z, t, f);
    this.anel = (this.anel + 1) % ANEIS;
  }

  atualiza({ dt, t, ritmo: r, mouse }: Contexto) {
    const antes = this.desde;
    this.desde += dt;
    const d = this.desde, em = d < DURA, gas = this.op.gas, v = r.vida * gas, T = r.tempo, e = lim(0.3 + r.energia) * v, z = this.z;
    const passou = (x: number) => antes < x && d >= x && em;
    this.vento.value = t;
    this.forcaV.value = 0.9 + this.op.chuva * 0.8 + e * 0.35;

    // ---- sapo ----
    const S = this.sapo, bat = 0.5 + 0.5 * Math.cos(T * TAU), meio2 = Math.sin((T / 2) * TAU);
    const joga = em ? suave(d, 0.05, 0.4) * suave(d, 2.3, 1.5) : 0, arma = em ? suave(d, 0.25, 0.72) * suave(d, SOLTA + 0.06, SOLTA - 0.14) : 0, lanca = em ? suave(d, SOLTA - 0.14, SOLTA + 0.05) * suave(d, 1.95, 1.3) : 0;
    const toca = 1 - joga;
    S.gira("bacia", 0, 0.04 * meio2 * e * toca, 0.035 * meio2 * e * toca);
    S.gira("peito", 0.02 * bat * e - 0.06 * arma + 0.1 * lanca, 0.05 * meio2 * e * toca + 0.28 * arma - 0.2 * lanca, 0.02 * onda(t * 0.5, 1));
    const olhaX = em ? (d < 2.6 ? 0.12 * lanca : -0.02) : 0;
    this.cab.set(rumo(this.cab.x, 0.05 * bat * e * toca + olhaX - 0.03, 9, dt), rumo(this.cab.y, em && d > 0.2 && d < 3.8 ? 0.24 : 0.16 * onda(t * 0.33, 4) + 0.08 * meio2 * e, 4, dt), rumo(this.cab.z, 0.11 * Math.sin((T / 4) * TAU) * e * toca, 7, dt));
    S.gira("cabeca", this.cab.x, this.cab.y, this.cab.z);
    S.incha("papo", 1 + (0.10 + 0.34 * r.medio) * v * (0.6 + 0.4 * Math.sin(t * 5.5)) * toca + 0.05 * Math.sin(t * 2.1));
    // batida nas cordas e troca de acorde
    const ata = Math.cos(T * 2 * TAU) * (0.05 + 0.09 * r.medio) * v * toca;
    S.gira("braco_d", -0.55 * arma - 0.35 * lanca, 0.25 * arma, -0.62 * arma - 0.3 * lanca);
    S.gira("ante_d", 0.25 * arma - 0.35 * lanca, -0.75 * lanca + 0.35 * arma, ata + 1.15 * arma + 0.35 * lanca);
    S.gira("mao_d", 0, 0, ata * 1.1 - 0.4 * lanca);
    const casa = Math.floor(T / 4), desl = ((Math.imul(casa + 5, 2654435761) >>> 11) % 100) / 100 - 0.5;
    this.acorde = rumo(this.acorde, desl, 8, dt);
    S.gira("ante_e", 0, 0, this.acorde * 0.1 * v);
    S.gira("mao_e", 0.05 * Math.sin(t * 13) * v * r.medio * toca, 0, -this.acorde * 0.16 * v);
    const pe = Math.max(0, Math.sin(T * TAU)) * 0.3 * v * toca;
    S.gira("pe_d", -pe, 0, 0);
    // olhos: meio fechados de gosto, piscadas, arregalados na hora de jogar
    this.pisca -= dt;
    if (this.pisca < -0.16) this.pisca = 2 + 3.5 * frac(Math.sin(t * 77.7) * 1e4);
    const fecha = this.pisca < 0 ? Math.sin((-this.pisca / 0.16) * Math.PI) : 0;
    this.sono = rumo(this.sono, em && d < 4.2 ? 0.05 : 0.30 + 0.24 * (1 - r.energia) * v + 0.12 * Math.sin((T / 8) * TAU) * v, 5, dt);
    const p = Math.max(this.sono, fecha);
    for (const l of this.palpebras) l.rotation.x = mistura(-0.62, 1.42, p);

    // ---- pedrinha ----
    if (em && d > 0.3 && d < CAI) {
      const mao = this.sapo.osso("mao_d").getWorldPosition(V());
      if (d < SOLTA) this.saida.copy(mao).add(V(0.02, 0.05, 0.03));
      const u = lim((d - SOLTA) / (CAI - SOLTA));
      this.pedra.visible = true;
      this.pedra.position.lerpVectors(this.saida, POCO, u).add(V(0, 4 * 0.42 * u * (1 - u), 0));
      this.pedra.rotation.set(t * 9, t * 7, 0);
    } else this.pedra.visible = false;
    if (passou(CAI)) {
      this.onda(POCO.x, POCO.z, t, 1.5);
      this.batida = t;
      if (this.proxima) {
        this.faixa = this.proxima;
        this.proxima = null;
        this.poeCapa(this.faixa);
      }
    }
    if (passou(CAI + 0.28)) this.onda(POCO.x, POCO.z, t, 1.0);
    if (passou(CAI + 0.62)) this.onda(POCO.x, POCO.z, t, 0.6);
    this.espirro.u.uD.value = em && d > CAI && d < CAI + 1 ? d - CAI : -1;

    // ---- a capa se desfaz e se refaz ----
    const lu = this.lua.u, some = em ? suave(d, CAI + 0.02, CAI + 0.85) : 0, vem = em ? suave(d, CAI + 1.1, DURA - 0.35) : 0;
    lu.uSome.value = d >= CAI ? some : 0;
    lu.uVem.value = vem;
    lu.uT.value = t;
    if (passou(DURA - 0.1)) {
      lu.uA.value = lu.uB.value;
      this.desde = 99;
      lu.uSome.value = lu.uVem.value = 0;
    }
    lu.uRedonda.value = rumo(lu.uRedonda.value, this.op.forma === "lua" ? 1 : 0, 5, dt);
    const claro = this.hora === "noite" ? 1.15 : this.hora === "entardecer" ? 1.35 : 1.7;
    lu.uF.value = claro * (0.95 + 0.14 * r.batida * v);
    lu.uBri.value.copy(this.pal.clara).lerp(this.viva, 0.35).multiplyScalar(1.1);

    // ---- garça ----
    const G = this.garca, tg = em ? suave(d, 0.2, 0.6) * suave(d, 4.5, 3.9) : 0;
    G.gira("corpo", 0.05 * bat * e, 0.05 * meio2 * e, 0.03 * meio2 * e);
    G.gira("pescoco_1", 0.10 * bat * e * (1 - tg), 0, 0.05 * meio2 * e);
    G.gira("pescoco_2", -0.08 * bat * e * (1 - tg), 0.05 * meio2 * e, 0);
    this.pescoco.set(rumo(this.pescoco.x, (0.16 * bat * e + 0.04) * (1 - tg) + (d > CAI - 0.2 ? 0.26 : -0.1) * tg, 10, dt), rumo(this.pescoco.y, tg * -0.42 + (1 - tg) * 0.2 * onda(t * 0.4, 9), 5, dt), rumo(this.pescoco.z, 0.09 * Math.sin((T / 4) * TAU + 1) * e, 8, dt));
    G.gira("cabeca", this.pescoco.x, this.pescoco.y, this.pescoco.z);
    this.gGarca.updateMatrixWorld(true);
    const yT = 0.478, fr = this.r2(T, r.energia);
    this.asas.e.move(this.gGarca, V(0.045, yT, 0.35), Math.sin(frac(fr[0]) * Math.PI) ** 0.8 * (0.35 + 0.65 * e) * v, dt, tg);
    this.asas.d.move(this.gGarca, V(-0.045, yT, 0.35), Math.sin(frac(fr[1]) * Math.PI) ** 0.8 * (0.35 + 0.65 * e) * v, dt, tg);
    this.atabaque.scale.setScalar(0.86 * (1 + 0.008 * r.batida * v));

    // ---- água ----
    const nb = Math.floor(T);
    if (nb !== this.ultBat) {
      this.ultBat = nb;
      if (v > 0.35 && !em) {
        this.onda(0.8, 0.28, t, 0.05 + 0.13 * r.grave * v);
        if (nb % 2 === 0) this.onda(-0.8, 0.34, t, 0.04 + 0.10 * r.medio * v);
      }
    }
    if (this.op.chuva < 0.05 && frac(t * 0.137) < dt * 0.137) this.onda(-2 + 4 * frac(Math.sin(t) * 991), -2.5 - 2 * frac(Math.cos(t) * 771), t, 0.25);
    const u = this.agua.material.uniforms;
    u.uT.value = t;
    const ag = em && d > CAI ? suave(d, CAI, CAI + 0.35) * suave(d, DURA - 0.1, CAI + 1.2) : 0;
    u.uAgita.value = ag * 1.6;
    u.uVento.value = 0.7 + 0.35 * e + this.op.chuva * 0.8;
    u.uChuva.value = this.op.chuva;

    // ---- luz e cor ----
    const kc = 1 - Math.exp(-1.4 * dt);
    this.viva.lerp(this.pal.viva, kc);
    this.outra.lerp(this.pal.outra, kc);
    this.sol.intensity = z.luz[1] * (1 - 0.35 * this.op.chuva);
    this.sol.color.set(z.luz[0]).lerp(this.pal.clara, 0.22);
    this.hemi.intensity = z.ceu[2];
    this.hemi.color.set(z.ceu[0]).lerp(this.viva, 0.16);
    this.frente.color.copy(this.pal.clara).lerp(this.viva, 0.3);
    this.frente.intensity = this.hora === "noite" ? 0.75 : 0.9;
    this.velas.forEach((l, i) => {
      l.color.set("#ff9444").lerp(i ? this.outra : this.viva, 0.18);
      l.intensity = 1.7 * z.quente * (0.9 + 0.12 * onda(t * 6, i * 5) + 0.25 * r.batida * v);
    });
    u.uCor.value.copy(this.viva);
    u.uLuzCor.value.copy(this.sol.color).multiplyScalar(0.5);
    u.uNev.value.set(z.nevoa[0]).lerp(this.viva, 0.1);
    this.mist = rumo(this.mist, this.op.nevoa * (1 + this.op.chuva * 0.4), 2, dt);
    u.uDens.value = z.nevoa[1] * 1.35 * this.mist;
    const fog = this.cena.fog as THREE.FogExp2;
    fog.color.copy(u.uNev.value);
    fog.density = z.nevoa[1] * this.mist;
    const cu = this.ceu.u;
    cu.uT.value = t;
    cu.uBri.value.set(z.brilho).lerp(this.viva, 0.25);
    cu.uHor.value.set(z.horizonte).lerp(this.viva, 0.13);
    cu.uFundo.value = 0.06 * r.batida * v;
    for (const m of this.mata.us) {
      m.uT.value = t;
      m.uTopo.value.set(z.mata[1]).lerp(this.viva, 0.13);
    }
    const nv = this.nevoa.u;
    nv.uT.value = t * 0.6;
    nv.uF.value = 0.34 * this.mist;
    nv.uCor.value.copy(u.uNev.value).lerp(this.pal.clara, 0.14);
    nv.uCor2.value.copy(nv.uCor.value).lerp(this.outra, 0.1);
    this.vaga.forEach((f, i) => {
      f.malha.visible = this.op.vaga > 0;
      f.u.uT.value = t;
      f.u.uCor.value.set("#d9f27a").lerp(i ? this.outra : this.viva, 0.42);
      f.u.uF.value = z.vaga * this.op.vaga * (1 - this.op.chuva * 0.8) * (0.9 + 0.9 * r.agudo * v + 0.5 * r.batida * v);
    });
    this.chuva.o.visible = this.op.chuva > 0.02;
    this.chuva.u.uT.value = t;
    this.chuva.u.uF.value = this.op.chuva * 0.22;
    this.chuva.u.uCor.value.copy(this.pal.clara);
    this.matPapel.color.set("#fff").lerp(this.pal.clara, 0.25).multiplyScalar((this.hora === "manha" ? 0.55 : 0.95) * (0.94 + 0.05 * onda(t * 5)));
    this.lanternas.children.forEach((l, i) => {
      const { x, z: lz } = l.userData as { x: number; z: number };
      l.position.set(x + 0.10 * onda(t * 0.13, i * 3), 0.004 * Math.sin(t * 1.3 + i) + 0.015 * ag, lz + 0.12 * onda(t * 0.11, i * 5 + 2));
      l.rotation.set(0.03 * Math.sin(t * 1.1 + i * 2) + 0.12 * ag * Math.sin(t * 7), t * 0.05 + i, 0.03 * Math.sin(t * 0.9 + i));
    });

    this.filma(dt, t, mouse);
  }
  private acorde = 0;
  private sono = 0.4;
  private saida = V();
  batida = 0;

  /** Levada do tambor: calma nas partes leves, dobrada quando a música cresce. */
  private r2(T: number, e: number) {
    return e > 0.5 ? [T, T + 0.5] : [T / 2, T / 2 + 0.5];
  }

  private filma(_dt: number, t: number, mouse: THREE.Vector2) {
    const k = this.op.camera === "fixa" ? 0 : 1, rec = Math.max(1, 1.6 / this.larg);
    this.camera.position.set(0.16 * onda(t * 0.11, 1) * k + mouse.x * 0.16, 0.92 + 0.05 * onda(t * 0.09, 2) * k - mouse.y * 0.06, 3.35 * rec + 0.10 * onda(t * 0.07, 3) * k);
    this.camera.lookAt(mouse.x * 0.05, 0.43, -0.4);
    // a capa acompanha a câmera, como a lua faz, para ficar sempre entre os dois músicos
    const c = this.camera.position, dist = 9, alt = Math.tan((12.6 * Math.PI) / 180) * dist - c.y;
    this.lua.o.position.set(c.x * 0.4 - 0.05, alt, c.z - dist);
    this.lua.o.scale.setScalar(2.16);
    this.lua.o.lookAt(c.x, -c.y, c.z);
  }

  antes(r: THREE.WebGLRenderer) {
    this.cena.updateMatrixWorld();
    this.espelho.desenha(r, this.cena, this.camera, this.agua);
  }

  tamanho(l: number, a: number) {
    this.larg = l / a;
    this.camera.aspect = this.larg;
    this.camera.updateProjectionMatrix();
    const k = Math.min(2, this.r?.getPixelRatio() ?? 1);
    this.espelho.tamanho(l * k, a * k);
  }

  descarta() {
    descarta(this.cena);
    this.mats.descarta();
    this.folha.dispose();
    this.espelho.descarta();
    this.tex?.dispose();
    for (const e of this.envs.values()) e.dispose();
  }
}
