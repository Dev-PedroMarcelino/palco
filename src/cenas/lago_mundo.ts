import * as THREE from "three";
import { RUIDO_GLSL, V } from "../motor/util";

export type Hora = "noite" | "entardecer" | "manha";

export interface Clima {
  topo: string;
  horizonte: string;
  brilho: string;
  astro: [number, number, number];
  luz: [string, number];
  ceu: [string, string, number];
  agua: string;
  mata: [string, string];
  nevoa: [string, number];
  estrelas: number;
  exposicao: number;
  quente: number;
  vaga: number;
}

export const HORAS: Record<Hora, Clima> = {
  noite: { topo: "#040a1a", horizonte: "#1c3a5c", brilho: "#8fb4e6", astro: [-3.6, 4.6, -4.4], luz: ["#a8c4ff", 2.6], ceu: ["#4a6c9c", "#10160f", 0.75], agua: "#04141c", mata: ["#030a10", "#143048"], nevoa: ["#10263c", 0.045], estrelas: 1, exposicao: 1.08, quente: 1, vaga: 1 },
  entardecer: { topo: "#2b2454", horizonte: "#f08a56", brilho: "#ffbe7a", astro: [-4.6, 2.5, -4.2], luz: ["#ffb27a", 4.4], ceu: ["#a583ac", "#3c2a1e", 0.95], agua: "#1a1626", mata: ["#170f20", "#8a4a52"], nevoa: ["#a85f58", 0.03], estrelas: 0.18, exposicao: 0.95, quente: 0.75, vaga: 0.7 },
  manha: { topo: "#6da5c9", horizonte: "#f1e2c2", brilho: "#fff0cf", astro: [-4.2, 3.6, -3.4], luz: ["#ffedcc", 4.6], ceu: ["#c3dbe8", "#55613a", 1.25], agua: "#1b3a3c", mata: ["#28443c", "#a9c4b8"], nevoa: ["#cfdccb", 0.04], estrelas: 0, exposicao: 0.82, quente: 0.25, vaga: 0.12 },
};

