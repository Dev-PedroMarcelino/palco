import * as THREE from "three";
import { textura } from "../motor/capa";
import { esperando, Materiais, veste } from "../motor/materiais";
import { abre, movel, varias } from "../motor/modelos";
import type { Cena, Contexto, Faixa } from "../motor/palco";
import { paletaDe, type Paleta } from "../motor/paleta";
import { descarta, lim, mistura, onda, rumo, sorte, suave, TAU, V } from "../motor/util";
import { Bateria, Cordas, Vocal } from "./banda";
import { Couro } from "./caveira";
import { Feixe, Fumaca, Telao } from "./efeitos";
import { CHAO, LOCAIS, localPara, type Local, type NomeLocal } from "./locais";

const DURA = 3.9; // segundos do intervalo entre duas músicas

interface Plano {
  de: [number, number, number];
  olha: [number, number, number];
  fov: number;
}
const PLANOS: Plano[] = [
  { de: [0, 1.7, 7.5], olha: [0, 1.72, 0], fov: 39 },
  { de: [-3.1, 1.25, 4.6], olha: [-0.4, 1.5, -0.4], fov: 40 },
  { de: [2.2, 1.05, 4.5], olha: [1.0, 1.5, 0], fov: 34 },
  { de: [-1.0, 1.35, 4.2], olha: [-1.35, 1.35, 0.3], fov: 32 },
  { de: [0.35, 1.5, 4.1], olha: [0, 1.52, 0.6], fov: 32 },
  { de: [2.9, 2.5, 3.6], olha: [0, 1.35, -0.8], fov: 40 },
  { de: [0, 0.75, 5.6], olha: [0, 2.0, -0.6], fov: 46 },
];

export class Caveiras implements Cena {
  readonly cena = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(39, 16 / 9, 0.1, 90);
  readonly tom = { exposicao: 1, brilho: 0.3, raio: 0.6, corte: 1.15, vinheta: 0.5, grao: 0.045, contraste: 1.1, cor: 1.12 };

  private mats = new Materiais();
  private couro!: Couro;
  private olho = new THREE.MeshBasicMaterial({ color: "#ff5a2a" });
  private guita!: Cordas;
  private baixo!: Cordas;
  private vocal!: Vocal;
  private batera!: Bateria;
  private teloes: Telao[] = [];
  private bumboMat = new THREE.MeshStandardMaterial({ roughness: 0.62 });
  private locais = new Map<NomeLocal, Local>();
  private local!: Local;
  private r!: THREE.WebGLRenderer;
  private pisos: Record<string, THREE.Mesh> = {};

  private chave = new THREE.SpotLight("#fff", 200, 22, 0.5, 0.7, 2);
  private lados = [new THREE.SpotLight("#f00", 300, 20, 0.55, 0.8, 2), new THREE.SpotLight("#00f", 300, 20, 0.55, 0.8, 2)];
  private contra = new THREE.SpotLight("#fff", 260, 20, 0.75, 0.9, 2);
  private ceu = new THREE.HemisphereLight("#445", "#211", 0.5);
  private pontos = Array.from({ length: 4 }, () => new THREE.PointLight("#fff", 10, 9, 2));
  private feixes: { f: Feixe; g: THREE.Group; cab: THREE.Object3D; x: number; z: number; i: number }[] = [];
  private fumaca = new Fumaca([-5, 5, -0.5, 1.5, -4.2, 3.4], 26, [2.4, 4.6]);
  private plateia = new THREE.Group();
  private gente: { m: THREE.InstancedMesh; base: THREE.Matrix4[]; s: number[] }[] = [];

  private faixa!: Faixa;
  private proxima: Faixa | null = null;
  private desde = 99;
  private textAtual: THREE.CanvasTexture | null = null;
  private pal: Paleta = paletaDe("#e0532a", "#3a7ae0");
  private cores = { viva: new THREE.Color("#e0532a"), outra: new THREE.Color("#3a7ae0") };
  private paletaFixa: Paleta | null = null;
  private lugarFixo: NomeLocal | null = null;
  private op = { camera: "show", fumaca: 1, gas: 1, plateia: true, osso: "#ffffff", telao: "capa" };
  private plano = 0;
  private trocaPlano = 0;
  private cam = { de: V(0, 1.7, 7.5), olha: V(0, 1.72, 0), fov: 39 };
  private larg = 1;

