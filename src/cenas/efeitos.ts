import * as THREE from "three";
import { RUIDO_GLSL, sorte, V, TAU } from "../motor/util";

/* ---------- telão de LED ---------- */

function semSinal() {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d")!;
  const barras = ["#c0c0c0", "#c0c000", "#00c0c0", "#00c000", "#c000c0", "#c00000", "#0000c0"];
  barras.forEach((k, i) => {
    g.fillStyle = k;
    g.fillRect((i * 512) / 7, 0, 512 / 7 + 1, 350);
  });
  ["#0000c0", "#131313", "#c000c0", "#131313", "#00c0c0", "#131313", "#c0c0c0"].forEach((k, i) => {
    g.fillStyle = k;
    g.fillRect((i * 512) / 7, 350, 512 / 7 + 1, 40);
  });
  const d = g.createLinearGradient(0, 0, 512, 0);
  d.addColorStop(0, "#000");
  d.addColorStop(1, "#ddd");
  g.fillStyle = d;
  g.fillRect(0, 390, 512, 122);
  g.fillStyle = "#050505";
  g.fillRect(70, 196, 372, 112);
  g.fillStyle = "#f2f2f2";
  g.textAlign = "center";
  g.font = '700 58px "Instrument Sans Variable", sans-serif';
  g.fillText("SEM SINAL", 256, 256);
  g.font = '500 23px "Instrument Sans Variable", sans-serif';
  g.fillText("procurando a próxima faixa", 256, 289);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
let sinal: THREE.CanvasTexture | undefined;

export class Telao {
  readonly mat: THREE.ShaderMaterial;
  readonly malha: THREE.Mesh;
  constructor(lado: number, readonly semente = 0, celulas = 150) {
    sinal ??= semSinal();
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uA: { value: null }, uB: { value: null }, uTroca: { value: 0 }, uErro: { value: 0 }, uSem: { value: 0 }, uSinal: { value: sinal }, uT: { value: 0 }, uForca: { value: 1.25 },
        uPulso: { value: 0 }, uCel: { value: celulas }, uSe: { value: semente }, uEsp: { value: new Float32Array(48) }, uBarras: { value: 0 }, uCor: { value: new THREE.Color("#fff") }, uCor2: { value: new THREE.Color("#fff") }, uLiga: { value: 1 },
      },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uA, uB, uSinal; uniform float uTroca, uErro, uSem, uT, uForca, uPulso, uCel, uSe, uBarras, uLiga; uniform float uEsp[48]; uniform vec3 uCor, uCor2; varying vec2 vUv;
        ${RUIDO_GLSL}
        vec3 img(vec2 p){ vec3 a = texture2D(uA, p).rgb, b = texture2D(uB, p).rgb; return mix(a, b, uTroca); }
        void main(){
          vec2 cel = (floor(vUv * uCel) + .5) / uCel;
          float larg = fwidth(vUv.x) * uCel;
          vec2 p = mix(cel, vUv, smoothstep(.35, .9, larg) * .0);
          float e = uErro, tq = floor(uT * 17.) + uSe * 13.;
          float fx = floor(p.y * (10. + 26. * h12(vec2(tq, 2.)))), pu = step(1. - e * .62, h12(vec2(fx, tq)));
          p.x += (h12(vec2(fx * 1.7, tq + 3.)) - .5) * pu * .7 * e;
          p.y += e * e * (fract(uT * 1.7 + uSe) - .5) * step(.55, h12(vec2(floor(uT * 5.), 9. + uSe)));
          p.x += sin(p.y * 40. + uT * 30.) * .006 * e;
          p = fract(p);
          p = (p - .5) * (1. - uPulso * .028) + .5;
          float s = .004 + e * .035 * h12(vec2(tq, 5.));
          vec3 c = vec3(img(p + vec2(s * e, 0)).r, img(p).g, img(p - vec2(s * e, 0)).b);
          vec3 sem = texture2D(uSinal, fract(p + vec2(0, 0))).rgb;
          float chuv = h12(floor(vUv * uCel) + fract(uT * 9.7) * 91.);
          c = mix(c, sem, uSem);
          c = mix(c, vec3(chuv * .9), clamp(e * .55 * step(.35, h12(vec2(floor(uT * 9.), 4. + uSe))) + pu * e * .35, 0., 1.));
          float rolo = smoothstep(.12, 0., abs(fract(vUv.y + uT * .35) - .5)) * e;
          c += rolo * .22;
          if (uBarras > 0.) {
            float n = 24., k = floor(vUv.x * n), v = uEsp[int(k * 2.)] * 1.05 + .02;
            float dentro = step(abs(fract(vUv.x * n) - .5), .36) * step(vUv.y, v * uBarras) * step(.25, fract(vUv.y * 34.));
            c = mix(c, c * .28 + mix(uCor, uCor2, vUv.y * 1.3) * dentro * 1.5, uBarras);
          }
          vec2 q = fract(vUv * uCel) - .5;
          float pt = smoothstep(.52, .30, length(q)) * 1.45;
          c *= mix(pt, .92, smoothstep(.22, .55, larg));
          c *= .94 + .06 * sin(vUv.y * 420. + uT * 6.);
          c = pow(c, vec3(1.12)) * uForca * (1. + uPulso * .22) * uLiga;
          gl_FragColor = vec4(c, 1.);
        }`,
    });
    this.malha = new THREE.Mesh(new THREE.PlaneGeometry(lado, lado), this.mat);
  }
  capa(t: THREE.Texture) {
    const u = this.mat.uniforms;
    u.uB.value = t;
    u.uA.value ??= t;
  }
  /** A nova arte vira a oficial. */
  assume() {
    const u = this.mat.uniforms;
    u.uA.value = u.uB.value;
    u.uTroca.value = 0;
  }
}

/* ---------- facho de luz ---------- */

const geoFeixe = new THREE.CylinderGeometry(0.09, 1, 1, 40, 12, true).translate(0, -0.5, 0);
geoFeixe.userData.comum = true;

export class Feixe {
  readonly malha: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  constructor(comp = 8, raio = 0.75) {
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uCor: { value: new THREE.Color() }, uF: { value: 1 }, uT: { value: 0 } },
      vertexShader: `varying float vL; varying vec3 vN, vV, vW; void main(){ vL = -position.y; vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `uniform vec3 uCor; uniform float uF, uT; varying float vL; varying vec3 vN, vV, vW; ${RUIDO_GLSL}
        void main(){ float f = pow(abs(dot(normalize(vN), normalize(vV))), 3.4);
          float q = pow(1. - vL, 1.7) * smoothstep(0., .02, vL);
          float n = .45 + .85 * rd3(vW * vec3(1.1, .8, 1.1) + vec3(uT * .22, -uT * .12, uT * .1));
          gl_FragColor = vec4(uCor * f * q * n * uF, 1.); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    this.malha = new THREE.Mesh(geoFeixe, this.mat);
    this.malha.scale.set(raio, comp, raio);
    this.malha.renderOrder = 5;
  }
}

/* ---------- fumaça ---------- */

export class Fumaca {
  readonly grupo = new THREE.Group();
  readonly u = { uT: { value: 0 }, uCor: { value: new THREE.Color("#556") }, uCor2: { value: new THREE.Color("#556") }, uF: { value: 0.5 } };
  constructor(area: [number, number, number, number, number, number], n: number, tam: [number, number], id = 3) {
    const r = sorte(id), g = new THREE.InstancedBufferGeometry();
    const p = new THREE.PlaneGeometry(1, 1);
    g.index = p.index;
    g.setAttribute("position", p.getAttribute("position"));
    g.setAttribute("uv", p.getAttribute("uv"));
    const onde = new Float32Array(n * 4), sem = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      onde.set([area[0] + r() * (area[1] - area[0]), area[2] + r() * (area[3] - area[2]), area[4] + ((i + r()) / n) * (area[5] - area[4]), tam[0] + r() * (tam[1] - tam[0])], i * 4);
      sem[i] = r() * 100;
    }
    g.setAttribute("onde", new THREE.InstancedBufferAttribute(onde, 4));
    g.setAttribute("sem", new THREE.InstancedBufferAttribute(sem, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: this.u,
      vertexShader: `attribute vec4 onde; attribute float sem; uniform float uT; varying vec2 vUv; varying float vS, vX;
        void main(){ vUv = uv; vS = sem; vec3 c = onde.xyz; c.x += sin(uT * .05 + sem) * 1.1; vX = c.x; vec4 v = viewMatrix * vec4(c, 1.); v.xy += position.xy * onde.w * vec2(1.7, .8); gl_Position = projectionMatrix * v; }`,
      fragmentShader: /* glsl */ `uniform float uT, uF; uniform vec3 uCor, uCor2; varying vec2 vUv; varying float vS, vX; ${RUIDO_GLSL}
        void main(){ vec2 d = vUv - .5; float b = smoothstep(.5, .08, length(d)); if (b < .002) discard;
          float n = fbm2(vUv * 2.6 + vec2(uT * .035 + vS, vS * 1.7 - uT * .02)); n = smoothstep(.28, .78, n);
          gl_FragColor = vec4(mix(uCor, uCor2, smoothstep(-2.5, 2.5, vX)), n * b * b * uF); }`,
      transparent: true, depthWrite: false,
    });
    const malha = new THREE.Mesh(g, m);
    malha.frustumCulled = false;
    malha.renderOrder = 4;
    this.grupo.add(malha);
  }
}

/* ---------- partículas soltas (brasas, poeira, vaga-lumes) ---------- */

export class Pontos {
  readonly malha: THREE.Points;
  readonly u = { uT: { value: 0 }, uCor: { value: new THREE.Color("#f80") }, uF: { value: 1 }, uTam: { value: 20 }, uSobe: { value: 0.5 }, uPisca: { value: 0 }, uAlt: { value: 4 } };
  constructor(n: number, area: [number, number, number, number, number, number], id = 9) {
    const r = sorte(id), p = new Float32Array(n * 3), s = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      p.set([area[0] + r() * (area[1] - area[0]), area[2] + r() * (area[3] - area[2]), area[4] + r() * (area[5] - area[4])], i * 3);
      s[i] = r();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    g.setAttribute("sem", new THREE.BufferAttribute(s, 1));
    this.u.uAlt.value = area[3] - area[2];
    const m = new THREE.ShaderMaterial({
      uniforms: { ...this.u, uBase: { value: area[2] } },
      vertexShader: `attribute float sem; uniform float uT, uTam, uSobe, uPisca, uAlt, uBase; varying float vA;
        void main(){ vec3 p = position; float f = 6.2832 * sem;
          float h = mod(p.y - uBase + uT * uSobe * (.4 + sem), uAlt); p.y = uBase + h;
          p.x += sin(uT * (.4 + sem) + f) * .35 + sin(uT * .9 + f * 3.) * .12; p.z += cos(uT * (.35 + sem * .6) + f) * .3; if (uSobe == 0.) p.y += sin(uT * .7 + f * 2.) * .16;
          vA = smoothstep(0., .1, h / uAlt) * smoothstep(1., .55, h / uAlt);
          float pi = pow(max(0., sin(uT * (.8 + sem * 1.3) + f * 5.)), 3.);
          vA = uSobe == 0. ? mix(.7, pi, uPisca) : mix(vA, vA * pi, uPisca);
          vec4 v = viewMatrix * vec4(p, 1.); gl_PointSize = uTam * (.45 + sem) / -v.z; gl_Position = projectionMatrix * v; }`,
      fragmentShader: `uniform vec3 uCor; uniform float uF; varying float vA; void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = exp(-d * d * 7.) + exp(-d * d * 1.8) * .16 * (1. - d); gl_FragColor = vec4(uCor * a * vA * uF, 1.); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.malha = new THREE.Points(g, m);
    this.malha.frustumCulled = false;
    this.malha.renderOrder = 6;
  }
}

/* ---------- fogo ---------- */

/** Chamas de vela ou labaredas: cartões que olham para a câmera, um desenho para todas. */
export class Fogo {
  readonly malha: THREE.Mesh;
  readonly u = { uT: { value: 0 }, uF: { value: 1 }, uCor: { value: new THREE.Color("#ff7a20") }, uAlt: { value: 1 } };
  constructor(lugares: { p: THREE.Vector3; l: number; a: number }[], agitado = false) {
    const p = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), g = new THREE.InstancedBufferGeometry();
    g.index = p.index;
    g.setAttribute("position", p.getAttribute("position"));
    g.setAttribute("uv", p.getAttribute("uv"));
    const o = new Float32Array(lugares.length * 4), t = new Float32Array(lugares.length);
    lugares.forEach((x, i) => {
      o.set([x.p.x, x.p.y, x.p.z, x.l], i * 4);
      t[i] = x.a;
    });
    g.setAttribute("onde", new THREE.InstancedBufferAttribute(o, 4));
    g.setAttribute("alto", new THREE.InstancedBufferAttribute(t, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: this.u,
      vertexShader: `attribute vec4 onde; attribute float alto; uniform float uAlt; varying vec2 vUv; varying float vS;
        void main(){ vUv = uv; vS = onde.x * 7.1 + onde.z * 3.7; vec3 l = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0]));
          vec3 w = (modelMatrix * vec4(onde.xyz, 1.)).xyz + l * position.x * onde.w + vec3(0, position.y * alto * uAlt, 0); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
      fragmentShader: /* glsl */ `uniform float uT, uF; uniform vec3 uCor; varying vec2 vUv; varying float vS; ${RUIDO_GLSL}
        void main(){ vec2 p = vec2((vUv.x - .5) * 2., vUv.y);
          ${agitado
            ? `float n = fbm2(vec2(p.x * 1.6 + vS, p.y * 2.2 - uT * 2.6)); p.x += (n - .5) * 1.5 * p.y; float f = 1. - length(vec2(p.x * (1.15 + p.y * .7), max(p.y - .16, (.16 - p.y) * 3.) * 1.05)); f = f * 1.5 + (n - .5) * 1.5 * p.y;
          float a = smoothstep(.12, .8, f); vec3 c = mix(uCor * vec3(1., .55, .3), uCor * 1.2 + vec3(.35, .42, .05), smoothstep(.35, 1.1, f)); gl_FragColor = vec4(c * a * 1.5 * uF, 1.); }`
            : `p.x += (sin(uT * 7. + vS) * .10 + sin(uT * 13.7 + vS * 2.) * .05) * p.y * p.y; float w = .62 * sin(clamp(p.y * 1.02, 0., 1.) * 3.1416) * (1.15 - p.y * .75); float f = 1. - abs(p.x) / max(w, .001);
          float a = smoothstep(0., .5, f) * smoothstep(0., .08, p.y); vec3 c = mix(uCor, vec3(1., .82, .5), smoothstep(.2, .9, f)); c = mix(vec3(.1, .2, .9), c, smoothstep(.0, .25, p.y));
          float h = exp(-dot(vec2(p.x, (p.y - .4) * 1.4), vec2(p.x, (p.y - .4) * 1.4)) * 5.) * .10; gl_FragColor = vec4((c * a * 5. + uCor * h) * uF * (.9 + .1 * sin(uT * 11. + vS)), 1.); }`}
      `,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.malha = new THREE.Mesh(g, m);
    this.malha.frustumCulled = false;
    this.malha.renderOrder = 6;
  }
}

/** Letreiro de neon: tubo que segue uma curva. */
export function neon(pts: [number, number, number?][], mat: THREE.Material, raio = 0.014, fecha = false) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => V(p[0], p[1], p[2] ?? 0)), fecha, "catmullrom", 0.5);
  const m = new THREE.Mesh(new THREE.TubeGeometry(c, pts.length * 10, raio, 8, fecha), mat);
  return m;
}

export function circulo(x: number, y: number, r: number, n = 14, ex = 1): [number, number][] {
  return Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * TAU) * r * ex, y + Math.sin((i / n) * TAU) * r]);
}

/* ---------- plantas ---------- */

/** Folhagem que balança: a segunda coordenada de textura diz quanto cada ponto se mexe. */
export function folhagem(vento: THREE.IUniform, forca: THREE.IUniform) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.uVt = vento;
    s.uniforms.uVf = forca;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform float uVt, uVf;").replace(
      "#include <begin_vertex>",
      `vec3 transformed = position; vec3 lug = vec3(0.);
       #ifdef USE_INSTANCING
         lug = instanceMatrix[3].xyz;
       #endif
       float ba = uv.y * uv.y * uVf;
       transformed.x += (sin(uVt * 1.1 + lug.x * 1.9 + lug.z * 1.3) * .055 + sin(uVt * 2.7 + lug.x * 5. + position.y * 3.) * .018) * ba;
       transformed.z += sin(uVt * .9 + lug.z * 2.3 + 1.) * .04 * ba;`,
    );
    // luz que atravessa a folha
    s.fragmentShader = s.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * .035;");
  };
  m.defines = { ...m.defines, USE_UV: "" };
  return m;
}
