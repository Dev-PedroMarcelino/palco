import * as THREE from "three";
import type { Materiais } from "../motor/materiais";
import { veste } from "../motor/materiais";
import { movel, varias } from "../motor/modelos";
import { ambiente } from "../motor/palco";
import type { Paleta } from "../motor/paleta";
import type { Ritmo } from "../motor/ritmo";
import { RUIDO_GLSL, sorte, V, TAU, lim } from "../motor/util";
import { circulo, Fogo, neon, Pontos } from "./efeitos";

export type NomeLocal = "cripta" | "inferno" | "neon" | "cemiterio";

/** Como cada lugar pede as luzes, que são sempre as mesmas peças reguladas de outro jeito. */
export interface Luzes {
  chave: [string, number];
  lados: number;
  contra: number;
  ceu: [string, string, number];
  pontos: { p: [number, number, number]; cor: string | "viva" | "outra"; f: number; alc: number }[];
  nevoa: [string, number];
  fumaca: number;
  tomPaleta: number;
  exposicao: number;
}

export interface Local {
  grupo: THREE.Group;
  luzes: Luzes;
  env: THREE.WebGLRenderTarget;
  fundo: THREE.Color;
  piso: "tabuas" | "rocha" | "metal";
  atualiza(t: number, dt: number, r: Ritmo, p: Paleta, dif: { viva: THREE.Color; outra: THREE.Color }): void;
}

const M = (x: number, y: number, z: number, ry = 0, s: number | [number, number, number] = 1, rx = 0, rz = 0) =>
  new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, "YXZ")), Array.isArray(s) ? V(...s) : V(s, s, s));

export const CHAO = -0.62;

function pisoGrande(tex: string, cor: string, lado: number, rep: number, relevo = 1, extra: THREE.MeshStandardMaterialParameters = {}) {
  const g = new THREE.PlaneGeometry(lado, lado, 1, 1).rotateX(-Math.PI / 2);
  const uv = g.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * rep, uv.getY(i) * rep);
  const m = new THREE.Mesh(g, veste(new THREE.MeshStandardMaterial({ color: cor, ...extra }), tex, { relevo }));
  m.position.y = CHAO;
  m.receiveShadow = true;
  return m;
}

function parede(tex: string, cor: string, l: number, a: number, rep: number, relevo = 1.4) {
  const g = new THREE.PlaneGeometry(l, a);
  const uv = g.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (l / rep), uv.getY(i) * (a / rep));
  const m = new THREE.Mesh(g, veste(new THREE.MeshStandardMaterial({ color: cor }), tex, { relevo }));
  m.receiveShadow = true;
  return m;
}

/* ---------------- cripta ---------------- */

