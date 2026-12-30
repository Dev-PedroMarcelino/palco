export type Tema = "vitrola" | "caveiras" | "lago";
export const TEMAS: Tema[] = ["vitrola", "caveiras", "lago"];
export type Valor = string | number | boolean | null;
export type Opcoes = Record<string, Valor>;

/* ---------- o que dá para mexer em cada cena ---------- */

export type Campo =
  | { tipo: "escolha"; chave: string; nome: string; itens: [Valor, string][] }
  | { tipo: "faixa"; chave: string; nome: string; min: number; max: number; passo: number; pontas: [string, string] }
  | { tipo: "liga"; chave: string; nome: string }
  | { tipo: "cor"; chave: string; nome: string; itens: [string, string][] };
export interface Grupo {
  nome: string;
  campos: Campo[];
}

const CABECAS: [Valor, string][] = [["cartola", "Cartola"], ["moicano", "Moicano"], ["chapeu", "Chapéu"], ["elmo", "Elmo"], ["nada", "Careca"]];
const CAMERA: Campo = { tipo: "escolha", chave: "camera", nome: "Câmera", itens: [["show", "Em movimento"], ["fixa", "Parada"]] };

export const CENAS: Record<Tema, { nome: string; frase: string; padrao: Opcoes; grupos: Grupo[] }> = {
  vitrola: {
    nome: "Toca-discos",
    frase: "Seu quarto, seu som",
    padrao: { hora: "auto", chuva: 0, luz: 1, vinil: "preto", madeira: "#8d7a6c", parede: "#4f5d60", maos: true, pressa: 1, pele: "#ffffff", manga: "#3d4a5c", camera: "show" },
    grupos: [
      {
        nome: "Quarto",
        campos: [
          { tipo: "escolha", chave: "hora", nome: "Lá fora", itens: [["auto", "Como agora"], ["dia", "Dia"], ["entardecer", "Fim de tarde"], ["noite", "Noite"]] },
          { tipo: "faixa", chave: "chuva", nome: "Chuva na janela", min: 0, max: 1, passo: 0.05, pontas: ["Seco", "Forte"] },
          { tipo: "faixa", chave: "luz", nome: "Abajur", min: 0, max: 1.6, passo: 0.05, pontas: ["Apagado", "Forte"] },
          { tipo: "cor", chave: "madeira", nome: "Madeira", itens: [["#8d7a6c", "Nogueira"], ["#d2ab7c", "Carvalho"], ["#b0613f", "Cerejeira"], ["#48403c", "Ébano"], ["#a4a7aa", "Cinza"]] },
          { tipo: "cor", chave: "parede", nome: "Parede", itens: [["#4f5d60", "Ardósia"], ["#7a4a3a", "Terracota"], ["#53604a", "Musgo"], ["#b3a48e", "Areia"], ["#3b3a52", "Anil"]] },
        ],
      },
      {
        nome: "Disco",
        campos: [
          { tipo: "escolha", chave: "vinil", nome: "Vinil", itens: [["preto", "Preto"], ["capa", "Cor da capa"], ["marmore", "Marmorizado"], ["vermelho", "Vermelho"], ["branco", "Branco"]] },
          { tipo: "liga", chave: "maos", nome: "Trocar o disco com as mãos" },
          { tipo: "faixa", chave: "pressa", nome: "Velocidade da troca", min: 0.7, max: 2, passo: 0.1, pontas: ["Com calma", "Rápida"] },
          { tipo: "cor", chave: "pele", nome: "Pele", itens: [["#ffffff", "Média"], ["#ffe3d2", "Clara"], ["#c39a80", "Morena"], ["#8d6248", "Escura"], ["#5d3f2f", "Retinta"]] },
          { tipo: "cor", chave: "manga", nome: "Manga", itens: [["#3d4a5c", "Azul"], ["#26262a", "Preta"], ["#8c8a84", "Cinza"], ["#7a2f2c", "Vinho"], ["#4e5a3c", "Oliva"]] },
          CAMERA,
        ],
      },
    ],
  },
  caveiras: {
    nome: "Banda de caveiras",
    frase: "O show não morre",
    padrao: { lugar: null, telao: "capa", plateia: true, fumaca: 1, gas: 1, osso: "#ffffff", instrumentos: "#8e1118", cabeca_vocal: "cartola", cabeca_guitarra: "moicano", cabeca_baixo: "chapeu", cabeca_bateria: "elmo", camera: "show" },
    grupos: [
      {
        nome: "Palco",
        campos: [
          { tipo: "escolha", chave: "lugar", nome: "Lugar", itens: [[null, "Pela música"], ["cripta", "Cripta"], ["inferno", "Inferno"], ["neon", "Beco neon"], ["cemiterio", "Cemitério"]] },
          { tipo: "escolha", chave: "telao", nome: "Telão", itens: [["capa", "Capa do álbum"], ["barras", "Capa e som"]] },
          { tipo: "faixa", chave: "fumaca", nome: "Fumaça", min: 0, max: 1.5, passo: 0.05, pontas: ["Nenhuma", "Densa"] },
          { tipo: "faixa", chave: "gas", nome: "Energia da banda", min: 0.3, max: 1.4, passo: 0.05, pontas: ["Contida", "Insana"] },
          { tipo: "liga", chave: "plateia", nome: "Plateia" },
          CAMERA,
        ],
      },
      {
        nome: "Banda",
        campos: [
          { tipo: "escolha", chave: "cabeca_vocal", nome: "Vocalista", itens: CABECAS },
          { tipo: "escolha", chave: "cabeca_guitarra", nome: "Guitarrista", itens: CABECAS },
          { tipo: "escolha", chave: "cabeca_baixo", nome: "Baixista", itens: CABECAS },
          { tipo: "escolha", chave: "cabeca_bateria", nome: "Baterista", itens: CABECAS },
          { tipo: "cor", chave: "osso", nome: "Ossos", itens: [["#ffffff", "Osso"], ["#b9a78a", "Antigo"], ["#6d6a70", "Carvão"], ["#d9b45a", "Dourado"], ["#9fc7d8", "Gelo"]] },
          { tipo: "cor", chave: "instrumentos", nome: "Instrumentos", itens: [["#8e1118", "Sangue"], ["#141416", "Preto"], ["#d8d3c8", "Marfim"], ["#1d4b8f", "Azul"], ["#4b1d73", "Roxo"]] },
        ],
      },
    ],
  },
  lago: {
    nome: "Lago",
    frase: "Um sapo, uma garça e a lua",
    padrao: { hora: "auto", forma: "quadrada", chuva: 0, vaga: 1, nevoa: 1, lanternas: true, palha: false, sapo: 0, gas: 1, camera: "show" },
    grupos: [
      {
        nome: "Lago",
        campos: [
          { tipo: "escolha", chave: "hora", nome: "Hora", itens: [["auto", "Como agora"], ["manha", "Manhã"], ["entardecer", "Fim de tarde"], ["noite", "Noite"]] },
          { tipo: "escolha", chave: "forma", nome: "Capa na água", itens: [["quadrada", "Capa inteira"], ["lua", "Redonda, como a lua"]] },
          { tipo: "faixa", chave: "chuva", nome: "Chuva", min: 0, max: 1, passo: 0.05, pontas: ["Nenhuma", "Forte"] },
          { tipo: "faixa", chave: "nevoa", nome: "Névoa", min: 0, max: 1.6, passo: 0.05, pontas: ["Limpo", "Fechado"] },
          { tipo: "faixa", chave: "vaga", nome: "Vaga-lumes", min: 0, max: 2, passo: 0.1, pontas: ["Nenhum", "Muitos"] },
          { tipo: "liga", chave: "lanternas", nome: "Lanternas flutuando" },
          CAMERA,
        ],
      },
      {
        nome: "Dupla",
        campos: [
          { tipo: "liga", chave: "palha", nome: "Chapéu de palha no sapo" },
          { tipo: "faixa", chave: "sapo", nome: "Cor do sapo", min: -120, max: 180, passo: 5, pontas: ["Quente", "Fria"] },
          { tipo: "faixa", chave: "gas", nome: "Animação da dupla", min: 0.3, max: 1.4, passo: 0.05, pontas: ["Serena", "Solta"] },
        ],
      },
    ],
  },
};

