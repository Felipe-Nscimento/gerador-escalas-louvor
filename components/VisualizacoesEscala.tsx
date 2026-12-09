"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Eye, X } from "lucide-react";
import { AvatarIntegrante } from "@/components/AvatarIntegrante";
import { VisualizacaoEscala } from "@/lib/extrasEscalaRemoto";
import { nomeParaExibir } from "@/lib/nomeIntegrante";
import { Integrante } from "@/lib/types";

interface Props {
  integrantes: Integrante[];
  visualizacoes: VisualizacaoEscala[];
  /** Momento da versão mais recente da escala aprovada (quem abriu antes viu uma versão anterior). */
  versaoEscala: Date | null;
  /** Chamado ao abrir o painel, para buscar os dados mais novos. */
  aoAbrir?: () => void;
}

function formatarQuando(iso: string, agora: Date): string {
  const d = new Date(iso);
  const hora = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  if (d.toDateString() === agora.toDateString()) return `hoje às ${hora}`;
  const dia = `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
  return `${dia} às ${hora}`;
}

/**
 * Para Líder e Montador: quem já abriu a escala. Mostra um olho com "quantos viram a versão atual /
 * total" e, ao tocar, a lista de quem viu, de quem viu só uma versão anterior e de quem ainda não abriu.
 */
export function VisualizacoesEscala({ integrantes, visualizacoes, versaoEscala, aoAbrir }: Props) {
  const [aberto, setAberto] = useState(false);
  const [agora, setAgora] = useState<Date | null>(null);

  useEffect(() => {
    setAgora(new Date());
  }, [aberto]);

  useEffect(() => {
    if (!aberto) return;
    function aoTeclar(e: KeyboardEvent) {
      if (e.key === "Escape") setAberto(false);
    }
    window.addEventListener("keydown", aoTeclar);
    const anterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", aoTeclar);
      document.body.style.overflow = anterior;
    };
  }, [aberto]);

  const { atuais, anteriores, nunca, total } = useMemo(() => {
    const porId = new Map(visualizacoes.map((v) => [v.integrante_id, v]));
    const ativos = integrantes.filter((i) => i.ativo !== false);
    const a: { p: Integrante; v: VisualizacaoEscala }[] = [];
    const b: { p: Integrante; v: VisualizacaoEscala }[] = [];
    const c: Integrante[] = [];
    for (const p of ativos) {
      const v = porId.get(p.id);
      if (!v) c.push(p);
      else if (!versaoEscala || new Date(v.ultima_em).getTime() >= versaoEscala.getTime()) a.push({ p, v });
      else b.push({ p, v });
    }
    const maisRecente = (x: { v: VisualizacaoEscala }, y: { v: VisualizacaoEscala }) =>
      new Date(y.v.ultima_em).getTime() - new Date(x.v.ultima_em).getTime();
    return {
      atuais: a.sort(maisRecente),
      anteriores: b.sort(maisRecente),
      nunca: c.sort((x, y) => nomeParaExibir(x).localeCompare(nomeParaExibir(y), "pt-BR")),
      total: ativos.length,
    };
  }, [integrantes, visualizacoes, versaoEscala]);

  function abrir() {
    aoAbrir?.();
    setAberto(true);
  }

  function linha(p: Integrante, detalhe?: string) {
    const nome = nomeParaExibir(p);
    return (
      <li key={p.id} className="flex items-center gap-3 rounded-xl px-2 py-2">
        <AvatarIntegrante nome={nome} foto={p.foto} tamanho="md" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{nome}</p>
          {detalhe && <p className="text-xs text-[hsl(var(--muted))]">{detalhe}</p>}
        </div>
      </li>
    );
  }

  function acessos(n: number): string {
    return n === 1 ? "1 acesso" : `${n} acessos`;
  }

  const rotulo = `Quem já visualizou a escala: ${atuais.length} de ${total}`;

  return (
    <>
      <button
        type="button"
        onClick={abrir}
        aria-haspopup="dialog"
        aria-label={rotulo}
        title={rotulo}
        className="no-print inline-flex h-9 items-center gap-1 rounded-full px-2.5 text-xs font-semibold text-[hsl(var(--muted))] hover:bg-[hsl(var(--border))]/50"
      >
        <Eye className="h-5 w-5" />
        <span className="tabular-nums">
          {atuais.length}/{total}
        </span>
      </button>

      {aberto &&
        agora &&
        createPortal(
          <div className="no-print fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="presentation">
            <div className="absolute inset-0 bg-black/40" onClick={() => setAberto(false)} />
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Quem já visualizou a escala"
              className="relative flex max-h-[85vh] w-full flex-col rounded-t-3xl bg-[hsl(var(--card))] shadow-xl sm:max-w-md sm:rounded-3xl"
            >
              <div className="flex items-start justify-between gap-2 px-4 pb-2 pt-4">
                <div className="min-w-0">
                  <p className="font-semibold">Quem já visualizou a escala</p>
                  <p className="text-sm text-[hsl(var(--muted))]">
                    {atuais.length} de {total} já viram a escala atual
                    {versaoEscala ? ` (atualizada em ${formatarQuando(versaoEscala.toISOString(), agora)})` : ""}.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAberto(false)}
                  aria-label="Fechar"
                  className="rounded-xl p-2 hover:bg-[hsl(var(--border))]/40"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="overflow-y-auto px-2 pb-4">
                {total === 0 && (
                  <p className="px-3 py-6 text-center text-sm text-[hsl(var(--muted))]">
                    Nenhum integrante ativo cadastrado.
                  </p>
                )}
                {atuais.length > 0 && (
                  <section aria-label="Já viram a escala atual">
                    <h3 className="px-2 pt-2 text-xs font-semibold uppercase tracking-wide text-emerald-600">
                      Já viram a escala atual ({atuais.length})
                    </h3>
                    <ul>
                      {atuais.map(({ p, v }) =>
                        linha(p, `${formatarQuando(v.ultima_em, agora)} · ${acessos(v.vezes)}`)
                      )}
                    </ul>
                  </section>
                )}
                {anteriores.length > 0 && (
                  <section aria-label="Viram só uma versão anterior">
                    <h3 className="px-2 pt-3 text-xs font-semibold uppercase tracking-wide text-amber-600">
                      Viram só uma versão anterior ({anteriores.length})
                    </h3>
                    <ul>
                      {anteriores.map(({ p, v }) =>
                        linha(p, `Última vez: ${formatarQuando(v.ultima_em, agora)} · ${acessos(v.vezes)}`)
                      )}
                    </ul>
                  </section>
                )}
                {nunca.length > 0 && (
                  <section aria-label="Ainda não abriram a escala">
                    <h3 className="px-2 pt-3 text-xs font-semibold uppercase tracking-wide text-[hsl(var(--muted))]">
                      Ainda não abriram ({nunca.length})
                    </h3>
                    <ul>{nunca.map((p) => linha(p))}</ul>
                  </section>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
