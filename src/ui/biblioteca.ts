import type { Conta, Item, Lista, Musica, Pedido, Ponte } from "../ponte";
import { botao, h, icone, minutos } from "./dom";

const PAINEL = "https://developer.spotify.com/dashboard";
type Aba = "fila" | "playlists" | "busca" | "conexao";
const ABAS: [Aba, string][] = [["fila", "Fila"], ["playlists", "Playlists"], ["busca", "Buscar"], ["conexao", "Conexão"]];

/** Gaveta da esquerda: de onde vem a música e, com a conta ligada, fila, playlists e busca. */
export class Biblioteca {
  readonly el = h("aside", { class: "gaveta esquerda", "aria-label": "Músicas", inert: true });
  private abas = h("nav", { class: "abas", role: "tablist" });
  private corpo = h("div", { class: "corpo" });
  private aba: Aba = "fila";
  private dentro: Item | null = null;
  private termo = "";
  private vez = 0;
  private c: Conta | null = null;
  private feito = "";
  aberto = false;
  musica: Musica | null = null;

  constructor(private p: Ponte, aoFechar: () => void) {
    this.el.append(h("header", {}, h("h2", {}, "Músicas"), botao("fecha", "Fechar (Esc)", aoFechar)), this.abas, this.corpo);
    for (const [k, nome] of ABAS) this.abas.append(h("button", { type: "button", role: "tab", "data-aba": k, onclick: () => this.vai(k) }, nome));
  }

  abre(v: boolean) {
    if (v === this.aberto) return;
    this.aberto = v;
    this.el.classList.toggle("aberta", v);
    this.el.inert = !v;
    if (v) {
      this.feito = "";
      void this.mostra();
      this.el.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
    }
  }

  private vai(a: Aba) {
    this.aba = a;
    this.dentro = null;
    this.feito = "";
    void this.mostra();
  }

  /** Chegou coisa nova do lado de lá. */
  chegou() {
    if (this.aberto) void this.mostra();
  }

  private async mostra() {
    const vez = ++this.vez;
    this.c = await this.p.conta();
    if (vez !== this.vez) return;
    for (const b of this.abas.children) b.setAttribute("aria-selected", String((b as HTMLElement).dataset.aba === this.aba));
    if (this.aba === "conexao") return this.conexao(vez);
    if (this.c.estado !== "dentro" && this.p.nativo) {
      this.poe("sem-conta" + this.c.estado, () => [
        h("p", { class: "chamada" }, "Ligue sua conta do Spotify para ver a fila, abrir suas playlists e buscar músicas daqui."),
        h("p", { class: "nota" }, "Para o que já está tocando, não precisa: capa, controles e animações funcionam sem conta."),
        h("button", { type: "button", class: "ficha cheia", onclick: () => this.vai("conexao") }, "Ligar minha conta"),
      ]);
      return;
    }
    if (this.aba === "busca") this.poeBusca();
    const tipo: Lista = this.dentro ? "faixas" : this.aba === "busca" ? "busca" : this.aba;
    if (tipo === "busca" && !this.termo) return this.lista([], "Escreva o nome de uma música, artista ou álbum.", tipo);
    const r = await this.p.lista(tipo, this.dentro?.uri ?? this.termo);
    if (vez !== this.vez) return;
    this.resposta(r, tipo);
  }

  private resposta(r: Pedido<Item[]>, tipo: Lista) {
    if (r.estado === "vindo") this.lista([], "Procurando…", tipo);
    else if (r.estado === "falhou") this.lista([], r.motivo, tipo);
    else this.lista(r.dado, tipo === "fila" ? "A fila está vazia." : tipo === "busca" ? "Nada encontrado. Tente outro nome." : "Nada por aqui ainda.", tipo);
  }

  /** Só refaz a tela quando o conteúdo é outro, para não perder rolagem nem foco. */
  private poe(marca: string, f: () => HTMLElement[]) {
    if (this.feito === marca) return;
    this.feito = marca;
    this.corpo.replaceChildren(...f());
  }

  private caixa = h("div", { class: "itens" });
  private poeBusca() {
    this.poe("busca", () => {
      const e = h("input", { type: "search", placeholder: "Música, artista ou álbum", "aria-label": "Buscar no Spotify", value: this.termo });
      let espera = 0;
      e.addEventListener("input", () => {
        clearTimeout(espera);
        espera = window.setTimeout(() => {
          this.termo = e.value.trim();
          void this.mostra();
        }, 260);
      });
      setTimeout(() => e.focus(), 60);
      return [h("div", { class: "busca" }, icone("busca"), e), this.caixa];
    });
  }