export interface Estilo {
  nome: string;
  tema: Tema;
  op: Opcoes;
  cores: Cores | null;
}
export type Cores = [string, string];

export const PRONTOS: Estilo[] = [
  { nome: "Noite chuvosa", tema: "vitrola", op: { hora: "noite", chuva: 0.8, luz: 1.1, vinil: "preto", madeira: "#8d7a6c", parede: "#4f5d60" }, cores: null },
  { nome: "Domingo de sol", tema: "vitrola", op: { hora: "dia", chuva: 0, luz: 0.4, vinil: "capa", madeira: "#d2ab7c", parede: "#b3a48e" }, cores: null },
  { nome: "Hora dourada", tema: "vitrola", op: { hora: "entardecer", chuva: 0, luz: 0.8, vinil: "marmore", madeira: "#b0613f", parede: "#7a4a3a" }, cores: ["#ff8a3c", "#c2416b"] },
  { nome: "Turnê", tema: "caveiras", op: { lugar: null, telao: "capa", fumaca: 1, gas: 1, plateia: true, osso: "#ffffff", instrumentos: "#8e1118" }, cores: null },
  { nome: "Portões do inferno", tema: "caveiras", op: { lugar: "inferno", telao: "barras", fumaca: 1.2, gas: 1.3, plateia: true, osso: "#6d6a70", instrumentos: "#141416" }, cores: ["#ff4a12", "#ffb02e"] },
  { nome: "Madrugada neon", tema: "caveiras", op: { lugar: "neon", telao: "barras", fumaca: 0.9, gas: 1.1, plateia: true, osso: "#9fc7d8", instrumentos: "#4b1d73" }, cores: ["#ff2e88", "#21d4e8"] },
  { nome: "Lua cheia", tema: "lago", op: { hora: "noite", forma: "lua", chuva: 0, nevoa: 1, vaga: 1.4, lanternas: false }, cores: null },
  { nome: "Festa das lanternas", tema: "lago", op: { hora: "entardecer", forma: "quadrada", chuva: 0, nevoa: 0.7, vaga: 1.8, lanternas: true, palha: true }, cores: null },
  { nome: "Garoa da manhã", tema: "lago", op: { hora: "manha", forma: "quadrada", chuva: 0.6, nevoa: 1.4, vaga: 0, lanternas: false }, cores: null },
];