  async monta(r: THREE.WebGLRenderer, faixa: Faixa) {
    this.r = r;
    this.faixa = faixa;
    await abre("ossos", "ossos_leve", "roupas", "instrumentos", "palco_estrutura", "palco_gotico", "palco_cemiterio", "palco_natureza");
    const { cena, mats } = this;
    this.couro = new Couro();
    this.couro.osso.color.set(this.op.osso);
    mats.get("laca").color.set("#7a0a10");
    mats.get("couro").color.set("#3b3331");
    mats.get("tela").color.set("#26262a");
    mats.get("pele_tambor").color.set("#8d8578");
    mats.get("bronze").roughness = 0.46;
    mats.get("cromo").roughness = 0.24;
        mats.get("led").emissiveIntensity = 5;

    // banda
    this.guita = new Cordas(this.couro, this.olho, mats, "guitarra");
    this.baixo = new Cordas(this.couro, this.olho, mats, "baixo");
    this.vocal = new Vocal(this.couro, this.olho, mats);
    this.batera = new Bateria(this.couro, this.olho, mats, this.bumboMat);
    this.guita.c.raiz.position.set(-1.98, 0, 0.42);
    this.guita.c.raiz.rotation.y = 0.24;
    this.baixo.c.raiz.position.set(2.02, 0, 0.62);
    this.baixo.c.raiz.rotation.y = -0.28;
    this.vocal.c.raiz.position.set(-0.52, 0, 1.12);
    this.vocal.c.raiz.rotation.y = 0.06;
    this.batera.c.raiz.position.set(0.52, 0.42, -1.62);
    this.batera.c.raiz.rotation.y = -0.08;
    cena.add(this.guita.c.raiz, this.baixo.c.raiz, this.vocal.c.raiz, this.batera.c.raiz);

    this.palco();
    this.luzes();
    this.publico();
    cena.add(this.fumaca.grupo);
    cena.fog = new THREE.FogExp2("#100", 0.04);

    this.textAtual = textura(faixa.capa);
    for (const t of this.teloes) t.capa(this.textAtual);
    this.bumboMat.map = this.textAtual;
    this.pal = this.paletaFixa ?? faixa.paleta;
    this.cores.viva.copy(this.pal.viva);
    this.cores.outra.copy(this.pal.outra);
    this.vaiPara(this.lugarFixo ?? localPara(faixa.genero, faixa.paleta, faixa.id));
    await Promise.all([...esperando]);
  }

  private palco() {
    const { cena, mats } = this;
    cena.add(movel("palco_estrutura", "beirada", mats));
    const est = movel("palco_estrutura", "estrado", mats);
    const cx0 = new THREE.Box3().setFromObject(est), ey = 0.42 / (cx0.max.y - cx0.min.y);
    est.position.set(0.5, 0.42 - cx0.max.y * ey, -1.05);
    est.scale.set(1.0, ey, 0.86);
    cena.add(est);
    for (const [n, tex, cor, rep, relevo] of [["tabuas", "tabuas", "#6d625c", 1.7, 1], ["rocha", "rocha", "#5d5450", 1.5, 1.4], ["metal", "tabuas", "#2c2c36", 1.7, 0.7]] as const) {
      const g = new THREE.PlaneGeometry(7.2, 4.3).rotateX(-Math.PI / 2), uv = g.getAttribute("uv");
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (7.2 / rep), uv.getY(i) * (4.3 / rep));
      const m = new THREE.Mesh(g, veste(new THREE.MeshStandardMaterial({ color: cor }), tex, { relevo }));
      if (n === "metal") m.material.roughness = 0.42;
      m.position.set(0, -0.004, 0);
      m.receiveShadow = true;
      this.pisos[n] = m;
      cena.add(m);
    }
    // caixas e retornos
    const cx: THREE.Matrix4[] = [], cb: THREE.Matrix4[] = [], rt: THREE.Matrix4[] = [];
    const M = (x: number, y: number, z: number, ry: number) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
    for (const s of [-1, 1]) {
      const x = s < 0 ? -1.45 : 2.15;
      cx.push(M(x, 0, -1.6, -s * 0.14), M(x + s * 0.86, 0, -1.4, -s * 0.34), M(x, 0.752, -1.6, -s * 0.14));
      cb.push(M(x, 1.504, -1.6, -s * 0.14), M(x + s * 0.86, 0.752, -1.4, -s * 0.34));
      rt.push(M(s * 1.32 - 0.1, 0, 1.78, Math.PI + s * 0.16));
    }
    cena.add(varias("instrumentos", "gabinete", mats, cx), varias("instrumentos", "cabecote", mats, cb), varias("instrumentos", "retorno", mats, rt));

