import { CENAS, PRONTOS, TEMAS, type Ajustes, type Campo, type Cores, type Estilo, type Guarda, type Valor } from "../estado";
import type { Ponte } from "../ponte";
import { botao, h, icone } from "./dom";

const COR_PRONTA: [Cores | null, string][] = [[null, "Da capa"], [["#ff4a12", "#ffb02e"], "Brasa"], [["#ff2e88", "#21d4e8"], "Neon"], [["#6f8cff", "#c08cff"], "Noite"], [["#2fbf71", "#d9c23a"], "Mata"], [["#ff8a3c", "#c2416b"], "Poente"]];

/** Gaveta da direita: tudo o que dá para deixar do seu jeito. */
export class Painel {
  readonly el = h("aside", { class: "gaveta direita", "aria-label": "Personalizar", inert: true });
  private corpo = h("div", { class: "corpo" });
  private nomeando = false;
  aberto = false;

  constructor(private g: Guarda, private p: Ponte, aoFechar: () => void) {
    this.el.append(h("header", {}, h("h2", {}, "Personalizar"), botao("fecha", "Fechar (Esc)", aoFechar)), this.corpo);
    g.aoMudar((_, k) => {
      if (this.aberto && (k === "tema" || k === "estilos")) this.monta();
      else if (this.aberto) this.acerta();
    });
  }

  abre(v: boolean) {
    if (v === this.aberto) return;
    this.aberto = v;
    this.el.classList.toggle("aberta", v);
    this.el.inert = !v;
    if (v) {
      this.monta();
      this.el.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
    }
  }

  /** Cada campo sabe se acertar quando o valor muda por fora (um estilo pronto, por exemplo). */
  private acertos: (() => void)[] = [];
  private acerta() {
    for (const f of this.acertos) f();
  }

  private monta() {
    const { a } = this.g, c = CENAS[a.tema], topo = this.corpo.scrollTop;
    this.acertos = [];
    this.corpo.replaceChildren(
      this.temas(),
      this.secao("Estilos", this.estilos()),
      this.secao("Cores da luz", this.cores()),
      ...c.grupos.map((g) => this.secao(g.nome, ...g.campos.map((k) => this.campo(k, () => a.op[a.tema][k.chave], (v) => this.g.opcao(k.chave, v))))),
      h("button", { class: "texto", type: "button", onclick: () => this.g.padraoDaCena() }, icone("refaz"), "Voltar esta cena ao original"),
      ...this.geral(),
    );
    this.corpo.scrollTop = topo;
    this.acerta();
  }

  private secao(nome: string, ...f: HTMLElement[]) {
    return h("section", {}, h("h3", {}, nome), ...f);
  }

  private temas() {
    const { g } = this;
    return h(
      "div", { class: "temas", role: "radiogroup", "aria-label": "Tema" },
      ...TEMAS.map((t) => {
        const b = h("button", { class: "tema " + t, type: "button", role: "radio", style: `background-image:url(${import.meta.env.BASE_URL}temas/${t}.webp)`, onclick: () => g.a.tema !== t && g.muda("tema", t) }, h("span", {}, CENAS[t].nome));
        this.acertos.push(() => b.setAttribute("aria-checked", String(g.a.tema === t)));
        return b;
      }),
    );
  }

  private estilos() {
    const { g } = this, t = g.a.tema;
    const cartao = (e: Estilo, meu: number) =>
      h(
        "div", { class: "estilo" },
        h("button", { type: "button", class: "ficha", onclick: () => g.aplica(e) }, e.nome),
        meu >= 0 && botao("lixo", `Apagar ${e.nome}`, () => g.muda("estilos", g.a.estilos.filter((_, i) => i !== meu)), "mini"),
      );
    const linha = h("div", { class: "fichas" }, ...PRONTOS.filter((e) => e.tema === t).map((e) => cartao(e, -1)), ...g.a.estilos.map((e, i) => (e.tema === t ? cartao(e, i) : null)));
    if (!this.nomeando) {
      linha.append(h("button", { class: "ficha nova", type: "button", onclick: () => ((this.nomeando = true), this.monta(), this.corpo.querySelector<HTMLInputElement>(".nomear input")?.focus()) }, icone("mais"), "Guardar este"));
      return linha;
    }
    const campo = h("input", { type: "text", maxlength: "40", placeholder: "Nome do estilo", "aria-label": "Nome do estilo" });
    const f = h("form", { class: "nomear" }, campo, h("button", { type: "submit", class: "ficha cheia" }, "Guardar"));
    f.addEventListener("submit", (e) => {
      e.preventDefault();
      const nome = campo.value.trim();
      this.nomeando = false;
      if (nome) g.muda("estilos", [...g.a.estilos, { nome, tema: t, op: { ...g.a.op[t] }, cores: g.a.cores ? [...g.a.cores] : null }]);
      else this.monta();
    });
    return h("div", {}, linha, f);
  }

  private cores() {
    const { g } = this;
    const linha = h("div", { class: "pares" });
    for (const [c, nome] of COR_PRONTA) {
      const b = h("button", { type: "button", class: "par", title: nome, onclick: () => g.muda("cores", c ? [...c] : null) }, h("i", { style: c ? `background:linear-gradient(135deg,${c[0]} 50%,${c[1]} 50%)` : "background:linear-gradient(135deg,var(--viva) 50%,var(--outra) 50%)" }), h("span", {}, nome));
      this.acertos.push(() => b.setAttribute("aria-pressed", String(JSON.stringify(g.a.cores) === JSON.stringify(c))));
      linha.append(b);
    }
    const um = (i: 0 | 1, nome: string) => {
      const e = h("input", { type: "color", "aria-label": nome });
      e.addEventListener("input", () => {
        const c: Cores = g.a.cores ? [...g.a.cores] : ["#ff8a3c", "#4f7cff"];
        c[i] = e.value;
        g.muda("cores", c);
      });
      this.acertos.push(() => (e.value = g.a.cores?.[i] ?? ["#ff8a3c", "#4f7cff"][i]));
      return h("label", { class: "tinta" }, e, h("span", {}, nome));
    };
    return h("div", {}, linha, h("div", { class: "tintas" }, um(0, "Luz principal"), um(1, "Segunda luz")));
  }