/* ---------- guardado neste computador ---------- */

export interface Ajustes {
  tema: Tema;
  op: Record<Tema, Opcoes>;
  /** `null`: cores tiradas da capa. */
  cores: Cores | null;
  estilos: Estilo[];
  letra: boolean;
  letraTam: number;
  /** `auto`: onde menos atrapalha em cada cena. */
  letraLugar: "auto" | "baixo" | "meio" | "alto";
  controles: "auto" | "sempre";
  titulo: boolean;
  relogio: boolean;
  reacao: number;
  ouvir: boolean;
  estilo: boolean;
  qualidade: "baixa" | "media" | "alta";
  fps: 30 | 60 | 0;
}

const PADRAO = (): Ajustes => ({
  tema: "vitrola", op: { vitrola: { ...CENAS.vitrola.padrao }, caveiras: { ...CENAS.caveiras.padrao }, lago: { ...CENAS.lago.padrao } }, cores: null, estilos: [],
  letra: true, letraTam: 1, letraLugar: "auto", controles: "auto", titulo: true, relogio: false, reacao: 1, ouvir: true, estilo: true, qualidade: "alta", fps: 60,
});

const ONDE = "palco.ajustes";

/** Só entra o que tem o mesmo tipo do padrão: um arquivo velho ou mexido não derruba o app. */
function encaixa<T extends object>(base: T, veio: unknown): T {
  if (!veio || typeof veio !== "object") return base;
  const v = veio as Record<string, unknown>, b = base as Record<string, unknown>;
  for (const k of Object.keys(b)) {
    if (!(k in v)) continue;
    if (b[k] === null || v[k] === null) b[k] = v[k] === null || typeof v[k] === "string" || Array.isArray(v[k]) ? v[k] : b[k];
    else if (Array.isArray(b[k])) b[k] = Array.isArray(v[k]) ? v[k] : b[k];
    else if (typeof b[k] === "object") b[k] = encaixa(b[k] as object, v[k]);
    else if (typeof b[k] === typeof v[k]) b[k] = v[k];
  }
  return base;
}

