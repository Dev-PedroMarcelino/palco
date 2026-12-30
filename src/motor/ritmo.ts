import { frac, lim, onda, rumo, sorte } from "./util";

export const FAIXAS = 48;
const TAXA = 60; // quadros por segundo da análise
const MEMORIA = TAXA * 7;

/**
 * O que a música está fazendo agora. Com o som do computador chegando, tudo sai dele; sem ele,
 * inventa uma levada própria para cada faixa, para a banda nunca ficar parada.
 */
export class Ritmo {
  grave = 0;
  medio = 0;
  agudo = 0;
  energia = 0;
  /** Pulso que sobe em cada batida e cai rápido. */
  batida = 0;
  /** Batidas desde o começo, com fração. */
  tempo = 0;
  bpm = 100;
  tocando = false;
  real = false;
  /** 0 parado … 1 tocando, sem degraus. */
  vida = 0;
  reacao = 1;
  readonly espectro = new Float32Array(FAIXAS);

  private alvo = new Float32Array(FAIXAS);
  private antes = new Float32Array(FAIXAS);
  private ultima = -9;
  private agora = 0;
  private ataques = new Float32Array(MEMORIA);
  private i = 0;
  private resto = 0;
  private ataque = 0;
  private media = 0.02;
  private refrat = 0;
  private relogio = 0;
  private bpmMusica = 100;
  private jeito = 0;

  get fase() {
    return frac(this.tempo);
  }

  /** Nova faixa: cada uma ganha andamento e levada próprios até o som real chegar. */
  musica(id: number) {
    const r = sorte(id);
    this.bpmMusica = 82 + Math.floor(r() * 50);
    this.jeito = Math.floor(r() * 4);
    if (!this.real) this.bpm = this.bpmMusica;
    this.ataques.fill(0);
  }

  recebe(faixas: ArrayLike<number>) {
    this.ultima = this.agora;
    const n = Math.min(FAIXAS, faixas.length);
    for (let k = 0; k < n; k++) this.alvo[k] = lim(faixas[k]);
    let f = 0;
    for (let k = 0; k < 9; k++) f += Math.max(0, this.alvo[k] - this.antes[k]) * (1.3 - k * 0.09);
    for (let k = 9; k < n; k++) f += Math.max(0, this.alvo[k] - this.antes[k]) * 0.18;
    this.ataque = Math.max(this.ataque, f);
    this.antes.set(this.alvo);
  }

  atualiza(dt: number) {
    this.agora += dt;
    this.real = this.agora - this.ultima < 0.6;
    this.vida = rumo(this.vida, this.tocando ? 1 : 0, this.tocando ? 3.5 : 2.2, dt);
    this.tempo += (dt * this.bpm) / 60 * lim(this.vida * 1.4);
    if (this.real) this.escuta(dt);
    else this.inventa(dt);

    const sobe = 26, desce = 7;
    for (let k = 0; k < FAIXAS; k++) {
      const v = this.alvo[k] * this.vida;
      this.espectro[k] = rumo(this.espectro[k], v, v > this.espectro[k] ? sobe : desce, dt);
    }
    const m = (a: number, b: number) => {
      let s = 0;
      for (let k = a; k < b; k++) s += this.espectro[k];
      return s / (b - a);
    };
    const r = this.reacao;
    this.grave = lim(m(0, 8) * 1.25 * r, 0, 1.4);
    this.medio = lim(m(8, 28) * 1.35 * r, 0, 1.4);
    this.agudo = lim(m(28, FAIXAS) * 1.7 * r, 0, 1.4);
    this.energia = rumo(this.energia, lim(this.grave * 0.45 + this.medio * 0.4 + this.agudo * 0.25), 2.2, dt);
    this.batida *= Math.exp(-dt * 6.5);
  }

  private bate(forca = 1) {
    this.batida = Math.max(this.batida, lim(forca) * this.vida * this.reacao);
  }

