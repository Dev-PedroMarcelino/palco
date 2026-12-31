import "@fontsource-variable/instrument-sans/index.css";
import "@fontsource-variable/fraunces/index.css";
import "@fontsource/pirata-one/latin-400.css";
import "@fontsource/averia-serif-libre/latin-400.css";
import "./ui/estilo.css";
import * as THREE from "three";
import { Caveiras } from "./cenas/caveiras";
import { Lago } from "./cenas/lago";
import { Vitrola } from "./cenas/vitrola";
import { CENAS, Guarda, TEMAS, type Ajustes, type Tema } from "./estado";
import { inventada, quadrada } from "./motor/capa";
import { Motor, type Cena, type Faixa } from "./motor/palco";
import { paletaDaImagem, paletaDe } from "./motor/paleta";
import { Ritmo } from "./motor/ritmo";
import { demonstracao, nativa, temTauri, type Musica } from "./ponte";
import { Barra } from "./ui/barra";
import { Biblioteca } from "./ui/biblioteca";
import { h } from "./ui/dom";
import { Letra } from "./ui/letra";
import { Painel } from "./ui/painel";

const guarda = new Guarda(), a = guarda.a;
const ponte = temTauri() ? await nativa() : demonstracao();
const raiz = document.documentElement, corpo = document.body, ui = document.getElementById("ui")!;
const tela = document.getElementById("tela") as HTMLCanvasElement;
raiz.dataset.tema = a.tema;

/* ---------- tela ---------- */

const letra = new Letra(), relogio = h("div", { class: "relogio", hidden: true }), aviso = h("div", { class: "aviso", role: "status" });
const abertura = h("div", { class: "abertura" }, h("p", {}, "Afinando os instrumentos"), h("i"));
const barra = new Barra(ponte, { letra: () => guarda.muda("letra", !a.letra), painel: () => gaveta(painel.aberto ? null : "painel"), biblioteca: () => gaveta(biblio.aberto ? null : "biblio") });
const painel = new Painel(guarda, ponte, () => gaveta(null)), biblio = new Biblioteca(ponte, () => gaveta(null));
ui.append(letra.el, relogio, barra.el, biblio.el, painel.el, aviso, abertura);

function gaveta(q: "painel" | "biblio" | null) {
  painel.abre(q === "painel");
  biblio.abre(q === "biblio");
  corpo.classList.toggle("comlista", q === "biblio");
  mexeu();
}
let fimAviso = 0;
function avisa(t: string) {
  aviso.textContent = t;
  aviso.classList.add("on");
  clearTimeout(fimAviso);
  fimAviso = window.setTimeout(() => aviso.classList.remove("on"), 4200);
}

let sossego = 0;
function mexeu() {
  corpo.classList.remove("quieto");
  clearTimeout(sossego);
  if (a.controles === "sempre") return;
  sossego = window.setTimeout(() => {
    if (painel.aberto || biblio.aberto || !musica || barra.el.matches(":has(:focus-visible)") || barra.el.querySelector(".controles")!.matches(":hover")) return mexeu();
    corpo.classList.add("quieto");
  }, 3200);
}

/* ---------- motor ---------- */

let motor: Motor;
try {
  motor = new Motor(tela, a.qualidade);
} catch {
  abertura.replaceChildren(h("p", {}, "Este computador não conseguiu abrir o 3D."), h("span", { class: "nota" }, "Atualize o driver da placa de vídeo e abra o app de novo."));
  throw new Error("sem WebGL2");
}
const ritmo = new Ritmo(), mouse = new THREE.Vector2(), alvo = new THREE.Vector2();
const FEITAS: Record<Tema, () => Cena> = { vitrola: () => new Vitrola(), caveiras: () => new Caveiras(), lago: () => new Lago() };
let musica: Musica | null = null, faixa: Faixa = vazia(), cena: Cena | null = null, montando: Promise<void> = Promise.resolve();

function vazia(): Faixa {
  const capa = inventada(6, "Palco", "à espera da música");
  return { id: 6, titulo: "", artista: "", album: "", capa, paleta: paletaDaImagem(capa) };
}
const numero = (s: string) => {
  let n = 2166136261;
  for (let i = 0; i < s.length; i++) n = Math.imul(n ^ s.charCodeAt(i), 16777619);
  return n >>> 0;
};
const paletaFixa = () => (a.cores ? paletaDe(...a.cores) : null);

function tinge() {
  const p = paletaFixa() ?? faixa.paleta, c = p.viva.clone(), t = { h: 0, s: 0, l: 0 };
  raiz.style.setProperty("--viva", "#" + p.viva.getHexString());
  raiz.style.setProperty("--outra", "#" + p.outra.getHexString());
  c.getHSL(t);
  raiz.style.setProperty("--acento", "#" + c.setHSL(t.h, Math.min(t.s, 0.85), Math.max(t.l, 0.7)).getHexString());
}

