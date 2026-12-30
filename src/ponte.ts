/** O que o app sabe da música, venha ela do computador ou do modo de demonstração. */
export interface Musica {
  chave: string;
  titulo: string;
  artista: string;
  album: string;
  duracao: number;
  posicao: number;
  tocando: boolean;
  volume: number | null;
  aleatorio: boolean | null;
  repetir: "nao" | "lista" | "uma" | null;
  podePular: boolean;
  app: string;
  /** O app de música foi fechado: só dá para abrir de novo. */
  fechado: boolean;
}
export interface Verso {
  em: number;
  texto: string;
}
export type Pedido<T> = { estado: "vindo" } | { estado: "pronto"; dado: T } | { estado: "falhou"; motivo: string };
export interface Item {
  uri: string;
  titulo: string;
  sub: string;
  capa: string | null;
  tipo: "musica" | "playlist" | "album" | "artista";
  duracao: number;
}
export interface Conta {
  estado: "fora" | "esperando" | "dentro" | "falhou";
  motivo?: string;
  retorno: string;
  cliente: string;
}
export type Lista = "fila" | "playlists" | "faixas" | "busca" | "recentes";
export type Comando = "tocar" | "proxima" | "anterior" | "ir" | "volume" | "aleatorio" | "repetir" | "abrir";

export interface Ponte {
  readonly nativo: boolean;
  aoMudar(f: (m: Musica | null) => void): void;
  /** Algo que chega depois ficou pronto: capa, letra, lista, conta. */
  aoChegar(f: () => void): void;
  aoAvisar(f: (texto: string) => void): void;
  aoOuvir(f: (faixas: ArrayLike<number>) => void): void;
  /** `null`: ainda não chegou. */
  capa(chave: string): Promise<HTMLImageElement | null>;
  letra(chave: string): Promise<Pedido<Verso[]>>;
  genero(titulo: string, artista: string): Promise<string | undefined>;
  comando(c: Comando, v?: number | boolean | string): void;
  fontes(): Promise<{ itens: { id: string; nome: string }[]; escolhida: string | null }>;
  escolhe(id: string | null): void;
  conta(): Promise<Conta>;
  conecta(cliente: string): void;
  desconecta(): void;
  lista(tipo: Lista, arg?: string): Promise<Pedido<Item[]>>;
  toca(uri: string, contexto: string): void;
  tocaDaFila(n: number): void;
  enfileira(uri: string): void;
  ouvir(liga: boolean): void;
  telaCheia(): Promise<void>;
  abreSite(url: string): void;
}

export const temTauri = () => "__TAURI_INTERNALS__" in window;

function imagem(url: string): Promise<HTMLImageElement | null> {
  return new Promise((ok) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => ok(null);
    i.src = url;
  });
}

export async function nativa(): Promise<Ponte> {
  const { invoke, Channel } = await import("@tauri-apps/api/core");
  const { listen } = await import("@tauri-apps/api/event");
  const { getCurrentWindow } = await import("@tauri-apps/api/window");
  const quieto = (p: Promise<unknown>) => void p.catch((e) => console.warn("palco:", e));
  let mudou: (m: Musica | null) => void = () => {}, chegou = () => {}, avisa: (t: string) => void = () => {}, som: (f: ArrayLike<number>) => void = () => {};
  await listen<Musica | null>("musica", (e) => mudou(e.payload));
  await listen("chegou", () => chegou());
  await listen<string>("aviso", (e) => avisa(e.payload));
  const canal = new Channel<ArrayBuffer | number[]>();
  const f = new Float32Array(48);
  canal.onmessage = (m) => {
    const b = m instanceof ArrayBuffer ? new Uint8Array(m) : m;
    for (let i = 0; i < f.length; i++) f[i] = (b[i] ?? 0) / 255;
    som(f);
  };
  return {
    nativo: true,
    aoMudar(g) {
      mudou = g;
      quieto(invoke<Musica | null>("agora").then(g));
    },
    aoChegar: (g) => void (chegou = g),
    aoAvisar: (g) => void (avisa = g),
    aoOuvir: (g) => void (som = g),
    async capa(chave) {
      const b = await invoke<ArrayBuffer>("capa", { chave });
      if (!b.byteLength) return null;
      const url = URL.createObjectURL(new Blob([b]));
      const i = await imagem(url);
      URL.revokeObjectURL(url);
      return i;
    },
    letra: (chave) => invoke("letra", { chave }),
    genero: async (titulo, artista) => (await invoke<string | null>("genero", { titulo, artista })) ?? undefined,
    comando: (acao, valor) => quieto(invoke("comando", { acao, valor: valor ?? null })),
    fontes: () => invoke("fontes"),
    escolhe: (id) => quieto(invoke("escolhe", { id })),
    conta: () => invoke("conta"),
    conecta: (cliente) => quieto(invoke("conecta", { cliente })),
    desconecta: () => quieto(invoke("desconecta")),
    lista: (tipo, arg) => invoke("lista", { tipo, arg: arg ?? "" }),
    toca: (uri, contexto) => quieto(invoke("toca", { uri, contexto })),
    tocaDaFila: (n) => quieto(invoke("toca_da_fila", { n })),
    enfileira: (uri) => quieto(invoke("enfileira", { uri })),
    ouvir: (liga) => quieto(invoke("ouvir", { liga, canal })),
    async telaCheia() {
      const j = getCurrentWindow();
      await j.setFullscreen(!(await j.isFullscreen()));
    },
    abreSite: (url) => quieto(invoke("abre_site", { url })),
  };
}

