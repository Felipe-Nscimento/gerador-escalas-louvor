import { Integrante } from "./types";

/** Nome que aparece nas telas: o Nome de Exibição, ou o nome completo se ele não estiver preenchido. */
export function nomeParaExibir(i: Pick<Integrante, "nome" | "nomeExibicao">): string {
  return i.nomeExibicao?.trim() || i.nome;
}
