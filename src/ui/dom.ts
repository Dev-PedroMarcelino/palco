import play from "lucide-static/icons/play.svg?raw";
import pause from "lucide-static/icons/pause.svg?raw";
import anterior from "lucide-static/icons/skip-back.svg?raw";
import proxima from "lucide-static/icons/skip-forward.svg?raw";
import aleatorio from "lucide-static/icons/shuffle.svg?raw";
import repetir from "lucide-static/icons/repeat.svg?raw";
import repetirUma from "lucide-static/icons/repeat-1.svg?raw";
import som from "lucide-static/icons/volume-2.svg?raw";
import mudo from "lucide-static/icons/volume-x.svg?raw";
import ajustes from "lucide-static/icons/sliders-horizontal.svg?raw";
import lista from "lucide-static/icons/list-music.svg?raw";
import letra from "lucide-static/icons/mic-vocal.svg?raw";
import cheia from "lucide-static/icons/maximize.svg?raw";
import fecha from "lucide-static/icons/x.svg?raw";
import busca from "lucide-static/icons/search.svg?raw";
import mais from "lucide-static/icons/plus.svg?raw";
import volta from "lucide-static/icons/chevron-left.svg?raw";
import certo from "lucide-static/icons/check.svg?raw";
import lixo from "lucide-static/icons/trash-2.svg?raw";
import fora from "lucide-static/icons/external-link.svg?raw";
import refaz from "lucide-static/icons/rotate-ccw.svg?raw";

const limpo = (s: string) => s.replace(/<!--[\s\S]*?-->/, "").replace("<svg", '<svg aria-hidden="true"');
export const ICONES = Object.fromEntries(Object.entries({ play, pause, anterior, proxima, aleatorio, repetir, repetirUma, som, mudo, ajustes, lista, letra, cheia, fecha, busca, mais, volta, certo, lixo, fora, refaz }).map(([k, v]) => [k, limpo(v)])) as Record<"play" | "pause" | "anterior" | "proxima" | "aleatorio" | "repetir" | "repetirUma" | "som" | "mudo" | "ajustes" | "lista" | "letra" | "cheia" | "fecha" | "busca" | "mais" | "volta" | "certo" | "lixo" | "fora" | "refaz", string>;
export type Icone = keyof typeof ICONES;

type Filho = Node | string | null | undefined | false;
type Props = Record<string, unknown>;

/** Cria um elemento. Texto entra sempre como texto, nunca como HTML. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...filhos: Filho[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith("on") && typeof v === "function") e.addEventListener(k.slice(2), v as EventListener);
    else if (k === "class") e.className = String(v);
    else if (k === "style") e.style.cssText = String(v);
    else if (k in e && typeof v !== "string") (e as unknown as Props)[k] = v;
    else e.setAttribute(k, v === true ? "" : String(v));
  }
  for (const f of filhos) if (f) e.append(f);
  return e;
}

export function icone(n: Icone) {
  const s = h("span", { class: "ic" });
  s.innerHTML = ICONES[n];
  return s;
}

export function botao(n: Icone, nome: string, aoClicar: () => void, classe = "") {
  return h("button", { class: "bt " + classe, type: "button", "aria-label": nome, title: nome, onclick: aoClicar }, icone(n));
}
export function poeIcone(b: HTMLElement, n: Icone, nome: string) {
  if (b.dataset.i !== n) {
    b.dataset.i = n;
    b.querySelector(".ic")!.innerHTML = ICONES[n];
  }
  if (b.title !== nome) {
    b.title = nome;
    b.setAttribute("aria-label", nome);
  }
}

export const minutos = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000)), m = Math.floor(s / 60);
  return m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}` : `${m}:${String(s % 60).padStart(2, "0")}`;
};
