import * as THREE from "three";
import { textura } from "../motor/capa";
import { esperando, Materiais, veste } from "../motor/materiais";
import { abre, movel, varias } from "../motor/modelos";
import { ambiente, type Cena, type Contexto, type Faixa } from "../motor/palco";
import { paletaDe, type Paleta } from "../motor/paleta";
import { descarta, lim, mistura, onda, rad, RUIDO_GLSL, rumo, sorte, suave, TAU, V } from "../motor/util";
import { folhagem, Pontos } from "./efeitos";
import { agarra, giroMao, Mao, materiaisMao, numero, pose, trilho, type Chave, type Pose } from "./maos";

/** A dança da troca, em segundos. */
const DURA = 8.4;
const LADO = 0.315, RAIO = 0.1505;
const DECK = V(0.13, 0, 0.03), PRATO = V(DECK.x - 0.045, 0.1318, DECK.z);
const PIVO = V(DECK.x + 0.165, 0.15, DECK.z - 0.115);
const APOIO = V(-0.345, 0, -0.06), VIRA = 0.24;

type Hora = "noite" | "entardecer" | "dia";
const HORAS: Record<Hora, { ceu: [string, string]; luz: [string, number]; hemi: [string, string, number]; acesas: number; lamp: number; exp: number }> = {
  noite: { ceu: ["#070b1e", "#28345e"], luz: ["#7f9be0", 0.55], hemi: ["#3d4a78", "#1c120c", 0.42], acesas: 1, lamp: 1, exp: 1.05 },
  entardecer: { ceu: ["#3a3566", "#f3935c"], luz: ["#ff9d62", 3.2], hemi: ["#8f7fa6", "#3a2216", 0.62], acesas: 0.5, lamp: 0.75, exp: 0.95 },
  dia: { ceu: ["#7fb2dd", "#e9f1f2"], luz: ["#fff2dc", 4.2], hemi: ["#c2d4e4", "#6a5240", 1.05], acesas: 0.0, lamp: 0.12, exp: 0.8 },
};

/** Ângulo do braço para a agulha cair a `r` metros do centro do disco. */
function anguloBraco(r: number) {
  const L = 0.2533, dx = PIVO.x - PRATO.x, dz = PRATO.z - PIVO.z, D = Math.hypot(dx, dz);
  const b = Math.acos(lim((L * L + D * D - r * r) / (2 * L * D), -1, 1));
  return Math.atan2(dx, dz) - b - rad(3.4);
}

/* ---------------- disco ---------------- */

function geoDisco() {
  // perfil: borda boleada, sulcos, área do selo rebaixada
  const perfil: [number, number][] = [[0.0036, -0.0008], [0.0036, 0.0008], [0.05, 0.0008], [0.0508, 0.0011], [0.0565, 0.0011], [0.0575, 0.0006], [0.1465, 0.0006], [0.1475, 0.0012], [0.1495, 0.0011], [RAIO, 0], [0.1495, -0.0011], [0.1465, -0.0008], [0.0036, -0.0008]];
  const n = 160, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * TAU;
    for (const [r, y] of perfil) {
      pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
      uv.push((i / n) * 6, r / RAIO);
    }
  }
  const m = perfil.length;
  for (let i = 0; i < n; i++) for (let k = 0; k < m - 1; k++) idx.push(i * m + k, i * m + k + 1, (i + 1) * m + k, i * m + k + 1, (i + 1) * m + k + 1, (i + 1) * m + k);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  const h = g.toNonIndexed();
  h.computeVertexNormals();
  return h;
}

/** Sulcos: brilho em arco e faixas lisas entre uma música e outra. */
function matDisco(cor: string) {
  const m = new THREE.MeshPhysicalMaterial({ color: cor, roughness: 0.34, metalness: 0, anisotropy: 0.92, clearcoat: 0.25, clearcoatRoughness: 0.22, side: THREE.DoubleSide });
  m.userData.leite = { value: 0 };
  m.userData.cor2 = { value: new THREE.Color("#fff") };
  m.onBeforeCompile = (s) => {
    s.uniforms.uLeite = m.userData.leite;
    s.uniforms.uCor2 = m.userData.cor2;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vLoc;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvLoc = position;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vLoc; uniform float uLeite; uniform vec3 uCor2; ${RUIDO_GLSL}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float rr = length(vLoc.xz); vec2 ml = vLoc.xz * 22.; float mar = fbm2(ml + fbm2(ml * 1.4) * 2.6); diffuseColor.rgb = mix(diffuseColor.rgb, uCor2, uLeite * smoothstep(.42, .62, mar));`)
      .replace("#include <roughnessmap_fragment>", `float roughnessFactor = roughness;
        float ban = 0.; ban = max(ban, smoothstep(.0011, .0004, abs(rr - .0745))); ban = max(ban, smoothstep(.0011, .0004, abs(rr - .0930))); ban = max(ban, smoothstep(.0011, .0004, abs(rr - .1105))); ban = max(ban, smoothstep(.0011, .0004, abs(rr - .1290))); ban = max(ban, step(.1452, rr)); ban = max(ban, step(rr, .0600));
        float fino = rd2(vec2(rr * 5200., 1.)) * .5 + rd2(vec2(rr * 900., 4.)) * .5; roughnessFactor = mix(.26 + .22 * fino, .13, ban);`)
      .replace("#include <lights_fragment_begin>", `material.anisotropy *= 1. - ban * .85;\n#include <lights_fragment_begin>`);
  };
  return m;
}