function levaOpcoes() {
  cena?.opcoes({ ...a.op[a.tema], paleta: paletaFixa() });
}

/** Troca de tema. Uma de cada vez: cliques seguidos ficam só com o último. */
function poeCena(t: Tema) {
  montando = montando.then(async () => {
    if (t !== a.tema || (cena && raiz.dataset.cena === t)) return;
    const nova = FEITAS[t]();
    nova.opcoes({ ...a.op[t], paleta: paletaFixa() });
    const comeco = faixa;
    try {
      await motor.usa(nova, faixa);
    } catch (e) {
      console.error(e);
      return avisa("Não deu para montar esta cena. Tente outra.");
    }
    cena = nova;
    raiz.dataset.cena = t;
    levaOpcoes();
    if (faixa !== comeco) nova.troca(faixa, true); // a música mudou enquanto montava
  });
  return montando;
}

/* ---------- música ---------- */

let vez = 0, comLetra = "", semCapa = "";
const pedidas = new Set<string>();

async function chegaCapa(m: Musica, ate: number) {
  for (;;) {
    const i = await ponte.capa(m.chave).catch(() => null);
    if (i) return quadrada(i);
    if (performance.now() > ate || musica?.chave !== m.chave) return null;
    await new Promise((ok) => setTimeout(ok, 120));
  }
}

/** Faixa nova: espera um instante pela capa e pelo estilo, e só então a cena faz a troca. */
async function novaFaixa(m: Musica, primeira: boolean) {
  const v = ++vez, id = numero(m.chave);
  semCapa = "";
  letra.poe([]);
  comLetra = "";
  pedidas.clear();
  void buscaLetra();
  const agora = performance.now();
  const [capa, genero] = await Promise.all([
    ponte.nativo ? chegaCapa(m, agora + 1600) : null,
    a.estilo ? Promise.race([ponte.genero(m.titulo, m.artista).catch(() => undefined), new Promise<undefined>((ok) => setTimeout(() => ok(undefined), 1600))]) : undefined,
  ]);
  if (v !== vez) return;
  if (!capa && ponte.nativo) semCapa = m.chave;
  const c = capa ?? inventada(id, m.titulo, m.artista);
  faixa = { id, titulo: m.titulo, artista: m.artista, album: m.album, capa: c, paleta: paletaDaImagem(c), genero };
  ritmo.musica(id);
  tinge();
  cena?.troca(faixa, primeira);
}

/** A capa chegou atrasada: põe no lugar da inventada. */
async function capaAtrasada() {
  const m = musica;
  if (!m || semCapa !== m.chave) return;
  const i = await ponte.capa(m.chave).catch(() => null);
  if (!i || musica?.chave !== m.chave || semCapa !== m.chave) return;
  semCapa = "";
  const capa = quadrada(i);
  faixa = { ...faixa, capa, paleta: paletaDaImagem(capa) };
  tinge();
  cena?.troca(faixa);
}

/** A letra é escolhida pela duração, que no Windows chega depois do título. Mudou a duração, a busca é outra. */
const qualLetra = (m: Musica | null) => (m?.duracao ? m.chave + "\n" + Math.round(m.duracao / 1000) : "");

async function buscaLetra() {
  const m = musica, qual = qualLetra(m);
  if (!m || !qual || !a.letra || comLetra === qual) return;
  // rádio ao vivo: a duração cresce sem parar, e não vale uma busca por segundo
  if (!pedidas.has(qual) && pedidas.size >= 4) return;
  pedidas.add(qual);
  const r = await ponte.letra(m.chave).catch(() => null);
  if (!r || r.estado !== "pronto" || qualLetra(musica) !== qual || comLetra === qual) return;
  comLetra = qual;
  letra.poe(r.dado);
}

ponte.aoMudar((m) => {
  const antes = musica;
  musica = m;
  biblio.musica = m;
  barra.mostra(m);
  ritmo.tocando = !!m?.tocando;
  if (m && m.chave !== antes?.chave) void novaFaixa(m, !antes);
  if (!m) letra.poe([]);
  if (!m !== !antes) mexeu();
});
ponte.aoChegar(() => {
  void capaAtrasada();
  void buscaLetra();
  biblio.chegou();
});
ponte.aoAvisar(avisa);
ponte.aoOuvir((f) => ritmo.recebe(f));

/* ---------- ajustes ---------- */