    // treliça com refletores que se mexem
    const tr: THREE.Matrix4[] = [];
    for (let i = -3; i <= 3; i++) tr.push(M(i, 4.72, -0.2, 0), M(i, 4.72, -2.5, 0));
    cena.add(varias("palco_estrutura", "trelica", mats, tr, { faz: false }));
    [-2.7, -1.15, 1.15, 2.7].forEach((x, i) => {
      for (const z of [-0.2, -2.5]) {
        const base = movel("palco_estrutura", "refletor_base", mats, { faz: false }), g = new THREE.Group();
        base.position.set(x, 4.54, z);
        const cab = movel("palco_estrutura", "refletor_cabeca", mats, { faz: false });
        cab.position.y = -0.27;
        const f = new Feixe(8.5, z < -1 ? 0.95 : 0.8);
        f.malha.position.y = -0.27 - 0.15;
        g.add(base, cab);
        base.position.set(0, 0, 0);
        g.position.set(x, 4.54, z);
        const bico = new THREE.Group();
        bico.position.y = -0.27;
        cab.position.y = 0;
        f.malha.position.y = -0.14;
        bico.add(cab, f.malha);
        g.add(bico);
        cena.add(g);
        this.feixes.push({ f, g: bico, cab, x, z, i: this.feixes.length });
      }
      void i;
    });

