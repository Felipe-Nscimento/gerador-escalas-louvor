"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { AvatarIntegrante } from "@/components/AvatarIntegrante";
import { nomeParaExibir } from "@/lib/nomeIntegrante";
import { Integrante } from "@/lib/types";

interface Props {
  /** Id do integrante escolhido ("" = ninguém). */
  valor: string;
  /** Quem pode ser escolhido nesta vaga. */
  opcoes: Integrante[];
  /** Quem está escolhido agora (mesmo que já não esteja entre as opções). */
  pessoaAtual?: Integrante;
  /** Função da vaga, ex.: "🎤 Voz". */
  titulo: string;
  desabilitado?: boolean;
  onChange: (id: string) => void;
}

/**
 * Escolha do integrante de uma vaga da escala: mostra a foto e o Nome de Exibição de cada pessoa.
 * Abre uma lista por cima da tela (um <select> comum não consegue mostrar fotos).
 */
export function SeletorIntegrante({ valor, opcoes, pessoaAtual, titulo, desabilitado, onChange }: Props) {
  const [aberto, setAberto] = useState(false);
  const [busca, setBusca] = useState("");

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

  const ordenadas = useMemo(
    () => [...opcoes].sort((a, b) => nomeParaExibir(a).localeCompare(nomeParaExibir(b), "pt-BR")),
    [opcoes]
  );
  // dois com o mesmo Nome de Exibição: mostra também o nome completo para diferenciar
  const repetidos = useMemo(() => {
    const cont = new Map<string, number>();
    for (const p of ordenadas) {
      const k = nomeParaExibir(p).toLowerCase();
      cont.set(k, (cont.get(k) ?? 0) + 1);
    }
    return cont;
  }, [ordenadas]);
  const filtradas = busca.trim()
    ? ordenadas.filter((p) => nomeParaExibir(p).toLowerCase().includes(busca.trim().toLowerCase()))
    : ordenadas;

  function escolher(id: string) {
    onChange(id);
    setAberto(false);
    setBusca("");
  }

  return (
    <>
      <button
        type="button"
        disabled={desabilitado}
        onClick={() => setAberto(true)}
        aria-haspopup="dialog"
        aria-label={`Escolher integrante para ${titulo}`}
        className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] py-1 pl-1.5 pr-2 text-left text-xs disabled:pointer-events-none disabled:opacity-50"
      >
        <AvatarIntegrante nome={pessoaAtual ? nomeParaExibir(pessoaAtual) : ""} foto={pessoaAtual?.foto} vazio={!valor} />
        <span className={`min-w-0 flex-1 truncate ${valor ? "font-medium" : "text-[hsl(var(--muted))]"}`}>
          {pessoaAtual ? nomeParaExibir(pessoaAtual) : valor ? "Integrante removido" : "— ninguém —"}
        </span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[hsl(var(--muted))]" />
      </button>

      {aberto &&
        createPortal(
          <div className="no-print fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="presentation">
            <div className="absolute inset-0 bg-black/40" onClick={() => setAberto(false)} />
            <div
              role="dialog"
              aria-modal="true"
              aria-label={`Escolher integrante para ${titulo}`}
              className="relative flex max-h-[80vh] w-full flex-col rounded-t-3xl bg-[hsl(var(--card))] shadow-xl sm:max-w-sm sm:rounded-3xl"
            >
              <div className="flex items-center justify-between gap-2 px-4 pb-2 pt-4">
                <div className="min-w-0">
                  <p className="text-xs text-[hsl(var(--muted))]">Quem vai na função</p>
                  <p className="truncate font-semibold">{titulo}</p>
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

              {ordenadas.length > 7 && (
                <div className="px-4 pb-2">
                  <div className="flex items-center gap-2 rounded-xl border border-[hsl(var(--border))] px-3 py-2">
                    <Search className="h-4 w-4 text-[hsl(var(--muted))]" />
                    <input
                      value={busca}
                      onChange={(e) => setBusca(e.target.value)}
                      placeholder="Buscar pelo nome"
                      className="w-full bg-transparent text-sm outline-none"
                    />
                  </div>
                </div>
              )}

              <ul className="overflow-y-auto px-2 pb-4">
                <li>
                  <button
                    type="button"
                    onClick={() => escolher("")}
                    className={`flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left ${
                      !valor ? "bg-[hsl(var(--primary))]/10" : "hover:bg-[hsl(var(--border))]/40"
                    }`}
                  >
                    <AvatarIntegrante nome="" vazio tamanho="md" />
                    <span className="flex-1 text-[hsl(var(--muted))]">— ninguém —</span>
                    {!valor && <Check className="h-4 w-4 text-[hsl(var(--primary))]" />}
                  </button>
                </li>
                {filtradas.map((p) => {
                  const marcado = p.id === valor;
                  const nome = nomeParaExibir(p);
                  return (
                    <li key={p.id}>
                      <button
                        type="button"
                        onClick={() => escolher(p.id)}
                        aria-pressed={marcado}
                        className={`flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left ${
                          marcado ? "bg-[hsl(var(--primary))]/10" : "hover:bg-[hsl(var(--border))]/40"
                        }`}
                      >
                        <AvatarIntegrante nome={nome} foto={p.foto} tamanho="md" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{nome}</span>
                          {(repetidos.get(nome.toLowerCase()) ?? 0) > 1 && p.nome !== nome && (
                            <span className="block truncate text-xs text-[hsl(var(--muted))]">{p.nome}</span>
                          )}
                        </span>
                        {marcado && <Check className="h-4 w-4 text-[hsl(var(--primary))]" />}
                      </button>
                    </li>
                  );
                })}
                {filtradas.length === 0 && (
                  <li className="px-3 py-6 text-center text-sm text-[hsl(var(--muted))]">
                    Ninguém encontrado para essa função.
                  </li>
                )}
              </ul>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
