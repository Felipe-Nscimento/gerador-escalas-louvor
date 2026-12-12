"use client";

import { ComponentProps, useCallback, useEffect, useMemo, useState } from "react";
import { EscalaPrincipal } from "@/components/EscalaPrincipal";
import { CurtidorAviso } from "@/components/AvisosEquipe";
import { LembretesPush } from "@/components/LembretesPush";
import { VisualizacoesEscala } from "@/components/VisualizacoesEscala";
import {
  AvisoEquipe,
  CurtidaAviso,
  curtirAvisoEquipe,
  excluirAviso,
  listarAvisos,
  listarCurtidas,
  listarPlaylists,
  listarVisualizacoes,
  meuIntegranteEquipe,
  PlaylistCulto,
  registrarVisualizacaoEquipe,
  removerPlaylist,
  salvarAviso,
  salvarPlaylist,
  VisualizacaoEscala,
} from "@/lib/extrasEscalaRemoto";
import { curtidaOuErro } from "@/lib/curtidasAviso";
import { nomeParaExibir } from "@/lib/nomeIntegrante";
import { versaoMaisRecenteDaEscala } from "@/lib/versaoEscala";
import { EVENTO_DADOS_ALTERADOS, supabaseConfigurado } from "@/lib/supabase";

type Props = Omit<ComponentProps<typeof EscalaPrincipal>, "playlists" | "avisos" | "edicaoExtras"> & {
  /** Líder/Montador logado com acesso: pode editar playlists e avisos. */
  podeEditar: boolean;
  userId: string | null;
};

/**
 * Aba Escala do app principal (Líder/Montador): carrega as playlists e os avisos do banco e
 * liga a edição. Recarrega sozinha depois de qualquer alteração.
 */
export function EscalaDaEquipe({ podeEditar, userId, ...resto }: Props) {
  const [playlists, setPlaylists] = useState<PlaylistCulto[]>([]);
  const [avisos, setAvisos] = useState<AvisoEquipe[]>([]);
  const [curtidas, setCurtidas] = useState<CurtidaAviso[]>([]);
  const [visualizacoes, setVisualizacoes] = useState<VisualizacaoEscala[]>([]);
  const [meuId, setMeuId] = useState<string | null>(null); // integrante ligado ao e-mail do login
  const logado = resto.logado;

  const recarregar = useCallback(async () => {
    if (!supabaseConfigurado || !logado) return;
    // Cada lista é independente: se uma falhar (ex.: tabela nova ainda não criada no banco),
    // as outras continuam funcionando e a tela mantém o que já tinha.
    const [p, a, c, v] = await Promise.allSettled([
      listarPlaylists(),
      listarAvisos(),
      listarCurtidas(),
      listarVisualizacoes(),
    ]);
    if (p.status === "fulfilled") setPlaylists(p.value);
    if (a.status === "fulfilled") setAvisos(a.value);
    if (c.status === "fulfilled") setCurtidas(c.value);
    if (v.status === "fulfilled") setVisualizacoes(v.value);
  }, [logado]);

  // Registra que este Líder/Montador abriu a escala e descobre qual integrante ele é.
  useEffect(() => {
    if (!supabaseConfigurado || !logado || !podeEditar) return;
    let ativo = true;
    (async () => {
      try {
        await registrarVisualizacaoEquipe();
      } catch {
        /* não atrapalha a tela */
      }
      try {
        const id = await meuIntegranteEquipe();
        if (ativo) setMeuId(id);
      } catch {
        /* sem e-mail ligado a um integrante: só não marca as curtidas dele */
      }
      if (ativo) recarregar();
    })();
    return () => {
      ativo = false;
    };
  }, [logado, podeEditar, recarregar]);

  // Avisos com o total de curtidas e se EU curti; e quem curtiu (só Líder/Montador veem os nomes).
  const { avisosComCurtidas, curtidores } = useMemo(() => {
    const porId = new Map(resto.integrantes.map((i) => [i.id, i]));
    const quem: Record<string, CurtidorAviso[]> = {};
    for (const c of [...curtidas].sort((x, y) => x.criada_em.localeCompare(y.criada_em))) {
      const p = porId.get(c.integrante_id);
      (quem[c.aviso_id] ??= []).push({
        nome: p ? nomeParaExibir(p) : "Integrante removido",
        foto: p?.foto,
        quando: c.criada_em,
      });
    }
    const lista = avisos.map((a) => {
      const deste = curtidas.filter((c) => c.aviso_id === a.id);
      return { ...a, curtidas: deste.length, curtiu: !!meuId && deste.some((c) => c.integrante_id === meuId) };
    });
    return { avisosComCurtidas: lista, curtidores: quem };
  }, [avisos, curtidas, meuId, resto.integrantes]);

  const versaoEscala = useMemo(
    () => versaoMaisRecenteDaEscala(resto.remotas, resto.historico),
    [resto.remotas, resto.historico]
  );

  useEffect(() => {
    recarregar();
    window.addEventListener(EVENTO_DADOS_ALTERADOS, recarregar);
    return () => window.removeEventListener(EVENTO_DADOS_ALTERADOS, recarregar);
  }, [recarregar]);

  const edicaoExtras =
    podeEditar && userId
      ? {
          salvarPlaylist: async (data: string, culto: string, url: string) => {
            await salvarPlaylist(data, culto, url, userId);
            await recarregar();
          },
          removerPlaylist: async (data: string, culto: string) => {
            await removerPlaylist(data, culto);
            await recarregar();
          },
          salvarAviso: async (a: AvisoEquipe) => {
            await salvarAviso(a, userId);
            await recarregar();
          },
          excluirAviso: async (id: string) => {
            await excluirAviso(id);
            await recarregar();
          },
        }
      : undefined;

  const curtirAviso = podeEditar
    ? async (a: AvisoEquipe, curtir: boolean) => {
        curtidaOuErro(await curtirAvisoEquipe(a.id, curtir)); // lança erro com texto amigável se falhar
        await recarregar();
      }
    : undefined;

  return (
    <EscalaPrincipal
      {...resto}
      playlists={playlists}
      avisos={avisosComCurtidas}
      edicaoExtras={edicaoExtras}
      onCurtirAviso={curtirAviso}
      compartilharWhatsApp={podeEditar}
      curtidoresAvisos={podeEditar ? curtidores : undefined}
      acoesCabecalho={
        podeEditar ? (
          <>
            <LembretesPush modo={{ tipo: "equipe" }} />
            <VisualizacoesEscala
              integrantes={resto.integrantes}
              visualizacoes={visualizacoes}
              versaoEscala={versaoEscala}
              aoAbrir={recarregar}
            />
          </>
        ) : undefined
      }
    />
  );
}