class Disco {
  readonly g = new THREE.Group();
  readonly selo = new THREE.MeshStandardMaterial({ roughness: 0.62 });
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material) {
    const d = new THREE.Mesh(geo, mat);
    d.castShadow = d.receiveShadow = true;
    const anel = new THREE.RingGeometry(0.0036, 0.0495, 72, 1).rotateX(-Math.PI / 2);
    for (const s of [1, -1]) {
      const l = new THREE.Mesh(anel, this.selo);
      l.position.y = s * 0.00102;
      if (s < 0) l.rotation.x = Math.PI;
      l.receiveShadow = true;
      this.g.add(l);
    }
    this.g.add(d);
  }
}

class Encarte {
  readonly g = new THREE.Group();
  readonly frente = new THREE.MeshPhysicalMaterial({ roughness: 0.46, clearcoat: 0.35, clearcoatRoughness: 0.3 });
  readonly verso = new THREE.MeshStandardMaterial({ roughness: 0.72 });
  constructor() {
    const papel = new THREE.MeshStandardMaterial({ color: "#cfc7b8", roughness: 0.9 }), fenda = new THREE.MeshStandardMaterial({ color: "#1a1613", roughness: 1 });
    const c = new THREE.Mesh(new THREE.BoxGeometry(LADO, LADO, 0.0042), [fenda, papel, papel, papel, this.frente, this.verso]);
    c.castShadow = c.receiveShadow = true;
    this.g.add(c);
  }
  capa(t: THREE.Texture, p: Paleta) {
    this.frente.map = t;
    this.frente.needsUpdate = true;
    this.verso.color.copy(p.tom).multiplyScalar(0.55);
  }
}

/* ---------------- lá fora ---------------- */

function cidade() {
  return new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uViva: { value: new THREE.Color() }, uOutra: { value: new THREE.Color() }, uAc: { value: 1 }, uChuva: { value: 0 }, uBat: { value: 0 }, uCam: { value: new THREE.Vector2() } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: /* glsl */ `uniform float uT, uAc, uChuva, uBat; uniform vec3 uA, uB, uViva, uOutra; uniform vec2 uCam; varying vec2 vUv; ${RUIDO_GLSL}
      vec3 rua(vec2 p, float det){ vec3 c = mix(uB, uA, smoothstep(.0, .95, p.y + .06 * fbm2(p * 3.)));
        for (float k = 0.; k < 3.; k++){ float n = 7. + k * 4.; vec2 q = vec2(p.x + uCam.x * (.05 + k * .03) + k * .37, p.y); float i = floor(q.x * n), f = fract(q.x * n); float h = (.50 - k * .13) * (.34 + .80 * h12(vec2(i, k * 7. + 1.))); float pr = smoothstep(.02, .06, f) * smoothstep(.98, .94, f) * smoothstep(h + .012, h - .012, q.y);
          vec3 pc = mix(uB * .55, uA * .22 + vec3(.004), .30 + k * .32) * (.75 + .4 * h12(vec2(i, k + 31.))); pc = mix(pc, pc * .62, (1. - uAc) * smoothstep(.40, .22, abs(fract(f * 6.) - .5)) * smoothstep(.36, .20, abs(fract(q.y * 52.) - .5))); float nj = 5. + floor(h12(vec2(i, k + 20.)) * 7.); vec2 j = vec2(f * nj, q.y * (46. + 34. * h12(vec2(i, k + 11.)))); vec2 ji = floor(j), jf = fract(j) - .5; float ac = step(.60 + .30 * h12(vec2(i, k + 4.)), h12(ji + i * 17. + k * 5.)) * smoothstep(.50, .10, abs(jf.x)) * smoothstep(.50, .08, abs(jf.y)) * (.35 + .65 * h12(ji * 3.1 + i)); vec3 jc = mix(vec3(1., .66, .30), mix(uViva, uOutra, h12(ji + 3.)), step(.72, h12(ji + i + 9.)) * .8);
          pc += mix(vec3(1., .66, .30) * .07, jc * ac * (.30 + .18 * k), det) * uAc; c = mix(c, pc, pr); }
        for (float i = 0.; i < 26.; i++){ float s = h12(vec2(i, 3.)), s2 = h12(vec2(i, 8.)); vec2 o = vec2(fract(s * 7.3 + uCam.x * .10 * (.6 + s2) + step(.7, s) * uT * .012 * (s2 - .5)), .02 + s2 * s2 * .55); float r = .016 + .030 * h12(vec2(i, 12.)); vec2 d = (p - o) * vec2(1., 1.13); float l = length(d);
          float b = smoothstep(r, r * .86, l) * (.55 + .45 * smoothstep(r * .5, r, l)); vec3 bc = s < .5 ? vec3(1., .58, .22) : (s < .78 ? uViva : uOutra); c += bc * b * uAc * .22 * (1. + uBat * .5 * step(.5, s2)); }
        return c; }
      void main(){ vec2 p = vUv; vec2 des = vec2(0.); float bri = 0., gota = 0.;
        if (uChuva > 0.) { for (float k = 0.; k < 2.; k++){ vec2 g = p * vec2(16. + k * 11., 9. + k * 7.); float col = floor(g.x); g.y += uT * (.35 + .5 * h12(vec2(col, k))) * (1. + k * .3) + h12(vec2(col, 5. + k)) * 9.; vec2 i = floor(g), f = fract(g) - .5; float s = h12(i + k * 31.); vec2 o = (vec2(s, h12(i + 7.)) - .5) * .5; vec2 d = (f - o) * vec2(1., .75); float l = length(d), r = .07 + .10 * s; float m = smoothstep(r, r * .3, l) * step(.45, s); des += d * m * -1.1; gota = max(gota, m); bri += m * smoothstep(.02, -.10, d.y + d.x) * .16; } des *= uChuva; }
        vec3 c = rua(clamp(p + des, 0., 1.), 1. - gota * uChuva); c *= 1. - .25 * gota * uChuva; c += bri * uChuva * (uB + .12); gl_FragColor = vec4(c, 1.); }`,
  });
}