/* ---------- demonstração, para abrir no navegador ---------- */

const DEMO: [string, string, string, number, string][] = [
  ["Noite de Neblina", "Os Ossos", "Terra Fria", 214, "Rock"], ["Outra Lua", "Costela de Vênus", "Maré Alta", 187, "MPB"], ["Asfalto Quente", "Trovão Cego", "Ferrugem", 241, "Metal"],
  ["Luz de Vitrine", "Avenida Nove", "Madrugada", 203, "Eletrônica"], ["Folha d'Água", "Trio Taboa", "Margem", 226, "Folk"], ["Valsa do Porão", "Órgão & Cia.", "Catedral", 258, "Clássica"],
];
const VERSOS = ["(letra de demonstração)", "a noite abre a cortina devagar", "e a sala inteira aprende a respirar", "", "um passo, dois, o chão responde", "a luz procura onde se esconde", "", "deixa tocar, deixa girar", "que ainda é cedo pra acabar"];

export function demonstracao(): Ponte {
  let i = 0, pos = 21000, tocando = true, ant = performance.now(), mudou: (m: Musica | null) => void = () => {}, volume = 70, aleatorio = false, repetir: "nao" | "lista" | "uma" = "nao";
  const anda = () => {
    const n = performance.now();
    if (tocando) pos += n - ant;
    ant = n;
    if (pos >= DEMO[i][3] * 1000) pula(1);
  };
  const agora = (): Musica => ({ chave: "demo" + i, titulo: DEMO[i][0], artista: DEMO[i][1], album: DEMO[i][2], duracao: DEMO[i][3] * 1000, posicao: pos, tocando, volume, aleatorio, repetir, podePular: true, app: "Demonstração", fechado: false });
  const pula = (d: number) => {
    i = (i + d + DEMO.length) % DEMO.length;
    pos = 0;
    mudou(agora());
  };
  setInterval(() => (anda(), mudou(agora())), 1000);
  const itens = (): Item[] => DEMO.map((d, k) => ({ uri: "demo:" + k, titulo: d[0], sub: d[1], capa: null, tipo: "musica", duracao: d[3] * 1000 }));
  return {
    nativo: false,
    aoMudar(f) {
      mudou = f;
      f(agora());
    },
    aoChegar() {},
    aoAvisar() {},
    aoOuvir() {},
    capa: async () => null,
    letra: async (chave) => ({ estado: "pronto", dado: VERSOS.map((texto, k) => ({ em: 4000 + k * 5200 + (chave.length % 3) * 100, texto })).concat(VERSOS.slice(1).map((texto, k) => ({ em: 62000 + k * 5200, texto }))) }),
    genero: async (t) => DEMO.find((d) => d[0] === t)?.[4],
    comando(c, v) {
      anda();
      if (c === "tocar") tocando = !tocando;
      else if (c === "proxima") return pula(1);
      else if (c === "anterior") return pos > 4000 ? ((pos = 0), mudou(agora())) : pula(-1);
      else if (c === "ir") pos = Number(v);
      else if (c === "volume") volume = Number(v);
      else if (c === "aleatorio") aleatorio = !!v;
      else if (c === "repetir") repetir = v as typeof repetir;
      mudou(agora());
    },
    fontes: async () => ({ itens: [{ id: "demo", nome: "Demonstração" }], escolhida: null }),
    escolhe() {},
    conta: async () => ({ estado: "fora", retorno: "http://127.0.0.1:8989/login", cliente: "" }),
    conecta() {},
    desconecta() {},
    lista: async (tipo) => ({ estado: "pronto", dado: tipo === "fila" ? itens().slice(i + 1).concat(itens().slice(0, i)) : itens() }),
    toca(uri) {
      i = Number(uri.split(":")[1]) - 1;
      pula(1);
    },
    tocaDaFila: (n) => pula(n + 1),
    enfileira() {},
    ouvir() {},
    async telaCheia() {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    },
    abreSite: (url) => void open(url, "_blank", "noopener"),
  };
}