  private inventa(dt: number) {
    this.bpm = rumo(this.bpm, this.bpmMusica, 2, dt);
    const t = this.tempo, f = frac(t), passo = Math.floor(t) % 4;
    if (Math.floor(t) !== this.relogio) {
      this.relogio = Math.floor(t);
      this.bate(passo === 0 ? 1 : passo === 2 ? 0.85 : 0.6);
    }
    const bumbo = Math.exp(-f * 7) * (passo % 2 === 0 || this.jeito === 1 ? 1 : 0.45) + Math.exp(-frac(t + 0.5) * 9) * (this.jeito === 2 && passo === 1 ? 0.8 : 0.1);
    const caixa = passo % 2 === 1 ? Math.exp(-f * 8) : 0;
    const prato = Math.exp(-frac(t * 2) * 7) * 0.75 + Math.exp(-frac(t * 4) * 9) * 0.25;
    const canto = 0.5 + 0.5 * onda(t * 1.7, this.jeito + 1);
    const parte = 0.72 + 0.28 * Math.sin((t / 32) * Math.PI * 2 - 1.2);
    for (let k = 0; k < FAIXAS; k++) {
      const q = k / FAIXAS;
      const onde = Math.exp(-(((q - 0.32 - canto * 0.18) / 0.13) ** 2));
      const v = bumbo * Math.exp(-q * 9) + caixa * 0.55 * Math.exp(-(((q - 0.45) / 0.3) ** 2)) + prato * 0.6 * suaveFaixa(q, 0.6, 0.95) + onde * canto * 0.7 + 0.12 * (0.5 + 0.5 * onda(t * 3 + k * 1.7, k)) * (1 - q * 0.6);
      this.alvo[k] = lim(v * parte);
    }
  }

  private escuta(dt: number) {
    this.refrat -= dt;
    this.resto += dt * TAXA;
    while (this.resto >= 1) {
      this.resto -= 1;
      const a = this.ataque;
      this.ataque = 0;
      this.i = (this.i + 1) % MEMORIA;
      this.ataques[this.i] = a;
      this.media = this.media * 0.985 + a * 0.015;
      if (a > this.media * 2.1 + 0.05 && this.refrat <= 0) {
        this.refrat = 0.16;
        this.bate(0.55 + a * 0.5);
        // encosta a contagem na batida ouvida, sem saltos
        const f = this.fase, erro = f > 0.5 ? f - 1 : f;
        if (Math.abs(erro) < 0.3) this.tempo -= erro * 0.22;
        else if (a > this.media * 5) this.tempo -= erro * 0.1;
      }
      if (this.i % 30 === 0) this.andamento();
    }
  }

  /** Acha o andamento pela repetição dos ataques nos últimos segundos. */
  private andamento() {
    const x = (k: number) => this.ataques[(this.i - k + MEMORIA * 2) % MEMORIA] - this.media;
    let melhor = 0, nota = 0;
    for (let bpm = 68; bpm <= 176; bpm += 1) {
      const p = (60 / bpm) * TAXA;
      let s = 0;
      for (let k = 0; k < MEMORIA - p * 2 - 1; k++) {
        const a = Math.floor(k + p), f = k + p - a;
        s += x(k) * (x(a) * (1 - f) + x(a + 1) * f);
      }
      s *= Math.exp(-(((bpm - 112) / 62) ** 2)) / (MEMORIA - p * 2);
      if (s > nota) [nota, melhor] = [s, bpm];
    }
    if (melhor && nota > this.media * this.media * 0.5) this.bpm = Math.abs(melhor - this.bpm) < 6 ? this.bpm * 0.8 + melhor * 0.2 : this.bpm * 0.55 + melhor * 0.45;
  }
}

function suaveFaixa(v: number, a: number, b: number) {
  const t = lim((v - a) / (b - a));
  return t * t * (3 - 2 * t);
}
