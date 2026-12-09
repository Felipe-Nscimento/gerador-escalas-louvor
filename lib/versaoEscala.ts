import { EscalaRemota } from "./escalasRemoto";
import { EscalaSalva } from "./types";

/**
 * Momento da versão mais recente da escala aprovada/publicada (a mesma regra da aba Escala:
 * data de atualização, senão a de aprovação, senão a de criação). Quem abriu a escala antes
 * disso viu uma versão anterior.
 */
export function versaoMaisRecenteDaEscala(remotas: EscalaRemota[], historico: EscalaSalva[]): Date | null {
  let maior = 0;
  const considerar = (iso?: string | null) => {
    const t = iso ? new Date(iso).getTime() : 0;
    if (t > maior) maior = t;
  };
  for (const r of remotas) {
    if (r.status !== "aprovada" && r.status !== "publicada") continue;
    considerar(r.payload?.atualizadoEm ?? r.approved_at ?? r.created_at);
  }
  for (const e of historico) {
    if (e.status !== "aprovada" && e.status !== "publicada") continue;
    if (e.nuvemId && remotas.some((r) => r.id === e.nuvemId)) continue;
    considerar(e.atualizadoEm ?? e.criadoEm);
  }
  return maior > 0 ? new Date(maior) : null;
}