function aplica(k: keyof Ajustes | null) {
  const e = (...x: (keyof Ajustes)[]) => k === null || x.includes(k);
  if (e("op", "cores")) levaOpcoes();
  if (e("cores")) tinge();
  if (e("tema")) {
    raiz.dataset.tema = a.tema;
    void poeCena(a.tema);
  }
  if (e("letra", "letraTam", "letraLugar", "tema")) {
    letra.el.className = "letra " + (a.letraLugar === "auto" ? (a.tema === "lago" ? "alto" : "baixo") : a.letraLugar);
    letra.el.hidden = !a.letra;
    letra.el.style.setProperty("--tam", String(a.letraTam));
    barra.letraLigada(a.letra);
    void buscaLetra();
  }
  if (e("titulo")) corpo.classList.toggle("comnome", a.titulo);
  if (e("relogio")) relogio.hidden = !a.relogio;
  if (e("reacao")) ritmo.reacao = a.reacao;
  if (e("ouvir")) ponte.ouvir(a.ouvir);
  if (e("controles")) mexeu();
  if (k === "qualidade") {
    guarda.grava();
    location.reload(); // as texturas são refeitas do zero
  }
}
guarda.aoMudar((_, k) => aplica(k));

/* ---------- teclado e ponteiro ---------- */

addEventListener("pointermove", (e) => {
  alvo.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
  mexeu();
});
addEventListener("pointerdown", mexeu);
tela.addEventListener("click", () => (painel.aberto || biblio.aberto) && gaveta(null));
tela.addEventListener("dblclick", () => void ponte.telaCheia());
addEventListener("resize", () => motor.tamanho());
addEventListener("contextmenu", (e) => !(e.target as HTMLElement).closest("input") && e.preventDefault());
addEventListener("keydown", (e) => {
  const em = e.target as HTMLElement, escreve = em.matches("input[type=text], input[type=search]"), desliza = em.matches("input[type=range]");
  if (e.key === "Escape") {
    if (painel.aberto || biblio.aberto) gaveta(null);
    return;
  }
  if (escreve || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === " ") {
    if (em.matches("button, input")) return;
    e.preventDefault();
    ponte.comando("tocar");
  } else if (k === "arrowright" && !desliza) ponte.comando("proxima");
  else if (k === "arrowleft" && !desliza) ponte.comando("anterior");
  else if (k === "arrowup" && !desliza && !painel.aberto && !biblio.aberto) barra.volume((musica?.volume ?? 0) + 5);
  else if (k === "arrowdown" && !desliza && !painel.aberto && !biblio.aberto) barra.volume((musica?.volume ?? 0) - 5);
  else if (k === "m") barra.cala();
  else if (k === "l") guarda.muda("letra", !a.letra);
  else if (k === "p") gaveta(painel.aberto ? null : "painel");
  else if (k === "b") gaveta(biblio.aberto ? null : "biblio");
  else if (k === "f") void ponte.telaCheia();
  else if (k >= "1" && k <= "3") guarda.muda("tema", TEMAS[+k - 1]);
  else return;
  mexeu();
});

/* ---------- a roda ---------- */

let ant = performance.now(), t = 0, soma = 0, quadros = 0, folgas = 0, minuto = -1;
/** Placa fraca: baixa a resolução aos poucos até ficar fluido, em vez de engasgar. */
function folga(dt: number) {
  if (dt > 0.1) return;
  soma += dt;
  if (++quadros < 90) return;
  const m = soma / quadros, meta = a.fps === 30 ? 1 / 30 : 1 / 60;
  soma = quadros = 0;
  if (m > meta * 1.35 && motor.escala > 0.55) {
    motor.escala = Math.max(0.55, motor.escala - 0.15);
    motor.tamanho();
    folgas = -6;
  } else if (m < meta * 1.04 && motor.escala < 1 && ++folgas > 14) {
    motor.escala = Math.min(1, motor.escala + 0.1);
    motor.tamanho();
    folgas = -20;
  }
}

motor.r.setAnimationLoop((n) => {
  const passou = n - ant;
  if (a.fps && passou < 1000 / a.fps - 3.5) return;
  ant = n;
  const dt = Math.min(0.05, passou / 1000);
  t += dt;
  if (!document.hidden && cena) folga(passou / 1000);
  ritmo.atualiza(dt);
  mouse.lerp(alvo, 1 - Math.exp(-dt * 3));
  const pos = barra.posicao;
  motor.quadro({ dt, t, ritmo, mouse, posicao: pos, duracao: musica?.duracao ?? 0 });
  barra.anda();
  if (a.letra) letra.anda(pos);
  if (a.relogio) {
    const d = new Date(), m = d.getHours() * 60 + d.getMinutes();
    if (m !== minuto) {
      minuto = m;
      relogio.textContent = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    }
  }
});

tinge();
aplica(null);
await montando;
abertura.classList.add("foi");
setTimeout(() => abertura.remove(), 800);
mexeu();
document.title = "Palco · " + CENAS[a.tema].nome;
if (import.meta.env.DEV) Object.assign(window, { palco: { motor, ritmo, guarda, get cena() { return cena; }, get faixa() { return faixa; } } });