    // telões pendurados
    const tel = (n: "telao_g" | "telao_p", lado: number, x: number, y: number, z: number, ry: number, id: number) => {
      const g = new THREE.Group(), t = new Telao(lado, id, lado > 2 ? 170 : 104);
      t.malha.position.z = 0.046;
      g.add(movel("palco_estrutura", n, mats, { faz: false }), t.malha);
      g.position.set(x, y, z);
      g.rotation.set(0.06, ry, 0);
      for (const s of [-1, 1])
        for (let k = 0; k < 2; k++) {
          const c = movel("palco_estrutura", "corrente", mats, { faz: false });
          c.position.set(s * lado * 0.42, lado / 2 + 0.06 + 1.0 * (k + 1), 0);
          g.add(c);
        }
      cena.add(g);
      this.teloes.push(t);
    };
    tel("telao_g", 2.3, 0, 3.12, -2.55, 0, 0);
    tel("telao_p", 1.35, -2.42, 3.02, -2.15, 0.3, 1);
    tel("telao_p", 1.35, 2.42, 3.02, -2.15, -0.3, 2);
  }

  private luzes() {
    const { cena } = this;
    const poe = (l: THREE.SpotLight, p: [number, number, number], a: [number, number, number], sombra: number) => {
      l.position.set(...p);
      l.target.position.set(...a);
      if (sombra) {
        l.castShadow = true;
        l.shadow.mapSize.set(sombra, sombra);
        l.shadow.camera.near = 2;
        l.shadow.camera.far = 18;
        l.shadow.bias = -0.0004;
        l.shadow.normalBias = 0.012;
        l.shadow.radius = 3;
      }
      cena.add(l, l.target);
    };
    poe(this.chave, [-2.6, 5.4, 6.6], [0, 0.9, 0], 2048);
    poe(this.lados[0], [-4.4, 4.7, -2.4], [0.4, 0.8, 0.4], 1024);
    poe(this.lados[1], [4.4, 4.7, -2.4], [-0.4, 0.8, 0.4], 1024);
    poe(this.contra, [0, 5.6, -4.6], [0, 1.0, 0.6], 0);
    cena.add(this.ceu, ...this.pontos);
  }

  private publico() {
    const s = sorte(77), cab: THREE.Matrix4[] = [], bra: THREE.Matrix4[] = [], mao: THREE.Matrix4[] = [], sc: number[] = [], sb: number[] = [];
    const e = new THREE.Euler(), q = new THREE.Quaternion();
    for (let i = 0; i < 15; i++) {
      const x = -3.9 + (i / 14) * 7.8 + (s() - 0.5) * 0.3, z = 2.95 + (i % 2) * 0.42 + s() * 0.16;
      cab.push(new THREE.Matrix4().compose(V(x, 0.1 + s() * 0.16, z), q.setFromEuler(e.set(0.15, Math.PI + (s() - 0.5) * 0.5, 0)).clone(), V(1.12, 1.12, 1.12)));
      sc.push(s());
    }
    for (let i = 0; i < 17; i++) {
      const x = -4 + (i / 16) * 8 + (s() - 0.5) * 0.4, z = 2.9 + s() * 0.7, y = 0.42 + s() * 0.3, g = (s() - 0.5) * 0.5;
      const quat = q.setFromEuler(e.set(Math.PI, s() * 1.2 - 0.6, g)).clone();
      bra.push(new THREE.Matrix4().compose(V(x, y - 0.28, z), quat, V(1.1, 1.1, 1.1)));
      mao.push(new THREE.Matrix4().compose(V(0, -0.252 * 1.1, 0).applyQuaternion(quat).add(V(x, y - 0.28, z)), quat, V(1.1, 1.1, 1.1)));
      sb.push(s());
    }
    const poe = (n: string, l: THREE.Matrix4[], sem: number[]) => {
      const g = varias("ossos_leve", n, this.couro.osso, l, { faz: false });
      const m = g.children[0] as THREE.InstancedMesh;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false;
      this.gente.push({ m, base: l, s: sem });
      this.plateia.add(g);
    };
    poe("cranio_leve", cab, sc);
    const meio = Math.floor(bra.length / 2);
    poe("antebraco_leve", bra, sb);
    poe("mao_garra_leve", mao.slice(0, meio), sb.slice(0, meio));
    poe("mao_punho_leve", mao.slice(meio), sb.slice(meio));
    this.plateia.visible = this.op.plateia;
    this.cena.add(this.plateia);
  }

  private vaiPara(n: NomeLocal) {
    let l = this.locais.get(n);
    if (!l) {
      l = LOCAIS[n](this.r, this.mats, this.couro.osso);
      this.locais.set(n, l);
      this.cena.add(l.grupo);
    }
    for (const [k, v] of this.locais) v.grupo.visible = k === n;
    for (const [k, m] of Object.entries(this.pisos)) m.visible = k === l.piso;
    this.local = l;
    this.cena.environment = l.env.texture;
    this.cena.background = l.fundo;
    this.cena.environmentIntensity = 0.55;
    const z = l.luzes;
    (this.cena.fog as THREE.FogExp2).color.set(z.nevoa[0]);
    (this.cena.fog as THREE.FogExp2).density = z.nevoa[1];
    this.chave.color.set(z.chave[0]);
    this.ceu.color.set(z.ceu[0]);
    this.ceu.groundColor.set(z.ceu[1]);
    this.pontos.forEach((p, i) => {
      const c = z.pontos[i];
      p.position.set(...c.p);
      p.distance = c.alc;
      if (c.cor !== "viva" && c.cor !== "outra") p.color.set(c.cor);
    });
    this.tom.exposicao = z.exposicao;
  }

  troca(f: Faixa, instantaneo = false) {
    if (instantaneo) {
      this.faixa = f;
      this.poeCapa(f);
      this.teloes.forEach((t) => t.assume());
      this.pal = this.paletaFixa ?? f.paleta;
      this.cores.viva.copy(this.pal.viva);
      this.cores.outra.copy(this.pal.outra);
      if (!this.lugarFixo) this.vaiPara(localPara(f.genero, f.paleta, f.id));
      return;
    }
    // pedido no meio de uma troca: só muda o que vai aparecer no fim
    this.proxima = f;
    if (this.desde > DURA - 1.1) this.desde = 0;
  }

  private poeCapa(f: Faixa) {
    const nova = textura(f.capa), velha = this.textAtual;
    for (const t of this.teloes) t.capa(nova);
    this.bumboMat.map = nova;
    this.textAtual = nova;
    if (velha) setTimeout(() => velha.dispose(), 4000);
  }

  opcoes(o: Record<string, unknown>) {
    const p = this.op;
    if (typeof o.camera === "string") p.camera = o.camera;
    if (typeof o.fumaca === "number") p.fumaca = o.fumaca;
    if (typeof o.gas === "number") p.gas = o.gas;
    if (typeof o.telao === "string") p.telao = o.telao;
    if (typeof o.plateia === "boolean") {
      p.plateia = o.plateia;
      this.plateia.visible = o.plateia;
    }
    if (typeof o.osso === "string") {
      p.osso = o.osso;
      this.couro?.osso.color.set(o.osso);
    }
    if (typeof o.instrumentos === "string") this.mats.get("laca").color.set(o.instrumentos);
    if ("paleta" in o) {
      this.paletaFixa = (o.paleta as Paleta | null) ?? null;
      if (this.faixa) this.pal = this.paletaFixa ?? this.faixa.paleta;
    }
    if ("lugar" in o) {
      const n = (o.lugar as NomeLocal | null) ?? null;
      this.lugarFixo = n;
      if (this.local && this.faixa) {
        const alvo = n ?? localPara(this.faixa.genero, this.faixa.paleta, this.faixa.id);
        if (LOCAIS[alvo] !== undefined && this.locais.get(alvo) !== this.local) this.vaiPara(alvo);
      }
    }
    if (this.guita)
      for (const [k, m] of [["vocal", this.vocal], ["guitarra", this.guita], ["baixo", this.baixo], ["bateria", this.batera]] as const) if (typeof o["cabeca_" + k] === "string") m.c.chapeu(o["cabeca_" + k] as string);
  }

  atualiza({ dt, t, ritmo: r, mouse }: Contexto) {
    // ---- intervalo entre músicas ----
    const antes = this.desde;
    this.desde += dt;
    const d = this.desde, em = d < DURA;
    if (this.proxima && antes < 1.5 && d >= 1.5) {
      // no escuro: muda o cenário e guarda a nova arte
      const f = this.proxima;
      this.proxima = null;
      this.faixa = f;
      this.poeCapa(f);
      this.pal = this.paletaFixa ?? f.paleta;
      if (!this.lugarFixo) this.vaiPara(localPara(f.genero, f.paleta, f.id));
    }
    const ajuste = em ? suave(d, 0, 0.35) * suave(d, DURA, DURA - 0.45) : 0;
    const erro = em ? suave(d, 0, 0.12) * suave(d, 3.05, 2.55) : 0;
    const sem = em ? suave(d, 0.45, 0.6) * suave(d, 2.6, 2.45) * (Math.sin(d * 41) > -0.93 ? 1 : 0) : 0;
    // luzes de serviço no intervalo: caem, ficam só os telões e voltam com tudo
    const pane = em ? 1 - suave(d, 0.05, 0.5) * suave(d, 3.35, 2.75) * 0.93 : 1;
    const tique = em && d < 0.6 ? (Math.sin(d * 90) > 0 ? 1 : 0.4) : 1;
    const luz = pane * tique, estouro = em ? Math.exp(-(((d - 3.5) / 0.22) ** 2)) : 0;

    for (const k of ["viva", "outra"] as const) this.cores[k].lerp(this.pal[k], 1 - Math.exp(-3 * dt));
    const { viva, outra } = this.cores, z = this.local.luzes, e = r.energia, b = r.batida;

    // ---- banda ----
    const q = { dt, t, r, ajuste, desde: d, gas: this.op.gas };
    this.vocal.toca(q);
    this.guita.toca(q);
    this.baixo.toca(q);
    this.batera.toca(q);
    this.couro.vento.value = t;
    this.couro.forca.value = 0.7 + e * 0.9;
    this.olho.color.copy(viva).lerp(this.pal.clara, 0.2).multiplyScalar(1.5 + b * 1.6 + (em ? 0.8 * Math.abs(Math.sin(d * 9)) * ajuste : 0));
    this.couro.brasa.color.copy(viva).multiplyScalar(0.34 + b * 0.5);
    this.mats.get("led").emissive.copy(viva);
    this.mats.get("lente").emissive.copy(viva);
    this.mats.get("lente").emissiveIntensity = (1.6 + b * 3) * luz;

    // ---- telões ----
    this.teloes.forEach((x, i) => {
      const u = x.mat.uniforms;
      u.uT.value = t;
      u.uErro.value = lim(erro * (0.75 + 0.25 * Math.sin(d * 23 + i * 2)) + estouro * 0.25);
      u.uSem.value = i === 0 || d > 0.7 + i * 0.12 ? sem : 0;
      u.uTroca.value = em ? (d > 2.45 + i * 0.16 ? 1 : 0) : u.uTroca.value;
      u.uPulso.value = b;
      u.uForca.value = mistura(0.95, 1.35, e) + estouro * 0.6;
      (u.uEsp.value as Float32Array).set(r.espectro);
      u.uCor.value.copy(viva);
      u.uCor2.value.copy(outra);
      const barras = this.op.telao === "barras" ? i > 0 : false;
      u.uBarras.value = rumo(u.uBarras.value, barras && !em ? 1 : 0, 5, dt);
      if (antes < DURA && d >= DURA) x.assume();
    });

    // ---- luz ----
    const T = r.tempo, g = r.vida;
    this.chave.intensity = z.chave[1] * (0.62 + 0.2 * b) * luz;
    const tomL = z.tomPaleta;
    this.lados[0].color.set("#fff").lerp(viva, 0.72 + 0.28 * tomL);
    this.lados[1].color.set("#fff").lerp(outra, 0.72 + 0.28 * tomL);
    this.lados[0].intensity = z.lados * (0.55 + 0.75 * b + 0.35 * e) * luz + estouro * 500;
    this.lados[1].intensity = z.lados * (0.55 + 0.6 * r.medio + 0.3 * e) * luz + estouro * 500;
    this.contra.color.set("#fff").lerp(viva, 0.45 * tomL + 0.35);
    this.contra.intensity = z.contra * 0.5 * (0.7 + 0.5 * b) * (0.25 + 0.75 * luz) + estouro * 700;
    this.ceu.intensity = z.ceu[2] * (0.45 + 0.55 * luz);
    this.cena.environmentIntensity = 0.5 * (0.35 + 0.65 * luz);
    this.pontos.forEach((p, i) => {
      const c = z.pontos[i];
      if (c.cor === "viva" || c.cor === "outra") p.color.copy(this.cores[c.cor]);
      p.intensity = c.f * (0.8 + 0.12 * onda(t * 7, i * 3) + 0.45 * b) * (0.4 + 0.6 * luz);
    });
    // feixes varrem o palco no compasso
    for (const f of this.feixes) {
      const lado = Math.sign(f.x), atras = f.z < -1, k = f.i;
      const a = (T / (atras ? 8 : 16)) * TAU + k * 0.8;
      f.g.rotation.set((atras ? 0.62 : -0.2) + 0.28 * Math.sin(a) * g, 0, lado * (0.16 + 0.32 * Math.sin(a * 0.5 + k) * g) * (atras ? -1 : 1));
      const u = f.f.mat.uniforms;
      u.uCor.value.copy(atras ? viva : outra).lerp(this.cores.viva, k % 2 ? 0.7 : 0);
      u.uT.value = t;
      const pisca = 0.35 + 0.65 * Math.max(0, Math.cos((T / 2 + k / 8) * TAU));
      u.uF.value = (0.10 + 0.55 * e * pisca + 0.35 * b) * luz * (0.4 + this.op.fumaca * 0.6) + estouro * 0.9;
    }
    // fumaça
    const fu = this.fumaca.u;
    fu.uT.value = t;
    fu.uF.value = z.fumaca * this.op.fumaca * (0.75 + 0.5 * e) * 0.5 + (em ? 0.18 * ajuste * this.op.fumaca : 0);
    const claro = 0.12 + 0.16 * e + 0.12 * b;
    fu.uCor.value.copy(viva).lerp(this.pal.clara, 0.2).multiplyScalar(claro * (0.25 + 0.75 * luz));
    fu.uCor2.value.copy(outra).lerp(this.pal.clara, 0.2).multiplyScalar(claro * (0.25 + 0.75 * luz));

    this.local.atualiza(t, dt, r, this.pal, this.cores);
    if (this.plateia.visible) this.torce(t, r.tempo, r.vida * (0.3 + e) * (1 - ajuste * 0.8));
    this.filma(dt, t, r.tempo, em, mouse, b * g);
  }

  private torce(t: number, T: number, v: number) {
    const m = new THREE.Matrix4(), p = V(), q = new THREE.Quaternion(), s = V(), gi = new THREE.Quaternion(), ez = V(0, 0, 1), pe = V();
    for (const g of this.gente) {
      for (let i = 0; i < g.base.length; i++) {
        g.base[i].decompose(p, q, s);
        const k = g.s[i], pulo = Math.abs(Math.sin((T / 2 + k * 0.12) * TAU)) * 0.13 * v * (0.5 + k * 0.7);
        const bal = Math.sin((T / 4 + k * 0.2) * TAU) * 0.10 * v + onda(t * 0.6, k * 9) * 0.03;
        // tudo gira em torno de um pé no chão, para mão e braço não se soltarem
        gi.setFromAxisAngle(ez, bal);
        p.sub(pe.set(Math.round(p.x), CHAO, p.z)).applyQuaternion(gi).add(pe);
        p.y += pulo;
        q.premultiply(gi);
        g.m.setMatrixAt(i, m.compose(p, q, s));
      }
      g.m.instanceMatrix.needsUpdate = true;
    }
  }

  private filma(dt: number, t: number, T: number, em: boolean, mouse: THREE.Vector2, soco: number) {
    if (this.op.camera === "show") {
      this.trocaPlano -= dt;
      if (em) {
        this.plano = this.desde < 2.9 ? 0 : 6;
        this.trocaPlano = 6;
      } else if (this.trocaPlano <= 0 && T % 4 < 0.3) {
        const s = (Math.imul(Math.floor(T) + 3, 2654435761) >>> 8) / 16777216;
        this.plano = this.plano !== 0 && s < 0.55 ? 0 : 1 + (Math.floor(s * 97) % (PLANOS.length - 1));
        this.trocaPlano = this.plano === 0 ? 11 : 7;
      }
    } else this.plano = 0;
    const p = PLANOS[this.plano], k = this.op.camera === "fixa" ? 3 : 1.15;
    const f = 1 - Math.exp(-k * dt);
    // telas estreitas: recua para caber a banda
    const rec = Math.max(1, 1.62 / this.larg);
    this.cam.de.lerp(V(p.de[0], p.de[1], p.de[2] * (this.plano === 0 ? rec : 1)), f);
    this.cam.olha.lerp(V(...p.olha), f);
    this.cam.fov += (p.fov - this.cam.fov) * f;
    const viva = this.op.camera === "fixa" ? 0 : 1;
    this.camera.position.copy(this.cam.de).add(V(onda(t * 0.17, 1) * 0.28 * viva + mouse.x * 0.3, onda(t * 0.13, 2) * 0.1 * viva - mouse.y * 0.12, -soco * 0.035 * viva));
    this.camera.lookAt(this.cam.olha.x + mouse.x * 0.08, this.cam.olha.y + onda(t * 0.21, 5) * 0.03 * viva, this.cam.olha.z);
    this.camera.fov = this.cam.fov - soco * 0.25 * viva;
    this.camera.updateProjectionMatrix();
  }

  tamanho(l: number, a: number) {
    this.larg = l / a;
    this.camera.aspect = this.larg;
    this.camera.updateProjectionMatrix();
  }

  descarta() {
    descarta(this.cena);
    this.mats.descarta();
    this.couro.descarta();
    this.textAtual?.dispose();
    for (const l of this.locais.values()) l.env.dispose();
  }
}

