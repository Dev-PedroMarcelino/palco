import type { Verso } from "../ponte";
import { h } from "./dom";

/** A letra no compasso: o verso de agora grande, o próximo discreto embaixo. */
export class Letra {
  readonly el = h("div", { class: "letra", "aria-live": "off" });
  private versos: Verso[] = [];
  private i = -2;

  poe(v: Verso[]) {
    this.versos = v;
    this.i = -2;
    this.el.replaceChildren();
  }
  get tem() {
    return this.versos.length > 0;
  }

  anda(ms: number) {
    const v = this.versos;
    if (!v.length) return;
    let i = this.i >= 0 && v[this.i].em <= ms + 150 ? this.i : -1;
    while (i + 1 < v.length && v[i + 1].em <= ms + 150) i++;
    if (i === this.i) return;
    this.i = i;
    for (const velho of [...this.el.children]) {
      if (velho.classList.contains("sai")) velho.remove();
      else {
        velho.classList.add("sai");
        setTimeout(() => velho.remove(), 500);
      }
    }
    const atual = i >= 0 ? v[i].texto.trim() : "", seg = v[i + 1]?.texto.trim() ?? "";
    if (!atual && !seg) return;
    this.el.append(h("div", { class: "estrofe" }, h("p", { class: "verso" }, atual || "\u00a0"), h("p", { class: "seguinte" }, seg)));
  }
}
