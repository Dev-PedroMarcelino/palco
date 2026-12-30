import type { Musica, Ponte } from "../ponte";
import { botao, h, minutos, poeIcone } from "./dom";

export interface Acoes {
  letra(): void;
  painel(): void;
  biblioteca(): void;
}

/** Título, progresso e controles, na beira de baixo. */
export class Barra {
  readonly el: HTMLElement;
  private titulo = h("h1", { class: "titulo" });
  private artista = h("p", { class: "artista" });
  private play = botao("play", "Tocar (Espaço)", () => this.p.comando("tocar"), "play");
  private ale = botao("aleatorio", "Aleatório", () => this.m && this.p.comando("aleatorio", !this.m.aleatorio));
  private rep = botao("repetir", "Repetir", () => this.m && this.p.comando("repetir", this.m.repetir === "nao" ? "lista" : this.m.repetir === "lista" ? "uma" : "nao"));
  private bLetra = botao("letra", "Letra (L)", () => this.a.letra());
  private linha = h("input", { class: "linha", type: "range", min: "0", max: "1000", step: "1", value: "0", "aria-label": "Posição na música" });
  private ja = h("span", { class: "tempo" }, "0:00");
  private fim = h("span", { class: "tempo" }, "0:00");
  private vol = h("input", { class: "vol", type: "range", min: "0", max: "100", step: "1", "aria-label": "Volume" });
  private mudo = botao("som", "Mudo (M)", () => this.cala());
  private cxVol = h("div", { class: "cxvol" }, this.mudo, this.vol);
  private m: Musica | null = null;
  private em = performance.now();
  private antesMudo = 60;
  private arrasta = false;
  private arrastaVol = 0;

  constructor(private p: Ponte, private a: Acoes) {
    this.linha.addEventListener("input", () => {
      this.arrasta = true;
      this.ja.textContent = minutos((+this.linha.value / 1000) * (this.m?.duracao ?? 0));
      this.pinta(+this.linha.value / 1000);
    });
    this.linha.addEventListener("change", () => {
      this.arrasta = false;
      if (!this.m) return;
      const ms = Math.round((+this.linha.value / 1000) * this.m.duracao);
      this.m = { ...this.m, posicao: ms };
      this.em = performance.now();
      this.p.comando("ir", ms);
    });
    this.vol.addEventListener("input", () => {
      this.arrastaVol = performance.now();
      this.volume(+this.vol.value);
    });
    this.el = h(
      "footer", { class: "barra" },
      h("div", { class: "nome" }, this.titulo, this.artista),
      h(
        "div", { class: "controles" },
        h("div", { class: "trilho" }, this.ja, this.linha, this.fim),
        h(
          "div", { class: "botoes" },
          h("div", { class: "lado" }, botao("lista", "Músicas (B)", () => a.biblioteca()), this.cxVol),
          h("div", { class: "meio" }, this.ale, botao("anterior", "Anterior (←)", () => p.comando("anterior")), this.play, botao("proxima", "Próxima (→)", () => p.comando("proxima")), this.rep),
          h("div", { class: "lado fim" }, this.bLetra, botao("ajustes", "Personalizar (P)", () => a.painel()), botao("cheia", "Tela cheia (F)", () => void p.telaCheia())),
        ),
      ),
    );
  }

  get posicao() {
    const m = this.m;
    if (!m) return 0;
    const v = m.posicao + (m.tocando ? performance.now() - this.em : 0);
    return m.duracao ? Math.min(v, m.duracao) : v;
  }

  cala() {
    if (!this.m || this.m.volume === null) return;
    if (this.m.volume > 0) {
      this.antesMudo = this.m.volume;
      this.volume(0);
    } else this.volume(this.antesMudo || 50);
  }
  volume(v: number) {
    if (!this.m || this.m.volume === null) return;
    v = Math.max(0, Math.min(100, Math.round(v)));
    this.m = { ...this.m, volume: v };
    this.p.comando("volume", v);
    this.mostraVol();
  }
  private mostraVol() {
    const v = this.m?.volume ?? null;
    this.cxVol.hidden = v === null;
    if (v === null) return;
    if (performance.now() - this.arrastaVol > 700) this.vol.value = String(v);
    this.vol.style.setProperty("--f", this.vol.value + "%");
    poeIcone(this.mudo, v ? "som" : "mudo", v ? "Mudo (M)" : "Ligar o som (M)");
  }

  mostra(m: Musica | null) {
    this.m = m;
    this.em = performance.now();
    this.titulo.textContent = m?.titulo || "Nada tocando";
    this.artista.textContent = m ? m.artista : "Dê play em uma música no Spotify e ela aparece aqui.";
    this.el.classList.toggle("vazia", !m);
    this.titulo.classList.toggle("longo", (m?.titulo.length ?? 0) > 26);
    if (!m) return;
    poeIcone(this.play, m.tocando ? "pause" : "play", m.fechado ? `Abrir ${m.app}` : m.tocando ? "Pausar (Espaço)" : "Tocar (Espaço)");
    this.ale.hidden = m.aleatorio === null;
    this.ale.classList.toggle("on", !!m.aleatorio);
    this.ale.setAttribute("aria-pressed", String(!!m.aleatorio));
    this.rep.hidden = m.repetir === null;
    this.rep.classList.toggle("on", m.repetir === "lista" || m.repetir === "uma");
    poeIcone(this.rep, m.repetir === "uma" ? "repetirUma" : "repetir", m.repetir === "uma" ? "Repetindo esta música" : m.repetir === "lista" ? "Repetindo a lista" : "Repetir");
    this.linha.disabled = !m.podePular || !m.duracao;
    this.fim.textContent = m.duracao ? minutos(m.duracao) : "";
    this.mostraVol();
    this.anda();
  }

  letraLigada(v: boolean) {
    this.bLetra.classList.toggle("on", v);
    this.bLetra.setAttribute("aria-pressed", String(v));
  }

  private pinta(f: number) {
    this.linha.style.setProperty("--f", (f * 100).toFixed(2) + "%");
  }

  /** Uma vez por quadro, mas só mexe na página quando algo muda. */
  anda() {
    const m = this.m;
    if (!m || this.arrasta) return;
    const p = this.posicao, t = minutos(p);
    if (this.ja.textContent !== t) {
      this.ja.textContent = t;
      const f = m.duracao ? p / m.duracao : 0;
      this.linha.value = String(Math.round(f * 1000));
      this.linha.setAttribute("aria-valuetext", t);
      this.pinta(f);
    }
  }
}