/** Meia largura da água em cada profundidade: canal estreito entre os músicos, lago largo ao fundo. */
export function margem(z: number) {
  const s = (a: number, b: number) => {
    const t = Math.min(1, Math.max(0, (z - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  return 0.8 + 0.42 * s(1.0, 3.2) + 0.95 * s(-0.2, -2.4) + 4.6 * s(-1.6, -5.4) + 0.10 * Math.sin(z * 2.7) + 0.05 * Math.sin(z * 6.1 + 1);
}

export function altura(x: number, z: number) {
  const lado = x > 0 ? 0.04 * Math.sin(z * 3.3) : 0.05 * Math.sin(z * 2.3 + 2);
  const d = Math.max(Math.abs(x) - margem(z) + lado, -10.6 - z);
  const mole = Math.sin(x * 3.1 + z * 1.7) * Math.cos(z * 2.9 - x) * 0.022 + Math.sin(x * 7.3) * Math.sin(z * 6.7) * 0.009;
  if (d < 0) return Math.max(-0.4, d * 0.55) + mole * 0.5;
  return 0.2 * (1 - Math.exp(-d * 3.4)) + Math.max(0, d - 1.2) * 0.12 + mole * Math.min(1, d * 4);
}

export function terreno() {
  const n = 190, g = new THREE.PlaneGeometry(26, 20, n, n).rotateX(-Math.PI / 2).translate(0, 0, -5.4);
  const p = g.getAttribute("position"), uv = g.getAttribute("uv"), c = new Float32Array(p.count * 3), k = new THREE.Color(), lodo = new THREE.Color("#4a4030"), musgo = new THREE.Color("#6f9a48"), terra = new THREE.Color("#8d7b5c");
  for (let i = 0; i < p.count; i++) {
    // mais pontos perto do meio, onde a câmera olha
    const x = p.getX(i), x2 = Math.sign(x) * 13 * Math.pow(Math.abs(x) / 13, 1.7), z = p.getZ(i), t = (4.6 - z) / 20, z2 = 4.6 - 20 * Math.pow(t, 1.5), h = altura(x2, z2);
    p.setXYZ(i, x2, h, z2);
    uv.setXY(i, x2 * 0.75, z2 * 0.75);
    const m = 0.5 + 0.5 * Math.sin(x2 * 2.1 + Math.sin(z2 * 1.7) * 2);
    k.copy(lodo).lerp(terra, Math.min(1, Math.max(0, h * 9))).lerp(musgo, Math.min(0.95, Math.max(0, (h - 0.035) * 9)) * (0.62 + 0.38 * m));
    c.set([k.r, k.g, k.b], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(c, 3));
  g.computeVertexNormals();
  return g;
}

const VERT = `varying vec3 vP; varying vec2 vUv; void main(){ vP = position; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;

export function ceu() {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { uT: { value: 0 }, uTopo: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uBri: { value: new THREE.Color() }, uAstro: { value: V(0, 1, 0) }, uEst: { value: 1 }, uFundo: { value: 0 } },
    vertexShader: VERT,
    fragmentShader: /* glsl */ `uniform float uT, uEst, uFundo; uniform vec3 uTopo, uHor, uBri, uAstro; varying vec3 vP; ${RUIDO_GLSL}
      void main(){ vec3 d = normalize(vP); float y = max(d.y, 0.);
        vec3 c = mix(uHor, uTopo, pow(smoothstep(0., .62, y), .62));
        vec2 p = vec2(atan(d.x, -d.z) * 2.4, y * 6.); float n = fbm2(p * vec2(1., 2.1) + vec2(uT * .008, 0.) + fbm2(p * 1.4 - uT * .006));
        float ang = acos(clamp(dot(d, uAstro), -1., 1.)); c += uBri * (.55 * exp(-ang * 3.2) + .10 * exp(-ang * 1.1));
        float nu = smoothstep(.45, .8, n); c = mix(c, mix(c * .7, uBri * .55 + c * .4, exp(-ang * 1.6)), nu * .55);
        vec3 g = floor(d * 130.), f = fract(d * 130.) - .5; float s = step(.9965, h13(g)) * smoothstep(.42, .05, length(f)); c += s * uEst * smoothstep(.03, .35, y) * (1. - nu) * (.55 + .45 * sin(uT * 1.7 + h13(g + 4.) * 40.)) * vec3(.9, .95, 1.1);
        gl_FragColor = vec4(c * (1. + uFundo), 1.); }`,
  });
  const o = new THREE.Mesh(new THREE.SphereGeometry(48, 48, 24), m);
  o.renderOrder = -10;
  return { o, u: m.uniforms };
}

/** Pinheiral ao longe: três cortinas de silhuetas com neblina entre elas. */
export function mata() {
  const g = new THREE.Group(), us: Record<string, THREE.IUniform>[] = [];
  for (let k = 0; k < 3; k++) {
    const u = { uT: { value: 0 }, uPe: { value: new THREE.Color() }, uTopo: { value: new THREE.Color() }, uK: { value: k } };
    const m = new THREE.ShaderMaterial({
      uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: VERT,
      fragmentShader: /* glsl */ `uniform float uT, uK; uniform vec3 uPe, uTopo; varying vec2 vUv; varying vec3 vP; ${RUIDO_GLSL}
        float pinho(vec2 p, float id){ float s = h12(vec2(id, uK * 7. + 3.)), x = (id + .5 + (s - .5) * .8), h = (.42 + .58 * h12(vec2(id, 9. + uK))) * (.75 + .35 * rd2(vec2(id * .13, uK)));
          float t = 1. - p.y / h; if (t < 0.) return 0.; float lado = sign(p.x - x), d = abs(p.x - x);
          float yy = p.y * 30. / (.55 + h) + s * 7. - d * 1.3 + lado * .37 + rd2(vec2(p.y * 40., id * 3. + lado)) * .9, an = floor(yy), de = fract(yy);
          float l = (.05 + pow(t, .82) * .86) * (.42 + .58 * pow(1. - de, .8)) * (.62 + .55 * h12(vec2(an, id * 2. + lado))); l += (rd2(vec2(p.x * 26., p.y * 160.)) - .5) * .16 * (t + .1);
          return smoothstep(.07, 0., d - l - .012) * step(d, 1.4); }
        void main(){ float n = 46. + uK * 14.; vec2 p = vec2(vUv.x * n, vUv.y); float i = floor(p.x), a = 0.; for (float k = -1.; k <= 1.; k++) a = max(a, pinho(p, i + k));
          a = max(a, smoothstep(.02, -.01, p.y - .16 - .05 * rd2(vec2(p.x * .7, uK))));
          float nev = smoothstep(.34, .02, p.y + .10 * (fbm2(vec2(vUv.x * 14. + uT * .012, uK)) - .5)); vec3 c = mix(uPe, uTopo, clamp(nev * (.55 + uK * .16) + uK * .21, 0., 1.)); if (a < .01) discard; gl_FragColor = vec4(c, a); }`,
    });
    const r = 13 + k * 3.4, h = 3.5 + k * 1.5, c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 64, 1, true, Math.PI - 1.15, 2.3), m);
    c.position.set(0, h / 2 - 0.1, 1.2);
    c.renderOrder = -8 + (2 - k);
    g.add(c);
    us.push(u);
  }
  return { g, us };
}

export const ANEIS = 14;

export function aguaMat(rt: THREE.Texture, matriz: THREE.Matrix4) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uRef: { value: rt }, uMat: { value: matriz }, uT: { value: 0 }, uAnel: { value: Array.from({ length: ANEIS }, () => new THREE.Vector4(0, 0, -99, 0)) }, uFundo: { value: new THREE.Color() }, uAgita: { value: 0 }, uChuva: { value: 0 },
      uCor: { value: new THREE.Color() }, uLuz: { value: V(0, 1, 0) }, uLuzCor: { value: new THREE.Color() }, uNev: { value: new THREE.Color() }, uDens: { value: 0.04 }, uVento: { value: 1 },
    },
    vertexShader: `uniform mat4 uMat; varying vec3 vW; varying vec4 vR; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vR = uMat * w; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `uniform sampler2D uRef; uniform float uT, uAgita, uChuva, uDens, uVento; uniform vec4 uAnel[${ANEIS}]; uniform vec3 uFundo, uCor, uLuz, uLuzCor, uNev; varying vec3 vW; varying vec4 vR; ${RUIDO_GLSL}
      vec2 ondinha(vec2 p){ float e = .035; vec2 q = p * 1.7 + vec2(uT * .11, uT * .07), r = p * 4.1 + vec2(-uT * .16, uT * .13); float a = rd2(q), b = rd2(r);
        return vec2(a - rd2(q + vec2(e, 0)), a - rd2(q + vec2(0, e))) / e * .55 + vec2(b - rd2(r + vec2(e, 0)), b - rd2(r + vec2(0, e))) / e * .28; }
      void main(){ vec2 p = vW.xz; vec3 v = cameraPosition - vW; float dist = length(v); v /= dist;
        vec2 n = ondinha(p) * .012 * uVento;
        for (int i = 0; i < ${ANEIS}; i++){ vec4 a = uAnel[i]; float t = uT - a.z; if (a.w <= 0. || t < 0. || t > 7.) continue; vec2 d = p - a.xy; float r = length(d), w = .10 + t * .055, x = r - t * .62;
          float f = exp(-x * x / (w * w)) * sin(x * 26.) * a.w * exp(-t * .75) / (.55 + r * .9); n += d / max(r, .02) * f; }
        if (uChuva > 0.) for (int k = 0; k < 2; k++){ vec2 g = p * (4.2 + float(k) * 2.1) + float(k) * 7.3, c = floor(g); float s = h12(c), t = fract(uT * (.75 + s * .5) + s * 9.); vec2 o = vec2(h12(c + floor(uT * (.75 + s * .5) + s * 9.) * 3.1), h12(c + 5.7 + floor(uT * (.75 + s * .5) + s * 9.) * 1.7)) * .6 + .2, d = g - c - o;
          float r = length(d), x = r - t * .42; n += d / max(r, .02) * exp(-x * x * 900.) * sin(x * 90.) * (1. - t) * uChuva * .16; }
        n *= .12 + .88 * smoothstep(11., 2.5, dist);
        vec2 ag = (vec2(fbm2(p * 3.1 + uT * .9), fbm2(p * 3.1 + 9. - uT * .8)) - .5) * uAgita;
        n += ag * .10;
        vec3 nn = normalize(vec3(n.x, 1., n.y)); float ndv = max(dot(nn, v), 0.);
        float fr = .03 + .97 * pow(1. - ndv, 5.); fr = clamp(fr * 1.25 + .30, 0., 1.);
        vec2 uv = vR.xy / vR.w, des = n * vec2(1.0, 1.7) * (.75 + .3 * min(dist, 6.) / 6.);
        vec3 c = vec3(0.); float es = .0016 + length(n) * .012;
        for (int i = 0; i < 5; i++){ float k = float(i) - 2.; vec2 o = uv + des + vec2(0., k * es * 1.8); c += texture2D(uRef, clamp(o, .002, .998)).rgb; } c /= 5.;
        vec3 fundo = uFundo * (.8 + .4 * fbm2(p * 1.3)); vec3 cor = mix(fundo, c, fr);
        vec3 h = normalize(v + uLuz); cor += uLuzCor * pow(max(dot(nn, h), 0.), 900.) * 5.;
        cor += uCor * smoothstep(.03, .16, length(n)) * .05;
        float nev = 1. - exp(-pow(dist * uDens, 2.)); cor = mix(cor, uNev, nev);
        gl_FragColor = vec4(cor, 1.); }`,
  });
}

/** A capa que só existe no reflexo, no lugar da lua. */
export function luaCapa() {
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
    uniforms: { uA: { value: null }, uB: { value: null }, uSome: { value: 0 }, uVem: { value: 0 }, uRedonda: { value: 0 }, uBri: { value: new THREE.Color("#fff") }, uF: { value: 1 }, uT: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: /* glsl */ `uniform sampler2D uA, uB; uniform float uSome, uVem, uRedonda, uF, uT; uniform vec3 uBri; varying vec2 vUv; ${RUIDO_GLSL}
      void main(){ vec2 p = (vUv - .5) * 2. * 1.7; vec2 q = vec2(p.x, -p.y); // de cabeça para baixo aqui, em pé na água
        float quad = length(max(abs(q) - .86, 0.)) - .14, disco = length(q) - 1.; float d = mix(quad, disco, uRedonda);
        float dentro = smoothstep(.018, -.018, d);
        vec2 u = q * .5 + .5; vec2 ru = (vec2(fbm2(q * 2.2 + uT * .4), fbm2(q * 2.2 + 5. - uT * .4)) - .5);
        float n = fbm2(q * 2.6 + 3.) * .72 + .28 * length(q) * .7;
        float so = smoothstep(uSome * 1.25 - .22, uSome * 1.25, n + .001), ve = smoothstep(uVem * 1.35 - .22, uVem * 1.35, n) ;
        float a0 = dentro * mix(1., so, step(.001, uSome)), a1 = dentro * (1. - ve) * step(.001, uVem);
        vec3 ca = texture2D(uA, clamp(u + ru * uSome * .5, 0., 1.)).rgb, cb = texture2D(uB, clamp(u + ru * (1. - uVem) * .4, 0., 1.)).rgb;
        vec3 c = mix(ca * a0, cb, a1); float a = max(a0, a1);
        float borda = exp(-abs(d) * 26.) * .22 * max(a, .0); c += uBri * borda;
        float halo = exp(-max(d, 0.) * 3.6) * (1. - dentro) * .34 * smoothstep(.70, .42, length(vUv - .5) * 1.0);
        float pres = max(1. - uSome, uVem);
        gl_FragColor = vec4((c * 1.35 + uBri * halo * pres) * uF, max(a, 0.) + 0.); }`,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  return { o: new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), m), u: m.uniforms };
}