  private campo(c: Campo, le: () => Valor, poe: (v: Valor) => void): HTMLElement {
    if (c.tipo === "escolha") {
      const linha = h("div", { class: "fichas", role: "radiogroup", "aria-label": c.nome });
      for (const [v, nome] of c.itens) {
        const b = h("button", { type: "button", class: "ficha", role: "radio", onclick: () => poe(v) }, nome);
        this.acertos.push(() => b.setAttribute("aria-checked", String(le() === v)));
        linha.append(b);
      }
      return h("div", { class: "campo" }, h("span", { class: "rotulo" }, c.nome), linha);
    }
    if (c.tipo === "liga") {
      const e = h("input", { type: "checkbox", role: "switch", onchange: () => poe(e.checked) });
      this.acertos.push(() => (e.checked = !!le()));
      return h("label", { class: "campo liga" }, h("span", {}, c.nome), e);
    }
    if (c.tipo === "faixa") {
      const e = h("input", { type: "range", min: String(c.min), max: String(c.max), step: String(c.passo), "aria-label": c.nome, oninput: () => poe(+e.value) });
      this.acertos.push(() => {
        e.value = String(le());
        e.style.setProperty("--f", (((+e.value - c.min) / (c.max - c.min)) * 100).toFixed(1) + "%");
      });
      return h("div", { class: "campo" }, h("span", { class: "rotulo" }, c.nome), e, h("div", { class: "pontas" }, h("span", {}, c.pontas[0]), h("span", {}, c.pontas[1])));
    }
    const linha = h("div", { class: "amostras" });
    for (const [v, nome] of c.itens) {
      const b = h("button", { type: "button", class: "amostra", title: nome, "aria-label": `${c.nome}: ${nome}`, style: `--c:${c.chave === "pele" ? PELE[v] ?? v : v}`, onclick: () => poe(v) });
      this.acertos.push(() => b.setAttribute("aria-pressed", String(le() === v)));
      linha.append(b);
    }
    const livre = h("input", { type: "color", title: "Outra cor", "aria-label": `${c.nome}: outra cor`, oninput: () => poe(livre.value) });
    this.acertos.push(() => {
      const v = String(le());
      livre.value = v;
      livre.classList.toggle("on", !c.itens.some((i) => i[0] === v));
    });
    linha.append(livre);
    return h("div", { class: "campo" }, h("span", { class: "rotulo" }, c.nome), linha);
  }

  private geral() {
    const { g } = this, a = g.a;
    const de = (c: Campo) => this.campo(c, () => a[c.chave as keyof Ajustes] as Valor, (v) => g.muda(c.chave as keyof Ajustes, v as never));
    const itens: HTMLElement[] = [
      this.secao(
        "Letra e tela",
        de({ tipo: "liga", chave: "letra", nome: "Mostrar a letra" }),
        de({ tipo: "escolha", chave: "letraLugar", nome: "Lugar da letra", itens: [["auto", "Automático"], ["alto", "No alto"], ["meio", "No meio"], ["baixo", "Embaixo"]] }),
        de({ tipo: "faixa", chave: "letraTam", nome: "Tamanho da letra", min: 0.7, max: 1.8, passo: 0.05, pontas: ["Menor", "Maior"] }),
        de({ tipo: "liga", chave: "titulo", nome: "Manter o nome da música na tela" }),
        de({ tipo: "liga", chave: "relogio", nome: "Relógio" }),
        de({ tipo: "escolha", chave: "controles", nome: "Controles", itens: [["auto", "Somem sozinhos"], ["sempre", "Sempre à vista"]] }),
      ),
      this.secao(
        "Som",
        de({ tipo: "faixa", chave: "reacao", nome: "Reação à música", min: 0.3, max: 1.6, passo: 0.05, pontas: ["Sutil", "Intensa"] }),
        ...(this.p.nativo ? [de({ tipo: "liga", chave: "ouvir", nome: "Seguir o som do computador" })] : []),
        h("p", { class: "nota" }, "O som é analisado aqui no computador, na hora. Nada é gravado nem enviado."),
        de({ tipo: "liga", chave: "estilo", nome: "Descobrir o estilo da música" }),
        h("p", { class: "nota" }, "Pergunta à Apple (iTunes) o gênero de cada música, para a banda escolher onde tocar. Só o título e o artista são enviados."),
      ),
      this.secao(
        "Desempenho",
        de({ tipo: "escolha", chave: "qualidade", nome: "Qualidade da imagem", itens: [["baixa", "Leve"], ["media", "Média"], ["alta", "Alta"]] }),
        de({ tipo: "escolha", chave: "fps", nome: "Quadros por segundo", itens: [[30, "30"], [60, "60"], [0, "Os da tela"]] }),
      ),
    ];
    return itens;
  }
}

/** A cor que multiplica a textura não é a cor que se vê: aqui, a que se vê. */
const PELE: Record<string, string> = { "#ffffff": "#c98d6c", "#ffe3d2": "#e6b596", "#c39a80": "#9c6a4c", "#8d6248": "#704630", "#5d3f2f": "#472c1f" };