function vitral() {
  const c = document.createElement("canvas");
  c.width = c.height = 1024;
  const g = c.getContext("2d")!, r = sorte(21);
  g.translate(512, 512);
  const tons = ["R", "G", "B"];
  const pinta = (k: string, l: number) => (k === "R" ? `rgb(${l},0,0)` : k === "G" ? `rgb(0,${l},0)` : `rgb(0,0,${l})`);
  // R e G guardam as duas cores da música; B é o vidro claro
  for (let anel = 0; anel < 9; anel++) {
    const r0 = anel * 57, r1 = r0 + 57, n = 6 + anel * 6;
    for (let i = 0; i < n; i++) {
      const a0 = ((i + anel * 0.31) / n) * TAU, a1 = ((i + 1 + anel * 0.31) / n) * TAU, meio = 0.75 + 0.25 * r();
      g.beginPath();
      g.moveTo(Math.cos(a0) * r0, Math.sin(a0) * r0);
      g.lineTo(Math.cos(a0) * r1, Math.sin(a0) * r1);
      g.lineTo(Math.cos((a0 + a1) / 2) * r1 * (1 + 0.05 * r()), Math.sin((a0 + a1) / 2) * r1);
      g.lineTo(Math.cos(a1) * r1, Math.sin(a1) * r1);
      g.lineTo(Math.cos(a1) * r0, Math.sin(a1) * r0);
      g.closePath();
      g.fillStyle = pinta(tons[(i + anel) % 5 === 0 ? 2 : (i + anel * 2) % 2], Math.floor(255 * meio * (0.35 + 0.65 * r())));
      g.fill();
      g.lineWidth = 8;
      g.strokeStyle = "#000";
      g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  return new THREE.ShaderMaterial({
    uniforms: { uM: { value: t }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uF: { value: 1 }, uT: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform sampler2D uM; uniform vec3 uA, uB; uniform float uF, uT; varying vec2 vUv; ${RUIDO_GLSL}
      void main(){ vec3 m = texture2D(uM, vUv).rgb; float luz = .55 + .75 * fbm2(vUv * 3. + uT * .03); vec3 c = uA * m.r + uB * m.g + mix(uA, vec3(1.), .75) * m.b * .8; gl_FragColor = vec4(c * luz * uF, 1.); }`,
  });
}

function cripta(r: THREE.WebGLRenderer, mats: Materiais, osso: THREE.Material): Local {
  const g = new THREE.Group(), s = sorte(5);
  g.add(pisoGrande("rocha", "#8d8680", 30, 11, 1.2));
  const colunas: THREE.Matrix4[] = [], arcos: THREE.Matrix4[] = [];
  for (const x of [-1, 1]) for (let i = 0; i < 4; i++) colunas.push(M(x * (5.0 + i * 0.12), CHAO, -5.4 + i * 3.1, 0, 1.16));
  for (const x of [-1, 1]) for (let i = 0; i < 3; i++) arcos.push(M(x * (5.0 + i * 0.12), CHAO + 3.98 * 1.16, -3.85 + i * 3.1, Math.PI / 2, [0.98, 1, 1.1]));
  for (const x of [-3.4, 3.4]) colunas.push(M(x, CHAO, -7.6, 0, 1.3));
  arcos.push(M(0, CHAO + 3.98 * 1.3, -7.6, 0, [2.2, 1.55, 1.3]));
  g.add(varias("palco_gotico", "coluna", mats, colunas), varias("palco_gotico", "arco", mats, arcos));
  const fundo = parede("pedra", "#a49b94", 22, 13, 2.6);
  fundo.position.set(0, 5.4, -8.6);
  g.add(fundo);
  for (const x of [-1, 1]) {
    const p = parede("pedra", "#8f8781", 24, 13, 2.6);
    p.position.set(x * 7.4, 5.4, 0);
    p.rotation.y = -x * (Math.PI / 2);
    g.add(p);
  }
  // rosácea acesa por trás do telão
  const ros = movel("palco_gotico", "rosacea", mats, { faz: false });
  ros.scale.setScalar(2.35);
  ros.position.set(0, 4.0, -8.3);
  const vid = vitral();
  const vidro = new THREE.Mesh(new THREE.CircleGeometry(2.4, 72), vid);
  vidro.position.set(0, 4.0, -8.42);
  g.add(ros, vidro);
  // velas por toda parte, com cera escorrida e caveiras empilhadas
  const velas: THREE.Matrix4[][] = [[], [], []], fogo: { p: THREE.Vector3; l: number; a: number }[] = [];
  const alt = [0.186, 0.276, 0.116];
  const poeVela = (x: number, y: number, z: number, k = Math.floor(s() * 3), e = 1 + s() * 0.35) => {
    velas[k].push(M(x, y, z, s() * TAU, e));
    fogo.push({ p: V(x, y + alt[k] * e - 0.012, z), l: 0.05, a: 0.085 + s() * 0.03 });
  };
  for (const x of [-1, 1]) {
    for (let i = 0; i < 13; i++) poeVela(x * (3.95 + s() * 0.75), CHAO, 0.2 + s() * 2.3);
    for (let i = 0; i < 6; i++) poeVela(x * (2.75 + s() * 0.7), 0, 1.72 + s() * 0.22);
    for (let i = 0; i < 8; i++) poeVela(x * (3.8 + s() * 0.8), CHAO, -4.2 + s() * 2.6);
  }
  velas.forEach((v, i) => v.length && g.add(varias("palco_gotico", "vela_" + i, mats, v)));
  for (const [x, z] of [[-3.25, -1.15], [3.25, -1.15]] as const) {
    const c = movel("palco_gotico", "candelabro", mats);
    c.position.set(x, 0, z);
    g.add(c);
    for (const k of [-0.32, -0.16, 0, 0.16, 0.32]) {
      const y = 1.35 - Math.abs(k) * 0.18 - (k === 0 ? 0 : 0.03);
      velas[2].length = 0;
      poeVela(x + k, y - 0.02, z, 2, 0.8);
      const v = movel("palco_gotico", "vela_2", mats);
      v.position.set(x + k, y - 0.02, z);
      v.scale.setScalar(0.8);
      g.add(v);
    }
  }
  const chamas = new Fogo(fogo);
  g.add(chamas.malha);
  const cr: THREE.Matrix4[] = [], qx: THREE.Matrix4[] = [];
  for (const x of [-1, 1])
    for (let i = 0; i < 26; i++) {
      const n = i < 13 ? 0 : i < 21 ? 1 : 2, a = s() * TAU, q = (0.62 - n * 0.2) * Math.sqrt(s());
      cr.push(M(x * 4.55 + Math.cos(a) * q * 1.2, CHAO + 0.1 + n * 0.165, 3.0 + Math.sin(a) * q, s() * 0.9 - 0.45 - x * 0.35, 1, (s() - 0.5) * 0.5, (s() - 0.5) * 0.6));
      if (i % 4 === 0) qx.push(M(x * 4.55 + Math.cos(a) * 0.9, CHAO + 0.04, 3.0 + Math.sin(a) * 0.8, s() * TAU, 1, 1.5, 0));
    }
  g.add(varias("ossos_leve", "cranio_leve", osso, cr), varias("ossos_leve", "femur_leve", osso, qx));
  return {
    grupo: g, piso: "tabuas", fundo: new THREE.Color("#0a0708"),
    env: ambiente(r, "#0b0807", [{ cor: "#ff9a4a", forca: 3, pos: [-7, 0, 3], tam: [5, 2] }, { cor: "#ff9a4a", forca: 3, pos: [7, 0, 3], tam: [5, 2] }, { cor: "#7a8cc0", forca: 1.6, pos: [0, 9, 2], tam: [6, 6] }, { cor: "#c06a8a", forca: 2.2, pos: [0, 4, -9], tam: [5, 5] }]),
    luzes: {
      chave: ["#ffc48a", 230], lados: 320, contra: 280, ceu: ["#6a6488", "#3a2418", 0.95],
      pontos: [{ p: [-4.1, 0.35, 1.3], cor: "#ff8a3c", f: 16, alc: 9 }, { p: [4.1, 0.35, 1.3], cor: "#ff8a3c", f: 16, alc: 9 }, { p: [-4.1, 2.2, -5.2], cor: "viva", f: 46, alc: 13 }, { p: [4.1, 2.2, -5.2], cor: "outra", f: 46, alc: 13 }],
      nevoa: ["#120c0f", 0.045], fumaca: 0.4, tomPaleta: 0.6, exposicao: 1.0,
    },
    atualiza(t, _dt, rt, _p, c) {
      vid.uniforms.uA.value.copy(c.viva);
      vid.uniforms.uB.value.copy(c.outra);
      vid.uniforms.uT.value = t;
      vid.uniforms.uF.value = 1.1 + rt.batida * 0.9 + rt.energia * 0.6;
      chamas.u.uT.value = t;
      chamas.u.uAlt.value = 1 + rt.batida * 0.28;
    },
  };
}

/* ---------------- inferno ---------------- */

function inferno(r: THREE.WebGLRenderer, mats: Materiais, osso: THREE.Material): Local {
  const g = new THREE.Group(), s = sorte(13);
  const lava = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uP: { value: 0 }, uCor: { value: new THREE.Color("#ff4a10") }, uNev: { value: new THREE.Color("#1c0503") } },
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `uniform float uT, uP; uniform vec3 uCor, uNev; varying vec3 vW; ${RUIDO_GLSL}
      void main(){ vec2 p = vW.xz * .55; vec2 q = p + vec2(fbm2(p * .9 + uT * .035), fbm2(p * .9 + 8.3 - uT * .03)) * 1.6;
        float n = fbm2(q * 1.5), v = 1. - abs(n * 2. - 1.); float fenda = smoothstep(.80, .985, v), brasa = smoothstep(.45, .95, v);
        float cr = fbm2(q * 7.); vec3 crosta = vec3(.020, .012, .011) * (.5 + cr * 1.6);
        vec3 c = crosta + uCor * brasa * .07 * (1. + uP) + (uCor * .95 + vec3(.60, .34, .01) * fenda) * fenda * (.8 + uP * 1.1);
        float d = length(vW.xz - vec2(0., 7.)); c = mix(c, uNev, 1. - exp(-pow(d * .040, 2.))); gl_FragColor = vec4(c, 1.); }`,
  });
  const chao = new THREE.Mesh(new THREE.PlaneGeometry(70, 70).rotateX(-Math.PI / 2), lava);
  chao.position.y = CHAO + 0.02;
  g.add(chao);
  // céu de fumaça vermelha
  const ceu = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { uT: lava.uniforms.uT, uP: lava.uniforms.uP, uCor: lava.uniforms.uCor },
    vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: /* glsl */ `uniform float uT, uP; uniform vec3 uCor; varying vec3 vP; ${RUIDO_GLSL}
      void main(){ vec3 d = normalize(vP); float a = atan(d.x, -d.z); vec2 p = vec2(a * 2.2, d.y * 4.5); float n = fbm2(p + vec2(uT * .018, -uT * .035) + fbm2(p * 1.6 - uT * .02) * 1.3);
        float h = exp(-max(d.y, 0.) * 4.6); vec3 c = mix(vec3(.007, .003, .003), uCor * .15, h * smoothstep(.3, .85, n)); c += uCor * pow(n, 4.) * .26 * h * (1. + uP); gl_FragColor = vec4(c, 1.); }`,
  });
  g.add(new THREE.Mesh(new THREE.SphereGeometry(42, 48, 24), ceu));
  // agulhas de pedra em volta
  const ag: THREE.Matrix4[] = [], bl: THREE.Matrix4[] = [];
  for (let i = 0; i < 44; i++) {
    const a = -Math.PI * (0.03 + 0.94 * (i / 43)) + (s() - 0.5) * 0.08, q = 5.6 + s() * 5.5, h = 2.2 + s() * 5.2;
    ag.push(M(Math.cos(a) * q * 1.12, CHAO + h * 0.32, Math.sin(a) * q * 0.86 + 0.6, s() * TAU, [1.0 + s() * 1.6, h, 1.0 + s() * 1.6], (s() - 0.5) * 0.24, (s() - 0.5) * 0.3));
  }
  for (let i = 0; i < 30; i++) {
    const x = s() < 0.5 ? -1 : 1;
    bl.push(M(x * (3.9 + s() * 1.6), CHAO + 0.05, -3 + s() * 6.4, s() * TAU, 0.5 + s() * 0.9, s(), s()));
  }
  g.add(varias("palco_natureza", "pedra_3", mats, ag), varias("palco_natureza", "pedra_0", mats, bl));
  const cr: THREE.Matrix4[] = [];
  for (const x of [-1, 1]) for (let i = 0; i < 9; i++) cr.push(M(x * (3.75 + s() * 0.9), CHAO + 0.12 + (i % 3) * 0.05, 2.1 + s() * 1.1, (s() - 0.5) * 1.2, 1, (s() - 0.5) * 0.6, (s() - 0.5) * 0.6));
  g.add(varias("ossos_leve", "cranio_leve", osso, cr));
  // labaredas nas quinas do palco: sobem na batida
  const altas = new Fogo([-3.95, 3.95, -3.2, 3.2].map((x, i) => ({ p: V(x, CHAO, i < 2 ? 1.6 : -2.9), l: 1.25, a: 2.1 + (i % 2) * 0.25 })), true);
  const baixas = new Fogo(Array.from({ length: 22 }, () => ({ p: V((s() < 0.5 ? -1 : 1) * (4.2 + s() * 4), CHAO, -5 + s() * 7.5), l: 0.5 + s() * 0.5, a: 0.55 + s() * 0.8 })), true);
  const brasas = new Pontos(420, [-7, 7, CHAO, 6.5, -6, 4.5], 4);
  brasas.u.uTam.value = 26;
  brasas.u.uSobe.value = 0.85;
  g.add(altas.malha, baixas.malha, brasas.malha);
  let forca = 0;
  return {
    grupo: g, piso: "rocha", fundo: new THREE.Color("#0d0302"),
    env: ambiente(r, "#120403", [{ cor: "#ff4a12", forca: 5, pos: [0, -5, 2], tam: [16, 10] }, { cor: "#ff6a20", forca: 4, pos: [-8, 1, -2], tam: [4, 6] }, { cor: "#ff6a20", forca: 4, pos: [8, 1, -2], tam: [4, 6] }, { cor: "#ffb080", forca: 1.4, pos: [0, 9, 4], tam: [4, 4] }]),
    luzes: {
      chave: ["#ffb48a", 150], lados: 260, contra: 300, ceu: ["#2a0c06", "#ff3a0a", 0.4],
      pontos: [{ p: [-3.9, 0.7, 1.7], cor: "#ff5a18", f: 34, alc: 10 }, { p: [3.9, 0.7, 1.7], cor: "#ff5a18", f: 34, alc: 10 }, { p: [-3.4, 0.6, -2.9], cor: "#ff4010", f: 26, alc: 9 }, { p: [3.4, 0.6, -2.9], cor: "#ff4010", f: 26, alc: 9 }],
      nevoa: ["#1c0503", 0.04], fumaca: 0.3, tomPaleta: 0.35, exposicao: 1.0,
    },
    atualiza(t, dt, rt, _p, c) {
      forca += (Math.max(rt.batida, rt.grave * 0.5) - forca) * Math.min(1, dt * 14);
      lava.uniforms.uT.value = t;
      lava.uniforms.uP.value = forca * 0.6;
      (lava.uniforms.uCor.value as THREE.Color).set("#ff4a06").lerp(c.viva, 0.08);
      altas.u.uT.value = baixas.u.uT.value = brasas.u.uT.value = t;
      altas.u.uAlt.value = 0.35 + forca * 1.0;
      altas.u.uF.value = 0.35 + forca * 0.6;
      baixas.u.uF.value = 0.42;
      baixas.u.uAlt.value = 0.8 + forca * 0.4;
      altas.u.uCor.value.copy(lava.uniforms.uCor.value);
      baixas.u.uCor.value.copy(lava.uniforms.uCor.value);
      brasas.u.uCor.value.set("#ff7a28").lerp(c.viva, 0.25);
      brasas.u.uF.value = 1.6 + forca;
    },
  };
}

/* ---------------- neon ---------------- */

function letreiroCaveira(a: THREE.Material, b: THREE.Material) {
  const g = new THREE.Group();
  const cr: [number, number][] = [[-0.42, -0.28], [-0.62, 0.0], [-0.64, 0.38], [-0.42, 0.72], [0, 0.86], [0.42, 0.72], [0.64, 0.38], [0.62, 0.0], [0.42, -0.28], [0.36, -0.36], [0.33, -0.66], [0, -0.74], [-0.33, -0.66], [-0.36, -0.36]];
  g.add(neon(cr, a, 0.02, true), neon(circulo(-0.26, 0.17, 0.16, 12, 1.1), b, 0.018, true), neon(circulo(0.26, 0.17, 0.16, 12, 1.1), b, 0.018, true));
  g.add(neon([[-0.07, -0.16], [0, -0.02], [0.07, -0.16]], a, 0.015));
  for (const x of [-0.2, -0.07, 0.07, 0.2]) g.add(neon([[x, -0.4], [x, -0.52], [x, -0.64]], a, 0.012));
  return g;
}

function neonBeco(r: THREE.WebGLRenderer, mats: Materiais): Local {
  const g = new THREE.Group(), s = sorte(31);
  const ca = new THREE.MeshBasicMaterial(), cb = new THREE.MeshBasicMaterial(), cc = new THREE.Color("#fff");
  const asfalto = pisoGrande("rocha", "#3a3b44", 34, 12, 0.55, { roughness: 0.32, metalness: 0 });
  g.add(asfalto);
  const fundo = parede("pedra", "#5a5560", 26, 14, 1.9);
  fundo.position.set(0, 6, -6.4);
  g.add(fundo);
  for (const x of [-1, 1]) {
    const p = parede("pedra", "#4b4752", 26, 14, 1.9);
    p.position.set(x * 6.3, 6, 0);
    p.rotation.y = -x * (Math.PI / 2 - 0.12);
    g.add(p);
  }
  // letreiros
  for (const x of [-1, 1]) {
    const l = letreiroCaveira(x < 0 ? ca : cb, x < 0 ? cb : ca);
    l.position.set(x * 4.1, 2.25, -6.1);
    l.scale.setScalar(1.25);
    g.add(l);
    // ossos cruzados
    for (const k of [-1, 1]) {
      const o = neon([[-0.85, -0.5], [-0.98, -0.42], [-0.92, -0.33], [-0.8, -0.36], [0.8, 0.36], [0.92, 0.33], [0.98, 0.42], [0.85, 0.5], [0.8, 0.44], [-0.8, -0.28]].map(([a, b]) => [a, b * k] as [number, number]), x < 0 ? cb : ca, 0.012);
      o.position.set(x * 4.1, 0.72, -6.12);
      o.scale.setScalar(0.95);
      g.add(o);
    }
  }
  // tubos que contornam o palco e sobem pelas paredes
  const arco = (raio: number, z: number, c: THREE.Material, e = 0.022) => {
    const p: [number, number, number][] = [];
    for (let i = 0; i <= 24; i++) {
      const a = Math.PI * (i / 24);
      p.push([Math.cos(a) * raio, 1.7 + Math.sin(a) * raio * 0.82, z]);
    }
    g.add(neon([[raio, CHAO, z], [raio, 0.6, z], ...p, [-raio, 0.6, z], [-raio, CHAO, z]], c, e));
  };
  arco(4.75, -4.9, ca);
  arco(4.45, -4.5, cb);
  for (const x of [-1, 1]) for (let i = 0; i < 5; i++) g.add(neon([[x * 5.95, CHAO + 0.2, -4 + i * 1.7], [x * 5.95, 5.2, -4 + i * 1.7]], i % 2 ? ca : cb, 0.016));
  g.add(neon([[-3.62, -0.05, 2.23], [0, -0.05, 2.23], [3.62, -0.05, 2.23]], ca, 0.013), neon([[-3.62, -0.34, 2.24], [0, -0.34, 2.24], [3.62, -0.34, 2.24]], cb, 0.013));
  // canos, caixas e chuva fina
  for (let i = 0; i < 5; i++) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 12, 14), mats.get("grafite"));
    c.geometry.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(c.geometry.getAttribute("position").count * 3).fill(1), 3));
    c.position.set(-5.7 + i * 0.22 + (i > 2 ? 10.2 : 0), 5, -6.15);
    g.add(c);
  }
  const caixas: THREE.Matrix4[] = [];
  for (const x of [-1, 1]) for (let i = 0; i < 4; i++) caixas.push(M(x * (4.35 + (i % 2) * 0.82), CHAO + Math.floor(i / 2) * 0.752, -2.6 + s() * 0.1, -x * 0.3));
  g.add(varias("instrumentos", "gabinete", mats, caixas));
  const chuva = new Pontos(520, [-7, 7, CHAO, 8, -6, 5], 8);
  chuva.u.uSobe.value = -7;
  chuva.u.uTam.value = 11;
  g.add(chuva.malha);
  return {
    grupo: g, piso: "metal", fundo: new THREE.Color("#050409"),
    env: ambiente(r, "#07060d", [{ cor: "#ff2fa0", forca: 6, pos: [-7, 3, -3], tam: [1, 9] }, { cor: "#22d0ff", forca: 6, pos: [7, 3, -3], tam: [1, 9] }, { cor: "#8a6aff", forca: 2.6, pos: [0, 9, 0], tam: [9, 2] }, { cor: "#ffffff", forca: 1.0, pos: [0, 5, 9], tam: [5, 2] }]),
    luzes: {
      chave: ["#dfe4ff", 170], lados: 430, contra: 360, ceu: ["#3a3560", "#1a1420", 0.55],
      pontos: [{ p: [-4.3, 2.3, -4.6], cor: "viva", f: 42, alc: 11 }, { p: [4.3, 2.3, -4.6], cor: "outra", f: 42, alc: 11 }, { p: [-4.6, 0.8, 2.6], cor: "outra", f: 20, alc: 8 }, { p: [4.6, 0.8, 2.6], cor: "viva", f: 20, alc: 8 }],
      nevoa: ["#0b0814", 0.042], fumaca: 0.45, tomPaleta: 1, exposicao: 1.0,
    },
    atualiza(t, _dt, rt, _p, c) {
      const pisca = Math.sin(t * 61) * Math.sin(t * 3.1) > 0.93 ? 0.35 : 1;
      ca.color.copy(c.viva).lerp(cc, 0.12).multiplyScalar(3.4 * pisca * (0.75 + rt.batida * 0.7));
      cb.color.copy(c.outra).lerp(cc, 0.12).multiplyScalar(3.4 * (0.75 + rt.agudo * 0.8));
      chuva.u.uT.value = t;
      chuva.u.uCor.value.copy(c.outra).lerp(cc, 0.5);
      chuva.u.uF.value = 0.35;
    },
  };
}

/* ---------------- cemitério ---------------- */

function cemiterio(r: THREE.WebGLRenderer, mats: Materiais, osso: THREE.Material): Local {
  const g = new THREE.Group(), s = sorte(41);
  g.add(pisoGrande("chao", "#8f9196", 50, 24, 1.5));
  const ceu = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { uT: { value: 0 }, uCor: { value: new THREE.Color("#5a76b0") }, uP: { value: 0 } },
    vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: /* glsl */ `uniform float uT, uP; uniform vec3 uCor; varying vec3 vP; ${RUIDO_GLSL}
      void main(){ vec3 d = normalize(vP); vec3 lu = normalize(vec3(-.36, .40, -1.)); float c0 = dot(d, lu), ang = acos(clamp(c0, -1., 1.));
        vec2 p = vec2(atan(d.x, -d.z) * 3., d.y * 7.); float n = fbm2(p + vec2(uT * .012, 0.) + fbm2(p * 1.7 + uT * .01) * .9);
        vec3 c = mix(vec3(.004, .006, .013), uCor * .20, exp(-max(d.y, 0.) * 3.2));
        c += uCor * (.34 * exp(-ang * 5.) + .05 * exp(-ang * 1.4)) * (.45 + n) * (1. + uP * .5);
        c = mix(c, c * .35 + uCor * .16 * exp(-ang * 2.2), smoothstep(.5, .85, n) * .75);
        vec3 lx = normalize(cross(lu, vec3(0, 1, 0))), ly = cross(lx, lu); vec2 q = vec2(dot(d, lx), dot(d, ly)) / .115;
        float disco = smoothstep(1., .965, length(q)); float cra = fbm2(q * 2.3 + 4.) * .6 + fbm2(q * 6. + 9.) * .4;
        c = mix(c, vec3(1.12, 1.08, .96) * (.50 + .75 * smoothstep(.30, .66, cra)) * (1. - .25 * dot(q, q)), disco * (1. - .55 * smoothstep(.55, .8, n)));
        vec2 e = floor(p * 26.); float st = step(.985, h12(e)) * (.4 + .6 * h12(e + 3.)) * smoothstep(.22, .0, length((fract(p * 26.) - .5) * vec2(1., .55))); c += st * .8 * smoothstep(.05, .4, d.y) * (1. - disco) * (1. - smoothstep(.4, .65, n)) * (.7 + .3 * sin(uT * 2. + e.x));
        gl_FragColor = vec4(c, 1.); }`,
  });
  g.add(new THREE.Mesh(new THREE.SphereGeometry(44, 64, 32), ceu));
  const arv: [string, number, number, number, number][] = [["arvore_a", -5.6, -3.4, 0.4, 1.75], ["arvore_b", 5.5, -3.9, 2.2, 1.8], ["arvore_b", -8.6, -8, 4, 2.1], ["arvore_a", 8.8, -8.4, 1.3, 2.0], ["arvore_a", 2.6, -11, 3.2, 1.9]];
  for (const n of ["arvore_a", "arvore_b"]) g.add(varias("palco_natureza", n, mats, arv.filter((a) => a[0] === n).map((a) => M(a[1], CHAO, a[2], a[3], a[4]))));
  const lug = (n: number, rx: number) => {
    const l: THREE.Matrix4[] = [];
    while (l.length < n) {
      const x = (s() - 0.5) * 24, z = -13 + s() * 15.5;
      if (Math.abs(x) < 4.2 && z > -3.4) continue;
      if (Math.abs(x) < 3 && z > -4.5) continue;
      l.push(M(x, CHAO - 0.02, z, (s() - 0.5) * 0.7, 0.85 + s() * 0.4, (s() - 0.5) * rx, (s() - 0.5) * rx));
    }
    return l;
  };
  g.add(varias("palco_cemiterio", "lapide_a", mats, lug(17, 0.24)), varias("palco_cemiterio", "lapide_b", mats, lug(12, 0.2)), varias("palco_cemiterio", "cruz", mats, lug(13, 0.26)));
  const gr: THREE.Matrix4[] = [];
  for (let i = 0; i < 18; i++) gr.push(M(-10.2 + i * 1.2, CHAO, -6.2 + Math.sin(i * 1.7) * 0.05, Math.sin(i * 2.3) * 0.03, 1.15, Math.sin(i * 3.1) * 0.03));
  g.add(varias("palco_cemiterio", "grade", mats, gr));
  // caixão aberto encostado no palco
  for (const x of [-1, 1]) {
    const c = movel("palco_cemiterio", "caixao", mats);
    c.position.set(x * 4.25, CHAO + 0.05, 1.0);
    c.rotation.set(-0.16, -x * 0.5, x * 0.03);
    const t = movel("palco_cemiterio", "tampa", mats);
    t.position.set(x * 4.98, CHAO, 1.25);
    t.rotation.set(-0.2, -x * 0.95, x * 0.12);
    g.add(c, t);
  }
  const mor: THREE.Matrix4[] = [], cr: THREE.Matrix4[] = [];
  for (let i = 0; i < 20; i++) mor.push(M((s() < 0.5 ? -1 : 1) * (4 + s() * 5), CHAO, -5 + s() * 8, s() * TAU, 0.3 + s() * 0.5, s(), s()));
  for (let i = 0; i < 14; i++) cr.push(M((s() < 0.5 ? -1 : 1) * (3.8 + s() * 1.6), CHAO + 0.09, 1.9 + s() * 1.2, (s() - 0.5) * 1.4, 1, (s() - 0.5) * 0.7, (s() - 0.5) * 0.9));
  g.add(varias("palco_natureza", "pedra_1", mats, mor), varias("ossos_leve", "cranio_leve", osso, cr));
  const almas = new Pontos(70, [-7, 7, CHAO + 0.2, 4.2, -7, 3], 17);
  almas.u.uTam.value = 60;
  almas.u.uSobe.value = 0.16;
  almas.u.uPisca.value = 0.7;
  g.add(almas.malha);
  const lua = new THREE.Color("#7d9ad6");
  return {
    grupo: g, piso: "tabuas", fundo: new THREE.Color("#060810"),
    env: ambiente(r, "#0a0e18", [{ cor: "#bcd0ff", forca: 4, pos: [-4, 6, -9], tam: [4, 4] }, { cor: "#4a68a8", forca: 1.4, pos: [0, 9, 0], tam: [14, 14] }, { cor: "#ffd9b0", forca: 0.7, pos: [3, 2, 9], tam: [4, 3] }]),
    luzes: {
      chave: ["#c9d6ff", 170], lados: 300, contra: 460, ceu: ["#5a70a8", "#1a1c20", 0.85],
      pontos: [{ p: [-4.6, 0.6, 1.6], cor: "viva", f: 9, alc: 7 }, { p: [4.6, 0.6, 1.6], cor: "outra", f: 9, alc: 7 }, { p: [-5, 1.6, -4], cor: "#7d9ad6", f: 24, alc: 11 }, { p: [5, 1.6, -4], cor: "#7d9ad6", f: 24, alc: 11 }],
      nevoa: ["#0e1422", 0.05], fumaca: 0.75, tomPaleta: 0.5, exposicao: 1.05,
    },
    atualiza(t, _dt, rt, _p, c) {
      ceu.uniforms.uT.value = t;
      ceu.uniforms.uP.value = rt.batida;
      (ceu.uniforms.uCor.value as THREE.Color).copy(lua).lerp(c.viva, 0.28);
      almas.u.uT.value = t;
      almas.u.uCor.value.copy(c.viva).lerp(lua, 0.45);
      almas.u.uF.value = 0.5 + lim(rt.medio) * 0.9;
    },
  };
}

export const LOCAIS: Record<NomeLocal, (r: THREE.WebGLRenderer, m: Materiais, osso: THREE.Material) => Local> = { cripta, inferno, neon: neonBeco, cemiterio };
export const ROTULOS: Record<NomeLocal, string> = { cripta: "Cripta", inferno: "Inferno", neon: "Beco neon", cemiterio: "Cemitério" };

/** Escolhe o lugar pelo estilo da música; sem estilo, pelas cores da capa. */
export function localPara(genero: string | undefined, p: Paleta, id: number): NomeLocal {
  const g = (genero ?? "").toLowerCase();
  if (/metal|hard rock|punk|hardcore|grunge|industrial/.test(g)) return "inferno";
  if (/eletr|electr|dance|house|techno|trance|pop|hip|rap|trap|funk|r&b|reggaeton|disco|k-pop|synth/.test(g)) return "neon";
  if (/class|cl[aá]ss|jazz|blues|soul|gospel|crist|christian|trilha|soundtrack|goth|opera|instrumental|new age/.test(g)) return "cripta";
  if (/rock|alternativ|indie|folk|country|sertanej|mpb|brasil|samba|pagode|singer|reggae|forr/.test(g)) return "cemiterio";
  const h = { h: 0, s: 0, l: 0 };
  p.viva.getHSL(h);
  if (h.s < 0.3) return id % 2 ? "cripta" : "cemiterio";
  if (h.h < 0.09 || h.h > 0.95) return "inferno";
  if (h.h > 0.72) return "neon";
  if (h.h > 0.42) return id % 2 ? "cemiterio" : "neon";
  return id % 2 ? "cripta" : "inferno";
}