const COR = /^#[0-9a-f]{6}$/i;
const duas = (c: unknown): c is Cores => Array.isArray(c) && c.length === 2 && c.every((x) => typeof x === "string" && COR.test(x));

export function abre(texto: string | null): Ajustes {
  const a = PADRAO();
  try {
    encaixa(a, JSON.parse(texto ?? "null"));
  } catch {
    /* ilegível: fica o padrão */
  }
  const p = PADRAO();
  if (!TEMAS.includes(a.tema)) a.tema = p.tema;
  if (a.cores && !duas(a.cores)) a.cores = null;
  if (![0, 30, 60].includes(a.fps)) a.fps = 60;
  if (!["baixa", "media", "alta"].includes(a.qualidade)) a.qualidade = "alta";
  a.estilos = a.estilos.filter((e) => e && typeof e.nome === "string" && TEMAS.includes(e.tema) && e.op && typeof e.op === "object").map((e) => ({ nome: e.nome.slice(0, 40), tema: e.tema, op: encaixa({ ...CENAS[e.tema].padrao }, e.op), cores: duas(e.cores) ? e.cores : null }));
  return a;
}

type Ouvinte = (a: Ajustes, chave: keyof Ajustes) => void;

export class Guarda {
  readonly a: Ajustes;
  private ouvintes: Ouvinte[] = [];
  private espera = 0;

  constructor() {
    let t: string | null = null;
    try {
      t = localStorage.getItem(ONDE);
    } catch {
      /* sem armazenamento: vale só para agora */
    }
    this.a = abre(t);
    addEventListener("pagehide", () => this.grava());
  }

  aoMudar(f: Ouvinte) {
    this.ouvintes.push(f);
  }

  muda<K extends keyof Ajustes>(chave: K, v: Ajustes[K]) {
    this.a[chave] = v;
    this.avisa(chave);
  }

  opcao(chave: string, v: Valor) {
    this.a.op[this.a.tema][chave] = v;
    this.avisa("op");
  }

  aplica(e: Estilo) {
    this.a.op[e.tema] = { ...this.a.op[e.tema], ...e.op };
    this.a.cores = e.cores ? [...e.cores] : null;
    this.avisa("cores");
    this.avisa("op");
    if (this.a.tema !== e.tema) this.muda("tema", e.tema);
  }

  padraoDaCena() {
    this.a.op[this.a.tema] = { ...CENAS[this.a.tema].padrao };
    this.a.cores = null;
    this.avisa("cores");
    this.avisa("op");
  }

  private avisa(chave: keyof Ajustes) {
    for (const f of this.ouvintes) f(this.a, chave);
    clearTimeout(this.espera);
    this.espera = window.setTimeout(() => this.grava(), 300);
  }

  grava() {
    try {
      localStorage.setItem(ONDE, JSON.stringify(this.a));
    } catch {
      /* cheio ou bloqueado */
    }
  }
}