  private lista(itens: Item[], vazio: string, tipo: Lista) {
    if (this.aba !== "busca" || this.dentro)
      this.poe(this.aba + (this.dentro?.uri ?? ""), () => [
        ...(this.dentro ? [h("button", { type: "button", class: "texto", onclick: () => this.vai(this.aba) }, icone("volta"), this.dentro.titulo)] : []),
        this.caixa,
      ]);
    const marca = tipo + "|" + vazio + "|" + itens.map((i) => i.uri).join(",");
    if (this.caixa.dataset.m === marca) return;
    this.caixa.dataset.m = marca;
    if (!itens.length) return this.caixa.replaceChildren(h("p", { class: "nota" }, vazio));
    this.caixa.replaceChildren(
      ...itens.map((i, n) => {
        const abre = i.tipo === "playlist" || i.tipo === "album";
        return h(
          "div", { class: "item" },
          h(
            "button", { type: "button", class: "faixa", onclick: () => {
              if (tipo === "fila") this.p.tocaDaFila(n);
              else if (abre) {
                this.dentro = i;
                this.feito = "";
                void this.mostra();
              } else this.p.toca(i.uri, this.dentro?.uri ?? "");
            } },
            i.capa ? h("img", { src: i.capa, alt: "", loading: "lazy", referrerpolicy: "no-referrer" }) : h("i", { class: "semcapa" }),
            h("span", { class: "dois" }, h("b", {}, i.titulo), h("small", {}, i.sub)),
            !abre && i.duracao > 0 && h("small", { class: "dur" }, minutos(i.duracao)),
          ),
          !abre && tipo !== "fila" && i.tipo === "musica" && botao("mais", `Pôr ${i.titulo} na fila`, () => this.p.enfileira(i.uri), "mini"),
        );
      }),
    );
  }

  private async conexao(vez: number) {
    const c = this.c!, f = await this.p.fontes();
    if (vez !== this.vez) return;
    this.poe("con" + JSON.stringify([c, f, this.musica?.app]), () => {
      const fontes = h("div", { class: "fichas", role: "radiogroup", "aria-label": "De onde vem a música" });
      for (const [id, nome] of [[null, "Quem estiver tocando"], ...f.itens.map((i) => [i.id, i.nome])] as [string | null, string][])
        fontes.append(h("button", { type: "button", class: "ficha", role: "radio", "aria-checked": String(f.escolhida === id), onclick: () => (this.p.escolhe(id), setTimeout(() => void this.mostra(), 150)) }, nome));
      const partes = [h("section", {}, h("h3", {}, "De onde vem a música"), fontes, h("p", { class: "nota" }, f.itens.length ? `Ouvindo agora: ${this.musica?.app || "nada"}.` : "Nenhum app de música aberto. Abra o Spotify e dê play."))];
      const conta = h("section", {}, h("h3", {}, "Conta do Spotify"));
      if (c.estado === "dentro") conta.append(h("p", { class: "certo" }, icone("certo"), "Conta ligada"), h("p", { class: "nota" }, "Fila, playlists e busca estão liberadas. Tocar daqui pede Spotify Premium."), h("button", { type: "button", class: "ficha", onclick: () => this.p.desconecta() }, "Desligar conta"));
      else {
        const campo = h("input", { type: "text", spellcheck: "false", autocomplete: "off", placeholder: "Client ID (32 letras e números)", "aria-label": "Client ID do Spotify", value: c.cliente });
        const ir = h("button", { type: "submit", class: "ficha cheia" }, c.estado === "esperando" ? "Abrir de novo" : "Ligar conta");
        const erro = h("p", { class: "erro", role: "alert" }, c.estado === "falhou" ? c.motivo ?? "Não deu certo. Tente de novo." : "");
        const form = h("form", { class: "nomear" }, campo, ir);
        form.addEventListener("submit", (e) => {
          e.preventDefault();
          const id = campo.value.trim();
          if (!/^[0-9a-z]{32}$/i.test(id)) return void (erro.textContent = "O Client ID tem 32 letras e números. Copie da página do seu app no Spotify.");
          erro.textContent = "";
          this.p.conecta(id);
          setTimeout(() => void this.mostra(), 200);
        });
        conta.append(
          h("p", { class: "nota" }, "O Spotify pede que cada pessoa crie um app gratuito no painel dele. É uma vez só, leva uns dois minutos."),
          h("ol", { class: "passos" }, h("li", {}, "Abra o painel do Spotify, entre e clique em Create app."), h("li", {}, "Em Redirect URIs, cole ", h("code", {}, c.retorno), " e marque Web API."), h("li", {}, "Copie o Client ID e cole aqui.")),
          h("button", { type: "button", class: "texto", onclick: () => this.p.abreSite(PAINEL) }, icone("fora"), "Abrir o painel do Spotify"),
          form, erro,
        );
        if (c.estado === "esperando") conta.append(h("p", { class: "nota" }, "Autorize na janela do navegador que se abriu. Esta tela muda sozinha."));
      }
      partes.push(conta);
      return partes;
    });
  }
}