/** Vapor do café. */
function vapor() {
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uCor: { value: new THREE.Color("#fff") } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; vec3 l = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0])); vec3 w = (modelMatrix * vec4(0., 0., 0., 1.)).xyz + l * position.x + vec3(0., position.y, 0.); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
    fragmentShader: `uniform float uT; uniform vec3 uCor; varying vec2 vUv; ${RUIDO_GLSL} void main(){ vec2 p = vUv; p.x += (rd2(vec2(p.y * 3. - uT * .35, 1.)) - .5) * .5 * p.y; float n = fbm2(vec2(p.x * 5., p.y * 3.4 - uT * .5)); float a = smoothstep(.36, .75, n) * smoothstep(.5, .1, abs(p.x - .5)) * smoothstep(0., .18, p.y) * smoothstep(1., .35, p.y); gl_FragColor = vec4(uCor * a * .22, 1.); }`,
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.17).translate(0, 0.085, 0), m);
}

export class Vitrola implements Cena {
  readonly cena = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.05, 30);
  readonly tom = { exposicao: 1, brilho: 0.24, raio: 0.6, corte: 1.1, vinheta: 0.45, grao: 0.035, contraste: 1.06, cor: 1.08 };

  private r!: THREE.WebGLRenderer;
  private mats = new Materiais();
  private vento = { value: 0 };
  private folha = folhagem(this.vento, { value: 0.35 });
  private prato!: THREE.Object3D;
  private braco!: THREE.Object3D;
  private cones: THREE.Object3D[] = [];
  private vinil = [matDisco("#0b0b0d"), matDisco("#0b0b0d")];
  private discos!: [Disco, Disco];
  private encartes = [new Encarte(), new Encarte()] as [Encarte, Encarte];
  private mm = materiaisMao();
  private me!: Mao;
  private md!: Mao;
  private cid = cidade();
  private vap = vapor();
  private po = new Pontos(60, [-0.8, 0.8, 0, 0.7, -0.35, 0.6], 23);
  private janela = new THREE.SpotLight("#88a", 1, 6, 0.75, 0.9, 1.2);
  private abajur = new THREE.SpotLight("#ffb070", 1, 3.2, 1.2, 0.9, 0.9);
  private brilhoAb = new THREE.PointLight("#ffa860", 0.3, 1.8, 2);
  private teto = new THREE.SpotLight("#ffd9b0", 1, 5, 0.6, 1, 1.4);
  private hemi = new THREE.HemisphereLight("#fff", "#000", 0.5);
  private envs = new Map<Hora, THREE.WebGLRenderTarget>();
  private paredeMat!: THREE.MeshStandardMaterial;
  private mesaMat!: THREE.MeshStandardMaterial;

  private faixa!: Faixa;
  private proxima: Faixa | null = null;
  private desde = 99;
  private tex: THREE.Texture | null = null;
  private pal: Paleta = paletaDe("#e0a050", "#5080e0");
  private fixa: Paleta | null = null;
  private viva = new THREE.Color("#e0a050");
  private outra = new THREE.Color("#5080e0");
  private op = { hora: "auto" as Hora | "auto", chuva: 0, luz: 1, vinil: "preto", camera: "show", maos: true, madeira: "#8d7a6c" };
  private hora!: Hora;
  private gira = 0;
  private vel = 0;
  private bAng = 0;
  private bAlt = 1;
  private larg = 1.78;
  private ritmoTroca = 1;

  async monta(r: THREE.WebGLRenderer, faixa: Faixa) {
    this.r = r;
    this.faixa = faixa;
    await abre("sala", "mao", "plantas");
    const { cena, mats } = this;
    mats.get("nogueira").color.set(this.op.madeira);
    mats.get("cromo").roughness = 0.24;
    mats.get("aluminio").color.set("#9a9da2");
    // mesa e parede
    const poe = (n: string, x: number, y: number, z: number, ry = 0, e = 1) => {
      const o = movel("sala", n, mats);
      o.position.set(x, y, z);
      o.rotation.y = ry;
      o.scale.setScalar(e);
      cena.add(o);
      return o;
    };
    const mesa = poe("mesa", 0, 0, 0);
    this.mesaMat = veste(new THREE.MeshStandardMaterial({ color: "#8d7a6c", vertexColors: true, roughness: 0.5 }), "nogueira", { rep: 2.4, relevo: 0.35, orm: false });
    mesa.traverse((o) => (o as THREE.Mesh).isMesh && ((o as THREE.Mesh).material = this.mesaMat));
    this.paredeMat = veste(new THREE.MeshStandardMaterial({ color: "#5d6a68" }), "reboco", { relevo: 0.8 });
    const gp = new THREE.PlaneGeometry(6, 3.4), uv = gp.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 7, uv.getY(i) * 4);
    const par = new THREE.Mesh(gp, this.paredeMat);
    par.position.set(0, 1.0, -0.475);
    par.receiveShadow = true;
    cena.add(par);
    poe("janela", 0.02, 0.13, -0.42);
    const vis = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.24), this.cid);
    vis.position.set(0.02, 0.13 + 0.62, -0.462);
    cena.add(vis);

    // aparelho
    poe("toca_discos", DECK.x, 0, DECK.z);
    this.prato = poe("prato", PRATO.x, 0, PRATO.z);
    this.braco = poe("braco", PIVO.x, PIVO.y, PIVO.z);
    this.braco.rotation.order = "YXZ";
    poe("suporte", APOIO.x, 0, APOIO.z, VIRA);
    for (const [x, z, ry] of [[-0.66, -0.25, 0.34], [0.56, -0.25, -0.3]] as const) {
      const c = poe("caixa_som", x, 0, z, ry), k = movel("sala", "cone_som", mats);
      k.position.set(0, 0.1, 0.1045);
      c.add(k);
      this.cones.push(k);
    }
    poe("luminaria", 0.285, 0, -0.315, 0.4);
    poe("caneca", 0.47, 0, 0.19, -0.7);
    this.vap.position.set(0.47, 0.08, 0.19);
    this.vap.renderOrder = 5;
    cena.add(this.vap);
    poe("escova", -0.2, 0, 0.27, 0.5);
    poe("fone", -0.6, 0.017, 0.17, 0.9, 0.86);
    poe("livros", -1.2, 0, -0.24, 0.05);
    poe("engradado", 1.02, 0, -0.16, -0.28);
    poe("vela_pote", 0.66, 0, 0.02);
    poe("vaso", -0.92, 0, -0.02, 0);
    const pl = varias("plantas", "monstera", this.folha, [new THREE.Matrix4().makeRotationY(0.8).setPosition(-0.92, 0.112, -0.02)]);
    cena.add(pl);
    // discos no caixote
    const cr = sorte(8);
    for (let i = 0; i < 17; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.31, 0.0045), new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(cr(), 0.35 + cr() * 0.3, 0.16 + cr() * 0.3), roughness: 0.6 }));
      const g = new THREE.Group();
      g.position.set(1.02, 0.17, -0.16);
      g.rotation.y = -0.28;
      m.position.set((cr() - 0.5) * 0.02, (cr() - 0.5) * 0.008, -0.11 + i * 0.0125);
      m.rotation.x = -0.12 - cr() * 0.05;
      m.castShadow = m.receiveShadow = true;
      g.add(m);
      cena.add(g);
    }

    const geo = geoDisco();
    this.discos = [new Disco(geo, this.vinil[0]), new Disco(geo, this.vinil[1])];
    cena.add(this.discos[0].g, this.discos[1].g, this.encartes[0].g, this.encartes[1].g);
    this.me = new Mao(-1, this.mm.pele, this.mm.manga);
    this.md = new Mao(1, this.mm.pele, this.mm.manga);
    this.mm.manga.color.set("#3d4a5c");
    cena.add(this.me.g, this.md.g);
    this.luzes();
    this.po.u.uTam.value = 3.2;
    this.po.u.uSobe.value = 0.008;
    this.po.u.uF.value = 0.35;
    cena.add(this.po.malha);

    this.tex = textura(faixa.capa);
    this.pal = this.fixa ?? faixa.paleta;
    this.viva.copy(this.pal.viva);
    this.outra.copy(this.pal.outra);
    this.encartes[0].capa(this.tex, this.pal);
    this.discos[0].selo.map = this.tex;
    this.pintaVinil(0);
    this.vaiHora();
    this.bAng = -anguloBraco(0.146);
    this.bAlt = 0;
    await Promise.all([...esperando]);
  }

  private luzes() {
    const { cena, janela, abajur, teto } = this;
    janela.position.set(-0.9, 1.5, -0.9);
    janela.target.position.set(0.05, 0, 0.15);
    abajur.position.set(0.285, 0.285, -0.315);
    abajur.target.position.set(0.24, 0, -0.1);
    this.brilhoAb.position.set(0.285, 0.4, -0.28);
    teto.position.set(-0.55, 1.75, 1.35);
    teto.target.position.set(0, 0.05, 0);
    for (const [l, n] of [[janela, 1024], [teto, 2048]] as const) {
      l.castShadow = true;
      l.shadow.mapSize.set(n, n);
      l.shadow.camera.near = 0.3;
      l.shadow.camera.far = 5;
      l.shadow.bias = -0.0003;
      l.shadow.normalBias = 0.003;
      l.shadow.radius = 5;
    }
    cena.add(janela, janela.target, abajur, abajur.target, teto, teto.target, this.brilhoAb, this.hemi);
  }

  private pintaVinil(i: number) {
    const m = this.vinil[i], t = this.op.vinil, p = this.pal;
    m.userData.leite.value = 0;
    if (t === "capa") m.color.copy(p.viva).multiplyScalar(0.55);
    else if (t === "marmore") {
      m.color.copy(p.funda).lerp(p.viva, 0.25);
      m.userData.leite.value = 1;
      m.userData.cor2.value.copy(p.outra).multiplyScalar(0.6);
    } else if (t === "vermelho") m.color.set("#7d0b10");
    else if (t === "branco") m.color.set("#cfc9bd");
    else m.color.set("#0b0b0d");
  }

  private vaiHora() {
    const h = new Date().getHours(), n: Hora = this.op.hora !== "auto" ? this.op.hora : h >= 6 && h < 16 ? "dia" : h >= 16 && h < 19 ? "entardecer" : "noite";
    this.hora = n;
    const z = HORAS[n];
    let e = this.envs.get(n);
    if (!e) {
      e = ambiente(this.r, n === "noite" ? "#120d0b" : n === "dia" ? "#6a625a" : "#2c1f1e", [
        { cor: z.ceu[1], forca: n === "noite" ? 1.4 : 2.6, pos: [0, 3.4, -8], tam: [6, 6] },
        { cor: "#ffb070", forca: 5 * z.lamp + 0.4, pos: [2.6, 3.2, -4.6], tam: [2.2, 1.6] },
        { cor: "#ffe2c0", forca: n === "noite" ? 1.6 : 2.2, pos: [-4, 8, 5], tam: [5, 3] },
        { cor: "#8fa8d8", forca: 0.7, pos: [7, 5, 4], tam: [2, 6] },
      ]);
      this.envs.set(n, e);
    }
    this.cena.environment = e.texture;
    this.cena.background = new THREE.Color("#0b0908");
    this.tom.exposicao = z.exp;
    this.hemi.groundColor.set(z.hemi[1]);
    this.hemi.intensity = z.hemi[2];
  }

  troca(f: Faixa, instantaneo = false) {
    if (instantaneo || !this.op.maos) {
      this.faixa = f;
      this.desde = 99;
      this.proxima = null;
      this.poeNova(f);
      this.vira();
      this.bAlt = 1;
      return;
    }
    if (this.desde > DURA) {
      this.desde = 0;
      this.faixa = f;
      this.poeNova(f);
    } else if (this.desde < 2.4) {
      // ainda não apareceu a nova: só muda a arte que vem
      this.faixa = f;
      this.poeNova(f);
    } else this.proxima = f;
  }

  private poeNova(f: Faixa) {
    const t = textura(f.capa);
    this.pal = this.fixa ?? f.paleta;
    this.encartes[1].capa(t, this.pal);
    this.discos[1].selo.map = t;
    this.discos[1].selo.needsUpdate = true;
    this.pintaVinil(1);
  }

  /** O novo vira o atual. */
  private vira() {
    const v = this.encartes[0].frente.map;
    this.encartes.reverse();
    this.discos.reverse();
    this.vinil.reverse();
    if (v && v !== this.encartes[0].frente.map) v.dispose();
  }

  opcoes(o: Record<string, unknown>) {
    const p = this.op;
    if (typeof o.hora === "string") {
      p.hora = o.hora as Hora | "auto";
      if (this.discos) this.vaiHora();
    }
    if (typeof o.chuva === "number") p.chuva = o.chuva;
    if (typeof o.luz === "number") p.luz = o.luz;
    if (typeof o.camera === "string") p.camera = o.camera;
    if (typeof o.maos === "boolean") p.maos = o.maos;
    if (typeof o.pressa === "number") this.ritmoTroca = o.pressa;
    if (typeof o.pele === "string") this.mm.pele.color.set(o.pele);
    if (typeof o.manga === "string") this.mm.manga.color.set(o.manga);
    if ("paleta" in o) {
      this.fixa = (o.paleta as Paleta | null) ?? null;
      if (this.faixa) this.pal = this.fixa ?? this.faixa.paleta;
    }
    if (typeof o.vinil === "string") p.vinil = o.vinil;
    if (typeof o.madeira === "string") {
      p.madeira = o.madeira;
      this.mats.get("nogueira").color.set(o.madeira);
      this.mesaMat?.color.set(o.madeira);
    }
    if (typeof o.parede === "string") this.parede = o.parede;
    this.paredeMat?.color.set(this.parede);
    if (this.discos) this.pintaVinil(0);
  }
  private parede = "#4f5d60";

  /* ---- onde cada coisa está em cada momento da troca ---- */

  private noApoio(): Pose {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rad(-14), VIRA, 0, "YXZ"));
    return { p: V(0, 0.171, -0.0605).applyAxisAngle(V(0, 1, 0), VIRA).add(APOIO), q };
  }
  private noPrato(dy = 0): Pose {
    return { p: PRATO.clone().setY(PRATO.y + dy), q: new THREE.Quaternion() };
  }
  /** Mão na beira da capa: dedos por trás, polegar na frente. `a`: por qual ângulo ela entra. */
  private pegaCapa(c: Pose, a: number): Pose {
    const f = V(Math.cos(a), Math.sin(a), 0), k = LADO / 2 / Math.max(Math.abs(f.x), Math.abs(f.y));
    return agarra(-1, "folha", f.clone().multiplyScalar(-k).applyQuaternion(c.q).add(c.p), c.q.clone().multiply(giroMao(f, V(0, 0, 1))));
  }
  /** Mão direita segurando o disco: dedos por baixo, polegar por cima. */
  private pegaDisco(d: Pose, a: number): Pose {
    const f = V(-Math.cos(a), 0, -Math.sin(a));
    return agarra(1, "folha", f.clone().multiplyScalar(-RAIO).applyQuaternion(d.q).add(d.p), d.q.clone().multiply(giroMao(f, V(0, 1, 0))));
  }
  /** As duas mãos dos lados, com a beira do disco apoiada nos dedos. */
  private pelaBorda(d: Pose, s: 1 | -1): Pose {
    const q = d.q.clone().multiply(giroMao(V(-s * 0.2, -0.26, -0.94), V(-s * 0.7, -0.72, 0)));
    return agarra(s, "borda", V(s * RAIO * 0.975, 0, RAIO * 0.22).applyQuaternion(d.q).add(d.p), q);
  }

  private danca(d: number, dt: number) {
    const [cV, cN] = this.encartes, [dV, dN] = this.discos;
    const apoio = this.noApoio();
    const fora = { e: pose(-0.42, 0.0, 0.98, 0.5, -0.3, 0), d: pose(0.44, 0.0, 0.98, 0.5, 0.3, 0) };
    const longeE = () => fora.e, longeD = () => fora.d;
    // ---- capa velha: sai do apoio e voa para trás ----
    const kCV: Chave[] = [[0.75, () => apoio], [1.12, () => pose(-0.31, 0.33, 0.16, -0.35, 0.2, 0.1)], [1.55, () => pose(-0.46, 0.72, 1.25, -1.9, 0.5, 0.9)]];
    const pCV = trilho(kCV, d);
    cV.g.position.copy(pCV.p);
    cV.g.quaternion.copy(pCV.q);
    cV.g.visible = d < 1.52;
    // ---- disco velho ----
    const kDV: Chave[] = [[1.95, () => this.noPrato()], [2.35, () => ({ p: PRATO.clone().add(V(0.01, 0.17, 0.1)), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.25, 0, -0.1)) })], [2.85, () => pose(0.42, 0.78, 1.3, 1.7, 0.3, -0.8)]];
    const pDV = trilho(kDV, d);
    dV.g.position.copy(pDV.p);
    dV.g.quaternion.copy(pDV.q);
    if (d < 1.95) dV.g.rotateY(this.gira);
    dV.g.visible = d < 2.82;
    // ---- capa nova: chega, mostra a arte, larga o disco e vai para o apoio ----
    const mostra = () => pose(-0.07, 0.31, 0.36, -0.42, 0.06, 0.02), solta = () => pose(-0.13, 0.3, 0.35, -0.42, 0.1, 0.03);
    const kCN: Chave[] = [[2.75, () => pose(-0.3, -0.12, 1.02, -0.9, 0.3, 0.3)], [3.45, mostra], [4.0, mostra], [4.55, solta], [5.0, () => pose(-0.26, 0.32, 0.14, -0.3, 0.2, 0.02)], [5.5, () => ({ p: apoio.p.clone().add(V(0, 0.02, 0.012)), q: apoio.q })], [5.68, () => apoio]];
    const pCN = trilho(kCN, d);
    cN.g.position.copy(pCN.p);
    cN.g.quaternion.copy(pCN.q);
    cN.g.visible = d > 2.72;
    // ---- disco novo: dentro da capa, puxado para a direita, pousado no prato ----
    const dentro = (dx: number): Pose => ({ p: V(dx, 0, 0).applyQuaternion(pCN.q).add(pCN.p), q: pCN.q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2)) });
    const kDN: Chave[] = [[3.62, () => dentro(0)], [3.95, () => dentro(0.05)], [4.6, () => dentro(0.32)], [5.15, () => ({ p: PRATO.clone().add(V(0.02, 0.12, 0.07)), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.42, 0, 0)) })], [5.62, () => this.noPrato(0.022)], [5.78, () => this.noPrato(0.02)], [5.9, () => this.noPrato()]];
    const pDN = trilho(kDN, d);
    dN.g.position.copy(pDN.p);
    dN.g.quaternion.copy(pDN.q);
    if (d > 5.9) dN.g.rotateY(this.gira);
    dN.g.visible = d > 2.72;

    // ---- mãos ----
    const kE: Chave[] = [[0.1, longeE], [0.66, () => this.pegaCapa(pCV, 0.5)], [1.3, () => this.pegaCapa(pCV, 0.5)], [1.42, () => pose(-0.5, 0.3, 0.6, 0.5, -0.2, 0)], [1.9, () => this.pelaBorda(pDV, -1)], [2.36, () => this.pelaBorda(pDV, -1)], [2.68, () => pose(-0.4, 0.05, 0.95, 0.4, 0.2, 0)], [2.76, () => this.pegaCapa(pCN, 0.72)], [5.68, () => this.pegaCapa(pCN, mistura(0.72, 0.42, suave(d, 4.6, 5.4)))], [6.3, longeE]];
    const alcaBraco = () => {
      const a = V(0.026, 0.008, 0.243).applyQuaternion(this.braco.quaternion).add(this.braco.position), f = V(-0.5, -0.5, -0.71).normalize(), pl = V(-0.62, -0.66, 0.4);
      return agarra(1, "pinca", a, giroMao(f, pl));
    };
    const kD: Chave[] = [[1.0, longeD], [1.86, () => this.pelaBorda(pDV, 1)], [2.62, () => this.pelaBorda(pDV, 1)], [2.95, () => pose(0.5, 0.2, 0.95, 0.4, 0.2, 0)], [3.86, () => this.pegaDisco(pDN, -0.2)], [5.72, () => this.pegaDisco(pDN, mistura(-0.2, 0.95, suave(d, 4.4, 5.4)))], [6.05, () => pose(0.42, 0.24, 0.3, 0.1, 0.5, 0)], [6.4, alcaBraco], [7.45, alcaBraco], [8.2, longeD]];
    const pE = trilho(kE, d), pD = trilho(kD, d, 0.02);
    const folE = numero([[0.4, 0], [0.7, 1], [1.3, 1], [1.45, 0], [2.6, 0], [2.76, 1], [5.68, 1], [5.85, 0]], d), borE = numero([[1.55, 0], [1.88, 1], [2.36, 1], [2.55, 0]], d);
    const folD = numero([[3.5, 0], [3.95, 1], [5.68, 1], [5.82, 0]], d), borD = numero([[1.45, 0], [1.84, 1], [2.62, 1], [2.85, 0]], d), pinD = numero([[6.1, 0.2], [6.42, 0.92], [7.4, 0.92], [7.6, 0]], d);
    this.me.move(pE, V(-0.36, pE.p.y * 0.55 - 0.02, 1.0), { folha: folE, borda: borE });
    this.md.move(pD, V(0.38, pD.p.y * 0.55 - 0.02, 1.0), { folha: folD, borda: borD, pinca: d > 5.8 ? pinD : 0 });

    // ---- braço ----
    const alta = numero([[0.0, 0], [0.35, 1], [7.0, 1], [7.4, 0]], d);
    const ini = anguloBraco(0.146), ang = numero([[0.35, this.angSai], [0.95, 0.02], [6.45, 0.02], [6.98, ini]], d);
    this.bAng = -ang;
    this.bAlt = alta;
    // ---- prato para e volta ----
    this.vel = rumo(this.vel, d > 0.4 && d < 6.3 ? 0 : 1, d < 3 ? 3.4 : 2.2, dt);
  }
  private angSai = 0;

  atualiza({ dt, t, ritmo: r, mouse, posicao, duracao }: Contexto) {
    const antes = this.desde;
    if (this.desde < 90) this.desde += dt * this.ritmoTroca;
    const em = this.desde < DURA, v = r.vida;
    if (em && antes === 0) this.angSai = -this.bAng;
    this.gira -= dt * 3.4907 * this.vel;
    this.prato.rotation.y = this.gira;
    this.me.g.visible = this.md.g.visible = em;
    if (em) this.danca(this.desde, dt);
    else {
      if (antes < DURA) {
        this.vira();
        this.desde = 99;
        if (this.proxima) {
          const f = this.proxima;
          this.proxima = null;
          this.troca(f);
        }
      }
      const a = this.noApoio(), [c, cN] = this.encartes, [d, dN] = this.discos;
      c.g.visible = d.g.visible = true;
      cN.g.visible = dN.g.visible = false;
      c.g.position.copy(a.p);
      c.g.quaternion.copy(a.q);
      d.g.position.copy(PRATO);
      d.g.rotation.set(0, this.gira, 0);
      this.vel = rumo(this.vel, r.tocando ? 1 : 0, r.tocando ? 2.4 : 1.6, dt);
      const prog = duracao > 0 ? lim(posicao / duracao) : 0;
      this.bAng = rumo(this.bAng, -anguloBraco(mistura(0.146, 0.062, prog)), 2.5, dt);
      this.bAlt = rumo(this.bAlt, r.tocando ? 0 : 1, 3, dt);
    }
    // a agulha acompanha a ondulação do disco
    const enc = 0.0174 + (this.bAlt < 0.05 ? 0.0012 * Math.sin(this.gira) : 0);
    this.braco.rotation.set(-enc - 0.075 * suave(this.bAlt), this.bAng, 0);

    // ---- caixas, luz e vida ----
    const soco = r.grave * v;
    for (const c of this.cones) c.position.z = 0.1045 + 0.0035 * soco * Math.sin(t * 60) * 0.5 + 0.0045 * r.batida * v;
    this.vento.value = t;
    const kc = 1 - Math.exp(-1.6 * dt);
    this.viva.lerp(this.pal.viva, kc);
    this.outra.lerp(this.pal.outra, kc);
    const z = HORAS[this.hora], L = this.op.luz;
    this.abajur.color.set("#ffb070").lerp(this.viva, 0.12);
    this.abajur.intensity = 1.15 * z.lamp * L * (1 + 0.05 * r.batida * v);
    this.brilhoAb.color.copy(this.abajur.color);
    this.brilhoAb.intensity = 0.2 * z.lamp * L;
    this.mats.get("abajur").emissiveIntensity = 1.3 * z.lamp * L;
    this.mats.get("lampada").emissiveIntensity = 9 * z.lamp * L;
    this.janela.color.set(z.luz[0]).lerp(this.viva, 0.22);
    this.janela.intensity = z.luz[1] * 4.2;
    this.teto.color.set("#ffdcb6").lerp(this.pal.clara, 0.35);
    this.teto.intensity = (this.hora === "noite" ? 7.5 : 8.5) * (0.96 + 0.06 * r.energia * v);
    this.hemi.color.set(z.hemi[0]).lerp(this.viva, 0.18);
    this.cena.environmentIntensity = 0.62;
    const u = this.cid.uniforms;
    u.uT.value = t;
    u.uA.value.set(z.ceu[0]).lerp(this.viva, 0.1);
    u.uB.value.set(z.ceu[1]).lerp(this.viva, 0.16);
    u.uViva.value.copy(this.viva);
    u.uOutra.value.copy(this.outra);
    u.uAc.value = z.acesas;
    u.uChuva.value = this.op.chuva;
    u.uBat.value = r.batida * v;
    u.uCam.value.set(this.camera.position.x * 2, 0);
    this.vap.material.uniforms.uT.value = t;
    this.vap.material.uniforms.uCor.value.copy(this.teto.color);
    this.po.u.uT.value = t;
    this.po.u.uCor.value.copy(this.teto.color);
    this.filma(t, mouse, em ? this.desde : 99);
  }

  private filma(t: number, mouse: THREE.Vector2, d: number) {
    const k = this.op.camera === "fixa" ? 0 : 1, rec = Math.max(1, 1.55 / this.larg);
    const perto = d < 90 ? suave(d, 0, 0.8) * suave(d, 8.3, 7.4) : 0;
    this.camera.position.set(-0.03 + 0.035 * onda(t * 0.13, 1) * k + mouse.x * 0.05, 0.66 + 0.012 * onda(t * 0.1, 2) * k - mouse.y * 0.03 + 0.02 * perto, (0.98 + 0.02 * onda(t * 0.08, 3) * k + 0.05 * perto) * rec);
    this.camera.lookAt(0.0 + mouse.x * 0.012, 0.1 + 0.02 * perto, -0.07);
  }

  tamanho(l: number, a: number) {
    this.larg = l / a;
    this.camera.aspect = this.larg;
    this.camera.updateProjectionMatrix();
  }

  descarta() {
    descarta(this.cena);
    this.mats.descarta();
    this.folha.dispose();
    this.mm.pele.dispose();
    this.mm.manga.dispose();
    this.tex?.dispose();
    for (const e of this.envs.values()) e.dispose();
  }
}
